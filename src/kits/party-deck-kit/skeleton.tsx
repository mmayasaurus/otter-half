// First-minutes skeleton so dependents compile. Each export moves to its real file as it is built;
// this file is deleted when the last one has moved.
import type { JSX } from 'react';
import type {
  BottleSlot, Card, Comfort, CustomCard, DealContext, DealFilter, Dealt, Deck, DeckDef, DeckHandle, LintIssue,
  LintOpts, MemberId, Need, PickOpts, RaftFacts, Tonight, AvoidableNeed, PackDef, Wildcard,
} from './types';
import { defineDeck } from './defineDeck';

export class DeckLoadError extends Error {}

const none: ReadonlySet<string> = new Set<string>();

export function useDeck<P>(_deck: Deck<P>): DeckHandle<P> {
  return {
    status: 'loading', retry() {}, total: 0, seen: 0, progress: 0, cycle: 1,
    deal: async () => [], resolve: async () => [], remaining: () => 0, available: () => 0,
    skip: async () => {}, heart: async () => {}, saveForLater: async () => {}, retire: async () => {},
    flag() {}, hearts: { mine: none, ours: none }, saved: none, justCompletedCycle: false,
  };
}
export function useResolved<P>(_deck: Deck<P>, _ids: readonly string[]):
  { status: 'loading' | 'ready' | 'error'; cards: Dealt<P>[] } {
  return { status: 'loading', cards: [] };
}
export function needsMet(_i: { tonight: Tonight | null; facts: RaftFacts; raftAgeDays: number;
  have?: Need[]; avoided: ReadonlySet<AvoidableNeed> }): Set<Need> { return new Set(); }
export function packActive<P>(_pack: PackDef<P>, _ctx: DealContext): boolean { return false; }
export function eligible<P>(_card: Card<P>, _filter: DealFilter | undefined, _ctx: DealContext): boolean {
  return false;
}
export function orderForCycle(ids: string[], _seed: string, _cycle: number, _guard: string[]): string[] {
  return ids.slice();
}
export function pickDeal<P>(_pool: Card<P>[], _seen: ReadonlySet<string>, _order: string[], _n: number,
  _spacing: DeckDef<P>['spacing'], _lastDealt: Card<P>[], _opts?: PickOpts): Card<P>[] { return []; }
export function lintDeck<P>(_cards: Card<P>[], _opts?: LintOpts<P>): LintIssue[] { return []; }
export function useComfort(): Comfort {
  return { myFences: new Set(), setFence: async () => {}, myAvoids: new Set(), setAvoid: async () => {},
    mySwitches: { warm: false, hot: false }, setSwitch: async () => {}, heatCap: 1 };
}
export function useTonight(): { tonight: Tonight; isSet: boolean;
  set(patch: Partial<Omit<Tonight, 'setAt'>>): Promise<void>; clear(): Promise<void> } {
  return { tonight: { setting: 'apart', setAt: 0 }, isSet: false, set: async () => {}, clear: async () => {} };
}
export function useRaftFacts(): { facts: RaftFacts; set(patch: Partial<RaftFacts>): Promise<void> } {
  return { facts: { home: false, history: false }, set: async () => {} };
}
export function usePackToggles(_deck: Deck<unknown>): {
  on: ReadonlySet<string>; toggle(packId: string, on: boolean): Promise<void> } {
  return { on: none, toggle: async () => {} };
}
export function useDeckTotals(): { decksCompleted: number; ours: number; bottlesWritten: number;
  bottlesForMe: number } {
  return { decksCompleted: 0, ours: 0, bottlesWritten: 0, bottlesForMe: 0 };
}
export function useCustomCards(_deckId: string): {
  mine: CustomCard[]; partnerWaiting: number; shared: CustomCard[];
  add(text: string, opts?: { sealed?: boolean; extra?: Record<string, string>;
    tags?: CustomCard['tags'] }): Promise<void>;
  update(id: string, text: string, extra?: Record<string, string>): Promise<void>;
  remove(id: string): Promise<void>;
} {
  return { mine: [], partnerWaiting: 0, shared: [], add: async () => {}, update: async () => {},
    remove: async () => {} };
}
export const BOTTLE_SLOTS: BottleSlot[] = [];
export function bottleSlot(deckId: string): BottleSlot | undefined {
  return BOTTLE_SLOTS.find((s) => s.deckId === deckId);
}
export const wildcardDeck: Deck<Wildcard> = defineDeck<Wildcard>({
  id: 'party-deck-kit.wildcards', title: 'Wildcards', ceremony: false,
  packs: [{ id: 'core', title: 'Wildcards', blurb: 'Small actions between cards.', kind: 'core', maxHeat: 1,
    count: 120, load: async () => [] }],
});
export const surfacingDeck: Deck<{ text: string }> = defineDeck<{ text: string }>({
  id: 'party-deck-kit.surfacing', title: 'Surfacing', ceremony: false,
  packs: [{ id: 'core', title: 'Surfacing', blurb: 'Gentle last cards.', kind: 'core', maxHeat: 1,
    count: 60, load: async () => [] }],
});
export function CardMenu(_p: { deck: Deck<unknown>; cardId: string; authorId?: MemberId;
  onRetired?: () => void }): JSX.Element { return <span />; }
export function ComfortPanel(): JSX.Element { return <div />; }
export function PackShelf(_p: { deck: Deck<unknown> }): JSX.Element { return <div />; }
export function DeckProgress(_p: { deck: Deck<unknown>; compact?: boolean }): JSX.Element { return <div />; }
export function BottleEditor(_p: { slot: BottleSlot; editId?: string; onSaved?: () => void }): JSX.Element {
  return <div />;
}
export function DeckCompleteCeremony(_p: { deck: Deck<unknown>; onClose: () => void }): JSX.Element {
  return <div />;
}
