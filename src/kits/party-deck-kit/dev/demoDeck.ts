// The deck of the demo page: made up for it, and never part of the app.
import { bottleSlot, defineDeck, type Card as DeckCard, type Depth, type Topic } from '../index';

export type Talk = { text: string };
const THINGS = ['window seat', 'late train', 'first snow', 'corner shop', 'lost umbrella', 'packed lunch', 'long queue', 'loud neighbour',
  'missed bus', 'borrowed jumper'];
const ASKS = ['Tell the story of a {}.', 'What would a {} say about you?', 'Plan an evening around a {}.', 'Rename the {}.', 'When did a {} last surprise you?'];
const TOPICS: (Topic | null)[] = ['money', null, 'work', 'money', null, 'money', 'family'];
const talk = (prefix: string, n: number, extra: Partial<DeckCard<Talk>> = {}): DeckCard<Talk>[] => Array.from({ length: n }, (_, i) => {
  const topic = TOPICS[i % TOPICS.length];
  return { id: `${prefix}-${String(i + 1).padStart(4, '0')}`, depth: ((i % 4) + 1) as Depth, heat: 0, category: ASKS[i % 5].slice(0, 4),
    text: ASKS[i % 5].replace('{}', THINGS[Math.floor(i / 5) % 10]), ...(topic ? { topics: [topic] } : {}), ...extra };
});

export const demoDeck = defineDeck<Talk>({
  id: 'party-deep-dive.cards', title: 'Demo Dive',
  packs: [
    { id: 'core', title: 'The main deck', blurb: 'Fifty cards at every depth.', kind: 'core', maxHeat: 1, count: 50, load: async () => talk('dm', 50) },
    { id: 'cozy', title: 'Cozy Season', blurb: 'Blankets, soup and slow evenings.', kind: 'theme', maxHeat: 1, optIn: true, count: 20, load: async () => talk('cz', 20) },
    { id: 'bond', title: 'Deeper Water', blurb: 'For when you know each other’s tides.', kind: 'bond', maxHeat: 1, count: 24, unlock: { bondLevel: 5 }, load: async () => talk('bo', 24) },
    { id: 'days', title: 'A Hundred Days', blurb: 'Looking back from a little way out.', kind: 'bond', maxHeat: 1, count: 12, unlock: { raftAgeDays: 100 }, load: async () => talk('hd', 12) },
    { id: 'warm', title: 'Warm Currents', blurb: 'Closer conversations.', kind: 'warm', maxHeat: 2, count: 16,
      load: async () => talk('wm', 16, { heat: 2, topics: ['intimacy'], category: 'warm' }) },
  ],
  custom: { fromCustom: (c) => ({ id: c.id, depth: 2, heat: 0, text: c.text }) },
  spacing: { wildcardEvery: [6, 8] },
});
export const slot = bottleSlot(demoDeck.def.id)!;
