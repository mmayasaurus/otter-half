// Playing a level many times with the bot to learn how hard it is (spec 4.17), and comfort-level move counts.
import { pickMove } from '../bot';
import { CALIBRATION_SKILL } from '../constants';
import { playSim, startSim } from '../engine';
import { sgRng, sgSeed } from '../prng';
import type { Band, Calibration, LevelDef } from '../types';

/** The value `needed` holds for a run that never met its goals. */
export const NEVER = 99;

export interface CalibrationRun extends Calibration {
  /** Runs whose opening board needed a washed-in Moonstone. Always 0 for a shippable level. */
  washIns: number;
}

export function runCalibration(level: LevelDef, runs = 200,
  opts: { skill?: number; seedBase?: number; moveCap?: number } = {}): CalibrationRun {
  const skill = opts.skill ?? CALIBRATION_SKILL;
  const played = opts.moveCap === undefined ? level : { ...level, moves: opts.moveCap };
  const needed: number[] = [];
  const winScores: number[] = [];
  let leftTotal = 0;
  let washIns = 0;
  for (let i = 0; i < runs; i++) {
    const seed = sgSeed(level.id, opts.seedBase ?? 0, i);
    const { sim, washed } = startSim(played, seed);
    if (washed) washIns++;
    const rng = sgRng(sgSeed('bot', seed));
    while (sim.status === 'playing') playSim(sim, pickMove(sim, rng, skill), null);
    if (sim.status === 'won') {
      needed.push(sim.movesMade);
      winScores.push(sim.score);
      leftTotal += played.moves - sim.movesMade;
    } else needed.push(NEVER);
  }
  const wins = winScores.length;
  needed.sort((a, b) => a - b);
  winScores.sort((a, b) => a - b);
  return { passRate: runs > 0 ? wins / runs : 0, avgMovesLeft: wins > 0 ? leftTotal / wins : 0, needed, winScores, washIns };
}

export function calibrateLevel(level: LevelDef, runs = 200,
  opts?: { skill?: number; seedBase?: number; moveCap?: number }): Calibration {
  const { passRate, avgMovesLeft, needed, winScores } = runCalibration(level, runs, opts);
  return { passRate, avgMovesLeft, needed, winScores };
}

export const BAND_TARGET: Readonly<Record<Band, { min: number; max: number; fit: number }>> = {
  calm: { min: 0.85, max: 1, fit: 0.9 },
  rolling: { min: 0.6, max: 0.8, fit: 0.7 },
  choppy: { min: 0.4, max: 0.55, fit: 0.48 },
};

/** The smallest move count in 8..40 for which enough runs had met their goals, or null. */
export function fitMoves(needed: readonly number[], share: number): number | null {
  for (let m = 8; m <= 40; m++) {
    if (needed.filter((n) => n <= m).length >= share * needed.length) return m;
  }
  return null;
}

export function comfortMoves(level: LevelDef, comfort: 'calm' | 'rolling' | 'choppy'): number {
  if (comfort === 'calm') return level.moves + Math.ceil((level.moves * 15) / 100);
  if (comfort === 'choppy') return level.moves - Math.floor(level.moves / 10);
  return level.moves;
}
