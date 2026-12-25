// What a run is before it starts: which variant, which seed, what it counts for, and whose echo swims along.
// Pure decisions, so every deep link and every "Dip again" can be tested without a screen.

import type { ChallengeView, DailyView, GhostBlob, RunContext } from '@/kits/arcade-kit';
import { GAME_ID, RULES_VERSION } from './rules';

export type Variant = 'endless' | 'sprint';
export const isVariant = (value: unknown): value is Variant => value === 'endless' || value === 'sprint';

export interface RunPlan {
  variant: Variant;
  seed: number;
  context: RunContext;
  ghost?: GhostBlob;
  /** Whose echo it is. */
  echoOf?: 'partner' | 'mine';
}

export function freePlan(variant: Variant, seed: number): RunPlan {
  return { variant, seed, context: { kind: 'free' } };
}

export function echoPlan(ghost: GhostBlob, echoOf: 'partner' | 'mine'): RunPlan {
  return { variant: 'sprint', seed: ghost.seed, context: { kind: 'free' }, ghost, echoOf };
}

/** Null when the daily cannot be played here and now; the lobby's notice has the right words for that. */
export function dailyPlan(daily: DailyView | undefined): RunPlan | null {
  if (!daily?.canPlay || daily.gameId !== GAME_ID || daily.mine || daily.closed || !isVariant(daily.variantId)) return null;
  return { variant: daily.variantId, seed: daily.seed, context: { kind: 'daily', raftDay: daily.raftDay } };
}

export function challengePlan(view: ChallengeView | undefined, ghost: GhostBlob | undefined): RunPlan | null {
  if (!view?.canPlay || view.status !== 'open' || view.gameId !== GAME_ID || view.rulesVersion !== RULES_VERSION) return null;
  if (!isVariant(view.variantId)) return null;
  const echo = view.variantId === 'sprint' && ghost?.seed === view.seed ? ghost : undefined;
  return {
    variant: view.variantId, seed: view.seed, context: { kind: 'challenge', challengeId: view.id },
    ...(echo ? { ghost: echo, echoOf: 'partner' as const } : {}),
  };
}

/** Does this challenge come with an echo worth waiting a moment for? */
export function expectsEcho(view: ChallengeView | undefined): boolean {
  return view?.variantId === 'sprint' && view.style === 'chase' && view.role === 'answerer' && view.theirsIn;
}

/** "Dip again": the same echo, the same challenge while dips are left, otherwise a fresh free run. */
export function nextPlan(plan: RunPlan, again: { seed: number; context: RunContext }): RunPlan {
  if (plan.context.kind === 'free') return plan.ghost ? plan : freePlan(plan.variant, again.seed);
  if (again.context.kind === 'challenge') return plan;
  return freePlan(plan.variant, again.seed);
}
