import type { Word } from '@/kits/word-kit';
import { WordRow } from './WordRow';

/** Up to here a word fits a 360 px phone in full-size tiles. Smaller ones are hard to read. */
const TILES_UP_TO = 8;

/** A word somebody has to judge: in pebbles while they stay readable, in plain large letters beyond that. */
export function SpelledWord({ word, size, start }: { word: Word; size: 'sm' | 'md'; /** hug the left edge */ start?: boolean }) {
  if (word.length > TILES_UP_TO) {
    return <span className="font-display text-2xl leading-tight font-semibold wrap-anywhere text-ink">{word}</span>;
  }
  const row = <WordRow length={Math.max(2, word.length)} letters={[...word]} size={size} />;
  return start ? <div style={{ width: `min(100%, ${word.length * 36}px)` }}>{row}</div> : row;
}
