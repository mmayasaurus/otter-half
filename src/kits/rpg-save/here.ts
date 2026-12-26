// Is my partner in the Adventure, and in this run? Yes or no only: how long they have been away is never known here.
import { PRESENCE_GRACE_MS } from './constants';
import type { Env } from './env';

export type HereTracker = ReturnType<typeof createHereTracker>;

export function createHereTracker(env: Env) {
  const listeners = new Set<() => void>();
  const arrivals = new Set<() => void>();
  let version = 0;
  let graceUntil = 0;
  let here = false;
  let cancelGrace: (() => void) | null = null;
  let stops: (() => void)[] = [];

  const hereNow = (): boolean => {
    const p = env.presence.partner();
    return env.crew().partner !== null && p.online && p.state.rpg === 1;
  };
  function changed(): void {
    version += 1;
    for (const cb of [...listeners]) cb();
  }
  function settle(): void {
    const now = hereNow();
    if (now) {
      cancelGrace?.();
      cancelGrace = null;
      graceUntil = 0;
    } else if (here && !cancelGrace) {
      // moving between two features remounts the gate: 20 seconds hide the gap
      graceUntil = env.now() + PRESENCE_GRACE_MS;
      cancelGrace = env.after(PRESENCE_GRACE_MS, () => {
        cancelGrace = null;
        graceUntil = 0;
        here = false; // the grace is spent: without this it would begin again
        settle();
      });
    }
    const next = now || cancelGrace !== null;
    const arrived = next && !here;
    here = next;
    changed();
    if (arrived) for (const cb of [...arrivals]) cb();
  }

  return {
    start(): void {
      if (stops.length) return;
      stops = [env.presence.subscribe(settle), env.onCrew(settle)];
      settle();
    },
    stop(): void {
      for (const s of stops) s();
      stops = [];
      cancelGrace?.();
      cancelGrace = null;
      here = false;
    },
    /** In the Adventure, with the grace. */
    partnerHere: (): boolean => hereNow() || (cancelGrace !== null && env.now() < graceUntil),
    /** In the app at all. */
    partnerOnline: (): boolean => env.crew().partner !== null && env.presence.partner().online,
    /** On this run's screen right now; no grace. */
    partnerInRun: (runId: string): boolean => {
      const p = env.presence.partner();
      return env.crew().partner !== null && p.online && p.state.rpgRun === runId;
    },
    version: (): number => version,
    subscribe(cb: () => void): () => void {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
    onArrival(cb: () => void): () => void {
      arrivals.add(cb);
      return () => { arrivals.delete(cb); };
    },
  };
}
