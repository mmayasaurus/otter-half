// Where the line lands and who comes to look. Everything follows from the seed and the cast's own id.
import { pickWeighted, rollInt } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';
import { entryOf, speciesAt } from '../content';
import type { Bucket, CastPlan, SpeciesDef, SpotDef, Zone } from '../model';
import { BITE, CAST, WAIT } from './tuning';

/** The meter after `t` seconds of holding: up to 100, back to 0, and again. */
export function meterAt(t: number): number {
  const x = (t / CAST.rise) % 2;
  return 100 * (x <= 1 ? x : 2 - x);
}
export const zoneOf = (d: number): Zone => (d < CAST.near ? 'near' : d < CAST.middle ? 'middle' : 'far');

export function bucketOf(hour: number): Bucket {
  if (hour >= 5 && hour < 10) return 'early';
  if (hour >= 10 && hour < 17) return 'day';
  return hour >= 17 && hour < 21 ? 'dusk' : 'night';
}
export const livelyNow = (s: SpeciesDef, bucket: Bucket): boolean => s.time === bucket;

export function weightOf(s: SpeciesDef, zone: Zone, bucket: Bucket): number {
  return BITE.base[s.rarity] * (s.zone === zone ? BITE.zone : 1) * (s.time === bucket || s.time === 'any' ? BITE.time : 1);
}

export interface CastInput {
  seed: string; castId: string; spot: SpotDef; zone: Zone; hour: number;
  /** Which entries I have landed, and which either of us has. */
  mine: ReadonlySet<Id>; pair: ReadonlySet<Id>;
  /** Everything I ever landed here, oddities too, and my regular landings here since the last new one. */
  landingsHere: number; sinceNew: number;
}

function whoBites(o: CastInput, bucket: Bucket): { species: Id; first: boolean } {
  const { seed, spot, zone, mine } = o;
  const here = speciesAt(spot.id);
  if (mine.size === 0) {
    const easy = here.find((s) => s.id === 'harbor-dab') ?? here.find((s) => s.fight === 1) ?? here[0]!;
    return { species: easy.id, first: true };
  }
  const key = `fishing.${o.castId}`;
  if (!o.pair.has(spot.oddity) && o.landingsHere >= BITE.oddityAfter && rollInt(seed, `${key}.odd`, BITE.oddityIn) === 0) return { species: spot.oddity, first: false };
  const fresh = here.filter((s) => !mine.has(s.id));
  const pool = o.sinceNew >= BITE.promiseAfter && fresh.length ? fresh : here;
  const { id } = pickWeighted(seed, `${key}.pick`, pool.map((s) => ({ id: s.id, weight: weightOf(s, zone, bucket) })));
  return { species: id, first: false };
}

export function sizeOf(seed: string, castId: string, [min, max]: readonly [number, number]): number {
  const s = rollInt(seed, `fishing.${castId}.a`, 501) + rollInt(seed, `fishing.${castId}.b`, 501);
  return min + Math.floor(((max - min) * s) / 1000);
}

/** The whole cast for one species. `planCast` decides which. */
export function planFor(o: Pick<CastInput, 'seed' | 'castId' | 'spot' | 'zone' | 'hour'>, species: Id, first: boolean): CastPlan {
  const { seed, castId, spot, zone } = o;
  const key = `fishing.${castId}`;
  const entry = entryOf(species)!;
  const fish = entry.kind === 'fish' ? entry.def : null;
  return {
    castId, spot: spot.id, zone, bucket: bucketOf(o.hour), species, oddity: !fish, shy: fish?.rarity === 'shy', tell: fish?.tell ?? 'tug',
    tells: first ? WAIT.first.tells : 1 + rollInt(seed, `${key}.tells`, WAIT.tells),
    waitMs: first ? WAIT.first.wait : WAIT.min + rollInt(seed, `${key}.wait`, WAIT.spread),
    window: first ? WAIT.first.window : WAIT.window,
    pattern: first ? 'drifter' : fish?.pattern ?? 'drifter', fight: first ? 1 : fish?.fight ?? 1,
    mm: fish ? sizeOf(seed, castId, fish.mm) : null, first,
  };
}

export function planCast(o: CastInput): CastPlan {
  const { species, first } = whoBites(o, bucketOf(o.hour));
  return planFor(o, species, first);
}
