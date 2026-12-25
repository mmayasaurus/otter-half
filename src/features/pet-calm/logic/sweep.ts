// Sense Sweep: five trays that need 5, 4, 3, 2 and 1. A pure reducer; the screen only draws it.
import { rng } from '@/core/gamekit';
import { COUNT_WORDS, LANES } from '../content/lanes';
import type { LaneId } from '../types';

export interface Tray {
  need: number;
  got: number;
  lane: LaneId;
  status: 'waiting' | 'open' | 'filled' | 'skipped';
}
export interface SweepState {
  trays: Tray[];
  active: number;
  phase: 'intro' | 'trays' | 'outro';
}
export type SweepAction =
  | { type: 'begin' }
  | { type: 'found' }
  | { type: 'advance' }
  | { type: 'swap' }
  | { type: 'skip' }
  | { type: 'back' };

export const NEEDS = [5, 4, 3, 2, 1] as const;
/** What each tray may ask for, its default first. */
export const CYCLES: LaneId[][] = [
  ['see', 'near', 'still', 'move'],
  ['touch', 'inside', 'move', 'near'],
  ['hear', 'inside', 'still', 'touch'],
  ['smell', 'inside', 'kind', 'move'],
  ['taste', 'kind', 'inside', 'smell'],
];
export const COMPLETE_TRAYS = 3;

/** The first lane of the cycle, looking from `start` onward and wrapping, that is not taken. */
function firstFree(cycle: LaneId[], start: number, taken: Set<LaneId>): LaneId | null {
  for (let i = 0; i < cycle.length; i++) {
    const lane = cycle[(start + i) % cycle.length];
    if (!taken.has(lane)) return lane;
  }
  return null;
}

export function resolveLanes(remembered: (LaneId | null)[] = []): LaneId[] {
  const taken = new Set<LaneId>();
  return CYCLES.map((cycle, i) => {
    const wanted = remembered[i];
    const start = wanted ? Math.max(0, cycle.indexOf(wanted)) : 0;
    const lane = firstFree(cycle, start, taken) ?? cycle[0];
    taken.add(lane);
    return lane;
  });
}

/** The lane a swap leads to; the same lane when every other one is in use. */
export function nextLane(trays: Pick<Tray, 'lane'>[], index: number): LaneId {
  const cycle = CYCLES[index];
  const current = trays[index].lane;
  const taken = new Set(trays.filter((_, i) => i !== index).map((t) => t.lane));
  return firstFree(cycle, cycle.indexOf(current) + 1, taken) ?? current;
}

export function initSweep(opts: { intro: boolean; lanes?: (LaneId | null)[] }): SweepState {
  const lanes = resolveLanes(opts.lanes);
  return {
    trays: NEEDS.map((need, i) => ({ need, got: 0, lane: lanes[i], status: i === 0 && !opts.intro ? 'open' : 'waiting' })),
    active: 0,
    phase: opts.intro ? 'intro' : 'trays',
  };
}

function patch(s: SweepState, index: number, change: Partial<Tray>): SweepState {
  return { ...s, trays: s.trays.map((t, i) => (i === index ? { ...t, ...change } : t)) };
}
/** Arriving at a tray: a full one stays full, anything else opens. */
function openAt(s: SweepState, index: number): SweepState {
  const next = { ...s, active: index, phase: 'trays' as const };
  return s.trays[index].status === 'filled' ? next : patch(next, index, { status: 'open' });
}
function onward(s: SweepState): SweepState {
  return s.active >= s.trays.length - 1 ? { ...s, phase: 'outro' } : openAt(s, s.active + 1);
}

export function sweepReduce(s: SweepState, a: SweepAction): SweepState {
  if (a.type === 'begin') return s.phase === 'intro' ? openAt(s, 0) : s;
  if (a.type === 'back') {
    if (s.phase === 'outro') return openAt(s, s.trays.length - 1);
    if (s.phase !== 'trays' || s.active === 0) return s;
    const left = s.trays[s.active].status === 'open' ? patch(s, s.active, { status: 'waiting' }) : s;
    return openAt(left, s.active - 1);
  }
  if (s.phase !== 'trays') return s;
  const tray = s.trays[s.active];
  switch (a.type) {
    case 'found': {
      if (tray.status !== 'open' || tray.got >= tray.need) return s;
      const got = tray.got + 1;
      return patch(s, s.active, { got, status: got === tray.need ? 'filled' : 'open' });
    }
    case 'advance':
      return tray.status === 'filled' || tray.status === 'skipped' ? onward(s) : s;
    case 'skip':
      return onward(tray.status === 'filled' ? s : patch(s, s.active, { status: 'skipped' }));
    case 'swap': {
      if (tray.status !== 'open') return s;
      const lane = nextLane(s.trays, s.active);
      return lane === tray.lane ? s : patch(s, s.active, { lane });
    }
    default:
      return s;
  }
}

export function sweepSummary(s: SweepState): { traysFilled: number; traysSkipped: number; found: number; completed: boolean } {
  const traysFilled = s.trays.filter((t) => t.status === 'filled').length;
  return {
    traysFilled,
    traysSkipped: s.trays.filter((t) => t.status === 'skipped').length,
    found: s.trays.reduce((sum, t) => sum + t.got, 0),
    completed: s.phase === 'outro' && traysFilled >= COMPLETE_TRAYS,
  };
}

export function lanePhrase(need: number, lane: LaneId): string {
  return need === 1 ? LANES[lane].one : LANES[lane].many;
}
/** "Four things you can feel against you" */
export function trayPrompt(need: number, lane: LaneId): string {
  return `${COUNT_WORDS[need] ?? String(need)} ${lanePhrase(need, lane)}`;
}
/** A lane's hint changes by day and never within one sweep. */
export function hintIndex(dayKey: string, lane: LaneId): number {
  return rng(`${dayKey}:${lane}`).int(0, LANES[lane].hints.length - 1);
}
