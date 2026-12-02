import { z } from 'zod';
import data from '../../../content/beginner-journey.json';
import { ContentProvenanceSchema } from './curriculum';
import { LearningSkillSchema } from './learning-evidence';

const text = z.string().trim().min(1);
export const MissionDefinitionSchema = z.object({
  id: text, objectiveId: text, titleVi: text, scenarioVi: text, objectiveVi: text,
  prerequisites: z.array(text).min(1), conceptIds: z.array(text).min(1), skill: LearningSkillSchema,
  tutorRoleVi: text, learnerRoleVi: text, assistanceVi: text, progressionVi: text,
  criteria: z.array(z.object({ id: text, labelVi: text })).min(1),
  rubricVi: text, rubricVersion: text, alternatives: z.array(text).min(1),
  vocabulary: z.array(text), introducedGrammarVi: text, transferVi: text.optional(), source: ContentProvenanceSchema,
});

export const BeginnerJourneySchema = z.object({
  soundLab: z.object({
    id: text, titleVi: text, introVi: text, taskId: text, prerequisites: z.array(text),
    stimulusIds: z.array(text).min(2), source: ContentProvenanceSchema,
  }),
  stimulusSource: z.object({
    speakerId: text, generator: text, method: z.enum(['synthetic-tts', 'human-recording']),
    rights: ContentProvenanceSchema.shape.rights, register: text,
    validation: z.enum(['PILOT_PLAYBACK_ONLY', 'LINGUISTICALLY_REVIEWED']),
    split: z.enum(['training', 'calibration', 'test']),
  }),
  stimuli: z.array(z.object({
    id: text, ko: text, target: text, conceptId: text,
    asset: z.string().regex(/^\/seed-audio\/[a-z0-9-]+\.wav$/),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
  })).min(2),
  missions: z.array(MissionDefinitionSchema),
}).refine((journey) => {
  const ids = [...journey.stimuli.map((entry) => entry.id), ...journey.missions.flatMap((entry) => [entry.id, entry.objectiveId]), journey.soundLab.id];
  return new Set(ids).size === ids.length &&
    journey.soundLab.stimulusIds.every((id) => journey.stimuli.some((entry) => entry.id === id)) &&
    journey.missions.every((mission) => new Set(mission.criteria.map((criterion) => criterion.id)).size === mission.criteria.length);
}, 'Invalid or duplicate journey references');

export type MissionDefinition = z.infer<typeof MissionDefinitionSchema>;
export const beginnerJourney = BeginnerJourneySchema.parse(data);
