// Letting the tide take the board, and bringing it back (spec 4.12). Pure plans; store.ts sends them.
import type { BatchOp } from '@/core/sdk';
import type { BoardState, Item, KindCounts, Wash, WashDoc } from './types';
import { isOnBoard } from './layout';

export const COLL = {
  items: 'us-board.items',
  archive: 'us-board.archive',
  state: 'us-board.state',
} as const;
export const STATE_ID = 'main';
export const inkColl = (doodleId: string): string => `us-board.ink.${doodleId}`;

export const UNDO_MS = 24 * 3_600_000;
/** 60 regular pins plus the doodle notes that may exceed it, and room for the two bookkeeping writes. */
const MAX_WASHED = 98;

export function kindCounts(items: readonly Item[]): KindCounts {
  const out: KindCounts = { note: 0, doodle: 0, photo: 0, sticker: 0 };
  for (const it of items) out[it.kind]++;
  return out;
}

export function planWash(input: {
  items: readonly Item[];
  state: { data: BoardState; rev: number } | undefined;
  washId: string;
  at: number;
  me: string;
  height: number;
}): { doc: WashDoc; items: Item[]; ops: BatchOp[] } | null {
  const items = input.items.filter(isOnBoard).slice(0, MAX_WASHED);
  if (items.length === 0) return null;
  const { at, me, washId, state, height } = input;
  const doc: WashDoc = { at, by: me, from: Math.min(at, ...items.map((i) => i.pinnedAt)), n: items.length, kinds: kindCounts(items), height };
  const ops: BatchOp[] = [
    {
      op: 'merge',
      coll: COLL.state,
      id: STATE_ID,
      patch: { epoch: (state?.data.epoch ?? 0) + 1, lastWashId: washId, lastWashAt: at },
      opts: { ifRev: state?.rev ?? 0 },
    },
    { op: 'set', coll: COLL.archive, id: washId, data: { ...doc, kinds: { ...doc.kinds } } },
    ...items.map((it): BatchOp => ({ op: 'merge', coll: COLL.items, id: it.id, patch: { washId, washedAt: at } })),
  ];
  return { doc, items, ops };
}

export const canUndo = (wash: Pick<WashDoc, 'at' | 'undoneAt'>, at: number): boolean => !wash.undoneAt && at < wash.at + UNDO_MS;

/** What still belongs to a wash. Pinned-back items have left it; unpinned ones are in the other drawer. */
export const washedItems = (items: readonly Item[], washId: string): Item[] => items.filter((i) => i.washId === washId && !i.deletedAt);

export function planUndo(wash: { id: string; rev: number }, items: readonly Item[], at: number, me: string): BatchOp[] {
  return [
    { op: 'merge', coll: COLL.archive, id: wash.id, patch: { undoneAt: at, undoneBy: me }, opts: { ifRev: wash.rev } },
    ...items
      .filter((i) => i.washId === wash.id)
      .map((it): BatchOp => ({ op: 'merge', coll: COLL.items, id: it.id, patch: { washId: null, washedAt: null } })),
  ];
}

/** The archive list: newest first, without washes that were undone or have been emptied pin by pin. */
export function listWashes(washes: readonly Wash[], items: readonly Item[]): Wash[] {
  return washes.filter((w) => !w.undoneAt && washedItems(items, w.id).length > 0).sort((a, b) => b.at - a.at);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '3 – 25 Dec 2026', from two local days ('YYYY-MM-DD'). */
export function washLabel(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const end = `${td} ${MONTHS[tm - 1]} ${ty}`;
  if (from === to) return end;
  if (fy !== ty) return `${fd} ${MONTHS[fm - 1]} ${fy} – ${end}`;
  if (fm !== tm) return `${fd} ${MONTHS[fm - 1]} – ${end}`;
  return `${fd} – ${end}`;
}
