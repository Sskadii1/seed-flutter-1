import {
  LearningObservationSchema,
  type AdaptiveAiProfile,
  type LearningObservation,
  type LearningOutcome,
  type MasteryStage,
} from '@seed/schema';
import { computeBktStep, predictSuccessProbability } from './adaptive-ai';
import { CONCEPTS, getCurriculumTask, LESSON_RUBRIC_VERSION, TASKS } from './concept-catalogue';
import { getAdaptivePractice, getCurriculumTransfer } from './curriculum';

export const LEARNING_POLICY_VERSION = 'seed-evidence-v1';
export const EVIDENCE_MODEL_VERSION = 'seed-bkt-no-forgetting-elo-logistic-v1';
export const VERIFIED_PRODUCTION_RUBRIC = 'seed-verified-production-v1';

export function learningReceiptKey(observation: LearningObservation): string {
  return JSON.stringify([observation.learnerScope, observation.source, observation.sourceId, observation.attemptId]);
}

export function observationFingerprint(observation: LearningObservation): string {
  // Semantic fields are normalized by Zod. Delivery times are not part of the payload identity.
  const { occurredAt: _occurredAt, ...semantic } = observation;
  return JSON.stringify(semantic);
}

const positive = new Set<LearningOutcome>(['INDEPENDENT_SUCCESS', 'TRANSFER_SUCCESS']);

export const LEARNING_OUTCOME_POLICY = {
  EXPOSURE: { independent: false, memory: true, engagement: false },
  DEMONSTRATION_REPETITION: { independent: false, memory: true, engagement: true },
  INDEPENDENT_SUCCESS: { independent: true, memory: true, engagement: true },
  INDEPENDENT_ERROR: { independent: true, memory: true, engagement: true },
  ASSISTED_SUCCESS: { independent: false, memory: true, engagement: true },
  GUIDED_REPAIR: { independent: false, memory: true, engagement: true },
  SELF_CORRECTION: { independent: false, memory: true, engagement: true },
  CONFIRMED_ERROR: { independent: true, memory: true, engagement: true },
  TRANSFER_SUCCESS: { independent: true, memory: true, engagement: true },
  RECOGNITION_UNCERTAIN: { independent: false, memory: false, engagement: false },
  NO_RESPONSE: { independent: false, memory: false, engagement: false },
  COMPLETION_ONLY: { independent: false, memory: false, engagement: true },
} as const satisfies Record<LearningOutcome, { independent: boolean; memory: boolean; engagement: boolean }>;

export function learningEligibility(input: LearningObservation) {
  const o = LearningObservationSchema.parse(input);
  const task = o.taskId ? getCurriculumTask(o.taskId) : undefined;
  const practice = o.taskId ? getAdaptivePractice(o.taskId, true) : undefined;
  const activity = o.source === 'learn' || o.source === 'review';
  const matchedTask = task && task.conceptId === o.conceptId && task.skill === o.skill &&
    task.assessment === o.assessment && task.evidenceEligible;
  const curriculum = activity && matchedTask && o.provenance === 'curriculum-rubric' &&
    (o.rubricVersion === practice?.rubricVersion || (o.rubricVersion === LESSON_RUBRIC_VERSION && TASKS.has(o.taskId!))) &&
    o.recognition === 'not_applicable';
  const externalProduction = !activity && o.assessment === 'production' &&
    o.rubricVersion === VERIFIED_PRODUCTION_RUBRIC && o.recognition === 'verified' &&
    ((o.source === 'board' && o.skill === 'written-production' && o.provenance === 'verified-ink') ||
      (o.source === 'talk' && o.skill === 'spoken-production' && o.provenance === 'verified-acoustic'));
  const transfer = getCurriculumTransfer(o.taskId);
  const curatedTransfer = transfer && o.source === 'learn' &&
    o.assessment === 'transfer' && o.novelTask && o.rubricVersion === transfer.transfer.rubricVersion &&
    o.conceptId === transfer.conceptId && o.skill === transfer.skill && o.itemId === null &&
    o.recallRating === null && o.provenance === 'curriculum-rubric' && o.recognition === 'not_applicable' &&
    (o.outcome === 'TRANSFER_SUCCESS' || o.outcome === 'INDEPENDENT_ERROR');
  const history = o.finality === 'final' && o.consent === 'local-learning-metadata';
  const independent = LEARNING_OUTCOME_POLICY[o.outcome].independent && history &&
    o.policyVersion === LEARNING_POLICY_VERSION && o.assistance === 'none' && o.targetVerified &&
    Boolean(o.conceptId && CONCEPTS.has(o.conceptId) && o.skill) &&
    Boolean(curriculum || externalProduction || curatedTransfer) &&
    (o.outcome !== 'TRANSFER_SUCCESS' || curatedTransfer);
  const correct = independent ? positive.has(o.outcome) : null;
  const item = task?.itemId;
  const rating = o.recallRating;
  const fsrs = Boolean(independent && curriculum && item && o.itemId && rating &&
    (correct ? rating >= 2 : rating === 1));
  return {
    history,
    bkt: independent,
    elo: Boolean(independent && curriculum && matchedTask),
    fsrs,
    correct,
    memory: history && LEARNING_OUTCOME_POLICY[o.outcome].memory,
    engagement: history && LEARNING_OUTCOME_POLICY[o.outcome].engagement,
  };
}

export function projectVerifiedProfile(profile: AdaptiveAiProfile, o: LearningObservation): AdaptiveAiProfile {
  const eligibility = learningEligibility(o);
  if (!eligibility.bkt || !o.conceptId || !o.skill || eligibility.correct === null) return profile;
  const skillKey = JSON.stringify([o.conceptId, o.skill]);
  const state = profile.evidenceSkills?.[skillKey];
  const task = o.taskId ? getCurriculumTask(o.taskId) : undefined;
  const attempts = state?.attempts ?? 0;
  const currentElo = profile.evidenceElo?.[o.skill];
  const eloAllowed = eligibility.elo && task && (!currentElo || currentElo.lastObservedAt <= o.occurredAt);
  const bktAllowed = !state || state.lastObservedAt <= o.occurredAt;
  if (!eloAllowed && !bktAllowed) return profile;

  const prior = state?.pKnown ?? 0.25;
  const stage: MasteryStage = task?.exercise.stage ?? 3;
  const step = computeBktStep(prior, eligibility.correct, stage);
  const next = { ...profile, evidenceModelVersion: EVIDENCE_MODEL_VERSION };
  if (bktAllowed) {
    next.evidenceSkills = {
      ...profile.evidenceSkills,
      [skillKey]: {
        conceptId: o.conceptId, skill: o.skill, pKnown: step.postLearning, attempts: attempts + 1,
        recentDelta: step.postLearning - prior, lastObservedAt: o.occurredAt,
      },
    };
    next.lastRecommendationVi = 'Ước lượng dựa trên các lượt đánh giá độc lập đã xác minh.';
  }

  if (eloAllowed && task) {
    const taskKey = `task:${task.exercise.id}`;
    const rating = currentElo?.rating ?? 1000;
    const responses = currentElo?.responses ?? 0;
    const difficulty = profile.itemDifficulties[taskKey] ?? 840 + 80 * stage;
    const count = profile.itemResponseCounts[taskKey] ?? 0;
    const prediction = predictSuccessProbability(rating, difficulty);
    const residual = Number(eligibility.correct) - prediction;
    next.evidenceElo = {
      ...profile.evidenceElo,
      [o.skill]: {
        rating: Math.max(600, Math.min(1800, rating + 40 * residual / (1 + 0.08 * responses))),
        responses: responses + 1,
        lastObservedAt: o.occurredAt,
      },
    };
    next.itemDifficulties = {
      ...profile.itemDifficulties,
      [taskKey]: Math.max(700, Math.min(1600, difficulty - 0.35 * 40 * residual / (1 + 0.08 * count))),
    };
    next.itemResponseCounts = { ...profile.itemResponseCounts, [taskKey]: count + 1 };
  }
  return next;
}
