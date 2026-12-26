// Dreams, pure: lists, the "What about this one?" pick, and what a stamp writes (spec 4.3, 4.4).
import { rng } from '@/core/gamekit';
import { diffDays, normalizeName, sortByPos } from '@/kits/us-plan-kit';
import type { KeepInput } from '@/kits/us-common-kit';
import { CREDIT_WINDOW_DAYS, DAY_MS, DONE_CARD_DAYS, SPOTLIGHT_RECENT, SPOTLIGHT_REST_DAYS } from '../constants';
import { dreamRef } from '../refs';
import type { Dream, LocalDay, MemberId, Row } from '../types';

export type DreamRow = Row<Dream>;
export type DoneRow = Row<Dream & { done: NonNullable<Dream['done']> }>;

export const isLive = (r: { data: { deletedAt?: number } }): boolean => r.data.deletedAt === undefined;
export const isDone = (r: DreamRow): r is DoneRow => r.data.done !== undefined;
const placed = <T extends { data: { pos: string } }>(rows: readonly (T & { id: string })[]): (T & { id: string })[] =>
  sortByPos(rows.map((row) => ({ id: row.id, pos: row.data.pos, row }))).map((x) => x.row);

export const liveDreams = (rows: readonly DreamRow[]): DreamRow[] => placed(rows.filter(isLive));
export const openDreams = (rows: readonly DreamRow[]): DreamRow[] => liveDreams(rows).filter((r) => !isDone(r));
const firstMark = (r: DoneRow): number => Math.min(...Object.values(r.data.done.marks));
/** Done dreams, oldest day first: the order the constellation is drawn in. */
export const doneDreams = (rows: readonly DreamRow[]): DoneRow[] =>
  rows.filter(isLive).filter(isDone).sort((a, b) => (a.data.done.day < b.data.done.day ? -1 : a.data.done.day > b.data.done.day ? 1 : firstMark(a) - firstMark(b) || (a.id < b.id ? -1 : 1)));

export const wantedByBoth = (d: Dream): boolean => Object.keys(d.wants).length > 1;
export const madeTogether = (d: Dream): boolean => Object.keys(d.done?.marks ?? {}).length > 1;
export const lastTouched = (d: Dream): number => Math.max(d.createdAt, d.editedAt ?? 0, ...Object.values(d.wants));

export const sameTitle = (rows: readonly DreamRow[], title: string): DreamRow | undefined => {
  const name = normalizeName(title);
  return name ? rows.find((r) => normalizeName(r.data.title) === name) : undefined;
};

/** Those not taken to Calendar in the last month; all of them when that leaves none. */
export function eligibleDreams(open: readonly DreamRow[], at: number): readonly DreamRow[] {
  const rested = open.filter((r) => r.data.sentAt === undefined || at - r.data.sentAt >= SPOTLIGHT_REST_DAYS * DAY_MS);
  return rested.length ? rested : open;
}

/** One dream to talk about, leaning towards those nobody touched for a while. Null when nothing is open. */
export function pickSpotlight(open: readonly DreamRow[], o: { at: number; seed: string | number; recent: readonly string[] }): DreamRow | null {
  if (open.length === 0) return null;
  const eligible = eligibleDreams(open, o.at);
  const fresh = eligible.filter((r) => !o.recent.includes(r.id));
  const pool = [...(fresh.length ? fresh : eligible)].sort((a, b) => lastTouched(a.data) - lastTouched(b.data) || (a.id < b.id ? -1 : 1));
  return rng(o.seed).pick(pool.slice(0, Math.max(3, Math.ceil(pool.length / 2))));
}
export const withRecent = (recent: readonly string[], id: string): string[] => [id, ...recent.filter((x) => x !== id)].slice(0, SPOTLIGHT_RECENT);

// ── doing one ────────────────────────────────────────────────────────────────────────────────────────────

export interface Stamp {
  day: LocalDay;
  line: string;
  /** a blob id, null to take mine away, undefined to leave it as it is */
  photo?: string | null;
}

/** The merge for my stamp, first or edited. The day is only written when there is none yet or I changed it. */
export function stampPatch(d: Dream, me: MemberId, s: Stamp, at: number): Record<string, unknown> {
  const side: Record<string, unknown> = { line: s.line || null };
  if (s.photo !== undefined) side.photo = s.photo;
  return {
    done: {
      ...(d.done?.day === s.day ? {} : { day: s.day }),
      marks: { [me]: d.done?.marks[me] ?? at },
      sides: { [me]: side },
    },
  };
}

/** Taking my stamp back. The last one to go puts the dream back in the sky. */
export function unstampPatch(d: Dream, me: MemberId): { patch: Record<string, unknown>; reopened: boolean } | null {
  if (d.done?.marks[me] === undefined) return null;
  const reopened = Object.keys(d.done.marks).length === 1;
  return { reopened, patch: { done: reopened ? null : { marks: { [me]: null }, sides: { [me]: null } } } };
}

/** The keepsake of a done dream, always built from the dream itself, so repeating it is harmless. */
export function keepInputOf(id: string, d: Dream): KeepInput | null {
  if (!d.done) return null;
  const { day, marks, sides = {} } = d.done;
  const who = Object.keys(marks).sort((a, b) => marks[a] - marks[b] || (a < b ? -1 : 1));
  const lines: Record<MemberId, string> = {};
  for (const m of who) if (sides[m]?.line) lines[m] = sides[m].line;
  return {
    kind: 'dream', day, title: d.title, by: who.length > 1 ? 'both' : who[0], source: dreamRef(id, d.title), sides: lines,
    photos: who.flatMap((m) => sides[m]?.photo ?? []),
  };
}

/** Does the scrapbook still say what the dream says, once both have stamped it? */
export function needsSettling(d: Dream, kept: { by: string; day: string } | undefined): boolean {
  return kept !== undefined && madeTogether(d) && (kept.by !== 'both' || kept.day !== d.done?.day);
}

/** Dreams that owe this phone its part of the reward. */
export function toCredit(rows: readonly DreamRow[], credited: Readonly<Record<string, number>>, at: number): DoneRow[] {
  return doneDreams(rows).filter((r) => madeTogether(r.data) && credited[r.id] === undefined
    && at - Math.max(...Object.values(r.data.done.marks)) <= CREDIT_WINDOW_DAYS * DAY_MS);
}
export const isQuiet = (day: LocalDay, today: LocalDay, after: number): boolean => diffDays(today, day) > after;

/** "Were you there too?": stamped by my partner within two weeks, not by me, and I have not said "not me". */
export function askedOfMe(rows: readonly DreamRow[], me: MemberId, notMe: Readonly<Record<string, number>>, at: number): DoneRow | null {
  return doneDreams(rows)
    .filter((r) => r.data.done.marks[me] === undefined && notMe[r.id] === undefined && at - firstMark(r) <= DONE_CARD_DAYS * DAY_MS)
    .sort((a, b) => firstMark(b) - firstMark(a))[0] ?? null;
}

/** A `{ id: time }` setting without its old entries. The same object when nothing goes. */
export function pruned(map: Readonly<Record<string, number>>, at: number, days: number): Record<string, number> {
  const kept = Object.entries(map).filter(([, t]) => at - t <= days * DAY_MS);
  return kept.length === Object.keys(map).length ? map : Object.fromEntries(kept);
}
