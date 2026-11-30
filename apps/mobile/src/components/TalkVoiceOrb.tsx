import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import type { TalkAudioRealtimeMetrics } from '../lib/talkAudioEngine';

export type TalkOrbVisualState =
  | 'idle'
  | 'disconnected'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'simultaneous'
  | 'interrupted'
  | 'thinking'
  | 'muted';

interface TalkVoiceOrbProps {
  visualState: TalkOrbVisualState;
  getMetrics?: () => TalkAudioRealtimeMetrics;
  size?: number;
  accentHex?: string;
  glowHex?: string;
  showLabel?: boolean;
  customLabelVi?: string;
}

const DEFAULT_ZERO_METRICS: TalkAudioRealtimeMetrics = {
  micRms: 0,
  aiRms: 0,
  micBands: [0, 0, 0],
  aiBands: [0, 0, 0],
  playbackActive: false,
};

const STATE_LABELS: Record<TalkOrbVisualState, string> = {
  idle: 'Sẵn sàng trò chuyện',
  disconnected: 'Chưa kết nối',
  connecting: 'Đang kết nối Gemini Live...',
  listening: 'Đang lắng nghe',
  speaking: 'Gia sư đang nói',
  simultaneous: 'Nghe & nói song song',
  interrupted: 'Đã dừng để nghe bạn',
  thinking: 'Đang hỗ trợ ngữ pháp...',
  muted: 'Micro đang tắt',
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function drawFluidContour(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseRadius: number,
  phase: number,
  low: number,
  mid: number,
  high: number,
  reducedMotion: boolean
) {
  const steps = 96;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    let delta = 0;
    if (!reducedMotion) {
      delta =
        Math.sin(theta * 2 + phase * 1.1) * (2.2 + low * 14) +
        Math.cos(theta * 3 - phase * 1.5) * (1.8 + mid * 11) +
        Math.sin(theta * 5 + phase * 2.1) * (1.0 + high * 7.5);
    }
    const r = Math.max(12, baseRadius + delta);
    const x = cx + Math.cos(theta) * r;
    const y = cy + Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function TalkVoiceOrb({
  visualState,
  getMetrics,
  size = 228,
  accentHex = '#3E7B52',
  glowHex = '#BFE0C9',
  showLabel = true,
  customLabelVi,
}: TalkVoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<TalkOrbVisualState>(visualState);
  stateRef.current = visualState;
  const getMetricsRef = useRef(getMetrics);
  getMetricsRef.current = getMetrics;
  const accentRef = useRef(accentHex);
  accentRef.current = accentHex;
  const glowRef = useRef(glowHex);
  glowRef.current = glowHex;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let smoothRms = 0;
    let smoothLow = 0;
    let smoothMid = 0;
    let smoothHigh = 0;
    let lastTs = performance.now();
    let phase = 0;

    const drawFrame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
      lastTs = ts;

      const mode = stateRef.current;
      const accentRgb = hexToRgb(accentRef.current);
      const glowRgb = hexToRgb(glowRef.current);
      const deepRgb = mixRgb(accentRgb, [18, 32, 28], 0.42);
      const warmLightRgb: [number, number, number] = [252, 249, 242];
      const mutedRgb: [number, number, number] = [154, 141, 129];
      const speakingRgb = mixRgb(accentRgb, [46, 108, 164], 0.35);

      const isActiveAudioMode =
        mode === 'listening' || mode === 'speaking' || mode === 'simultaneous';

      // Strict honesty: never synthesize fake waveform energy when muted or disconnected
      const live = isActiveAudioMode
        ? getMetricsRef.current?.() ?? DEFAULT_ZERO_METRICS
        : DEFAULT_ZERO_METRICS;

      let targetRms = 0;
      let targetBands: [number, number, number] = [0, 0, 0];

      if (mode === 'speaking') {
        targetRms = live.aiRms;
        targetBands = live.aiBands;
      } else if (mode === 'listening') {
        targetRms = live.micRms;
        targetBands = live.micBands;
      } else if (mode === 'simultaneous') {
        targetRms = Math.min(1, Math.max(live.micRms, live.aiRms));
        targetBands = [
          Math.max(live.micBands[0], live.aiBands[0]),
          Math.max(live.micBands[1], live.aiBands[1]),
          Math.max(live.micBands[2], live.aiBands[2]),
        ];
      } else if (mode === 'connecting' || mode === 'thinking') {
        targetRms = 0.06;
        targetBands = [0.05, 0.04, 0.03];
      }

      const alpha = 1 - Math.exp(-dt * 11);
      smoothRms += (targetRms - smoothRms) * alpha;
      smoothLow += (targetBands[0] - smoothLow) * alpha;
      smoothMid += (targetBands[1] - smoothMid) * alpha;
      smoothHigh += (targetBands[2] - smoothHigh) * alpha;

      const speed =
        mode === 'muted' || mode === 'disconnected'
          ? 0
          : mode === 'idle'
            ? 0.55
            : mode === 'connecting'
              ? 1.5
              : 0.9 + smoothRms * 2.8;
      phase += dt * speed;

      const primaryRgb =
        mode === 'muted' || mode === 'disconnected'
          ? mutedRgb
          : mode === 'speaking'
            ? speakingRgb
            : mode === 'interrupted'
              ? mixRgb(accentRgb, [196, 134, 62], 0.45)
              : accentRgb;

      const auraRgb =
        mode === 'muted' || mode === 'disconnected'
          ? [222, 214, 203] as [number, number, number]
          : glowRgb;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.295;
      const breathe =
        prefersReducedMotion || mode === 'muted' || mode === 'disconnected'
          ? 0
          : Math.sin(phase * 1.4) * (mode === 'idle' ? 2.4 : 3.2);
      const expansion = smoothRms * (size * 0.075);
      const coreR = baseR + breathe + expansion;

      // 1. Soft ambient atmospheric halo
      const haloR = coreR * 1.62 + smoothLow * 16;
      const haloGrad = ctx.createRadialGradient(cx, cy, coreR * 0.45, cx, cy, haloR);
      haloGrad.addColorStop(0, rgba(auraRgb, mode === 'disconnected' ? 0.25 : 0.62));
      haloGrad.addColorStop(0.58, rgba(primaryRgb, mode === 'disconnected' ? 0.08 : 0.16));
      haloGrad.addColorStop(1, rgba(auraRgb, 0));
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer translucent fluid wave veil
      const veilScale = mode === 'disconnected' || mode === 'muted' ? 0 : 1;
      drawFluidContour(
        ctx,
        cx,
        cy,
        coreR + 7 + smoothMid * 8,
        phase * 0.9,
        smoothLow * veilScale,
        smoothMid * veilScale,
        smoothHigh * veilScale,
        prefersReducedMotion || mode === 'disconnected' || mode === 'muted'
      );
      const veilGrad = ctx.createRadialGradient(
        cx - coreR * 0.25,
        cy - coreR * 0.25,
        coreR * 0.2,
        cx,
        cy,
        coreR + 18
      );
      veilGrad.addColorStop(0, rgba(auraRgb, 0.48));
      veilGrad.addColorStop(1, rgba(primaryRgb, 0.14));
      ctx.fillStyle = veilGrad;
      ctx.fill();

      // 3. Main liquid sphere body
      drawFluidContour(
        ctx,
        cx,
        cy,
        coreR,
        -phase * 1.15,
        smoothLow * 0.85 * veilScale,
        smoothMid * 0.9 * veilScale,
        smoothHigh * 0.75 * veilScale,
        prefersReducedMotion || mode === 'disconnected' || mode === 'muted'
      );
      const bodyGrad = ctx.createRadialGradient(
        cx - coreR * 0.3,
        cy - coreR * 0.32,
        coreR * 0.08,
        cx + coreR * 0.12,
        cy + coreR * 0.18,
        coreR * 1.15
      );
      bodyGrad.addColorStop(0, rgba(mixRgb(primaryRgb, warmLightRgb, 0.52), 0.98));
      bodyGrad.addColorStop(0.52, rgba(primaryRgb, 0.96));
      bodyGrad.addColorStop(1, rgba(deepRgb, 0.98));
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // 4. Internal liquid caustic flow clipped inside sphere
      ctx.save();
      ctx.clip();

      const swirlX = cx + Math.cos(phase * 0.85) * coreR * 0.28;
      const swirlY = cy + Math.sin(phase * 1.05) * coreR * 0.22;
      const innerGrad = ctx.createRadialGradient(
        swirlX,
        swirlY,
        coreR * 0.05,
        swirlX,
        swirlY,
        coreR * 0.82
      );
      innerGrad.addColorStop(0, rgba(warmLightRgb, 0.44 + smoothHigh * 0.28));
      innerGrad.addColorStop(0.55, rgba(auraRgb, 0.22 + smoothMid * 0.18));
      innerGrad.addColorStop(1, rgba(primaryRgb, 0));
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.arc(swirlX, swirlY, coreR * 0.85, 0, Math.PI * 2);
      ctx.fill();

      // Secondary opposing ribbon when speaking or simultaneous
      if (mode === 'speaking' || mode === 'simultaneous' || mode === 'listening') {
        const oppX = cx - Math.cos(phase * 1.2) * coreR * 0.34;
        const oppY = cy - Math.sin(phase * 0.9) * coreR * 0.26;
        const oppGrad = ctx.createRadialGradient(oppX, oppY, 2, oppX, oppY, coreR * 0.72);
        oppGrad.addColorStop(0, rgba(auraRgb, 0.36 + smoothLow * 0.25));
        oppGrad.addColorStop(1, rgba(auraRgb, 0));
        ctx.fillStyle = oppGrad;
        ctx.beginPath();
        ctx.arc(oppX, oppY, coreR * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft top-left specular crescent
      const specGrad = ctx.createRadialGradient(
        cx - coreR * 0.34,
        cy - coreR * 0.38,
        coreR * 0.04,
        cx - coreR * 0.34,
        cy - coreR * 0.38,
        coreR * 0.56
      );
      specGrad.addColorStop(0, 'rgba(255, 253, 248, 0.52)');
      specGrad.addColorStop(0.65, 'rgba(255, 253, 248, 0.10)');
      specGrad.addColorStop(1, 'rgba(255, 253, 248, 0)');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.arc(cx - coreR * 0.34, cy - coreR * 0.38, coreR * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 5. Crisp delicate rim highlight on the outer fluid sphere contour (not the inner specular path)
      drawFluidContour(
        ctx,
        cx,
        cy,
        coreR,
        -phase * 1.15,
        smoothLow * 0.85 * veilScale,
        smoothMid * 0.9 * veilScale,
        smoothHigh * 0.75 * veilScale,
        prefersReducedMotion || mode === 'disconnected' || mode === 'muted'
      );
      ctx.strokeStyle = rgba(warmLightRgb, mode === 'disconnected' ? 0.16 : 0.34);
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.restore();

      if (!prefersReducedMotion && mode !== 'disconnected' && mode !== 'muted') {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());
    if (!prefersReducedMotion && visualState !== 'disconnected' && visualState !== 'muted') {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [visualState, size, accentHex, glowHex]);

  const label = customLabelVi || STATE_LABELS[visualState];

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <View style={[styles.canvasWrap, { width: size, height: size }]}>
          <canvas
            ref={canvasRef}
            aria-label={label}
            style={{ width: size, height: size, display: 'block' }}
          />
        </View>
      ) : (
        <View
          style={[
            styles.nativeFallbackRing,
            {
              width: size * 0.78,
              height: size * 0.78,
              borderRadius: size,
              backgroundColor: glowHex,
            },
          ]}
        >
          <View
            style={[
              styles.nativeFallbackCore,
              {
                width: size * 0.58,
                height: size * 0.58,
                borderRadius: size,
                backgroundColor: visualState === 'muted' ? '#9A8D81' : accentHex,
              },
            ]}
          />
        </View>
      )}
      {showLabel && (
        <Text nativeID="seed-talk-orb-state" style={styles.stateLabel}>
          {label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  canvasWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeFallbackRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeFallbackCore: {},
  stateLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#5C4D42',
    letterSpacing: 0.2,
  },
});
