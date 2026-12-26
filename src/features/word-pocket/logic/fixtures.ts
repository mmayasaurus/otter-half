// Shorthand for this folder's unit tests. Not imported by the app.
import type { Doc } from '@/core/sdk';
import type { DeepFind, LexiconEntry } from '@/kits/word-kit';
import { NOTES, albumOf, buildPocket } from './pocket';
import type { AlbumWord, PocketNote, PocketWord } from './pocket';

export const ME = 'm-sam';
export const YOU = 'm-robin';

export const find = (word: string, foundAt = 1, foundBy = ME, foundIn = 'word-tidepool'): DeepFind => ({ word, foundAt, foundBy, foundIn });

export const vouched = (word: string, more: Partial<LexiconEntry> = {}): LexiconEntry => ({
  word, status: 'vouched', askedBy: ME, askedIn: 'word-kelp-code', askedAt: 1, decidedBy: YOU, decidedAt: 2, asks: 1, ...more,
});

export const note = (word: string, data: Partial<PocketNote>, pending = false): Doc<PocketNote> => ({
  coll: NOTES, id: word, data: { word, ...data }, rev: 1, createdAt: 1, createdBy: ME, updatedAt: 1, updatedBy: ME,
  private: false, locked: false, pending,
});

export const pocketOf = (finds: DeepFind[], notes: Doc<PocketNote>[] = [], entries: LexiconEntry[] = []): Map<string, PocketWord> =>
  buildPocket(finds, entries, notes, ME, YOU);

export const albumFrom = (finds: DeepFind[], notes: Doc<PocketNote>[] = []): AlbumWord[] => albumOf(pocketOf(finds, notes));

/** `n` words that share nothing but their first letter. */
export const manyWords = (n: number, prefix = 'b'): string[] =>
  Array.from({ length: n }, (_, i) => `${prefix}${[...String(i)].map((d) => 'aeioumnrst'[Number(d)]).join('')}`);
