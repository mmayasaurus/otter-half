// Canvas Kit — both ends of a live ink channel, without React and without a canvas. useLiveInk.ts wires these to
// the SDK channel; the unit tests wire them to each other through a lossy fake.
import { LIMITS, RULES } from './constants';
import { strokeDuration } from './geometry';
import { buildSnapshot, initialWatchState, isInkMsg, newSessionId, watchReduce, watchSnapshot } from './liveProtocol';
import type { InkBatch, InkMsg, WatchRedraw, WatchState } from './liveProtocol';
import type { Drawing, Stroke } from './types';

export interface InkStatus {
  connected: boolean;
  active: boolean;
  strokeCount: number;
  /** watcher only: a snapshot has been pending for a while */
  catchingUp: boolean;
}

export interface CoreIO {
  send(msg: InkMsg): void;
  /** monotonic milliseconds */
  now(): number;
}

/** What the two roles share: heartbeat, "heard lately", status and change listeners. */
abstract class InkCore {
  abstract readonly role: 'draw' | 'watch';
  protected running = false;
  private status: InkStatus = { connected: false, active: false, strokeCount: 0, catchingUp: false };
  private readonly statusSubs = new Set<() => void>();
  private readonly changeSubs = new Set<(redraw: WatchRedraw) => void>();
  private beat: ReturnType<typeof setInterval> | null = null;
  private silence: ReturnType<typeof setTimeout> | null = null;

  constructor(protected readonly io: CoreIO) {}

  abstract snapshot(): Drawing;
  abstract clear(): void;
  protected abstract heartbeat(): void;
  protected abstract handle(msg: InkMsg): void;
  protected abstract halt(): void;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.heartbeat();
    this.beat = setInterval(() => this.heartbeat(), LIMITS.HEARTBEAT_MS);
  }

  stop(): void {
    this.running = false;
    if (this.beat) clearInterval(this.beat);
    if (this.silence) clearTimeout(this.silence);
    this.beat = null;
    this.silence = null;
    this.halt();
    this.setStatus({ connected: false });
  }

  /** Anything that arrives on the channel. Foreign or malformed messages are ignored. */
  receive(raw: unknown): void {
    if (this.running && isInkMsg(raw)) this.handle(raw);
  }

  protected heard(): void {
    if (this.silence) clearTimeout(this.silence);
    this.silence = setTimeout(() => this.setStatus({ connected: false }), LIMITS.CONNECT_TIMEOUT_MS);
    this.setStatus({ connected: true });
  }

  getStatus = (): InkStatus => this.status;
  subscribeStatus = (fn: () => void): (() => void) => {
    this.statusSubs.add(fn);
    return () => {
      this.statusSubs.delete(fn);
    };
  };
  protected setStatus(patch: Partial<InkStatus>): void {
    const next = { ...this.status, ...patch };
    const cur = this.status;
    if (
      next.connected === cur.connected && next.active === cur.active && next.strokeCount === cur.strokeCount &&
      next.catchingUp === cur.catchingUp
    ) return;
    this.status = next;
    for (const fn of [...this.statusSubs]) fn();
  }

  onChange(fn: (redraw: WatchRedraw) => void): () => void {
    this.changeSubs.add(fn);
    return () => {
      this.changeSubs.delete(fn);
    };
  }
  protected changed(redraw: WatchRedraw): void {
    for (const fn of [...this.changeSubs]) fn(redraw);
  }
}

/** The pad a drawer core is bound to. */
export interface BoundPad {
  clear(): void;
}

export class DrawerCore extends InkCore {
  readonly role = 'draw' as const;
  private readonly session = newSessionId();
  private q = 0;
  private aspect: 1 | 0.8 = 1;
  private ms = 0;
  private committed: readonly Stroke[] = [];
  private stroke: Stroke | null = null;
  /** how many numbers of stroke.pts have been sent; -1 before the first batch */
  private sent = -1;
  private batcher: ReturnType<typeof setInterval> | null = null;
  private pad: BoundPad | null = null;
  private lastSnapAt = -Infinity;
  private snapTimer: ReturnType<typeof setTimeout> | null = null;

  bind(pad: BoundPad): () => void {
    this.pad = pad;
    return () => {
      if (this.pad === pad) this.pad = null;
    };
  }

  // ---- what the pad reports -----------------------------------------------------------------------------

  /** The pad shows a drawing that did not come from drawing on it (first value, restored draft, new page). */
  adopt(d: Drawing): void {
    const wasBlank = this.committed.length === 0 && !this.stroke;
    const same = this.aspect === d.aspect && this.committed === d.strokes && !this.stroke;
    this.endBatches();
    this.stroke = null;
    this.committed = d.strokes;
    this.aspect = d.aspect;
    this.ms = d.ms;
    if (!same && !(wasBlank && d.strokes.length === 0)) this.resync();
    else if (this.running) this.heartbeat();
    this.report('full');
  }

  /** `stroke` is the pad's own object: points are read from it as the pad appends them. */
  strokeStart(stroke: Stroke): void {
    this.stroke = stroke;
    this.sent = -1;
    this.endBatches();
    this.batcher = setInterval(() => this.flush(), LIMITS.BATCH_MS);
    this.setStatus({ active: true });
    this.changed('append');
  }

  /** The stroke is on the page. `committed` is the pad's new stroke list (its last stroke simplified). */
  strokeEnd(committed: readonly Stroke[], ms: number): void {
    this.flush(true);
    this.endBatches();
    this.stroke = null;
    this.committed = committed;
    this.ms = ms;
    this.report('append');
  }

  /** The stroke was discarded (an accidental touch): take back whatever was already sent. */
  strokeCancel(): void {
    const seen = this.sent >= 0;
    this.endBatches();
    this.stroke = null;
    this.sent = -1;
    if (seen) this.data({ k: 'u', s: this.session, q: ++this.q, n: this.committed.length });
    this.report('full');
  }

  undo(committed: readonly Stroke[], ms: number): void {
    this.committed = committed;
    this.ms = ms;
    this.data({ k: 'u', s: this.session, q: ++this.q, n: committed.length });
    this.report('full');
  }

  /** The page was wiped on the pad. */
  wiped(ms: number): void {
    this.endBatches();
    this.stroke = null;
    this.committed = [];
    this.ms = ms;
    this.data({ k: 'c', s: this.session, q: ++this.q });
    this.report('clear');
  }

  // ---- LiveInk --------------------------------------------------------------------------------------------

  snapshot(): Drawing {
    const live = this.stroke;
    const strokes = live
      ? [...this.committed, { ...live, pts: live.pts.slice() }]
      : this.committed.slice();
    const ms = live ? Math.max(this.ms, live.t + strokeDuration(live)) : this.ms;
    return { v: 1, aspect: this.aspect, strokes, ms };
  }

  clear(): void {
    if (this.pad) this.pad.clear();
    else this.wiped(0);
  }

  // ---- the wire -------------------------------------------------------------------------------------------

  protected heartbeat(): void {
    this.data({ k: 'hi', s: this.session, q: this.q, n: this.committed.length, a: this.aspect, m: this.sent >= 0 ? 1 : 0 });
  }

  protected handle(msg: InkMsg): void {
    if (msg.k !== 'w') return;
    this.heard();
    if (msg.s !== this.session) this.heartbeat();
    if (msg.need === 1) this.requestSnapshot();
  }

  protected halt(): void {
    this.endBatches();
    if (this.snapTimer) clearTimeout(this.snapTimer);
    this.snapTimer = null;
  }

  private data(msg: InkMsg): void {
    if (this.running) this.io.send(msg);
  }

  private endBatches(): void {
    if (this.batcher) clearInterval(this.batcher);
    this.batcher = null;
  }

  /** Send the points admitted since the last batch. */
  private flush(end = false): void {
    const s = this.stroke;
    if (!s) return;
    const from = Math.max(0, this.sent);
    if (!end && s.pts.length <= from) return;
    const msg: InkBatch = { k: 'b', s: this.session, q: ++this.q, i: this.committed.length, p: s.pts.slice(from) };
    if (this.sent < 0) msg.st = [s.color, s.width, s.erase ? 1 : 0, s.t];
    if (end) msg.e = 1;
    this.sent = end ? -1 : s.pts.length;
    this.data(msg);
    if (!end) this.changed('append');
  }

  private resync(): void {
    this.sent = -1;
    this.data({ k: 'c', s: this.session, q: ++this.q });
    this.requestSnapshot();
  }

  private requestSnapshot(): void {
    if (this.snapTimer || !this.running) return;
    const wait = this.lastSnapAt + RULES.SNAP_COOLDOWN_MS - this.io.now();
    if (wait > 0) {
      this.snapTimer = setTimeout(() => {
        this.snapTimer = null;
        this.sendSnapshot();
      }, wait);
    } else {
      this.sendSnapshot();
    }
  }

  private sendSnapshot(): void {
    this.lastSnapAt = this.io.now();
    this.flush();
    for (const part of buildSnapshot(this.session, this.q, this.aspect, this.committed, this.stroke, this.ms)) this.data(part);
  }

  private report(redraw: WatchRedraw): void {
    this.setStatus({ active: this.stroke !== null, strokeCount: this.committed.length });
    this.changed(redraw);
  }
}

export class WatcherCore extends InkCore {
  readonly role = 'watch' as const;
  private state: WatchState = initialWatchState();
  private lastAskAt = -Infinity;
  private askTimer: ReturnType<typeof setTimeout> | null = null;
  private shimmer: ReturnType<typeof setTimeout> | null = null;

  /** The raw picture, for playout. Never mutated: every change is a new object. */
  getState(): WatchState {
    return this.state;
  }

  snapshot(): Drawing {
    return watchSnapshot(this.state);
  }

  clear(): void {
    this.state = initialWatchState(this.state.aspect);
    this.follow();
    this.changed('clear');
  }

  protected heartbeat(): void {
    if (this.state.need) this.lastAskAt = this.io.now();
    this.io.send({ k: 'w', s: this.state.s, need: this.state.need ? 1 : 0 });
  }

  protected handle(msg: InkMsg): void {
    if (msg.k === 'w') return;
    this.heard();
    const step = watchReduce(this.state, msg, this.io.now());
    this.state = step.state;
    this.follow();
    if (step.redraw !== 'none') this.changed(step.redraw);
  }

  protected halt(): void {
    if (this.askTimer) clearTimeout(this.askTimer);
    if (this.shimmer) clearTimeout(this.shimmer);
    this.askTimer = null;
    this.shimmer = null;
    this.setStatus({ catchingUp: false });
  }

  /** Bring the status, the snapshot request and the "catching up" shimmer in line with the state. */
  private follow(): void {
    this.setStatus({ active: this.state.active !== null, strokeCount: this.state.strokes.length });
    if (this.state.need) {
      this.ask();
      if (!this.shimmer && !this.getStatus().catchingUp) {
        this.shimmer = setTimeout(() => {
          this.shimmer = null;
          this.setStatus({ catchingUp: this.state.need });
        }, RULES.CATCHING_UP_MS);
      }
    } else {
      if (this.askTimer) clearTimeout(this.askTimer);
      if (this.shimmer) clearTimeout(this.shimmer);
      this.askTimer = null;
      this.shimmer = null;
      this.setStatus({ catchingUp: false });
    }
  }

  /** Ask for a snapshot now, or as soon as a second has passed since the last request; repeat while it is needed. */
  private ask(): void {
    if (this.askTimer || !this.running) return;
    const wait = this.lastAskAt + RULES.WATCH_ASK_MS - this.io.now();
    if (wait <= 0) this.heartbeat();
    this.askTimer = setTimeout(() => {
      this.askTimer = null;
      if (this.state.need && this.getStatus().connected) this.ask();
    }, wait <= 0 ? RULES.WATCH_ASK_MS : wait);
  }
}

export type LiveCore = DrawerCore | WatcherCore;
