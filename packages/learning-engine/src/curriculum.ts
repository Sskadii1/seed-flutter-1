import { curriculumPilot, type AdaptivePractice, type ContentProvenance, type ImeTypingRecallExercise } from '@seed/schema';

export { curriculumPilot };

export function isCurriculumAvailable(source: ContentProvenance, scope: 'production' | 'pilot'): boolean {
  if (source.rights === 'REFERENCE_ONLY' || source.rights === 'RIGHTS_UNVERIFIED') return false;
  return scope === 'pilot' || (source.status === 'PUBLISHED' && Boolean(source.approval));
}

const practices = new Map(curriculumPilot.practices.map((practice) => [practice.taskId, practice]));
const transferTasks = new Map(curriculumPilot.practices.map((practice) => [practice.transfer.id, practice]));

export function getAdaptivePractice(taskId: string | undefined, pilot = false) {
  const entry = taskId ? practices.get(taskId) : undefined;
  if (!entry) return undefined;
  if (entry.taskId === 'u1-l1-ex2' && entry.source.origin === 'seed-phase2-baseline' &&
      entry.source.rights === 'ORIGINAL_SEED' && entry.source.status === 'PUBLISHED') return entry;
  const scope = pilot ? 'pilot' : 'production';
  return isCurriculumAvailable(curriculumPilot.source, scope) && isCurriculumAvailable(entry.source, scope) ? entry : undefined;
}

export function getCurriculumTransfer(id: string | null) {
  return id ? transferTasks.get(id) : undefined;
}

function normalizeExactForm(text: string) {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').replace(/[.!?。]$/u, '').trimEnd();
}

export function matchesCurriculumForm(input: string, accepted: readonly string[]): boolean {
  const normalized = normalizeExactForm(input);
  return normalized !== '' && accepted.some((answer) => normalizeExactForm(answer) === normalized);
}

export function buildCurriculumExercise(practice: AdaptivePractice): ImeTypingRecallExercise {
  return {
    id: practice.taskId, stage: 2, type: 'ime_typing_recall', promptVi: practice.training.promptVi,
    expectedAnswers: practice.training.answers, targetGrammarIds: [practice.conceptId],
    promptHint: practice.cues.rule, explicitExplanation: practice.training.explanationVi,
  };
}

export function meetsLessonPrerequisites(required: readonly string[], completed: readonly string[]) {
  return required.every((lesson) => completed.includes(lesson));
}

export function getPilotLessonForTask(taskId: string) {
  return curriculumPilot.lessons.find((entry) => entry.taskIds.includes(taskId));
}

export interface CurriculumModalityCue {
  conceptId: string;
  objectiveVi: string;
  missionVi: string;
  introducedWords: string[];
  handoff?: {
    objectiveId: string;
    sourceSessionId: string;
    skill: string;
    contentVersion: string;
    intent: 'optional-practice';
    userInitiated: true;
  };
}

export function buildCurriculumCue(practice: AdaptivePractice, sourceSessionId?: string): CurriculumModalityCue {
  const lesson = getPilotLessonForTask(practice.taskId);
  return { conceptId: practice.conceptId, objectiveVi: practice.objectiveVi, missionVi: practice.missionVi,
    handoff: sourceSessionId ? { objectiveId: `objective-${practice.taskId}`, sourceSessionId, skill: practice.skill,
      contentVersion: practice.source.version, intent: 'optional-practice', userInitiated: true } : undefined,
    introducedWords: curriculumPilot.vocabulary.filter((word) => lesson?.vocabulary.includes(word.id)).map((word) => word.ko) };
}

export function isLocalCurriculumPilot(location: { hostname: string; search: string } | undefined) {
  return Boolean(location && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('curriculumPilot') === '1');
}

export function getCheckpointForm(id: string) {
  return curriculumPilot.checkpoint.forms.find((form) => form.id === id);
}
