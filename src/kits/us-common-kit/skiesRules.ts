// Where the sun and the moon stand on a Two Skies panel — pure (spec 3.11).
import { skyPhase } from './zones';
import type { SkyPhase } from './types';

export interface Orb {
  body: 'sun' | 'moon';
  /** percent of the panel's width */
  x: number;
  /** percent of the panel's height, from the top */
  y: number;
}

/** A shallow arc, left to right: the sun from 05:00 to 21:00, the moon from 21:00 to 05:00. */
export function orbAt(hour: number, minute: number): Orb {
  const phase: SkyPhase = skyPhase(hour);
  const t = hour + minute / 60;
  const p = phase === 'night' ? ((t - 21 + 24) % 24) / 8 : (t - 5) / 16;
  return { body: phase === 'night' ? 'moon' : 'sun', x: Math.round((14 + p * 62) * 10) / 10, y: Math.round((46 - Math.sin(Math.PI * p) * 24) * 10) / 10 };
}

/** Do the two zones read differently right now, or are the couple apart? */
export const showsTwoSkies = (apart: boolean, myOffset: number, theirOffset: number | null): boolean =>
  apart || (theirOffset != null && theirOffset !== myOffset);
