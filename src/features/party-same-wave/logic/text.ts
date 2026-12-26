// Sentences about positions and reveals (spec 9). Text first: the drawing only repeats what these say. Pure.
import { BAND_NAMES, scoreLine } from './score';
import type { EchoPair } from './types';

const NEAR_LEFT = 44;
const NEAR_RIGHT = 56;

export function positionText(pos: number, left: string, right: string): string {
  if (pos <= NEAR_LEFT) return `${pos} of 100, nearer ${left}`;
  if (pos >= NEAR_RIGHT) return `${pos} of 100, nearer ${right}`;
  return `${pos} of 100, around the middle`;
}

export function apartText(d: number): string { return d === 0 ? 'Dead on' : `${d} apart`; }

export function pointsText(n: number): string { return n === 1 ? '1 point' : `${n} points`; }

export function revealText(r: { clue: string; target: number; mark: number }, giver: string, guesser: string): string {
  const { d, band, points } = scoreLine(r.target, r.mark);
  return `${giver} said “${r.clue}”. The buoy was at ${r.target}. ${guesser} put the marker at ${r.mark}. `
    + `${apartText(d)}: ${BAND_NAMES[band]}, ${pointsText(points)}.`;
}

export function echoText(mine: readonly string[], theirs: readonly string[], pairs: readonly EchoPair[], partner: string,
  word: (p: EchoPair) => string): string {
  const n = pairs.length;
  const list = n > 0 ? `: ${pairs.map(word).join(', ')}` : '';
  return `You wrote ${mine.join(', ')}. ${partner} wrote ${theirs.join(', ')}. ${n} ${n === 1 ? 'echo' : 'echoes'}${list}.`;
}
