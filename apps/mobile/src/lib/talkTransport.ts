import type {
  TalkDiagnosticsSnapshot,
  TalkLearnerPreferences,
  TalkLearningEvent,
  TalkLearningMemory,
  TalkPedagogicalAction,
  TalkPreflightStatus,
  TalkPronunciationResult,
  TalkProviderHealth,
  TalkProviderId,
  TalkSessionState,
  TalkSubtitleEntry,
  TalkTransportMode,
} from '@seed/schema';
import {
  TALK_VOICE_PERSONAS,
  buildDeepSeekPedagogicalPrompt,
  buildDelegationPayload,
  buildSeedTalkVoicePrompt,
  makeTalkId,
  approveTalkToolActions,
  createTalkTranscriptTracker,
  type TalkTranscription,
} from '@seed/learning-engine';
import { TalkAudioEngine, encodeWavFromPcm16 } from './talkAudioEngine';

export interface TalkGatewayClientConfig {
  gatewayUrl: string;
  gatewayToken: string;
}

export function resolveTalkGatewayEndpoint(gatewayUrl: string, route: string): string {
  const clean = gatewayUrl.trim().replace(/\/+$/, '');
  if (clean) return `${clean}${route}`;
  const gLoc = (globalThis as unknown as { location?: { origin?: string } }).location;
  if (gLoc?.origin && /^https?:/i.test(gLoc.origin)) {
    return route;
  }
  return '';
}

function authHeaders(gatewayToken: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (gatewayToken.trim()) {
    headers.Authorization = `Bearer ${gatewayToken.trim()}`;
  }
  return headers;
}

export async function fetchTalkGatewayHealth(
  config: TalkGatewayClientConfig
): Promise<TalkProviderHealth | null> {
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/health');
  if (!url || typeof fetch !== 'function') return null;

  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), 3500) : null;
  try {
    const headers: Record<string, string> = {};
    if (config.gatewayToken.trim()) {
      headers.Authorization = `Bearer ${config.gatewayToken.trim()}`;
    }
    const resp = await fetch(url, { method: 'GET', headers, signal: ac?.signal });
    const ct = resp.headers?.get?.('content-type') || '';
    if (!resp.ok || !ct.includes('application/json')) return null;
    const raw = (await resp.json()) as Partial<TalkProviderHealth>;
    if (!raw || typeof raw.ok !== 'boolean' || !raw.providers) return null;
    return {
      ok: raw.ok,
      providers: {
        openaiLive: Boolean(raw.providers.openaiLive),
        geminiLive: Boolean(raw.providers.geminiLive),
        deepseek: Boolean(raw.providers.deepseek),
        azurePronunciation: Boolean(raw.providers.azurePronunciation),
      },
      geminiLiveModel: raw.geminiLiveModel ?? 'gemini-3.8-live',
      deepseekModel: raw.deepseekModel ?? 'deepseek-flash',
      nativeLiveReady: Boolean(raw.nativeLiveReady ?? raw.providers.geminiLive),
      legacyCascadedAvailable: Boolean(raw.legacyCascadedAvailable ?? raw.providers.deepseek),
      preflightStatus: raw.preflightStatus ?? (raw.providers.geminiLive ? 'CONFIGURED' : 'UNCONFIGURED'),
      recommendedArchitecture: raw.recommendedArchitecture ?? 'unconfigured',
      authRequired: Boolean(raw.authRequired),
      sessionLimits: raw.sessionLimits,
    };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchTalkPreflight(
  config: TalkGatewayClientConfig
): Promise<{
  ok: boolean;
  preflightStatus: TalkPreflightStatus;
  model: string;
  message: string;
}> {
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/preflight');
  if (!url || typeof fetch !== 'function') {
    return {
      ok: false,
      preflightStatus: 'UNCONFIGURED',
      model: 'gemini-3.8-live',
      message: 'Gateway URL chưa sẵn sàng.',
    };
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config.gatewayToken),
      body: '{}',
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      preflightStatus?: TalkPreflightStatus;
      model?: string;
      message?: string;
    };
    return {
      ok: Boolean(data.ok),
      preflightStatus: data.preflightStatus ?? (resp.ok ? 'MODEL_AVAILABLE' : 'UNCONFIGURED'),
      model: data.model ?? 'gemini-3.8-live',
      message: data.message ?? '',
    };
  } catch {
    return {
      ok: false,
      preflightStatus: 'UNCONFIGURED',
      model: 'gemini-3.8-live',
      message: 'Không kết nối được tới gateway /api/talk/preflight.',
    };
  }
}

/**
 * Submits GEMINI_API_KEY once to localhost-only backend endpoint which validates & writes to gitignored .env.local.
 * Key is NEVER stored in browser localStorage.
 */
export async function configureLocalGeminiKey(
  config: TalkGatewayClientConfig,
  geminiApiKey: string
): Promise<{
  ok: boolean;
  preflightStatus: TalkPreflightStatus;
  message: string;
  health?: TalkProviderHealth;
}> {
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/configure-local');
  if (!url || typeof fetch !== 'function') {
    return {
      ok: false,
      preflightStatus: 'UNCONFIGURED',
      message: 'Gateway cục bộ chưa khả dụng.',
    };
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config.gatewayToken),
      body: JSON.stringify({
        geminiApiKey: geminiApiKey.trim(),
        geminiLiveModel: 'gemini-3.8-live',
      }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      preflightStatus?: TalkPreflightStatus;
      message?: string;
      health?: TalkProviderHealth;
    };
    return {
      ok: Boolean(data.ok),
      preflightStatus: data.preflightStatus ?? (resp.ok ? 'MODEL_AVAILABLE' : 'AUTHENTICATION_FAILED'),
      message: data.message ?? (resp.ok ? 'Đã xác minh và lưu GEMINI_API_KEY phía server.' : 'Không thể xác minh key.'),
      health: data.health,
    };
  } catch {
    return {
      ok: false,
      preflightStatus: 'UNCONFIGURED',
      message: 'Không thể gửi cấu hình tới gateway cục bộ (127.0.0.1:8787).',
    };
  }
}

export async function fetchVoicePreviewAudio(
  config: TalkGatewayClientConfig,
  voiceName: 'Aoede' | 'Kore' | 'Puck'
): Promise<{ ok: true; audioBuffer: ArrayBuffer } | { ok: false; message: string }> {
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/voice-preview');
  if (!url) {
    return { ok: false, message: 'Chưa có địa chỉ gateway để nghe thử giọng.' };
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config.gatewayToken),
      body: JSON.stringify({ voiceName }),
    });
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { message?: string; error?: string };
      return {
        ok: false,
        message:
          err.message ||
          (err.error === 'VOICE_PREVIEW_REQUIRES_GEMINI_KEY'
            ? 'Cần nhập GEMINI_API_KEY để nghe thử giọng thật của Gemini Live.'
            : `Không thể tải giọng mẫu (${resp.status}).`),
      };
    }
    const audioBuffer = await resp.arrayBuffer();
    return { ok: true, audioBuffer };
  } catch {
    return { ok: false, message: 'Lỗi kết nối khi tải giọng mẫu.' };
  }
}

export async function requestTalkPedagogyDelegation(
  config: TalkGatewayClientConfig,
  session: TalkSessionState,
  utterance: string
): Promise<{
  spokenReply?: string;
  actions: TalkPedagogicalAction[];
  detectedTopic?: string;
  backendMs: number;
  tokensUsed: number;
} | null> {
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/pedagogy');
  if (!url) return null;
  const t0 = performance.now();
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config.gatewayToken),
      body: JSON.stringify({
        ...buildDelegationPayload(session, utterance),
        systemPromptVersion: buildDeepSeekPedagogicalPrompt().slice(0, 64),
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      spokenReply?: string;
      actions?: TalkPedagogicalAction[];
      detectedTopic?: string;
      usage?: { total_tokens?: number };
    };
    return {
      spokenReply: typeof data.spokenReply === 'string' ? data.spokenReply : undefined,
      actions: Array.isArray(data.actions) ? data.actions : [],
      detectedTopic: data.detectedTopic,
      backendMs: Math.round(performance.now() - t0),
      tokensUsed: Number(data.usage?.total_tokens ?? 0),
    };
  } catch {
    return null;
  }
}

export async function requestTalkPronunciationAssessment(
  config: TalkGatewayClientConfig,
  wavBytes: Uint8Array | null,
  referenceText: string
): Promise<TalkPronunciationResult> {
  if (!wavBytes || wavBytes.length <= 44 ||
      String.fromCharCode(...wavBytes.subarray(0, 4)) !== 'RIFF' ||
      String.fromCharCode(...wavBytes.subarray(8, 12)) !== 'WAVE') {
    return { status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE', provider: 'none',
      reason: 'Chưa có bản ghi dành riêng cho bài đánh giá phát âm.' };
  }
  const url = resolveTalkGatewayEndpoint(config.gatewayUrl, '/api/talk/pronunciation');
  if (!url) {
    return {
      status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE',
      provider: 'none',
      reason: 'Không có endpoint /api/talk/pronunciation đang hoạt động.',
    };
  }
  let binary = '';
  for (let i = 0; i < wavBytes.length; i++) {
    binary += String.fromCharCode(wavBytes[i]);
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(config.gatewayToken),
      body: JSON.stringify({
        audioBase64: btoa(binary),
        referenceText,
      }),
    });
    const data = (await resp.json()) as TalkPronunciationResult;
    return data;
  } catch {
    return {
      status: 'ACOUSTIC_EVIDENCE_UNAVAILABLE',
      provider: 'none',
      reason: 'Không thể kết nối tới dịch vụ đánh giá phát âm Azure ko-KR.',
    };
  }
}

// ---------------------------------------------------------------------------
// Transport Interface & Latency Percentile Tracker
// ---------------------------------------------------------------------------

export interface TalkTransportEvents {
  onConnectionReady: (connectMs: number) => void;
  onPreflightChange?: (status: TalkPreflightStatus) => void;
  onResumptionHandle?: (handle: string) => void;
  onDiagnosticsPatch?: (patch: Partial<TalkDiagnosticsSnapshot>) => void;
  onReconnecting?: () => void;
  onSubtitle: (entry: TalkSubtitleEntry) => void;
  onUserTurnTranscript: (text: string, confidence: number | null, turnId: string, revision: number) => void;
  onAiAudioStarted: (responseId?: string, firstAudioMs?: number, endOfTurnToAudioMs?: number) => void;
  onAiAudioFinished: () => void;
  onBargeInDetected: (cancelMs: number) => void;
  onPedagogyResult: (actions: TalkPedagogicalAction[], events: TalkLearningEvent[], backendMs: number, tokensUsed: number) => void;
  onError: (message: string, blocked?: boolean) => void;
}

export interface LiveTalkTransport {
  readonly provider: TalkProviderId;
  readonly transportMode: TalkTransportMode;
  connect(params: {
    audio: TalkAudioEngine;
    preferences: TalkLearnerPreferences;
    memory: TalkLearningMemory;
    eloRating: number;
    getSession: () => TalkSessionState;
    teachingTopic?: string;
    introducedCurriculum?: readonly string[];
    missionGuidance?: string;
    events: TalkTransportEvents;
  }): Promise<void>;
  updatePreferences(preferences: TalkLearnerPreferences, memory: TalkLearningMemory, eloRating: number): void;
  setMuted(muted: boolean): void;
  cancelResponse(): void;
  disconnect(): Promise<void>;
}

export function computeLatencyPercentiles(samplesMs: number[]): {
  p50Ms: number | null;
  p95Ms: number | null;
} {
  if (samplesMs.length === 0) return { p50Ms: null, p95Ms: null };
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const p50Idx = Math.floor(0.5 * (sorted.length - 1));
  const p95Idx = Math.floor(0.95 * (sorted.length - 1));
  return {
    p50Ms: Math.round(sorted[p50Idx]),
    p95Ms: Math.round(sorted[p95Idx]),
  };
}

// ---------------------------------------------------------------------------
// Gemini 3.8 Live Native Audio WebSocket Transport (Primary Architecture A)
// ---------------------------------------------------------------------------

type GeminiInputTranscription = TalkTranscription & { startOffset?: string; endOffset?: string };

function audioOffsetNs(value: string | undefined): number | undefined {
  const match = typeof value === 'string' ? /^(\d+)(?:\.(\d{1,9}))?s$/.exec(value) : null;
  if (!match) return undefined;
  const offset = Number(match[1]) * 1e9 + Number((match[2] ?? '').padEnd(9, '0'));
  return Number.isSafeInteger(offset) ? offset : undefined;
}

export class GeminiLiveTalkTransport implements LiveTalkTransport {
  readonly provider: TalkProviderId = 'gemini_live';
  readonly transportMode: TalkTransportMode = 'full_duplex_websocket';
  private ws: WebSocket | null = null;
  private config: TalkGatewayClientConfig;
  private generationId = 1;
  private transcript = createTalkTranscriptTracker(() => makeTalkId('turn'));
  private setupComplete = false;
  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private resumptionHandle: string | null = null;
  private interruptCount = 0;
  private deepSeekTasks = 0;
  private providerToolRequests = 0;
  private inputAudioVerified = false;
  private outputAudioVerified = false;
  private lastParams: Parameters<LiveTalkTransport['connect']>[0] | null = null;
  private connectionAttempt = 0;
  private sentAudioOnConnection = false;
  private pcmFramesSent = 0;
  private pcmFramesDropped = 0;
  private providerTurnsCompleted = 0;
  private finalUserTurns = new Set<string>();

  constructor(config: TalkGatewayClientConfig) {
    this.config = config;
  }

  async connect(params: Parameters<LiveTalkTransport['connect']>[0]): Promise<void> {
    this.manualDisconnect = false;
    this.transcript.reset();
    this.lastParams = params;
    this.resumptionHandle = params.getSession().sessionResumptionHandle;
    await this.openSocket(params);
  }

  private async openSocket(params: Parameters<LiveTalkTransport['connect']>[0]): Promise<void> {
    const t0 = performance.now();
    const attempt = ++this.connectionAttempt;
    let inputEndedAt: number | undefined;
    let firstNativeAudioSeen = false;
    this.setupComplete = false;
    const url = resolveTalkGatewayEndpoint(this.config.gatewayUrl, '/api/talk/session');
    if (!url) {
      throw new Error('LIVE_VOICE_VALIDATION_BLOCKED: Gateway URL is missing.');
    }

    const tokenResp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(this.config.gatewayToken),
      body: JSON.stringify({ provider: 'gemini_live' }),
    });
    if (!tokenResp.ok) {
      const errBody = (await tokenResp.json().catch(() => ({}))) as { error?: string; message?: string };
      throw new Error(errBody.error || errBody.message || `Gemini Live ephemeral token failed (${tokenResp.status})`);
    }

    const tokenData = (await tokenResp.json()) as {
      tokenName: string;
      model: string;
      wsEndpoint: string;
    };
    if (this.manualDisconnect || attempt !== this.connectionAttempt) return;
    if (!tokenData.tokenName) {
      throw new Error('Gateway did not return Gemini ephemeral tokenName.');
    }

    const persona = TALK_VOICE_PERSONAS[params.preferences.voicePersona] ?? TALK_VOICE_PERSONAS.yuna;
    const wsUrl = `${tokenData.wsEndpoint}?access_token=${encodeURIComponent(tokenData.tokenName)}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;
    this.sentAudioOnConnection = false;
    this.transcript.reset(Boolean(this.resumptionHandle));

    const currentConnGen = params.getSession().diagnostics.connectionGeneration + 1;
    params.events.onDiagnosticsPatch?.({
      activeProvider: 'gemini_live',
      actualModelId: tokenData.model || 'gemini-3.8-live',
      apiVersion: 'v1beta',
      transportType: 'full_duplex_websocket',
      connectionGeneration: currentConnGen,
    });

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let received = Promise.resolve();
      const setupTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error('Gemini Live setupComplete timeout (10s).'));
        }
      }, 10_000);

      ws.onopen = () => {
        // Strict BidiGenerateContentSetup for gemini-3.8-live:
        // Omit thinkingLevel & enableAffectiveDialog; proactiveAudio is permanently enabled on 3.8-live.
        const setupPayload: Record<string, unknown> = {
          model: `models/${tokenData.model || 'gemini-3.8-live'}`,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: persona.geminiVoiceName,
                },
              },
            },
          },
          systemInstruction: {
            parts: [
              {
                text: buildSeedTalkVoicePrompt({
                  provider: 'gemini_live',
                  preferences: params.preferences,
                  memory: params.memory,
                  eloRating: params.eloRating,
                  activeTopic: params.teachingTopic,
                  introducedCurriculum: params.introducedCurriculum,
                  missionGuidance: params.missionGuidance,
                }),
              },
            ],
          },
          realtimeInputConfig: {
            automaticActivityDetection: {
              disabled: false,
              startOfSpeechSensitivity: 'START_SENSITIVITY_LOW',
              endOfSpeechSensitivity: 'END_SENSITIVITY_LOW',
              prefixPaddingMs: 20,
              silenceDurationMs: params.preferences.zeroBeginnerMode ? 1200 : 900,
            },
          },
          sessionResumption: this.resumptionHandle ? { handle: this.resumptionHandle } : {},
          contextWindowCompression: {
            triggerTokens: '25000',
            slidingWindow: { targetTokens: '8000' },
          },
          // Auxiliary transcriptions; native audio streaming works with zero dependence on captions
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [
            {
              functionDeclarations: [
                {
                  name: 'delegate_pedagogical_analysis',
                  description:
                    'Non-blocking delegation to DeepSeek for complex Korean grammar analysis, recurring difficulty lookup, or Wonder Board payloads.',
                  behavior: 'NON_BLOCKING',
                  parameters: {
                    type: 'OBJECT',
                    properties: {
                      utterance: { type: 'STRING' },
                    },
                    required: ['utterance'],
                  },
                },
              ],
            },
          ],
        };
        ws.send(JSON.stringify({ setup: setupPayload }));
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(setupTimeout);
          reject(new Error('Gemini Live WebSocket connection error.'));
        }
      };

      ws.onclose = (ev) => {
        if (!settled) {
          settled = true;
          clearTimeout(setupTimeout);
          reject(new Error(`Gemini Live closed before setupComplete (code ${ev.code}).`));
          return;
        }
        if (this.ws !== ws) return;
        this.setupComplete = false;
        if (!this.manualDisconnect) {
          this.scheduleReconnect(params);
        }
      };

      ws.onmessage = (msgEv) => {
        // Blob decoding must preserve socket order. Delegation runs independently of the receive queue.
        received = received.then(() => readMessage(msgEv)).catch(() => undefined);
      };

      const readMessage = async (msgEv: MessageEvent) => {
        let rawText = '';
        if (typeof msgEv.data === 'string') {
          rawText = msgEv.data;
        } else if (msgEv.data instanceof Blob) {
          rawText = await msgEv.data.text();
        } else {
          return;
        }
        if (this.ws !== ws || ws.readyState !== WebSocket.OPEN || this.manualDisconnect) return;

        let msg: {
          setupComplete?: Record<string, unknown>;
          goAway?: { timeLeft?: string };
          sessionResumptionUpdate?: { resumable?: boolean; newHandle?: string };
          usageMetadata?: {
            promptTokenCount?: number;
            responseTokenCount?: number;
            totalTokenCount?: number;
          };
          serverContent?: {
            interrupted?: boolean;
            turnComplete?: boolean;
            generationComplete?: boolean;
            inputTranscription?: GeminiInputTranscription;
            interimInputTranscription?: GeminiInputTranscription;
            outputTranscription?: { text?: string };
            modelTurn?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string }; text?: string }> };
          };
          toolCall?: {
            functionCalls?: Array<{ id: string; name: string; args?: { utterance?: string } }>;
          };
          voiceActivity?: { type?: string; audioOffset?: string };
        };

        try {
          msg = JSON.parse(rawText);
        } catch {
          return;
        }

        if (!msg || typeof msg !== 'object') return;
        if (msg.setupComplete && !settled) {
          settled = true;
          clearTimeout(setupTimeout);
          this.setupComplete = true;
          this.reconnectAttempts = 0;
          params.events.onConnectionReady(Math.round(performance.now() - t0));
          this.bindAudioStreaming(params);
          resolve();
          return;
        }
        if (!this.setupComplete) return;

        if (msg.sessionResumptionUpdate?.resumable && msg.sessionResumptionUpdate.newHandle) {
          this.resumptionHandle = msg.sessionResumptionUpdate.newHandle;
          params.events.onResumptionHandle?.(msg.sessionResumptionUpdate.newHandle);
        }

        if (msg.usageMetadata) {
          params.events.onDiagnosticsPatch?.({ usageMetadata: msg.usageMetadata });
        }

        if (msg.goAway) {
          params.events.onDiagnosticsPatch?.({
            lastProviderError: `GoAway received (${msg.goAway.timeLeft || 'soon'}); scheduling session resumption.`,
          });
          this.scheduleReconnect(params);
          return;
        }

        if (msg.serverContent?.interrupted) {
          inputEndedAt = undefined;
          this.generationId += 1;
          this.interruptCount += 1;
          const cancelMs = params.audio.cancelPlayback(this.generationId);
          params.events.onBargeInDetected(cancelMs);
          params.events.onPreflightChange?.('BARGE_IN_VERIFIED');
          params.events.onDiagnosticsPatch?.({
            interruptEvents: this.interruptCount,
            ...params.audio.getDiagnostics(),
          });
        }

        const activity = msg.voiceActivity;
        const activityOffset = audioOffsetNs(activity?.audioOffset);
        if (this.sentAudioOnConnection && activity?.type === 'ACTIVITY_START' && activityOffset !== undefined) {
          inputEndedAt = undefined;
          this.transcript.beginActivity(activityOffset);
        }
        if (this.sentAudioOnConnection && activity?.type === 'ACTIVITY_END') inputEndedAt = performance.now();

        // Auxiliary captions only — never blocks or gates audio playback
        const interim = msg.serverContent?.interimInputTranscription;
        const input = msg.serverContent?.inputTranscription;
        for (const [entry, isInterim] of [[interim, true], [input, false]] as const) {
          if (!entry) continue;
          const start = audioOffsetNs(entry.startOffset);
          const end = audioOffsetNs(entry.endOffset);
          const range = start !== undefined && end !== undefined && start < end ? { start, end } : undefined;
          const update = this.transcript.observe(entry, isInterim, range);
          if (!update) continue;
          params.events.onDiagnosticsPatch?.({ inputTranscriptionSeen: true });
          params.events.onSubtitle({
            id: update.id, speaker: 'learner', rawText: update.text,
            isPartial: !update.final, timestamp: Date.now(),
          });
          if (update.final) {
            this.finalUserTurns.add(update.id);
            params.events.onDiagnosticsPatch?.({ distinctFinalUserTurns: this.finalUserTurns.size });
            params.events.onUserTurnTranscript(update.text, null, update.id, update.revision);
          }
        }

        // A packet may carry new learner input alongside an interrupted model response.
        if (msg.serverContent?.interrupted) return;

        const outTx = msg.serverContent?.outputTranscription?.text?.trim();
        if (outTx) {
          params.events.onDiagnosticsPatch?.({ outputTranscriptionSeen: true });
          params.events.onSubtitle({
            id: makeTalkId('sub_a'),
            speaker: 'tutor',
            rawText: outTx,
            isPartial: !msg.serverContent?.turnComplete && !msg.serverContent?.generationComplete,
            timestamp: Date.now(),
          });
        }

        const parts = msg.serverContent?.modelTurn?.parts ?? [];
        for (const p of parts) {
          if (p.inlineData?.data && (!p.inlineData.mimeType || /^audio\/pcm(?:;|$)/i.test(p.inlineData.mimeType))) {
            if (!this.outputAudioVerified) {
              this.outputAudioVerified = true;
              params.events.onPreflightChange?.('AUDIO_OUTPUT_VERIFIED');
            }
            const arrivedAt = performance.now();
            params.events.onAiAudioStarted(undefined,
              firstNativeAudioSeen ? undefined : Math.round(arrivedAt - t0),
              inputEndedAt === undefined ? undefined : Math.round(arrivedAt - inputEndedAt));
            firstNativeAudioSeen = true;
            inputEndedAt = undefined;
            params.audio.enqueuePcm24kBase64(
              p.inlineData.data,
              this.generationId,
              p.inlineData.mimeType
            );
            params.events.onDiagnosticsPatch?.(params.audio.getDiagnostics());
          }
        }

        if (msg.serverContent?.turnComplete || msg.serverContent?.generationComplete) {
          if (msg.serverContent.turnComplete) params.events.onDiagnosticsPatch?.({ providerTurnsCompleted: ++this.providerTurnsCompleted });
          params.events.onAiAudioFinished();
          params.events.onDiagnosticsPatch?.(params.audio.getDiagnostics());
        }

        const calls = msg.toolCall?.functionCalls ?? [];
        for (const fc of calls) void runTool(fc).catch(() => undefined);
      };

      const runTool = async (fc: { id: string; name: string; args?: { utterance?: string } }) => {
        const source = params.getSession();
        const turn = this.transcript.current();
        const gen = this.generationId;
        const hasSource = turn && source.lifecycleIds.userTurnId === turn.id &&
          fc.args?.utterance?.trim() === turn.text;
        this.providerToolRequests += 1;
        if (hasSource) this.deepSeekTasks += 1;
        params.events.onDiagnosticsPatch?.({
          providerToolRequests: this.providerToolRequests,
          deepSeekTaskCount: this.deepSeekTasks,
        });
        const delegated = hasSource
          ? await requestTalkPedagogyDelegation(this.config, source, turn.text)
          : null;
        if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) return;
        const actions = approveTalkToolActions(
          delegated?.actions ?? [], source, params.getSession(),
          Boolean(hasSource && this.transcript.current()?.revision === turn?.revision && gen === this.generationId)
        );
        if (delegated && actions.length) {
          params.events.onPedagogyResult(actions, [], delegated.backendMs, delegated.tokensUsed);
        }
        ws.send(JSON.stringify({ toolResponse: { functionResponses: [{
          id: fc.id, name: fc.name, response: { actions },
        }] } }));
      };
    });
  }

  private bindAudioStreaming(params: Parameters<LiveTalkTransport['connect']>[0]): void {
    params.audio.setCallbacks({
      onPcm16kChunk: (pcmBase64) => {
        if (!this.setupComplete || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        // Backpressure protection: skip frame if socket buffer exceeds 256 KiB
        if (this.ws.bufferedAmount > 256 * 1024) {
          this.pcmFramesDropped += 1;
          params.events.onDiagnosticsPatch?.({ pcmFramesDropped: this.pcmFramesDropped });
          return;
        }
        this.ws.send(
          JSON.stringify({
            realtimeInput: {
              audio: {
                mimeType: 'audio/pcm;rate=16000',
                data: pcmBase64,
              },
            },
          })
        );
        this.sentAudioOnConnection = true;
        this.pcmFramesSent += 1;
        if (this.pcmFramesSent === 1 || this.pcmFramesSent % 25 === 0) {
          params.events.onDiagnosticsPatch?.({ pcmFramesSent: this.pcmFramesSent });
        }
        if (!this.inputAudioVerified) {
          this.inputAudioVerified = true;
          params.events.onPreflightChange?.('AUDIO_INPUT_VERIFIED');
        }
      },
    });
  }

  private scheduleReconnect(params: Parameters<LiveTalkTransport['connect']>[0]): void {
    if (this.manualDisconnect || this.reconnectTimer) return;
    if (this.reconnectAttempts >= 3) {
      params.events.onError('Mất kết nối Gemini Live sau 3 lần thử lại. Vui lòng gọi lại.', false);
      return;
    }
    this.reconnectAttempts += 1;
    params.events.onReconnecting?.();
    const delayMs = 700 * Math.pow(2, this.reconnectAttempts - 1);
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.manualDisconnect) return;
      const obsoleteSocket = this.ws;
      this.ws = null;
      this.setupComplete = false;
      this.generationId += 1;
      params.audio.cancelPlayback(this.generationId);
      try {
        obsoleteSocket?.close();
      } catch {
        // ignore
      }
      try {
        if (this.lastParams) {
          await this.openSocket(this.lastParams);
        }
      } catch (err) {
        params.events.onDiagnosticsPatch?.({
          lastProviderError: err instanceof Error ? err.message : 'Reconnect failed',
        });
        this.scheduleReconnect(params);
      }
    }, delayMs);
  }

  updatePreferences(): void {
    // Session config updates apply on next resumption or voice command within conversation
  }

  setMuted(muted: boolean): void {
    if (muted && this.setupComplete && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
    }
  }

  cancelResponse(): void {
    this.generationId += 1;
  }

  async disconnect(): Promise<void> {
    this.manualDisconnect = true;
    this.connectionAttempt += 1;
    this.setupComplete = false;
    this.transcript.reset();
    this.lastParams?.events.onDiagnosticsPatch?.({ pcmFramesSent: this.pcmFramesSent, pcmFramesDropped: this.pcmFramesDropped });
    this.lastParams?.audio.setCallbacks({});
    this.lastParams = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}

// ---------------------------------------------------------------------------
// DeepSeek Legacy Turn-Based Fallback (Explicit Opt-In ONLY — Never Primary Live)
// ---------------------------------------------------------------------------

export class DeepSeekCascadedTalkTransport implements LiveTalkTransport {
  readonly provider: TalkProviderId = 'deepseek_cascaded';
  readonly transportMode: TalkTransportMode = 'cascaded_turn_based_fallback';
  private config: TalkGatewayClientConfig;
  private generationId = 1;
  private activeAbort: AbortController | null = null;

  constructor(config: TalkGatewayClientConfig) {
    this.config = config;
  }

  async connect(params: Parameters<LiveTalkTransport['connect']>[0]): Promise<void> {
    const t0 = performance.now();
    const url = resolveTalkGatewayEndpoint(this.config.gatewayUrl, '/api/talk/session');
    if (!url) {
      throw new Error('LIVE_VOICE_VALIDATION_BLOCKED: Gateway URL is missing.');
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: authHeaders(this.config.gatewayToken),
      body: JSON.stringify({
        provider: 'deepseek_cascaded',
        explicitLegacyFallback: true,
      }),
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as { error?: string; message?: string };
      throw new Error(errBody.message || errBody.error || `DeepSeek legacy fallback unavailable (${resp.status})`);
    }

    params.audio.setCallbacks({
      onUserSpeechActivity: (_rms, isActive, durationMs) => {
        if (isActive && durationMs >= 260 && params.getSession().aiAudio === 'speaking') {
          const cancelMs = params.audio.cancelPlayback(this.generationId + 1);
          this.cancelResponse();
          params.events.onBargeInDetected(cancelMs);
        }
      },
      onRecordedTurnWav: async (wavBytes) => {
        await this.processRecordedTurn(wavBytes, params);
      },
    });
    params.events.onConnectionReady(Math.round(performance.now() - t0));
  }

  private async processRecordedTurn(
    wavBytes: Uint8Array,
    params: Parameters<LiveTalkTransport['connect']>[0]
  ): Promise<void> {
    this.cancelResponse();
    const ac = new AbortController();
    this.activeAbort = ac;

    let binary = '';
    for (let i = 0; i < wavBytes.length; i++) {
      binary += String.fromCharCode(wavBytes[i]);
    }
    const asrUrl = resolveTalkGatewayEndpoint(this.config.gatewayUrl, '/api/talk/asr');
    const ttsUrl = resolveTalkGatewayEndpoint(this.config.gatewayUrl, '/api/talk/tts');

    try {
      const asrResp = await fetch(asrUrl, {
        method: 'POST',
        signal: ac.signal,
        headers: authHeaders(this.config.gatewayToken),
        body: JSON.stringify({ audioBase64: btoa(binary), mimeType: 'audio/wav' }),
      });
      if (!asrResp.ok) {
        params.events.onError(`DeepSeek ASR trả về HTTP ${asrResp.status}.`);
        return;
      }
      const asrData = (await asrResp.json()) as { text?: string };
      const text = (asrData.text ?? '').trim();
      if (!text) return;

      params.events.onSubtitle({
        id: makeTalkId('sub_u'),
        speaker: 'learner',
        rawText: text,
        isPartial: false,
        timestamp: Date.now(),
      });
      params.events.onUserTurnTranscript(text, null, makeTalkId('asr_turn'), 1);
      const source = params.getSession();

      const delegated = await requestTalkPedagogyDelegation(
        this.config,
        source,
        text
      );
      if (ac.signal.aborted) return;

      const current = params.getSession();
      if (source.lifecycleIds.sessionId !== current.lifecycleIds.sessionId ||
          source.lifecycleIds.userTurnId !== current.lifecycleIds.userTurnId ||
          source.activeTopic !== current.activeTopic) return;
      const actions = approveTalkToolActions(delegated?.actions ?? [], source, current, !ac.signal.aborted);
      // If a proposal was suppressed, its bundled spoken correction is suppressed too.
      const replyText = (delegated?.actions.length ?? 0) > actions.length
        ? '' : delegated?.spokenReply?.trim() || actions[0]?.explanationVi?.trim() || '';
      if (!replyText) {
        params.events.onError('Chưa có phản hồi phù hợp cho lượt vừa rồi. Bạn có thể nói tiếp.');
        return;
      }
      if (delegated && actions.length) {
        params.events.onPedagogyResult(actions, [], delegated.backendMs, delegated.tokensUsed);
      }

      params.events.onSubtitle({
        id: makeTalkId('sub_a'),
        speaker: 'tutor',
        rawText: replyText,
        isPartial: false,
        timestamp: Date.now(),
      });

      const ttsResp = await fetch(ttsUrl, {
        method: 'POST',
        signal: ac.signal,
        headers: authHeaders(this.config.gatewayToken),
        body: JSON.stringify({ text: replyText, voiceId: 'stella', format: 'wav' }),
      });
      if (!ttsResp.ok) {
        if (!ac.signal.aborted) {
          params.events.onError(`DeepSeek TTS trả về HTTP ${ttsResp.status}.`);
        }
        return;
      }
      if (ac.signal.aborted) return;
      const audioBuf = await ttsResp.arrayBuffer();
      params.events.onAiAudioStarted();
      await params.audio.playEncodedAudio(audioBuf, this.generationId);
      params.events.onAiAudioFinished();
    } catch (err) {
      if (!ac.signal.aborted) {
        params.events.onError(
          err instanceof Error ? `Lỗi kết nối DeepSeek: ${err.message}` : 'Lỗi kết nối DeepSeek.'
        );
      }
    }
  }

  updatePreferences(): void {}

  setMuted(): void {}

  cancelResponse(): void {
    this.generationId += 1;
    this.activeAbort?.abort();
  }

  async disconnect(): Promise<void> {
    this.cancelResponse();
  }
}

export { encodeWavFromPcm16 };
