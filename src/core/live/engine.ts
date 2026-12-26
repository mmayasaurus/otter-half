// The live-session state machine. Framework-free: it talks to a message transport, a clock and timers that are
// all injected, so it runs unchanged in the browser (useLiveSession wires it to the SDK) and in unit tests
// (two engines joined by a fake channel).
//
// Roles: one phone is the HOST — it owns the game state, applies every input with `reduce`, runs the optional
// fixed `tick`, and broadcasts numbered snapshots. The other is the GUEST — it sends inputs, renders the latest
// snapshot, and may predict its own inputs on top. Who hosts is decided by host.ts and survives reconnects.
import {
  UNDECIDED,
  claimAlone,
  claimTakeover,
  isDecided,
  resolveClaims,
  sameClaim,
  type HostClaim,
} from './host';
import { countdownStart, playElapsed } from './countdownMath';
import { createLatencyEstimator } from './latency';
import {
  createLatestThrottle,
  createRateLimiter,
  realTimers,
  type LatestThrottle,
  type RateLimiter,
  type TimerApi,
} from './rateLimit';
import {
  SNAPSHOT_HARD_LIMIT,
  SNAPSHOT_SOFT_LIMIT,
  createSnapshotReceiver,
  createSnapshotSequencer,
  dropAcked,
  jsonSize,
  replay,
  type PendingInput,
  type SnapshotFrame,
} from './snapshots';

export type LivePhase = 'idle' | 'lobby' | 'countdown' | 'playing' | 'ended';
/** Why a round ended: the game finished it, or the partner dropped and the session is set to end on a drop. */
export type LiveEndReason = 'finished' | 'partner-left';
/** What happens when the partner has been gone for `dropTimeoutMs`: carry on alone, or end the round. */
export type LiveDropPolicy = 'solo' | 'end';

export interface LiveInitContext {
  /** Member ids taking part, sorted — the same order on both phones. One id when solo. */
  players: string[];
  solo: boolean;
  /** A fresh random 32-bit seed for this round (feed it to `rng(seed)` from the game kit). */
  seed: number;
  /** 1 for the first round of this session, 2 for the rematch … */
  round: number;
  /** Member id of the host. */
  host: string;
}

export interface LiveReduceContext {
  /** Member id of whoever sent the input. */
  from: string;
  players: string[];
  solo: boolean;
  /** Server-clock time (epoch ms). */
  now: number;
  /** Play clock when the input is applied: ms of actual play this round (pauses excluded). */
  elapsed: number;
  /**
   * Play clock when the player made the input. A guest's inputs travel and can arrive several at once, so judge
   * reaction times and the gap between two taps by `at`. Never later than `elapsed`, never going back for one player.
   */
  at: number;
  seed: number;
  round: number;
}

export interface LiveTickContext {
  /** Fixed step in ms: 1000 / tickHz. */
  dt: number;
  players: string[];
  solo: boolean;
  now: number;
  /** Play clock at this step (a multiple of dt). */
  elapsed: number;
  seed: number;
  round: number;
}

/** What actually travels. Anything with `send` and `on` works — the SDK's `channel()` does. */
export interface LiveTransport {
  send(msg: unknown): void;
  on(cb: (msg: unknown, from: string) => void): () => void;
}

export interface LiveEngineOptions<S, I, R> {
  me: string;
  /** Partner's member id, or null when not paired yet. */
  partner: string | null;
  transport: LiveTransport;
  /** Server-synchronised clock (`now` from the SDK). */
  now: () => number;
  /** First state of a round, or a function that builds it. */
  init: S | ((ctx: LiveInitContext) => S);
  /** Pure: apply one input. Runs on the host (and on the guest for prediction when `predict` is true). */
  reduce?: (state: S, input: I, ctx: LiveReduceContext) => S;
  /** Pure: advance the simulation by one fixed step. Host only. */
  tick?: (state: S, ctx: LiveTickContext) => S;
  /** Fixed steps per second for `tick`. Default 20 when `tick` is given. Max 60. */
  tickHz?: number;
  /** Pure: return a result to end the round automatically (checked on the host after every change). */
  result?: (state: S, ctx: { elapsed: number; players: string[]; solo: boolean }) => R | null | undefined;
  /**
   * Input prediction for a snappy guest: `true` replays unacknowledged inputs with `reduce`; a function replays
   * them with your own (cheaper or partial) version. Default: off — the guest waits for the snapshot.
   */
  predict?: boolean | ((state: S, input: I, ctx: LiveReduceContext) => S);
  /** Snapshots per second at most (latest wins). Default 10, max 30. */
  snapshotHz?: number;
  /** Guest inputs per second at most (extra inputs queue briefly). Default 30. */
  inputHz?: number;
  /** Countdown length. Default 3000. */
  countdownMs?: number;
  /** Host starts the countdown by itself once both are ready. Default true. */
  autoStart?: boolean;
  /** Never talk to the partner: the whole session runs alone on this phone. */
  solo?: boolean;
  /** How long to wait for a dropped partner before applying `onDrop`. Default 12000. */
  dropTimeoutMs?: number;
  /** Default 'solo'. */
  onDrop?: LiveDropPolicy;
  /** Injected for tests. */
  timers?: TimerApi;
  random?: () => number;
  /** Local monotonic clock for round-trip timing. Default performance.now(). */
  localNow?: () => number;
  /** Development warnings (oversized snapshots, misuse). */
  warn?: (message: string) => void;
}

export interface LiveView<S, R> {
  phase: LivePhase;
  /** This phone owns the state. */
  isHost: boolean;
  hostId: string | null;
  /** My ready flag in the lobby. */
  ready: boolean;
  partnerReady: boolean;
  /** The partner is in this session right now (not merely online in the app). */
  partnerConnected: boolean;
  /** The partner is in the middle of a solo round of this game. */
  partnerBusy: boolean;
  /** Null in 'idle' and 'lobby'; the round's state from 'countdown' on (kept in 'ended'). */
  state: S | null;
  result: R | null;
  endReason: LiveEndReason | null;
  /** This round runs alone (started solo, or carried on solo after the partner dropped). */
  solo: boolean;
  /** Play is frozen (someone dropped or put the app in the background). Inputs are ignored while paused. */
  paused: boolean;
  /** Paused because a phone is unreachable — show "reconnecting…". */
  reconnecting: boolean;
  /** The one who is unreachable: 'me' (this phone is offline) or 'partner'. Null when not reconnecting. */
  waitingFor: 'me' | 'partner' | null;
  /** Server-clock time at which the drop policy kicks in, or null. */
  dropDeadline: number | null;
  /** Server-clock time the round starts (the countdown target). Null in the lobby. */
  startAt: number | null;
  countdownMs: number;
  /** Rounds started in this session so far. */
  round: number;
  /** Member ids in the current round (sorted). */
  players: string[];
  seed: number;
  /** Estimated one-way latency to the partner in ms; null until measured. */
  latencyMs: number | null;
}

interface Meta<R> {
  /** phase */ p: Exclude<LivePhase, 'idle'>;
  /** round */ r: number;
  /** startAt */ a: number | null;
  /** solo */ o: boolean;
  /** result */ z: R | null;
  /** end reason */ w: LiveEndReason | null;
  /** host ready stamp */ h: number;
  /** pausedAt */ pa: number | null;
  /** pausedMs */ pm: number;
  /** endedAt */ e: number | null;
  /** seed */ s: number;
  /** players */ pl: string[];
}

type ClaimWire = [term: number, hostId: string | null, hostInc: string | null, active: 0 | 1];

type Wire<S, I, R> =
  // `n`: the sender is catching up (just joined, came back online or on screen) and wants an answer right away.
  | { t: 'hi'; i: string; c: ClaimWire; r: number; q: number; n?: 1; m?: Meta<R> }
  | ({ t: 's' } & SnapshotFrame<S>)
  // `d`: inputs, numbered from `n`. `e`: the sender's play clock at each of them.
  | { t: 'i'; x: string; n: number; d: I[]; e: number[] }
  | { t: 'rq'; a: 'start' | 'end' | 'reset'; d?: R | null }
  | { t: 'pi'; c: number }
  | { t: 'po'; c: number }
  | { t: 'x' };

const HEARTBEAT_MS = 1000;
const PEER_TIMEOUT_MS = 3500;
const PUMP_MS = 250;
const ELECTION_MS = 800;
const PING_MS = 4000;
const MAX_QUEUED_INPUTS = 120;
const MAX_CATCHUP_STEPS = 8;

function lobbyMeta<R>(): Meta<R> {
  return { p: 'lobby', r: 0, a: null, o: false, z: null, w: null, h: -1, pa: null, pm: 0, e: null, s: 0, pl: [] };
}

function encodeClaim(c: HostClaim): ClaimWire {
  return [c.term, c.hostId, c.hostInc, c.active ? 1 : 0];
}

function decodeClaim(w: unknown): HostClaim {
  if (!Array.isArray(w) || typeof w[0] !== 'number') return UNDECIDED;
  const hostId = typeof w[1] === 'string' ? w[1] : null;
  const hostInc = typeof w[2] === 'string' ? w[2] : null;
  if (w[0] <= 0 || hostId === null || hostInc === null) return UNDECIDED;
  return { term: w[0], hostId, hostInc, active: w[3] === 1 };
}

function isActivePhase(p: LivePhase): boolean {
  return p === 'countdown' || p === 'playing';
}

function shallowEqualView<S, R>(a: LiveView<S, R>, b: LiveView<S, R>): boolean {
  const ka = Object.keys(a) as (keyof LiveView<S, R>)[];
  for (const k of ka) {
    if (k === 'players') {
      if (a.players.length !== b.players.length || a.players.some((p, i) => p !== b.players[i])) return false;
    } else if (a[k] !== b[k]) return false;
  }
  return true;
}

export class LiveEngine<S, I = never, R = unknown> {
  private o: LiveEngineOptions<S, I, R>;
  private readonly timers: TimerApi;
  private readonly inc: string;
  private readonly localNow: () => number;
  private readonly countdownMs: number;
  private readonly dropTimeoutMs: number;
  private readonly forcedSolo: boolean;

  private claim: HostClaim = UNDECIDED;
  private meta: Meta<R> = lobbyMeta<R>();
  /** Host: the authoritative state. Guest: unused (see `rx`). */
  private state: S | null = null;
  /** Guest: has the current host's meta arrived yet? */
  private synced = false;

  private readonly tx = createSnapshotSequencer<S>();
  private readonly rx = createSnapshotReceiver<S>();
  private pending: PendingInput<I>[] = [];
  private inputSeq = 0;
  /** Host: the play clock of the last guest input applied in this stream. */
  private peerInputAt = 0;
  private outbox: PendingInput<I>[] = [];
  private outboxTimer: unknown = null;
  private needFull = false;
  private predicted: { base: S | null; count: number; last: number; value: S | null } | null = null;

  private readyStamp = -1;
  /** Guest: I asked for the lobby after a round and the host has not obliged yet. */
  private wantsLobby = false;
  private peerInc: string | null = null;
  private peerConnected = false;
  private peerLastHeard = 0;
  private peerReadyStamp = -1;
  private peerSeq = 0;
  private peerBusy = false;

  private online = true;
  private visible = true;
  private localPausedAt: number | null = null;
  private dropDeadline: number | null = null;

  private running = false;
  private off: (() => void) | null = null;
  private pump: unknown = null;
  private electionTimer: unknown = null;
  private countdownTimer: unknown = null;
  private tickTimer: unknown = null;
  private simulated = 0;
  private lastHiAt = -Infinity;
  private lastPingAt = -Infinity;
  private readonly latency = createLatencyEstimator();
  private latencyShown: number | null = null;
  private readonly snapThrottle: LatestThrottle;
  private readonly inputLimiter: RateLimiter;
  private lastSnapAt = -Infinity;

  private view: LiveView<S, R>;
  private readonly listeners = new Set<() => void>();

  constructor(options: LiveEngineOptions<S, I, R>) {
    this.o = options;
    this.timers = options.timers ?? realTimers;
    this.localNow =
      options.localNow ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    const random = options.random ?? Math.random;
    this.inc = Math.floor(random() * 0xffffffff).toString(36) + Math.floor(random() * 0xffffffff).toString(36);
    this.countdownMs = Math.max(0, options.countdownMs ?? 3000);
    this.dropTimeoutMs = Math.max(1000, options.dropTimeoutMs ?? 12_000);
    this.forcedSolo = options.solo === true;
    const snapshotHz = Math.min(30, Math.max(1, options.snapshotHz ?? 10));
    this.snapThrottle = createLatestThrottle(1000 / snapshotHz, () => this.sendSnapshot(), this.localNow, this.timers);
    const inputHz = Math.min(60, Math.max(1, options.inputHz ?? 30));
    this.inputLimiter = createRateLimiter({ perSecond: inputHz, burst: Math.ceil(inputHz / 2), now: this.localNow });
    this.view = this.buildView();
  }

  // ───────────────────────────── public API ─────────────────────────────

  /** Join the session: say hello, elect a host, start the heartbeat. */
  start(): void {
    if (this.running) return;
    this.running = true;
    if (this.forcedSolo || this.o.partner === null) {
      this.becomeHost(claimAlone(this.o.me, this.inc, this.claim), false);
    }
    if (!this.forcedSolo) {
      this.off = this.o.transport.on((msg, from) => this.receive(msg, from));
      // Opened in the background: stay silent until the page is on screen, or the partner would count me in.
      if (this.visible) this.sendHi(true);
      if (!isDecided(this.claim)) {
        this.electionTimer = this.timers.setTimeout(() => {
          this.electionTimer = null;
          if (!isDecided(this.claim)) {
            this.becomeHost(claimAlone(this.o.me, this.inc, this.claim), false);
            if (this.visible) this.sendHi();
            this.emit();
          }
        }, ELECTION_MS);
      }
    }
    this.pump = this.timers.setInterval(() => this.onPump(), PUMP_MS);
    this.emit();
  }

  /** Leave: tell the partner, stop every timer. The engine cannot be restarted. */
  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (!this.forcedSolo) this.post({ t: 'x' });
    this.off?.();
    this.off = null;
    for (const h of [this.electionTimer, this.countdownTimer, this.outboxTimer]) {
      if (h !== null) this.timers.clearTimeout(h);
    }
    if (this.pump !== null) this.timers.clearInterval(this.pump);
    if (this.tickTimer !== null) this.timers.clearInterval(this.tickTimer);
    this.electionTimer = this.countdownTimer = this.outboxTimer = this.pump = this.tickTimer = null;
    this.snapThrottle.cancel();
    this.listeners.clear();
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getView = (): LiveView<S, R> => this.view;

  /** Swap in the latest callbacks (React re-renders create new closures). */
  setHandlers(h: Pick<LiveEngineOptions<S, I, R>, 'init' | 'reduce' | 'tick' | 'result' | 'predict'>): void {
    this.o = { ...this.o, ...h };
  }

  /** The partner joined the Raft (or the hook learned their id). */
  setPartner(partner: string | null): void {
    if (this.o.partner === partner) return;
    this.o = { ...this.o, partner };
    if (partner === null) this.markPeerGone();
    this.emit();
  }

  /** This phone's realtime connection went up or down. */
  setOnline(online: boolean): void {
    if (this.online === online) return;
    this.online = online;
    if (!online) this.markPeerGone();
    else if (this.running && !this.forcedSolo) this.sendHi(true);
    this.evaluatePause();
    this.emit();
  }

  /** The page went to the background or came back. */
  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    if (this.running && !this.forcedSolo) {
      if (!visible) {
        // Announce the pause first: the goodbye must be the last word, or the partner counts me as present.
        this.evaluatePause();
        this.flushState();
        this.post({ t: 'x' });
      } else {
        this.markPeerGone();
        this.sendHi(true);
      }
    }
    this.evaluatePause();
    this.emit();
  }

  /** Play clock: ms of actual play in this round, pauses excluded. 0 outside a round. */
  elapsed(): number {
    if (this.meta.p !== 'playing' && this.meta.p !== 'ended') return 0;
    const pausedAt = this.meta.pa ?? (this.meta.p === 'playing' ? this.localPausedAt : null);
    return playElapsed(this.o.now(), { startAt: this.meta.a, pausedAt, pausedMs: this.meta.pm, endedAt: this.meta.e });
  }

  setReady(ready: boolean): void {
    if (this.viewPhase() !== 'lobby') return;
    const stamp = ready ? this.meta.r : -1;
    if (stamp === this.readyStamp) return;
    this.readyStamp = stamp;
    if (this.isHost()) {
      this.meta = { ...this.meta, h: stamp };
      this.broadcastMeta();
      this.maybeAutoStart();
    } else {
      this.sendHi();
    }
    this.emit();
  }

  /**
   * Begin the countdown. With the partner here it needs them ready (calling start counts as my own "ready").
   * `{ solo: true }` starts alone straight away.
   */
  startRound(opts: { solo?: boolean } = {}): void {
    const phase = this.viewPhase();
    if (phase !== 'lobby') return;
    if (opts.solo || this.forcedSolo) {
      if (!this.isHost()) this.becomeHost(claimTakeover(this.o.me, this.inc, this.claim, false), false);
      this.beginRound(true);
      return;
    }
    if (!this.peerConnected) return;
    this.readyStamp = this.meta.r;
    if (this.isHost()) {
      this.meta = { ...this.meta, h: this.readyStamp };
      if (this.peerReadyStamp === this.meta.r) this.beginRound(false);
      else this.broadcastMeta();
    } else {
      this.sendHi();
      this.post({ t: 'rq', a: 'start' });
    }
    this.emit();
  }

  /** Send an input. Returns false when it was not accepted (not playing, or paused). */
  send(input: I): boolean {
    if (this.meta.p === 'countdown' && this.meta.a !== null && this.o.now() >= this.meta.a) this.enterPlaying();
    if (this.meta.p !== 'playing' || this.isPaused() || this.spectating()) return false;
    if (this.isHost()) {
      this.applyInput(input, this.o.me);
      this.afterChange();
      return true;
    }
    if (this.rx.state === null || this.outbox.length >= MAX_QUEUED_INPUTS) return false;
    const entry = { n: ++this.inputSeq, input, at: Math.round(this.elapsed()) };
    this.pending.push(entry);
    this.outbox.push(entry);
    this.flushOutbox();
    this.emit();
    return true;
  }

  /** Host only: replace the state directly (for games that do not use `reduce`). */
  setState(next: S | ((prev: S) => S)): void {
    if (!this.isHost() || this.state === null || !isActivePhase(this.meta.p)) {
      if (!this.isHost()) this.o.warn?.('live.setState() is host-only; send an input instead.');
      return;
    }
    this.state = typeof next === 'function' ? (next as (prev: S) => S)(this.state) : next;
    this.afterChange();
  }

  /** End the round with a result. The guest's call is relayed to the host. */
  end(result: R | null = null): void {
    if (!isActivePhase(this.meta.p) || this.spectating()) return;
    if (this.isHost()) {
      this.finish(result, 'finished');
      this.emit();
    } else {
      this.drainOutbox(); // the last taps still count
      this.post({ t: 'rq', a: 'end', d: result });
    }
  }

  /** Back to the lobby for another round. The guest's call is relayed to the host. */
  reset(): void {
    if (this.meta.p === 'lobby') return;
    if (this.isHost()) {
      this.toLobby();
      this.emit();
    } else if (this.spectating()) {
      return;
    } else if (this.meta.p === 'ended') {
      this.wantsLobby = true;
      this.pursueLobby();
      this.emit();
    }
  }

  /** Guest: ask the host for the lobby (again) — or, when the host is gone, open my own. */
  private pursueLobby(): void {
    if (!this.wantsLobby) return;
    if (this.isHost() || this.meta.p !== 'ended') this.wantsLobby = false;
    else if (this.peerConnected) this.post({ t: 'rq', a: 'reset' });
    else this.becomeHost(claimTakeover(this.o.me, this.inc, this.claim, false), false);
  }

  /** While waiting for a dropped partner: stop waiting and carry on alone. */
  continueSolo(): void {
    if (!isActivePhase(this.meta.p) || this.meta.o || this.spectating()) return;
    this.applyDrop('solo');
    this.emit();
  }

  // ───────────────────────────── roles ─────────────────────────────

  private isHost(): boolean {
    return this.claim.hostId === this.o.me && this.claim.hostInc === this.inc;
  }

  /** I am the guest of a host who is playing solo: I only watch the lobby. */
  private spectating(): boolean {
    return !this.isHost() && this.meta.o;
  }

  /** I host a solo round (in flight, or showing its result): nobody can take the session from me until I reset. */
  private sovereign(): boolean {
    return this.isHost() && this.meta.o && this.meta.p !== 'lobby';
  }

  private becomeHost(claim: HostClaim, keepRound: boolean): void {
    const wasGuestState = this.guestState();
    const wasHost = this.isHost();
    this.wantsLobby = false;
    this.claim = claim;
    this.synced = true;
    if (this.electionTimer !== null) {
      this.timers.clearTimeout(this.electionTimer);
      this.electionTimer = null;
    }
    if (wasHost) return;
    if (keepRound && isActivePhase(this.meta.p) && wasGuestState !== null && !this.meta.o) {
      // Take over mid-round with my copy of the state (predictions included).
      this.state = wasGuestState;
      if (this.meta.pa === null && this.localPausedAt !== null) this.meta = { ...this.meta, pa: this.localPausedAt };
      this.localPausedAt = null;
      this.tx.begin(this.streamKey());
      this.peerInputAt = 0;
      this.simulated = this.elapsed();
      this.meta = { ...this.meta, h: this.readyStamp };
      if (this.meta.p === 'playing') this.startTick();
      else this.armCountdown();
    } else {
      // Nothing worth keeping: host a clean lobby (the round counter carries on so ready stamps stay unique).
      this.stopRoundTimers();
      this.state = null;
      this.meta = { ...lobbyMeta<R>(), r: this.meta.r, h: this.readyStamp === this.meta.r ? this.readyStamp : -1 };
      this.localPausedAt = null;
      this.dropDeadline = null;
    }
    this.claim = { ...this.claim, active: isActivePhase(this.meta.p) };
    this.pending = [];
    this.outbox = [];
    this.inputSeq = 0;
    this.rx.reset();
    this.needFull = false;
  }

  private becomeGuest(claim: HostClaim): void {
    const hostChanged = this.claim.hostId !== claim.hostId || this.claim.hostInc !== claim.hostInc;
    this.claim = claim;
    if (this.electionTimer !== null) {
      this.timers.clearTimeout(this.electionTimer);
      this.electionTimer = null;
    }
    if (!hostChanged) return;
    this.wantsLobby = false;
    this.stopRoundTimers();
    this.snapThrottle.cancel();
    this.state = null;
    this.synced = false;
    this.rx.reset();
    this.pending = [];
    this.outbox = [];
    this.inputSeq = 0;
    this.needFull = true;
    this.localPausedAt = null;
    this.dropDeadline = null;
    this.meta = { ...lobbyMeta<R>(), r: this.meta.r };
  }

  // ───────────────────────────── wire ─────────────────────────────

  private post(msg: Wire<S, I, R>): void {
    if (this.forcedSolo || !this.online) return;
    try {
      this.o.transport.send(msg);
    } catch {
      /* best effort: a closed socket is the same as a dropped message */
    }
  }

  private sendHi(needFull = false): void {
    if (this.forcedSolo || !this.running) return;
    if (needFull && !this.isHost()) this.needFull = true;
    const msg: Wire<S, I, R> = {
      t: 'hi',
      i: this.inc,
      c: encodeClaim(this.claim),
      r: this.readyStamp,
      q: this.isHost() ? 0 : this.rx.seq,
    };
    if (!this.peerConnected || (this.needFull && !this.isHost())) msg.n = 1;
    if (this.isHost()) msg.m = this.meta;
    this.lastHiAt = this.localNow();
    this.post(msg);
  }

  /** Host: meta changed — tell the guest now. */
  private broadcastMeta(): void {
    if (this.isHost()) this.sendHi();
  }

  private sendSnapshot(): void {
    if (!this.isHost() || this.state === null || this.meta.o || !this.peerConnected) return;
    const size = this.o.warn ? jsonSize(this.state) : 0;
    if (size > SNAPSHOT_HARD_LIMIT) {
      this.o.warn?.(`live: snapshot is ${size} bytes — over the ${SNAPSHOT_HARD_LIMIT} byte limit, not sent. Shrink the state.`);
      return;
    }
    if (size > SNAPSHOT_SOFT_LIMIT) {
      this.o.warn?.(`live: snapshot is ${size} bytes — keep live state under ${SNAPSHOT_SOFT_LIMIT} bytes.`);
    }
    this.lastSnapAt = this.localNow();
    this.post({ t: 's', ...this.tx.next(this.state) });
  }

  /** Host: push the current state out right now (join, reconnect, round end). */
  private flushState(): void {
    if (this.isHost() && this.state !== null && !this.meta.o && this.peerConnected) this.snapThrottle.flush();
  }

  private flushOutbox(): void {
    if (this.outboxTimer !== null || this.outbox.length === 0) return;
    if (!this.peerConnected || !this.online) return; // re-sent on reconnect
    if (this.inputLimiter.take()) this.drainOutbox();
    else {
      this.outboxTimer = this.timers.setTimeout(() => {
        this.outboxTimer = null;
        this.flushOutbox();
      }, Math.max(1, this.inputLimiter.waitMs()));
    }
  }

  /** Send every queued input in one message, whatever the limiter says. */
  private drainOutbox(): void {
    const batch = this.outbox;
    if (batch.length === 0 || !this.peerConnected || !this.online) return;
    this.outbox = [];
    this.post({ t: 'i', x: this.rx.stream, n: batch[0].n, d: batch.map((b) => b.input), e: batch.map((b) => b.at) });
  }

  private receive(raw: unknown, from: string): void {
    if (!this.running || from === this.o.me) return;
    // In the background this phone is "away": it neither listens nor answers, and catches up when it returns.
    if (!this.visible) return;
    if (this.o.partner !== null && from !== this.o.partner) return;
    if (typeof raw !== 'object' || raw === null) return;
    const msg = raw as Wire<S, I, R>;
    const wasConnected = this.peerConnected;
    if (msg.t !== 'x') {
      this.peerConnected = true;
      this.peerLastHeard = this.localNow();
    }
    switch (msg.t) {
      case 'hi':
        this.onHi(msg, from, wasConnected);
        break;
      case 's':
        this.onSnapshot(msg);
        break;
      case 'i':
        this.onInputs(msg, from);
        break;
      case 'rq':
        this.onRequest(msg);
        break;
      case 'pi':
        this.post({ t: 'po', c: msg.c });
        break;
      case 'po':
        if (typeof msg.c === 'number') {
          this.latency.sample(this.localNow() - msg.c);
          const shown = this.latency.oneWay();
          if (shown !== null && (this.latencyShown === null || Math.abs(shown - this.latencyShown) >= 10)) {
            this.latencyShown = shown;
          }
        }
        break;
      case 'x':
        this.markPeerGone();
        break;
      default:
        return;
    }
    this.evaluatePause();
    this.emit();
  }

  private onHi(msg: Extract<Wire<S, I, R>, { t: 'hi' }>, from: string, wasConnected: boolean): void {
    if (typeof msg.i !== 'string') return;
    const theirs = decodeClaim(msg.c);
    const peerRestarted = this.peerInc !== null && this.peerInc !== msg.i;
    this.peerInc = msg.i;
    this.peerReadyStamp = typeof msg.r === 'number' ? msg.r : -1;
    this.peerSeq = typeof msg.q === 'number' ? msg.q : 0;
    const theirMeta = msg.m ?? null;
    this.peerBusy = Boolean(theirMeta && theirMeta.o && isActivePhase(theirMeta.p) && theirs.hostId === from);

    const before = this.claim;
    if (!this.sovereign()) {
      const res = resolveClaims({ me: this.o.me, myInc: this.inc, mine: this.claim, peer: from, peerInc: msg.i, theirs });
      if (res.role === 'host') this.becomeHost(res.claim, res.takeover);
      else if (res.role === 'guest') this.becomeGuest(res.claim);
    }

    if (this.isHost()) {
      if (!wasConnected || peerRestarted || msg.n === 1 || !sameClaim(before, this.claim)) {
        this.sendHi();
        this.flushState();
      } else if (
        this.state !== null &&
        this.peerSeq < this.tx.seq &&
        !this.snapThrottle.pending() &&
        this.localNow() - this.lastSnapAt > 600
      ) {
        // The stream went quiet and the guest missed its tail: send the state again.
        this.flushState();
      }
      this.maybeAutoStart();
    } else if (isDecided(this.claim)) {
      if (theirMeta && theirs.hostId === this.claim.hostId && theirs.hostInc === this.claim.hostInc) {
        this.adoptMeta(theirMeta);
      }
      if (!wasConnected || peerRestarted || msg.n === 1) {
        // The host may have been deaf for a moment without this phone noticing: anything it has not
        // acknowledged goes out again (it ignores duplicates by number).
        this.sendHi(this.needFull);
        this.resendPending();
      }
    } else if (!wasConnected || msg.n === 1) {
      this.sendHi(true);
    }
  }

  private adoptMeta(m: Meta<R>): void {
    const prev = this.meta;
    this.meta = m;
    this.synced = true;
    if (m.p !== 'ended') this.wantsLobby = false;
    if (m.p === 'lobby' || m.o) {
      this.rx.reset();
      this.pending = [];
      this.outbox = [];
      this.inputSeq = 0;
      this.needFull = false;
    }
    if (m.r !== prev.r && this.readyStamp !== m.r) this.readyStamp = -1;
    if (m.p === 'countdown' && !m.o && m.a !== null && m.pa === null && this.o.now() >= m.a) this.enterPlaying();
    else if (m.p === 'countdown' && !m.o) this.armCountdown();
    else if (this.countdownTimer !== null) {
      this.timers.clearTimeout(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (isActivePhase(m.p) && !m.o && this.rx.state === null) this.needFull = true;
  }

  private onSnapshot(frame: Extract<Wire<S, I, R>, { t: 's' }>): void {
    if (this.isHost() || !isDecided(this.claim) || this.meta.o) return;
    if (typeof frame.x !== 'string' || typeof frame.q !== 'number') return;
    const verdict = this.rx.accept({ x: frame.x, q: frame.q, k: frame.k, d: frame.d });
    if (verdict === 'stale') return;
    if (verdict === 'new-stream') {
      // Carry on numbering from what the host has already applied (a reloaded guest joins mid-stream).
      this.pending = [];
      this.outbox = [];
      this.inputSeq = this.rx.acked;
    } else {
      this.pending = dropAcked(this.pending, this.rx.acked);
    }
    this.needFull = false;
  }

  private onInputs(msg: Extract<Wire<S, I, R>, { t: 'i' }>, from: string): void {
    if (!this.isHost() || this.meta.o || !Array.isArray(msg.d) || msg.x !== this.tx.stream) return;
    if (this.meta.p === 'countdown' && this.meta.a !== null && this.o.now() >= this.meta.a - 250) this.enterPlaying();
    if (this.meta.p !== 'playing' || this.state === null) return;
    let applied = false;
    msg.d.forEach((input, idx) => {
      const n = msg.n + idx;
      if (this.meta.p !== 'playing' || !this.tx.ack(n)) return;
      const elapsed = this.elapsed();
      const sentAt = Array.isArray(msg.e) ? msg.e[idx] : undefined;
      const at = typeof sentAt === 'number' && Number.isFinite(sentAt) ? sentAt : elapsed;
      this.peerInputAt = Math.min(elapsed, Math.max(this.peerInputAt, at));
      this.applyInput(input, from, this.peerInputAt);
      applied = true;
    });
    if (applied) this.afterChange(true);
  }

  private onRequest(msg: Extract<Wire<S, I, R>, { t: 'rq' }>): void {
    if (!this.isHost() || this.meta.o) return;
    if (msg.a === 'start') {
      if (this.meta.p !== 'lobby') return;
      this.peerReadyStamp = this.meta.r;
      if (this.readyStamp === this.meta.r) this.beginRound(false);
    } else if (msg.a === 'end') {
      if (isActivePhase(this.meta.p)) this.finish(msg.d ?? null, 'finished');
    } else if (msg.a === 'reset') {
      if (this.meta.p === 'ended') this.toLobby();
    }
  }

  private resendPending(): void {
    if (this.isHost() || this.pending.length === 0) return;
    this.outbox = [...this.pending];
    this.flushOutbox();
  }

  private markPeerGone(): void {
    this.peerConnected = false;
    this.peerReadyStamp = -1;
    this.peerBusy = false;
    this.latency.reset();
    this.latencyShown = null;
  }

  // ───────────────────────────── rounds ─────────────────────────────

  private streamKey(): string {
    return `${this.inc}.${this.claim.term}.${this.meta.r}`;
  }

  private players(solo: boolean): string[] {
    if (solo || this.o.partner === null) return [this.o.me];
    return [this.o.me, this.o.partner].sort();
  }

  private maybeAutoStart(): void {
    if (this.o.autoStart === false || !this.isHost() || this.meta.p !== 'lobby' || this.forcedSolo) return;
    if (!this.peerConnected || this.peerBusy) return;
    if (this.readyStamp === this.meta.r && this.peerReadyStamp === this.meta.r) this.beginRound(false);
  }

  private beginRound(solo: boolean): void {
    const round = this.meta.r + 1;
    const players = this.players(solo);
    const random = this.o.random ?? Math.random;
    const seed = Math.floor(random() * 0x100000000) >>> 0;
    const init = this.o.init;
    this.state =
      typeof init === 'function'
        ? (init as (ctx: LiveInitContext) => S)({ players, solo, seed, round, host: this.o.me })
        : (init as S);
    this.meta = {
      p: 'countdown',
      r: round,
      a: countdownStart(this.o.now(), this.countdownMs),
      o: solo,
      z: null,
      w: null,
      h: -1,
      pa: null,
      pm: 0,
      e: null,
      s: seed,
      pl: players,
    };
    this.readyStamp = -1;
    this.peerReadyStamp = -1;
    this.claim = { ...this.claim, active: true };
    this.tx.begin(this.streamKey());
    this.peerInputAt = 0;
    this.simulated = 0;
    this.localPausedAt = null;
    this.dropDeadline = null;
    this.armCountdown();
    this.broadcastMeta();
    this.flushState();
    this.evaluatePause();
    this.emit();
  }

  private armCountdown(): void {
    if (this.countdownTimer !== null) this.timers.clearTimeout(this.countdownTimer);
    this.countdownTimer = null;
    if (this.meta.p !== 'countdown' || this.meta.a === null || this.meta.pa !== null) return;
    const wait = Math.max(0, this.meta.a - this.o.now());
    this.countdownTimer = this.timers.setTimeout(() => {
      this.countdownTimer = null;
      this.enterPlaying();
      this.emit();
    }, wait);
  }

  private enterPlaying(): void {
    if (this.meta.p !== 'countdown') return;
    if (this.isHost()) {
      if (this.isPaused()) return;
      if (this.countdownTimer !== null) {
        this.timers.clearTimeout(this.countdownTimer);
        this.countdownTimer = null;
      }
      this.meta = { ...this.meta, p: 'playing' };
      this.simulated = 0;
      this.startTick();
      this.broadcastMeta();
    } else if (!this.isPaused()) {
      // The guest flips on the shared clock without waiting for the host's message, so "Go!" lands together.
      this.meta = { ...this.meta, p: 'playing' };
    }
  }

  private startTick(): void {
    if (this.tickTimer !== null) this.timers.clearInterval(this.tickTimer);
    this.tickTimer = null;
    const needsClock = Boolean(this.o.tick) || Boolean(this.o.result);
    if (!needsClock) return;
    const hz = Math.min(60, Math.max(1, this.o.tickHz ?? 20));
    this.tickTimer = this.timers.setInterval(() => this.onTick(1000 / hz), 1000 / hz);
  }

  private onTick(dt: number): void {
    if (!this.isHost() || this.meta.p !== 'playing' || this.state === null || this.isPaused()) return;
    const elapsed = this.elapsed();
    let steps = Math.floor((elapsed - this.simulated) / dt);
    if (steps <= 0) return;
    if (steps > MAX_CATCHUP_STEPS) {
      // A long stall (throttled timers): skip ahead rather than spiral.
      this.simulated = elapsed - MAX_CATCHUP_STEPS * dt;
      steps = MAX_CATCHUP_STEPS;
    }
    const before = this.state;
    const tick = this.o.tick;
    while (steps-- > 0 && this.meta.p === 'playing') {
      this.simulated += dt;
      if (tick) {
        this.state = tick(this.state, {
          dt,
          players: this.meta.pl,
          solo: this.meta.o,
          now: this.o.now(),
          elapsed: this.simulated,
          seed: this.meta.s,
          round: this.meta.r,
        });
      }
      this.checkResult();
    }
    if (this.state !== before && this.meta.p === 'playing') this.snapThrottle.push();
    this.emit();
  }

  private reduceCtx(from: string, at?: number): LiveReduceContext {
    const elapsed = this.elapsed();
    return {
      from,
      players: this.meta.pl,
      solo: this.meta.o,
      now: this.o.now(),
      elapsed,
      at: Math.min(elapsed, at ?? elapsed),
      seed: this.meta.s,
      round: this.meta.r,
    };
  }

  private applyInput(input: I, from: string, at?: number): void {
    if (this.state === null || !this.o.reduce) return;
    this.state = this.o.reduce(this.state, input, this.reduceCtx(from, at));
  }

  /** Host: the state (or an acknowledgement) changed. */
  private afterChange(forceSnapshot = false): void {
    this.checkResult();
    if (this.meta.p === 'playing' || forceSnapshot) this.snapThrottle.push();
    this.emit();
  }

  private checkResult(): void {
    if (!this.o.result || this.state === null || this.meta.p !== 'playing') return;
    const r = this.o.result(this.state, { elapsed: this.elapsed(), players: this.meta.pl, solo: this.meta.o });
    if (r !== null && r !== undefined) this.finish(r, 'finished');
  }

  private finish(result: R | null, why: LiveEndReason): void {
    if (!this.isHost() || !isActivePhase(this.meta.p)) return;
    const now = this.o.now();
    const pausedMs = this.meta.pm + (this.meta.pa !== null ? Math.max(0, now - this.meta.pa) : 0);
    this.stopRoundTimers();
    this.meta = { ...this.meta, p: 'ended', z: result, w: why, e: now, pa: null, pm: pausedMs, h: -1 };
    this.claim = { ...this.claim, active: false };
    this.localPausedAt = null;
    this.dropDeadline = null;
    this.readyStamp = -1;
    this.peerReadyStamp = -1;
    this.flushState();
    this.broadcastMeta();
  }

  private toLobby(): void {
    this.stopRoundTimers();
    this.snapThrottle.cancel();
    this.state = null;
    this.meta = { ...lobbyMeta<R>(), r: this.meta.r };
    this.claim = { ...this.claim, active: false };
    this.readyStamp = -1;
    this.peerReadyStamp = -1;
    this.localPausedAt = null;
    this.dropDeadline = null;
    this.broadcastMeta();
  }

  private stopRoundTimers(): void {
    if (this.countdownTimer !== null) this.timers.clearTimeout(this.countdownTimer);
    if (this.tickTimer !== null) this.timers.clearInterval(this.tickTimer);
    this.countdownTimer = null;
    this.tickTimer = null;
  }

  // ───────────────────────────── pause / drop ─────────────────────────────

  /** Is somebody unreachable (as opposed to this phone merely being in the background)? */
  private gap(): 'me' | 'partner' | null {
    if (!isActivePhase(this.meta.p) || this.meta.o || this.forcedSolo) return null;
    if (!this.online) return 'me';
    if (!this.peerConnected) return 'partner';
    return null;
  }

  private isPaused(): boolean {
    if (!isActivePhase(this.meta.p)) return false;
    if (this.spectating()) return false;
    return this.meta.pa !== null || this.localPausedAt !== null || !this.visible || this.gap() !== null;
  }

  /** Reconcile the pause bookkeeping with the current connection picture. */
  private evaluatePause(): void {
    if (!isActivePhase(this.meta.p) || this.spectating()) {
      this.localPausedAt = null;
      this.dropDeadline = null;
      return;
    }
    const now = this.o.now();
    const gap = this.gap();
    const shouldPause = gap !== null || !this.visible;

    if (this.isHost()) {
      if (shouldPause && this.meta.pa === null) {
        this.meta = { ...this.meta, pa: now };
        if (this.countdownTimer !== null) {
          this.timers.clearTimeout(this.countdownTimer);
          this.countdownTimer = null;
        }
        this.broadcastMeta();
      } else if (!shouldPause && this.meta.pa !== null) {
        const pausedMs = this.meta.pm + Math.max(0, now - this.meta.pa);
        this.meta = { ...this.meta, pa: null, pm: pausedMs };
        if (this.meta.p === 'countdown') {
          this.meta = { ...this.meta, a: countdownStart(now, this.countdownMs), pm: 0 };
          this.armCountdown();
        }
        this.broadcastMeta();
        this.flushState();
      }
      this.localPausedAt = null;
    } else {
      if (shouldPause && this.localPausedAt === null) this.localPausedAt = this.meta.pa ?? now;
      else if (!shouldPause) this.localPausedAt = null;
    }

    if (gap !== null && this.visible) {
      if (this.dropDeadline === null) this.dropDeadline = now + this.dropTimeoutMs;
    } else {
      this.dropDeadline = null;
    }
  }

  private applyDrop(policy: LiveDropPolicy): void {
    if (!isActivePhase(this.meta.p) || this.meta.o) return;
    const now = this.o.now();
    if (!this.isHost()) {
      // The host is gone for good: the session is mine now, with my copy of the state.
      this.becomeHost(claimTakeover(this.o.me, this.inc, this.claim), true);
      if (!isActivePhase(this.meta.p)) return; // I never received the round: nothing to carry on with
    }
    if (policy === 'end') {
      this.finish(null, 'partner-left');
      return;
    }
    const pausedMs = this.meta.pm + (this.meta.pa !== null ? Math.max(0, now - this.meta.pa) : 0);
    this.meta = { ...this.meta, o: true, pa: null, pm: pausedMs, pl: this.meta.pl };
    this.localPausedAt = null;
    this.dropDeadline = null;
    this.snapThrottle.cancel();
    if (this.meta.p === 'countdown') {
      this.meta = { ...this.meta, a: countdownStart(now, this.countdownMs), pm: 0 };
      this.armCountdown();
    } else {
      this.simulated = this.elapsed();
      this.startTick();
    }
    this.evaluatePause();
    this.broadcastMeta();
  }

  private onPump(): void {
    if (!this.running) return;
    const t = this.localNow();
    let changed = false;
    if (!this.forcedSolo) {
      if (this.peerConnected && t - this.peerLastHeard > PEER_TIMEOUT_MS) {
        this.markPeerGone();
        changed = true;
      }
      if (this.visible && !this.synced && !this.peerConnected && isDecided(this.claim) && !this.isHost()) {
        // The phone that was to host vanished before it said a word: do not wait for it.
        this.becomeHost(claimTakeover(this.o.me, this.inc, this.claim, false), false);
        changed = true;
      }
      if (this.wantsLobby && !this.peerConnected) {
        this.pursueLobby();
        changed = true;
      }
      if (t - this.lastHiAt >= HEARTBEAT_MS && this.visible) {
        this.sendHi();
        this.pursueLobby();
      }
      if (this.peerConnected && this.visible && t - this.lastPingAt >= PING_MS) {
        this.lastPingAt = t;
        this.post({ t: 'pi', c: t });
      }
    }
    const before = this.dropDeadline;
    this.evaluatePause();
    if (this.dropDeadline !== null && this.o.now() >= this.dropDeadline) {
      this.applyDrop(this.o.onDrop ?? 'solo');
      changed = true;
    }
    if (changed || before !== this.dropDeadline) this.emit();
    else if (this.latencyShown !== this.view.latencyMs) this.emit();
  }

  // ───────────────────────────── view ─────────────────────────────

  private viewPhase(): LivePhase {
    if (!isDecided(this.claim)) return 'idle';
    if (this.isHost()) return this.meta.p;
    if (!this.synced) return 'idle';
    if (this.meta.o) return 'lobby';
    return this.meta.p;
  }

  private guestState(): S | null {
    if (this.isHost()) return this.state;
    const base = this.rx.state;
    if (base === null) return null;
    const predict = this.o.predict;
    // Once the round is over the host's last word is the truth: an input it never counted must not show.
    if (!predict || this.pending.length === 0 || this.meta.p === 'ended') return base;
    const apply = predict === true ? this.o.reduce : predict;
    if (!apply) return base;
    const last = this.pending[this.pending.length - 1].n;
    const cache = this.predicted;
    if (cache && cache.base === base && cache.count === this.pending.length && cache.last === last) return cache.value;
    const value = replay<S, I>(base as S, this.pending, (s, p) => apply(s, p.input, this.reduceCtx(this.o.me, p.at)));
    this.predicted = { base, count: this.pending.length, last, value };
    return value;
  }

  private buildView(): LiveView<S, R> {
    const phase = this.viewPhase();
    const host = this.isHost();
    const spectating = this.spectating();
    const inRound = phase !== 'idle' && phase !== 'lobby';
    const gap = spectating ? null : this.gap();
    const paused = !spectating && this.isPaused();
    const partnerReady = host
      ? this.peerConnected && this.peerReadyStamp === this.meta.r
      : this.peerConnected && this.synced && this.meta.h === this.meta.r;
    return {
      phase,
      isHost: host,
      hostId: this.claim.hostId,
      ready: phase === 'lobby' && this.readyStamp === this.meta.r,
      partnerReady: phase === 'lobby' && partnerReady && !spectating,
      partnerConnected: this.peerConnected,
      partnerBusy: this.peerConnected && (this.peerBusy || (spectating && isActivePhase(this.meta.p))),
      state: inRound ? this.guestState() : null,
      result: inRound ? this.meta.z : null,
      endReason: phase === 'ended' ? this.meta.w : null,
      solo: inRound ? this.meta.o : this.forcedSolo,
      paused,
      reconnecting: paused && gap !== null,
      waitingFor: paused ? gap : null,
      dropDeadline: paused ? this.dropDeadline : null,
      startAt: inRound ? this.meta.a : null,
      countdownMs: this.countdownMs,
      round: this.meta.r,
      players: inRound ? this.meta.pl : this.players(this.forcedSolo),
      seed: inRound ? this.meta.s : 0,
      latencyMs: this.latencyShown,
    };
  }

  private emit(): void {
    const next = this.buildView();
    if (shallowEqualView(this.view, next)) return;
    this.view = next;
    for (const fn of [...this.listeners]) fn();
  }
}
