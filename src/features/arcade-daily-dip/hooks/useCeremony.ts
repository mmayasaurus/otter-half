import { useMemo } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { pairBand } from '@/kits/arcade-kit';
import { ceremonyFor } from '../logic/ceremony';
import type { Ceremony } from '../logic/ceremony';
import { dipLine } from '../logic/lines';
import { parBandFor } from '../logic/pairScore';
import type { Dip } from './useDip';

export interface CeremonyView extends Ceremony {
  /** The kind line, names filled in. */
  line: string;
}

/** What the day's reveal shows, once there is something of mine to show. */
export function useCeremony(dip: Dip, kind: 'pair' | 'solo' | undefined): CeremonyView | undefined {
  const me = useMe();
  const partner = usePartner();
  const { view, spec, gameTitle } = dip;
  return useMemo(() => {
    if (!kind || !view?.mine) return undefined;
    const ceremony = ceremonyFor(kind, {
      raftDay: view.raftDay, mine: view.mine, theirs: view.theirs, better: spec.better,
      par: parBandFor(view.gameId, view.variantId),
      kitScore: view.pairScore, kitBand: view.pairScore === undefined ? undefined : pairBand(view.pairScore),
      mixedRules: view.mixedRules, split: view.split, dayOf: (at) => day.key(at),
    });
    const theirName = partner?.name ?? 'your partner';
    // Lines both phones read name the couple in one fixed order; the late lines are about whoever caught up.
    const late = ceremony.lineSet === 'late' || ceremony.lineSet === 'late-me';
    const meFirst = late || !partner || me.joinedAt < partner.joinedAt
      || (me.joinedAt === partner.joinedAt && me.id < partner.id);
    const names = meFirst ? { me: me.name, partner: theirName } : { me: theirName, partner: me.name };
    return { ...ceremony, line: dipLine(ceremony.lineSet, view.raftDay, { ...names, game: gameTitle }) };
  }, [kind, view, spec.better, gameTitle, me, partner]);
}
