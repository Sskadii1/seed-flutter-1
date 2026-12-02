import type { WonderLanguage, WonderRecognitionRegion, WonderRecognitionLanguageMode } from '@seed/schema';
import { describeEnglishWordVi } from './wonder-english';
import { classifyWonderCommunicativeUnit } from './wonder-communicative';

const hangul = /[\u1100-\u11ff\u3131-\u318e\uac00-\ud7a3]/;
const latin = /\p{Script=Latin}/u;
const vietnamese = /[ăâêôơưđàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const ambiguousLatin = new Set(['a', 'an', 'ai', 'ba', 'ban', 'bo', 'ca', 'do', 'di', 'ha', 'he', 'ho', 'la', 'ma', 'me', 'no', 'so', 'ta', 'to', 'tu']);
const englishMarkers = /\b(?:i|you|she|it|we|they|am|are|was|were|is|have|has|and|the|my|your|what|how|would|want|home|today)\b/i;

export function classifyWonderRegionText(text: string): Pick<WonderRecognitionRegion, 'language' | 'languageCandidates' | 'script'> {
  const value = text.normalize('NFC').trim();
  const hasHangul = hangul.test(value);
  const hasLatin = latin.test(value);
  const readsVietnamese = vietnamese.test(value) ||
    /\b(?:tieng han|tieng anh|muon hoc|nghia la|toi la|tai sao|ghi chu)\b/i.test(value);
  if (hasHangul && hasLatin) return { language: 'mixed', languageCandidates: ['ko', readsVietnamese ? 'vi' : 'en'], script: 'mixed' };
  if (hasHangul) return { language: 'ko', languageCandidates: ['ko'], script: 'hangul' };
  if (hasLatin && !/^[a-z]\s*[-+*/=]\s*[a-z0-9]/i.test(value)) {
    if (readsVietnamese) return { language: 'vi', languageCandidates: ['vi'], script: 'latin' };
    const expression = classifyWonderCommunicativeUnit(value);
    if (expression?.language === 'en' && (expression.kind !== 'short-answer' || /[.!?]$/.test(value) ||
        !ambiguousLatin.has(value.toLowerCase()))) {
      return { language: 'en', languageCandidates: ['en'], script: 'latin' };
    }
    const tokens = value.toLowerCase().match(/[a-z]+/g) ?? [];
    if (tokens.length === 0 || tokens.every((token) => ambiguousLatin.has(token))) {
      return { language: 'unknown', languageCandidates: ['en', 'vi'], script: 'latin' };
    }
    if (englishMarkers.test(value) || tokens.some((token) => Boolean(describeEnglishWordVi(token)))) {
      return { language: 'en', languageCandidates: ['en'], script: 'latin' };
    }
    return { language: 'unknown', languageCandidates: ['en', 'vi'], script: 'latin' };
  }
  const script = /^[-+]?\d+(?:[.,]\d+)?$/.test(value) ? 'numeric'
    : /[0-9=+×÷√∑]/.test(value) ? 'math' : 'unknown';
  return { language: 'unknown', languageCandidates: [], script };
}

export type WonderRegionRole = 'practice' | 'translation-pair' | 'translation-request' | 'grammar-question' |
  'language-question' | 'notes' | 'code-switching' | 'non-text' | 'uncertain';

export function getWonderRegionRole(region: WonderRecognitionRegion): WonderRegionRole {
  const text = region.recognizedText.normalize('NFC').trim();
  if (region.completeness === 'non_text' || region.script === 'math' || region.script === 'numeric') return 'non-text';
  if (region.recognitionStatus !== 'RECOGNIZED') return 'uncertain';
  if (/(?:dịch\b|tiếng (?:hàn|anh) là gì|how (?:do|can) (?:i|you) say|(?:i want|i'd like) to say.{0,180}\bin (?:korean|english|vietnamese)\b|nói.{1,100}(?:bằng tiếng|thế nào))/i.test(text)) return 'translation-request';
  if (/^(?:tại sao|vì sao|khi nào|why|when do|ngữ pháp)\b|đúng chưa|sai ở đâu|đúng không/i.test(text)) return 'grammar-question';
  if (/nghĩa là gì|là gì\?|what does|phát âm|đọc sao|đọc như thế nào|cách viết|viết như thế nào|thứ tự nét/i.test(text)) return 'language-question';
  if (text.includes('=') && region.language === 'mixed') return 'translation-pair';
  if (region.language === 'vi') return 'notes';
  if (region.language === 'mixed') return 'code-switching';
  return region.language === 'unknown' ? 'uncertain' : 'practice';
}

export function isWonderRegionInRecognitionScope(region: WonderRecognitionRegion, mode: WonderRecognitionLanguageMode) {
  if (mode === 'auto' || region.recognitionStatus !== 'RECOGNIZED') return true;
  return region.language === mode;
}

export function isWonderEnglishPractice(region: WonderRecognitionRegion) {
  return region.language === 'en' && getWonderRegionRole(region) === 'practice';
}
