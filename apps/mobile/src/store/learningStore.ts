import {
  unit0Data,
  unit1Data,
  type AdaptiveAiProfile,
  type AttemptLog,
  type ErrorCategory,
  type Exercise,
  LearningObservationSchema,
  type LearningObservation,
  type LearningOutcome,
  type FsrsCardState,
  type FsrsGrade,
} from '@seed/schema';
import {
  computeMemoryWeightedXp,
  createInitialAiProfile,
  getAllExercises,
  initFsrsCard,
  MS_PER_DAY,
  nextInterval,
  reviewFsrsCard,
  updateAdaptiveAiProfile,
  CONCEPTS,
  TASKS,
  LEARNING_POLICY_VERSION,
  LESSON_RUBRIC_VERSION,
  learningEligibility,
  learningReceiptKey,
  observationFingerprint,
  projectVerifiedProfile,
  resolveReviewTask,
} from '@seed/learning-engine';

export interface SeedLearningState {
  cards: Record<string, FsrsCardState>;
  attempts: AttemptLog[];
  completedLessonIds: string[];
  lastCompletedLessonId?: string;
  lessonCompletionSeq?: number;
  totalXp: number;
  streakDays: number;
  simulatedNowOffsetDays: number;
  aiProfile: AdaptiveAiProfile;
  evidenceVersion?: 1;
  learnerScope?: string;
  historicalIntegrity?: 'legacy-provenance-incomplete' | 'new';
  learningReceipts?: Record<string, LearningReceipt>;
  rankerHistory?: RankerDecision[];
  recordedWonderEventKeys?: string[];
  recordedTalkEventKeys?: string[];
}

export const LEARNING_STORAGE_KEY = 'seed_korean_learning_state_v1';

export interface RankerDecision {
  policyVersion: string;
  intent: 'general' | 'listening';
  eligibleIds: string[];
  selections: Array<{ taskId: string; reason: string }>;
  occurredAt: number;
}

export function recordRankerDecision(prev: SeedLearningState, decision: RankerDecision, storage = getLearningStorage()) {
  try {
    const raw = storage?.getItem(LEARNING_STORAGE_KEY);
    const current = raw ? decodeLearningState(raw) : prev;
    const nextState = { ...current, rankerHistory: [...(current.rankerHistory ?? []).slice(-99), decision] };
    storage?.setItem(LEARNING_STORAGE_KEY, JSON.stringify(nextState));
    return nextState;
  } catch {
    return prev;
  }
}

export interface LearningReceipt {
  fingerprint: string;
  outcome: LearningOutcome;
  occurredAt: number;
  projections: { history: boolean; bkt: boolean; elo: boolean; fsrs: boolean; memory: boolean; engagement: boolean };
}

type LearningStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function getLearningStorage(): LearningStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function buildVocabLookup(): Map<string, { label: string; meaningVi: string; unitId: string }> {
  const map = new Map<string, { label: string; meaningVi: string; unitId: string }>();
  for (const l of unit0Data.lessons) {
    for (const item of l.items) {
      map.set(item.id, {
        label: item.hangul,
        meaningVi: item.meaningVi ?? item.hintVi ?? item.ipa,
        unitId: 'unit-0',
      });
    }
  }
  for (const v of unit1Data.vocabulary) {
    map.set(v.id, {
      label: v.hangul,
      meaningVi: v.meaningVi,
      unitId: 'unit-1',
    });
  }
  for (const g of unit1Data.grammarPoints) {
    map.set(g.id, {
      label: g.pattern,
      meaningVi: g.meaningVi,
      unitId: 'unit-1',
    });
  }
  return map;
}

const ITEM_LOOKUP = buildVocabLookup();

export function createInitialState(): SeedLearningState {
  return {
    cards: {},
    attempts: [],
    completedLessonIds: [],
    lastCompletedLessonId: undefined,
    lessonCompletionSeq: 0,
    totalXp: 0,
    streakDays: 1,
    simulatedNowOffsetDays: 0,
    aiProfile: createInitialAiProfile(),
    evidenceVersion: 1,
    learnerScope: 'local-profile-v1',
    historicalIntegrity: 'new',
    learningReceipts: {},
    recordedWonderEventKeys: [],
    recordedTalkEventKeys: [],
  };
}

function decodeLearningState(raw: string): SeedLearningState {
  const parsed = JSON.parse(raw) as Partial<SeedLearningState>;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid learner snapshot');
  if (parsed.evidenceVersion !== undefined && parsed.evidenceVersion !== 1) {
    throw new Error('Unsupported learner snapshot version');
  }
  if (parsed.evidenceVersion === 1 && (!parsed.learnerScope || !parsed.learningReceipts || !parsed.aiProfile)) {
    throw new Error('Incomplete learner snapshot');
  }
  return {
    ...createInitialState(),
    ...parsed,
    evidenceVersion: 1,
    historicalIntegrity: parsed.historicalIntegrity ?? 'legacy-provenance-incomplete',
    aiProfile: parsed.aiProfile ?? createInitialAiProfile(),
  };
}

export function loadLearningState(storage = getLearningStorage()): SeedLearningState {
  try {
    const raw = storage?.getItem(LEARNING_STORAGE_KEY);
    if (raw) return decodeLearningState(raw);
  } catch {
    // Leave unreadable bytes in place. Commits fail closed until storage is readable.
  }
  return createInitialState();
}

export function getEffectiveNow(state: SeedLearningState): number {
  return Date.now() + state.simulatedNowOffsetDays * MS_PER_DAY;
}

function makeUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface ExerciseOutcomeInput {
  exercise: Exercise;
  attemptId: string;
  source: 'learn' | 'review';
  sourceId: string;
  outcome: LearningOutcome;
  assistance: LearningObservation['assistance'];
  firstObservedAt: number;
  wrongAttempts: number;
  category: ErrorCategory;
  reviewCardKey?: string;
  followupOutcome?: LearningOutcome;
}

export type CommitResult = {
  nextState: SeedLearningState;
  xpEarned: number;
  status: 'accepted' | 'duplicate' | 'conflict' | 'superseded' | 'ineligible' | 'storage_error';
};

export function commitLearningObservation(
  prev: SeedLearningState,
  input: LearningObservation,
  storage = getLearningStorage(),
  attemptMeta?: Pick<ExerciseOutcomeInput, 'category' | 'wrongAttempts'>
): CommitResult {
  const o = LearningObservationSchema.safeParse(input);
  if (!o.success || o.data.finality !== 'final' || o.data.consent !== 'local-learning-metadata') {
    return { nextState: prev, xpEarned: 0, status: 'ineligible' };
  }
  const observation = o.data;
  try {
    const raw = storage?.getItem(LEARNING_STORAGE_KEY);
    const persisted = raw ? decodeLearningState(raw) : prev;
    const current = persisted;
    const skip = (status: CommitResult['status']): CommitResult => ({ nextState: current, xpEarned: 0, status });
    if (observation.learnerScope !== current.learnerScope) return skip('conflict');
    const key = learningReceiptKey(observation);
    const fingerprint = observationFingerprint(observation);
    const prior = current.learningReceipts?.[key];
    if (prior) {
      if (prior.fingerprint === fingerprint) return skip('duplicate');
      const previousRevision = JSON.parse(prior.fingerprint).revision as number;
      return skip(observation.revision < previousRevision ? 'superseded' : 'conflict');
    }
    const eligibility = learningEligibility(observation);
    const task = observation.taskId ? TASKS.get(observation.taskId) : undefined;
    const cardKey = observation.itemId;
    const card = cardKey ? current.cards[cardKey] : undefined;
    const grade = observation.recallRating;
    let cards = current.cards;
    let xpEarned = 0;
    let elapsedDays = 0;
    if (eligibility.fsrs && task && cardKey && grade) {
      const matches = card ? resolveReviewTask(card, cardKey)?.exercise.id === task.exercise.id
        : cardKey === task.itemId;
      if (matches && (!card || observation.occurredAt >= card.lastReviewAt)) {
        const concept = CONCEPTS.get(task.conceptId)!;
        const meta = ITEM_LOOKUP.get(task.conceptId);
        elapsedDays = card ? (observation.occurredAt - card.lastReviewAt) / MS_PER_DAY : 0;
        const nextCard = card ? reviewFsrsCard(card, grade, observation.occurredAt) : initFsrsCard({
          itemId: cardKey,
          itemType: concept.kind,
          label: meta?.label ?? concept.label,
          meaningVi: meta?.meaningVi ?? task.exercise.promptVi,
          unitId: meta?.unitId ?? (task.exercise.id.startsWith('u0') ? 'unit-0' : 'unit-1'),
          grade,
          now: observation.occurredAt,
        });
        cards = { ...cards, [cardKey]: nextCard };
        xpEarned = computeMemoryWeightedXp(task.exercise.stage, elapsedDays, grade);
      }
    }
    const aiProfile = projectVerifiedProfile(current.aiProfile, observation);
    const skillKey = JSON.stringify([observation.conceptId, observation.skill]);
    const bkt = aiProfile.evidenceSkills?.[skillKey] !== current.aiProfile.evidenceSkills?.[skillKey];
    const elo = aiProfile.evidenceElo !== current.aiProfile.evidenceElo;
    const attempt: AttemptLog | null = task && attemptMeta && eligibility.correct !== null ? {
      clientAttemptId: observation.attemptId,
      exerciseId: task.exercise.id,
      itemIds: cards !== current.cards && cardKey ? [cardKey] : [],
      category: attemptMeta.category,
      stage: task.exercise.stage,
      grade: grade ?? (eligibility.correct ? 3 : 1),
      xpEarned,
      elapsedDays,
      wrongAttempts: attemptMeta.wrongAttempts,
      createdAt: observation.occurredAt,
      provenance: 'verified-evidence-v1',
      outcome: observation.outcome,
    } : null;
    const nextState: SeedLearningState = {
      ...current,
      cards,
      aiProfile,
      attempts: attempt ? [attempt, ...current.attempts] : current.attempts,
      totalXp: current.totalXp + xpEarned,
      learningReceipts: {
        ...current.learningReceipts,
        [key]: {
          fingerprint, outcome: observation.outcome, occurredAt: observation.occurredAt,
          projections: { history: eligibility.history, bkt, elo, fsrs: cards !== current.cards,
            memory: eligibility.memory, engagement: eligibility.engagement },
        },
      },
    };
    storage?.setItem(LEARNING_STORAGE_KEY, JSON.stringify(nextState));
    return { nextState, xpEarned, status: 'accepted' };
  } catch {
    return { nextState: prev, xpEarned: 0, status: 'storage_error' };
  }
}

export function applyExerciseOutcome(
  prev: SeedLearningState,
  params: ExerciseOutcomeInput,
  storage = getLearningStorage()
): CommitResult {
  const task = TASKS.get(params.exercise.id);
  const independent = params.outcome === 'INDEPENDENT_SUCCESS' || params.outcome === 'INDEPENDENT_ERROR';
  const taskBound = params.source === 'learn' || Boolean(params.reviewCardKey &&
    prev.cards[params.reviewCardKey] &&
    resolveReviewTask(prev.cards[params.reviewCardKey], params.reviewCardKey)?.exercise.id === task?.exercise.id);
  const observation: LearningObservation = {
    learnerScope: prev.learnerScope!, source: params.source, sourceId: params.sourceId,
    attemptId: params.attemptId, revision: 0, finality: 'final',
    conceptId: task?.conceptId ?? null, skill: task?.skill ?? null, taskId: task?.exercise.id ?? null,
    itemId: taskBound ? params.reviewCardKey ?? task?.itemId ?? null : null,
    assessment: task?.assessment ?? 'practice',
    recognition: params.outcome === 'RECOGNITION_UNCERTAIN' ? 'uncertain' : 'not_applicable',
    targetVerified: Boolean(task?.evidenceEligible && taskBound),
    assistance: params.assistance, outcome: params.outcome,
    provenance: task?.evidenceEligible ? 'curriculum-rubric' : 'activity',
    rubricVersion: task?.evidenceEligible ? LESSON_RUBRIC_VERSION : null,
    policyVersion: LEARNING_POLICY_VERSION, occurredAt: params.firstObservedAt,
    consent: 'local-learning-metadata', retention: 'metadata-only', novelTask: false,
    recallRating: independent && task?.itemId ? (params.outcome === 'INDEPENDENT_SUCCESS' ? 3 : 1) : null,
  };
  const result = commitLearningObservation(prev, observation, storage, params);
  if (!params.followupOutcome || (result.status !== 'accepted' && result.status !== 'duplicate')) return result;
  const followup = commitLearningObservation(result.nextState, {
    ...observation, attemptId: observation.attemptId + ':repair', recallRating: null,
    outcome: params.followupOutcome, assistance: 'prompt',
  }, storage);
  return { ...result, nextState: followup.nextState, status: followup.status === 'storage_error' ? followup.status : result.status };
}

export function markLessonCompleted(prev: SeedLearningState, lessonId: string, storage = getLearningStorage()) {
  try {
    const raw = storage?.getItem(LEARNING_STORAGE_KEY);
    const current = raw ? decodeLearningState(raw) : prev;
    const nextState = {
      ...current,
      completedLessonIds: Array.from(new Set([...current.completedLessonIds, lessonId])),
      lastCompletedLessonId: lessonId,
      lessonCompletionSeq: (current.lessonCompletionSeq ?? 0) + 1,
    };
    storage?.setItem(LEARNING_STORAGE_KEY, JSON.stringify(nextState));
    return nextState;
  } catch {
    return prev;
  }
}

/**
 * Simulates 30 days of spaced FSRS study on sample Unit 1 items so the user
 * can inspect how Memory-Weighted XP, Retrievability R, and Stage 4 Mastery work.
 */
export function runDemo30DaySimulation(): SeedLearningState {
  const baseNow = Date.now() - 32 * MS_PER_DAY;
  const demoIds = [
    'v-annyeonghaseyo',
    'v-haksaeng',
    'v-seonsaengnim',
    'v-beteunam',
    'v-hanguk',
    'v-hoesawon',
    'g-topic-eun-neun',
    'g-copula-ieyo-yeyo',
  ];

  const cards: Record<string, FsrsCardState> = {};
  const attempts: AttemptLog[] = [];
  let totalXp = 0;

  for (let i = 0; i < demoIds.length; i++) {
    const id = demoIds[i];
    const meta = ITEM_LOOKUP.get(id)!;
    let t = baseNow;
    let card = initFsrsCard({
      itemId: id,
      itemType: id.startsWith('g-') ? 'grammar' : 'vocab',
      label: meta.label,
      meaningVi: meta.meaningVi,
      unitId: meta.unitId,
      grade: 3,
      now: t,
    });
    const xp0 = computeMemoryWeightedXp(1, 0, 3);
    totalXp += xp0;
    attempts.push({
      clientAttemptId: makeUuid(),
      exerciseId: `demo-${id}-0`,
      itemIds: [id],
      category: id.startsWith('g-') ? 'particles' : 'general',
      stage: 1,
      grade: 3,
      xpEarned: xp0,
      elapsedDays: 0,
      wrongAttempts: 0,
      createdAt: t,
    });

    // Simulate scheduled FSRS reviews up to today
    let step = 1;
    while (step <= 4) {
      const gap = nextInterval(card.stability, 0.9);
      const nextT = t + gap * MS_PER_DAY;
      if (nextT > Date.now()) break;
      t = nextT;
      // Give one realistic self-repair (Hard=2) on 2 items to show Stage 3 vs Stage 4 spread
      const grade: FsrsGrade = i >= 6 && step === 2 ? 2 : card.stage === 4 ? 4 : 3;
      const xp = computeMemoryWeightedXp(card.stage, gap, grade);
      totalXp += xp;
      attempts.push({
        clientAttemptId: makeUuid(),
        exerciseId: `demo-${id}-${step}`,
        itemIds: [id],
        category: id.startsWith('g-') ? 'particles' : 'general',
        stage: card.stage,
        grade,
        xpEarned: xp,
        elapsedDays: gap,
        wrongAttempts: grade === 2 ? 1 : 0,
        createdAt: t,
      });
      card = reviewFsrsCard(card, grade, t);
      step++;
    }
    cards[id] = card;
  }

  let aiProfile = createInitialAiProfile();
  const sampleExercises = getAllExercises().slice(0, 14);
  for (let idx = 0; idx < sampleExercises.length; idx++) {
    const ex = sampleExercises[idx];
    const simulatedGrade: FsrsGrade = idx % 5 === 4 ? 2 : 3;
    const simulatedWrongs = simulatedGrade === 2 ? 1 : 0;
    aiProfile = updateAdaptiveAiProfile(aiProfile, ex, simulatedGrade, simulatedWrongs);
  }

  const state: SeedLearningState = {
    cards,
    attempts: attempts.sort((a, b) => b.createdAt - a.createdAt),
    completedLessonIds: ['u0-l1', 'u0-l2', 'u0-l3', 'u1-l1', 'u1-l2'],
    lastCompletedLessonId: 'u1-l2',
    lessonCompletionSeq: 1,
    totalXp,
    streakDays: 14,
    simulatedNowOffsetDays: 0,
    aiProfile,
    recordedTalkEventKeys: [],
  };
  return state;
}
