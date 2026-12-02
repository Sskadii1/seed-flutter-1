import {
  WONDER_BOARD_THEMES,
  WonderAnnotation,
  WonderBoardDocument,
  WonderBoardThemeId,
} from '@seed/schema';
import { createEmptyWonderBoard } from '@seed/learning-engine';

const LEGACY_BOARDS_STORAGE_KEY_V1 = 'seed_wonder_boards_v1';
const BOARDS_STORAGE_KEY = 'seed_wonder_boards_v2';
const BOARDS_BACKUP_KEY = 'seed_wonder_boards_backup_v2';
const ACTIVE_BOARD_ID_KEY = 'seed_wonder_active_board_v1';
const PRIVACY_PREF_KEY = 'seed_wonder_privacy_v1';

export interface WonderPrivacyConfig {
  allowCloudAi: boolean;
  cloudApiKey: string;
  cloudEndpoint: string;
  gatewayUrl: string;
  gatewayToken: string;
  chalkTextureEnabled: boolean;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getStorage(): StorageLike | null {
  try {
    const g = globalThis as unknown as { localStorage?: StorageLike };
    return g.localStorage ?? null;
  } catch {
    return null;
  }
}

function migrateBoardToV2(b: Partial<WonderBoardDocument>, fromV1 = false): WonderBoardDocument {
  const targetTheme: WonderBoardThemeId =
    fromV1 && b.themeId === 'cozy-green-chalkboard'
      ? 'soft-cream-whiteboard'
      : ((b.themeId as WonderBoardThemeId) || 'soft-cream-whiteboard');
  const base = createEmptyWonderBoard(b.id, b.title, targetTheme);

  const migratedAnnotations: WonderAnnotation[] = Array.isArray(b.annotations)
    ? b.annotations.map((ann, idx) => {
        const isDone = ann.status === 'active' || ann.status === 'resolved';
        return {
          ...ann,
          stable_key:
            ann.stable_key ??
            `${ann.board_id}_${ann.linguistic_category}_${ann.target_text}`,
          cloud_seed: typeof ann.cloud_seed === 'number' ? ann.cloud_seed : idx + 1,
          lifecycle_state:
            ann.lifecycle_state ??
            (ann.status === 'stale' ? 'stale' : isDone ? 'completed' : 'queued'),
          animation_progress: ann.animation_progress ?? {
            cloud: isDone ? 1 : 0,
            arrow: isDone ? 1 : 0,
            correction: isDone ? 1 : 0,
            explanation: isDone ? 1 : 0,
            completed: isDone,
          },
        };
      })
    : [];

  const validSpeeds = ['slow', 'natural', 'fast', 'instant'] as const;
  const migratedSpeed =
    typeof b.animationSpeed === 'string' &&
    (validSpeeds as readonly string[]).includes(b.animationSpeed)
      ? b.animationSpeed
      : 'natural';

  return {
    ...base,
    ...b,
    themeId: targetTheme,
    guidanceLevel: b.guidanceLevel ?? 'guided',
    animationSpeed: migratedSpeed,
    redoStack: Array.isArray(b.redoStack) ? b.redoStack : [],
    strokes: Array.isArray(b.strokes) ? b.strokes : [],
    annotations: migratedAnnotations,
    teachingCards: Array.isArray(b.teachingCards) ? b.teachingCards : [],
    semanticTree: b.semanticTree,
    hangulDemos: Array.isArray(b.hangulDemos) ? b.hangulDemos : [],
    deferredActions: Array.isArray(b.deferredActions) ? b.deferredActions : [],
    recordedEventKeys: Array.isArray(b.recordedEventKeys) ? b.recordedEventKeys : [],
    events: Array.isArray(b.events) ? b.events : [],
    regions: Array.isArray(b.regions) ? b.regions : [],
  };
}

const BOARD_DATABASE = 'seed-wonder-board';
const SNAPSHOTS = 'snapshots';

interface BoardRecord {
  generation: number;
  lastOperationId: string;
  board: WonderBoardDocument;
}

interface BoardSnapshot {
  version: 1;
  generation: number;
  boards: BoardRecord[];
}

export interface BoardMutation {
  operationId: string;
  boardId: string;
  expectedGeneration: number | undefined;
  expectedRevision: number | undefined;
  resultingRevision: number | undefined;
  affectedStrokeIds: string[];
  board: WonderBoardDocument | null;
}

export type WonderSaveState = 'OPENING' | 'DIRTY' | 'SAVING' | 'SAVED' | 'SAVE_FAILED' | 'RECOVERY_REQUIRED';

export interface BoardLoadResult {
  snapshot: BoardSnapshot;
  recovery: boolean;
  unavailable?: boolean;
}

export class WonderBoardStorageError extends Error {
  constructor(readonly reason: 'CONFLICT' | 'RECOVERY_REQUIRED' | 'UNAVAILABLE') {
    super(reason);
  }
}

function isBoard(value: unknown): value is WonderBoardDocument {
  if (!value || typeof value !== 'object') return false;
  const board = value as Partial<WonderBoardDocument>;
  return typeof board.id === 'string' && board.id.length > 0 && typeof board.title === 'string' &&
    (board.themeId === undefined || Object.hasOwn(WONDER_BOARD_THEMES, board.themeId)) &&
    (board.revision === undefined || Number.isSafeInteger(board.revision)) &&
    Array.isArray(board.strokes) &&
    board.strokes.every((stroke) => stroke && typeof stroke.id === 'string' && Array.isArray(stroke.points)) &&
    (board.annotations === undefined || (Array.isArray(board.annotations) &&
      board.annotations.every((ann) => ann && typeof ann.annotation_id === 'string')));
}

function initialSnapshot(boards: WonderBoardDocument[]): BoardSnapshot {
  return {
    version: 1, generation: 0,
    boards: boards.map((board) => ({ board, generation: 0, lastOperationId: 'import' })),
  };
}

function decodeLegacy(raw: string, fromV1 = false): BoardSnapshot {
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || !values.length || !values.every(isBoard) ||
      new Set(values.map((board) => board.id)).size !== values.length) {
    throw new WonderBoardStorageError('RECOVERY_REQUIRED');
  }
  return initialSnapshot(values.map((board) => migrateBoardToV2(board, fromV1)));
}

function readLegacy(): BoardLoadResult {
  const storage = getStorage();
  if (storage) {
    try {
      const primary = storage.getItem(BOARDS_STORAGE_KEY);
      if (primary !== null) return { snapshot: decodeLegacy(primary), recovery: false };
      const legacy = storage.getItem(LEGACY_BOARDS_STORAGE_KEY_V1);
      if (legacy !== null) return { snapshot: decodeLegacy(legacy, true), recovery: false };
      if (storage.getItem(BOARDS_BACKUP_KEY) === null) {
        return { snapshot: initialSnapshot([createEmptyWonderBoard()]), recovery: false };
      }
    } catch {
      // Read the backup independently and leave the original bytes in place.
    }
    try {
      const backup = storage.getItem(BOARDS_BACKUP_KEY);
      if (backup !== null) return { snapshot: decodeLegacy(backup), recovery: true };
    } catch {
      // Keep both originals intact if neither can be decoded.
    }
  }
  return { snapshot: initialSnapshot([createEmptyWonderBoard()]), recovery: Boolean(storage) };
}

function validateSnapshot(raw: unknown): BoardSnapshot {
  const snapshot = raw as Partial<BoardSnapshot> | null;
  if (!snapshot || snapshot.version !== 1 || !Number.isSafeInteger(snapshot.generation) ||
      !Array.isArray(snapshot.boards) || !snapshot.boards.length || snapshot.boards.some((record) =>
        !record || !Number.isSafeInteger(record.generation) ||
        typeof record.lastOperationId !== 'string' || !isBoard(record.board)) ||
      new Set(snapshot.boards.map((record) => record.board.id)).size !== snapshot.boards.length) {
    throw new WonderBoardStorageError('RECOVERY_REQUIRED');
  }
  return snapshot as BoardSnapshot;
}

export function applyBoardMutations(snapshot: BoardSnapshot, mutations: readonly BoardMutation[]): BoardSnapshot {
  const records = new Map(snapshot.boards.map((record) => [record.board.id, record]));
  let generation = snapshot.generation;
  for (const mutation of mutations) {
    const current = records.get(mutation.boardId);
    if (current?.lastOperationId === mutation.operationId) continue;
    if (current?.generation !== mutation.expectedGeneration || current?.board.revision !== mutation.expectedRevision) {
      throw new WonderBoardStorageError('CONFLICT');
    }
    generation += 1;
    if (!mutation.board) {
      records.delete(mutation.boardId);
    } else {
      records.set(mutation.boardId, {
        board: mutation.board, generation: (current?.generation ?? -1) + 1,
        lastOperationId: mutation.operationId,
      });
    }
  }
  return { ...snapshot, generation, boards: [...records.values()] };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new WonderBoardStorageError('UNAVAILABLE'));
      return;
    }
    const request = indexedDB.open(BOARD_DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(SNAPSHOTS);
    request.onblocked = () => reject(new WonderBoardStorageError('UNAVAILABLE'));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function readSnapshot(db: IDBDatabase, key: 'primary' | 'backup'): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(SNAPSHOTS, 'readonly').objectStore(SNAPSHOTS).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function openWonderBoardStorage(): Promise<BoardLoadResult> {
  const legacy = readLegacy();
  const db = await openDatabase().catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'VersionError') {
      throw new WonderBoardStorageError('RECOVERY_REQUIRED');
    }
    return null;
  });
  if (!db) return { ...legacy, unavailable: true };
  try {
    const primary = await readSnapshot(db, 'primary');
    if (primary === undefined) return legacy;
    return { snapshot: validateSnapshot(primary), recovery: false };
  } catch {
    try {
      const backup = await readSnapshot(db, 'backup');
      return { snapshot: validateSnapshot(backup), recovery: true };
    } catch {
      return { snapshot: legacy.snapshot, recovery: true };
    }
  } finally {
    db.close();
  }
}

function refreshBackup(db: IDBDatabase, previous: BoardSnapshot): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SNAPSHOTS, 'readwrite');
    const store = tx.objectStore(SNAPSHOTS);
    const read = store.get('backup');
    read.onsuccess = () => {
      const existing = read.result as BoardSnapshot | undefined;
      if (!existing || existing.version === 1 && existing.generation < previous.generation) {
        try {
          store.put(previous, 'backup');
        } catch {
          tx.abort();
        }
      }
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export async function persistWonderBoardMutations(
  seed: BoardSnapshot,
  mutations: readonly BoardMutation[]
): Promise<BoardSnapshot> {
  const db = await openDatabase();
  let previous: BoardSnapshot | undefined;
  try {
    const next = await new Promise<BoardSnapshot>((resolve, reject) => {
      const tx = db.transaction(SNAPSHOTS, 'readwrite', { durability: 'strict' });
      const store = tx.objectStore(SNAPSHOTS);
      const read = store.get('primary');
      let committed: BoardSnapshot;
      let failure: unknown;
      read.onsuccess = () => {
        try {
          previous = read.result === undefined ? seed : validateSnapshot(read.result);
          committed = applyBoardMutations(previous, mutations);
          store.put(committed, 'primary');
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(committed);
      tx.onabort = () => reject(failure ?? tx.error);
    });
    // A failed secondary write must never roll back or hide the committed primary.
    if (previous) void refreshBackup(db, previous).catch(() => {}).finally(() => db.close());
    else db.close();
    return next;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function loadActiveBoardId(boards: WonderBoardDocument[]): string {
  const storage = getStorage();
  const fallback = boards[0]?.id ?? 'board_default';
  if (!storage) return fallback;
  try {
    const id = storage.getItem(ACTIVE_BOARD_ID_KEY);
    if (id && boards.some((b) => b.id === id)) return id;
  } catch {
    // Ignore
  }
  return fallback;
}

export function saveActiveBoardId(boardId: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_BOARD_ID_KEY, boardId);
  } catch {
    // Ignore
  }
}

export function loadWonderPrivacyConfig(): WonderPrivacyConfig {
  const storage = getStorage();
  const defaults: WonderPrivacyConfig = {
    allowCloudAi: false,
    cloudApiKey: '',
    cloudEndpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    gatewayUrl: '',
    gatewayToken: '',
    chalkTextureEnabled: true,
  };
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(PRIVACY_PREF_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...(JSON.parse(raw) as Partial<WonderPrivacyConfig>) };
  } catch {
    return defaults;
  }
}

export function saveWonderPrivacyConfig(cfg: WonderPrivacyConfig): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PRIVACY_PREF_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore
  }
}
