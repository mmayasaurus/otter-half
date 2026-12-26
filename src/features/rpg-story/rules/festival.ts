// Toasts and names (spec 4.11). Pure transitions; undefined means "leave it as it is".
import { rollKey } from '@/kits/rpg-engine';
import { cleanName } from '@/kits/rpg-ui';
import { CARD, FEED, STRINGS } from '../strings';
import { FRAY, PAGE_V, realCast } from '../types';
import type { Cast, FestivalDoc, Id, MemberId, NameState, Offer } from '../types';
import { hatToss } from './pull';

export const TOAST_MAX = 80;
export const STAR_MAX = 18;
export const COUNT_FROM = 60;
const OFFERS_KEPT = 6;
const DAY = 86_400_000;
export const SHINE_AFTER = DAY;
export const CARD_AFTER = 7 * DAY;

export const newFestival = (chapterId: Id, runId: string, at: number): FestivalDoc => ({ v: PAGE_V, chapterId, runId, at });

/** One line, no control characters, at most 80. '' is a cup raised without words. */
export function cleanToast(raw: string): string {
  const tidy = cleanName(raw, 10_000);
  return Array.from(tidy).slice(0, TOAST_MAX).join('').trim();
}

export type ToastStage = 'mine-open' | 'mine-in' | 'both';
/** Both real partners' toasts have to be in; Fray's cup is always up. */
export function toastStage(f: FestivalDoc | undefined, cast: Cast, me: MemberId): ToastStage {
  const toasts = f?.toasts ?? {};
  if (!toasts[me]) return 'mine-open';
  return realCast(cast).every((id) => toasts[id]) ? 'both' : 'mine-in';
}
/** My toast can change until the other one is in. */
export const canEditToast = (f: FestivalDoc | undefined, cast: Cast, me: MemberId): boolean => toastStage(f, cast, me) !== 'both';

export const starOk = (raw: string): boolean => /[\p{L}\p{N}]/u.test(cleanName(raw, STAR_MAX));

export type StarTurn = 'open' | 'mine-stands' | 'theirs-stands' | 'settled';
export function starTurn(state: NameState | undefined, me: MemberId): StarTurn {
  if (state?.settled) return 'settled';
  const last = state?.offers.at(-1);
  return !last ? 'open' : last.by === me ? 'mine-stands' : 'theirs-stands';
}

/** Offers a name, counters my partner's, or replaces my own standing one. */
export function offer(state: NameState | undefined, by: MemberId, raw: string, at: number): NameState | undefined {
  const name = cleanName(raw, STAR_MAX);
  if (state?.settled || !starOk(name)) return undefined;
  const offers = state?.offers ?? [];
  const kept = offers.at(-1)?.by === by ? offers.slice(0, -1) : offers;
  return { offers: [...kept, { by, name, at }].slice(-OFFERS_KEPT) };
}

const latestOf = (offers: readonly Offer[], by: (id: MemberId) => boolean): Offer | undefined => [...offers].reverse().find((o) => by(o.by));
/** Both names go in the hat from the third offer on, and only when there are two people's names. */
export const canHat = (state: NameState | undefined, me: MemberId): boolean =>
  starTurn(state, me) === 'theirs-stands' && state!.offers.length >= 3 && latestOf(state!.offers, (id) => id === me) !== undefined;
export function drawFromHat(state: NameState, cast: Cast, seed: string, chapterId: Id): string | undefined {
  const names = cast.map((h) => latestOf(state.offers, (id) => id === h.id)?.name);
  if (names[0] === undefined || names[1] === undefined) return undefined;
  return names[hatToss(seed, rollKey('star', chapterId, state.offers.length, 'party', 'pick'))];
}

/** Whether the one who offered may let the name stand without an answer. */
export function canShine(state: NameState | undefined, me: MemberId, o: { now: number; alone: boolean; ashore: boolean }): boolean {
  if (starTurn(state, me) !== 'mine-stands') return false;
  return o.alone || o.ashore || o.now - state!.offers.at(-1)!.at >= SHINE_AFTER;
}

export const settle = (state: NameState | undefined, name: string, at: number): NameState | undefined =>
  (state?.settled ? undefined : { offers: state?.offers ?? [], settled: { name, at } });

/** Is there something at the party for this member still? */
export const openFor = (f: FestivalDoc | undefined, cast: Cast, id: MemberId, star: string | undefined): boolean =>
  id !== FRAY && (!f?.toasts?.[id] || (!star && !f?.star?.settled && starTurn(f?.star, id) !== 'mine-stands'));
export const partyOver = (f: FestivalDoc | undefined, cast: Cast, star: string | undefined): boolean =>
  realCast(cast).every((id) => f?.toasts?.[id]) && Boolean(star ?? f?.star?.settled);

/** The keepsake is made when everything is in, or a week later with whatever there is. */
export const cardReady = (f: FestivalDoc | undefined, cast: Cast, star: string | undefined, now: number): boolean =>
  f !== undefined && f.cardAt === undefined && (partyOver(f, cast, star) || now - f.at >= CARD_AFTER);

export function cardLines(f: FestivalDoc, cast: Cast, star: string | undefined, say: (t: string, v: Record<string, string>) => string): string[] {
  const names = cast.map((h) => cleanName(h.name) || STRINGS.somebody);
  const lines = [say(CARD.heroes, { a: names[0]!, b: names[1]! })];
  if (star) lines.push(say(CARD.star, { star }));
  cast.forEach((h, i) => {
    const toast = f.toasts?.[h.id];
    // toasts are printed as written: never through the template, which would shorten them like a name
    if (toast) lines.push(toast.text ? say(CARD.toast, { hero: names[i]!, text: '\ue000' }).replace('\ue000', () => toast.text) : say(CARD.cup, { hero: names[i]! }));
  });
  return lines.map((l) => Array.from(l).slice(0, 96).join('')).slice(0, 6);
}

/** The chapter's own feed line, without what cannot be said yet. */
export function tiedLine(authored: string | undefined, v: { a: string; b: string; region: string; star?: string }, say: (t: string, x: Record<string, string>) => string): string {
  const raw = authored ?? FEED.tied;
  const text = v.star ? raw : raw.split(/(?<=[.!?])\s+/).filter((s) => !s.includes('{star}')).join(' ');
  return say(text.trim() || FEED.tied, { a: v.a, b: v.b, region: v.region, ...(v.star ? { star: v.star } : {}) });
}
