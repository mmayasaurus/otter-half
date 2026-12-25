// Test helpers: a fake realtime channel that joins engines (or anything speaking LiveTransport) in memory.
// Used by the unit tests in this folder; safe to import from a feature's own tests too.
import type { LiveTransport } from './engine';
import { realTimers, type TimerApi } from './rateLimit';

export interface FakeHub {
  /** A transport for one member. Messages are JSON-cloned, never echoed to the sender, dropped when either end is down. */
  transport(memberId: string): LiveTransport;
  /** Take a member's connection down or up (messages to and from it are dropped while down). */
  setUp(memberId: string, up: boolean): void;
  /** Delivery delay in ms (default 0 = next timer turn). */
  setLatency(ms: number): void;
  /** Drop every message for which this returns true. */
  dropWhen(fn: ((msg: unknown, from: string, to: string) => boolean) | null): void;
  /** Every message that was delivered, in order. */
  readonly delivered: Array<{ from: string; to: string; msg: unknown }>;
  /** Messages sent, per member. */
  sentBy(memberId: string): unknown[];
}

export function createFakeHub(timers: TimerApi = realTimers): FakeHub {
  const listeners = new Map<string, Set<(msg: unknown, from: string) => void>>();
  const down = new Set<string>();
  const sent = new Map<string, unknown[]>();
  const delivered: FakeHub['delivered'] = [];
  let latency = 0;
  let drop: ((msg: unknown, from: string, to: string) => boolean) | null = null;

  // One ordered queue, like the real socket: messages arrive in the order they were sent.
  const queue: Array<{ from: string; to: string; msg: unknown; due: number }> = [];
  let clock = 0;
  let sentAt = 0;
  const drain = (): void => {
    clock += 1;
    while (queue.length > 0 && queue[0].due <= clock) {
      const { from, to, msg } = queue.shift()!;
      if (down.has(from) || down.has(to)) continue;
      if (drop?.(msg, from, to)) continue;
      delivered.push({ from, to, msg });
      for (const cb of [...(listeners.get(to) ?? [])]) cb(JSON.parse(JSON.stringify(msg)), from);
    }
  };

  return {
    transport(memberId) {
      return {
        send(msg) {
          const wire = JSON.parse(JSON.stringify(msg)) as unknown;
          let log = sent.get(memberId);
          if (!log) sent.set(memberId, (log = []));
          log.push(wire);
          if (down.has(memberId)) return;
          for (const to of listeners.keys()) {
            if (to === memberId) continue;
            sentAt += 1;
            queue.push({ from: memberId, to, msg: wire, due: sentAt });
            timers.setTimeout(drain, latency);
          }
        },
        on(cb) {
          let set = listeners.get(memberId);
          if (!set) listeners.set(memberId, (set = new Set()));
          set.add(cb);
          return () => {
            set.delete(cb);
          };
        },
      };
    },
    setUp(memberId, up) {
      if (up) down.delete(memberId);
      else down.add(memberId);
    },
    setLatency(ms) {
      latency = Math.max(0, ms);
    },
    dropWhen(fn) {
      drop = fn;
    },
    delivered,
    sentBy: (memberId) => sent.get(memberId) ?? [],
  };
}
