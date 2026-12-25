// The Kept drawer: order and the size limit. Pure.
import { KEPT_MAX } from '../limits';
import type { KeptDoc, Row } from '../types';

export type KeptTab = 'notes' | 'coupons' | 'words';
const TAB_KIND: Record<KeptTab, KeptDoc['kind']> = { notes: 'note', coupons: 'coupon', words: 'word' };
export const isKeptTab = (v: unknown): v is KeptTab => v === 'notes' || v === 'coupons' || v === 'words';

const newestFirst = (a: Row<KeptDoc>, b: Row<KeptDoc>): number => b.data.at - a.data.at || (a.id < b.id ? 1 : -1);

/** Pinned first, then newest first. */
export const keptFor = <T extends Row<KeptDoc>>(rows: readonly T[], tab: KeptTab): T[] =>
  rows.filter((r) => r.data.kind === TAB_KIND[tab])
    .sort((a, b) => Number(b.data.pinned === true) - Number(a.data.pinned === true) || newestFirst(a, b));

/** The oldest unpinned papers beyond the limit. */
export function overflowKept(rows: readonly Row<KeptDoc>[], max = KEPT_MAX): string[] {
  if (rows.length <= max) return [];
  return rows.filter((r) => !r.data.pinned).sort((a, b) => -newestFirst(a, b)).slice(0, rows.length - max).map((r) => r.id);
}
