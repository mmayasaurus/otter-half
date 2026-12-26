// What the kit reads by itself from the registry and the Almanac. Other kits add candidates through the shell slot
// 'meta-recap.sources' or with configureRecap.
import { useMemo } from 'react';
import { almanacBetween, useAlmanac, useSeasonPath, useYourDays } from '@/core/almanac';
import { useFeatures, type Feature } from '@/core/registry';
import type { FreshItem, RecapFeature, SuggestionCandidate } from './types';
import { addDays, dayDiff, weekdayName } from './logic/dates';
import { setDefaultWiring } from './wiring';

const LOOK_AHEAD_DAYS = 7;

const isHidden = (f: Feature): boolean => f.contentTier === 'spicy' || f.status === 'hidden' || !f.listed;

/** Listed, PG-13, playable from two places. A manifest without `models` makes no claim, so it may be suggested. */
export function toRecapFeature(f: Feature): RecapFeature | null {
  if (isHidden(f) || f.category === 'system' || f.featurable === false) return null;
  if (f.models && !f.models.some((m) => m !== 'same-room')) return null;
  return { id: f.id, title: f.title, minutes: f.minutes, game: f.category === 'play' || f.category === 'adventure', needsPartner: f.needsPartner, link: `/f/${f.id}` };
}

function useRecapFeatures(): readonly RecapFeature[] {
  const { features } = useFeatures();
  return useMemo(() => features.map(toRecapFeature).filter((f): f is RecapFeature => f !== null), [features]);
}
function useHiddenModules(): readonly string[] {
  const { features } = useFeatures();
  return useMemo(() => features.filter(isHidden).map((f) => f.id), [features]);
}

/** A step on the season path that both of us can open. */
function useSeasonStep(): readonly SuggestionCandidate[] {
  const { open, active, claimable } = useSeasonPath();
  if (!open || claimable.length === 0) return [];
  const path = active.title.replace(/ path$/i, '');
  return [{ cls: 'season-step', ref: `season-step:${active.id}:${claimable[0]}`, vars: { path }, link: '/almanac/paths', art: active.icon }];
}

/** Days for the two of us, and small tides, that begin in the coming week. A day that honours one of us is left to
 *  the Almanac: this card is read by both, and might spoil what the other one is planning. */
function useComingDays(): readonly SuggestionCandidate[] {
  const { day: today } = useAlmanac();
  const { days, next } = useYourDays();
  const until = addDays(today, LOOK_AHEAD_DAYS);
  const soon = (day: string): boolean => dayDiff(day, today) > 0 && day <= until;
  const ours = days
    .filter((d) => (d.honours ?? 'both') === 'both')
    .map((d) => ({ d, date: next(d.id).date }))
    .filter(({ date }) => soon(date))
    .map(({ d, date }): SuggestionCandidate => ({
      cls: 'day', ref: `day:yours.${d.id}:${date}`, vars: { label: d.label, weekday: weekdayName(date) }, link: '/almanac',
    }));
  const tides = almanacBetween(today, until)
    .filter((e) => e.kind === 'tide' && soon(e.start))
    .map((e): SuggestionCandidate => ({
      cls: 'day', ref: `day:${e.id}:${e.start}`, vars: { label: e.title, weekday: weekdayName(e.start) }, link: '/almanac', art: e.icon,
    }));
  return [...ours, ...tides];
}

function useFresh(): readonly FreshItem[] {
  const { headline } = useAlmanac();
  if (!headline || headline.kind === 'season') return [];
  return [{ ref: `event:${headline.id}`, key: 'ashore.new.event', vars: { title: headline.title }, link: '/almanac' }];
}

setDefaultWiring({
  useFeatures: useRecapFeatures,
  useHiddenModules,
  useSeason: () => useAlmanac().season,
  useFresh,
  suggestionProviders: [useSeasonStep, useComingDays],
});
