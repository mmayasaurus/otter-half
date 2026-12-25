// Builders for the unit tests only.
import type { ClearDoc, InkRow, Item, ItemOf, PenId } from './types';

const base = (id: string, by: string, at: number) => ({
  id, pending: false, x: 500, y: 500, w: 340, rot: 0, z: at, by, pinnedAt: at, freshAt: at, freshBy: by,
});

export const note = (id: string, by: string, at: number, more: Partial<ItemOf<'note'>> = {}): Item => ({
  ...base(id, by, at), kind: 'note', text: 'Soup is on', color: 'coral', ...more,
});
export const doodle = (id: string, by: string, at: number, more: Partial<ItemOf<'doodle'>> = {}): Item => ({
  ...base(id, by, at), kind: 'doodle', w: 400, ...more,
});
export const photo = (id: string, by: string, at: number, more: Partial<ItemOf<'photo'>> = {}): Item => ({
  ...base(id, by, at), kind: 'photo', w: 400, blob: `blob-${id}`, pw: 1600, ph: 1200, ...more,
});

export const stroke = (id: string, by: string, more: { pen?: PenId | 'eraser'; at?: number; h?: true } = {}): InkRow => ({
  id, by, at: more.at ?? 1000, pen: more.pen ?? 'ink', w: 2, p: 'AAAA', ...(more.h ? { h: true as const } : {}),
});
export const clear = (id: string, by: string, more: Partial<ClearDoc> = {}): InkRow => ({ id, by, at: 1000, k: 'clear', ...more });
