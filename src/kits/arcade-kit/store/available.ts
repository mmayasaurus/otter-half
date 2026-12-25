// The catalog filtered by the platform feature registry, so unbuilt games never appear.
import { useMemo } from 'react';
import { getFeature, useFeatures } from '@/core/registry';
import { ARCADE_GAMES } from '../catalog';
import type { ArcadeGameMeta } from '../types';

/** Installed = the feature's manifest is registered and it is not hidden. */
export function isInstalled(gameId: string): boolean {
  const feature = getFeature(gameId);
  return !!feature && feature.status !== 'hidden';
}

/** Sync; empty until the registry has loaded (the app shell loads it before any feature renders). */
export function availableGames(): ArcadeGameMeta[] {
  return ARCADE_GAMES.filter((g) => isInstalled(g.id));
}

export function useAvailableGames(): { games: ArcadeGameMeta[]; loading: boolean } {
  const { features, loading } = useFeatures();
  return useMemo(() => {
    const ids = new Set(features.filter((f) => f.status !== 'hidden').map((f) => f.id));
    return { games: ARCADE_GAMES.filter((g) => ids.has(g.id)), loading };
  }, [features, loading]);
}
