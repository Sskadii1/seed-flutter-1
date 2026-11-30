import type { TalkLearnerPreferences, TalkLearningMemory } from '@seed/schema';
import {
  createEmptyTalkLearningMemory,
  createInitialTalkPreferences,
} from '@seed/learning-engine';

const TALK_MEMORY_STORAGE_KEY = 'seed_talk_learning_memory_v1';
const TALK_PREFS_STORAGE_KEY = 'seed_talk_preferences_v1';
const TALK_GATEWAY_STORAGE_KEY = 'seed_talk_gateway_url_v1';

function getSafeStorage(): Storage | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return globalThis.localStorage;
  }
  return null;
}

export function loadTalkLearningMemory(): TalkLearningMemory {
  const storage = getSafeStorage();
  if (!storage) return createEmptyTalkLearningMemory();
  try {
    const raw = storage.getItem(TALK_MEMORY_STORAGE_KEY);
    if (!raw) return createEmptyTalkLearningMemory();
    const parsed = JSON.parse(raw) as Partial<TalkLearningMemory>;
    return {
      ...createEmptyTalkLearningMemory(),
      ...parsed,
      recurringDifficulties: parsed.recurringDifficulties ?? {},
      masteredPhrases: Array.isArray(parsed.masteredPhrases) ? parsed.masteredPhrases : [],
      recentTopics: Array.isArray(parsed.recentTopics) ? parsed.recentTopics : [],
    };
  } catch {
    return createEmptyTalkLearningMemory();
  }
}

export function saveTalkLearningMemory(memory: TalkLearningMemory): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TALK_MEMORY_STORAGE_KEY, JSON.stringify(memory));
  } catch {
    // ignore storage quota errors
  }
}

export function clearTalkLearningMemory(): TalkLearningMemory {
  const fresh = createEmptyTalkLearningMemory();
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(TALK_MEMORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return fresh;
}

export function loadTalkPreferences(): TalkLearnerPreferences {
  const storage = getSafeStorage();
  if (!storage) return createInitialTalkPreferences();
  try {
    const raw = storage.getItem(TALK_PREFS_STORAGE_KEY);
    if (!raw) return createInitialTalkPreferences();
    const parsed = JSON.parse(raw) as Partial<TalkLearnerPreferences>;
    return {
      ...createInitialTalkPreferences(),
      ...parsed,
      voicePersona: parsed.voicePersona ?? 'yuna',
    };
  } catch {
    return createInitialTalkPreferences();
  }
}

export function saveTalkPreferences(prefs: TalkLearnerPreferences): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TALK_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

/**
 * Only non-secret gateway URL is stored locally; long-lived provider API keys are NEVER stored in browser storage.
 */
export function loadTalkGatewayUrl(): string {
  const storage = getSafeStorage();
  if (!storage) return 'http://127.0.0.1:8787';
  try {
    return storage.getItem(TALK_GATEWAY_STORAGE_KEY) || 'http://127.0.0.1:8787';
  } catch {
    return 'http://127.0.0.1:8787';
  }
}

export function saveTalkGatewayUrl(url: string): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(TALK_GATEWAY_STORAGE_KEY, url.trim());
  } catch {
    // ignore
  }
}
