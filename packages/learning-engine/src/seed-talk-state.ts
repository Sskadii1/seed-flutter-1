import type {
  TalkAiAudioChannel,
  TalkBackendReasoningChannel,
  TalkConnectionChannel,
  TalkConversationReferent,
  TalkDiagnosticsSnapshot,
  TalkInterruptionChannel,
  TalkLearnerPreferences,
  TalkLearningEvent,
  TalkLearningMemory,
  TalkMicrophoneChannel,
  TalkPedagogicalAction,
  TalkPedagogicalAnalysisChannel,
  TalkPlaybackChannel,
  TalkPreflightStatus,
  TalkProviderId,
  TalkSessionLifecycle,
  TalkSessionState,
  TalkSubtitleEntry,
  TalkTransportMode,
  TalkUserAudioChannel,
  TalkVoicePersonaId,
  TalkVoicePersonaSpec,
} from '@seed/schema';

export const TALK_VOICE_PERSONAS: Record<TalkVoicePersonaId, TalkVoicePersonaSpec> = {
  yuna: {
    id: 'yuna',
    displayName: 'Yuna',
    geminiVoiceName: 'Aoede',
    taglineVi: 'Ấm áp & Kiên nhẫn',
    descriptionVi: 'Giọng tự nhiên, dịu nhẹ, phù hợp hội thoại hằng ngày và người mới bắt đầu.',
    accentHex: '#3E7B52',
    glowHex: '#BFE0C9',
  },
  haru: {
    id: 'haru',
    displayName: 'Haru',
    geminiVoiceName: 'Kore',
    taglineVi: 'Điềm tĩnh & Rõ nét',
    descriptionVi: 'Nhịp nói mạch lạc, phát âm rõ âm tiết, lý tưởng khi luyện ngữ pháp và kính ngữ.',
    accentHex: '#2E6699',
    glowHex: '#BDD9F2',
  },
  min: {
    id: 'min',
    displayName: 'Min',
    geminiVoiceName: 'Puck',
    taglineVi: 'Thân thiện & Gần gũi',
    descriptionVi: 'Phong cách trò chuyện cởi mở, tự nhiên như người bạn bản xứ cùng luyện nói.',
    accentHex: '#B07D4F',
    glowHex: '#F0DBC2',
  },
};

export function createInitialTalkDiagnostics(): TalkDiagnosticsSnapshot {
  return {
    activeProvider: 'unconfigured',
    actualModelId: 'gemini-3.8-live',
    apiVersion: 'v1beta',
    transportType: 'offline_unavailable',
    connectionGeneration: 0,
    micSampleRate: null,
    outboundPcmSampleRate: 16000,
    inboundPcmSampleRate: 24000,
    outboundAudioBytes: 0,
    inboundAudioBytes: 0,
    audioChunksReceived: 0,
    audioChunksPlayed: 0,
    playbackQueueMs: 0,
    bufferUnderruns: 0,
    interruptEvents: 0,
    staleChunksDiscarded: 0,
    inputTranscriptionSeen: false,
    outputTranscriptionSeen: false,
    deepSeekTaskCount: 0,
    reconnectCount: 0,
    lastProviderError: null,
    usageMetadata: null,
  };
}

export function makeTalkId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createInitialTalkPreferences(
  memory?: Partial<TalkLearningMemory>
): TalkLearnerPreferences {
  return {
    voicePersona: 'yuna',
    correctionIntensity: memory?.preferredCorrectionIntensity ?? 'natural',
    speechRate: memory?.preferredSpeechRate ?? 'normal',
    supportLanguage: 'auto',
    zeroBeginnerMode: false,
    focusArea: 'general',
    showSubtitles: false,
  };
}

export function createInitialTalkSessionState(
  prefs?: Partial<TalkLearnerPreferences>,
  memory?: Partial<TalkLearningMemory>
): TalkSessionState {
  const basePrefs = createInitialTalkPreferences(memory);
  const sessionId = makeTalkId('talk_sess');
  return {
    provider: 'unconfigured',
    transport: 'offline_unavailable',
    connection: 'disconnected',
    microphone: 'off',
    userAudio: 'silent',
    aiAudio: 'idle',
    backendReasoning: 'idle',
    pedagogicalAnalysis: 'idle',
    playback: 'idle',
    interruption: 'none',
    lifecycle: 'idle',
    lifecycleIds: {
      sessionId,
      connectionId: makeTalkId('conn'),
      audioStreamId: makeTalkId('aud'),
      userTurnId: makeTalkId('uturn'),
      assistantResponseId: makeTalkId('aresp'),
      backendTaskId: makeTalkId('btask'),
      transcriptRevision: 0,
      pedagogicalRevision: 0,
      playbackGenerationId: 1,
    },
    preferences: {
      ...basePrefs,
      ...prefs,
    },
    activeTopic: 'free_speech',
    previousTopic: 'free_speech',
    currentObjective: 'free_conversation',
    unresolvedQuestion: null,
    waitingForUserPause: false,
    waitingRequestedAt: null,
    referents: [],
    subtitles: [],
    activeCorrection: null,
    deferredActions: [],
    correctionHistory: [],
    pendingEvents: [],
    latency: {
      micInitMs: null,
      connectionEstablishMs: null,
      firstAiAudioMs: null,
      lastEndOfTurnToAudioMs: null,
      endOfTurnSamplesMs: [],
      lastInterruptionCancelMs: null,
      lastBackendDelegationMs: null,
      estimatedAudioInputMinutes: 0,
      estimatedAudioOutputMinutes: 0,
      estimatedDeepSeekTokens: 0,
    },
    preflightStatus: 'UNCONFIGURED',
    sessionResumptionHandle: null,
    reconnectCount: 0,
    legacyFallbackOptIn: false,
    diagnostics: createInitialTalkDiagnostics(),
    lastError: null,
    startedAt: null,
  };
}

export type TalkStateAction =
  | { type: 'START_CALL'; provider: TalkProviderId; transport: TalkTransportMode; modelId?: string; now?: number }
  | { type: 'SET_CHANNELS'; patch: Partial<Pick<TalkSessionState, 'connection' | 'microphone' | 'userAudio' | 'aiAudio' | 'backendReasoning' | 'pedagogicalAnalysis' | 'playback' | 'interruption' | 'lifecycle'>> }
  | { type: 'SET_PREFLIGHT'; status: TalkPreflightStatus }
  | { type: 'SET_RESUMPTION_HANDLE'; handle: string | null }
  | { type: 'SET_LEGACY_FALLBACK_OPT_IN'; enabled: boolean }
  | { type: 'PATCH_DIAGNOSTICS'; patch: Partial<TalkDiagnosticsSnapshot> }
  | { type: 'RECORD_RECONNECT' }
  | { type: 'MIC_INITIALIZED'; micInitMs: number; sampleRate?: number }
  | { type: 'CONNECTION_READY'; connectionEstablishMs: number }
  | { type: 'USER_TURN_STARTED'; utteranceId?: string }
  | { type: 'AI_AUDIO_STARTED'; responseId?: string; firstAudioMs?: number; endOfTurnToAudioMs?: number }
  | { type: 'AI_AUDIO_FINISHED' }
  | { type: 'BUMP_INTERRUPTION'; kind: TalkInterruptionChannel; cancelLatencyMs?: number; cancelObsoleteBackend?: boolean }
  | { type: 'APPEND_SUBTITLE'; entry: TalkSubtitleEntry }
  | { type: 'UPDATE_PREFERENCES'; patch: Partial<TalkLearnerPreferences> }
  | { type: 'SET_TOPIC'; topic: string; objective?: string }
  | { type: 'ADD_REFERENT'; referent: Omit<TalkConversationReferent, 'referentId'> }
  | { type: 'SET_WAIT_STATE'; waiting: boolean; now?: number }
  | { type: 'APPLY_PEDAGOGY'; activeCorrection?: TalkPedagogicalAction | null; deferred?: TalkPedagogicalAction[]; events?: TalkLearningEvent[]; backendMs?: number; tokensUsed?: number }
  | { type: 'DISMISS_ACTIVE_CORRECTION' }
  | { type: 'ADD_USAGE'; inputMinutesDelta?: number; outputMinutesDelta?: number }
  | { type: 'SET_ERROR'; message: string | null; connection?: TalkConnectionChannel }
  | { type: 'END_CALL' };

export function reduceTalkSessionState(
  state: TalkSessionState,
  action: TalkStateAction
): TalkSessionState {
  switch (action.type) {
    case 'START_CALL': {
      const now = action.now ?? Date.now();
      return {
        ...createInitialTalkSessionState(state.preferences),
        provider: action.provider,
        transport: action.transport,
        connection: 'connecting',
        microphone: 'requesting',
        lifecycle: 'starting',
        preflightStatus: 'SESSION_CONNECTING',
        legacyFallbackOptIn: state.legacyFallbackOptIn,
        diagnostics: {
          ...createInitialTalkDiagnostics(),
          activeProvider: action.provider,
          actualModelId:
            action.modelId ??
            (action.provider === 'gemini_live'
              ? 'gemini-3.8-live'
              : action.provider === 'deepseek_cascaded'
                ? 'deepseek-flash'
                : 'unconfigured'),
          transportType: action.transport,
          connectionGeneration: state.diagnostics.connectionGeneration + 1,
        },
        startedAt: now,
      };
    }
    case 'SET_CHANNELS': {
      return {
        ...state,
        ...action.patch,
      };
    }
    case 'SET_PREFLIGHT': {
      return {
        ...state,
        preflightStatus: action.status,
      };
    }
    case 'SET_RESUMPTION_HANDLE': {
      return {
        ...state,
        sessionResumptionHandle: action.handle,
      };
    }
    case 'SET_LEGACY_FALLBACK_OPT_IN': {
      return {
        ...state,
        legacyFallbackOptIn: action.enabled,
      };
    }
    case 'PATCH_DIAGNOSTICS': {
      return {
        ...state,
        diagnostics: {
          ...state.diagnostics,
          ...action.patch,
        },
      };
    }
    case 'RECORD_RECONNECT': {
      return {
        ...state,
        connection: 'reconnecting',
        reconnectCount: state.reconnectCount + 1,
        diagnostics: {
          ...state.diagnostics,
          reconnectCount: state.diagnostics.reconnectCount + 1,
          connectionGeneration: state.diagnostics.connectionGeneration + 1,
        },
      };
    }
    case 'MIC_INITIALIZED': {
      return {
        ...state,
        microphone: 'active',
        latency: {
          ...state.latency,
          micInitMs: action.micInitMs,
        },
        diagnostics: {
          ...state.diagnostics,
          micSampleRate: action.sampleRate ?? state.diagnostics.micSampleRate,
        },
      };
    }
    case 'CONNECTION_READY': {
      return {
        ...state,
        connection: 'connected',
        lifecycle: 'active',
        preflightStatus: 'SESSION_CONNECTED',
        lastError: null,
        latency: {
          ...state.latency,
          connectionEstablishMs: action.connectionEstablishMs,
        },
      };
    }
    case 'USER_TURN_STARTED': {
      return {
        ...state,
        userAudio: 'speaking',
        activeCorrection: null,
        deferredActions: [],
        waitingForUserPause: false,
        waitingRequestedAt: null,
        lifecycleIds: {
          ...state.lifecycleIds,
          userTurnId: action.utteranceId ?? makeTalkId('uturn'),
          transcriptRevision: state.lifecycleIds.transcriptRevision + 1,
        },
      };
    }
    case 'AI_AUDIO_STARTED': {
      const nextSamples =
        typeof action.endOfTurnToAudioMs === 'number'
          ? [...state.latency.endOfTurnSamplesMs, action.endOfTurnToAudioMs].slice(-50)
          : state.latency.endOfTurnSamplesMs;
      return {
        ...state,
        aiAudio: 'speaking',
        playback: 'playing',
        interruption: 'none',
        lifecycleIds: {
          ...state.lifecycleIds,
          assistantResponseId: action.responseId ?? makeTalkId('aresp'),
        },
        latency: {
          ...state.latency,
          firstAiAudioMs:
            state.latency.firstAiAudioMs ?? action.firstAudioMs ?? state.latency.firstAiAudioMs,
          lastEndOfTurnToAudioMs:
            action.endOfTurnToAudioMs ?? state.latency.lastEndOfTurnToAudioMs,
          endOfTurnSamplesMs: nextSamples,
        },
      };
    }
    case 'AI_AUDIO_FINISHED': {
      return {
        ...state,
        aiAudio: 'idle',
        playback: 'idle',
      };
    }
    case 'BUMP_INTERRUPTION': {
      const isBargeIn = action.kind === 'barge_in';
      return {
        ...state,
        interruption: action.kind,
        aiAudio: isBargeIn ? 'interrupted' : state.aiAudio,
        playback: isBargeIn ? 'cancelling' : state.playback,
        activeCorrection: isBargeIn ? null : state.activeCorrection,
        deferredActions: isBargeIn ? [] : state.deferredActions,
        backendReasoning:
          isBargeIn && action.cancelObsoleteBackend && state.backendReasoning === 'delegated'
            ? 'cancelled'
            : state.backendReasoning,
        lifecycleIds: {
          ...state.lifecycleIds,
          playbackGenerationId: isBargeIn
            ? state.lifecycleIds.playbackGenerationId + 1
            : state.lifecycleIds.playbackGenerationId,
          backendTaskId:
            isBargeIn && action.cancelObsoleteBackend
              ? makeTalkId('btask')
              : state.lifecycleIds.backendTaskId,
        },
        latency: {
          ...state.latency,
          lastInterruptionCancelMs:
            action.cancelLatencyMs ?? state.latency.lastInterruptionCancelMs,
        },
      };
    }
    case 'APPEND_SUBTITLE': {
      const idx = state.subtitles.findIndex((s) => s.id === action.entry.id);
      const next =
        idx >= 0
          ? state.subtitles.map((s, i) => (i === idx ? action.entry : s))
          : [...state.subtitles, action.entry].slice(-40);
      return {
        ...state,
        subtitles: next,
        lifecycleIds: {
          ...state.lifecycleIds,
          transcriptRevision: state.lifecycleIds.transcriptRevision + 1,
        },
      };
    }
    case 'UPDATE_PREFERENCES': {
      return {
        ...state,
        preferences: {
          ...state.preferences,
          ...action.patch,
        },
      };
    }
    case 'SET_TOPIC': {
      if (!action.topic || action.topic === state.activeTopic) {
        return action.objective ? { ...state, currentObjective: action.objective } : state;
      }
      return {
        ...state,
        previousTopic: state.activeTopic,
        activeTopic: action.topic,
        currentObjective: action.objective ?? state.currentObjective,
        activeCorrection: null,
        deferredActions: [],
        lifecycleIds: {
          ...state.lifecycleIds,
          transcriptRevision: state.lifecycleIds.transcriptRevision + 1,
        },
      };
    }
    case 'ADD_REFERENT': {
      const ref: TalkConversationReferent = {
        ...action.referent,
        referentId: makeTalkId('ref'),
      };
      return {
        ...state,
        referents: [...state.referents, ref].slice(-12),
      };
    }
    case 'SET_WAIT_STATE': {
      return {
        ...state,
        waitingForUserPause: action.waiting,
        waitingRequestedAt: action.waiting ? action.now ?? Date.now() : null,
      };
    }
    case 'APPLY_PEDAGOGY': {
      const nextActive =
        action.activeCorrection !== undefined ? action.activeCorrection : state.activeCorrection;
      const nextHistory =
        action.activeCorrection &&
        !state.correctionHistory.some((c) => c.actionId === action.activeCorrection?.actionId)
          ? [...state.correctionHistory, action.activeCorrection].slice(-25)
          : state.correctionHistory;
      return {
        ...state,
        pedagogicalAnalysis: 'ready',
        backendReasoning: 'idle',
        activeCorrection: nextActive,
        deferredActions: action.deferred ?? state.deferredActions,
        correctionHistory: nextHistory,
        pendingEvents: action.events
          ? [...state.pendingEvents, ...action.events].slice(-100)
          : state.pendingEvents,
        lifecycleIds: {
          ...state.lifecycleIds,
          pedagogicalRevision: state.lifecycleIds.pedagogicalRevision + 1,
        },
        latency: {
          ...state.latency,
          lastBackendDelegationMs:
            action.backendMs ?? state.latency.lastBackendDelegationMs,
          estimatedDeepSeekTokens:
            state.latency.estimatedDeepSeekTokens + (action.tokensUsed ?? 0),
        },
      };
    }
    case 'DISMISS_ACTIVE_CORRECTION': {
      return {
        ...state,
        activeCorrection: null,
      };
    }
    case 'ADD_USAGE': {
      return {
        ...state,
        latency: {
          ...state.latency,
          estimatedAudioInputMinutes:
            state.latency.estimatedAudioInputMinutes + (action.inputMinutesDelta ?? 0),
          estimatedAudioOutputMinutes:
            state.latency.estimatedAudioOutputMinutes + (action.outputMinutesDelta ?? 0),
        },
      };
    }
    case 'SET_ERROR': {
      return {
        ...state,
        lastError: action.message,
        connection: action.connection ?? state.connection,
      };
    }
    case 'END_CALL': {
      return {
        ...state,
        connection: 'disconnected',
        microphone: 'off',
        userAudio: 'silent',
        aiAudio: 'idle',
        playback: 'idle',
        backendReasoning: state.backendReasoning === 'delegated' ? 'cancelled' : 'idle',
        interruption: 'none',
        lifecycle: 'ended',
        lastError: null,
        lifecycleIds: {
          ...state.lifecycleIds,
          playbackGenerationId: state.lifecycleIds.playbackGenerationId + 1,
        },
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Interruption Classification (Echo / Noise vs Short Ack vs Real Barge-In)
// ---------------------------------------------------------------------------

const SHORT_ACK_PHRASES = new Set([
  '네',
  '아',
  '음',
  '응',
  '어',
  '맞아',
  '맞아요',
  '그래요',
  'ừ',
  'ừm',
  'vâng',
  'dạ',
  'à',
  'ok',
  'okay',
  'yes',
  'uh huh',
]);

export interface InterruptionClassificationInput {
  aiCurrentlySpeaking: boolean;
  micRms: number;
  aiOutputRms: number;
  headsetLikely: boolean;
  speechDurationMs: number;
  transcriptSnippet?: string;
}

export interface InterruptionClassificationResult {
  kind: TalkInterruptionChannel;
  shouldCancelPlayback: boolean;
  shouldCancelObsoleteBackend: boolean;
  reason: string;
}

export function classifyInterruptionSignal(
  input: InterruptionClassificationInput
): InterruptionClassificationResult {
  if (!input.aiCurrentlySpeaking) {
    return {
      kind: 'none',
      shouldCancelPlayback: false,
      shouldCancelObsoleteBackend: false,
      reason: 'AI is not currently speaking.',
    };
  }

  // Speakerphone echo suppression gate when mic RMS tracks AI output RMS without stronger near-field voice
  if (!input.headsetLikely && input.aiOutputRms > 0.04 && input.micRms < input.aiOutputRms * 1.25 && !input.transcriptSnippet) {
    return {
      kind: 'echo_filtered',
      shouldCancelPlayback: false,
      shouldCancelObsoleteBackend: false,
      reason: 'Filtered likely speaker-to-mic acoustic echo.',
    };
  }

  const clean = (input.transcriptSnippet ?? '')
    .toLowerCase()
    .replace(/[.!?,~]/g, '')
    .trim();

  if (clean && SHORT_ACK_PHRASES.has(clean) && input.speechDurationMs < 650) {
    return {
      kind: 'short_ack',
      shouldCancelPlayback: false,
      shouldCancelObsoleteBackend: false,
      reason: `Short acknowledgment "${clean}" does not interrupt tutor turn.`,
    };
  }

  if (input.speechDurationMs >= 260 || (clean.length > 0 && !SHORT_ACK_PHRASES.has(clean))) {
    return {
      kind: 'barge_in',
      shouldCancelPlayback: true,
      shouldCancelObsoleteBackend: true,
      reason: 'Active learner speech detected during tutor turn.',
    };
  }

  return {
    kind: 'echo_filtered',
    shouldCancelPlayback: false,
    shouldCancelObsoleteBackend: false,
    reason: 'Transient sound below barge-in threshold.',
  };
}

// ---------------------------------------------------------------------------
// Adaptive Turn-Taking Readiness (Never Silence-Only)
// ---------------------------------------------------------------------------

export interface TurnTakingInput {
  partialTranscript: string;
  silenceMs: number;
  eloRating: number;
  zeroBeginnerMode: boolean;
  waitingRequested: boolean;
  recentPauseHistoryMs?: number[];
}

export interface TurnTakingDecision {
  status: 'KEEP_LISTENING' | 'HESITATING' | 'READY_TO_RESPOND';
  recommendedWaitMs: number;
  reason: string;
}

const INCOMPLETE_KOREAN_ENDINGS = [
  '저는',
  '나는',
  '오늘',
  '내일',
  '어제',
  '커피를',
  '커피가',
  '친구가',
  '그리고',
  '근데',
  '음',
  '어',
  '그',
  '아니',
];

export function evaluateTurnTakingReadiness(input: TurnTakingInput): TurnTakingDecision {
  const txt = input.partialTranscript.trim();
  const lower = txt.toLowerCase();

  if (input.waitingRequested) {
    return {
      status: 'KEEP_LISTENING',
      recommendedWaitMs: 6500,
      reason: 'Learner explicitly requested extra thinking time.',
    };
  }

  const hasHesitationTokens =
    /(음+|어+|그+|à+|ừm+|\.\.\.|…)/i.test(lower) ||
    lower.endsWith('nhưng mà') ||
    lower.endsWith('kiểu');

  const endsWithDanglingToken = INCOMPLETE_KOREAN_ENDINGS.some(
    (tok) => txt === tok || txt.endsWith(` ${tok}`) || txt.endsWith(`${tok}...`)
  );

  const avgPause =
    input.recentPauseHistoryMs && input.recentPauseHistoryMs.length > 0
      ? input.recentPauseHistoryMs.reduce((a, b) => a + b, 0) / input.recentPauseHistoryMs.length
      : 900;

  const baseWindow =
    input.zeroBeginnerMode || input.eloRating < 960
      ? Math.max(1850, avgPause * 1.45)
      : Math.max(1050, avgPause * 1.15);

  if (hasHesitationTokens || endsWithDanglingToken) {
    const extendedWindow = baseWindow + 1400;
    if (input.silenceMs < extendedWindow) {
      return {
        status: 'HESITATING',
        recommendedWaitMs: extendedWindow,
        reason: 'Incomplete clause or hesitation marker detected; giving learner space to continue.',
      };
    }
  }

  const hasTerminalPunctuation = /[.?!]$/.test(txt);
  const effectiveThreshold = hasTerminalPunctuation ? Math.min(baseWindow, 900) : baseWindow;

  if (input.silenceMs < effectiveThreshold) {
    return {
      status: 'KEEP_LISTENING',
      recommendedWaitMs: effectiveThreshold,
      reason: 'Within adaptive speaker cadence window.',
    };
  }

  return {
    status: 'READY_TO_RESPOND',
    recommendedWaitMs: effectiveThreshold,
    reason: 'Utterance semantically complete past adaptive cadence threshold.',
  };
}

// ---------------------------------------------------------------------------
// Voice-Controlled Preferences & Conversation Referent Repair
// ---------------------------------------------------------------------------

export interface VoicePreferencePatchResult {
  patch: Partial<TalkLearnerPreferences>;
  requestedWait: boolean;
  requestedWonderBoard: boolean;
  requestedReplay: boolean;
  requestedRetry: boolean;
  detectedIntent?: string;
}

export function parseVoicePreferenceCommands(utterance: string): VoicePreferencePatchResult {
  const lower = utterance.toLowerCase();
  const patch: Partial<TalkLearnerPreferences> = {};
  let requestedWait = false;
  let requestedWonderBoard = false;
  let requestedReplay = false;
  let requestedRetry = false;
  let detectedIntent: string | undefined;

  if (
    lower.includes('nói chậm hơn') ||
    lower.includes('đọc lại chậm hơn') ||
    lower.includes('chậm lại') ||
    lower.includes('천천히')
  ) {
    patch.speechRate = 'slow';
    detectedIntent = 'slow_down';
  } else if (
    lower.includes('nói bình thường') ||
    lower.includes('tốc độ bình thường') ||
    lower.includes('nói nhanh hơn')
  ) {
    patch.speechRate = 'normal';
    detectedIntent = 'normal_speed';
  }

  if (
    lower.includes('đừng sửa nhiều quá') ||
    lower.includes('chỉ nói chuyện thôi') ||
    lower.includes('đừng ngắt lời')
  ) {
    patch.correctionIntensity = 'gentle';
    detectedIntent = 'gentle_correction';
  } else if (lower.includes('sửa kỹ hơn') || lower.includes('sửa ngữ pháp kỹ hơn')) {
    patch.correctionIntensity = 'intensive';
    patch.focusArea = 'grammar';
    detectedIntent = 'intensive_correction';
  }

  if (lower.includes('chỉ tập trung vào phát âm') || lower.includes('chỉ cho tôi cách phát âm')) {
    patch.focusArea = 'pronunciation';
    detectedIntent = 'focus_pronunciation';
  }

  if (
    lower.includes('nói ra bằng tiếng anh') ||
    lower.includes('nói bằng tiếng anh') ||
    lower.includes('speak english') ||
    lower.includes('in english')
  ) {
    patch.supportLanguage = 'en';
    detectedIntent = 'support_en';
  } else if (lower.includes('giải thích bằng tiếng việt') || lower.includes('trở lại tiếng việt')) {
    patch.supportLanguage = 'vi';
    detectedIntent = 'support_vi';
  } else if (lower.includes('nói tiếng hàn nhiều hơn')) {
    patch.supportLanguage = 'ko';
    detectedIntent = 'more_ko';
  }

  if (lower.includes('chưa biết gì về tiếng hàn') || lower.includes('chưa biết tiếng hàn')) {
    patch.zeroBeginnerMode = true;
    patch.supportLanguage = 'vi';
    detectedIntent = 'zero_beginner';
  }

  if (lower.includes('đợi tôi một chút') || lower.includes('chờ một chút') || lower.includes('잠깐만')) {
    requestedWait = true;
    detectedIntent = 'wait_for_learner';
  }

  if (lower.includes('viết ra') || lower.includes('wonder board') || lower.includes('lên bảng')) {
    requestedWonderBoard = true;
    detectedIntent = 'open_wonder_board';
  }

  if (lower.includes('nhắc lại câu vừa rồi') || lower.includes('nói lại từ đó')) {
    requestedReplay = true;
  }

  if (lower.includes('cho tôi thử nói lại')) {
    requestedRetry = true;
  }

  return {
    patch,
    requestedWait,
    requestedWonderBoard,
    requestedReplay,
    requestedRetry,
    detectedIntent,
  };
}

export interface ReferentResolutionResult {
  resolvedReferent: TalkConversationReferent | null;
  needsClarification: boolean;
  clarificationQuestionVi?: string;
  registerChangeRequested?: 'more_polite' | 'more_casual';
  quantityFollowUpRequested?: boolean;
}

export function resolveConversationReferent(
  utterance: string,
  referents: TalkConversationReferent[]
): ReferentResolutionResult {
  const lower = utterance.toLowerCase();

  const wantsPrevious =
    lower.includes('cái từ trước đó') ||
    lower.includes('từ trước đó cơ') ||
    lower.includes('câu trước đó');
  const wantsLast =
    lower.includes('cái từ lúc nãy') ||
    lower.includes('từ vừa nói') ||
    lower.includes('câu vừa nói');

  if (wantsPrevious) {
    const prev = referents.length >= 2 ? referents[referents.length - 2] : referents[0] ?? null;
    return {
      resolvedReferent: prev,
      needsClarification: !prev,
      clarificationQuestionVi: prev
        ? undefined
        : 'Mình chưa lưu từ trước đó trong cuộc gọi này, bạn nhắc lại giúp mình một chút nhé?',
    };
  }

  if (wantsLast) {
    if (referents.length === 0) {
      return {
        resolvedReferent: null,
        needsClarification: true,
        clarificationQuestionVi: 'Bạn muốn hỏi về từ tiếng Hàn nào nhỉ?',
      };
    }
    const latest = referents[referents.length - 1];
    // If two referents appeared in the very same turn, ask a short disambiguation question
    const sameTurn = referents.filter((r) => r.turnIndex === latest.turnIndex);
    if (sameTurn.length > 1) {
      return {
        resolvedReferent: null,
        needsClarification: true,
        clarificationQuestionVi: `Bạn đang hỏi từ ${sameTurn.map((r) => r.koreanPhrase).join(' hay ')}?`,
      };
    }
    return {
      resolvedReferent: latest,
      needsClarification: false,
    };
  }

  const registerChangeRequested =
    lower.includes('lịch sự hơn') || lower.includes('kính ngữ')
      ? 'more_polite'
      : lower.includes('thân mật hơn') || lower.includes('bạn bè')
        ? 'more_casual'
        : undefined;

  const quantityFollowUpRequested =
    lower.includes('hai ly') || lower.includes('2 ly') || lower.includes('mấy ly');

  return {
    resolvedReferent: referents[referents.length - 1] ?? null,
    needsClarification: false,
    registerChangeRequested,
    quantityFollowUpRequested,
  };
}
