// Which of these cards rest right now: fenced or marked "not for us" by either partner (spec 4.6). The answer is
// the same on both phones and never says why.
import { useMemo } from 'react';
import { useResolved } from '@/kits/party-deck-kit';
import { wordDeck } from '../deck';

export function useResting(ids: readonly (string | undefined)[]): { loading: boolean; resting: ReadonlySet<string> } {
  const key = [...new Set(ids.filter((id): id is string => Boolean(id)))].sort().join(' ');
  const list = useMemo(() => (key ? key.split(' ') : []), [key]);
  const { status, cards } = useResolved(wordDeck, list);
  return useMemo(() => ({
    // on 'error' the round carries on: it brings its own answer
    loading: list.length > 0 && status === 'loading',
    resting: new Set(cards.flatMap((c, i) => (c.source === 'resting' && !c.stale ? [list[i]!] : []))),
  }), [status, cards, list]);
}
export const RESTING_LINE = 'That one drifted off. Plenty more in the sea.';
