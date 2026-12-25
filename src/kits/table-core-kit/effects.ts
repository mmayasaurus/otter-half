// What a write to a match sends out (spec 4.6): "your turn" on a seat flip, one item when it ends, and the
// batch operations every match plan needs. Used by the session store and by matches.ts.
import { catalogEntry } from './catalog';
import { askCopy, overCopy, turnCopy } from './copy';
import type { OverKind } from './copy';
import { awaiting, buildIndex, matchesColl, otherMember, turnId, turnsColl } from './machine';
import type { MatchPlan } from './machine';
import { delOp, setOp } from './port';
import type { BatchOp, TablePort } from './port';
import { RESULTS, isResult } from './results';
import { buildResult } from './results.logic';
import type { IndexDoc, MemberId, ModuleId, ResultRecord, TableMatchDoc } from './types';

export const INDEX = 'table-core-kit.index';

export const matchLinkOf = (port: TablePort, game: ModuleId, matchId: string): string => port.link(game, `?m=${matchId}`);
export const turnKey = (matchId: string): string => `turn:${matchId}`;
export const overKey = (matchId: string): string => `over:${matchId}`;
export const askKey = (matchId: string): string => `ask:${matchId}`;

/** Every counted or uncounted record of one game, newest first. */
export function resultsOf(port: TablePort, game: ModuleId): ResultRecord[] {
  return port
    .list<ResultRecord>(RESULTS)
    .map((d) => d.data)
    .filter((r) => isResult(r) && r.game === game)
    .sort((a, b) => b.finishedAt - a.finishedAt);
}

/** The one batch that stores a plan: match, turn documents, index row and, at the end, the result. */
export function planOps(port: TablePort, matchId: string, rev: number, p: MatchPlan): BatchOp[] {
  const { doc } = p;
  const game = doc.game;
  const ops: BatchOp[] = [setOp(matchesColl(game), matchId, doc, { ifRev: rev })];
  for (const t of p.turns) ops.push(setOp(turnsColl(game), turnId(matchId, t.n), t));
  for (const n of p.removed) ops.push(delOp(turnsColl(game), turnId(matchId, n)));
  const row = port.get<IndexDoc>(INDEX, matchId)?.data;
  // bringing a match back from the shelf starts its 14 days again, so it is not called quiet at once
  const keptAt = row?.shelvedBy && !doc.table.shelvedBy ? doc.updatedAt : row?.keptAt;
  ops.push(setOp(INDEX, matchId, buildIndex(doc, p.outcome, keptAt)));
  if (p.outcome) {
    const record = buildResult(matchId, doc, p.outcome, catalogEntry(game), resultsOf(port, game));
    ops.push(setOp(RESULTS, matchId, record, { ifRev: 0 }));
  }
  return ops;
}

/** Runs one side effect; a failure is logged and never reaches the move that caused it. */
async function quietly(what: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (err) {
    console.error(`[table] ${what} failed`, err);
  }
}

export interface NotifyFacts {
  matchId: string;
  me: MemberId;
  prev: TableMatchDoc | null;
  next: TableMatchDoc;
  note?: boolean;
  /** Unshelved: worded as coming back rather than as a move. */
  back?: boolean;
}

function overKind(next: TableMatchDoc, partner: MemberId): OverKind {
  const r = next.result;
  if (next.status === 'abandoned') return 'called-off';
  if (r?.reason === 'called' && r.winner !== 'draw') return 'called';
  if (r?.winner === 'draw') return 'draw';
  if (r?.winner === 'both' || r?.winner === 'nobody') return 'together';
  return next.players[r!.winner as 0 | 1] === partner ? 'you-won' : 'they-won';
}

/** Inbox upkeep after a successful write of mine. Order matters: withdraw first, then send. */
export async function sendTurnNotices(port: TablePort, f: NotifyFacts): Promise<void> {
  const { matchId, me, prev, next } = f;
  const partner = otherMember(next, me);
  const title = catalogEntry(next.game).title;
  const name = port.me()?.name ?? 'Your partner';
  const where = { feature: next.game, link: matchLinkOf(port, next.game, matchId) };
  if (prev?.table.ask) await quietly('clearing a request', () => port.clearNotice(askKey(matchId)));
  if (next.status !== 'active') {
    if (prev?.status !== 'active') return;
    await quietly('clearing the turn item', () => port.clearNotice(turnKey(matchId)));
    await quietly('telling your partner', () => port.notifyPartner({ ...where, kind: 'info', key: overKey(matchId), ...overCopy(overKind(next, partner), { title, name }) }));
    return;
  }
  const before = prev ? awaiting(prev) : [];
  const after = awaiting(next);
  // an undo that takes the turn back also withdraws what it had sent
  if (prev && (!after.includes(me) || (before.includes(partner) && !after.includes(partner)))) {
    await quietly('clearing the turn item', () => port.clearNotice(turnKey(matchId)));
  }
  if (after.includes(partner) && !before.includes(partner)) {
    const copy = turnCopy({ title, name, fresh: prev === null, back: f.back, note: f.note, scores: next.table.scores });
    await quietly('sending "your turn"', () => port.notifyPartner({ ...where, kind: 'turn', key: turnKey(matchId), ...copy }));
  }
}

export async function sendAskNotice(port: TablePort, matchId: string, doc: TableMatchDoc): Promise<void> {
  const ask = doc.table.ask;
  if (!ask) return;
  const i = { title: catalogEntry(doc.game).title, name: port.me()?.name ?? 'Your partner' };
  const copy = ask.kind === 'draw' ? askCopy.draw(i) : askCopy.takeback(i);
  await quietly('sending a request', () =>
    port.notifyPartner({ feature: doc.game, link: matchLinkOf(port, doc.game, matchId), kind: 'info', key: askKey(matchId), ...copy }),
  );
}
