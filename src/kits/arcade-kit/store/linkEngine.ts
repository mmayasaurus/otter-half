// The live versus link without React (spec 4.10): one durable document for everything that must survive a dropped
// socket, one channel for heartbeats, reliable events and mini-views. link.ts binds it to a component.
import { channel, db, newId, now } from '@/core/sdk';
import type { Channel } from '@/core/sdk';
import { stats } from '@/core/services';
import { countdownStart } from '@/core/live';
import { getPref, setPref } from '@/core/prefs';
import { getVariant } from '../catalog';
import {
  HEARD_FRESH_MS, HEARTBEAT_MS, NEXT_ROUND_LEAD_MS, READY_FRESH_MS, START_LEAD_MS, VIEW_THROTTLE_MS, canPickUp,
  canStart, finishRound, linkStatus, publicRounds, resumeRound, seriesView, setReady, setUnready, startRound,
  versionsDiffer, voidRound,
} from '../logic/link';
import type { BestOf, LinkDoc } from '../logic/link';
import { createReliable } from '../logic/reliable';
import type { ReliableChannel } from '../logic/reliable';
import type { ArcadeGameId, ComfortLevel, LinkStatus, MemberId, ScoreSpec, Unsub, VersusLink } from '../types';
import { C, background, guarded, id, loadLocal, readData, updateIf } from './io';
import { recordOutcome } from './outcomes';
import { rewardMoment } from './rewards';
import { submitRun } from './runs';
import { viewClock } from './signal';

type VsMsg<E, V> =
  | { t: 'h'; ep: string; r: number; ack: number }
  | { t: 'e'; ep: string; r: number; n: number; d: E; ack: number; lo?: number }
  | { t: 'v'; ep: string; r: number; d: V }
  | { t: 'bye'; ep: string };

export interface LinkEngineOptions {
  gameId: ArcadeGameId; variantId: string; bestOf: BestOf; rulesVersion: number;
  me: MemberId; partner: MemberId;
  comfort: () => ComfortLevel;
}

type Away = { reason: 'silent' | 'left' | 'round-void'; since: number };
interface Round { epoch: string; round: number; startAt: number; }

/** What the kit's own components may do with a link beyond its public face. */
export interface LinkControls {
  gameId: ArcadeGameId;
  variantId: string;
  /** Both sides have reported different rules versions: a start is impossible until one refreshes. */
  versionsDiffer: boolean;
  partnerReady: boolean;
  /** A half-played series is waiting here. */
  pickUp?: { mine: number; theirs: number };
  freshSeries(): void;
  /** After a void: back to the ready check. */
  backToLobby(): void;
  continueSolo(): void;
  saveForLater(): void;
}

export const CONTROLS = Symbol('arcade-kit.link');
export type InternalLink<E, V> = VersusLink<E, V> & { [CONTROLS]?: LinkControls };
/** Attach the controls without making them part of the link's enumerable, public face. */
export function withControls<E, V>(link: VersusLink<E, V>, controls: LinkControls): InternalLink<E, V> {
  return Object.defineProperty(link, CONTROLS, { value: controls, enumerable: false }) as InternalLink<E, V>;
}
export const controlsOf = (link: VersusLink<unknown, unknown> | undefined): LinkControls | undefined =>
  (link as InternalLink<unknown, unknown> | undefined)?.[CONTROLS];

const TICK_MS = 200;
const READY_REFRESH_MS = 60_000;
const ACK_DELAY_MS = 60;
const EVENT_BUFFER = 256;
const HANDLED_PREF = 'arcade-kit.handledEpochs';

export class LinkEngine<E, V> {
  private readonly o: LinkEngineOptions;
  private readonly docId: string;
  private readonly wire: Channel<VsMsg<E, V>>;
  private readonly spec: ScoreSpec;
  private readonly listeners = new Set<() => void>();
  private readonly eventCbs = new Set<(event: E) => void>();
  private readonly offs: Array<() => void> = [];
  private tick: ReturnType<typeof setInterval> | null = null;

  private doc: LinkDoc | undefined;
  private loaded = false;
  /** I tapped ready in this instance: rounds may start under me. */
  private taking = false;
  private left = false;
  private solo: { startedAt: number; awayMs: number; seed: number } | null = null;
  private round: Round | null = null;
  private roundStartedAt = 0;
  private awayMs = 0;
  private away: Away | null = null;
  private readonly myVoids = new Set<string>();
  private finished: { key: string; score: number; survived: boolean } | null = null;
  private busy = false;

  private reliable: ReliableChannel<E> = createReliable<E>();
  private undelivered: E[] = [];
  private heardAt = 0;
  private beatAt = 0;
  private ackDue: ReturnType<typeof setTimeout> | null = null;
  private view: { value: V } | null = null;
  private viewAt = 0;
  private viewTimer: ReturnType<typeof setTimeout> | null = null;
  private partnerView: V | undefined;
  private partnerOnline: boolean | undefined;
  private lastStatus: LinkStatus = 'idle';
  private snap: InternalLink<E, V>;

  constructor(o: LinkEngineOptions) {
    this.o = o;
    this.docId = id(o.gameId, o.variantId);
    this.spec = getVariant(o.gameId, o.variantId).score;
    this.wire = channel<VsMsg<E, V>>(`arcade-kit.vs.${o.gameId}`);
    this.snap = this.build();
  }

  // ---------------------------------------------------------------- lifecycle

  /** May be called again after stop(): development builds mount every component twice. */
  start(): void {
    this.left = false;
    this.offs.push(this.wire.on((msg, from) => {
      if (from === this.o.partner) this.receive(msg);
    }));
    this.offs.push(db.subscribe(C.links, () => this.readDoc()));
    this.tick = setInterval(() => this.onTick(), TICK_MS);
    background('load live link', async () => {
      await loadLocal(C.links);
      this.loaded = true;
      this.readDoc();
    });
    this.beat();
  }

  /** The component is going away. Leaving mid-round voids the round; it is never a loss. */
  stop(): void {
    if (!this.left) this.leave();
    this.offs.forEach((off) => off());
    this.offs.length = 0;
    if (this.tick) clearInterval(this.tick);
    if (this.ackDue) clearTimeout(this.ackDue);
    if (this.viewTimer) clearTimeout(this.viewTimer);
    this.tick = this.ackDue = this.viewTimer = null;
  }

  subscribe = (cb: () => void): Unsub => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };

  get = (): InternalLink<E, V> => this.snap;

  setPartnerOnline(online: boolean): void {
    const dropped = this.partnerOnline === true && !online;
    this.partnerOnline = online;
    if (dropped) {
      this.heardAt = 0;
      if (this.playing()) this.goAway('silent');
    }
  }

  // ---------------------------------------------------------------- the document

  private write(what: string, edit: (cur: LinkDoc | undefined) => LinkDoc | undefined): Promise<'ok' | 'taken' | 'offline'> {
    return guarded(() => updateIf<LinkDoc>(C.links, this.docId, (cur) => {
      const next = edit(cur);
      return next === cur ? undefined : next;
    })).catch((error: unknown) => {
      console.warn(`[arcade-kit] live link: ${what}`, error);
      return 'offline' as const;
    });
  }

  private readDoc(): void {
    if (!this.loaded) return;
    const doc = readData<LinkDoc>(C.links, this.docId);
    if (doc === this.doc) return;
    this.doc = doc;
    this.follow();
    this.emit();
  }

  /** React to what the document says now. */
  private follow(): void {
    const doc = this.doc;
    if (!doc) return;
    const mine = this.round;
    const sameRound = !!mine && doc.phase === 'round' && doc.epoch === mine.epoch && doc.round === mine.round;

    if (doc.phase === 'round' && !sameRound && !this.solo) {
      if (this.taking && !this.left) this.enter(doc);
      else if (now() >= doc.startAt && !doc.results[this.o.me] && !this.left) {
        // A round this instance never started (a reload mid-round): it cannot be rejoined, so it floats free.
        const { round, epoch } = doc;
        this.myVoids.add(`${epoch}/${round}`);
        void this.write('void a stale round', (cur) => (cur && cur.epoch === epoch ? voidRound(cur, round, now(), true) : cur));
      }
    } else if (sameRound && mine && doc.startAt !== mine.startAt) {
      // Somebody came back: both go again on the new start time.
      this.awayMs += Math.max(0, doc.startAt - (this.away?.since ?? now()));
      this.away = null;
      this.round = { ...mine, startAt: doc.startAt };
    } else if (mine && doc.phase !== 'round' && !this.solo) {
      const past = doc.epoch === mine.epoch ? doc.rounds[mine.round] : undefined;
      if (doc.phase === 'lobby' && past?.void && !this.myVoids.has(`${mine.epoch}/${mine.round}`)) {
        this.goAway('round-void');
      } else if (this.away?.reason !== 'round-void') {
        this.round = null;
        this.away = null;
      }
    }
    if (doc.phase === 'ended' && this.taking) this.settleSeries(doc);
  }

  private enter(doc: LinkDoc): void {
    this.round = { epoch: doc.epoch, round: doc.round, startAt: doc.startAt };
    this.roundStartedAt = doc.startAt;
    this.awayMs = 0;
    this.away = null;
    this.finished = null;
    this.reliable = createReliable<E>((message) => console.warn(message));
    this.undelivered = [];
    this.partnerView = undefined;
    viewClock.at = 0;
    this.view = null;
    // The ready check just proved both are here; the six seconds of patience start with the round.
    this.heardAt = Math.max(this.heardAt, now());
  }

  /** Knot, reward and stats, once per series on each phone; every step is keyed as well. */
  private settleSeries(doc: LinkDoc): void {
    const { epoch, winner } = doc;
    if (!epoch || !winner) return;
    const done = getPref<string[]>(HANDLED_PREF, []);
    if (done.includes(epoch)) return;
    setPref(HANDLED_PREF, [...done, epoch].slice(-20));
    const { gameId, me } = this.o;
    background('live series outcome', () => recordOutcome({ gameId, kind: 'versus', winner, key: `vs:${epoch}` }));
    background('live series reward', () => rewardMoment('versus.played', { gameId, key: epoch }));
    background('live series stats', () => stats.record(gameId, {
      result: winner === 'tie' ? 'draw' : winner === me ? 'win' : 'loss', vs: 'partner', mode: 'live', key: `vs:${epoch}`,
    }));
  }

  // ---------------------------------------------------------------- the clock

  private playing(): boolean {
    const { doc, round } = this;
    return !!doc && !!round && !this.solo && !this.left && doc.phase === 'round' && doc.epoch === round.epoch
      && doc.round === round.round && !doc.results[this.o.partner];
  }

  private onTick(): void {
    const at = now();
    if (at - this.beatAt >= HEARTBEAT_MS) this.beat();
    if (this.round && !this.solo && !this.left) {
      for (const item of this.reliable.due(at)) this.sendEvent(item);
    }
    if (this.playing() && !this.away && at - Math.max(this.heardAt, this.round!.startAt - START_LEAD_MS) > HEARD_FRESH_MS) {
      this.goAway('silent');
    }
    this.lobbyWork(at);
    this.retryFinish();
    if (this.status() !== this.lastStatus) this.emit();
  }

  private lobbyWork(at: number): void {
    const { doc } = this;
    if (!doc || doc.phase !== 'lobby' || !this.taking || this.left || this.away || this.busy) return;
    const { me, partner } = this.o;
    const heard = at - this.heardAt < HEARD_FRESH_MS;
    if (canStart(doc, me, partner, at, heard)) {
      const epoch = newId();
      const startAt = countdownStart(at, START_LEAD_MS);
      this.run('start round', (cur) => (cur && canStart(cur, me, partner, now(), true) ? startRound(cur, epoch, startAt, now()) : cur));
    } else if (doc.ready[me] && at - doc.ready[me]! > Math.min(READY_REFRESH_MS, READY_FRESH_MS)) {
      this.run('stay ready', (cur) => (cur?.phase === 'lobby' ? setReady(cur, me, now(), this.o.rulesVersion, this.o.bestOf) : cur));
    }
  }

  private run(what: string, edit: (cur: LinkDoc | undefined) => LinkDoc | undefined): void {
    this.busy = true;
    void this.write(what, edit).finally(() => {
      this.busy = false;
    });
  }

  private goAway(reason: Away['reason']): void {
    if (this.away?.reason === reason) return;
    this.away = { reason, since: this.away?.since ?? now() };
    this.emit();
  }

  private status(): LinkStatus {
    if (this.solo && !this.left) return 'playing';
    // Between my result and the partner's the round is still on, whatever the start time says.
    return linkStatus(this.doc, { me: this.o.me, now: now(), left: this.left, away: !!this.away });
  }

  // ---------------------------------------------------------------- the channel

  private tag(): { ep: string; r: number } {
    return this.round ? { ep: this.round.epoch, r: this.round.round } : { ep: this.doc?.epoch ?? '', r: -1 };
  }

  private beat(): void {
    if (this.left) return;
    this.beatAt = now();
    this.wire.send({ t: 'h', ...this.tag(), ack: this.reliable.ack() });
  }

  private sendEvent(item: { n: number; d: E; lo?: number }): void {
    this.wire.send({ t: 'e', ...this.tag(), ack: this.reliable.ack(), ...item });
  }

  private receive(msg: VsMsg<E, V>): void {
    if (msg.t === 'bye') {
      this.heardAt = 0;
      if (this.playing()) this.goAway('left');
      return;
    }
    const quiet = now() - this.heardAt > HEARD_FRESH_MS;
    this.heardAt = now();
    const { round } = this;
    const same = !!round && msg.ep === round.epoch && msg.r === round.round;
    if (same && this.away && this.away.reason !== 'round-void' && this.playing()) this.comeBack();
    else if (quiet) this.beat(); // they just turned up: answer at once so both know within a moment
    if (!same) return;
    if (msg.t === 'v') {
      this.partnerView = msg.d;
      viewClock.at = Date.now();
      this.emit();
      return;
    }
    this.reliable.acked(msg.ack);
    if (msg.t !== 'e') return;
    this.deliver(this.reliable.receive(msg));
    this.ackDue ??= setTimeout(() => {
      this.ackDue = null;
      this.beat();
    }, ACK_DELAY_MS);
  }

  private deliver(events: readonly E[]): void {
    for (const event of events) {
      if (this.eventCbs.size) this.eventCbs.forEach((cb) => cb(event));
      else if (this.undelivered.length < EVENT_BUFFER) this.undelivered.push(event);
    }
  }

  private comeBack(): void {
    const { round } = this;
    if (!round || this.busy) return;
    const startAt = countdownStart(now(), START_LEAD_MS);
    this.run('resume round', (cur) => (cur && cur.epoch === round.epoch ? resumeRound(cur, round.round, round.startAt, startAt, now()) : cur));
  }

  // ---------------------------------------------------------------- public actions

  setReady = (ready: boolean): void => {
    const { me, bestOf, rulesVersion } = this.o;
    if (ready) {
      this.taking = true;
      this.left = false;
      this.solo = null;
      this.round = null;
      this.away = null;
      this.beat();
    }
    void this.write('ready', (cur) => (ready ? setReady(cur, me, now(), rulesVersion, bestOf) : cur && setUnready(cur, me, now())));
    this.emit();
  };

  freshSeries = (): void => {
    const { me, bestOf, rulesVersion } = this.o;
    this.taking = true;
    this.left = false;
    void this.write('fresh series', (cur) => setReady(cur, me, now(), rulesVersion, bestOf, true));
  };

  send = (event: E): void => {
    if (!this.round || this.solo || this.left) return;
    this.sendEvent(this.reliable.push(event, now()));
  };

  onEvent = (cb: (event: E) => void): Unsub => {
    this.eventCbs.add(cb);
    if (this.undelivered.length) {
      const waiting = this.undelivered;
      this.undelivered = [];
      this.deliver(waiting);
    }
    return () => {
      this.eventCbs.delete(cb);
    };
  };

  publishView = (value: V): void => {
    if (!this.round || this.solo || this.left) return;
    this.view = { value };
    if (this.viewTimer) return;
    this.viewTimer = setTimeout(() => {
      this.viewTimer = null;
      const latest = this.view;
      this.view = null;
      if (!latest || !this.round || this.solo || this.left) return;
      this.viewAt = now();
      this.wire.send({ t: 'v', ...this.tag(), d: latest.value });
    }, Math.max(0, VIEW_THROTTLE_MS - (now() - this.viewAt)));
  };

  finishRound = (mine: { score: number; survived: boolean }): void => {
    if (this.solo) {
      this.submitSolo(mine.score);
      return;
    }
    const { round } = this;
    if (!round || this.left) return;
    const key = `${round.epoch}/${round.round}`;
    if (this.finished?.key === key) return;
    this.finished = { key, score: Math.max(0, Math.round(mine.score) || 0), survived: mine.survived };
    this.retryFinish();
  };

  /** Keeps trying while the round is current, so a hiccup at the last second does not cost the result. */
  private retryFinish(): void {
    const { finished, round, doc, busy } = this;
    if (!finished || !round || !doc || busy || this.left || finished.key !== `${round.epoch}/${round.round}`) return;
    if (doc.phase !== 'round' || doc.epoch !== round.epoch || doc.round !== round.round || doc.results[this.o.me]) return;
    const { me, partner } = this.o;
    this.run('finish round', (cur) => (cur && cur.epoch === round.epoch
      ? finishRound(cur, round.round, me, partner, finished, this.spec, now(), countdownStart(now(), NEXT_ROUND_LEAD_MS)) : cur));
  }

  private voidMine(save: boolean): void {
    const { round, doc } = this;
    if (!round || doc?.phase !== 'round' || doc.results[this.o.me]) return;
    this.myVoids.add(`${round.epoch}/${round.round}`);
    void this.write('void round', (cur) => (cur && cur.epoch === round.epoch ? voidRound(cur, round.round, now(), save) : cur));
  }

  private submitSolo(score: number): void {
    const { solo } = this;
    if (!solo) return;
    this.solo = null;
    this.left = true;
    const { gameId, variantId, rulesVersion, comfort } = this.o;
    background('solo finish', () => submitRun({
      gameId, variantId, seed: solo.seed, rulesVersion, score, comfort: comfort(), context: { kind: 'free' },
      durationMs: Math.max(0, now() - solo.startedAt - solo.awayMs), runId: newId(),
    }));
    this.emit();
  }

  leave = (): void => {
    if (this.left) return;
    this.voidMine(true);
    if (this.doc?.phase === 'lobby' && this.doc.ready[this.o.me]) {
      void this.write('unready', (cur) => cur && setUnready(cur, this.o.me, now()));
    }
    this.wire.send({ t: 'bye', ep: this.doc?.epoch ?? '' });
    this.left = true;
    this.taking = false;
    this.solo = null;
    this.away = null;
    this.emit();
  };

  private readonly controls = {
    freshSeries: this.freshSeries,
    backToLobby: (): void => {
      this.away = null;
      this.round = null;
      this.taking = false;
      this.emit();
    },
    continueSolo: (): void => {
      if (!this.round) return;
      const { startAt: _s, ...rest } = this.round;
      this.solo = {
        startedAt: this.roundStartedAt, awayMs: this.awayMs + (this.away ? now() - this.away.since : 0),
        seed: this.doc && this.doc.epoch === rest.epoch && this.doc.round === rest.round ? this.doc.seed : this.snap.seed,
      };
      this.voidMine(true);
      this.wire.send({ t: 'bye', ep: rest.epoch });
      this.away = null;
      this.emit();
    },
    saveForLater: (): void => this.leave(),
  };

  // ---------------------------------------------------------------- the snapshot React sees

  private build(): InternalLink<E, V> {
    const { doc, o, solo } = this;
    const status = this.status();
    this.lastStatus = status;
    const inRound = !!doc && doc.phase === 'round';
    const theirs = inRound ? doc.results[o.partner] : undefined;
    const series = seriesView(doc, o.bestOf, o.me, o.partner);
    const readyAt = doc?.phase === 'lobby' ? (doc.ready[o.partner] ?? 0) : 0;
    const controls: LinkControls = {
      gameId: o.gameId, variantId: o.variantId,
      versionsDiffer: versionsDiffer(doc, o.me, o.partner),
      partnerReady: readyAt > 0 && now() - readyAt < READY_FRESH_MS,
      pickUp: canPickUp(doc, now()) ? { mine: series.myWins, theirs: series.partnerWins } : undefined,
      ...this.controls,
    };
    return withControls<E, V>({
      status,
      awayReason: this.away?.reason,
      seed: solo?.seed ?? doc?.seed ?? 0,
      startAt: solo ? solo.startedAt : inRound ? doc.startAt : undefined,
      sharedNow: now,
      setReady: this.setReady,
      send: this.send,
      onEvent: this.onEvent,
      publishView: this.publishView,
      partnerView: this.partnerView,
      partnerResult: theirs ? { score: theirs.score, survived: theirs.survived } : undefined,
      finishRound: this.finishRound,
      rounds: publicRounds(doc),
      series,
      rematch: () => this.setReady(true),
      leave: this.leave,
      ...(solo ? { solo: true } : {}),
    }, controls);
  }

  private emit(): void {
    this.snap = this.build();
    this.listeners.forEach((cb) => cb());
  }
}
