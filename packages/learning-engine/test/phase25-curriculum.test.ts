import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BeginnerJourneySchema, CurriculumPilotSchema } from '@seed/schema';
import {
  analyzeBoardPedagogy, createEmptyWonderBoard, generateHandwrittenStrokesForText, recognizeHandwritingRegions,
  buildDueReviewQueue, curriculumPilot, getAdaptivePractice, getCurriculumTask, isCurriculumAvailable,
  isLocalCurriculumPilot, matchesCurriculumForm, meetsLessonPrerequisites, selectPedagogicalAction, TASKS,
  beginnerJourney, buildMissionGuidance, getLearningObjective, getSoundStimulus, isMissionEligible,
} from '../src';
import {
  applyExerciseOutcome, createInitialState, hasCurriculumExposure, LEARNING_STORAGE_KEY, loadLearningState,
  markLessonCompleted, reserveCurriculumCheckpoint, reserveCurriculumTransfer, type ExerciseOutcomeInput,
  getCurriculumPilotStorage, hasLegacyCurriculumPilotHistory, CURRICULUM_PILOT_STORAGE_KEY,
} from '../../../apps/mobile/src/store/learningStore';

const now = 1_791_000_000_000;
const negation = getAdaptivePractice('pilot-u1-negative-form', true)!;
const pointing = getAdaptivePractice('pilot-u2-classroom-object', true)!;
const copula = getAdaptivePractice('u1-l3-ex1', true)!;

test('Phase 4 audio assets match the pilot registry and resolve only for their exact concept and target', () => {
  assert.equal(BeginnerJourneySchema.safeParse(beginnerJourney).success, true);
  assert.equal(beginnerJourney.stimulusSource.method, 'synthetic-tts');
  assert.equal(beginnerJourney.stimulusSource.split, 'training');
  for (const stimulus of beginnerJourney.stimuli) {
    const file = readFileSync(new URL(`../../../apps/mobile/public${stimulus.asset}`, import.meta.url));
    assert.equal(file.toString('ascii', 0, 4), 'RIFF');
    assert.equal(file.toString('ascii', 8, 12), 'WAVE');
    assert.equal(createHash('sha256').update(file).digest('hex'), stimulus.sha256);
  }
  const task = getCurriculumTask(beginnerJourney.soundLab.taskId)!;
  assert.equal(getSoundStimulus(task.exercise, false), undefined);
  assert.equal(getSoundStimulus(task.exercise, true)?.ko, '어');
  assert.equal(getSoundStimulus({ ...task.exercise, id: 'unregistered-task' }, true), undefined);
  assert.equal(getLearningObjective(task.exercise.id)?.skill, 'listening-discrimination');
  const actual = applyExerciseOutcome(createInitialState(), exercise(task.exercise.id, {
    sourceId: 'sound-eo-o', attemptId: 'heard-registered-stimulus',
  }), fixtureStorage());
  assert.equal(actual.status, 'accepted');
  assert.deepEqual(Object.keys(actual.nextState.aiProfile.evidenceSkills!), [
    JSON.stringify([task.conceptId, 'listening-discrimination']),
  ]);
  assert.equal(Object.keys(actual.nextState.cards).length, 1);
  assert.equal(getLearningObjective('u0-l1-ex3')?.skill, 'hangul-construction');
});

test('Phase 4 missions require each prerequisite and new drafting cannot appear in published objectives', () => {
  for (const mission of beginnerJourney.missions) {
    assert.equal(isMissionEligible(mission, false, mission.prerequisites), false);
    assert.equal(isMissionEligible(mission, true, mission.prerequisites.slice(0, -1)), false);
    assert.equal(isMissionEligible(mission, true, mission.prerequisites), true);
    assert.ok(buildMissionGuidance(mission).includes(mission.rubricVi));
    assert.equal(isCurriculumAvailable(mission.source, 'production'), false);
  }
  const unitZeroDraft = curriculumPilot.lessons.find((lesson) => lesson.unit === 0)!;
  assert.equal(getLearningObjective(unitZeroDraft.taskIds[0]), undefined);
  const objective = getLearningObjective(unitZeroDraft.taskIds[0], true);
  assert.equal(objective?.skill, 'hangul-construction');
  assert.deepEqual(objective?.prerequisites, unitZeroDraft.prerequisiteLessons);
});

function fixtureStorage() {
  let value: string | null = null;
  return { getItem: () => value, setItem: (_key: string, input: string) => { value = input; } };
}

function exercise(taskId: string, overrides: Partial<ExerciseOutcomeInput> = {}): ExerciseOutcomeInput {
  return { exercise: getCurriculumTask(taskId)!.exercise, attemptId: 'pilot-first', firstObservedAt: now,
    outcome: 'INDEPENDENT_SUCCESS', assistance: 'none', category: 'particles', wrongAttempts: 0,
    source: 'learn', sourceId: 'pilot-u1-negation', ...overrides };
}

test('T12–T15 the manifest rejects bad scopes and prerequisite graphs and accepts curated alternatives', () => {
  assert.equal(CurriculumPilotSchema.safeParse(curriculumPilot).success, true);
  const invalid = structuredClone(curriculumPilot);
  invalid.lessons[0].prerequisiteLessons = [invalid.lessons[1].id];
  assert.equal(CurriculumPilotSchema.safeParse(invalid).success, false);
  invalid.lessons[0].prerequisiteLessons = ['typo'];
  assert.equal(CurriculumPilotSchema.safeParse(invalid).success, false);
  assert.equal(meetsLessonPrerequisites(curriculumPilot.lessons[1].prerequisiteLessons, ['u1-l1']), false);
  assert.equal(meetsLessonPrerequisites(curriculumPilot.lessons[1].prerequisiteLessons, ['pilot-u1-copula']), true);
  assert.equal(isCurriculumAvailable(negation.source, 'production'), false);
  assert.equal(isCurriculumAvailable({ ...negation.source, rights: 'REFERENCE_ONLY', status: 'PUBLISHED', approval: 'review-42' }, 'pilot'), false);
  assert.equal(isCurriculumAvailable({ ...negation.source, status: 'PUBLISHED' }, 'production'), false);
  assert.equal(getAdaptivePractice(negation.taskId), undefined);
  assert.equal(getAdaptivePractice('u1-l1-ex2')?.taskId, 'u1-l1-ex2');
  assert.equal(isLocalCurriculumPilot(new URL('https://example.org/?curriculumPilot=1')), false);
  assert.equal(isLocalCurriculumPilot(new URL('http://127.0.0.1:4173/?curriculumPilot=1')), true);
  assert.equal(isLocalCurriculumPilot(new URL('http://127.0.0.1:4173/?curriculumPilot=0')), false);
  for (const answer of negation.transfer.answers) assert.ok(matchesCurriculumForm(`  ${answer.normalize('NFD')} . `, negation.transfer.answers));
  assert.ok(!matchesCurriculumForm('대학생 아니에요', negation.transfer.answers));
  assert.ok(!matchesCurriculumForm('연필', pointing.training.answers));
});

test('T02–T07 novel grammar forms use shared instruction, optional component cue and faded retry', () => {
  for (const practice of [copula, negation, pointing]) {
    const source = { learnerScope: 'learner', sessionId: 'test', sourceId: practice.taskId, revision: 0,
      conceptId: practice.conceptId, skill: practice.skill, taskId: practice.taskId, topic: null, rubricVersion: practice.rubricVersion };
    const choose = (knowledge: 'not-introduced' | 'introduced', assistance: 0 | 1 | 3,
      judgment: 'unknown' | 'confirmed-error' | 'self-repair') => selectPedagogicalAction({
      source, modality: 'learn', mode: 'INDEPENDENT_RETRIEVAL', prerequisitesMet: true,
      knowledge, assistance, judgment, recognition: 'not-applicable', feedback: 'natural', interaction: 'ready',
      componentCueAvailable: Boolean(practice.cues.component), now,
    });
    assert.equal(choose('not-introduced', 0, 'unknown').strategy, 'DIRECT_TEACHING');
    assert.equal(choose('introduced', 0, 'unknown').assistance, 0);
    assert.equal(choose('introduced', 0, 'confirmed-error').assistance, 1);
    assert.equal(choose('introduced', 1, 'confirmed-error').assistance, 2);
    assert.equal(choose('introduced', 3, 'self-repair').strategy, 'REDUCE_ASSISTANCE');
    assert.equal(new Set([practice.training.promptVi, practice.retry.promptVi, practice.transfer.promptVi]).size, 3);
  }
});

test('T06 T08–T11 a draft review keeps its canonical skill/card and replay is idempotent', () => {
  const storage = fixtureStorage();
  const fresh = createInitialState();
  const start = exercise(negation.taskId, { practiceRubricVersion: negation.rubricVersion });
  assert.equal(applyExerciseOutcome(fresh, start, storage).status, 'ineligible');
  const state = markLessonCompleted(fresh, 'pilot-u1-copula', storage);
  const guided = applyExerciseOutcome(state, { ...start, attemptId: 'repair', outcome: 'GUIDED_REPAIR', assistance: 'prompt' }, storage);
  assert.equal(guided.status, 'accepted');
  assert.deepEqual(guided.nextState.cards, {});
  assert.deepEqual(guided.nextState.aiProfile.evidenceSkills, state.aiProfile.evidenceSkills);
  const learned = applyExerciseOutcome(guided.nextState, start, storage).nextState;
  assert.deepEqual(Object.keys(learned.aiProfile.evidenceSkills!), [JSON.stringify([negation.conceptId, negation.skill])]);
  const key = negation.itemId!;
  assert.equal(learned.cards[key].reps, 1);
  assert.equal(buildDueReviewQueue(learned.cards, learned.cards[key].dueAt).queue.length, 0);
  assert.equal(buildDueReviewQueue(learned.cards, learned.cards[key].dueAt, 8, true).queue[0]?.cardKey, key);
  const review = { ...start, attemptId: 'due', sourceId: 'fsrs-due-review', source: 'review' as const,
    reviewCardKey: key, firstObservedAt: learned.cards[key].dueAt };
  const reviewed = applyExerciseOutcome(learned, review, storage).nextState;
  assert.equal(reviewed.cards[key].reps, 2);
  assert.equal(applyExerciseOutcome(reviewed, review, storage).status, 'duplicate');
  assert.equal(loadLearningState(storage).cards[key].reps, 2);
  assert.ok(TASKS.has('u1-l3-ex1'));
});

test('T22 transfer requires same-attempt exposure and parent and updates BKT once without FSRS or Elo', () => {
  const storage = fixtureStorage();
  const state = markLessonCompleted(createInitialState(), 'pilot-u1-copula', storage);
  const input = exercise(negation.taskId, { transferResponse: { answer: negation.transfer.answers[1], occurredAt: now + 2 } });
  const opened = reserveCurriculumTransfer(state, negation.taskId, input.attemptId, input.sourceId, now + 1, storage);
  assert.equal(opened.status, 'accepted');
  assert.equal(reserveCurriculumTransfer(opened.nextState, negation.taskId, 'unrelated', input.sourceId, now + 1, storage).status, 'ineligible');
  const wrongAttempt = applyExerciseOutcome(opened.nextState, { ...input, sourceId: 'other' }, storage);
  assert.equal(wrongAttempt.status, 'ineligible');
  const wrongSource = wrongAttempt.nextState;
  assert.ok(!Object.values(wrongSource.learningReceipts!).some((receipt) => receipt.outcome === 'TRANSFER_SUCCESS'));
  const completed = applyExerciseOutcome(wrongSource, input, storage).nextState;
  const receipts = Object.values(completed.learningReceipts!).filter((receipt) => receipt.outcome === 'TRANSFER_SUCCESS');
  assert.equal(receipts.length, 1);
  assert.deepEqual([receipts[0].projections.bkt, receipts[0].projections.elo, receipts[0].projections.fsrs], [true, false, false]);
  assert.equal(applyExerciseOutcome(completed, input, storage).status, 'duplicate');
  assert.equal(loadLearningState(storage).recovery, undefined);
});

test('T16 the Board copula cue stays on verified ink and leaves valid alternatives alone', () => {
  function analyze(text: string, focusIntroduced: boolean, uncertain = false) {
    const board = createEmptyWonderBoard('pilot-board', 'Fixture', 'soft-cream-whiteboard');
    board.revision = 1;
    board.strokes = generateHandwrittenStrokesForText({
      boardId: board.id, text, startX: 70, startY: 100, revision: 1, color: '#30241D',
    });
    const region = recognizeHandwritingRegions(board.strokes, board.id, board.revision)[0];
    assert.equal(region.recognitionStatus, 'RECOGNIZED');
    const ink = JSON.stringify(board.strokes);
    const result = analyzeBoardPedagogy({ board, regions: [uncertain ? { ...region, recognitionStatus: 'AMBIGUOUS' } : region],
      existingAnnotations: [], existingTeachingCards: [],
      topicPedagogy: { introduced: true, focusIntroduced, focusConceptId: copula.conceptId,
        learnerScope: 'fixture', profile: createInitialState().aiProfile },
    });
    assert.equal(JSON.stringify(board.strokes), ink);
    return { ...result, region };
  }
  const ready = analyze('저는 학생예요.', true);
  const cue = ready.nextAnnotations.find((entry) => entry.target_text === '학생예요')!;
  assert.equal(cue.suggested_correction, '');
  assert.match(cue.explanation, /đuôi câu/);
  assert.ok(cue.source_stroke_ids.length > 0 && cue.source_stroke_ids.every((id) => ready.region.strokeIds.includes(id)));
  assert.equal(analyze('저는 학생예요.', false).nextAnnotations[0]?.suggested_correction, '학생이에요');
  assert.equal(analyze('저는 의사이에요.', true).nextAnnotations.length, 0);
  const uncertain = analyze('저는 학생예요.', true, true);
  assert.equal(uncertain.nextAnnotations.length, 0);
  assert.equal(uncertain.newEvents.length, 0);
});

test('T19–T22 checkpoint exposure and item results survive reload with FSRS, progress and recovery intact', () => {
  const storage = fixtureStorage();
  let state = createInitialState();
  const checkpoint = curriculumPilot.checkpoint;
  const form = checkpoint.forms.find((item) => item.formType === 'recall')!;
  const input = exercise(negation.taskId, { sourceId: checkpoint.id, attemptId: 'first-checkpoint-response',
    exercise: { id: form.id, type: 'ime_typing_recall', stage: 2, promptVi: form.promptVi,
      explicitExplanation: form.explanationVi, promptHint: '', expectedAnswers: form.answers } });
  assert.equal(reserveCurriculumCheckpoint(state, now, storage).status, 'ineligible');
  for (const id of ['u0-l1', 'u1-l1', 'pilot-u1-copula', ...checkpoint.prerequisiteLessons]) state = markLessonCompleted(state, id, storage);
  assert.equal(applyExerciseOutcome(state, input, storage).status, 'ineligible');
  state = applyExerciseOutcome(state, exercise(negation.taskId), storage).nextState;
  const opened = reserveCurriculumCheckpoint(state, now, storage);
  assert.equal(opened.status, 'accepted');
  assert.equal(reserveCurriculumCheckpoint(loadLearningState(storage), now + 1, storage).status, 'duplicate');
  const answered = applyExerciseOutcome(opened.nextState, input, storage);
  assert.equal(answered.status, 'accepted');
  assert.equal(applyExerciseOutcome(answered.nextState, { ...input, attemptId: 'second' }, storage).status, 'ineligible');
  assert.equal(hasCurriculumExposure(answered.nextState, form.id), true);
  assert.deepEqual(answered.nextState.cards, state.cards);
  assert.deepEqual(answered.nextState.aiProfile, state.aiProfile);
  assert.deepEqual(answered.nextState.completedLessonIds, state.completedLessonIds);
  const damaged = JSON.stringify({ ...answered.nextState, cards: null });
  storage.setItem(LEARNING_STORAGE_KEY, damaged);
  assert.equal(reserveCurriculumCheckpoint(loadLearningState(storage), now, storage).status, 'storage_error');
  assert.equal(storage.getItem(), damaged);
});

test('legacy curriculum pilot receipts migrate to an isolated learner without rewriting the mixed history', () => {
  const bytes = new Map<string, string>();
  const storage = { getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, value: string) => { bytes.set(key, value); } };
  let ordinary = markLessonCompleted(createInitialState(), 'u1-l1', storage);
  const cleanPilot = loadLearningState(getCurriculumPilotStorage(storage));
  assert.deepEqual(cleanPilot.completedLessonIds, ['u1-l1']);
  assert.equal(cleanPilot.learnerScope, 'local-curriculum-pilot-v1');
  ordinary = markLessonCompleted(ordinary, 'pilot-u1-copula', storage);
  const result = applyExerciseOutcome(ordinary, exercise(negation.taskId), storage);
  assert.equal(result.status, 'accepted');
  assert.equal(hasLegacyCurriculumPilotHistory(result.nextState), true);
  const originalBytes = bytes.get(LEARNING_STORAGE_KEY);
  const pilotStorage = getCurriculumPilotStorage(storage);
  const imported = loadLearningState(pilotStorage);
  assert.equal(imported.recovery, undefined);
  assert.ok(imported.cards[negation.itemId!]);
  assert.equal(applyExerciseOutcome(imported, exercise(negation.taskId), pilotStorage).status, 'duplicate');
  markLessonCompleted(imported, 'pilot-u2-classroom', pilotStorage);
  assert.ok(bytes.has(CURRICULUM_PILOT_STORAGE_KEY));
  assert.equal(bytes.get(LEARNING_STORAGE_KEY), originalBytes);
});
