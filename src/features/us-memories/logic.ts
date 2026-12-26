// Every rule of Driftwood as a pure function of its arguments (spec section 4). No clock, no storage, no React.
import { onThisDay, type Keepsake, type LocalDay, type MemberId } from '@/kits/us-common-kit';
import type { PairState } from '@/kits/us-seal-kit';
import {
  CAPTION_MAX, FORM_KINDS, KINDS, RESURFACE_CHANCE, RESURFACE_COOLDOWN, RESURFACE_MIN_AGE, SIDE_MAX, TITLE_MAX, isOwn, kindInfo,
  type ChipId, type FormKind, type KeepsakeMeta, type Laugh, type MemoryInput, type SideBody, type VaultEntry,
} from './model';

export type Pair = PairState<SideBody>;

// ------------------------------------------------------------------------------------------------ calendar

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface Ymd { y: number; m: number; d: number }
const lastDayOf = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function parseDay(day: string): Ymd | null {
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!hit) return null;
  const [y, m, d] = [Number(hit[1]), Number(hit[2]), Number(hit[3])];
  return m >= 1 && m <= 12 && d >= 1 && d <= lastDayOf(y, m) ? { y, m, d } : null;
}
const pad = (n: number, w = 2): string => String(n).padStart(w, '0');
const ordinal = ({ y, m, d }: Ymd): number => Date.UTC(y, m - 1, d) / DAY_MS;

/** Whole calendar days from `a` to `b`; positive when `b` is later. NaN when either is not a day. */
export function daysBetween(a: LocalDay, b: LocalDay): number {
  const [from, to] = [parseDay(a), parseDay(b)];
  return from && to ? ordinal(to) - ordinal(from) : Number.NaN;
}

/** The same day of the month `n` months later, held at the month's last day. Works on calendar fields only. */
export function addMonthsDay(day: LocalDay, n: number): LocalDay {
  const p = parseDay(day);
  if (!p) return day;
  const total = p.y * 12 + p.m - 1 + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return `${pad(y, 4)}-${pad(m)}-${pad(Math.min(p.d, lastDayOf(y, m)))}`;
}

export function addDays(day: LocalDay, n: number): LocalDay {
  const d = parseDay(day);
  return d ? new Date(Date.UTC(d.y, d.m - 1, d.d + n)).toISOString().slice(0, 10) : day;
}
/** 'Today', 'Yesterday', '5 days ago', then the day itself. */
export function agoLabel(day: LocalDay, today: LocalDay): string {
  const n = daysBetween(day, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n > 1 && n < 7) return `${n} days ago`;
  return longDay(day, day.slice(0, 4) !== today.slice(0, 4)).replace(/^\w+ /, '');
}

/** 'Saturday 12 December 2026' */
export function longDay(day: LocalDay, year = true): string {
  const p = parseDay(day);
  if (!p) return day;
  const weekday = WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  return `${weekday} ${p.d} ${MONTHS[p.m - 1]}${year ? ` ${p.y}` : ''}`;
}
/** 'Sat 12' */
export function shortDay(day: LocalDay): string {
  const [weekday = '', d = ''] = longDay(day, false).split(' ');
  return `${weekday.slice(0, 3)} ${d}`;
}
/** '2026-12' → 'December 2026' */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-');
  return `${MONTHS[Number(m) - 1] ?? month} ${y}`;
}
export const monthShort = (month: string): string => (MONTHS[Number(month.slice(5, 7)) - 1] ?? month).slice(0, 3);

// ------------------------------------------------------------------------------------------------ timeline

export interface MonthGroup { month: string; items: Keepsake[] }

export function groupByMonth(list: readonly Keepsake[]): MonthGroup[] {
  const out: MonthGroup[] = [];
  for (const k of list) {
    const month = k.day.slice(0, 7);
    const last = out.at(-1);
    if (last?.month === month) last.items.push(k);
    else out.push({ month, items: [k] });
  }
  return out;
}

const CHIP_KINDS: Partial<Record<ChipId, readonly string[]>> = {
  dates: ['date'],
  firsts: ['first'],
  laughs: ['laugh'],
  wins: ['win'],
  letters: ['letter', 'capsule', 'answer'],
  milestones: ['milestone', 'dream', 'gift'],
  trips: ['trip'],
};

export function matchesChip(k: Pick<Keepsake, 'kind' | 'photos'>, chip: ChipId): boolean {
  if (chip === 'photos') return (k.photos?.length ?? 0) > 0;
  const kinds = CHIP_KINDS[chip];
  return kinds ? kinds.includes(k.kind) : true;
}

/** The shortest run of whole months that holds at least `want` keepsakes. */
export function visibleMonths(groups: readonly MonthGroup[], want: number): MonthGroup[] {
  let total = 0;
  const out: MonthGroup[] = [];
  for (const g of groups) {
    if (total >= want) break;
    out.push(g);
    total += g.items.length;
  }
  return out;
}

/** How many keepsakes the window needs to reach `month`. */
export function wantForMonth(groups: readonly MonthGroup[], month: string): number {
  let total = 0;
  for (const g of groups) {
    total += g.items.length;
    if (g.month === month) break;
  }
  return total;
}

/** For the jump sheet: years, newest first, with their months. */
export function yearsOf(groups: readonly MonthGroup[]): { year: string; months: { month: string; n: number }[] }[] {
  const out: { year: string; months: { month: string; n: number }[] }[] = [];
  for (const g of groups) {
    const year = g.month.slice(0, 4);
    const row = { month: g.month, n: g.items.length };
    const last = out.at(-1);
    if (last?.year === year) last.months.push(row);
    else out.push({ year, months: [row] });
  }
  return out;
}

// -------------------------------------------------------------------------------------------------- echoes

export interface Echo { k: Keepsake; label: string; rank: number }

const NO_SHORT_ECHO = new Set<string>(['milestone', 'answer', 'laugh']);

/** What this date brings back, best first (4.3). `list` is the default keepsake stream: nothing hidden or removed. */
export function echoesFor(list: readonly Keepsake[], today: LocalDay): Echo[] {
  const thisYear = Number(today.slice(0, 4));
  const out: Echo[] = onThisDay([...list], today).map((k) => {
    const n = thisYear - Number(k.day.slice(0, 4));
    return { k, label: n === 1 ? '1 year ago today' : `${n} years ago today`, rank: 0 };
  });
  const after = (months: number, label: string, rank: number): void => {
    for (const k of list) {
      if (!NO_SHORT_ECHO.has(k.kind) && !k.hidden && k.deletedAt == null && addMonthsDay(k.day, months) === today) out.push({ k, label, rank });
    }
  };
  after(6, 'Half a year ago today', 1);
  after(1, 'A month ago today', 2);
  return out;
}

export interface Chance { chance(p: number): boolean; pick<T>(list: readonly T[]): T }

/** Today's laugh, or null (4.7). `dayOf` turns the moment it was banked into a local day. */
export function pickResurface(entries: readonly Laugh[], today: LocalDay, quiet: boolean, r: Chance, dayOf: (at: number) => LocalDay): Laugh | null {
  const byId = entries.filter((e) => !e.muted).sort((a, b) => (a.id < b.id ? -1 : 1));
  const already = byId.find((e) => e.lastShown === today);
  if (already) return already;
  if (!quiet) return null;
  const eligible = byId.filter((e) =>
    daysBetween(dayOf(e.at), today) >= RESURFACE_MIN_AGE
    && (!e.lastShown || daysBetween(e.lastShown, today) >= RESURFACE_COOLDOWN));
  if (eligible.length === 0) return null;
  return r.chance(RESURFACE_CHANCE) ? r.pick(eligible) : null;
}

// -------------------------------------------------------------------------------------------------- photos

/** A tile on a grid six wide and four high. */
export interface Tile { x: number; y: number; w: number; h: number }
const t = (x: number, y: number, w: number, h: number): Tile => ({ x, y, w, h });
const LAYOUTS: readonly Tile[][] = [
  [],
  [t(0, 0, 6, 4)],
  [t(0, 0, 3, 4), t(3, 0, 3, 4)],
  [t(0, 0, 4, 4), t(4, 0, 2, 2), t(4, 2, 2, 2)],
  [t(0, 0, 3, 2), t(3, 0, 3, 2), t(0, 2, 3, 2), t(3, 2, 3, 2)],
  [t(0, 0, 3, 2), t(3, 0, 3, 2), t(0, 2, 2, 2), t(2, 2, 2, 2), t(4, 2, 2, 2)],
  [t(0, 0, 2, 2), t(2, 0, 2, 2), t(4, 0, 2, 2), t(0, 2, 2, 2), t(2, 2, 2, 2), t(4, 2, 2, 2)],
];

export function mosaic(n: number, max: number): { tiles: Tile[]; more: number } {
  const shown = Math.max(0, Math.min(n, max, LAYOUTS.length - 1));
  return { tiles: LAYOUTS[shown] ?? [], more: Math.max(0, n - shown) };
}

// --------------------------------------------------------------------------------------------------- words

/** Cut at a word boundary. The result, '…' included, is never longer than `max`. */
export function cutWords(text: string, max: number): string {
  const s = text.trim();
  if (s.length <= max) return s;
  const room = s.slice(0, max - 1);
  const space = room.search(/\s\S*$/);
  // One enormous word has no boundary worth keeping.
  return `${(space > max / 3 ? room.slice(0, space) : room).trimEnd()}…`;
}

const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim();
export const cleanSide = (s: string): string => oneLine(s).slice(0, SIDE_MAX).trim();
export const cleanCaption = (s: string): string => s.trim().replace(/\n{3,}/g, '\n\n').slice(0, CAPTION_MAX).trim();

export function fallbackTitle(caption: string, day: LocalDay): string {
  const words = oneLine(caption);
  return words ? cutWords(words, 41) : longDay(day, false);
}

export function laughTitle(entry: Pick<VaultEntry, 'type' | 'text'>): string {
  const words = oneLine(entry.text);
  if (!words) return 'You had to be there';
  return entry.type === 'quote' ? `“${cutWords(words, TITLE_MAX - 2)}”` : cutWords(words, TITLE_MAX);
}

export type Checked = { ok: true; value: MemoryInput } | { ok: false; reason: 'empty' };

/** Clean what was typed, or say why it cannot be kept (4.4). */
export function validateMemory(form: MemoryInput, photos: number, today: LocalDay): Checked {
  const caption = cleanCaption(form.caption);
  const typed = oneLine(form.title).slice(0, TITLE_MAX).trim();
  if (!typed && !caption && photos === 0) return { ok: false, reason: 'empty' };
  const day = parseDay(form.day) && form.day <= today ? form.day : today;
  const kind: FormKind = FORM_KINDS.includes(form.kind) ? form.kind : 'memory';
  return { ok: true, value: { title: typed || fallbackTitle(caption, day), caption, side: cleanSide(form.side), day, kind, by: form.by } };
}

// -------------------------------------------------------------------------------------- who may do what (4.8)

export type Action = 'edit' | 'side' | 'share' | 'open' | 'tuck' | 'bring-back' | 'delete';

/** Without the note that says who made it (not here yet, or never written), nobody counts as the author. */
export function isAuthor(k: Pick<Keepsake, 'source'>, meta: KeepsakeMeta | undefined, me: MemberId): boolean {
  return isOwn(k) && meta?.author === me;
}

export function actionsFor(k: Pick<Keepsake, 'source' | 'kind' | 'hidden'>, meta: KeepsakeMeta | undefined, me: MemberId, canShare: boolean): Action[] {
  const mine = isAuthor(k, meta, me) && (k.source.kind === 'memory' || k.source.kind === 'laugh');
  const out: Action[] = [];
  if (mine) out.push('edit');
  if (kindInfo(k.kind).sides) out.push('side');
  if (canShare) out.push('share');
  if (!isOwn(k) && k.source.module !== 'us-common-kit') out.push('open');
  out.push(k.hidden ? 'bring-back' : 'tuck');
  if (mine) out.push('delete');
  return out;
}

// ---------------------------------------------------------------------------------------------- sides (4.6)

type Sided = Pick<Keepsake, 'sides'>;

const publicSide = (k: Sided, member: MemberId | null): string => (member && k.sides?.[member]?.trim()) || '';
/** The partner's part can be read here, but I have not opened it. */
export const readyToOpen = (P: Pair | undefined): boolean =>
  P?.status === 'both' && P.theirs?.via !== undefined && !P.theirs.removed && P.seenAt === undefined;

/** What is shown as my side: the keepsake's own line first, then my pair body. A removed part never shows. */
export function mySide(k: Sided, P: Pair | undefined, me: MemberId): string {
  if (P?.mine?.removed && !publicSide(k, me)) return '';
  return publicSide(k, me) || P?.mine?.body?.text || '';
}

/** What may be shown as the partner's side. Nothing while their part is sealed, or in before I have opened it. */
export function theirSide(k: Sided, P: Pair | undefined, partner: MemberId | null): string {
  if (!partner || readyToOpen(P)) return '';
  if (P?.theirs && !P.theirs.removed && P.theirs.via === undefined) return '';
  return publicSide(k, partner) || (P?.theirs?.removed ? '' : P?.theirs?.body?.text) || '';
}

export type ComposeMode = 'plain' | 'edit' | 'sealed';

export function composeMode(k: Sided, P: Pair | undefined, partner: MemberId | null): ComposeMode {
  if (!partner) return 'plain';
  if (P?.mine) return P.mine.locked || P.mine.removed ? 'plain' : 'edit';
  if (publicSide(k, partner) && !P?.theirs) return 'plain';
  return 'sealed';
}

export type SideBadge = 'two' | 'both-in' | 'theirs-tucked' | 'mine-tucked' | 'one' | null;

/** The unopened pair comes first: once both are in, each phone mirrors its line, which must not give the game away. */
export function sideBadge(k: Sided, P: Pair | undefined, me: MemberId, partner: MemberId | null): SideBadge {
  if (readyToOpen(P)) return 'both-in';
  const mine = mySide(k, P, me);
  const mineOpen = !!publicSide(k, me) || (!!mine && P?.mine?.openToPartner !== false);
  const theirs = theirSide(k, P, partner);
  if (mineOpen && theirs) return 'two';
  if (P?.theirs && !P.theirs.removed && P.theirs.via === undefined) return 'theirs-tucked';
  if (P?.mine && !P.mine.removed && P.mine.openToPartner === false && !publicSide(k, me)) return 'mine-tucked';
  return mineOpen || theirs ? 'one' : null;
}

/** Which of the block's pictures to draw (3.5). 'clams' is the seal kit's view. */
export function sideScene(k: Sided, P: Pair | undefined, me: MemberId, partner: MemberId | null): 'clams' | 'lines' | 'none' {
  const badge = sideBadge(k, P, me, partner);
  if (badge === 'both-in' || badge === 'theirs-tucked' || badge === 'mine-tucked') return 'clams';
  if (badge !== null) return 'lines';
  return 'none';
}

/** My line, when it has opened to my partner and the keepsake does not carry it yet: the text to copy over. */
export function lineToMirror(k: Sided, P: Pair, me: MemberId): string | null {
  if (!P.mine || P.mine.removed || P.mine.openToPartner === false || k.sides?.[me] !== undefined) return null;
  return P.mine.body?.text.trim() || null;
}

// --------------------------------------------------------------------------------------------- home widget

export type WidgetState =
  | { row: 'echo'; echo: Echo }
  | { row: 'laugh'; laugh: Laugh }
  | { row: 'add'; total: number };

export function widgetState(o: { echoes: readonly Echo[]; laugh: Laugh | null; total: number; showEchoes: boolean; showLaughs: boolean }): WidgetState {
  const echo = o.showEchoes ? o.echoes[0] : undefined;
  if (echo) return { row: 'echo', echo };
  if (o.showEchoes && o.showLaughs && o.laugh) return { row: 'laugh', laugh: o.laugh };
  return { row: 'add', total: o.total };
}

export const kindEmoji = (k: Pick<Keepsake, 'kind'>): string => kindInfo(k.kind).emoji;
export const isFormKind = (kind: string): kind is FormKind => Object.hasOwn(KINDS, kind) && (FORM_KINDS as readonly string[]).includes(kind);

// ------------------------------------------------------------------------------------------------- long lists

/**
 * The same list with every unchanged entry as the very object it was before. The kit makes new objects for all
 * keepsakes whenever one changes; without this one arrival would draw every card on the beach again.
 */
export function steady<T extends { id: string }>(before: readonly T[], next: readonly T[]): T[] {
  const old = new Map(before.map((x) => [x.id, x]));
  return next.map((x) => {
    const was = old.get(x.id);
    return was && same(was, x) ? was : x;
  });
}
const same = (a: object, b: object): boolean => {
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((key) => Object.is(x[key], y[key]) || (typeof x[key] === 'object' && JSON.stringify(x[key]) === JSON.stringify(y[key])));
};
