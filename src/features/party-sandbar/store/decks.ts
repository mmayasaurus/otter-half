// Which decks Comfort can show (spec 4.12). Deck-kit knows a deck once its game's code has been loaded, so the two
// shared decks are always here, a game's own decks appear after a visit, and every other game is listed under "More
// packs live inside their games".
import { useMemo } from 'react';
import { surfacingDeck, useKnownDecks, wildcardDeck, type Deck } from '@/kits/party-deck-kit';
import { useAvailableGames, type PartyGame } from '@/kits/party-play-kit';
import type { ModuleId } from '../model/types';

export interface KnownDeck { deck: Deck<unknown>; moduleId: ModuleId | null }

/** The shared decks, then decks of games that are here, by the game's place in the catalog and the deck's title. */
export function arrangeDecks<G extends { id: ModuleId; priority: number }>(shared: readonly Deck<unknown>[], registered: readonly Deck<unknown>[], games: readonly G[]): { known: KnownDeck[]; elsewhere: G[] } {
  const own = registered
    .filter((d) => !shared.some((s) => s.def.id === d.def.id))
    .map((deck) => ({ deck, moduleId: deck.def.id.split('.')[0]! }))
    .filter((d) => games.some((g) => g.id === d.moduleId))
    .sort((a, b) => priorityOf(a.moduleId) - priorityOf(b.moduleId) || a.deck.def.title.localeCompare(b.deck.def.title, 'en'));
  function priorityOf(id: ModuleId): number { return games.find((g) => g.id === id)?.priority ?? 99; }
  return {
    known: [...shared.map((deck) => ({ deck, moduleId: null })), ...own],
    elsewhere: games.filter((g) => !own.some((d) => d.moduleId === g.id)),
  };
}

const SHARED: readonly Deck<unknown>[] = [wildcardDeck as Deck<unknown>, surfacingDeck as Deck<unknown>];

export function useSandbarDecks(): { known: KnownDeck[]; elsewhere: PartyGame[] } {
  const games = useAvailableGames();
  const registered = useKnownDecks();
  return useMemo(() => arrangeDecks(SHARED, registered, games), [registered, games]);
}
