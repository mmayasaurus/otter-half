// One launch, step by step (spec 4.4). Both phones run this and must agree to the last bit, so it uses only
// + - x /, sqrt, floor and round, and the order of operations is part of the rules: do not tidy it.
import {
  CELL, COLS, FIELD_W, KIND, LAUNCH_X_MAX, LAUNCH_X_MIN, LAUNCH_Y, MAX_CONTACTS, MAX_DX, MAX_STEPS, MIN_DY, PEARL_R, RELEASE_GAP,
  ROWS, SPEED, TURN_COS, TURN_SIN,
} from './constants';

export interface WallCells { kinds: Uint8Array; hits: Uint8Array }
export interface Pearl { x: number; y: number; dx: number; dy: number; live: boolean; tile: number }
export type SimEvent =
  | { t: 'hit'; cell: number; left: number; x: number; y: number }
  /** The nth clam of this launch, from 0. */
  | { t: 'open'; cell: number; nth: number }
  | { t: 'bubble'; cell: number }
  | { t: 'turn'; cell: number; pearl: number }
  | { t: 'edge'; x: number; y: number }
  | { t: 'land'; x: number; first: boolean };

/** `cell` is -2 for no contact and -1 for the edge of the field. */
export interface Contact { t: number; cell: number; nx: number; ny: number }

const EPS = 1e-6;
const ALL_ROWS = (1 << ROWS) - 1;
/** One shared answer, so that a launch allocates nothing per contact. Read it before the next call. */
const C: Contact = { t: 0, cell: -2, nx: 0, ny: 0 };

/** The starting direction of an aim: a unit vector without trigonometry. */
export function dirOf(aim: number): [number, number] {
  const t = aim / 1000;
  const q = 1 + t * t;
  return [(2 * t) / q, -(1 - t * t) / q];
}

/** One bit per field row that holds a clam: the others need no collision test. */
export function clamRows(kinds: Uint8Array): number {
  let mask = 0;
  for (let i = 0; i < kinds.length; i++) if (kinds[i] === KIND.clam) mask |= 1 << Math.floor(i / COLS);
  return mask;
}

/** Earliest contact of a pearl travelling s units. Later candidates win only when strictly earlier. */
export function contact(
  kinds: Uint8Array, x: number, y: number, dx: number, dy: number, s: number, rowMask: number = ALL_ROWS,
): Contact {
  let best = s;
  let cell = -2;
  let nx = 0;
  let ny = 0;
  if (dx < 0) {
    const t = (PEARL_R - x) / dx;
    if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = 1; ny = 0; }
  }
  if (dx > 0) {
    const t = (FIELD_W - PEARL_R - x) / dx;
    if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = -1; ny = 0; }
  }
  if (dy < 0) {
    const t = (PEARL_R - y) / dy;
    if (t < best) { best = t < 0 ? 0 : t; cell = -1; nx = 0; ny = 1; }
  }
  const ex = x + dx * s;
  const ey = y + dy * s;
  const c0 = Math.max(0, Math.floor((Math.min(x, ex) - PEARL_R) / CELL));
  const c1 = Math.min(COLS - 1, Math.floor((Math.max(x, ex) + PEARL_R) / CELL));
  const r0 = Math.max(0, Math.floor((Math.min(y, ey) - PEARL_R) / CELL));
  const r1 = Math.min(ROWS - 1, Math.floor((Math.max(y, ey) + PEARL_R) / CELL));
  for (let r = r0; r <= r1; r++) {
    if ((rowMask & (1 << r)) === 0) continue;
    for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c;
      if (kinds[i] !== KIND.clam) continue;
      const L = c * CELL;
      const T = r * CELL;
      const Rt = L + CELL;
      const B = T + CELL;
      if (dx !== 0) { // left or right face
        const t = ((dx > 0 ? L - PEARL_R : Rt + PEARL_R) - x) / dx;
        if (t >= -EPS && t < best) {
          const yy = y + dy * t;
          if (yy >= T && yy <= B) { best = t < 0 ? 0 : t; cell = i; nx = dx > 0 ? -1 : 1; ny = 0; }
        }
      }
      if (dy !== 0) { // top or bottom face
        const t = ((dy > 0 ? T - PEARL_R : B + PEARL_R) - y) / dy;
        if (t >= -EPS && t < best) {
          const xx = x + dx * t;
          if (xx >= L && xx <= Rt) { best = t < 0 ? 0 : t; cell = i; nx = 0; ny = dy > 0 ? -1 : 1; }
        }
      }
      for (let k = 0; k < 4; k++) { // corners: TL, TR, BL, BR
        const qx = k & 1 ? Rt : L;
        const qy = k & 2 ? B : T;
        const mx = x - qx;
        const my = y - qy;
        const b = mx * dx + my * dy;
        if (b >= 0) continue;
        const disc = b * b - (mx * mx + my * my - PEARL_R * PEARL_R);
        if (disc < 0) continue;
        const t = -b - Math.sqrt(disc);
        if (t < -EPS || t >= best) continue;
        const xx = x + dx * t;
        const yy = y + dy * t;
        if ((xx >= L && xx <= Rt) || (yy >= T && yy <= B)) continue; // a face owns this point
        best = t < 0 ? 0 : t;
        cell = i;
        nx = (xx - qx) / PEARL_R;
        ny = (yy - qy) / PEARL_R;
      }
    }
  }
  C.t = best;
  C.cell = cell;
  C.nx = nx;
  C.ny = ny;
  return C;
}

/** Back to unit length, and never closer than 10 degrees to horizontal. */
function settle(p: Pearl): void {
  const l = Math.sqrt(p.dx * p.dx + p.dy * p.dy);
  p.dx /= l;
  p.dy /= l;
  if (p.dy < MIN_DY && p.dy > -MIN_DY) {
    p.dy = p.dy < 0 ? -MIN_DY : MIN_DY;
    p.dx = p.dx < 0 ? -MAX_DX : MAX_DX;
  }
}

export interface LaunchSim {
  readonly kinds: Uint8Array;
  readonly hits: Uint8Array;
  readonly pearls: Pearl[];
  steps: number;
  landed: number;
  /** Where the first pearl to land touched down; null until one has. */
  nextX: number | null;
  hitCount: number;
  /** Cells in opening order. */
  opened: number[];
  bubbles: number;
  done(): boolean;
  step(emit?: (e: SimEvent) => void): void;
}

export function createLaunch(wall: WallCells, launchX: number, aim: number, count: number): LaunchSim {
  const kinds = Uint8Array.from(wall.kinds);
  const hits = Uint8Array.from(wall.hits);
  const [dx0, dy0] = dirOf(aim);
  let rows = clamRows(kinds);
  const sim: LaunchSim = {
    kinds, hits, pearls: [], steps: 0, landed: 0, nextX: null, hitCount: 0, opened: [], bubbles: 0,
    done: () => sim.landed >= count || sim.steps >= MAX_STEPS,
    step(emit) {
      if (sim.done()) return;
      if (sim.steps % RELEASE_GAP === 0 && sim.pearls.length < count) {
        sim.pearls.push({ x: launchX, y: LAUNCH_Y, dx: dx0, dy: dy0, live: true, tile: -1 });
      }
      for (let n = 0; n < sim.pearls.length; n++) { // release order, always
        const p = sim.pearls[n]!;
        if (!p.live) continue;
        let left = SPEED;
        let contacts = 0;
        while (left > 0 && contacts < MAX_CONTACTS) {
          const h = contact(kinds, p.x, p.y, p.dx, p.dy, left, rows);
          p.x += p.dx * h.t;
          p.y += p.dy * h.t;
          left -= h.t;
          if (h.cell === -2) break;
          contacts++;
          if (h.cell >= 0) {
            hits[h.cell]!--;
            sim.hitCount++;
            emit?.({ t: 'hit', cell: h.cell, left: hits[h.cell]!, x: p.x, y: p.y });
            if (hits[h.cell] === 0) {
              kinds[h.cell] = KIND.empty;
              rows = clamRows(kinds);
              sim.opened.push(h.cell);
              emit?.({ t: 'open', cell: h.cell, nth: sim.opened.length - 1 });
            }
          } else {
            emit?.({ t: 'edge', x: p.x, y: p.y });
          }
          const k = 2 * (p.dx * h.nx + p.dy * h.ny);
          p.dx -= k * h.nx;
          p.dy -= k * h.ny;
          settle(p);
        }
        if (p.dy > 0 && p.y >= LAUNCH_Y) { // landed
          p.live = false;
          sim.landed++;
          const first = sim.nextX === null;
          if (first) sim.nextX = Math.min(LAUNCH_X_MAX, Math.max(LAUNCH_X_MIN, Math.round(p.x)));
          emit?.({ t: 'land', x: p.x, first });
          continue;
        }
        const c = Math.min(COLS - 1, Math.max(0, Math.floor(p.x / CELL)));
        const r = Math.min(ROWS - 1, Math.max(0, Math.floor(p.y / CELL)));
        const i = r * COLS + c;
        if (kinds[i] === KIND.bubble) {
          const ax = p.x - (c * CELL + 24);
          const ay = p.y - (r * CELL + 24);
          if (ax * ax + ay * ay <= 441) {
            kinds[i] = KIND.empty;
            sim.bubbles++;
            emit?.({ t: 'bubble', cell: i });
          }
        }
        if (kinds[i] === KIND.left || kinds[i] === KIND.right) {
          if (p.tile !== i) {
            p.tile = i;
            const s = kinds[i] === KIND.right ? TURN_SIN : -TURN_SIN;
            const dx = p.dx * TURN_COS - p.dy * s;
            const dy = p.dx * s + p.dy * TURN_COS;
            p.dx = dx;
            p.dy = dy;
            settle(p);
            emit?.({ t: 'turn', cell: i, pearl: n });
          }
        } else {
          p.tile = -1;
        }
      }
      sim.steps++;
    },
  };
  return sim;
}

/** The whole launch at once, without a picture. */
export function runLaunch(wall: WallCells, launchX: number, aim: number, count: number): LaunchSim {
  const sim = createLaunch(wall, launchX, aim, count);
  while (!sim.done()) sim.step();
  return sim;
}
