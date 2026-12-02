import { beginnerJourney, getCurriculumTask, isCurriculumAvailable, meetsLessonPrerequisites } from '@seed/learning-engine';
import type { ActiveLessonSession } from './LessonPlayerModal';

export function buildSoundLabSession(pilot: boolean, completed: readonly string[]): ActiveLessonSession | undefined {
  const lab = beginnerJourney.soundLab;
  if (!pilot || !isCurriculumAvailable(lab.source, 'pilot') || !meetsLessonPrerequisites(lab.prerequisites, completed)) return undefined;
  const task = getCurriculumTask(lab.taskId);
  if (!task) return undefined;
  return {
    id: lab.id, title: lab.titleVi, subtitle: lab.introVi,
    explicitRules: [{ title: lab.titleVi, summaryVi: lab.introVi, vietnameseTrap: '' }],
    vocabPreview: [], exercises: [task.exercise], soundPreviewIds: lab.stimulusIds,
    curriculumPilot: true, practiceOnly: true,
  };
}
