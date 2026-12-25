// The light check on Raft key day: two words of the key are blanked, four chips to choose from.
import { shuffled } from './text';

export interface KeyCheck { blanks: number[]; chips: string[] }

export function keyCheck(words: readonly string[], seed: string): KeyCheck {
  const blanks = shuffled(words.map((_, i) => i), `${seed}:blanks`).slice(0, 2).sort((a, b) => a - b);
  const right = [...new Set(blanks.map((i) => words[i]))];
  const others = shuffled([...new Set(words)].filter((w) => !right.includes(w)), `${seed}:others`).slice(0, 4 - right.length);
  return { blanks, chips: shuffled([...right, ...others], `${seed}:chips`) };
}
