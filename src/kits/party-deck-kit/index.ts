// Deck Kit: public exports only (spec section 3). Nothing else in this folder is public.
// Reference with examples: ./README.md

// 3.1 tags and cards
export type { Depth, Heat, Mood, Setting, Topic, Need, AvoidableNeed, CardTags, Card } from './types';
export { DEPTH_NAMES, HEAT_NAMES, TOPIC_LABELS, MOOD_LABELS, tideName } from './constants';

// 3.2 packs and decks
export type { PackDef, DeckDef, Deck } from './types';
export { defineDeck } from './defineDeck';

// 3.3 dealing
export type { DealFilter, Dealt, DeckHandle } from './types';
export { DeckLoadError, useDeck, useResolved } from './skeleton';

// 3.4 pure logic
export type { DealContext, LintIssue } from './types';
export { needsMet, packActive, eligible, orderForCycle, pickDeal, lintDeck } from './skeleton';
export { hash32 } from './hash';

// 3.5 comfort, Tonight, packs
export type { Comfort, Tonight, RaftFacts } from './types';
export { useComfort, useTonight, useRaftFacts, usePackToggles, useDeckTotals } from './skeleton';

// 3.6 bottles (custom cards)
export type { CustomCard, BottleSlot } from './types';
export { useCustomCards, BOTTLE_SLOTS, bottleSlot } from './skeleton';

// 3.7 shared packs
export type { Wildcard } from './types';
export { wildcardDeck, surfacingDeck } from './skeleton';

// 3.8 connected components
export { CardMenu, ComfortPanel, PackShelf, DeckProgress, BottleEditor, DeckCompleteCeremony } from './skeleton';
