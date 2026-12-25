// The voices of the den's sounding pieces, played through sfx.tone so the device's sound switch is honoured (6.9).
import { rng } from '@/core/gamekit';
import { sfx } from '@/core/fx';

export interface Note { at: number; freq: number; seconds: number; volume: number; attack?: number }

const CHIMES = [1047, 1175, 1319, 1568, 1760];
const PEBBLES = [392, 440, 494, 587, 659];
export const MAX_VOICES = 2;

/** The notes of one voice. Same seed, same tune. Unknown ids ring like chimes. */
export function voiceNotes(id: string, seed: number): Note[] {
  const r = rng(seed);
  if (id === 'pebbles' || id === 'xylophone') {
    const count = r.int(3, 5);
    const from = r.int(0, PEBBLES.length - count);
    const run = PEBBLES.slice(from, from + count);
    if (r.int(0, 1)) run.reverse();
    return run.map((freq, i) => ({ at: i * 0.14, freq, seconds: 0.25, volume: 0.3 }));
  }
  if (id === 'foghorn') return [110, 165].map((freq) => ({ at: 0, freq, seconds: 1.2, volume: 0.2, attack: 0.35 }));
  if (id === 'bell') return [{ at: 0, freq: 880, seconds: 1.4, volume: 0.24 }, { at: 0, freq: 1320, seconds: 1.4, volume: 0.12 }];
  let at = 0;
  return Array.from({ length: r.int(4, 6) }, () => {
    const note = { at, freq: r.pick(CHIMES), seconds: 0.9, volume: 0.25 };
    at += r.int(90, 220) / 1000;
    return note;
  });
}

export const lengthOf = (notes: readonly Note[]) => Math.max(0, ...notes.map((n) => n.at + n.seconds));

const until = new Map<string, number>();

/** Plays a piece's voice. A piece cannot retrigger while it sounds, and two voices at once is a crowd. */
export function ring(pieceId: string, voice: string, at: number): boolean {
  if (!sfx.enabled) return false;
  for (const [id, end] of until) if (end <= at) until.delete(id);
  if (until.has(pieceId) || until.size >= MAX_VOICES) return false;
  const notes = voiceNotes(voice, at);
  until.set(pieceId, at + lengthOf(notes) * 1000);
  for (const n of notes) sfx.tone(n.freq, n.seconds, { type: 'sine', volume: n.volume, delay: n.at, ...(n.attack ? { attack: n.attack } : {}) });
  return true;
}
