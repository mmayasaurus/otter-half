import { useMemo } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { formatScore, pairBand } from '@/kits/arcade-kit';
import { ceremonyFor } from '../logic/ceremony';
import type { Ceremony } from '../logic/ceremony';
import { dipLine } from '../logic/lines';
import type { Dip } from './useDip';

export interface CeremonyView extends Ceremony {
  /** The kind line, names filled in. */
  line: string;
  /** Plain figures on a split day, where one unit would be wrong for one of the two. */
  format(score: number): string;
}

/** What the day's reveal shows, once there is something of mine to show. */
export function useCeremony(dip: Dip, kind: 'pair' | 'solo' | undefined): CeremonyView | undefined {
  const me = useMe();
  const partner = usePartner();
  const { view, spec, variant, gameTitle, format } = dip;
  return useMemo(() => {
    if (!kind || !view?.mine) return undefined;
    const ceremony = ceremonyFor(kind, {
      mine: view.mine, theirs: view.theirs, better: spec.better, par: variant?.par,
      rating: view.pairScore === undefined ? undefined : { score: view.pairScore, band: pairBand(view.pairScore) },
      mixedRules: view.mixedRules, split: view.split,
    });
    const theirName = partner?.name ?? 'your partner';
    // Lines both phones read name the couple in one fixed order; the late lines are about whoever dipped second.
    const late = ceremony.lineSet === 'late' || ceremony.lineSet === 'late-me';
    const meFirst = late || !partner || me.joinedAt < partner.joinedAt
      || (me.joinedAt === partner.joinedAt && me.id < partner.id);
    const names = meFirst ? { me: me.name, partner: theirName } : { me: theirName, partner: me.name };
    return {
      ...ceremony, format: ceremony.split ? (score) => formatScore({ unit: 'points', better: 'higher' }, score) : format,
      line: dipLine(ceremony.lineSet, view.raftDay, { ...names, game: gameTitle }),
    };
  }, [kind, view, spec.better, variant, gameTitle, format, me, partner]);
}
