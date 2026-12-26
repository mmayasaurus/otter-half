import { RING_SCORE } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { answerPool } from './answers';
import { RING_PACK, RING_VETO } from './data/ringPack';
import {
  bitCount, candidateSets, countRing, failedGate, lettersOf, maskOf, ringString, wordsInSet,
  type RingLimits, type RingWords,
} from './ringCore';
import { mix, openStream } from './stream';
import { isExpected, isShowable } from './tiers';
import { RING_RULES, RING_SOFT_FLOOR, RING_TRIES } from './tuning';
import type { RingFromWord, RingPuzzle, RingSolution, Rng } from './types';
import { ForgeError, GEN_VERSION } from './version';

const LETTERS_ONLY = /^[a-z]+$/;

function ringWords(dict: Dictionary): RingWords {
  return {
    withMask: (mask) => dict.byMask(mask, 'all'),
    isRequired: (word) => isExpected(dict, word),
    isAnswer: (word) => dict.isCommon(word) && !dict.isDenied(word),
    isDenied: (word) => dict.isDenied(word),
  };
}

function puzzleOf(ring: string): RingPuzzle {
  return { gen: GEN_VERSION, heart: ring[0], petals: [...ring.slice(1)] };
}

/** Everything that fits the ring, sorted into what counts (`required`) and what is a bonus. */
export function solveRing(dict: Dictionary, puzzle: RingPuzzle): RingSolution {
  const words = ringWords(dict);
  const mask = maskOf(puzzle.heart + puzzle.petals.join(''));
  const { required, bonus, blooms } = countRing(words, wordsInSet(words, mask), mask, puzzle.heart);
  const show = (word: Word) => isShowable(dict, word);
  return {
    required,
    bonus: bonus.filter(show),
    fullBlooms: blooms.filter(show),
    maxScore: required.reduce((sum, w) => sum + RING_SCORE(w, maskOf(w) === mask), 0),
  };
}

/** True when a word of 4+ letters uses only the ring's letters (as often as it likes) and has the heart. */
export function fitsRing(puzzle: RingPuzzle, word: string): boolean {
  if (word.length < 4 || !LETTERS_ONLY.test(word) || !word.includes(puzzle.heart)) return false;
  return [...word].every((ch) => ch === puzzle.heart || puzzle.petals.includes(ch));
}

/** A ring from the reviewed pack. The index wraps, so any integer works. */
export function ringFromPack(index: number): RingPuzzle {
  const n = RING_PACK.length;
  if (n === 0) throw new RangeError('ringFromPack: the ring pack is empty');
  if (!Number.isInteger(index)) throw new RangeError(`ringFromPack: index must be an integer, got ${index}`);
  return puzzleOf(RING_PACK[((index % n) + n) % n]);
}

interface PackSet { mask: number; rings: number[] }

/** Pack indexes grouped by their seven letters: rings of one group have the same full blooms. */
export function groupRings(pack: readonly string[]): PackSet[] {
  const byMask = new Map<number, PackSet>();
  pack.forEach((ring, index) => {
    const mask = maskOf(ring);
    const set = byMask.get(mask);
    if (set) set.rings.push(index);
    else byMask.set(mask, { mask, rings: [index] });
  });
  return [...byMask.values()];
}

/**
 * The order a couple meets the letter sets in. Sorted by a seeded hash of the letters, not shuffled by position:
 * when a later pack gains or loses a set, all the others keep their order.
 */
export function orderSets(sets: readonly PackSet[], cycleSeed: number): PackSet[] {
  return sets
    .map((set) => ({ set, rank: mix(cycleSeed, set.mask) }))
    .sort((x, y) => x.rank - y.rank || x.set.mask - y.set.mask)
    .map(({ set }) => set);
}

let walk: { seed: number; sets: readonly PackSet[] } | null = null; // the last Raft's order; there is rarely another

/**
 * Which pack ring a day gets: `ringFromPack(ringIndexAt(cycleSeed, dayNumber))`. Walks every letter set before
 * any comes back, always in the same order, so the same seven letters (and the full bloom they spell) are more
 * than a year apart wherever a couple starts. A set that returns has a different heart when the pack holds one.
 */
export function ringIndexAt(cycleSeed: number, position: number): number {
  if (RING_PACK.length === 0) throw new RangeError('ringIndexAt: the ring pack is empty');
  if (!Number.isInteger(position)) throw new RangeError(`ringIndexAt: position must be an integer, got ${position}`);
  if (walk?.seed !== cycleSeed) walk = { seed: cycleSeed, sets: orderSets(groupRings(RING_PACK), cycleSeed) };
  const { sets } = walk;
  const round = Math.floor(position / sets.length);
  const { rings } = sets[position - round * sets.length];
  return rings[((round % rings.length) + rings.length) % rings.length];
}

const setCache = new WeakMap<Dictionary, readonly number[]>();
function ringSets(dict: Dictionary): readonly number[] {
  let sets = setCache.get(dict);
  if (!sets) {
    const pools = [7, 8].flatMap((n) => (dict.common(n).length > 0 ? answerPool(dict, n) : []));
    setCache.set(dict, (sets = candidateSets(pools.filter((w) => !RING_VETO.includes(w)))));
  }
  return sets;
}

/** A ring made on the spot, for unlimited practice that never spoils a future daily. */
export function generateRing(dict: Dictionary, rng: Rng): RingPuzzle {
  const stream = openStream(rng);
  const sets = ringSets(dict);
  if (sets.length === 0) throw new ForgeError('exhausted', 'generateRing: no answer has seven distinct letters');
  const words = ringWords(dict);
  const soft: RingLimits = { required: [RING_SOFT_FLOOR, RING_RULES.required[1]], bonusMax: Infinity };
  let best: { ring: string; miss: number } | null = null;

  /** Tries the hearts in order; remembers the best near miss that is at least clean and has a bloom. */
  const tryHearts = (mask: number, hearts: readonly string[], limits: RingLimits): string | null => {
    const fits = wordsInSet(words, mask);
    for (const heart of hearts) {
      const count = countRing(words, fits, mask, heart);
      const gate = failedGate(words, count, mask, heart, limits);
      if (gate === null) return ringString(mask, heart);
      if (gate === 'G1' || gate === 'G2' || gate === 'G3' || gate === 'G4') continue;
      const miss = Math.abs(count.required.length - RING_RULES.customTarget);
      if (!best || miss < best.miss) best = { ring: ringString(mask, heart), miss };
    }
    return null;
  };

  for (let attempt = 0; attempt < RING_TRIES * 2; attempt++) {
    const mask = stream.pick(sets);
    const hearts = stream.shuffle([...lettersOf(mask)]);
    const ring = tryHearts(mask, hearts, attempt < RING_TRIES ? RING_RULES : soft);
    if (ring) return puzzleOf(ring);
  }
  // The draws were unlucky: look at every set once before giving up.
  if (!best) for (const mask of sets) tryHearts(mask, [...lettersOf(mask)], soft);
  const nearest = best as { ring: string; miss: number } | null;
  if (!nearest) throw new ForgeError('exhausted', 'generateRing: every candidate ring holds a denied word');
  return { ...puzzleOf(nearest.ring), relaxed: true };
}

/**
 * "Make a ring from OUR word." Any word or name with exactly seven different letters works, in the dictionary
 * or not. Picks the heart that leaves the friendliest number of words to find.
 */
export function ringFromWord(dict: Dictionary, word: Word): RingFromWord {
  const mask = LETTERS_ONLY.test(word) ? maskOf(word) : 0;
  if (bitCount(mask) !== 7) return { ok: false, reason: 'need-seven-distinct' };
  const words = ringWords(dict);
  const fits = wordsInSet(words, mask);
  const [low, high] = RING_RULES.customRequired;
  const hearts = [...lettersOf(mask)].map((heart) => ({ heart, count: countRing(words, fits, mask, heart) }));
  const size = (h: (typeof hearts)[number]) => h.count.required.length;
  const off = (h: (typeof hearts)[number]) => Math.abs(size(h) - RING_RULES.customTarget);
  // Hearts run a to z, so a strict comparison leaves the last tie with the earlier letter.
  let chosen: (typeof hearts)[number] | null = null;
  for (const h of hearts) {
    if (size(h) < low || size(h) > high) continue;
    if (!chosen || off(h) < off(chosen) || (off(h) === off(chosen) && size(h) > size(chosen))) chosen = h;
  }
  if (!chosen) {
    return { ok: false, reason: Math.max(...hearts.map(size)) < low ? 'too-few-answers' : 'too-many-answers' };
  }
  const show = (w: Word) => isShowable(dict, w);
  return {
    ok: true,
    puzzle: puzzleOf(ringString(mask, chosen.heart)),
    requiredCount: chosen.count.required.length,
    bonusCount: chosen.count.bonus.filter(show).length,
    fullBloomCount: chosen.count.blooms.filter(show).length,
    seedIsWord: dict.inBase(word),
  };
}
