// Server-clock countdowns: both phones given the same `endsAt` show the same second.
import { useEffect, useState } from 'react';
import { now } from '@/core/sdk';

/** How long after the bell an entry still counts (phones back from the background, slow taps). */
export const ROUND_GRACE_MS = 3000;
export const COUNTDOWN_TICK_MS = 200;

export function withinRound(endsAt: number, atMs: number): boolean {
  return atMs <= endsAt + ROUND_GRACE_MS;
}

export function remainingAt(endsAt: number, atMs: number): number {
  return Math.max(0, endsAt - atMs);
}

/** Returns true exactly once per endsAt value: the first time it is asked while the time is up. */
export function createExpiry(): (endsAt: number, remainingMs: number, armed: boolean) => boolean {
  let firedFor: number | null = null;
  return (endsAt, remainingMs, armed) => {
    if (!armed || remainingMs > 0 || firedFor === endsAt) return false;
    firedFor = endsAt;
    return true;
  };
}

export function useServerCountdown(
  endsAt: number | null,
  opts?: { paused?: boolean },
): { remainingMs: number; seconds: number; expired: boolean } {
  const paused = opts?.paused ?? false;
  const [tick, setTick] = useState(() => ({ endsAt, at: now() }));
  let at = tick.at;
  if (tick.endsAt !== endsAt) {
    // A new end time must not show the old remainder, not even for one tick or while paused.
    at = now();
    setTick({ endsAt, at });
  }

  useEffect(() => {
    if (endsAt === null || paused) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = () => {
      const t = now();
      setTick({ endsAt, at: t });
      if (t >= endsAt) clearInterval(timer);
    };
    timer = setInterval(update, COUNTDOWN_TICK_MS);
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, [endsAt, paused]);

  if (endsAt === null) return { remainingMs: 0, seconds: 0, expired: false };
  const remainingMs = remainingAt(endsAt, at);
  return { remainingMs, seconds: Math.ceil(remainingMs / 1000), expired: remainingMs === 0 };
}
