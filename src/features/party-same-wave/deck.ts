// The two decks (spec 6): lines in three packs, and the seed words of Echo. Every pack loads when it is first needed.
import { defineDeck } from '@/kits/party-deck-kit';
import type { Deck, PackDef } from '@/kits/party-deck-kit';
import { PAIRS_ID, SEEDS_ID } from './config';
import { bottleToPair } from './logic/bottle';
import type { Ends, SeedWord } from './logic/types';

const pack = (id: string, title: string, blurb: string, count: number, load: PackDef<Ends>['load']): PackDef<Ends> =>
  ({ id, title, blurb, kind: 'core', maxHeat: 1, count, load });

export const pairDeck: Deck<Ends> = defineDeck<Ends>({
  id: PAIRS_ID,
  title: 'Lines',
  packs: [
    pack('everyday', 'Everyday', 'Food, chores, weather and small habits.', 60, () => import('./content/pairs.everyday').then((m) => m.cards)),
    pack('takes', 'Hot-ish Takes', 'Opinions nobody asked for. Now somebody has.', 50, () => import('./content/pairs.takes').then((m) => m.cards)),
    pack('us', 'Between Us', 'The two of you, as a unit.', 40, () => import('./content/pairs.us').then((m) => m.cards)),
  ],
  custom: { maxLen: 70, fromCustom: bottleToPair },
  spacing: { noRepeatCategory: true },
});

export const seedDeck: Deck<SeedWord> = defineDeck<SeedWord>({
  id: SEEDS_ID,
  title: 'Seeds',
  packs: [{
    id: 'core', title: 'Seeds', blurb: 'One word each. The rest is up to you two.', kind: 'core', maxHeat: 0, count: 300,
    load: () => import('./content/seeds').then((m) => m.cards),
  }],
  spacing: { noRepeatCategory: true },
});

const TITLES = new Map(pairDeck.def.packs.map((p) => [p.id, p.title]));
export const packTitle = (id: string | undefined): string => (id ? TITLES.get(id) : undefined) ?? 'A bottle';

const PREFIXES: Record<string, string> = { swe: 'everyday', swt: 'takes', swu: 'us' };
/** The pack a bundled line comes from, read off its id. */
export const packOf = (cardId: string): string | undefined => PREFIXES[cardId.slice(0, 3)];
