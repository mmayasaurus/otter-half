// The surfacing deck for the kit's components, which do not care what a card carries.
import { surfacingDeck } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';

export const surfacingAnyDeck = surfacingDeck as unknown as Deck<unknown>;
