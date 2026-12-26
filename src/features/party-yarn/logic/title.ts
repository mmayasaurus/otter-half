// From two sealed proposals and two picks to one title, and when a book may be bound (spec 4.7, 4.8). Pure.
import { normalizeGuess } from '@/kits/party-play-kit';
import { SOLO_BIND_MS } from '../config';
import type { MemberId, Pick3, TitleFrom, TitleInfo } from './types';

export const stitch = (pa: string, pb: string): string => `${pa}, or ${pb}`;
/** Titles in a script the normaliser does not know come back empty; compare those as they are. */
const same = (a: string, b: string): boolean => {
  const na = normalizeGuess(a);
  return na ? na === normalizeGuess(b) : a.toLowerCase() === b.toLowerCase();
};
export const areTwins = (pa: string | null, pb: string | null): boolean => pa !== null && pb !== null && same(pa, pb);
/** Two different titles: somebody has to choose. */
export const needsVote = (t: Pick<TitleInfo, 'pa' | 'pb'>): boolean => t.pa !== null && t.pb !== null && !same(t.pa, t.pb);

export function resolveTitle(i: { pa: string | null; pb: string | null; picks: readonly Pick3[]; fallback: string }): { title: string; from: TitleFrom } {
  const { pa, pb, picks, fallback } = i;
  if (pa === null && pb === null) return { title: fallback, from: 'dice' };
  if (pa === null || pb === null) return { title: (pa ?? pb)!, from: 'only' };
  if (same(pa, pb)) return { title: pa, from: 'twin' };
  if (picks.length > 0 && picks.every((p) => p === 'a')) return { title: pa, from: 'a' };
  if (picks.length > 0 && picks.every((p) => p === 'b')) return { title: pb, from: 'b' };
  return { title: stitch(pa, pb), from: 'stitch' };
}

export interface BindInput {
  told: boolean;
  toldAt: number;
  hasBook: boolean;
  drifted: boolean;
  /** at least one line by either of us is still in the story */
  hasKeptLine: boolean;
  title: TitleInfo;
  picks: Partial<Record<MemberId, Pick3>>;
  me: MemberId;
  partner: MemberId;
}
/** 'together' binds by itself, 'solo' is offered as a button, null is not yet. */
export function canBind(i: BindInput, now: number): 'together' | 'solo' | null {
  if (!i.told || i.hasBook || i.drifted || !i.hasKeptLine) return null;
  const bothPicked = Boolean(i.picks[i.me] && i.picks[i.partner]);
  if (i.title.revealed && (!needsVote(i.title) || bothPicked)) return 'together';
  const waited = now - i.toldAt >= SOLO_BIND_MS;
  return waited && i.title.mineSealed && (!i.title.revealed || i.picks[i.me]) ? 'solo' : null;
}
