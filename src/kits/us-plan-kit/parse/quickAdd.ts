// "Otter-speak": turns one typed line into a title plus chips (quantity, day, time, repeat, who, list, note).
// Pure. A hand-written scanner over words with offsets; stages claim whole words in a fixed order and each stage
// only sees what no earlier one claimed: note → list → who → repeat → time → day → qty.
//
// When in doubt, do not parse: a missed chip costs one tap on a ghost button, a wrong chip costs trust.
import {
  addDays, addMonths, clampMonthDay, dayFromParts, isLocalDay, nextWeekOf, partsOf, startOfWeek, weekdayOf,
  weekendOf,
} from '../days';
import { foldMarks, normalizeName } from '../names';
import { normalizeRepeat } from '../repeat';
import type {
  ClockTime, LocalDay, QuickAddContext, QuickAddKind, QuickAddResult, QuickAddToken, RepeatRule, Unit, Who,
} from '../types';
import {
  AFTER_DONE_TAILS, BLOCKED_AFTER_NUMBER, BLOCKED_AFTER_ORDINAL, BLOCKED_AFTER_WEEKDAY, DAY_ABSORBERS, DAY_WORDS,
  MEASURE_UNITS, MONTHS, PAST_LEADERS, REPEAT_UNIT_WORDS, REPEAT_WORDS, TIME_ABSORBERS, TIME_WORDS, TIME_WORD_LEADERS, UNIT_WORDS, UNTIL_WORDS,
  WEEKDAY_FULL, WEEKDAY_LEADERS, WEEKDAY_SEPARATORS, WEEKDAY_SHORT, WHO_BOTH, WHO_ME, WHO_PARTNER,
} from './lexicon';
import type { RepeatUnit } from './lexicon';

// ── words ────────────────────────────────────────────────────────────────────

interface Word {
  start: number;
  /** end without trailing punctuation: token ranges stop here */
  end: number;
  /** end with trailing punctuation: the title drops it together with the token */
  fullEnd: number;
  /** lower-cased text between start and end */
  low: string;
  /** part of a token */
  claimed: boolean;
  /** marked "just text" by the user: stays in the title and is invisible to every stage */
  text: boolean;
}

/** Own-property lookup, so words such as "constructor" never hit Object.prototype. */
function look<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
}

function wordsOf(input: string): Word[] {
  const out: Word[] = [];
  const re = /\S+/gu;
  for (let m = re.exec(input); m; m = re.exec(input)) {
    const raw = m[0];
    // "p.m." owns its last full stop; every other trailing mark is ignored for matching.
    let core = /[ap]\.m\.$/i.test(raw) ? raw : raw.replace(/[.,;!?]+$/, '');
    if (core === '') core = raw;
    out.push({
      start: m.index, end: m.index + core.length, fullEnd: m.index + raw.length, low: core.toLowerCase(),
      claimed: false, text: false,
    });
  }
  return out;
}

class Line {
  readonly words: Word[];
  readonly tokens: QuickAddToken[] = [];
  /** title removal ranges */
  readonly cuts: { start: number; end: number }[] = [];
  private readonly literal: ReadonlySet<string>;

  constructor(readonly input: string, literal: readonly string[] | undefined) {
    this.words = wordsOf(input);
    this.literal = new Set((literal ?? []).map((t) => t.toLowerCase()));
  }

  /** Lower-cased word i when a stage may still use it, otherwise ''. */
  at(i: number): string {
    const w = this.words[i];
    return w && !w.claimed && !w.text ? w.low : '';
  }

  /** Is word i the first / last word of what is left of the line? */
  isFirst(i: number): boolean {
    for (let k = 0; k < i; k++) if (!this.words[k].claimed) return false;
    return true;
  }

  isLast(i: number): boolean {
    for (let k = i + 1; k < this.words.length; k++) if (!this.words[k].claimed) return false;
    return true;
  }

  /** Claims words from…to (inclusive) for a token. False when the user marked exactly this text as "just text". */
  claim(kind: QuickAddKind, from: number, to: number): boolean {
    const start = this.words[from].start;
    const end = this.words[to].end;
    const text = this.input.slice(start, end);
    const literal = this.literal.has(text.toLowerCase());
    for (let k = from; k <= to; k++) {
      if (literal) this.words[k].text = true;
      else this.words[k].claimed = true;
    }
    if (literal) return false;
    this.tokens.push({ kind, start, end, text });
    this.cuts.push({ start, end: this.words[to].fullEnd });
    return true;
  }

  title(): string {
    const cuts = [...this.cuts].sort((a, b) => a.start - b.start);
    let out = '';
    let pos = 0;
    for (const c of cuts) {
      out += this.input.slice(pos, c.start) + ' ';
      pos = c.end;
    }
    out += this.input.slice(pos);
    return out.replace(/\s+/gu, ' ').replace(/^[\s\-–—:;,]+|[\s\-–—:;,]+$/gu, '');
  }
}

/** Runs `match` from the left; the first match the user has not marked as text wins. */
function scan<T>(line: Line, kind: QuickAddKind, match: (i: number) => { last: number; value: T } | null): T | undefined {
  for (let i = 0; i < line.words.length; i++) {
    if (line.at(i) === '') continue;
    const hit = match(i);
    if (hit && line.claim(kind, i, hit.last)) return hit.value;
  }
  return undefined;
}

// ── note, list, who ──────────────────────────────────────────────────────────

function takeNote(line: Line): string | undefined {
  const m = /\s(\([^()]*\))\s*$/u.exec(line.input);
  if (!m) return undefined;
  const inner = m[1].slice(1, -1).trim();
  if (inner === '') return undefined;
  const start = m.index + 1;
  const from = line.words.findIndex((w) => w.start === start);
  if (from < 0) return undefined;
  return line.claim('note', from, line.words.length - 1) ? inner : undefined;
}

function takeList(line: Line): string | undefined {
  return scan(line, 'list', (i) => {
    const m = /^#(\p{L}[\p{L}\p{M}\p{N}_-]{0,29})$/u.exec(line.at(i));
    const hint = m ? normalizeName(m[1]) : '';
    return hint === '' ? null : { last: i, value: hint };
  });
}

function fold(s: string): string {
  return foldMarks(s).toLowerCase().trim();
}

function takeWho(line: Line, ctx: QuickAddContext): Who | undefined {
  const matches = (name: string | undefined, typed: string): boolean => {
    if (!name) return false;
    const n = fold(name);
    return n.startsWith(typed) || n.replace(/\s+/gu, '').startsWith(typed);
  };
  return scan<Who>(line, 'who', (i) => {
    const m = /^@(\p{L}[\p{L}\p{M}\p{N}_'’-]*)$/u.exec(line.at(i));
    if (!m) return null;
    const word = m[1];
    if (WHO_ME.includes(word)) return { last: i, value: ctx.me };
    if (WHO_BOTH.includes(word)) return { last: i, value: 'both' };
    if (WHO_PARTNER.includes(word)) return ctx.partner === null ? null : { last: i, value: ctx.partner };
    const typed = fold(word);
    if (typed.length < 2) return null;
    const mine = matches(ctx.names?.me, typed);
    const theirs = ctx.partner !== null && matches(ctx.names?.partner, typed);
    if (mine === theirs) return null;
    return { last: i, value: theirs && ctx.partner !== null ? ctx.partner : ctx.me };
  });
}

// ── shared pieces of the date grammar ────────────────────────────────────────

interface MonthDate { month: number; day: number }

function weekdayWord(word: string): number | undefined {
  return look(WEEKDAY_FULL, word) ?? look(WEEKDAY_SHORT, word);
}

function isBlockedWeekday(line: Line, i: number, word: string): boolean {
  const next = line.words[i + 1];
  return next !== undefined && !next.claimed && (look(BLOCKED_AFTER_WEEKDAY, word) ?? []).includes(next.low);
}

function ordinalWord(word: string): number | null {
  const m = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(word);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 31 ? n : null;
}

/** "12 mar", "12th march", "mar 12", "march 12th" at words i, i + 1. */
function monthDateAt(line: Line, i: number): MonthDate | null {
  const a = line.at(i);
  const b = line.at(i + 1);
  const number = (w: string): number | null => (/^\d{1,2}$/.test(w) ? Number(w) : ordinalWord(w));
  let month = look(MONTHS, b);
  let day = month === undefined ? null : number(a);
  if (day === null) {
    month = look(MONTHS, a);
    day = month === undefined ? null : number(b);
  }
  if (month === undefined || day === null || day < 1) return null;
  const longest = month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31;
  return day <= longest ? { month, day } : null;
}

function year4At(line: Line, i: number): number | null {
  const w = line.at(i);
  return /^(19|20|21)\d{2}$/.test(w) ? Number(w) : null;
}

/** The next such calendar date on or after `from`; 29 February waits for a leap year. */
function nextMonthDate(md: MonthDate, from: LocalDay): LocalDay {
  const y = partsOf(from).y;
  for (let k = 0; k <= 8; k++) {
    const d = dayFromParts(y + k, md.month, md.day);
    if (isLocalDay(d) && d >= from) return d;
  }
  return from;
}

/** The first "Nth (or last day) of the month" on or after `from`. */
function nextMonthDay(monthDay: number | 'last', from: LocalDay): LocalDay {
  const p = partsOf(from);
  const here = clampMonthDay(p.y, p.m, monthDay);
  if (here >= from) return here;
  const next = partsOf(addMonths(dayFromParts(p.y, p.m, 1), 1));
  return clampMonthDay(next.y, next.m, monthDay);
}

interface WrittenDate { last: number; resolve: (from: LocalDay) => LocalDay }

/** [ weekday ] monthDate [ year4 ] | [ weekday ] isoDate, starting at word i. The written date decides, not the weekday. */
function writtenDateAt(line: Line, i: number): WrittenDate | null {
  return plainDateAt(line, weekdayWord(line.at(i)) === undefined ? i : i + 1);
}

function plainDateAt(line: Line, i: number): WrittenDate | null {
  const w = line.at(i);
  if (isLocalDay(w)) return { last: i, resolve: () => w };
  const md = monthDateAt(line, i);
  if (!md) return null;
  const year = year4At(line, i + 2);
  if (year === null) return { last: i + 1, resolve: (from) => nextMonthDate(md, from) };
  const exact = dayFromParts(year, md.month, md.day);
  return isLocalDay(exact) ? { last: i + 2, resolve: () => exact } : null;
}

// ── repeat ───────────────────────────────────────────────────────────────────

interface RepeatMatch {
  every: number;
  unit: RepeatUnit;
  weekdays?: number[];
  monthDay?: number | 'last';
  monthDate?: MonthDate;
  afterDone?: boolean;
  until?: (from: LocalDay) => LocalDay;
}

/** Weekdays inside one word: "mon", "mon/wed", "mon,wed&fri". Null when any part is not a weekday. */
function weekdaysInWord(word: string): number[] | null {
  const out: number[] = [];
  for (const part of word.split(/[,&/+]/)) {
    const w = weekdayWord(part);
    if (w === undefined) return null;
    out.push(w);
  }
  return out;
}

function weekdayListAt(line: Line, i: number): { last: number; weekdays: number[] } | null {
  const weekdays: number[] = [];
  let last = -1;
  let j = i;
  for (;;) {
    const found = weekdaysInWord(line.at(j));
    if (!found || isBlockedWeekday(line, j, line.at(j))) break;
    weekdays.push(...found);
    last = j;
    j += WEEKDAY_SEPARATORS.includes(line.at(j + 1)) ? 2 : 1;
  }
  return last < 0 ? null : { last, weekdays };
}

function afterDoneAt(line: Line, i: number): number | null {
  if (line.at(i) !== 'after') return null;
  for (const tail of AFTER_DONE_TAILS) {
    if (tail.every((word, k) => line.at(i + 1 + k) === word)) return i + tail.length;
  }
  return null;
}

function countWord(word: string): number | null {
  return /^[1-9]\d?$/.test(word) ? Number(word) : null;
}

/** The core of a repeat phrase at word i, without after-done and until. */
function repeatCoreAt(line: Line, i: number): { last: number; oneWord: boolean; value: RepeatMatch } | null {
  const first = line.at(i);
  const oneWord = look(REPEAT_WORDS, first);
  let last = i;
  let every: number;
  let unit: RepeatUnit;
  if (oneWord) {
    ({ every, unit } = oneWord);
  } else {
    if (first !== 'every') return null;
    const hit = (to: number, value: RepeatMatch) => ({ last: to, oneWord: false, value });
    const second = line.at(i + 1);
    if (second === 'weekday') return hit(i + 1, { every: 1, unit: 'week', weekdays: [1, 2, 3, 4, 5] });
    if (second === 'weekend') return hit(i + 1, { every: 1, unit: 'week', weekdays: [0, 6] });
    if (second === 'last' && line.at(i + 2) === 'day') return hit(i + 2, { every: 1, unit: 'month', monthDay: 'last' });
    const monthDate = monthDateAt(line, i + 1);
    if (monthDate) return hit(i + 2, { every: 1, unit: 'year', monthDate });
    const other = second === 'other';
    if (other && line.at(i + 2) === 'weekend') return hit(i + 2, { every: 2, unit: 'week', weekdays: [0, 6] });
    const list = weekdayListAt(line, other ? i + 2 : i + 1);
    if (list) return hit(list.last, { every: other ? 2 : 1, unit: 'week', weekdays: list.weekdays });
    const nth = ordinalWord(second);
    if (nth !== null) return hit(i + 1, { every: 1, unit: 'month', monthDay: nth });
    const n = other ? 2 : countWord(second);
    const plain = n === null ? look(REPEAT_UNIT_WORDS, second) : look(REPEAT_UNIT_WORDS, line.at(i + 2));
    if (plain === undefined || (n === null && second.endsWith('s'))) return null;
    every = n ?? 1;
    unit = plain;
    last = n === null ? i + 1 : i + 2;
  }
  const value: RepeatMatch = { every, unit };
  if (line.at(last + 1) === 'on') {
    if (unit === 'week') {
      const list = weekdayListAt(line, last + 2);
      if (list) {
        value.weekdays = list.weekdays;
        last = list.last;
      }
    } else if (unit === 'month' && line.at(last + 2) === 'the') {
      const nth = ordinalWord(line.at(last + 3));
      if (nth !== null) {
        value.monthDay = nth;
        last += 3;
      } else if (line.at(last + 3) === 'last' && line.at(last + 4) === 'day') {
        value.monthDay = 'last';
        last += 4;
      }
    } else if (unit === 'year') {
      const monthDate = monthDateAt(line, last + 2);
      if (monthDate) {
        value.monthDate = monthDate;
        last += 3;
      }
    }
  }
  return { last, oneWord: oneWord !== undefined, value };
}

function repeatAt(line: Line, i: number, ranges: boolean): { last: number; value: RepeatMatch } | null {
  const core = repeatCoreAt(line, i);
  if (!core) {
    // "14 days after done"
    const every = countWord(line.at(i));
    const unit = look(REPEAT_UNIT_WORDS, line.at(i + 1));
    const end = every === null || unit === undefined || unit === 'year' ? null : afterDoneAt(line, i + 2);
    if (every === null || unit === undefined || end === null) return null;
    return { last: end, value: { every, unit, afterDone: true } };
  }
  const { value } = core;
  let { last } = core;
  const done = afterDoneAt(line, last + 1);
  if (done !== null) {
    last = done;
    // Beside weekdays, a month day or years the words are consumed but change nothing: the grid stays.
    value.afterDone = !value.weekdays && value.monthDay === undefined && value.unit !== 'year';
  }
  if (UNTIL_WORDS.includes(line.at(last + 1))) {
    const date = writtenDateAt(line, last + 2);
    if (date) {
      value.until = date.resolve;
      last = date.last;
    }
  }
  if (core.oneWord && !line.isFirst(i) && !line.isLast(last)) {
    // "meds daily at 8": a clock time that closes the line does not stop the phrase from being the last thing said.
    const clock = timeAt(line, last + 1, ranges);
    if (!clock || !line.isLast(clock.last)) return null;
  }
  return { last, value };
}

function buildRepeat(m: RepeatMatch, base: LocalDay): RepeatRule {
  if (m.afterDone && m.unit !== 'year') return normalizeRepeat({ mode: 'after-done', every: m.every, unit: m.unit });
  let anchor = base;
  if (m.weekdays) while (!m.weekdays.includes(weekdayOf(anchor))) anchor = addDays(anchor, 1);
  else if (m.monthDay !== undefined) anchor = nextMonthDay(m.monthDay, base);
  else if (m.monthDate) anchor = nextMonthDate(m.monthDate, base);
  return normalizeRepeat({
    mode: 'schedule', every: m.every, unit: m.unit, anchor,
    ...(m.weekdays ? { weekdays: m.weekdays } : {}),
    ...(m.monthDay !== undefined ? { monthDay: m.monthDay } : {}),
    ...(m.until ? { until: m.until(anchor) } : {}),
  });
}

// ── time ─────────────────────────────────────────────────────────────────────

interface Clock {
  minutes: number;
  /** am/pm given, a leading zero, or an hour above 12: not a guess */
  sure: boolean;
}

function clockOf(hour: string, minute: string | undefined, half: string | undefined): Clock | null {
  const h = Number(hour);
  const mm = minute === undefined ? 0 : Number(minute);
  if (mm > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    return { minutes: ((h % 12) + (half.startsWith('p') ? 12 : 0)) * 60 + mm, sure: true };
  }
  if (h > 23) return null;
  if (h > 12 || (hour.length === 2 && hour.startsWith('0'))) return { minutes: h * 60 + mm, sure: true };
  // The everyday guess: 1–7 is afternoon or evening, 8–11 morning.
  return { minutes: (h >= 1 && h <= 7 ? h + 12 : h) * 60 + mm, sure: false };
}

function clockText(minutes: number): ClockTime {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const HALF = '[ap]\\.?m\\.?';
const HALF_RE = new RegExp(`^${HALF}$`);
const CLOCK12_RE = new RegExp(`^(\\d{1,2})(?:[:.](\\d{2}))?(${HALF})$`);
const CLOCK24_RE = /^(\d{1,2}):(\d{2})$/;
const BARE_RE = /^(\d{1,2})(?:[:.](\d{2}))?$/;
const RANGE_RE = new RegExp(`^(\\d{1,2})(?:[:.](\\d{2}))?(${HALF})?[-–](\\d{1,2})(?:([:.])(\\d{2}))?(${HALF})?$`);

interface TimeMatch { time: ClockTime; minutes?: number }

function rangeAt(line: Line, i: number): { last: number; value: TimeMatch } | null {
  const m = RANGE_RE.exec(line.at(i));
  if (!m) return null;
  let last = i;
  let endHalf: string | undefined = m[7];
  if (!endHalf && HALF_RE.test(line.at(i + 1))) {
    endHalf = line.at(i + 1);
    last = i + 1;
  }
  if (!endHalf && m[5] !== ':') return null; // the end has to look like a clock time
  const end = clockOf(m[4], m[6], endHalf);
  if (!end) return null;
  let start: Clock | null;
  if (m[3]) start = clockOf(m[1], m[2], m[3]);
  else if (Number(m[1]) > 12 || Number(m[1]) === 0 || !endHalf) {
    if (Number(m[1]) > 12 && m[2] === undefined) return null;
    start = clockOf(m[1], m[2], undefined);
  } else {
    start = clockOf(m[1], m[2], endHalf);
    if (start) start = { ...start, sure: false };
  }
  if (!start) return null;
  let from = start.minutes;
  let { sure } = start;
  if (from > end.minutes && !sure) {
    from = (from + 720) % 1440;
    sure = endHalf !== undefined; // "11-1am" can only mean from eleven at night
  }
  // Two clear times with the end first run past midnight, as in the time editor: "11pm-1am" is two hours.
  const minutes = end.minutes - from + (from > end.minutes && sure && end.sure ? 1440 : 0);
  const value: TimeMatch = { time: clockText(from) };
  if (minutes >= 5 && minutes <= 1439) value.minutes = minutes;
  return { last, value };
}

function clockAt(line: Line, i: number, leader: string, ranges: boolean): { last: number; value: TimeMatch } | null {
  const w = line.at(i);
  if (w === '') return null;
  const hit = (last: number, clock: Clock | null) => (clock ? { last, value: { time: clockText(clock.minutes) } } : null);
  const word = look(TIME_WORDS, w);
  if (word !== undefined) {
    return line.isLast(i) || TIME_WORD_LEADERS.includes(leader) ? { last: i, value: { time: word } } : null;
  }
  if (ranges) {
    const range = rangeAt(line, i);
    if (range) return range;
  }
  let m = CLOCK12_RE.exec(w);
  if (m) return hit(i, clockOf(m[1], m[2], m[3]));
  m = BARE_RE.exec(w);
  if (m && HALF_RE.test(line.at(i + 1))) {
    const spaced = hit(i + 1, clockOf(m[1], m[2], line.at(i + 1)));
    if (spaced) return spaced;
  }
  m = CLOCK24_RE.exec(w);
  if (m) return hit(i, clockOf(m[1], m[2], undefined));
  if (leader === 'at' && /^\d{1,2}$/.test(w)) return hit(i, clockOf(w, undefined, undefined));
  return null;
}

/** A clock time (or range) at word i, together with a leading "at", "by" or "from". */
function timeAt(line: Line, i: number, ranges: boolean): { last: number; value: TimeMatch } | null {
  const w = line.at(i);
  const led = TIME_ABSORBERS.includes(w) ? clockAt(line, i + 1, w, ranges) : null;
  return led ?? clockAt(line, i, '', ranges);
}

// ── day ──────────────────────────────────────────────────────────────────────

function dayAt(line: Line, i: number, ctx: QuickAddContext): { last: number; value: LocalDay } | null {
  const { today } = ctx;
  const w = line.at(i);
  if (w === '') return null;
  const next = line.at(i + 1);
  const hit = (last: number, value: LocalDay) => ({ last, value });
  const weekdayAt = (j: number): number | undefined => {
    const word = line.at(j);
    const full = look(WEEKDAY_FULL, word);
    if (full !== undefined) return full;
    const short = look(WEEKDAY_SHORT, word);
    if (short === undefined || isBlockedWeekday(line, j, word)) return undefined;
    const led = j > 0 && WEEKDAY_LEADERS.includes(line.at(j - 1));
    return led || line.isFirst(j) || line.isLast(j) ? short : undefined;
  };
  const comingWeekday = (wd: number): LocalDay => addDays(today, (wd - weekdayOf(today) + 7) % 7);
  // "sat 6 feb", "sat 6th": a weekday together with its date is one day, and the date says which.
  const datedWeekdayAt = (j: number): { last: number; value: LocalDay } | null => {
    const wd = weekdayWord(line.at(j));
    if (wd === undefined) return null;
    const written = writtenDateAt(line, j);
    if (written) return hit(written.last, written.resolve(today));
    const at = line.at(j + 1) === 'the' ? j + 2 : j + 1;
    const nth = ordinalWord(line.at(at));
    if (nth === null || BLOCKED_AFTER_ORDINAL.includes(line.at(at + 1))) return null;
    const d = nextMonthDay(nth, today);
    return weekdayOf(d) === wd ? hit(at, d) : null;
  };
  /** "sat 7pm 6 feb": the date after the time says which day, so the weekday alone must not win. */
  const datedLater = (j: number): boolean => {
    let k = j + 1;
    while (line.words[k]?.claimed) k++;
    return k > j + 1 && plainDateAt(line, k) !== null;
  };

  const offset = look(DAY_WORDS, w);
  if (offset !== undefined) return hit(i, addDays(today, offset));
  const before = line.words[i - 1];
  // "last friday", "the weekend after next": some other one than the coming, so better left as text.
  const another = (before !== undefined && !before.claimed && PAST_LEADERS.includes(before.low))
    || (next === 'after' && line.at(i + 2) === 'next');
  if (w === 'weekend') return another ? null : hit(i, weekendOf(today));
  if (w === 'this') {
    if (next === 'weekend') return hit(i + 1, weekendOf(today));
    const dated = datedWeekdayAt(i + 1);
    if (dated) return dated;
    const wd = weekdayAt(i + 1);
    return wd === undefined ? null : hit(i + 1, comingWeekday(wd));
  }
  if (w === 'next') {
    const nextWeek = nextWeekOf(today, ctx.weekStartsOn);
    if (next === 'week') return hit(i + 1, nextWeek);
    if (next === 'month') return hit(i + 1, addMonths(`${today.slice(0, 8)}01`, 1));
    // The Saturday after the coming (or current) weekend, whichever day the week starts on.
    if (next === 'weekend') return hit(i + 1, addDays(startOfWeek(weekendOf(today), 1), 12));
    const dated = datedWeekdayAt(i + 1);
    if (dated) return dated;
    const wd = weekdayAt(i + 1);
    return wd === undefined ? null : hit(i + 1, addDays(nextWeek, (wd - ctx.weekStartsOn + 7) % 7));
  }
  if (w === 'in') {
    const n = next === 'a' || next === 'an' ? 1 : /^[1-9]\d{0,2}$/.test(next) ? Number(next) : null;
    const unit = look(REPEAT_UNIT_WORDS, line.at(i + 2));
    if (n === null || unit === undefined || unit === 'year') return null;
    return hit(i + 2, unit === 'month' ? addMonths(today, n) : addDays(today, unit === 'week' ? 7 * n : n));
  }
  if (w === 'the') {
    if (next === 'weekend') return line.at(i + 2) === 'after' ? null : hit(i + 1, weekendOf(today));
    const nth = ordinalWord(next);
    return nth === null ? null : hit(i + 1, nextMonthDay(nth, today));
  }
  if (w === 'end' && next === 'of' && line.at(i + 2) === 'month') return hit(i + 2, nextMonthDay('last', today));
  const dated = datedWeekdayAt(i);
  if (dated) return dated;
  const wd = weekdayAt(i);
  if (wd !== undefined) return another || datedLater(i) ? null : hit(i, comingWeekday(wd));
  const written = plainDateAt(line, i);
  if (!written) return null;
  const value = written.resolve(today);
  // "6 feb, sat": the weekday behind the date belongs to it when the two agree.
  const after = weekdayWord(line.at(written.last + 1));
  const agrees = after === weekdayOf(value) && !isBlockedWeekday(line, written.last + 1, line.at(written.last + 1));
  return hit(agrees ? written.last + 1 : written.last, value);
}

function takeDay(line: Line, ctx: QuickAddContext): LocalDay | undefined {
  return scan(line, 'day', (i) => {
    const w = line.at(i);
    if (w === 'due' && (line.at(i + 1) === 'on' || line.at(i + 1) === 'by')) {
      const led = dayAt(line, i + 2, ctx);
      if (led) return led;
    }
    if ((w === 'at' || w === 'over') && line.at(i + 1) === 'the' && line.at(i + 2) === 'weekend') return dayAt(line, i + 1, ctx);
    if (DAY_ABSORBERS.includes(w)) return dayAt(line, i + 1, ctx);
    return dayAt(line, i, ctx);
  });
}

// ── quantity ─────────────────────────────────────────────────────────────────

const NUM = '\\d{1,4}(?:[.,]\\d{1,2})?';
const NUM_RE = new RegExp(`^${NUM}$`);
const NUM_TIMES_RE = new RegExp(`^(${NUM})[x×]$`);
const TIMES_NUM_RE = new RegExp(`^[x×](${NUM})$`);
const NUM_UNIT_RE = new RegExp(`^(${NUM})([a-z]+)$`);

interface Qty { qty: number; unit?: Unit }

function num(text: string): number {
  return Number(text.replace(',', '.'));
}

/** A unit word after `n`: measures always count, containers only before "of" or as a plural after more than one. */
function unitOf(word: string, n: number, beforeOf: boolean): Unit | undefined {
  const u = look(UNIT_WORDS, word);
  if (!u) return undefined;
  if (MEASURE_UNITS.includes(u.unit) || beforeOf) return u.unit;
  return n > 1 && u.plural ? u.unit : undefined;
}

function takeQty(line: Line): Qty | undefined {
  const { words } = line;
  const first = words.findIndex((w) => !w.claimed);
  if (first < 0) return undefined;
  let final = words.length - 1;
  while (words[final].claimed) final--;
  const letters = (from: number, to: number): boolean => {
    for (let k = from; k <= to; k++) if (!words[k].claimed && /\p{L}/u.test(words[k].low)) return true;
    return false;
  };
  const take = (from: number, to: number, value: Qty): Qty | undefined =>
    value.qty > 0 && line.claim('qty', from, to) ? value : undefined;

  const lead = (): Qty | undefined => {
    const w = line.at(first);
    const next = line.at(first + 1);
    const withUnit = (text: string, unitWord: string, at: number): Qty | undefined => {
      const qty = num(text);
      const of = line.at(at + 1) === 'of' && letters(at + 2, final);
      const unit = unitOf(unitWord, qty, of);
      const to = of ? at + 1 : at;
      return unit && letters(to + 1, final) ? take(first, to, { qty, unit }) : undefined;
    };
    let m = NUM_TIMES_RE.exec(w);
    if (m) return letters(first + 1, final) ? take(first, first, { qty: num(m[1]) }) : undefined;
    m = NUM_UNIT_RE.exec(w);
    if (m) return withUnit(m[1], m[2], first);
    if (!NUM_RE.test(w)) return undefined;
    if ((next === 'x' || next === '×') && letters(first + 2, final)) return take(first, first + 1, { qty: num(w) });
    const measured = withUnit(w, next, first + 1);
    if (measured) return measured;
    if (words[first].text || BLOCKED_AFTER_NUMBER.includes(next) || next.startsWith('%')) return undefined;
    return letters(first + 1, final) ? take(first, first, { qty: num(w) }) : undefined;
  };

  const trail = (): Qty | undefined => {
    const w = line.at(final);
    const prev = line.at(final - 1);
    let m = TIMES_NUM_RE.exec(w) ?? NUM_TIMES_RE.exec(w);
    if (m) return letters(first, final - 1) ? take(final, final, { qty: num(m[1]) }) : undefined;
    m = NUM_UNIT_RE.exec(w);
    if (m) {
      const qty = num(m[1]);
      const unit = unitOf(m[2], qty, false);
      return unit && letters(first, final - 1) ? take(final, final, { qty, unit }) : undefined;
    }
    if (!letters(first, final - 2)) return undefined;
    if ((prev === 'x' || prev === '×') && NUM_RE.test(w)) return take(final - 1, final, { qty: num(w) });
    if (!NUM_RE.test(prev)) return undefined;
    if (w === 'x' || w === '×') return take(final - 1, final, { qty: num(prev) });
    const unit = unitOf(w, num(prev), false);
    return unit ? take(final - 1, final, { qty: num(prev), unit }) : undefined;
  };

  return lead() ?? trail();
}

// ── public ───────────────────────────────────────────────────────────────────

/**
 * Reads one line. Never throws on what the user typed (only on a malformed context) and never rewrites it:
 * token offsets refer to `input` as given.
 */
export function parseQuickAdd(input: string, ctx: QuickAddContext): QuickAddResult {
  return readLine(input, ctx).result;
}

/**
 * Internal, for the bar: `pinned` is a day picked in the editor. It wins over a typed day, and a typed repeat
 * counts from it. `typedDay` is the day chip on its own, before a repeat moves `result.day` to its first occurrence.
 */
export function readLine(
  input: string,
  ctx: QuickAddContext,
  pinned?: LocalDay,
): { result: QuickAddResult; typedDay?: LocalDay } {
  if (!isLocalDay(ctx.today)) throw new RangeError('bad day');
  const line = new Line(input, ctx.literal);
  const result: QuickAddResult = { raw: input, title: '', tokens: line.tokens };
  let typedDay: LocalDay | undefined;

  const note = takeNote(line);
  if (note !== undefined) result.note = note;
  const listHint = takeList(line);
  if (listHint !== undefined) result.listHint = listHint;
  const who = takeWho(line, ctx);
  if (who !== undefined) result.who = who;

  if (ctx.mode === 'item') {
    const qty = takeQty(line);
    if (qty) Object.assign(result, qty);
  } else {
    const ranges = ctx.mode === 'event';
    const repeat = scan(line, 'repeat', (i) => repeatAt(line, i, ranges));
    const time = scan(line, 'time', (i) => timeAt(line, i, ranges));
    typedDay = takeDay(line, ctx);
    let day = pinned ?? typedDay;
    if (time) {
      Object.assign(result, time);
      if (day === undefined) {
        day = ctx.nowTime !== undefined && time.time <= ctx.nowTime ? addDays(ctx.today, 1) : ctx.today;
      }
    }
    if (repeat) {
      const base = day ?? ctx.today;
      const rule = buildRepeat(repeat, base);
      result.repeat = rule;
      day = rule.mode === 'schedule' ? rule.anchor : base;
    }
    if (day !== undefined) result.day = day;
  }

  if (pinned !== undefined && result.day === undefined) result.day = pinned;
  line.tokens.sort((a, b) => a.start - b.start);
  result.title = line.title();
  return { result, typedDay };
}

/**
 * The list a '#hint' means: the single list whose normalised name equals it, else the single one that starts
 * with it, else null.
 */
export function resolveListHint(hint: string, lists: { id: string; name: string }[]): string | null {
  const h = normalizeName(hint);
  if (h === '') return null;
  const named = lists.map((l) => ({ id: l.id, name: normalizeName(l.name) }));
  const exact = named.filter((l) => l.name === h);
  if (exact.length > 0) return exact.length === 1 ? exact[0].id : null;
  const starts = named.filter((l) => l.name.startsWith(h));
  return starts.length === 1 ? starts[0].id : null;
}
