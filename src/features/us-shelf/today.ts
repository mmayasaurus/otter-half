// The Shelf's one line for today on the home screen. It reads the rounds and nothing else, and imports next to nothing.
import { now, useCollection } from '@/core/sdk';
import type { TodayItem } from '@/core/registry';
import { currentNight, readNight } from './logic/live';
import type { NightDoc } from './types';

const TONIGHT: TodayItem = {
  id: 'tonight', label: "Tonight's cards are out", icon: '🎬', state: 'open', link: '/f/us-shelf/tonight', order: 40,
};

export function useTodayItem(): TodayItem | null {
  const { docs } = useCollection<NightDoc>('us-shelf.nights');
  const night = currentNight(docs.flatMap((d) => readNight(d) ?? []), now());
  return night && !night.pick ? TONIGHT : null;
}
