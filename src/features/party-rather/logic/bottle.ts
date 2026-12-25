// Bottles: a partner's own dilemma, turned into a card (spec 6.4). Pure.
import type { Card, CustomCard } from '@/kits/party-deck-kit';
import type { Dilemma } from './types';

export const SOMETHING_ELSE = 'Something else entirely';

export function splitText(text: string): { a: string; b: string } {
  const m = / \/ | \| | or /i.exec(text);
  const a = m ? text.slice(0, m.index).trim() : '';
  const b = m ? text.slice(m.index + m[0].length).trim() : '';
  return a && b ? { a, b } : { a: text.trim(), b: SOMETHING_ELSE };
}

export function bottleHalves(c: Pick<CustomCard, 'text' | 'extra'>): { a: string; b: string } {
  const a = c.extra?.a?.trim();
  const b = c.extra?.b?.trim();
  if (a && b) return { a, b };
  if (b && c.text.trim()) return { a: c.text.trim(), b };
  return splitText(c.text);
}

export function bottleToCard(c: CustomCard): Card<Dilemma> {
  return { id: c.id, depth: 2, heat: 0, category: 'us', ...bottleHalves(c) };
}
