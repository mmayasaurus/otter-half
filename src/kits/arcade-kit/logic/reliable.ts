// Reliable, ordered, exactly-once events over the lossy channel (spec 4.10): numbered per round, kept until the
// partner's cumulative ack covers them, resent on a timer. Pure: the caller passes the time and does the sending.

export const RESEND_MS = 400;
export const MAX_PENDING = 256;

export interface Outgoing<E> {
  n: number;
  d: E;
  /** Set after an overflow: nothing below this number will ever be sent again, so do not wait for it. */
  lo?: number;
}

export interface ReliableChannel<E> {
  /** Number an event and get the message to send now. */
  push(event: E, nowMs: number): Outgoing<E>;
  /** Unacknowledged events that are due for another try. */
  due(nowMs: number): Outgoing<E>[];
  /** The partner has everything up to and including `n`. */
  acked(n: number): void;
  /** A message arrived. Returns the events that became deliverable, in order (empty for duplicates and gaps). */
  receive(msg: Outgoing<E>): E[];
  /** The highest number received without a gap: what to acknowledge. */
  ack(): number;
  pending(): number;
}

export function createReliable<E>(warn: (message: string) => void = () => {}): ReliableChannel<E> {
  let nextOut = 1;
  let dropped = false;
  let queue: Array<{ n: number; d: E; sentAt: number }> = [];
  let expected = 1;
  const early = new Map<number, E>();

  const wrap = (item: { n: number; d: E }): Outgoing<E> =>
    dropped ? { n: item.n, d: item.d, lo: queue[0]?.n ?? item.n } : { n: item.n, d: item.d };

  return {
    push(event, nowMs) {
      const item = { n: nextOut++, d: event, sentAt: nowMs };
      queue.push(item);
      if (queue.length > MAX_PENDING) {
        queue = queue.slice(queue.length - MAX_PENDING);
        dropped = true;
        warn(`arcade-kit link: more than ${MAX_PENDING} unanswered events, the oldest were dropped`);
      }
      return wrap(item);
    },
    due(nowMs) {
      const out: Outgoing<E>[] = [];
      for (const item of queue) {
        if (nowMs - item.sentAt < RESEND_MS) continue;
        item.sentAt = nowMs;
        out.push(wrap(item));
      }
      return out;
    },
    acked(n) {
      if (queue.length && queue[0]!.n <= n) queue = queue.filter((item) => item.n > n);
    },
    receive(msg) {
      const out: E[] = [];
      const flush = (): void => {
        while (early.has(expected)) {
          out.push(early.get(expected)!);
          early.delete(expected);
          expected += 1;
        }
      };
      if (msg.n >= expected && !early.has(msg.n) && early.size < MAX_PENDING * 2) early.set(msg.n, msg.d);
      flush();
      if (msg.lo !== undefined && msg.lo > expected) {
        // The sender gave up on everything below `lo`: deliver what did arrive, then move past the hole.
        for (const n of [...early.keys()].filter((k) => k < msg.lo!).sort((a, b) => a - b)) {
          out.push(early.get(n)!);
          early.delete(n);
        }
        expected = msg.lo;
        flush();
      }
      return out;
    },
    ack: () => expected - 1,
    pending: () => queue.length,
  };
}
