// One line per card: the last digits of its id, the text and one or two moods. Ids are permanent and never reused.
import type { Card, Heat, Mood, Topic } from '@/kits/party-deck-kit';
import type { Genre } from '../logic/types';

export interface OpenerPayload { text: string; genre: Genre }
export interface TwistPayload { text: string }
/** Stroke-only path data on a 24 × 24 grid, or the name of a lucide-react icon. */
export type DieGlyph = { d: string[] } | { lucide: string };
export interface DiePayload { label: string; glyph: DieGlyph }

export const cardId = (prefix: string, n: number): string => `${prefix}-${String(n).padStart(4, '0')}`;

export type OpenerRow = [n: number, text: string, moods: Mood[], extra?: { heat?: Heat; topics?: Topic[] }];
export const openers = (genre: Genre, rows: OpenerRow[]): Card<OpenerPayload>[] => rows.map(([n, text, mood, extra]) => ({
  id: cardId('yo', n), text, genre, depth: 1, heat: 0, category: genre, mood, minutes: 10, ...extra,
}));
