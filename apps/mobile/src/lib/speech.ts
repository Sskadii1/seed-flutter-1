import type { SpeakerId, SpeakingRate } from '@seed/schema';

const PITCH_VALUES: Record<SpeakerId, number> = {
  female_seoul_1: 1.18,
  male_seoul_1: 0.85,
  female_seoul_2: 1.28,
  male_busan_1: 0.78,
};

const RATE_VALUES: Record<SpeakingRate, number> = {
  slow: 0.68,
  normal: 0.98,
  fast: 1.22,
};

function describeSpeakerVariant(rate: SpeakingRate): string {
  const rateVi = rate === 'slow' ? 'Chậm' : rate === 'fast' ? 'Nhanh' : 'Vừa';
  return `Giọng tổng hợp • ${rateVi}`;
}

/**
 * Plays a Korean system voice with pitch and rate presets when available.
 */
export function speakKorean(
  text: string,
  options?: { speakerId?: SpeakerId; rate?: SpeakingRate; onSpoken?: () => void }
): { supported: boolean; description: string } {
  const speakerId = options?.speakerId ?? 'female_seoul_1';
  const rate = options?.rate ?? 'normal';
  const description = describeSpeakerVariant(rate);

  if (typeof globalThis !== 'undefined' && 'speechSynthesis' in globalThis) {
    try {
      const synth = globalThis.speechSynthesis;
      synth.cancel();
      const UtteranceCtor = (globalThis as unknown as {
        SpeechSynthesisUtterance?: new (t: string) => SpeechSynthesisUtterance;
      }).SpeechSynthesisUtterance;

      if (UtteranceCtor) {
        const utterance = new UtteranceCtor(text);
        utterance.lang = 'ko-KR';
        utterance.pitch = PITCH_VALUES[speakerId];
        utterance.rate = RATE_VALUES[rate];
        const voices = synth.getVoices();
        const krVoice = voices.find((v) => v.localService && v.lang.toLowerCase().startsWith('ko'));
        if (!krVoice) return { supported: false, description };
        if (options?.onSpoken) utterance.onend = options.onSpoken;
        utterance.voice = krVoice;
        synth.speak(utterance);
        return { supported: true, description };
      }
    } catch {
      // Fallback cleanly when speechSynthesis is blocked
    }
  }

  return { supported: false, description };
}
