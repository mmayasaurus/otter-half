// Odd facts (spec 4.11) and the alphabet shelf (4.12).
import { hashSeed } from '@/kits/word-kit';
import type { MemberId, Word } from '@/kits/word-kit';
import { albumOf } from './pocket';
import type { AlbumWord, PocketWord } from './pocket';

export const LETTERS = [...'abcdefghijklmnopqrstuvwxyz'];
export const FACTS_A_DAY = 3;

type CountFact = 'spiky' | 'both-days' | 'doubles' | 'both-lines' | 'twin-stars' | 'noises' | 'house-words';
export type Fact =
  | { id: 'first-letter'; letter: string; n: number }
  | { id: 'best-beach'; moduleId: string; n: number }
  | { id: 'first-find'; word: Word; by: MemberId }
  | { id: 'big-day'; at: number; n: number }
  | { id: 'no-vowels'; word: Word }
  | { id: CountFact; n: number };
export type FactId = Fact['id'];

function tally(items: readonly AlbumWord[], keyOf: (item: AlbumWord) => string): Map<string, AlbumWord[]> {
  const groups = new Map<string, AlbumWord[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/** The largest group; of equals, the first in key order. */
function largest(groups: Map<string, AlbumWord[]>): [string, AlbumWord[]] | null {
  return [...groups].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0] ?? null;
}

/** Every fact whose threshold is met. `dayOf` is the local day of a moment on this phone. */
export function eligibleFacts(pocket: ReadonlyMap<Word, PocketWord>, dayOf: (at: number) => string): Fact[] {
  const album = albumOf(pocket).sort((a, b) => a.find.foundAt - b.find.foundAt || (a.word < b.word ? -1 : 1));
  const facts: Fact[] = [];
  const count = (id: CountFact, n: number, needs: number): void => {
    if (n >= needs) facts.push({ id, n });
  };
  const all = [...pocket.values()];

  const first = album[0];
  if (first && album.length >= 10) {
    const [letter, words] = largest(tally(album, (item) => item.word[0]!))!;
    facts.push({ id: 'first-letter', letter, n: words.length });
    facts.push({ id: 'first-find', word: first.word, by: first.find.foundBy });
  }
  count('spiky', album.filter((item) => /[jqxz]/.test(item.word)).length, 3);

  const beach = largest(tally(album, (item) => item.find.foundIn));
  if (beach && beach[1].length >= 5) facts.push({ id: 'best-beach', moduleId: beach[0], n: beach[1].length });

  const days = tally(album, (item) => dayOf(item.find.foundAt));
  const big = largest(days);
  if (big && big[1].length >= 3) facts.push({ id: 'big-day', at: big[1][0]!.find.foundAt, n: big[1].length });
  count('both-days', [...days.values()].filter((words) => new Set(words.map((item) => item.find.foundBy)).size > 1).length, 3);

  const bare = album.find((item) => !/[aeiou]/.test(item.word));
  if (bare) facts.push({ id: 'no-vowels', word: bare.word });
  count('doubles', album.filter((item) => /(.)\1/.test(item.word)).length, 5);
  count('both-lines', all.filter((item) => item.earlier !== null).length, 3);
  count('twin-stars', all.filter((item) => item.stars.mine && item.stars.theirs).length, 3);
  count('noises', all.filter((item) => item.current?.kind === 'noise').length, 3);
  count('house-words', all.filter((item) => item.vouched !== null).length, 3);
  return facts;
}

/** Three facts for the day, the same three on both phones. */
export function factsOfDay(facts: readonly Fact[], dayKey: string): Fact[] {
  const weight = (fact: Fact): number => hashSeed('word-pocket', 'fact', dayKey, fact.id);
  return [...facts].sort((a, b) => weight(b) - weight(a) || (a.id < b.id ? -1 : 1)).slice(0, FACTS_A_DAY);
}

export interface Shelf {
  niches: { letter: string; n: number }[];
  lit: number;
  missing: string[];
}

export function shelfOf(finds: readonly { word: Word }[]): Shelf {
  const counts = new Map<string, number>();
  for (const { word } of finds) counts.set(word[0]!, (counts.get(word[0]!) ?? 0) + 1);
  const niches = LETTERS.map((letter) => ({ letter, n: counts.get(letter) ?? 0 }));
  const missing = niches.filter(({ n }) => n === 0).map(({ letter }) => letter);
  return { niches, lit: LETTERS.length - missing.length, missing };
}
