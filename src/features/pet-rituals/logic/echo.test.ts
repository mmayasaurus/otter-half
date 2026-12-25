import { describe, expect, it } from 'vitest';
import { ECHO, keepRule } from '../constants';
import {
  buildBeats, careMinutes, cycleStartMs, echoClock, echoLabel, isKeepable, normaliseBeats, pushEvent, recordingEnd, scaleBeats, sum, validEchoDoc,
} from './echo';
import type { ThumbEvent } from './echo';

/** 'in@0 out@4000' */
const ev = (s: string): ThumbEvent[] => s.split(' ').filter(Boolean).map((p) => ({ k: p.split('@')[0] as 'in' | 'out', at: Number(p.split('@')[1]) }));
function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

describe('buildBeats', () => {
  it.each([
    ['in@0 out@4000 in@10000 out@13000', 18000, [4000, 6000, 3000, 5000]],
    ['in@0 out@4000 in@4300 out@4500 in@10000 out@13000', 18000, [4000, 6000, 3000, 5000]],
    ['in@0 out@3000 in@3200 out@4000 in@9000', 9500, [4000, 5000]],
    ['in@0 out@200 in@1000 out@5000', 11000, [4000, 6000]],
    ['in@0 out@4000 in@10000 out@14000', 15000, [4000, 6000, 4000, 6000]],
    ['', 1000, []],
    ['in@0', 9000, []],
    ['in@0 out@300', 9000, []],
  ])('%s, ended at %i', (events, end, beats) => expect(buildBeats(ev(events), end)).toEqual(beats));

  it('ignores a repeated kind and a leading breath out', () => {
    expect(buildBeats(ev('out@0 in@1000 in@2000 out@5000 out@6000 in@11000'), 12000)).toEqual([4000, 6000]);
    expect(pushEvent([], { k: 'out', at: 1 })).toEqual([]);
    expect(pushEvent(ev('in@5000'), { k: 'out', at: 4000 })).toEqual(ev('in@5000 out@5000'));
  });
});

describe('normaliseBeats', () => {
  it.each([
    [[2000, 2000], [3000, 3000]],
    [[1000, 1200], [3000, 3000]],
    [[12000, 20000], [10000, 14000]],
    [[4010, 5980], [4000, 6000]],
  ])('%j', (raw, out) => expect(normaliseBeats(raw)).toEqual(out));

  it('keeps whole breaths up to three minutes', () => {
    const out = normaliseBeats(Array.from({ length: 19 }, () => [4000, 6000]).flat());
    expect(out).toHaveLength(36);
    expect(sum(out)).toBe(180_000);
  });

  it('never leads faster than ten breaths a minute, stays on the grid, and is settled after one pass', () => {
    const rand = seeded(7);
    for (let n = 0; n < 400; n++) {
      const out = normaliseBeats(Array.from({ length: 2 * (1 + Math.floor(rand() * 20)) }, () => rand() * 16_000));
      for (let i = 0; i < out.length; i += 2) expect(out[i] + out[i + 1]).toBeGreaterThanOrEqual(ECHO.minCycleMs);
      expect(out.every((b) => b % ECHO.roundMs === 0)).toBe(true);
      expect(sum(out)).toBeLessThanOrEqual(ECHO.maxRecordMs);
      expect(normaliseBeats(out)).toEqual(out);
      if (out.length) expect(validEchoDoc({ v: 1, by: 'm', at: 1, beats: out, totalMs: sum(out), cycles: out.length / 2, input: 'hold' })).toBe(true);
    }
  });
});

describe('what is kept', () => {
  it('needs four breaths and 45 seconds', () => {
    const rule = keepRule(false);
    expect(isKeepable([5000, 7000, 5000, 7000, 5000, 7000, 5000, 7000], rule)).toBe(true);
    expect(isKeepable([10000, 14000, 10000, 14000], rule)).toBe(false);
    expect(isKeepable([3000, 3000, 3000, 3000, 3000, 3000, 3000, 3000], rule)).toBe(false);
    expect(isKeepable([3000, 3000, 3000, 3000], keepRule(true))).toBe(true);
  });
  it('labels and minutes', () => {
    expect([89_999, 90_000, 149_999, 150_000].map(echoLabel)).toEqual(['About a minute', 'About two minutes', 'About two minutes', 'About three minutes']);
    expect(careMinutes(29_999)).toEqual({ counted: false, minutes: 0 });
    expect(careMinutes(30_000)).toEqual({ counted: true, minutes: 1 });
    expect(careMinutes(150_000)).toEqual({ counted: true, minutes: 3 });
  });
  it('refuses documents it cannot play', () => {
    const good = { v: 1, by: 'm', at: 1, beats: [3000, 4000], totalMs: 7000, cycles: 1, input: 'tap' };
    expect(validEchoDoc(good)).toBe(true);
    for (const bad of [{ ...good, v: 2 }, { ...good, beats: [3000] }, { ...good, beats: [] }, { ...good, beats: [3000, Number.NaN] }, { ...good, beats: [3000, 99_000] }, { ripples: 1 }, null, 'x'])
      expect(validEchoDoc(bad)).toBe(false);
  });
});

describe('recordingEnd', () => {
  it('waits for the first breath in and runs while the thumb is busy', () => {
    expect(recordingEnd([], 99_999)).toBeNull();
    expect(recordingEnd(ev('in@0 out@4000 in@10000'), 20_000)).toBeNull();
  });
  it('ends after twenty quiet seconds, crediting one usual breath out', () => {
    expect(recordingEnd(ev('in@0 out@4000 in@9000 out@13000'), 32_999)).toBeNull();
    expect(recordingEnd(ev('in@0 out@4000 in@9000 out@13000'), 33_000)).toBe(18_000);
    expect(recordingEnd(ev('in@0 out@4000'), 24_000)).toBe(10_000);
  });
  it('lets the breath in progress finish after three minutes, but not for ever', () => {
    const long = ev('in@0 out@90000 in@176000 out@179000');
    expect(recordingEnd(long, 185_000)).toBeNull();
    expect(recordingEnd([...long, { k: 'in', at: 184_000 }], 184_000)).toBe(184_000);
    expect(recordingEnd(long, 190_000)).toBe(190_000);
  });
});

describe('echoClock', () => {
  const beats = [4000, 6000, 3000, 5000];
  const at = echoClock(beats);
  it.each([
    [0, 'in', 0, 0, 0, 0, false],
    [2000, 'in', 0, 0, 0.5, 0.5, false],
    [4000, 'out', 1, 0, 0, 1, false],
    [7000, 'out', 1, 0, 0.5, 0.5, false],
    [10000, 'in', 2, 1, 0, 0, false],
    [13000, 'out', 3, 1, 0, 1, false],
    [18000, 'out', 3, 1, 1, 0, true],
  ] as const)('%i ms', (ms, kind, index, cycle, progress, lungs, ended) => {
    const f = at(ms);
    expect(f).toMatchObject({ kind, index, cycle, ended });
    expect(f.progress).toBeCloseTo(progress);
    expect(f.lungs).toBeCloseTo(lungs);
  });
  it('holds still before the start and after the end', () => {
    expect(at(-500)).toEqual(at(0));
    expect(at(60_000)).toEqual(at(18_000));
    expect(at(60_000).phaseRemainingMs).toBe(0);
  });
  it('never jumps', () => {
    for (const edge of [4000, 10000, 13000, 18000]) expect(Math.abs(at(edge - 1).lungs - at(edge + 1).lungs)).toBeLessThan(0.01);
  });
  it('knows where a cycle began', () => {
    expect(cycleStartMs(beats, 12_000)).toBe(10_000);
    expect(cycleStartMs(beats, 9999)).toBe(0);
    expect(cycleStartMs(beats, 10_000)).toBe(10_000);
    expect(cycleStartMs(beats, 99_000)).toBe(10_000);
  });
  it('goes gentler without going below the floor', () => {
    expect(scaleBeats([4000, 6000], 0.75)).toEqual([3000, 4500]);
    expect(scaleBeats([3000, 3000], 0.75)).toEqual([3000, 3000]);
  });
});
