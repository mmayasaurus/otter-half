// The dilemma deck: four packs that are also the four tones (spec 6). Each pack loads on its own when first needed.
import { defineDeck } from '@/kits/party-deck-kit';
import type { Deck, PackDef } from '@/kits/party-deck-kit';
import { DECK_ID } from './config';
import { bottleToCard } from './logic/bottle';
import type { Dilemma, Tone } from './logic/types';

const pack = (id: Tone, title: string, blurb: string, count: number, load: PackDef<Dilemma>['load']): PackDef<Dilemma> =>
  ({ id, title, blurb, kind: 'core', maxHeat: 1, count, load });

export const dilemmaDeck: Deck<Dilemma> = defineDeck<Dilemma>({
  id: DECK_ID,
  title: 'Dilemmas',
  packs: [
    pack('silly', 'Silly', 'Ridiculous problems, taken very seriously.', 90, () => import('./content/dilemmas.silly').then((m) => m.cards)),
    pack('cozy', 'Cozy', 'Blankets, kitchens and slow mornings.', 75, () => import('./content/dilemmas.cozy').then((m) => m.cards)),
    pack('thorny', 'Thorny', 'The ones you have to think about.', 60, () => import('./content/dilemmas.thorny').then((m) => m.cards)),
    pack('whatif', 'What if', 'Impossible offers, real preferences.', 75, () => import('./content/dilemmas.whatif').then((m) => m.cards)),
  ],
  custom: { maxLen: 140, rate: 8, fromCustom: bottleToCard },
});
