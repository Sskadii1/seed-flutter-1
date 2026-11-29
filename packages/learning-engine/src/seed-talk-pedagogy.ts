import {
  TalkEvidenceGates,
  TalkLearnerPreferences,
  TalkLearningEvent,
  TalkLearningMemory,
  TalkPedagogicalAction,
  TalkPronunciationResult,
  TalkSessionState,
  TalkWonderBoardPayload,
  type AdaptiveAiProfile,
  type Exercise,
  type FsrsCardState,
  type KnowledgeComponentId,
} from '@seed/schema';
import { attachParticle, hasBatchim } from './hangul';
import { updateAdaptiveAiProfile } from './adaptive-ai';
import { initFsrsCard, reviewFsrsCard } from './fsrs';
import { makeTalkId, parseVoicePreferenceCommands, resolveConversationReferent } from './seed-talk-state';

// ---------------------------------------------------------------------------
// Self-Correction Detection
// ---------------------------------------------------------------------------

export interface SelfCorrectionResult {
  detected: boolean;
  repairedFrom?: string;
  repairedTo?: string;
  conceptId?: string;
}

export function detectSelfCorrection(transcript: string): SelfCorrectionResult {
  const clean = transcript.trim();
  const match = clean.match(/(.+?)(?:\.\.\.|…|,|\s)+(?:아니|아니라|아,\s*아니|không,\s*|ý tôi là)\s*[, ]*(.+)/i);
  if (!match) {
    return { detected: false };
  }
  const before = match[1].trim();
  const after = match[2].trim();
  if (!before || !after) return { detected: false };

  let conceptId = 'talk_self_repair';
  if (/(가|이)\b/.test(before) && /(를|을)/.test(after)) {
    conceptId = 'g-obj-particle';
  } else if (/(은|는)/.test(before) && /(이|가)/.test(after)) {
    conceptId = 'g-topic-vs-subject';
  }

  return {
    detected: true,
    repairedFrom: before,
    repairedTo: after,
    conceptId,
  };
}

// ---------------------------------------------------------------------------
// Korean Phonological Knowledge Helper (Acoustic-Safe Reference Only)
// ---------------------------------------------------------------------------

export interface KoreanPhonologyReference {
  phrase: string;
  notesVi: string[];
}

export function describeKoreanPhonologyReference(koreanPhrase: string): KoreanPhonologyReference {
  const notes: string[] = [];
  if (koreanPhrase.includes('커피')) {
    notes.push('Âm bật hơi ㅋ (kh) và ㅍ (ph): bật nhẹ luồng hơi, không đọc bẹt.');
  }
  if (koreanPhrase.includes('안녕하세요')) {
    notes.push('안녕 nối âm nhẹ qua 하; 요 cuối câu lên nhẹ lịch sự.');
  }
  if (koreanPhrase.includes('먹어요') || koreanPhrase.includes('있어요')) {
    notes.push('Quy tắc nối âm (연음): phụ âm cuối nối sang nguyên âm ㅇ ở âm tiết sau.');
  }
  if (koreanPhrase.includes('한 잔')) {
    notes.push('한 잔: bật nhẹ ㄴ trước ㅈ, tránh nuốt batchim ㄴ.');
  }
  if (notes.length === 0 && hasBatchim(koreanPhrase.replace(/[.?!]/g, ''))) {
    notes.push('Chú ý đóng nhẹ âm cuối (batchim) gọn và không thêm nguyên âm thừa.');
  }
  return { phrase: koreanPhrase, notesVi: notes };
}

// ---------------------------------------------------------------------------
// Three-Gate Utterance Pedagogy Engine (Offline Fallback & Arbitration)
// ---------------------------------------------------------------------------

export interface UtteranceAnalysisInput {
  session: TalkSessionState;
  transcript: string;
  recognitionConfidence: number | null; // null if provider does not emit confidence
  utteranceId?: string;
  acousticResult?: TalkPronunciationResult | null;
  memory: TalkLearningMemory;
  now?: number;
}

export interface UtteranceAnalysisOutput {
  actions: TalkPedagogicalAction[];
  events: TalkLearningEvent[];
  replyTextKoVi?: string;
  detectedTopic?: string;
  wonderPayload?: TalkWonderBoardPayload;
  preferencePatch: Partial<TalkLearnerPreferences>;
}

function makeEvidenceGates(params: {
  recognitionConfidence: number | null;
  recognitionPassed: boolean;
  recognitionReason: string;
  linguisticPassed: boolean;
  linguisticConfidence: number;
  linguisticReason: string;
  acousticResult?: TalkPronunciationResult | null;
}): TalkEvidenceGates {
  const acousticVerified = params.acousticResult?.status === 'VERIFIED_ACOUSTIC';
  return {
    recognitionReliability: {
      passed: params.recognitionPassed,
      confidence: params.recognitionConfidence,
      reason: params.recognitionReason,
    },
    linguisticReliability: {
      passed: params.linguisticPassed,
      confidence: params.linguisticConfidence,
      reason: params.linguisticReason,
    },
    acousticReliability: {
      passed: acousticVerified,
      source: acousticVerified ? 'azure_speech_ko_kr' : 'none',
      reason: acousticVerified
        ? 'Verified Azure Speech ko-KR acoustic evaluation.'
        : 'No verified acoustic assessment payload; pronunciation scores withheld.',
    },
  };
}

function makeAction(
  session: TalkSessionState,
  utteranceId: string,
  now: number,
  partial: Omit<TalkPedagogicalAction, 'actionId' | 'sessionId' | 'sourceUtteranceId' | 'contextRevision' | 'createdAt'>
): TalkPedagogicalAction {
  return {
    ...partial,
    actionId: makeTalkId('tact'),
    sessionId: session.lifecycleIds.sessionId,
    sourceUtteranceId: utteranceId,
    contextRevision: session.lifecycleIds.transcriptRevision,
    createdAt: now,
  };
}

export function analyzeUtterancePedagogy(input: UtteranceAnalysisInput): UtteranceAnalysisOutput {
  const now = input.now ?? Date.now();
  const utteranceId = input.utteranceId ?? input.session.lifecycleIds.userTurnId;
  const txt = input.transcript.trim();
  const lower = txt.toLowerCase();
  const prefCmd = parseVoicePreferenceCommands(txt);

  const actions: TalkPedagogicalAction[] = [];
  const events: TalkLearningEvent[] = [];

  // Gate A: Recognition reliability check (also guards against spurious Chinese-only ASR artifacts in ko/vi calls)
  const hasUnexpectedChineseOnly =
    /[\u4E00-\u9FFF]/.test(txt) && !/[가-힣]/.test(txt) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(txt);

  const confidenceLow =
    (typeof input.recognitionConfidence === 'number' && input.recognitionConfidence < 0.55) ||
    txt.length < 2 ||
    /^[^\p{L}\p{N}]+$/u.test(txt) ||
    hasUnexpectedChineseOnly;

  if (confidenceLow) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: false,
      recognitionReason: hasUnexpectedChineseOnly
        ? 'Unexpected Chinese script detected in Korean/Vietnamese session; treating as recognition uncertainty.'
        : 'Low confidence or incomplete acoustic recognition.',
      linguisticPassed: false,
      linguisticConfidence: 0,
      linguisticReason: 'Skipped linguistic correction due to uncertain recognition.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'REQUEST_REPETITION',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: null,
        intendedTiming: 'immediate',
        expirationCondition: 'next_user_turn',
        targetText: txt,
        suggestedCorrection: '',
        explanationVi: 'Mình chưa nghe rõ đoạn vừa rồi, bạn nói lại giúp mình một chút nhé?',
        exampleKo: '',
        exampleVi: '',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:uncertainty`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'recognition_uncertainty',
      conceptId: 'recognition_uncertainty',
      utteranceText: txt,
      confirmed: false,
      evidenceReason: gates.recognitionReliability.reason,
      timestamp: now,
    });
    return {
      actions,
      events,
      replyTextKoVi: 'Mình vừa nghe chưa rõ lắm, bạn nói lại giúp mình nhé.',
      preferencePatch: prefCmd.patch,
    };
  }

  // Self-correction check (suppresses redundant error card!)
  const selfRepair = detectSelfCorrection(txt);
  if (selfRepair.detected) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear self-repair sequence transcribed.',
      linguisticPassed: true,
      linguisticConfidence: 0.9,
      linguisticReason: 'Learner repaired their own utterance.',
      acousticResult: input.acousticResult,
    });
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:self_correction`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'self_correction',
      conceptId: selfRepair.conceptId ?? 'talk_self_repair',
      kcId: 'kc_morph_particles',
      utteranceText: txt,
      expectedTarget: selfRepair.repairedTo,
      confirmed: true,
      evidenceReason: `Learner self-repaired "${selfRepair.repairedFrom}" -> "${selfRepair.repairedTo}".`,
      timestamp: now,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'RECORD_VERIFIED_LEARNING_EVIDENCE',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: selfRepair.conceptId ?? 'talk_self_repair',
        intendedTiming: 'immediate',
        expirationCondition: 'never',
        targetText: selfRepair.repairedFrom ?? '',
        suggestedCorrection: selfRepair.repairedTo ?? '',
        explanationVi: 'Bạn đã tự sửa rất chuẩn rồi, mình tiếp tục nhé.',
        exampleKo: selfRepair.repairedTo ?? '',
        exampleVi: '',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 3,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi: 'Đúng rồi, bạn tự sửa chuẩn đấy! Mình nói tiếp nhé.',
      preferencePatch: prefCmd.patch,
    };
  }

  // Explicit English language switch request ("Nói ra bằng tiếng Anh")
  if (prefCmd.patch.supportLanguage === 'en') {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear English language switch request.',
      linguisticPassed: true,
      linguisticConfidence: 0.96,
      linguisticReason: 'Learner requested English support language.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'SWITCH_SUPPORT_LANGUAGE',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: null,
        intendedTiming: 'immediate',
        expirationCondition: 'next_language_switch',
        targetText: txt,
        suggestedCorrection: '',
        explanationVi: 'Đã chuyển ngôn ngữ hỗ trợ sang tiếng Anh (English).',
        exampleKo: '',
        exampleVi: '',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi: 'Sure, let us continue in English while practicing your Korean. What would you like to say?',
      preferencePatch: prefCmd.patch,
    };
  }

  // Zero-Beginner start
  if (prefCmd.patch.zeroBeginnerMode) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear Vietnamese beginner request.',
      linguisticPassed: true,
      linguisticConfidence: 0.95,
      linguisticReason: 'Zero-beginner onboarding intent.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'REDUCE_DIFFICULTY',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: 'g-greeting-hello',
        intendedTiming: 'immediate',
        expirationCondition: 'topic_changed',
        targetText: txt,
        suggestedCorrection: '안녕하세요',
        explanationVi: 'Mình bắt đầu bằng tiếng Việt nhé. Câu chào đầu tiên dễ dùng nhất là 안녕하세요 (xin chào).',
        exampleKo: '안녕하세요',
        exampleVi: 'Xin chào',
        hintVi: 'Bạn thử nói lại nhẹ nhàng: 안녕하세요',
        isNaturalAlternativeOnly: false,
        priority: 1,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi:
        'Không sao đâu, mình sẽ bắt đầu hoàn toàn bằng tiếng Việt nhé. Trước tiên bạn thử câu chào quen thuộc nhất là 안녕하세요 (xin chào). Bạn thử nói lại xem nào!',
      detectedTopic: 'zero_beginner_greetings',
      preferencePatch: prefCmd.patch,
    };
  }

  // Conversation repair & referent resolution
  const refCheck = resolveConversationReferent(txt, input.session.referents);
  if (refCheck.needsClarification) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear repair request.',
      linguisticPassed: true,
      linguisticConfidence: 0.85,
      linguisticReason: 'Ambiguous or missing referent.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'CONTINUE_CONVERSATION',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: null,
        intendedTiming: 'immediate',
        expirationCondition: 'next_user_turn',
        targetText: txt,
        suggestedCorrection: '',
        explanationVi: refCheck.clarificationQuestionVi ?? 'Bạn muốn nói đến từ nào nhỉ?',
        exampleKo: '',
        exampleVi: '',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi: refCheck.clarificationQuestionVi,
      preferencePatch: prefCmd.patch,
    };
  }

  // Mixed-language coffee quantity follow-up ("커피 주세요" + "hai ly")
  if (
    (lower.includes('커피 주세요') || input.session.activeTopic === 'cafe_ordering') &&
    refCheck.quantityFollowUpRequested
  ) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear mixed Vietnamese-Korean utterance.',
      linguisticPassed: true,
      linguisticConfidence: 0.94,
      linguisticReason: 'Counter word 잔 (ly/tách) with 두 (hai).',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'EXPLAIN_VOCABULARY',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: 'v-coffee-two-cups',
        intendedTiming: 'immediate',
        expirationCondition: 'topic_changed',
        targetText: '커피 주세요',
        suggestedCorrection: '커피 두 잔 주세요',
        explanationVi: 'Gọi hai ly thì thêm 두 잔 (hai ly) vào giữa: 커피 두 잔 주세요.',
        exampleKo: '커피 두 잔 주세요.',
        exampleVi: 'Cho tôi hai ly cà phê.',
        hintVi: 'Thử gọi hai ly trà: 차 두 잔 주세요.',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi:
        'Nếu gọi hai ly, bạn chỉ cần thêm 두 잔 vào giữa là 커피 두 잔 주세요. Bạn thử nói câu này xem!',
      detectedTopic: 'cafe_ordering',
      preferencePatch: prefCmd.patch,
    };
  }

  // Register follow-up ("nói lịch sự hơn")
  if (refCheck.registerChangeRequested === 'more_polite' && refCheck.resolvedReferent) {
    const base = refCheck.resolvedReferent.koreanPhrase;
    const politeForm = base.includes('주세요')
      ? base.replace('주세요', '주시겠어요?')
      : `${base.replace(/[.?!]$/, '')} 부탁드립니다.`;
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear register adjustment request.',
      linguisticPassed: true,
      linguisticConfidence: 0.92,
      linguisticReason: 'Polite honorific request transformation.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'EXPLAIN_GRAMMAR',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: 'g-register-polite',
        intendedTiming: 'immediate',
        expirationCondition: 'topic_changed',
        targetText: base,
        suggestedCorrection: politeForm,
        explanationVi: 'Để lịch sự hơn với nhân viên hoặc người lớn tuổi, có thể đổi sang dạng nhờ nhẹ nhàng hơn.',
        exampleKo: politeForm,
        exampleVi: 'Dạng lịch sự hơn trong ngữ cảnh vừa rồi',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    return {
      actions,
      events,
      replyTextKoVi: `Để lịch sự hơn, bạn có thể nói ${politeForm}.`,
      preferencePatch: prefCmd.patch,
    };
  }

  // Confirmed Grammar Error 1: Object particle misuse with verb 마셔요 / 먹어요 (커피가 마셔요 / 사과가 먹어요)
  const objErrorMatch = txt.match(/([가-힣]+)(이|가)\s+(마셔요|먹어요|마십니다|먹습니다)/);
  if (objErrorMatch) {
    const noun = objErrorMatch[1];
    const wrongPhrase = `${noun}${objErrorMatch[2]} ${objErrorMatch[3]}`;
    const fixedNoun = attachParticle(noun, '을/를');
    const fixedPhrase = `${fixedNoun} ${objErrorMatch[3]}`;
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'High-confidence Korean particle clause.',
      linguisticPassed: true,
      linguisticConfidence: 0.96,
      linguisticReason: `Action verb "${objErrorMatch[3]}" takes object particle 을/를 rather than subject particle 이/가.`,
      acousticResult: input.acousticResult,
    });

    const isGentle = input.session.preferences.correctionIntensity === 'gentle';
    const actType = isGentle ? 'RECAST' : 'EXPLAIN_GRAMMAR';
    const wonderPayload: TalkWonderBoardPayload = {
      payloadId: makeTalkId('wbp'),
      sourceUtteranceId: utteranceId,
      originalKo: txt,
      correctedKo: txt.replace(wrongPhrase, fixedPhrase),
      titleVi: 'Trợ từ tân ngữ 을/를',
      explanationVi: `Dùng ${fixedNoun.slice(noun.length)} cho đối tượng chịu tác động của hành động (${objErrorMatch[3]}).`,
      exampleKo: fixedPhrase,
      exampleVi: 'Mẫu câu đúng',
      conceptIds: ['g-obj-particle', 'kc_morph_particles'],
      createdAt: now,
    };

    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: actType,
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: 'g-obj-particle',
        intendedTiming: 'immediate',
        expirationCondition: 'learner_repaired_or_topic_changed',
        targetText: wrongPhrase,
        suggestedCorrection: fixedPhrase,
        explanationVi: `Chỗ này mình dùng ${fixedNoun} nhé, vì ${noun} là đối tượng của hành động.`,
        exampleKo: fixedPhrase,
        exampleVi: '',
        hintVi: `Bạn thử nói lại: ${txt.replace(wrongPhrase, fixedPhrase)}`,
        isNaturalAlternativeOnly: false,
        priority: 1,
      })
    );
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:err:g-obj-particle`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'confirmed_grammar_error',
      conceptId: 'g-obj-particle',
      kcId: 'kc_morph_particles',
      utteranceText: txt,
      expectedTarget: fixedPhrase,
      confirmed: true,
      evidenceReason: gates.linguisticReliability.reason,
      timestamp: now,
    });

    return {
      actions,
      events,
      replyTextKoVi: isGentle
        ? `아, ${fixedPhrase}? 어떤 것을 좋아해요?`
        : `Chỗ này mình dùng ${fixedNoun} nhé, vì ${noun} là đối tượng của hành động. Bạn thử nói lại: ${txt.replace(wrongPhrase, fixedPhrase)}.`,
      wonderPayload: prefCmd.requestedWonderBoard ? wonderPayload : undefined,
      preferencePatch: prefCmd.patch,
    };
  }

  // Confirmed Grammar Error 2: Topic particle allomorphy ("저은" -> "저는") or copula ("학생예요" -> "학생이에요")
  if (txt.includes('저은') || txt.includes('학생예요')) {
    const wrong = txt.includes('저은') ? '저은' : '학생예요';
    const fixed = txt.includes('저은') ? '저는' : '학생이에요';
    const conceptId = txt.includes('저은') ? 'g-topic-particle' : 'g-copula-ieyo';
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear allomorphy mismatch.',
      linguisticPassed: true,
      linguisticConfidence: 0.96,
      linguisticReason: `Batchim allomorphy rule for ${wrong} -> ${fixed}.`,
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'EXPLAIN_GRAMMAR',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId,
        intendedTiming: 'immediate',
        expirationCondition: 'learner_repaired_or_topic_changed',
        targetText: wrong,
        suggestedCorrection: fixed,
        explanationVi:
          wrong === '저은'
            ? '저 không có patchim nên đi với 는 thành 저는.'
            : '학생 có patchim ㅇ nên đi với 이에요 thành 학생이에요.',
        exampleKo: txt.replace(wrong, fixed),
        exampleVi: '',
        hintVi: '',
        isNaturalAlternativeOnly: false,
        priority: 1,
      })
    );
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:err:${conceptId}`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'confirmed_grammar_error',
      conceptId,
      kcId: 'kc_morph_particles',
      utteranceText: txt,
      expectedTarget: fixed,
      confirmed: true,
      evidenceReason: gates.linguisticReliability.reason,
      timestamp: now,
    });
    return {
      actions,
      events,
      preferencePatch: prefCmd.patch,
    };
  }

  // Valid sentence vs natural alternative (NEVER mark valid "저는 커피를 좋아해요" as error!)
  if (/저는\s+커피를\s+좋아해요/.test(txt)) {
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Clear valid Korean sentence.',
      linguisticPassed: true,
      linguisticConfidence: 0.98,
      linguisticReason: 'Sentence is grammatically correct; casual omission of 저는 is optional.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'SUGGEST_NATURAL_EXPRESSION',
        evidenceProvenance: 'local_heuristic',
        evidenceGates: gates,
        conceptId: 'nat-drop-subject',
        intendedTiming: 'next_natural_pause',
        expirationCondition: 'topic_changed',
        targetText: txt,
        suggestedCorrection: '커피 좋아해요',
        explanationVi:
          'Câu của bạn đúng rồi! Trong cuộc trò chuyện thân mật, đôi khi người Hàn cũng nói gọn là 커피 좋아해요.',
        exampleKo: '커피 좋아해요.',
        exampleVi: 'Cách nói tự nhiên ngắn gọn khi trò chuyện thân mật',
        hintVi: '',
        isNaturalAlternativeOnly: true,
        priority: 4,
      })
    );
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:valid:g-obj-particle`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'independent_correct_production',
      conceptId: 'g-obj-particle',
      kcId: 'kc_morph_particles',
      utteranceText: txt,
      confirmed: true,
      evidenceReason: 'Learner produced valid object particle in free speech.',
      timestamp: now,
    });
    return {
      actions,
      events,
      replyTextKoVi:
        'Câu của bạn đúng rồi! Trong giao tiếp thân mật, đôi khi người Hàn cũng nói ngắn gọn là 커피 좋아해요.',
      preferencePatch: prefCmd.patch,
    };
  }

  // Active Knowledge Transfer detection: e.g. "차 한 잔 주세요" / "물 한 잔 주세요" after learning "... 한 잔 주세요"
  const transferMatch = txt.match(/(차|물|주스|라떼)\s*한\s*잔\s*주세요/);
  if (transferMatch && input.session.referents.some((r) => r.koreanPhrase.includes('한 잔 주세요'))) {
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:transfer:han-jan-juseyo`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'transfer_success',
      conceptId: 'p-han-jan-juseyo',
      kcId: 'kc_productive_orthography',
      utteranceText: txt,
      confirmed: true,
      evidenceReason: `Learner transferred "Danh từ + 한 잔 주세요" to "${transferMatch[1]}".`,
      timestamp: now,
    });
  } else if (/([가-힣]+)\s*(을|를)\s+(마셔요|먹어요|좋아해요)/.test(txt)) {
    // Independent correct usage of 을/를!
    const hadPrevObjError =
      (input.memory.recurringDifficulties['g-obj-particle']?.occurrences ?? 0) > 0 ||
      input.session.correctionHistory.some((c) => c.conceptId === 'g-obj-particle');
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:${hadPrevObjError ? 'retry' : 'indep'}:g-obj-particle`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: hadPrevObjError ? 'successful_retry' : 'independent_correct_production',
      conceptId: 'g-obj-particle',
      kcId: 'kc_morph_particles',
      utteranceText: txt,
      confirmed: true,
      evidenceReason: 'Learner accurately produced 을/를 with action verb.',
      timestamp: now,
    });
  }

  // Acoustic pronunciation assessment gate (ONLY when Azure acoustic evidence is present!)
  if (input.acousticResult?.status === 'VERIFIED_ACOUSTIC' && input.acousticResult.accuracyScore < 72) {
    const lowWord = input.acousticResult.words.find((w) => w.accuracyScore < 70);
    const gates = makeEvidenceGates({
      recognitionConfidence: input.recognitionConfidence,
      recognitionPassed: true,
      recognitionReason: 'Aligned with verified Azure acoustic assessment.',
      linguisticPassed: true,
      linguisticConfidence: 0.9,
      linguisticReason: 'Pronunciation feedback backed by acoustic phoneme scores.',
      acousticResult: input.acousticResult,
    });
    actions.push(
      makeAction(input.session, utteranceId, now, {
        type: 'REQUEST_ACOUSTIC_ASSESSMENT',
        evidenceProvenance: 'azure_acoustic',
        evidenceGates: gates,
        conceptId: 'p-korean-phonology',
        intendedTiming: 'next_natural_pause',
        expirationCondition: 'learner_retried',
        targetText: lowWord?.word ?? input.acousticResult.recognizedText,
        suggestedCorrection: input.acousticResult.referenceText ?? '',
        explanationVi: `Âm "${lowWord?.word ?? input.acousticResult.recognizedText}" nghe hơi nặng ở phần bật âm (${Math.round(input.acousticResult.accuracyScore)}%). Mình thử nói chậm lại một lần nhé.`,
        exampleKo: input.acousticResult.referenceText ?? input.acousticResult.recognizedText,
        exampleVi: '',
        hintVi: describeKoreanPhonologyReference(lowWord?.word ?? txt).notesVi[0] ?? '',
        isNaturalAlternativeOnly: false,
        priority: 2,
      })
    );
    events.push({
      eventId: makeTalkId('tevt'),
      idempotencyKey: `talk:${input.session.lifecycleIds.sessionId}:${utteranceId}:acoustic`,
      sessionId: input.session.lifecycleIds.sessionId,
      sourceUtteranceId: utteranceId,
      kind: 'confirmed_acoustic_difficulty',
      conceptId: 'p-korean-phonology',
      kcId: 'kc_phonetics_3way',
      utteranceText: txt,
      confirmed: true,
      evidenceReason: `Verified Azure Speech ko-KR score ${input.acousticResult.accuracyScore}.`,
      timestamp: now,
    });
  }

  // Explicit Wonder Board request ("viết ra")
  let wonderPayload: TalkWonderBoardPayload | undefined;
  if (prefCmd.requestedWonderBoard && (input.session.activeCorrection || input.session.referents.length > 0)) {
    wonderPayload = buildTalkToWonderBoardPayload({
      action: input.session.activeCorrection ?? undefined,
      referent: input.session.referents[input.session.referents.length - 1],
      sourceUtteranceId: utteranceId,
      now,
    });
  }

  return {
    actions,
    events,
    wonderPayload,
    preferencePatch: prefCmd.patch,
  };
}

// ---------------------------------------------------------------------------
// Stale / Deferred Feedback Arbitration
// ---------------------------------------------------------------------------

export interface ArbitrationResult {
  deliverNow: TalkPedagogicalAction[];
  deferred: TalkPedagogicalAction[];
  droppedStale: TalkPedagogicalAction[];
}

export function arbitratePedagogicalActions(
  incoming: TalkPedagogicalAction[],
  session: TalkSessionState
): ArbitrationResult {
  const deliverNow: TalkPedagogicalAction[] = [];
  const deferred: TalkPedagogicalAction[] = [];
  const droppedStale: TalkPedagogicalAction[] = [];

  for (const act of incoming) {
    // Gate check: never deliver unverified grammar error if recognition failed Gate A
    if (
      (act.type === 'EXPLAIN_GRAMMAR' || act.type === 'RECAST') &&
      !act.evidenceGates.recognitionReliability.passed
    ) {
      droppedStale.push(act);
      continue;
    }

    // Topic/context shift check: if contextRevision advanced >= 3 turns since source, defer or drop
    const revisionLag = session.lifecycleIds.transcriptRevision - act.contextRevision;
    if (revisionLag >= 3 && act.intendedTiming === 'immediate') {
      droppedStale.push(act);
      continue;
    }

    // Check if learner already self-corrected this concept in pendingEvents
    const alreadySelfCorrected = session.pendingEvents.some(
      (e) => e.kind === 'self_correction' && e.conceptId === act.conceptId
    );
    if (alreadySelfCorrected && (act.type === 'EXPLAIN_GRAMMAR' || act.type === 'RECAST')) {
      droppedStale.push(act);
      continue;
    }

    if (act.intendedTiming === 'deferred' || act.intendedTiming === 'session_review') {
      deferred.push(act);
    } else if (
      session.preferences.correctionIntensity === 'gentle' &&
      act.type === 'EXPLAIN_GRAMMAR' &&
      act.priority > 1
    ) {
      deferred.push(act);
    } else {
      deliverNow.push(act);
    }
  }

  return { deliverNow, deferred, droppedStale };
}

// ---------------------------------------------------------------------------
// Shared SEED Engine Integration (BKT + Elo-IRT + FSRS + Learning Memory)
// ---------------------------------------------------------------------------

export function applyTalkLearningEventsToProfile(
  profile: AdaptiveAiProfile,
  events: TalkLearningEvent[],
  recordedKeys?: Set<string>
): AdaptiveAiProfile {
  let current = profile;

  for (const evt of events) {
    // Never update mastery from uncertain recognition or unverified repetition
    if (
      !evt.confirmed ||
      evt.kind === 'recognition_uncertainty' ||
      evt.kind === 'repetition_after_demo'
    ) {
      continue;
    }

    const dedupeKey = evt.idempotencyKey || evt.eventId;
    if (recordedKeys) {
      if (recordedKeys.has(dedupeKey)) continue;
      recordedKeys.add(dedupeKey);
    }

    const isPositive =
      evt.kind === 'independent_correct_production' ||
      evt.kind === 'self_correction' ||
      evt.kind === 'successful_retry' ||
      evt.kind === 'transfer_success';

    const grade: 1 | 2 | 3 | 4 =
      evt.kind === 'transfer_success'
        ? 4
        : isPositive
          ? 3
          : evt.kind === 'correct_with_hint'
            ? 2
            : 2;
    const wrongAttempts = isPositive ? 0 : 1;

    const kc: KnowledgeComponentId =
      evt.kcId ??
      (evt.conceptId.startsWith('g-')
        ? 'kc_morph_particles'
        : evt.conceptId.startsWith('p-')
          ? 'kc_phonetics_3way'
          : 'kc_productive_orthography');

    const exId =
      kc === 'kc_morph_particles'
        ? 'u1-l1-ex3'
        : kc === 'kc_phonetics_3way'
          ? 'u0-l1-ex1'
          : 'u1-l1-ex1';

    const syntheticExercise = {
      id: exId,
      stage: 3 as const,
      type:
        kc === 'kc_morph_particles'
          ? ('particle_contrast' as const)
          : kc === 'kc_phonetics_3way'
            ? ('hvpt_minimal_pair' as const)
            : ('guided_personal_output' as const),
      promptVi: 'SEED Talk',
      promptHint: '',
      explicitExplanation: '',
      templateHint: '',
      validationRules: {
        mustIncludeAny: [evt.utteranceText],
        mustIncludeTopicParticle: false,
      },
    } as Exercise;

    current = updateAdaptiveAiProfile(current, syntheticExercise, grade, wrongAttempts);
  }

  return current;
}

export function applyTalkReviewItemsToCards(
  cards: Record<string, FsrsCardState>,
  events: TalkLearningEvent[],
  now = Date.now()
): Record<string, FsrsCardState> {
  let nextCards = cards;
  let mutated = false;

  for (const evt of events) {
    if (
      !evt.confirmed ||
      evt.kind === 'recognition_uncertainty' ||
      evt.kind === 'repetition_after_demo'
    ) {
      continue;
    }
    if (!evt.conceptId || evt.conceptId === 'talk_self_repair') continue;

    const grade: 1 | 2 | 3 | 4 =
      evt.kind === 'confirmed_grammar_error' || evt.kind === 'confirmed_acoustic_difficulty'
        ? 2
        : evt.kind === 'transfer_success'
          ? 4
          : 3;

    const existing = nextCards[evt.conceptId];
    if (!mutated) {
      nextCards = { ...cards };
      mutated = true;
    }

    if (!existing) {
      nextCards[evt.conceptId] = initFsrsCard({
        itemId: evt.conceptId,
        itemType: evt.conceptId.startsWith('p-')
          ? 'phoneme'
          : evt.conceptId.startsWith('g-')
            ? 'grammar'
            : 'vocab',
        label: evt.expectedTarget ?? evt.utteranceText.slice(0, 40),
        meaningVi: evt.evidenceReason.slice(0, 72),
        unitId: 'talk',
        grade,
        now,
      });
    } else {
      nextCards[evt.conceptId] = reviewFsrsCard(existing, grade, now);
    }
  }

  return nextCards;
}

export function createEmptyTalkLearningMemory(now = Date.now()): TalkLearningMemory {
  return {
    version: 1,
    masteredPhrases: [],
    recurringDifficulties: {},
    preferredSpeechRate: 'normal',
    preferredCorrectionIntensity: 'natural',
    recentTopics: [],
    totalCompletedCalls: 0,
    totalTalkMinutes: 0,
    updatedAt: now,
  };
}

export function updateTalkLearningMemory(
  memory: TalkLearningMemory,
  events: TalkLearningEvent[],
  activeTopic?: string,
  now = Date.now()
): TalkLearningMemory {
  const nextDiffs = { ...memory.recurringDifficulties };
  const mastered = new Set(memory.masteredPhrases);

  for (const evt of events) {
    if (!evt.confirmed || evt.kind === 'recognition_uncertainty') continue;

    if (evt.kind === 'confirmed_grammar_error' || evt.kind === 'confirmed_acoustic_difficulty') {
      const prev = nextDiffs[evt.conceptId];
      nextDiffs[evt.conceptId] = {
        conceptId: evt.conceptId,
        kcId: evt.kcId,
        summaryVi: evt.evidenceReason,
        occurrences: (prev?.occurrences ?? 0) + 1,
        resolvedCount: prev?.resolvedCount ?? 0,
        lastSeenAt: evt.timestamp,
        exampleError: evt.utteranceText,
        exampleCorrection: evt.expectedTarget,
      };
    } else if (
      evt.kind === 'independent_correct_production' ||
      evt.kind === 'self_correction' ||
      evt.kind === 'successful_retry' ||
      evt.kind === 'transfer_success'
    ) {
      if (nextDiffs[evt.conceptId]) {
        nextDiffs[evt.conceptId] = {
          ...nextDiffs[evt.conceptId],
          resolvedCount: nextDiffs[evt.conceptId].resolvedCount + 1,
          lastSeenAt: evt.timestamp,
        };
      }
      if (evt.utteranceText.trim()) {
        mastered.add(evt.utteranceText.trim());
      }
    }
  }

  const nextTopics =
    activeTopic && activeTopic !== 'free_speech'
      ? [activeTopic, ...memory.recentTopics.filter((t) => t !== activeTopic)].slice(0, 8)
      : memory.recentTopics;

  return {
    ...memory,
    masteredPhrases: Array.from(mastered).slice(-40),
    recurringDifficulties: nextDiffs,
    recentTopics: nextTopics,
    updatedAt: now,
  };
}

export function buildTalkToWonderBoardPayload(params: {
  action?: TalkPedagogicalAction;
  referent?: { koreanPhrase: string; meaningVi: string };
  sourceUtteranceId: string;
  now?: number;
}): TalkWonderBoardPayload {
  const now = params.now ?? Date.now();
  const act = params.action;
  if (act) {
    return {
      payloadId: makeTalkId('wbp'),
      sourceUtteranceId: params.sourceUtteranceId,
      originalKo: act.targetText || act.exampleKo || '한국어',
      correctedKo: act.suggestedCorrection || undefined,
      titleVi: act.isNaturalAlternativeOnly
        ? 'Cách diễn đạt tự nhiên (SEED Talk)'
        : 'Ghi chú ngữ pháp (SEED Talk)',
      explanationVi: act.explanationVi || 'Ghi chú từ cuộc gọi SEED Talk.',
      exampleKo: act.exampleKo || act.suggestedCorrection || undefined,
      exampleVi: act.exampleVi || undefined,
      conceptIds: act.conceptId ? [act.conceptId] : [],
      createdAt: now,
    };
  }

  return {
    payloadId: makeTalkId('wbp'),
    sourceUtteranceId: params.sourceUtteranceId,
    originalKo: params.referent?.koreanPhrase ?? '안녕하세요',
    titleVi: 'Mẫu câu từ SEED Talk',
    explanationVi: params.referent?.meaningVi ?? 'Mẫu câu đang luyện trong cuộc gọi thoại.',
    exampleKo: params.referent?.koreanPhrase ?? '안녕하세요',
    exampleVi: params.referent?.meaningVi ?? 'Xin chào',
    conceptIds: [],
    createdAt: now,
  };
}
