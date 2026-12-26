// Letters and categories for a new cast (spec 4.2, 4.3). Pure: the same generator gives the same cast.
import type { Rng } from '@/core/gamekit';
import { CATS_PER_ROUND, CUSTOM_PER_CAST, FRESH_POOL_MIN, PACK_PER_ROUND_MAX, ROUNDS } from '../config';
import type { CatDef } from '../data/packs';
import type { CatEntry, PackId, RoundDef } from '../types';

/** Our own set of twenty, summing to 100. No q, u, v, x, y or z. */
export const LETTER_WEIGHTS: Readonly<Record<string, number>> = {
  a: 5, b: 7, c: 7, d: 5, e: 3, f: 5, g: 5, h: 5, i: 3, j: 2, k: 3, l: 5, m: 7, n: 4, o: 3, p: 7, r: 5, s: 8, t: 7, w: 4,
};

export function drawLetters(r: Rng, avoid: readonly string[] = [], count = ROUNDS): string[] {
  const left = Object.keys(LETTER_WEIGHTS).filter((letter) => !avoid.includes(letter));
  const picked: string[] = [];
  while (picked.length < count) {
    let at = r.int(1, left.reduce((sum, letter) => sum + LETTER_WEIGHTS[letter]!, 0));
    const i = left.findIndex((letter) => (at -= LETTER_WEIGHTS[letter]!) <= 0);
    picked.push(...left.splice(i, 1));
  }
  return picked;
}

export interface Candidate {
  id: string;
  text: string;
  pack: PackId | 'custom';
  skip: string;
}

export interface PoolInput {
  cats: Readonly<Record<PackId, readonly CatDef[]>>;
  packs: readonly PackId[];
  home: boolean;
  /** Only the ones switched on. Empty when "Your own" is off. */
  custom: readonly { id: string; text: string }[];
}
export function buildPool({ cats, packs, home, custom }: PoolInput): Candidate[] {
  const built = packs.flatMap((pack) =>
    cats[pack].filter((c) => home || c.tag !== 'home').map((c): Candidate => ({ id: c.id, text: c.t, pack, skip: c.skip ?? '' })));
  return [...built, ...custom.map((c): Candidate => ({ id: c.id, text: c.text, pack: 'custom', skip: '' }))];
}

/** Ids that sit this one out: everything recent, forgetting the oldest casts until enough others are left. */
function resting(pool: readonly Candidate[], recent: readonly (readonly string[])[]): Set<string> {
  for (let casts = recent.length; casts > 0; casts--) {
    const out = new Set(recent.slice(0, casts).flat());
    if (pool.reduce((n, c) => n + (out.has(c.id) ? 0 : 1), 0) >= FRESH_POOL_MIN) return out;
  }
  return new Set();
}

export interface DrawInput {
  letters: readonly string[];
  /** Category ids of earlier casts, newest cast first. */
  recent: readonly (readonly string[])[];
  /** Display names, for `{one}`. */
  members: readonly string[];
}

export function drawCategories(pool: readonly Candidate[], { letters, recent, members }: DrawInput, r: Rng): RoundDef[] {
  const out = resting(pool, recent);
  const customs = r.shuffle(pool.filter((c) => c.pack === 'custom' && !out.has(c.id))).slice(0, Math.min(CUSTOM_PER_CAST, letters.length));
  const places = r.shuffle(letters.map((_, i) => i));
  const used = new Set(customs.map((c) => c.id));
  const built = r.shuffle(pool.filter((c) => c.pack !== 'custom'));
  const packLimit = new Set(built.map((c) => c.pack)).size >= 3 ? PACK_PER_ROUND_MAX : Infinity;

  return letters.map((letter, round) => {
    const own = customs[places.indexOf(round)];
    const cats: Candidate[] = own ? [own] : [];
    const fits = (c: Candidate) => cats.filter((x) => x.pack === c.pack).length < packLimit;
    const suits = (c: Candidate) => !c.skip.includes(letter);
    const fresh = (c: Candidate) => !out.has(c.id);
    // Rules give way in this order; the last one only matters when almost every pack is switched off.
    const rules = [(c: Candidate) => fresh(c) && suits(c) && fits(c), (c: Candidate) => fresh(c) && suits(c), fresh, () => true];
    while (cats.length < CATS_PER_ROUND) {
      const free = built.filter((c) => !used.has(c.id));
      const next = rules.map((rule) => free.find(rule)).find((c) => c !== undefined);
      if (!next) throw new Error('word-quick-catch: too few categories to fill a round');
      used.add(next.id);
      cats.push(next);
    }
    return {
      letter,
      cats: r.shuffle(cats).map((c): CatEntry => ({
        id: c.id, pack: c.pack, text: c.text.includes('{one}') ? c.text.replaceAll('{one}', () => r.pick(members)) : c.text,
      })),
    };
  });
}
