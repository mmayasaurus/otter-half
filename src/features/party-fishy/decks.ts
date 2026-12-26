// The two decks: true facts with a word missing (nine files, loaded one by one) and the Tall Tails categories (spec 6).
import { defineDeck } from '@/kits/party-deck-kit';
import type { Deck, Dealt } from '@/kits/party-deck-kit';
import { CATEGORY_DECK_ID, FACT_DECK_ID } from './config';
import { CATEGORY_COUNT, FACT_COUNTS } from './content/counts';
import { FACT_CATEGORIES } from './logic/types';
import type { DraftCat, FactCard, FactCategory, FactSnap, FishyFact, TaleCategory } from './logic/types';

const FACT_PACKS: Record<FactCategory, { title: string; blurb: string; load: () => Promise<FactCard[]> }> = {
  animals: { title: 'Fur, feather, fin', blurb: 'What animals get up to when nobody is watching.', load: () => import('./content/facts.animals').then((m) => m.cards) },
  words: { title: 'Odd words', blurb: 'Where words come from, and a few we lost.', load: () => import('./content/facts.words').then((m) => m.cards) },
  land: { title: 'Dry land', blurb: 'Hills, borders and things people built.', load: () => import('./content/facts.land').then((m) => m.cards) },
  water: { title: 'Open water', blurb: 'Seas, tides and whatever lives below.', load: () => import('./content/facts.water').then((m) => m.cards) },
  plants: { title: 'Green things', blurb: 'Trees, fruit and very patient flowers.', load: () => import('./content/facts.plants').then((m) => m.cards) },
  names: { title: 'Called that', blurb: 'Groups, fears and jobs with peculiar names.', load: () => import('./content/facts.names').then((m) => m.cards) },
  sky: { title: 'Up there', blurb: 'Planets, weather and light.', load: () => import('./content/facts.sky').then((m) => m.cards) },
  body: { title: 'Under the fur', blurb: 'The strange machine you live in.', load: () => import('./content/facts.body').then((m) => m.cards) },
  food: { title: 'Snacks', blurb: 'What is on the plate, and why.', load: () => import('./content/facts.food').then((m) => m.cards) },
};

export const factDeck: Deck<FishyFact> = defineDeck<FishyFact>({
  id: FACT_DECK_ID,
  title: 'Fishy Facts',
  packs: FACT_CATEGORIES.map((id) => ({ id, kind: 'core' as const, maxHeat: 0, count: FACT_COUNTS[id], ...FACT_PACKS[id] })),
  spacing: { noRepeatCategory: true },
});

export const categoryDeck: Deck<TaleCategory> = defineDeck<TaleCategory>({
  id: CATEGORY_DECK_ID,
  title: 'Tall Tails',
  packs: [{
    id: 'tales', title: 'Tall Tails', blurb: 'Something to tell two truths and one fib about.', kind: 'core', maxHeat: 0, count: CATEGORY_COUNT,
    load: () => import('./content/categories').then((m) => m.cards),
  }],
  spacing: { noRepeatCategory: true },
});

/** The dealt facts, frozen the way they are stored in a round. */
export function toSnaps(dealt: readonly Dealt<FishyFact>[]): FactSnap[] {
  return dealt.flatMap((d): FactSnap[] => {
    if (d.source === 'wildcard' || d.source === 'resting') return [];
    const { text, answer, alts, decoys, payoff, style, kind, difficulty, category = '', topics } = d.card;
    return [{
      id: d.id, text, answer, decoys, payoff, style, kind, difficulty, category,
      ...(alts?.length ? { alts } : {}), ...(topics?.length ? { topics } : {}),
    }];
  });
}

export function toCats(dealt: readonly Dealt<TaleCategory>[]): DraftCat[] {
  return dealt.flatMap((d): DraftCat[] => (d.source === 'wildcard' || d.source === 'resting' ? []
    : [{ id: d.id, text: d.card.text, nudge: d.card.nudge, ...(d.card.topics?.length ? { topics: d.card.topics } : {}) }]));
}
