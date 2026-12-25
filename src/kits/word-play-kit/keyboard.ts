// Key layouts and nearest-key hit testing (pure). Units are "pitches": one letter key plus its gap.
import type { KeyboardLayout } from './types';

export interface KeySpec {
  /** 'a'…'z', 'enter' or 'backspace' */
  id: string;
  row: number;
  /** left edge and width in pitches */
  x: number;
  w: number;
}

export interface KeyboardSpec {
  columns: number;
  rows: number;
  keyHeight: number;
  keys: readonly KeySpec[];
}

export const KEY_GAP = 4;
export const ROW_GAP = 6;
export const PAD = 6;
export const MAX_KEYBOARD_WIDTH = 430;

function row(ids: readonly string[], rowIndex: number, x0: number, wide = 1): KeySpec[] {
  let x = x0;
  return ids.map((id) => {
    const w = id.length > 1 ? wide : 1;
    const key = { id, row: rowIndex, x, w };
    x += w;
    return key;
  });
}

export const LAYOUTS: Readonly<Record<KeyboardLayout, KeyboardSpec>> = {
  qwerty: {
    columns: 10,
    rows: 3,
    keyHeight: 52,
    keys: [
      ...row([...'qwertyuiop'], 0, 0),
      ...row([...'asdfghjkl'], 1, 0.5),
      ...row(['enter', ...'zxcvbnm', 'backspace'], 2, 0, 1.5),
    ],
  },
  abc: {
    columns: 7,
    rows: 4,
    keyHeight: 50,
    keys: [
      ...row([...'abcdefg'], 0, 0),
      ...row([...'hijklmn'], 1, 0),
      ...row([...'opqrstu'], 2, 0),
      ...row([...'vwxyz', 'backspace', 'enter'], 3, 0),
    ],
  },
};

export function keyboardHeight(layout: KeyboardLayout): number {
  const { rows, keyHeight } = LAYOUTS[layout];
  return rows * keyHeight + (rows - 1) * ROW_GAP + 2 * PAD;
}

/** Key box in px inside a keyboard `width` px wide (the visible cap, without its gap). */
export function keyBox(layout: KeyboardLayout, width: number, key: KeySpec): { left: number; top: number; width: number; height: number } {
  const spec = LAYOUTS[layout];
  const pitch = (width - 2 * PAD) / spec.columns;
  return {
    left: PAD + key.x * pitch + KEY_GAP / 2,
    top: PAD + key.row * (spec.keyHeight + ROW_GAP),
    width: key.w * pitch - KEY_GAP,
    height: spec.keyHeight,
  };
}

/** Resolves a touch anywhere in the keyboard: the row first (by y), then the closest key in it. No dead gaps. */
export function nearestKey(layout: KeyboardLayout, width: number, x: number, y: number): KeySpec {
  const spec = LAYOUTS[layout];
  const pitch = (width - 2 * PAD) / spec.columns;
  const r = Math.min(spec.rows - 1, Math.max(0, Math.floor((y - PAD + ROW_GAP / 2) / (spec.keyHeight + ROW_GAP))));
  const u = (x - PAD) / pitch;
  let best: KeySpec | null = null;
  let bestDistance = Infinity;
  for (const key of spec.keys) {
    if (key.row !== r) continue;
    const distance = u < key.x ? key.x - u : u > key.x + key.w ? u - key.x - key.w : 0;
    if (distance < bestDistance) {
      best = key;
      bestDistance = distance;
    }
  }
  return best!;
}
