// The voyage's state machine, always derived from timestamps (spec 4.5, 8). Pure.
import type { CrewSeat, MemberId, ServerTime, VoyageDoc } from '../types';

export type Phase = 'away' | 'ashore' | 'asking' | 'open';
export type Step = 'homecoming' | 'question' | 'waiting' | 'reveal';

export function phaseOf(v: VoyageDoc, at: ServerTime): Phase {
  if (v.reveal) return 'open';
  if (v.story) return 'asking';
  return at < v.returnsAt ? 'away' : 'ashore';
}

/** Where a crew member stands in the unpacking. */
export function myStep(v: VoyageDoc, mine: { unpacked: boolean; replied: boolean }, at: ServerTime): Step {
  if (!mine.replied && !mine.unpacked) return 'homecoming';
  if (!mine.replied) return v.story ? 'question' : 'homecoming';
  return phaseOf(v, at) === 'open' ? 'reveal' : 'waiting';
}

/** Launcher first, then in the order they boarded. */
export function crewIds(v: VoyageDoc): MemberId[] {
  return (Object.entries(v.crew ?? {}) as [MemberId, CrewSeat | null][])
    .filter((e): e is [MemberId, CrewSeat] => Boolean(e[1]))
    .sort(([a, x], [b, y]) => Number(b === v.launchedBy) - Number(a === v.launchedBy) || x.joinedAt - y.joinedAt || (a < b ? -1 : 1))
    .map(([id]) => id);
}
export function isJoint(v: VoyageDoc): boolean {
  const seats = crewIds(v).map((id) => v.crew[id] as CrewSeat);
  return seats.length === 2 && seats.every((s) => s.role === 'paddling' && s.paidAt !== undefined);
}

export function progressOf(v: Pick<VoyageDoc, 'departedAt' | 'returnsAt'>, at: ServerTime): number {
  const span = v.returnsAt - v.departedAt;
  if (!(span > 0)) return 1;
  return Math.min(1, Math.max(0, (at - v.departedAt) / span));
}

export type Leg = 'outbound' | 'exploring' | 'homebound';
/** Which third of the trip it is, for the away lines. */
export function legOf(p: number): Leg {
  return p < 1 / 3 ? 'outbound' : p < 2 / 3 ? 'exploring' : 'homebound';
}

const OUT = 0.45;
const BACK = 0.55;
/** Where the boat is on the strip: 0 = the Float, 1 = the place. */
export function routePosition(p: number): { at: number; heading: 'out' | 'parked' | 'home' } {
  const q = Math.min(1, Math.max(0, p));
  if (q < OUT) return { at: q / OUT, heading: 'out' };
  if (q <= BACK) return { at: 1, heading: 'parked' };
  return { at: (1 - q) / (1 - BACK), heading: 'home' };
}
