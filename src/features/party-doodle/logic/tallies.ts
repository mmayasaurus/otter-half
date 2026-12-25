// The shared totals (spec 4.8). Only the settle batch writes them. Pure.
import { BEST_MIN } from '../config';
import type { RoundOutcome, Tallies, Tier, WordSource } from './types';

export const ZERO: Tallies = { v: 1, run: 0, best: 0, points: 0, rounds: 0, solved: 0, threes: 0, bottles: 0, lastAt: 0 };

export interface SettledRound { outcome: Exclude<RoundOutcome, 'dropped'>; points: number; tier: Tier; source: WordSource; at: number }

export function applyResult(t: Tallies, r: SettledRound): { next: Tallies; runAfter: number; newBest: boolean } {
  const solved = r.outcome === 'solved';
  const run = solved ? t.run + 1 : 0;
  const next: Tallies = {
    ...t,
    run,
    best: Math.max(t.best, run),
    points: t.points + (solved ? r.points : 0),
    rounds: t.rounds + 1,
    solved: t.solved + (solved ? 1 : 0),
    threes: t.threes + (solved && r.tier === 3 ? 1 : 0),
    bottles: t.bottles + (solved && r.source === 'custom' ? 1 : 0),
    lastAt: Math.max(t.lastAt, r.at),
  };
  return { next, runAfter: run, newBest: solved && run > t.best && run >= BEST_MIN };
}
