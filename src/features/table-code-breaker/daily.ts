// The Tide's daily code (spec 4.10): the same four for both partners, worked out from the Raft and the date. Pure.
import { nextInts } from '@/kits/table-core-kit';
import { digits, feedback, fromDigits } from './rules';
import type { Code, Row, Shape } from './rules';
import { tideSolve } from './solve';

export const DAILY_SHAPE: Shape = { slots: 4, symbols: 6, repeats: true };
export const DAILY_LIMIT = 10;
export const KEEP_DAYS = 60;

/** `table-code-breaker.daily/{day}.{memberId}`, sealed with the day. */
export interface DailyDoc {
  v: 1;
  day: string;
  by: string;
  /** Guesses as digits: ["0123", "0145"]. */
  rows: string[];
  solved: boolean;
  used: number;
  at: number;
  paired?: true;
}
/** `table-code-breaker.draft/{memberId}`, private. */
export interface DraftDoc {
  v: 1;
  day: string;
  rows: string[];
}

const seedOf = (spaceId: string, day: string): string => `cb-daily/${spaceId}/${day}`;
export const dailyCode = (spaceId: string, day: string): Code => nextInts({ seed: seedOf(spaceId, day), n: 0 }, DAILY_SHAPE.slots, DAILY_SHAPE.symbols)[0];
export const tideRows = (spaceId: string, day: string): Row[] => tideSolve(dailyCode(spaceId, day), `${seedOf(spaceId, day)}/tide`);

/** Marks are worked out again, never stored. Anything that is not a guess is left out. */
export const marked = (code: Code, rows: readonly string[]): Row[] =>
  rows.filter((text) => /^[0-5]{4}$/.test(text)).slice(0, DAILY_LIMIT).map((text) => ({ c: fromDigits(text), ...feedback(code, fromDigits(text)) }));

/** The guesses of an unfinished puzzle. One from another day is dropped. */
export const draftRows = (draft: DraftDoc | undefined, day: string): string[] => (draft?.day === day && Array.isArray(draft.rows) ? draft.rows : []);

export const isDone = (rows: readonly Row[]): boolean => rows.length >= DAILY_LIMIT || rows.at(-1)?.e === DAILY_SHAPE.slots;

export function resultDoc(day: string, by: string, rows: readonly Row[], at: number): DailyDoc {
  return { v: 1, day, by, rows: rows.map((row) => digits(row.c)), solved: rows.at(-1)?.e === DAILY_SHAPE.slots, used: rows.length, at };
}

export const docId = (day: string, memberId: string): string => `${day}.${memberId}`;
