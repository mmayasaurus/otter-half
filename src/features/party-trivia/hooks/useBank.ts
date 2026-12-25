// The question bank as the screens see it: four decks behind one draw(), and the category switches.
import { useCallback, useMemo, useRef } from 'react';
import { useDeck, usePackToggles, type DeckHandle } from '@/kits/party-deck-kit';
import { MIN_CATEGORIES } from '../config';
import { CATEGORY_IDS } from '../content';
import type { CategoryId, TriviaItem } from '../content/types';
import { EASY, HARD, MEDIUM, NUMBERS, packId, type Tier } from '../decks';
import { drawItem, type DrawDeck, type DrawReq } from '../logic/draw';
import { toStep } from '../logic/step';
import type { StepItem } from '../logic/types';

export interface Bank {
  status: 'loading' | 'ready' | 'error';
  retry(): void;
  /** The only caller of deal(). Rejects with NoQuestions. */
  draw(req: DrawReq): Promise<StepItem>;
  /** Switched-on categories that still hold an unseen question of this difficulty. */
  fresh(tier: Tier): CategoryId[];
  enabled: CategoryId[];
  /** False when that would leave too few categories in play. */
  toggle(cat: CategoryId, on: boolean): boolean;
  /** Regular questions met in the current tides, and how many there are. */
  met: { seen: number; total: number };
  cycles: { d1: number; d2: number; d3: number };
}

function asDrawDeck(read: () => DeckHandle<TriviaItem>): DrawDeck {
  const filter = (categories?: CategoryId[]) => (categories ? { categories } : undefined);
  return {
    remaining: (categories) => read().remaining(filter(categories)),
    deal: async (categories) => {
      const [dealt] = await read().deal(1, filter(categories));
      return dealt && dealt.source !== 'wildcard' && dealt.source !== 'resting' ? dealt.card : null;
    },
  };
}

export function useBank(): Bank {
  const d1 = useDeck(EASY);
  const d2 = useDeck(MEDIUM);
  const d3 = useDeck(HARD);
  const n = useDeck(NUMBERS);
  const t1 = usePackToggles(EASY);
  const t2 = usePackToggles(MEDIUM);
  const t3 = usePackToggles(HARD);

  const enabled = useMemo(() => CATEGORY_IDS.filter((c) => t2.on.has(packId(c, 2))), [t2.on]);
  // Deals run long after the render that started them, so they read the newest handles.
  const latest = useRef({ 1: d1, 2: d2, 3: d3, n, enabled });
  latest.current = { 1: d1, 2: d2, 3: d3, n, enabled };
  const decks = useMemo<Record<Tier, DrawDeck>>(() => ({
    1: asDrawDeck(() => latest.current[1]), 2: asDrawDeck(() => latest.current[2]),
    3: asDrawDeck(() => latest.current[3]), n: asDrawDeck(() => latest.current.n),
  }), []);

  const draw = useCallback(async ({ seed, ...req }: DrawReq): Promise<StepItem> =>
    toStep(await drawItem(decks, latest.current.enabled, req), seed), [decks]);
  const fresh = useCallback((tier: Tier): CategoryId[] =>
    latest.current.enabled.filter((c) => decks[tier].remaining([c]) > 0), [decks]);
  const retry = useCallback(() => {
    for (const tier of [1, 2, 3, 'n'] as const) if (latest.current[tier].status === 'error') latest.current[tier].retry();
  }, []);
  const toggle = (cat: CategoryId, on: boolean): boolean => {
    if (!on && enabled.length <= MIN_CATEGORIES) return false;
    void Promise.all([t1.toggle(packId(cat, 1), on), t2.toggle(packId(cat, 2), on), t3.toggle(packId(cat, 3), on)]);
    return true;
  };

  const all = [d1, d2, d3, n];
  const status = all.some((d) => d.status === 'error') ? 'error' : all.every((d) => d.status === 'ready') ? 'ready' : 'loading';
  return {
    status, retry, draw, fresh, enabled, toggle,
    met: { seen: d1.seen + d2.seen + d3.seen, total: d1.total + d2.total + d3.total },
    cycles: { d1: d1.cycle, d2: d2.cycle, d3: d3.cycle },
  };
}
