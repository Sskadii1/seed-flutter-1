import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type {
  TalkCorrectionIntensity,
  TalkLearningEvent,
  TalkLearningMemory,
  TalkPreflightStatus,
  TalkPronunciationResult,
  TalkProviderHealth,
  TalkProviderId,
  TalkTransportMode,
  TalkVoicePersonaId,
  TalkWonderBoardPayload,
} from '@seed/schema';
import {
  TALK_VOICE_PERSONAS,
  TOPIC_TALK_PRACTICE,
  adaptTalkFeedback,
  analyzeUtterancePedagogy,
  arbitratePedagogicalActions,
  buildTalkToWonderBoardPayload,
  buildMissionGuidance,
  createInitialTalkSessionState,
  parseVoicePreferenceCommands,
  reduceTalkSessionState,
  type CurriculumModalityCue,
} from '@seed/learning-engine';
import type { SeedLearningState } from '../store/learningStore';
import { TalkVoiceOrb, type TalkOrbVisualState } from '../components/TalkVoiceOrb';
import { TactileButton } from '../components/SeedArt';
import { MissionPlan } from '../components/MissionPlan';
import {
  TalkAudioEngine,
  computeRms,
  type TalkAudioRealtimeMetrics,
} from '../lib/talkAudioEngine';
import {
  DeepSeekCascadedTalkTransport,
  GeminiLiveTalkTransport,
  computeLatencyPercentiles,
  configureLocalGeminiKey,
  fetchTalkGatewayHealth,
  fetchTalkPreflight,
  fetchVoicePreviewAudio,
  requestTalkPronunciationAssessment,
  type LiveTalkTransport,
} from '../lib/talkTransport';
import {
  clearTalkLearningMemory,
  loadTalkGatewayUrl,
  loadTalkLearningMemory,
  loadTalkPreferences,
  saveTalkGatewayUrl,
  saveTalkLearningMemory,
  saveTalkPreferences,
} from '../lib/talkStore';

interface SeedTalkScreenProps {
  learningState: SeedLearningState;
  topicPractice?: boolean;
  curriculumCue?: CurriculumModalityCue;
  mission?: import('@seed/schema').MissionDefinition | null;
  onDismissMission?: () => void;
  onOpenSoundLab?: () => void;
  onDismissCurriculumCue?: () => void;
  onDismissTopicPractice?: () => void;
  onRecordTalkEvents: (events: TalkLearningEvent[]) => void;
  onOpenWonderBoard: (payload: TalkWonderBoardPayload) => void;
  onCallActiveChange?: (info: { active: boolean; micActive: boolean; muted: boolean }) => void;
  externalEndCallSeq?: number;
}

const VOICE_ORDER: TalkVoicePersonaId[] = ['yuna', 'haru', 'min'];

const ZERO_METRICS: TalkAudioRealtimeMetrics = {
  micRms: 0,
  aiRms: 0,
  micBands: [0, 0, 0],
  aiBands: [0, 0, 0],
  playbackActive: false,
};

function formatCallDuration(startedAt: number | null, nowMs: number): string {
  if (!startedAt) return '00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function connectionCheckMessage(status: TalkPreflightStatus): string {
  switch (status) {
    case 'MODEL_AVAILABLE':
      return 'Sẵn sàng';
    case 'AUTHENTICATION_FAILED':
      return 'Khóa API không hợp lệ.';
    case 'MODEL_ACCESS_BLOCKED':
      return 'Tài khoản chưa có quyền dùng dịch vụ thoại.';
    case 'QUOTA_EXHAUSTED':
      return 'Dịch vụ thoại đã hết hạn mức.';
    default:
      return 'Chưa xác minh được kết nối thoại.';
  }
}

export function SeedTalkScreen({
  learningState,
  topicPractice = false,
  curriculumCue,
  mission,
  onDismissMission,
  onOpenSoundLab,
  onDismissCurriculumCue,
  onDismissTopicPractice,
  onRecordTalkEvents,
  onOpenWonderBoard,
  onCallActiveChange,
  externalEndCallSeq = 0,
}: SeedTalkScreenProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 640;
  const [allowedMissionVersion, setAllowedMissionVersion] = useState<string | null>(null);

  const [memory, setMemory] = useState<TalkLearningMemory>(() => loadTalkLearningMemory());
  const [gatewayUrl, setGatewayUrl] = useState<string>(() => loadTalkGatewayUrl());
  const [gatewayToken, setGatewayToken] = useState<string>('');
  const [health, setHealth] = useState<TalkProviderHealth | null>(null);
  const [healthChecked, setHealthChecked] = useState(false);

  // Ephemeral in-memory input for one-time local GEMINI_API_KEY setup (NEVER saved to localStorage)
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>('');
  const [geminiSetupBusy, setGeminiSetupBusy] = useState(false);
  const [geminiSetupMessage, setGeminiSetupMessage] = useState<string | null>(null);

  // Voice preview playback state
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewAnalyserRef = useRef<AnalyserNode | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const previewTimeBufRef = useRef(new Float32Array(256));
  const previewFreqBufRef = useRef(new Uint8Array(128));

  const [session, dispatch] = useReducer(
    reduceTalkSessionState,
    undefined,
    () => createInitialTalkSessionState(loadTalkPreferences(), loadTalkLearningMemory())
  );
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const memoryRef = useRef(memory);
  memoryRef.current = memory;

  const [showSettings, setShowSettings] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showAssistSheet, setShowAssistSheet] = useState(false);
  const [correctionExpanded, setCorrectionExpanded] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [pronunciationResult, setPronunciationResult] = useState<TalkPronunciationResult | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const audioEngineRef = useRef<TalkAudioEngine | null>(null);
  const transportRef = useRef<LiveTalkTransport | null>(null);

  const isCallActive = session.lifecycle === 'starting' || session.lifecycle === 'active';
  const activePersona = TALK_VOICE_PERSONAS[session.preferences.voicePersona] ?? TALK_VOICE_PERSONAS.yuna;

  // Persist non-secret learner preferences cleanly
  useEffect(() => {
    saveTalkPreferences(session.preferences);
  }, [session.preferences]);

  // Notify App shell of active call & mic status for cross-module continuity
  useEffect(() => {
    onCallActiveChange?.({
      active: isCallActive,
      micActive: session.microphone === 'active',
      muted: session.microphone === 'muted',
    });
  }, [isCallActive, session.microphone, onCallActiveChange]);

  // Live duration timer while call is active
  useEffect(() => {
    if (!isCallActive) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isCallActive]);

  const stopVoicePreview = () => {
    try {
      previewSourceRef.current?.stop();
      previewSourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    previewSourceRef.current = null;
    if (previewCtxRef.current) {
      void previewCtxRef.current.close().catch(() => {});
      previewCtxRef.current = null;
      previewAnalyserRef.current = null;
    }
    setPreviewPlaying(false);
  };

  // Fetch server-side provider health (never touches or stores provider API keys in client)
  const refreshHealth = async (url = gatewayUrl, token = gatewayToken) => {
    const res = await fetchTalkGatewayHealth({ gatewayUrl: url, gatewayToken: token });
    setHealth(res);
    setHealthChecked(true);
    if (res?.preflightStatus) {
      dispatch({ type: 'SET_PREFLIGHT', status: res.preflightStatus });
    } else if (!res) {
      dispatch({ type: 'SET_PREFLIGHT', status: 'UNCONFIGURED' });
    }
    return res;
  };

  const runLivePreflight = async () => {
    setStatusNotice(null);
    const pf = await fetchTalkPreflight({ gatewayUrl, gatewayToken });
    dispatch({ type: 'SET_PREFLIGHT', status: pf.preflightStatus });
    setGeminiSetupMessage(connectionCheckMessage(pf.preflightStatus));
    await refreshHealth();
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      void refreshHealth();
    } else {
      setHealthChecked(true);
    }
  }, []);

  // Cleanup on external End Call trigger
  useEffect(() => {
    if (externalEndCallSeq > 0 && isCallActive) {
      void handleEndCall();
    }
  }, [externalEndCallSeq]);

  // Strict cleanup on unmount
  useEffect(() => {
    return () => {
      stopVoicePreview();
      void transportRef.current?.disconnect();
      void audioEngineRef.current?.stopAll();
    };
  }, []);

  /**
   * V3 Honest Provider Selection:
   * - Primary is strictly Gemini 3.8 Live (`gemini_live`, `full_duplex_websocket`).
   * - NEVER silently downgrades to DeepSeek turn-based fallback.
   * - DeepSeek legacy fallback is allowed ONLY when the user explicitly opted in (`legacyFallbackOptIn === true`).
   */
  const selectProviderFromHealth = (
    h: TalkProviderHealth | null,
    explicitLegacyOptIn: boolean
  ): { provider: TalkProviderId; transport: TalkTransportMode; modelId: string } => {
    if (h?.providers.geminiLive) {
      return {
        provider: 'gemini_live',
        transport: 'full_duplex_websocket',
        modelId: h.geminiLiveModel || 'gemini-3.8-live',
      };
    }
    if (explicitLegacyOptIn && h?.providers.deepseek) {
      return {
        provider: 'deepseek_cascaded',
        transport: 'cascaded_turn_based_fallback',
        modelId: h.deepseekModel || 'deepseek-flash',
      };
    }
    return {
      provider: 'unconfigured',
      transport: 'offline_unavailable',
      modelId: h?.geminiLiveModel || 'gemini-3.8-live',
    };
  };

  const handleCycleVoice = (delta: -1 | 1) => {
    stopVoicePreview();
    setStatusNotice(null);
    const idx = VOICE_ORDER.indexOf(session.preferences.voicePersona);
    const nextIdx = (idx + delta + VOICE_ORDER.length) % VOICE_ORDER.length;
    dispatch({
      type: 'UPDATE_PREFERENCES',
      patch: { voicePersona: VOICE_ORDER[nextIdx] },
    });
  };

  const handlePlayVoicePreview = async () => {
    setStatusNotice(null);
    if (previewPlaying) {
      stopVoicePreview();
      return;
    }
    setPreviewBusy(true);
    try {
      const res = await fetchVoicePreviewAudio(
        { gatewayUrl, gatewayToken },
        activePersona.geminiVoiceName
      );
      if (!res.ok) {
        setStatusNotice('Không tải được giọng mẫu. Vui lòng thử lại.');
        return;
      }
      const AudioCtx =
        (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
          .AudioContext ??
        (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setStatusNotice('Trình duyệt không hỗ trợ Web Audio API.');
        return;
      }
      stopVoicePreview();
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      const decoded = await ctx.decodeAudioData(res.audioBuffer.slice(0));
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      previewTimeBufRef.current = new Float32Array(analyser.fftSize);
      previewFreqBufRef.current = new Uint8Array(analyser.frequencyBinCount);
      analyser.connect(ctx.destination);

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(analyser);
      previewCtxRef.current = ctx;
      previewAnalyserRef.current = analyser;
      previewSourceRef.current = source;

      setPreviewPlaying(true);
      source.onended = () => {
        stopVoicePreview();
      };
      source.start();
    } catch {
      stopVoicePreview();
      setStatusNotice('Không thể phát âm thanh nghe thử giọng.');
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleSaveLocalGeminiKey = async () => {
    const trimmed = geminiKeyInput.trim();
    if (!trimmed) {
      setGeminiSetupMessage('Vui lòng nhập khóa API thoại trước khi xác minh.');
      return;
    }
    setGeminiSetupBusy(true);
    setGeminiSetupMessage(null);
    try {
      const result = await configureLocalGeminiKey({ gatewayUrl, gatewayToken }, trimmed);
      // Clear key from React state immediately (never persists in browser storage)
      setGeminiKeyInput('');
      dispatch({ type: 'SET_PREFLIGHT', status: result.preflightStatus });
      setGeminiSetupMessage(result.ok ? 'Sẵn sàng' : connectionCheckMessage(result.preflightStatus));
      if (result.health) {
        setHealth(result.health);
        setHealthChecked(true);
      } else {
        await refreshHealth();
      }
    } finally {
      setGeminiSetupBusy(false);
    }
  };

  const handleUserUtterance = (utteranceText: string, confidence: number | null, turnId: string, revision: number) => {
    const cmd = parseVoicePreferenceCommands(utteranceText);
    if (Object.keys(cmd.patch).length > 0) {
      dispatch({ type: 'UPDATE_PREFERENCES', patch: cmd.patch });
      transportRef.current?.updatePreferences(
        { ...sessionRef.current.preferences, ...cmd.patch },
        memoryRef.current,
        learningState.aiProfile.eloRating
      );
    }
    if (cmd.requestedWait) {
      dispatch({ type: 'SET_WAIT_STATE', waiting: true });
    }
    if (cmd.requestedReplay) {
      audioEngineRef.current?.replayRecentAudio();
    }

    const analysis = analyzeUtterancePedagogy({
      session: sessionRef.current,
      transcript: utteranceText,
      recognitionConfidence: confidence,
      utteranceId: turnId,
      memory: memoryRef.current,
    });

    const localActions = analysis.actions.flatMap((action) => {
      const accepted = adaptTalkFeedback(action, sessionRef.current, {
        profile: learningState.aiProfile, learnerScope: learningState.learnerScope,
        recognitionVerified: confidence !== null && action.evidenceGates.recognitionReliability.passed,
      });
      return accepted ? [accepted] : [];
    });
    const arb = arbitratePedagogicalActions(localActions, sessionRef.current);
    const nextCorrection =
      arb.deliverNow.find(
        (a) =>
          a.type === 'EXPLAIN_GRAMMAR' ||
          a.type === 'RECAST' ||
          a.type === 'SUGGEST_NATURAL_EXPRESSION' ||
          a.type === 'SUGGEST_REGISTER' ||
          a.type === 'PROVIDE_HINT' ||
          a.type === 'REQUEST_ACOUSTIC_ASSESSMENT'
      ) ?? null;

    dispatch({
      type: 'APPLY_PEDAGOGY',
      activeCorrection: nextCorrection,
      deferred: arb.deferred,
      events: analysis.events,
    });

    if (analysis.detectedTopic) {
      dispatch({ type: 'SET_TOPIC', topic: analysis.detectedTopic });
    }

    if (analysis.events.length > 0) {
      onRecordTalkEvents(analysis.events.map((event) => ({
        ...event, sourceUtteranceId: turnId, sourceRevision: revision, finality: 'final',
      })));
    }

    if (cmd.requestedWonderBoard) {
      const payload =
        analysis.wonderPayload ??
        buildTalkToWonderBoardPayload({
          action: nextCorrection ?? sessionRef.current.activeCorrection ?? undefined,
          referent: sessionRef.current.referents[sessionRef.current.referents.length - 1],
          sourceUtteranceId: sessionRef.current.lifecycleIds.userTurnId,
        });
      onOpenWonderBoard(payload);
    }
  };

  const handleStartCall = async () => {
    stopVoicePreview();
    setStatusNotice(null);
    setPronunciationResult(null);

    const latestHealth = await refreshHealth();
    const { provider, transport: transportMode, modelId } = selectProviderFromHealth(
      latestHealth,
      sessionRef.current.legacyFallbackOptIn
    );

    dispatch({ type: 'START_CALL', provider, transport: transportMode, modelId });
    if (topicPractice) dispatch({ type: 'SET_TOPIC', topic: TOPIC_TALK_PRACTICE });

    const audio = new TalkAudioEngine();
    audioEngineRef.current = audio;

    try {
      const micInfo = await audio.startMicrophone();
      dispatch({
        type: 'MIC_INITIALIZED',
        micInitMs: micInfo.micInitMs,
        sampleRate: micInfo.sampleRate,
      });
      // Expose active media stream solely for automated browser verification (zero secrets)
      (globalThis as unknown as { __seedTalkActiveStream?: MediaStream | null }).__seedTalkActiveStream =
        audio.getMediaStream();
    } catch (err) {
      await audio.stopAll();
      audioEngineRef.current = null;
      dispatch({
        type: 'SET_ERROR',
        message:
          err instanceof Error
            ? `Không mở được micro: ${err.message}`
            : 'Không có quyền truy cập microphone.',
        connection: 'blocked',
      });
      dispatch({ type: 'SET_CHANNELS', patch: { microphone: 'denied', lifecycle: 'idle' } });
      return;
    }

    if (provider === 'unconfigured') {
      dispatch({ type: 'SET_PREFLIGHT', status: 'UNCONFIGURED' });
      dispatch({
        type: 'SET_CHANNELS',
        patch: {
          connection: 'blocked',
          lifecycle: 'active',
        },
      });
      dispatch({
        type: 'SET_ERROR',
        message: 'Micro đã bật. Cuộc gọi cần được cấu hình trước khi kết nối.',
        connection: 'blocked',
      });
      return;
    }

    const gwConfig = { gatewayUrl, gatewayToken };
    const transport: LiveTalkTransport =
      provider === 'gemini_live'
        ? new GeminiLiveTalkTransport(gwConfig)
        : new DeepSeekCascadedTalkTransport(gwConfig);

    transportRef.current = transport;
    const missionGuidance = mission && allowedMissionVersion === mission.source.version ? buildMissionGuidance(mission) : undefined;
    setAllowedMissionVersion(null);

    try {
      await transport.connect({
        audio,
        preferences: sessionRef.current.preferences,
        memory: memoryRef.current,
        eloRating: learningState.aiProfile.eloRating,
        getSession: () => sessionRef.current,
        events: {
          onConnectionReady: (connectMs) => {
            dispatch({ type: 'CONNECTION_READY', connectionEstablishMs: connectMs });
          },
          onPreflightChange: (status) => {
            dispatch({ type: 'SET_PREFLIGHT', status });
          },
          onResumptionHandle: (handle) => {
            dispatch({ type: 'SET_RESUMPTION_HANDLE', handle });
          },
          onDiagnosticsPatch: (patch) => {
            dispatch({ type: 'PATCH_DIAGNOSTICS', patch });
          },
          onReconnecting: () => {
            dispatch({ type: 'RECORD_RECONNECT' });
          },
          onSubtitle: (entry) => {
            if (entry.speaker === 'learner' && entry.isPartial) {
              dispatch({ type: 'APPLY_PEDAGOGY', activeCorrection: null });
            }
            dispatch({ type: 'APPEND_SUBTITLE', entry });
          },
          onUserTurnTranscript: (text, conf, turnId, revision) => {
            const action = { type: 'USER_TURN_STARTED', utteranceId: turnId } as const;
            const finalized = { type: 'SET_CHANNELS', patch: { userAudio: 'silent' } } as const;
            sessionRef.current = reduceTalkSessionState(reduceTalkSessionState(sessionRef.current, action), finalized);
            dispatch(action);
            dispatch(finalized);
            handleUserUtterance(text, conf, turnId, revision);
          },
          onAiAudioStarted: (responseId, firstAudioMs, endOfTurnToAudioMs) => {
            dispatch({ type: 'AI_AUDIO_STARTED', responseId, firstAudioMs, endOfTurnToAudioMs });
          },
          onAiAudioFinished: () => {
            dispatch({ type: 'AI_AUDIO_FINISHED' });
          },
          onBargeInDetected: (cancelMs) => {
            dispatch({
              type: 'BUMP_INTERRUPTION',
              kind: 'barge_in',
              cancelLatencyMs: cancelMs,
              cancelObsoleteBackend: true,
            });
          },
          onPedagogyResult: (actions, events, backendMs, tokensUsed) => {
            const activeCorrection = actions[0] ?? null;
            dispatch({
              type: 'APPLY_PEDAGOGY',
              activeCorrection,
              events,
              backendMs,
              tokensUsed,
            });
          },
          onError: (message, blocked) => {
            dispatch({
              type: 'PATCH_DIAGNOSTICS',
              patch: { lastProviderError: message },
            });
            dispatch({
              type: 'SET_ERROR',
              message: blocked ? 'Chưa kết nối được cuộc gọi.' : 'Mất kết nối. Vui lòng gọi lại.',
              connection: blocked ? 'blocked' : 'error',
            });
          },
        },
        teachingTopic: topicPractice ? TOPIC_TALK_PRACTICE : undefined,
        introducedCurriculum: learningState.completedLessonIds.includes('u1-l1')
          ? ['greetings', 'basic self-introductions', '은/는', '이에요/예요']
          : [],
        missionGuidance,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối cuộc gọi.';
      dispatch({
        type: 'PATCH_DIAGNOSTICS',
        patch: { lastProviderError: msg },
      });
      dispatch({
        type: 'SET_ERROR',
        message: 'Không thể kết nối cuộc gọi. Vui lòng thử lại.',
        connection: msg.includes('LIVE_VOICE_VALIDATION_BLOCKED') ? 'blocked' : 'error',
      });
      dispatch({ type: 'SET_CHANNELS', patch: { lifecycle: 'active' } });
    }
  };

  const handleToggleMute = () => {
    const audio = audioEngineRef.current;
    if (!audio) return;
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    transportRef.current?.setMuted(nextMuted);
    dispatch({
      type: 'SET_CHANNELS',
      patch: { microphone: nextMuted ? 'muted' : 'active' },
    });
  };

  const handleEndCall = async () => {
    const started = sessionRef.current.startedAt;
    await transportRef.current?.disconnect();
    transportRef.current = null;
    await audioEngineRef.current?.stopAll();
    audioEngineRef.current = null;

    dispatch({ type: 'END_CALL' });

    if (started) {
      const mins = Math.max(0, (Date.now() - started) / 60_000);
      const nextMem: TalkLearningMemory = {
        ...memoryRef.current,
        totalCompletedCalls: memoryRef.current.totalCompletedCalls + 1,
        totalTalkMinutes: Number((memoryRef.current.totalTalkMinutes + mins).toFixed(2)),
        preferredSpeechRate: sessionRef.current.preferences.speechRate,
        preferredCorrectionIntensity: sessionRef.current.preferences.correctionIntensity,
        updatedAt: Date.now(),
      };
      memoryRef.current = nextMem;
      setMemory(nextMem);
      saveTalkLearningMemory(nextMem);
    }
  };

  const handleReplayRecent = () => {
    const replayed = audioEngineRef.current?.replayRecentAudio() ?? false;
    if (!replayed) {
      setStatusNotice('Chưa có câu audio gần đây để phát lại.');
    }
  };

  const handleUpdateIntensity = (intensity: TalkCorrectionIntensity) => {
    dispatch({ type: 'UPDATE_PREFERENCES', patch: { correctionIntensity: intensity } });
    transportRef.current?.updatePreferences(
      { ...sessionRef.current.preferences, correctionIntensity: intensity },
      memoryRef.current,
      learningState.aiProfile.eloRating
    );
  };

  const handleRequestPronunciationCheck = async () => {
    setStatusNotice(null);
    const res = await requestTalkPronunciationAssessment(
      { gatewayUrl, gatewayToken },
      null,
      session.activeCorrection?.exampleKo || '안녕하세요'
    );
    setPronunciationResult(res);
  };

  const readOrbMetrics = (): TalkAudioRealtimeMetrics => {
    if (previewPlaying && previewAnalyserRef.current) {
      const analyser = previewAnalyserRef.current;
      analyser.getFloatTimeDomainData(previewTimeBufRef.current);
      analyser.getByteFrequencyData(previewFreqBufRef.current);
      const rms = Math.min(1, computeRms(previewTimeBufRef.current) * 4.5);
      const buf = previewFreqBufRef.current;
      const third = Math.max(1, Math.floor(buf.length / 3));
      const avg = (s: number, e: number) => {
        let sum = 0;
        for (let i = s; i < e; i++) sum += buf[i];
        return Math.min(1, sum / ((e - s) * 180));
      };
      return {
        micRms: 0,
        aiRms: rms,
        micBands: [0, 0, 0],
        aiBands: [avg(0, third), avg(third, third * 2), avg(third * 2, buf.length)],
        playbackActive: true,
      };
    }
    return audioEngineRef.current?.readAudioMetrics() ?? ZERO_METRICS;
  };

  const orbVisualState: TalkOrbVisualState = useMemo(() => {
    if (previewPlaying) return 'speaking';
    if (!isCallActive) return 'idle';
    if (session.microphone === 'muted') return 'muted';
    if (session.connection === 'connecting' || session.connection === 'reconnecting') {
      return 'connecting';
    }
    if (session.interruption === 'barge_in' && session.aiAudio === 'interrupted') {
      return 'interrupted';
    }
    if (session.userAudio === 'speaking' && session.aiAudio === 'speaking') {
      return 'simultaneous';
    }
    if (session.aiAudio === 'speaking') return 'speaking';
    if (session.backendReasoning === 'delegated') return 'thinking';
    if (session.microphone === 'active') return 'listening';
    return 'disconnected';
  }, [
    previewPlaying,
    isCallActive,
    session.microphone,
    session.connection,
    session.interruption,
    session.userAudio,
    session.aiAudio,
    session.backendReasoning,
  ]);

  const connectionLabel = (() => {
    if (session.connection === 'connected') return 'Đã kết nối';
    if (session.connection === 'connecting' || session.connection === 'reconnecting') return 'Kết nối';
    if (session.connection === 'blocked') return 'Chưa kết nối';
    if (session.connection === 'error') return 'Lỗi kết nối';
    if (health?.providers.geminiLive) return 'Sẵn sàng';
    return healthChecked ? 'Chưa sẵn sàng' : 'Kết nối';
  })();

  const percentiles = computeLatencyPercentiles(session.latency.endOfTurnSamplesMs);
  const liveAudioDiag = audioEngineRef.current?.getDiagnostics();
  const mergedDiag = {
    ...session.diagnostics,
    ...(liveAudioDiag ?? {}),
  };

  const geminiUnconfigured = healthChecked && !health?.providers.geminiLive;

  return (
    <View nativeID="seed-talk-screen" style={styles.root}>
      {/* Minimal Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Text style={styles.brandTitle}>seed. talk.</Text>
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>Gia sư AI</Text>
          </View>
        </View>

        <View style={styles.topStatusRow}>
          <View
            style={[
              styles.statusPill,
              session.connection === 'connected' && styles.statusPillConnected,
              (session.connection === 'blocked' || geminiUnconfigured) && styles.statusPillWarn,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                session.connection === 'connected' || health?.providers.geminiLive
                  ? styles.dotGreen
                  : session.connection === 'blocked' || geminiUnconfigured
                    ? styles.dotAmber
                    : styles.dotGray,
              ]}
            />
            <Text nativeID="seed-talk-connection-label" style={styles.statusText}>
              {connectionLabel}
            </Text>
          </View>

          {isCallActive && (
            <Text style={styles.timerText}>
              {formatCallDuration(session.startedAt, nowTick)}
            </Text>
          )}

          <Pressable
            nativeID="seed-talk-settings-btn"
            style={styles.iconBtn}
            onPress={() => setShowSettings((v) => !v)}
          >
            <Text style={styles.iconBtnText}>Cài đặt</Text>
          </Pressable>
        </View>
      </View>

      {topicPractice && <View style={styles.errorBanner}>
        <Text style={styles.errorBannerText}>Luyện 은/는. Giới thiệu một người, rồi nói một điểm khác về người đó.</Text>
        <Pressable accessibilityRole="button" onPress={onDismissTopicPractice}><Text>Bỏ qua</Text></Pressable>
      </View>}
      {curriculumCue && <View style={styles.noticeBanner}>
        <Text style={styles.noticeText}>{curriculumCue.objectiveVi}</Text>
        <Text style={styles.noticeText}>{curriculumCue.missionVi}</Text>
        {curriculumCue.introducedWords.length > 0 && <Text style={styles.noticeText}>{curriculumCue.introducedWords.join(' · ')}</Text>}
        <Pressable accessibilityRole="button" onPress={onDismissCurriculumCue}><Text>Bỏ qua</Text></Pressable>
      </View>}

      {/* Voice-First Main Stage */}
      <ScrollView
        style={styles.stageScroll}
        contentContainerStyle={[
          styles.stageContent,
          isCompact && styles.stageContentCompact,
          isCallActive && styles.stageContentActiveCall,
        ]}
      >
        {mission && <View style={{ gap: 8, width: '100%' }}>
          <MissionPlan key={mission.source.version} mission={mission} onClose={() => {
            setAllowedMissionVersion(null);
            onDismissMission?.();
          }} />
          <TactileButton label={allowedMissionVersion === mission.source.version
            ? 'Tắt chia sẻ bối cảnh nhiệm vụ'
            : 'Dùng bối cảnh nhiệm vụ cho cuộc gọi kế tiếp'}
            variant="outline" onPress={() => setAllowedMissionVersion((version) =>
              version === mission.source.version ? null : mission.source.version)} />
          {allowedMissionVersion === mission.source.version &&
            <Text style={styles.noticeText}>Khi bạn bắt đầu cuộc gọi, Talk sẽ gửi bối cảnh nhiệm vụ cho Gemini Live.</Text>}
        </View>}
        {onOpenSoundLab && !isCallActive &&
          <TactileButton label="Mở Sound Lab" variant="outline" onPress={onOpenSoundLab} />}
        {/* Status & Error Notices */}
        {session.lastError && (
          <View nativeID="seed-talk-error-banner" style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{session.lastError}</Text>
          </View>
        )}

        {statusNotice && (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeText}>{statusNotice}</Text>
          </View>
        )}

        {/* Central Fluid Voice Orb V3 */}
        <View style={styles.orbSection}>
          <TalkVoiceOrb
            visualState={orbVisualState}
            getMetrics={readOrbMetrics}
            size={isCompact ? 188 : 228}
            accentHex={activePersona.accentHex}
            glowHex={activePersona.glowHex}
            showLabel={isCallActive}
          />

          {/* Pre-Call Voice Selection & Primary Call CTA */}
          {!isCallActive ? (
            <View style={styles.preCallWrap}>
              {/* Voice Persona Carousel */}
              <View nativeID="seed-talk-voice-selector" style={styles.voiceSelectorRow}>
                <Pressable
                  nativeID="seed-talk-voice-prev"
                  style={styles.voiceArrowBtn}
                  onPress={() => handleCycleVoice(-1)}
                  accessibilityLabel="Giọng trước"
                >
                  <Text style={styles.voiceArrowText}>‹</Text>
                </Pressable>

                <View
                  style={styles.voiceDotsRow}
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Chọn giọng"
                >
                  {VOICE_ORDER.map((id) => {
                    const persona = TALK_VOICE_PERSONAS[id];
                    const active = id === activePersona.id;
                    return (
                      <Pressable
                        key={id}
                        nativeID={`seed-talk-voice-${id}`}
                        accessibilityRole="radio"
                        accessibilityLabel={persona.displayName}
                        accessibilityState={{ checked: active }}
                        aria-checked={active}
                        style={styles.voiceDotBtn}
                        onPress={() => {
                          stopVoicePreview();
                          setStatusNotice(null);
                          dispatch({ type: 'UPDATE_PREFERENCES', patch: { voicePersona: id } });
                        }}
                      >
                        <View style={[
                          styles.voiceDot,
                          active && { width: 22, backgroundColor: persona.accentHex },
                        ]} />
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  nativeID="seed-talk-voice-next"
                  style={styles.voiceArrowBtn}
                  onPress={() => handleCycleVoice(1)}
                  accessibilityLabel="Giọng tiếp theo"
                >
                  <Text style={styles.voiceArrowText}>›</Text>
                </Pressable>
              </View>

              {/* Preview & Start Call Actions */}
              <View style={styles.ctaRow}>
                <Pressable
                  nativeID="seed-talk-voice-preview"
                  style={({ pressed }) => [
                    styles.previewBtn,
                    pressed && styles.previewBtnPressed,
                  ]}
                  onPress={() => void handlePlayVoicePreview()}
                  disabled={previewBusy}
                >
                  <Text style={styles.previewBtnText}>
                    {previewBusy
                      ? 'Đang tải...'
                      : previewPlaying
                        ? 'Dừng nghe thử'
                        : 'Nghe thử giọng'}
                  </Text>
                </Pressable>

                <Pressable
                  nativeID="seed-talk-start-call"
                  style={({ pressed }) => [
                    styles.startCallBtn,
                    { backgroundColor: activePersona.accentHex },
                    pressed && styles.startCallBtnPressed,
                  ]}
                  onPress={() => void handleStartCall()}
                >
                  <Text style={styles.startCallText}>Bắt đầu cuộc gọi</Text>
                </Pressable>
              </View>

              <Text style={styles.heroFootnote}>
                Nói tiếng Việt, tiếng Hàn hoặc tiếng Anh tự nhiên. Có thể ngắt lời gia sư bất cứ lúc nào.
              </Text>
            </View>
          ) : (
            /* Immersive Active Call Metadata (Voice-First — No Chat Bubbles) */
            <View style={styles.activeCallMeta}>
              <Text style={styles.activePersonaTitle}>{activePersona.displayName}</Text>
              <View style={styles.liveTopicRow}>
                <Text style={styles.liveTopicChip}>
                  {session.preferences.zeroBeginnerMode ? 'Mới bắt đầu (0 → 1)' : 'Free Speech'}
                </Text>
                <Text style={styles.liveTopicChip}>
                  Sửa lỗi: {session.preferences.correctionIntensity}
                </Text>
                {session.preferences.speechRate === 'slow' && (
                  <Text style={styles.liveTopicChip}>Chậm hơn</Text>
                )}
                {session.transport === 'cascaded_turn_based_fallback' && (
                  <Text style={[styles.liveTopicChip, styles.liveTopicChipWarn]}>
                    Legacy Turn-Based
                  </Text>
                )}
              </View>
            </View>
          )}
        </View>

        {/* One-time local voice setup when the service is unconfigured */}
        {!isCallActive && geminiUnconfigured && (
          <View nativeID="seed-talk-provider-gate" style={styles.gateCard}>
            <Text style={styles.gateTitle}>Cần cấu hình kết nối</Text>
            <Text style={styles.gateBody}>
              {health
                ? 'Nhập khóa API thoại để bật cuộc gọi trực tiếp.'
                : 'Kiểm tra địa chỉ gateway trong Cài đặt.'}
            </Text>

            {health && (
              <View nativeID="seed-talk-gemini-setup" style={styles.setupForm}>
                <TextInput
                  nativeID="seed-talk-gemini-key-input"
                  value={geminiKeyInput}
                  onChangeText={setGeminiKeyInput}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Nhập khóa API thoại"
                  style={styles.input}
                />
                <Pressable
                  nativeID="seed-talk-gemini-key-save"
                  style={[styles.setupSaveBtn, geminiSetupBusy && styles.btnDisabled]}
                  onPress={() => void handleSaveLocalGeminiKey()}
                  disabled={geminiSetupBusy}
                >
                  <Text style={styles.setupSaveBtnText}>
                    {geminiSetupBusy ? 'Đang kiểm tra...' : 'Xác minh & Lưu cục bộ'}
                  </Text>
                </Pressable>
              </View>
            )}

            {geminiSetupMessage && (
              <Text nativeID="seed-talk-gemini-setup-msg" style={styles.setupResultText}>
                {geminiSetupMessage}
              </Text>
            )}

            {/* Explicit Opt-In Legacy Turn-Based Fallback ONLY when DeepSeek exists */}
            {health?.providers.deepseek && (
              <View style={styles.legacyOptInBox}>
                <Pressable
                  nativeID="seed-talk-legacy-fallback-toggle"
                  style={styles.legacyToggleRow}
                  onPress={() =>
                    dispatch({
                      type: 'SET_LEGACY_FALLBACK_OPT_IN',
                      enabled: !session.legacyFallbackOptIn,
                    })
                  }
                >
                  <View
                    style={[
                      styles.checkbox,
                      session.legacyFallbackOptIn && styles.checkboxChecked,
                    ]}
                  >
                    {session.legacyFallbackOptIn && <Text style={styles.checkboxMark}>✓</Text>}
                  </View>
                  <Text style={styles.legacyToggleText}>
                    Tạm dùng chế độ nói theo lượt
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* Optional Live Subtitles (Hidden by default; zero coupling to audio streaming) */}
        {session.preferences.showSubtitles && (
          <View nativeID="seed-talk-subtitles" style={styles.subtitleBox}>
            <View style={styles.subtitleHeaderRow}>
              <Text style={styles.subtitleHeader}>Phụ đề trực tiếp (tùy chọn)</Text>
              <Pressable
                onPress={() =>
                  dispatch({ type: 'UPDATE_PREFERENCES', patch: { showSubtitles: false } })
                }
              >
                <Text style={styles.correctionDismiss}>Ẩn</Text>
              </Pressable>
            </View>
            {session.subtitles.length === 0 ? (
              <Text style={styles.subtitleEmpty}>
                Phụ đề sẽ hiện nhẹ ở đây khi cuộc trò chuyện bắt đầu.
              </Text>
            ) : (
              session.subtitles.slice(-4).map((sub) => (
                <View key={sub.id} style={styles.subtitleRow}>
                  <Text style={styles.subtitleSpeaker}>
                    {sub.speaker === 'learner' ? 'Bạn' : activePersona.displayName}:
                  </Text>
                  <Text
                    style={[
                      styles.subtitleText,
                      sub.isPartial && styles.subtitleTextPartial,
                    ]}
                  >
                    {sub.rawText}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Single Minimal Non-Intrusive Active Correction Strip */}
        {session.activeCorrection && (
          <View nativeID="seed-talk-correction-strip" style={styles.correctionStrip}>
            <View style={styles.correctionHeader}>
              <Text style={styles.correctionTag}>
                {session.activeCorrection.isNaturalAlternativeOnly
                  ? 'Cách nói tự nhiên hơn'
                  : 'Gợi ý chỉnh nhanh'}
              </Text>
              <Pressable onPress={() => dispatch({ type: 'DISMISS_ACTIVE_CORRECTION' })}>
                <Text style={styles.correctionDismiss}>Ẩn</Text>
              </Pressable>
            </View>
            {session.activeCorrection.targetText ? (
              <Text style={styles.correctionDiff}>
                {session.activeCorrection.targetText}
                {session.activeCorrection.suggestedCorrection
                  ? `  →  ${session.activeCorrection.suggestedCorrection}`
                  : ''}
              </Text>
            ) : null}
            <Text style={styles.correctionExplain}>{session.activeCorrection.explanationVi}</Text>

            {correctionExpanded && session.activeCorrection.hintVi ? (
              <Text style={styles.correctionHint}>{session.activeCorrection.hintVi}</Text>
            ) : null}

            <View style={styles.correctionActions}>
              <Pressable
                style={styles.miniLinkBtn}
                onPress={() => setCorrectionExpanded((v) => !v)}
              >
                <Text style={styles.miniLinkText}>
                  {correctionExpanded ? 'Thu gọn' : 'Xem thêm'}
                </Text>
              </Pressable>
              <Pressable
                nativeID="seed-talk-open-wonder-btn"
                style={styles.miniBoardBtn}
                onPress={() => {
                  const payload = buildTalkToWonderBoardPayload({
                    action: session.activeCorrection ?? undefined,
                    sourceUtteranceId: session.lifecycleIds.userTurnId,
                  });
                  onOpenWonderBoard(payload);
                }}
              >
                <Text style={styles.miniBoardText}>Viết lên Wonder Board</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Settings & Developer Diagnostics Drawer */}
        {showSettings && (
          <View nativeID="seed-talk-settings-panel" style={styles.panelCard}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>Cài đặt SEED Talk & Quyền riêng tư</Text>
              <Pressable onPress={() => setShowSettings(false)}>
                <Text style={styles.correctionDismiss}>Đóng</Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>AI Gateway URL (chỉ lưu URL, không lưu API key)</Text>
            <View style={styles.rowGap}>
              <TextInput
                value={gatewayUrl}
                onChangeText={(txt) => {
                  setGatewayUrl(txt);
                  saveTalkGatewayUrl(txt);
                }}
                placeholder="http://127.0.0.1:8787"
                style={styles.input}
              />
              <Pressable style={styles.secondaryBtn} onPress={() => void runLivePreflight()}>
                <Text style={styles.secondaryBtnText}>Preflight</Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Gateway Bearer Token (tùy chọn, chỉ giữ trong RAM)</Text>
            <TextInput
              value={gatewayToken}
              onChangeText={setGatewayToken}
              secureTextEntry
              placeholder="Để trống nếu local dev không bật token"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Mức độ sửa lỗi</Text>
            <View style={styles.chipRow}>
              {(['gentle', 'natural', 'intensive'] as const).map((level) => (
                <Pressable
                  key={level}
                  style={[
                    styles.choiceChip,
                    session.preferences.correctionIntensity === level && styles.choiceChipActive,
                  ]}
                  onPress={() => handleUpdateIntensity(level)}
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      session.preferences.correctionIntensity === level && styles.choiceChipTextActive,
                    ]}
                  >
                    {level === 'gentle' ? 'Nhẹ nhàng' : level === 'intensive' ? 'Kỹ lưỡng' : 'Tự nhiên'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Ngôn ngữ hỗ trợ giải thích</Text>
            <View style={styles.chipRow}>
              {([
                ['auto', 'Tự động'],
                ['vi', 'Tiếng Việt'],
                ['en', 'English'],
                ['ko', 'Tiếng Hàn'],
              ] as const).map(([lang, label]) => (
                <Pressable
                  key={lang}
                  style={[
                    styles.choiceChip,
                    session.preferences.supportLanguage === lang && styles.choiceChipActive,
                  ]}
                  onPress={() =>
                    dispatch({ type: 'UPDATE_PREFERENCES', patch: { supportLanguage: lang } })
                  }
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      session.preferences.supportLanguage === lang && styles.choiceChipTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.chipRow}>
              <Pressable
                style={[
                  styles.choiceChip,
                  session.preferences.zeroBeginnerMode && styles.choiceChipActive,
                ]}
                onPress={() =>
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: { zeroBeginnerMode: !session.preferences.zeroBeginnerMode },
                  })
                }
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    session.preferences.zeroBeginnerMode && styles.choiceChipTextActive,
                  ]}
                >
                  Mới bắt đầu 0→1 ({session.preferences.zeroBeginnerMode ? 'Bật' : 'Tắt'})
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.choiceChip,
                  session.preferences.speechRate === 'slow' && styles.choiceChipActive,
                ]}
                onPress={() =>
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: {
                      speechRate: session.preferences.speechRate === 'slow' ? 'normal' : 'slow',
                    },
                  })
                }
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    session.preferences.speechRate === 'slow' && styles.choiceChipTextActive,
                  ]}
                >
                  Nói chậm ({session.preferences.speechRate === 'slow' ? 'Bật' : 'Tắt'})
                </Text>
              </Pressable>
            </View>

            {/* Acoustic Pronunciation Gate Check */}
            <View style={styles.subBox}>
              <Text style={styles.subBoxTitle}>Đánh giá phát âm ko-KR (Azure Acoustic Gate)</Text>
              <Text style={styles.subBoxText}>
                Trạng thái:{' '}
                {health?.providers.azurePronunciation
                  ? 'Sẵn sàng (Azure Speech ko-KR)'
                  : 'ACOUSTIC_EVIDENCE_UNAVAILABLE (không tự bịa điểm phát âm từ text)'}
              </Text>
              <Pressable style={styles.secondaryBtn} onPress={() => void handleRequestPronunciationCheck()}>
                <Text style={styles.secondaryBtnText}>Kiểm tra khả năng đánh giá phát âm</Text>
              </Pressable>
              {pronunciationResult && (
                <Text style={styles.subBoxText}>
                  {pronunciationResult.status === 'VERIFIED_ACOUSTIC'
                    ? `Accuracy ${pronunciationResult.accuracyScore}%`
                    : `${pronunciationResult.status}: ${pronunciationResult.reason}`}
                </Text>
              )}
            </View>

            {/* Learning Memory */}
            <View style={styles.subBox}>
              <Text style={styles.subBoxTitle}>Trí nhớ học tập cục bộ</Text>
              <Text style={styles.subBoxText}>
                Cuộc gọi hoàn tất: {memory.totalCompletedCalls} • Điểm yếu đã xác minh:{' '}
                {Object.keys(memory.recurringDifficulties).length} • Mic init:{' '}
                {session.latency.micInitMs ?? '--'}ms • EOT p50/p95:{' '}
                {percentiles.p50Ms ?? '--'}/{percentiles.p95Ms ?? '--'}ms
              </Text>
              <TactileButton
                label="Xoá bộ nhớ hội thoại cục bộ"
                variant="outline"
                onPress={() => setMemory(clearTalkLearningMemory())}
              />
            </View>

            {/* Collapsible Developer Diagnostics (Section 78) */}
            <View style={styles.subBox}>
              <Pressable
                nativeID="seed-talk-diagnostics-toggle"
                style={styles.panelHeaderRow}
                onPress={() => setShowDiagnostics((v) => !v)}
              >
                <Text style={styles.subBoxTitle}>Developer Diagnostics (Runtime Truth)</Text>
                <Text style={styles.miniLinkText}>{showDiagnostics ? 'Ẩn' : 'Mở'}</Text>
              </Pressable>

              {showDiagnostics && (
                <View nativeID="seed-talk-diagnostics-panel" style={styles.diagGrid}>
                  <Text style={styles.diagLine}>
                    transport: {mergedDiag.transportType} | preflight: {session.preflightStatus}
                  </Text>
                  <Text style={styles.diagLine}>
                    Runtime • {session.connection} • mic {session.microphone} • playback {session.playback} • {session.lifecycle}
                  </Text>
                  <Text style={styles.diagLine}>
                    PCM gửi/bỏ {mergedDiag.pcmFramesSent ?? 0}/{mergedDiag.pcmFramesDropped ?? 0}
                    {' | '}Lượt người học/provider {mergedDiag.distinctFinalUserTurns ?? 0}/{mergedDiag.providerTurnsCompleted ?? 0}
                  </Text>
                  <Text style={styles.diagLine}>
                    Setup/first PCM {session.latency.connectionEstablishMs ?? '--'}/{session.latency.firstAiAudioMs ?? '--'} ms
                    {' | '}EOT n={session.latency.endOfTurnSamplesMs.length} p50/p95 {percentiles.p50Ms ?? '--'}/{percentiles.p95Ms ?? '--'} ms
                  </Text>
                  <Text style={styles.diagLine}>
                    connGen: {mergedDiag.connectionGeneration} | reconnects: {mergedDiag.reconnectCount} | resumption:{' '}
                    {session.sessionResumptionHandle ? 'active' : 'none'}
                  </Text>
                  <Text style={styles.diagLine}>
                    rates(Hz): mic={mergedDiag.micSampleRate ?? '--'} | out={mergedDiag.outboundPcmSampleRate} | in=
                    {mergedDiag.inboundPcmSampleRate}
                  </Text>
                  <Text style={styles.diagLine}>
                    bytes: out={mergedDiag.outboundAudioBytes} | in={mergedDiag.inboundAudioBytes} | chunks rx/play=
                    {mergedDiag.audioChunksReceived}/{mergedDiag.audioChunksPlayed}
                  </Text>
                  <Text style={styles.diagLine}>
                    queueMs={mergedDiag.playbackQueueMs} | underruns={mergedDiag.bufferUnderruns} | interrupts=
                    {mergedDiag.interruptEvents} | staleDiscarded={mergedDiag.staleChunksDiscarded}
                  </Text>
                  <Text style={styles.diagLine}>
                    transcripts(in/out): {String(mergedDiag.inputTranscriptionSeen)}/
                    {String(mergedDiag.outputTranscriptionSeen)} | tool/backend: {mergedDiag.providerToolRequests ?? '--'}/{mergedDiag.deepSeekTaskCount}
                  </Text>
                  <Text style={styles.diagLine}>
                    Ngắt playback {session.latency.lastInterruptionCancelMs ?? '--'} ms
                    {' | '}Delegation {session.latency.lastBackendDelegationMs ?? '--'} ms
                  </Text>
                  {mergedDiag.usageMetadata && (
                    <Text style={styles.diagLine}>
                      tokens: prompt={mergedDiag.usageMetadata.promptTokenCount ?? 0} | resp=
                      {mergedDiag.usageMetadata.responseTokenCount ?? 0} | total=
                      {mergedDiag.usageMetadata.totalTokenCount ?? 0}
                    </Text>
                  )}
                  <Text style={styles.diagLine}>
                    Lỗi gần nhất: {mergedDiag.lastProviderError ? 'Có lỗi kết nối' : 'Không có'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Quick Assist Sheet (On-Demand during call) */}
        {showAssistSheet && (
          <View nativeID="seed-talk-assist-sheet" style={styles.panelCard}>
            <View style={styles.panelHeaderRow}>
              <Text style={styles.panelTitle}>Hỗ trợ nhanh trong cuộc gọi</Text>
              <Pressable onPress={() => setShowAssistSheet(false)}>
                <Text style={styles.correctionDismiss}>Đóng</Text>
              </Pressable>
            </View>
            <View style={styles.chipRow}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: {
                      speechRate: session.preferences.speechRate === 'slow' ? 'normal' : 'slow',
                    },
                  });
                  setShowAssistSheet(false);
                }}
              >
                <Text style={styles.secondaryBtnText}>
                  {session.preferences.speechRate === 'slow' ? 'Trở lại tốc độ thường' : 'Nói chậm hơn'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  dispatch({
                    type: 'UPDATE_PREFERENCES',
                    patch: { zeroBeginnerMode: !session.preferences.zeroBeginnerMode },
                  });
                  setShowAssistSheet(false);
                }}
              >
                <Text style={styles.secondaryBtnText}>
                  {session.preferences.zeroBeginnerMode ? 'Tắt chế độ 0→1' : 'Bật chế độ 0→1'}
                </Text>
              </Pressable>

              <Pressable
                nativeID="seed-talk-assist-wonder-btn"
                style={styles.miniBoardBtn}
                onPress={() => {
                  const payload = buildTalkToWonderBoardPayload({
                    action: session.activeCorrection ?? undefined,
                    referent: session.referents[session.referents.length - 1],
                    sourceUtteranceId: session.lifecycleIds.userTurnId,
                  });
                  setShowAssistSheet(false);
                  onOpenWonderBoard(payload);
                }}
              >
                <Text style={styles.miniBoardText}>Mở Wonder Board</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Voice-First Bottom Control Dock (Active Call Only) */}
      {isCallActive && (
        <View nativeID="seed-talk-controls-dock" style={styles.controlsDock}>
          <Pressable
            nativeID="seed-talk-mute-btn"
            style={[
              styles.dockBtn,
              session.microphone === 'muted' && styles.dockBtnMuted,
            ]}
            onPress={handleToggleMute}
          >
            <Text
              style={[
                styles.dockBtnText,
                session.microphone === 'muted' && styles.dockBtnTextActive,
              ]}
            >
              {session.microphone === 'muted' ? 'Mở mic' : 'Tắt mic'}
            </Text>
          </Pressable>

          <Pressable
            nativeID="seed-talk-subtitles-btn"
            style={[
              styles.dockBtn,
              session.preferences.showSubtitles && styles.dockBtnActive,
            ]}
            onPress={() =>
              dispatch({
                type: 'UPDATE_PREFERENCES',
                patch: { showSubtitles: !session.preferences.showSubtitles },
              })
            }
          >
            <Text
              style={[
                styles.dockBtnText,
                session.preferences.showSubtitles && styles.dockBtnTextActive,
              ]}
            >
              Phụ đề
            </Text>
          </Pressable>

          <Pressable
            nativeID="seed-talk-replay-btn"
            style={styles.dockBtn}
            onPress={handleReplayRecent}
          >
            <Text style={styles.dockBtnText}>Nhắc lại</Text>
          </Pressable>

          <Pressable
            nativeID="seed-talk-assist-btn"
            style={[styles.dockBtn, showAssistSheet && styles.dockBtnActive]}
            onPress={() => setShowAssistSheet((v) => !v)}
          >
            <Text style={[styles.dockBtnText, showAssistSheet && styles.dockBtnTextActive]}>
              Bảng / Hỗ trợ
            </Text>
          </Pressable>

          <Pressable
            nativeID="seed-talk-end-call"
            style={styles.endCallBtn}
            onPress={() => void handleEndCall()}
          >
            <Text style={styles.endCallText}>Kết thúc</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F7F3EC',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E7DFD3',
    backgroundColor: '#FBF8F3',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2F261F',
    letterSpacing: -0.3,
  },
  aiBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#E9F2EC',
  },
  aiBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#2F6441',
  },
  topStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EFE9DE',
  },
  statusPillConnected: {
    backgroundColor: '#E4F1E8',
  },
  statusPillWarn: {
    backgroundColor: '#F8ECD9',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotGreen: { backgroundColor: '#2E7D4B' },
  dotAmber: { backgroundColor: '#C5832B' },
  dotGray: { backgroundColor: '#9C9084' },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#463A31',
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3B2F27',
    fontVariant: ['tabular-nums'],
  },
  iconBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D9CFC0',
    backgroundColor: '#FFFFFF',
  },
  iconBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#4E4137',
  },
  stageScroll: {
    flex: 1,
  },
  stageContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 36,
    gap: 18,
    maxWidth: 740,
    width: '100%',
    alignSelf: 'center',
  },
  stageContentCompact: {
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 14,
  },
  stageContentActiveCall: {
    justifyContent: 'center',
    paddingTop: 30,
  },
  orbSection: {
    alignItems: 'center',
    width: '100%',
    gap: 14,
    paddingVertical: 6,
  },
  preCallWrap: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 460,
    gap: 14,
  },
  voiceSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  voiceArrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DDD3C4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceArrowText: {
    fontSize: 22,
    fontWeight: '500',
    color: '#4A3D34',
    lineHeight: 24,
  },
  voiceDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  voiceDotBtn: {
    width: 30,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D6CBB9',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  previewBtn: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CFC4B4',
    backgroundColor: '#FFFFFF',
  },
  previewBtnPressed: {
    opacity: 0.85,
  },
  previewBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3F332B',
  },
  startCallBtn: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 999,
    shadowColor: '#1E3A28',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  startCallBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  startCallText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFDF9',
  },
  heroFootnote: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#7A6B5E',
    textAlign: 'center',
    maxWidth: 390,
  },
  activeCallMeta: {
    alignItems: 'center',
    gap: 8,
  },
  activePersonaTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2B221B',
  },
  liveTopicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  liveTopicChip: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4F4237',
    backgroundColor: '#EFE9DE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveTopicChipWarn: {
    backgroundColor: '#F8ECD9',
    color: '#8A5218',
  },
  gateCard: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5CFAF',
    backgroundColor: '#FDF6EA',
    padding: 16,
    gap: 10,
  },
  gateTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#3A2818',
  },
  gateBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5C4532',
  },
  setupForm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  setupSaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#2E6B47',
  },
  setupSaveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  setupResultText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#433428',
  },
  legacyOptInBox: {
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EBDBC2',
  },
  legacyToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#9E856B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#8D5216',
    borderColor: '#8D5216',
  },
  checkboxMark: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  legacyToggleText: {
    flex: 1,
    fontSize: 12.5,
    color: '#6A513B',
  },
  errorBanner: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5B9B3',
    backgroundColor: '#FDF0EE',
    padding: 12,
  },
  errorBannerText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#842E24',
    fontWeight: '500',
  },
  noticeBanner: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 12,
    backgroundColor: '#EFE9DE',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  noticeText: {
    fontSize: 13,
    color: '#4B3E34',
    textAlign: 'center',
  },
  subtitleBox: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3DACB',
    backgroundColor: 'rgba(255, 253, 249, 0.92)',
    padding: 14,
    gap: 8,
  },
  subtitleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subtitleHeader: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#766658',
    textTransform: 'uppercase',
  },
  subtitleEmpty: {
    fontSize: 13,
    color: '#86786B',
    fontStyle: 'italic',
  },
  subtitleRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
  },
  subtitleSpeaker: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3B2F27',
  },
  subtitleText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#3E322A',
  },
  subtitleTextPartial: {
    color: '#7F7064',
    fontStyle: 'italic',
  },
  correctionStrip: {
    width: '100%',
    maxWidth: 560,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5E4D9',
    backgroundColor: '#F3F9F5',
    padding: 14,
    gap: 6,
  },
  correctionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  correctionTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2B6240',
  },
  correctionDismiss: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7A6C60',
  },
  correctionDiff: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#233B2C',
  },
  correctionExplain: {
    fontSize: 13,
    lineHeight: 19,
    color: '#3A4D40',
  },
  correctionHint: {
    fontSize: 12.5,
    color: '#54695B',
    fontStyle: 'italic',
  },
  correctionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  miniLinkBtn: {
    paddingVertical: 4,
  },
  miniLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#3B6D4E',
  },
  miniBoardBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#2E6B47',
  },
  miniBoardText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  panelCard: {
    width: '100%',
    maxWidth: 580,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1D7C8',
    backgroundColor: '#FFFDF9',
    padding: 16,
    gap: 10,
  },
  panelHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2F261F',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#66584D',
    marginTop: 2,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 200,
    borderWidth: 1,
    borderColor: '#D8CEBF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
    fontSize: 13,
    color: '#2F261F',
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D4C9B8',
    backgroundColor: '#F5EFE5',
  },
  secondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#463A31',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8CEBF',
    backgroundColor: '#FAF6F0',
  },
  choiceChipActive: {
    borderColor: '#2E6B47',
    backgroundColor: '#E5F2E9',
  },
  choiceChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#5B4D42',
  },
  choiceChipTextActive: {
    color: '#205536',
  },
  subBox: {
    borderRadius: 12,
    backgroundColor: '#F7F2EA',
    padding: 12,
    gap: 8,
  },
  subBoxTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3B2F27',
  },
  subBoxText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#5C4D42',
  },
  diagGrid: {
    gap: 4,
    paddingTop: 4,
  },
  diagLine: {
    fontSize: 11.5,
    color: '#4A3F37',
    fontFamily: Platform.OS === 'web' ? 'monospace' : undefined,
  },
  controlsDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E7DFD3',
    backgroundColor: '#FBF8F3',
  },
  dockBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D6CBB9',
    backgroundColor: '#FFFFFF',
  },
  dockBtnActive: {
    borderColor: '#2E6B47',
    backgroundColor: '#E6F2EA',
  },
  dockBtnMuted: {
    borderColor: '#B8722B',
    backgroundColor: '#FBF0E1',
  },
  dockBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#3B2F27',
  },
  dockBtnTextActive: {
    color: '#205536',
  },
  endCallBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#B93E32',
  },
  endCallText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
