// The Hunt: take turns looking for urchins. Find one and dip again; open plain sand and the turn passes.
import { defineGame, IllegalMove, type Seat } from '@/core/match/game';
import { nbrs, pack2, unpack2 } from './grid';
import { botDip } from './huntBot';
import { boardFor, floodCells, huntGen } from './layout';
import type { View } from './solver';
import { HUNT_TARGET, PATCH_TARGET, RULES_VERSION, SPECS, type BoardSpec } from './spec';

export interface HuntConfig {
  seed: number;
  starter: Seat;
}
export type HuntMove = { k: 'dip'; c: number } | { k: 'ping' };
export interface HuntRecap {
  seat: Seat;
  dips: { c: number; hit: boolean }[];
}
export interface HuntState {
  v: 1;
  rulesVersion: number;
  seed: number;
  gen: number;
  /** Two bits per cell: 0 covered, 1 open, 2 found by seat 0, 3 found by seat 1. */
  cells: string;
  scores: [number, number];
  starter: Seat;
  turn: Seat;
  /** 'opening' until the starter's first turn has ended. */
  phase: 'opening' | 'play' | 'over';
  pingUsed: [boolean, boolean];
  /** Cells the second splash opened. */
  splash: number[];
  /** The current turn, or the last one until the next seat makes its first dip. */
  recap: HuntRecap;
  /** Completed turns. */
  passes: number;
}

export const HUNT_SPEC: BoardSpec = SPECS.hunt;
export const HUNT_CELLS = HUNT_SPEC.cols * HUNT_SPEC.rows;
const RECAP_LIMIT = 30;

export function huntBoard(state: Pick<HuntState, 'seed' | 'gen'>): { layout: Uint8Array; counts: Uint8Array } {
  return boardFor(HUNT_SPEC, state.seed, null, state.gen);
}

export function huntCells(state: Pick<HuntState, 'cells'>): Uint8Array {
  return unpack2(state.cells, HUNT_CELLS);
}

/** What both players can see, in the solver's terms. */
export function huntView(state: Pick<HuntState, 'seed' | 'gen' | 'cells'>): View {
  const cells = huntCells(state);
  const { counts } = huntBoard(state);
  return {
    spec: HUNT_SPEC,
    counts,
    open: cells.map((c) => (c === 1 ? 1 : 0)),
    shown: cells.map((c) => (c >= 2 ? 1 : 0)),
    total: HUNT_SPEC.urchins,
  };
}

/**
 * The covered, urchin-free zero cell whose flood would newly open the number of cells closest to `target`
 * (ties: lowest index). Without one: the covered safe cell with the lowest count. −1 when none is covered.
 */
export function openingCell(spec: BoardSpec, layout: Uint8Array, counts: Uint8Array, cells: Uint8Array, target: number): number {
  const isOpen = cells.map((c) => (c === 0 ? 0 : 1));
  const measured = new Uint8Array(cells.length);
  let best = -1;
  let bestGap = Infinity;
  let fallback = -1;
  for (let c = 0; c < cells.length; c++) {
    if (cells[c] !== 0 || layout[c]) continue;
    if (counts[c] !== 0) {
      if (fallback < 0 || counts[c]! < counts[fallback]!) fallback = c;
      continue;
    }
    if (measured[c]) continue;
    const region = floodCells(spec, counts, isOpen, c);
    // Every zero of one region opens the same cells, and this is the region's lowest zero.
    for (const cell of region) if (counts[cell] === 0) measured[cell] = 1;
    const gap = Math.abs(region.length - target);
    if (gap < bestGap) {
      best = c;
      bestGap = gap;
    }
  }
  return best >= 0 ? best : fallback;
}

function openFrom(spec: BoardSpec, counts: Uint8Array, cells: Uint8Array, start: number): number[] {
  if (start < 0) return [];
  const opened = floodCells(spec, counts, cells, start);
  for (const c of opened) cells[c] = 1;
  return opened;
}

/** Urchins in the 3×3 block around `cell` (clipped at the edges), found or not. */
export function pingValue(spec: BoardSpec, layout: Uint8Array, cell: number): number {
  return pingBlock(spec, cell).reduce((n, c) => n + layout[c]!, 0);
}

/** The cells a sonar ping at `cell` listens to, ascending. */
export function pingBlock(spec: BoardSpec, cell: number): number[] {
  return [cell, ...nbrs(spec)[cell]!].sort((a, b) => a - b);
}

export function hiddenLeft(state: Pick<HuntState, 'scores'>): number {
  return HUNT_SPEC.urchins - state.scores[0] - state.scores[1];
}

/** Finds of a recap, and the number that ended the turn (null while the turn is still running). */
export function readRecap(state: Pick<HuntState, 'recap' | 'seed' | 'gen'>): { found: number; opened: number | null } {
  const { counts } = huntBoard(state);
  const last = state.recap.dips[state.recap.dips.length - 1];
  return { found: state.recap.dips.filter((d) => d.hit).length, opened: last && !last.hit ? counts[last.c]! : null };
}

/** "found 2, then opened a 3" — completes a sentence that starts with a name. */
export function recapPhrase(state: Pick<HuntState, 'recap' | 'seed' | 'gen'>): string {
  const { found, opened } = readRecap(state);
  const sand = opened === null ? '' : opened === 0 ? 'opened clear sand' : `opened ${opened === 8 ? 'an' : 'a'} ${opened}`;
  if (found === 0) return sand;
  return sand ? `found ${found}, then ${sand}` : `found ${found}`;
}

function newRecap(state: HuntState, seat: Seat): HuntRecap {
  // A recap belongs to one turn: it restarts with the first dip after the turn has passed.
  const last = state.recap.dips[state.recap.dips.length - 1];
  const running = state.recap.seat === seat && (last === undefined || last.hit);
  return running ? { seat, dips: state.recap.dips.slice() } : { seat, dips: [] };
}

export const HuntGame = defineGame<HuntState, HuntMove, HuntConfig>({
  id: 'arcade-urchin-hunt',
  name: 'The Hunt',
  icon: '🌊',
  defaultConfig: { seed: 1, starter: 0 },
  // The arcade rule: the same Shells for both hunters, whoever fills the bucket.
  rewards: { win: 0 },

  setup({ config }) {
    const seed = config.seed >>> 0;
    const gen = huntGen(HUNT_SPEC, seed);
    const { layout, counts } = boardFor(HUNT_SPEC, seed, null, gen);
    const cells = new Uint8Array(HUNT_CELLS);
    openFrom(HUNT_SPEC, counts, cells, openingCell(HUNT_SPEC, layout, counts, cells, PATCH_TARGET));
    const starter: Seat = config.starter === 1 ? 1 : 0;
    return {
      v: 1,
      rulesVersion: RULES_VERSION,
      seed,
      gen,
      cells: pack2(cells),
      scores: [0, 0],
      starter,
      turn: starter,
      phase: 'opening',
      pingUsed: [false, false],
      splash: [],
      recap: { seat: starter, dips: [] },
      passes: 0,
    };
  },

  turn: (state) => (state.phase === 'over' ? null : state.turn),

  move(state, move, seat) {
    if (state.rulesVersion !== RULES_VERSION) throw new IllegalMove('This hunt was started under older tide rules');
    if (state.phase === 'over') throw new IllegalMove('This hunt is over');
    if (seat !== state.turn) throw new IllegalMove('It is not your dip yet');
    if (move.k === 'ping') {
      if (state.pingUsed[seat]) throw new IllegalMove('Your sonar is spent');
      const pingUsed: [boolean, boolean] = [...state.pingUsed];
      pingUsed[seat] = true;
      return { ...state, pingUsed };
    }
    if (move.k !== 'dip') throw new IllegalMove();
    const c = move.c;
    if (!Number.isInteger(c) || c < 0 || c >= HUNT_CELLS) throw new IllegalMove('That is outside the pool');
    const cells = huntCells(state);
    if (cells[c] !== 0) throw new IllegalMove('That cell is already open');

    const { layout, counts } = huntBoard(state);
    const recap = newRecap(state, seat);
    recap.dips.push({ c, hit: layout[c] === 1 });
    if (recap.dips.length > RECAP_LIMIT) recap.dips.shift();

    if (layout[c]) {
      cells[c] = seat === 0 ? 2 : 3;
      const scores: [number, number] = [...state.scores];
      scores[seat] += 1;
      return { ...state, cells: pack2(cells), scores, recap, phase: scores[seat] >= HUNT_TARGET ? 'over' : state.phase };
    }

    openFrom(HUNT_SPEC, counts, cells, c);
    let splash = state.splash;
    if (state.phase === 'opening') {
      // The second player begins with a fresh patch of their own.
      splash = openFrom(HUNT_SPEC, counts, cells, openingCell(HUNT_SPEC, layout, counts, cells, PATCH_TARGET));
    }
    return { ...state, cells: pack2(cells), recap, splash, phase: 'play', turn: seat === 0 ? 1 : 0, passes: state.passes + 1 };
  },

  result(state) {
    if (state.phase !== 'over') return null;
    return { winner: state.scores[0] >= HUNT_TARGET ? 0 : 1, scores: [...state.scores], reason: 'bucket' };
  },

  moves(state, seat) {
    if (state.phase === 'over' || seat !== state.turn) return [];
    const out: HuntMove[] = [];
    huntCells(state).forEach((v, c) => {
      if (v === 0) out.push({ k: 'dip', c });
    });
    if (!state.pingUsed[seat]) out.push({ k: 'ping' });
    return out;
  },

  ai: (state, _seat, level, rng) => ({ k: 'dip', c: botDip(huntView(state), level, rng) }),

  // Inbox items in our own words. Public facts only: they are read before the hunt is opened.
  notice({ event, matchId, from, state, standard }) {
    const link = `/f/arcade-urchin-hunt/hunt/m/${matchId}`;
    if (event === 'start') return { title: `${from.name} started a hunt`, body: `The first dip is yours. ${HUNT_SPEC.urchins} urchins are napping.`, link };
    if (event !== 'turn') return { ...standard, link };
    const { found, opened } = readRecap(state);
    const left = opened === null ? '' : opened === 0 ? 'left you a patch of clear sand' : `left you ${opened === 8 ? 'an' : 'a'} ${opened}`;
    const story = [found > 0 ? `found ${found}` : '', left].filter(Boolean).join(' and ');
    return { title: 'Your dip in The Hunt', body: story ? `${from.name} ${story}.` : standard.body, link };
  },

  // Read by lobby rows, so: public facts only.
  summary(state) {
    if (state.phase === 'over') return `${Math.max(...state.scores)} to ${Math.min(...state.scores)}`;
    const phrase = recapPhrase(state);
    return phrase || `${hiddenLeft(state)} urchins napping`;
  },
});
