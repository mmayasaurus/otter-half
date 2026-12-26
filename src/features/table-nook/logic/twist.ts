// Twist of the Week (spec 4.9): the same variant for everybody, from the UTC week alone. Pure; the shuffle is passed in.
import type { CatalogEntry, ModuleId } from '@/kits/table-core-kit';
import { DAY_MS } from '../config';

export interface Twist {
  game: ModuleId;
  presetId: string;
  presetTitle: string;
}

export type Shuffle = (items: readonly Twist[], seed: string) => Twist[];

const WEEK_MS = 7 * DAY_MS;
const FIRST_MONDAY = Date.UTC(1970, 0, 5);

/** Whole weeks since Monday 5 January 1970. */
export const weekIndex = (ms: number): number => Math.floor((ms - FIRST_MONDAY) / WEEK_MS);

/** ISO-8601 week of the UTC date: '2026-W52'. A week belongs to the year of its Thursday. */
export function isoWeekUTC(ms: number): string {
  const thursday = FIRST_MONDAY + weekIndex(ms) * WEEK_MS + 3 * DAY_MS;
  const year = new Date(thursday).getUTCFullYear();
  const week = Math.floor((thursday - Date.UTC(year, 0, 1)) / WEEK_MS) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Every twist preset of the games on the shelf. The catalog lists only presets their game really ships. */
export function twistList(entries: readonly CatalogEntry[]): Twist[] {
  const key = (t: Twist): string => `${t.game}/${t.presetId}`;
  return entries
    .flatMap((e) => e.presets.filter((p) => p.kind === 'twist').map((p) => ({ game: e.id, presetId: p.id, presetTitle: p.title })))
    .sort((a, b) => (key(a) < key(b) ? -1 : 1));
}

export function twistFor(index: number, list: readonly Twist[], shuffle: Shuffle): Twist | null {
  const n = list.length;
  if (n === 0) return null;
  const cycle = Math.floor(index / n);
  const pos = index - cycle * n;
  return cycleOrder(cycle, list, shuffle)[pos]!;
}

/**
 * The order of one cycle, with its first two swapped when the cycle before it ended on the same game. In a list of two
 * that swap would move the cycle's own end as well, so two twists simply take turns.
 */
function cycleOrder(cycle: number, list: readonly Twist[], shuffle: Shuffle): Twist[] {
  if (list.length <= 2) return shuffle(list, 'table-twist:0');
  const perm = shuffle(list, `table-twist:${cycle}`);
  const before = shuffle(list, `table-twist:${cycle - 1}`);
  if (perm[0]!.game === before[before.length - 1]!.game) [perm[0], perm[1]] = [perm[1]!, perm[0]!];
  return perm;
}

export const twistTag = (ms: number): string => `twist:${isoWeekUTC(ms)}`;
