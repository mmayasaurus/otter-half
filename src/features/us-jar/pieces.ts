// Where a piece of sea glass is, and who may do what with it (spec 4.2, 4.3). Pure.
import { canOpenThanks, type LocalDay, type MemberId, type ThanksView } from '@/kits/us-common-kit';
import { isJarDay } from './jarDays';

export type Place = 'mosaic' | 'chip' | 'held' | 'due' | 'fresh';

export function placeOf(t: ThanksView, today: LocalDay): Place {
  if (t.openedAt) return 'mosaic';
  if (t.kind === 'stamp') return 'chip';
  if (!t.holdForJarDay) return 'fresh';
  return canOpenThanks(t, today) ? 'due' : 'held';
}

/** Oldest first, the id breaking ties, so both phones agree. */
export const byWritten = (a: ThanksView, b: ThanksView): number => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export interface Mine {
  due: ThanksView[];
  fresh: ThanksView[];
  chips: ThanksView[];
  held: ThanksView[];
}

/** Everything addressed to me that is still in the jar, sorted into its places, oldest first. */
export function mineOf(all: readonly ThanksView[], me: MemberId, today: LocalDay): Mine {
  const mine: Mine = { due: [], fresh: [], chips: [], held: [] };
  for (const t of [...all].sort(byWritten)) {
    if (t.to !== me) continue;
    const place = placeOf(t, today);
    if (place === 'due') mine.due.push(t);
    else if (place === 'fresh') mine.fresh.push(t);
    else if (place === 'chip') mine.chips.push(t);
    else if (place === 'held') mine.held.push(t);
  }
  return mine;
}

/** The For you tray: what can be turned over at any hour. */
export const trayOf = (mine: Mine): ThanksView[] => [...mine.fresh, ...mine.chips].sort(byWritten);

/** Everything the vessel draws: every piece not yet turned over, from both partners. */
export const inJar = (all: readonly ThanksView[]): ThanksView[] => all.filter((t) => !t.openedAt).sort(byWritten);

/** Notes I gave that are still in the jar, oldest first. */
export const yoursInJar = (all: readonly ThanksView[], me: MemberId): ThanksView[] =>
  all.filter((t) => t.from === me && t.kind === 'note' && !t.openedAt).sort(byWritten);

export const JUST_LANDED_MS = 7 * 86_400_000;

/** Up to three pieces turned over in the last seven days, newest first. */
export const justLanded = (all: readonly ThanksView[], nowMs: number): ThanksView[] =>
  all
    .filter((t) => t.openedAt !== undefined && t.openedAt >= nowMs - JUST_LANDED_MS)
    .sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0) || (a.id < b.id ? 1 : -1))
    .slice(0, 3);

/** Is a pour offered to me? Due notes always; on jar day anything of mine at all. */
export function pourOffered(mine: Mine, today: LocalDay, jarDay: number): boolean {
  if (mine.due.length > 0) return true;
  return isJarDay(today, jarDay) && mine.fresh.length + mine.chips.length > 0;
}

export const PART_KEYS = ['did', 'says', 'meant'] as const;
export type PartKey = (typeof PART_KEYS)[number];

/** The words of a note as one text: the quick text, or the filled parts on lines of their own. */
export function flat(t: Pick<ThanksView, 'text' | 'parts'>): string {
  if (t.text) return t.text;
  return PART_KEYS.map((k) => t.parts?.[k]).filter((s): s is string => Boolean(s)).join('\n');
}

/** Only a piece's reader can turn it over, and only once it may be opened. */
export const canTurn = (t: ThanksView, me: MemberId, today: LocalDay): boolean =>
  t.to === me && !t.openedAt && canOpenThanks(t, today);
