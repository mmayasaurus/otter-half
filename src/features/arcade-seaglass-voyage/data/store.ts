// Everything the voyage reads and writes. Screens never touch `db` or the reward, inbox, feed and stat services directly.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, OfflineError, db, now, session, useCollection, useConnection, useMe, usePartner, type Doc, type Member } from '@/core/sdk';
import { activity, day, notify, stats, useMySetting } from '@/core/services';
import { link } from '@/core/nav';
import { rewardMoment, submitCoopRecord, type RewardGrant } from '@/kits/arcade-kit';
import { serializeState } from '@/kits/arcade-seaglass-kit';
import { chapterInfo } from '../content/chapters';
import { GAME_ID, OPEN_SEA, RESCUE_TTL_MS, RULES_VERSION } from '../logic/constants';
import { deriveChart, ledgerOf, raiseLedger, type Chart } from '../logic/chart';
import { campaignLen, firstLevelOf } from '../logic/levels';
import { comfortOfBoard, packAttempt, type AttemptRun } from '../logic/attempt';
import { mergeProgress } from '../logic/stars';
import { canForget, draftFor, isDrifted, isOpen, type HelpRun, type Replay } from '../logic/rescue';
import type { AttemptDoc, ClearRun, HelpDraftDoc, Ledger, MapDoc, ProgressDoc, RescueDoc } from '../logic/types';

export const COLL = {
  progress: `${GAME_ID}.progress`,
  map: `${GAME_ID}.map`,
  rescues: `${GAME_ID}.rescues`,
  attempts: `${GAME_ID}.attempts`,
} as const;
const CHART = 'chart';

export const progressId = (level: number, member: string): string => `L${String(level).padStart(5, '0')}.${member}`;
export const voyageId = (member: string): string => `${member}.voyage`;
export const helpId = (member: string): string => `${member}.help`;

const keyOf = (kind: string, id: string | number): string => `${GAME_ID}:${kind}:${id}`;
const NAMELESS = 'Your partner';

/** Background work whose outcome changes nothing on screen. Being offline is normal; anything else is worth a log line. */
function background(what: string, work: Promise<unknown>): void {
  work.catch((err: unknown) => {
    if (!(err instanceof OfflineError)) console.warn(`${GAME_ID}: ${what}`, err);
  });
}

function people(): { me: Member; partner: Member | null } {
  const { me, partner } = session.get();
  if (!me) throw new Error(`${GAME_ID}: nobody is signed in`);
  return { me, partner };
}

// ---------------------------------------------------------------- reading

export interface Voyage {
  chart: Chart;
  map: MapDoc | undefined;
  rescues: ReadonlyArray<Doc<RescueDoc>>;
  /** Only while the phone's own cache is being read. */
  loading: boolean;
  me: Member;
  partner: Member | null;
}

/** `now()`, refreshed once a minute: requests drift without anybody touching the screen. */
export function useMinute(): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setAt(now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return at;
}

export function useVoyage(): Voyage {
  const me = useMe();
  const partner = usePartner();
  const progress = useCollection<ProgressDoc>(COLL.progress);
  const map = useCollection<MapDoc>(COLL.map);
  const rescues = useCollection<RescueDoc>(COLL.rescues);
  const minute = useMinute();
  const mapData = map.docs.find((d) => d.id === CHART)?.data;
  const chart = useMemo(() => deriveChart({
    map: mapData, progress: progress.docs.map((d) => d.data), rescues: rescues.docs.map((d) => d.data),
    me: me.id, partner: partner?.id ?? null, campaignLen: campaignLen(), openSea: OPEN_SEA, now: Math.max(minute, now()),
  }), [mapData, progress.docs, rescues.docs, me.id, partner?.id, minute]);
  const loading = progress.loading || map.loading || rescues.loading;
  return { chart, map: mapData, rescues: rescues.docs, loading, me, partner };
}

/** False until this phone has had a fair chance to hear from the server, so "since I last looked" never misfires. */
export function useCaughtUp(graceMs = 600, giveUpMs = 4000): boolean {
  const { online, syncing } = useConnection();
  const [rested, setRested] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setRested(true), graceMs);
    const b = setTimeout(() => setGaveUp(true), giveUpMs);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [graceMs, giveUpMs]);
  return gaveUp || (rested && online && !syncing);
}

export interface Settings {
  hint: boolean; setHint: (on: boolean) => void;
  replayFast: boolean; setReplayFast: (on: boolean) => void;
}
export function useVoyageSettings(): Settings {
  const [hint, setHint] = useMySetting<boolean>(`${GAME_ID}.hint`, true);
  const [replayFast, setReplayFast] = useMySetting<boolean>(`${GAME_ID}.replayFast`, false);
  return {
    hint, setHint: (on) => background('save a setting', setHint(on)),
    replayFast, setReplayFast: (on) => background('save a setting', setReplayFast(on)),
  };
}

export interface Seen { furthest: number; paired: number; chapters: number; }
export function useSeen(): { seen: Seen; setSeen: (next: Partial<Seen>) => void } {
  const [furthest, setFurthest] = useMySetting<number>(`${GAME_ID}.seenFurthest`, 1);
  const [paired, setPaired] = useMySetting<number>(`${GAME_ID}.seenPaired`, 0);
  const [chapters, setChapters] = useMySetting<number>(`${GAME_ID}.seenChapters`, 0);
  const seen = useMemo(() => ({ furthest, paired, chapters }), [furthest, paired, chapters]);
  return {
    seen,
    setSeen: (next) => {
      if (next.furthest !== undefined && next.furthest > furthest) background('save a setting', setFurthest(next.furthest));
      if (next.paired !== undefined && next.paired > paired) background('save a setting', setPaired(next.paired));
      if (next.chapters !== undefined && next.chapters > chapters) background('save a setting', setChapters(next.chapters));
    },
  };
}

// ---------------------------------------------------------------- grants shown on whatever screen is up

type GrantListener = (grants: RewardGrant[]) => void;
const grantListeners = new Set<GrantListener>();
function announce(grants: RewardGrant[]): void {
  if (grants.length) grantListeners.forEach((cb) => cb(grants));
}
export function useGrants(cb: GrantListener): void {
  const latest = useRef(cb);
  useEffect(() => { latest.current = cb; });
  useEffect(() => {
    const listen: GrantListener = (g) => latest.current(g);
    grantListeners.add(listen);
    return () => { grantListeners.delete(listen); };
  }, []);
}

// ---------------------------------------------------------------- the shared ledger (spec 4.4)

const UNCHANGED = new Error('nothing to raise');

/** Raise the shared ledger. Only the phone whose write went through performs the once-only effects. */
export async function raiseTo(target: Ledger): Promise<boolean> {
  let diff: Ledger | undefined;
  let next: Ledger | undefined;
  try {
    await db.update<MapDoc>(COLL.map, CHART, (cur) => {
      const raised = raiseLedger(cur, target);
      if (!raised) throw UNCHANGED;
      ({ diff, next } = raised);
      return { v: 1, ...raised.next };
    });
  } catch (err) {
    if (err === UNCHANGED || err instanceof OfflineError || err instanceof ConflictError) return false;
    throw err;
  }
  if (diff && next) await ledgerEffects(diff, next);
  return true;
}

async function ledgerEffects(diff: Ledger, next: Ledger): Promise<void> {
  const { me } = people();
  if (diff.paired > 0) {
    background('record paired levels', submitCoopRecord(GAME_ID, 'paired-levels', next.paired, 'higher'));
    background('reward a pairing', rewardMoment('coop.win', { gameId: GAME_ID, key: `paired-${next.paired}` }).then(announce));
  }
  if (diff.furthest > 0) {
    background('record charted levels', submitCoopRecord(GAME_ID, 'levels-charted', next.furthest - 1, 'higher'));
  }
  for (let c = next.chapters - diff.chapters; c < next.chapters; c++) {
    const { name } = chapterInfo(c);
    background('tell the partner', notify.partner({
      feature: GAME_ID, kind: 'info', key: keyOf('chapter', c), link: chapterLink(c),
      title: `${name}, charted together`, body: `${me.name} just finished the last level. The next island is open.`,
    }));
    await rewardChapter(c);
  }
}

const chapterLink = (c: number): string => link(GAME_ID, `/map?focus=${firstLevelOf(c)}`);

/** The feed moment and the milestone of one island. Both are keyed, so either phone may ask again. */
async function rewardChapter(c: number): Promise<void> {
  await activity.post({
    feature: GAME_ID, together: true, icon: '⛵', link: chapterLink(c), key: keyOf('chapter', c),
    text: `charted ${chapterInfo(c).name} on the Sea Glass Voyage, together`,
  });
  announce(await rewardMoment('coop.milestone', { gameId: GAME_ID, key: `chapter-${c}` }));
}

/**
 * My share of what the ledger has recorded since I last looked: the Shells of a pairing go to each of us, on our own
 * phone. The same keys are used by the phone that settled, so asking twice pays once, and it repairs a phone that
 * closed between the write and the reward. "Seen" is only raised once the server has answered.
 */
export function useClaims(map: MapDoc | undefined, ready: boolean): void {
  const { online } = useConnection();
  const { seen, setSeen } = useSeen();
  const { paired, chapters } = ledgerOf(map);
  const raise = useRef(setSeen);
  useEffect(() => { raise.current = setSeen; });
  const claiming = useRef({ paired: 0, chapters: 0 });
  useEffect(() => {
    if (!ready || !online || paired <= seen.paired || claiming.current.paired >= paired) return;
    claiming.current.paired = paired;
    background('collect a pairing', rewardMoment('coop.win', { gameId: GAME_ID, key: `paired-${paired}` })
      .then((grants) => { announce(grants); raise.current({ paired }); })
      .catch((err: unknown) => { claiming.current.paired = 0; throw err; }));
  }, [ready, online, paired, seen.paired]);
  useEffect(() => {
    if (!ready || !online || chapters <= seen.chapters || claiming.current.chapters >= chapters) return;
    claiming.current.chapters = chapters;
    const from = seen.chapters;
    background('collect an island', (async () => {
      try {
        for (let c = from; c < chapters; c++) await rewardChapter(c);
        raise.current({ chapters });
      } catch (err) { claiming.current.chapters = 0; throw err; }
    })());
  }, [ready, online, chapters, seen.chapters]);
}

/** Mounted once: keeps the ledger level with the chart, and tidies my own old requests. */
export function useSettle(voyage: Voyage): void {
  const { online } = useConnection();
  const { chart, map, loading, rescues, me } = voyage;
  const { furthest, paired, chapters } = chart.target;
  const minute = useMinute();
  const behind = raiseLedger(ledgerOf(map), chart.target) !== undefined;
  useEffect(() => {
    if (!online || loading || !behind) return undefined;
    const timer = setTimeout(() => background('settle the chart', raiseTo({ furthest, paired, chapters })), 500);
    return () => clearTimeout(timer);
  }, [online, loading, behind, furthest, paired, chapters]);

  useEffect(() => {
    if (!online || loading) return;
    const at = Math.max(minute, now());
    for (const r of rescues) {
      if (r.data.from !== me.id) continue;
      if (canForget(r.data, at)) background('tidy an old request', db.del(COLL.rescues, r.id));
      else if (isDrifted(r.data, at)) background('let a request drift', closeRescue(r.id, 'drifted'));
      else if (r.data.kind === 'pass' && r.data.status === 'open' && chart.marks.has(r.data.level)) {
        // Cleared by a phone that had not heard of the pass yet.
        fulfilPass(r, chart.marks.get(r.data.level)?.theirs?.member ?? me.id, false);
      }
    }
  }, [online, loading, rescues, me.id, minute, chart.marks]);
}

// ---------------------------------------------------------------- saved boards (spec 5.4)

const SAVE_EVERY_MS = 2000;

/** One writer per saved board: at most one write every two seconds, and everything on request. */
export class BoardSaver {
  private pending: AttemptRun | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private last = 0;
  constructor(readonly id: string) {}
  save(run: AttemptRun): void {
    this.pending = run;
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), Math.max(0, SAVE_EVERY_MS - (Date.now() - this.last)));
  }
  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const run = this.pending;
    this.pending = null;
    if (!run) return;
    this.last = Date.now();
    background('save the board', db.set<AttemptDoc>(COLL.attempts, this.id, packAttempt(run), { private: true }));
  }
  drop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
    background('put the board away', db.del(COLL.attempts, this.id));
  }
  /** Put a finished run away, unless another one has taken its place by the time the result is safe. */
  dropRun(runId: string | undefined): void {
    if (db.get<AttemptDoc>(COLL.attempts, this.id)?.data?.runId === runId) this.drop();
  }
}

/**
 * The saver of the board on screen. A phone may never come back from being put away, and a closed page unmounts
 * nothing, so what is still waiting is written when the page is hidden as well as when the screen goes.
 */
export function useBoardSaver(id: string): BoardSaver {
  const saver = useMemo(() => new BoardSaver(id), [id]);
  useEffect(() => {
    const flush = (): void => saver.flush();
    const hide = (): void => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [saver]);
  return saver;
}

/** Write a board now, whoever is showing it. */
export function saveBoard(id: string, run: AttemptRun): void {
  background('save the board', db.set<AttemptDoc>(COLL.attempts, id, packAttempt(run), { private: true }));
}

/** Daily boards older than two Raft days can never be played again. */
export function sweepOldDips(docs: ReadonlyArray<Doc<AttemptDoc>>): void {
  const today = day.today();
  for (const d of docs) {
    const dip = /\.tide\.d-(\d{4}-\d{2}-\d{2})$/.exec(d.id)?.[1];
    if (dip && day.diff(today, dip) > 2) background('put an old dip away', db.del(COLL.attempts, d.id));
  }
}

// ---------------------------------------------------------------- clearing a level

export interface ClearSummary {
  level: number;
  run: ClearRun;
  /** My document before this clear. */
  before: ProgressDoc | undefined;
  after: ProgressDoc;
  theirs: ProgressDoc | undefined;
  newBest: boolean;
  /** Nobody had cleared it before: the next level just opened. */
  opened: boolean;
  /** This clear completed the pair. */
  pairedNow: boolean;
  /** The first-of-day Shells and the like, once the server has answered. */
  grants: Promise<RewardGrant[]>;
}

/** Record my clear. Applied on this phone at once, online or not; nothing is written when nothing improved. */
export function recordClear(level: number, run: ClearRun): ClearSummary {
  const { me, partner } = people();
  const before = db.get<ProgressDoc>(COLL.progress, progressId(level, me.id))?.data;
  const theirs = partner ? db.get<ProgressDoc>(COLL.progress, progressId(level, partner.id))?.data : undefined;
  const after = mergeProgress(before, level, me.id, run);
  if (after !== before) background('save the clear', db.set<ProgressDoc>(COLL.progress, progressId(level, me.id), after));

  for (const r of db.list<RescueDoc>(COLL.rescues)) {
    if (r.data.kind === 'pass' && r.data.level === level && r.data.status === 'open') fulfilPass(r, me.id, r.data.from !== me.id);
  }
  background('count the play', stats.record(GAME_ID, { result: 'done', score: run.score, vs: 'solo', mode: 'voyage' }));
  routinePost(`cleared Level ${level} on the Sea Glass Voyage`, level);
  const grants = rewardMoment('run.first-of-day', { gameId: GAME_ID }).catch((err: unknown) => {
    if (!(err instanceof OfflineError)) console.warn(`${GAME_ID}: reward a clear`, err);
    return [];
  });
  return {
    level, run, before, after, theirs, grants,
    newBest: before !== undefined && run.score > before.best,
    opened: !before && !theirs,
    pairedNow: !before && !!theirs,
  };
}

/** At most one everyday line per Raft day, whichever of us gets there first. */
function routinePost(text: string, level: number): void {
  background('tell the feed', activity.post({
    feature: GAME_ID, icon: '⛵', text, link: link(GAME_ID, `/map?focus=${level}`), key: keyOf('day', day.today()),
  }));
}

// ---------------------------------------------------------------- pass the level (spec 4.6)

export function sendPass(level: number, note: string): void {
  const { me } = people();
  const at = now();
  const doc: RescueDoc = { kind: 'pass', level, from: me.id, status: 'open', createdAt: at, expiresAt: at + RESCUE_TTL_MS };
  if (note) doc.note = note;
  background('pass the level', db.add<RescueDoc>(COLL.rescues, doc).then((saved) => notify.partner({
    feature: GAME_ID, kind: 'nudge', key: keyOf('pass', saved.id), link: link(GAME_ID, `/level/${level}`),
    title: `${me.name} passed Level ${level} to you`, body: note || 'Whoever clears it opens the next one for you both.',
  })));
}

function fulfilPass(r: Doc<RescueDoc>, by: string, tellAuthor: boolean): void {
  const { me } = people();
  background('close a pass', db.merge<RescueDoc>(COLL.rescues, r.id, { status: 'done', doneBy: by }));
  background('clear the inbox', notify.clear(keyOf('pass', r.id)));
  if (!tellAuthor) return;
  background('tell the author', notify.partner({
    feature: GAME_ID, kind: 'info', key: keyOf('pass-done', r.id), link: link(GAME_ID, `/map?focus=${r.data.level}`),
    title: `${me.name} cleared Level ${r.data.level}`, body: 'The way is open.',
  }));
}

// ---------------------------------------------------------------- take the wheel (spec 4.5)

/** Send my exact board. Resolves with the saved run, moored to the new request. */
export async function sendWheel(run: AttemptRun, note: string): Promise<AttemptRun> {
  const { me } = people();
  const level = run.level ?? 1;
  const at = now();
  const doc: RescueDoc = {
    kind: 'wheel', level, from: me.id, status: 'open', createdAt: at, expiresAt: at + RESCUE_TTL_MS,
    rv: RULES_VERSION, before: serializeState(run.state),
  };
  if (note) doc.note = note;
  const saved = await db.add<RescueDoc>(COLL.rescues, doc);
  const moored: AttemptRun = { ...run, wheelUsed: true, rescueId: saved.id };
  saveBoard(voyageId(me.id), moored);
  background('ask for a paw', notify.partner({
    feature: GAME_ID, kind: 'turn', key: keyOf('wheel', saved.id), link: link(GAME_ID, `/rescue/${saved.id}`),
    title: `${me.name} needs a paw on Level ${level}`, body: note || 'Three free moves on their exact board.',
  }));
  return moored;
}

export type CasResult = 'ok' | 'gone' | 'offline';
const GONE = new Error('no longer open');

async function changeOpen(rid: string, change: (cur: RescueDoc) => RescueDoc): Promise<CasResult> {
  try {
    await db.update<RescueDoc>(COLL.rescues, rid, (cur) => {
      if (!cur || cur.status !== 'open') throw GONE;
      return change(cur);
    });
    return 'ok';
  } catch (err) {
    if (err === GONE || err instanceof ConflictError) return 'gone';
    if (err instanceof OfflineError) return 'offline';
    throw err;
  }
}

async function closeRescue(rid: string, status: 'cancelled' | 'drifted'): Promise<CasResult> {
  const kind = db.get<RescueDoc>(COLL.rescues, rid)?.data.kind ?? 'wheel';
  const result = await changeOpen(rid, (cur) => ({ ...cur, status }));
  if (result === 'ok') background('clear the inbox', notify.clear(keyOf(kind, rid)));
  return result;
}

export const rescueStatus = (rid: string): RescueDoc['status'] | undefined => db.get<RescueDoc>(COLL.rescues, rid)?.data.status;

/** 'gone' means the partner returned it a moment ago (or it had already drifted). */
export const cancelRescue = (rid: string): Promise<CasResult> => closeRescue(rid, 'cancelled');

/** Send the board back after one to three free moves. Safe to try again after a lost answer. */
export async function returnWheel(rid: string, help: HelpRun, note: string): Promise<CasResult> {
  const { me, partner } = people();
  const after = serializeState(help.state);
  const won = help.state.status === 'won';
  let level = 1;
  let result: CasResult = 'ok';
  const already = new Error('already returned by me');
  try {
    await db.update<RescueDoc>(COLL.rescues, rid, (cur) => {
      if (cur?.status === 'returned' && cur.after === after) { level = cur.level; throw already; }
      if (!cur || !isOpen(cur, now())) throw GONE;
      level = cur.level;
      const next: RescueDoc = { ...cur, status: 'returned', moves: help.moves, after, won, returnedAt: now() };
      if (note) next.backNote = note;
      return next;
    });
  } catch (err) {
    if (err instanceof OfflineError) result = 'offline';
    else if (err === GONE || err instanceof ConflictError) result = 'gone';
    else if (err !== already) throw err;
  }
  if (result === 'offline') return result;
  dropHelpDraft();
  if (result === 'gone') return result;

  background('clear the inbox', notify.clear(keyOf('wheel', rid)));
  background('tell the author', notify.partner({
    feature: GAME_ID, kind: 'gift', key: keyOf('wheel-back', rid), link: link(GAME_ID, `/rescue/${rid}`),
    title: `${me.name} took the wheel on Level ${level}`, body: note || 'Watch what they did.',
  }));
  background('reward a paw', rewardMoment('gift.solved', { gameId: GAME_ID, key: rid }).then(announce));
  background('count the play', stats.record(GAME_ID, { result: 'done', vs: 'partner', mode: 'rescue', key: `wheel:${rid}` }));
  routinePost(`took the wheel for ${partner?.name ?? NAMELESS.toLowerCase()} on Level ${level}`, level);
  // No progress document exists for the helper's clear, so the way ahead is opened on the ledger itself.
  if (won) background('open the way', raiseTo({ furthest: level + 1, paired: 0, chapters: 0 }));
  return 'ok';
}

export function saveHelpDraft(rid: string, help: HelpRun): void {
  background('keep my moves', db.set<HelpDraftDoc>(COLL.attempts, helpId(people().me.id), draftFor(rid, help), { private: true }));
}
export function dropHelpDraft(): void {
  background('put my moves away', db.del(COLL.attempts, helpId(people().me.id)));
}

/** Continue from the board my partner sent back: it becomes my saved board. */
export function takeBack(rid: string, rescue: RescueDoc, replay: Replay, saved: AttemptRun | null, baseMoves: number): AttemptRun {
  const { me } = people();
  const same = saved?.rescueId === rid ? saved : null;
  const run: AttemptRun = {
    slot: 'voyage', level: rescue.level, seed: same?.seed ?? 0, rv: RULES_VERSION,
    comfort: same?.comfort ?? comfortOfBoard({ moves: baseMoves }, replay.final.level),
    state: replay.final, activeMs: same?.activeMs ?? 0, wheelUsed: true, helped: true,
    bestMove: same?.bestMove ?? 0, longestChain: same?.longestChain ?? 0,
  };
  saveBoard(voyageId(me.id), run);
  background('mark it seen', db.merge<RescueDoc>(COLL.rescues, rid, { seen: true }));
  background('clear the inbox', notify.clear(keyOf('wheel-back', rid)));
  return run;
}

// ---------------------------------------------------------------- requests, sorted for the screens

export interface RescueRows {
  /** Boards waiting for my three moves. */
  toHelp: Doc<RescueDoc>[];
  /** My boards that came back and that I have not taken yet. */
  back: Doc<RescueDoc>[];
  /** My board that is still out. */
  out: Doc<RescueDoc>[];
  /** Levels passed to me. */
  passed: Doc<RescueDoc>[];
}

export function rescueRows(voyage: Pick<Voyage, 'rescues' | 'chart'>, meId: string, at: number): RescueRows {
  const rows: RescueRows = { toHelp: [], back: [], out: [], passed: [] };
  for (const r of voyage.rescues) {
    const mine = r.data.from === meId;
    if (r.data.kind === 'pass') {
      if (!mine && isOpen(r.data, at) && !voyage.chart.marks.has(r.data.level)) rows.passed.push(r);
    } else if (isOpen(r.data, at)) (mine ? rows.out : rows.toHelp).push(r);
    else if (mine && r.data.status === 'returned' && !r.data.seen) rows.back.push(r);
  }
  return rows;
}
