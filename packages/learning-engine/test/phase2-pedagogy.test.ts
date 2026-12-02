import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PedagogyActionSchema, TalkPedagogicalActionSchema, type LearningObservation } from '@seed/schema';
import {
  adaptTalkFeedback, analyzeBoardPedagogy, checkExerciseCorrectness, checkPedagogyDelivery, createEmptyWonderBoard,
  createInitialTalkSessionState, generateHandwrittenStrokesForText, learningEligibility, recognizeHandwritingRegions,
  LEARNING_POLICY_VERSION, pedagogicalAssistance, pedagogicalKnowledge, reduceTalkSessionState, selectPedagogicalAction,
  STRATEGY_REGISTRY, TASKS, TOPIC_PARTICLE_TASK_ID, TOPIC_TALK_PRACTICE, TOPIC_TRANSFER, type PedagogyContext,
} from '../src';
import {
  applyExerciseOutcome, commitLearningObservation, createInitialState, hasTopicTransferAttempt, LEARNING_STORAGE_KEY,
  loadLearningState, reserveTopicTransfer, type ExerciseOutcomeInput,
} from '../../../apps/mobile/src/store/learningStore';

const now = 1_791_000_000_000;
const task = TASKS.get(TOPIC_PARTICLE_TASK_ID)!;
const context: PedagogyContext = {
  source: { learnerScope: 'local-profile-v1', sessionId: 's', sourceId: 'source', revision: 1,
    conceptId: task.conceptId, skill: task.skill, taskId: task.exercise.id, topic: null, rubricVersion: null },
  modality: 'learn', mode: 'INDEPENDENT_RETRIEVAL', knowledge: 'introduced', prerequisitesMet: true,
  assistance: 0, recognition: 'not-applicable', judgment: 'unknown', feedback: 'natural', interaction: 'ready', now,
};
const choose = (changes: Partial<PedagogyContext>) => selectPedagogicalAction({ ...context, ...changes });

function storage() {
  let value: string | null = null;
  return { getItem: () => value, setItem: (_key: string, input: string) => { value = input; } };
}

function exercise(changes: Partial<ExerciseOutcomeInput> = {}): ExerciseOutcomeInput {
  return { exercise: task.exercise, attemptId: 'topic-try', firstObservedAt: now, outcome: 'INDEPENDENT_SUCCESS',
    assistance: 'none', category: 'particles', wrongAttempts: 0, source: 'learn', sourceId: 'u1-l1', ...changes };
}

test('P01/P02/P25 cold modeling, instructed retrieval and scoped prior evidence are deterministic offline', () => {
  const state = createInitialState();
  assert.equal(pedagogicalKnowledge(state.aiProfile, context.source, false), 'not-introduced');
  assert.equal(choose({ knowledge: 'not-introduced' }).strategy, 'DIRECT_TEACHING');
  assert.equal(choose({ prerequisitesMet: false }).strategy, 'DIRECT_TEACHING');
  const retrieval = PedagogyActionSchema.parse(choose({}));
  assert.equal(retrieval.strategy, 'ELICIT_RETRIEVAL');
  assert.equal(retrieval.assistance, 0);
  assert.equal(retrieval.source.skill, 'grammar-recognition');
  const learned = applyExerciseOutcome(state, exercise(), storage()).nextState;
  assert.equal(pedagogicalKnowledge(learned.aiProfile, context.source, false), 'introduced');
  assert.equal(pedagogicalKnowledge(learned.aiProfile, { ...context.source, skill: 'spoken-production' }, false), 'not-introduced');
});

test('P03–P05 support escalates with actual assistance, fades after repair and respects a request for the answer', () => {
  const minimal = choose({ judgment: 'confirmed-error' });
  const rule = choose({ judgment: 'confirmed-error', assistance: minimal.assistance });
  const reveal = choose({ judgment: 'confirmed-error', assistance: rule.assistance });
  assert.deepEqual([minimal.assistance, rule.assistance, reveal.assistance], [1, 3, 5]);
  assert.equal(choose({ knowledge: 'demonstrated', judgment: 'confirmed-error' }).strategy, 'ELICIT_SELF_CORRECTION');
  assert.equal(choose({ judgment: 'self-repair', assistance: 3 }).strategy, 'REDUCE_ASSISTANCE');
  const direct = choose({ help: 'answer', mode: 'DIRECT_HELP_REQUEST' });
  assert.equal(direct.timing, 'ON_REQUEST');
  assert.equal(pedagogicalAssistance(direct.assistance), 'model');
  assert.equal(choose({ help: 'examples' }).strategy, 'CONTRAST_EXAMPLES');
  assert.equal(choose({ help: 'why' }).strategy, 'ASK_SELF_EXPLANATION');
});

test('P06–P08/P22/P28 the topic rubric and existing evidence pipeline preserve credit boundaries', () => {
  const state = createInitialState();
  assert.equal(checkExerciseCorrectness(task.exercise, { kind: 'text', text: ' 는 ' }).isCorrect, true);
  assert.equal(checkExerciseCorrectness(task.exercise, { kind: 'text', text: '저는 학생이에요' }).isCorrect, false);
  for (const outcome of ['ASSISTED_SUCCESS', 'COMPLETION_ONLY', 'GUIDED_REPAIR'] as const) {
    const result = applyExerciseOutcome(state, exercise({ outcome, assistance: 'model' }), storage());
    assert.equal(result.nextState.aiProfile, state.aiProfile);
    assert.deepEqual(result.nextState.cards, {});
  }
  const db = storage();
  const learned = applyExerciseOutcome(state, exercise(), db).nextState;
  assert.equal(learned.cards[task.itemId!].reps, 1);
  assert.deepEqual(Object.keys(learned.aiProfile.evidenceSkills!), [JSON.stringify([task.conceptId, task.skill])]);
  const reviewed = exercise({ attemptId: 'reviewed', source: 'review', reviewCardKey: task.itemId!, firstObservedAt: now + 1000 });
  const after = applyExerciseOutcome(learned, reviewed, db).nextState;
  assert.equal(after.cards[task.itemId!].reps, 2);
  assert.equal(applyExerciseOutcome(after, reviewed, db).status, 'duplicate');
  assert.equal(loadLearningState(db).cards[task.itemId!].reps, 2);
});

test('P09/P10/P12/P17/P29/P30 corrective taxonomy distinguishes communication, error and recognition', () => {
  const free = { modality: 'talk', mode: 'FREE_CONVERSATION', recognition: 'verified' } as const;
  assert.equal(choose({ ...free, judgment: 'valid' }).strategy, 'CONTINUE');
  assert.equal(choose({ ...free, judgment: 'confirmed-error', feedback: 'gentle' }).strategy, 'NO_ACTION');
  assert.equal(choose({ ...free, judgment: 'confirmed-error' }).strategy, 'RECAST');
  assert.equal(choose({ ...free, interaction: 'thinking', judgment: 'confirmed-error' }).strategy, 'WAIT');
  assert.equal(choose({ ...free, recognition: 'uncertain' }).strategy, 'ABSTAIN');
  assert.equal(choose({ ...free, recognition: 'uncertain', communicativeBreakdown: true }).strategy, 'CLARIFY_INTENT');
  assert.equal(choose({ judgment: 'confirmed-error', repeatingVerifiedFormRequested: true }).strategy, 'REPEAT_ERROR');
  assert.equal(choose({ modality: 'board', grounded: false, recognition: 'verified', judgment: 'confirmed-error' }).strategy, 'ABSTAIN');
  for (const type of ['RECAST', 'CLARIFY_INTENT', 'REPEAT_ERROR', 'EXPLICIT_CORRECTION', 'METALINGUISTIC_FEEDBACK', 'ELICIT_SELF_CORRECTION'] as const) {
    assert.ok(STRATEGY_REGISTRY[type][2].includes('R18'));
  }
});

test('P13/P14/P16/P23 shared delivery rejects stale, early and duplicate actions', () => {
  const decision = choose({ help: 'hint', judgment: 'confirmed-error' });
  assert.equal(checkPedagogyDelivery(decision, context.source, 'AFTER_TASK', now), 'deferred');
  assert.equal(checkPedagogyDelivery(decision, { ...context.source, revision: 2 }, 'AFTER_TURN', now), 'expired');
  assert.equal(checkPedagogyDelivery(decision, { ...context.source, topic: 'other' }, 'AFTER_TURN', now), 'expired');
  assert.equal(checkPedagogyDelivery(decision, context.source, 'AFTER_TURN', decision.validity.expiresAt + 1), 'expired');
  assert.equal(checkPedagogyDelivery(decision, context.source, 'AFTER_TURN', now, new Set([decision.id])), 'duplicate');
  assert.equal(checkPedagogyDelivery(decision, context.source, 'AFTER_TURN', now), 'ready');
  assert.equal(context.assistance, 0);
});

test('P17 grounded Board feedback uses the same policy and leaves original ink intact', () => {
  const board = createEmptyWonderBoard('phase2', 'Fixture', 'soft-cream-whiteboard');
  board.revision = 1;
  board.strokes = generateHandwrittenStrokesForText({ boardId: board.id, text: '저은 학생이에요.', startX: 70,
    startY: 120, revision: board.revision, color: '#30241D' });
  const regions = recognizeHandwritingRegions(board.strokes, board.id, board.revision);
  const ink = JSON.stringify(board.strokes);
  const feedback = (introduced: boolean, revision = board.revision) => analyzeBoardPedagogy({
    board: { ...board, revision }, regions, existingAnnotations: [], existingTeachingCards: [],
    topicPedagogy: { introduced, learnerScope: context.source.learnerScope, profile: createInitialState().aiProfile },
  }).nextAnnotations.find((annotation) => annotation.target_text === '저은' && annotation.linguistic_category === 'batchim');
  assert.equal(feedback(false)?.suggested_correction, '저는');
  assert.equal(feedback(true)?.suggested_correction, '');
  assert.match(feedback(true)?.explanation ?? '', /phụ âm cuối/u);
  assert.equal(feedback(true, 2), undefined);
  assert.equal(JSON.stringify(board.strokes), ink);
});

test('P20/P21 held-out success needs a verified parent receipt, correct rubric and unaided target', () => {
  const initial = createInitialState();
  const db = storage();
  const transfer: LearningObservation = {
    learnerScope: initial.learnerScope!, attemptId: 'topic-try:transfer', source: 'learn', sourceId: 'u1-l1',
    revision: 0, finality: 'final', conceptId: task.conceptId, skill: task.skill, taskId: TOPIC_TRANSFER.id,
    itemId: null, assessment: 'transfer', recognition: 'not_applicable', targetVerified: true, assistance: 'none',
    outcome: 'TRANSFER_SUCCESS', provenance: 'curriculum-rubric', rubricVersion: TOPIC_TRANSFER.rubricVersion,
    policyVersion: LEARNING_POLICY_VERSION, occurredAt: now + 1, consent: 'local-learning-metadata',
    retention: 'metadata-only', novelTask: true, recallRating: null,
  };
  assert.equal(commitLearningObservation(initial, transfer, db).status, 'ineligible');
  assert.equal(learningEligibility({ ...transfer, taskId: task.exercise.id }).bkt, false);
  assert.equal(learningEligibility({ ...transfer, assistance: 'prompt' }).bkt, false);
  assert.equal(learningEligibility({ ...transfer, skill: 'spoken-production' }).bkt, false);
  assert.equal(choose({ help: 'hint', mode: 'TRANSFER_ASSESSMENT' }).strategy, 'NO_ACTION');
  assert.equal(choose({ help: 'transfer', transferAvailable: true }).strategy, 'OFFER_TRANSFER_TASK');
  const input = exercise({ transferResponse: { answer: TOPIC_TRANSFER.answer, occurredAt: now + 1 } });
  const reserved = reserveTopicTransfer(initial, input.attemptId, input.sourceId, now, db);
  assert.equal(reserved.status, 'accepted');
  assert.equal(hasTopicTransferAttempt(loadLearningState(db)), true);
  assert.equal(reserveTopicTransfer(reserved.nextState, 'other-session', input.sourceId, now, db).status, 'ineligible');
  assert.equal(Object.values(reserved.nextState.learningReceipts!)[0].projections.bkt, false);
  const success = applyExerciseOutcome(initial, input, db).nextState;
  assert.equal(success.cards[task.itemId!].reps, 1);
  assert.equal(hasTopicTransferAttempt(success), true);
  assert.ok(Object.values(success.learningReceipts!).some((receipt) => receipt.outcome === 'TRANSFER_SUCCESS' && !receipt.projections.fsrs));
  assert.equal(loadLearningState(db).recovery, undefined);
  assert.equal(applyExerciseOutcome(success, input, db).status, 'duplicate');
  const otherSession = applyExerciseOutcome(success, { ...input, attemptId: 'repeat', firstObservedAt: now + 2,
    transferResponse: { answer: TOPIC_TRANSFER.answer, occurredAt: now + 3 } }, db).nextState;
  assert.equal(Object.values(otherSession.learningReceipts!).filter((receipt) => receipt.outcome === 'TRANSFER_SUCCESS').length, 1);
});

test('P26/P27 corrupted bytes block both receipts and legacy history remains legacy', () => {
  const db = storage();
  db.setItem(LEARNING_STORAGE_KEY, JSON.stringify({ ...createInitialState(), cards: null }));
  const state = loadLearningState(db);
  assert.equal(state.recovery?.status, 'degraded');
  assert.equal(applyExerciseOutcome(state, exercise(), db).status, 'storage_error');
  db.setItem(LEARNING_STORAGE_KEY, JSON.stringify({ totalXp: 41 }));
  const legacy = loadLearningState(db);
  assert.equal(legacy.totalXp, 41);
  assert.equal(legacy.historicalIntegrity, 'legacy-provenance-incomplete');
});

test('P12/P14/P24 Talk shares gating, withholds answer during playback and never infers delivery from approval', () => {
  let session = reduceTalkSessionState(createInitialTalkSessionState(), { type: 'SET_TOPIC', topic: TOPIC_TALK_PRACTICE });
  session = reduceTalkSessionState(session, { type: 'USER_TURN_STARTED', utteranceId: 'turn-verified' });
  const proposal = TalkPedagogicalActionSchema.parse({
    actionId: 'p', type: 'EXPLAIN_GRAMMAR', conceptId: task.conceptId,
    sessionId: session.lifecycleIds.sessionId, sourceUtteranceId: session.lifecycleIds.userTurnId,
    contextRevision: session.lifecycleIds.transcriptRevision, createdAt: now,
    evidenceProvenance: 'local_heuristic', evidenceGates: {
      recognitionReliability: { passed: true, confidence: 0.9, reason: 'fixture' },
      linguisticReliability: { passed: true, confidence: 1, reason: 'fixture' },
      acousticReliability: { passed: false, source: 'none', reason: 'fixture' },
    }, intendedTiming: 'immediate', expirationCondition: 'turn-change', suggestedCorrection: '저는',
  });
  const options = { recognitionVerified: true, now, profile: createInitialState().aiProfile };
  assert.equal(adaptTalkFeedback(proposal, session, { now }), null);
  assert.equal(adaptTalkFeedback(proposal, { ...session, userAudio: 'speaking' }, options), null);
  assert.equal(adaptTalkFeedback(proposal, { ...session, aiAudio: 'speaking' }, options), null);
  const action = adaptTalkFeedback(proposal, { ...session, userAudio: 'silent' }, options);
  assert.equal(action?.type, 'PROVIDE_HINT');
  assert.equal(action.suggestedCorrection, '');
  assert.equal(adaptTalkFeedback(proposal, session, { ...options, now: now + 16_000 }), null);
  assert.equal(adaptTalkFeedback({ ...proposal, isNaturalAlternativeOnly: true }, session, options), null);
  const interrupted = reduceTalkSessionState({ ...session, activeCorrection: action }, {
    type: 'BUMP_INTERRUPTION', kind: 'barge_in', cancelObsoleteBackend: true,
  });
  assert.equal(interrupted.activeCorrection, null);
  assert.equal(interrupted.aiAudio, 'interrupted');
  assert.equal(interrupted.playback, 'cancelling');
});
