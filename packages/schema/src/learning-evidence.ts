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
