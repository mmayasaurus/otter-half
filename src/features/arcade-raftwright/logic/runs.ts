// The life of a solo run around the rules: opening a saved one or a fresh one, play time, undo, and the result.
import type { ComfortLevel, RunContext, RunResult } from '@/kits/arcade-kit';
import { RULES_VERSION, finishRun, newRun, place, turnSlot, type PlaceInfo } from './rules';
import type { RunDoc, Variant } from './types';

/** A pause between two bundles counts for at most this long. */
export const MAX_GAP_MS = 60_000;

export interface RunRequest {
  variant: Variant;
  context: RunContext;
  comfort: ComfortLevel;
  /** Given by the daily or the challenge; for a free run only when somebody asked for this very seed. */
  seed?: number;
  /** Never pick up a saved run ("Dip again", "Start over"). */
  fresh?: boolean;
}

/** `playing`: go on or begin. `count`: this run was finished but the kit may not have heard of it yet. */
export interface OpenedRun {
  run: RunDoc;
  state: 'playing' | 'count';
  /** A saved deck from other rules had to go. */
  outdated: boolean;
}

export function freshRun(request: RunRequest, ids: { seed: number; runId: string; at: number }): RunDoc {
  const { variant, context, comfort } = request;
  // Everybody gets the same lumber wherever scores are compared: choppy only counts in free Endless.
  const choppy = comfort === 'choppy' && variant === 'endless' && context.kind === 'free';
  return {
    v: 1, rulesVersion: RULES_VERSION, variant, context, comfort,
    core: newRun({
      seed: request.seed ?? ids.seed, recipe: choppy ? 'choppy' : 'standard', rotation: comfort === 'calm', limit: variant === 'deck20' ? 20 : null,
    }),
    undo: null, activeMs: 0, startedAt: ids.at, runId: ids.runId,
  };
}

export function openRun(saved: RunDoc | undefined, request: RunRequest, ids: { seed: number; runId: string; at: number }): OpenedRun {
  const fresh = (outdated: boolean): OpenedRun => ({ run: freshRun(request, ids), state: 'playing', outdated });
  if (!saved || request.fresh) return fresh(false);
  if (saved.variant !== request.variant || (request.seed !== undefined && saved.core.seed !== request.seed)) return fresh(false);
  if (saved.core.status === 'over') return saved.submitted ? fresh(false) : { run: saved, state: 'count', outdated: false };
  if (saved.rulesVersion !== RULES_VERSION) return fresh(true);
  return { run: saved, state: 'playing', outdated: false };
}

export function laySolo(run: RunDoc, slot: number, col: number, row: number, gapMs: number): { run: RunDoc; info: PlaceInfo } {
  const { core, info } = place(run.core, slot, col, row);
  const spent = Math.min(MAX_GAP_MS, Math.max(0, gapMs));
  return { run: { ...run, core, undo: run.core, activeMs: Math.round(run.activeMs + spent) }, info };
}

export function turnBundle(run: RunDoc, slot: number): RunDoc {
  return { ...run, core: turnSlot(run.core, slot) };
}

/** One step back. `lashed`: that bundle had launched a section. */
export function takeBack(run: RunDoc): { run: RunDoc; lashed: boolean } | null {
  if (!run.undo || run.core.status === 'over') return null;
  return { run: { ...run, core: run.undo, undo: null }, lashed: run.core.lashes > run.undo.lashes };
}

export function closeRun(run: RunDoc): RunDoc {
  return { ...run, core: finishRun(run.core), undo: null };
}

export function resultOf(run: RunDoc, labels: { bundles: string; planks: string; masts: string; lashes: string; chain: string }): RunResult {
  const { core } = run;
  return {
    gameId: 'arcade-raftwright', variantId: run.variant, seed: core.seed, rulesVersion: run.rulesVersion, score: core.score,
    durationMs: run.activeMs, comfort: run.comfort, context: run.context, runId: run.runId,
    detail: {
      [labels.bundles]: core.placed, [labels.planks]: core.planks, [labels.masts]: core.masts,
      [labels.lashes]: core.lashes, [labels.chain]: core.bestChain,
    },
  };
}

/** Whether two copies of a saved run differ in anything the player would see. */
export function isOtherState(a: RunDoc, b: RunDoc): boolean {
  return a.runId !== b.runId || JSON.stringify(a.core) !== JSON.stringify(b.core);
}
