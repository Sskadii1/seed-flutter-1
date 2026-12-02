import { z } from 'zod';
import type { KnowledgeComponentId } from './index';

// ---------------------------------------------------------------------------
// Provider & Transport Capabilities
// ---------------------------------------------------------------------------

export type TalkProviderId =
  | 'openai_gpt_live'
  | 'gemini_live'
  | 'deepseek_cascaded'
  | 'unconfigured';

export type TalkTransportMode =
  | 'full_duplex_webrtc'
  | 'full_duplex_websocket'
  | 'cascaded_turn_based_fallback'
  | 'offline_unavailable';

export type TalkPreflightStatus =
  | 'UNCONFIGURED'
  | 'CONFIGURED'
  | 'AUTHORIZED'
  | 'MODEL_AVAILABLE'
  | 'AUTHENTICATION_FAILED'
  | 'MODEL_ACCESS_BLOCKED'
  | 'QUOTA_EXHAUSTED'
  | 'SESSION_CONNECTING'
  | 'SESSION_CONNECTED'
  | 'AUDIO_INPUT_VERIFIED'
  | 'AUDIO_OUTPUT_VERIFIED'
  | 'BARGE_IN_VERIFIED'
  | 'FULL_DUPLEX_INTERACTION_VERIFIED';

export type TalkVoicePersonaId = 'yuna' | 'haru' | 'min';

export interface TalkVoicePersonaSpec {
  id: TalkVoicePersonaId;
  displayName: string;
  geminiVoiceName: 'Aoede' | 'Kore' | 'Puck';
  taglineVi: string;
  descriptionVi: string;
  accentHex: string;
  glowHex: string;
}

export interface TalkDiagnosticsSnapshot {
  activeProvider: TalkProviderId;
  actualModelId: string;
  apiVersion: string;
  transportType: TalkTransportMode;
  connectionGeneration: number;
  micSampleRate: number | null;
  outboundPcmSampleRate: number;
  inboundPcmSampleRate: number;
  outboundAudioBytes: number;
  pcmFramesSent?: number;
  pcmFramesDropped?: number;
  providerTurnsCompleted?: number;
  distinctFinalUserTurns?: number;
  inboundAudioBytes: number;
  audioChunksReceived: number;
  audioChunksPlayed: number;
  playbackQueueMs: number;
  bufferUnderruns: number;
  interruptEvents: number;
  staleChunksDiscarded: number;
  inputTranscriptionSeen: boolean;
  outputTranscriptionSeen: boolean;
  deepSeekTaskCount: number;
  providerToolRequests?: number;
  reconnectCount: number;
  lastProviderError: string | null;
  usageMetadata: {
    promptTokenCount?: number;
    responseTokenCount?: number;
    totalTokenCount?: number;
  } | null;
}

export interface TalkProviderHealth {
  ok: boolean;
  providers: {
    openaiLive: boolean;
    geminiLive: boolean;
    deepseek: boolean;
    azurePronunciation: boolean;
  };
  geminiLiveModel?: string;
  deepseekModel?: string;
  nativeLiveReady?: boolean;
  legacyCascadedAvailable?: boolean;
  preflightStatus?: TalkPreflightStatus;
  recommendedArchitecture:
    | 'architecture_a_gemini_live'
    | 'architecture_c_openai_deepseek'
    | 'architecture_c_gemini_deepseek'
    | 'architecture_a_deepseek_cascaded'
    | 'gemini_unconfigured_deepseek_only'
    | 'unconfigured';
  authRequired: boolean;
  sessionLimits?: {
    maxSessionMinutes: number;
    maxAudioChunkBytes: number;
  };
}

// ---------------------------------------------------------------------------
// Multi-Channel Full-Duplex State & Lifecycle IDs
// ---------------------------------------------------------------------------

export type TalkConnectionChannel =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error'
  | 'blocked';

export type TalkMicrophoneChannel =
  | 'off'
  | 'requesting'
  | 'active'
  | 'muted'
  | 'denied'
  | 'error';

export type TalkUserAudioChannel = 'silent' | 'speaking' | 'hesitating';
export type TalkAiAudioChannel = 'idle' | 'generating' | 'speaking' | 'interrupted';
export type TalkBackendReasoningChannel = 'idle' | 'delegated' | 'cancelled' | 'error';
export type TalkPedagogicalAnalysisChannel = 'idle' | 'analyzing' | 'ready' | 'deferred';
export type TalkPlaybackChannel = 'idle' | 'playing' | 'cancelling';
export type TalkInterruptionChannel = 'none' | 'barge_in' | 'short_ack' | 'echo_filtered';
export type TalkSessionLifecycle = 'idle' | 'starting' | 'active' | 'ending' | 'ended';

export interface TalkLifecycleIds {
  sessionId: string;
  connectionId: string;
  audioStreamId: string;
  userTurnId: string;
  assistantResponseId: string;
  backendTaskId: string;
  transcriptRevision: number;
  pedagogicalRevision: number;
  playbackGenerationId: number;
}

// ---------------------------------------------------------------------------
// Learner Preferences
// ---------------------------------------------------------------------------

export type TalkCorrectionIntensity = 'gentle' | 'natural' | 'intensive';
export type TalkSpeechRate = 'slow' | 'normal';
export type TalkSupportLanguage = 'vi' | 'ko' | 'en' | 'auto';
export type TalkFocusArea = 'general' | 'grammar' | 'pronunciation' | 'naturalness';

export const TalkLearnerPreferencesSchema = z.object({
  voicePersona: z.enum(['yuna', 'haru', 'min']).default('yuna'),
  correctionIntensity: z.enum(['gentle', 'natural', 'intensive']).default('natural'),
  speechRate: z.enum(['slow', 'normal']).default('normal'),
  supportLanguage: z.enum(['vi', 'ko', 'en', 'auto']).default('auto'),
  zeroBeginnerMode: z.boolean().default(false),
  focusArea: z.enum(['general', 'grammar', 'pronunciation', 'naturalness']).default('general'),
  showSubtitles: z.boolean().default(false),
});

export type TalkLearnerPreferences = z.infer<typeof TalkLearnerPreferencesSchema>;

// ---------------------------------------------------------------------------
// Three Independent Evidence Gates
// ---------------------------------------------------------------------------

export const TalkEvidenceGatesSchema = z.object({
  recognitionReliability: z.object({
    passed: z.boolean(),
    confidence: z.number().min(0).max(1).nullable(),
    reason: z.string(),
  }),
  linguisticReliability: z.object({
    passed: z.boolean(),
    confidence: z.number().min(0).max(1).nullable(),
    reason: z.string(),
  }),
  acousticReliability: z.object({
    passed: z.boolean(),
    source: z.enum(['azure_speech_ko_kr', 'none']),
    reason: z.string(),
  }),
});

export type TalkEvidenceGates = z.infer<typeof TalkEvidenceGatesSchema>;

// ---------------------------------------------------------------------------
// Structured Pedagogical Actions (16 Actions, Zod Validated)
// ---------------------------------------------------------------------------

export const TALK_PEDAGOGICAL_ACTION_TYPES = [
  'NO_ACTION',
  'WAIT',
  'CONTINUE_CONVERSATION',
  'RECAST',
  'EXPLAIN_GRAMMAR',
  'EXPLAIN_VOCABULARY',
  'SUGGEST_NATURAL_EXPRESSION',
  'SUGGEST_REGISTER',
  'REQUEST_REPETITION',
  'PROVIDE_HINT',
  'PROVIDE_TRANSLATION',
  'REDUCE_DIFFICULTY',
  'INCREASE_DIFFICULTY',
  'SWITCH_SUPPORT_LANGUAGE',
  'REQUEST_ACOUSTIC_ASSESSMENT',
  'OPEN_WONDER_BOARD',
  'CREATE_REVIEW_ITEM',
  'RECORD_VERIFIED_LEARNING_EVIDENCE',
] as const;

export type TalkPedagogicalActionType = (typeof TALK_PEDAGOGICAL_ACTION_TYPES)[number];

export const TalkPedagogicalActionSchema = z.object({
  actionId: z.string().min(1),
  type: z.enum(TALK_PEDAGOGICAL_ACTION_TYPES),
  sessionId: z.string().min(1),
  sourceUtteranceId: z.string().min(1),
  contextRevision: z.number().int().nonnegative(),
  evidenceProvenance: z.enum([
    'local_heuristic',
    'deepseek_backend',
    'native_voice_delegation',
    'azure_acoustic',
  ]),
  evidenceGates: TalkEvidenceGatesSchema,
  conceptId: z.string().nullable().default(null),
  intendedTiming: z.enum(['immediate', 'next_natural_pause', 'deferred', 'session_review']),
  expirationCondition: z.string().min(1),
  targetText: z.string().max(400).default(''),
  suggestedCorrection: z.string().max(400).default(''),
  explanationVi: z.string().max(600).default(''),
  exampleKo: z.string().max(300).default(''),
  exampleVi: z.string().max(300).default(''),
  hintVi: z.string().max(400).default(''),
  isNaturalAlternativeOnly: z.boolean().default(false),
  priority: z.number().int().min(1).max(5).default(3),
  createdAt: z.number(),
});

export type TalkPedagogicalAction = z.infer<typeof TalkPedagogicalActionSchema>;

// ---------------------------------------------------------------------------
// Learning Events (9 Evidence Types)
// ---------------------------------------------------------------------------

export const TALK_LEARNING_EVENT_KINDS = [
  'independent_correct_production',
  'correct_with_hint',
  'repetition_after_demo',
  'confirmed_grammar_error',
  'confirmed_acoustic_difficulty',
  'self_correction',
  'successful_retry',
  'transfer_success',
  'recognition_uncertainty',
] as const;

export type TalkLearningEventKind = (typeof TALK_LEARNING_EVENT_KINDS)[number];

export const TalkLearningEventSchema = z.object({
  eventId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  sessionId: z.string().min(1),
  sourceUtteranceId: z.string().min(1),
  sourceRevision: z.number().int().nonnegative().optional(),
  finality: z.enum(['final', 'interim', 'unknown']).optional(),
  kind: z.enum(TALK_LEARNING_EVENT_KINDS),
  conceptId: z.string().min(1),
  kcId: z
    .enum([
      'kc_phonetics_3way',
      'kc_phonetics_vowel_batchim',
      'kc_morph_particles',
      'kc_lexicon_hanja',
      'kc_productive_orthography',
    ])
    .optional(),
  utteranceText: z.string().max(400),
  expectedTarget: z.string().max(400).optional(),
  confirmed: z.boolean(),
  evidenceReason: z.string().max(400),
  timestamp: z.number(),
});

export type TalkLearningEvent = z.infer<typeof TalkLearningEventSchema>;

// ---------------------------------------------------------------------------
// Pronunciation Assessment Contract (Never Fake Scores)
// ---------------------------------------------------------------------------

export const TalkPronunciationPhonemeSchema = z.object({
  phoneme: z.string().min(1),
  accuracyScore: z.number().min(0).max(100),
});

export const TalkPronunciationWordSchema = z.object({
  word: z.string().min(1),
  accuracyScore: z.number().min(0).max(100),
  errorType: z.enum(['None', 'Omission', 'Insertion', 'Mispronunciation']).optional(),
  phonemes: z.array(TalkPronunciationPhonemeSchema).default([]),
});

export const TalkPronunciationResultSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('VERIFIED_ACOUSTIC'),
    provider: z.literal('azure_speech_ko_kr'),
    locale: z.literal('ko-KR'),
    referenceText: z.string().optional(),
    recognizedText: z.string(),
    accuracyScore: z.number().min(0).max(100),
    fluencyScore: z.number().min(0).max(100).optional(),
    completenessScore: z.number().min(0).max(100).optional(),
    prosodyScore: z.number().min(0).max(100).optional(),
    words: z.array(TalkPronunciationWordSchema).default([]),
    durationMs: z.number().nonnegative(),
  }),
  z.object({
    status: z.literal('ACOUSTIC_EVIDENCE_UNAVAILABLE'),
    provider: z.literal('none'),
    reason: z.string(),
  }),
]);

export type TalkPronunciationResult = z.infer<typeof TalkPronunciationResultSchema>;

// ---------------------------------------------------------------------------
// Memory, Referents, Subtitles, Latency, Wonder Handoff & Session State
// ---------------------------------------------------------------------------

export interface TalkConversationReferent {
  referentId: string;
  koreanPhrase: string;
  meaningVi: string;
  topic: string;
  turnIndex: number;
  createdAt: number;
}

export interface TalkSubtitleEntry {
  id: string;
  speaker: 'learner' | 'tutor' | 'system';
  textKo?: string;
  textVi?: string;
  rawText: string;
  isPartial?: boolean;
  utteranceId?: string;
  timestamp: number;
}

export interface TalkLatencyMetrics {
  micInitMs: number | null;
  connectionEstablishMs: number | null;
  firstAiAudioMs: number | null;
  lastEndOfTurnToAudioMs: number | null;
  endOfTurnSamplesMs: number[];
  lastInterruptionCancelMs: number | null;
  lastBackendDelegationMs: number | null;
  estimatedAudioInputMinutes: number;
  estimatedAudioOutputMinutes: number;
  estimatedDeepSeekTokens: number;
}

export interface TalkVerifiedDifficulty {
  conceptId: string;
  kcId?: KnowledgeComponentId;
  summaryVi: string;
  occurrences: number;
  resolvedCount: number;
  lastSeenAt: number;
  exampleError?: string;
  exampleCorrection?: string;
}

export interface TalkLearningMemory {
  version: number;
  masteredPhrases: string[];
  recurringDifficulties: Record<string, TalkVerifiedDifficulty>;
  preferredSpeechRate: TalkSpeechRate;
  preferredCorrectionIntensity: TalkCorrectionIntensity;
  recentTopics: string[];
  totalCompletedCalls: number;
  totalTalkMinutes: number;
  updatedAt: number;
}

export interface TalkWonderBoardPayload {
  payloadId: string;
  sourceUtteranceId: string;
  originalKo: string;
  correctedKo?: string;
  titleVi: string;
  explanationVi: string;
  exampleKo?: string;
  exampleVi?: string;
  conceptIds: string[];
  createdAt: number;
}

export interface TalkSessionState {
  provider: TalkProviderId;
  transport: TalkTransportMode;
  connection: TalkConnectionChannel;
  microphone: TalkMicrophoneChannel;
  userAudio: TalkUserAudioChannel;
  aiAudio: TalkAiAudioChannel;
  backendReasoning: TalkBackendReasoningChannel;
  pedagogicalAnalysis: TalkPedagogicalAnalysisChannel;
  playback: TalkPlaybackChannel;
  interruption: TalkInterruptionChannel;
  lifecycle: TalkSessionLifecycle;
  lifecycleIds: TalkLifecycleIds;
  preferences: TalkLearnerPreferences;
  activeTopic: string;
  previousTopic: string;
  currentObjective: string;
  unresolvedQuestion: string | null;
  waitingForUserPause: boolean;
  waitingRequestedAt: number | null;
  referents: TalkConversationReferent[];
  subtitles: TalkSubtitleEntry[];
  activeCorrection: TalkPedagogicalAction | null;
  deferredActions: TalkPedagogicalAction[];
  correctionHistory: TalkPedagogicalAction[];
  pendingEvents: TalkLearningEvent[];
  latency: TalkLatencyMetrics;
  preflightStatus: TalkPreflightStatus;
  sessionResumptionHandle: string | null;
  reconnectCount: number;
  legacyFallbackOptIn: boolean;
  diagnostics: TalkDiagnosticsSnapshot;
  lastError: string | null;
  startedAt: number | null;
}
