// The lumber pile: seeded generation, restock, dealing with the fit promise, and the next-tray preview.
// The pile is an explicit array of bundle codes in state, so it can be shown, stored and re-ordered.
import { rng } from '@/core/gamekit';
import { ORIENTATIONS, RECIPES, type RecipeId } from './bundles';
import { fitsAnywhere, type Board } from './deck';
import { otherSeat, type CoreState, type Seat } from './types';

/** A pure function of (seed, pileNo, recipe). Index 0 is dealt first. */
export function makePile(seed: number, pileNo: number, recipe: RecipeId): number[] {
  const r = rng(seed).fork('pieces').fork('pile-' + pileNo);
  const out: number[] = [];
  for (const [family, count] of RECIPES[recipe]) {
    for (let i = 0; i < count; i++) out.push(r.pick(ORIENTATIONS[family]));
  }
  return r.shuffle(out);
}

function mayRestock(core: CoreState): boolean {
  return core.limit === null || core.dealt < core.limit;
}

/** A fresh pile for a run that has not dealt anything yet (pileNo 0, limit applied). */
export function firstPile(seed: number, recipe: RecipeId, limit: number | null): number[] {
  const pile = makePile(seed, 0, recipe);
  return limit === null ? pile : pile.slice(0, limit);
}

/** Mutates `core`: the next pile arrives (truncated to what the limit still allows). */
export function restock(core: CoreState): void {
  core.pileNo += 1;
  const pile = makePile(core.seed, core.pileNo, core.recipe);
  core.pile = core.limit === null ? pile : pile.slice(0, Math.max(0, core.limit - core.dealt));
}

/** How many bundles the next deal would put in the tray. */
export function dealNeed(core: CoreState): number {
  return core.limit === null ? 4 : Math.max(0, Math.min(4, core.limit - core.dealt));
}

/**
 * Mutates `core`: fills an EMPTY tray from the pile and applies the fit promise.
 * `firstSeat` (Shared Deck only) owns slots 0 and 1; the other seat owns slots 2 and 3.
 * Returns true when at least one bundle was dealt.
 */
export function deal(core: CoreState, board: Board, firstSeat?: Seat): boolean {
  if (core.tray.some((slot) => slot !== null)) return false;
  const need = dealNeed(core);
  if (need === 0) return false;
  for (let i = 0; i < need; i++) {
    if (core.pile.length === 0) restock(core);
    const code = core.pile.shift()!;
    core.tray[i] = firstSeat === undefined ? { code } : { code, owner: i < 2 ? firstSeat : otherSeat(firstSeat) };
    core.dealt += 1;
  }
  // The pile panel is never blank while lumber remains.
  if (core.pile.length === 0 && mayRestock(core)) restock(core);
  // Fit promise: judged "as dealt" (no turning), whatever the comfort level.
  const anyFits = core.tray.some((slot) => slot !== null && fitsAnywhere(board, slot.code, false));
  if (!anyFits) {
    const j = core.pile.findIndex((code) => fitsAnywhere(board, code, false));
    if (j >= 0) {
      const slot0 = core.tray[0]!;
      const displaced = slot0.code;
      slot0.code = core.pile[j]!;
      slot0.swapped = true;
      core.pile[j] = displaced;
      core.swaps += 1;
    }
  }
  return true;
}

/** The next tray's codes, without mutating. A fit-promise swap may still change the first at deal time. */
export function peekNextTray(core: CoreState): number[] {
  const need = dealNeed(core);
  const out = core.pile.slice(0, need);
  let pileNo = core.pileNo;
  let dealt = core.dealt + out.length;
  while (out.length < need && (core.limit === null || dealt < core.limit)) {
    pileNo += 1;
    const next = makePile(core.seed, pileNo, core.recipe);
    const room = core.limit === null ? next.length : core.limit - dealt;
    for (const code of next.slice(0, Math.min(room, need - out.length))) {
      out.push(code);
      dealt += 1;
    }
  }
  return out;
}

/** Deck of 20 only: the two bundles of pile 1 that arrive last, while they are still to come. */
export function finalDelivery(core: CoreState): number[] {
  if (core.limit === null || core.pileNo !== 0) return [];
  const beyond = core.limit - core.dealt - core.pile.length;
  if (beyond <= 0) return [];
  return makePile(core.seed, 1, core.recipe).slice(0, beyond);
}
