import { beginnerJourney, type Exercise, type MissionDefinition } from '@seed/schema';
import { getCurriculumTask, LESSON_RUBRIC_VERSION, TASKS } from './concept-catalogue';
import { getAdaptivePractice, isCurriculumAvailable, meetsLessonPrerequisites } from './curriculum';

export { beginnerJourney };

export function getLearningObjective(taskId: string, pilot = false) {
  const task = getCurriculumTask(taskId);
  if (!task) return undefined;
  const practice = getAdaptivePractice(taskId, pilot);
  if (!pilot && !TASKS.has(taskId)) return undefined;
  return {
    id: `objective-${taskId}`, conceptId: task.conceptId, skill: task.skill,
    intent: task.assessment, itemId: task.itemId,
    prerequisites: task.prerequisiteLessonIds,
    rubricVersion: practice?.rubricVersion ?? LESSON_RUBRIC_VERSION,
    contentVersion: practice?.source.version ?? 'seed-baseline-v1',
  };
}

export function getSoundStimulus(exercise: Exercise, pilot: boolean) {
  if (!pilot || exercise.type !== 'hvpt_minimal_pair' ||
      !isCurriculumAvailable(beginnerJourney.soundLab.source, 'pilot') ||
      !['ORIGINAL_SEED', 'LICENSED', 'PUBLIC_DOMAIN'].includes(beginnerJourney.stimulusSource.rights) ||
      beginnerJourney.stimulusSource.split !== 'training') return undefined;
  const concept = getCurriculumTask(exercise.id)?.conceptId;
  const target = exercise.options.find((option) => option.id === exercise.targetOptionId)?.hangul;
  return beginnerJourney.stimuli.find((stimulus) => stimulus.conceptId === concept && stimulus.ko === target);
}

export function isMissionEligible(mission: MissionDefinition, pilot: boolean, completed: readonly string[]) {
  return pilot && isCurriculumAvailable(mission.source, 'pilot') && meetsLessonPrerequisites(mission.prerequisites, completed);
}

export function buildMissionGuidance(mission: MissionDefinition) {
  return [
    `Bối cảnh: ${mission.scenarioVi}`, `Mục tiêu: ${mission.objectiveVi}`,
    `Vai gia sư: ${mission.tutorRoleVi}`, `Vai người học: ${mission.learnerRoleVi}`,
    `Từ đã giới thiệu: ${mission.vocabulary.join(', ')}.`,
    `Cấu trúc đã giới thiệu: ${mission.introducedGrammarVi}`,
    mission.progressionVi, mission.assistanceVi, mission.rubricVi,
    'Dùng mốc mục tiêu để hướng dẫn hội thoại linh hoạt. Cho người học đổi chủ đề và đừng đọc rubric thành tiếng.',
  ].join('\n');
}
