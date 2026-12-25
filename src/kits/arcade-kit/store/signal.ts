// The one settle sweep per page (spec 4.13): coalesces requests, never overlaps, remembers one more run.
type Sweep = () => Promise<void>;

let sweep: Sweep = async () => {};
let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;

export function setSweep(fn: Sweep): void {
  sweep = fn;
}

/** Runs now, or once more right after the run in progress. Resolves when the requested run has finished. */
export function sweepNow(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await sweep();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Runs `delayMs` from now unless a run is already scheduled. */
export function sweepSoon(delayMs = 300): void {
  timer ??= setTimeout(() => {
    timer = null;
    void sweepNow();
  }, delayMs);
}

// ---- facts the running feature tells the sweep
const rules = new Map<string, number>();
const dailyRuns = new Map<string, number>();

/** The running feature's rules version, known from useArcadeLaunch and submitRun. */
export const localRules = (gameId: string): number | undefined => rules.get(gameId);
export function noteRules(gameId: string, version: number): void {
  if (rules.get(gameId) === version) return;
  rules.set(gameId, version);
  sweepSoon();
}

/** A daily run for `raftDay` is on this phone's screen (ArcadeShell reports it): its day is not closed under it. */
export const isDailyMounted = (raftDay: string): boolean => (dailyRuns.get(raftDay) ?? 0) > 0;
export function holdDaily(raftDay: string): () => void {
  dailyRuns.set(raftDay, (dailyRuns.get(raftDay) ?? 0) + 1);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    dailyRuns.set(raftDay, Math.max(0, (dailyRuns.get(raftDay) ?? 1) - 1));
    sweepSoon(1500);
  };
}

/** When the partner's last mini-view arrived (phone clock); 0 until one has in this round. PartnerPane reads it. */
export const viewClock = { at: 0 };
