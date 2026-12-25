// A standalone latency meter for screens that talk to the partner without a live session.
import { useEffect, useState } from 'react';
import { channel, usePresence } from '@/core/sdk';
import { createLatencyEstimator } from './latency';

type PingWire = { t: 'pi'; c: number } | { t: 'po'; c: number };

export interface LatencyReading {
  /** Estimated one-way latency to the partner in ms; null until measured (or while they are away). */
  ms: number | null;
  /** Smoothed round trip in ms. */
  rttMs: number | null;
  quality: 'good' | 'ok' | 'poor' | null;
}

const NONE: LatencyReading = { ms: null, rttMs: null, quality: null };

/**
 * Measure the round trip to the partner over channel `name` (prefix it with your feature id) every
 * `intervalMs` (default 5000) while both are online. Inside a live session use `live.latencyMs` instead.
 */
export function useLatency(name: string, intervalMs = 5000): LatencyReading {
  const partnerOnline = usePresence().online;
  const [reading, setReading] = useState<LatencyReading>(NONE);
  useEffect(() => {
    const ch = channel<PingWire>(name);
    const est = createLatencyEstimator();
    const off = ch.on((msg) => {
      if (!msg || typeof msg !== 'object' || typeof msg.c !== 'number') return;
      if (msg.t === 'pi') ch.send({ t: 'po', c: msg.c });
      else if (msg.t === 'po') {
        est.sample(performance.now() - msg.c);
        setReading({ ms: est.oneWay(), rttMs: est.rtt(), quality: est.quality() });
      }
    });
    if (!partnerOnline) {
      setReading(NONE);
      return off;
    }
    const ping = (): void => ch.send({ t: 'pi', c: performance.now() });
    ping();
    const id = setInterval(ping, Math.max(1000, intervalMs));
    return () => {
      off();
      clearInterval(id);
    };
  }, [name, intervalMs, partnerOnline]);
  return reading;
}
