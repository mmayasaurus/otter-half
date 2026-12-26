import { sharesStem } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { answerPool } from './answers';
import { distanceTo, isLadderStep, ladderGraph, pathTo, type LadderSearch } from './ladderGraph';
import { openStream } from './stream';
import { isExpected, isShowable } from './tiers';
import { LADDER_MIN_DEGREE, LADDER_STARTS, LADDER_STARTS_PER_DISTANCE } from './tuning';
import type { LadderCheck, LadderPuzzle, LadderWarmth, Rng } from './types';
import { ForgeError, GEN_VERSION } from './version';

export { isLadderStep };

const WORD = /^[a-z]+$/;

function lettersChanged(a: Word, b: Word): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n;
}

const bankCache = new WeakMap<Dictionary, Map<number, readonly Word[]>>();

/** Words that may start or end a generated ladder: answers with enough ways out. */
export function ladderBanks(dict: Dictionary, length: 4 | 5): readonly Word[] {
  let byLength = bankCache.get(dict);
  if (!byLength) bankCache.set(dict, (byLength = new Map()));
  let banks = byLength.get(length);
  if (!banks) {
    const graph = ladderGraph(dict, length, 'familiar');
    banks = answerPool(dict, length).filter((w) => graph.neighbours(w).length >= LADDER_MIN_DEGREE[length]);
    byLength.set(length, banks);
  }
  return banks;
}

/**
 * A start, a target and a friendly way across, `distance` everyday steps apart (2 to 8). When the word graph
 * cannot offer that distance the ladder comes back shorter and marked `relaxed`.
 */
export function generateLadder(
  dict: Dictionary, rng: Rng, opts: { length: 4 | 5; distance: number },
): LadderPuzzle {
  const { length, distance } = opts;
  if (length !== 4 && length !== 5) throw new RangeError(`generateLadder: length must be 4 or 5, got ${length}`);
  if (!Number.isInteger(distance) || distance < 2 || distance > 8) {
    throw new RangeError(`generateLadder: distance must be 2 to 8, got ${distance}`);
  }
  const familiar = ladderGraph(dict, length, 'familiar');
  const full = ladderGraph(dict, length, 'full');
  const banks = ladderBanks(dict, length);
  const bankSet = new Set(banks);
  const stream = openStream(rng);
  if (banks.length === 0) throw new ForgeError('exhausted', 'generateLadder: no word has enough neighbours');

  const make = (near: LadderSearch, target: Word, steps: number, par: number): LadderPuzzle => ({
    gen: GEN_VERSION, start: near.start, target, par, commonPath: pathTo(familiar, near, target, steps),
  });

  let d = distance;
  for (let tries = 0; tries < LADDER_STARTS; tries++) {
    if (tries > 0 && tries % LADDER_STARTS_PER_DISTANCE === 0) d = Math.max(2, d - 1);
    const start = stream.pick(banks);
    const near = familiar.searchFrom(start);
    const minChanged = d >= 4 ? 3 : 2;
    const candidates = near.at(d)
      .filter((w) => bankSet.has(w) && lettersChanged(start, w) >= minChanged && !sharesStem(start, w));
    if (candidates.length === 0) continue;
    const far = full.searchFrom(start);
    for (const target of stream.shuffle(candidates)) {
      const par = far.get(target)!;
      if (par < Math.max(2, d - 1)) continue; // an obscure shortcut would make par feel unfair
      const ladder = make(near, target, d, par);
      return d === distance ? ladder : { ...ladder, relaxed: true };
    }
  }
  for (const start of stream.shuffle([...banks])) {
    const near = familiar.searchFrom(start);
    const target = near.at(2).find((w) => bankSet.has(w) && lettersChanged(start, w) === 2);
    if (target) return { ...make(near, target, 2, 2), relaxed: true };
  }
  throw new ForgeError('exhausted', 'generateLadder: no two words are two steps apart');
}

/** Can this authored ladder be crossed, and how well? The two ends may be any words, even vouched ones. */
export function checkLadder(dict: Dictionary, start: Word, target: Word): LadderCheck {
  const no = (reason: 'length-mismatch' | 'same-word' | 'not-connected'): LadderCheck =>
    ({ solvable: false, par: null, reason });
  if (start.length !== target.length) return no('length-mismatch');
  if (start === target) return no('same-word');
  if (!WORD.test(start) || !WORD.test(target)) return no('not-connected');
  const full = ladderGraph(dict, start.length, 'full');
  const search = full.searchFrom(start);
  const par = distanceTo(full, search, start, target);
  if (par === null) return no('not-connected');
  return { solvable: true, par, path: pathTo(full, search, target, par) };
}

/** Steps to the target from every word that can reach it (`target` itself is 0). Compute once, then reuse. */
export function ladderDistances(dict: Dictionary, target: Word): ReadonlyMap<Word, number> {
  return ladderGraph(dict, target.length, 'full').searchFrom(target).toMap();
}

/** The word a distance map was measured from. It is always the first entry of a map this kit made. */
function targetOf(distances: ReadonlyMap<Word, number>): Word | null {
  for (const [word, d] of distances) if (d === 0) return word;
  return null;
}

/** Works for vouched and denied rungs too, which have no entry of their own. */
function stepsLeft(dict: Dictionary, distances: ReadonlyMap<Word, number>, word: Word): number | null {
  const known = distances.get(word);
  if (known !== undefined) return known;
  const target = targetOf(distances);
  if (target === null || target.length !== word.length) return null;
  return distanceTo(ladderGraph(dict, word.length, 'full'), distances, target, word);
}

/** A good next rung: one step nearer the target, an everyday word when there is one. Null when there is none. */
export function ladderHint(dict: Dictionary, distances: ReadonlyMap<Word, number>, current: Word): Word | null {
  const left = stepsLeft(dict, distances, current);
  if (left === null || left === 0) return null;
  const target = targetOf(distances)!;
  if (left === 1) return target;
  const nearer = ladderGraph(dict, current.length, 'full').neighbours(current)
    .filter((w) => distances.get(w) === left - 1);
  return nearer.find((w) => dict.isCommon(w)) ?? nearer.find((w) => isExpected(dict, w))
    ?? nearer.find((w) => isShowable(dict, w)) ?? nearer[0] ?? null;
}

/** Did that step help? `lost` when either word cannot reach the target at all. */
export function ladderWarmth(
  dict: Dictionary, distances: ReadonlyMap<Word, number>, from: Word, to: Word,
): LadderWarmth {
  const before = stepsLeft(dict, distances, from);
  const after = stepsLeft(dict, distances, to);
  if (before === null || after === null) return 'lost';
  return after < before ? 'warmer' : after > before ? 'colder' : 'same';
}
