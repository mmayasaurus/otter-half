// The add digest (spec 4.14): one inbox line per burst of adds, sender-side and in memory. A pure reducer
// decides; a thin wrapper owns the timers, which never survive backgrounding (so it flushes on hide/unmount).
import { DIGESTS_PER_DAY, DIGEST_QUIET_MS, DIGEST_QUIET_RUN_MS } from '../constants';
import type { LocalDay } from '../types';

export interface Burst { listId: string; start: number; last: number; titles: string[]; quietMs: number }
export interface DigestState { bursts: Record<string, Burst> }
export interface DigestLog { day: LocalDay; count: number }

export const emptyDigest = (): DigestState => ({ bursts: {} });

/** An add joins its list's burst (or starts one). `duringRun` shortens the quiet period to 20 s. */
export function digestAdd(state: DigestState, listId: string, titles: readonly string[], at: number, duringRun: boolean): DigestState {
  if (titles.length === 0) return state;
  const cur = state.bursts[listId];
  const quietMs = duringRun ? DIGEST_QUIET_RUN_MS : DIGEST_QUIET_MS;
  const burst: Burst = cur
    ? { ...cur, last: at, titles: [...cur.titles, ...titles], quietMs }
    : { listId, start: at, last: at, titles: [...titles], quietMs };
  return { bursts: { ...state.bursts, [listId]: burst } };
}

/** Bursts whose quiet period has passed at `at` (or every burst when `force`). Returns them and what remains. */
export function digestDue(state: DigestState, at: number, force = false): { due: Burst[]; state: DigestState } {
  const due: Burst[] = [];
  const rest: Record<string, Burst> = {};
  for (const [id, b] of Object.entries(state.bursts)) {
    if (force || at - b.last >= b.quietMs) due.push(b);
    else rest[id] = b;
  }
  return { due, state: { bursts: rest } };
}

/** When the next burst falls due (epoch ms), or null when nothing is waiting. */
export function nextDigestAt(state: DigestState): number | null {
  let next: number | null = null;
  for (const b of Object.values(state.bursts)) {
    const t = b.last + b.quietMs;
    if (next == null || t < next) next = t;
  }
  return next;
}

/** Should a finished burst notify? Not when the partner watched it happen, and at most six a day. */
export function digestAllowed(burst: Burst, partnerAt: string | null, listPath: string, log: DigestLog | null | undefined, today: LocalDay): boolean {
  if (partnerAt && (partnerAt === listPath || partnerAt.startsWith(`${listPath}/`))) return false;
  const count = log && log.day === today ? log.count : 0;
  return count < DIGESTS_PER_DAY && burst.titles.length > 0;
}

export function digestSpent(log: DigestLog | null | undefined, today: LocalDay): DigestLog {
  return { day: today, count: log && log.day === today ? log.count + 1 : 1 };
}

/** "Sam added 4 things to Groceries" / "oat milk, lemons, rice +1". One thing names it in the title. */
export function digestMessage(meName: string, listTitle: string, titles: readonly string[]): { title: string; body?: string } {
  const unique = [...new Set(titles)];
  if (unique.length === 1) return { title: `${meName} added ${unique[0]} to ${listTitle}` };
  const head = unique.slice(0, 3).join(', ');
  const rest = unique.length - 3;
  return { title: `${meName} added ${unique.length} things to ${listTitle}`, body: rest > 0 ? `${head} +${rest}` : head };
}

/** Timer wrapper around the reducer. `send` is called once per finished burst. */
export function createDigester(send: (burst: Burst) => void, clock: () => number, timers: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void } = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
}) {
  let state = emptyDigest();
  let handle: unknown = null;
  const arm = (): void => {
    if (handle != null) timers.clear(handle);
    handle = null;
    const next = nextDigestAt(state);
    if (next == null) return;
    handle = timers.set(() => {
      handle = null;
      run(false);
    }, Math.max(0, next - clock()) + 5);
  };
  const run = (force: boolean): void => {
    const res = digestDue(state, clock(), force);
    state = res.state;
    res.due.forEach(send);
    arm();
  };
  return {
    add(listId: string, titles: readonly string[], duringRun: boolean): void {
      state = digestAdd(state, listId, titles, clock(), duringRun);
      arm();
    },
    /** End every open burst now (list screen unmounted, document hidden). */
    flush(): void {
      run(true);
    },
    pending(): number {
      return Object.keys(state.bursts).length;
    },
  };
}
