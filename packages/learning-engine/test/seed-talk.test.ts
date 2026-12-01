import { commitLearningObservation, createInitialState } from '../../../apps/mobile/src/store/learningStore';
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { TalkPedagogicalActionSchema, TalkPronunciationResultSchema } from '@seed/schema';
import {
  TALK_VOICE_PERSONAS,
  analyzeUtterancePedagogy,
  talkObservation,
  arbitratePedagogicalActions,
  buildDeepSeekPedagogicalPrompt,
  buildSeedTalkVoicePrompt,
  buildTalkToWonderBoardPayload,
  classifyInterruptionSignal,
  createEmptyTalkLearningMemory,
  createInitialTalkSessionState,
  detectSelfCorrection,
  evaluateTurnTakingReadiness,
  parseVoicePreferenceCommands,
  reduceTalkSessionState,
  resolveConversationReferent,
} from '../src/index';
// @ts-ignore - runtime ESM import of gateway module
import { createGatewayServer } from '../../../services/ai-gateway/server.mjs';

test('TALK-1 Multi-channel full-duplex state supports simultaneous channels without single isSpeaking lock', () => {
  let st = createInitialTalkSessionState();
  st = reduceTalkSessionState(st, {
    type: 'START_CALL',
    provider: 'openai_gpt_live',
    transport: 'full_duplex_webrtc',
    now: 1000,
  });
  st = reduceTalkSessionState(st, { type: 'MIC_INITIALIZED', micInitMs: 42 });
  st = reduceTalkSessionState(st, { type: 'CONNECTION_READY', connectionEstablishMs: 190 });
  st = reduceTalkSessionState(st, { type: 'AI_AUDIO_STARTED', responseId: 'resp_1', firstAudioMs: 320 });
  st = reduceTalkSessionState(st, { type: 'USER_TURN_STARTED', utteranceId: 'ut_1' });
  st = reduceTalkSessionState(st, {
    type: 'SET_CHANNELS',
    patch: { backendReasoning: 'delegated', pedagogicalAnalysis: 'analyzing' },
  });

  // Simultaneously AI speaking, mic active, user speaking, and backend reasoning delegated
  assert.equal(st.aiAudio, 'speaking');
  assert.equal(st.microphone, 'active');
  assert.equal(st.userAudio, 'speaking');
  assert.equal(st.backendReasoning, 'delegated');
  assert.equal(st.lifecycleIds.playbackGenerationId, 1);

  // Real barge-in bumps playbackGenerationId so stale audio is dropped
  st = reduceTalkSessionState(st, {
    type: 'BUMP_INTERRUPTION',
    kind: 'barge_in',
    cancelLatencyMs: 18,
    cancelObsoleteBackend: true,
  });
  assert.equal(st.aiAudio, 'interrupted');
  assert.equal(st.playback, 'cancelling');
  assert.equal(st.backendReasoning, 'cancelled');
  assert.equal(st.lifecycleIds.playbackGenerationId, 2);

  // End call cleanly resets mic, playback, connection, and increments playback generation
  st = reduceTalkSessionState(st, { type: 'END_CALL' });
  assert.equal(st.microphone, 'off');
  assert.equal(st.connection, 'disconnected');
  assert.equal(st.lifecycle, 'ended');
  assert.equal(st.lifecycleIds.playbackGenerationId, 3);
});

test('TALK-2 Turn-taking & Interruption classification distinguish hesitations, short acks, echo, and barge-in', () => {
  // Test A / D: "저는... 음... 커피를..." should keep waiting rather than interrupting a beginner
  const hesitating = evaluateTurnTakingReadiness({
    partialTranscript: '저는... 음... 커피를',
    silenceMs: 1600,
    eloRating: 900,
    zeroBeginnerMode: true,
    waitingRequested: false,
  });
  assert.equal(hesitating.status, 'HESITATING');
  assert.ok(hesitating.recommendedWaitMs >= 2500);

  // Explicit "Đợi tôi một chút" waits patiently
  const explicitWait = evaluateTurnTakingReadiness({
    partialTranscript: 'Đợi tôi một chút',
    silenceMs: 4000,
    eloRating: 1100,
    zeroBeginnerMode: false,
    waitingRequested: true,
  });
  assert.equal(explicitWait.status, 'KEEP_LISTENING');

  // Test B vs C vs Echo: short acknowledgment doesn't interrupt AI; echo doesn't interrupt AI; real speech does
  const ack = classifyInterruptionSignal({
    aiCurrentlySpeaking: true,
    micRms: 0.14,
    aiOutputRms: 0.08,
    headsetLikely: true,
    speechDurationMs: 220,
    transcriptSnippet: '네',
  });
  assert.equal(ack.kind, 'short_ack');
  assert.equal(ack.shouldCancelPlayback, false);

  const echo = classifyInterruptionSignal({
    aiCurrentlySpeaking: true,
    micRms: 0.09,
    aiOutputRms: 0.1,
    headsetLikely: false,
    speechDurationMs: 400,
  });
  assert.equal(echo.kind, 'echo_filtered');
  assert.equal(echo.shouldCancelPlayback, false);

  const bargeIn = classifyInterruptionSignal({
    aiCurrentlySpeaking: true,
    micRms: 0.25,
    aiOutputRms: 0.05,
    headsetLikely: true,
    speechDurationMs: 360,
    transcriptSnippet: 'Khoan, ý tôi không phải vậy',
  });
  assert.equal(bargeIn.kind, 'barge_in');
  assert.equal(bargeIn.shouldCancelPlayback, true);
});

test('TALK-3 Pedagogy enforces Evidence Gates A/B/C, Zero Beginner, Self-Correction, Natural Alternatives, Transfer & Referent Repair', () => {
  const mem = createEmptyTalkLearningMemory(1000);
  let session = createInitialTalkSessionState({}, mem);
  session = reduceTalkSessionState(session, {
    type: 'START_CALL',
    provider: 'gemini_live',
    transport: 'full_duplex_websocket',
    now: 1000,
  });

  // Test I: Uncertain recognition -> NEVER emit grammar error or negative mastery event
  const uncertain = analyzeUtterancePedagogy({
    session,
    transcript: '커피가 마셔요',
    recognitionConfidence: 0.32,
    memory: mem,
  });
  assert.equal(uncertain.actions[0]?.type, 'REQUEST_REPETITION');
  assert.equal(uncertain.events[0]?.kind, 'recognition_uncertainty');
  assert.equal(uncertain.events[0]?.confirmed, false);

  // Test E: Confirmed particle error "저는 커피가 마셔요."
  const errAnalysis = analyzeUtterancePedagogy({
    session,
    transcript: '저는 커피가 마셔요.',
    recognitionConfidence: 0.94,
    memory: mem,
  });
  assert.equal(errAnalysis.actions[0]?.type, 'EXPLAIN_GRAMMAR');
  assert.equal(errAnalysis.actions[0]?.suggestedCorrection, '커피를 마셔요');
  assert.equal(errAnalysis.events[0]?.kind, 'confirmed_grammar_error');
  assert.equal(errAnalysis.actions[0]?.evidenceGates.acousticReliability.passed, false);
  TalkPedagogicalActionSchema.parse(errAnalysis.actions[0]);

  // Test F: Valid natural sentence "저는 커피를 좋아해요." MUST NOT be marked as error
  const naturalAnalysis = analyzeUtterancePedagogy({
    session,
    transcript: '저는 커피를 좋아해요.',
    recognitionConfidence: 0.96,
    memory: mem,
  });
  assert.equal(naturalAnalysis.actions[0]?.type, 'SUGGEST_NATURAL_EXPRESSION');
  assert.equal(naturalAnalysis.actions[0]?.isNaturalAlternativeOnly, true);
  assert.equal(naturalAnalysis.events[0]?.kind, 'independent_correct_production');

  // Test G: Self-correction "저는 커피가... 아니, 커피를 마셔요."
  const sc = detectSelfCorrection('저는 커피가... 아니, 커피를 마셔요.');
  assert.equal(sc.detected, true);
  const scAnalysis = analyzeUtterancePedagogy({
    session,
    transcript: '저는 커피가... 아니, 커피를 마셔요.',
    recognitionConfidence: 0.93,
    memory: mem,
  });
  assert.equal(scAnalysis.events[0]?.kind, 'self_correction');
  assert.ok(!scAnalysis.actions.some((a) => a.type === 'EXPLAIN_GRAMMAR'));

  // Test D: Zero Beginner onboarding
  const zbAnalysis = analyzeUtterancePedagogy({
    session,
    transcript: 'Tôi hoàn toàn chưa biết gì về tiếng Hàn. Bạn dạy tôi với.',
    recognitionConfidence: 0.97,
    memory: mem,
  });
  assert.equal(zbAnalysis.preferencePatch.zeroBeginnerMode, true);
  assert.equal(zbAnalysis.actions[0]?.type, 'REDUCE_DIFFICULTY');

  // Test H: Mixed language & quantity follow-up ("Tôi muốn nói 커피 주세요 nhưng muốn gọi hai ly.")
  const mixedAnalysis = analyzeUtterancePedagogy({
    session,
    transcript: 'Tôi muốn nói 커피 주세요 nhưng muốn gọi hai ly.',
    recognitionConfidence: 0.95,
    memory: mem,
  });
  assert.equal(mixedAnalysis.actions[0]?.suggestedCorrection, '커피 두 잔 주세요');

  // Active knowledge transfer ("차 한 잔 주세요" after learning "커피 한 잔 주세요")
  session = reduceTalkSessionState(session, {
    type: 'ADD_REFERENT',
    referent: {
      koreanPhrase: '커피 한 잔 주세요',
      meaningVi: 'Cho tôi một ly cà phê',
      topic: 'cafe_ordering',
      turnIndex: 1,
      createdAt: 1100,
    },
  });
  const transfer = analyzeUtterancePedagogy({
    session,
    transcript: '차 한 잔 주세요.',
    recognitionConfidence: 0.95,
    memory: mem,
  });
  assert.equal(transfer.events[0]?.kind, 'transfer_success');

  // Conversation repair ("Không, cái từ trước đó cơ.")
  session = reduceTalkSessionState(session, {
    type: 'ADD_REFERENT',
    referent: {
      koreanPhrase: '주스 한 잔 주세요',
      meaningVi: 'Cho tôi một ly nước ép',
      topic: 'cafe_ordering',
      turnIndex: 2,
      createdAt: 1200,
    },
  });
  const repair = resolveConversationReferent('Không, cái từ trước đó cơ.', session.referents);
  assert.equal(repair.resolvedReferent?.koreanPhrase, '커피 한 잔 주세요');

  // Voice preference commands
  const prefCmd = parseVoicePreferenceCommands('Nói chậm hơn và đừng sửa nhiều quá, giải thích bằng cách viết ra');
  assert.equal(prefCmd.patch.speechRate, 'slow');
  assert.equal(prefCmd.patch.correctionIntensity, 'gentle');
  assert.equal(prefCmd.requestedWonderBoard, true);
});

test('TALK-4 Arbitration drops stale DeepSeek actions and records text observations without false mastery', () => {
  let session = createInitialTalkSessionState();
  session = reduceTalkSessionState(session, {
    type: 'START_CALL',
    provider: 'openai_gpt_live',
    transport: 'full_duplex_webrtc',
  });
  // Advance transcriptRevision by 4 turns
  for (let i = 0; i < 4; i++) {
    session = reduceTalkSessionState(session, { type: 'USER_TURN_STARTED' });
  }

  const staleAction = TalkPedagogicalActionSchema.parse({
    actionId: 'act_stale_1',
    type: 'EXPLAIN_GRAMMAR',
    sessionId: session.lifecycleIds.sessionId,
    sourceUtteranceId: 'ut_old',
    contextRevision: 0,
    evidenceProvenance: 'deepseek_backend',
    evidenceGates: {
      recognitionReliability: { passed: true, confidence: 0.9, reason: 'ok' },
      linguisticReliability: { passed: true, confidence: 0.9, reason: 'ok' },
      acousticReliability: { passed: false, source: 'none', reason: 'text' },
    },
    conceptId: 'g-obj-particle',
    intendedTiming: 'immediate',
    expirationCondition: 'topic_changed',
    targetText: '커피가 마셔요',
    suggestedCorrection: '커피를 마셔요',
    explanationVi: 'Sửa cũ',
    createdAt: Date.now(),
  });

  const arb = arbitratePedagogicalActions([staleAction], session);
  assert.equal(arb.droppedStale.length, 1);
  assert.equal(arb.deliverNow.length, 0);

  // Both uncertain and text-only productions lack a verified assessment.
  const initial = createInitialState();
  const events = [
    {
      eventId: 'e1',
      idempotencyKey: 'k1',
      sessionId: 's1',
      sourceUtteranceId: 'u1',
      kind: 'recognition_uncertainty' as const,
      conceptId: 'g-obj-particle',
      kcId: 'kc_morph_particles' as const,
      utteranceText: '...',
      confirmed: false,
      evidenceReason: 'low conf',
      timestamp: 1000,
    },
    {
      eventId: 'e2',
      idempotencyKey: 'k2',
      sessionId: 's1',
      sourceUtteranceId: 'u2',
      kind: 'independent_correct_production' as const,
      conceptId: 'g-obj-particle',
      kcId: 'kc_morph_particles' as const,
      utteranceText: '저는 커피를 마셔요.',
      expectedTarget: '커피를 마셔요',
      confirmed: true,
      evidenceReason: 'valid usage',
      timestamp: 2000,
    },
  ];
  const observations = events.map((event) => talkObservation(initial.learnerScope!, { ...event, finality: 'final' }));
  const local = { getItem: () => null, setItem: () => {} };
  const once = observations.reduce((state, observation) => commitLearningObservation(state, observation, local).nextState, initial);
  const twice = commitLearningObservation(once, observations[1], local);
  assert.equal(Object.keys(once.learningReceipts!).length, 2);
  assert.equal(twice.status, 'duplicate');
  assert.deepEqual(twice.nextState.aiProfile, initial.aiProfile);
  assert.deepEqual(twice.nextState.cards, {});
  const mem = createEmptyTalkLearningMemory(2000);
  assert.deepEqual(mem.masteredPhrases, []);

  const wbPayload = buildTalkToWonderBoardPayload({
    action: staleAction,
    sourceUtteranceId: 'u2',
    now: 2500,
  });
  assert.equal(wbPayload.correctedKo, '커피를 마셔요');

  // Verify prompts never leak developer prompt jargon & forbid fake pronunciation scores
  const voicePrompt = buildSeedTalkVoicePrompt({
    provider: 'gemini_live',
    preferences: session.preferences,
    memory: mem,
  });
  assert.ok(voicePrompt.includes('SEED Talk'));
  assert.ok(voicePrompt.includes('transparently an AI tutor'));
  assert.ok(buildDeepSeekPedagogicalPrompt().includes('UNTRUSTED DATA'));

  // Pronunciation discriminated union strictly refuses unverified text scores
  const unavail = TalkPronunciationResultSchema.parse({
    status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE',
    provider: 'none',
    reason: 'Missing Azure Speech credentials',
  });
  assert.equal(unavail.status, 'ACOUSTIC_EVIDENCE_UNAVAILABLE');
});

test('TALK-5 Gateway /api/talk/* enforces auth, honest 503 LIVE_VOICE_VALIDATION_BLOCKED, and mocked provider contracts', async () => {
  const srvUnconf = createGatewayServer({
    authToken: 'talk-secret',
    rateLimitMax: 20,
    openaiKey: '',
    geminiKey: '',
    deepseekKey: '',
    azureSpeechKey: '',
    azureSpeechRegion: '',
  });
  await new Promise<void>((resolve) => srvUnconf.listen(0, '127.0.0.1', () => resolve()));
  const port = (srvUnconf.address() as { port: number }).port;

  const reqJson = (p: number, method: string, path: string, headers: Record<string, string>, body?: unknown) =>
    new Promise<{ status: number; json: Record<string, unknown> }>((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port: p, path, method, headers: { 'Content-Type': 'application/json', ...headers } },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            resolve({
              status: res.statusCode ?? 0,
              json: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'),
            });
          });
        }
      );
      req.on('error', reject);
      if (body !== undefined) req.write(JSON.stringify(body));
      req.end();
    });

  try {
    const h = await reqJson(port, 'GET', '/api/talk/health', {});
    assert.equal(h.status, 200);
    assert.equal(h.json.recommendedArchitecture, 'unconfigured');

    const unauth = await reqJson(port, 'POST', '/api/talk/session', {}, { provider: 'gemini_live' });
    assert.equal(unauth.status, 401);

    const blockedSession = await reqJson(
      port,
      'POST',
      '/api/talk/session',
      { Authorization: 'Bearer talk-secret' },
      { provider: 'gemini_live' }
    );
    assert.equal(blockedSession.status, 503);
    assert.equal(blockedSession.json.error, 'LIVE_VOICE_VALIDATION_BLOCKED');

    const blockedPron = await reqJson(
      port,
      'POST',
      '/api/talk/pronunciation',
      { Authorization: 'Bearer talk-secret' },
      { audioBase64: 'UklGRg==', referenceText: '안녕하세요' }
    );
    assert.equal(blockedPron.status, 503);
    assert.equal(blockedPron.json.status, 'ACOUSTIC_EVIDENCE_UNAVAILABLE');
  } finally {
    await new Promise<void>((resolve) => srvUnconf.close(() => resolve()));
  }

  // Mocked upstream contracts for Gemini ephemeral token + DeepSeek pedagogy
  const srvMock = createGatewayServer({
    geminiKey: 'mock-gem-key',
    deepseekKey: 'mock-ds-key',
    fetchImpl: async (url: string) => {
      if (String(url).includes('auth_tokens')) {
        return {
          ok: true,
          status: 200,
          async json() {
            return { name: 'ephemeral_token_demo_123', expireTime: '2026-12-01T00:00:00Z' };
          },
        };
      }
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            usage: { total_tokens: 120 },
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    learnerIntent: 'practice_sentence',
                    detectedTopic: 'cafe_ordering',
                    actions: [
                      {
                        type: 'EXPLAIN_GRAMMAR',
                        conceptId: 'g-obj-particle',
                        intendedTiming: 'immediate',
                        targetText: '커피가 마셔요',
                        suggestedCorrection: '커피를 마셔요',
                        explanationVi: 'Dùng 를 cho tân ngữ của hành động.',
                        exampleKo: '저는 커피를 마셔요.',
                        exampleVi: 'Tôi uống cà phê.',
                        hintVi: '',
                        isNaturalAlternativeOnly: false,
                        priority: 1,
                      },
                    ],
                  }),
                },
              },
            ],
          };
        },
      };
    },
  });
  await new Promise<void>((resolve) => srvMock.listen(0, '127.0.0.1', () => resolve()));
  const mockPort = (srvMock.address() as { port: number }).port;
  try {
    const gemSess = await reqJson(mockPort, 'POST', '/api/talk/session', {}, { provider: 'gemini_live' });
    assert.equal(gemSess.status, 200);
    assert.equal(gemSess.json.mode, 'websocket_ephemeral');
    assert.equal(gemSess.json.tokenName, 'ephemeral_token_demo_123');
    // Must NEVER leak long-lived GEMINI_API_KEY
    assert.equal(JSON.stringify(gemSess.json).includes('mock-gem-key'), false);

    const ped = await reqJson(mockPort, 'POST', '/api/talk/pedagogy', {}, {
      sessionId: 's1',
      sourceUtteranceId: 'u1',
      contextRevision: 1,
      untrustedLearnerUtterance: '저는 커피가 마셔요.',
    });
    assert.equal(ped.status, 200);
    assert.equal((ped.json.actions as Array<{ suggestedCorrection: string }>)[0].suggestedCorrection, '커피를 마셔요');
  } finally {
    await new Promise<void>((resolve) => srvMock.close(() => resolve()));
  }
});

test('TALK-6 V3 voice personas, default hidden subtitles, English switch, CJK hallucination rejection & NO_ACTION schema', () => {
  // Default subtitles must be hidden (voice-first UI)
  const initial = createInitialTalkSessionState();
  assert.equal(initial.preferences.showSubtitles, false);
  assert.equal(initial.preferences.voicePersona, 'yuna');

  // Official verified Gemini Live prebuilt voices
  assert.equal(TALK_VOICE_PERSONAS.yuna.geminiVoiceName, 'Aoede');
  assert.equal(TALK_VOICE_PERSONAS.haru.geminiVoiceName, 'Kore');
  assert.equal(TALK_VOICE_PERSONAS.min.geminiVoiceName, 'Puck');

  // V3 prompts include voice-first natural guidance & NO_ACTION option
  const livePrompt = buildSeedTalkVoicePrompt({
    provider: 'gemini_live',
    preferences: initial.preferences,
    memory: createEmptyTalkLearningMemory(1000),
  });
  assert.ok(livePrompt.includes('Yuna'));
  assert.ok(livePrompt.includes('Avoid repetitive acknowledgments'));
  assert.ok(buildDeepSeekPedagogicalPrompt().includes('NO_ACTION'));

  // Explicit English language switch command
  const enCmd = parseVoicePreferenceCommands('Nói ra bằng tiếng Anh đi bạn ơi');
  assert.equal(enCmd.patch.supportLanguage, 'en');
  const enAnalysis = analyzeUtterancePedagogy({
    session: initial,
    transcript: 'Nói bằng tiếng Anh giúp tôi với',
    recognitionConfidence: 0.95,
    memory: createEmptyTalkLearningMemory(1000),
  });
  assert.equal(enAnalysis.preferencePatch.supportLanguage, 'en');
  assert.equal(enAnalysis.actions[0]?.type, 'SWITCH_SUPPORT_LANGUAGE');

  // CJK-only ASR hallucination (Chinese output during Korean/Vietnamese tutoring) must trigger Gate A uncertainty
  const cjkHallucination = analyzeUtterancePedagogy({
    session: initial,
    transcript: '你好请问你想喝什么',
    recognitionConfidence: 0.92,
    memory: createEmptyTalkLearningMemory(1000),
  });
  assert.equal(cjkHallucination.actions[0]?.type, 'REQUEST_REPETITION');
  assert.equal(cjkHallucination.events[0]?.kind, 'recognition_uncertainty');
  assert.equal(cjkHallucination.events[0]?.confirmed, false);

  // NO_ACTION & SUGGEST_REGISTER pass strict Zod schema validation
  for (const kind of ['NO_ACTION', 'SUGGEST_REGISTER'] as const) {
    const parsed = TalkPedagogicalActionSchema.parse({
      actionId: `act_${kind}`,
      type: kind,
      sessionId: initial.lifecycleIds.sessionId,
      sourceUtteranceId: 'ut_1',
      contextRevision: 1,
      evidenceProvenance: 'deepseek_backend',
      evidenceGates: {
        recognitionReliability: { passed: true, confidence: 0.9, reason: 'ok' },
        linguisticReliability: { passed: true, confidence: 0.9, reason: 'ok' },
        acousticReliability: { passed: false, source: 'none', reason: 'text' },
      },
      intendedTiming: 'deferred',
      expirationCondition: 'next_turn',
      explanationVi: 'Tôn trọng mạch hội thoại tự nhiên.',
      createdAt: Date.now(),
    });
    assert.equal(parsed.type, kind);
  }
});

test('TALK-7 V3 Gateway forbids silent DeepSeek downgrade, maps Gemini preflight codes, and caches voice previews', async () => {
  const reqRaw = (p: number, method: string, path: string, body?: unknown) =>
    new Promise<{ status: number; contentType: string; buf: Buffer }>((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: p,
          path,
          method,
          headers: { 'Content-Type': 'application/json' },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            resolve({
              status: res.statusCode ?? 0,
              contentType: String(res.headers['content-type'] || ''),
              buf: Buffer.concat(chunks),
            });
          });
        }
      );
      req.on('error', reject);
      if (body !== undefined) req.write(JSON.stringify(body));
      req.end();
    });

  // Case A: DeepSeek-only server MUST report gemini_unconfigured_deepseek_only and reject implicit fallback
  const srvDsOnly = createGatewayServer({
    openaiKey: '',
    geminiKey: '',
    deepseekKey: 'ds-only-test-key',
  });
  await new Promise<void>((resolve) => srvDsOnly.listen(0, '127.0.0.1', () => resolve()));
  const dsPort = (srvDsOnly.address() as { port: number }).port;
  try {
    const h = await reqRaw(dsPort, 'GET', '/api/talk/health');
    const hJson = JSON.parse(h.buf.toString('utf8'));
    assert.equal(h.status, 200);
    assert.equal(hJson.recommendedArchitecture, 'gemini_unconfigured_deepseek_only');
    assert.equal(hJson.nativeLiveReady, false);
    assert.equal(hJson.legacyCascadedAvailable, true);
    assert.equal(hJson.geminiLiveModel, 'gemini-3.8-live');

    // Implicit legacy fallback MUST be rejected (400)
    const implicitLegacy = await reqRaw(dsPort, 'POST', '/api/talk/session', {
      provider: 'deepseek_cascaded',
    });
    assert.equal(implicitLegacy.status, 400);
    assert.equal(JSON.parse(implicitLegacy.buf.toString('utf8')).error, 'LEGACY_FALLBACK_REQUIRES_EXPLICIT_OPT_IN');

    // Explicit legacy fallback succeeds with nativeFullDuplex: false
    const explicitLegacy = await reqRaw(dsPort, 'POST', '/api/talk/session', {
      provider: 'deepseek_cascaded',
      explicitLegacyFallback: true,
    });
    assert.equal(explicitLegacy.status, 200);
    assert.equal(JSON.parse(explicitLegacy.buf.toString('utf8')).nativeFullDuplex, false);

    // Voice preview without GEMINI_API_KEY returns honest 503
    const previewUnconf = await reqRaw(dsPort, 'POST', '/api/talk/voice-preview', { voiceName: 'Aoede' });
    assert.equal(previewUnconf.status, 503);
    assert.equal(JSON.parse(previewUnconf.buf.toString('utf8')).error, 'VOICE_PREVIEW_REQUIRES_GEMINI_KEY');
  } finally {
    await new Promise<void>((resolve) => srvDsOnly.close(() => resolve()));
  }

  // Case B: Gemini preflight status mapping + ephemeral token constraints + cached voice preview
  let nextPreflightHttp = 200;
  let previewFetchCalls = 0;
  let capturedAuthTokenPayload: Record<string, unknown> | null = null;

  const srvGem = createGatewayServer({
    geminiKey: 'mock-gem-v3-key',
    geminiLiveModel: 'gemini-3.8-live',
    fetchImpl: async (url: string, init?: { body?: string }) => {
      const u = String(url);
      if (u.includes('/models/gemini-3.8-live') && !u.includes(':generateContent')) {
        return {
          ok: nextPreflightHttp === 200,
          status: nextPreflightHttp,
          async json() {
            return { name: 'models/gemini-3.8-live' };
          },
        };
      }
      if (u.includes('auth_tokens')) {
        capturedAuthTokenPayload = JSON.parse(String(init?.body || '{}'));
        return {
          ok: true,
          status: 200,
          async json() {
            return { name: 'auth_tokens/ephemeral_v3', expireTime: '2026-12-01T00:00:00Z' };
          },
        };
      }
      if (u.includes(':generateContent')) {
        previewFetchCalls += 1;
        // 8 bytes of raw PCM16 wrapped into WAV by server
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        inlineData: {
                          mimeType: 'audio/pcm;rate=24000',
                          data: Buffer.from([0, 0, 1, 0, 2, 0, 3, 0]).toString('base64'),
                        },
                      },
                    ],
                  },
                },
              ],
            };
          },
        };
      }
      return { ok: false, status: 404, async json() { return {}; } };
    },
  });
  await new Promise<void>((resolve) => srvGem.listen(0, '127.0.0.1', () => resolve()));
  const gemPort = (srvGem.address() as { port: number }).port;
  try {
    // 200 -> MODEL_AVAILABLE
    nextPreflightHttp = 200;
    const pf200 = await reqRaw(gemPort, 'POST', '/api/talk/preflight', {});
    assert.equal(pf200.status, 200);
    assert.equal(JSON.parse(pf200.buf.toString('utf8')).preflightStatus, 'MODEL_AVAILABLE');

    // 401 -> AUTHENTICATION_FAILED
    nextPreflightHttp = 401;
    const pf401 = await reqRaw(gemPort, 'POST', '/api/talk/preflight', {});
    assert.equal(pf401.status, 401);
    assert.equal(JSON.parse(pf401.buf.toString('utf8')).preflightStatus, 'AUTHENTICATION_FAILED');

    // 403 -> MODEL_ACCESS_BLOCKED
    nextPreflightHttp = 403;
    const pf403 = await reqRaw(gemPort, 'POST', '/api/talk/preflight', {});
    assert.equal(pf403.status, 403);
    assert.equal(JSON.parse(pf403.buf.toString('utf8')).preflightStatus, 'MODEL_ACCESS_BLOCKED');

    // 429 -> QUOTA_EXHAUSTED
    nextPreflightHttp = 429;
    const pf429 = await reqRaw(gemPort, 'POST', '/api/talk/preflight', {});
    assert.equal(pf429.status, 429);
    assert.equal(JSON.parse(pf429.buf.toString('utf8')).preflightStatus, 'QUOTA_EXHAUSTED');

    // Ephemeral token constraints target models/gemini-3.8-live with AUDIO modality
    const sess = await reqRaw(gemPort, 'POST', '/api/talk/session', { provider: 'gemini_live' });
    assert.equal(sess.status, 200);
    assert.deepEqual(
      (capturedAuthTokenPayload as { bidiGenerateContentSetup?: unknown } | null)?.bidiGenerateContentSetup,
      {
        model: 'models/gemini-3.8-live',
        generationConfig: { responseModalities: ['AUDIO'] },
        sessionResumption: {},
      }
    );

    // Voice preview wraps PCM as RIFF/WAVE and caches second call
    const pv1 = await reqRaw(gemPort, 'POST', '/api/talk/voice-preview', { voiceName: 'Kore' });
    assert.equal(pv1.status, 200);
    assert.equal(pv1.contentType, 'audio/wav');
    assert.equal(pv1.buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(previewFetchCalls, 1);

    const pv2 = await reqRaw(gemPort, 'POST', '/api/talk/voice-preview', { voiceName: 'Kore' });
    assert.equal(pv2.status, 200);
    assert.equal(previewFetchCalls, 1, 'Second voice preview call must serve from in-memory cache');
  } finally {
    await new Promise<void>((resolve) => srvGem.close(() => resolve()));
  }
});
