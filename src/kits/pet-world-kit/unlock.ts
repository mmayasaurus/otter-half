// Which places are known and open, why not, and when. Pure.
import { DAY_MS, SEASON_NAMES, coveSeason, tideState } from './clock';
import { DESTINATIONS } from './destinations';
import type { Blocker, CoveSeason, Destination, DestinationStatus, Hemisphere, OtterStage, PlaceContext } from './types';

export const STAGE_ORDER: OtterStage[] = ['fluff', 'paddler', 'pocketer', 'forager', 'raftmate', 'keystone'];
export const STAGE_NAMES: Record<OtterStage, string> = {
  fluff: 'Fluff', paddler: 'Paddler', pocketer: 'Pocketer', forager: 'Forager', raftmate: 'Raft-mate',
  keystone: 'Keystone',
};

function stageRank(stage: OtterStage): number {
  const i = STAGE_ORDER.indexOf(stage);
  return i < 0 ? 0 : i;
}

function seasonList(season: CoveSeason | CoveSeason[] | undefined): CoveSeason[] {
  if (!season) return [];
  return Array.isArray(season) ? season : [season];
}

/** The first instant (a UTC month start) after `at` at which the season is one of `seasons`. */
export function nextSeasonStart(seasons: CoveSeason[], at: Date, hemisphere: Hemisphere): Date {
  const year = at.getUTCFullYear();
  const month = at.getUTCMonth();
  for (let step = 1; step <= 12; step++) {
    const start = new Date(Date.UTC(year, month + step, 1));
    if (seasons.includes(coveSeason(start, hemisphere))) return start;
  }
  return new Date(Date.UTC(year, month + 12, 1));
}

export function destinationStatus(d: Destination, ctx: PlaceContext): DestinationStatus {
  const blockers: Blocker[] = [];
  const stages = ctx.stages.length > 0 ? ctx.stages : (['fluff'] as OtterStage[]);
  const best = Math.max(...stages.map(stageRank));
  const tides = Number.isFinite(ctx.coupleTides) && ctx.coupleTides > 0 ? Math.floor(ctx.coupleTides) : 0;

  if (d.unlock.stage && best < stageRank(d.unlock.stage)) blockers.push({ kind: 'stage', need: d.unlock.stage });
  if (d.unlock.coupleTides !== undefined && tides < d.unlock.coupleTides) {
    blockers.push({ kind: 'coupleTides', need: d.unlock.coupleTides, have: tides });
  }
  const known = blockers.length === 0;

  const seasons = seasonList(d.unlock.season);
  if (seasons.length > 0 && ctx.seasonsOn !== false && !seasons.includes(coveSeason(ctx.at, ctx.hemisphere))) {
    blockers.push({ kind: 'season', seasons, opensAt: nextSeasonStart(seasons, ctx.at, ctx.hemisphere) });
  }
  if (d.unlock.tide === 'low-low') {
    const tide = tideState(ctx.at);
    if (!tide.lowLowWindow) blockers.push({ kind: 'tide', opensAt: tide.nextLowLow });
  }

  const status: DestinationStatus = { destination: d, known, open: blockers.length === 0, blockers };
  if (known) {
    let latest: Date | undefined;
    for (const b of blockers) {
      if ((b.kind === 'season' || b.kind === 'tide') && (!latest || b.opensAt.getTime() > latest.getTime())) {
        latest = b.opensAt;
      }
    }
    if (latest) status.opensAt = latest;
  }
  return status;
}

/** The open ones, by order. */
export function availableDestinations(ctx: PlaceContext): Destination[] {
  return DESTINATIONS.filter((d) => destinationStatus(d, ctx).open).sort((a, b) => a.order - b.order);
}

/** "About 3 days." / "Tomorrow." / "Later today.": whole days, never hours. */
function waitWords(opensAt: Date, at: Date): string {
  const left = opensAt.getTime() - at.getTime();
  if (!(left >= DAY_MS)) return 'Later today.';
  const days = Math.round(left / DAY_MS);
  return days <= 1 ? 'Tomorrow.' : `About ${days} days.`;
}

/** Warm, ready-to-show copy for one blocker. */
export function blockerText(b: Blocker, at: Date): string {
  switch (b.kind) {
    case 'stage':
      return `Opens when your otter is a ${STAGE_NAMES[b.need] ?? b.need}.`;
    case 'coupleTides':
      return `Opens at ${b.need} tides together. You are at ${b.have}.`;
    case 'season': {
      const season = coveSeasonAtOpen(b);
      return `The water wakes again in ${SEASON_NAMES[season].inText}. ${waitWords(b.opensAt, at)}`;
    }
    case 'tide':
      return `The way in clears at the next low-low tide. ${waitWords(b.opensAt, at)}`;
  }
}

const YEAR: CoveSeason[] = ['stormlight', 'welling', 'longlight', 'gathering'];

/**
 * The season that starts at `opensAt`. A blocker only exists while the place is closed, so the season that
 * reopens it is a listed season whose predecessor in the year is not listed.
 */
function coveSeasonAtOpen(b: Extract<Blocker, { kind: 'season' }>): CoveSeason {
  const openers = YEAR.filter((s, i) => b.seasons.includes(s) && !b.seasons.includes(YEAR[(i + 3) % 4] as CoveSeason));
  if (openers.length === 1) return openers[0] as CoveSeason;
  const north = coveSeason(b.opensAt, 'north');
  const south = coveSeason(b.opensAt, 'south');
  if (openers.includes(north)) return north;
  if (openers.includes(south)) return south;
  return b.seasons[0] ?? north;
}
