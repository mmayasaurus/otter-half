// Countdown maths on the shared server clock. Pure: time is always passed in.

export interface SyncedCountdown {
  /** Milliseconds until the start (0 once it has passed). */
  remainingMs: number;
  /** Whole seconds to show: 3, 2, 1 … then 0 at the start. */
  seconds: number;
  /** What to put on screen: '3', '2', '1', then `goLabel` for `goMs` after the start, then ''. */
  label: string;
  /** The start time has been reached. */
  done: boolean;
  /** The "Go!" flash is showing (the first `goMs` after the start). */
  go: boolean;
  /** 0 → 1 across the whole countdown (clamped). */
  progress: number;
  /** 0 → 1 inside the current second — handy for a pulse on each number. */
  beat: number;
  /** Milliseconds until `label` changes next (Infinity when it never will). Schedule your next render with it. */
  nextChangeMs: number;
}

export interface CountdownOptions {
  /** Total length, used only for `progress`. Default 3000. */
  totalMs?: number;
  /** How long "Go!" stays up after the start. Default 700. */
  goMs?: number;
  /** Default 'Go!'. */
  goLabel?: string;
}

/** How far beyond its full length a countdown may start and still show its own first number. */
const START_SLACK_MS = 500;

/**
 * Where a countdown that ends at `startAt` stands at `nowMs`. Both values are epoch ms on the server clock
 * (`now()` from the SDK), so both phones show the same number at the same moment.
 */
export function syncedCountdown(startAt: number, nowMs: number, opts: CountdownOptions = {}): SyncedCountdown {
  const totalMs = Math.max(1, opts.totalMs ?? 3000);
  const goMs = Math.max(0, opts.goMs ?? 700);
  const goLabel = opts.goLabel ?? 'Go!';
  const raw = startAt - nowMs;
  const remainingMs = Math.max(0, raw);
  const done = raw <= 0;
  // A start time rounded up, or a clock a touch behind, leaves slightly more than the whole countdown to go:
  // hold the first number a little longer instead of flashing a "4" nobody asked for.
  const over = remainingMs - totalMs;
  const seconds = done ? 0 : Math.ceil((over > 0 && over < START_SLACK_MS ? totalMs : remainingMs) / 1000);
  const go = done && -raw < goMs;
  const label = done ? (go ? goLabel : '') : String(seconds);
  const progress = Math.min(1, Math.max(0, 1 - remainingMs / totalMs));
  const intoSecond = done ? Math.min(1, goMs === 0 ? 1 : -raw / goMs) : 1 - (remainingMs - (seconds - 1) * 1000) / 1000;
  const beat = Math.min(1, Math.max(0, intoSecond));
  let nextChangeMs: number;
  if (!done) nextChangeMs = remainingMs - (seconds - 1) * 1000;
  else if (go) nextChangeMs = goMs + raw;
  else nextChangeMs = Number.POSITIVE_INFINITY;
  return { remainingMs, seconds, label, done, go, progress, beat, nextChangeMs };
}

/** A start time `leadMs` from now, rounded up to a whole 50 ms so both phones format identical numbers. */
export function countdownStart(nowMs: number, leadMs = 3000): number {
  return Math.ceil((nowMs + leadMs) / 50) * 50;
}

/**
 * Play clock: milliseconds of actual play since `startAt`, with pauses taken out.
 * `pausedAt` is the server time the current pause began (null when running); `pausedMs` is the total of earlier
 * pauses; `endedAt` freezes the clock once the round is over.
 */
export function playElapsed(
  nowMs: number,
  timing: { startAt: number | null; pausedAt?: number | null; pausedMs?: number; endedAt?: number | null },
): number {
  if (timing.startAt == null) return 0;
  const until = timing.pausedAt ?? timing.endedAt ?? nowMs;
  return Math.max(0, until - timing.startAt - (timing.pausedMs ?? 0));
}

/** Seconds left on a round of `lengthMs`, for a timer readout: ceil while running, 0 when over. */
export function secondsLeft(elapsedMs: number, lengthMs: number): number {
  return Math.max(0, Math.ceil((lengthMs - elapsedMs) / 1000));
}
