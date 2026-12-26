// Snapshot sequencing and input reconciliation for host-authoritative sessions. Pure.
//
// The host numbers every snapshot (`q`) inside a *stream* (`x`): one stream per round per host. A guest keeps
// only the newest snapshot of the current stream; anything older or from an earlier stream is dropped. Each
// snapshot also acknowledges the last guest input the host has applied (`k`), which lets the guest replay the
// inputs the host has not seen yet on top of the snapshot (prediction).

export interface SnapshotFrame<S> {
  /** Stream key: changes with every round and every change of host. */
  x: string;
  /** Sequence number inside the stream, starting at 1. */
  q: number;
  /** Last guest input sequence number the host has applied in this stream (0 = none). */
  k: number;
  /** The whole state. Snapshots are always complete — latest wins, nothing to re-assemble. */
  d: S;
}

export interface SnapshotSequencer<S> {
  /** Start a new stream (new round, or a new host). Sequence and acknowledgements start again. */
  begin(stream: string): void;
  /** The next frame for `state`. */
  next(state: S): SnapshotFrame<S>;
  /** Record that guest input `n` has been applied. Returns false for a duplicate or an out-of-date input. */
  ack(n: number): boolean;
  readonly stream: string;
  readonly seq: number;
  readonly acked: number;
}

export function createSnapshotSequencer<S>(): SnapshotSequencer<S> {
  let stream = '';
  let seq = 0;
  let acked = 0;
  return {
    begin(next) {
      stream = next;
      seq = 0;
      acked = 0;
    },
    next(state) {
      seq += 1;
      return { x: stream, q: seq, k: acked, d: state };
    },
    ack(n) {
      if (n <= acked) return false;
      acked = n;
      return true;
    },
    get stream() {
      return stream;
    },
    get seq() {
      return seq;
    },
    get acked() {
      return acked;
    },
  };
}

export type SnapshotVerdict = 'applied' | 'new-stream' | 'stale';

export interface SnapshotReceiver<S> {
  /** Offer a frame. 'stale' frames must be ignored; 'new-stream' means earlier inputs no longer apply. */
  accept(frame: SnapshotFrame<S>): SnapshotVerdict;
  /** Forget everything (left the session, or the host changed). */
  reset(): void;
  readonly stream: string;
  readonly seq: number;
  readonly state: S | null;
  readonly acked: number;
}

export function createSnapshotReceiver<S>(): SnapshotReceiver<S> {
  let stream = '';
  let seq = 0;
  let acked = 0;
  let state: S | null = null;
  return {
    accept(frame) {
      if (frame.x !== stream) {
        stream = frame.x;
        seq = frame.q;
        acked = frame.k;
        state = frame.d;
        return 'new-stream';
      }
      if (frame.q <= seq) return 'stale';
      seq = frame.q;
      acked = frame.k;
      state = frame.d;
      return 'applied';
    },
    reset() {
      stream = '';
      seq = 0;
      acked = 0;
      state = null;
    },
    get stream() {
      return stream;
    },
    get seq() {
      return seq;
    },
    get state() {
      return state;
    },
    get acked() {
      return acked;
    },
  };
}

export interface PendingInput<I> {
  /** Guest-side sequence number, starting at 1 in each stream. */
  n: number;
  input: I;
  /** Guest-side play clock (ms) when the input was made. */
  at: number;
}

/** Drop the inputs the host has acknowledged. */
export function dropAcked<I>(pending: readonly PendingInput<I>[], acked: number): PendingInput<I>[] {
  return pending.filter((p) => p.n > acked);
}

/** The guest's view: the newest snapshot with the not-yet-acknowledged inputs replayed on top. */
export function replay<S, I>(base: S, pending: readonly PendingInput<I>[], apply: (state: S, pending: PendingInput<I>) => S): S {
  let state = base;
  for (const p of pending) state = apply(state, p);
  return state;
}

const utf8 = new TextEncoder();

/** Wire size of a value: the UTF-8 bytes of its JSON, which is what the channel's limit counts. */
export function jsonSize(value: unknown): number {
  try {
    return utf8.encode(JSON.stringify(value) ?? '').length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/** Snapshots above this are refused: the channel drops messages over 16 KB. */
export const SNAPSHOT_HARD_LIMIT = 15_000;
/** Snapshots above this log a warning in development: aim for well under 2 KB. */
export const SNAPSHOT_SOFT_LIMIT = 4_000;
