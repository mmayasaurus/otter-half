// The two decks (spec section 6). Each pack is its own chunk and loads when it is first needed.
import { defineDeck } from '@/kits/party-deck-kit';
import type { Deck, PackDef } from '@/kits/party-deck-kit';
import { BOTTLE_MAX, NEVER_DECK_ID, WHICH_DECK_ID } from './config';
import { bottleToNever, bottleToWhich } from './logic/bottle';
import type { DeckKey, NeverStatement, WhichPrompt } from './logic/types';

const pack = <P>(id: string, title: string, blurb: string, count: number, load: PackDef<P>['load']): PackDef<P> =>
  ({ id, title, blurb, kind: 'core', maxHeat: 1, count, load });

export const whichDeck: Deck<WhichPrompt> = defineDeck<WhichPrompt>({
  id: WHICH_DECK_ID,
  title: 'Which Otter?',
  packs: [
    pack('everyday', 'Everyday', 'Habits, snacks, sofas and small domestic theatre.', 100, () => import('./content/which.everyday').then((m) => m.cards)),
    pack('mischief', 'Mischief', 'Tiny crimes, big confidence, harmless chaos.', 80, () => import('./content/which.mischief').then((m) => m.cards)),
    pack('whatif', 'What if', 'Heists, hauntings, desert islands and sudden fame.', 70, () => import('./content/which.whatif').then((m) => m.cards)),
  ],
  custom: { maxLen: BOTTLE_MAX, fromCustom: bottleToWhich },
  spacing: { noRepeatCategory: true },
});

export const neverDeck: Deck<NeverStatement> = defineDeck<NeverStatement>({
  id: NEVER_DECK_ID,
  title: 'Never Have I Otter',
  packs: [
    pack('small', 'Small confessions', 'Private habits everyone half-recognises.', 110, () => import('./content/never.small').then((m) => m.cards)),
    pack('out', 'Out in the world', 'Trains, strangers, weather and minor bravery.', 80, () => import('./content/never.out').then((m) => m.cards)),
    pack('wayback', 'Way back', 'School corridors, first jobs, old obsessions.', 60, () => import('./content/never.wayback').then((m) => m.cards)),
  ],
  custom: { maxLen: BOTTLE_MAX, fromCustom: bottleToNever },
  spacing: { noRepeatCategory: true },
});

export const DECKS: Record<DeckKey, Deck<unknown>> = { which: whichDeck as Deck<unknown>, never: neverDeck as Deck<unknown> };

export function packTitle(deck: DeckKey, packId: string | undefined): string | undefined {
  return DECKS[deck].def.packs.find((p) => p.id === packId)?.title;
}
