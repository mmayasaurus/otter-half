import { useEffect, useMemo } from 'react';
import { useEngine, useRuntime } from './runtime';
import type { Dealt, Deck } from './types';

/** Live version of resolve() for screens. `cards` has the length and order of `ids` once status is 'ready', and
 *  is empty before that. */
export function useResolved<P>(deck: Deck<P>, ids: readonly string[]):
  { status: 'loading' | 'ready' | 'error'; cards: Dealt<P>[] } {
  const { engine, inputs, inputsReady, version } = useEngine(useRuntime(), deck);
  // Callers may pass a fresh array on every render.
  const key = ids.join(' ');
  const list = useMemo(() => (key === '' ? [] : key.split(' ')), [key]);
  useEffect(() => {
    if (inputsReady) engine?.ensureResolvable(list, inputs);
  }, [engine, list, inputs, inputsReady, version]);
  return useMemo(() => {
    const status = engine && inputsReady ? engine.resolvable(list, inputs) : 'loading';
    return { status, cards: engine && status === 'ready' ? engine.resolveNow(list, inputs) : [] };
    // `version` stands for everything the engine reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, list, inputs, inputsReady, version]);
}
