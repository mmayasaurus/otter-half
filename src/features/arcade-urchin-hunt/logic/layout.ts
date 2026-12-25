// Where the urchins sleep. A layout is never stored per cell: it is a pure function of
// (spec, seed, first dipped cell, generation), so a pool document only needs those four numbers.
import { rng } from '@/core/gamekit';
import { nbrs } from './grid';
import { solvesFrom } from './solver';
import { MAX_GEN, MAX_HUNT_GEN, SPECS, cellCount, type BoardSpec } from './spec';

/** 1 = urchin. `first` is the first dipped cell (it and its neighbours stay clear), or null for The Hunt. */
export function layoutFor(spec: BoardSpec, seed: number, first: number | null, gen: number): Uint8Array {
  const total = cellCount(spec);
  const n = Math.max(spec.urchins - 4, spec.urchins - Math.floor(gen / 200));
  const safeZone = new Uint8Array(total);
  if (first !== null && first >= 0 && first < total) {
    safeZone[first] = 1;
    for (const nb of nbrs(spec)[first]!) safeZone[nb] = 1;
  }
  const candidates: number[] = [];
  for (let i = 0; i < total; i++) if (!safeZone[i]) candidates.push(i);

  // Our own Fisher–Yates, so a kit helper can never change what a seed produces.
  const r = rng(seed >>> 0).fork('urchins:' + gen);
  for (let i = candidates.length - 1; i >= 1; i--) {
    const j = r.int(0, i);
    const tmp = candidates[i]!;
    candidates[i] = candidates[j]!;
    candidates[j] = tmp;
  }
  const layout = new Uint8Array(total);
  const take = Math.min(n, candidates.length);
  for (let k = 0; k < take; k++) layout[candidates[k]!] = 1;
  return layout;
}

/** count(c) for every cell: how many urchins doze next door. */
export function countsFor(spec: BoardSpec, layout: Uint8Array): Uint8Array {
  const table = nbrs(spec);
  const counts = new Uint8Array(layout.length);
  for (let i = 0; i < layout.length; i++) {
    let c = 0;
    for (const nb of table[i]!) c += layout[nb]!;
    counts[i] = c;
  }
  return counts;
}

export function urchinTotal(layout: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < layout.length; i++) n += layout[i]!;
  return n;
}

/**
 * The cells a dip on the safe, still covered cell `start` would open: the cell itself and, when its count
 * is zero, the whole zero-connected region with its numbered rim. Breadth-first, `start` first.
 * `isOpen` says which cells are already open. A flood can never reach an urchin.
 */
export function floodCells(spec: BoardSpec, counts: Uint8Array, isOpen: ArrayLike<number>, start: number): number[] {
  const table = nbrs(spec);
  const seen = new Uint8Array(counts.length);
  const out = [start];
  seen[start] = 1;
  for (let head = 0; head < out.length; head++) {
    const cur = out[head]!;
    if (counts[cur] !== 0) continue;
    for (const nb of table[cur]!) {
      if (seen[nb] || isOpen[nb]) continue;
      seen[nb] = 1;
      out.push(nb);
    }
  }
  return out;
}

/** The first generation whose layout can be finished from `first` by reasoning alone. */
export function generatePool(spec: BoardSpec, seed: number, first: number): { gen: number } {
  for (let gen = 0; gen < MAX_GEN; gen++) {
    if (solvesFrom(spec, layoutFor(spec, seed, first, gen), first)) return { gen };
  }
  return { gen: MAX_GEN };
}

/**
 * The same search in slices, so the first-dip ripple never stutters: works for at most `sliceMs`, then
 * awaits `pause()` (a frame) before carrying on. The clock is passed in to keep this module pure.
 */
export async function generatePoolSliced(
  spec: BoardSpec,
  seed: number,
  first: number,
  io: { clock: () => number; pause: () => Promise<void>; sliceMs?: number },
): Promise<{ gen: number }> {
  const slice = io.sliceMs ?? 8;
  let sliceStart = io.clock();
  for (let gen = 0; gen < MAX_GEN; gen++) {
    if (solvesFrom(spec, layoutFor(spec, seed, first, gen), first)) return { gen };
    if (io.clock() - sliceStart >= slice) {
      await io.pause();
      sliceStart = io.clock();
    }
  }
  return { gen: MAX_GEN };
}

/** Quick Dip: the seed chooses the first dip, so both partners get the identical board. */
export function quickStartCell(seed: number): number {
  const r = rng(seed >>> 0).fork('start');
  const col = r.int(2, 7);
  const row = r.int(2, 7);
  return row * SPECS.q.cols + col;
}

/** The whole Quick Dip board for a seed. */
export function quickPool(seed: number): { first: number; gen: number } {
  const first = quickStartCell(seed);
  return { first, gen: generatePool(SPECS.q, seed, first).gen };
}

/** Hunt layouts have no safe zone; they only need one zero cell whose flood opens at least 8 cells. */
export function huntGen(spec: BoardSpec, seed: number): number {
  const total = cellCount(spec);
  const none = new Uint8Array(total);
  for (let gen = 0; gen < MAX_HUNT_GEN; gen++) {
    const layout = layoutFor(spec, seed, null, gen);
    const counts = countsFor(spec, layout);
    const seen = new Uint8Array(total);
    for (let c = 0; c < total; c++) {
      if (layout[c] || counts[c] !== 0 || seen[c]) continue;
      const region = floodCells(spec, counts, none, c);
      if (region.length >= 8) return gen;
      for (const cell of region) if (counts[cell] === 0) seen[cell] = 1;
    }
  }
  return MAX_HUNT_GEN;
}

const layoutCache = new Map<string, { layout: Uint8Array; counts: Uint8Array }>();

/** Layout and counts, remembered for the handful of boards a session touches. Treat both as read-only. */
export function boardFor(spec: BoardSpec, seed: number, first: number | null, gen: number): { layout: Uint8Array; counts: Uint8Array } {
  const key = `${spec.cols}x${spec.rows}:${spec.urchins}:${seed}:${first ?? 'n'}:${gen}`;
  let hit = layoutCache.get(key);
  if (!hit) {
    const layout = layoutFor(spec, seed, first, gen);
    hit = { layout, counts: countsFor(spec, layout) };
    if (layoutCache.size > 24) layoutCache.clear();
    layoutCache.set(key, hit);
  }
  return hit;
}
