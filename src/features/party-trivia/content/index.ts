// The only door to the bank. Categories load one file at a time; the whole bank loads only for the Daily Six.
import type { CategoryId, Difficulty, TriviaItem } from './types';

/** Bump on every content change. */
export const BANK_REV = 2;

export interface Category {
  id: CategoryId; title: string; glyph: string; prefix: string;
  /** Live items by difficulty; content.test.ts keeps this honest. */
  counts: [number, number, number];
  load: () => Promise<{ default: TriviaItem[] }>;
}

export const CATEGORIES: Category[] = [
  { id: 'nature', title: 'Nature and animals', glyph: '🌿', prefix: 'tna', counts: [14, 22, 9], load: () => import('./nature') },
  { id: 'science', title: 'Science and space', glyph: '🔭', prefix: 'tsc', counts: [14, 22, 9], load: () => import('./science') },
  { id: 'geography', title: 'Around the world', glyph: '🧭', prefix: 'tge', counts: [14, 22, 9], load: () => import('./geography') },
  { id: 'food', title: 'Food and drink', glyph: '🍋', prefix: 'tfo', counts: [14, 22, 9], load: () => import('./food') },
  { id: 'words', title: 'Words and language', glyph: '🔤', prefix: 'two', counts: [14, 22, 9], load: () => import('./words') },
  { id: 'history', title: 'History', glyph: '🏺', prefix: 'thi', counts: [14, 22, 9], load: () => import('./history') },
  { id: 'art', title: 'Art and design', glyph: '🎨', prefix: 'tar', counts: [14, 22, 9], load: () => import('./art') },
  { id: 'music', title: 'Music', glyph: '🎵', prefix: 'tmu', counts: [14, 22, 9], load: () => import('./music') },
  { id: 'screen', title: 'Screen and stage', glyph: '🎭', prefix: 'tsn', counts: [14, 22, 9], load: () => import('./screen') },
  { id: 'games', title: 'Games and sports', glyph: '🎲', prefix: 'tga', counts: [14, 22, 9], load: () => import('./games') },
  { id: 'body', title: 'Body and mind', glyph: '🦴', prefix: 'tbo', counts: [14, 22, 9], load: () => import('./body') },
  { id: 'things', title: 'Everyday things', glyph: '🔧', prefix: 'tth', counts: [14, 22, 9], load: () => import('./things') },
];
export const NUMBERS_COUNT = 60;
export const loadNumbers = (): Promise<{ default: TriviaItem[] }> => import('./numbers');

const BY_ID = new Map(CATEGORIES.map((category) => [category.id, category]));
export const categoryOf = (id: CategoryId): Category => BY_ID.get(id)!;
export const CATEGORY_IDS: CategoryId[] = CATEGORIES.map((category) => category.id);

export const loadPack = async (id: CategoryId, d: Difficulty): Promise<TriviaItem[]> =>
  (await categoryOf(id).load()).default.filter((item) => item.difficulty === d);

let whole: Promise<TriviaItem[]> | null = null;
/** Every regular item: what the Daily Six chooses from. */
export function loadBank(): Promise<TriviaItem[]> {
  whole ??= Promise.all(CATEGORIES.map((category) => category.load()))
    .then((files) => files.flatMap((file) => file.default))
    .catch((error: unknown) => { whole = null; throw error; });
  return whole;
}
