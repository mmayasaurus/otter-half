// Turning rewards and dates into words, in one place.
import { diffDays, longDate, rangeLabel, ymd } from './calendar/dates';
import type { AlmanacEntry, DayKey, PathStep } from './types';
import { t } from './strings';

type Reward = PathStep['reward'];

/** "Little Snow Otter", "20 Shells for each of you", "1 Pearl for the Raft"; step 28 names both. */
export function rewardWords(step: Pick<PathStep, 'reward' | 'name'>): string {
  const parts: string[] = [];
  if (step.name) parts.push(step.name);
  const { shells, pearls } = step.reward;
  if (shells) parts.push(t('node.shells', { n: shells }));
  if (pearls) parts.push(t(pearls === 1 ? 'node.pearl' : 'node.pearls', { n: pearls }));
  return parts.join(' and ');
}

export interface Haul { items: { name: string; icon: string }[]; shells: number; pearls: number; count: number }

export function haulOf(steps: readonly Pick<PathStep, 'reward' | 'name' | 'icon'>[]): Haul {
  const sum = (k: keyof Omit<Reward, 'itemRef'>) => steps.reduce((n, s) => n + (s.reward[k] ?? 0), 0);
  return {
    items: steps.flatMap((s) => (s.reward.itemRef && s.name ? [{ name: s.name, icon: s.icon ?? '🎁' }] : [])),
    shells: sum('shells'), pearls: sum('pearls'), count: steps.length,
  };
}

/** "Frost Fern Pane, 20 Shells for each of you, 1 Pearl" */
export function haulWords(h: Haul): string {
  const parts = h.items.map((i) => i.name);
  if (h.shells) parts.push(t('node.shells', { n: h.shells }));
  if (h.pearls) parts.push(h.pearls === 1 ? '1 Pearl' : `${h.pearls} Pearls`);
  return parts.join(', ');
}

/** A date in words; the year is added when it is not close by. */
export function dateWords(day: DayKey, today: DayKey): string {
  const near = Math.abs(diffDays(day, today)) < 330 || ymd(day).y === ymd(today).y;
  return longDate(day, !near);
}

export function entryDates(e: Pick<AlmanacEntry, 'start' | 'end'>, today: DayKey): string {
  return e.start === e.end ? dateWords(e.start, today) : rangeLabel(e.start, e.end);
}

export function yearsWords(n: number): string {
  return n === 1 ? t('days.year') : t('days.years', { n });
}
