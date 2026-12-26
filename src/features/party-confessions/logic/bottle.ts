// Bottles: whatever somebody types, the card reads like any other (spec 6.4). Pure.
import type { Card, CustomCard } from '@/kits/party-deck-kit';
import { BOTTLE_MAX } from '../config';
import type { DeckKey, NeverStatement, WhichPrompt } from './types';

const STEMS: Record<DeckKey, RegExp> = {
  which: /^(?:which of us (?:would|is most likely to)|most likely to|who would)(?![\p{L}\p{N}])/iu,
  never: /^(?:never have i (?:otter|ever)|i have never|i['’]ve never)(?![\p{L}\p{N}])/iu,
};
const LEAD = /^(?:\s|…|\.{3})+/u;

export function cleanBottleText(raw: string, deck: DeckKey): string {
  let s = raw.replace(/\s+/gu, ' ').trim().replace(LEAD, '');
  s = s.replace(STEMS[deck], '').replace(LEAD, '').replace(/[\s?.!…]+$/u, '');
  const [first = '', second = ''] = Array.from(s);
  const isI = /^I(?![\p{L}\p{N}])/u.test(s);
  if (!isI && !(second !== second.toLowerCase())) s = first.toLowerCase() + s.slice(first.length);
  return Array.from(s).slice(0, BOTTLE_MAX).join('').trimEnd();
}

const toCard = (c: CustomCard, deck: DeckKey): Card<{ text: string }> => ({
  id: c.id, text: cleanBottleText(c.text, deck) || c.text, depth: 2, heat: 0, category: 'odd',
});
export const bottleToWhich = (c: CustomCard): Card<WhichPrompt> => toCard(c, 'which');
export const bottleToNever = (c: CustomCard): Card<NeverStatement> => toCard(c, 'never');
