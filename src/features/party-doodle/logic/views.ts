// What a round is to me right now, and small derived values (spec 3.3, 4.6, 4.10). Pure.
import { DAILY_PAID } from '../config';
import type { GalleryEntry, MemberId, RoundView } from './types';

export const utcDay = (at: number): string => new Date(at).toISOString().slice(0, 10);
export const utcMonth = (at: number): string => new Date(at).toISOString().slice(0, 7);
export function monthBefore(month: string, back = 1): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 - back, 1)).toISOString().slice(0, 7);
}
export const galleryColl = (month: string): string => `party-doodle.gallery.${month}`;
export const inkColl = (at: number): string => `party-doodle.ink.${utcDay(at)}`;

export type RoundScreenView = 'guess' | 'floating' | 'result' | 'gone' | 'resting';

export function roundView(r: RoundView, resting: ReadonlySet<string>): RoundScreenView {
  if (r.status === 'abandoned' || r.state.outcome === 'dropped') return 'gone';
  if (r.config.cardId && resting.has(r.config.cardId)) return 'resting';
  if (r.status === 'finished') return 'result';
  return r.iDraw ? 'floating' : 'guess';
}

export interface LobbyBuckets {
  /** waiting for my guess, oldest first */
  forMe: RoundView[];
  /** I drew it, it is finished and I have not seen the result; oldest first */
  cameBack: RoundView[];
  /** I drew it and it is still out there, newest first */
  floating: RoundView[];
}

/** `openSets`: my own rounds of a live set in progress belong to that set; one left for me to guess always shows. */
export function lobbyBuckets(rounds: readonly RoundView[], opts: {
  resting: ReadonlySet<string>; seen: ReadonlySet<string>; openSets: ReadonlySet<string>;
}): LobbyBuckets {
  const out: LobbyBuckets = { forMe: [], cameBack: [], floating: [] };
  for (const r of rounds) {
    const view = roundView(r, opts.resting);
    if (view === 'guess') out.forMe.push(r);
    else if (r.config.set && opts.openSets.has(r.config.set.id)) continue;
    else if (view === 'floating') out.floating.push(r);
    else if (view === 'result' && r.iDraw && !opts.seen.has(r.id)) out.cameBack.push(r);
  }
  out.forMe.sort((a, b) => a.startedAt - b.startedAt);
  out.cameBack.sort((a, b) => (a.finishedAt ?? 0) - (b.finishedAt ?? 0));
  out.floating.sort((a, b) => b.startedAt - a.startedAt);
  return out;
}

export function paidToday(entries: readonly Pick<GalleryEntry, 'paid'>[], me: MemberId, today: string): number {
  return entries.filter((e) => e.paid?.[me] === today).length;
}
export const tierFor = (outcome: GalleryEntry['outcome'], paid: number): 'quick' | 'none' =>
  (outcome === 'solved' && paid < DAILY_PAID ? 'quick' : 'none');
export const starsFor = (e: Pick<GalleryEntry, 'outcome' | 'hints'>): 0 | 1 | 2 =>
  (e.outcome !== 'solved' ? 0 : e.hints > 0 ? 1 : 2);
export const setStars = (solved: number, played: number): 0 | 1 | 2 =>
  (solved === 0 ? 0 : solved === played ? 2 : 1);
