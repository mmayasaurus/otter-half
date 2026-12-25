// Which games the two can open today: the catalog, filtered by what is really installed (spec 4.14).
import { useMemo } from 'react';
import { PARTY_CATALOG } from './catalog-data';
import { FLAGS } from './config';
import { getPorts } from './ports';
import type { InstalledFeature } from './ports';
import type { PartyGame } from './types';

export function availableGames(features: readonly InstalledFeature[], onePhone = FLAGS.onePhone): PartyGame[] {
  const byId = new Map(features.filter((f) => f.status !== 'hidden').map((f) => [f.id, f]));
  return PARTY_CATALOG.filter((g) => byId.has(g.id)).map((g) => ({
    ...g,
    glyph: byId.get(g.id)?.icon || g.glyph,
    paces: onePhone ? [...g.paces] : g.paces.filter((p) => p !== 'one-phone'),
  }));
}

export function useAvailableGames(): PartyGame[] {
  const { features } = getPorts().hooks.useInstalled();
  return useMemo(() => availableGames(features), [features]);
}
