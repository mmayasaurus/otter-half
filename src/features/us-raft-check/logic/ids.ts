// Check ids and "which check does my half belong to" (spec 4.1, 4.2). Pure.
import type { Check, LocalDay, MemberId, Mode, Week } from '../types';

export const DAY_MS = 86_400_000;
export const WEEK_MS = 7 * DAY_MS;

export const ownId = (week: Week, n: number): string => `${week}-${n}`;
export const roomId = (week: Week, n: number): string => `${week}-r${n}`;
export const topicIdOf = (checkId: string, member: MemberId): string => `${checkId}.${member}`;

/** null for anything that is not one of this module's ids (a later version's `-l1` included). */
export function parseId(id: string): { week: Week; n: number; mode: Mode } | null {
  const m = /^(\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3]))-(r?)([1-9]\d{0,3})$/.exec(id);
  return m ? { week: m[1], n: Number(m[3]), mode: m[2] ? 'room' : 'own' } : null;
}
/** A topic id is `<checkId>.<memberId>`; check ids never contain a dot. */
export function parseTopicId(id: string): { checkId: string; member: MemberId } | null {
  const dot = id.indexOf('.');
  if (dot < 0 || dot === id.length - 1 || !parseId(id.slice(0, dot))) return null;
  return { checkId: id.slice(0, dot), member: id.slice(dot + 1) };
}

/** The Monday an ISO week starts on. Week 1 is the week that holds 4 January. */
export function mondayOf(week: Week): LocalDay {
  const year = Number(week.slice(0, 4));
  const jan4 = Date.UTC(year, 0, 4);
  const monday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY_MS;
  return new Date(monday + (Number(week.slice(6)) - 1) * WEEK_MS).toISOString().slice(0, 10);
}

/** Newest first by week, then by number. Total for any two ids, so both phones sort alike. */
export function byNewest(a: Check, b: Check): number {
  if (a.data.week !== b.data.week) return a.data.week < b.data.week ? 1 : -1;
  return b.data.n - a.data.n || (a.id < b.id ? 1 : -1);
}

const at = (c: Check, who: MemberId): number | undefined => c.data.at?.[who];
const isOwn = (c: Check): boolean => c.data.mode === 'own' && !c.data.deletedAt;

/** The partner's half that mine would join: theirs in, mine not, at most a week old. Newest first. */
export function answerable(checks: readonly Check[], me: MemberId, partner: MemberId | undefined, now: number): Check | null {
  if (!partner) return null;
  return [...checks].sort(byNewest).find((c) => {
    const theirs = at(c, partner);
    return isOwn(c) && theirs !== undefined && at(c, me) === undefined && now - theirs <= WEEK_MS;
  }) ?? null;
}

const nextN = (checks: readonly Check[], week: Week, mode: Mode): number =>
  checks.reduce((n, c) => (c.data.mode === mode && c.data.week === week ? Math.max(n, c.data.n) : n), 0) + 1;

/** Where a new half goes. `wanted` is ?for=: any existing check without a half of mine, however old. */
export function targetOwnId(checks: readonly Check[], me: MemberId, partner: MemberId | undefined, week: Week, now: number, wanted?: string | null): string {
  const asked = wanted ? checks.find((c) => c.id === wanted) : undefined;
  if (asked && isOwn(asked) && at(asked, me) === undefined) return asked.id;
  const theirs = answerable(checks, me, partner, now);
  if (theirs) return theirs.id;
  const empty = [...checks].sort(byNewest).find((c) => isOwn(c) && c.data.week === week && Object.keys(c.data.at ?? {}).length === 0);
  return empty?.id ?? ownId(week, nextN(checks, week, 'own'));
}

export const nextRoomId = (checks: readonly Check[], week: Week): string => roomId(week, nextN(checks, week, 'room'));
