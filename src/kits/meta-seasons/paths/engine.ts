// The path engine (4.10, 4.11): how steps are earned and which path they land on. Pure.
import { PATHS, PATH_STEPS } from '../content/paths';
import { SEASON_ORDER } from '../calendar/seasons';
import type { StepSlot } from '../docs';
import type { ChartDayIn, DayKey, PathDef, PathProgress, PathState, SeasonId } from '../types';

export type StepIds = Readonly<Record<string, readonly string[]>>;

export function stepsOf(ids: readonly string[] | undefined): number {
  return Math.min(PATH_STEPS, ids?.length ?? 0);
}

/** The slots a day has earned, in crediting order. At most three. */
export function wantSlots(d: Pick<ChartDayIn, 'stamps' | 'held'>): StepSlot[] {
  const out: StepSlot[] = [];
  if (d.stamps >= 1) out.push('s1');
  if (d.stamps === 2) out.push('s2');
  if (d.held) out.push('hold');
  return out;
}

export const slotId = (day: DayKey, slot: StepSlot): string => `${day}.${slot}`;

export interface Resolved { pathId: string | null; explicit: boolean }

/** The path new steps go to (4.11). `pathId` is null when every path is walked. */
export function resolveActive(
  explicitId: string | null | undefined,
  steps: Readonly<Record<string, number>>,
  currentSeason: SeasonId,
  paths: readonly PathDef[] = PATHS,
): Resolved {
  const unfinished = paths.filter((p) => (steps[p.id] ?? 0) < PATH_STEPS);
  if (explicitId && unfinished.some((p) => p.id === explicitId)) return { pathId: explicitId, explicit: true };
  if (unfinished.length === 0) return { pathId: null, explicit: false };
  const inSeason = unfinished.filter((p) => p.season === currentSeason).sort((a, b) => a.edition - b.edition);
  if (inSeason.length > 0) return { pathId: inSeason[0].id, explicit: false };
  const best = [...unfinished].sort(
    (a, b) =>
      (steps[b.id] ?? 0) - (steps[a.id] ?? 0) ||
      seasonsAhead(currentSeason, a.season) - seasonsAhead(currentSeason, b.season) ||
      a.edition - b.edition,
  )[0];
  return { pathId: best.id, explicit: false };
}

/** How many seasons after `from` the season `to` comes, wrapping (0..3). */
export function seasonsAhead(from: SeasonId, to: SeasonId): number {
  return (SEASON_ORDER.indexOf(to) - SEASON_ORDER.indexOf(from) + 4) % 4;
}

export interface Credit { pathId: string; id: string; day: DayKey; slot: StepSlot }

/** Every step document still to be written, in order. Running it again on the result yields nothing. */
export function creditPlan(input: {
  chart: readonly ChartDayIn[];
  /** The local day paths opened; days before it earn nothing. Null: not open yet. */
  openDay: DayKey | null;
  recorded: StepIds;
  explicitId: string | null | undefined;
  season: SeasonId;
  paths?: readonly PathDef[];
}): Credit[] {
  const { openDay } = input;
  if (!openDay) return [];
  const paths = input.paths ?? PATHS;
  const steps: Record<string, number> = {};
  const have = new Set<string>();
  // a slot recorded on any path counts, also on one this version does not know
  for (const [id, ids] of Object.entries(input.recorded)) {
    steps[id] = ids.length;
    for (const s of ids) have.add(s);
  }
  const out: Credit[] = [];
  const days = [...input.chart].filter((d) => d.day >= openDay).sort((a, b) => (a.day < b.day ? -1 : 1));
  for (const d of days) {
    for (const slot of wantSlots(d)) {
      const id = slotId(d.day, slot);
      if (have.has(id)) continue;
      const { pathId } = resolveActive(input.explicitId, steps, input.season, paths);
      if (!pathId) return out;
      steps[pathId] = (steps[pathId] ?? 0) + 1;
      have.add(id);
      out.push({ pathId, id, day: d.day, slot });
    }
  }
  return out;
}

export function stateOf(steps: number): PathState {
  return steps >= PATH_STEPS ? 'finished' : steps > 0 ? 'walking' : 'unwalked';
}

/** Reached steps without a claim, ascending. */
export function claimableOf(steps: number, claimed: ReadonlySet<number>): number[] {
  const out: number[] = [];
  for (let n = 1; n <= Math.min(PATH_STEPS, steps); n++) if (!claimed.has(n)) out.push(n);
  return out;
}

export function progressOf(pathId: string, ids: readonly string[] | undefined, claimed: readonly number[]): PathProgress {
  const steps = stepsOf(ids);
  return {
    pathId, steps, claimed: [...claimed].sort((a, b) => a - b), claimable: claimableOf(steps, new Set(claimed)),
    state: stateOf(steps),
  };
}

/** Steps credited for one day over all paths, 0..3. */
export function stepsOnDay(recorded: StepIds, day: DayKey): 0 | 1 | 2 | 3 {
  const slots = new Set<string>();
  for (const ids of Object.values(recorded)) for (const id of ids) if (id.startsWith(`${day}.`)) slots.add(id);
  return Math.min(3, slots.size) as 0 | 1 | 2 | 3;
}

/** Today's steps on one path, and those that went to another before the couple switched (`other`: the one with most). */
export function todayOn(recorded: StepIds, pathId: string, day: DayKey): { here: number; elsewhere: number; other: string | null } {
  const here = stepsOnDay({ [pathId]: recorded[pathId] ?? [] }, day);
  const rest = Object.keys(recorded)
    .filter((id) => id !== pathId)
    .map((id) => ({ id, n: stepsOnDay({ [id]: recorded[id] }, day) }))
    .sort((a, b) => b.n - a.n);
  const elsewhere = stepsOnDay(recorded, day) - here;
  return { here, elsewhere, other: elsewhere > 0 ? rest[0].id : null };
}

/** Every path except the active one, in season order from the current season. */
export function shelfOf(activeId: string, currentSeason: SeasonId, paths: readonly PathDef[] = PATHS): PathDef[] {
  return paths
    .filter((p) => p.id !== activeId)
    .sort((a, b) => seasonsAhead(currentSeason, a.season) - seasonsAhead(currentSeason, b.season) || a.edition - b.edition);
}
