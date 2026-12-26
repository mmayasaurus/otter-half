// Everything Kelp Code stores and sends (spec 5). The only file that touches the Match kit's actions and the documents.
import { useEffect, useMemo, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { matchActions, overKey, turnKey, useMatch, useMatches } from '@/core/match';
import type { MatchDoc } from '@/core/match';
import { ConflictError, OfflineError, db, newId, now, session, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { BatchOp, Doc, Member } from '@/core/sdk';
import { activity, notify, useInbox } from '@/core/services';
import { loadDictionary, recordFind, sealWord } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { wordMoment } from '@/kits/word-duo-kit';
import { owns, resultLine, t } from './copy';
import { MODULE_ID, game } from './game';
import {
  PLATE_MAX, guessId, guessRun, hiddenWord, letGoId, mayNudge, other, plate, seatBoard, verdictFor,
} from './rules';
import type { BoardView, DuelCfg, Flags, GuessDoc, Invite, KelpConfig, KelpMove, KelpState, SeatIndex, Secret, Verdict } from './rules';

export const COLL = {
  invites: `${MODULE_ID}.invites`,
  secrets: `${MODULE_ID}.secrets`,
  guesses: `${MODULE_ID}.guesses`,
  flags: `${MODULE_ID}.flags`,
  practice: `${MODULE_ID}.practice`,
  matches: game.collection,
} as const;

type KelpMatch = MatchDoc<KelpState, KelpMove, KelpConfig>;
export type InviteDoc = Doc<Invite>;
const actions = matchActions(game);

const inviteKey = (id: string) => `${MODULE_ID}:inv:${id}`;
const nudgeKey = (id: string) => `${MODULE_ID}:nudge:${id}`;

const report = (what: string) => (error: unknown) => console.warn(`${MODULE_ID}: ${what}`, error);

// ---- reading ----------------------------------------------------------------------------------------------------

export interface Duel {
  id: string;
  state: KelpState;
  live: boolean;
  calledOff: boolean;
  mySeat: SeatIndex;
  mine: BoardView;
  theirs: BoardView;
  /** null while the duel is running. */
  verdict: Verdict | null;
  flags: Flags;
  seen: boolean;
  /** We have both watched the reveal: nothing about it is a secret any more. */
  bothSeen: boolean;
  startedAt: number;
  finishedAt: number;
  /** When I last did something here: the start of a wait, for nudges. */
  myLastMoveAt: number;
}

export interface Shore {
  loading: boolean;
  /** Every duel, newest first. */
  duels: Duel[];
  invitesToMe: InviteDoc[];
  myInvites: InviteDoc[];
  plateFull: boolean;
}

function toDuel(doc: Doc<KelpMatch>, meId: string, guesses: ReadonlyMap<string, Doc<GuessDoc>>, data: ReadonlyMap<string, GuessDoc>, flags: ReadonlyMap<string, Flags>): Duel | null {
  const { state, status, result, players, startedAt, finishedAt } = doc.data;
  const seat = players.indexOf(meId);
  if (status === 'abandoned' || (seat !== 0 && seat !== 1)) return null;
  const mySeat: SeatIndex = seat;
  const run = guessRun(data, doc.id, mySeat);
  const lastId = run.letGo ? letGoId(doc.id, mySeat) : guessId(doc.id, mySeat, run.next - 1);
  const mineFlags = flags.get(`${doc.id}.${mySeat}`) ?? {};
  return {
    id: doc.id,
    state,
    live: status === 'active',
    calledOff: result?.reason === 'resign',
    mySeat,
    mine: seatBoard(state, mySeat, run),
    theirs: seatBoard(state, other(mySeat), guessRun(data, doc.id, other(mySeat))),
    verdict: result ? verdictFor(state, result, mySeat) : null,
    flags: mineFlags,
    seen: mineFlags.seenAt !== undefined,
    bothSeen: mineFlags.seenAt !== undefined && flags.get(`${doc.id}.${other(mySeat)}`)?.seenAt !== undefined,
    startedAt,
    finishedAt: finishedAt ?? 0,
    myLastMoveAt: guesses.get(lastId)?.updatedAt ?? startedAt,
  };
}

/** Everything both phones know about our duels, live. */
export function useShore(): Shore {
  const me = useMe();
  const matches = useCollection<KelpMatch>(COLL.matches);
  const invites = useCollection<Invite>(COLL.invites);
  const guesses = useCollection<GuessDoc>(COLL.guesses);
  const flags = useCollection<Flags>(COLL.flags);
  const loading = matches.loading || invites.loading || guesses.loading || flags.loading;

  const duels = useMemo(() => {
    const docs = new Map(guesses.docs.map((d) => [d.id, d]));
    const data = new Map(guesses.docs.map((d) => [d.id, d.data]));
    const seen = new Map(flags.docs.map((d) => [d.id, d.data]));
    return matches.docs
      .map((doc) => toDuel(doc, me.id, docs, data, seen))
      .filter((d) => d !== null)
      .sort((a, b) => Math.max(b.finishedAt, b.startedAt) - Math.max(a.finishedAt, a.startedAt));
  }, [matches.docs, guesses.docs, flags.docs, me.id]);

  return useMemo(() => ({
    loading,
    duels,
    invitesToMe: invites.docs.filter((d) => d.data.to === me.id && d.data.status === 'open'),
    myInvites: invites.docs.filter((d) => d.data.from === me.id && d.data.status !== 'accepted'),
    plateFull: plate(me.id, invites.docs.map((d) => d.data), duels.map((d) => ({ live: d.live, status: d.mine.status }))) >= PLATE_MAX,
  }), [loading, duels, invites.docs, me.id]);
}

/** False until the server has been asked for a collection once (at once when offline): "missing" means missing then. */
export function useAsked(coll: string): boolean {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setAsked(true);
    };
    db.load(coll).then(done, done);
    return () => {
      alive = false;
    };
  }, [coll]);
  return asked;
}

const secretId = (inviteId: string, side: 'a' | 'b') => `${inviteId}.${side}`;
const sideOf = (state: KelpState, member: string): 'a' | 'b' => (state.challenger === member ? 'a' : 'b');

/** What each seat hid, as far as this phone may read it: mine always, theirs once their phone has opened it. */
export function useSecrets(state: KelpState): [Secret | undefined, Secret | undefined] {
  const { docs } = useCollection<Secret>(COLL.secrets);
  return useMemo(() => {
    const of = (seat: SeatIndex) => {
      const doc = docs.find((d) => d.id === secretId(state.inviteId, sideOf(state, state.seats[seat].member)));
      return doc && !doc.locked ? doc.data : undefined;
    };
    return [of(0), of(1)];
  }, [docs, state]);
}

export async function myInviteWord(inviteId: string): Promise<Word | null> {
  await db.load(COLL.secrets).catch(report('secrets not loaded'));
  return db.get<Secret>(COLL.secrets, secretId(inviteId, 'a'))?.data.word ?? null;
}

// ---- playing ------------------------------------------------------------------------------------------------------

/** Plain, offline-safe writes: a guess never waits for the network. */
export function addGuess(duel: Duel, word: Word): void {
  const byId = new Map(db.list<GuessDoc>(COLL.guesses).map((d) => [d.id, d.data]));
  const { next } = guessRun(byId, duel.id, duel.mySeat);
  db.set(COLL.guesses, guessId(duel.id, duel.mySeat, next), { w: word }).catch(report('guess not stored'));
}

export function letGo(duel: Duel): void {
  db.set(COLL.guesses, letGoId(duel.id, duel.mySeat), { letGo: true }).catch(report('let-go not stored'));
}

export async function callOff(duel: Duel): Promise<string | null> {
  const res = await actions.resign(duel.id);
  return res.ok ? null : res.message;
}

// ---- hiding a word ------------------------------------------------------------------------------------------------

export interface HideInput { cfg: DuelCfg; word: Word; deep: boolean }
export type SendOutcome = { kind: 'sent' } | { kind: 'already' } | { kind: 'duel'; matchId: string } | { kind: 'later' };
export type AcceptOutcome = { kind: 'duel'; matchId: string } | { kind: 'later' } | { kind: 'gone' } | { kind: 'offline' };

function two(): { me: Member; partner: Member } {
  const { me, partner } = session.get();
  if (!me || !partner) throw new Error(`${MODULE_ID}: a duel needs both partners`);
  return { me, partner };
}

const secretOf = ({ word, deep }: HideInput): Secret => ({ word, deep, setAt: now() });

function noticeInvite(id: string, invite: Invite, me: Member): void {
  notify.partner({
    feature: MODULE_ID, kind: 'turn', key: inviteKey(id), link: link(MODULE_ID, `/i/${id}`),
    title: t('noticeInvite', { me: me.name }), body: t('noticeInviteBody', { n: invite.cfg.length }),
  }).catch(report('invite notice not sent'));
}

async function sendPlain(input: HideInput, rematchOf?: string): Promise<SendOutcome> {
  const { me, partner } = two();
  const id = newId();
  const invite = newInvite(input, me, partner, rematchOf);
  await db.set(COLL.secrets, secretId(id, 'a'), secretOf(input), { private: true });
  await db.set(COLL.invites, id, invite);
  noticeInvite(id, invite, me);
  return { kind: 'sent' };
}

function newInvite({ cfg, word, deep }: HideInput, me: Member, partner: Member, rematchOf?: string): Invite {
  return {
    cfg, from: me.id, to: partner.id, sealed: sealWord(word, newId()), deep, status: 'open', sentAt: now(),
    ...(rematchOf ? { rematchOf } : {}),
  };
}

/**
 * Sends a word. A rematch uses one shared id, so when both partners ask for the same rematch exactly one duel comes of
 * it and the second word becomes the answer to the first.
 */
export async function sendInvite(input: HideInput, rematchOf?: string): Promise<SendOutcome> {
  if (!rematchOf) return sendPlain(input);
  const { me, partner } = two();
  const id = `r-${rematchOf}`;
  // An id is only good for one duel: its secrets have been opened since, and a document that is open stays open.
  await db.load(COLL.matches);
  if (db.list<KelpMatch>(COLL.matches).some((d) => d.data.config.inviteId === id)) return sendPlain(input, rematchOf);
  const invite = newInvite(input, me, partner, rematchOf);
  try {
    // Invite first here: until it is mine, the secret's id may still turn out to be my partner's.
    await db.set(COLL.invites, id, invite, { ifRev: 0 });
  } catch (error) {
    if (error instanceof OfflineError) return sendPlain(input, rematchOf);
    if (!(error instanceof ConflictError)) throw error;
    await db.load(COLL.invites);
    const theirs = db.get<Invite>(COLL.invites, id);
    if (theirs?.data.status === 'open' && theirs.data.from === me.id) return { kind: 'already' };
    if (theirs?.data.status === 'open' && theirs.data.cfg.length === input.cfg.length) {
      const answer = await acceptInvite(theirs, input);
      if (answer.kind === 'duel' || answer.kind === 'later') return answer;
    }
    return sendPlain(input, rematchOf);
  }
  await db.set(COLL.secrets, secretId(id, 'a'), secretOf(input), { private: true });
  noticeInvite(id, invite, me);
  return { kind: 'sent' };
}

/** Answers an invite with my own word and starts the duel (spec 5.5). */
export async function acceptInvite(invite: InviteDoc, input: HideInput): Promise<AcceptOutcome> {
  const reply = { sealed: sealWord(input.word, newId()), deep: input.deep };
  const mine = secretId(invite.id, 'b');
  await db.set(COLL.secrets, mine, secretOf(input), { private: true });
  let doc: InviteDoc | undefined = invite;
  // A nudge can bump the invite's revision while I type, so an open one is simply tried again.
  for (let attempt = 0; doc?.data.status === 'open' && attempt < 3; attempt++) {
    try {
      const accepted: InviteDoc = await db.merge<Invite>(COLL.invites, doc.id, { status: 'accepted', reply }, { ifRev: doc.rev });
      const matchId = await startDuel(doc.id, { ...accepted.data, status: 'accepted', reply });
      return matchId ? { kind: 'duel', matchId } : { kind: 'later' };
    } catch (error) {
      if (error instanceof OfflineError) {
        await db.del(COLL.secrets, mine);
        return { kind: 'offline' };
      }
      if (!(error instanceof ConflictError)) throw error;
      await db.load(COLL.invites);
      doc = db.get<Invite>(COLL.invites, invite.id);
    }
  }
  await db.del(COLL.secrets, mine);
  return { kind: 'gone' };
}

const starting = new Map<string, Promise<string | null>>();

/** Creates the match of an accepted invite, once. Resolves null when the server is out of reach; recovery retries it. */
function startDuel(inviteId: string, invite: Invite): Promise<string | null> {
  const running = starting.get(inviteId);
  if (running) return running;
  const job = createDuel(inviteId, invite).finally(() => starting.delete(inviteId));
  starting.set(inviteId, job);
  return job;
}

async function createDuel(inviteId: string, invite: Invite): Promise<string | null> {
  if (!invite.reply) return null;
  await db.load(COLL.matches);
  const existing = db.list<KelpMatch>(COLL.matches).find((d) => d.data.config.inviteId === inviteId);
  let matchId = existing?.id ?? null;
  if (!matchId) {
    const { sealed, deep, from, to, cfg, reply } = invite;
    const config: KelpConfig = { ...cfg, inviteId, challenger: from, hid: { [from]: { sealed, deep }, [to]: reply } };
    const res = await actions.create({ vs: 'partner', first: 'me', config });
    if (!res.ok) return null;
    matchId = res.id;
  }
  await db.del(COLL.invites, inviteId);
  notify.clear(inviteKey(inviteId)).catch(report('invite notice not cleared'));
  return matchId;
}

export async function passInvite(id: string): Promise<void> {
  await db.merge(COLL.invites, id, { status: 'passed' });
  await notify.clear(inviteKey(id));
}

/** Takes back an open invite, or clears one that was passed on. */
export async function withdrawInvite(id: string): Promise<void> {
  await db.batch([
    { op: 'del', coll: COLL.invites, id },
    { op: 'del', coll: COLL.secrets, id: secretId(id, 'a') },
  ]);
  await notify.clear(inviteKey(id));
}

// ---- nudges ---------------------------------------------------------------------------------------------------------

async function nudge(id: string, sub: string): Promise<boolean> {
  const { me } = two();
  const sent = await notify.partner({
    feature: MODULE_ID, kind: 'nudge', key: nudgeKey(id), link: link(MODULE_ID, sub),
    title: t('noticeNudge', { me: me.name }), body: t('noticeNudgeBody'),
  });
  return sent !== null;
}

export const mayNudgeInvite = (doc: InviteDoc): boolean => mayNudge(doc.data.sentAt, doc.data, now());
export const mayNudgeDuel = (duel: Duel): boolean =>
  duel.live && duel.mine.status !== 'open' && mayNudge(duel.myLastMoveAt, duel.flags, now());

export async function nudgeInvite(doc: InviteDoc): Promise<void> {
  if (await nudge(doc.id, `/i/${doc.id}`)) {
    await db.merge(COLL.invites, doc.id, { nudgedAt: now(), nudges: (doc.data.nudges ?? 0) + 1 });
  }
}
export async function nudgeDuel(duel: Duel): Promise<void> {
  if (await nudge(duel.id, `/m/${duel.id}`)) {
    await db.merge(COLL.flags, `${duel.id}.${duel.mySeat}`, { nudgedAt: now(), nudges: (duel.flags.nudges ?? 0) + 1 });
  }
}

/** Clears my inbox items about a duel or an invite once I am looking at it. */
export function useClearNotices(kind: 'invite' | 'duel', id: string): void {
  const { items, dismiss } = useInbox();
  useEffect(() => {
    // An unanswered invite keeps its item until it is answered, passed or withdrawn; only the nudge has done its job.
    const keys = kind === 'invite' ? [nudgeKey(id)] : [nudgeKey(id), turnKey(id), overKey(id)];
    for (const item of items) if (item.key && keys.includes(item.key)) dismiss(item.id).catch(report('notice not dismissed'));
  }, [items, dismiss, kind, id]);
}

// ---- the reveal -------------------------------------------------------------------------------------------------------

const MILESTONES: readonly number[] = [10, 25, 50, 100, 250];

/** Marks a reveal as watched, asks for the Pearls of a draw and keeps my personal best. */
export function watched(duel: Duel): void {
  db.merge(COLL.flags, `${duel.id}.${duel.mySeat}`, { seenAt: now() }).catch(report('reveal not marked'));
  const { verdict, state, mine, id } = duel;
  if (!verdict || duel.calledOff) return;
  if (verdict.kind === 'in-sync' || verdict.kind === 'both-away') {
    void wordMoment(MODULE_ID, { type: 'together', ref: id, reason: `draw:${id}` });
  }
  if (mine.status === 'cracked') {
    void wordMoment(MODULE_ID, { type: 'best', key: `fewest-${state.cfg.length}`, value: mine.rows.length, higherIsBetter: false });
  }
}

/** Tells the couple's feed about a duel both have watched. Every item has a key, so two phones telling it make one. */
function tellFeed(duel: Duel, all: readonly Duel[], partnerName: string): void {
  db.merge(COLL.flags, `${duel.id}.${duel.mySeat}`, { toldAt: now() }).catch(report('duel not marked as told'));
  const { verdict, state, mine, mySeat, id } = duel;
  if (!verdict) return;
  const path = link(MODULE_ID, `/m/${id}`);
  const text = resultLine(verdict.kind, partnerName);
  // The Match kit's own key for a result: duels it told about before `feed: false` are not told twice.
  if (text) activity.post({ feature: MODULE_ID, icon: game.icon, text, link: path, key: `${MODULE_ID}:match:${id}:result` }).catch(report('result not posted'));
  if (duel.calledOff) return;
  const milestone = (key: string, feedText: string, together: boolean) =>
    void wordMoment(MODULE_ID, { type: 'milestone', key, feedText, link: path, together });
  if (verdict.kind === 'in-sync') {
    const each = verdict.mine === 1 ? '1 guess' : `${verdict.mine} guesses`;
    milestone(`in-sync:${id}`, `cracked each other's words in ${each} each. In sync!`, true);
  }
  if (mine.status === 'cracked' && mine.rows.length <= 2) {
    milestone(`flash:${id}:${mySeat}`, `cracked ${owns(partnerName)} word ${mine.rows.length === 1 ? 'on the very first guess.' : 'in 2.'}`, false);
  }
  const words = [hiddenWord(state, 0), hiddenWord(state, 1)];
  if (words[0] && words[0] === words[1]) milestone(`twin:${id}`, `hid the same word for each other: ${words[0].toUpperCase()}.`, true);
  const rank = all.filter((d) => !d.live && !d.calledOff && d.finishedAt <= duel.finishedAt).length;
  if (MILESTONES.includes(rank)) milestone(`duels:${rank}`, `finished Kelp Code duel number ${rank} together.`, true);
}

// ---- background work ----------------------------------------------------------------------------------------------------

const RETRY_MS = 4000;

/** Duels whose second board was mine, until the first finisher is sure to have heard of the reveal (see Chores). */
const closedLast = new Set<string>();

/**
 * One per live duel, mounted by App.tsx so it also works from the lobby. Hands my finished board to the match (the kit
 * keeps it sealed until both are in, then tells the first finisher that the reveal is ready). A board that was finished
 * offline is delivered as soon as the connection is back.
 */
export function Settler({ duel }: { duel: Duel }): null {
  const { online } = useConnection();
  const { match, play, sealedMove, opponentSealed } = useMatch(game, duel.id);
  const done = duel.live && duel.mine.status !== 'open' && match !== undefined && sealedMove === undefined;
  const [attempt, setAttempt] = useState(0);
  const latest = useRef({ board: duel.mine, opponentSealed });
  useEffect(() => {
    latest.current = { board: duel.mine, opponentSealed };
  });
  useEffect(() => {
    if (!done) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { rows, status: how } = latest.current.board;
    if (latest.current.opponentSealed) closedLast.add(duel.id);
    void play({ t: 'close', guesses: rows.map((r) => r.word), ...(how === 'let-go' ? { letGo: true } : {}) }).then((ok) => {
      if (!ok) timer = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
    });
    return () => clearTimeout(timer);
  }, [done, online, attempt, play, duel.id]);
  return null;
}

const RECOVER_AFTER_MS = 10_000;
const ORPHAN_AFTER_MS = 30 * 86_400_000;
let swept = false;

/** Deletes what belonged to duels the Match kit has since tidied away. */
async function sweepOrphans(meId: string): Promise<void> {
  await Promise.all([COLL.matches, COLL.invites, COLL.guesses, COLL.flags, COLL.secrets].map((c) => db.load(c)));
  const alive = new Set<string>();
  for (const d of db.list<KelpMatch>(COLL.matches)) alive.add(d.id).add(d.data.config.inviteId);
  for (const d of db.list<Invite>(COLL.invites)) alive.add(d.id);
  const old = [COLL.guesses, COLL.flags, COLL.secrets]
    .flatMap((coll) => db.list(coll))
    .filter((d) => d.createdBy === meId && now() - d.updatedAt > ORPHAN_AFTER_MS && !alive.has(d.id.split('.')[0]))
    .slice(0, 100);
  if (old.length > 0) await db.batch(old.map((d): BatchOp => ({ op: 'del', coll: d.coll, id: d.id })));
}

/** Quiet housekeeping while the feature is open: the kit's chores, unfinished accepts, opened secrets, old guesses. */
export function Chores({ duels }: { duels: readonly Duel[] }): null {
  const me = useMe();
  const { online } = useConnection();
  useMatches(game); // records results that ended while I was away
  const invites = useCollection<Invite>(COLL.invites);
  const secrets = useCollection<Secret>(COLL.secrets);
  const guesses = useCollection<GuessDoc>(COLL.guesses);

  useEffect(() => {
    if (!online) return;
    const timers = invites.docs
      .filter((d) => d.data.status === 'accepted' && d.data.to === me.id && d.rev > 0)
      .map((d) => setTimeout(() => {
        startDuel(d.id, d.data).catch(report('duel not started'));
      }, Math.max(0, d.updatedAt + RECOVER_AFTER_MS - now())));
    return () => timers.forEach(clearTimeout);
  }, [invites.docs, online, me.id]);

  const opened = useRef(new Set<string>());
  useEffect(() => {
    if (!online) return;
    for (const duel of duels) {
      if (duel.live) continue;
      const id = secretId(duel.state.inviteId, sideOf(duel.state, me.id));
      const doc = secrets.docs.find((d) => d.id === id);
      if (!doc?.private || doc.locked || doc.createdBy !== me.id || opened.current.has(id)) continue;
      opened.current.add(id);
      void openSecret(id, doc.data).catch((error: unknown) => {
        opened.current.delete(id);
        report('secret not opened yet')(error);
      });
    }
  }, [duels, secrets.docs, online, me.id]);

  // Either phone may write the ending, and the kit tells only the other one. When the first finisher's own Settler was
  // quicker, its owner would hear nothing, so I send the same item under the same key.
  useEffect(() => {
    if (!online) return;
    for (const duel of duels) {
      if (duel.live || !closedLast.delete(duel.id) || duel.calledOff) continue;
      const seen = db.get<Flags>(COLL.flags, `${duel.id}.${other(duel.mySeat)}`)?.data.seenAt !== undefined;
      if (seen || db.get<KelpMatch>(COLL.matches, duel.id)?.updatedBy === me.id) continue;
      notify.partner({
        feature: MODULE_ID, kind: 'info', key: overKey(duel.id), title: t('revealReady'), body: t('revealSub'), link: link(MODULE_ID, `/m/${duel.id}`),
      }).catch(report('reveal notice not sent'));
    }
  }, [duels, online, me.id]);

  // The feed is on both Home screens, so it hears of a duel only when neither of us can be spoiled any more.
  const partnerName = usePartner()?.name;
  useEffect(() => {
    if (!partnerName) return;
    for (const duel of duels) if (duel.bothSeen && duel.flags.toldAt === undefined) tellFeed(duel, duels, partnerName);
  }, [duels, partnerName]);

  // My stored guesses are only scaffolding once the match holds the board. A called-off duel keeps them for the reveal.
  useEffect(() => {
    const ops: BatchOp[] = [];
    for (const duel of duels) {
      const doc = db.get<KelpMatch>(COLL.matches, duel.id);
      if (duel.live || !doc || doc.rev === 0 || doc.pending || duel.state.seats[duel.mySeat].board.status === 'open') continue;
      const prefix = `${duel.id}.${duel.mySeat}.`;
      for (const d of guesses.docs) if (d.id.startsWith(prefix)) ops.push({ op: 'del', coll: COLL.guesses, id: d.id });
    }
    if (ops.length > 0) db.batch(ops.slice(0, 100)).catch(report('old guesses not removed'));
  }, [duels, guesses.docs]);

  useEffect(() => {
    if (!online || swept) return;
    swept = true;
    const timer = setTimeout(() => void sweepOrphans(me.id).catch(report('sweep skipped')), 5000);
    return () => {
      clearTimeout(timer);
    };
  }, [online, me.id]);
  return null;
}

async function openSecret(id: string, secret: Secret): Promise<void> {
  await db.reveal(COLL.secrets, id);
  if (!secret.deep) return;
  const dict = await loadDictionary('core');
  if (dict.isDeepFind(secret.word)) await recordFind(secret.word, MODULE_ID);
}
