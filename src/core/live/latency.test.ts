import { describe, expect, it } from 'vitest';
import { createLatencyEstimator } from './latency';

describe('createLatencyEstimator', () => {
  it('is empty before the first sample', () => {
    const est = createLatencyEstimator();
    expect(est.rtt()).toBeNull();
    expect(est.oneWay()).toBeNull();
    expect(est.jitter()).toBeNull();
    expect(est.quality()).toBeNull();
  });

  it('starts at the first sample and reports half of it one-way', () => {
    const est = createLatencyEstimator();
    est.sample(80);
    expect(est.rtt()).toBe(80);
    expect(est.oneWay()).toBe(40);
    expect(est.quality()).toBe('good');
  });

  it('smooths towards new samples and converges', () => {
    const est = createLatencyEstimator();
    est.sample(40);
    est.sample(200);
    expect(est.rtt()).toBe(60); // 40 + (200 - 40) / 8
    for (let i = 0; i < 80; i++) est.sample(200);
    expect(est.rtt()).toBeGreaterThan(195);
    expect(est.quality()).toBe('ok');
    expect(est.jitter()).toBeLessThan(10);
  });

  it('clamps a wild outlier so one late answer cannot poison the estimate', () => {
    const est = createLatencyEstimator();
    est.sample(50);
    est.sample(30_000);
    expect(est.rtt()).toBeLessThan(100);
    est.sample(Number.NaN);
    est.sample(-5);
    expect(est.rtt()).toBeGreaterThanOrEqual(0);
  });

  it('grades the link and resets', () => {
    const est = createLatencyEstimator();
    est.sample(500);
    expect(est.quality()).toBe('poor');
    est.reset();
    expect(est.rtt()).toBeNull();
  });
});
