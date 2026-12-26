// The clock that time rules are judged by. No SDK import: platform.ts wires it, so clock jumps can be replayed in tests.
//
// The SDK's now() is Date.now() plus an offset it learned from the server. Move the phone's clock while the app is open
// and now() jumps with it until the next sample, which would open a timed letter early. So the kit remembers one server
// time and counts on from there with the monotonic clock, which nobody can set. When the two clocks disagree, either
// someone changed the time or the phone slept (the monotonic clock may stop then); only the server can tell which. Until
// it answers, the reading is the monotonic one: that can be late, never early.

/** Disagreement that is still ordinary drift. */
export const JUMP_MS = 2_000;
export const ASK_AGAIN_MS = 5_000;
const SLOW_ANSWER_MS = 15_000;

export interface GateClockDeps {
  /** Date.now(): counts through sleep, but can be set by hand */
  wall(): number;
  /** performance.now(): cannot be set, but may stop while the phone sleeps */
  mono(): number;
  /** the SDK's now(): all there is before the server has answered */
  estimate(): number;
  /** the server's time at the moment the answer arrives, or null when it cannot be reached */
  ask(): Promise<number | null>;
}
export interface GateClock {
  read(): number;
  /** Asks the server if there is anything to ask. Cheap: call it as often as you like. */
  check(): void;
  subscribe(cb: () => void): () => void;
  /** changes whenever an answer may have moved the reading */
  version(): number;
}

export function createGateClock(deps: GateClockDeps): GateClock {
  let anchor: { server: number; mono: number; skew: number } | undefined;
  let failed: { skew: number; mono: number } | undefined;
  let asking = false;
  let version = 0;
  const subs = new Set<() => void>();

  const skewNow = (): number => deps.wall() - deps.mono();
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= JUMP_MS;
  const tell = (): void => {
    version += 1;
    for (const cb of [...subs]) cb();
  };

  return {
    read() {
      if (!anchor) return deps.estimate();
      const counted = anchor.server + (deps.mono() - anchor.mono);
      const skew = skewNow();
      if (near(skew, anchor.skew)) return counted;
      // Out of range, nobody can say which clock is right. A letter that is due has to open on a train without signal
      // after the phone has slept, so there the phone's own time counts, as it does when the app starts offline.
      if (failed && near(skew, failed.skew)) return Math.max(counted, deps.estimate());
      return counted;
    },
    check() {
      const skew = skewNow();
      if (asking || (anchor && near(skew, anchor.skew))) return;
      if (failed && near(skew, failed.skew) && deps.mono() - failed.mono < ASK_AGAIN_MS) return;
      asking = true;
      const sent = deps.mono();
      deps.ask().catch(() => null).then((server) => {
        asking = false;
        const mono = deps.mono();
        const after = skewNow();
        const trip = mono - sent;
        if (server === null || !Number.isFinite(server) || trip > SLOW_ANSWER_MS || !near(after, skew)) {
          failed = { skew, mono };
          if (anchor) tell(); // without an anchor the reading was the estimate all along
          return;
        }
        failed = undefined;
        anchor = { server, mono, skew: after };
        tell();
      });
    },
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    version: () => version,
  };
}
