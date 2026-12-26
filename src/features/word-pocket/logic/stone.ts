// Today's stone: one word a day, the same on both phones whatever arrives or is written meanwhile (spec 4.4).
import { hashSeed } from '@/kits/word-kit';
import type { AlbumWord } from './pocket';

export function stoneOf<T extends Pick<AlbumWord, 'word' | 'find' | 'firstAt'>>(album: readonly T[], dayKey: string, dayStart: number): T | null {
  const pool = album.filter((item) => item.find.foundAt < dayStart);
  if (pool.length === 0) {
    return album.reduce<T | null>((first, item) => {
      if (!first) return item;
      const sooner = item.find.foundAt - first.find.foundAt || (item.word < first.word ? -1 : 1);
      return sooner < 0 ? item : first;
    }, null);
  }
  // A word that got its first meaning today stays a candidate until tomorrow: the stone never changes under a thumb.
  const blank = pool.filter((item) => item.firstAt === null || item.firstAt >= dayStart);
  let best: T | null = null;
  let most = -1;
  for (const item of blank.length > 0 ? blank : pool) {
    const weight = hashSeed('word-pocket', 'stone', dayKey, item.word);
    if (weight > most || (weight === most && best && item.word < best.word)) {
      best = item;
      most = weight;
    }
  }
  return best;
}
