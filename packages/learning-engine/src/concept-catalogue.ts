import { unit0Data, unit1Data, type Exercise, type LearningSkill } from '@seed/schema';
import { buildCurriculumExercise, curriculumPilot, getAdaptivePractice } from './curriculum';

export const CONCEPT_CATALOGUE_VERSION = 'seed-concepts-v1';
export const LESSON_RUBRIC_VERSION = 'seed-curriculum-rubric-v1';
export const TOPIC_PARTICLE_TASK_ID = 'u1-l1-ex2';
const topicPractice = curriculumPilot.practices.find((entry) => entry.taskId === TOPIC_PARTICLE_TASK_ID)!;
export const TOPIC_TRANSFER = {
  ...topicPractice.transfer, trainingId: TOPIC_PARTICLE_TASK_ID,
  conceptId: topicPractice.conceptId, skill: topicPractice.skill, answer: topicPractice.transfer.answers[0],
} as const;

export const TOPIC_RETRY = {
  ...topicPractice.retry, answer: topicPractice.retry.answers[0],
} as const;

const vocab = [
  ...unit1Data.vocabulary.map((v) => [v.id, v.hangul] as const),
  ['v-namu', '나무'], ['v-bada', '바다'], ['v-uisa', '의사'], ['v-hangugeo', '한국어'],
  ['v-coffee-two-cups', '커피 두 잔'], ['v-one-cup', '한 잔'],
  ...curriculumPilot.vocabulary.map(({ id, ko }) => [id, ko] as const),
] as const;
const concepts = [
  ['hangul-block-o', 'Khối âm tiết 오', 'hangul'],
  ['hangul-initial-series', 'Phụ âm đầu trong khối', 'hangul'],
  ['hangul-compound-vowel', 'Nguyên âm phức trong khối', 'hangul'],
  ['hangul-double-batchim', 'Cụm phụ âm cuối kép', 'hangul'],
  ['p-vowel-eo-o', 'ㅓ / ㅗ', 'phoneme'], ['p-vowel-eu-u', 'ㅡ / ㅜ', 'phoneme'],
  ['p-stop-coronal', '달 / 딸 / 탈', 'phoneme'], ['p-stop-labial', '불 / 뿔 / 풀', 'phoneme'],
  ['p-batchim-n-l', '문 / 물', 'phoneme'], ['p-final-neutralization', 'Trung hòa âm cuối', 'phoneme'],
  ['p-liaison', 'Nối âm', 'phoneme'],
  ['g-topic-eun-neun', '은 / 는', 'grammar'], ['g-copula-ieyo-yeyo', '이에요 / 예요', 'grammar'],
  ['g-copula-negative', '이/가 아니에요', 'grammar'], ['g-pointing-object', '이거 / 그거 / 저거', 'grammar'],
  ['g-object-question', '뭐예요?', 'grammar'], ['g-object-determiner', '이/그/저 + danh từ', 'grammar'],
  ['g-noun-possessor', 'N의 N', 'grammar'], ['g-exist-object', '이/가 있어요/없어요', 'grammar'],
  ['g-room-description', '방에 N이/가 있어요', 'grammar'],
  ['g-object-eul-reul', '을 / 를', 'grammar'], ['g-topic-vs-subject', 'Chủ đề và chủ ngữ', 'grammar'],
  ['g-polite-register', 'Mức độ lịch sự', 'grammar'], ['g-greeting-hello', 'Lời chào', 'grammar'],
  ['g-subject-omission', 'Lược chủ ngữ theo ngữ cảnh', 'grammar'],
  ['intro-identity', 'Giới thiệu bản thân', 'grammar'],
  ['intro-story-comprehension', 'Hiểu truyện tự giới thiệu', 'grammar'],
] as const;

const unit0WordAliases: Readonly<Record<string, string>> = {
  'w-namu': 'v-namu', 'w-bada': 'v-bada', 'w-uisa': 'v-uisa', 'w-hangugeo': 'v-hangugeo',
};

const unit0Concepts = unit0Data.lessons.flatMap((lesson) => lesson.items)
  .filter((item) => !Object.hasOwn(unit0WordAliases, item.id))
  .map(({ id, hangul }) => [id, hangul,
    id.startsWith('j-') ? 'hangul' : id.startsWith('w-') ? 'vocab' : 'phoneme'] as const);

export const CONCEPTS = new Map<string, { id: string; label: string; kind: 'vocab' | 'grammar' | 'hangul' | 'phoneme' }>(
  [...concepts, ...unit0Concepts, ...vocab.map(([id, label]) => [id, label, 'vocab'] as const)]
    .map(([id, label, kind]) => [id, { id, label, kind }])
);

// Only aliases with the same linguistic target. Broad KCs and generic phonology stay unmapped.
export const CONCEPT_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  ...unit0WordAliases,
  'g-obj-particle': 'g-object-eul-reul',
  'g-topic-particle': 'g-topic-eun-neun',
  'g-copula-ieyo': 'g-copula-ieyo-yeyo',
  'g-register-polite': 'g-polite-register',
  'nat-drop-subject': 'g-subject-omission',
  'p-han-jan-juseyo': 'v-one-cup',
});

export function resolveConceptId(id: string): string | null {
  if (CONCEPTS.has(id)) return id;
  return Object.hasOwn(CONCEPT_ALIASES, id) ? CONCEPT_ALIASES[id] : null;
}

export type ConceptRelationKind = 'PREREQUISITE' | 'CONTRAST_WITH' | 'RELATED_TO' | 'TRANSFER_TARGET';

export const CONCEPT_RELATIONS: ReadonlyArray<{ kind: ConceptRelationKind; from: string; to: string }> = [
  { kind: 'PREREQUISITE', from: 'hangul-block-o', to: 'p-liaison' },
  { kind: 'PREREQUISITE', from: 'g-topic-eun-neun', to: 'g-topic-vs-subject' },
  { kind: 'PREREQUISITE', from: 'g-topic-eun-neun', to: 'intro-identity' },
  { kind: 'PREREQUISITE', from: 'g-copula-ieyo-yeyo', to: 'intro-identity' },
  { kind: 'CONTRAST_WITH', from: 'p-stop-coronal', to: 'p-stop-labial' },
  { kind: 'RELATED_TO', from: 'p-final-neutralization', to: 'p-liaison' },
  { kind: 'TRANSFER_TARGET', from: 'g-copula-ieyo-yeyo', to: 'intro-identity' },
  { kind: 'PREREQUISITE', from: 'g-copula-ieyo-yeyo', to: 'g-copula-negative' },
  { kind: 'PREREQUISITE', from: 'g-copula-ieyo-yeyo', to: 'g-pointing-object' },
  { kind: 'CONTRAST_WITH', from: 'g-copula-ieyo-yeyo', to: 'g-copula-negative' },
];

export type TaskAssessment = 'recognition' | 'recall' | 'production' | 'practice';

type TaskDefinition = readonly [string, LearningSkill, TaskAssessment, boolean, boolean?];
const definitions: Record<string, TaskDefinition> = {
  'u0-l1-ex1': ['p-vowel-eo-o', 'listening-discrimination', 'recognition', true],
  'u0-l1-ex2': ['p-vowel-eu-u', 'listening-discrimination', 'recognition', true],
  'u0-l1-ex3': ['hangul-block-o', 'hangul-construction', 'recall', true],
  'u0-l2-ex1': ['v-namu', 'form-to-meaning', 'recognition', true],
  'u0-l2-ex2': ['v-bada', 'meaning-to-form', 'recall', true],
  'u0-l3-ex1': ['p-stop-coronal', 'listening-discrimination', 'recognition', true],
  'u0-l3-ex2': ['p-stop-labial', 'listening-discrimination', 'recognition', true],
  'u0-l4-ex1': ['v-uisa', 'meaning-to-form', 'recall', true],
  'u0-l5-ex1': ['p-batchim-n-l', 'listening-discrimination', 'recognition', true],
  'u0-l5-ex2': ['p-final-neutralization', 'contextual-interpretation', 'recognition', true],
  'u0-l6-ex1': ['p-liaison', 'listening-discrimination', 'recognition', true],
  'u0-l6-ex2': ['v-hangugeo', 'meaning-to-form', 'recall', true],
  'u1-l1-ex1': ['v-seonsaengnim', 'form-to-meaning', 'recognition', true],
  [TOPIC_PARTICLE_TASK_ID]: ['g-topic-eun-neun', 'grammar-recognition', 'recognition', true],
  'u1-l1-ex3': ['intro-identity', 'written-production', 'practice', false],
  'u1-l1-ex4': ['intro-identity', 'written-production', 'recall', true],
  'u1-l2-ex1': ['v-hoesawon', 'form-to-meaning', 'recognition', true],
  'u1-l2-ex2': ['intro-identity', 'grammar-recognition', 'recognition', true],
  'u1-l2-ex3': ['intro-identity', 'written-production', 'recall', true],
  'u1-l3-ex1': ['g-copula-ieyo-yeyo', 'grammar-recognition', 'recognition', true],
  'u1-l3-ex2': ['intro-identity', 'audio-to-writing', 'recall', true],
  'u1-l4-ex1': ['intro-story-comprehension', 'contextual-interpretation', 'recognition', false, true],
  'u1-l4-ex2': ['intro-identity', 'spoken-production', 'practice', false],
  'u1-l4-ex3': ['intro-identity', 'written-production', 'practice', false],
};
export function recallItemId(conceptId: string, skill: LearningSkill, taskId?: string) {
  return [conceptId, skill, taskId].filter(Boolean).join('::');
}

export interface CanonicalTask {
  exercise: Exercise;
  lessonId: string;
  conceptId: string;
  skill: LearningSkill;
  assessment: TaskAssessment;
  assistancePolicy: 'record-help' | 'model-allowed';
  evidenceEligible: boolean;
  requiresStoryInput: boolean;
  prerequisiteLessonIds: string[];
  prerequisiteConceptIds: string[];
  itemId: string | null;
}

const lessons = [...unit0Data.lessons, ...unit1Data.lessons];
export const TASKS = new Map<string, CanonicalTask>();
for (const [lessonIndex, lesson] of lessons.entries()) {
  for (const exercise of lesson.exercises) {
    const def = definitions[exercise.id];
    if (!def) continue;
    const [conceptId, skill, assessment, hasRecall, requiresStoryInput = false] = def;
    const prerequisiteLessonIds = lessons.slice(0, lessonIndex).map((prior) => prior.lessonId);
    const prerequisiteConceptIds = CONCEPT_RELATIONS
      .filter((edge) => edge.kind === 'PREREQUISITE' && edge.to === conceptId)
      .map((edge) => edge.from);
    TASKS.set(exercise.id, {
      exercise, lessonId: lesson.lessonId, conceptId, skill, assessment,
      assistancePolicy: assessment === 'practice' ? 'model-allowed' : 'record-help',
      evidenceEligible: assessment !== 'practice',
      requiresStoryInput, prerequisiteLessonIds, prerequisiteConceptIds,
      itemId: hasRecall ? recallItemId(conceptId, skill, conceptId === 'intro-identity' ? exercise.id : undefined) : null,
    });
  }
}

export const PRACTICE_LESSONS: readonly string[] = lessons.map((lesson) => lesson.lessonId);

export const PILOT_TASKS = new Map<string, CanonicalTask>();
for (const practice of curriculumPilot.practices) {
  if (TASKS.has(practice.taskId) || !getAdaptivePractice(practice.taskId, true)) continue;
  const lesson = curriculumPilot.lessons.find(({ id }) => id === practice.lessonId);
  if (!lesson || !CONCEPTS.has(practice.conceptId)) throw new Error(`Unmapped practice ${practice.taskId}`);
  PILOT_TASKS.set(practice.taskId, {
    exercise: buildCurriculumExercise(practice), lessonId: lesson.id,
    conceptId: practice.conceptId, skill: practice.skill, assessment: 'recall',
    assistancePolicy: 'record-help', evidenceEligible: true, requiresStoryInput: false,
    prerequisiteLessonIds: lesson.prerequisiteLessons, prerequisiteConceptIds: practice.grammar.prerequisites,
    itemId: practice.itemId ?? null,
  });
}

export function getCurriculumTask(id: string): CanonicalTask | undefined {
  return TASKS.get(id) ?? PILOT_TASKS.get(id);
}

export function resolveReviewTask(card: { itemId: string; itemType: string }, cardKey = card.itemId, includePilot = false) {
  const tasks = includePilot ? [...TASKS.values(), ...PILOT_TASKS.values()] : [...TASKS.values()];
  const exact = tasks.find((task) => task.itemId === card.itemId && task.itemId === cardKey);
  if (exact) return CONCEPTS.get(exact.conceptId)?.kind === card.itemType ? exact : undefined;
  if (card.itemId.includes('::') || cardKey !== card.itemId) return undefined;
  const legacyTask = TASKS.get(card.itemId);
  if (legacyTask?.itemId) return legacyTask;
  const concept = resolveConceptId(card.itemId);
  if (!concept || CONCEPTS.get(concept)?.kind !== card.itemType) return undefined;
  // Historical concept cards lacked skill. Only offer a single unambiguous path.
  const matching = tasks.filter((task) => task.itemId && task.conceptId === concept);
  return matching.length === 1 ? matching[0] : undefined;
}
