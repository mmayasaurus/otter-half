// Tide Pool arithmetic (spec 4.5). The level is always derived from day marks, never incremented.
import { COVE } from '../constants';
import type { PoolInput, PoolResult } from '../types';

export function restFactor(restDays: number): number {
  const days = Math.min(7, Math.max(0, Math.floor(Number.isFinite(restDays) ? restDays : 0)));
  return 1 - (COVE.poolRestScale * days) / 7;
}

export function poolTiers(restDays: number): [number, number, number] {
  const f = restFactor(restDays);
  const t = COVE.poolTiers.map((b) => Math.max(1, Math.round(b * f)));
  return [t[0], t[1], t[2]];
}

export function poolState(i: PoolInput): PoolResult {
  const drops = i.marks.reduce((sum, m) => sum + Math.min(COVE.dropsPerDay, Math.max(0, Math.floor(Number.isFinite(m.n) ? m.n : 0))), 0);
  const carried = Math.max(0, Math.floor(Number.isFinite(i.carried) ? i.carried : 0));
  const level = carried + drops;
  const tiers = poolTiers(i.restDays);
  const passed = tiers.filter((t) => t <= level).length;
  const reached = Math.max(i.paid, passed) as 0 | 1 | 2 | 3;
  return { drops, level, tiers, reached, carryOut: Math.floor(COVE.poolCarry * level) };
}

/** Where the water sits in the glass (0..1): piecewise between the three fixed marks, so no number is readable. */
export function poolFill(level: number, tiers: readonly [number, number, number]): number {
  const marks = COVE.poolMarkAt;
  if (level <= 0) return 0;
  if (level >= tiers[2]) return 1;
  // The very first drop already shows as water: the lowest part of the basin lies behind the rock.
  const stops: [number, number][] = [[0, COVE.poolFirstAt], [tiers[0], marks[0]], [tiers[1], marks[1]], [tiers[2], marks[2]]];
  for (let k = 1; k < stops.length; k++) {
    const [l0, f0] = stops[k - 1];
    const [l1, f1] = stops[k];
    if (level <= l1) return l1 === l0 ? f1 : f0 + ((level - l0) / (l1 - l0)) * (f1 - f0);
  }
  return 1;
}

export const sparkleOf = (stored: unknown): number =>
  Math.min(1, Math.max(0, (typeof stored === 'number' && Number.isFinite(stored) ? stored : 0) / COVE.sparkleFull));
