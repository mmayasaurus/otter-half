// The string and the score of one goal, from the kit's own pure functions. They are handed the goal without its pause,
// and the quiet days separately, because the kit reads `pausedUntil` as "paused since the beginning"
// (docs/requests/pet-goals--pause-start.md).
import { beadsFor, rhythm } from '@/kits/pet-cove-kit';
import type { Bead, CareEntry, CareItem } from '@/kits/pet-cove-kit';
import type { LocalDay } from './dates';
import { quietDays } from './pauses';
import type { Pause } from './pauses';

export interface GoalRhythmInput {
  item: CareItem;
  /** my entries of the last 120 days */
  entries: readonly CareEntry[];
  pauses: readonly Pause[];
  lowTide: ReadonlySet<LocalDay>;
  today: LocalDay;
  /** the day it was planted, on my calendar */
  createdDay: LocalDay;
  viewer: string;
  days?: number;
}

export function goalRhythm({ item, entries, pauses, lowTide, today, createdDay, viewer, days = 14 }: GoalRhythmInput): { score: number; beads: Bead[] } {
  const { resting, held } = quietDays(item, entries, pauses, lowTide, today);
  const awake: CareItem = { ...item, pausedUntil: undefined };
  const ctx = { viewer, createdDay };
  return { score: rhythm([...entries], awake, today, held, ctx), beads: beadsFor(awake, [...entries], today, days, resting, ctx) };
}
