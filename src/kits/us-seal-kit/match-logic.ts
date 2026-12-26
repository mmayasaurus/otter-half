// Blind match and overlap ranking: pure logic (spec 4.4).
import type { BatchOp, Json } from '@/core/sdk';
import { assertSealId, isSealId, latchId, privateVotesId, yesId } from './ids';
import type { MatchLatchDoc, MatchPrivateDoc, MatchYesDoc, MemberId, OverlapEntry, Vote } from './types';

export interface MatchSnapshot {
  myYes?: Partial<MatchYesDoc>;
  theirYes?: Partial<MatchYesDoc>;
  mine?: Partial<MatchPrivateDoc>;
  latch?: Partial<MatchLatchDoc>;
}

export interface MatchView {
  myVotes: Record<string, Vote>;
  queue: string[];
  mineLeft: number;
  matches: string[];
  matchedAt: Record<string, number>;
  newMatches: string[];
  done: boolean;
  /** mutual yeses the matches doc does not hold yet: the hook latches these */
  unlatched: string[];
  partnerDone: boolean;
}

type NumMap = Record<string, number>;
const nums = (m: unknown): NumMap => {
  const out: NumMap = {};
  if (m && typeof m === 'object') {
    for (const [k, v] of Object.entries(m as Record<string, unknown>)) if (typeof v === 'number') out[k] = v;
  }
  return out;
};
/** Option ids are the feature's own words: 'constructor' is a fine one, so never look them up with `in`. */
const has = (map: object, id: string): boolean => Object.hasOwn(map, id);
const byTimeDesc = (at: NumMap) => (a: string, b: string): number => (at[b]! - at[a]!) || (a < b ? -1 : a > b ? 1 : 0);
const byTimeAsc = (at: NumMap) => (a: string, b: string): number => (at[a]! - at[b]!) || (a < b ? -1 : a > b ? 1 : 0);

export function deriveMatch(snap: MatchSnapshot, optionIds: readonly string[]): MatchView {
  const yes = nums(snap.myYes?.yes);
  const no = nums(snap.mine?.no);
  const later = nums(snap.mine?.later);
  const seen = nums(snap.mine?.seen);
  const theirYes = nums(snap.theirYes?.yes);
  const matchedAt = nums(snap.latch?.at);

  // An option is in at most one of my maps; if two devices disagreed, yes beats no beats later.
  const myVotes: Record<string, Vote> = {};
  for (const id of Object.keys(later)) myVotes[id] = 'later';
  for (const id of Object.keys(no)) myVotes[id] = 'no';
  for (const id of Object.keys(yes)) myVotes[id] = 'yes';

  const matches = Object.keys(matchedAt).sort(byTimeDesc(matchedAt));
  const unlatched = Object.keys(yes).filter((id) => has(theirYes, id) && !has(matchedAt, id)).sort();
  const newMatches = matches.filter((id) => !has(seen, id));

  const options = dedupe(optionIds);
  const undecided = options.filter((id) => !has(myVotes, id) && !has(matchedAt, id));
  const laters = options.filter((id) => has(myVotes, id) && myVotes[id] === 'later' && !has(matchedAt, id)).sort(byTimeAsc(later));
  const queue = [...undecided, ...laters];

  return {
    myVotes, queue, mineLeft: queue.length, matches, matchedAt, newMatches,
    done: options.length > 0 && queue.length === 0,
    unlatched, partnerDone: typeof snap.theirYes?.doneAt === 'number',
  };
}

/** Each option once. A bad id throws: left out silently, the card would be missing from the pile for no visible reason. */
function dedupe(ids: readonly string[]): string[] {
  const out = [...new Set(ids)];
  for (const id of out) assertSealId(id, 'option id');
  return out;
}

export interface MatchCtx { coll: string; deckId: string; me: MemberId; now: number }

const yesPatch = (c: MatchCtx, patch: Record<string, Json>): BatchOp => ({
  op: 'merge', coll: c.coll, id: yesId(c.deckId, c.me),
  patch: { v: 1, kind: 'yes', sealed: true, deckId: c.deckId, by: c.me, ...patch },
});
const privatePatch = (c: MatchCtx, patch: Record<string, Json>): BatchOp => ({
  op: 'merge', coll: c.coll, id: privateVotesId(c.deckId, c.me),
  patch: { v: 1, kind: 'mine', deckId: c.deckId, ...patch }, opts: { private: true },
});

/** One plain batch per vote. Unknown and already-matched options are ignored (empty plan). */
export function planVote(snap: MatchSnapshot, optionIds: readonly string[], c: MatchCtx, optionId: string, v: Vote | null): BatchOp[] {
  if (!optionIds.includes(optionId) || !isSealId(optionId)) return [];
  if (has(nums(snap.latch?.at), optionId)) return [];
  const at = (kind: Vote): Json => (v === kind ? c.now : null);
  return [
    yesPatch(c, { yes: { [optionId]: at('yes') } }),
    privatePatch(c, { no: { [optionId]: at('no') }, later: { [optionId]: at('later') } }),
  ];
}

/** Latches every mutual yes the matches doc is missing. A latched match stands for good. */
export function planLatch(view: MatchView, c: MatchCtx): BatchOp[] {
  if (view.unlatched.length === 0) return [];
  const at: Record<string, Json> = {};
  for (const id of view.unlatched) at[id] = c.now;
  return [{ op: 'merge', coll: c.coll, id: latchId(c.deckId), patch: { v: 1, kind: 'matches', deckId: c.deckId, at } }];
}

export function planAck(view: MatchView, c: MatchCtx, ids?: readonly string[]): BatchOp[] {
  const wanted = (ids ?? view.newMatches).filter((id) => view.newMatches.includes(id));
  if (wanted.length === 0) return [];
  const seen: Record<string, Json> = {};
  for (const id of wanted) seen[id] = c.now;
  return [privatePatch(c, { seen })];
}

/** Empties my yes doc and my private doc. Latched matches stay (and stay acknowledged). */
export function planReset(snap: MatchSnapshot, c: MatchCtx): BatchOp[] {
  return [
    { op: 'set', coll: c.coll, id: yesId(c.deckId, c.me),
      data: { v: 1, kind: 'yes', sealed: true, deckId: c.deckId, by: c.me, yes: {} } },
    { op: 'set', coll: c.coll, id: privateVotesId(c.deckId, c.me), opts: { private: true },
      data: { v: 1, kind: 'mine', deckId: c.deckId, no: {}, later: {}, seen: nums(snap.mine?.seen) } },
  ];
}

/** With shareDone: keeps `doneAt` on my yes doc in step with `done`. Empty when nothing needs writing. */
export function planShareDone(snap: MatchSnapshot, view: MatchView, c: MatchCtx): BatchOp[] {
  const has = typeof snap.myYes?.doneAt === 'number';
  if (view.done === has) return [];
  return [yesPatch(c, { doneAt: view.done ? c.now : null })];
}

// ------------------------------------------------------------------------------------------- overlap ranking

/**
 * Fair ranking of two private orderings (best first, possibly partial). Mutual choices first, then the highest
 * combined points, then the most balanced, then id. Symmetric in a and b apart from the swapped rank fields.
 */
export function overlapRank(a: string[], b: string[]): OverlapEntry[] {
  const ua = [...new Set(a)];
  const ub = [...new Set(b)];
  const ids = [...new Set([...ua, ...ub])];
  const n = ids.length;
  const entries = ids.map((id) => {
    const ia = ua.indexOf(id);
    const ib = ub.indexOf(id);
    const pa = ia < 0 ? 0 : n - ia;
    const pb = ib < 0 ? 0 : n - ib;
    return {
      entry: { id, score: pa + pb, mutual: ia >= 0 && ib >= 0, a: ia < 0 ? null : ia + 1, b: ib < 0 ? null : ib + 1 },
      gap: Math.abs(pa - pb),
    };
  });
  entries.sort((x, y) =>
    Number(y.entry.mutual) - Number(x.entry.mutual)
    || y.entry.score - x.entry.score
    || x.gap - y.gap
    || (x.entry.id < y.entry.id ? -1 : x.entry.id > y.entry.id ? 1 : 0));
  return entries.map((e) => e.entry);
}

function gapOf(e: OverlapEntry, n: number): number {
  const pa = e.a === null ? 0 : n - (e.a - 1);
  const pb = e.b === null ? 0 : n - (e.b - 1);
  return Math.abs(pa - pb);
}

/** Every id tied for first place: same `mutual`, `score` and balance as the first entry. */
export function overlapWinners(ranked: OverlapEntry[]): string[] {
  const first = ranked[0];
  if (!first) return [];
  const n = ranked.length;
  const gap = gapOf(first, n);
  return ranked.filter((e) => e.mutual === first.mutual && e.score === first.score && gapOf(e, n) === gap).map((e) => e.id);
}
