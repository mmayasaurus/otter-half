// Decor that makes a sound when tapped (spec 4.9). Everything goes through the shared synthesizer.
import { haptics, semitones, sfx } from '@/core/fx';
import { getItem } from '../catalog';
import { makeRng } from '../logic/random';
import type { MakeRng } from '../logic/random';
import type { ItemId } from '../types';

export interface Note { freq: number; seconds: number; delay: number; volume: number }

/** The notes for a sound. Chimes are never in the same order twice in a row: `turn` seeds them. */
export function soundNotes(kind: 'chimes' | 'pebbles' | 'bell', turn: string, rng: MakeRng = makeRng): Note[] {
  if (kind === 'bell') return [{ freq: 196, seconds: 1.6, delay: 0, volume: 0.5 }, { freq: 392, seconds: 1.6, delay: 0, volume: 0.2 }];
  if (kind === 'pebbles') return [523, 659, 784, 1047].map((freq, i) => ({ freq, seconds: 0.18, delay: i * 0.12, volume: 0.45 }));
  const r = rng(`chimes:${turn}`);
  let at = 0;
  return r.shuffle([1047, 1175, 1319, 1568, 1760]).map((freq, i) => {
    if (i > 0) at += 0.09 + r.next() * 0.13;
    return { freq, seconds: 0.6, delay: Math.round(at * 1000) / 1000, volume: 0.3 };
  });
}

let turns = 0;

/** Plays the item's own sound. Quietly does nothing for things that make none. */
export function playItemSound(id: ItemId): void {
  const sound = getItem(id)?.decor?.sound;
  if (!sound) return;
  turns += 1;
  for (const n of soundNotes(sound, `${id}:${turns}`)) sfx.tone(n.freq, n.seconds, { delay: n.delay, volume: n.volume });
  haptics.light();
}

/** Three rising notes as a parcel comes undone. */
export function unwrapNotes(): void {
  [0, 4, 7].forEach((step, i) => sfx.tone(523.25 * semitones(step), 0.22, { delay: i * 0.1, volume: 0.35 }));
}
