// Limits, timings and the looks of the visiting otters.
import type { OtterLook } from '@/core/sdk';
import type { BotLevel } from '@/kits/word-tiles-kit';

export const MODULE = 'word-raft-tiles';

export const COLL = {
  recaps: `${MODULE}.recaps`,
  solo: `${MODULE}.solo`,
  soloLog: `${MODULE}.solo-log`,
  records: `${MODULE}.records`,
} as const;
/** The Raft's own row in the records collection. */
export const RAFT_ROW = 'raft';

/** Partner games on the water at once. */
export const MAX_ACTIVE = 3;
export const NOTE_MAX = 60;
/** Giving up before this many moves calls the game off. */
export const MIN_MOVES = 6;
export const STALE_DAYS = 60;
export const SOLO_LOG_ROWS = 20;
export const FINISHED_ROWS = 10;
/** A turn worth this much gets a line in the feed. */
export const BIG_TURN = 50;
/** The otter speaks up about plays from here on. */
export const STRONG_TURN = 30;
/** A missed play is worth telling from this gap on. */
export const MISSED_GAP = 8;
/** Below this a par is a broken number, not a target. */
export const PAR_MIN = 100;

export const TIMING = {
  botThinks: 900,
  settle: 90,
  premium: 400,
  draw: 70,
  draftSave: 300,
  infoTile: 1600,
  infoPremium: 1200,
  pulse: 2000,
  wobble: 320,
  bubble: 4200,
} as const;

export const BOT_LOOK: Readonly<Record<BotLevel, OtterLook>> = {
  1: { fur: '#d2a469', belly: '#f8e6c6', eyes: 'sparkle' },
  2: { fur: '#5b3b2a', belly: '#d9b791', eyes: 'round' },
  3: { fur: '#80898d', belly: '#e4e7e3', eyes: 'sleepy' },
};

/** The board never zooms: the cell is whatever fits, between a tappable minimum and a calm maximum. */
export const CELL = { min: 28, max: 38, maxWidth: 430 } as const;
export function cellSize(width: number, height: number, columns: number): number {
  const byWidth = Math.floor((Math.min(width, CELL.maxWidth) - 18) / columns);
  // 10 gaps of 1 px and the 3 px frame on both sides
  const byHeight = Math.floor((height - (columns - 1) - 6) / columns);
  return Math.max(CELL.min, Math.min(byWidth, byHeight, CELL.max));
}
