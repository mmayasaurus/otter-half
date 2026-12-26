// A small value both phones share while they are online together — a cursor, a hovered card, "who is drawing".
// Last write wins. Nothing is stored: when both leave, it is gone.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { channel, now, useConnection, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { NEVER, isNewer, nextStamp, readStamp, type LwwStamp, type LwwValue } from './ephemeralLogic';
import { createLatestThrottle } from './rateLimit';

// `b` names the writer when it is not the sender (a value handed back to a phone that lost it).
type EphWire<T> = { t: 'v'; v: T; a: number; b?: string } | { t: 'q' };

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
 * A phone that joins late, reloads or reconnects gets the current value from the other one. Writes are throttled (latest wins), best-effort and
 * must stay small (well under 1 KB). `name` is a channel name: prefix it with your feature id.
 */
export function useEphemeralState<T extends Json>(
  name: string,
  initial: T,
  opts: EphemeralOptions = {},
): [T, (next: T | ((prev: T) => T)) => void, EphemeralMeta] {
  const me = useMe();
  const { online } = useConnection();
  const hz = Math.min(30, Math.max(1, opts.hz ?? 15));
  const [held, setHeld] = useState<LwwValue<T>>(() => ({ value: initial, stamp: NEVER }));
  const latest = useRef(held);
  latest.current = held;
  const outbound = useRef<{ push(): void; cancel(): void } | null>(null);
  const start = useRef({ name, initial });

  useEffect(() => {
    if (start.current.name !== name) {
      // Another channel is another value.
      start.current = { name, initial };
      latest.current = { value: initial, stamp: NEVER };
      setHeld(latest.current);
    }
    if (!online) return undefined;
    const ch = channel<EphWire<T>>(name);
    const broadcast = (): void => {
      const { value, stamp } = latest.current;
      if (stamp.at <= 0) return;
      ch.send({ t: 'v', v: value, a: stamp.at, ...(stamp.by === me.id ? {} : { b: stamp.by }) });
    };
    const throttle = createLatestThrottle(1000 / hz, broadcast);
    outbound.current = throttle;
    const off = ch.on((msg, from) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'q') {
        // They just joined, reloaded or reconnected: hand over what I hold, whoever wrote it.
        throttle.push();
        return;
      }
      if (msg.t !== 'v') return;
      const stamp: LwwStamp | null = readStamp(msg.a, msg.b ?? from);
      if (!stamp || !isNewer(stamp, latest.current.stamp)) return;
      const next = { value: msg.v, stamp };
      latest.current = next;
      setHeld(next);
    });
    ch.send({ t: 'q' });
    if (latest.current.stamp.at > 0) throttle.push(); // back online: they may have missed my last write
    return () => {
      off();
      throttle.cancel();
      outbound.current = null;
    };
    // `initial` counts only when the name changes; callers usually pass a fresh literal every render.
  }, [name, me.id, hz, online]);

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
