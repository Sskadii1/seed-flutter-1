import { useEffect, useSyncExternalStore } from 'react';
import { createEmptyWonderBoard } from '@seed/learning-engine';
import type { WonderBoardDocument } from '@seed/schema';
import {
  applyBoardMutations,
  loadActiveBoardId,
  openWonderBoardStorage,
  persistWonderBoardMutations,
  saveActiveBoardId,
  WonderBoardStorageError,
  type BoardLoadResult,
  type BoardMutation,
  type WonderSaveState,
} from './wonderBoardStore';

export function newWonderBoardId(prefix = 'board'): string {
  const nonce = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
  return `${prefix}_${Date.now()}_${nonce}`;
}

function createBoardSession() {
  const empty = createEmptyWonderBoard();
  let state = {
    boards: [empty],
    activeBoardId: empty.id,
    saveState: 'OPENING' as WonderSaveState,
    conflict: false,
  };
  const listeners = new Set<() => void>();
  let started = false;
  let seed: BoardLoadResult['snapshot'] | undefined;
  let current: BoardLoadResult['snapshot'] | undefined;
  const pending: BoardMutation[] = [];
  let flushing = false;
  let recovery = false;

  const publish = (patch: Partial<typeof state>) => {
    state = { ...state, ...patch };
    for (const notify of listeners) notify();
  };

  const start = () => {
    if (started) return;
    started = true;
    void openWonderBoardStorage().then((loaded) => {
      seed = current = loaded.snapshot;
      recovery = loaded.recovery;
      const boards = loaded.snapshot.boards.map(({ board }) => board);
      publish({
        boards,
        activeBoardId: loadActiveBoardId(boards),
        saveState: recovery ? 'RECOVERY_REQUIRED' : loaded.unavailable ? 'SAVE_FAILED' : 'SAVED',
      });
    }).catch(() => {
      recovery = true;
      publish({ saveState: 'RECOVERY_REQUIRED' });
    });
    const protectPending = (event: BeforeUnloadEvent) => {
      if (!pending.length) return;
      event.preventDefault();
      event.returnValue = '';
    };
    if (typeof window !== 'undefined') window.addEventListener('beforeunload', protectPending);
  };

  const flush = async () => {
    const base = seed;
    if (!base || recovery || flushing || state.conflict || !pending.length) return;
    flushing = true;
    publish({ saveState: 'SAVING' });
    try {
      while (pending.length) {
        const batch = pending.slice();
        const committed = await persistWonderBoardMutations(base, batch);
        seed = committed;
        pending.splice(0, batch.length);
      }
      publish({ saveState: 'SAVED' });
    } catch (error) {
      const reason = error instanceof WonderBoardStorageError ? error.reason : null;
      if (reason === 'RECOVERY_REQUIRED') recovery = true;
      publish({ conflict: reason === 'CONFLICT', saveState: recovery ? 'RECOVERY_REQUIRED' : 'SAVE_FAILED' });
    } finally {
      flushing = false;
    }
  };

  const replaceBoards = (nextBoards: WonderBoardDocument[]) => {
    const before = current;
    if (!before || recovery) return false;
    const versions = new Map(before.boards.map((record) => [record.board.id, record]));
    const replacements = new Map(nextBoards.map((board) => [board.id, board]));
    const mutations: BoardMutation[] = [];
    for (const id of new Set([...versions.keys(), ...replacements.keys()])) {
      const existing = versions.get(id);
      const next = replacements.get(id) ?? null;
      if (existing?.board === next) continue;
      const previousStrokes = new Map(existing?.board.strokes.map((stroke) => [stroke.id, stroke]));
      const affectedStrokeIds: string[] = [];
      for (const stroke of next?.strokes ?? []) {
        if (previousStrokes.get(stroke.id) !== stroke) affectedStrokeIds.push(stroke.id);
        previousStrokes.delete(stroke.id);
      }
      affectedStrokeIds.push(...previousStrokes.keys());
      mutations.push({
        operationId: newWonderBoardId('op'), boardId: id,
        expectedGeneration: existing?.generation, expectedRevision: existing?.board.revision,
        resultingRevision: next?.revision, affectedStrokeIds, board: next,
      });
    }
    if (!mutations.length) return false;
    current = applyBoardMutations(before, mutations);
    pending.push(...mutations);
    publish(flushing || state.conflict ? { boards: nextBoards } : { boards: nextBoards, saveState: 'DIRTY' });
    void flush();
    return true;
  };

  const updateBoard = (id: string, update: (board: WonderBoardDocument) => WonderBoardDocument) => {
    if (state.activeBoardId !== id || recovery) return undefined;
    const activeBoards = current?.boards.map(({ board }) => board);
    const previous = activeBoards?.find((board) => board.id === id);
    if (!previous || !activeBoards) return undefined;
    const next = update(previous);
    if (next === previous) return undefined;
    const timestamped = { ...next, updatedAt: Date.now() };
    return replaceBoards(activeBoards.map((board) => board.id === id ? timestamped : board)) ? timestamped : undefined;
  };

  const switchBoard = (id: string) => {
    if (!current?.boards.some(({ board }) => board.id === id)) return false;
    publish({ activeBoardId: id });
    saveActiveBoardId(id);
    return true;
  };

  const createBoard = (board: WonderBoardDocument) => {
    if (!current || !replaceBoards([...current.boards.map((record) => record.board), board])) return false;
    switchBoard(board.id);
    return true;
  };

  return {
    start,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => state,
    updateBoard, switchBoard, createBoard, replaceBoards,
    retry: () => void flush(),
  };
}

const boardSession = createBoardSession();

export function useWonderBoards() {
  const state = useSyncExternalStore(boardSession.subscribe, boardSession.getSnapshot, boardSession.getSnapshot);
  useEffect(boardSession.start, []);
  return { ...state, ...boardSession };
}
