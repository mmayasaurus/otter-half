// Writing the documents of a shared round: creating it, sealing my half, and telling the world once it is revealed.
import { db, newId, now, type Member } from '@/core/sdk';
import { link } from '@/core/nav';
import { activity, notify } from '@/core/services';
import { recordFind, type Dictionary } from '@/kits/word-kit';
import { GEN_VERSION } from '@/kits/word-puzzle-kit';
import { DuoError, ensurePuzzle, raftDayKey, saveGhost, wordMoment, type GhostRun, type SealedHandle } from '@/kits/word-duo-kit';
import { COLL, ID, LOCAL, noticeKey, RACK_SECONDS, UNTANGLE_CEILING_MS } from '../config';
import { STYLE_LABEL } from '../data/copy';
import { chartFor, isCatch, isCleanSweep, makeRackPayload } from '../logic/rack';
import { compareLists, echoTier, longestOf, rawScore, roundOutcome, summariseRack, TOP_TIER } from '../logic/score';
import type { FlotsamEntry, RackPayload, RecordsDoc, RoundDoc, RunDoc, Setup, UntangleEntry, UntanglePayload } from '../logic/types';
import { compareUntangle, makeUntangle, summariseUntangle } from '../logic/untangle';
import { knotsKey, playedAt, playPath, rackKey, resultPath, runIdOf } from '../logic/views';
import { dropLocal } from './local';

/** Extras (notices, rewards) must never break a game: say so in the console and carry on. */
export async function extra(what: string, job: () => Promise<unknown>): Promise<void> {
  try {
    await job();
  } catch (err) {
    console.warn(`word-flotsam: ${what} did not go through`, err);
  }
}

export const puzzleOpts = (dict: Dictionary | null) => ({ kind: 'round', genVersion: GEN_VERSION, dictVersion: dict?.version ?? '' });

export async function createRound({ kind, style, way }: Setup, dict: Dictionary, me: Member): Promise<{ id: string; round: RoundDoc }> {
  const id = newId();
  const { payload } = kind === 'rack'
    ? await ensurePuzzle<RackPayload>(ID, rackKey(id), (seed) => makeRackPayload(dict, seed), puzzleOpts(dict))
    : await ensurePuzzle<UntanglePayload>(ID, knotsKey(id), (seed) => makeUntangle(dict, seed), puzzleOpts(dict));
  const round: RoundDoc = {
    v: 1, kind, name: payload.name, style: kind === 'rack' ? style : null, way: kind === 'rack' ? way : 'ghost', createdBy: me.id, createdAt: now(), status: 'open',
  };
  await db.set<RoundDoc>(COLL.rounds, id, round);
  return { id, round };
}

/** Live "Another rack": the first of us to ask lays it out, and both end up in the same room. */
export async function createNext(roundId: string, setup: Setup, dict: Dictionary, me: Member): Promise<string> {
  const { id } = await createRound(setup, dict, me);
  let next = id;
  await db.update<RoundDoc>(COLL.rounds, roundId, (cur) => {
    if (!cur) return cur;
    next = cur.next ?? id;
    return cur.next === undefined ? { ...cur, next: id } : cur;
  });
  if (next !== id) await db.del(COLL.rounds, id);
  return next;
}

export interface RoundRef {
  roundId: string;
  round: RoundDoc;
  me: Member;
  partner: Member | null;
}

export async function startRun({ roundId, me }: Pick<RoundRef, 'roundId' | 'me'>, way: RunDoc['way'], startedAt: number, seconds = UNTANGLE_CEILING_MS / 1000): Promise<void> {
  await db.set<RunDoc>(COLL.runs, runIdOf(roundId, me.id), { round: roundId, member: me.id, way, startedAt, endsAt: startedAt + seconds * 1000 });
}

// ---- sealing ----------------------------------------------------------------------------------------------------------

const sealing = new Map<string, Promise<void>>();

/** Seals my half: entry first, ghost second, then the open documents. Safe to call twice. */
export function sealRun<R>(ref: RoundRef, submit: SealedHandle<R>['submit'], entry: R, ghost: GhostRun | null): Promise<void> {
  let job = sealing.get(ref.roundId);
  if (!job) {
    job = sealOnce(ref, submit, entry, ghost).finally(() => sealing.delete(ref.roundId));
    sealing.set(ref.roundId, job);
  }
  return job;
}

async function sealOnce<R>(ref: RoundRef, submit: SealedHandle<R>['submit'], entry: R, ghost: GhostRun | null): Promise<void> {
  let mine = true;
  let paired = false;
  try {
    ({ completedPair: paired } = await submit(entry));
  } catch (err) {
    // Another device of mine was first: that entry stands.
    if (!(err instanceof DuoError && err.code === 'already-submitted')) throw err;
    mine = false;
  }
  if (mine && ghost) await extra('saving the ghost', () => saveGhost(ID, ref.roundId, ghost, { keep: true, notify: false }));
  await markPlayed(ref);
  if (mine) await extra('the round notice', () => tellPartner(ref, paired));
}

/** Run and round in one write: a phone that closes in between must not leave a round that is played in one of them only. */
async function markPlayed({ roundId, me }: RoundRef): Promise<void> {
  const at = now();
  await db.batch([
    { op: 'merge', coll: COLL.runs, id: runIdOf(roundId, me.id), patch: { submittedAt: at } },
    { op: 'merge', coll: COLL.rounds, id: roundId, patch: { played: { [me.id]: at } } },
  ]);
  await dropLocal(LOCAL.draft(roundId));
}

/** My entry is sealed, but the app closed before the round heard of it: says so now, and tells the partner. */
export async function finishSealing(ref: RoundRef, paired: boolean): Promise<void> {
  const known = db.get<RoundDoc>(COLL.rounds, ref.roundId)?.data ?? ref.round;
  if (sealing.has(ref.roundId) || playedAt(known, ref.me.id) !== null) return;
  await markPlayed(ref);
  await extra('the round notice', () => tellPartner(ref, paired));
}

const lineOf = (round: RoundDoc): string => `${round.name}${round.style ? ` · ${STYLE_LABEL[round.style]}` : ''}`;

export async function tellPartner({ roundId, round, me, partner }: RoundRef, paired: boolean): Promise<void> {
  // Whatever reminded me of this round has done its work.
  await notify.clear(noticeKey(roundId, me.id));
  // "The haul is in" is the kit's own notice. In a live round the partner is sealing theirs at this very moment.
  if (paired || !partner || db.get<RunDoc>(COLL.runs, runIdOf(roundId, partner.id))) return;
  const knots = round.kind === 'untangle';
  await notify.partner({
    feature: ID, kind: 'turn', title: knots ? `${me.name} untangled ten` : `${me.name} left a ghost on the tideline`,
    body: knots ? 'Same ten are waiting for you.' : `${lineOf(round)}. Race it whenever.`,
    link: link(ID, playPath(roundId, round)), key: noticeKey(roundId, partner.id),
  });
}

/** Once per round: the inbox item now carries my tease, and so does the feed. */
export async function sendChallenge({ roundId, round, me, partner }: RoundRef, tease: string | null): Promise<void> {
  if (!partner || (db.get<RoundDoc>(COLL.rounds, roundId)?.data ?? round).challenge) return;
  await db.merge<RoundDoc>(COLL.rounds, roundId, { challenge: { by: me.id, tease, at: now() } });
  const to = link(ID, playPath(roundId, round));
  await extra('the challenge notice', () => notify.partner({
    feature: ID, kind: 'turn', title: `${me.name} sent you a Flotsam challenge`, body: tease ?? lineOf(round), link: to, key: noticeKey(roundId, partner.id),
  }));
  await extra('the challenge card', () => activity.post({
    feature: ID, text: tease ? `left a Flotsam challenge: “${tease}”` : 'left a Flotsam challenge on the tideline', icon: '🪣', link: to, key: `${ID}:challenge:${roundId}`,
  }));
}

// ---- after the reveal ---------------------------------------------------------------------------------------------------

/** Writes the summary of a revealed round. The same from either phone. */
export async function saveSummary({ roundId, round, me, partner }: RoundRef, mine: FlotsamEntry | UntangleEntry, theirs: FlotsamEntry | UntangleEntry): Promise<void> {
  if (!partner || (round.summary && round.status === 'done')) return;
  const summary = 'words' in mine && 'words' in theirs
    ? summariseRack({ id: me.id, entry: mine }, { id: partner.id, entry: theirs }, round.style ?? 'clash')
    : 'times' in mine && 'times' in theirs
      ? summariseUntangle({ id: me.id, entry: mine }, { id: partner.id, entry: theirs })
      : null;
  if (summary) await db.merge<RoundDoc>(COLL.rounds, roundId, { summary, status: 'done' });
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

/** One phone speaks for both of us. True for the one that got the word, also when it has to start over. */
async function speakForBoth(roundId: string, meId: string): Promise<boolean> {
  const known = db.get<RoundDoc>(COLL.rounds, roundId)?.data?.pairReported;
  if (known !== undefined) return known === meId;
  let speaker: string | undefined;
  await db.update<RoundDoc>(COLL.rounds, roundId, (cur) => {
    if (!cur) return cur;
    speaker = cur.pairReported ?? meId;
    return cur.pairReported === undefined ? { ...cur, pairReported: meId } : cur;
  });
  return speaker === meId;
}

/** Personal records are written only once the words are public: the lobby shows the longest one to both. */
export async function saveRecords(meId: string, seen: { words?: readonly string[]; count?: number; catches?: number; raw?: number | null; untangleMs?: number; jointEcho?: number }): Promise<void> {
  await db.load(COLL.records);
  const old = db.get<RecordsDoc>(COLL.records, meId)?.data ?? {};
  const patch: Partial<RecordsDoc> = {};
  const top = longestOf(seen.words ?? []);
  if (seen.raw && seen.raw > (old.bestRaw ?? 0)) patch.bestRaw = seen.raw;
  if (seen.jointEcho && seen.jointEcho > (old.bestJointEcho ?? 0)) patch.bestJointEcho = seen.jointEcho;
  if (seen.untangleMs !== undefined && seen.untangleMs < (old.bestUntangleMs ?? Infinity)) patch.bestUntangleMs = seen.untangleMs;
  if (top.length > (old.longest?.w.length ?? 0)) patch.longest = { w: top, at: now() };
  if (Object.keys(patch).length > 0) await db.merge<RecordsDoc>(COLL.records, meId, patch);
  const words = seen.count ?? seen.words?.length ?? 0;
  if (words > 0) await db.inc(COLL.records, meId, 'words', words);
  if (seen.catches) await db.inc(COLL.records, meId, 'catches', seen.catches);
}

const bestRawOf = (raw: number, seconds: number): number | null => (seconds === RACK_SECONDS && raw > 0 ? raw : null);

/** Everything my phone has to say about a revealed rack, once. Fails offline and is tried again next visit. Answers with the Pearls it earned. */
export async function reportRack(ref: RoundRef, dict: Dictionary, rack: RackPayload, mine: FlotsamEntry, theirs: FlotsamEntry): Promise<number> {
  const { roundId, round, me, partner } = ref;
  const runId = runIdOf(roundId, me.id);
  if (!partner || isReported(COLL.runs, runId)) return 0;
  const style = round.style ?? 'clash';
  const cmp = compareLists(mine.words, theirs.words, style);
  const to = link(ID, resultPath(roundId, round));
  const raw = rawScore(mine.words);
  await wordMoment(ID, { type: 'finished', ref: roundId, mode: 'versus', outcome: roundOutcome(cmp.scoreA, cmp.scoreB), score: raw });
  const best = bestRawOf(raw, rack.seconds);
  const counted = db.get<RunDoc>(COLL.runs, runId)?.data?.fromSolo === true;
  if (best !== null) await wordMoment(ID, { type: 'best', key: 'raw', value: best, higherIsBetter: true });
  const joint = style === 'echo' ? cmp.scoreA + cmp.scoreB : 0;
  if (joint > 0) await wordMoment(ID, { type: 'best', key: 'echo-joint', value: joint, higherIsBetter: true });
  if (!counted && isCleanSweep(chartFor(dict, rack, mine.words))) {
    await activity.post({ feature: ID, text: 'swept a whole rack clean in Flotsam', icon: '🧹', link: to, key: `${ID}:sweep:${roundId}` });
  }

  let pearls = 0;
  const bothCaught = mine.catchAt !== null && theirs.catchAt !== null;
  const inStep = style === 'echo' && echoTier(cmp.shared.length) === TOP_TIER;
  if ((bothCaught || inStep) && (await speakForBoth(roundId, me.id))) {
    const day = raftDayKey(Math.max(mine.endedAt, theirs.endedAt));
    ({ pearls } = await wordMoment(ID, { type: 'together', ref: `day.${day}`, reason: bothCaught ? 'catch' : 'echo' }));
    if (bothCaught) {
      const whole = cmp.shared.find(isCatch);
      await activity.post({ feature: ID, text: whole ? `both hauled in ${whole.toUpperCase()}` : 'both found a whole seven-letter word in one rack', icon: '🪣', link: to, together: true, key: `${ID}:catch:${day}` });
    }
    if (inStep) {
      await activity.post({ feature: ID, text: `echoed ${cmp.shared.length} words in Flotsam`, icon: '🪣', link: to, together: true, key: `${ID}:echo:${roundId}` });
    }
  }
  if (await claimReport(COLL.runs, runId)) {
    await extra('saving records', () => saveRecords(me.id, { words: mine.words, ...(counted ? { count: 0 } : {}), catches: counted || mine.catchAt === null ? 0 : 1, raw: best, jointEcho: joint }));
  }
  return pearls;
}

export async function reportUntangle({ roundId, me, partner }: RoundRef, mine: UntangleEntry, theirs: UntangleEntry): Promise<number> {
  const runId = runIdOf(roundId, me.id);
  if (!partner || isReported(COLL.runs, runId)) return 0;
  await wordMoment(ID, { type: 'finished', ref: roundId, mode: 'versus', outcome: compareUntangle(mine.totalMs, theirs.totalMs) });
  await wordMoment(ID, { type: 'best', key: 'untangle', value: mine.totalMs, higherIsBetter: false });
  let pearls = 0;
  if (mine.skips + theirs.skips === 0 && (await speakForBoth(roundId, me.id))) {
    ({ pearls } = await wordMoment(ID, { type: 'together', ref: `day.${raftDayKey(Math.max(mine.endedAt, theirs.endedAt))}`, reason: 'untangle' }));
  }
  if (await claimReport(COLL.runs, runId)) await extra('saving records', () => saveRecords(me.id, { untangleMs: mine.totalMs }));
  return pearls;
}

/** Deep finds of a shared round go public only at the reveal, so the Raft's collection cannot give a word away. */
export async function shareFinds(dict: Dictionary, words: readonly string[]): Promise<void> {
  for (const word of words) if (dict.isDeepFind(word)) await recordFind(word, ID);
}

/** Three days without the partner: my half becomes a solo result and the round leaves both lobbies. */
export async function bankRound({ roundId, me, partner }: RoundRef, dict: Dictionary, entry: FlotsamEntry | UntangleEntry, seconds: number): Promise<void> {
  const runId = runIdOf(roundId, me.id);
  await extra('the solo result', async () => {
    if (isReported(COLL.runs, runId)) return;
    const rack = 'words' in entry ? entry : null;
    await wordMoment(ID, { type: 'finished', ref: roundId, mode: 'solo', ...(rack ? { score: rack.raw } : {}) });
    if (rack) await shareFinds(dict, rack.words);
    if (!(await claimReport(COLL.runs, runId))) return;
    if (rack) await saveRecords(me.id, { words: rack.words, catches: rack.catchAt === null ? 0 : 1, raw: bestRawOf(rack.raw, seconds) });
    else if ('totalMs' in entry) await saveRecords(me.id, { untangleMs: entry.totalMs });
  });
  // Last: until this is written the round stays open, and the button is still there if the app closed before it.
  await db.merge<RoundDoc>(COLL.rounds, roundId, { status: 'banked', bankedBy: me.id });
  if (partner) await extra('clearing the notice', () => notify.clear(noticeKey(roundId, partner.id)));
}

/** The kit sends this one, to whoever played first. */
export const revealNotice = (roundId: string, round: RoundDoc) => ({
  title: 'The haul is in', body: `${round.name}: come and see ${round.kind === 'untangle' ? 'whose paws were quicker' : 'who found what'}.`, link: link(ID, resultPath(roundId, round)),
});
