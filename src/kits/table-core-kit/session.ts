// The match session (spec 4.5 to 4.11): one store per open match, following the synced document, showing my own
// move at once, and turning every action into one compare-and-set write. No React; useTableSession.ts wraps it.
import { TABLE_CAPS } from './catalog';
import { COMFORT, comfortOf } from './comfort';
import { MESSAGES } from './copy';
import { INDEX, catchUpOnChores, storePlan } from './effects';
import {
  awaiting, canOfferDraw, classifyConflict, isHidden, isPlanError, isTableMatch, matchesColl, otherMember, outcomeOf, planAnswer,
  planAskTakeback, planCallOff, planCommit, planOfferDraw, planResign, planShelve, planUndo, planUnshelve, readRunEvents, readState,
  seatOf, storedOutcome, turnId, turnsColl, undoEligibility, unseenPart, LIVE_UNDO_MS,
} from './machine';
import type { AnyTableGame, MatchPlan, PlanError } from './machine';
import { DEV, rematchOn } from './matches';
import { KEEP_FINISHED_MS } from './matches.logic';
import { delOp, setOp } from './port';
import type { Doc, TablePort } from './port';
import { RESULTS, settleResults } from './results';
import { maskEvents } from './seal';
import { seedWords } from './seed';
import { decodeMove, encodeMove } from './testing';
import { buildTrail, samePosition, trailEnd, trailRecords, trailStateAt, viewOf } from './trail';
import type { Trail } from './trail';
import { TableError } from './types';
import type {
  CatchUpRun, Feat, IndexDoc, LastRun, MemberId, NewMatchOptions, NoticeKind, PlayFailReason, PlayResult, ReactionId, ResultRecord, Seat, SeatInfo,
  SessionOptions, TableEvent, TableMatchDoc, TableNotice, TableSession, TurnDoc, TurnRecord,
} from './types';

export type AnySession = TableSession<any, any, any>;

/** A partner's run counts as live when it reaches a mounted session within this time. */
const LIVE_RUN_MS = 20_000;
/** The seen marker of a live run waits this long, so the mover's 3-second undo stays honest. */
export const LIVE_SEEN_MS = 3500;
export const FORCED_DELAY_MS = 600;
const SETTLE_WAIT_MS = 3000;
const MAX_RETRIES = 3;
/** How long to ask, after a lost answer, whether the write got through all the same. */
const LANDED_WAIT_MS = 5000;
/** The phone that ended the match names its moments at once; after this long another phone does it instead. */
const FEATS_GRACE_MS = 5000;
const GHOST_GAP_MS = 200;
const GHOST_LIFE_MS = 4000;

const NO_LEGAL: never[] = [];

interface Derived {
  key: string;
  phase: 'active' | 'over' | 'error';
  errorKind?: 'version' | 'corrupt' | 'engine';
  state?: unknown;
  view?: unknown;
  legal: unknown[];
  outcome: TableSession<unknown, unknown, never>['outcome'];
}

interface LiveMessage {
  k: 'ghost';
  m: string | null;
}

/** Positions whose forced move a member took back. Kept while the app is open: leaving the screen does not play it again. */
const tookBack = new WeakMap<TablePort, Map<string, string>>();
const positionKey = (doc: TableMatchDoc): string => `${doc.table.commitNo}:${doc.table.lastRun?.to ?? 0}`;

/** Does `events` start with everything in `shown`? */
const startsWith = (events: readonly TableEvent[], shown: readonly TableEvent[]): boolean =>
  shown.every((e, i) => JSON.stringify(e) === JSON.stringify(events[i]));

export function playFailure<E>(reason: PlayFailReason, message: string): PlayResult<E> {
  return { ok: false, reason, message };
}

export class MatchSession {
  private readonly coll: string;
  private readonly turns: string;
  private listeners = new Set<() => void>();
  private snapshot: AnySession | null = null;
  private mounts = 0;
  private cleanups: (() => void)[] = [];

  private loaded = false;
  private comfortReady = false;
  private overlay: TableMatchDoc | null = null;
  private busy = false;
  /** A move that reveals something is on its way: the table stays as it was, and nothing can be chosen. */
  private held = false;
  private settling = false;
  private connected = false;
  private justPlayed: AnySession['justPlayed'] = null;
  private notice: TableNotice | null = null;
  private ghost: unknown = null;
  private serial = 0;

  /** The newest settled document, for telling what changed. */
  private last: TableMatchDoc | null = null;
  /** Highest commit watched here; the stored marker may follow later. */
  private watched = 0;
  /** A run of my partner's that my own move went on top of before I had watched it ('both' phases). */
  private missed: { run: LastRun; seen: number } | null = null;
  /** `to` of the newest run that arrived while this session was showing the match. */
  private liveTo = -1;
  private seenTimer: ReturnType<typeof setTimeout> | null = null;
  private undoTimer: ReturnType<typeof setTimeout> | null = null;
  private forcedTimer: ReturnType<typeof setTimeout> | null = null;
  private forcedKey = '';
  /** The position whose forced move was already tried; a returning connection allows another try. */
  private forcedDone = '';
  private featsTimer: ReturnType<typeof setTimeout> | null = null;
  private ghostTimer: ReturnType<typeof setTimeout> | null = null;
  private ghostSend: { at: number; timer: ReturnType<typeof setTimeout> | null; next: string | null } = { at: 0, timer: null, next: null };

  private derived: Derived | null = null;
  private catchUp: CatchUpRun<any> | null = null;
  private trail: { key: string; trail: Trail } | null = null;
  private work: Promise<void> = Promise.resolve();
  private readonly actions: Pick<
    AnySession,
    | 'markSeen' | 'play' | 'undo' | 'askTakeback' | 'answerTakeback' | 'offerDraw' | 'answerDraw' | 'resign' | 'shelve' | 'unshelve'
    | 'react' | 'history' | 'stateAt' | 'describe' | 'sendGhost' | 'dismissNotice' | 'rematch'
  >;

  constructor(
    readonly port: TablePort,
    readonly game: AnyTableGame,
    readonly matchId: string,
    private opts: SessionOptions<any, any, any> = {},
  ) {
    this.coll = matchesColl(game.id);
    this.turns = turnsColl(game.id);
    this.actions = {
      markSeen: () => this.markSeen(),
      play: (m, extra) => this.play(m, extra),
      undo: () => this.undo(),
      askTakeback: () => this.askTakeback(),
      answerTakeback: (grant) => this.answer('takeback', grant),
      offerDraw: () => this.ask(planOfferDraw),
      answerDraw: (accept) => this.answer('draw', accept),
      resign: () => this.resign(),
      shelve: () => this.act((d, me, now) => planShelve(d, me, now)).then(() => undefined),
      unshelve: () => this.act((d, _me, now) => planUnshelve(d, now)).then(() => undefined),
      react: (n, r) => this.react(n, r),
      history: () => this.history(),
      stateAt: (n) => this.stateAt(n),
      describe: (e) => this.describe(e),
      sendGhost: (m) => this.sendGhost(m),
      dismissNotice: () => this.setNotice(null),
      rematch: (o) => this.rematch(o),
    };
  }

  // ---- store -------------------------------------------------------------------------------------------------

  setOptions(opts: SessionOptions<any, any, any>): void {
    this.opts = opts;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): AnySession => (this.snapshot ??= this.build());

  private emit(): void {
    this.snapshot = null;
    this.schedule();
    for (const cb of [...this.listeners]) cb();
  }

  /** Resolves when every queued write, notification and payout started so far is done. For tests. */
  async idle(): Promise<void> {
    let seen: Promise<void> | null = null;
    while (seen !== this.work) {
      seen = this.work;
      await seen;
    }
  }

  private enqueue(what: string, run: () => Promise<unknown>): void {
    this.work = this.work.then(run).then(
      () => undefined,
      (err: unknown) => console.error(`[table] ${what} failed`, err),
    );
  }

  /** Starts following the match. Returns the matching unmount. Safe to call twice (React strict mode). */
  mount(): () => void {
    if (this.mounts++ === 0) this.start();
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      if (--this.mounts === 0) this.stop();
    };
  }

  private start(): void {
    const { port } = this;
    this.cleanups = [
      port.subscribe(this.coll, () => this.onDoc()),
      port.subscribe(COMFORT, () => this.emit()),
      port.subscribe(this.turns, () => this.emit()),
      port.subscribe(RESULTS, () => this.onResult()),
      port.subscribe(INDEX, () => this.makeGood()),
      port.subscribeEnv(() => this.onEnv()),
      port.channel(this.liveChannel()).on((msg, from) => this.onLive(msg, from)),
    ];
    port.setPresence({ table: this.matchId });
    this.connected = port.connected();
    const ready = (coll: string): Promise<unknown> =>
      port.load(coll).catch((err: unknown) => console.error('[table] could not load', coll, err));
    void ready(this.coll).then(() => {
      this.onDoc();
      this.loaded = true;
      this.emit();
    });
    void ready(COMFORT).then(() => {
      this.comfortReady = true;
      this.emit();
    });
    void ready(RESULTS).then(() => this.onResult());
    void ready(INDEX).then(() => this.makeGood());
    this.onDoc();
  }

  private stop(): void {
    for (const off of this.cleanups) off();
    this.cleanups = [];
    this.port.setPresence({ table: null });
    if (this.seenTimer) {
      clearTimeout(this.seenTimer);
      this.seenTimer = null;
      this.writeSeen();
    }
    for (const timer of [this.undoTimer, this.forcedTimer, this.featsTimer, this.ghostTimer, this.ghostSend.timer]) if (timer) clearTimeout(timer);
    this.undoTimer = this.forcedTimer = this.featsTimer = this.ghostTimer = null;
    this.ghostSend = { at: 0, timer: null, next: null };
    this.forcedKey = '';
    this.ghost = null;
    this.missed = null;
    this.loaded = false;
    this.last = null;
  }

  // ---- reading -----------------------------------------------------------------------------------------------

  private cached(): Doc<TableMatchDoc> | undefined {
    return this.port.get<TableMatchDoc>(this.coll, this.matchId);
  }

  private shown(): TableMatchDoc | undefined {
    return this.overlay ?? this.cached()?.data;
  }

  private get me(): MemberId | undefined {
    return this.port.me()?.id;
  }

  private partnerHere(): boolean {
    const p = this.port.partnerPresence();
    return p.online && p.state.table === this.matchId;
  }

  private onEnv(): void {
    const up = this.port.connected();
    if (up && !this.connected) {
      this.forcedDone = '';
      if (this.notice?.kind === 'offline') this.notice = null;
      this.makeGood();
      this.onResult();
    }
    this.connected = up;
    if (this.ghost !== null && !this.partnerHere()) this.ghost = null;
    this.emit();
  }

  /** Inbox upkeep of mine for this match that never got done: the app was closed, or the answer was lost. */
  private makeGood(): void {
    const chores = this.port.get<IndexDoc>(INDEX, this.matchId)?.data.chores;
    if (chores?.by === this.me && this.port.connected()) this.enqueue('catching up on the inbox', () => catchUpOnChores(this.port, this.matchId));
  }

  private onDoc(): void {
    const doc = this.cached();
    if (doc && !doc.pending) this.notePartner(doc);
    else if (!doc) this.last = null;
    this.emit();
  }

  /** Once the record is complete this phone settles its own side. If nobody completes it, this phone does. */
  private onResult(): void {
    const { port, me } = this;
    const record = port.get<ResultRecord>(RESULTS, this.matchId)?.data;
    if (!me || !record || !port.connected()) return;
    if (!record.featsDone) {
      this.featsTimer ??= setTimeout(() => {
        this.featsTimer = null;
        const doc = this.cached()?.data;
        const open = port.get<ResultRecord>(RESULTS, this.matchId)?.data.featsDone !== true;
        if (open && port.connected() && isTableMatch(doc) && this.getSnapshot().phase === 'over') this.enqueue('recording the result', () => this.recordFeats(doc));
      }, Math.max(0, record.finishedAt + FEATS_GRACE_MS - port.now()));
      return;
    }
    if (this.settling || record.settled?.[me]) return;
    this.settling = true;
    this.enqueue('settling', () => settleResults(port).finally(() => (this.settling = false)));
  }

  /** What the other phone did, compared with the last settled document. */
  private notePartner(doc: Doc<TableMatchDoc>): void {
    const next = doc.data;
    const prev = this.last;
    if (!isTableMatch(next)) return;
    this.last = next;
    const me = this.me;
    if (!me || !prev || prev === next || !this.loaded) return;
    const run = next.table.lastRun;
    const old = prev.table.lastRun;
    const same = prev.table.commitNo === next.table.commitNo;
    if (run && run.by !== me && !same) {
      this.ghost = null;
      if (this.port.now() - run.at < LIVE_RUN_MS) this.liveTo = run.to;
    }
    if (doc.updatedBy === me) return;
    const partner = this.nameOf(otherMember(next, me));
    if (same && next.status === 'active' && prev.status === 'active') {
      if (old && old.by !== me && (run?.to ?? 0) < old.to) this.setNotice('retracted', MESSAGES.retracted(partner));
      else if (prev.table.ask?.by === me && !next.table.ask) {
        // a take-back that was granted has moved the run back; one that was declined has not
        if (prev.table.ask.kind === 'draw') this.setNotice('declined', MESSAGES.declined);
        else if ((run?.to ?? 0) === (old?.to ?? 0)) this.setNotice('declined', MESSAGES.declinedTakeback);
        else this.setNotice('granted', MESSAGES.granted(partner));
      }
    }
    if (next.table.shelvedBy && next.table.shelvedBy !== me && !prev.table.shelvedBy) this.setNotice('shelved', MESSAGES.shelved);
    if (next.status === 'finished' && prev.status === 'active') this.enqueue('settling', () => settleResults(this.port));
  }

  private setNotice(kind: NoticeKind | null, text = ''): void {
    if (kind === null && this.notice === null) return;
    this.notice = kind === null ? null : { key: `${this.matchId}:${kind}:${++this.serial}`, kind, text };
    this.emit();
  }

  private nameOf(member: MemberId): string {
    return this.port.members().find((m) => m.id === member)?.name ?? 'Your partner';
  }

  private derive(doc: TableMatchDoc, seat: Seat): Derived {
    const sealed = doc.table?.game as { $sealed?: string } | undefined;
    const position = !isTableMatch(doc) ? 'bad' : sealed && typeof sealed.$sealed === 'string' ? sealed.$sealed : JSON.stringify(doc.table.game);
    const key = `${seat}|${doc.status}|${doc.table?.shelvedBy ?? ''}|${doc.table?.v}|${doc.result?.reason ?? ''}|${position}`;
    if (this.derived?.key === key) return this.derived;
    const fail = (errorKind: Derived['errorKind']): Derived => ({ key, phase: 'error', errorKind, legal: NO_LEGAL, outcome: null });
    const make = (): Derived => {
      if (!isTableMatch(doc)) return fail('corrupt');
      if (doc.table.v !== this.game.version) return fail('version');
      let state: unknown;
      try {
        state = readState(this.game, doc, this.matchId);
      } catch {
        return fail('corrupt');
      }
      try {
        const may = awaiting(doc).includes(doc.players[seat]);
        return {
          key, phase: doc.status === 'active' ? 'active' : 'over', state, view: viewOf(this.game, state, seat),
          legal: may ? this.game.legalMoves(state, seat) : NO_LEGAL, outcome: outcomeOf(this.game, doc, state),
        };
      } catch (err) {
        console.error(`[table] ${this.game.id}: the rules failed on match ${this.matchId}`, err);
        return fail('engine');
      }
    };
    return (this.derived = make());
  }

  private deriveCatchUp(doc: TableMatchDoc, me: MemberId, seat: Seat): CatchUpRun<any> | null {
    const newest = doc.table.lastRun;
    const theirs = newest !== null && newest.by !== me;
    const run = theirs ? newest : (this.missed?.run ?? null);
    const seen = theirs ? Math.max(doc.table.seen[me] ?? 0, this.watched) : (this.missed?.seen ?? 0);
    if (!run || run.to <= seen || doc.status === 'abandoned') return (this.catchUp = null);
    const live = this.liveTo === run.to;
    const all = readRunEvents(run, this.matchId);
    const part = unseenPart(run, all, seen);
    const key = `${this.matchId}:${part.from}-${run.to}`;
    if (this.catchUp?.key === key && this.catchUp.live === live) return this.catchUp;
    const events = maskEvents(this.game, part.events, seat);
    return (this.catchUp = {
      key, from: part.from, seat: run.seat, by: run.by, events, lines: events.map((e) => this.describe(e)), live,
      truncated: run.truncated === true && part.events.length === all.length,
      ...(run.note ? { note: run.note } : {}),
    });
  }

  private names(): [string, string] {
    const players = this.shown()?.players;
    return players ? [this.nameOf(players[0]), this.nameOf(players[1])] : ['Player one', 'Player two'];
  }

  private describe(e: TableEvent): string {
    return this.game.describe(e, this.names());
  }

  private seats(doc: TableMatchDoc | undefined): [SeatInfo, SeatInfo] {
    const one = (seat: Seat): SeatInfo => {
      const id = doc?.players[seat] ?? '';
      const m = this.port.members().find((x) => x.id === id);
      return { seat, who: id, name: m?.name ?? 'Your partner', color: m?.color ?? 'var(--color-muted)', otter: m?.otter ?? null, isMe: id !== '' && id === this.me };
    };
    return [one(0), one(1)];
  }

  private build(): AnySession {
    const doc = this.shown();
    const me = this.me;
    const base = {
      ...this.actions,
      matchId: this.matchId, game: this.game.id, mode: 'partner' as const, rules: undefined as unknown, tags: {} as Record<string, string>,
      seats: this.seats(doc), me: 0 as Seat, view: undefined as never, toMove: null, myTurn: false, legal: NO_LEGAL as unknown[], commitNo: 0,
      outcome: null, calledOff: false, online: this.port.online(), busy: this.busy, catchUp: null, justPlayed: this.justPlayed,
      canUndo: 'no' as const, takebacks: [0, 0] as [number, number], asking: null, canOfferDraw: false, partnerHere: this.partnerHere(), ghost: this.ghost, notice: this.notice,
      fair: { words: [] as string[], verify: () => this.verify() },
    };
    const seat = doc && me && Array.isArray(doc.players) ? seatOf(doc, me) : null;
    if (!doc || !me || seat === null) return { ...base, phase: this.loaded && me ? 'missing' : 'loading' };
    const d = this.derive(doc, seat);
    const t = doc.table;
    if (!isTableMatch(doc)) return { ...base, me: seat, phase: 'error', errorKind: 'corrupt', calledOff: (doc as TableMatchDoc).status === 'abandoned' };
    const phase = d.phase === 'active' && t.shelvedBy ? 'shelved' : d.phase;
    const myTurn = phase === 'active' && awaiting(doc).includes(me);
    const over = phase === 'over';
    const ask = doc.status === 'active' ? t.ask : undefined;
    return {
      ...base,
      phase,
      ...(d.errorKind ? { errorKind: d.errorKind } : {}),
      mode: t.mode, rules: t.rules, rulesName: t.rulesName, presetId: t.presetId, stake: t.stake, headStart: t.headStart, botLevel: t.botLevel,
      tags: t.tags ?? {}, me: seat, view: d.view as never, toMove: t.toMove, myTurn, legal: myTurn && !this.held ? d.legal : NO_LEGAL, commitNo: t.commitNo,
      ...(t.scores ? { scores: t.scores } : {}),
      outcome: phase === 'error' ? storedOutcome(doc) : d.outcome, calledOff: doc.status === 'abandoned',
      catchUp: phase === 'error' ? null : this.deriveCatchUp(doc, me, seat),
      canUndo: this.busy || phase !== 'active' ? 'no' : undoEligibility(doc, me, this.port.now(), this.partnerHere(), TABLE_CAPS.oops),
      takebacks: [t.oops?.[doc.players[0]] ?? 0, t.oops?.[doc.players[1]] ?? 0],
      asking: ask ? { kind: ask.kind, mine: ask.by === me } : null,
      canOfferDraw: phase === 'active' && canOfferDraw(doc, me),
      fair: { words: seedWords(t.seed), verify: () => this.verify(), ...(over && d.state !== undefined ? { finalState: d.state } : {}) },
      ...(doc.rematchId ? { rematchId: doc.rematchId } : {}),
    };
  }

  // ---- timers that follow the position -----------------------------------------------------------------------

  private schedule(): void {
    if (this.mounts === 0) return;
    this.scheduleUndoEdge();
    this.scheduleForced();
  }

  /** 'live' turns into 'free' by itself after three seconds. */
  private scheduleUndoEdge(): void {
    const back = this.shown()?.table?.back;
    const left = back && back.by === this.me ? back.at + LIVE_UNDO_MS - this.port.now() : 0;
    if (left <= 0 || this.undoTimer) return;
    this.undoTimer = setTimeout(() => {
      this.undoTimer = null;
      this.emit();
    }, left + 20);
  }

  /** Plays my only possible move for me (spec 4.10), once per position. */
  private scheduleForced(): void {
    const s = this.getSnapshot();
    const me = this.me;
    const doc = this.shown();
    const key = isTableMatch(doc) ? positionKey(doc) : '';
    const comfort = comfortOf(this.port, me);
    const ready =
      me !== undefined && this.comfortReady && this.loaded && s.myTurn && !s.catchUp && !s.busy && this.connected && !s.asking && comfort.autoForced &&
      key !== this.forcedDone && key !== tookBack.get(this.port)?.get(this.matchId) && !this.cached()?.pending;
    const move = ready ? this.forcedMove(s.me) : null;
    if (move === null) {
      if (this.forcedTimer) clearTimeout(this.forcedTimer);
      this.forcedTimer = null;
      this.forcedKey = '';
      return;
    }
    if (this.forcedKey === key) return;
    if (this.forcedTimer) clearTimeout(this.forcedTimer);
    this.forcedKey = key;
    this.forcedTimer = setTimeout(
      () => {
        this.forcedTimer = null;
        this.forcedKey = '';
        this.forcedDone = key;
        void this.play(move, undefined, true).then((r) => {
          if (r.ok) this.setNotice('forced', MESSAGES.forced);
        });
      },
      comfort.speed === 'off' ? 0 : FORCED_DELAY_MS,
    );
  }

  private forcedMove(seat: Seat): unknown {
    const state = this.derived?.state;
    if (state === undefined) return null;
    try {
      return this.game.forced?.(state, seat) ?? null;
    } catch (err) {
      console.error(`[table] ${this.game.id}: forced() failed`, err);
      return null;
    }
  }

  // ---- seen markers ------------------------------------------------------------------------------------------

  private markSeen(): void {
    const run = this.getSnapshot().catchUp;
    const stored = this.shown()?.table.lastRun;
    if (!run || !stored) return;
    if (stored.by === this.me) {
      this.missed = null; // my own commit already carries the marker past it
      this.emit();
      return;
    }
    this.watched = Math.max(this.watched, stored.to);
    const wait = run.live ? stored.at + LIVE_SEEN_MS - this.port.now() : 0;
    if (this.seenTimer) clearTimeout(this.seenTimer);
    this.seenTimer = null;
    if (wait > 0) {
      this.seenTimer = setTimeout(() => {
        this.seenTimer = null;
        this.writeSeen();
      }, wait);
    } else this.writeSeen();
    this.emit();
  }

  private writeSeen(): void {
    const me = this.me;
    const doc = this.cached()?.data;
    if (!me || !isTableMatch(doc)) return;
    const run = doc.table.lastRun;
    // a move taken back in the meantime was never "seen": the marker stops at what is still on the table
    const n = run && run.by !== me ? Math.min(this.watched, run.to) : 0;
    if (n <= (doc.table.seen[me] ?? 0)) return;
    this.port
      .merge(this.coll, this.matchId, { table: { seen: { [me]: n } } })
      .catch((err: unknown) => console.error('[table] could not store the seen marker', err));
  }

  // ---- writing -----------------------------------------------------------------------------------------------

  /** The document once none of my own queued merges is still on its way (they would move the revision). */
  private settledDoc(): Promise<Doc<TableMatchDoc> | undefined> {
    const now = this.cached();
    if (!now?.pending) return Promise.resolve(now);
    return new Promise((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        off();
        resolve(this.cached());
      };
      const off = this.port.subscribe(this.coll, () => {
        if (!this.cached()?.pending) done();
      });
      const timer = setTimeout(done, SETTLE_WAIT_MS);
    });
  }

  /** After a write of mine: the inboxes, and at the end the record and the payout. */
  private afterWrite(plan: MatchPlan, tell: () => Promise<void>): void {
    if (this.notice?.kind === 'offline') this.notice = null;
    this.enqueue('telling your partner', tell);
    if (plan.outcome) {
      this.enqueue('recording the result', () => this.recordFeats(plan.doc));
      this.enqueue('settling', () => settleResults(this.port));
    }
  }

  /** The answer to a write never came. Did it get through all the same? */
  private async landed(plan: MatchPlan): Promise<boolean> {
    const { port } = this;
    if (!port.reachable()) return false;
    const ask = (coll: string): Promise<boolean> =>
      Promise.race([port.refresh(coll).catch(() => false), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), LANDED_WAIT_MS))]);
    if (!(await ask(this.coll))) return false;
    const now = this.cached()?.data;
    if (now?.updatedAt === plan.doc.updatedAt && now.table.commitNo === plan.doc.table.commitNo) return true;
    // my partner may have gone on from there already: my turn document tells
    const turn = plan.turns[0];
    if (!turn || !(await ask(this.turns))) return false;
    const stored = port.get<TurnDoc>(this.turns, turnId(this.matchId, turn.n))?.data;
    return stored !== undefined && stored.by === turn.by && stored.at === turn.at && stored.move === turn.move;
  }

  /** The finishing phone adds the game's notable moments to the record; the others wait for them. */
  private async recordFeats(doc: TableMatchDoc): Promise<void> {
    let feats: Feat[] = [];
    const find = this.opts.feats;
    if (find) {
      try {
        const trail = await this.loadTrail(doc);
        feats = find(readState(this.game, doc, this.matchId), trailRecords(this.game, trail, null, true));
      } catch (err) {
        console.error(`[table] ${this.game.id}: feats() failed`, err);
      }
    }
    await this.port.merge(RESULTS, this.matchId, {
      feats: feats.map((f) => f.id), featLines: feats.filter((f) => f.feed).map((f) => f.line), featsDone: true,
    });
  }

  /** Stores a plan; a lost answer counts as success when the write turns out to have landed. Rejects like the batch. */
  private async write(doc: Doc<TableMatchDoc>, plan: MatchPlan, me: MemberId): Promise<void> {
    const { port, matchId } = this;
    let tell: () => Promise<void>;
    try {
      tell = await storePlan(port, { matchId, me, rev: doc.rev, prev: doc.data, plan });
    } catch (err) {
      if (!port.isOffline(err) || !(await this.landed(plan))) throw err;
      tell = () => catchUpOnChores(port, matchId);
    }
    this.afterWrite(plan, tell);
  }

  /** In a 'both' phase my move can go on top of one I have not watched yet: keep it for the Catch-up. */
  private keepMissed(doc: TableMatchDoc, me: MemberId): void {
    const run = doc.table.lastRun;
    const seen = Math.max(doc.table.seen[me] ?? 0, this.watched);
    if (run && run.by !== me && run.to > seen) this.missed = { run, seen };
  }

  private async play(move: unknown, extra: { note?: string } = {}, auto = false): Promise<PlayResult<any>> {
    const no = (reason: PlayFailReason, message: string): PlayResult<any> => playFailure(reason, message);
    const { port, game, matchId } = this;
    if (this.busy) return no('busy', MESSAGES.busy);
    if (!port.reachable()) return no('offline', MESSAGES.offline);
    const me = this.me;
    const found = this.cached();
    if (!me || !found || this.getSnapshot().phase === 'error') return no('stale', MESSAGES.stale);

    const planOn = (doc: TableMatchDoc): MatchPlan | PlanError =>
      planCommit(
        doc, game, me, move,
        {
          matchId, now: port.now(), note: extra.note, auto, strict: DEV,
          autoForced: (m) => this.comfortReady && comfortOf(port, m).autoForced,
        },
        { partner: this.nameOf(otherMember(doc, me)) },
      );
    const together = found.data.table.toMove === 'both';
    /** The events the player has been shown before the server had the move; null while it is held back. */
    let shown: TableEvent[] | null = null;
    const publish = (plan: MatchPlan, events: TableEvent[]): void => {
      this.justPlayed = { key: `${matchId}:${plan.turns[0]!.n}:${++this.serial}`, by: auto ? 'auto' : 'me', events };
    };
    /** What reveals nothing is on the table at once; anything else waits for the server (spec 4.5, step 8). */
    const preview = (plan: MatchPlan, events: TableEvent[]): void => {
      if (plan.reveals) {
        this.held = true;
        this.overlay ??= found.data;
      } else {
        this.held = false;
        this.overlay = plan.doc;
        if (!shown) publish(plan, (shown = events));
      }
      this.emit();
    };
    const stale = (): PlayResult<any> => {
      if (shown) this.justPlayed = null;
      this.setNotice('stale', MESSAGES.stale);
      return no('stale', MESSAGES.stale);
    };

    let base = found;
    try {
      let plan = planOn(base.data);
      if (isPlanError(plan)) return no(plan.error, plan.message);
      const seat = seatOf(base.data, me)!;
      this.busy = true;
      this.ghost = null;
      if (together) this.keepMissed(base.data, me);
      preview(plan, maskEvents(game, plan.events, seat));

      for (let retries = 0; ; ) {
        const fresh = await this.settledDoc();
        if (!fresh || fresh.rev !== base.rev || fresh.data !== base.data) {
          if (classifyConflict(base.data, fresh?.data) === 'stale') return stale();
          base = fresh!;
          plan = planOn(base.data);
          if (isPlanError(plan)) return stale();
          if (together) this.keepMissed(base.data, me);
          preview(plan, maskEvents(game, plan.events, seat));
        }
        const done: MatchPlan = plan;
        try {
          await this.write(base, done, me);
        } catch (err) {
          if (!port.isConflict(err)) throw err;
          await port.load(this.coll);
          if (++retries > MAX_RETRIES) return stale();
          continue; // the cache now holds what the partner wrote; the top of the loop decides
        }
        this.watched = Math.max(this.watched, done.doc.table.commitNo);
        const events = maskEvents(game, done.events, seat);
        if (this.held) {
          const seenAlready: TableEvent[] = shown ?? [];
          const rest = startsWith(events, seenAlready) ? events.slice(seenAlready.length) : events;
          if (!shown || rest.length) publish(done, rest);
        }
        return { ok: true, commitNo: done.doc.table.commitNo, events, finished: done.outcome !== null };
      }
    } catch (err) {
      if (shown) this.justPlayed = null;
      if (port.isOffline(err)) {
        this.setNotice('offline', MESSAGES.offline);
        return no('offline', MESSAGES.offline);
      }
      console.error('[table] a move could not be played', err);
      return no('stale', MESSAGES.stale);
    } finally {
      this.overlay = null;
      this.held = false;
      this.busy = false;
      this.emit();
    }
  }

  /**
   * Every other write: read, plan, compare-and-set, and again while the plan still applies. Resolves the plan
   * that was stored, or null when it no longer applied (the snapshot shows why) or could not be sent.
   */
  private async act(make: (doc: TableMatchDoc, me: MemberId, now: number) => MatchPlan | null): Promise<MatchPlan | null> {
    const { port, me } = this;
    if (!me || this.busy) return null;
    if (!port.reachable()) {
      this.setNotice('offline', MESSAGES.offlineAction);
      return null;
    }
    this.busy = true;
    this.emit();
    try {
      for (let retries = 0; ; retries++) {
        const doc = await this.settledDoc();
        const plan = doc ? make(doc.data, me, port.now()) : null;
        if (!doc || !plan) return null;
        try {
          await this.write(doc, plan, me);
        } catch (err) {
          if (!port.isConflict(err)) throw err;
          await port.load(this.coll);
          if (retries >= MAX_RETRIES) {
            this.setNotice('stale', MESSAGES.stale);
            return null;
          }
          continue;
        }
        return plan;
      }
    } catch (err) {
      if (port.isOffline(err)) this.setNotice('offline', MESSAGES.offlineAction);
      else {
        console.error('[table] an action failed', err);
        this.setNotice('stale', MESSAGES.stale);
      }
      return null;
    } finally {
      this.busy = false;
      this.emit();
    }
  }

  private async undo(): Promise<boolean> {
    if (this.getSnapshot().canUndo === 'ask') {
      await this.askTakeback();
      return false;
    }
    const done = await this.act((doc, me, now) => {
      const can = undoEligibility(doc, me, now, this.partnerHere(), false);
      return can === 'free' || can === 'live' ? planUndo(doc, now) : null;
    });
    if (!done) return false;
    this.justPlayed = null;
    // a forced move is not played again in this position: taking it back was the point
    let positions = tookBack.get(this.port);
    if (!positions) tookBack.set(this.port, (positions = new Map()));
    positions.set(this.matchId, positionKey(done.doc));
    this.emit();
    return true;
  }

  private async askTakeback(): Promise<void> {
    if (!TABLE_CAPS.oops) throw new TableError('unavailable', MESSAGES.unavailable);
    await this.ask(planAskTakeback);
  }

  private async ask(plan: typeof planAskTakeback): Promise<void> {
    const asked = await this.act((doc, me, now) => plan(doc, me, now));
    if (asked && this.notice?.kind === 'declined') this.setNotice(null); // that was the answer to an earlier request
  }

  private async answer(kind: 'takeback' | 'draw', yes: boolean): Promise<void> {
    const n = this.shown()?.table.ask?.n;
    await this.act((doc, me, now) => (doc.table.ask?.n === n ? planAnswer(doc, me, kind, yes, now) : null));
  }

  private async resign(): Promise<void> {
    const broken = this.getSnapshot().phase === 'error';
    if (!broken) {
      await this.act((doc, me, now) => planResign(doc, me, now));
      return;
    }
    const doc = this.cached();
    if (!doc || doc.data.status === 'abandoned' || doc.data.status === 'finished') return; // over is over: the result stays
    if (isTableMatch(doc.data)) {
      await this.act((d, _me, now) => (d.status === 'active' ? planCallOff(d, now) : null));
      return;
    }
    // too damaged to rewrite: put it away and take its row off every list
    try {
      const { doc: next } = planCallOff(doc.data, this.port.now());
      await this.port.batch([setOp(this.coll, this.matchId, next, { ifRev: doc.rev }), delOp(INDEX, this.matchId)]);
    } catch (err) {
      console.error('[table] could not put a damaged match away', err);
      this.setNotice(this.port.isOffline(err) ? 'offline' : 'stale', this.port.isOffline(err) ? MESSAGES.offlineAction : MESSAGES.stale);
    }
  }

  private async rematch(o: Partial<NewMatchOptions<unknown>> = {}): Promise<{ matchId: string }> {
    const doc = this.shown();
    if (!isTableMatch(doc) || doc.status === 'active') throw new TableError('unavailable', MESSAGES.notOver);
    return rematchOn(this.port, this.game, this.matchId, doc, o);
  }

  private async react(n: number, r: ReactionId | null): Promise<void> {
    const me = this.me;
    if (!me) return;
    await this.port.load(this.turns);
    const id = turnId(this.matchId, n);
    const turn = this.port.get<TurnDoc>(this.turns, id)?.data;
    if (!turn) return;
    await this.port.merge(this.turns, id, { reactions: { [me]: r !== null && turn.reactions?.[me] === r ? null : r } });
  }

  // ---- history -----------------------------------------------------------------------------------------------

  private async loadTrail(doc: TableMatchDoc): Promise<Trail> {
    await this.port.load(this.turns);
    const moves = this.port
      .list<TurnDoc>(this.turns)
      .map((d) => d.data)
      .filter((d) => d.matchId === this.matchId && d.n <= doc.table.commitNo)
      .sort((a, b) => a.n - b.n)
      .map((d) => ({ n: d.n, seat: d.seat, by: d.by, code: d.move, at: d.at, auto: d.auto, note: d.note, reactions: d.reactions }));
    const t = doc.table;
    const key = `${t.seed}:${t.v}`;
    const known = this.trail?.key === key ? this.trail.trail : undefined;
    const trail = buildTrail(this.game, { rules: t.rules, seed: t.seed, firstSeat: t.firstSeat, headStart: t.headStart }, moves, known);
    this.trail = { key, trail };
    return trail;
  }

  private async history(): Promise<TurnRecord<any, any>[]> {
    const doc = this.shown();
    const { phase, me } = this.getSnapshot();
    if (!doc || phase === 'error' || phase === 'loading' || phase === 'missing') return [];
    return trailRecords(this.game, await this.loadTrail(doc), me, phase === 'over');
  }

  private async stateAt(n: number): Promise<any> {
    const s = this.getSnapshot();
    const doc = this.shown();
    if (!doc || s.phase === 'error' || n >= s.commitNo) return s.view;
    const trail = await this.loadTrail(doc);
    // a match whose move list was tidied away, wholly or in part, only has its last position left
    if (!this.complete(doc, trail) && n > (trail.steps.at(-1)?.info.n ?? 0)) return s.view;
    return viewOf(this.game, trailStateAt(trail, n), s.me);
  }

  /** Is every move of the match in the list? Housekeeping removes the newest ones first. */
  private complete(doc: TableMatchDoc, trail: Trail): boolean {
    return trail.firstBad !== undefined || (trail.steps.at(-1)?.info.n ?? 0) === (doc.table.lastRun?.to ?? 0);
  }

  /** Replays the whole match from its seed and compares it with what is stored (spec 4.21). */
  private async verify(): Promise<{ ok: boolean; commitsChecked: number; firstBad?: number }> {
    const doc = this.cached()?.data;
    if (!isTableMatch(doc) || doc.table.v !== this.game.version) return { ok: false, commitsChecked: 0 };
    this.trail = null; // from scratch: this is the point of the check
    const trail = await this.loadTrail(doc);
    if (!this.complete(doc, trail)) {
      const old = doc.status !== 'active' && this.port.now() - (doc.finishedAt ?? doc.updatedAt) > KEEP_FINISHED_MS;
      if (old || !trail.steps.length) return { ok: true, commitsChecked: 0 }; // the move list is no longer kept
    }
    if (trail.firstBad !== undefined) return { ok: false, commitsChecked: trail.steps.length, firstBad: trail.firstBad };
    let stored: unknown;
    try {
      stored = readState(this.game, doc, this.matchId);
    } catch {
      return { ok: false, commitsChecked: trail.steps.length };
    }
    return { ok: samePosition(trailEnd(trail), stored), commitsChecked: trail.steps.length };
  }

  // ---- the live channel --------------------------------------------------------------------------------------

  private liveChannel(): string {
    return `table-core-kit.live.${this.matchId}`;
  }

  private onLive(raw: unknown, from: MemberId): void {
    const msg = raw as Partial<LiveMessage> | null;
    if (!msg || msg.k !== 'ghost' || from === this.me || isHidden(this.game)) return;
    if (this.ghostTimer) clearTimeout(this.ghostTimer);
    this.ghostTimer = null;
    let ghost: unknown = null;
    if (typeof msg.m === 'string') {
      try {
        ghost = decodeMove(this.game, msg.m);
      } catch {
        ghost = null; // a preview this version cannot read is simply not shown
      }
      this.ghostTimer = setTimeout(() => {
        this.ghostTimer = null;
        this.ghost = null;
        this.emit();
      }, GHOST_LIFE_MS);
    }
    this.ghost = ghost;
    this.emit();
  }

  /** Shows my partner the move I am lining up. At most five a second, the newest wins. */
  private sendGhost(move: unknown): void {
    if (!TABLE_CAPS.ghost || isHidden(this.game) || !this.partnerHere()) return;
    let code: string | null = null;
    if (move !== null) {
      const state = this.derived?.state;
      try {
        if (state === undefined || this.game.reveals?.(state, move)) return;
        code = encodeMove(this.game, move);
      } catch {
        return; // an unfinished selection: nothing to preview yet
      }
    }
    const box = this.ghostSend;
    const send = (): void => {
      box.timer = null;
      box.at = Date.now();
      this.port.channel(this.liveChannel()).send({ k: 'ghost', m: box.next } satisfies LiveMessage);
    };
    box.next = code;
    if (box.timer) return;
    const wait = box.at + GHOST_GAP_MS - Date.now();
    if (wait <= 0) send();
    else box.timer = setTimeout(send, wait);
  }
}

