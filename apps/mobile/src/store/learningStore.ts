import {
  unit0Data,
  unit1Data,
  type AdaptiveAiProfile,
  type AttemptLog,
  type ErrorCategory,
  type Exercise,
  LearningObservationSchema,
  LearningSnapshotFields,
  PersistedAttemptSchema,
  PersistedEvidenceSkillSchema,
  PersistedFsrsCardSchema,
  PersistedLearningReceiptSchema,
  PersistedLegacySkillSchema,
  PersistedProfileSchema,
  PersistedRankerDecisionSchema,
  PersistedSkillEloSchema,
  LearningSkillSchema,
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
  TOPIC_TRANSFER,
  getAdaptivePractice,
  getCurriculumTask,
  getCurriculumTransfer,
  matchesCurriculumForm,
  curriculumPilot,
  getCheckpointForm,
  getPilotLessonForTask,
  isCurriculumAvailable,
  meetsLessonPrerequisites,
  LEARNING_POLICY_VERSION,
  LESSON_RUBRIC_VERSION,
  learningEligibility,
  learningReceiptKey,
  observationFingerprint,
  projectVerifiedProfile,
  resolveReviewTask,
} from '@seed/learning-engine';

export interface SeedLearningState {
  recovery?: { status: 'degraded' | 'recovery-required'; fields: string[] };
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
export const CURRICULUM_PILOT_STORAGE_KEY = 'seed_korean_curriculum_pilot_v1';
const CURRICULUM_PILOT_LEARNER = 'local-curriculum-pilot-v1';

export interface RankerDecision {
  policyVersion: string;
  intent: 'general' | 'listening';
  eligibleIds: string[];
  selections: Array<{ taskId: string; reason: string }>;
  occurredAt: number;
}

export function recordRankerDecision(prev: SeedLearningState, decision: RankerDecision, storage = getLearningStorage()) {
  try {
    const current = readLearningState(storage, prev);
    if (current.recovery) return current;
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

const unavailableStorage: LearningStorage = {
  getItem() { throw new Error('Learner storage unavailable'); },
  setItem() { throw new Error('Learner storage unavailable'); },
};

export function getLearningStorage(): LearningStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return unavailableStorage;
  }
}

export async function withLearnerLock<Result>(commit: () => Result, pilot = false): Promise<Result> {
  const locks = globalThis.navigator?.locks;
  const name = pilot ? CURRICULUM_PILOT_STORAGE_KEY : 'seed-learning-state-v1';
  return locks ? locks.request(name, () => commit()) : commit();
}

export function hasLegacyCurriculumPilotHistory(state: SeedLearningState): boolean {
  if (state.completedLessonIds.some((id) => curriculumPilot.lessons.some((lesson) => lesson.id === id))) return true;
  return Object.values(state.learningReceipts ?? {}).some((receipt) => {
    const observation = readJson(receipt.fingerprint);
    if (!isRecord(observation)) return false;
    const practice = typeof observation.taskId === 'string' ? getAdaptivePractice(observation.taskId, true) : undefined;
    const transfer = typeof observation.taskId === 'string' ? getCurriculumTransfer(observation.taskId) : undefined;
    return observation.sourceId === curriculumPilot.checkpoint.id ||
      curriculumPilot.lessons.some((lesson) => lesson.id === observation.sourceId) ||
      (practice?.source.origin === 'seed-phase2.5' && observation.rubricVersion === practice.rubricVersion) ||
      transfer?.source.origin === 'seed-phase2.5';
  });
}

// Previous versions allowed pilot writes in the ordinary profile. Preserve the
// original bytes and import a copy, rekeying the receipts to the pilot learner.
export function getCurriculumPilotStorage(storage = getLearningStorage()): LearningStorage | undefined {
  if (!storage) return undefined;
  return {
    getItem() {
      const raw = storage.getItem(CURRICULUM_PILOT_STORAGE_KEY);
      if (raw !== null) return raw;
      const baseline = loadLearningState(storage);
      if (baseline.recovery) return storage.getItem(LEARNING_STORAGE_KEY);
      const seed = hasLegacyCurriculumPilotHistory(baseline) ? baseline : {
        ...createInitialState(),
        completedLessonIds: baseline.completedLessonIds.filter((id) =>
          [...unit0Data.lessons, ...unit1Data.lessons].some((lesson) => lesson.lessonId === id)),
      };
      const learningReceipts = Object.fromEntries(Object.values(seed.learningReceipts ?? {}).map((receipt) => {
        const observation = LearningObservationSchema.parse({
          ...JSON.parse(receipt.fingerprint), occurredAt: receipt.occurredAt, learnerScope: CURRICULUM_PILOT_LEARNER,
        });
        return [learningReceiptKey(observation), { ...receipt, fingerprint: observationFingerprint(observation) }];
      }));
      return JSON.stringify({ ...seed, learnerScope: CURRICULUM_PILOT_LEARNER, learningReceipts });
    },
    setItem(_key, value) {
      storage.setItem(CURRICULUM_PILOT_STORAGE_KEY, value);
    },
  };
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

type Validator<T> = { safeParse(input: unknown): { success: true; data: T } | { success: false } };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readJson(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return undefined; }
}

function decodeLearningState(raw: string): SeedLearningState {
  const parsed = readJson(raw);
  const state = createInitialState();
  if (!isRecord(parsed)) {
    return { ...state, recovery: { status: 'recovery-required', fields: [parsed === undefined ? 'json' : 'snapshot'] } };
  }
  const legacy = parsed.evidenceVersion === undefined;
  if (!legacy && parsed.evidenceVersion !== 1) {
    const version = parsed.evidenceVersion;
    const field = typeof version === 'number' && Number.isInteger(version) && version > 1 ? 'future-version' : 'unsupported-version';
    return { ...state, recovery: { status: 'recovery-required', fields: [field] } };
  }

  const damaged = new Set<string>();
  const knownFields = new Set([...Object.keys(state), 'rankerHistory']);
  if (legacy && !Object.keys(parsed).some((key) => knownFields.has(key))) {
    return { ...state, recovery: { status: 'recovery-required', fields: ['snapshot'] } };
  }
  if (Object.keys(parsed).some((key) => !knownFields.has(key))) damaged.add('unknown-fields');
  function field<T>(name: string, value: unknown, schema: Validator<T>, fallback: T, optional = false): T {
    if (value === undefined && optional) return fallback;
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    damaged.add(name);
    return fallback;
  }
  function entries<T>(name: string, value: unknown, schema: Validator<T>,
    matches: (key: string, item: T) => boolean = () => true, optional = false): Record<string, T> {
    if (value === undefined && optional) return {};
    if (!isRecord(value)) {
      damaged.add(name);
      return {};
    }
    const valid: Array<[string, T]> = [];
    for (const [key, item] of Object.entries(value)) {
      const result = schema.safeParse(item);
      if (key && !Object.hasOwn(Object.prototype, key) && result.success && matches(key, result.data)) {
        valid.push([key, result.data]);
      } else damaged.add(name);
    }
    return Object.fromEntries(valid);
  }
  function list<T>(name: string, value: unknown, schema: Validator<T>, optional = false): T[] {
    if (value === undefined && optional) return [];
    if (!Array.isArray(value)) {
      damaged.add(name);
      return [];
    }
    const valid: T[] = [];
    for (const item of value) {
      const result = schema.safeParse(item);
      if (result.success) valid.push(result.data);
      else damaged.add(name);
    }
    return valid;
  }

  const fields = LearningSnapshotFields;
  state.learnerScope = field('learnerScope', parsed.learnerScope, fields.learnerScope, state.learnerScope!, legacy);
  state.historicalIntegrity = legacy ? 'legacy-provenance-incomplete' : field(
    'historicalIntegrity', parsed.historicalIntegrity, fields.historicalIntegrity, 'legacy-provenance-incomplete');
  state.cards = entries('cards', parsed.cards, PersistedFsrsCardSchema, (key, card) => key === card.itemId, legacy);
  state.attempts = list('attempts', parsed.attempts, PersistedAttemptSchema, legacy);
  state.completedLessonIds = list('completedLessonIds', parsed.completedLessonIds, fields.completedLessonIds.element, legacy);
  state.lastCompletedLessonId = field('lastCompletedLessonId', parsed.lastCompletedLessonId, fields.lastCompletedLessonId, undefined);
  if (state.lastCompletedLessonId && !state.completedLessonIds.includes(state.lastCompletedLessonId)) {
    damaged.add('lastCompletedLessonId');
    state.lastCompletedLessonId = undefined;
  }
  state.lessonCompletionSeq = field('lessonCompletionSeq', parsed.lessonCompletionSeq, fields.lessonCompletionSeq, 0, true);
  state.totalXp = field('totalXp', parsed.totalXp, fields.totalXp, state.totalXp, legacy);
  state.streakDays = field('streakDays', parsed.streakDays, fields.streakDays, state.streakDays, legacy);
  state.simulatedNowOffsetDays = field('simulatedNowOffsetDays', parsed.simulatedNowOffsetDays, fields.simulatedNowOffsetDays,
    state.simulatedNowOffsetDays, legacy);
  state.rankerHistory = parsed.rankerHistory === undefined ? undefined : list('rankerHistory', parsed.rankerHistory, PersistedRankerDecisionSchema);
  state.recordedWonderEventKeys = list('recordedWonderEventKeys', parsed.recordedWonderEventKeys, fields.recordedWonderEventKeys.unwrap().element, true);
  state.recordedTalkEventKeys = list('recordedTalkEventKeys', parsed.recordedTalkEventKeys, fields.recordedTalkEventKeys.unwrap().element, true);

  const profile = state.aiProfile;
  const profileValue = parsed.aiProfile;
  if (isRecord(profileValue)) {
    const schema = PersistedProfileSchema.shape;
    profile.eloRating = field('aiProfile.eloRating', profileValue.eloRating, schema.eloRating, profile.eloRating);
    profile.totalResponses = field('aiProfile.totalResponses', profileValue.totalResponses, schema.totalResponses, profile.totalResponses);
    profile.lastRecommendationVi = field('aiProfile.lastRecommendationVi', profileValue.lastRecommendationVi,
      schema.lastRecommendationVi, profile.lastRecommendationVi);
    profile.itemDifficulties = entries('aiProfile.itemDifficulties', profileValue.itemDifficulties, schema.itemDifficulties.valueSchema);
    profile.itemResponseCounts = entries('aiProfile.itemResponseCounts', profileValue.itemResponseCounts, schema.itemResponseCounts.valueSchema);
    const skills = entries('aiProfile.skills', profileValue.skills, PersistedLegacySkillSchema, (key, skill) => key === skill.kcId);
    for (const baseSkill of Object.values(profile.skills)) {
      const persisted = skills[baseSkill.kcId];
      if (persisted) profile.skills[baseSkill.kcId] = persisted;
      else damaged.add('aiProfile.skills');
    }
    const modelVersion = field('aiProfile.evidenceModelVersion', profileValue.evidenceModelVersion, schema.evidenceModelVersion, undefined);
    if (modelVersion !== undefined) profile.evidenceModelVersion = modelVersion;
    if (profileValue.evidenceSkills !== undefined) {
      profile.evidenceSkills = entries('aiProfile.evidenceSkills', profileValue.evidenceSkills, PersistedEvidenceSkillSchema,
        (key, skill) => key === JSON.stringify([skill.conceptId, skill.skill]));
    }
    if (profileValue.evidenceElo !== undefined) {
      profile.evidenceElo = entries('aiProfile.evidenceElo', profileValue.evidenceElo, PersistedSkillEloSchema,
        (key) => LearningSkillSchema.safeParse(key).success);
    }
  } else if (profileValue !== undefined || !legacy) damaged.add('aiProfile');

  // Check only projections that can be attributed to v1 receipts. Historical totals may predate them.
  const cardCounts = new Map<string, number>();
  const bktCounts = new Map<string, number>();
  const eloCounts = new Map<string, number>();
  const receiptAttempts = new Set<string>();
  const increment = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  state.learningReceipts = entries('learningReceipts', parsed.learningReceipts, PersistedLearningReceiptSchema, (key, receipt) => {
    const payload = readJson(receipt.fingerprint);
    if (!isRecord(payload)) return false;
    const normalized = LearningObservationSchema.safeParse({ ...payload, occurredAt: receipt.occurredAt });
    if (!normalized.success) return false;
    const observation = normalized.data;
    if (key !== learningReceiptKey(observation) || observation.learnerScope !== state.learnerScope ||
        observation.finality !== 'final' || observation.consent !== 'local-learning-metadata' ||
        observation.outcome !== receipt.outcome) return false;

    const { projections } = receipt;
    const eligible = learningEligibility(observation);
    const skillKey = JSON.stringify([observation.conceptId, observation.skill]);
    const card = observation.itemId ? state.cards[observation.itemId] : undefined;
    if (projections.history !== eligible.history || projections.memory !== eligible.memory ||
        projections.engagement !== eligible.engagement ||
        (projections.fsrs && (!eligible.fsrs || !card || card.lastReviewAt < receipt.occurredAt)) ||
        (projections.bkt && (!eligible.bkt || (profile.evidenceSkills?.[skillKey]?.lastObservedAt ?? -1) < receipt.occurredAt)) ||
        (projections.elo && (!eligible.elo || !observation.skill ||
          (profile.evidenceElo?.[observation.skill]?.lastObservedAt ?? -1) < receipt.occurredAt))) damaged.add('projections');
    if (projections.fsrs && observation.itemId) increment(cardCounts, observation.itemId);
    if (projections.bkt) increment(bktCounts, skillKey);
    if (projections.elo && observation.skill) increment(eloCounts, observation.skill);
    receiptAttempts.add(JSON.stringify([observation.attemptId, observation.taskId, observation.outcome, receipt.occurredAt]));
    return true;
  }, legacy);
  if ([...cardCounts].some(([key, count]) => (state.cards[key]?.reps ?? 0) < count) ||
      Object.entries(profile.evidenceSkills ?? {}).some(([key, skill]) => skill.attempts !== bktCounts.get(key)) ||
      Object.entries(profile.evidenceElo ?? {}).some(([key, elo]) => elo.responses !== eloCounts.get(key)) ||
      state.attempts.some((attempt) => attempt.provenance === 'verified-evidence-v1' && !receiptAttempts.has(
        JSON.stringify([attempt.clientAttemptId, attempt.exerciseId, attempt.outcome, attempt.createdAt])))) {
    damaged.add('projections');
  }
  if (legacy && parsed.learningReceipts !== undefined) damaged.add('evidenceVersion');
  if (damaged.size) state.recovery = { status: 'degraded', fields: [...damaged] };
  return state;
}

function readLearningState(storage: LearningStorage | undefined, fallback: SeedLearningState): SeedLearningState {
  try {
    const raw = storage?.getItem(LEARNING_STORAGE_KEY);
    return raw == null ? fallback : decodeLearningState(raw);
  } catch {
    return { ...fallback, recovery: { status: 'recovery-required', fields: ['storage'] } };
  }
}

export function loadLearningState(storage = getLearningStorage()): SeedLearningState {
  // The original key is the quarantine. Read-only recovery never replaces it or needs extra quota.
  return readLearningState(storage, createInitialState());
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
  followupAssistance?: LearningObservation['assistance'];
  transferResponse?: { answer: string; occurredAt: number };
  practiceRubricVersion?: string;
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
    const current = readLearningState(storage, prev);
    const skip = (status: CommitResult['status']): CommitResult => ({ nextState: current, xpEarned: 0, status });
    if (current.recovery) return skip('storage_error');
    if (observation.learnerScope !== current.learnerScope) return skip('conflict');
    const key = learningReceiptKey(observation);
    const fingerprint = observationFingerprint(observation);
    const prior = current.learningReceipts?.[key];
    if (prior) {
      if (prior.fingerprint === fingerprint) return skip('duplicate');
      const previousRevision = JSON.parse(prior.fingerprint).revision as number;
      return skip(observation.revision < previousRevision ? 'superseded' : 'conflict');
    }
    const checkpoint = curriculumPilot.checkpoint;
    if (observation.sourceId === checkpoint.id || observation.taskId === checkpoint.id ||
        (observation.taskId && getCheckpointForm(observation.taskId))) {
      const opening = observation.taskId === checkpoint.id && observation.attemptId === `${checkpoint.id}:open` &&
        observation.assessment === 'exposure' && observation.outcome === 'EXPOSURE';
      const response = observation.taskId && getCheckpointForm(observation.taskId) && observation.assistance === 'none' &&
        observation.assessment === 'practice' && (observation.outcome === 'INDEPENDENT_SUCCESS' || observation.outcome === 'INDEPENDENT_ERROR') &&
        hasCurriculumExposure(current, checkpoint.id) && !hasCurriculumExposure(current, observation.taskId);
      if (observation.source !== 'learn' || observation.sourceId !== checkpoint.id ||
          !isCurriculumAvailable(curriculumPilot.source, 'pilot') ||
          !meetsLessonPrerequisites(checkpoint.prerequisiteLessons, current.completedLessonIds) ||
          observation.provenance !== 'activity' || observation.targetVerified || observation.itemId ||
          observation.recallRating !== null || !(opening || response)) return skip('ineligible');
    }
    const transferPractice = getCurriculumTransfer(observation.taskId);
    const candidate = observation.taskId ? getAdaptivePractice(observation.taskId, true) : undefined;
    const practice = transferPractice ?? (candidate?.rubricVersion === observation.rubricVersion ? candidate : undefined);
    if (practice && practice.source.origin !== 'seed-phase2-baseline') {
      const lesson = getPilotLessonForTask(practice.taskId);
      const card = observation.itemId && current.cards[observation.itemId];
      const bound = observation.source === 'review'
        ? !transferPractice && card && resolveReviewTask(card, observation.itemId!, true)?.exercise.id === practice.taskId
        : observation.source === 'learn' && observation.sourceId === lesson?.id;
      if (!bound || !lesson || !getAdaptivePractice(practice.taskId, true) ||
          !meetsLessonPrerequisites(lesson.prerequisiteLessons, current.completedLessonIds)) return skip('ineligible');
    }
    if (transferPractice) {
      const opening = observation.assessment === 'exposure' && observation.outcome === 'EXPOSURE';
      if (opening) {
        if (observation.source !== 'learn' || !observation.attemptId.endsWith(':transfer-open') ||
            observation.targetVerified || observation.recallRating !== null || observation.provenance !== 'activity' ||
            hasCurriculumExposure(current, transferPractice.transfer.id)) return skip('ineligible');
      } else {
        const suffix = ':transfer';
        const parentId = observation.attemptId.slice(0, -suffix.length);
        const parent = current.learningReceipts?.[learningReceiptKey({ ...observation, attemptId: parentId })];
        const exposed = current.learningReceipts?.[learningReceiptKey({ ...observation, attemptId: `${parentId}:transfer-open` })];
        const payload = parent && readJson(parent.fingerprint);
        const exposure = exposed && readJson(exposed.fingerprint);
        if (!observation.attemptId.endsWith(suffix) || !parent?.projections.bkt || parent.outcome !== 'INDEPENDENT_SUCCESS' ||
            !isRecord(payload) || payload.taskId !== transferPractice.taskId || payload.rubricVersion !== transferPractice.rubricVersion ||
            observation.occurredAt < parent.occurredAt || !exposed || !isRecord(exposure) ||
            exposure.taskId !== transferPractice.transfer.id || exposed.occurredAt > observation.occurredAt ||
            !learningEligibility(observation).bkt) return skip('ineligible');
      }
    }
    const eligibility = learningEligibility(observation);
    const task = observation.taskId ? getCurriculumTask(observation.taskId) : undefined;
    const cardKey = observation.itemId;
    const card = cardKey ? current.cards[cardKey] : undefined;
    const grade = observation.recallRating;
    let cards = current.cards;
    let xpEarned = 0;
    let elapsedDays = 0;
    if (eligibility.fsrs && task && cardKey && grade) {
      const matches = card ? resolveReviewTask(card, cardKey, true)?.exercise.id === task.exercise.id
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
          unitId: meta?.unitId ?? `unit-${getPilotLessonForTask(task.exercise.id)?.unit ?? (task.exercise.id.startsWith('u0') ? 0 : 1)}`,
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
  if (params.source === 'learn' && params.sourceId === curriculumPilot.checkpoint.id && getCheckpointForm(params.exercise.id)) {
    return commitLearningObservation(prev, {
      ...curriculumActivity(prev, params.attemptId, params.sourceId, params.exercise.id, params.firstObservedAt),
      assessment: 'practice', assistance: params.assistance,
      outcome: params.outcome,
    }, storage);
  }
  const task = getCurriculumTask(params.exercise.id);
  const practice = getAdaptivePractice(params.exercise.id, true);
  const practiceRubric = practice && (params.practiceRubricVersion === practice.rubricVersion || !TASKS.has(params.exercise.id))
    ? practice.rubricVersion : LESSON_RUBRIC_VERSION;
  const independent = params.outcome === 'INDEPENDENT_SUCCESS' || params.outcome === 'INDEPENDENT_ERROR';
  const taskBound = params.source === 'learn' || Boolean(params.reviewCardKey &&
    prev.cards[params.reviewCardKey] &&
    resolveReviewTask(prev.cards[params.reviewCardKey], params.reviewCardKey, true)?.exercise.id === task?.exercise.id);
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
    rubricVersion: task?.evidenceEligible ? practiceRubric : null,
    policyVersion: LEARNING_POLICY_VERSION, occurredAt: params.firstObservedAt,
    consent: 'local-learning-metadata', retention: 'metadata-only', novelTask: false,
    recallRating: independent && task?.itemId ? (params.outcome === 'INDEPENDENT_SUCCESS' ? 3 : 1) : null,
  };
  const result = commitLearningObservation(prev, observation, storage, params);
  if (result.status !== 'accepted' && result.status !== 'duplicate') return result;
  if (params.followupOutcome) {
    const followup = commitLearningObservation(result.nextState, {
      ...observation, attemptId: observation.attemptId + ':repair', recallRating: null,
      outcome: params.followupOutcome, assistance: params.followupAssistance ?? 'prompt',
    }, storage);
    return { ...result, nextState: followup.nextState, status: followup.status === 'storage_error' ? followup.status : result.status };
  }
  if (params.transferResponse && params.source === 'learn' && practice && practice.rubricVersion === practiceRubric &&
      params.outcome === 'INDEPENDENT_SUCCESS' && params.assistance === 'none' && params.transferResponse.answer.trim()) {
    const transfer = commitLearningObservation(result.nextState, {
      ...observation, taskId: practice.transfer.id, novelTask: true, assessment: 'transfer', itemId: null,
      attemptId: observation.attemptId + ':transfer', rubricVersion: practice.transfer.rubricVersion,
      outcome: matchesCurriculumForm(params.transferResponse.answer, practice.transfer.answers) ? 'TRANSFER_SUCCESS' : 'INDEPENDENT_ERROR',
      occurredAt: params.transferResponse.occurredAt, recallRating: null,
    }, storage);
    return { ...result, nextState: transfer.nextState, status: transfer.status === 'storage_error' ? transfer.status : result.status };
  }
  return result;
}

export function hasTopicTransferAttempt(state: SeedLearningState): boolean {
  return hasCurriculumExposure(state, TOPIC_TRANSFER.id);
}

export function hasCurriculumExposure(state: SeedLearningState, taskId: string): boolean {
  return Object.values(state.learningReceipts ?? {}).some((receipt) => {
    const payload = readJson(receipt.fingerprint);
    return isRecord(payload) && payload.taskId === taskId;
  });
}

export function reserveTopicTransfer(state: SeedLearningState, attemptId: string, sourceId: string,
  now = Date.now(), storage = getLearningStorage()): CommitResult {
  return reserveCurriculumTransfer(state, TOPIC_TRANSFER.trainingId, attemptId, sourceId, now, storage);
}

export function reserveCurriculumTransfer(state: SeedLearningState, taskId: string, attemptId: string, sourceId: string,
  now = Date.now(), storage = getLearningStorage()): CommitResult {
  const practice = getAdaptivePractice(taskId, true);
  if (!practice) return { nextState: state, xpEarned: 0, status: 'ineligible' };
  // Reserve before showing the item so closing or refreshing the exercise cannot make a seen item novel again.
  return commitLearningObservation(state, {
    ...curriculumActivity(state, `${attemptId}:transfer-open`, sourceId, practice.transfer.id, now),
    conceptId: practice.conceptId, skill: practice.skill,
  }, storage);
}

export function reserveCurriculumCheckpoint(state: SeedLearningState, now = Date.now(), storage = getLearningStorage()): CommitResult {
  const id = curriculumPilot.checkpoint.id;
  return commitLearningObservation(state, curriculumActivity(state, `${id}:open`, id, id, now), storage);
}

function curriculumActivity(state: SeedLearningState, attemptId: string, sourceId: string, taskId: string,
  occurredAt: number): LearningObservation {
  return {
    learnerScope: state.learnerScope!, attemptId, source: 'learn', sourceId, taskId,
    revision: 0, finality: 'final', conceptId: null, skill: null,
    itemId: null, assessment: 'exposure', recognition: 'not_applicable',
    targetVerified: false, assistance: 'none', outcome: 'EXPOSURE', provenance: 'activity',
    rubricVersion: null, policyVersion: LEARNING_POLICY_VERSION, occurredAt,
    consent: 'local-learning-metadata', retention: 'metadata-only', novelTask: false, recallRating: null,
  };
}

export function markLessonCompleted(prev: SeedLearningState, lessonId: string, storage = getLearningStorage()) {
  try {
    const current = readLearningState(storage, prev);
    if (current.recovery) return current;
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
