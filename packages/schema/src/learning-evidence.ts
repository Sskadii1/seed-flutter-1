import { z } from 'zod';

export const LearningOutcomeSchema = z.enum([
  'EXPOSURE', 'DEMONSTRATION_REPETITION', 'INDEPENDENT_SUCCESS', 'INDEPENDENT_ERROR',
  'ASSISTED_SUCCESS', 'GUIDED_REPAIR', 'SELF_CORRECTION', 'CONFIRMED_ERROR',
  'TRANSFER_SUCCESS', 'RECOGNITION_UNCERTAIN', 'NO_RESPONSE', 'COMPLETION_ONLY',
]);

export const LearningSkillSchema = z.enum([
  'grammar-recognition', 'written-production', 'spoken-production', 'listening-discrimination',
  'audio-to-writing', 'form-to-meaning', 'meaning-to-form', 'hangul-construction',
  'contextual-interpretation',
]);

const Id = z.string().min(1).max(220);
export const LearningObservationSchema = z.object({
  learnerScope: Id,
  attemptId: Id,
  source: z.enum(['learn', 'review', 'board', 'talk']),
  sourceId: Id,
  revision: z.number().int().nonnegative(),
  finality: z.enum(['final', 'interim', 'unknown']),
  conceptId: Id.nullable(),
  skill: LearningSkillSchema.nullable(),
  itemId: Id.nullable(),
  taskId: Id.nullable(),
  assessment: z.enum(['recognition', 'recall', 'production', 'transfer', 'practice', 'exposure']),
  recognition: z.enum(['verified', 'uncertain', 'unknown', 'not_applicable']),
  targetVerified: z.boolean(),
  assistance: z.enum(['none', 'prompt', 'model', 'unknown']),
  outcome: LearningOutcomeSchema,
  provenance: z.enum(['curriculum-rubric', 'verified-ink', 'verified-acoustic', 'provider-transcript', 'activity']),
  rubricVersion: Id.nullable(),
  policyVersion: Id,
  occurredAt: z.number().finite().nonnegative(),
  consent: z.enum(['local-learning-metadata', 'session-only']),
  retention: z.literal('metadata-only'),
  novelTask: z.boolean().default(false),
  recallRating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable().default(null),
});

export type LearningObservation = z.infer<typeof LearningObservationSchema>;
export type LearningOutcome = z.infer<typeof LearningOutcomeSchema>;
export type LearningSkill = z.infer<typeof LearningSkillSchema>;

const Count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const Nonnegative = z.number().finite().nonnegative();
const Epoch = Nonnegative.max(8.64e15);
const Stage = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const Probability = z.number().finite().min(0).max(1);
const Elo = z.number().finite().min(600).max(1800);

export const PersistedFsrsCardSchema = z.object({
  itemId: Id, itemType: z.enum(['vocab', 'grammar', 'phoneme', 'hangul']),
  label: z.string(), meaningVi: z.string(), unitId: Id, stage: Stage,
  stability: z.number().finite().positive(), difficulty: z.number().finite().min(1).max(10),
  reps: Count, lapses: Count, lastReviewAt: Epoch, dueAt: Epoch, lastElapsedDays: Nonnegative.optional(),
  schedulerPolicyVersion: z.string().optional(), parameterSet: z.string().optional(),
  reviewPhase: z.enum(['learning', 'relearning', 'review']).optional(),
}).refine((card) => card.lapses <= card.reps && card.dueAt >= card.lastReviewAt);

export const PersistedAttemptSchema = z.object({
  clientAttemptId: Id, exerciseId: Id, itemIds: z.array(Id),
  category: z.enum(['3way_stop', 'vowel_pair', 'batchim_nl', 'particles', 'general']),
  stage: Stage, grade: Stage, xpEarned: Nonnegative, elapsedDays: Nonnegative,
  wrongAttempts: Count, createdAt: Epoch,
  provenance: z.literal('verified-evidence-v1').optional(), outcome: LearningOutcomeSchema.optional(),
});

const LegacySkill = z.enum([
  'kc_phonetics_3way', 'kc_phonetics_vowel_batchim', 'kc_morph_particles',
  'kc_lexicon_hanja', 'kc_productive_orthography',
]);
export const PersistedLegacySkillSchema = z.object({
  kcId: LegacySkill, labelVi: z.string(), pKnown: Probability, attempts: Count,
  recentDelta: z.number().finite().min(-1).max(1),
});
export const PersistedEvidenceSkillSchema = z.object({
  conceptId: Id, skill: LearningSkillSchema, pKnown: Probability, attempts: Count,
  recentDelta: z.number().finite().min(-1).max(1), lastObservedAt: Epoch,
});
export const PersistedSkillEloSchema = z.object({ rating: Elo, responses: Count, lastObservedAt: Epoch });

export const PersistedProfileSchema = z.object({
  eloRating: Elo, totalResponses: Count, itemDifficulties: z.record(z.number().finite()),
  itemResponseCounts: z.record(Count), skills: z.record(LegacySkill, PersistedLegacySkillSchema),
  lastRecommendationVi: z.string(), evidenceModelVersion: Id.optional(),
  evidenceSkills: z.record(PersistedEvidenceSkillSchema).optional(),
  evidenceElo: z.record(LearningSkillSchema, PersistedSkillEloSchema).optional(),
});

export const PersistedLearningReceiptSchema = z.object({
  fingerprint: z.string().min(1), outcome: LearningOutcomeSchema, occurredAt: Epoch,
  projections: z.object({
    history: z.boolean(), bkt: z.boolean(), elo: z.boolean(), fsrs: z.boolean(),
    memory: z.boolean(), engagement: z.boolean(),
  }),
});

export const PersistedRankerDecisionSchema = z.object({
  policyVersion: Id, intent: z.enum(['general', 'listening']), eligibleIds: z.array(Id),
  selections: z.array(z.object({ taskId: Id, reason: z.string() })), occurredAt: Epoch,
});

export const LearningSnapshotFields = z.object({
  completedLessonIds: z.array(Id), lastCompletedLessonId: Id.optional(),
  lessonCompletionSeq: Count.optional(), totalXp: Nonnegative, streakDays: Count,
  simulatedNowOffsetDays: z.number().finite().min(-99_000_000).max(99_000_000),
  learnerScope: Id, historicalIntegrity: z.enum(['legacy-provenance-incomplete', 'new']),
  recordedWonderEventKeys: z.array(Id).optional(), recordedTalkEventKeys: z.array(Id).optional(),
}).shape;
