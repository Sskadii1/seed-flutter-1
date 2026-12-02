import { z } from 'zod';
import curriculumJson from '../../../content/curriculum-practice.json';
import unit0 from '../../../content/unit-0-hangul.json';
import unit1 from '../../../content/unit-1-greetings.json';
import { LearningSkillSchema } from './learning-evidence';

const id = z.string().min(1).max(120);
const text = z.string().trim().min(1);
export const ContentProvenanceSchema = z.object({
  rights: z.enum(['ORIGINAL_SEED', 'LICENSED', 'PUBLIC_DOMAIN', 'REFERENCE_ONLY', 'RIGHTS_UNVERIFIED']),
  status: z.enum(['DRAFT', 'MACHINE_VALIDATED', 'NEEDS_LINGUISTIC_REVIEW', 'REVIEWED', 'APPROVED', 'PUBLISHED']),
  origin: id, version: id, approval: id.optional(),
});
export type ContentProvenance = z.infer<typeof ContentProvenanceSchema>;

const form = z.object({ promptVi: text, answers: z.array(text).min(1), explanationVi: text });
const grammar = z.object({
  form: text, meaningVi: text, functionVi: text, selectionVi: text, constraintsVi: text,
  alternativesVi: text, registerVi: text, scopeVi: text,
  prerequisites: z.array(id), contrasts: z.array(id),
  examples: z.array(z.object({ ko: text, vi: text })).min(2),
});

export const AdaptivePracticeSchema = z.object({
  taskId: id, lessonId: id, conceptId: id, skill: LearningSkillSchema,
  itemId: id.optional(), rubricVersion: id,
  titleVi: text, objectiveVi: text, inputLabel: text,
  source: ContentProvenanceSchema,
  training: form, retry: form, transfer: form.extend({ id, rubricVersion: id }),
  cues: z.object({ goal: text, component: text.optional(), rule: text, contrast: text }),
  grammar, missionVi: text,
}).superRefine(({ training, retry, transfer, taskId }, ctx) => {
  if (new Set([training.promptVi, retry.promptVi, transfer.promptVi]).size !== 3 || taskId === transfer.id) {
    ctx.addIssue({ code: 'custom', message: 'Training, retry and transfer require distinct contexts and identities.' });
  }
});

export type AdaptivePractice = z.infer<typeof AdaptivePracticeSchema>;
export type ExactForm = z.infer<typeof form>;

export const CurriculumPilotSchema = z.object({
  source: ContentProvenanceSchema,
  practices: z.array(AdaptivePracticeSchema),
  lessons: z.array(z.object({ id, unit: z.number().int().nonnegative(), titleVi: text,
    prerequisiteLessons: z.array(id), taskIds: z.array(id).min(1), vocabulary: z.array(id) })),
  vocabulary: z.array(z.object({ id, ko: text, vi: text, batchim: z.boolean() })),
  checkpoint: z.object({ id, prerequisiteLessons: z.array(id).min(1),
    forms: z.array(form.extend({ id, formType: z.enum(['recognition', 'recall', 'grammar', 'context']), choices: z.array(text).min(2).optional() })).min(2) }),
}).superRefine((data, ctx) => {
  const unique = (keys: string[]) => new Set(keys).size === keys.length;
  const lessonIds = new Set(data.lessons.map((lesson) => lesson.id));
  const practiceIds = new Set(data.practices.map((entry) => entry.taskId));
  const wordIds = new Set(data.vocabulary.map((entry) => entry.id));
  const publishedLessonIds = new Set([...unit0.lessons, ...unit1.lessons].map((lesson) => lesson.lessonId));
  const lessonById = new Map(data.lessons.map((lesson) => [lesson.id, lesson]));
  const validPrerequisites = (required: string[], visited: string[] = []): boolean => required.every((key) => {
    if (visited.includes(key)) return false;
    const lesson = lessonById.get(key);
    return lesson ? validPrerequisites(lesson.prerequisiteLessons, [...visited, key]) : publishedLessonIds.has(key);
  });
  if (!unique([...data.practices.flatMap((p) => [p.taskId, p.transfer.id]), ...data.checkpoint.forms.map((item) => item.id), data.checkpoint.id]) ||
      !unique([...data.lessons.map((l) => l.id)]) || !unique(data.vocabulary.map((w) => w.id))) {
    ctx.addIssue({ code: 'custom', message: 'Duplicate curriculum identity.' });
  }
  if (data.lessons.some((lesson) => publishedLessonIds.has(lesson.id) || !validPrerequisites(lesson.prerequisiteLessons, [lesson.id]) ||
    lesson.taskIds.some((taskId) => !practiceIds.has(taskId)) || lesson.vocabulary.some((wordId) => !wordIds.has(wordId))) ||
      data.practices.some((practice) => !publishedLessonIds.has(practice.lessonId) && !lessonIds.has(practice.lessonId)) ||
      !validPrerequisites(data.checkpoint.prerequisiteLessons)) {
    ctx.addIssue({ code: 'custom', message: 'Unbound curriculum lesson, task, vocabulary or checkpoint.' });
  }
  if (data.checkpoint.forms.some((item) => item.formType === 'recognition'
    ? !item.choices || !unique(item.choices) || item.answers.length !== 1 || !item.choices.includes(item.answers[0])
    : Boolean(item.choices))) ctx.addIssue({ code: 'custom', message: 'Invalid checkpoint answer choices.' });
});

export const curriculumPilot = CurriculumPilotSchema.parse(curriculumJson);
