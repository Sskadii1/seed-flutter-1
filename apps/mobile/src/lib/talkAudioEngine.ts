/**
 * Real browser Web Audio + MediaDevices native streaming engine for SEED Talk V3.
 * - Continuous fractional-phase resampling (44.1/48kHz -> 16kHz signed 16-bit LE mono PCM)
 * - Bounded 80ms chunking (1280 samples @ 16kHz)
 * - Dynamic output PCM sample rate parsing (default 24kHz) with generation-gated cancellation
 * - Real 3-band frequency & RMS telemetry for Fluid Voice Orb V3 (zero React re-renders/frame)
 * - Never simulates microphone permission or fakes waveforms when disconnected
 */

export interface TalkAudioEngineCallbacks {
  onPcm16kChunk?: (pcmBase64: string, byteLength: number, rms: number) => void;
  onUserSpeechActivity?: (rms: number, isActive: boolean, durationMs: number) => void;
  onRecordedTurnWav?: (wavBytes: Uint8Array, durationMs: number) => void;
}

export interface TalkAudioRealtimeMetrics {
  micRms: number;
  aiRms: number;
  micBands: [number, number, number];
  aiBands: [number, number, number];
  playbackActive: boolean;
}

export interface TalkAudioEngineDiagnostics {
  micSampleRate: number | null;
  outboundPcmSampleRate: number;
  inboundPcmSampleRate: number;
  outboundAudioBytes: number;
  inboundAudioBytes: number;
  audioChunksReceived: number;
  audioChunksPlayed: number;
  playbackQueueMs: number;
  bufferUnderruns: number;
  staleChunksDiscarded: number;
}

export function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sum += v * v;
  }
  return Math.sqrt(sum / samples.length);
}

export function parsePcmSampleRate(mimeType?: string, fallback = 24000): number {
  if (!mimeType) return fallback;
  const m = mimeType.match(/rate=(\d+)/i);
  if (!m) return fallback;
  const parsed = Number(m[1]);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000 ? parsed : fallback;
}

/**
 * Fractional-phase linear resampler preserving continuity across chunk boundaries.
 */
export class StreamingPcm16kResampler {
  private readonly inputRate: number;
  private readonly targetRate: number;
  private readonly ratio: number;
  private phase = 0;
  private prevSample = 0;
  private hasPrev = false;

  constructor(inputRate: number, targetRate = 16000) {
    this.inputRate = Math.max(8000, inputRate);
    this.targetRate = targetRate;
    this.ratio = this.inputRate / this.targetRate;
  }

  push(input: Float32Array): Int16Array {
    if (input.length === 0) return new Int16Array(0);
    if (this.inputRate === this.targetRate) {
      const out = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      this.prevSample = input[input.length - 1];
      this.hasPrev = true;
      return out;
    }

    const outSamples: number[] = [];
    let pos = this.phase;
    const len = input.length;

    while (pos < len) {
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = idx === 0 && this.hasPrev && pos < 1 ? this.prevSample : input[Math.max(0, idx)];
      const s1 = idx + 1 < len ? input[idx + 1] : input[len - 1];
      const interp = s0 + (s1 - s0) * frac;
      const clamped = Math.max(-1, Math.min(1, interp));
      outSamples.push(clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff));
      pos += this.ratio;
    }

    this.phase = pos - len;
    this.prevSample = input[len - 1];
    this.hasPrev = true;
    return Int16Array.from(outSamples);
  }

  reset(): void {
    this.phase = 0;
    this.prevSample = 0;
    this.hasPrev = false;
  }
}

export function downsampleFloat32ToInt16Pcm(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): Int16Array {
  return new StreamingPcm16kResampler(inputSampleRate, targetSampleRate).push(input);
}

export function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToInt16(b64: string): Int16Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function encodeWavFromPcm16(pcm: Int16Array, sampleRate = 16000): Uint8Array {
  const dataBytes = pcm.byteLength;
  const buf = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buf);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  new Uint8Array(buf, 44).set(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength));
  return new Uint8Array(buf);
}

const OUTBOUND_CHUNK_SAMPLES = 1280; // 80ms @ 16kHz = 2560 bytes per WS frame

export class TalkAudioEngine {
  private audioCtx: AudioContext | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private resampler: StreamingPcm16kResampler | null = null;

  private aiAnalyser: AnalyserNode | null = null;
  private remoteEl: HTMLAudioElement | null = null;
  private remoteSource: MediaStreamAudioSourceNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private nextPlaybackTime = 0;
  private playbackGenerationId = 1;
  private lastPhraseChunks: Array<{ pcm: Int16Array; rate: number }> = [];

  private outboundPending: number[] = [];
  private muted = false;
  private disposed = false;
  private speechStartMs: number | null = null;
  private silenceStartMs: number | null = null;
  private capturedUtteranceChunks: Int16Array[] = [];
  private callbacks: TalkAudioEngineCallbacks = {};

  private micTimeBuf = new Float32Array(256);
  private aiTimeBuf = new Float32Array(256);
  private micFreqBytes = new Uint8Array(128);
  private aiFreqBytes = new Uint8Array(128);

  private diag: TalkAudioEngineDiagnostics = {
    micSampleRate: null,
    outboundPcmSampleRate: 16000,
    inboundPcmSampleRate: 24000,
    outboundAudioBytes: 0,
    inboundAudioBytes: 0,
    audioChunksReceived: 0,
    audioChunksPlayed: 0,
    playbackQueueMs: 0,
    bufferUnderruns: 0,
    staleChunksDiscarded: 0,
  };

  setCallbacks(callbacks: TalkAudioEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  getMediaStream(): MediaStream | null {
    return this.micStream;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getDiagnostics(): TalkAudioEngineDiagnostics {
    const queueMs =
      this.audioCtx && this.nextPlaybackTime > this.audioCtx.currentTime
        ? Math.round((this.nextPlaybackTime - this.audioCtx.currentTime) * 1000)
        : 0;
    return {
      ...this.diag,
      playbackQueueMs: queueMs,
    };
  }

  async startMicrophone(): Promise<{ micInitMs: number; sampleRate: number }> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      throw new Error('Trình duyệt không hỗ trợ navigator.mediaDevices.getUserMedia.');
    }

    const t0 = performance.now();
    this.disposed = false;
    this.outboundPending = [];

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
      video: false,
    });

    if (this.disposed) {
      stream.getTracks().forEach((tr) => tr.stop());
      throw new Error('Audio engine disposed during microphone initialization.');
    }

    this.micStream = stream;

    const AudioCtx =
      (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
        .AudioContext ??
      (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      throw new Error('Web Audio API AudioContext không khả dụng.');
    }

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    this.audioCtx = ctx;
    this.diag.micSampleRate = ctx.sampleRate;
    this.resampler = new StreamingPcm16kResampler(ctx.sampleRate, 16000);

    const micSource = ctx.createMediaStreamSource(stream);
    const micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 512;
    this.micTimeBuf = new Float32Array(micAnalyser.fftSize);
    this.micFreqBytes = new Uint8Array(micAnalyser.frequencyBinCount);

    const aiAnalyser = ctx.createAnalyser();
    aiAnalyser.fftSize = 512;
    aiAnalyser.connect(ctx.destination);
    this.aiTimeBuf = new Float32Array(aiAnalyser.fftSize);
    this.aiFreqBytes = new Uint8Array(aiAnalyser.frequencyBinCount);

    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (ev) => {
      if (this.disposed || this.muted || !this.resampler) return;
      const inputData = ev.inputBuffer.getChannelData(0);
      const rms = computeRms(inputData);
      const now = Date.now();
      const pcm16 = this.resampler.push(inputData);

      // Accumulate into bounded 80ms frames (1280 samples @ 16kHz)
      for (let i = 0; i < pcm16.length; i++) {
        this.outboundPending.push(pcm16[i]);
      }
      // Bounded queue guard (~1.6s max backlog)
      if (this.outboundPending.length > OUTBOUND_CHUNK_SAMPLES * 20) {
        this.outboundPending.splice(0, this.outboundPending.length - OUTBOUND_CHUNK_SAMPLES * 4);
      }

      while (this.outboundPending.length >= OUTBOUND_CHUNK_SAMPLES) {
        const frame = Int16Array.from(this.outboundPending.splice(0, OUTBOUND_CHUNK_SAMPLES));
        const byteLen = frame.byteLength;
        this.diag.outboundAudioBytes += byteLen;
        this.callbacks.onPcm16kChunk?.(int16ToBase64(frame), byteLen, rms);
      }

      const activeThreshold = 0.018;
      if (rms >= activeThreshold) {
        if (this.speechStartMs === null) {
          this.speechStartMs = now;
        }
        this.silenceStartMs = null;
        if (this.callbacks.onRecordedTurnWav) {
          this.capturedUtteranceChunks.push(pcm16);
        }
        this.callbacks.onUserSpeechActivity?.(rms, true, now - this.speechStartMs);
      } else {
        this.callbacks.onUserSpeechActivity?.(rms, false, 0);
        if (this.speechStartMs !== null && this.callbacks.onRecordedTurnWav) {
          this.capturedUtteranceChunks.push(pcm16);
          if (this.silenceStartMs === null) {
            this.silenceStartMs = now;
          } else if (now - this.silenceStartMs >= 1250 && this.capturedUtteranceChunks.length > 4) {
            const totalSamples = this.capturedUtteranceChunks.reduce((acc, c) => acc + c.length, 0);
            const merged = new Int16Array(totalSamples);
            let offset = 0;
            for (const c of this.capturedUtteranceChunks) {
              merged.set(c, offset);
              offset += c.length;
            }
            const durationMs = now - this.speechStartMs;
            this.speechStartMs = null;
            this.silenceStartMs = null;
            this.capturedUtteranceChunks = [];
            this.callbacks.onRecordedTurnWav(encodeWavFromPcm16(merged, 16000), durationMs);
          }
        } else if (this.speechStartMs !== null && rms < activeThreshold) {
          this.speechStartMs = null;
        }
      }
    };

    micSource.connect(micAnalyser);
    micSource.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);

    this.micSource = micSource;
    this.micAnalyser = micAnalyser;
    this.aiAnalyser = aiAnalyser;
    this.processorNode = processor;
    this.silentGain = silentGain;

    return {
      micInitMs: Math.round(performance.now() - t0),
      sampleRate: ctx.sampleRate,
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.micStream) {
      for (const track of this.micStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
    if (muted) {
      this.outboundPending = [];
      this.speechStartMs = null;
      this.silenceStartMs = null;
      this.capturedUtteranceChunks = [];
    }
  }

  attachRemoteMediaStream(stream: MediaStream): void {
    if (typeof document === 'undefined') return;
    if (!this.remoteEl) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      this.remoteEl = audio;
    }
    this.remoteEl.srcObject = stream;
    void this.remoteEl.play().catch(() => {});

    if (this.audioCtx && this.aiAnalyser) {
      try {
        this.remoteSource?.disconnect();
        this.remoteSource = this.audioCtx.createMediaStreamSource(stream);
        this.remoteSource.connect(this.aiAnalyser);
      } catch {
        // Ignore if browser blocks dual media element + WebAudio tap
      }
    }
  }

  enqueuePcm24kBase64(b64Audio: string, generationId: number, mimeType?: string): void {
    this.diag.audioChunksReceived += 1;
    if (this.disposed || !this.audioCtx || !this.aiAnalyser) return;
    if (generationId !== this.playbackGenerationId) {
      this.diag.staleChunksDiscarded += 1;
      return;
    }

    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }

    const pcm16 = base64ToInt16(b64Audio);
    if (pcm16.length === 0) return;

    const rate = parsePcmSampleRate(mimeType, 24000);
    this.diag.inboundPcmSampleRate = rate;
    this.diag.inboundAudioBytes += pcm16.byteLength;

    this.lastPhraseChunks.push({ pcm: pcm16, rate });
    if (this.lastPhraseChunks.length > 60) {
      this.lastPhraseChunks.shift();
    }

    const floatBuf = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      floatBuf[i] = pcm16[i] / 32768;
    }

    const audioBuffer = this.audioCtx.createBuffer(1, floatBuf.length, rate);
    audioBuffer.copyToChannel(floatBuf, 0);

    const source = this.audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.aiAnalyser);

    const now = this.audioCtx.currentTime;
    if (this.nextPlaybackTime > 0 && this.nextPlaybackTime < now - 0.04 && this.activeSources.size > 0) {
      this.diag.bufferUnderruns += 1;
    }
    const startAt = Math.max(now + 0.015, this.nextPlaybackTime);
    this.nextPlaybackTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    this.diag.audioChunksPlayed += 1;
    source.onended = () => {
      this.activeSources.delete(source);
    };
    source.start(startAt);
  }

  async playEncodedAudio(arrayBuffer: ArrayBuffer, generationId: number): Promise<void> {
    if (this.disposed || !this.audioCtx || !this.aiAnalyser) return;
    if (generationId !== this.playbackGenerationId) {
      this.diag.staleChunksDiscarded += 1;
      return;
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
    const decoded = await this.audioCtx.decodeAudioData(arrayBuffer.slice(0));
    if (this.disposed || generationId !== this.playbackGenerationId) {
      this.diag.staleChunksDiscarded += 1;
      return;
    }

    const source = this.audioCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(this.aiAnalyser);
    this.activeSources.add(source);
    this.diag.audioChunksReceived += 1;
    this.diag.audioChunksPlayed += 1;

    await new Promise<void>((resolve) => {
      source.onended = () => {
        this.activeSources.delete(source);
        resolve();
      };
      source.start();
    });
  }

  cancelPlayback(nextGenerationId?: number): number {
    const t0 = performance.now();
    this.playbackGenerationId = nextGenerationId ?? this.playbackGenerationId + 1;
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped source
      }
    }
    this.activeSources.clear();
    if (this.audioCtx) {
      this.nextPlaybackTime = this.audioCtx.currentTime;
    } else {
      this.nextPlaybackTime = 0;
    }
    if (this.remoteEl) {
      this.remoteEl.muted = true;
      setTimeout(() => {
        if (this.remoteEl && !this.disposed) {
          this.remoteEl.muted = false;
        }
      }, 120);
    }
    return Math.round(performance.now() - t0);
  }

  replayRecentAudio(): boolean {
    if (this.disposed || !this.audioCtx || !this.aiAnalyser || this.lastPhraseChunks.length === 0) {
      return false;
    }
    const gen = this.playbackGenerationId;
    for (const item of this.lastPhraseChunks) {
      this.enqueuePcm24kBase64(int16ToBase64(item.pcm), gen, `audio/pcm;rate=${item.rate}`);
    }
    return true;
  }

  private computeBands(analyser: AnalyserNode, buf: Uint8Array<ArrayBuffer>): [number, number, number] {
    analyser.getByteFrequencyData(buf);
    const n = buf.length;
    if (n < 6) return [0, 0, 0];
    const third = Math.floor(n / 3);
    const avg = (start: number, end: number) => {
      let s = 0;
      for (let i = start; i < end; i++) s += buf[i];
      return Math.min(1, s / ((end - start) * 180));
    };
    return [avg(0, third), avg(third, third * 2), avg(third * 2, n)];
  }

  readAudioMetrics(): TalkAudioRealtimeMetrics {
    let micRms = 0;
    let aiRms = 0;
    let micBands: [number, number, number] = [0, 0, 0];
    let aiBands: [number, number, number] = [0, 0, 0];

    if (this.micAnalyser && !this.muted) {
      this.micAnalyser.getFloatTimeDomainData(this.micTimeBuf);
      micRms = Math.min(1, computeRms(this.micTimeBuf) * 4.5);
      micBands = this.computeBands(this.micAnalyser, this.micFreqBytes);
    }
    if (this.aiAnalyser) {
      this.aiAnalyser.getFloatTimeDomainData(this.aiTimeBuf);
      aiRms = Math.min(1, computeRms(this.aiTimeBuf) * 4.5);
      aiBands = this.computeBands(this.aiAnalyser, this.aiFreqBytes);
    }
    return {
      micRms,
      aiRms,
      micBands,
      aiBands,
      playbackActive: this.activeSources.size > 0 || aiRms > 0.015,
    };
  }

  readRealtimeLevels(): { micRms: number; aiRms: number } {
    const m = this.readAudioMetrics();
    return { micRms: m.micRms, aiRms: m.aiRms };
  }

  async stopAll(): Promise<void> {
    this.disposed = true;
    this.cancelPlayback();
    this.outboundPending = [];
    this.lastPhraseChunks = [];
    this.capturedUtteranceChunks = [];
    this.resampler?.reset();

    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // ignore
      }
      this.processorNode = null;
    }

    try {
      this.silentGain?.disconnect();
      this.micSource?.disconnect();
      this.micAnalyser?.disconnect();
      this.remoteSource?.disconnect();
      this.aiAnalyser?.disconnect();
    } catch {
      // ignore
    }

    if (this.remoteEl) {
      this.remoteEl.pause();
      this.remoteEl.srcObject = null;
      this.remoteEl = null;
    }

    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }

    if (this.audioCtx) {
      try {
        await this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
  }
}
