// Document shapes and the types everything here shares. Nothing in this file runs.
import type { Id, MemberId } from '@/kits/rpg-engine';

export const RECORDS = 'rpg-fishing.records';
export const TACKLE = 'rpg-fishing.tackle';
export const CRATES = 'rpg-fishing.crates';
export const DOC_V = 1;

export type Rarity = 'common' | 'uncommon' | 'shy';
export type Zone = 'near' | 'middle' | 'far';
export type Bucket = 'early' | 'day' | 'dusk' | 'night';
export type Tell = 'tap' | 'tug' | 'drift' | 'hush';
export type Pattern = 'drifter' | 'darter' | 'sulker' | 'diver';
export type Fight = 1 | 2 | 3 | 4;
export type ParcelKey = '1' | '3' | '6';

export interface FishArtSpec {
  body: 'flat' | 'round' | 'long' | 'slim' | 'eel' | 'boxy';
  tail: 'fan' | 'fork' | 'ribbon' | 'none';
  fin: 'low' | 'sail' | 'spines' | 'none';
  mark: 'plain' | 'bars' | 'spots' | 'rope' | 'lamp' | 'moss';
  face: 'level' | 'stern' | 'surprised' | 'sleepy';
  /** Back and belly. */
  a: string; b: string;
  extra?: 'whiskers' | 'brow' | 'collar';
}
export interface SpotDef {
  id: Id; name: string; regionId: Id; needs: string; blurb: string; bycatch: [Id, Id]; oddity: Id;
}
export interface SpeciesDef {
  id: Id; spot: Id; name: string; desc: string; hint: string;
  rarity: Rarity; zone: Zone; time: Bucket | 'any'; tell: Tell; pattern: Pattern; fight: Fight;
  /** Smallest and largest, in millimeters. */
  mm: [number, number];
  art: FishArtSpec;
}
export type OddityArt = 'sock' | 'glove' | 'handle';
export interface OddityDef { id: Id; spot: Id; name: string; desc: string; hint: string; art: OddityArt; owner: string }

/** One entry of the book: a fish, or something that was left behind. */
export type Entry = { kind: 'fish'; def: SpeciesDef } | { kind: 'oddity'; def: OddityDef };

/** Everything about a cast is known when the bobber lands. */
export interface CastPlan {
  castId: string; spot: Id; zone: Zone; bucket: Bucket;
  species: Id; oddity: boolean; shy: boolean;
  tell: Tell; tells: number; waitMs: number; window: number;
  pattern: Pattern; fight: Fight;
  /** `null` for what is not a fish. */
  mm: number | null;
  /** The arranged first catch: it cannot slip. */
  first: boolean;
}

export interface Best { mm: number; at: number; castId: string }
export interface RecordDoc { v: 1; species: Id; by: MemberId; firstAt: number; n: number; best?: Best }
export interface Recent { castId: string; species: Id; mm: number | null; spot: Id; at: number }
export interface Pin { species: Id; mm: number | null; remark: Id; at: number }
export interface TackleDoc { v: 1; by: MemberId; recent: Recent[]; sinceNew: Record<Id, number>; pin?: Pin | null }
export interface Parcel { mats: Record<Id, number>; xp: number }
export interface CrateDoc {
  v: 1; by: MemberId; day: string; landed: number;
  parcels: Partial<Record<ParcelKey, Parcel>>; settled: Partial<Record<ParcelKey, true>>;
}
