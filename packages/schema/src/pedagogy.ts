import { z } from 'zod';
import { LearningSkillSchema } from './learning-evidence';

export const PedagogyModeSchema = z.enum([
  'TEACH_NEW_CONCEPT', 'GUIDED_PRACTICE', 'INDEPENDENT_RETRIEVAL', 'INDEPENDENT_ASSESSMENT',
  'FREE_CONVERSATION', 'TASK_BASED_CONVERSATION', 'REMEDIAL_PRACTICE', 'CONTRASTIVE_PRACTICE',
  'TRANSFER_ASSESSMENT', 'REVIEW', 'EXPLORATION', 'DIRECT_HELP_REQUEST',
]);

export const PedagogySourceSchema = z.object({
  learnerScope: z.string().min(1), sessionId: z.string().min(1), sourceId: z.string().min(1),
  revision: z.number().int().nonnegative(), conceptId: z.string().nullable(), skill: LearningSkillSchema.nullable(),
  taskId: z.string().nullable(), topic: z.string().nullable(), rubricVersion: z.string().nullable(),
});

export const PedagogyStrategySchema = z.enum([
  'WAIT', 'CONTINUE', 'NO_ACTION', 'ABSTAIN', 'DIRECT_TEACHING', 'ELICIT_RETRIEVAL',
  'PROVIDE_HINT', 'CONTRAST_EXAMPLES', 'ASK_SELF_EXPLANATION', 'REDUCE_ASSISTANCE', 'OFFER_TRANSFER_TASK',
  'RECAST', 'EXPLICIT_CORRECTION', 'ELICIT_SELF_CORRECTION', 'METALINGUISTIC_FEEDBACK',
  'CLARIFY_INTENT', 'REPEAT_ERROR',
]);

export const PedagogyTimingSchema = z.enum([
  'AFTER_TURN', 'NATURAL_PAUSE', 'AFTER_TASK', 'SESSION_REVIEW', 'ON_REQUEST', 'SUPPRESSED', 'EXPIRED',
]);

export const PedagogyActionSchema = z.object({
  id: z.string().min(1), policyVersion: z.literal('seed-pedagogy-v1'), source: PedagogySourceSchema,
  mode: PedagogyModeSchema, strategy: PedagogyStrategySchema, assistance: z.union([
    z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5),
  ]), timing: PedagogyTimingSchema,
  opportunity: z.enum(['observe', 'retrieve', 'repair', 'understand', 'continue', 'transfer', 'none']),
  reason: z.string().min(1), researchIds: z.array(z.string()),
  validity: z.object({ createdAt: z.number().finite().nonnegative(), expiresAt: z.number().finite().nonnegative() }),
});

export type PedagogyMode = z.infer<typeof PedagogyModeSchema>;
export type PedagogySource = z.infer<typeof PedagogySourceSchema>;
export type PedagogyAction = z.infer<typeof PedagogyActionSchema>;
export type PedagogyStrategy = z.infer<typeof PedagogyStrategySchema>;
export type AssistanceLevel = PedagogyAction['assistance'];
