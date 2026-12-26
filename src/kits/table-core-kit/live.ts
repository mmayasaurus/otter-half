// Games that run on the Live kit instead of a match (Speed): their results join the same records, pay and head-to-head
// (spec 4.18). No React.
import { catalogEntry, payFor } from './catalog';
import { MESSAGES } from './copy';
import { resultsOf } from './effects';
import { stablePlayers } from './matches';
import { getPort, setOp } from './port';
import type { TablePort } from './port';
import { RESULTS, settleResults } from './results';
import { payPractice } from './solo';
import { TableError } from './types';
import type { BotLevel, Feat, MemberId, ModuleId, ResultRecord, ServerTime } from './types';

export interface LiveResult {
  matchId: string;
  game: ModuleId;
  finishedAt: ServerTime;
  winner: MemberId | null;
  scores: Record<MemberId, number>;
  presetId?: string;
  tags?: Record<string, string>;
  stake?: string;
  feats?: Feat[];
}

export async function recordLiveOn(port: TablePort, r: LiveResult): Promise<'recorded' | 'already'> {
  if (catalogEntry(r.game).asyncFit !== 'live') throw new TableError('unavailable', MESSAGES.unavailable);
  const me = port.me();
  const partner = port.partner();
  if (!me || !partner) throw new TableError('unpaired', MESSAGES.unpaired);
  const seats = stablePlayers(me, partner);
  const known = Object.keys(r.scores);
  const winner = r.winner === null ? null : seats.indexOf(r.winner);
  if (winner === -1 || known.length !== 2 || !seats.every((id) => known.includes(id))) throw new TableError('setup', MESSAGES.setup);
  if (!port.reachable()) throw new TableError('offline', MESSAGES.offlineAction);

  await port.load(RESULTS);
  const already = (): 'already' => {
    void settleResults(port);
    return 'already';
  };
  if (port.get(RESULTS, r.matchId)) return already();
  const feats = r.feats ?? [];
  const passport = !resultsOf(port, r.game).some((x) => x.mode === 'partner' && x.rewarded);
  const record: ResultRecord = {
    matchId: r.matchId, game: r.game, mode: 'partner', finishedAt: r.finishedAt,
    outcome: winner === null ? { kind: 'draw', reason: 'live' } : { kind: 'win', winner: winner as 0 | 1, reason: 'live' },
    seats, firstSeat: 0, scores: [r.scores[seats[0]]!, r.scores[seats[1]]!], commits: 0,
    ...(r.presetId ? { presetId: r.presetId } : {}),
    feats: feats.map((f) => f.id), featLines: feats.filter((f) => f.feed).map((f) => f.line), featsDone: true,
    tags: r.tags ?? {}, rewarded: true, weight: payFor(r.game, r.presetId).weight, live: true,
    ...(r.stake ? { stake: r.stake } : {}),
    ...(passport ? { passport: true } : {}),
  };
  try {
    await port.batch([setOp(RESULTS, r.matchId, record, { ifRev: 0 })]);
  } catch (err) {
    if (port.isConflict(err)) return already();
    if (port.isOffline(err)) throw new TableError('offline', MESSAGES.offlineAction);
    throw err;
  }
  void settleResults(port);
  return 'recorded';
}

/** The result of a finished set of a live game. Both phones may call it; one record is written and each is paid once. */
export const recordLiveResult = (r: LiveResult): Promise<'recorded' | 'already'> => recordLiveOn(getPort(), r);

export interface PracticeResult {
  game: ModuleId;
  key: string;
  result: 'win' | 'loss' | 'draw';
  level: BotLevel;
}

export async function recordPracticeOn(port: TablePort, r: PracticeResult): Promise<void> {
  const me = port.me()?.id;
  if (!me) return;
  if (await port.recordStats({ feature: r.game, vs: 'ai', mode: r.level, key: `solo:${r.key}`, result: r.result })) await payPractice(port, r.game, me);
}

/** A finished practice game of a live game: the same stats and Shell as solo play. Works offline; counts once per key. */
export const recordPractice = (r: PracticeResult): Promise<void> => recordPracticeOn(getPort(), r);
