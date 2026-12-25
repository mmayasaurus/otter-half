// Starting and listing matches (spec 3.4, 4.4, 4.15, 4.22).
import { useEffect, useMemo } from 'react';
import { availableModes } from './catalog';
import { MESSAGES } from './copy';
import { INDEX, matchLinkOf, planOps, resultsOf, sendAskNotice, sendTurnNotices } from './effects';
import {
  fitId, matchesColl, planAnswer, planNewMatch, planOfferDraw, planShelve, planUnshelve, isTableMatch, turnsColl,
} from './machine';
import type { AnyTableGame, MatchPlan } from './machine';
import { compareSummaries, isIndexDoc, isStaleIndex, summarize, tidyPlan } from './matches.logic';
import type { TidyRow } from './matches.logic';
import { delOp, getPort, useMyId, usePortCollection, usePortEnv } from './port';
import type { Member, TablePort } from './port';
import { RESULTS, useSettling } from './results';
import { TableError } from './types';
import type {
  IndexDoc, MatchSummary, MemberId, ModuleId, NewMatchOptions, TableGame, TableMatchDoc, TurnDoc,
} from './types';

export const DEV = import.meta.env?.DEV === true;

/** Seat 0 is always the member who joined first, in every match, so colours and sides never swap. */
export function stablePlayers(a: Member, b: Member): [MemberId, MemberId] {
  const first = a.joinedAt !== b.joinedAt ? a.joinedAt < b.joinedAt : a.id < b.id;
  return first ? [a.id, b.id] : [b.id, a.id];
}

export async function createMatchOn(
  port: TablePort, game: AnyTableGame, o: NewMatchOptions<any>, chain?: { id: string; root: string; index: number },
): Promise<{ matchId: string }> {
  if ((o.mode !== 'partner' && o.mode !== 'team') || !availableModes(game.id).includes(o.mode)) {
    throw new TableError('unavailable', MESSAGES.unavailable);
  }
  const me = port.me();
  const partner = port.partner();
  if (!me || !partner) throw new TableError('unpaired', MESSAGES.unpaired);
  const coll = matchesColl(game.id);
  await Promise.all([port.load(coll), port.load(RESULTS), port.load(INDEX)]);
  const matchId = chain?.id ?? fitId(port.newId());
  if (chain && port.get(coll, matchId)) return { matchId };

  let plan: MatchPlan;
  try {
    plan = planNewMatch(game, o, {
      matchId, players: stablePlayers(me, partner), me: me.id, now: port.now(),
      last: resultsOf(port, game.id).find((r) => r.mode === 'partner' && r.rewarded && r.outcome.kind !== 'together'),
      ...(chain ? { chain: { root: chain.root, index: chain.index } } : {}),
      strict: DEV,
    });
  } catch (err) {
    console.error('[table] setup failed', err);
    throw new TableError('setup', MESSAGES.setup);
  }
  try {
    await port.batch(planOps(port, matchId, 0, plan));
  } catch (err) {
    if (port.isOffline(err)) throw new TableError('offline', MESSAGES.createOffline);
    if (port.isConflict(err)) {
      if (chain) return { matchId }; // the partner tapped Rematch first; both land in the same match
      throw new TableError('conflict', MESSAGES.conflict);
    }
    throw err;
  }
  await sendTurnNotices(port, { matchId, me: me.id, prev: null, next: plan.doc });
  return { matchId };
}

/** Starts a match and tells your partner when they may move. Rejects with a TableError. */
export function createTableMatch<O>(game: TableGame<any, any, any, O>, o: NewMatchOptions<O>): Promise<{ matchId: string }> {
  return createMatchOn(getPort(), game, o);
}

/** The next match of a chain. Both partners tapping Rematch get the same id. */
export async function rematchOn(
  port: TablePort, game: AnyTableGame, matchId: string, prev: TableMatchDoc, o: Partial<NewMatchOptions<unknown>> = {},
): Promise<{ matchId: string }> {
  const t = prev.table;
  const index = prev.seriesGame + 1;
  const made = await createMatchOn(
    port, game,
    {
      mode: t.mode, rules: t.rules, rulesName: t.rulesName, presetId: t.presetId, botLevel: t.botLevel, stake: t.stake, tags: t.tags,
      seriesId: t.seriesId, first: 'loser-starts', ...o,
    },
    { id: fitId(`${prev.seriesId}-r${index}`), root: prev.seriesId, index },
  );
  if (port.get(matchesColl(game.id), matchId)) {
    port
      .merge(matchesColl(game.id), matchId, { rematchId: made.matchId })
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

async function actOn(game: ModuleId, matchId: string, make: (doc: TableMatchDoc, me: MemberId, now: number) => MatchPlan | null, asks: boolean): Promise<boolean> {
  const port = getPort();
  const me = port.me()?.id;
  if (!me) return false;
  const coll = matchesColl(game);
  await Promise.all([port.load(coll), port.load(INDEX), port.load(RESULTS)]);
  for (let attempt = 0; ; attempt++) {
    const doc = port.get<TableMatchDoc>(coll, matchId);
    if (!doc || !isTableMatch(doc.data)) return false;
    const plan = make(doc.data, me, port.now());
    if (!plan) return false;
    try {
      await port.batch(planOps(port, matchId, doc.rev, plan));
    } catch (err) {
      if (port.isConflict(err) && attempt < 2) continue;
      if (port.isOffline(err)) throw new TableError('offline', MESSAGES.offline);
      if (port.isConflict(err)) throw new TableError('conflict', MESSAGES.conflict);
      throw err;
    }
    await sendTurnNotices(port, { matchId, me, prev: doc.data, next: plan.doc, back: Boolean(doc.data.table.shelvedBy) });
    if (asks) await sendAskNotice(port, matchId, plan.doc);
    return true;
  }
}

/** Puts a match on the Back Shelf from a list. Resolves false when there was nothing to shelve. */
export const shelveMatch = (game: ModuleId, matchId: string): Promise<boolean> => actOn(game, matchId, planShelve, false);
/** Brings a match back to the table from a list. */
export const unshelveMatch = (game: ModuleId, matchId: string): Promise<boolean> =>
  actOn(game, matchId, (doc, _me, now) => planUnshelve(doc, now), false);
/** Suggests a draw from a list. */
export const offerMatchDraw = (game: ModuleId, matchId: string): Promise<boolean> => actOn(game, matchId, planOfferDraw, true);
/** Answers a draw offer from a list. */
export const answerMatchDraw = (game: ModuleId, matchId: string, accept: boolean): Promise<boolean> =>
  actOn(game, matchId, (doc, me, now) => planAnswer(doc, me, 'draw', accept, now), false);

// ---- the list ----------------------------------------------------------------------------------------------

const tidied = new WeakSet<TablePort>();

/** Housekeeping: once per app session, and only for games that have something old. */
export async function tidyMatches(port: TablePort): Promise<number> {
  const now = port.now();
  await port.load(INDEX);
  const old = port.list<IndexDoc>(INDEX).filter((d) => isIndexDoc(d.data) && isStaleIndex(d.data, now));
  if (!old.length) return 0;
  const games = new Set(old.map((d) => d.data.game));
  await Promise.all([...games].flatMap((g) => [port.load(matchesColl(g)), port.load(turnsColl(g))]));
  if (!port.online()) return 0;
  const rows: TidyRow[] = port
    .list<IndexDoc>(INDEX)
    .filter((d) => isIndexDoc(d.data) && games.has(d.data.game))
    .map((d) => ({
      matchId: d.id, data: d.data, missing: port.get(matchesColl(d.data.game), d.id) === undefined,
      turnIds: port.list<TurnDoc>(turnsColl(d.data.game)).filter((t) => t.data.matchId === d.id).map((t) => t.id),
    }));
  const gone = tidyPlan(rows, now);
  if (gone.length) await port.batch(gone.map((x) => delOp(x.coll, x.id)));
  return gone.length;
}

/** Every partner and team match, from one small collection. */
export function useTableMatches(filter?: { game?: ModuleId; status?: MatchSummary['status'] }): { matches: MatchSummary[]; loading: boolean } {
  usePortEnv();
  useSettling();
  const port = getPort();
  const me = useMyId();
  const { docs, loading } = usePortCollection<IndexDoc>(INDEX);
  useEffect(() => {
    if (loading || !me || !port.online() || tidied.has(port)) return;
    tidied.add(port);
    tidyMatches(port).catch((err: unknown) => console.error('[table] housekeeping failed', err));
  }, [loading, me, port]);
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
