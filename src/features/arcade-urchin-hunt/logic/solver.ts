// The no-guess solver. It decides which pools are fair (every accepted pool can be finished by reasoning
// alone), powers the calm-comfort hint, and gives the otter bot its certainties in The Hunt.
// Kelp markers are ignored everywhere here: they are a player's opinion, not knowledge.
import { chebyshev, nbrs } from './grid';
import { countsFor, floodCells } from './layout';
import { cellCount, type BoardSpec } from './spec';

/** What a player can know. */
export interface View {
  spec: BoardSpec;
  counts: Uint8Array;
  /** 1 = safe cell revealed (its count is visible). */
  open: Uint8Array;
  /** 1 = urchin already exposed (ouched or found). */
  shown: Uint8Array;
  /** Urchins in this layout. */
  total: number;
}

export interface Deduction {
  safe: number[];
  urchins: number[];
  /** For each deduced cell: the open number cells whose constraints proved it (empty = the global count). */
  because: Map<number, number[]>;
}

const UNKNOWN = 0;
const SAFE = 1;
const URCHIN = 2;
/** The global "urchins left" constraint joins pair reasoning only when it is this small. */
const GLOBAL_PAIR_LIMIT = 14;

interface Constraint {
  cells: number[];
  n: number;
  /** The open number cell this came from, or -1 for the global count. */
  src: number;
}

/**
 * Runs the deduction to a fixpoint. `know` is the working set (0 unknown, 1 known-safe, 2 known-urchin) for
 * covered cells; it is updated in place so a caller can carry knowledge from one call to the next.
 */
function settle(view: View, know: Uint8Array, because: Map<number, number[]> | null): void {
  const { spec, counts, open, total } = view;
  const cells = cellCount(spec);
  const table = nbrs(spec);
  const stamp = new Int32Array(cells);
  let stampNo = 0;

  for (;;) {
    // 1. Build constraints from what is known right now.
    const cons: Constraint[] = [];
    let knownUrchins = 0;
    const rest: number[] = [];
    for (let c = 0; c < cells; c++) {
      if (open[c]) {
        let left = counts[c]!;
        let s: number[] | null = null;
        for (const nb of table[c]!) {
          if (open[nb]) continue;
          const k = know[nb]!;
          if (k === URCHIN) left--;
          else if (k === UNKNOWN) (s ??= []).push(nb);
        }
        if (s) cons.push({ cells: s, n: left, src: c });
      } else if (know[c] === URCHIN) knownUrchins++;
      else if (know[c] === UNKNOWN) rest.push(c);
    }
    const localCount = cons.length;
    if (rest.length > 0) cons.push({ cells: rest, n: total - knownUrchins, src: -1 });

    let changed = false;
    const mark = (cell: number, value: number, a: number, b: number): void => {
      if (know[cell] !== UNKNOWN) return;
      know[cell] = value;
      changed = true;
      if (because) {
        const why: number[] = [];
        if (a >= 0) why.push(a);
        if (b >= 0 && b !== a) why.push(b);
        because.set(cell, why);
      }
    };

    // 2. R1 — one constraint on its own.
    for (const con of cons) {
      if (con.n === 0) for (const cell of con.cells) mark(cell, SAFE, con.src, -1);
      else if (con.n === con.cells.length) for (const cell of con.cells) mark(cell, URCHIN, con.src, -1);
    }
    if (changed) continue;

    // 3. R2 — a pair of constraints that share a cell. Apply one deduction, then rebuild.
    const pairCount = cons.length > localCount && rest.length <= GLOBAL_PAIR_LIMIT ? cons.length : localCount;
    const byCell: number[][] = [];
    for (let i = 0; i < pairCount; i++) for (const cell of cons[i]!.cells) (byCell[cell] ??= []).push(i);
    const inA = new Uint8Array(cells);
    const tested = new Int32Array(pairCount).fill(-1);
    for (let ai = 0; ai < pairCount && !changed; ai++) {
      const A = cons[ai]!;
      for (const cell of A.cells) inA[cell] = 1;
      for (const shared of A.cells) {
        if (changed) break;
        for (const bi of byCell[shared]!) {
          if (bi === ai || tested[bi] === ai) continue;
          tested[bi] = ai;
          const B = cons[bi]!;
          // onlyB = B \ A; |onlyA| = |A| − |A ∩ B|.
          stampNo++;
          let common = 0;
          for (const cell of B.cells) {
            if (inA[cell]) {
              common++;
              stamp[cell] = stampNo;
            }
          }
          const onlyA = A.cells.length - common;
          const onlyB = B.cells.length - common;
          if (A.n - B.n !== onlyA || onlyA + onlyB === 0) continue;
          for (const cell of A.cells) if (stamp[cell] !== stampNo) mark(cell, URCHIN, A.src, B.src);
          for (const cell of B.cells) if (!inA[cell]) mark(cell, SAFE, A.src, B.src);
          if (changed) break;
        }
      }
      for (const cell of A.cells) inA[cell] = 0;
    }
    if (!changed) return;
  }
}

/** Everything that follows for certain from the open numbers and the exposed urchins. */
export function deduce(view: View): Deduction {
  const cells = cellCount(view.spec);
  const know = new Uint8Array(cells);
  for (let c = 0; c < cells; c++) if (view.shown[c]) know[c] = URCHIN;
  const because = new Map<number, number[]>();
  settle(view, know, because);
  const safe: number[] = [];
  const urchins: number[] = [];
  for (let c = 0; c < cells; c++) {
    if (view.open[c] || view.shown[c]) continue;
    if (know[c] === SAFE) safe.push(c);
    else if (know[c] === URCHIN) urchins.push(c);
  }
  return { safe, urchins, because };
}

/** True when the whole pool can be opened from `first` without a single guess. */
export function solvesFrom(spec: BoardSpec, layout: Uint8Array, first: number): boolean {
  const cells = cellCount(spec);
  if (first < 0 || first >= cells || layout[first]) return false;
  const counts = countsFor(spec, layout);
  let total = 0;
  for (let c = 0; c < cells; c++) total += layout[c]!;
  const open = new Uint8Array(cells);
  const view: View = { spec, counts, open, shown: new Uint8Array(cells), total };
  const know = new Uint8Array(cells);
  let opened = 0;
  for (const cell of floodCells(spec, counts, open, first)) {
    open[cell] = 1;
    opened++;
  }
  const safeTotal = cells - total;
  while (opened < safeTotal) {
    settle(view, know, null);
    let progress = false;
    for (let c = 0; c < cells; c++) {
      if (know[c] !== SAFE || open[c]) continue;
      for (const cell of floodCells(spec, counts, open, c)) {
        open[cell] = 1;
        opened++;
      }
      progress = true;
    }
    if (!progress) return false;
  }
  return true;
}

/** The provably safe cell closest to `near` (ties: lowest index), with the numbers that prove it. */
export function hintCell(view: View, near: number): { cell: number; because: number[] } | null {
  const d = deduce(view);
  let best = -1;
  let bestDist = Infinity;
  for (const cell of d.safe) {
    const dist = chebyshev(view.spec, cell, near);
    if (dist < bestDist) {
      best = cell;
      bestDist = dist;
    }
  }
  return best < 0 ? null : { cell: best, because: d.because.get(best) ?? [] };
}
