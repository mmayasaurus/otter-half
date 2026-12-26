// What a finished live series pays (spec 4.10): the knot, my Shells and my record. Any phone may see the end first, and
// one of the two may have closed the game before it, so this runs from the live room and from the settle sweep alike.
import { db, now } from '@/core/sdk';
import { stats } from '@/core/services';
import { getPref, setPref } from '@/core/prefs';
import { isArcadeGameId } from '../catalog';
import { seriesEnd } from '../logic/link';
import type { LinkDoc, SeriesEnd } from '../logic/link';
import type { ArcadeGameId } from '../types';
import { C, background, who } from './io';
import { recordOutcome } from './outcomes';
import { rewardMoment } from './rewards';

/** Series this phone has already dealt with. Longer than the number of variants with a live room. */
const HANDLED_PREF = 'arcade-kit.handledEpochs';
const HANDLED_MAX = 100;
/** Older than this, the keys that make every step count once may have been pruned. */
const SERIES_KEEP_MS = 14 * 86_400_000;

/** Knot, reward and stats, once per series on each phone; every step is keyed as well. */
export function settleSeries(gameId: ArcadeGameId, end: SeriesEnd): void {
  const { epoch, winner, at } = end;
  if (!epoch || now() - at > SERIES_KEEP_MS) return;
  const { me } = who();
  const mark = `${me.id}:${epoch}`;
  const done = getPref<string[]>(HANDLED_PREF, []);
  if (done.includes(mark)) return;
  setPref(HANDLED_PREF, [...done, mark].slice(-HANDLED_MAX));
  background('live series outcome', () => recordOutcome({ gameId, kind: 'versus', winner, key: `vs:${epoch}` }));
  background('live series reward', () => rewardMoment('versus.played', { gameId, key: epoch }));
  background('live series stats', () => stats.record(gameId, {
    result: winner === 'tie' ? 'draw' : winner === me.id ? 'win' : 'loss', vs: 'partner', mode: 'live', key: `vs:${epoch}`,
  }));
}

/** Called by the sweep: series that ended while this phone was elsewhere. */
export function settleAllSeries(): void {
  for (const doc of db.list<LinkDoc>(C.links)) {
    const gameId = doc.id.split('.')[0]!;
    const end = seriesEnd(doc.data);
    if (end && isArcadeGameId(gameId)) settleSeries(gameId, end);
  }
}
