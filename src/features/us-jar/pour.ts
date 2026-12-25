// Jar day: phases, the spill and the together moment (spec 4.5, 4.6). Pure.
import type { LocalDay, MemberId, ThanksView } from '@/kits/us-common-kit';
import { byWritten, placeOf } from './pieces';

/** `us-jar.openings`, one document per pour day. */
export interface OpeningDoc {
  day: LocalDay;
  firstTipAt: number;
  tips: Partial<Record<MemberId, number>>;
  together?: true;
}

export type Phase = 'rim' | 'pouring' | 'done';

/** Pieces turned over from this instant on belong to this visit to the pour. */
export function sinceOf(opening: Pick<OpeningDoc, 'firstTipAt'> | undefined, mountedAt: number, startOfToday: number): number {
  return Math.max(opening?.firstTipAt ?? mountedAt, startOfToday);
}

export function phaseOf(opening: Pick<OpeningDoc, 'tips'> | undefined, me: MemberId, startOfToday: number, faceDown: number): Phase {
  const tipped = opening?.tips?.[me];
  if (tipped === undefined || tipped < startOfToday) return 'rim';
  return faceDown > 0 ? 'pouring' : 'done';
}

export interface Handful {
  to: MemberId;
  chips: ThanksView[];
}
export interface Spill {
  notes: ThanksView[];
  /** At most one per receiver, mine first. */
  handfuls: Handful[];
  all: ThanksView[];
}

/** What lies on the table: everything openable for the viewers, plus what this pour has already turned over. */
export function spillOf(all: readonly ThanksView[], viewers: readonly MemberId[], today: LocalDay, since: number): Spill {
  const seen = all
    .filter((t) => viewers.includes(t.to))
    .filter((t) => {
      if (t.openedAt !== undefined) return t.openedAt >= since;
      return placeOf(t, today) !== 'held';
    })
    .sort(byWritten);
  const handfuls = viewers
    .map((to) => ({ to, chips: seen.filter((t) => t.kind === 'stamp' && t.to === to) }))
    .filter((h) => h.chips.length > 0);
  return { notes: seen.filter((t) => t.kind === 'note'), handfuls, all: seen };
}

export const faceDownCount = (spill: Spill): number => spill.all.filter((t) => t.openedAt === undefined).length;
export const turnedCount = (spill: Spill): number => spill.all.length - faceDownCount(spill);

export type Next = { kind: 'note'; id: string } | { kind: 'handful' } | null;

/** The one thing a member turns over next: their oldest face-down note, then their handful. */
export function nextFor(spill: Spill, member: MemberId): Next {
  const note = spill.notes.find((t) => t.to === member && t.openedAt === undefined);
  if (note) return { kind: 'note', id: note.id };
  const handful = spill.handfuls.find((h) => h.to === member && h.chips.some((t) => t.openedAt === undefined));
  return handful ? { kind: 'handful' } : null;
}

/** Both of us are at this pour, and at least one piece of it has been turned over. */
export function togetherNow(partnerHere: boolean, spill: Spill, since: number): boolean {
  return partnerHere && spill.all.some((t) => t.openedAt !== undefined && t.openedAt >= since);
}

export const CHIMES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] as const;

/** The note for the n-th piece turned over in a pour (0 first): a rising scale that starts again. */
export const chimeFor = (turned: number): number => CHIMES[((Math.trunc(turned) % CHIMES.length) + CHIMES.length) % CHIMES.length];
