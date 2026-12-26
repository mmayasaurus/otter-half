// Small answers about shelf entries (spec 4.8, 3.7). Pure.
import { DAILY_PAID, QUIET_FINISH_DAYS, DAY_MS } from '../config';
import type { MemberId, ShelfEntry, ShelfRow } from './types';

export const utcMonth = (ms: number): string => new Date(ms).toISOString().slice(0, 7);
export function monthBefore(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export type ShelfFilter = 'all' | 'solved' | 'hearted' | 'bottles' | 'away';
export function shown(e: ShelfEntry, f: ShelfFilter): boolean {
  if (f === 'solved') return e.outcome === 'solved';
  if (f === 'away') return e.outcome !== 'solved';
  if (f === 'hearted') return Object.values(e.hearts ?? {}).some(Boolean);
  return f === 'all' || e.src === 'bottle';
}
export const newestFirst = (a: ShelfRow, b: ShelfRow): number => b.at - a.at || b.id.localeCompare(a.id);

/** 3 stars are never given: the Co-op Pearl comes only from a new longest run. */
export const starsFor = (e: Pick<ShelfEntry, 'outcome' | 'guesses'>): 0 | 1 | 2 =>
  (e.outcome !== 'solved' ? 0 : e.guesses.length === 1 ? 2 : 1);
export const paidToday = (rows: readonly ShelfEntry[], me: MemberId, today: string): number =>
  rows.filter((e) => e.paid?.[me] === today).length;
export const tierFor = (e: Pick<ShelfEntry, 'outcome'>, paid: number): 'quick' | 'none' =>
  (e.outcome === 'solved' && paid < DAILY_PAID ? 'quick' : 'none');

/** Settled glyphs whose result I have not opened: the ones to show, and the ones to put away without a word. */
export function homecoming(rows: readonly ShelfRow[], me: MemberId, now: number): { fresh: ShelfRow[]; old: ShelfRow[] } {
  const unseen = rows.filter((e) => !e.seen?.[me] && (e.maker === me || e.guesser === me)).sort((a, b) => a.at - b.at);
  const isOld = (e: ShelfRow): boolean => now - e.at > QUIET_FINISH_DAYS * DAY_MS;
  return { fresh: unseen.filter((e) => !isOld(e)), old: unseen.filter(isOld) };
}

const capital = (t: string): string => t.charAt(0).toLocaleUpperCase() + t.slice(1);
export const titleOf = (e: Pick<ShelfEntry, 'phrase'>): string => capital(e.phrase);
export function headline(e: Pick<ShelfEntry, 'outcome' | 'guesses'>): string {
  if (e.outcome === 'stumped') return 'Now you know';
  if (e.outcome === 'missed') return 'This one got away';
  return e.guesses.length === 1 ? 'First try!' : e.guesses.length === 2 ? 'Got it in two' : 'Got it in three';
}
