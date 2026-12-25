// A small value both phones share while they are online together — a cursor, a hovered card, "who is drawing".
// Last write wins. Nothing is stored: when both leave, it is gone.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { channel, now, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { NEVER, isNewer, nextStamp, readStamp, type LwwStamp, type LwwValue } from './ephemeralLogic';
import { createLatestThrottle } from './rateLimit';

type EphWire<T> = { t: 'v'; v: T; a: number } | { t: 'q' };

export interface EphemeralMeta {
  /** Member id of whoever wrote the current value; null while it is still the initial value. */
  updatedBy: string | null;
  /** Server-clock time of that write; 0 for the initial value. */
  updatedAt: number;
  /** I wrote the current value. */
  mine: boolean;
}

export interface EphemeralOptions {
  /** Most broadcasts per second (latest wins in between). Default 15, max 30. */
  hz?: number;
}

/**
 * `const [value, setValue, meta] = useEphemeralState('arcade-blocks.cursor', { x: 0, y: 0 })`
 *
 * Both phones that mount the same `name` see the same value; the later write wins (ties: higher member id).
 * A phone that joins late asks for the current value. Writes are throttled (latest wins), best-effort and
 * must stay small (well under 1 KB). `name` is a channel name: prefix it with your feature id.
 */
export function useEphemeralState<T extends Json>(
  name: string,
  initial: T,
  opts: EphemeralOptions = {},
): [T, (next: T | ((prev: T) => T)) => void, EphemeralMeta] {
  const me = useMe();
  const hz = Math.min(30, Math.max(1, opts.hz ?? 15));
  const [held, setHeld] = useState<LwwValue<T>>(() => ({ value: initial, stamp: NEVER }));
  const latest = useRef(held);
  latest.current = held;
  const outbound = useRef<{ push(): void; cancel(): void } | null>(null);

  useEffect(() => {
    const ch = channel<EphWire<T>>(name);
    const broadcast = (): void => {
      const cur = latest.current;
      if (cur.stamp.at > 0 && cur.stamp.by === me.id) ch.send({ t: 'v', v: cur.value, a: cur.stamp.at });
    };
    const throttle = createLatestThrottle(1000 / hz, broadcast);
    outbound.current = throttle;
    const off = ch.on((msg, from) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'q') {
        // A late joiner asks: answer only if the current value is mine (otherwise it is theirs already).
        throttle.push();
        return;
      }
      if (msg.t !== 'v') return;
      const stamp: LwwStamp | null = readStamp(msg.a, from);
      if (!stamp || !isNewer(stamp, latest.current.stamp)) return;
      const next = { value: msg.v, stamp };
      latest.current = next;
      setHeld(next);
    });
    ch.send({ t: 'q' });
    return () => {
      off();
      throttle.cancel();
      outbound.current = null;
    };
  }, [name, me.id, hz]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const cur = latest.current;
      const value = typeof next === 'function' ? (next as (prev: T) => T)(cur.value) : next;
      const written = { value, stamp: nextStamp(cur.stamp, now(), me.id) };
      latest.current = written;
      setHeld(written);
      outbound.current?.push();
    },
    [me.id],
  );

  const meta = useMemo<EphemeralMeta>(
    () => ({
      updatedBy: held.stamp.at > 0 ? held.stamp.by : null,
      updatedAt: held.stamp.at,
      mine: held.stamp.at > 0 && held.stamp.by === me.id,
    }),
    [held.stamp, me.id],
  );

  return [held.value, set, meta];
}
