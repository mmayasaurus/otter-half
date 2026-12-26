import { useMemo } from 'react';
import { link } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import type { DuoAction } from '@/kits/word-duo-kit';
import { ID } from '../config';
import { lobbyCards, playPath, resultPath } from '../logic/views';
import { useRounds, useRuns } from './useRounds';

/** While a round is sealed: a Solo run, then whatever else in here could do with me. The kit adds the rest. */
export function useMeanwhile(roundId: string): DuoAction[] {
  const me = useMe();
  const partner = usePartner();
  const { rows } = useRounds();
  const { runs } = useRuns();
  return useMemo(() => {
    const actions: DuoAction[] = [{ label: 'Solo run', hint: 'Rack after rack, three floats', icon: '🛟', href: link(ID, '/solo') }];
    const card = lobbyCards({ me: me.id, partner: partner?.id ?? null, rounds: rows.filter((r) => r.id !== roundId), runs }).forYou[0];
    if (card) {
      const { id, data } = card.row;
      const label = { playing: `Back to ${data.name}`, reveal: `The haul is in: ${data.name}`, ghost: `Race a ghost: ${data.name}`, untangle: 'Untangle ten knots', fresh: `Play ${data.name}` }[card.kind];
      actions.push({ label, icon: '🪣', href: link(ID, card.kind === 'reveal' ? resultPath(id, data) : playPath(id, data)) });
    }
    return actions;
  }, [me.id, partner?.id, rows, runs, roundId]);
}
