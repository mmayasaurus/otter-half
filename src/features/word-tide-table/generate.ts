// Makes one table (three puzzles) from a seed. Pure: same dictionary and seed, same table.
import { rng } from '@/core/gamekit';
import { sharesStem } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { ForgeError, generateLadder, pickAnswer, scramble } from '@/kits/word-puzzle-kit';
import { FALLBACK_LADDERS } from './content';
import { veil } from './rules';
import type { CodeLength, TidePayload } from './types';

/** Bump when the rules below change what a seed produces. */
export const TABLE_VERSION = 1;

const LADDER_TRIES = 40;
const DISTANCES = [3, 4, 4, 5] as const;
const TANGLE_PICKS = 30;
const SCRAMBLE_TRIES = 12;
const TANGLE_LENGTH = 7;

export interface GenerateOptions {
  /** The veil key: the day key, or 'practice-<n>'. */
  key: string;
  codeLength: CodeLength;
  /** Answers that turned up lately; only steers away from repeats. */
  avoid?: ReadonlySet<Word>;
  /** Replaceable in tests. */
  ladder?: typeof generateLadder;
}

type Next = () => number;

function makeStones(dict: Dictionary, next: Next, ladder: typeof generateLadder) {
  for (let i = 0; i < LADDER_TRIES; i++) {
    const distance = DISTANCES[Math.floor(next() * DISTANCES.length)]!;
    let made;
    try {
      made = ladder(dict, next, { length: 4, distance });
    } catch (error) {
      if (error instanceof ForgeError) break; // the word graph has nothing to offer: use an authored ladder
      throw error;
    }
    const path = made.commonPath[0] === made.start ? made.commonPath.slice(1) : made.commonPath;
    if (made.par < 3 || made.par > 5 || path.length > 6 || sharesStem(made.start, made.target)) continue;
    return { start: made.start, target: made.target, par: made.par, path };
  }
  const spare = FALLBACK_LADDERS[Math.floor(next() * FALLBACK_LADDERS.length)]!;
  return { start: spare.start, target: spare.target, par: spare.par, path: [...spare.path] };
}

function makeTangle(dict: Dictionary, next: Next, avoid: ReadonlySet<Word>) {
  const skip = new Set(avoid);
  let answer: Word | null = null;
  let spare: Word | null = null;
  for (let i = 0; i < TANGLE_PICKS && answer === null; i++) {
    const word = pickAnswer(dict, next, { length: TANGLE_LENGTH, avoid: skip });
    if (new Set(word).size >= 5) {
      spare = word;
      if (dict.anagrams(word, 'all').length === 1) answer = word;
    }
    skip.add(word);
  }
  answer ??= spare ?? pickAnswer(dict, next, { length: TANGLE_LENGTH, avoid });

  let letters = '';
  for (let i = 0; i < SCRAMBLE_TRIES; i++) {
    letters = scramble(dict, answer, next);
    const home = [...letters].filter((ch, at) => ch === answer[at]).length;
    if (home <= 1 && letters[0] !== answer[0]) break;
  }
  return { letters, answer, lockIndex: 2 + Math.floor(next() * 5) };
}

export function generateDay(dict: Dictionary, seed: number, opts: GenerateOptions): TidePayload {
  const { key, codeLength, avoid = new Set<Word>(), ladder = generateLadder } = opts;
  const root = rng(seed);
  // One stream per bite, so a change in one never reshuffles the others.
  const stream = (label: string): Next => {
    const r = root.fork(label);
    return () => r.next();
  };
  const stones = makeStones(dict, stream('stones'), ladder);
  const tangle = makeTangle(dict, stream('tangle'), avoid);
  const code = pickAnswer(dict, stream('code'), {
    length: codeLength,
    avoid: new Set([...avoid, stones.start, stones.target, ...stones.path]),
  });
  return {
    v: 1,
    code: { len: codeLength, veiled: veil(code, key) },
    tangle: { letters: tangle.letters, veiled: veil(tangle.answer, key), lockIndex: tangle.lockIndex },
    stones: { start: stones.start, target: stones.target, par: stones.par, veiledPath: veil(stones.path.join(','), key) },
  };
}
