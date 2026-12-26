// The rules of a table: weekdays, scores, tides, veiled answers and results. Pure; no React, no storage.
import { hashSeed } from '@/kits/word-kit';
import type { MemberId, Word } from '@/kits/word-kit';
import type {
  Bite, BiteProgress, CodeLength, CodeResult, DayMember, DayResult, Drops, OpenTable, StonesResult, SyncMoment,
  TangleResult, TideId, TidePayload,
} from './types';

export const MODULE = 'word-tide-table';
export const PAYLOAD_VERSION = 1;
export const BITES: readonly Bite[] = ['code', 'tangle', 'stones'];
export const TANGLE_CAP_MS = 180_000;
export const NUDGE_SECONDS = 20;
export const STONE_CAP = 14;
export const TEASE_MAX = 60;
export const TALLY_MARKS: readonly number[] = [10, 25, 50, 100, 200, 365, 500];

export function isBite(value: string | undefined): value is Bite {
  return value === 'code' || value === 'tangle' || value === 'stones';
}

// ---- days ------------------------------------------------------------------------------------------------------

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
  'December',
] as const;
const LENGTHS: readonly CodeLength[] = [5, 4, 5, 6, 4, 5, 6]; // Sunday first

export function isDayKey(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** 0 = Sunday. Never touches the device's time zone. */
export function weekdayOf(dayKey: string): number {
  return new Date(`${dayKey}T00:00:00Z`).getUTCDay();
}
export const weekdayName = (dayKey: string): string => DAYS[weekdayOf(dayKey)]!;
export const monthName = (dayKey: string): string => MONTHS[Number(dayKey.slice(5, 7)) - 1]!;

/** 'Tuesday 14 January' */
export function dayTitle(dayKey: string): string {
  return `${weekdayName(dayKey)} ${Number(dayKey.slice(8))} ${monthName(dayKey)}`;
}
/** 'Tue 14 Jan' */
export function dayShort(dayKey: string): string {
  return `${weekdayName(dayKey).slice(0, 3)} ${Number(dayKey.slice(8))} ${monthName(dayKey).slice(0, 3)}`;
}
/** 'January 2027' */
export const monthTitle = (dayKey: string): string => `${monthName(dayKey)} ${dayKey.slice(0, 4)}`;

export function previousDay(dayKey: string): string {
  return new Date(Date.parse(`${dayKey}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
}

export const codeLengthFor = (dayKey: string): CodeLength => LENGTHS[weekdayOf(dayKey)]!;
export const practiceCodeLength = (n: number): CodeLength => ([4, 5, 6] as const)[((n % 3) + 3) % 3]!;
export const codeGuesses = (length: number): number => length + 2;

// ---- drops -----------------------------------------------------------------------------------------------------

export function codeDrops(length: number, guesses: number, solved: boolean): Drops {
  if (!solved) return 0;
  if (guesses <= length - 1) return 3;
  return guesses <= length + 1 ? 2 : 1;
}

export function tangleDrops(run: { ms: number; calm: boolean; nudges: number; solved: boolean }): Drops {
  if (!run.solved) return 0;
  if (run.calm) return Math.max(1, 3 - run.nudges) as Drops;
  const effective = Math.floor(Math.min(run.ms, TANGLE_CAP_MS) / 1000) + NUDGE_SECONDS * run.nudges;
  if (effective <= 40) return 3;
  return effective <= 90 ? 2 : 1;
}

export function stonesDrops(par: number, laid: number, solved: boolean): Drops {
  if (!solved) return 0;
  if (laid <= par) return 3;
  return laid <= par + 2 ? 2 : 1;
}

const TIDE_STEPS: readonly (readonly [number, TideId])[] = [
  [2, 'low'], [6, 'slack'], [10, 'turning'], [14, 'flood'], [17, 'spring'], [18, 'king'],
];

/** The tide for combined drops, 0 to 18. */
export function tideFor(combined: number): TideId {
  return TIDE_STEPS.find(([max]) => combined <= max)?.[1] ?? 'king';
}

/** '1:07' */
export function clock(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// ---- veiling: not cryptography, just not readable at a glance ----------------------------------------------------

function shift(text: string, key: string, sign: 1 | -1): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) - 97;
    if (code < 0 || code > 25) {
      out += text[i];
      continue;
    }
    const by = (hashSeed(key, String(i)) % 25) + 1;
    out += String.fromCharCode(97 + ((code + sign * by + 26) % 26));
  }
  return out;
}
export const veil = (text: string, key: string): string => shift(text, key, 1);
export const unveil = (text: string, key: string): string => shift(text, key, -1);

/** The veil key of a table: the day key, or 'practice-<n>'. */
export const practiceKey = (n: number): string => `practice-${n}`;

export function openTable(payload: TidePayload, key: string): OpenTable {
  const { code, tangle, stones } = payload;
  return {
    code: { len: code.len, answer: unveil(code.veiled, key) },
    tangle: { letters: tangle.letters, answer: unveil(tangle.veiled, key), lockIndex: tangle.lockIndex },
    stones: {
      start: stones.start,
      target: stones.target,
      par: stones.par,
      commonPath: unveil(stones.veiledPath, key).split(','),
    },
  };
}

/** 'newer' = written by a build this one does not understand · null = not a table at all. */
export function readPayload(value: unknown): TidePayload | 'newer' | null {
  if (typeof value !== 'object' || value === null) return null;
  const p = value as Partial<TidePayload>;
  if (typeof p.v === 'number' && p.v > PAYLOAD_VERSION) return 'newer';
  const ok =
    p.v === 1 &&
    typeof p.code?.veiled === 'string' && p.code.veiled.length === p.code.len &&
    typeof p.tangle?.veiled === 'string' && typeof p.tangle.letters === 'string' &&
    p.tangle.letters.length === p.tangle.veiled.length && Number.isInteger(p.tangle.lockIndex) &&
    typeof p.stones?.start === 'string' && typeof p.stones.target === 'string' &&
    typeof p.stones.par === 'number' && typeof p.stones.veiledPath === 'string';
  return ok ? (p as TidePayload) : null;
}

// ---- results ---------------------------------------------------------------------------------------------------

export type BiteState = 'new' | 'started' | 'done';
export function biteState(progress: BiteProgress | null | undefined, bite: Bite): BiteState {
  const run = progress?.[bite];
  if (!run) return 'new';
  return run.endedAt === undefined ? 'started' : 'done';
}
export const allEnded = (progress: BiteProgress | null | undefined): boolean =>
  BITES.every((bite) => biteState(progress, bite) === 'done');
export const nextBite = (progress: BiteProgress | null | undefined): Bite | null =>
  BITES.find((bite) => biteState(progress, bite) !== 'done') ?? null;

export function codeResult(progress: BiteProgress, table: OpenTable): CodeResult | null {
  const run = progress.code;
  if (!run) return null;
  const solved = run.endedAt !== undefined && run.solved === true;
  return { guesses: run.guesses, solved, drops: codeDrops(table.code.len, run.guesses.length, solved) };
}

export function tangleResult(progress: BiteProgress): TangleResult | null {
  const run = progress.tangle;
  if (!run) return null;
  const ended = run.endedAt !== undefined;
  const solved = ended && run.solved === true;
  const base = {
    ms: ended ? Math.min(run.ms ?? TANGLE_CAP_MS, TANGLE_CAP_MS) : TANGLE_CAP_MS,
    calm: run.calm,
    nudges: run.nudges.length,
    tries: run.tries,
    solved,
  };
  return { ...base, ...(solved && run.found ? { found: run.found } : {}), drops: tangleDrops(base) };
}

export function stonesResult(progress: BiteProgress, table: OpenTable): StonesResult | null {
  const run = progress.stones;
  if (!run) return null;
  const solved = run.endedAt !== undefined && run.solved === true;
  return {
    path: run.path,
    laid: run.laid.length,
    lifts: run.lifts,
    otter: run.otter,
    ...(run.otterWord ? { otterWord: run.otterWord } : {}),
    solved,
    drops: stonesDrops(table.stones.par, run.laid.length, solved),
  };
}

/** Whatever was done that day. Bites that never started are null; ones left half-way count 0 drops. */
export function closingResult(
  dayKey: string, member: MemberId, progress: BiteProgress | null | undefined, table: OpenTable, at: number,
): DayResult {
  const p = progress ?? {};
  const code = codeResult(p, table);
  const tangle = tangleResult(p);
  const stones = stonesResult(p, table);
  return {
    v: 1, dayKey, member, complete: allEnded(p), finishedAt: at, code, tangle, stones,
    total: (code?.drops ?? 0) + (tangle?.drops ?? 0) + (stones?.drops ?? 0),
  };
}

export const dropsOf = (r: DayResult): (Drops | null)[] =>
  [r.code?.drops ?? null, r.tangle?.drops ?? null, r.stones?.drops ?? null];

export const dayMember = (r: DayResult): DayMember => ({ drops: dropsOf(r), total: r.total, complete: r.complete });

/** A result read back from a day record. Merge patches drop null keys, so a bite that never started has gone missing. */
export const storedResult = (r: DayResult | undefined): DayResult | null =>
  r ? { ...r, code: r.code ?? null, tangle: r.tangle ?? null, stones: r.stones ?? null } : null;

export const didNothing = (r: DayResult): boolean => !r.code && !r.tangle && !r.stones;

export const allSolved = (r: DayResult): boolean =>
  Boolean(r.code?.solved && r.tangle?.solved && r.stones?.solved);

/** The day's little coincidences, best first, two at most. */
export function syncMoments(mine: DayResult, theirs: DayResult): SyncMoment[] {
  const found: SyncMoment[] = [];
  const [a, b] = [mine.code, theirs.code];
  if (a?.guesses[0] && a.guesses[0] === b?.guesses[0]) found.push({ kind: 'same-opener' });
  if (mine.stones?.solved && theirs.stones?.solved && mine.stones.path.join() === theirs.stones.path.join()) {
    found.push({ kind: 'same-path' });
  }
  const [t, u] = [mine.tangle, theirs.tangle];
  if (t?.solved && u?.solved && !t.calm && !u.calm && Math.abs(t.ms - u.ms) <= 3000) {
    found.push({ kind: 'close-clock', n: Math.round(Math.abs(t.ms - u.ms) / 1000) });
  }
  if (a?.solved && b?.solved && a.guesses.length === b.guesses.length) {
    found.push({ kind: 'same-count', n: a.guesses.length });
  }
  if (mine.total === theirs.total) found.push({ kind: 'level' });
  return found.slice(0, 2);
}

// ---- small text and list rules ---------------------------------------------------------------------------------

export function cleanTease(raw: string): string {
  return Array.from(raw.replace(/\s+/g, ' ').trim()).slice(0, TEASE_MAX).join('').trim();
}

export interface Way {
  id: string;
  label: string;
  href: string;
  icon?: string;
  hint?: string;
}
/** Three ways onward: practice first, then the first two others. `ways` must contain an entry with id 'practice'. */
export function threeWays(ways: readonly Way[]): Way[] {
  const practice = ways.filter((w) => w.id === 'practice');
  return [...practice, ...ways.filter((w) => w.id !== 'practice')].slice(0, 3);
}

/** The word a stone was changed in, for drawing: the index where two rungs differ, or -1. */
export function changedAt(from: Word, to: Word): number {
  for (let i = 0; i < to.length; i++) if (from[i] !== to[i]) return i;
  return -1;
}
