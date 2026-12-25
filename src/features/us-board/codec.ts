// Stroke points as text: x then y, each rounded to a third of a unit and written as two base-64 characters, so a
// point costs 4 characters (spec 4.6).
import { PAPER_H, PAPER_W } from './inks';
import type { Pt } from './types';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const VALUE = new Map([...ALPHABET].map((c, i) => [c, i]));
const SCALE = 3;

const quantize = (v: number, max: number): number => Math.round(Math.min(max, Math.max(0, Number.isFinite(v) ? v : 0)) * SCALE);
const pair = (q: number): string => ALPHABET[q >> 6] + ALPHABET[q & 63];

export function encodePoints(points: readonly Pt[]): string {
  let out = '';
  for (const p of points) out += pair(quantize(p.x, PAPER_W)) + pair(quantize(p.y, PAPER_H));
  return out;
}

/** Tolerant: a cut-off tail or a foreign character ends the list instead of throwing. */
export function decodePoints(text: string): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 3 < text.length; i += 4) {
    const a = VALUE.get(text[i]);
    const b = VALUE.get(text[i + 1]);
    const c = VALUE.get(text[i + 2]);
    const d = VALUE.get(text[i + 3]);
    if (a === undefined || b === undefined || c === undefined || d === undefined) break;
    out.push({ x: (a * 64 + b) / SCALE, y: (c * 64 + d) / SCALE });
  }
  return out;
}
