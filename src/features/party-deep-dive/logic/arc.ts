// The shape of a dive: how deep each card is, given how deep both are up for (spec 4.3 and 4.6). Pure.
import type { Cap, Depth, Length, Plan } from './plan';

export const LENGTHS = [3, 5, 8] as const;

type Target = Depth | 'S';

const T = (...row: Target[]): Target[] => row;

/** Planned depth per slot, by session length and by the gentler of the two picks. 'S' = the surfacing card. */
export const ARC: Record<Length, Record<Cap, Target[]>> = {
  2: { 2: T(2, 2), 3: T(2, 3), 4: T(2, 3) },
  3: { 2: T(2, 2, 'S'), 3: T(2, 3, 'S'), 4: T(2, 3, 'S') },
  5: { 2: T(1, 2, 1, 2, 'S'), 3: T(1, 2, 3, 3, 'S'), 4: T(1, 2, 3, 4, 'S') },
  8: { 2: T(1, 2, 1, 2, 2, 1, 2, 'S'), 3: T(1, 2, 3, 2, 3, 2, 3, 'S'), 4: T(1, 2, 3, 4, 2, 3, 4, 'S') },
};

const CAPS: Cap[] = [2, 3, 4];

/** How many leading slots are the same whatever the picks turn out to be. */
export function prefixLen(length: Length): number {
  const base = ARC[length][2];
  let n = 0;
  while (n < base.length && base[n] !== 'S' && CAPS.every((c) => ARC[length][c][n] === base[n])) n++;
  return n;
}

export function slotKind(length: Length, i: number): 'prompt' | 'surfacing' {
  return ARC[length][2][i] === 'S' ? 'surfacing' : 'prompt';
}

/** The depth to deal slot `i` at, now. 'needs-cap' = it depends on a pick that is not in yet. */
export function depthForSlot(plan: Pick<Plan, 'length' | 'cap' | 'slots'>, i: number): Depth | 'S' | 'needs-cap' {
  const t = ARC[plan.length][plan.cap ?? 2][i];
  // The closing card never depends on the picks: "Surface now" can reach it before both are in.
  if (t === undefined || t === 'S') return 'S';
  if (plan.cap == null && i >= prefixLen(plan.length)) return 'needs-cap';
  let prev = 0;
  for (let k = i - 1; k >= 0 && prev === 0; k--) {
    const s = plan.slots[k];
    if (s?.kind === 'prompt') prev = s.depth;
  }
  // Never more than one step down at a time, also after the limit rose or a deal came out shallower than planned.
  const d = prev === 0 ? t : Math.min(t, prev + 1);
  return (prev === 4 && d === 4 ? 3 : d) as Depth;
}

/** The slot after whose reveal the one "go deeper" offer appears, or null for none. */
export function tideOfferSlot(length: Length, cap: Cap | null): number | null {
  if (cap == null || cap === 4 || length === 2) return null;
  const row = ARC[length][cap];
  const at = row.indexOf(cap);
  return at >= 0 && row.slice(at + 1).some((t) => t !== 'S') ? at : null;
}

/** The session length a Moonpath stage of `rounds` cards becomes. */
export function lengthForRounds(rounds: number | undefined): Length {
  if (rounds === undefined || rounds <= 2) return 2;
  if (rounds <= 4) return 3;
  return rounds <= 6 ? 5 : 8;
}

/** The nearest session length for a quick start link. */
export function nearestLength(rounds: number | undefined): 3 | 5 | 8 {
  if (rounds === undefined || !Number.isFinite(rounds)) return 5;
  return rounds <= 3 ? 3 : rounds <= 6 ? 5 : 8;
}
