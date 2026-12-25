// Latency estimate from ping / pong round trips. Pure.

export interface LatencyEstimator {
  /** Feed one measured round trip in milliseconds. Returns the new smoothed round trip. */
  sample(rttMs: number): number;
  /** Smoothed round trip in ms, or null before the first sample. */
  rtt(): number | null;
  /** Estimated one-way latency (half the round trip), or null before the first sample. */
  oneWay(): number | null;
  /** Smoothed deviation of the round trip (how jittery the link is), or null before the first sample. */
  jitter(): number | null;
  /** 'good' < 120 ms round trip, 'ok' < 300 ms, 'poor' otherwise; null before the first sample. */
  quality(): 'good' | 'ok' | 'poor' | null;
  reset(): void;
}

/**
 * Exponentially smoothed round-trip time (the classic TCP estimator: gain 1/8 for the mean, 1/4 for the
 * deviation). Wild outliers (a backgrounded tab answering late) are clamped so one bad sample cannot poison it.
 */
export function createLatencyEstimator(): LatencyEstimator {
  let mean: number | null = null;
  let dev = 0;
  return {
    sample(rttMs) {
      const raw = Number.isFinite(rttMs) ? Math.max(0, rttMs) : 0;
      if (mean === null) {
        mean = raw;
        dev = raw / 2;
        return mean;
      }
      const clamped = Math.min(raw, mean * 4 + 200);
      dev += (Math.abs(clamped - mean) - dev) / 4;
      mean += (clamped - mean) / 8;
      return mean;
    },
    rtt: () => (mean === null ? null : Math.round(mean)),
    oneWay: () => (mean === null ? null : Math.round(mean / 2)),
    jitter: () => (mean === null ? null : Math.round(dev)),
    quality() {
      if (mean === null) return null;
      if (mean < 120) return 'good';
      if (mean < 300) return 'ok';
      return 'poor';
    },
    reset() {
      mean = null;
      dev = 0;
    },
  };
}
