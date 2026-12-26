// What a write to a match sends out (spec 4.6): the batch every plan needs, "your turn" on a seat flip, one item when
// it ends. The index row notes what is still owed to the inboxes until it is done, so an app closed right after a tap,
// or a write whose answer got lost, is made good on the next visit.
import { knownEntry, payFor } from './catalog';
import { askCopy, overCopy, turnCopy } from './copy';
import type { OverKind } from './copy';
import { awaiting, buildIndex, isTableMatch, matchesColl, noteChores, otherMember, turnId, turnsColl } from './machine';
import type { MatchPlan } from './machine';
import { isIndexDoc, QUIET_AFTER_MS } from './matches.logic';
import { delOp, setOp } from './port';
import type { BatchOp, TablePort } from './port';
import { RESULTS, isResult } from './results';
import { buildResult } from './results.logic';
import type { Chore, Chores, IndexDoc, MemberId, ModuleId, ResultRecord, TableMatchDoc } from './types';

export const INDEX = 'table-core-kit.index';

export const matchLinkOf = (port: TablePort, game: ModuleId, matchId: string): string => port.link(game, `?m=${matchId}`);
export const turnKey = (matchId: string): string => `turn:${matchId}`;
export const overKey = (matchId: string): string => `over:${matchId}`;
export const askKey = (matchId: string): string => `ask:${matchId}`;

const titleOf = (game: ModuleId): string => knownEntry(game)?.title ?? 'your game';

/** Every counted or uncounted record of one game, newest first. */
export function resultsOf(port: TablePort, game: ModuleId): ResultRecord[] {
  return port
    .list<ResultRecord>(RESULTS)
    .map((d) => d.data)
    .filter((r) => isResult(r) && r.game === game)
    .sort((a, b) => b.finishedAt - a.finishedAt);
}

// ---- telling -----------------------------------------------------------------------------------------------

/** Runs one side effect; a failure is logged and never reaches the move that caused it. */
async function quietly(what: string, run: () => Promise<unknown>): Promise<boolean> {
  try {
    await run();
    return true;
  } catch (err) {
    console.error(`[table] ${what} failed`, err);
    return false;
  }
}

function overKind(next: TableMatchDoc, partner: MemberId): OverKind {
  const r = next.result;
  if (next.status === 'abandoned') return 'called-off';
  if (r?.reason === 'called' && r.winner !== 'draw') return 'called';
  if (r?.winner === 'draw') return 'draw';
  if (r?.winner === 'both' || r?.winner === 'nobody') return 'together';
  return next.players[r!.winner as 0 | 1] === partner ? 'you-won' : 'they-won';
}

/** Does the inbox upkeep of one write. `prev` is unknown (undefined) when it is done on a later visit. */
async function tell(port: TablePort, matchId: string, me: MemberId, chores: Chores, prev: TableMatchDoc | null | undefined, next: TableMatchDoc): Promise<void> {
  const partner = otherMember(next, me);
  const title = titleOf(next.game);
  const name = port.me()?.name ?? 'Your partner';
  const where = { feature: next.game, link: matchLinkOf(port, next.game, matchId) };
  const run = next.table.lastRun;
  const send = (kind: 'turn' | 'info', key: string, copy: { title: string; body?: string }): Promise<unknown> =>
    port.notifyPartner({ ...where, kind, key, ...copy });

  const jobs: Record<Chore, () => Promise<boolean>> = {
    'drop-ask': () => quietly('clearing a request', () => port.clearNotice(askKey(matchId))),
    'drop-turn': () => {
      // a partner who could already move, and still can, keeps the item they have, read or unread
      const theirsStays = awaiting(next).includes(partner) && !chores.do.includes('turn');
      return quietly('clearing the turn item', () => port.clearNotice(turnKey(matchId), theirsStays ? 'me' : undefined));
    },
    turn: () => {
      const moved = run?.by === me && prev?.table.commitNo !== next.table.commitNo;
      if (prev === undefined && moved && (next.table.seen[partner] ?? 0) >= run.to) return Promise.resolve(true); // they have been here since
      const why = prev?.table.shelvedBy ? 'back' : prev?.table.ask?.kind === 'takeback' && !moved ? 'granted' : moved ? 'move' : next.table.commitNo > 0 ? 'plain' : 'fresh';
      const copy = turnCopy({ title, name, why, note: Boolean(run?.note), scores: next.table.scores });
      return quietly('sending "your turn"', () => send('turn', turnKey(matchId), copy));
    },
    over: () => quietly('telling your partner', () => send('info', overKey(matchId), overCopy(overKind(next, partner), { title, name }))),
    ask: () => {
      const ask = next.table.ask;
      return ask ? quietly('sending a request', () => send('info', askKey(matchId), askCopy[ask.kind]({ title, name }))) : Promise.resolve(true);
    },
  };
  let done = true;
  for (const chore of chores.do) done = (await jobs[chore]()) && done;
  if (!done) return; // the note stays; the next visit tries again
  const row = port.get<IndexDoc>(INDEX, matchId)?.data;
  if (row?.chores && row.chores.by === me && row.chores.n === chores.n && row.chores.at === chores.at) {
    await quietly('ticking off the upkeep', () => port.merge(INDEX, matchId, { chores: null }));
  }
}

/** Matches whose upkeep this app is doing right now, so a visit does not do it a second time. */
const telling = new WeakMap<TablePort, Map<string, number>>();

function hold(port: TablePort, matchId: string): () => void {
  let held = telling.get(port);
  if (!held) telling.set(port, (held = new Map()));
  const map = held;
  map.set(matchId, (map.get(matchId) ?? 0) + 1);
  return () => {
    const left = (map.get(matchId) ?? 1) - 1;
    if (left > 0) map.set(matchId, left);
    else map.delete(matchId);
  };
}

/** Upkeep a write of mine still owes: the app closed before it was done, or the answer never came. */
export async function catchUpOnChores(port: TablePort, only?: string): Promise<void> {
  const me = port.me()?.id;
  if (!me || !port.connected()) return;
  for (const row of port.list<IndexDoc>(INDEX)) {
    const chores = isIndexDoc(row.data) ? row.data.chores : undefined;
    if (!chores || chores.by !== me || row.pending || (only !== undefined && row.id !== only) || telling.get(port)?.has(row.id)) continue;
    const release = hold(port, row.id);
    try {
      const coll = matchesColl(row.data.game);
      await port.load(coll);
      const doc = port.get<TableMatchDoc>(coll, row.id);
      if (!doc || doc.pending || !isTableMatch(doc.data) || doc.data.table.commitNo !== chores.n) continue;
      const old = port.now() - chores.at > QUIET_AFTER_MS; // nobody is nudged about a match that has gone quiet
      await tell(port, row.id, me, old ? { ...chores, do: chores.do.filter((c) => c.startsWith('drop')) } : chores, undefined, doc.data);
    } finally {
      release();
    }
  }
}

// ---- storing -----------------------------------------------------------------------------------------------

export interface Store {
  matchId: string;
  me: MemberId;
  /** Revision and content the plan was made on; 0 and null for a new match. */
  rev: number;
  prev: TableMatchDoc | null;
  plan: MatchPlan;
}

/** The one batch that stores a plan: match, turn documents, index row and, at the end, the result. */
function planOps(port: TablePort, { matchId, rev, plan: p }: Store, chores: Chores | undefined): BatchOp[] {
  const { doc } = p;
  const game = doc.game;
  const ops: BatchOp[] = [setOp(matchesColl(game), matchId, doc, { ifRev: rev })];
  for (const t of p.turns) ops.push(setOp(turnsColl(game), turnId(matchId, t.n), t));
  for (const n of p.removed) ops.push(delOp(turnsColl(game), turnId(matchId, n)));
  const row = port.get<IndexDoc>(INDEX, matchId)?.data;
  // bringing a match back from the shelf starts its 14 days again, so it is not called quiet at once
  const keptAt = row?.shelvedBy && !doc.table.shelvedBy ? doc.updatedAt : row?.keptAt;
  ops.push(setOp(INDEX, matchId, buildIndex(doc, p.outcome, keptAt, chores)));
  if (p.outcome) {
    const record = buildResult(matchId, doc, p.outcome, payFor(game, doc.table.presetId), resultsOf(port, game));
    ops.push(setOp(RESULTS, matchId, record, { ifRev: 0 }));
  }
  return ops;
}

/** Stores a plan. Rejects when the batch does; otherwise resolves with the inbox upkeep, for the caller to run. */
export async function storePlan(port: TablePort, s: Store): Promise<() => Promise<void>> {
  const { matchId, me, prev, plan } = s;
  const chores = noteChores(prev, plan.doc, me, plan.doc.updatedAt, port.get<IndexDoc>(INDEX, matchId)?.data.chores);
  const release = hold(port, matchId);
  try {
    if (plan.outcome) await port.load(RESULTS); // the passport stamp depends on earlier results
    await port.batch(planOps(port, s, chores));
  } catch (err) {
    release();
    throw err;
  }
  return async () => {
    try {
      if (chores) await tell(port, matchId, me, chores, prev, plan.doc);
    } finally {
      release();
    }
  };
}
