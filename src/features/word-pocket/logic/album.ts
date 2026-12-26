// Filters, sort orders, groups, dots and the count bar of the Finds tab (spec 4.3, 4.6, 4.7).
import { FIND_MILESTONES } from '@/kits/word-kit';
import type { MemberId, Word } from '@/kits/word-kit';
import type { AlbumWord, PocketWord } from './pocket';

export const SORTS = ['newest', 'alpha', 'length', 'finder'] as const;
export type Sort = (typeof SORTS)[number];
export type Filter = { by: 'all' } | { by: 'starred' } | { by: 'blank' } | { by: 'letter'; letter: string };

export const asSort = (raw: unknown): Sort => SORTS.find((sort) => sort === raw) ?? 'newest';

export interface Group {
  key: string;
  heading: string;
  words: AlbumWord[];
}

/** Whose names the headings use, and how a moment reads as a month. */
export interface GroupContext {
  meId: MemberId;
  partner: { id: MemberId; name: string } | null;
  monthOf(at: number): string;
}

export function filterAlbum(album: readonly AlbumWord[], filter: Filter): AlbumWord[] {
  switch (filter.by) {
    case 'all':
      return [...album];
    case 'starred':
      return album.filter((item) => item.stars.mine || item.stars.theirs);
    case 'blank':
      return album.filter((item) => item.current === null);
    case 'letter':
      return album.filter((item) => item.word[0] === filter.letter);
  }
}

const byWord = (a: AlbumWord, b: AlbumWord): number => (a.word < b.word ? -1 : a.word > b.word ? 1 : 0);
const byNewest = (a: AlbumWord, b: AlbumWord): number => b.find.foundAt - a.find.foundAt || byWord(a, b);

/** 0 mine, 1 my partner's, 2 found by somebody who is no longer here. */
const finderRank = (item: AlbumWord, ctx: Pick<GroupContext, 'meId' | 'partner'>): number =>
  item.find.foundBy === ctx.meId ? 0 : ctx.partner && item.find.foundBy === ctx.partner.id ? 1 : 2;

export function sortAlbum(album: readonly AlbumWord[], sort: Sort, ctx: Pick<GroupContext, 'meId' | 'partner'>): AlbumWord[] {
  const compare: Record<Sort, (a: AlbumWord, b: AlbumWord) => number> = {
    newest: byNewest,
    alpha: byWord,
    length: (a, b) => b.word.length - a.word.length || byWord(a, b),
    finder: (a, b) => finderRank(a, ctx) - finderRank(b, ctx) || byNewest(a, b),
  };
  return [...album].sort(compare[sort]);
}

function headingOf(item: AlbumWord, sort: Sort, ctx: GroupContext): string {
  switch (sort) {
    case 'newest':
      return ctx.monthOf(item.find.foundAt);
    case 'alpha':
      return item.word[0]!.toUpperCase();
    case 'length':
      return `${item.word.length} letters`;
    case 'finder':
      return ['Found by you', `Found by ${ctx.partner?.name ?? ''}`, 'Found on this Raft'][finderRank(item, ctx)]!;
  }
}

/** Neighbours with the same heading, in the order given. */
export function groupAlbum(sorted: readonly AlbumWord[], sort: Sort, ctx: GroupContext): Group[] {
  const groups: Group[] = [];
  for (const item of sorted) {
    const heading = headingOf(item, sort, ctx);
    const last = groups.at(-1);
    if (last?.heading === heading) last.words.push(item);
    else groups.push({ key: `${groups.length}-${heading}`, heading, words: [item] });
  }
  return groups;
}

/** The next word without a meaning after `word` in this order, wrapping round; null when there is no other. */
export function nextBlank(sorted: readonly AlbumWord[], word: Word): Word | null {
  const at = sorted.findIndex((item) => item.word === word);
  const round = [...sorted.slice(at + 1), ...sorted.slice(0, Math.max(at, 0))];
  return round.find((item) => item.current === null && item.word !== word)?.word ?? null;
}

/** Whether my partner found this word or wrote its line since my last visit. `base` 0: a first visit, nothing is new. */
export function isNew(item: PocketWord, base: number, partnerId: MemberId | null): boolean {
  if (base <= 0 || !partnerId) return false;
  const wrote = [item.current, item.earlier].some((line) => line?.by === partnerId && line.at > base);
  return wrote || (item.find?.foundBy === partnerId && item.find.foundAt > base);
}

export interface Progress {
  /** The threshold ahead; null after the last one. */
  next: number | null;
  toGo: number;
  /** 0 to 1 between the threshold behind and the one ahead. */
  fraction: number;
  /** The highest threshold passed, or 0. */
  reached: number;
}

export function milestoneProgress(count: number, thresholds: readonly number[] = FIND_MILESTONES): Progress {
  const reached = Math.max(0, ...thresholds.filter((n) => n <= count));
  const next = thresholds.find((n) => n > count) ?? null;
  if (next === null) return { next, toGo: 0, fraction: 1, reached };
  return { next, toGo: next - count, fraction: (count - reached) / (next - reached), reached };
}
