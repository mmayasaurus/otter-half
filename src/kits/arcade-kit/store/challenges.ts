// Challenges (spec 4.3): creating, dipping, settling and everything that follows a reveal.
import { newId, now, db } from '@/core/sdk';
import type { BatchOp, Doc } from '@/core/sdk';
import { activity, day, notify, stats } from '@/core/services';
import { findVariant, getGame, getVariant } from '../catalog';
import { feed, push } from '../copy';
import { ArcadeError, ChallengeError } from '../errors';
import type { BestDoc } from '../logic/bests';
import {
  CHALLENGE_LIFETIME_MS, CHALLENGE_XP, NO_ENTRIES, attemptsLeft, blindEntries, challengeView, chaseEntries, cleanNote, duelPayout,
  hasRoomFor, mayCall, mayWithdraw, nextChallengeActions, roleOf,
} from '../logic/challenge';
import type { ChallengeDoc, ChallengeEntries, ChallengeHeader, ChaseEntryDoc, Payout } from '../logic/challenge';
import { challengeLink } from '../logic/links';
import { outcomeIncs } from '../logic/rope';
import { compareScores, formatScore, isBetter, normalizeScore } from '../logic/scores';
import { challengeScope, docKey, sealedId } from '../logic/sealed';
import { newSeed } from '../logic/seeds';
import type { ChallengeEntry, ChallengeInput, ChallengeView, GhostBlob, MemberId } from '../types';
import { usableGhost, writeChallengeGhostOp } from './ghosts';
import { C, background, guarded, id, incOps, json, loadLocal, readData, readDoc, updateIf, who, whoOrNull } from './io';
import { sealNews, tellNews } from './quiet';
import { grantCouple, grantMine } from './rewards';
import { putVoid, readPair } from './sealed';
import { localRules, sweepNow, sweepSoon } from './signal';

export const CHALLENGE_COLLECTIONS = [C.challenges, C.entries, C.sealed] as const;
export const turnKey = (challengeId: string): string => `ak:ch:${challengeId}:turn`;
export const readyKey = (challengeId: string): string => `ak:ch:${challengeId}:rev`;
/** A revealed header without a payout this old means the phone that settled it never finished. */
const PAYOUT_LATE_MS = 15_000;
export const CLOSED_KEEP_MS = 30 * 86_400_000;

export function headerOf(doc: Doc<ChallengeDoc> | undefined): ChallengeHeader | undefined {
  if (!doc || doc.locked || !doc.data?.gameId || !findVariant(doc.data.gameId, doc.data.variantId)) return undefined;
  return { id: doc.id, createdBy: doc.createdBy, data: doc.data };
}

export const readHeader = (challengeId: string): ChallengeHeader | undefined =>
  headerOf(readDoc<ChallengeDoc>(C.challenges, challengeId));

export function listHeaders(): ChallengeHeader[] {
  return db.list<ChallengeDoc>(C.challenges).flatMap((doc) => headerOf(doc) ?? []);
}

export function readEntries(header: ChallengeHeader): ChallengeEntries {
  const w = whoOrNull();
  if (!w) return NO_ENTRIES;
  if (header.data.style === 'blind') return blindEntries(readPair<ChallengeEntry>(challengeScope(header.id)));
  return chaseEntries(
    readData<ChaseEntryDoc>(C.entries, `${header.id}.${w.me.id}`),
    w.partner ? readData<ChaseEntryDoc>(C.entries, `${header.id}.${w.partner.id}`) : undefined,
  );
}

export function viewOf(header: ChallengeHeader): ChallengeView {
  return challengeView(header, readEntries(header), whoOrNull()?.me.id ?? '');
}

export function readChallenge(challengeId: string): ChallengeView | undefined {
  const header = readHeader(challengeId);
  return header ? viewOf(header) : undefined;
}

// ---------------------------------------------------------------- creating

function sendTurn(view: Pick<ChallengeView, 'id' | 'gameId' | 'variantId' | 'style' | 'note'>, pace: number | undefined): void {
  const { me } = who();
  const game = getGame(view.gameId).title;
  const spec = getVariant(view.gameId, view.variantId).score;
  const blind = view.style === 'blind';
  background('challenge notification', () => notify.partner({
    feature: view.gameId, kind: 'turn', key: turnKey(view.id), link: challengeLink(view),
    title: blind ? push.blindTitle(me.name, game) : push.paceTitle(me.name, game, formatScore(spec, pace ?? 0)),
    body: view.note ?? (blind ? push.blindBody : push.paceBody),
  }));
}

/** Throws ChallengeError 'not-paired' | 'not-duel' | 'too-many'. Works offline. */
export async function createChallenge(input: ChallengeInput): Promise<ChallengeView> {
  const variant = getVariant(input.gameId, input.variantId);
  const { me, partner } = who();
  if (!partner) throw new ChallengeError('not-paired', 'Challenges need a partner on the Raft');
  if (!variant.duel) throw new ChallengeError('not-duel', `${input.variantId} cannot be used for a challenge`);
  await loadLocal(...CHALLENGE_COLLECTIONS, C.bests);
  if (!hasRoomFor(listHeaders(), me.id, input.gameId)) {
    throw new ChallengeError('too-many', 'Too many open challenges');
  }
  let first: ChallengeEntry | undefined;
  if (input.first) {
    const score = normalizeScore(input.first.score);
    if (score === null) throw new ArcadeError('bad-score', `Not a score: ${input.first.score}`);
    first = { score, durationMs: Math.max(0, Math.round(input.first.durationMs)), comfort: input.first.comfort, at: now() };
  }

  const challengeId = newId();
  const seed = input.seed ?? newSeed();
  const note = cleanNote(input.note);
  const data: ChallengeDoc = {
    gameId: input.gameId, variantId: input.variantId, seed, rulesVersion: input.rulesVersion,
    style: input.style, expiresAt: now() + CHALLENGE_LIFETIME_MS, status: 'open', ...(note ? { note } : {}),
  };
  const ops: BatchOp[] = [{ op: 'set', coll: C.challenges, id: id(challengeId), data: json(data) }];
  if (first) ops.push(...firstEntryOps(challengeId, input.style, first, me.id));
  const ghost = first && variant.ghost ? usableGhost(input.first?.ghost) : undefined;
  if (ghost) ops.push(writeChallengeGhostOp(challengeId, me.id, ghost));
  const run = first && { gameId: input.gameId, variantId: input.variantId, seed, score: first.score };
  if (run && input.style === 'blind') ops.push(...sealBestOps(run, challengeId, me.id));
  await db.batch(ops);
  if (run && input.style === 'blind') sealNews(run);
  else tellNews(); // a chase shows its pace, so there is nothing left to keep

  const view = readChallenge(challengeId) ?? challengeView({ id: challengeId, createdBy: me.id, data }, NO_ENTRIES, me.id);
  // A chase without a pace has nothing to play yet: the partner hears about it once the pace is set.
  if (input.style === 'blind' || first) sendTurn(view, first?.score);
  return view;
}

/**
 * The run that goes into the shell is also my best: the partner goes back to seeing the one before it until the pair
 * opens. A best that already belongs to another sealed pair stays with that pair.
 */
function sealBestOps(run: { gameId: string; variantId: string; seed: number; score: number }, challengeId: string, me: MemberId): BatchOp[] {
  const docId = id(run.gameId, run.variantId, me);
  const best = readData<BestDoc>(C.bests, docId);
  if (!best || best.hold || best.score !== run.score || best.seed !== run.seed) return [];
  return [{
    op: 'merge', coll: C.bests, id: docId,
    patch: json({ hold: challengeScope(challengeId), prev: best.before ?? null, before: null, until: null }),
  }];
}

function firstEntryOps(challengeId: string, style: 'blind' | 'chase', entry: ChallengeEntry, me: MemberId): BatchOp[] {
  if (style === 'blind') {
    const key = docKey(challengeScope(challengeId));
    return [{ op: 'set', coll: C.sealed, id: id(sealedId(key, me)), data: json({ v: entry, at: entry.at }), opts: { sealed: key } }];
  }
  const doc: ChaseEntryDoc = { challengeId, memberId: me, ...entry, tries: 1 };
  return [{ op: 'set', coll: C.entries, id: id(challengeId, me), data: json(doc) }];
}

// ---------------------------------------------------------------- dipping

/** Can a run with these facts count for this challenge right now? */
export function acceptsRun(
  header: ChallengeHeader | undefined, run: { gameId: string; variantId: string; seed: number; rulesVersion: number },
): 'yes' | 'no' | 'mismatch' {
  if (!header) return 'no';
  const d = header.data;
  if (d.gameId !== run.gameId || d.variantId !== run.variantId || d.seed !== run.seed) return 'mismatch';
  if (d.status !== 'open' || d.rulesVersion !== run.rulesVersion) return 'no';
  return challengeView(header, readEntries(header), who().me.id).canPlay ? 'yes' : 'no';
}

/** Spends one attempt. The caller has checked acceptsRun. */
export async function enterChallenge(header: ChallengeHeader, entry: ChallengeEntry, ghost: GhostBlob | undefined): Promise<void> {
  const { me } = who();
  const { style, gameId, variantId } = header.data;
  const mine = readData<ChaseEntryDoc>(C.entries, `${header.id}.${me.id}`);
  const ops: BatchOp[] = [];
  let counts = true;
  if (style === 'blind' || roleOf(header, me.id) === 'setter') ops.push(...firstEntryOps(header.id, style, entry, me.id));
  else {
    const docId = id(header.id, me.id);
    counts = isBetter(getVariant(gameId, variantId).score, entry.score, mine?.score);
    if (counts) ops.push({ op: 'merge', coll: C.entries, id: docId, patch: json({ challengeId: header.id, memberId: me.id, ...entry }) });
    ops.push({ op: 'inc', coll: C.entries, id: docId, field: 'tries', by: 1 });
  }
  if (ghost && counts) ops.push(writeChallengeGhostOp(header.id, me.id, ghost));
  await db.batch(ops);
  if (style === 'chase' && roleOf(header, me.id) === 'setter') {
    sendTurn({ id: header.id, gameId, variantId, style, note: header.data.note }, entry.score);
  }
  // The turn item is the answerer's. Clearing it from the setter's side would take it out of the partner's inbox.
  if (roleOf(header, me.id) === 'answerer' && attemptsLeft(header, readEntries(header), me.id) === 0) {
    background('clear turn', () => notify.clear(turnKey(header.id)));
  }
}

/** Chaser: "that's my best". Settles the challenge as soon as a phone is online. */
export async function callChallenge(challengeId: string): Promise<void> {
  await loadLocal(...CHALLENGE_COLLECTIONS);
  const header = readHeader(challengeId);
  if (!header) throw new ChallengeError('not-found', 'No such challenge');
  const { me } = who();
  if (!mayCall(header, readEntries(header), me.id)) throw new ChallengeError('not-allowed', 'There is nothing to call yet');
  await db.merge(C.entries, id(challengeId, me.id), { called: true });
  background('clear turn', () => notify.clear(turnKey(challengeId)));
  await sweepNow();
}

/** Setter: take an unanswered challenge back. Needs a connection. */
export async function withdrawChallenge(challengeId: string): Promise<void> {
  await loadLocal(...CHALLENGE_COLLECTIONS);
  const header = readHeader(challengeId);
  if (!header) throw new ChallengeError('not-found', 'No such challenge');
  const { me } = who();
  if (!mayWithdraw(header, readEntries(header), me.id)) throw new ChallengeError('not-allowed', 'It can no longer be taken back');
  await drift(challengeId, 'withdrawn');
  markChallengeSeen(challengeId);
  sweepSoon();
}

function drift(challengeId: string, reason: 'expired' | 'version' | 'withdrawn'): Promise<boolean> {
  return updateIf<ChallengeDoc>(C.challenges, challengeId, (cur) =>
    cur && cur.status === 'open' ? { ...cur, status: 'drifted', closeReason: reason, closedAt: now() } : undefined);
}

// ---------------------------------------------------------------- settling

/** Evaluate every open (and freshly closed) challenge once. Called by the sweep. */
export async function settleChallenges(): Promise<void> {
  const { me, partner } = who();
  for (const doc of [...db.list<ChallengeDoc>(C.challenges)]) {
    const header = headerOf(doc);
    if (!header) continue;
    const closedAge = header.data.status === 'open' ? 0 : now() - (header.data.closedAt ?? 0);
    if (closedAge > CLOSED_KEEP_MS) continue; // about to be pruned
    const entries = readEntries(header);
    const actions = nextChallengeActions(header, entries, {
      me: me.id, partner: partner?.id, now: now(), score: getVariant(header.data.gameId, header.data.variantId).score,
      localRulesVersion: localRules(header.data.gameId),
    });
    for (const action of actions) {
      if (action.type === 'void') await guarded(() => putVoid(challengeScope(header.id)));
      else if (action.type === 'drift') await guarded(() => drift(header.id, action.reason));
      else {
        const incs = outcomeIncs({ gameId: header.data.gameId, kind: 'versus', winner: action.winner }, day.weekKey(now()));
        const payDay = day.today();
        const taken = readData<PearlClaim>(C.outcomes, `pearl-${payDay}`);
        const reveal = (pearl?: boolean): Promise<'ok' | 'taken' | 'offline'> => guarded(() => db.batch([
          {
            op: 'merge', coll: C.challenges, id: id(header.id), opts: { ifRev: doc.rev },
            patch: {
              status: 'revealed', winner: action.winner, closedAt: now(), payDay, scores: action.scores,
              ...(pearl === undefined ? {} : { pearl }),
            },
          },
          ...(pearl ? [{
            op: 'set' as const, coll: C.outcomes, id: `pearl-${payDay}`, data: { challengeId: header.id, at: now() }, opts: { ifRev: 0 },
          }] : []),
          ...incOps(incs),
        ]));
        // The Pearl of the day goes in with the reveal, so an opened shell always knows whether it holds one. When another
        // duel has just taken it (or the header has moved on), the reveal goes in alone and afterReveal() finds out.
        let result = await reveal(!taken || taken.challengeId === header.id);
        if (result === 'taken') result = await reveal();
        if (result === 'ok') background('challenge reveal', () => afterReveal(header.id, true));
      }
    }
    if (header.data.status !== 'open') tidyClosed(header);
  }
}

/** `arcade-kit.outcomes/pearl-<day>`: the duel that has that day's Pearl. */
interface PearlClaim { challengeId: string; at: number; }

const tidied = new Set<string>();
const paying = new Set<string>();

function tidyClosed(header: ChallengeHeader): void {
  if (!tidied.has(header.id) && !header.data.seen?.[who().me.id]) {
    tidied.add(header.id);
    background('clear turn', () => notify.clear(turnKey(header.id)));
  }
  const { status, payout, closedAt } = header.data;
  if (status === 'revealed' && !payout && now() - (closedAt ?? 0) > PAYOUT_LATE_MS) {
    background('late challenge payout', () => afterReveal(header.id, false));
  }
}

/** The couple-level effects of a reveal. Every step is keyed, so running them twice changes nothing. */
async function afterReveal(challengeId: string, settledHere: boolean): Promise<void> {
  if (paying.has(challengeId)) return;
  paying.add(challengeId);
  try {
    const view = readChallenge(challengeId);
    const { me, partner } = who();
    if (!view || view.status !== 'revealed' || !partner || !view.mine || !view.theirs) return;
    const game = getGame(view.gameId);

    // Neither a push nor the feed holds up the payout: the shells may be opened a second from now.
    if (settledHere && view.mine.at >= view.theirs.at) {
      // The later dipper just finished; the other one has been waiting and deserves the news.
      background('challenge ready', () => notify.partner({
        feature: view.gameId, kind: 'info', key: readyKey(challengeId), link: challengeLink(view),
        title: push.challengeReady(game.title), body: push.challengeReadyBody,
      }));
    }
    background('duel feed line', () => activity.post({
      feature: view.gameId, icon: game.icon, together: true, link: challengeLink(view), key: routineFeedKey(view.gameId),
      text: feed.duel(game.title),
    }));
    const payDay = readHeader(challengeId)?.data.payDay ?? day.today();
    const claim = await claimPearl(payDay, challengeId);
    const couple = await grantCouple('challenge.both-played', {
      gameId: view.gameId, key: challengeId, today: payDay, pearl: claim !== 'theirs',
    });
    // Claimed earlier and already paid: the other phone paid it for this very duel and closed before it could say so.
    const pearls = couple.pearls || (claim === 'ours' ? 1 : 0);
    const payout: Payout = { ...duelPayout(pearls > 0), pearls, xp: couple.xp || CHALLENGE_XP };
    if (!readHeader(challengeId)?.data.payout) await db.merge(C.challenges, challengeId, { payout: { ...payout } });
  } finally {
    paying.delete(challengeId);
  }
}

/**
 * One Pearl a day goes to a duel. Which one is written down before it is paid, so whichever phone finishes the payout
 * knows whether the Pearl belongs on it: 'new' when this call wrote it, 'ours' when it already named this duel.
 */
async function claimPearl(payDay: string, challengeId: string): Promise<'new' | 'ours' | 'theirs'> {
  let owner: string | undefined;
  const written = await updateIf<PearlClaim>(C.outcomes, `pearl-${payDay}`, (cur) => {
    owner = cur?.challengeId;
    return cur ? undefined : { challengeId, at: now() };
  });
  return written ? 'new' : owner === challengeId ? 'ours' : 'theirs';
}

/** At most one routine arcade post per game per day. */
export const routineFeedKey = (gameId: string): string => `ak:feed:${gameId}:${day.today()}`;

// ---------------------------------------------------------------- watching

/** My own Shells and my own win/draw record, the first time this member opens the reveal. */
export async function claimReveal(view: ChallengeView): Promise<{ capped: boolean }> {
  if (view.status !== 'revealed' || !view.mine || !view.theirs) return { capped: false };
  const { me } = who();
  const spec = getVariant(view.gameId, view.variantId).score;
  const order = compareScores(spec, view.mine.score, view.theirs.score);
  background('duel stats', () => stats.record(view.gameId, {
    result: view.winner === 'tie' || order === 0 ? 'draw' : view.winner === me.id ? 'win' : 'loss',
    vs: 'partner', mode: 'duel', key: `ak:ch:${view.id}`,
  }));
  const { capped } = await grantMine('challenge.both-played', { gameId: view.gameId, key: view.id });
  return { capped };
}

export function markChallengeSeen(challengeId: string): void {
  background('mark challenge seen', async () => {
    await loadLocal(C.challenges);
    const header = readHeader(challengeId);
    if (!header || header.data.status === 'open') return;
    const { me } = who();
    if (!header.data.seen?.[me.id]) await db.merge(C.challenges, challengeId, { seen: { [me.id]: true } });
    await notify.clear(readyKey(challengeId));
    await notify.clear(turnKey(challengeId));
  });
}
