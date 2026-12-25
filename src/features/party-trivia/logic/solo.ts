// Spar with Barnacle: seven rounds on one phone. The run is plain data so it survives a reload.
import { BASE, DUEL_ROUNDS, FINAL_MULT } from '../config';
import type { CategoryId, StepItem } from './types';

/** The part of play-kit's Barnacle the spar needs; passed in so this file stays pure. */
export interface House {
  knows(seed: string, difficulty: 1 | 2 | 3): boolean;
  pick<T>(seed: string, options: readonly T[]): T;
}

export interface SoloRun {
  v: 1; id: string;
  /** 1..7 */
  round: number;
  phase: 'pick' | 'question' | 'reveal' | 'done';
  offer: CategoryId[];
  chosen: Partial<Record<CategoryId, number>>;
  items: StepItem[];
  picks: number[];
  barnacle: number[];
}

export function soloStart(id: string, offer: CategoryId[]): SoloRun {
  return { v: 1, id, round: 1, phase: 'pick', offer, chosen: {}, items: [], picks: [], barnacle: [] };
}

export function soloDeal(run: SoloRun, cat: CategoryId, item: StepItem): SoloRun {
  if (run.phase !== 'pick') return run;
  return { ...run, phase: 'question', items: [...run.items, item], chosen: { ...run.chosen, [cat]: (run.chosen[cat] ?? 0) + 1 } };
}

/** Barnacle's pick for a round: right as often as the house odds say, otherwise one of the other three. */
export function housePick(house: House, runId: string, round: number, item: StepItem): number {
  if (house.knows(`${runId}:${round}`, item.d)) return item.a;
  return house.pick(`${runId}:miss:${round}`, [0, 1, 2, 3].filter((i) => i !== item.a));
}

export function soloAnswer(run: SoloRun, pick: number, house: House): SoloRun {
  if (run.phase !== 'question') return run;
  const item = run.items[run.round - 1]!;
  return { ...run, phase: 'reveal', picks: [...run.picks, pick], barnacle: [...run.barnacle, housePick(house, run.id, run.round, item)] };
}

export function soloNext(run: SoloRun, offer: CategoryId[]): SoloRun {
  if (run.phase !== 'reveal') return run;
  if (run.round >= DUEL_ROUNDS) return { ...run, phase: 'done' };
  return { ...run, phase: 'pick', round: run.round + 1, offer };
}

export interface SoloScore { me: number; barnacle: number; correct: number; answered: number }
export function soloScore(run: SoloRun): SoloScore {
  const out: SoloScore = { me: 0, barnacle: 0, correct: 0, answered: run.picks.length };
  run.picks.forEach((pick, i) => {
    const worth = BASE * (i === DUEL_ROUNDS - 1 ? FINAL_MULT : 1);
    const right = run.items[i]!.a;
    if (pick === right) { out.me += worth; out.correct += 1; }
    if (run.barnacle[i] === right) out.barnacle += worth;
  });
  return out;
}

/** A stored run is trusted only when it still has the shape this version writes. */
export function readRun(text: string | null): SoloRun | null {
  if (!text) return null;
  try {
    const run = JSON.parse(text) as SoloRun;
    const played = run?.phase === 'question' ? run.round - 1 : run?.phase === 'pick' ? run.round - 1 : run?.round;
    const ok = run?.v === 1 && typeof run.id === 'string' && Array.isArray(run.items) && Array.isArray(run.picks)
      && Array.isArray(run.barnacle) && Array.isArray(run.offer) && run.picks.length === played
      && run.barnacle.length === played && run.items.length === (run.phase === 'pick' ? run.round - 1 : run.round);
    return ok ? run : null;
  } catch {
    return null;
  }
}
