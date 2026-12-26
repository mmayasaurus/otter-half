import type { EncounterDef, Id } from '@/kits/rpg-engine';

/** One practice untangling and what the result sheet calls it. */
export interface TrySet { def: EncounterDef; title: string }

const set = (band: number, n: number, level: number, title: string, ...foes: Id[]): TrySet => ({
  title,
  // `band` is what the balance gate of a chapter pack reads. Practice never goes through it, so the widest one will do.
  def: { id: `try-${band}-${n}`, level, foes, band: { settledPct: [0, 100], rounds: [1, 12] } },
});

/** Four bands of three, core Loose Ends only. Handed to `startBattle` directly, never part of the content index. */
export const TRY_SETS: readonly (readonly [TrySet, TrySet, TrySet])[] = [
  [
    set(1, 1, 1, 'Two Stray Threads', 'le-stray-thread', 'le-stray-thread'),
    set(1, 2, 1, 'An Odd Sock and a Sulk', 'le-odd-sock', 'le-sulk'),
    set(1, 3, 2, 'A Limpet and some Hearsay', 'le-limpet', 'le-hearsay'),
  ],
  [
    set(2, 1, 3, 'A Kink and an Odd Sock', 'le-kink', 'le-odd-sock'),
    set(2, 2, 4, 'A Huff and a Stray Thread', 'le-huff', 'le-stray-thread'),
    set(2, 3, 5, 'An Old Habit and some Hearsay', 'le-old-habit', 'le-hearsay'),
  ],
  [
    set(3, 1, 6, 'A Plot Twist and a Lone Mitten', 'le-plot-twist', 'le-lone-mitten'),
    set(3, 2, 7, 'A Cold Snap and a Later', 'le-cold-snap', 'le-later'),
    set(3, 3, 8, 'A Hanger-On and a Half-Truth', 'le-hanger-on', 'le-half-truth'),
  ],
  [
    set(4, 1, 9, 'One Granny Knot', 'le-granny-knot'),
    set(4, 2, 10, 'A Tantrum and a Stray Thread', 'le-tantrum', 'le-stray-thread'),
    set(4, 3, 11, 'A Grudge and a Key to Nothing', 'le-grudge', 'le-key-to-nothing'),
  ],
];

/** Party level 1 to 2, 3 to 5, 6 to 8, 9 and up. */
export const bandFor = (level: number): 0 | 1 | 2 | 3 => (level <= 2 ? 0 : level <= 5 ? 1 : level <= 8 ? 2 : 3);
