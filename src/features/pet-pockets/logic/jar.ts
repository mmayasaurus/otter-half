// The comfort jar's draw (spec 4.8). Pure and deterministic for a given state and random source.
import { JAR_DRAWS_PER_DAY, JAR_LINES_MAX, JAR_PARTNER_BIAS } from '../limits';
import type { JarState, LocalDay } from '../types';

export const EMPTY_JAR: JarState = { n: 0, drawn: [], otterDrawn: [] };

export interface DrawInput {
  /** ids of the lines my partner wrote, ascending */
  partnerIds: readonly string[];
  /** ids of the otter bank, ascending */
  otterIds: readonly string[];
  state: JarState;
  /** 0 <= x < 1; called at most twice */
  rand: () => number;
}
export interface Draw { id: string; source: 'partner' | 'otter'; next: JarState }

/** No line repeats until its whole side has been drawn, and the same line never comes twice in a row. */
export function drawFromJar({ partnerIds, otterIds, state, rand }: DrawInput): Draw {
  let drawn = state.drawn.filter((id) => partnerIds.includes(id)); // lines taken out of the jar are forgotten
  let otterDrawn = state.otterDrawn.filter((id) => otterIds.includes(id));
  let pFresh = partnerIds.filter((id) => !drawn.includes(id));
  let oFresh = otterIds.filter((id) => !otterDrawn.includes(id));
  if (partnerIds.length > 0 && pFresh.length === 0) { drawn = []; pFresh = [...partnerIds]; }
  if (oFresh.length === 0) { otterDrawn = []; oFresh = [...otterIds]; }
  const pPool = pFresh.filter((id) => id !== state.last);
  const oPool = oFresh.filter((id) => id !== state.last);
  const source = pPool.length === 0 ? 'otter' : oPool.length === 0 ? 'partner' : rand() < JAR_PARTNER_BIAS ? 'partner' : 'otter';
  const pool = source === 'partner' ? pPool : oPool;
  const id = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))] as string;
  return {
    id,
    source,
    next: {
      ...state, n: state.n + 1, last: id,
      drawn: source === 'partner' ? [...drawn, id] : drawn,
      otterDrawn: source === 'otter' ? [...otterDrawn, id] : otterDrawn,
    },
  };
}

export const drawsLeft = (state: JarState, today: LocalDay): number =>
  Math.max(0, JAR_DRAWS_PER_DAY - (state.day === today ? (state.count ?? 0) : 0));
/** Books one draw on `today`. */
export const spendDraw = (state: JarState, today: LocalDay): JarState =>
  ({ ...state, day: today, count: (state.day === today ? (state.count ?? 0) : 0) + 1 });

export const canAddLine = (mine: number): boolean => mine < JAR_LINES_MAX;
/** How full the writer's jar is drawn: empty, a few, half, full. A picture, never a number. */
export const jarLevel = (mine: number): 0 | 1 | 2 | 3 => (mine <= 0 ? 0 : mine <= 5 ? 1 : mine <= 15 ? 2 : 3);
