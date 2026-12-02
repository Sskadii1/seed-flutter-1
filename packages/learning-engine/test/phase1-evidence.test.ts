import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LearningObservationSchema, TalkPedagogicalActionSchema, type LearningObservation,
  type FsrsCardState, type WonderRecognitionRegion, type WonderLearningEvent,
} from '@seed/schema';
import {
  approveTalkToolActions, bindBoardEvidence, boardObservation, buildDueReviewQueue, checkExerciseCorrectness,
  computeBktStep, CONCEPT_ALIASES, CONCEPT_RELATIONS, CONCEPTS, createEmptyTalkLearningMemory, createInitialTalkSessionState,
  createTalkTranscriptTracker, evaluateExerciseSubmission, getAllExercises, initFsrsCard, learningEligibility,
  LEARNING_POLICY_VERSION, LESSON_RUBRIC_VERSION, MS_PER_DAY, nextInterval, nextLessonPhase,
  reduceTalkSessionState, retrievability, reviewFsrsCard, selectAdaptivePractice, talkObservation, TASKS,
  VERIFIED_PRODUCTION_RUBRIC, FSRS_MAX_INTERVAL_DAYS,
} from '../src';
import {
  applyExerciseOutcome, commitLearningObservation, createInitialState, LEARNING_STORAGE_KEY,
  loadLearningState, markLessonCompleted, recordRankerDecision, runDemo30DaySimulation, withLearnerLock,
  type SeedLearningState,
} from '../../../apps/mobile/src/store/learningStore';
import { createBrowserVisionProvider, requestWonderServerTutor, resolveWonderAnnotationTarget } from '../../../apps/mobile/src/lib/wonderGateway';
import { GeminiLiveTalkTransport, requestTalkPronunciationAssessment, type LiveTalkTransport } from '../../../apps/mobile/src/lib/talkTransport';
import { TalkAudioEngine, type TalkAudioEngineCallbacks } from '../../../apps/mobile/src/lib/talkAudioEngine';

class MemoryStorage {
  values = new Map<string, string>();
  failWrites = false;
  writes = 0;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error('injected interruption before atomic replacement');
    this.values.set(key, value);
    this.writes += 1;
  }
}

const now = 1_780_000_000_000;
const grammar = TASKS.get('u1-l1-ex2')!;
function sample(state: SeedLearningState, fields: Partial<LearningObservation> = {}) {
  return LearningObservationSchema.parse({
    learnerScope: state.learnerScope!, attemptId: 'fixture-attempt', source: 'learn', sourceId: 'u1-l1',
    revision: 0, finality: 'final', conceptId: grammar.conceptId, skill: grammar.skill,
    itemId: grammar.itemId, taskId: grammar.exercise.id, assessment: grammar.assessment,
    recognition: 'not_applicable', targetVerified: true, assistance: 'none',
    outcome: 'INDEPENDENT_SUCCESS', provenance: 'curriculum-rubric', rubricVersion: LESSON_RUBRIC_VERSION,
    policyVersion: LEARNING_POLICY_VERSION, occurredAt: now, consent: 'local-learning-metadata',
    retention: 'metadata-only', recallRating: 3, ...fields,
  });
}
function practical(state: SeedLearningState, taskId: string, outcome: LearningObservation['outcome'], storage: MemoryStorage, reviewCardKey?: string) {
  const task = TASKS.get(taskId)!;
  return applyExerciseOutcome(state, {
    exercise: task.exercise, source: reviewCardKey ? 'review' : 'learn', sourceId: task.lessonId,
    attemptId: 'exercise-attempt', firstObservedAt: now, category: 'general',
    outcome, assistance: 'none', wrongAttempts: outcome === 'INDEPENDENT_ERROR' ? 1 : 0, reviewCardKey,
  }, storage);
}
function dueCard(itemId: string, itemType: FsrsCardState['itemType']) {
  return { ...initFsrsCard({ itemId, itemType, label: itemId, meaningVi: '', unitId: 'unit-0', now: now - 10 * MS_PER_DAY, grade: 3 }), dueAt: now };
}
function talkEvent(utterance: string, finality: 'final' | 'interim') {
  return {
    eventId: 'talk-event', idempotencyKey: 'talk-event', sessionId: 'talk-fixture',
    sourceUtteranceId: 'uturn', kind: 'confirmed_grammar_error' as const, conceptId: 'g-obj-particle',
    finality, utteranceText: utterance, timestamp: now, confirmed: true, evidenceReason: 'text-only fixture',
  };
}

test('T01 shadowing completion is navigable without a mastery or FSRS update', () => {
  const task = TASKS.get('u1-l4-ex2')!;
  const submission = { kind: 'shadowing_done' as const };
  assert.equal(checkExerciseCorrectness(task.exercise, submission).isCorrect, false);
  const feedback = evaluateExerciseSubmission({ exercise: task.exercise, submission, attemptNumber: 1 });
  assert.equal(feedback.status, 'practice_completed');
  assert.equal('fsrsGrade' in feedback, false);
  const state = createInitialState();
  const result = practical(state, task.exercise.id, 'COMPLETION_ONLY', new MemoryStorage());
  assert.equal(result.status, 'accepted');
  assert.equal(result.nextState.aiProfile, state.aiProfile);
  assert.deepEqual(result.nextState.cards, {});
  assert.equal(Object.values(result.nextState.learningReceipts!)[0].projections.engagement, true);
});

test('T02 eligible incorrect response drops scoped Elo, and an unverified Talk error updates neither model', () => {
  const storage = new MemoryStorage();
  const state = createInitialState();
  const result = commitLearningObservation(state, sample(state, { outcome: 'CONFIRMED_ERROR', recallRating: 1 }), storage);
  assert.ok(result.nextState.aiProfile.evidenceElo!['grammar-recognition']!.rating < 1000);
  assert.equal(result.nextState.cards[grammar.itemId!].reviewPhase, 'learning');
  const freeSpeech = talkObservation(state.learnerScope!, talkEvent('커피가 마셔요', 'final'));
  const afterSpeech = commitLearningObservation(result.nextState, freeSpeech, storage);
  assert.deepEqual(afterSpeech.nextState.aiProfile.evidenceElo, result.nextState.aiProfile.evidenceElo);
  assert.deepEqual(afterSpeech.nextState.cards, result.nextState.cards);
  assert.equal(freeSpeech.outcome, 'RECOGNITION_UNCERTAIN');
});

test('T03 replaying a Talk observation or a gradable observation never increments any projection twice', () => {
  const storage = new MemoryStorage();
  const state = createInitialState();
  const o = sample(state);
  const first = commitLearningObservation(state, o, storage);
  const spoken = talkObservation(state.learnerScope!, talkEvent('커피가 마셔요', 'final'));
  const second = commitLearningObservation(first.nextState, spoken, storage);
  assert.equal(commitLearningObservation(second.nextState, spoken, storage).status, 'duplicate');
  const replay = commitLearningObservation(second.nextState, o, storage);
  assert.equal(replay.status, 'duplicate');
  assert.equal(replay.nextState.cards[grammar.itemId!].reps, 1);
  assert.equal(replay.nextState.aiProfile.evidenceElo!['grammar-recognition']!.responses, 1);
  assert.equal(storage.writes, 2);
});

test('T04 durable receipt survives reload and more than 300 intervening events', () => {
  const storage = new MemoryStorage();
  const state = createInitialState();
  const original = sample(state);
  let current = commitLearningObservation(state, original, storage).nextState;
  for (let i = 0; i < 305; i += 1) {
    current = commitLearningObservation(current, sample(current, {
      attemptId: 'seen-' + i, outcome: 'EXPOSURE', recallRating: null,
    }), storage).nextState;
  }
  const reloaded = loadLearningState(storage);
  assert.equal(Object.keys(reloaded.learningReceipts!).length, 306);
  const replay = commitLearningObservation(reloaded, original, storage);
  assert.equal(replay.status, 'duplicate');
  assert.deepEqual(replay.nextState.cards[grammar.itemId!], reloaded.cards[grammar.itemId!]);
});

test('T05 only explicit final transcript can enter the recording path', () => {
  let n = 0;
  const tracker = createTalkTranscriptTracker(() => 'turn-' + ++n);
  const interim = tracker.observe({ text: '커피가' })!;
  assert.equal(interim.final, false);
  assert.equal(tracker.current(), null);
  assert.equal(tracker.observe({ text: '커피가 마셔요', finished: false })?.final, false);
  const final = tracker.observe({ text: '커피를 마셔요', finished: true })!;
  assert.equal(final.id, interim.id);
  assert.ok(final.revision > interim.revision);
  assert.equal(final.final, true);
  assert.equal(tracker.observe({ text: final.text, finished: true }), null);
});

test('C01–C08 final identity follows audio ranges across repeats, replay and ambiguous packets', () => {
  let sequence = 0;
  const tracker = createTalkTranscriptTracker(() => `turn-${++sequence}`);
  const first = tracker.observe({ text: '네', finished: true }, false, { start: 10, end: 20 })!;
  tracker.beginActivity(25);
  const repeat = tracker.observe({ text: '네', finished: true }, false, { start: 25, end: 35 })!;
  assert.notEqual(first.id, repeat.id);
  assert.equal(tracker.observe({ text: '네', finished: true }, false, { start: 25, end: 35 }), null);
  assert.equal(tracker.observe({ text: '네', finished: true }, false, { start: 10, end: 20 }), null);
  assert.equal(tracker.observe({ text: '아니요', finished: true }), null);

  tracker.beginActivity(42);
  const draft = tracker.observe({ text: '저는 커피가…', finished: true }, true, { start: 42, end: 44 })!;
  assert.equal(draft.final, false);
  assert.equal(tracker.current(), null);
  assert.equal(tracker.observe({ text: '네', finished: true }), null);
  const repaired = tracker.observe({ text: '저는 커피가… 아니, 커피를 마셔요.', finished: true }, false, { start: 42, end: 51 })!;
  assert.equal(repaired.id, draft.id);
  assert.equal(repaired.text, '저는 커피가… 아니, 커피를 마셔요.');
  assert.notEqual(repaired.id, repeat.id);
});

test('C09–C14/C16/C19/C20 Gemini wire ordering, interruption, resumption and cleanup with fake PCM', async (t) => {
  const tag = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket');
  const sockets: Socket[] = [];
  class Socket {
    static readonly OPEN = 1;
    readyState = Socket.OPEN;
    bufferedAmount = 0;
    onopen?: () => void;
    onmessage?: (ev: { data: string | Blob }) => void;
    onclose?: (ev: { code: number }) => void;
    sent: Array<Record<string, unknown>> = [];
    constructor() { sockets.push(this); }
    send(data: string) { this.sent.push(JSON.parse(data)); }
    packet(message: object, asBlob = false) {
      const data = JSON.stringify(message);
      this.onmessage?.({ data: asBlob ? new Blob([data]) : data });
    }
    close() {
      this.readyState = 3;
      this.onclose?.({ code: 1000 });
    }
  }
  Object.defineProperty(globalThis, 'WebSocket', { configurable: true, writable: true, value: Socket });
  t.after(() => {
    if (tag) Object.defineProperty(globalThis, 'WebSocket', tag);
  });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ tokenName: 'fixture', model: 'gemini-3.8-live', wsEndpoint: 'wss://fixture.invalid' }));
  let callbacks: TalkAudioEngineCallbacks = {};
  const audio = new TalkAudioEngine();
  t.mock.method(audio, 'setCallbacks', (next: TalkAudioEngineCallbacks) => { callbacks = next; });
  const play = t.mock.method(audio, 'enqueuePcm24kBase64', () => {});
  const cancel = t.mock.method(audio, 'cancelPlayback', () => 1);
  const session = createInitialTalkSessionState();
  const finalized: Array<{ text: string; id: string }> = [];
  const events: Parameters<LiveTalkTransport['connect']>[0]['events'] = {
    onConnectionReady() {}, onSubtitle() {}, onAiAudioStarted() {}, onAiAudioFinished() {},
    onError(message) { assert.fail(message); }, onBargeInDetected() {}, onPedagogyResult() {},
    onUserTurnTranscript(text, _confidence, id) { finalized.push({ text, id }); },
  };
  const params = { audio, preferences: session.preferences, memory: createEmptyTalkLearningMemory(), eloRating: 1000, getSession: () => session, events };
  const transport = new GeminiLiveTalkTransport({ gatewayUrl: 'http://127.0.0.1', gatewayToken: '' });
  t.after(() => transport.disconnect());
  const waitUntil = async (condition: () => boolean) => {
    for (let i = 0; i < 250 && !condition(); i++) await new Promise((resolve) => setTimeout(resolve, 8));
    assert.ok(condition());
  };
  const final = (text: string, startOffset?: string, endOffset?: string, interrupted = false) => ({
    serverContent: { interrupted, inputTranscription: { text, finished: true, startOffset, endOffset } },
  });
  const connect = transport.connect(params);
  await waitUntil(() => sockets.length === 1);
  const first = sockets[0];
  first.onopen?.();
  first.packet({ setupComplete: {} });
  await connect;
  assert.equal(session.preferences.showSubtitles, false);
  callbacks.onPcm16kChunk?.('AA==', 2, 0.01);
  assert.ok(first.sent.some((packet) => packet.realtimeInput));
  first.packet(final('네', '0.1s', '0.3s'), true);
  first.packet({ serverContent: { turnComplete: true, generationComplete: true } });
  first.packet(final('네'));
  first.packet({ voiceActivity: { type: 'ACTIVITY_START', audioOffset: '1s' } });
  first.packet(final('네', '1s', '1.2s', true));
  first.packet(final('네', '0.100s', '0.300s'));
  first.packet({ serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AA==' } }] } } });
  first.packet({ sessionResumptionUpdate: { resumable: true, newHandle: 'fixture-resume' } });
  await waitUntil(() => play.mock.callCount() === 1);
  assert.deepEqual(finalized.map((turn) => turn.text), ['네', '네']);
  assert.notEqual(finalized[0].id, finalized[1].id);
  assert.equal(cancel.mock.callCount(), 1);

  first.close();
  await waitUntil(() => sockets.length === 2);
  const resumed = sockets[1];
  resumed.onopen?.();
  assert.equal((resumed.sent[0].setup as { sessionResumption: { handle: string } }).sessionResumption.handle, 'fixture-resume');
  resumed.packet({ setupComplete: {} });
  resumed.packet(final('네', '1s', '1.2s'));
  first.packet(final('cũ', '2s', '2.3s'), true);
  await waitUntil(() => Boolean(callbacks.onPcm16kChunk));
  await new Promise((resolve) => setTimeout(resolve, 20));
  callbacks.onPcm16kChunk?.('AA==', 2, 0.01);
  resumed.packet({ voiceActivity: { type: 'ACTIVITY_START', audioOffset: '3s' } });
  resumed.packet(final('Vâng, 저는 학생이에요', '3s', '3.5s'));
  await waitUntil(() => finalized.length === 3);
  assert.deepEqual(finalized.map((turn) => turn.text), ['네', '네', 'Vâng, 저는 학생이에요']);

  await transport.disconnect();
  assert.equal(resumed.readyState, 3);
  assert.equal(callbacks.onPcm16kChunk, undefined);
  resumed.packet(final('cũ', '4s', '4.4s'));
  const newCall = new GeminiLiveTalkTransport({ gatewayUrl: 'http://127.0.0.1', gatewayToken: '' });
  t.after(() => newCall.disconnect());
  const connectAgain = newCall.connect(params);
  await waitUntil(() => sockets.length === 3);
  sockets[2].packet({ setupComplete: {} });
  await connectAgain;
  sockets[2].packet(final('네', '0.1s', '0.3s'));
  await waitUntil(() => finalized.length === 4);
  assert.equal(finalized[3].text, '네');
  assert.equal(new Set(finalized.map((turn) => turn.id)).size, 4);
});

test('T06 within-turn self repair: interim error is never stored, final text with unknown recognition stays ungraded', () => {
  const storage = new MemoryStorage();
  const state = createInitialState();
  assert.equal(commitLearningObservation(state, talkObservation(state.learnerScope!, talkEvent('커피가', 'interim')), storage).status, 'ineligible');
  assert.equal(storage.writes, 0);
  const final = talkObservation(state.learnerScope!, {
    ...talkEvent('커피가, 커피를 마셔요', 'final'), kind: 'self_correction',
  });
  const result = commitLearningObservation(state, final, storage);
  assert.equal(result.status, 'accepted');
  assert.equal(final.outcome, 'SELF_CORRECTION');
  assert.equal(result.nextState.aiProfile, state.aiProfile);
  assert.deepEqual(result.nextState.cards, {});
});

test('C15 two genuine repetitions retain practice history and neither confers mastery', () => {
  let n = 0;
  const tracker = createTalkTranscriptTracker(() => `shadow-${++n}`);
  const storage = new MemoryStorage();
  const initial = createInitialState();
  for (const start of [0, 20]) {
    const turn = tracker.observe({ text: '가', finished: true }, false, { start, end: start + 10 })!;
    const observation = talkObservation(initial.learnerScope!, {
      ...talkEvent(turn.text, 'final'), sourceUtteranceId: turn.id, kind: 'repetition_after_demo',
    });
    assert.equal(commitLearningObservation(initial, observation, storage).status, 'accepted');
    assert.equal(commitLearningObservation(initial, observation, storage).status, 'duplicate');
  }
  const stored = loadLearningState(storage);
  assert.deepEqual(stored.cards, {});
  assert.deepEqual(stored.aiProfile, initial.aiProfile);
  assert.equal(Object.values(stored.learningReceipts!).length, 2);
  assert.ok(Object.values(stored.learningReceipts!).every((record) =>
    record.outcome === 'DEMONSTRATION_REPETITION' && record.projections.engagement && !record.projections.bkt));
});

test('T07 exposure, model repetition and guided repair remain history only', () => {
  const state = createInitialState();
  const storage = new MemoryStorage();
  for (const outcome of ['EXPOSURE', 'DEMONSTRATION_REPETITION', 'ASSISTED_SUCCESS', 'GUIDED_REPAIR', 'NO_RESPONSE'] as const) {
    const o = sample(state, { attemptId: outcome, assistance: 'model', outcome });
    assert.equal(learningEligibility(o).bkt, false);
    const result = commitLearningObservation(state, o, storage);
    assert.equal(result.status, 'accepted');
    assert.deepEqual(result.nextState.cards, {});
    assert.deepEqual(result.nextState.aiProfile, state.aiProfile);
  }
});

test('T08 due grammar without vocabulary matching updates the original legacy card only', () => {
  const key = grammar.conceptId;
  const card = dueCard(key, 'grammar');
  const state = { ...createInitialState(), cards: { [key]: card } };
  const queue = buildDueReviewQueue(state.cards, now);
  assert.equal(queue.queue[0].task.exercise.id, grammar.exercise.id);
  const result = practical(state, grammar.exercise.id, 'INDEPENDENT_SUCCESS', new MemoryStorage(), key);
  assert.deepEqual(Object.keys(result.nextState.cards), [key]);
  assert.equal(result.nextState.cards[key].reps, card.reps + 1);
});

test('T09 phoneme due cards map by exact target and surface unmatched targets', () => {
  const a = dueCard('p-stop-coronal', 'phoneme');
  const b = dueCard('p-korean-phonology', 'phoneme');
  const due = buildDueReviewQueue({ [a.itemId]: a, [b.itemId]: b }, now);
  assert.equal(due.queue[0].task.skill, 'listening-discrimination');
  assert.equal(due.pending[0].cardKey, b.itemId);
  assert.equal(due.dueCount, 2);
  const wrongKind = dueCard(grammar.itemId!, 'phoneme');
  assert.equal(buildDueReviewQueue({ [wrongKind.itemId]: wrongKind }, now).queue.length, 0);
});

test('T10 legacy exercise ID can resolve to a typed skill or stays pending for shadowing', () => {
  const a = dueCard('u0-l1-ex3', 'vocab');
  const b = dueCard('u1-l4-ex2', 'vocab');
  const due = buildDueReviewQueue({ [a.itemId]: a, [b.itemId]: b }, now);
  assert.equal(due.queue[0].task.skill, 'hangul-construction');
  assert.deepEqual(due.pending, [{ cardKey: b.itemId, reason: 'missing-or-ambiguous-task' }]);
});

test('T11 independent writing and verified acoustic production project only their own skill', () => {
  const state = createInitialState();
  const storage = new MemoryStorage();
  const writing = sample(state, { source: 'board', sourceId: 'b1', conceptId: 'v-namu', skill: 'written-production',
    taskId: null, itemId: null, provenance: 'verified-ink', assessment: 'production',
    recognition: 'verified', rubricVersion: VERIFIED_PRODUCTION_RUBRIC, recallRating: null });
  const written = commitLearningObservation(state, writing, storage).nextState;
  assert.deepEqual(Object.values(written.aiProfile.evidenceSkills!).map((s) => s.skill), ['written-production']);
  const speaking = sample(state, { ...writing, source: 'talk', sourceId: 's1', skill: 'spoken-production', provenance: 'verified-acoustic' });
  const spoken = commitLearningObservation(written, speaking, storage).nextState;
  assert.deepEqual(Object.values(spoken.aiProfile.evidenceSkills!).map((s) => s.skill), ['written-production', 'spoken-production']);
  assert.deepEqual(spoken.cards, {});
  assert.equal(spoken.aiProfile.evidenceElo, undefined);
  const copied: WonderLearningEvent = {
    boardId: 'b1', eventId: 'written', sourceRegionId: 'region-1', sourceRevision: 9,
    eventType: 'successful_independent_usage', conceptIds: ['v-namu'], recognizedText: '나무',
    confirmed: true, evidenceKind: 'copied_answer', timestamp: now,
  };
  const o = boardObservation(state.learnerScope!, bindBoardEvidence(copied, [], [], 9));
  assert.equal(o.outcome, 'DEMONSTRATION_REPETITION');
  assert.equal(learningEligibility(o).bkt, false);
});

const bbox = { minX: 0, minY: 0, maxX: 10, maxY: 10, width: 10, height: 10 };
const region = {
  boardId: 'b', regionId: 'r', revision: 3, contentRevision: 3, completeness: 'complete',
  recognitionStatus: 'RECOGNIZED', recognizedText: '나무 바다', strokeIds: ['a', 'b'], bbox,
  spans: [{ text: '나무', startIndex: 0, endIndex: 2, strokeIds: ['a'], bbox }],
} as WonderRecognitionRegion;

test('T12 malformed, stale and ambiguous Board targets abstain, verified span returns its strokes', () => {
  assert.equal(resolveWonderAnnotationTarget([region], { regionId: 'missing', targetText: '나무' }, 3), null);
  assert.equal(resolveWonderAnnotationTarget([region], { regionId: 'r', targetText: '사과' }, 3), null);
  assert.equal(resolveWonderAnnotationTarget([region], { regionId: 'r', targetText: '나무' }, 4), null);
  assert.equal(resolveWonderAnnotationTarget([{ ...region, recognizedText: '나무 나무' }], { regionId: 'r', targetText: '나무' }, 3), null);
  assert.deepEqual(resolveWonderAnnotationTarget([region], { regionId: 'r', targetText: '나무' }, 3)?.strokeIds, ['a']);
});

test('T13 intercepted network: neither configured OCR nor tutor sends Board content in local-only mode', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { headers: { 'Content-Type': 'application/json' } }));
  let allowed = false;
  const isCloudAllowed = () => allowed;
  const gateway = { gatewayUrl: 'https://fixture.invalid', gatewayToken: '', isCloudAllowed };
  assert.equal(createBrowserVisionProvider({ ...gateway, allowCloudAi: false, sameOriginVisionReady: true }), undefined);
  await requestWonderServerTutor({ ...gateway, regions: [{ regionId: 'r', recognizedText: '나무', language: 'ko' }], guidanceLevel: 'guided' });
  assert.equal(fetch.mock.callCount(), 0);
  allowed = true;
  const cached = createBrowserVisionProvider({ ...gateway, allowCloudAi: true })!;
  allowed = false;
  const result = await cached.recognizeRegion({ boardId: 'b', regionId: 'r', revision: 3, strokes: [], bbox,
    imageDataUrl: 'data:image/png;base64,AA==' });
  assert.equal(result.status, 'PROVIDER_UNAVAILABLE');
  assert.equal(fetch.mock.callCount(), 0);

  allowed = true;
  const ac = new AbortController();
  let sentSignal: AbortSignal | null | undefined;
  t.mock.method(globalThis, 'fetch', async (_url: RequestInfo | URL, init?: RequestInit) => {
    sentSignal = init?.signal;
    allowed = false;
    ac.abort();
    return new Response(JSON.stringify({ actions: [{ type: 'DRAW_CLOUD' }] }), { headers: { 'Content-Type': 'application/json' } });
  });
  const stale = await requestWonderServerTutor({ ...gateway, signal: ac.signal,
    regions: [{ regionId: 'r', recognizedText: '나무', language: 'ko' }], guidanceLevel: 'guided' });
  assert.equal(sentSignal?.aborted, true);
  assert.deepEqual(stale.actions, []);
});

test('T14 demo returns isolated samples while the actual learner snapshot remains byte-identical', () => {
  const storage = new MemoryStorage();
  const state = createInitialState();
  const persisted = commitLearningObservation(state, sample(state), storage).nextState;
  const before = storage.getItem(LEARNING_STORAGE_KEY);
  const demo = runDemo30DaySimulation();
  assert.ok(demo.attempts.every((attempt) => attempt.exerciseId.startsWith('demo-')));
  assert.ok(demo.attempts.length > 0);
  assert.notDeepEqual(demo.cards, persisted.cards);
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), before);
});

test('T15 absent or invalid acoustic bytes are handled without an assessment request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('no network expected'); });
  for (const audio of [null, new Uint8Array(0), new Uint8Array(80)]) {
    const result = await requestTalkPronunciationAssessment({ gatewayUrl: 'https://fixture.invalid', gatewayToken: '' }, audio, '안녕하세요');
    assert.equal(result.status, 'ACOUSTIC_EVIDENCE_UNAVAILABLE');
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('T16 cold-start and prerequisite graph constrain the automatic ranker', () => {
  const state = createInitialState();
  const p = { profile: state.aiProfile, cards: {}, now, completedLessonIds: [] as string[] };
  assert.deepEqual(selectAdaptivePractice(p).eligibleIds, []);
  const orphan = selectAdaptivePractice({ ...p, completedLessonIds: ['u1-l4'] });
  assert.deepEqual(orphan.selections, []);
  const taught = selectAdaptivePractice({ ...p, completedLessonIds: ['u0-l1'] });
  assert.ok(taught.selections.length > 0 && taught.selections.length <= 2);
  assert.ok(taught.selections.every(({ task }) => task.lessonId === 'u0-l1'));
  assert.equal(TASKS.size, getAllExercises().length);
  const visit = (concept: string, path: string[]) => {
    assert.ok(!path.includes(concept));
    for (const edge of CONCEPT_RELATIONS.filter((edge) => edge.kind === 'PREREQUISITE' && edge.from === concept)) {
      visit(edge.to, [...path, concept]);
    }
  };
  for (const edge of CONCEPT_RELATIONS) {
    assert.ok(CONCEPTS.has(edge.from) && CONCEPTS.has(edge.to));
    visit(edge.from, []);
  }
  assert.ok(Object.values(CONCEPT_ALIASES).every((alias) => CONCEPTS.has(alias)));
  const vocabAlias = dueCard('w-namu', 'vocab');
  assert.equal(buildDueReviewQueue({ [vocabAlias.itemId]: vocabAlias }, now).queue[0].task.exercise.id, 'u0-l2-ex1');
  assert.ok(CONCEPTS.has('j-o'));
  assert.ok(CONCEPTS.has('p-mul'));
});

test('T17 a multi-tag task updates one rubric target and rejects a mismatched concept', () => {
  const state = createInitialState();
  const store = new MemoryStorage();
  const result = practical(state, 'u1-l2-ex2', 'INDEPENDENT_SUCCESS', store).nextState;
  assert.equal(Object.keys(result.aiProfile.evidenceSkills!).length, 1);
  assert.equal(Object.keys(result.cards).length, 1);
  assert.equal(Object.values(result.aiProfile.evidenceSkills!)[0].conceptId, 'intro-identity');
  const mismatch = sample(state, { conceptId: 'g-object-eul-reul' });
  assert.equal(learningEligibility(mismatch).bkt, false);
});

test('T18 interrupted single-key write leaves previous snapshot replayable and rejects corrupted persisted bytes', () => {
  const storage = new MemoryStorage();
  const state = markLessonCompleted(createInitialState(), 'u0-l1', storage);
  const previous = storage.getItem(LEARNING_STORAGE_KEY);
  const o = sample(state);
  storage.failWrites = true;
  assert.equal(commitLearningObservation(state, o, storage).status, 'storage_error');
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), previous);
  storage.failWrites = false;
  const reloaded = loadLearningState(storage);
  const recovered = commitLearningObservation(reloaded, o, storage);
  assert.equal(recovered.nextState.cards[grammar.itemId!].reps, 1);
  assert.equal(commitLearningObservation(loadLearningState(storage), o, storage).status, 'duplicate');
  storage.setItem(LEARNING_STORAGE_KEY, '{broken');
  assert.equal(commitLearningObservation(state, o, storage).status, 'storage_error');
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), '{broken');
});

test('A01 valid JSON with cards:null cannot crash the Learn map', () => {
  const storage = new MemoryStorage();
  const raw = JSON.stringify({ ...createInitialState(), cards: null });
  storage.setItem(LEARNING_STORAGE_KEY, raw);
  assert.deepEqual(Object.values(loadLearningState(storage).cards), []);
  assert.equal(loadLearningState(storage).recovery?.status, 'degraded');
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), raw);
});

for (const [id, field, change] of [
  ['A02', 'cards', { cards: [] }],
  ['A03', 'attempts', { attempts: null }],
  ['A04', 'cards', { cards: { broken: { itemId: 'broken', dueAt: 'yesterday' } } }],
  ['A05', 'aiProfile.skills', { aiProfile: { ...createInitialState().aiProfile, skills: {
    ...createInitialState().aiProfile.skills, kc_morph_particles: {
      ...createInitialState().aiProfile.skills.kc_morph_particles, pKnown: 1.1,
    },
  } } }],
  ['A06', 'aiProfile.eloRating', { aiProfile: { ...createInitialState().aiProfile, eloRating: -1 } }],
  ['A07', 'learningReceipts', { learningReceipts: { damaged: {
    fingerprint: 'not JSON', outcome: 'EXPOSURE', occurredAt: now,
    projections: { history: true, bkt: false, elo: false, fsrs: false, memory: true, engagement: false },
  } } }],
] as const) {
  test(`${id} validates ${field} and retains unaffected progress`, () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ ...createInitialState(), totalXp: 42, ...change });
    storage.setItem(LEARNING_STORAGE_KEY, raw);
    const state = loadLearningState(storage);
    assert.ok(state.recovery?.fields.includes(field));
    assert.equal(state.totalXp, 42);
    assert.equal(commitLearningObservation(state, sample(state), storage).status, 'storage_error');
    assert.equal(storage.getItem(LEARNING_STORAGE_KEY), raw);
  });
}

test('A08 missing legacy fields migrate with historical provenance and defaults', () => {
  const storage = new MemoryStorage();
  const raw = '{"totalXp":12,"completedLessonIds":["u0-l1"]}';
  storage.setItem(LEARNING_STORAGE_KEY, raw);
  const state = loadLearningState(storage);
  assert.equal(state.recovery, undefined);
  assert.equal(state.historicalIntegrity, 'legacy-provenance-incomplete');
  assert.equal(state.totalXp, 12);
  assert.deepEqual(state.completedLessonIds, ['u0-l1']);
  assert.deepEqual(state.learningReceipts, {});
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), raw);
});

test('A17 an older due card without elapsed telemetry keeps its exact key and review history', () => {
  const storage = new MemoryStorage();
  const key = grammar.conceptId;
  const { lastElapsedDays: _elapsed, ...legacyCard } = dueCard(key, 'grammar');
  storage.setItem(LEARNING_STORAGE_KEY, JSON.stringify({ cards: { [key]: legacyCard }, totalXp: 10 }));
  const loaded = loadLearningState(storage);
  assert.equal(loaded.recovery, undefined);
  assert.deepEqual(loaded.cards[key], legacyCard);
  assert.equal(loaded.historicalIntegrity, 'legacy-provenance-incomplete');
  const result = practical(loaded, grammar.exercise.id, 'INDEPENDENT_SUCCESS', storage, key);
  assert.equal(result.status, 'accepted');
  const reloaded = loadLearningState(storage);
  assert.equal(reloaded.recovery, undefined);
  assert.deepEqual(Object.keys(reloaded.cards), [key]);
  assert.equal(reloaded.cards[key].reps, legacyCard.reps + 1);
  assert.equal(reloaded.cards[key].lastElapsedDays, 10);
});

for (const [id, raw, field] of [
  ['A09', '{broken', 'json'],
  ['A09 empty bytes', '', 'json'],
  ['A10', '{"evidenceVersion":2,"cards":{}}', 'future-version'],
  ['A10 invalid version type', '{"evidenceVersion":"1"}', 'unsupported-version'],
] as const) {
  test(`${id} requires explicit recovery and preserves the original bytes`, () => {
    const storage = new MemoryStorage();
    storage.setItem(LEARNING_STORAGE_KEY, raw);
    const state = loadLearningState(storage);
    assert.deepEqual(state.recovery, { status: 'recovery-required', fields: [field] });
    assert.equal(commitLearningObservation(state, sample(state), storage).status, 'storage_error');
    assert.equal(storage.getItem(LEARNING_STORAGE_KEY), raw);
  });
}

test('A11/A13/A14/A15 partial history survives reload and all writes are blocked without backup quota', () => {
  const storage = new MemoryStorage();
  const initial = createInitialState();
  const o = sample(initial, { attemptId: 'exercise-attempt' });
  const original = practical(initial, grammar.exercise.id, 'INDEPENDENT_SUCCESS', storage).nextState;
  const extraCard = dueCard('p-stop-coronal', 'phoneme');
  const raw = JSON.stringify({ ...original, cards: { broken: null, [extraCard.itemId]: extraCard }, attempts: [...original.attempts, {}] });
  storage.setItem(LEARNING_STORAGE_KEY, raw);
  storage.failWrites = true;
  const state = loadLearningState(storage);
  assert.deepEqual(state.attempts, original.attempts);
  assert.deepEqual(state.cards, { [extraCard.itemId]: extraCard });
  assert.deepEqual(state.learningReceipts, original.learningReceipts);
  assert.equal(state.totalXp, original.totalXp);
  assert.ok(state.recovery?.fields.includes('projections'));
  assert.deepEqual(loadLearningState(storage), state);
  assert.equal(commitLearningObservation(initial, o, storage).status, 'storage_error');
  assert.deepEqual(markLessonCompleted(initial, 'u0-l1', storage), state);
  assert.deepEqual(recordRankerDecision(initial, {
    policyVersion: 'fixture', intent: 'general', eligibleIds: [], selections: [], occurredAt: now,
  }, storage), state);
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), raw);

  storage.failWrites = false;
  storage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(original));
  const recovered = loadLearningState(storage);
  assert.equal(recovered.recovery, undefined);
  assert.equal(commitLearningObservation(recovered, o, storage).status, 'duplicate');
  assert.equal(recovered.cards[grammar.itemId!].reps, 1);
});

test('A12/A16 current snapshot round-trip and atomic quota failure preserve model, receipts and progress', () => {
  const storage = new MemoryStorage();
  const initial = createInitialState();
  const committed = practical(initial, grammar.exercise.id, 'INDEPENDENT_SUCCESS', storage).nextState;
  const previous = markLessonCompleted(committed, grammar.lessonId, storage);
  const bytes = storage.getItem(LEARNING_STORAGE_KEY);
  const loaded = loadLearningState(storage);
  assert.equal(loaded.recovery, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded)), JSON.parse(JSON.stringify(previous)));
  storage.failWrites = true;
  assert.equal(commitLearningObservation(loaded, sample(loaded, { attemptId: 'another' }), storage).status, 'storage_error');
  assert.equal(storage.getItem(LEARNING_STORAGE_KEY), bytes);
  assert.deepEqual(loadLearningState(storage), loaded);
});

test('A18/A19 Web Locks share a write lane, fallback re-reads storage on sequential deliveries', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
  });
  let queue = Promise.resolve<unknown>(undefined);
  const locksUsed: string[] = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: {
    request(name: string, callback: () => unknown) {
      locksUsed.push(name);
      queue = queue.then(callback);
      return queue;
    },
  } } });
  const storage = new MemoryStorage();
  const stale = createInitialState();
  const input = sample(stale);
  const run = () => withLearnerLock(() => commitLearningObservation(stale, input, storage));
  assert.deepEqual((await Promise.all([run(), run()])).map((result) => result.status), ['accepted', 'duplicate']);
  assert.deepEqual(locksUsed, ['seed-learning-state-v1', 'seed-learning-state-v1']);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  assert.equal((await run()).status, 'duplicate');
  assert.equal(loadLearningState(storage).cards[grammar.itemId!].reps, 1);
});

test('T19 historical state migration keeps original card, progress, attempts and independent Board/Talk keys', () => {
  const storage = new MemoryStorage();
  const { evidenceVersion: _v, learnerScope: _scope, learningReceipts: _r, historicalIntegrity: _h, ...legacy } = createInitialState();
  const card = dueCard('g-topic-eun-neun', 'grammar');
  legacy.cards[card.itemId] = card;
  legacy.totalXp = 250;
  legacy.completedLessonIds = ['u0-l1'];
  legacy.attempts = runDemo30DaySimulation().attempts.slice(0, 1);
  storage.setItem(LEARNING_STORAGE_KEY, JSON.stringify(legacy));
  storage.setItem('seed_talk_learning_memory_v1', 'talk-fixture');
  storage.setItem('seed_wonder_boards_v2', 'board-fixture');
  storage.setItem('seed_talk_preferences_v1', 'preferences-fixture');
  const state = loadLearningState(storage);
  assert.equal(state.historicalIntegrity, 'legacy-provenance-incomplete');
  const changed = commitLearningObservation(state, sample(state, { outcome: 'EXPOSURE' }), storage).nextState;
  assert.deepEqual(changed.cards[card.itemId], card);
  assert.deepEqual(changed.attempts, legacy.attempts);
  assert.deepEqual(changed.completedLessonIds, legacy.completedLessonIds);
  assert.equal(changed.totalXp, legacy.totalXp);
  assert.equal(storage.getItem('seed_talk_learning_memory_v1'), 'talk-fixture');
  assert.equal(storage.getItem('seed_wonder_boards_v2'), 'board-fixture');
  assert.equal(storage.getItem('seed_talk_preferences_v1'), 'preferences-fixture');
});

test('T20 unresolved due tasks do not fall back to unrelated smart practice and workload is capped', () => {
  const unresolved = dueCard('g-obj-particle', 'grammar');
  const only = buildDueReviewQueue({ [unresolved.itemId]: unresolved }, now);
  assert.deepEqual(only.queue, []);
  assert.equal(only.pending[0].cardKey, unresolved.itemId);
  const a = dueCard('p-stop-coronal', 'phoneme');
  const b = dueCard('p-stop-labial', 'phoneme');
  const list = buildDueReviewQueue({ [a.itemId]: a, [b.itemId]: b }, now, 1);
  assert.equal(list.queue.length, 1);
  assert.equal(list.deferredCount, 1);
});

test('T21 stale Talk reply is suppressed on either channel, valid immediate action passes the shared boundary', () => {
  const session = reduceTalkSessionState(createInitialTalkSessionState(), { type: 'USER_TURN_STARTED', utteranceId: 'turn-1' });
  const act = TalkPedagogicalActionSchema.parse({
    actionId: 'a', type: 'CONTINUE_CONVERSATION', sessionId: session.lifecycleIds.sessionId,
    sourceUtteranceId: 'turn-1', contextRevision: session.lifecycleIds.transcriptRevision,
    evidenceProvenance: 'deepseek_backend', evidenceGates: {
      recognitionReliability: { passed: false, confidence: null, reason: 'unknown' },
      linguisticReliability: { passed: false, confidence: null, reason: 'unknown' },
      acousticReliability: { passed: false, source: 'none', reason: 'text only' },
    },
    intendedTiming: 'immediate', expirationCondition: 'topic_changed', priority: 1, createdAt: now,
  });
  assert.deepEqual(approveTalkToolActions([act], session, session, true), [act]);
  assert.deepEqual(approveTalkToolActions([act], session, session, false), []);
  assert.deepEqual(approveTalkToolActions([act], session, { ...session, activeTopic: 'new_topic' }, true), []);
  assert.deepEqual(approveTalkToolActions([{ ...act, intendedTiming: 'next_natural_pause' }], session, session, true), []);
});

test('T22 story precedes comprehension and the guided template needs distinct name and occupation', () => {
  assert.equal(nextLessonPhase(true, true), 'intro');
  assert.equal(nextLessonPhase(false, true), 'story');
  const task = TASKS.get('u1-l4-ex3')!.exercise;
  const check = (text: string) => checkExerciseCorrectness(task, { kind: 'text', text }).isCorrect;
  assert.equal(check('저는 학생이에요.'), false);
  assert.equal(check('저는 란이에요. 저는 란이에요.'), false);
  assert.equal(check('제 이름은 란이에요. 저는 의사예요.'), true);
});

test('T24 same acquisition identity with conflicting payload is rejected and older revision is superseded', () => {
  const store = new MemoryStorage();
  const state = createInitialState();
  const o = sample(state, { revision: 2 });
  const first = commitLearningObservation(state, o, store);
  assert.equal(commitLearningObservation(first.nextState, { ...o, revision: 1 }, store).status, 'superseded');
  assert.equal(commitLearningObservation(first.nextState, { ...o, outcome: 'INDEPENDENT_ERROR', recallRating: 1 }, store).status, 'conflict');
  assert.equal(commitLearningObservation(first.nextState, { ...o, revision: 3 }, store).status, 'conflict');
  assert.equal(store.writes, 1);
});

test('verified independent correctness improves the matching prediction, while an older distinct attempt cannot rewind state', () => {
  const store = new MemoryStorage();
  const state = createInitialState();
  const first = practical(state, grammar.exercise.id, 'INDEPENDENT_SUCCESS', store).nextState;
  assert.ok(first.aiProfile.evidenceElo!['grammar-recognition']!.rating > 1000);
  assert.equal(first.cards[grammar.itemId!].reps, 1);
  const older = sample(first, { attemptId: 'old', occurredAt: now - 1 });
  const replay = commitLearningObservation(first, older, store);
  assert.deepEqual(replay.nextState.cards, first.cards);
  assert.deepEqual(replay.nextState.aiProfile, first.aiProfile);
  assert.equal(computeBktStep(0.25, true, 1).predictedCorrect, 0.4175);
  assert.ok(Math.abs(computeBktStep(0.25, true, 1).posterior - 0.5508982035928144) < 1e-12);
});


// Values independently evaluated with decimal arithmetic from the pinned FSRS-4.5
// specification (wiki revision 51dc97303485084f7fa247132089fc0fc5b03f84).
test('T23 FSRS-4.5 golden vectors, steps, early/late and elapsed-day boundaries', () => {
  const base = initFsrsCard({ itemId: 'fixture', itemType: 'grammar', label: '', meaningVi: '',
    unitId: 'fixture', grade: 3, now: 0 });
  const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);
  close(retrievability(4, 3.7145), 0.893499500653);
  close(retrievability(base.stability, base.stability), 0.9);
  const vectors = [
    [1, 6.901155, 1.433234489780, 10 * 60 * 1000],
    [2, 6.0314775, 6.234966035076, 6 * MS_PER_DAY],
    [3, 5.1618, 14.808100506496, 15 * MS_PER_DAY],
    [4, 4.2921225, 35.614148256430, 36 * MS_PER_DAY],
  ] as const;
  for (const [grade, difficulty, stability, delay] of vectors) {
    const updated = reviewFsrsCard(base, grade, 4 * MS_PER_DAY);
    close(updated.difficulty, difficulty);
    close(updated.stability, stability);
    assert.equal(updated.dueAt - updated.lastReviewAt, delay);
  }
  for (const [grade, stability] of [[1, 0.4872], [2, 1.4003], [3, 3.7145], [4, 13.8206]] as const) {
    close(initFsrsCard({ ...base, grade, now: 0 }).stability, stability);
  }
  close(reviewFsrsCard(base, 3, 0).stability, 3.7145);
  close(reviewFsrsCard(base, 3, MS_PER_DAY).stability, 6.731068605704);
  close(reviewFsrsCard(base, 3, 30 * MS_PER_DAY).stability, 54.463965224114);
  assert.equal(reviewFsrsCard(base, 3, -1), base);
  assert.ok(reviewFsrsCard({ ...base, stability: 0.1 }, 1, 0).stability <= 0.1);
  assert.equal(nextInterval(9_000_000), FSRS_MAX_INTERVAL_DAYS);

  const start = Date.parse('2026-12-01T23:59:00+07:00');
  const afterMidnight = Date.parse('2026-12-02T00:01:00+07:00');
  const learning = initFsrsCard({ ...base, now: start, grade: 1 });
  assert.equal(learning.reviewPhase, 'learning');
  assert.equal(learning.dueAt, start + 600_000);
  assert.equal(buildDueReviewQueue({ fixture: learning }, afterMidnight).dueCount, 0);
  const stillLearning = reviewFsrsCard(learning, 2, afterMidnight);
  assert.equal(stillLearning.reviewPhase, 'learning');
  assert.equal(stillLearning.dueAt, afterMidnight + 600_000);
  assert.ok(typeof stillLearning.lastElapsedDays === 'number');
  close(stillLearning.lastElapsedDays, 120_000 / MS_PER_DAY);
  assert.equal(reviewFsrsCard(learning, 3, afterMidnight).reviewPhase, 'review');
  assert.equal(reviewFsrsCard({ ...base, lastReviewAt: start }, 3, Date.parse('2026-12-01T17:01:00Z')).lastElapsedDays,
    reviewFsrsCard({ ...base, lastReviewAt: start }, 3, afterMidnight).lastElapsedDays);
});
