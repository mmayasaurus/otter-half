// Steps in, timed segments out (spec 8.1). Pure: no canvas, no clock, no React.
//
// A Segment knows the board before and after it, and how every piece that is not standing still moves.
// `posesAt` answers "what does the board look like t milliseconds into this segment", so a frame is a plain
// function of time: playing faster, skipping or stopping can never leave a piece in the wrong place.
import {
  ANCHOR, type Bytes, colOf, glassByte, hasTile, isFixed, isHole, MOONSTONE, rowOf, SAND_BITS, specialCodeOf,
  swapTiles, TANGLE, TILE_BITS,
} from '../board';
import { SG_COLS } from '../constants';
import type { ComboKind, InvalidReason, Special, Step } from '../types';

export type MotionKind = 'swap' | 'refuse' | 'fall' | 'enter' | 'rise' | 'merge' | 'drift' | 'wrap' | 'swirl' | 'sink';

export interface Motion {
  kind: MotionKind;
  /** Tile bits of the piece (kind, special, tangle). */
  bits: number;
  /** Cell coordinates; an entering piece starts above row 0. */
  col0: number; row0: number;
  col1: number; row1: number;
  /** Milliseconds from the start of the segment. */
  start: number; end: number;
}

export interface Pop { cell: number; bits: number; start: number; end: number; }
/** A cell whose piece becomes `bits` at `start` and pulses until `end`. */
export interface Turn { cell: number; bits: number; start: number; end: number; }
export interface Fire { at: number; special: Special; cells: number[]; combo?: ComboKind; start: number; end: number; }

export type SegmentKind = 'swap' | 'invalid' | 'activate' | 'clear' | 'drop' | 'sink' | 'current' | 'reshuffle' | 'finale' | 'end';

export interface Segment {
  kind: SegmentKind;
  /** Milliseconds from the start of the timeline. */
  start: number; end: number;
  before: Bytes; after: Bytes;
  /** When the floor (sand, barnacles) changes from `before` to `after`. */
  floorAt: number;
  motions: Motion[];
  pops: Pop[];
  turns: Turn[];
  fires: Fire[];
  /** Barnacles hit and kelp freed: these cells flash. */
  hits: number[];
  /** The row and direction of a current shift. */
  current?: { row: number; dir: -1 | 1 };
  status?: 'won' | 'lost';
}

export type Cue =
  | { k: 'invalid'; at: number; why: InvalidReason; a: number; b: number }
  | { k: 'pop'; at: number; chain: number; points: number; cells: number[]; bits: number[]; sand: number[]; hits: number[] }
  | { k: 'fire'; at: number; special: Special; cell: number; combo?: ComboKind }
  | { k: 'made'; at: number; special: Special; cell: number }
  | { k: 'sink'; at: number; cells: number[]; points: number }
  | { k: 'current'; at: number; row: number; dir: -1 | 1 }
  | { k: 'reshuffle'; at: number }
  | { k: 'finale'; at: number; points: number; cell: number }
  | { k: 'end'; at: number; status: 'won' | 'lost' };

export interface Timeline { segments: Segment[]; cues: Cue[]; total: number; final: Bytes; calm: boolean; }

export const PASS_PAUSE = 90;
const SQUASH = 60;
const GROUP_GAP = 60;
const COLUMN_GAP = 15;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const fallTime = (rows: number): number => 90 + 45 * rows;

/** The board after one step. Never changes its argument. */
export function applyStep(before: Bytes, step: Step): Bytes {
  const b = before.slice();
  const put = (cell: number, bits: number): void => { b[cell] = (b[cell] & SAND_BITS) | bits; };
  const carry = (moves: ReadonlyArray<{ from: number; to: number }>): void => {
    for (const m of moves) put(m.from, 0);
    for (const m of moves) put(m.to, before[m.from] & TILE_BITS);
  };
  switch (step.t) {
    case 'swap': swapTiles(b, step.a, step.b); break;
    case 'clear':
      for (const i of step.cells) put(i, 0);
      for (const i of step.sand) b[i] -= 0x40;
      for (const i of step.barnacleHits) b[i] -= 0x08;
      for (const i of step.untangled) b[i] &= ~TANGLE;
      break;
    case 'special':
      put(step.at, step.special === 'moonstone' ? MOONSTONE : glassByte(step.glass, specialCodeOf(step.special)));
      break;
    case 'fall': case 'current': carry(step.t === 'fall' ? step.falls : step.moves); break;
    case 'refill': step.cells.forEach((cell, k) => put(cell, glassByte(step.glasses[k]))); break;
    case 'sink': for (const i of step.cells) put(i, 0); break;
    case 'reshuffle':
      carry(step.moves);
      if (step.washedIn !== undefined) put(step.washedIn, MOONSTONE);
      break;
    case 'finale':
      step.cells.forEach((cell, k) => { b[cell] = (b[cell] & ~0x18) | (specialCodeOf(step.specials[k]) << 3); });
      break;
    case 'invalid': case 'activate': case 'end': break;
  }
  return b;
}

const distance = (a: number, b: number): number => Math.max(Math.abs(colOf(a) - colOf(b)), Math.abs(rowOf(a) - rowOf(b)));

function fireTime(special: Special, at: number, cells: readonly number[], calm: boolean): number {
  if (calm) return 120;
  if (special === 'moonstone') return clamp(180 + 20 * cells.length, 180, 260);
  if (special === 'whirlpool') return 220;
  return clamp(30 * Math.max(0, ...cells.map((c) => distance(at, c))), 180, 260);
}

/** New glass: enters from above an open column, or bubbles up beneath a barnacle or kelp. */
function refillMotions(mid: Bytes, cells: readonly number[], bitsOf: (k: number) => number, startOf: (col: number) => number): Motion[] {
  const byColumn = new Map<number, Array<{ row: number; k: number }>>();
  cells.forEach((cell, k) => {
    const list = byColumn.get(colOf(cell)) ?? [];
    list.push({ row: rowOf(cell), k });
    byColumn.set(colOf(cell), list);
  });
  const out: Motion[] = [];
  for (const [col, list] of byColumn) {
    list.sort((x, y) => x.row - y.row);
    const start = startOf(col);
    let blocked = false;
    let run: typeof list = [];
    const flush = (): void => {
      if (run.length === 0) return;
      const depth = run[run.length - 1].row + 1;
      for (const { row, k } of run) {
        out.push(blocked
          ? { kind: 'rise', bits: bitsOf(k), col0: col, row0: row, col1: col, row1: row, start, end: start + 160 }
          : { kind: 'enter', bits: bitsOf(k), col0: col, row0: row - depth, col1: col, row1: row, start, end: start + fallTime(depth) });
      }
      run = [];
    };
    let next = 0;
    for (let row = 0; row < mid.length / SG_COLS && next < list.length; row++) {
      if (list[next].row === row) { run.push(list[next++]); continue; }
      const c = mid[row * SG_COLS + col];
      if (isFixed(c) && !isHole(c)) { flush(); blocked = true; }
    }
    flush();
  }
  return out;
}

/** Compiles the steps of one move, starting from the board that is on screen. */
export function buildTimeline(from: Bytes, steps: readonly Step[], opts: { calm?: boolean } = {}): Timeline {
  const calm = opts.calm === true;
  const segments: Segment[] = [];
  const cues: Cue[] = [];
  let b: Bytes = from.slice();
  let clock = 0;

  const add = (kind: SegmentKind, duration: number, after: Bytes, parts: Partial<Segment> = {}): Segment => {
    const seg: Segment = {
      kind, start: clock, end: clock + duration, before: b, after, floorAt: 0, motions: [], pops: [], turns: [], fires: [], hits: [], ...parts,
    };
    segments.push(seg);
    clock = seg.end;
    b = after;
    return seg;
  };
  const go = (kind: MotionKind, i: number, j: number, start: number, end: number): Motion =>
    ({ kind, bits: b[i] & TILE_BITS, col0: colOf(i), row0: rowOf(i), col1: colOf(j), row1: rowOf(j), start, end });

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    switch (step.t) {
      case 'swap':
        add('swap', 120, applyStep(b, step), {
          motions: [go('swap', step.a, step.b, 0, 120), go('swap', step.b, step.a, 0, 120)].filter((m) => m.bits !== 0),
        });
        break;
      case 'invalid': {
        const held = (c: number): boolean => c >= 0 && c < b.length && hasTile(b[c]);
        cues.push({ k: 'invalid', at: clock, why: step.why, a: step.a, b: step.b });
        add('invalid', 240, b, {
          motions: [[step.a, step.b], [step.b, step.a]].filter(([x, y]) => held(x) && y >= 0 && y < b.length)
            .map(([x, y]) => go('refuse', x, y, 0, 240)),
        });
        break;
      }
      case 'activate': {
        const fires: Fire[] = [];
        for (let k = i; ; k++) {
          const s = steps[k];
          if (s?.t !== 'activate') break;
          i = k;
          const start = calm ? 0 : fires.length * 50;
          fires.push({ at: s.at, special: s.special, cells: s.cells, combo: s.combo, start, end: start + fireTime(s.special, s.at, s.cells, calm) });
          cues.push({ k: 'fire', at: clock + start, special: s.special, cell: s.at, combo: s.combo });
        }
        add('activate', Math.max(...fires.map((f) => f.end)), b, { fires });
        break;
      }
      case 'clear': {
        // The tiles of a group that leaves a special slide into it, so that step belongs to this segment.
        let after = applyStep(b, step);
        const goesTo = new Map<number, number>();
        const turns: Turn[] = [];
        const slide = calm ? 60 : 130;
        while (steps[i + 1]?.t === 'special') {
          const made = steps[++i];
          if (made.t !== 'special') break;
          after = applyStep(after, made);
          for (const cell of made.from) if (!goesTo.has(cell)) goesTo.set(cell, made.at);
          turns.push({ cell: made.at, bits: after[made.at] & TILE_BITS, start: slide, end: calm ? 120 : 220 });
          cues.push({ k: 'made', at: clock + slide, special: made.special, cell: made.at });
        }
        const length = calm ? 120 : 160;
        const startOf = new Map<number, number>();
        if (!calm) step.groups.forEach((g, k) => { for (const cell of g.cells) if (!startOf.has(cell)) startOf.set(cell, k * GROUP_GAP); });
        const pops: Pop[] = [];
        const motions: Motion[] = [];
        for (const cell of step.cells) {
          const pivot = goesTo.get(cell);
          if (pivot !== undefined) motions.push(go('merge', cell, pivot, 0, slide));
          else {
            const start = startOf.get(cell) ?? 0;
            pops.push({ cell, bits: b[cell] & TILE_BITS, start, end: start + length });
          }
        }
        cues.push({
          k: 'pop', at: clock, chain: step.chain, points: step.points, cells: step.cells, sand: step.sand, hits: step.barnacleHits,
          bits: step.cells.map((c) => b[c] & TILE_BITS),
        });
        add('clear', Math.max(length, ...pops.map((p) => p.end), ...turns.map((t) => t.end)), after, {
          pops, motions, turns, floorAt: calm ? 0 : 70, hits: [...step.barnacleHits, ...step.untangled],
        });
        break;
      }
      case 'fall': case 'refill': {
        const falls = step.t === 'fall' ? step.falls : [];
        const mid = step.t === 'fall' ? applyStep(b, step) : b;
        const next = step.t === 'fall' ? steps[i + 1] : step;
        const refill = next?.t === 'refill' ? next : null;
        if (refill && step.t === 'fall') i++;
        const columns = [...new Set([...falls.map((f) => colOf(f.from)), ...(refill?.cells ?? []).map(colOf)])].sort((x, y) => x - y);
        const startOf = (col: number): number => (calm ? 0 : columns.indexOf(col) * COLUMN_GAP);
        const motions = falls.map((f) => {
          const start = startOf(colOf(f.from));
          return go('fall', f.from, f.to, start, start + fallTime(rowOf(f.to) - rowOf(f.from)));
        });
        if (refill) motions.push(...refillMotions(mid, refill.cells, (k) => glassByte(refill.glasses[k]), startOf));
        const again = steps[i + 1]?.t;
        const pause = again === 'clear' || again === 'activate' ? PASS_PAUSE : 0;
        add('drop', Math.max(0, ...motions.map((m) => m.end)) + (calm ? 0 : SQUASH) + pause, refill ? applyStep(mid, refill) : mid, { motions });
        break;
      }
      case 'sink':
        cues.push({ k: 'sink', at: clock, cells: step.cells, points: step.points });
        add('sink', 300, applyStep(b, step), { motions: step.cells.map((c) => ({ ...go('sink', c, c, 0, 300), bits: ANCHOR })) });
        break;
      case 'current': {
        const time = calm ? 200 : 320;
        cues.push({ k: 'current', at: clock, row: step.row, dir: step.dir });
        add('current', time + (steps[i + 1]?.t === 'clear' ? PASS_PAUSE : 0), applyStep(b, step), {
          current: { row: step.row, dir: step.dir },
          motions: step.moves.map((m) => go((m.to - m.from) * step.dir < 0 ? 'wrap' : 'drift', m.from, m.to, 0, time)),
        });
        break;
      }
      case 'reshuffle': {
        const time = calm ? 250 : 600;
        cues.push({ k: 'reshuffle', at: clock });
        const after = applyStep(b, step);
        add('reshuffle', time, after, {
          motions: step.moves.map((m) => go('swirl', m.from, m.to, 0, time)),
          turns: step.washedIn === undefined ? [] : [{ cell: step.washedIn, bits: MOONSTONE, start: time / 2, end: time }],
        });
        break;
      }
      case 'finale': {
        cues.push({ k: 'finale', at: clock, points: step.points, cell: step.cells[0] ?? 0 });
        const after = applyStep(b, step);
        const gap = calm ? 40 : 120;
        add('finale', gap * step.cells.length, after, {
          turns: step.cells.map((cell, k) => ({ cell, bits: after[cell] & TILE_BITS, start: k * gap, end: (k + 1) * gap })),
        });
        break;
      }
      case 'end':
        cues.push({ k: 'end', at: clock, status: step.status });
        add('end', 400, b, { status: step.status });
        break;
      case 'special': // only reached when a list starts mid-pass
        add('clear', 0, applyStep(b, step));
        break;
    }
  }
  cues.sort((x, y) => x.at - y.at);
  return { segments, cues, total: clock, final: b, calm };
}

/** How much faster than normal to play so that `remaining` milliseconds pass in at most 150 (spec 8.1). */
export const FAST_FORWARD_MS = 150;
export function catchUpRate(remaining: number): number { return Math.max(6, remaining / FAST_FORWARD_MS); }

// ---------- sampling ----------

export interface Pose {
  bits: number;
  /** Centre, in cells: the middle of the first cell is (0.5, 0.5). */
  x: number; y: number;
  sx: number; sy: number;
  alpha: number;
  /** Radians. */
  turn: number;
  /** The cell the piece belongs to at the end, for rims and leans; -1 while it leaves. */
  cell: number;
}

const outBack = (p: number): number => 1 + 2.1 * (p - 1) ** 3 + 1.1 * (p - 1) ** 2;
const smooth = (p: number): number => p * p * (3 - 2 * p);
const lerp = (a: number, b: number, p: number): number => a + (b - a) * p;

function pose(bits: number, col: number, row: number, cell: number): Pose {
  return { bits, x: col + 0.5, y: row + 0.5, sx: 1, sy: 1, alpha: 1, turn: 0, cell };
}

export function restingPoses(b: Bytes): Pose[] {
  const out: Pose[] = [];
  for (let i = 0; i < b.length; i++) if (hasTile(b[i])) out.push(pose(b[i] & TILE_BITS, colOf(i), rowOf(i), i));
  return out;
}

function movePose(m: Motion, t: number, calm: boolean, out: Pose[]): void {
  const p = clamp((t - m.start) / (m.end - m.start), 0, 1);
  const q = pose(m.bits, m.col1, m.row1, m.row1 * SG_COLS + m.col1);
  switch (m.kind) {
    case 'swap': {
      const e = calm ? smooth(p) : outBack(p);
      q.x = lerp(m.col0, m.col1, e) + 0.5;
      q.y = lerp(m.row0, m.row1, e) + 0.5;
      break;
    }
    case 'refuse': {
      const out1 = Math.sin(Math.min(1, p / 0.7) * Math.PI) * 0.34;
      const wobble = p > 0.7 && !calm ? Math.sin(((p - 0.7) / 0.3) * Math.PI * 4) * 0.04 : 0;
      const stuck = (m.bits & 7) !== 7 && (m.bits & TANGLE) !== 0;
      q.x = m.col0 + 0.5 + (stuck ? 0 : (m.col1 - m.col0) * out1 + wobble);
      q.y = m.row0 + 0.5 + (stuck ? 0 : (m.row1 - m.row0) * out1);
      if (stuck) q.turn = Math.sin(p * Math.PI * 4) * 0.12 * (1 - p);
      q.cell = m.row0 * SG_COLS + m.col0;
      break;
    }
    case 'fall': case 'enter': {
      q.y = lerp(m.row0, m.row1, p * p) + 0.5;
      const landed = t - m.end;
      if (!calm && landed > 0 && landed < SQUASH) {
        const k = Math.sin((landed / SQUASH) * Math.PI) * 0.09;
        q.sx = 1 + k;
        q.sy = 1 - k;
        q.y += k / 2;
      }
      break;
    }
    case 'rise': q.sx = q.sy = lerp(0.2, 1, outBack(p)); q.alpha = Math.min(1, p * 2); break;
    case 'merge':
      if (p >= 1) return;
      q.x = lerp(m.col0, m.col1, p * p) + 0.5;
      q.y = lerp(m.row0, m.row1, p * p) + 0.5;
      break;
    case 'drift': {
      const e = smooth(p);
      q.x = lerp(m.col0, m.col1, e) + 0.5;
      break;
    }
    case 'wrap': {
      // Leaves at one edge and comes in at the other: two poses, clipped at the frame.
      const e = smooth(p);
      const dir = m.col1 < m.col0 ? 1 : -1;
      const edgeOut = dir > 0 ? SG_COLS : -1;
      const edgeIn = dir > 0 ? -1 : SG_COLS;
      if (e < 1) out.push({ ...q, x: lerp(m.col0, edgeOut, e) + 0.5, cell: -1 });
      q.x = lerp(edgeIn, m.col1, e) + 0.5;
      break;
    }
    case 'swirl': {
      if (calm) {
        const first = p < 0.5;
        q.x = (first ? m.col0 : m.col1) + 0.5;
        q.y = (first ? m.row0 : m.row1) + 0.5;
        q.alpha = Math.abs(1 - 2 * p);
        break;
      }
      // Once around the middle of the board while travelling to the new cell.
      const e = smooth(p);
      const lift = Math.sin(p * Math.PI);
      const cx = 3.5;
      const cy = 4;
      const px = lerp(m.col0, m.col1, e) + 0.5 - cx;
      const py = lerp(m.row0, m.row1, e) + 0.5 - cy;
      const a = e * Math.PI * 2;
      const r = 1 - 0.35 * lift;
      q.x = cx + (px * Math.cos(a) - py * Math.sin(a)) * r;
      q.y = cy + (px * Math.sin(a) + py * Math.cos(a)) * r;
      q.sx = q.sy = 1 - 0.15 * lift;
      break;
    }
    case 'sink': q.y += p * p * 0.75; q.alpha = 1 - p; q.sx = q.sy = 1 - 0.2 * p; q.cell = -1; break;
  }
  out.push(q);
}

/** Every piece of the board, `t` milliseconds into the segment. */
export function posesAt(seg: Segment, t: number, calm = false): Pose[] {
  const busy = new Set<number>();
  for (const m of seg.motions) if (m.row0 >= 0 && m.kind !== 'enter' && m.kind !== 'rise') busy.add(m.row0 * SG_COLS + m.col0);
  for (const p of seg.pops) busy.add(p.cell);
  for (const c of seg.turns) if (t >= c.start) busy.add(c.cell);
  const tiles = t >= seg.floorAt ? seg.after : seg.before;
  const out: Pose[] = [];
  for (let i = 0; i < seg.before.length; i++) {
    if (busy.has(i) || !hasTile(seg.before[i])) continue;
    // A freed piece loses its kelp when the floor changes; everything else is still what it was.
    const freed = hasTile(tiles[i]) && (tiles[i] & 0x1f) === (seg.before[i] & 0x1f);
    out.push(pose((freed ? tiles[i] : seg.before[i]) & TILE_BITS, colOf(i), rowOf(i), i));
  }
  for (const m of seg.motions) movePose(m, t, calm, out);
  for (const p of seg.pops) {
    const k = clamp((t - p.start) / (p.end - p.start), 0, 1);
    if (k >= 1) continue;
    const q = pose(p.bits, colOf(p.cell), rowOf(p.cell), -1);
    if (calm) q.alpha = 1 - k;
    else {
      const scale = k < 0.35 ? lerp(1, 1.15, k / 0.35) : lerp(1.15, 0.2, (k - 0.35) / 0.65);
      q.sx = q.sy = scale;
      q.alpha = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
    }
    out.push(q);
  }
  for (const c of seg.turns) {
    if (t < c.start) continue;
    const k = clamp((t - c.start) / (c.end - c.start), 0, 1);
    const q = pose(c.bits, colOf(c.cell), rowOf(c.cell), c.cell);
    if (calm) q.alpha = Math.min(1, 0.4 + k);
    else q.sx = q.sy = 1 + Math.sin(k * Math.PI) * 0.22;
    out.push(q);
  }
  return out;
}
