import type { WonderStroke } from '@seed/schema';

type PositionedStroke = { index: number; stroke: WonderStroke };

export type WonderEditKind = 'draw' | 'erase_stroke' | 'erase_region' | 'create_text' | 'edit_text' |
  'delete' | 'move' | 'resize' | 'group';

export interface WonderStrokeEdit {
  kind: WonderEditKind;
  affectedIds: Set<string>;
  before: PositionedStroke[];
  after: PositionedStroke[];
}

export function describeWonderStrokeEdit(
  kind: WonderEditKind,
  before: readonly WonderStroke[],
  after: readonly WonderStroke[]
): WonderStrokeEdit | undefined {
  const oldById = new Map(before.map((stroke) => [stroke.id, stroke]));
  const newById = new Map(after.map((stroke) => [stroke.id, stroke]));
  const affectedIds = new Set<string>();
  const collect = (strokes: readonly WonderStroke[], other: typeof oldById) =>
    strokes.flatMap((stroke, index) => {
      if (other.get(stroke.id) === stroke) return [];
      affectedIds.add(stroke.id);
      return [{ index, stroke }];
    });
  const prior = collect(before, newById);
  const following = collect(after, oldById);
  if (!affectedIds.size) return undefined;
  return { kind, affectedIds, before: prior, after: following };
}

export function replayWonderStrokeEdit(
  strokes: readonly WonderStroke[],
  edit: WonderStrokeEdit,
  undo: boolean,
  revision: number
): WonderStroke[] {
  const result = strokes.filter((stroke) => !edit.affectedIds.has(stroke.id));
  for (const { index, stroke } of undo ? edit.before : edit.after) {
    result.splice(index, 0, { ...stroke, revision });
  }
  return result;
}
