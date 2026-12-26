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
export { DeckLoadError } from './store/packStore';
export { useDeck } from './useDeck';
export { useResolved } from './useResolved';

// 3.4 pure logic
export type { DealContext, LintIssue } from './types';
export { needsMet, packActive, eligible } from './logic/eligible';
export { orderForCycle } from './logic/order';
export { pickDeal } from './logic/pick';
export { lintDeck } from './logic/lint';
export { hash32 } from './hash';

// 3.5 comfort, Tonight, packs
export type { Comfort, Tonight, RaftFacts } from './types';
export { useComfort } from './useComfort';
export { useTonight, useRaftFacts } from './useTonight';
export { usePackToggles } from './usePackToggles';
export { useDeckTotals } from './useDeckTotals';
export { useKnownDecks } from './useKnownDecks';

// 3.6 bottles (custom cards)
export type { CustomCard, BottleSlot } from './types';
export { useCustomCards } from './useCustomCards';
export { BOTTLE_SLOTS, bottleSlot } from './bottleSlots';

// 3.7 shared packs
export type { Wildcard } from './types';
export { wildcardDeck, surfacingDeck } from './packs';

// 3.8 connected components
export { CardMenu } from './ui/CardMenu';
export { ComfortPanel } from './ui/ComfortPanel';
export { PackShelf } from './ui/PackShelf';
export { DeckProgress } from './ui/DeckProgress';
export { BottleEditor } from './ui/BottleEditor';
export { DeckCompleteCeremony } from './ui/DeckCompleteCeremony';
