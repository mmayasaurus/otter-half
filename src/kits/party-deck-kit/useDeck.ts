import { useEffect, useMemo } from 'react';
import type { DeckEngine, DeckView } from './engine';
import { useEngine, useRuntime, type Runtime } from './runtime';
import { addFlag } from './store/flags';
import { DeckLoadError } from './store/packStore';
import type { DealFilter, Deck, DeckHandle } from './types';

const NO_IDS: ReadonlySet<string> = new Set<string>();
const WAITING: DeckView = { status: 'loading', total: 0, seen: 0, progress: 0, cycle: 1,
  hearts: { mine: NO_IDS, ours: NO_IDS }, saved: NO_IDS, justCompletedCycle: false };

type Actions<P> = Pick<DeckHandle<P>, 'retry' | 'deal' | 'resolve' | 'skip' | 'heart' | 'saveForLater' | 'retire' | 'flag'>;

function actionsOf<P>(engine: DeckEngine<P> | null, now: () => number): Actions<P> {
  const need = (): DeckEngine<P> => {
    if (!engine) throw new DeckLoadError('Cards need a signed-in member');
    return engine;
  };
  return {
    retry: () => engine?.retry(),
    deal: async (n, filter) => need().deal(n, filter),
    resolve: async (ids) => need().resolve(ids),
    skip: async (id, opts) => need().skip(id, opts),
    heart: async (id, on) => need().heart(id, on),
    saveForLater: async (id, on) => need().saveForLater(id, on),
    retire: async (id) => need().retire(id),
    flag: (cardId, why) => {
      const e = need();
      void addFlag({ deckId: e.ownerOf(cardId), cardId, rev: e.revOf(cardId), why, at: now() });
    },
  };
}

/** The deck for the signed-in couple: status, progress, marks, and everything one can do with a card. */
export function useDeck<P>(deck: Deck<P>): DeckHandle<P> { return useDeckAndEngine(useRuntime(), deck).handle; }

/** The same plus the engine behind it, for the kit's own components. */
export function useDeckAndEngine<P>(rt: Runtime, deck: Deck<P>): { handle: DeckHandle<P>; engine: DeckEngine<P> | null } {
  const { engine, inputs, inputsReady, version } = useEngine(rt, deck);
  useEffect(() => { if (inputsReady) engine?.ensure(inputs); }, [engine, inputs, inputsReady, version]);

  const actions = useMemo(() => actionsOf(engine, rt.now), [engine, rt.now]);
  const view = useMemo(() => {
    const v = engine ? engine.view(inputs) : WAITING;
    return inputsReady || v.status === 'error' ? v : { ...v, status: 'loading' as const };
    // `version` stands for everything the engine reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, inputs, inputsReady, version]);

  return useMemo(() => ({ engine, handle: {
    ...view, ...actions,
    remaining: (filter?: DealFilter) => (engine && view.status === 'ready' ? engine.remaining(filter) : 0),
    available: (filter?: DealFilter) => (engine && view.status === 'ready' ? engine.available(filter) : 0),
  } }), [view, actions, engine]);
}
