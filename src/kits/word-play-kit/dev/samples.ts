// Fixed boards for the demo page. All words are ordinary dictionary words.
import { hashSeed } from '@/kits/word-kit';
import { linePath } from '../trace';

/** 5×5 with a "qu" stone: tide, tides, slide, kelp, raft, quilt, shore … */
export const POOL = ['t', 'i', 'd', 'e', 's', 'a', 'l', 's', 'r', 'k', 'f', 'o', 'h', 'e', 'l', 'r', 'n', 'i', 'qu', 'p', 'e', 'd', 't', 'a', 's'];

const SIZE = 10;
/** [word, start cell, end cell] */
const PLACED: readonly (readonly [string, number, number])[] = [
  ['otter', 0, 44],
  ['pebble', 20, 70],
  ['driftwood', 91, 99],
  ['lagoon', 9, 59],
  ['ripple', 87, 82],
  ['cove', 48, 15],
  ['brine', 65, 69],
];

export const HIDDEN = PLACED.map(([word]) => word);

export const SEARCH: string[] = (() => {
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => String.fromCharCode(97 + (hashSeed('demo-search', String(i)) % 26)));
  for (const [word, from, to] of PLACED) {
    const line = linePath(SIZE, from, to);
    if (!line || line.length !== word.length) throw new Error(`demo board: ${word} does not fit`);
    line.forEach((cell, i) => {
      cells[cell] = word[i];
    });
  }
  return cells;
})();
