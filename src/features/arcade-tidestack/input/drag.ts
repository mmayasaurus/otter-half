// The drag-anywhere scheme: one finger on the whole playfield becomes discrete input codes.
// A pure recogniser fed with pointer samples (px and ms), so every threshold can be tested without a browser.

import { IN } from '../rules';

/** Every threshold of the scheme in one place. Distances in CSS px, times in ms. */
export const DRAG = {
  tapMs: 250,
  tapPx: 10,
  /** Downward travel per step down, in cells. */
  downCells: 0.6,
  /** A segment is vertical when |dy| is at least this many times |dx|. */
  steep: 1.5,
  /** Sideways output rests this long after a step down. */
  sideRestMs: 200,
  flickSpeed: 1,
  flickSpeedMs: 80,
  flickPx: 40,
  flickMs: 150,
  swipeUpPx: 48,
} as const;

export interface DragConfig {
  /** On-screen cell size. */
  cell: number;
  /** Width of the touch surface, for "tap the left side". */
  width: number;
  /** Sideways travel per column, in cells. */
  dragPerColumn: number;
  tapSides: boolean;
}

export interface DragRecogniser {
  down(id: number, x: number, y: number, t: number): void;
  move(id: number, x: number, y: number, t: number): void;
  up(id: number, x: number, y: number, t: number): void;
  cancel(id: number): void;
  reset(): void;
}

interface Finger {
  id: number;
  startX: number;
  startY: number;
  startT: number;
  /** Farthest the finger has been from where it landed. */
  reach: number;
}

const SAMPLES = 24;

export function createDrag(emit: (code: number) => void, config: () => DragConfig): DragRecogniser {
  let main: Finger | null = null;
  let second: Finger | null = null;
  let spent = false;
  let anchorX = 0;
  let anchorY = 0;
  let lastDown = -Infinity;
  // A small ring of recent samples, for flick speed.
  const sx = new Float64Array(SAMPLES);
  const sy = new Float64Array(SAMPLES);
  const st = new Float64Array(SAMPLES);
  let head = 0;
  let count = 0;

  const sample = (x: number, y: number, t: number): void => {
    sx[head] = x;
    sy[head] = y;
    st[head] = t;
    head = (head + 1) % SAMPLES;
    if (count < SAMPLES) count += 1;
  };
  /** Index of the oldest sample no older than `ms` before `t`. */
  const since = (t: number, ms: number): number => {
    let found = (head - 1 + SAMPLES) % SAMPLES;
    for (let i = 1; i <= count; i++) {
      const at = (head - i + SAMPLES) % SAMPLES;
      if (t - st[at] > ms) break;
      found = at;
    }
    return found;
  };
  const isFlick = (x: number, y: number, t: number): boolean => {
    const far = since(t, DRAG.flickMs);
    const dy = y - sy[far];
    if (dy < DRAG.flickPx || dy < DRAG.steep * Math.abs(x - sx[far])) return false;
    const near = since(t, DRAG.flickSpeedMs);
    const dt = t - st[near];
    return dt > 0 && (y - sy[near]) / dt >= DRAG.flickSpeed;
  };
  const isTap = (f: Finger, t: number): boolean => t - f.startT <= DRAG.tapMs && f.reach < DRAG.tapPx;
  const reachOf = (f: Finger, x: number, y: number): void => {
    const d = Math.max(Math.abs(x - f.startX), Math.abs(y - f.startY));
    if (d > f.reach) f.reach = d;
  };

  const track = (x: number, y: number, t: number): void => {
    const f = main as Finger;
    reachOf(f, x, y);
    sample(x, y, t);
    if (spent) return;

    if (isFlick(x, y, t)) {
      spent = true;
      emit(IN.DROP);
      return;
    }
    const rise = f.startY - y;
    if (rise >= DRAG.swipeUpPx && rise >= DRAG.steep * Math.abs(x - f.startX)) {
      spent = true;
      emit(IN.POCKET);
      return;
    }

    const { cell, dragPerColumn } = config();
    if (y < anchorY) anchorY = y;
    let dx = x - anchorX;
    let dy = y - anchorY;
    const vertical = Math.abs(dy) >= DRAG.steep * Math.abs(dx);

    const drop = Math.max(8, cell * DRAG.downCells);
    if (vertical && dy >= drop) {
      while (dy >= drop) {
        emit(IN.DOWN);
        anchorY += drop;
        dy -= drop;
      }
      lastDown = t;
      anchorX = x;
      return;
    }
    if (t - lastDown < DRAG.sideRestMs) {
      anchorX = x;
      return;
    }
    const column = Math.max(8, cell * dragPerColumn);
    if (vertical || Math.abs(dx) < column) return;
    while (Math.abs(dx) >= column) {
      const side = dx > 0 ? 1 : -1;
      emit(side > 0 ? IN.RIGHT : IN.LEFT);
      anchorX += side * column;
      dx -= side * column;
    }
    anchorY = y;
  };

  return {
    down(id, x, y, t) {
      const finger: Finger = { id, startX: x, startY: y, startT: t, reach: 0 };
      if (main) {
        if (!second) second = finger;
        return;
      }
      main = finger;
      spent = false;
      anchorX = x;
      anchorY = y;
      lastDown = -Infinity;
      count = 0;
      head = 0;
      sample(x, y, t);
    },
    move(id, x, y, t) {
      if (main?.id === id) track(x, y, t);
      else if (second?.id === id) reachOf(second, x, y);
    },
    up(id, x, y, t) {
      if (main?.id === id) {
        if (x !== sx[(head - 1 + SAMPLES) % SAMPLES] || y !== sy[(head - 1 + SAMPLES) % SAMPLES]) track(x, y, t);
        if (!spent && isTap(main, t)) {
          const { width, tapSides } = config();
          emit(tapSides && main.startX < width / 2 ? IN.CCW : IN.CW);
        }
        main = null;
      } else if (second?.id === id) {
        reachOf(second, x, y);
        if (main && isTap(second, t)) emit(IN.CW);
        second = null;
      }
    },
    cancel(id) {
      if (main?.id === id) main = null;
      else if (second?.id === id) second = null;
    },
    reset() {
      main = null;
      second = null;
      spent = false;
    },
  };
}
