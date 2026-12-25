// Capsule rules, pure (spec 4.13 and 4.14).
import { DAY, LIMITS, type Capsule, type CapsuleHalf, type CapsuleRow, type LocalDay } from './model';
import { addDays, dayDiff, zonedInstant } from './time';

const MD_RE = /^(\d{2})-(\d{2})$/;
const LONGEST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function isMonthDay(md: unknown): md is string {
  const m = typeof md === 'string' ? MD_RE.exec(md) : null;
  if (!m) return false;
  const month = Number(m[1]);
  return month >= 1 && month <= 12 && Number(m[2]) >= 1 && Number(m[2]) <= LONGEST[month - 1];
}
export const monthDayOf = (day: LocalDay): string => day.slice(5);
const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const yearOf = (day: LocalDay): number => Number(day.slice(0, 4));

/** That month-day in that year; 29 February falls on the 28th when there is none. */
export function occ(md: string, year: number): LocalDay {
  return `${String(year).padStart(4, '0')}-${md === '02-29' && !isLeap(year) ? '02-28' : md}`;
}
/** The latest capsule day on or before `today`. */
export function cycleStart(md: string, today: LocalDay): LocalDay {
  const y = yearOf(today);
  const here = occ(md, y);
  return here <= today ? here : occ(md, y - 1);
}
/** The first capsule day after `today`. */
export function nextStart(md: string, today: LocalDay): LocalDay {
  const y = yearOf(today);
  const here = occ(md, y);
  return here > today ? here : occ(md, y + 1);
}

export interface Season { id: string; startDay: LocalDay; openDay: LocalDay }
export function seasonStarting(md: string, start: LocalDay): Season {
  return { id: `y${yearOf(start)}`, startDay: start, openDay: occ(md, yearOf(start) + 1) };
}
/** The season `today` lies in, or null between seasons. */
export function seasonOf(md: string, today: LocalDay): Season | null {
  const next = nextStart(md, today);
  if (dayDiff(today, next) <= LIMITS.seasonBefore) return seasonStarting(md, next);
  const start = cycleStart(md, today);
  if (dayDiff(start, today) <= LIMITS.seasonAfter) return seasonStarting(md, start);
  return null;
}
export const nextSeasonOpens = (md: string, today: LocalDay): LocalDay => addDays(nextStart(md, today), -LIMITS.seasonBefore);

export function yearCapsule(s: Season, o: { tz: string; me: string; now: number }): Capsule {
  return {
    v: 1, kind: 'year', title: `${yearOf(s.startDay)} Year Capsule`, startDay: s.startDay, openDay: s.openDay,
    openAt: zonedInstant(s.openDay, '00:00', o.tz), promptSet: 1, createdBy: o.me, createdAt: o.now, opened: {},
  };
}
export const openInstant = (c: Pick<Capsule, 'openAt' | 'openDay'>): number => c.openAt ?? Date.parse(`${c.openDay}T00:00:00Z`);

/** Where my half stands. `soft`: sealed less than a week ago, still mine to read and tweak. */
export type HalfState = 'none' | 'soft' | 'set';
export function halfState(mine: { sealedAt: number; locked: boolean } | undefined, now: number): HalfState {
  if (!mine) return 'none';
  return !mine.locked && now - mine.sealedAt < LIMITS.softWaxMs ? 'soft' : 'set';
}
export const canSealHalf = (openAt: number, now: number): boolean => now < openAt - LIMITS.sealCutoffMs;
export const hasAnswer = (h: CapsuleHalf | undefined): boolean => !!h && Object.values(h.answers).some((a) => /\S/.test(a ?? ''));

export type YearCard =
  | { kind: 'setup' }
  | { kind: 'write'; capsule: CapsuleRow }
  | { kind: 'soft'; capsule: CapsuleRow }
  | { kind: 'sealed'; capsule: CapsuleRow; daysLeft: number }
  /** too late to add a half, not open yet */
  | { kind: 'closing'; capsule: CapsuleRow; daysLeft: number }
  | { kind: 'season'; season: Season }
  | { kind: 'off'; opensOn: LocalDay };
export interface YearView {
  ready: CapsuleRow[];
  current: YearCard;
  /** a new season that has begun while last year's capsule still has a few days to go */
  also: YearCard | null;
  opened: CapsuleRow[];
}
export interface YearCtx {
  md: string | null;
  today: LocalDay;
  now: number;
  me: string;
  /** every capsule record; other kinds are ignored */
  capsules: CapsuleRow[];
  half(capsuleId: string): HalfState;
}
const newestStart = (a: CapsuleRow, b: CapsuleRow): number => (a.startDay < b.startDay ? 1 : a.startDay > b.startDay ? -1 : 0);

export function yearView(c: YearCtx): YearView {
  const years = c.capsules.filter((x) => x.kind === 'year' && x.deletedAt == null).sort(newestStart);
  const isOpen = (x: CapsuleRow): boolean => c.now >= openInstant(x);
  const ready = years.filter((x) => isOpen(x) && x.opened[c.me] === undefined);
  const opened = years.filter((x) => isOpen(x) && x.opened[c.me] !== undefined);
  if (!isMonthDay(c.md)) return { ready, current: { kind: 'setup' }, also: null, opened };

  const season = seasonOf(c.md, c.today);
  const thisSeason = season ? years.find((x) => x.id === season.id && !isOpen(x)) : undefined;
  const capsule = thisSeason ?? years.find((x) => !isOpen(x));
  const seasonIsFree = season !== null && !years.some((x) => x.id === season.id);
  if (capsule) {
    const daysLeft = Math.max(0, dayDiff(c.today, capsule.openDay));
    const half = c.half(capsule.id);
    const current: YearCard = half === 'soft' ? { kind: 'soft', capsule }
      : half === 'set' ? { kind: 'sealed', capsule, daysLeft }
      : canSealHalf(openInstant(capsule), c.now) ? { kind: 'write', capsule }
      : { kind: 'closing', capsule, daysLeft };
    return { ready, current, also: seasonIsFree && season ? { kind: 'season', season } : null, opened };
  }
  if (season && seasonIsFree) return { ready, current: { kind: 'season', season }, also: null, opened };
  return { ready, current: { kind: 'off', opensOn: nextSeasonOpens(c.md, c.today) }, also: null, opened };
}

export type CustomState = 'filling' | 'ready' | 'opened';
export function customView(c: Capsule, today: LocalDay, me: string): CustomState {
  if (today < c.openDay) return 'filling';
  return c.opened[me] === undefined ? 'ready' : 'opened';
}
/** Capsules sealed for less than a month pay nothing. */
export const isShort = (c: Pick<Capsule, 'startDay' | 'openDay'>): boolean => dayDiff(c.startDay, c.openDay) < 30;
export const bothOpened = (c: Pick<Capsule, 'opened'>, me: string, partner: string | undefined): boolean =>
  partner !== undefined && c.opened[me] !== undefined && c.opened[partner] !== undefined;

/** Has a capsule I have not opened come due? */
export function capsuleReady(capsules: CapsuleRow[], o: { me: string; now: number; today: LocalDay }): boolean {
  return capsules.some((c) => c.deletedAt == null && c.opened[o.me] === undefined
    && (c.kind === 'year' ? o.now >= openInstant(c) : o.today >= c.openDay));
}
/** Capsules I should tell my partner about: open now, for less than two weeks, and not opened by them. */
export function dueCapsuleNotices(capsules: CapsuleRow[], o: { partner: string; now: number; today: LocalDay }): CapsuleRow[] {
  return capsules.filter((c) => {
    if (c.deletedAt != null || c.opened[o.partner] !== undefined) return false;
    if (c.kind === 'custom') return o.today >= c.openDay && dayDiff(c.openDay, o.today) * DAY <= LIMITS.readyWindowMs;
    const at = openInstant(c);
    return o.now >= at && o.now - at <= LIMITS.readyWindowMs;
  });
}
export const recentlySunk = (c: Capsule, now: number): boolean => c.deletedAt != null && now - c.deletedAt <= LIMITS.removedMs;
