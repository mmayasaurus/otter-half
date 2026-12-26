// Writing the documents of a versus board: creating a set, sealing a run, and telling the world once it is revealed.
import { db, newId, now, type Member } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify } from '@/core/services';
import { recordFind, type Dictionary } from '@/kits/word-kit';
import { GEN_VERSION } from '@/kits/word-puzzle-kit';
import { DuoError, ensurePuzzle, raftDayKey, saveGhost, wordMoment, type SealedHandle } from '@/kits/word-duo-kit';
import { BOARDS, COLL, ID, LOCAL, noticeKey } from '../config';
import { STYLE_LABEL } from '../data/copy';
import { makeBoard } from '../logic/boards';
import { buildEntry, buildGhost, type Tally } from '../logic/round';
import { byLength, resultOf, rawScore, standingOf, summarise, wordsOf } from '../logic/score';
import type { BoardKind, BoardNo, BoardPayload, PoolDoc, RecordsDoc, RunDoc, SetDoc, Setup, TidepoolEntry } from '../logic/types';
import { bankable, boardNumbers, playedAt, roundIdOf, runIdOf } from '../logic/views';
import { dropLocal } from './local';

/** Extras (notices, rewards) must never break a game: say so in the console and carry on. */
export async function extra(what: string, job: () => Promise<unknown>): Promise<void> {
  try {
    await job();
  } catch (err) {
    console.warn(`word-tidepool: ${what} did not go through`, err);
  }
}

export const setBoardKey = (setId: string, n: number): string => `s.${setId}.${n}`;
export const poolBoardKey = (poolId: string): string => `c.${poolId}`;
export const boardOpts = (kind: 'set' | 'coop', dict: Dictionary | null) => ({ kind, genVersion: GEN_VERSION, dictVersion: dict?.version ?? '' });

/** Creates the set with its first board; the other boards follow in the background. */
export async function createSet(setup: Setup & { style: 'clash' | 'echo' }, dict: Dictionary, me: Member): Promise<string> {
  const setId = newId();
  const make = (n: number) =>
    ensurePuzzle<BoardPayload>(ID, setBoardKey(setId, n), (seed) => makeBoard(dict, seed, setup.board), boardOpts('set', dict));
  const first = await make(1);
  await db.set<SetDoc>(COLL.sets, setId, {
    v: 1, style: setup.style, board: setup.board, way: setup.way, length: setup.length, name: first.payload.name,
    createdBy: me.id, createdAt: now(), status: 'open',
  });
  if (setup.length === 3) void extra('filling the later pools', () => Promise.all([make(2), make(3)]));
  return setId;
}

export async function createPool(board: BoardKind, dict: Dictionary, me: Member, partner: Member | null): Promise<string> {
  const poolId = newId();
  const { payload } = await ensurePuzzle<BoardPayload>(ID, poolBoardKey(poolId), (seed) => makeBoard(dict, seed, board), boardOpts('coop', dict));
  await db.set<PoolDoc>(COLL.pools, poolId, {
    v: 1, board, name: payload.name, max: payload.maxCommonScore, createdBy: me.id, createdAt: now(), status: 'open',
  });
  if (partner) {
    void extra('the pool notice', () => notify.partner({
      feature: ID, kind: 'info', title: "There's a pool to clear", body: `${payload.name} is open. Dip in when you like.`,
      link: link(ID, `/coop/${poolId}`), key: noticeKey('coop', poolId, partner.id),
    }));
  }
  return poolId;
}

export interface BoardRef {
  setId: string;
  n: BoardNo;
  set: SetDoc;
  me: Member;
  partner: Member | null;
}

export async function startRun({ setId, n, me }: BoardRef, way: RunDoc['way'], startedAt: number, seconds: number): Promise<void> {
  const round = roundIdOf(setId, n);
  await db.set<RunDoc>(COLL.runs, runIdOf(round, me.id), { round, member: me.id, way, startedAt, endsAt: startedAt + seconds * 1000 });
}

export interface Finish {
  tally: Tally;
  asked: readonly string[];
  startedAt: number;
  endedAt: number;
  endedBy: TidepoolEntry['endedBy'];
  dictVersion: string;
}

const sealing = new Map<string, Promise<void>>();

/** Seals my run: entry first, ghost second, then the open documents. Safe to call twice. */
export function sealRun(ref: BoardRef, submit: SealedHandle<TidepoolEntry>['submit'], done: Finish): Promise<void> {
  const round = roundIdOf(ref.setId, ref.n);
  let job = sealing.get(round);
  if (!job) {
    job = sealOnce(ref, round, submit, done).finally(() => sealing.delete(round));
    sealing.set(round, job);
  }
  return job;
}

async function sealOnce(ref: BoardRef, round: string, submit: SealedHandle<TidepoolEntry>['submit'], done: Finish): Promise<void> {
  const { setId, n, me, partner } = ref;
  let mine = true;
  let paired = false;
  try {
    ({ completedPair: paired } = await submit(buildEntry(done.tally, done)));
  } catch (err) {
    // Another device of mine was first: that entry stands.
    if (!(err instanceof DuoError && err.code === 'already-submitted')) throw err;
    mine = false;
  }
  if (mine) {
    const run = buildGhost(done.tally, me.id, done.endedAt - done.startedAt);
    await extra('saving the ghost', () => saveGhost(ID, round, run, { keep: true, notify: false }));
  }
  await markPlayed(ref, round);
  if (mine && partner) await extra('the round notice', () => tellPartner(ref, partner, paired));
}

/** Run and set in one write: a phone that closes in between must not leave a board that is played in one of them only. */
async function markPlayed({ setId, n, me }: BoardRef, round: string): Promise<void> {
  const at = now();
  await db.batch([
    { op: 'merge', coll: COLL.runs, id: runIdOf(round, me.id), patch: { submittedAt: at } },
    { op: 'merge', coll: COLL.sets, id: setId, patch: { played: { [me.id]: { [String(n)]: at } } } },
  ]);
  await dropLocal(LOCAL.draft(round));
}

/** My entry is sealed, but the app closed before the set heard of it: says so now, and tells the partner. */
export async function finishSealing(ref: BoardRef, paired: boolean): Promise<void> {
  const round = roundIdOf(ref.setId, ref.n);
  const known = db.get<SetDoc>(COLL.sets, ref.setId)?.data ?? ref.set;
  if (sealing.has(round) || playedAt(known, ref.me.id, ref.n) !== null) return;
  await markPlayed(ref, round);
  const { partner } = ref;
  if (partner) await extra('the round notice', () => tellPartner(ref, partner, paired));
}

async function tellPartner({ setId, n, set, me }: BoardRef, partner: Member, paired: boolean): Promise<void> {
  const fresh = db.get<SetDoc>(COLL.sets, setId)?.data ?? set;
  if (paired) {
    await notify.partner({
      feature: ID, kind: 'info', title: 'Results are in', body: `${set.name}: come and see who netted what.`,
      link: link(ID, `/set/${setId}/b/${n}/result`), key: noticeKey('reveal', setId, partner.id),
    });
    // Their ghost has been raced; the reminder goes once I have caught up with every board they played.
    if (boardNumbers(fresh).every((k) => playedAt(fresh, partner.id, k) === null || playedAt(fresh, me.id, k) !== null)) {
      await notify.clear(noticeKey('ghost', setId, me.id));
    }
    return;
  }
  // In a live round the partner is sealing theirs at this very moment: nothing to announce.
  if (db.get<RunDoc>(COLL.runs, runIdOf(roundIdOf(setId, n), partner.id))) return;
  await notify.partner({
    feature: ID, kind: 'turn', title: `${me.name} left a ghost in the Tidepool`,
    body: `${set.name} · ${BOARDS[set.board].label} · ${STYLE_LABEL[set.style]}. Race it whenever.`,
    link: link(ID, `/set/${setId}`), key: noticeKey('ghost', setId, partner.id),
  });
}

/** Writes the summary of a revealed board and, when it settles the set, the result. The same from either phone. */
export async function saveSummary({ setId, n, set, me, partner }: BoardRef, mine: TidepoolEntry, theirs: TidepoolEntry): Promise<void> {
  if (!partner) return;
  const boards = { ...set.boards, [String(n)]: summarise({ id: me.id, words: wordsOf(mine) }, { id: partner.id, words: wordsOf(theirs) }, set.style) };
  const patch: Partial<SetDoc> = {};
  if (!set.boards?.[String(n)]) patch.boards = { [String(n)]: boards[String(n)] };
  if (!set.result) {
    const result = resultOf(standingOf({ length: set.length, boards }, [me.id, partner.id]), Math.max(mine.endedAt, theirs.endedAt));
    if (result) Object.assign(patch, { result, status: 'done' });
  }
  if (Object.keys(patch).length > 0) await db.merge<SetDoc>(COLL.sets, setId, patch);
}

const better = (a: number | undefined, b: number): number => Math.max(a ?? 0, b);

/** Personal records are written only once a word is public: the lobby shows the longest one to both. */
export async function saveRecords(meId: string, board: BoardKind, words: readonly string[], raw: number | null, more: Partial<RecordsDoc> = {}): Promise<void> {
  await db.load(COLL.records);
  const old = db.get<RecordsDoc>(COLL.records, meId)?.data ?? {};
  const top = [...words].sort(byLength)[0];
  const patch: Partial<RecordsDoc> = { ...more };
  if (raw !== null && raw > (old.bestRaw?.[board] ?? 0)) patch.bestRaw = { [board]: raw };
  if (top && top.length > (old.longest?.w.length ?? 0)) patch.longest = { w: top, at: now() };
  if (Object.keys(patch).length > 0) await db.merge<RecordsDoc>(COLL.records, meId, patch);
  if (words.length > 0) await db.inc(COLL.records, meId, 'words', words.length);
}

export const isReported = (coll: string, id: string): boolean => db.get<{ reported?: boolean }>(coll, id)?.data?.reported === true;

/**
 * Sets a once-only flag on a document of mine. Only the call that made the change gets `true`.
 * Rewards, stats and feed lines carry their own keys and may be sent twice, so they go BEFORE this: an app that closes
 * half way starts over next time. Counting words may not, so that comes after.
 */
export async function claimReport(coll: string, id: string): Promise<boolean> {
  if (isReported(coll, id)) return false;
  let first = false;
  await db.update<{ reported?: boolean }>(coll, id, (cur) => {
    first = cur !== undefined && cur.reported !== true;
    return first && cur ? { ...cur, reported: true } : cur;
  });
  return first;
}

/** Everything my phone has to say about a revealed board, once. Fails offline and is tried again next visit. */
export async function reportBoard(ref: BoardRef, mine: TidepoolEntry, theirs: TidepoolEntry): Promise<void> {
  const { setId, n, set, me, partner } = ref;
  const round = roundIdOf(setId, n);
  const runId = runIdOf(round, me.id);
  if (!partner || isReported(COLL.runs, runId)) return;
  const words = wordsOf(mine);
  const board = summarise({ id: me.id, words }, { id: partner.id, words: wordsOf(theirs) }, set.style);
  const raw = board.raw[me.id];
  const outcome = board.winner === 'draw' ? 'draw' : board.winner === me.id ? 'win' : 'loss';
  await wordMoment(ID, { type: 'finished', ref: round, mode: 'versus', outcome, score: raw });
  if (raw > 0) await wordMoment(ID, { type: 'best', key: `raw-${set.board}`, value: raw, higherIsBetter: true });

  const old = db.get<RecordsDoc>(COLL.records, me.id)?.data ?? {};
  const more: Partial<RecordsDoc> = {};
  if (set.style === 'echo') {
    const joint = board.score[me.id] + board.score[partner.id];
    more.mostEchoes = better(old.mostEchoes, board.shared);
    more.echoJoint = { [set.board]: better(old.echoJoint?.[set.board], joint) };
    if (joint > 0) await wordMoment(ID, { type: 'best', key: `echo-joint-${set.board}`, value: joint, higherIsBetter: true });
    const today = raftDayKey();
    if (board.shared >= 6 && old.echoDay !== today) {
      more.echoDay = today;
      await wordMoment(ID, { type: 'together', ref: `echo.${today}`, reason: 'echo' });
    }
    if (board.shared >= 10) {
      await wordMoment(ID, { type: 'milestone', key: `mind:${round}`, feedText: `echoed ${board.shared} words in the Tidepool`, link: link(ID, `/set/${setId}/b/${n}/result`), icon: '🌊', together: true });
    }
  }
  // The other boards may have been summed up by the partner's phone since this screen opened.
  const fresh = db.get<SetDoc>(COLL.sets, setId)?.data ?? set;
  await reportSet(ref, { ...fresh, boards: { ...fresh.boards, [String(n)]: board } });
  if (await claimReport(COLL.runs, runId)) await extra('saving records', () => saveRecords(me.id, set.board, words, raw, more));
}

async function reportSet({ setId, me, partner }: BoardRef, set: SetDoc): Promise<void> {
  if (set.length !== 3 || !partner) return;
  const result = resultOf(standingOf(set, [me.id, partner.id]), 0);
  if (!result || (result.winner !== 'draw' && result.winner !== me.id)) return;
  const best = Object.values(set.boards ?? {}).map((b) => b.best[me.id] ?? '').sort(byLength)[0];
  const text = result.winner === 'draw'
    ? 'drew a Tidepool set · in sync'
    : `won a Tidepool set ${result.wins[me.id]}–${result.wins[partner.id]}${best ? ` · best word ${best.toUpperCase()}` : ''}`;
  await wordMoment(ID, { type: 'milestone', key: `set:${setId}`, feedText: text, link: link(ID, `/set/${setId}`), icon: '🌊', together: result.winner === 'draw' });
}

/** Deep finds of a versus round go public only at the reveal, so the shared collection cannot give a word away. */
export async function shareFinds(dict: Dictionary, words: readonly string[]): Promise<void> {
  for (const word of words) if (dict.isDeepFind(word)) await recordFind(word, ID);
}

/** Three days without the partner: my sealed boards become solo results and the set leaves both lobbies. */
export async function bankSet({ setId, set, me, partner }: Omit<BoardRef, 'n'>, entryOf: (roundId: string) => TidepoolEntry | null): Promise<void> {
  const boards = bankable(set, me.id, partner?.id ?? null, now());
  for (const n of boards) {
    const round = roundIdOf(setId, n);
    await extra('banking a pool', async () => {
      const runId = runIdOf(round, me.id);
      if (isReported(COLL.runs, runId)) return;
      const entry = entryOf(round);
      await wordMoment(ID, { type: 'finished', ref: round, mode: 'solo', score: entry?.raw });
      if ((await claimReport(COLL.runs, runId)) && entry) await saveRecords(me.id, set.board, wordsOf(entry), rawScore(wordsOf(entry)));
    });
  }
  // Last: until this is written the set stays open, and the button is still there if the app closed before it.
  await db.merge<SetDoc>(COLL.sets, setId, { status: 'banked', bankedBy: me.id });
  if (partner) {
    await extra('clearing the notice', () => notify.clear(noticeKey('ghost', setId, partner.id)));
  }
}
