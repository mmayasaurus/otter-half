// The rules the shipped deck has to keep (spec 6.1). Run by a unit test over content/dates.ts.
import { DECK_CATEGORIES, DEFAULT_FILTERS, type DateCard, type Length, type Place } from '../types';
import { fits } from './jar';

/** The spec's numbers are written for 24 cards in every category. */
const FULL = 24;
const TOLERANCE = 10;

/** Everything that is wrong with a deck; an empty list means it is fine. */
export function validateDeck(cards: readonly DateCard[], perCategory: number): string[] {
  const wrong: string[] = [];
  const scale = perCategory / FULL;
  const count = (test: (c: DateCard) => boolean): number => cards.filter(test).length;
  const atLeast = (what: string, n: number, need: number): void => {
    if (n < Math.floor(need * scale)) wrong.push(`${what}: ${n}, needs at least ${Math.floor(need * scale)}`);
  };
  const atMost = (what: string, n: number, most: number): void => {
    if (n > Math.ceil(most * scale)) wrong.push(`${what}: ${n}, at most ${Math.ceil(most * scale)}`);
  };
  const about = (what: string, n: number, target: number): void => {
    if (Math.abs(n - target * scale) > TOLERANCE) wrong.push(`${what}: ${n}, should be about ${Math.round(target * scale)}`);
  };

  const seen = new Set<string>();
  const titles = new Set<string>();
  cards.forEach((c, i) => {
    const expected = `d${String(i + 1).padStart(3, '0')}`;
    if (seen.has(c.id)) wrong.push(`${c.id}: id used twice`);
    else if (c.id !== expected) wrong.push(`${c.id}: out of order, expected ${expected}`);
    seen.add(c.id);
    if (titles.has(c.title.toLowerCase())) wrong.push(`${c.id}: title used twice`);
    titles.add(c.title.toLowerCase());
    if (!c.title || c.title.length > 36) wrong.push(`${c.id}: title is ${c.title.length} long`);
    c.how.forEach((line, n) => {
      if (!line || line.length > 88) wrong.push(`${c.id}: how line ${n + 1} is ${line.length} long`);
    });
    if (c.twist !== undefined && (!c.twist || c.twist.length > 88)) wrong.push(`${c.id}: twist is ${c.twist.length} long`);
    if (!c.emoji) wrong.push(`${c.id}: no emoji`);
    if (!c.apart && !c.sameRoom) wrong.push(`${c.id}: works neither apart nor together`);
    if (c.access && c.cost === 'splurge') wrong.push(`${c.id}: open to all, but a splurge`);
  });

  for (const cat of DECK_CATEGORIES) {
    const n = count((c) => c.cat === cat);
    if (n !== perCategory) wrong.push(`${cat}: ${n} cards, needs exactly ${perCategory}`);
  }
  atLeast('home', count((c) => c.place === 'home'), 110);
  atLeast('out', count((c) => c.place === 'out'), 100);
  atLeast('free', count((c) => c.cost === 'free'), 120);
  atLeast('low cost', count((c) => c.cost === 'low'), 80);
  atMost('splurge', count((c) => c.cost === 'splurge'), 40);
  about('short', count((c) => c.len === 'short'), 70);
  about('evening', count((c) => c.len === 'evening'), 120);
  about('day', count((c) => c.len === 'day'), 50);
  about('low energy', count((c) => c.energy === 'low'), 90);
  about('medium energy', count((c) => c.energy === 'medium'), 100);
  about('high energy', count((c) => c.energy === 'high'), 50);
  atLeast('works from afar', count((c) => c.apart), 60);
  atMost('apart only', count((c) => !c.sameRoom), 12);
  atLeast('open to all', count((c) => c.access), 150);
  atLeast('with a twist', count((c) => c.twist !== undefined), 160);

  for (const len of ['short', 'evening', 'day'] satisfies Length[]) {
    for (const place of ['home', 'out'] satisfies Place[]) {
      for (const apart of [false, true]) {
        const n = count((c) => c.retired !== true && fits(c, { ...DEFAULT_FILTERS, len, place, apart, cost: 'free', energy: 'low' }));
        if (n < 3) wrong.push(`jar coverage ${len}/${place}/${apart ? 'apart' : 'together'}: ${n} cards, needs 3`);
      }
    }
  }
  return wrong;
}
