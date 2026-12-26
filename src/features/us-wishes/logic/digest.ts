// One notification for five new dreams, not five (spec 4.9). Pure: what is pending, whether to send, what it says.
import { DIGEST_GAP_MS, DIGEST_WAIT_MS, FEATURE } from '../constants';
import type { MemberId } from '../types';
import type { DreamRow } from './dreams';
import type { WishRow } from './wishes';

export interface Told { upTo: number; sentAt: number }
export type ToldSetting = Partial<Record<'dreams' | 'hints', Told>>;
export interface Pending { id: string; title: string; at: number }

/** Nothing from before my partner joined counts, so nobody is greeted by a backlog. */
export const since = (told: Told | undefined, partnerJoinedAt: number): number => Math.max(told?.upTo ?? 0, partnerJoinedAt);

const byTime = (a: Pending, b: Pending): number => a.at - b.at || (a.id < b.id ? -1 : 1);
export const pendingDreams = (open: readonly DreamRow[], me: MemberId, after: number): Pending[] =>
  open.filter((r) => r.data.by === me && r.data.createdAt > after).map((r) => ({ id: r.id, title: r.data.title, at: r.data.createdAt })).sort(byTime);
export const pendingHints = (myOpen: readonly WishRow[], after: number): Pending[] =>
  myOpen.flatMap((r) => (r.data.hintAt !== undefined && r.data.hintAt > after ? [{ id: r.id, title: r.data.title, at: r.data.hintAt }] : [])).sort(byTime);

/**
 * `settled`: Wishes was just opened, or is being left, so there is no point in waiting for more. Otherwise the last
 * change must be 90 seconds old. Either way three hours pass between two of the same kind.
 */
export function decideDigest(pending: readonly Pending[], told: Told | undefined, at: number, settled: boolean): { send: false } | { send: true; told: Told } {
  const newest = pending.at(-1);
  if (!newest) return { send: false };
  if (told && at - told.sentAt < DIGEST_GAP_MS) return { send: false };
  if (!settled && at - newest.at < DIGEST_WAIT_MS) return { send: false };
  return { send: true, told: { upTo: newest.at, sentAt: at } };
}

export const digestKey = (kind: 'dreams' | 'hints', member: MemberId): string => `${FEATURE}:${kind}:${member}`;

export function digestText(kind: 'dreams' | 'hints', name: string, pending: readonly Pending[]): { title: string; body: string } {
  const n = pending.length;
  // A hint never names the wish: this may light up on a screen in front of other people.
  if (kind === 'hints') return { title: n === 1 ? `${name} left a hint` : `${name} left ${n} hints`, body: 'Something on their wishlist says hint hint.' };
  if (n === 1) return { title: `${name} put a new dream up`, body: pending[0].title };
  const [first, second] = pending;
  return { title: `${name} put ${n} new dreams up`, body: `${first.title}, ${second.title}${n > 2 ? ` and ${n - 2} more` : ''}` };
}
