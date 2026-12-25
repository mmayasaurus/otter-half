// One stored card id back into something to show, whichever of the two decks it came from.
import { useMemo } from 'react';
import { useResolved, type Dealt, type Deck, type Depth, type Need } from '@/kits/party-deck-kit';
import { daresDeck, sharesDeck, type DareApart } from '../decks';
import type { Kind } from '../game';

/** What a face can show; the payloads of both decks fit it. */
export interface Face { text: string; depth: Depth; followUps?: string[]; needs?: Need[]; alt?: string; props?: string; apart?: DareApart }
export type Shown = { is: 'loading' } | { is: 'error' } | { is: 'resting' } | { is: 'card'; card: Face; id: string };

export const deckOf = (kind: Kind): Deck<unknown> => (kind === 'share' ? sharesDeck : daresDeck) as Deck<unknown>;

const NONE: string[] = [];
const shownOf = (d: Dealt<{ text: string }> | undefined): Shown => (
  !d ? { is: 'loading' } : d.source === 'resting' || d.source === 'wildcard' ? { is: 'resting' } : { is: 'card', card: d.card, id: d.id });

/** Many cards at once, by id. */
export function useFaces(turns: readonly { kind: Kind; cardId: string }[]): (cardId: string) => Shown {
  const ids = (kind: Kind) => turns.filter((t) => t.kind === kind).map((t) => t.cardId);
  const shareIds = ids('share');
  const dareIds = ids('dare');
  const shares = useResolved(sharesDeck, shareIds.length ? shareIds : NONE);
  const dares = useResolved(daresDeck, dareIds.length ? dareIds : NONE);
  return useMemo(() => {
    const found = new Map<string, Shown>();
    for (const [set, wanted] of [[shares, shareIds], [dares, dareIds]] as const) {
      wanted.forEach((id, i) => found.set(id, set.status === 'ready' ? shownOf(set.cards[i]) : { is: set.status }));
    }
    return (id) => found.get(id) ?? { is: 'loading' };
    // The two joined lists say everything about the id arrays, which are new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shares, dares, shareIds.join(' '), dareIds.join(' ')]);
}
