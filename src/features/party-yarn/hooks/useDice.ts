// Stored die ids back into something to look at. A die that may no longer be shown turns into the wild one (spec 4.2).
import { useMemo } from 'react';
import { useResolved } from '@/kits/party-deck-kit';
import { DIE_COUNT, diceDeck, twistDeck } from '../deck';
import { cardId } from '../content/row';
import type { DieGlyph } from '../content/row';
import { FALLBACK_TWIST } from '../content/lines';
import type { YarnConfig } from '../logic/types';

export interface Die { id: string; label: string; glyph: DieGlyph | 'wild' }
export const wildDie = (id: string): Die => ({ id, label: 'anything', glyph: 'wild' });

const ALL_IDS = Array.from({ length: DIE_COUNT }, (_, i) => cardId('yd', i + 1));

/** `find` is undefined for a die that is still loading. */
export function useDice(ids: readonly string[]): { ready: boolean; find: (id: string) => Die | undefined; labelOf: (id: string) => string | undefined } {
  const { status, cards } = useResolved(diceDeck, ids);
  return useMemo(() => {
    const dice = new Map(cards.map((c, i) => {
      const id = ids[i] ?? c.id;
      return [id, c.source === 'resting' || c.source === 'wildcard' ? wildDie(id) : { id, label: c.card.label, glyph: c.card.glyph }];
    }));
    const find = (id: string): Die | undefined => dice.get(id) ?? (status === 'loading' ? undefined : wildDie(id));
    return { ready: status !== 'loading', find, labelOf: (id) => { const d = dice.get(id); return d && d.glyph !== 'wild' ? d.label : undefined; } };
  }, [status, cards, ids]);
}

/** The dice nobody has fenced off, for a new yarn. */
export function useAllowedDice(): { ready: boolean; ids: string[] } {
  const { status, cards } = useResolved(diceDeck, ALL_IDS);
  return useMemo(() => ({ ready: status !== 'loading', ids: cards.filter((c) => c.source !== 'resting').map((c) => c.id) }), [status, cards]);
}

/** The snapshot in the yarn, unless the card behind it has been put to rest since. */
export function useTwistText(twist: YarnConfig['twist']): string {
  const known = twist.id !== FALLBACK_TWIST.id;
  const ids = useMemo(() => (known ? [twist.id] : []), [known, twist.id]);
  const { cards } = useResolved(twistDeck, ids);
  return cards[0]?.source === 'resting' ? FALLBACK_TWIST.text : twist.text;
}
