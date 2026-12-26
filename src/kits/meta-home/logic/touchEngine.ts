// The touch engine (spec 4.4): decides the route of every outgoing touch and answers incoming ones. Pure of any
// platform: everything it needs is passed in, so two engines can be joined in a test.
import { HOME } from '../config';
import type { DayKey, TouchDayDoc, TouchId, TouchMsg, TouchSeqEntry, TouchStatus } from '../types';
import { bottleCopy } from './bottleCopy';
import { appendSeq, TOUCH_CODE } from './touchLog';
import { IDLE, touchReducer } from './touchReducer';
import type { TouchEvent } from './touchReducer';

export interface TouchNoticeOut {
  kind: string;
  title: string;
  titleMany: string;
  link: string;
  tag: string;
}

export interface TouchEngineDeps {
  now(): number;
  newId(): string;
  me(): { id: string; name: string } | null;
  partner(): { id: string } | null;
  /** My local day. */
  day(): DayKey;
  online(): boolean;
  /** Partner in the app and not veiled. */
  partnerHere(): boolean;
  /** This phone can show a touch right now: page visible and I am not veiled. */
  canReceive(): boolean;
  send(msg: TouchMsg): void;
  /** My own touch-day document, from the local cache. */
  readDay(day: DayKey): Pick<TouchDayDoc, 'bottled' | 'seq'> | undefined;
  writeBottle(day: DayKey, patch: { from: string; day: DayKey; seq: TouchSeqEntry[]; updatedAt: number }): void;
  writeLive(day: DayKey): void;
  notice(n: TouchNoticeOut): void;
  /** Every real (non-practice) touch: stats, the once-a-day reward, the day stamp. `answer`: they touched me today. */
  onSent(touch: TouchId, day: DayKey, answer: boolean): void;
  onExchange(day: DayKey): void;
  /** Sender side: sound and pose, at once. */
  onOutgoing(touch: TouchId, id: string): void;
  /** Sender side: my partner's otter answers on my screen. */
  onLanded(touch: TouchId, id: string): void;
  /** Receiver side. */
  onIncoming(touch: TouchId, id: string): void;
  played: { has(id: string): boolean; add(id: string): void };
  setTimer(fn: () => void, ms: number): () => void;
}

export interface TouchEngine {
  send(touch: TouchId): Promise<void>;
  receive(msg: TouchMsg, fromMember: string): void;
  getStatus(): TouchStatus;
  subscribe(cb: () => void): () => void;
  dispose(): void;
}

const TOUCHES = Object.keys(TOUCH_CODE);

export function createTouchEngine(deps: TouchEngineDeps): TouchEngine {
  let status: TouchStatus = IDLE;
  const subs = new Set<() => void>();
  const pending = new Map<string, { touch: TouchId; cancel(): void; done(): void }>();
  let lastTap = Number.NEGATIVE_INFINITY;
  let sentAt: number[] = [];
  let restUntil = Number.NEGATIVE_INFINITY;
  let lastIncoming: { at: number; day: DayKey } | null = null;
  let exchangeDay: DayKey | null = null;
  let cancelIdle: (() => void) | null = null;

  const dispatch = (event: TouchEvent): void => {
    const next = touchReducer(status, event);
    if (next === status) return;
    status = next;
    cancelIdle?.();
    cancelIdle = null;
    if (status.phase !== 'idle' && status.phase !== 'sending') {
      const id = status.id;
      const ms = status.phase === 'resting' ? HOME.BURST_REST_MS : HOME.PHASE_IDLE_MS;
      cancelIdle = deps.setTimer(() => {
        cancelIdle = null;
        dispatch({ type: 'IDLE', id });
      }, ms);
    }
    for (const cb of [...subs]) cb();
  };

  /** Writes the bottle; true when the day's notice cap had already been reached. */
  const bottle = (id: string, touch: TouchId): boolean => {
    const me = deps.me();
    if (!me) return false;
    const day = deps.day();
    const before = deps.readDay(day);
    const stocked = (before?.bottled ?? 0) >= HOME.NOTICE_CAP;
    deps.writeBottle(day, {
      from: me.id, day, seq: appendSeq(before?.seq, { i: id, t: TOUCH_CODE[touch] }), updatedAt: deps.now(),
    });
    if (!stocked) {
      const copy = bottleCopy(touch, day, { me: me.name });
      deps.notice({
        kind: `touch.${touch}`, ...copy, link: '/?touches=1', tag: `meta-home.touch:${me.id}:${day}`,
      });
    }
    return stocked;
  };

  return {
    send(touch) {
      const me = deps.me();
      const at = deps.now();
      if (!me || at < restUntil || at - lastTap < HOME.TOUCH_COOLDOWN_MS) return Promise.resolve();
      lastTap = at;
      sentAt = sentAt.filter((t) => at - t < HOME.BURST_WINDOW_MS);
      if (sentAt.length >= HOME.BURST_LIMIT) {
        restUntil = at + HOME.BURST_REST_MS;
        sentAt = [];
        dispatch({ type: 'SEND', id: `rest-${at}`, touch, at, route: 'resting' });
        return Promise.resolve();
      }
      sentAt.push(at);

      const id = deps.newId();
      deps.onOutgoing(touch, id);
      if (!deps.partner()) {
        dispatch({ type: 'SEND', id, touch, at, route: 'practice' });
        return Promise.resolve();
      }

      const day = deps.day();
      deps.onSent(touch, day, lastIncoming?.day === day);

      if (deps.online() && deps.partnerHere()) {
        dispatch({ type: 'SEND', id, touch, at, route: 'sending' });
        return new Promise<void>((resolve) => {
          const giveUp = (): void => {
            pending.delete(id);
            const stocked = bottle(id, touch);
            dispatch({ type: 'TIMEOUT', id, at: deps.now(), online: deps.online(), stocked });
            resolve();
          };
          // In two steps: on a page that was blocked, an overdue timer runs before the answer that already came in.
          let cancel = deps.setTimer(() => {
            cancel = deps.setTimer(giveUp, HOME.ACK_GRACE_MS);
          }, HOME.ACK_TIMEOUT_MS - HOME.ACK_GRACE_MS);
          pending.set(id, { touch, cancel: () => cancel(), done: resolve });
          deps.send({ t: 'touch', id, touch, from: me.id, at });
        });
      }

      const stocked = bottle(id, touch);
      dispatch({ type: 'SEND', id, touch, at, route: deps.online() ? 'bottled' : 'queued', stocked });
      return Promise.resolve();
    },

    receive(msg, fromMember) {
      const partner = deps.partner();
      const me = deps.me();
      if (!partner || !me || !msg || fromMember !== partner.id || typeof msg.id !== 'string') return;
      if (msg.t === 'ack') {
        const wait = pending.get(msg.id);
        if (!wait) return; // late: the bottle already exists
        pending.delete(msg.id);
        wait.cancel();
        const at = deps.now();
        const day = deps.day();
        deps.writeLive(day);
        dispatch({ type: 'ACK', id: msg.id, at });
        deps.onLanded(wait.touch, msg.id);
        if (lastIncoming && at - lastIncoming.at <= HOME.EXCHANGE_WINDOW_MS && exchangeDay !== day) {
          exchangeDay = day;
          deps.onExchange(day);
        }
        wait.done();
        return;
      }
      if (msg.t !== 'touch' || !TOUCHES.includes(msg.touch)) return;
      const at = deps.now();
      if (at - msg.at > HOME.STALE_TOUCH_MS || !deps.canReceive()) return;
      deps.send({ t: 'ack', id: msg.id, from: me.id });
      if (deps.played.has(msg.id)) return;
      deps.played.add(msg.id);
      lastIncoming = { at, day: deps.day() };
      deps.onIncoming(msg.touch, msg.id);
    },

    getStatus: () => status,
    subscribe(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    dispose() {
      cancelIdle?.();
      for (const p of pending.values()) {
        p.cancel();
        p.done();
      }
      pending.clear();
      subs.clear();
    },
  };
}
