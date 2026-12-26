// Addresses inside the Pocket (spec 3). Anything malformed is no address at all, and App replaces it by '/'.
import { matchPath } from '@/core/nav';
import type { Word } from '@/kits/word-kit';
import type { Filter } from './album';

export type Tab = 'finds' | 'vouches' | 'league' | 'today';
export type Route =
  | { at: 'finds'; filter: Filter }
  | { at: 'vouches'; proposing: boolean }
  | { at: 'league' }
  | { at: 'today' }
  | { at: 'word'; word: Word; editing: boolean };

export const TAB_PATH: Record<Tab, string> = { finds: '/', vouches: '/vouches', league: '/league', today: '/today' };

export const filterPath = (filter: Filter): string => (filter.by === 'all' ? '/' : filter.by === 'letter' ? `/letter/${filter.letter}` : `/${filter.by}`);
export const wordPath = (word: Word, editing = false): string => `/w/${word}${editing ? '/edit' : ''}`;

const WORD = /^[a-z]{2,15}$/;

export function routeOf(path: string): Route | null {
  const is = (pattern: string): boolean => matchPath(pattern, path) !== null;
  if (is('/')) return { at: 'finds', filter: { by: 'all' } };
  if (is('/starred')) return { at: 'finds', filter: { by: 'starred' } };
  if (is('/blank')) return { at: 'finds', filter: { by: 'blank' } };
  if (is('/vouches')) return { at: 'vouches', proposing: false };
  if (is('/vouches/new')) return { at: 'vouches', proposing: true };
  if (is('/league')) return { at: 'league' };
  if (is('/today')) return { at: 'today' };
  const letter = matchPath('/letter/:ch', path)?.ch;
  if (letter !== undefined) return /^[a-z]$/.test(letter) ? { at: 'finds', filter: { by: 'letter', letter } } : null;
  const edit = matchPath('/w/:word/edit', path)?.word;
  const word = edit ?? matchPath('/w/:word', path)?.word;
  return word !== undefined && WORD.test(word) ? { at: 'word', word, editing: edit !== undefined } : null;
}
