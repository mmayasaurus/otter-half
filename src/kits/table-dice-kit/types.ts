// Shapes and constants of the dice kit. Only types and one constant come from the table engine.
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export { HIDDEN } from '@/kits/table-core-kit';

/** An empty slot (dice not rolled yet); also a blank domino half. */
export const BLANK = 0;

/** Most dice one `rollDice` call may draw, and most dice a tray shows. */
export const MAX_DICE = 12;
export const MIN_SIDES = 2;
export const MAX_SIDES = 20;

/** One roll as the players saw it. */
export interface RollRecord {
  seat: Seat;
  /** The whole tray after this roll, in slot order. */
  dice: number[];
  /** `kept[i]` true: slot i was NOT rolled this time (carried over from an earlier roll). */
  kept?: boolean[];
  /** The commit that made the roll (`TurnRecord.n`). */
  commitNo: number;
}

/** The event a dice game emits for a roll, so `collectRolls` and Catch-up work unchanged. */
export interface DiceRollEvent extends TableEvent {
  t: 'roll';
  seat: Seat;
  dice: number[];
  kept?: boolean[];
}

export type DiceSkinId = 'pebble' | 'shell' | 'seaglass';

export interface DiceSkin {
  id: DiceSkinId;
  name: string;
  blurb: string;
  /** Artwork colours (hex), the same in both themes. */
  body: string;
  shade: string;
  edge: string;
  pip: string;
  texture: 'speckle' | 'ridges' | 'frost';
}

export type LuckLineId = 'dice' | 'mean' | 'doubles' | 'hot' | 'cold' | 'top' | 'best';

export interface LuckOptions {
  /** Faces per die. Default 6. */
  sides?: number;
  /** Show the doubles line. Default: only when every counted roll is a pair roll. */
  countDoubles?: boolean;
  /** Seat names for the headline; without them the headline names nobody. */
  names?: [string, string];
  /** Default true. False: neutral wording ("ran high"), for games where high pips are not better. */
  highIsGood?: boolean;
  /** The game's own "how good was this roll"; higher is luckier. */
  rate?(roll: RollRecord, fresh: number[]): number;
  /** Exactly these lines, in this order. */
  lines?: LuckLineId[];
}

export interface SeatLuck {
  /** Counted rolls (at least one fresh die). */
  rolls: number;
  /** Fresh dice. */
  dice: number;
  /** Pips on fresh dice. */
  sum: number;
  /** sum / dice; null when dice is 0. */
  mean: number | null;
  /** (sum − dice × mu) / sqrt(dice × variance); 0 when dice is 0. */
  z: number;
  pairRolls: number;
  doubles: number;
  /** Fresh dice showing the highest face. */
  top: number;
  /** Longest runs of high / low rolls. */
  hotRun: number;
  coldRun: number;
  /** The run length a fair die usually produces over this many rolls. */
  typicalRun: number;
  /** faces[f] = fresh dice showing f; index 0 unused. */
  faces: number[];
  best: { roll: RollRecord; ordinal: number; fresh: number[]; rarity: number } | null;
}

export interface LuckStats {
  sides: number;
  expectedMean: number;
  seats: [SeatLuck, SeatLuck];
  /** Standardised difference of the two means; positive favours seat 0. */
  lean: number;
  band: 'thin' | 'even' | 'leaned' | 'loved';
  /** Null for 'thin' and 'even', and for a one-seat game where the dice ran low. */
  favoured: Seat | null;
}
