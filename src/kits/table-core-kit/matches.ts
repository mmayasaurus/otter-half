// Starting and listing matches (spec 3.4, 4.4, 4.15, 4.22).
import { useEffect, useMemo } from 'react';
import { availableModes } from './catalog';
import { MESSAGES } from './copy';
import { INDEX, catchUpOnChores, matchLinkOf, resultsOf, storePlan } from './effects';
import {
  fitId, matchesColl, planAnswer, planNewMatch, planOfferDraw, planShelve, planUnshelve, isTableMatch, storedOutcome, turnsColl,
} from './machine';
import type { AnyTableGame, MatchPlan } from './machine';
import { compareSummaries, isIndexDoc, isStaleIndex, summarize, tidyPlan } from './matches.logic';
import type { TidyRow } from './matches.logic';
import { delOp, getPort, useConnected, useMyId, usePortCollection } from './port';
import type { Member, TablePort } from './port';
import { RESULTS, useSettling } from './results';
import { TableError } from './types';
import type {
  IndexDoc, MatchSummary, MemberId, ModuleId, NewMatchOptions, ResultRecord, TableGame, TableMatchDoc, TurnDoc,
} from './types';

export const DEV = import.meta.env?.DEV === true;

/** Seat 0 is always the member who joined first, in every match, so colours and sides never swap. */
export function stablePlayers(a: Member, b: Member): [MemberId, MemberId] {
  const first = a.joinedAt !== b.joinedAt ? a.joinedAt < b.joinedAt : a.id < b.id;
  return first ? [a.id, b.id] : [b.id, a.id];
}

export async function createMatchOn(
  port: TablePort, game: AnyTableGame, o: NewMatchOptions<any>, chain?: { id: string; root: string; index: number; last?: Pick<ResultRecord, 'outcome' | 'firstSeat'> },
): Promise<{ matchId: string }> {
  if ((o.mode !== 'partner' && o.mode !== 'team') || !availableModes(game.id).includes(o.mode)) {
    throw new TableError('unavailable', MESSAGES.unavailable);
  }
  const me = port.me();
  const partner = port.partner();
  if (!me || !partner) throw new TableError('unpaired', MESSAGES.unpaired);
  if (!port.reachable()) throw new TableError('offline', MESSAGES.createOffline);
  const coll = matchesColl(game.id);
  await Promise.all([port.load(coll), port.load(RESULTS), port.load(INDEX)]);
  const matchId = chain?.id ?? fitId(port.newId());
  if (chain && port.get(coll, matchId)) return { matchId };

  let plan: MatchPlan;
  try {
    plan = planNewMatch(game, o, {
      matchId, players: stablePlayers(me, partner), me: me.id, now: port.now(),
      last: chain?.last ?? resultsOf(port, game.id).find((r) => r.mode === 'partner' && r.rewarded && !r.live),
      ...(chain ? { chain: { root: chain.root, index: chain.index } } : {}),
      strict: DEV,
    });
  } catch (err) {
    console.error('[table] setup failed', err);
    throw new TableError('setup', MESSAGES.setup);
  }
  let tell: () => Promise<void>;
  try {
    tell = await storePlan(port, { matchId, me: me.id, rev: 0, prev: null, plan });
  } catch (err) {
    if (port.isOffline(err)) {
      // no answer is not "no": the match may be on the table all the same
      if (!port.reachable() || !(await port.refresh(coll).catch(() => false)) || !port.get(coll, matchId)) throw new TableError('offline', MESSAGES.createOffline);
      await catchUpOnChores(port, matchId);
      return { matchId };
    }
    if (port.isConflict(err)) {
      if (chain) return { matchId }; // the partner tapped Rematch first; both land in the same match
      throw new TableError('conflict', MESSAGES.conflict);
    }
    throw err;
  }
  await tell();
  return { matchId };
}

/** Starts a match and tells your partner when they may move. Rejects with a TableError. */
export function createTableMatch<O>(game: TableGame<any, any, any, O>, o: NewMatchOptions<O>): Promise<{ matchId: string }> {
  return createMatchOn(getPort(), game, o);
}

/**
 * The next match of a chain. Both partners tapping Rematch get the same id, and tapping it on an older result goes on
 * from the newest match: into it while it is being played, else to a new one after it. Who starts follows from the match
 * that has just ended, whether or not it was long enough to count, as the result card says.
 */
export async function rematchOn(
  port: TablePort, game: AnyTableGame, matchId: string, prev: TableMatchDoc, o: Partial<NewMatchOptions<unknown>> = {},
): Promise<{ matchId: string }> {
  const t = prev.table;
  const coll = matchesColl(game.id);
  await port.load(coll);
  const idOf = (n: number): string => fitId(`${prev.seriesId}-r${n}`);
  let index = prev.seriesGame + 1;
  let ended = prev;
  for (let next = port.get<TableMatchDoc>(coll, idOf(index)); next && next.data.status !== 'active'; next = port.get(coll, idOf(index))) {
    if (next.data.status === 'finished' && isTableMatch(next.data)) ended = next.data;
    index += 1;
  }
  const outcome = storedOutcome(ended); // null for a match that was put away: then the newest counted result decides
  const made = await createMatchOn(
    port, game,
    {
      mode: t.mode, rules: t.rules, rulesName: t.rulesName, presetId: t.presetId, botLevel: t.botLevel, stake: t.stake, tags: t.tags,
      seriesId: t.seriesId, first: 'loser-starts', ...o,
    },
    { id: idOf(index), root: prev.seriesId, index, ...(outcome ? { last: { outcome, firstSeat: ended.table.firstSeat } } : {}) },
  );
  if (port.get(coll, matchId)) {
    port
      .merge(coll, matchId, { rematchId: made.matchId })
      .catch((err: unknown) => console.error('[table] could not link the rematch', err));
  }
  return made;
}

export function matchLink(game: ModuleId, matchId: string): string {
  return matchLinkOf(getPort(), game, matchId);
}

/** "Keep it" on the quiet card: starts the 14 days again. */
export async function keepMatch(matchId: string): Promise<void> {
  const port = getPort();
  await port.load(INDEX);
  if (port.get(INDEX, matchId)) await port.merge(INDEX, matchId, { keptAt: port.now() });
}

// ---- acting on a match without opening it ------------------------------------------------------------------

async function actOn(game: ModuleId, matchId: string, make: (doc: TableMatchDoc, me: MemberId, now: number) => MatchPlan | null): Promise<boolean> {
  const port = getPort();
  const me = port.me()?.id;
  if (!me) return false;
  if (!port.reachable()) throw new TableError('offline', MESSAGES.offlineAction);
  const coll = matchesColl(game);
  await Promise.all([port.load(coll), port.load(INDEX), port.load(RESULTS)]);
  for (let attempt = 0; ; attempt++) {
    const doc = port.get<TableMatchDoc>(coll, matchId);
    if (!doc || !isTableMatch(doc.data)) return false;
    const plan = make(doc.data, me, port.now());
    if (!plan) return false;
    let tell: () => Promise<void>;
    try {
      tell = await storePlan(port, { matchId, me, rev: doc.rev, prev: doc.data, plan });
    } catch (err) {
      if (port.isConflict(err) && attempt < 2) continue;
      if (port.isOffline(err)) throw new TableError('offline', MESSAGES.offlineAction);
      if (port.isConflict(err)) throw new TableError('conflict', MESSAGES.conflict);
      throw err;
    }
    await tell();
    return true;
  }
}

/** Puts a match on the Back Shelf from a list. Resolves false when there was nothing to shelve. */
export const shelveMatch = (game: ModuleId, matchId: string): Promise<boolean> => actOn(game, matchId, planShelve);
/** Brings a match back to the table from a list. */
export const unshelveMatch = (game: ModuleId, matchId: string): Promise<boolean> =>
  actOn(game, matchId, (doc, _me, now) => planUnshelve(doc, now));
/** Suggests a draw from a list. */
export const offerMatchDraw = (game: ModuleId, matchId: string): Promise<boolean> => actOn(game, matchId, planOfferDraw);
/** Answers a draw offer from a list. */
export const answerMatchDraw = (game: ModuleId, matchId: string, accept: boolean): Promise<boolean> =>
  actOn(game, matchId, (doc, me, now) => planAnswer(doc, me, 'draw', accept, now));

// ---- the list ----------------------------------------------------------------------------------------------

const tidied = new WeakSet<TablePort>();

/** Housekeeping, once per app session: deletes what is old, and rows whose match is gone. Needs the server's own list. */
export async function tidyMatches(port: TablePort): Promise<number> {
  const now = port.now();
  if (!(await port.refresh(INDEX))) return 0;
  const listed = port.list<IndexDoc>(INDEX).filter((d) => isIndexDoc(d.data) && !d.pending);
  // a match only counts as gone when the server's list, asked after the row was seen, does not have it
  const games = [...new Set(listed.map((d) => d.data.game))];
  const current = new Set<ModuleId>();
  await Promise.all(games.map(async (g) => void ((await port.refresh(matchesColl(g))) && current.add(g))));
  const rows: TidyRow[] = listed
    .filter((d) => current.has(d.data.game))
    .map((d) => ({ matchId: d.id, data: d.data, turnIds: [], missing: port.get(matchesColl(d.data.game), d.id) === undefined }))
    .filter((r) => r.missing || isStaleIndex(r.data, now));
  await Promise.all([...new Set(rows.map((r) => r.data.game))].map((g) => port.load(turnsColl(g))));
  for (const r of rows) r.turnIds = port.list<TurnDoc>(turnsColl(r.data.game)).filter((t) => t.data.matchId === r.matchId).map((t) => t.id);
  const gone = tidyPlan(rows, now);
  if (gone.length) await port.batch(gone.map((x) => delOp(x.coll, x.id)));
  return gone.length;
}

/** Every partner and team match, from one small collection. */
export function useTableMatches(filter?: { game?: ModuleId; status?: MatchSummary['status'] }): { matches: MatchSummary[]; loading: boolean } {
  useSettling();
  const port = getPort();
  const me = useMyId();
  const connected = useConnected();
  const { docs, loading } = usePortCollection<IndexDoc>(INDEX);
  useEffect(() => {
    if (loading || !me || !connected || tidied.has(port)) return;
    tidied.add(port);
    tidyMatches(port).catch((err: unknown) => {
      tidied.delete(port);
      console.error('[table] housekeeping failed', err);
    });
  }, [loading, me, port, connected]);
  const owing = me !== null && docs.some((d) => isIndexDoc(d.data) && d.data.chores?.by === me && !d.pending);
  useEffect(() => {
    if (owing && connected) catchUpOnChores(port).catch((err: unknown) => console.error('[table] catching up on the inbox failed', err));
  }, [owing, connected, docs, port]);
  const game = filter?.game;
  const status = filter?.status;
  const matches = useMemo(() => {
    if (!me) return [];
    const now = port.now();
    return docs
      .filter((d) => isIndexDoc(d.data) && d.data.players.includes(me) && (!game || d.data.game === game))
      .map((d) => summarize(d.id, d.data, me, now))
      .filter((m) => !status || m.status === status)
      .sort(compareSummaries);
  }, [docs, me, port, game, status]);
  return { matches, loading };
}
