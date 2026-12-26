// Acceptance item 1: the public API is exactly the specified one, and the README's examples compile against it.
import { expect, it, vi } from 'vitest';
import * as kit from './index';
import {
  CardMenu, DeckCompleteCeremony, defineDeck, lintDeck, needsMet, packActive, eligible, orderForCycle, pickDeal, surfacingDeck,
  useComfort, useCustomCards, useDeck, usePackToggles, useRaftFacts, useResolved, useTonight,
  type Card, type CustomCard, type DealContext, type Dealt, type LintIssue,
} from './index';

vi.setConfig({ testTimeout: 60_000 });

it('exports exactly the documented names', () => {
  expect(Object.keys(kit).sort()).toEqual([
    'BOTTLE_SLOTS', 'BottleEditor', 'CardMenu', 'ComfortPanel', 'DEPTH_NAMES', 'DeckCompleteCeremony', 'DeckLoadError',
    'DeckProgress', 'HEAT_NAMES', 'MOOD_LABELS', 'PackShelf', 'TOPIC_LABELS', 'bottleSlot', 'defineDeck', 'eligible', 'hash32',
    'lintDeck', 'needsMet', 'orderForCycle', 'packActive', 'pickDeal', 'surfacingDeck', 'tideName', 'useComfort',
    'useCustomCards', 'useDeck', 'useDeckTotals', 'useKnownDecks', 'usePackToggles', 'useRaftFacts', 'useResolved', 'useTonight', 'wildcardDeck',
  ]);
});

// ---- the README's examples, as a feature would write them. Compiled by the type check.

type Talk = { text: string };
const CARDS: Card<Talk>[] = [
  { id: 'ex-0001', depth: 1, heat: 0, category: 'days', mood: ['cozy'], minutes: 3, text: 'What made today feel longer than it was?' },
  { id: 'ex-0002', depth: 2, heat: 0, category: 'home', mood: ['playful'], minutes: 3, text: 'Which drawer would you save from a flood?' },
];
const talkDeck = defineDeck<Talk>({
  id: 'party-example.cards', title: 'Example',
  packs: [{ id: 'core', title: 'The main deck', blurb: 'Two cards.', kind: 'core', maxHeat: 1, count: 2, load: async () => CARDS }],
  custom: { fromCustom: (c: CustomCard): Card<Talk> => ({ id: c.id, depth: 2, heat: 0, text: c.text }) },
  spacing: { wildcardEvery: [6, 8] },
});

export function useRounds(save: (ids: string[]) => Promise<void>) {
  const deck = useDeck(talkDeck);
  const surfacing = useDeck(surfacingDeck);
  const { heatCap, myFences, setFence } = useComfort();
  const { tonight, isSet, set } = useTonight();
  const { on, toggle } = usePackToggles(talkDeck);
  const { mine, partnerWaiting } = useCustomCards(talkDeck.def.id);
  const { facts } = useRaftFacts();
  return {
    start: async () => save((await deck.deal(5, { depth: [1, 3], minutesMax: 3 })).map((d) => d.id)),
    ours: () => deck.deal(8, { include: { ours: true } }),
    closer: async (): Promise<string | undefined> => {
      const [d] = await surfacing.deal(1);
      return d && d.source !== 'resting' && d.source !== 'wildcard' ? d.card.text : undefined;
    },
    passed: (id: string) => deck.skip(id),
    info: [heatCap, myFences.size, setFence, tonight.setting, isSet, set, on.size, toggle, mine.length, partnerWaiting, facts.home],
  };
}

export function Step({ id, next }: { id: string; next: () => void }) {
  const deck = useDeck(talkDeck);
  const { status, cards } = useResolved(talkDeck, [id]);
  const d: Dealt<Talk> | undefined = cards[0];
  if (status !== 'ready' || !d || d.source === 'resting') return null;
  if (d.source === 'wildcard') return <p>{d.card.text} {d.card.act}</p>;
  return (
    <div>
      {d.card.text}
      <CardMenu deck={talkDeck} cardId={d.id} authorId={d.authorId} onRetired={next} />
      {deck.justCompletedCycle && <DeckCompleteCeremony deck={talkDeck} onClose={next} />}
    </div>
  );
}

it("the README's pure examples give what they say", () => {
  const issues: LintIssue[] = lintDeck(CARDS, { maxHeat: 1, categories: ['days', 'home'], require: ['category', 'mood'] });
  expect(issues.filter((i) => i.level === 'error')).toEqual([]);
  const facts = { home: false, history: false };
  const ctx: DealContext = { tonight: null, fences: new Set(), heatCap: 1, bondLevel: 1, raftAgeDays: 0, packsOn: new Set(['core']),
    needsMet: needsMet({ tonight: null, facts, raftAgeDays: 0, avoided: new Set() }), retiredIds: new Set() };
  expect(packActive(talkDeck.def.packs[0], ctx)).toBe(true);
  expect(eligible(CARDS[0], { depth: [1, 1] }, ctx)).toBe(true);
  expect(eligible(CARDS[1], { depth: [1, 1] }, ctx)).toBe(false);
  const order = orderForCycle(CARDS.map((c) => c.id), 'raft:party-example.cards', 1, []);
  expect([...order].sort()).toEqual(['ex-0001', 'ex-0002']);
  expect(pickDeal(CARDS, new Set(['ex-0001']), order, 1, {}, []).map((c) => c.id)).toEqual(['ex-0002']);
});
