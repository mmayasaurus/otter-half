// Shell slot `meta-recap.sources`: what the Tide Report may suggest for the week ahead. Draws nothing.
import { useEffect } from 'react';
import { addDays, weekdayName } from '../calendar/dates';
import { PATHS } from '../content/paths';
import type { Snap } from '../core';
import { useSnap } from '../hooks';
import { entryLink } from '../components/pieces';
import { almanacCore } from '../store';
import type { AlmanacEntry, DeepLink, IconSpec } from '../types';

/** Structural twin of the recap's candidate (its spec, 3.8). */
export interface Candidate { cls: 'day' | 'season-step'; ref: string; vars: Record<string, string | number>; link: DeepLink; art?: IconSpec }

const AHEAD_DAYS = 7;

/** Your Days and small tides that start in the next seven days, and one path with a step to open. */
export function recapCandidates(s: Pick<Snap, 'today' | 'yourDays' | 'paths'>, between: (from: string, to: string) => AlmanacEntry[]): Candidate[] {
  const from = addDays(s.today, 1);
  const private_ = new Set(s.yourDays.filter((d) => (d.honours ?? 'both') !== 'both').map((d) => `yours.${d.id}`));
  const days = between(from, addDays(s.today, AHEAD_DAYS))
    .filter((e) => (e.kind === 'your-day' || e.kind === 'tide') && e.start >= from && !private_.has(e.id))
    .map((e): Candidate => ({
      cls: 'day', ref: `day:${e.id}:${e.start}`, vars: { label: e.title, weekday: weekdayName(e.start) }, link: entryLink(e, null), art: e.icon,
    }));
  const first = [s.paths.active, ...PATHS].find((p) => s.paths.progress[p.id].claimable.length > 0);
  if (!first) return days;
  const n = s.paths.progress[first.id].claimable[0];
  return [...days, { cls: 'season-step', ref: `season-step:${first.id}.${n}`, vars: { path: first.title.replace(/ path$/i, '') }, link: '/almanac/paths', art: first.icon }];
}

export default function RecapSource({ offerSuggestions }: { offerSuggestions(providerId: string, candidates: readonly Candidate[]): void }): null {
  const snap = useSnap();
  useEffect(() => {
    if (snap.ready) offerSuggestions('meta-seasons', recapCandidates(snap, almanacCore().between));
  }, [snap, offerSuggestions]);
  return null;
}
