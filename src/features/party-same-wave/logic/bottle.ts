// Bottles: a line your partner wrote, turned into a card (spec 6.6). Pure.
import type { Card, CustomCard } from '@/kits/party-deck-kit';
import { END_MAX } from '../config';
import type { Ends } from './types';

const OPPOSITE = 'The opposite of that';
const SPLIT = / ↔ | <-> | \/ | \| | vs /i;
const cut = (s: string): string => Array.from(s.trim()).slice(0, END_MAX).join('').trim();

export function bottleEnds(c: Pick<CustomCard, 'text' | 'extra'>): Ends {
  const left = c.extra?.left?.trim();
  const right = c.extra?.right?.trim();
  if (left && right) return { left: cut(left), right: cut(right) };
  if (right && c.text.trim()) return { left: cut(c.text), right: cut(right) };
  const m = SPLIT.exec(c.text);
  const a = m ? c.text.slice(0, m.index).trim() : '';
  const b = m ? c.text.slice(m.index + m[0].length).trim() : '';
  return a && b ? { left: cut(a), right: cut(b) } : { left: cut(c.text), right: OPPOSITE };
}

export function bottleToPair(c: CustomCard): Card<Ends> {
  return { id: c.id, depth: 1, heat: 0, category: 'us', ...bottleEnds(c) };
}
