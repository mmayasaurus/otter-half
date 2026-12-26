// Tonight's Table (spec 4.10): three games, one lucky, one clever, one with a straight face, for the time two people have.
// Pure and seeded: the same input drafts the same evening on both phones. Its screen comes later (SHOW_TONIGHT).
import type { CatalogEntry, ModuleId } from '@/kits/table-core-kit';
import { CAP_RELAX_MAX, CAP_RELAX_STEP, NIGHT_SLOT_CAP } from '../config';
import type { NightMinutes } from '../config';

export type SlotId = 'luck' | 'skill' | 'wild';
export const SLOTS: readonly SlotId[] = ['luck', 'skill', 'wild'];
type Family = CatalogEntry['family'];

export interface Option {
  game: ModuleId;
  presetId?: string;
  est: number;
  family: Family;
}

export interface Pick extends Option {
  slot: SlotId;
  /** How often the cap was raised; CAP_RELAX_MAX + 1 when it was dropped. */
  relaxed: number;
  /** The slot's own kind had no game left, so one of another kind sits in. */
  standIn: boolean;
}

/** As stored in a night, so one slot can be patched alone. */
export interface NightSlot {
  game: ModuleId;
  presetId?: string;
  est: number;
  roll: number;
  /** Games shown in this slot since the last wrap-around, the current one included. */
  seen: ModuleId[];
  relaxed: number;
  standIn: boolean;
}

export interface DraftInput {
  /** Games on the shelf that can be played between partners (`eligible`). */
  entries: readonly CatalogEntry[];
  minutes: NightMinutes;
  seed: string;
  /** Hearted by either partner. */
  favourites: ReadonlySet<ModuleId>;
  /** Games of the most recent finished evening. */
  lastNight: readonly ModuleId[];
  /** 0 ≤ x < 1, fixed for seed, slot and roll: `rng(seed).fork(slot).fork(roll).next()`. */
  random(seed: string, slot: SlotId, roll: number): number;
}

export const eligible = (entries: readonly CatalogEntry[], canPartner: (id: ModuleId) => boolean): CatalogEntry[] =>
  entries.filter((e) => e.asyncFit !== 'live' && canPartner(e.id));

export const fullEst = (e: CatalogEntry): number => Math.ceil((e.minutes[0] + e.minutes[1]) / 2);

/** The classic game when it fits, else the first quick preset when that does. */
export function optionFor(e: CatalogEntry, cap: number): Option | null {
  if (fullEst(e) <= cap) return { game: e.id, est: fullEst(e), family: e.family };
  const quick = e.presets.find((p) => p.kind === 'quick');
  return quick && e.minutes[0] <= cap ? { game: e.id, presetId: quick.id, est: e.minutes[0], family: e.family } : null;
}

const inSlot = (e: CatalogEntry, slot: SlotId): boolean =>
  slot === 'wild' ? e.flavour === 'bluff' || e.flavour === 'mix' : e.flavour === slot;

const optionsOf = (entries: readonly CatalogEntry[], cap: number): Option[] =>
  entries.map((e) => optionFor(e, cap)).filter((o): o is Option => o !== null);

/** Raises the cap until something fits; past the last raise only the shortest games stay. */
function relaxedPool(entries: readonly CatalogEntry[], cap: number): { pool: Option[]; relaxed: number } {
  for (let relaxed = 0; relaxed <= CAP_RELAX_MAX; relaxed++) {
    const pool = optionsOf(entries, cap + relaxed * CAP_RELAX_STEP);
    if (pool.length > 0) return { pool, relaxed };
  }
  const shortest = entries.map((e) => optionFor(e, e.minutes[0]) ?? optionFor(e, Infinity)!);
  const least = Math.min(...shortest.map((o) => o.est));
  return { pool: shortest.filter((o) => o.est === least), relaxed: CAP_RELAX_MAX + 1 };
}

export function pickSlot(slot: SlotId, roll: number, taken: readonly Option[], exclude: readonly ModuleId[], i: DraftInput): Pick | null {
  const out = new Set([...taken.map((t) => t.game), ...exclude]);
  const free = i.entries.filter((e) => !out.has(e.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const own = free.filter((e) => inSlot(e, slot));
  const standIn = own.length === 0;
  const from = standIn ? free : own;
  if (from.length === 0) return null;

  let { pool, relaxed } = relaxedPool(from, NIGHT_SLOT_CAP[i.minutes]);
  const [first, second] = taken;
  if (slot === 'wild' && first && first.family === second?.family) {
    const elsewhere = pool.filter((o) => o.family !== first.family);
    if (elsewhere.length > 0) pool = elsewhere;
  }

  const weights = pool.map((o) =>
    (taken.some((t) => t.family === o.family) ? 0.25 : 1) * (i.lastNight.includes(o.game) ? 0.5 : 1) * (i.favourites.has(o.game) ? 1.5 : 1));
  const target = i.random(i.seed, slot, roll) * weights.reduce((sum, w) => sum + w, 0);
  let run = 0;
  const at = weights.findIndex((w) => (run += w) > target);
  return { ...pool[at === -1 ? pool.length - 1 : at]!, slot, relaxed, standIn };
}

/** Three different games, or null with fewer than three to choose from. */
export function draftNight(i: DraftInput): Record<SlotId, Pick> | null {
  if (i.entries.length < 3) return null;
  const luck = pickSlot('luck', 0, [], [], i)!;
  const skill = pickSlot('skill', 0, [luck], [], i)!;
  const wild = pickSlot('wild', 0, [luck, skill], [], i)!;
  return { luck, skill, wild };
}

export const toSlot = (p: Pick, roll = 0, seen: readonly ModuleId[] = []): NightSlot => ({
  game: p.game, ...(p.presetId ? { presetId: p.presetId } : {}), est: p.est, roll, seen: [...seen, p.game], relaxed: p.relaxed, standIn: p.standIn,
});

/** The next game for a slot: walks through every alternative before one comes back. Null when only this one is left. */
export function reroll(slot: SlotId, current: Record<SlotId, NightSlot>, i: DraftInput): NightSlot | null {
  const now = current[slot];
  const familyOf = new Map(i.entries.map((e) => [e.id, e.family]));
  const taken = SLOTS.filter((s) => s !== slot).map((s): Option => ({
    game: current[s].game, est: current[s].est, family: familyOf.get(current[s].game) ?? 'board',
  }));
  const roll = now.roll + 1;
  const fresh = pickSlot(slot, roll, taken, now.seen, i);
  // a game of another kind only stands in once the slot's own kind has none at all, not when all of them had their turn
  const wrapped = !fresh || (fresh.standIn && !now.standIn);
  if (!wrapped) return toSlot(fresh, roll, now.seen);
  const again = pickSlot(slot, roll, taken, [now.game], i);
  return again && (!again.standIn || now.standIn) ? toSlot(again, roll) : null;
}

/** 'about N minutes': the three estimates, to the nearest 5. */
export const nightMinutes = (slots: Record<SlotId, Pick | NightSlot>): number =>
  Math.max(5, Math.round(SLOTS.reduce((sum, s) => sum + slots[s].est, 0) / 5) * 5);
