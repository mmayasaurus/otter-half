import { TRACE_SCORE } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { answerPool } from './answers';
import { tangle } from './scramble';
import { byCode, openStream } from './stream';
import { isExpected, isShowable, isVowel } from './tiers';
import { RACK_BANDS, RACK_TRIES } from './tuning';
import type { RackPuzzle, RackSolution, Rng } from './types';
import { ForgeError, GEN_VERSION } from './version';

function lettersLookFair(word: Word): boolean {
  const counts = new Map<string, number>();
  let vowels = 0;
  for (const ch of word) {
    if (isVowel(ch)) vowels++;
    const n = (counts.get(ch) ?? 0) + 1;
    if (n >= 3) return false;
    counts.set(ch, n);
  }
  return vowels >= 2 && vowels <= word.length - 2;
}

/** The letters of one common word, in a display order that spells nothing. */
export function generateRack(
  dict: Dictionary, rng: Rng, opts: { length: 6 | 7; band?: readonly [number, number] },
): RackPuzzle {
  const { length } = opts;
  if (length !== 6 && length !== 7) throw new RangeError(`generateRack: length must be 6 or 7, got ${length}`);
  const [low, high] = opts.band ?? RACK_BANDS[length];
  const pool = answerPool(dict, length);
  const stream = openStream(rng);
  let best: { word: Word; miss: number; common: number; all: number } | null = null;

  for (let attempt = 0; attempt < RACK_TRIES; attempt++) {
    const word = stream.pick(pool);
    if (!lettersLookFair(word)) continue;
    const subs = dict.subWords(word, { min: 3, tier: 'all' });
    if (subs.some((w) => w.length >= 4 && dict.isDenied(w))) continue;
    const common = subs.filter((w) => w.length >= 4 && isExpected(dict, w)).length;
    const miss = Math.max(low - common, common - high, 0);
    if (!best || miss < best.miss) {
      best = { word, miss, common, all: subs.filter((w) => isShowable(dict, w)).length };
      if (miss === 0) break;
    }
  }
  if (!best) throw new ForgeError('exhausted', 'generateRack: no usable word in the pool');
  const rack: RackPuzzle = {
    gen: GEN_VERSION,
    letters: [...tangle(dict, best.word, stream)],
    stats: { common: best.common, all: best.all },
  };
  if (best.miss > 0) rack.relaxed = true;
  return rack;
}

/** Everything the rack can spell. Lists run longest first, then a-z. */
export function solveRack(dict: Dictionary, rack: RackPuzzle, minLength: number): RackSolution {
  const all = dict.subWords(rack.letters.join(''), { min: minLength, tier: 'all' })
    .filter((w) => isShowable(dict, w))
    .sort((a, b) => b.length - a.length || byCode(a, b));
  const common = all.filter((w) => w.length >= 4 && isExpected(dict, w));
  const score = (words: readonly Word[]) => words.reduce((sum, w) => sum + TRACE_SCORE(w.length), 0);
  return {
    all,
    common,
    fullLength: all.filter((w) => w.length === rack.letters.length),
    maxScore: score(all),
    maxCommonScore: score(common),
  };
}
