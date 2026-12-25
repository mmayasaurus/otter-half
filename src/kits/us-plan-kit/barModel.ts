// What the add bar knows, without React: how chips set by hand combine with what was typed, which chips to show,
// and how each one reads and sounds. Pure.
import { addDays, diffDays, partsOf, weekdayOf } from './days';
import { describeRepeat, weekdayDate } from './describe';
import { MONTH_ABBR, MONTH_LONG, WEEKDAY_ABBR, WEEKDAY_LONG } from './parse/lexicon';
import { readLine, resolveListHint } from './parse/quickAdd';
import { firstOccurrence, normalizeRepeat } from './repeat';
import type {
  ClockTime, LocalDay, QuickAddContext, QuickAddKind, QuickAddResult, RepeatRule, Unit, Who,
} from './types';

export const MAX_TITLE = 140;

/** What each chip kind carries when it is set by hand. */
export interface ChipValues {
  qty: { qty: number; unit?: Unit };
  day: LocalDay;
  time: { time: ClockTime; minutes?: number };
  /** `from` is the start day the picker counted from; when that day changes the rule moves along */
  repeat: { rule: RepeatRule; from: LocalDay };
  who: Who;
  list: string;
  note: string;
}

/** Chips set in an editor. `null` means "taken off", which also hides a default. */
export type Overrides = { [K in QuickAddKind]?: ChipValues[K] | null };

export const KINDS: readonly QuickAddKind[] = ['qty', 'day', 'time', 'repeat', 'who', 'list', 'note'];

const GHOSTS: Readonly<Record<QuickAddContext['mode'], readonly QuickAddKind[]>> = {
  item: ['qty', 'who', 'list', 'note'],
  todo: ['day', 'repeat', 'who', 'list'],
  event: ['day', 'time', 'repeat', 'who'],
};

/** Moves a schedule rule to a new start day, keeping what it says: a plain weekly rule follows the weekday. */
export function reanchor(rule: RepeatRule, start: LocalDay): RepeatRule {
  const r = normalizeRepeat(rule);
  if (r.mode !== 'schedule' || r.anchor === start) return r;
  const moved = { ...r, anchor: start };
  if (r.unit === 'week' && r.weekdays?.length === 1) moved.weekdays = [weekdayOf(start)];
  if (r.unit === 'month' && r.monthDay === partsOf(r.anchor).d) moved.monthDay = partsOf(start).d;
  const first = firstOccurrence({ ...moved, until: undefined }, start) ?? start;
  return normalizeRepeat({ ...moved, anchor: first });
}

/** The same rule from `start` on: only occurrences before it fall away. */
function notBefore(rule: RepeatRule, start: LocalDay): RepeatRule {
  if (rule.mode !== 'schedule' || rule.anchor >= start) return rule;
  return normalizeRepeat({ ...rule, anchor: firstOccurrence({ ...rule, until: undefined }, start) ?? start });
}

export interface Reading {
  result: QuickAddResult;
  /** the start day before any repeat moves it to its first occurrence; the repeat editor counts from here */
  start: LocalDay;
  /** kinds shown as chips, in display order */
  chips: { kind: QuickAddKind; typed: boolean; text?: string }[];
}

/**
 * Reads one piece with the chips set by hand on top. Order of precedence per kind: editor, typed text, default.
 */
export function readPiece(piece: string, ctx: QuickAddContext, set: Overrides = {}, defaults: Overrides = {}): Reading {
  const plain = readLine(piece, ctx);
  const typed = new Map(plain.result.tokens.map((t) => [t.kind, t.text]));
  const pick = <K extends QuickAddKind>(kind: K): ChipValues[K] | undefined => {
    const own = set[kind];
    if (own !== undefined) return own ?? undefined;
    return typed.has(kind) ? undefined : (defaults[kind] ?? undefined);
  };

  const day = pick('day');
  const { result } = day === undefined ? plain : readLine(piece, ctx, day);
  const qty = pick('qty');
  if (qty) {
    result.qty = qty.qty;
    if (qty.unit) result.unit = qty.unit;
    else delete result.unit;
  }
  const time = pick('time');
  if (time) {
    result.time = time.time;
    if (time.minutes !== undefined) result.minutes = time.minutes;
    else delete result.minutes;
  }
  // Without a chosen day, a time means today, or tomorrow once it has passed.
  const chosen = day ?? plain.typedDay;
  const passed = result.time !== undefined && ctx.nowTime !== undefined && result.time <= ctx.nowTime;
  const start = chosen ?? (passed ? addDays(ctx.today, 1) : ctx.today);
  if (time && result.day === undefined) result.day = start;
  const repeat = pick('repeat');
  if (repeat) {
    const rule = normalizeRepeat(repeat.rule);
    result.repeat = chosen !== undefined && chosen !== repeat.from ? reanchor(rule, chosen) : notBefore(rule, start);
  } else if (time && result.repeat) result.repeat = notBefore(result.repeat, start);
  if (result.repeat) result.day = result.repeat.mode === 'schedule' ? result.repeat.anchor : start;
  const who = pick('who');
  if (who !== undefined) result.who = who;
  const list = pick('list');
  if (list !== undefined) result.listHint = list;
  const note = pick('note');
  if (note !== undefined) result.note = note;

  const chips = KINDS.filter((k) => typed.has(k) || pick(k) !== undefined).map((kind) => {
    const text = typed.get(kind);
    return text === undefined ? { kind, typed: false } : { kind, typed: true, text };
  });
  return { result, start, chips };
}

/** Dashed buttons for what the mode allows and the line does not say yet. */
export function ghostKinds(mode: QuickAddContext['mode'], present: readonly QuickAddKind[], listCount: number): QuickAddKind[] {
  return GHOSTS[mode].filter((k) => !present.includes(k) && (k !== 'list' || listCount >= 2));
}

/** 'Today', 'Tomorrow', 'Fri 15 Jan'; the year joins in when the day is far off. */
export function dayLabel(d: LocalDay, today: LocalDay): string {
  const away = diffDays(d, today);
  if (away === 0) return 'Today';
  if (away === 1) return 'Tomorrow';
  return away < 0 || away > 300 ? `${weekdayDate(d)} ${partsOf(d).y}` : weekdayDate(d);
}

export function qtyLabel(qty: number, unit?: Unit): string {
  return unit ? `${qty} ${unit}` : `×${qty}`;
}

export function listLabel(hint: string, lists: { id: string; name: string }[]): string {
  const id = resolveListHint(hint, lists);
  return lists.find((l) => l.id === id)?.name ?? `${hint}?`;
}

export function clip(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join('').trimEnd();
}

/** 'Friday 15 January'. */
export function spokenDay(d: LocalDay): string {
  const p = partsOf(d);
  return `${WEEKDAY_LONG[weekdayOf(d)]} ${p.d} ${MONTH_LONG[p.m - 1]}`;
}

/** 'every week on Thursday': the description with its short names written out. */
export function spokenRepeat(rule: RepeatRule): string {
  return describeRepeat(rule).replace(/\b[A-Z][a-z]{2}\b/g, (w) => {
    const wd = (WEEKDAY_ABBR as readonly string[]).indexOf(w);
    if (wd >= 0) return WEEKDAY_LONG[wd];
    const m = (MONTH_ABBR as readonly string[]).indexOf(w);
    return m >= 0 ? MONTH_LONG[m] : w;
  });
}

/** Minutes from start to end; an end at or before the start is the next day. Null when it is no range at all. */
export function minutesBetween(start: ClockTime, end: ClockTime): number | null {
  const at = (t: ClockTime): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const minutes = (at(end) - at(start) + 1440) % 1440;
  return minutes >= 5 && minutes <= 1439 ? minutes : null;
}

export function endOf(start: ClockTime, minutes: number): ClockTime {
  const at = (Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) + minutes) % 1440;
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
}
