import type { FsrsCardState } from '@seed/schema';
import { resolveReviewTask } from './concept-catalogue';
import { MS_PER_DAY, retrievability } from './fsrs';

export function buildDueReviewQueue(cards: Record<string, FsrsCardState>, now: number, maxItems = 8, includePilot = false) {
  const due = Object.entries(cards)
    .filter(([, card]) => card.dueAt <= now)
    .map(([key, card]) => ({ key, card, r: retrievability((now - card.lastReviewAt) / MS_PER_DAY, card.stability) }))
    .sort((a, b) => a.card.dueAt - b.card.dueAt || a.r - b.r || a.key.localeCompare(b.key));
  const seen = new Set<string>();
  const queue: Array<{ cardKey: string; task: NonNullable<ReturnType<typeof resolveReviewTask>> }> = [];
  const pending: Array<{ cardKey: string; reason: 'missing-or-ambiguous-task' | 'shared-task' }> = [];
  let deferredCount = 0;
  for (const { key, card } of due) {
    const task = resolveReviewTask(card, key, includePilot);
    if (!task) {
      pending.push({ cardKey: key, reason: 'missing-or-ambiguous-task' });
    } else if (seen.has(task.exercise.id)) {
      pending.push({ cardKey: key, reason: 'shared-task' });
    } else if (queue.length < Math.max(0, maxItems)) {
      seen.add(task.exercise.id);
      queue.push({ cardKey: key, task });
    } else {
      deferredCount += 1;
    }
  }
  return { queue, pending, deferredCount, dueCount: due.length };
}
