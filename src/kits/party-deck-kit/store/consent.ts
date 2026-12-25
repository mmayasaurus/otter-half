// The Warm and Hot switches. THE ONLY FILE THAT CALLS useMutualOptIn. It hands on my own switch and whether the
// tier is in play, and never looks at the partner's half.
import { useMemo } from 'react';
import { useMutualOptIn } from '@/core/services';
import { DEFAULT_HEAT_CAP } from '../constants';
import type { Heat } from '../types';

export function heatCapOf(warmActive: boolean, hotActive: boolean): Heat {
  return warmActive ? (hotActive ? 3 : 2) : DEFAULT_HEAT_CAP;
}

export interface Consent {
  mine: { warm: boolean; hot: boolean };
  heatCap: Heat;
  loading: boolean;
  set(tier: 'warm' | 'hot', on: boolean): Promise<void>;
}

export function useConsent(): Consent {
  const { mine: warmMine, active: warmActive, set: setWarm, loading: warmLoading } = useMutualOptIn('party-deck-kit.warm');
  const { mine: hotMine, active: hotActive, set: setHot, loading: hotLoading } = useMutualOptIn('party-deck-kit.hot');
  return useMemo(() => ({
    mine: { warm: warmMine, hot: hotMine },
    heatCap: heatCapOf(warmActive, hotActive),
    loading: warmLoading || hotLoading,
    async set(tier, on) {
      if (tier === 'warm') {
        await setWarm(on);
        if (!on && hotMine) await setHot(false);
      } else if (!on || warmMine) {
        await setHot(on);
      }
    },
  }), [warmMine, warmActive, setWarm, warmLoading, hotMine, hotActive, setHot, hotLoading]);
}
