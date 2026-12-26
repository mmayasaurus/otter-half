// The row on the Together screen: only on my Good Tides day, and never about anybody else (spec 3.11).
import type { TodayItem } from '@/core/registry';
import { link } from '@/core/nav';
import { useCollection, useDoc, useSession } from '@/core/sdk';
import { useToday } from '@/core/services';
import { ROUNDS, pickRound } from './logic/rounds';
import { weekdayOf } from './logic/weeks';
import { rowsOf, splitSets, toSet } from './rows';
import type { TidePrefs, TideSet } from './types';

export function useTidesToday(): TodayItem | null {
  const me = useSession().me?.id ?? null;
  const today = useToday();
  const { data: prefs } = useDoc<TidePrefs>('pet-journal.prefs', me);
  const { docs } = useCollection<TideSet>(ROUNDS);
  const T = prefs?.tideDay;
  if (!me || typeof T !== 'number' || weekdayOf(today) !== T) return null;
  const { mine, theirs } = splitSets(rowsOf(docs, toSet), me);
  const done = mine.some((m) => m.set?.day === today);
  const open = pickRound({ today, T, off: false, mine: mine.map((m) => m.round), theirs: theirs.map((t) => t.round) }) !== null;
  if (!done && !open) return null;
  return { id: 'tides', label: 'Three Good Tides', icon: '🌾', state: done ? 'done' : 'open', link: link('pet-journal', '/tides'), order: 60 };
}
