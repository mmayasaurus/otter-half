// Everything Stepping Stones stores and sends (spec 5 and 7): documents, notices, rewards. Screens call these and draw.
import { useEffect, useMemo, useState } from 'react';
import { link } from '@/core/nav';
import { useMatches } from '@/core/match';
import type { UseMatches } from '@/core/match';
import { OfflineError, db, newId, now, session, useCollection, useDoc, useMe, useMembers, usePartner } from '@/core/sdk';
import type { BatchOp, Doc, Member } from '@/core/sdk';
import { notify, useInbox } from '@/core/services';
import { dailySeed, usePuzzleMail, wordMoment } from '@/kits/word-duo-kit';
import type { PuzzleMail, PuzzleMailHandle, SealedRound } from '@/kits/word-duo-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { ladderDistances } from '@/kits/word-puzzle-kit';
import { FEED, NOTICE, banks, count, fill } from './copy';
import { MODULE_ID, game } from './game';
import { makeCrossing } from './generate';
import { doneFor, meetState, trailId, trailOf } from './meet';
import type { Meet, MeetState, Side, TrailDoc } from './meet';
import {
  OPEN_MAX, RECENT, addToTotals, maySend, memberLetter, newRun, readRun, resultOf, soloKey, stepRun, versusOutcome,
} from './rules';
import type {
  Crossing, Distances, Flags, LadderPub, LadderSecret, Len, PlayTier, PracticeDoc, RelayConfig, RelayMove, RelayState, Run, RunAction, RunDoc,
  Tally, VersusOutcome, VersusResult, VersusRound,
} from './rules';

export const COLL = {
  rounds: `${MODULE_ID}.rounds`,
  runs: `${MODULE_ID}.runs`,
  practice: `${MODULE_ID}.practice`,
  flags: `${MODULE_ID}.flags`,
  tally: `${MODULE_ID}.tally`,
  meets: `${MODULE_ID}.meets`,
  trail: `${MODULE_ID}.trail`,
} as const;

const PRIVATE = { private: true } as const;
export const report = (what: string) => (error: unknown) => console.warn(`${MODULE_ID}: ${what}`, error);
const path = (sub: string) => link(MODULE_ID, sub);

// ---- who, and what they have marked --------------------------------------------------------------------------------------

export function useLetter(): 'a' | 'b' {
  const me = useMe();
  return memberLetter(useMembers(), me.id);
}
const myLetter = (): 'a' | 'b' => {
  const { me, partner } = session.get();
  return me ? memberLetter(partner ? [me, partner] : [me], me.id) : 'a';
};
export const otherLetter = (letter: 'a' | 'b'): 'a' | 'b' => (letter === 'a' ? 'b' : 'a');

export function setFlags(thingId: string, patch: Flags): void {
  db.merge<Flags>(COLL.flags, `${thingId}.${myLetter()}`, patch).catch(report('flag not stored'));
}
export const markSeen = (thingId: string): void => setFlags(thingId, { seenAt: now() });

/** False until the server has been asked for a collection once (at once when offline): "missing" means missing then. */
export function useAsked(...colls: string[]): boolean {
  const [asked, setAsked] = useState(false);
  const key = colls.join(' ');
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setAsked(true);
    };
    Promise.all(key.split(' ').map((c) => db.load(c))).then(done, done);
    return () => {
      alive = false;
    };
  }, [key]);
  return asked;
}

// ---- the way to the far bank ---------------------------------------------------------------------------------------------

const maps = new Map<string, Distances>();
const MAPS_MAX = 12;

/** Steps to `target` from every word. Worked out after a paint, once per target. */
export function useDistances(dict: Dictionary | null, target: Word | null, waitMs = 30): Distances | null {
  const key = dict && target ? `${dict.version}|${target}` : null;
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    if (!dict || !target || !key) return;
    const done = () => {
      let map = maps.get(key);
      if (!map) {
        map = ladderDistances(dict, target);
        if (maps.size >= MAPS_MAX) maps.delete([...maps.keys()][0]);
        maps.set(key, map);
      }
      setReady(key);
    };
    const timer = setTimeout(done, maps.has(key) ? 0 : waitMs);
    return () => clearTimeout(timer);
  }, [dict, target, key, waitMs]);
  return key && ready === key ? maps.get(key) ?? null : null;
}

// ---- the tally, and the moments around a finished crossing -----------------------------------------------------------------

const MILESTONES: readonly number[] = [10, 25, 50, 100, 250];

/** Counts one crossing. Called by the one phone that ended it. */
export function countCrossing(steps: number, par: number): void {
  const inc = async () => {
    await db.load(COLL.tally);
    if (steps <= par) await db.inc<Tally>(COLL.tally, 'all', 'atPar', 1);
    const { data } = await db.inc<Tally>(COLL.tally, 'all', 'crossings', 1);
    if (MILESTONES.includes(data.crossings)) {
      await wordMoment(MODULE_ID, {
        type: 'milestone', key: `crossings:${data.crossings}`, feedText: fill(FEED.crossings, { k: data.crossings }), link: path('/'), together: true,
      });
    }
  };
  inc().catch(report('crossing not counted'));
}

/** A word vouched for after the crossing was made can beat par. */
export function tellUnderPar(thingId: string, x: Crossing, steps: number, sub: string): void {
  if (steps >= x.par) return;
  void wordMoment(MODULE_ID, { type: 'milestone', key: `under-par:${thingId}`, feedText: fill(FEED.underPar, { b: banks(x), n: steps }), link: path(sub) });
}

// ---- notices (spec 7.2) ----------------------------------------------------------------------------------------------------

export const KEY = {
  versus: (id: string) => `${MODULE_ID}:v:${id}`,
  meet: (id: string) => `${MODULE_ID}:x:${id}`,
  met: (id: string) => `${MODULE_ID}:met:${id}`,
  done: (id: string) => `${MODULE_ID}:done:${id}`,
  ask: (key: string, to: string) => `${MODULE_ID}:ask:${key}:${to}`,
  nudge: (id: string, to: string) => `${MODULE_ID}:nudge:${id}:${to}`,
} as const;

async function tell(kind: 'turn' | 'nudge' | 'info', key: string, sub: string, write: (me: string) => { title: string; body?: string }): Promise<boolean> {
  const words = write(session.get().me?.name ?? '');
  try {
    const sent = await notify.partner({
      feature: MODULE_ID, kind, key, link: path(sub), ...words,
    });
    return sent !== null;
  } catch (error) {
    report('notice not sent')(error);
    return false;
  }
}
export const clearNotice = (key: string): void => void notify.clear(key).catch(report('notice not cleared'));

/** Takes my own inbox items about a thing away while I am looking at it. */
export function useClearNotices(...keys: string[]): void {
  const { items, dismiss } = useInbox();
  const wanted = keys.join('\n');
  useEffect(() => {
    const set = new Set(wanted.split('\n'));
    for (const item of items) if (item.key && set.has(item.key)) dismiss(item.id).catch(report('notice not dismissed'));
  }, [items, dismiss, wanted]);
}

export const mayNudge = (since: number, flags: Flags): boolean => maySend(since, flags.nudgedAt, flags.nudges, now());
export async function nudge(thingId: string, sub: string, flags: Flags): Promise<boolean> {
  const { partner } = session.get();
  if (!partner || !(await tell('nudge', KEY.nudge(thingId, partner.id), sub, (me) => ({ ...NOTICE.nudge, title: fill(NOTICE.nudge.title, { me }) })))) return false;
  setFlags(thingId, { nudgedAt: now(), nudges: (flags.nudges ?? 0) + 1 });
  return true;
}
/** Asking for a stone keeps the pace of a nudge, but need not wait for the first hour. */
export const mayAsk = (flags: Flags): boolean => maySend(0, flags.askedAt, flags.asks, now());
export async function askForStone(thingId: string, key: string, sub: string, flags: Flags): Promise<boolean> {
  const { partner } = session.get();
  if (!partner || !(await tell('nudge', KEY.ask(key, partner.id), sub, (me) => ({ ...NOTICE.ask, title: fill(NOTICE.ask.title, { me }) })))) return false;
  setFlags(thingId, { askedAt: now(), asks: (flags.asks ?? 0) + 1 });
  return true;
}

// ---- my private runs (Versus and written crossings) --------------------------------------------------------------------------

export const versusRunId = (roundId: string, letter: 'a' | 'b'): string => `v.${roundId}.${letter}`;
export const mailRunId = (mailId: string): string => `m.${mailId}`;

/** One step on the newest stored run. Always private: a merge or set creates a missing document with these options. */
export function stepStored(id: string, action: RunAction, x: Crossing): Run {
  const run = stepRun(readRun(db.get<RunDoc>(COLL.runs, id)?.data.run), action, x);
  db.set<RunDoc>(COLL.runs, id, { v: 1, run }, PRIVATE).catch(report('step not stored'));
  return run;
}
export const dropRun = (id: string): void => void db.del(COLL.runs, id).catch(report('run not removed'));

// ---- Versus -------------------------------------------------------------------------------------------------------------------

export async function createRound(x: Crossing, clock: boolean): Promise<string> {
  const { me } = session.get();
  const id = newId();
  await db.set<VersusRound>(COLL.rounds, id, { v: 1, x, clock, by: me?.id ?? '', createdAt: now() });
  void tell('turn', KEY.versus(id), `/v/${id}`, () => ({ title: NOTICE.versus.title, body: fill(NOTICE.versus.body, { n: x.len, par: x.par }) }));
  return id;
}

export type RoundState = 'ready' | 'crossing' | 'waiting' | 'reveal' | 'away' | 'lost';
export interface RoundView {
  id: string;
  data: VersusRound;
  state: RoundState;
  run: Run | null;
  /** Whose run document this is: mine. */
  runLetter: 'a' | 'b';
  sealed: SealedRound<VersusResult>;
  mine: VersusResult | null;
  outcome: VersusOutcome | null;
  flags: Flags;
  theirFlags: Flags;
  gifts: number;
  /** For sorting: when it ended for me, or began. */
  at: number;
}
/** What a keeper has read through the duo kit about one round. */
export interface RoundNews { sealed: SealedRound<VersusResult>; gifts: number }

function viewRound(doc: Doc<VersusRound>, run: Run | null, news: RoundNews, flags: Flags, theirFlags: Flags, runLetter: 'a' | 'b'): RoundView {
  const { data } = doc;
  const { sealed } = news;
  const mine = sealed.mine ?? (run?.end ? resultOf(run) : null);
  const revealed = sealed.myDone && sealed.theirs !== null;
  const state: RoundState = revealed ? 'reveal'
    : data.closedAt !== undefined ? (sealed.myDone ? 'away' : 'lost')
      : mine ? 'waiting' : run ? 'crossing' : 'ready';
  return {
    id: doc.id, data, state, run, runLetter, sealed, mine, flags, theirFlags, gifts: news.gifts,
    outcome: revealed && sealed.mine && sealed.theirs ? versusOutcome(sealed.mine, sealed.theirs, data.clock) : null,
    at: Math.max(data.createdAt, data.closedAt ?? 0, sealed.mineAt ?? 0, revealed ? sealed.theirsAt ?? 0 : 0),
  };
}

/** Whoever has finished may put away a round that has waited a day. For them it was a crossing of their own. */
export function putAway(round: RoundView): void {
  if (!round.mine) return;
  db.merge<VersusRound>(COLL.rounds, round.id, { closedAt: now(), closedBy: session.get().me?.id }).catch(report('round not put away'));
  setFlags(round.id, { seenAt: now(), reported: true });
  clearNotice(KEY.versus(round.id));
  void wordMoment(MODULE_ID, { type: 'finished', ref: round.id, mode: 'solo', outcome: round.mine.crossed ? 'win' : 'miss' });
}

/** Tells the platform how a watched round went, once. */
export function reportRound(round: RoundView): void {
  const { outcome, mine, data, id } = round;
  if (!outcome || !mine) return;
  setFlags(id, { reported: true });
  const word = outcome.kind === 'in-step' ? 'draw' : outcome.kind === 'both-swam' ? 'miss' : outcome.winner === 'me' ? 'win' : 'loss';
  void wordMoment(MODULE_ID, { type: 'finished', ref: id, mode: 'versus', outcome: word });
  if (mine.crossed) tellUnderPar(id, data.x, mine.steps, `/v/${id}`);
}

// ---- Solo ---------------------------------------------------------------------------------------------------------------------

export function usePractice(): { doc: PracticeDoc | undefined; loading: boolean } {
  const { data, loading } = useDoc<PracticeDoc>(COLL.practice, useLetter());
  return { doc: data, loading };
}
const practiceNow = (): Partial<PracticeDoc> => db.get<PracticeDoc>(COLL.practice, myLetter())?.data ?? {};
const mergePractice = (patch: Partial<PracticeDoc>): void => {
  db.merge<PracticeDoc>(COLL.practice, myLetter(), { v: 1, ...patch }, PRIVATE).catch(report('practice not stored'));
};

/** Sets the next crossing of this length and distance in motion. `given` replaces the generator (tests in dev). */
export function nextSolo(dict: Dictionary, len: Len, tier: PlayTier, given?: Crossing): void {
  const doc = practiceNow();
  const key = soloKey(len, tier);
  const n = doc.n?.[key] ?? 0;
  const recent = doc.recent?.[String(len)] ?? [];
  const x = given ?? makeCrossing(dict, dailySeed(MODULE_ID, 'solo', `${key}.${n}`), { len, tier, avoid: new Set(recent) });
  mergePractice({
    n: { [key]: n + 1 },
    cur: { [key]: { x, run: stepRun(newRun(), { t: 'start', at: now() }, x), reported: false } },
    recent: { [String(len)]: [...recent, x.start, x.target].slice(-RECENT) },
  });
}

export function stepSolo(key: string, action: RunAction): Run | null {
  const doc = practiceNow();
  const cur = doc.cur?.[key];
  if (!cur) return null;
  const run = stepRun(readRun(cur.run), action, cur.x);
  if (!run.end || cur.reported) {
    mergePractice({ cur: { [key]: { x: cur.x, run } } });
    return run;
  }
  mergePractice({ cur: { [key]: { x: cur.x, run, reported: true } }, totals: { [key]: addToTotals(doc.totals?.[key], run, cur.x) } });
  const ref = `solo.${key}.${(doc.n?.[key] ?? 1) - 1}`;
  const crossed = run.end === 'across';
  void wordMoment(MODULE_ID, { type: 'finished', ref, mode: 'solo', outcome: crossed ? 'win' : 'miss' });
  if (crossed) {
    countCrossing(run.steps, cur.x.par);
    tellUnderPar(`${ref}.${myLetter()}`, cur.x, run.steps, '/');
  }
  return run;
}

// ---- Meet in the Middle ---------------------------------------------------------------------------------------------------------

export async function createMeet(x: Crossing, side: Side): Promise<string> {
  const { me, partner } = session.get();
  if (!me || !partner) throw new Error(`${MODULE_ID}: a meet needs both partners`);
  const id = newId();
  const [near, far] = side === 'n' ? [me.id, partner.id] : [partner.id, me.id];
  await db.set<Meet>(COLL.meets, id, { v: 1, x, near, far, by: me.id, createdAt: now() });
  void tell('turn', KEY.meet(id), `/x/${id}`, (me) => ({ title: fill(NOTICE.meet.title, { me }), body: fill(NOTICE.meet.body, { n: x.len, par: x.par }) }));
  return id;
}

export interface MeetView {
  id: string;
  data: Meet;
  /** The server has confirmed the end. */
  settled: boolean;
  side: Side;
  near: TrailDoc[];
  far: TrailDoc[];
  now: MeetState;
  flags: Flags;
  /** Latest move by anybody. */
  movedAt: number;
}

const trailMap = (): Map<string, TrailDoc> => new Map(db.list<TrailDoc>(COLL.trail).map((d) => [d.id, d.data]));

/** One move on my own trail: plain and offline-safe. */
export function walk(meetId: string, side: Side, move: TrailDoc): void {
  const n = trailOf(trailMap(), meetId, side).length;
  db.set<TrailDoc>(COLL.trail, trailId(meetId, side, n), move).catch(report('stone not stored'));
  if (n === 0) clearNotice(KEY.meet(meetId));
}

/** Writes the end of a meet, once for both phones. Resolves 'offline' when the server is out of reach. */
export async function endMeet(id: string, swam: boolean): Promise<'done' | 'offline' | 'not-yet'> {
  const { me } = session.get();
  let mine = false;
  try {
    const doc = await db.update<Meet>(COLL.meets, id, (cur) => {
      mine = false;
      if (!cur || cur.done) return undefined;
      const docs = trailMap();
      const done = doneFor(cur.x, trailOf(docs, id, 'n'), trailOf(docs, id, 'f'), now(), me?.id ?? '', swam);
      if (!done) return undefined;
      mine = true;
      return { ...cur, done };
    });
    const done = doc?.data.done;
    if (!done) return 'not-yet';
    if (mine) {
      clearNotice(KEY.meet(id));
      if (done.kind === 'met') {
        countCrossing(done.total, doc.data.x.par);
        void tell('info', KEY.met(id), `/x/${id}`, () => NOTICE.met);
      }
    }
    return 'done';
  } catch (error) {
    if (!(error instanceof OfflineError)) report('meet not ended')(error);
    return 'offline';
  }
}

export function dropTrail(meetId: string, side: Side): void {
  const ops = db.list<TrailDoc>(COLL.trail).filter((d) => d.id.startsWith(`${meetId}.${side}.`)).map((d): BatchOp => ({ op: 'del', coll: COLL.trail, id: d.id }));
  if (ops.length > 0) db.batch(ops).catch(report('old trail not removed'));
}

export function reportMeet(meet: MeetView, partner: Member | null): void {
  const { done, x } = meet.data;
  if (!done) return;
  setFlags(meet.id, { reported: true });
  const met = done.kind === 'met';
  void wordMoment(MODULE_ID, { type: 'finished', ref: meet.id, mode: 'coop', outcome: met ? 'clear' : 'miss', at: done.at });
  if (!met) return;
  // At par either phone tells it; the shared key makes it one line.
  if (done.total === x.par) {
    void wordMoment(MODULE_ID, {
      type: 'milestone', key: `meet-par:${meet.id}`, link: path(`/x/${meet.id}`), feedText: fill(FEED.meetPar, { p: partner?.name ?? 'the otter', b: banks(x) }),
    });
  }
  tellUnderPar(meet.id, x, done.total, `/x/${meet.id}`);
}

// ---- written crossings -----------------------------------------------------------------------------------------------------------

export type Mail = PuzzleMail<LadderPub>;
export type MailHandle = PuzzleMailHandle<LadderPub, LadderSecret>;
export const mailOver = (m: Pick<Mail, 'status'>): boolean => m.status === 'solved' || m.status === 'gave-up';

export async function sendMail(mail: MailHandle, x: Crossing, note: string): Promise<void> {
  const { me } = session.get();
  const hasNote = note.trim() !== '';
  await mail.send({
    kind: 'ladder', title: banks(x),
    pub: { len: x.len, start: x.start, target: x.target, par: x.par, hasNote, dictVersion: x.dictVersion },
    secret: hasNote ? { note: note.trim() } : undefined,
    notify: { title: fill(NOTICE.mail.title, { me: me?.name ?? '' }), body: fill(NOTICE.mail.body, { n: x.len, par: x.par }) },
  });
}

/** My crossing of a letter is over: hand in the route, tell the author, collect the moment. */
export async function finishMail(handle: MailHandle, mail: Mail, x: Crossing, run: Run, author: Member | null): Promise<void> {
  const crossed = run.end === 'across';
  const { steps, backs, path: stones, ears, gifts } = run;
  await handle.finish(mail.id, crossed ? 'solved' : 'gave-up', { crossed, steps, backs, path: stones, ears, gifts });
  dropRun(mailRunId(mail.id));
  void wordMoment(MODULE_ID, { type: 'finished', ref: `mail.${mail.id}`, mode: 'solo', outcome: crossed ? 'win' : 'miss' });
  if (crossed) {
    countCrossing(steps, x.par);
    void wordMoment(MODULE_ID, {
      type: 'milestone', key: `mail:${mail.id}`, link: path(`/mail/${mail.id}`), feedText: fill(FEED.mail, { p: author?.name ?? 'the otter', b: banks(x) }),
    });
    tellUnderPar(mail.id, x, steps, `/mail/${mail.id}`);
  }
  // With a note the kit has a reason of its own to call the author.
  if (!mail.hasSecret) void tell('info', KEY.done(mail.id), `/mail/${mail.id}`, (me) => (crossed
    ? { ...NOTICE.mailCrossed, title: fill(NOTICE.mailCrossed.title, { me, s: count(steps, 'step'), par: x.par }) }
    : { ...NOTICE.mailSwam, title: fill(NOTICE.mailSwam.title, { me }) }));
}

// ---- everything at once --------------------------------------------------------------------------------------------------------------

export type Relays = UseMatches<RelayState, RelayMove, RelayConfig>;

export interface Stream {
  loading: boolean;
  partner: Member | null;
  letter: 'a' | 'b';
  relays: Relays;
  /** Newest first. */
  rounds: RoundView[];
  meets: MeetView[];
  mail: MailHandle;
  runs: ReadonlyMap<string, Run>;
  flagsOf(thingId: string): Flags;
  mailGifts: Readonly<Record<string, number>>;
  tally: Tally;
  full: { relay: boolean; versus: boolean; meet: boolean; mail: boolean };
  roundDocs: Doc<VersusRound>[];
}

const NO_FLAGS: Flags = {};

export function useStream(news: Readonly<Record<string, RoundNews>>, mailGifts: Readonly<Record<string, number>>): Stream {
  const me = useMe();
  const partner = usePartner();
  const letter = useLetter();
  const relays = useMatches(game);
  const rounds = useCollection<VersusRound>(COLL.rounds);
  const runDocs = useCollection<RunDoc>(COLL.runs);
  const flagDocs = useCollection<Flags>(COLL.flags);
  const meets = useCollection<Meet>(COLL.meets);
  const trail = useCollection<TrailDoc>(COLL.trail);
  const tally = useDoc<Tally>(COLL.tally, 'all').data;
  const mail = usePuzzleMail<LadderPub, LadderSecret>(MODULE_ID);

  const runs = useMemo(() => new Map(runDocs.docs.map((d) => [d.id, readRun(d.data.run)])), [runDocs.docs]);
  const flags = useMemo(() => new Map(flagDocs.docs.map((d) => [d.id, d.data])), [flagDocs.docs]);
  const roundViews = useMemo(() => rounds.docs.flatMap((doc) => {
    const heard = news[doc.id];
    if (!heard) return [];
    const run = runs.get(versusRunId(doc.id, letter)) ?? null;
    return [viewRound(doc, run, heard, flags.get(`${doc.id}.${letter}`) ?? NO_FLAGS, flags.get(`${doc.id}.${otherLetter(letter)}`) ?? NO_FLAGS, letter)];
  }).sort((a, b) => b.at - a.at), [rounds.docs, news, runs, flags, letter]);

  const meetViews = useMemo(() => {
    const docs = new Map(trail.docs.map((d) => [d.id, d.data]));
    return meets.docs.filter((d) => d.data.near === me.id || d.data.far === me.id).map((doc): MeetView => {
      const near = trailOf(docs, doc.id, 'n');
      const far = trailOf(docs, doc.id, 'f');
      const moved = trail.docs.filter((d) => d.id.startsWith(`${doc.id}.`)).map((d) => d.updatedAt);
      return {
        id: doc.id, data: doc.data, settled: doc.data.done !== undefined && !doc.pending, side: doc.data.near === me.id ? 'n' : 'f', near, far,
        now: meetState(doc.data.x, near, far), flags: flags.get(`${doc.id}.${letter}`) ?? NO_FLAGS,
        movedAt: Math.max(doc.data.createdAt, doc.data.done?.at ?? 0, ...moved),
      };
    }).sort((a, b) => b.movedAt - a.movedAt);
  }, [meets.docs, trail.docs, flags, letter, me.id]);

  const reading = relays.loading || rounds.loading || runDocs.loading || flagDocs.loading || meets.loading || trail.loading || roundViews.length < rounds.docs.length;
  // Only the first read counts: a round that arrives later must not take an open board away.
  const [ready, setReady] = useState(false);
  if (!reading && !ready) setReady(true);
  const loading = !ready;
  return useMemo(() => ({
    loading, partner, letter, relays, rounds: roundViews, meets: meetViews, mail, runs, mailGifts, roundDocs: rounds.docs,
    flagsOf: (id: string) => flags.get(`${id}.${letter}`) ?? NO_FLAGS,
    tally: { crossings: tally?.crossings ?? 0, atPar: tally?.atPar ?? 0 },
    full: {
      relay: relays.active.length >= OPEN_MAX.relay,
      versus: roundViews.filter((r) => r.state !== 'reveal' && r.state !== 'away' && r.state !== 'lost').length >= OPEN_MAX.versus,
      meet: meetViews.filter((m) => !m.data.done).length >= OPEN_MAX.meet,
      mail: mail.sent.filter((m) => !mailOver(m)).length >= OPEN_MAX.mail,
    },
  }), [loading, partner, letter, relays, roundViews, meetViews, mail, runs, mailGifts, rounds.docs, flags, tally]);
}

/** The next thing here that waits for me, for the "meanwhile" lists (spec 2.6). */
export function nextThing(s: Stream, except: string): { label: string; sub: string } | null {
  const relay = s.relays.active.find((m) => m.myTurn && m.id !== except);
  if (relay) return { label: `Your stone: ${banks(relay.data.state.x)}`, sub: `/m/${relay.id}` };
  const round = s.rounds.find((r) => (r.state === 'ready' || r.state === 'crossing') && r.id !== except);
  if (round) return { label: `Versus · ${round.data.x.len} letters`, sub: `/v/${round.id}` };
  const mail = s.mail.inbox.find((m) => !mailOver(m) && m.id !== except);
  if (mail) return { label: `${s.partner?.name ?? 'Your partner'} wrote you a crossing`, sub: `/mail/${mail.id}` };
  const meet = s.meets.find((m) => !m.data.done && m.id !== except);
  return meet ? { label: `Meet ${s.partner?.name ?? 'your partner'}`, sub: `/x/${meet.id}` } : null;
}
