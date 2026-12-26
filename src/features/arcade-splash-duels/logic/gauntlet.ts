// The resume save of a gauntlet and the result it ends in (spec 3.4 and 5). Pure.
import type { ComfortLevel, RunContext, RunResult, Seed } from '@/kits/arcade-kit';
import { GAUNTLET_SPLASHES, pickGauntlet } from './lineup';
import { isSplashId, rulesOf } from './splashes';
import { GAME_ID, RULES_VERSION, VARIANT_ID } from './types';
import type { SplashId, SplashScore } from './types';

export type Slot = 'free' | `daily-${string}` | `ch-${string}`;
export interface DoneSplash { points: number; raw: number; line: string; ms: number; level: ComfortLevel; best?: boolean }
export interface GauntletSave {
  v: 1; rulesVersion: number; runId: string; slot: Slot; seed: number; lineup: SplashId[];
  done: DoneSplash[];
  /** The prompt set the next start of the current splash uses. */
  again: number;
  savedAt: number;
}

export const slotOf = (context: RunContext): Slot =>
  (context.kind === 'daily' ? `daily-${context.raftDay}` : context.kind === 'challenge' ? `ch-${context.challengeId}` : 'free');

export const freshSave = (runId: string, context: RunContext, seed: Seed, savedAt: number): GauntletSave => ({
  v: 1, rulesVersion: RULES_VERSION, runId, slot: slotOf(context), seed, lineup: pickGauntlet(seed), done: [], again: 0, savedAt,
});

/** A save this build can carry on for this context, or undefined. A free one with nothing done is not worth asking about. */
export function usableSave(value: GauntletSave | undefined, context: RunContext, seed: Seed | undefined): GauntletSave | undefined {
  if (!value || value.v !== 1 || value.rulesVersion !== RULES_VERSION || value.slot !== slotOf(context) || typeof value.runId !== 'string') return undefined;
  if (seed !== undefined && value.seed !== seed) return undefined;
  if (!Array.isArray(value.done) || value.done.length > GAUNTLET_SPLASHES || !Array.isArray(value.lineup) || !value.lineup.every(isSplashId)) return undefined;
  if (value.lineup.join() !== pickGauntlet(value.seed).join()) return undefined;
  return context.kind === 'free' && value.done.length === 0 ? undefined : value;
}

export const totalOf = (done: readonly { points: number }[]): number => done.reduce((n, d) => n + d.points, 0);

const GENTLE_FIRST: readonly ComfortLevel[] = ['calm', 'rolling', 'choppy'];
/** The gentlest level used in the run: a change half-way never makes a score look harder won than it was. */
export const levelOf = (done: readonly { level: ComfortLevel }[], fallback: ComfortLevel): ComfortLevel =>
  GENTLE_FIRST.find((l) => done.some((d) => d.level === l)) ?? fallback;

export const doneSplash = (score: SplashScore, ms: number, level: ComfortLevel, best: boolean): DoneSplash =>
  ({ points: score.points, raw: score.raw, line: score.line, ms: Math.round(ms), level, ...(best ? { best: true } : {}) });

export function resultOf(save: GauntletSave, context: RunContext, fallback: ComfortLevel): RunResult {
  return {
    gameId: GAME_ID, variantId: VARIANT_ID, seed: save.seed, rulesVersion: RULES_VERSION, score: totalOf(save.done),
    durationMs: save.done.reduce((n, d) => n + d.ms, 0), comfort: levelOf(save.done, fallback), context, runId: save.runId,
    detail: Object.fromEntries(save.done.map((d, i) => [rulesOf(save.lineup[i]!).title, d.points])),
  };
}
