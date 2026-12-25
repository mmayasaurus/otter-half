import { describe, expect, it } from 'vitest';
import type { BreathPatternId, PaceOpts } from '../types';
import { breathClock, cycleMs, effectivePhases, planBreath } from './clock';
import { BREATH_LENGTHS, DEFAULT_PATTERN_ID, PATTERNS, getPattern, lengthsFor, patternsFor } from './patterns';

const PACES: PaceOpts[] = [{}, { gentler: true }, { skipHolds: true }, { gentler: true, skipHolds: true }];
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('PATTERNS', () => {
  it('holds exactly the five patterns, in order, with the spec phases', () => {
    expect(ids(PATTERNS)).toEqual(['even-tide', 'long-ebb', 'four-corners', 'lullaby-count', 'double-sip']);
    const phases = (id: BreathPatternId) => getPattern(id).phases.map((p) => `${p.kind} ${p.seconds}`);
    expect(phases('even-tide')).toEqual(['in 5.5', 'out 5.5']);
    expect(phases('long-ebb')).toEqual(['in 4', 'out 6']);
    expect(phases('four-corners')).toEqual(['in 4', 'hold 4', 'out 4', 'rest 4']);
    expect(phases('lullaby-count')).toEqual(['in 4', 'hold 7', 'out 8']);
    expect(phases('double-sip')).toEqual(['in 2', 'top-up 1', 'out 6']);
  });

  it('has the spec bases, intents and the Lullaby Count cap', () => {
    expect(PATTERNS.map((p) => p.basis)).toEqual(['well-studied', 'promising', 'traditional', 'traditional', 'promising']);
    expect(PATTERNS.map((p) => p.intents)).toEqual([
      ['settle', 'focus'],
      ['settle', 'sleep'],
      ['focus'],
      ['sleep'],
      ['settle', 'lift'],
    ]);
    expect(PATTERNS.map((p) => p.maxCycles)).toEqual([undefined, undefined, undefined, 4, undefined]);
    for (const p of PATTERNS) {
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.blurb.length).toBeGreaterThan(20);
      expect(p.basisNote.length).toBeGreaterThan(20);
    }
  });

  it('orders patterns per intent with Even Tide first where it is listed', () => {
    expect(DEFAULT_PATTERN_ID).toBe('even-tide');
    expect(ids(patternsFor('settle'))).toEqual(['even-tide', 'long-ebb', 'double-sip']);
    expect(ids(patternsFor('focus'))).toEqual(['even-tide', 'four-corners']);
    expect(ids(patternsFor('sleep'))).toEqual(['long-ebb', 'lullaby-count']);
    expect(ids(patternsFor('lift'))).toEqual(['double-sip']);
    for (const intent of ['settle', 'focus', 'sleep', 'lift'] as const) {
      for (const p of patternsFor(intent)) expect(p.intents).toContain(intent);
    }
  });

  it('falls back to the default pattern for an unknown id', () => {
    expect(getPattern('gone' as BreathPatternId).id).toBe('even-tide');
  });

  it('keeps the invariants for every pattern at every pace', () => {
    for (const p of PATTERNS) {
      for (const pace of PACES) {
        const phases = effectivePhases(p, pace);
        expect(phases[0].kind).toBe('in');
        expect(phases.filter((ph) => ph.kind === 'out')).toHaveLength(1);
        phases.forEach((ph, i) => {
          if (ph.kind === 'top-up') expect(phases[i - 1]?.kind).toBe('in');
          expect(ph.seconds).toBeGreaterThan(0);
        });
        // Never faster than ten breaths a minute.
        expect(cycleMs(p, pace)).toBeGreaterThanOrEqual(6000);
      }
    }
  });
});

describe('effectivePhases and cycleMs', () => {
  it('gives the spec cycle lengths at all four paces', () => {
    const table: Record<BreathPatternId, number[]> = {
      'even-tide': [11000, 8250, 11000, 8250],
      'long-ebb': [10000, 7500, 10000, 7500],
      'four-corners': [16000, 12000, 8000, 6000],
      'lullaby-count': [19000, 14250, 12000, 9000],
      'double-sip': [9000, 6750, 9000, 6750],
    };
    for (const p of PATTERNS) expect(PACES.map((pace) => cycleMs(p, pace))).toEqual(table[p.id]);
  });

  it('scales every phase to 0.75 of its length, to the millisecond', () => {
    for (const p of PATTERNS) {
      const normal = effectivePhases(p);
      const gentle = effectivePhases(p, { gentler: true });
      expect(gentle).toHaveLength(normal.length);
      normal.forEach((ph, i) => {
        expect(gentle[i].kind).toBe(ph.kind);
        expect(Math.round(gentle[i].seconds * 1000)).toBe(Math.round(ph.seconds * 750));
      });
    }
  });

  it('skipHolds removes every hold and rest and nothing else', () => {
    for (const p of PATTERNS) {
      const kept = effectivePhases(p, { skipHolds: true });
      expect(kept.some((ph) => ph.kind === 'hold' || ph.kind === 'rest')).toBe(false);
      expect(kept).toEqual(p.phases.filter((ph) => ph.kind !== 'hold' && ph.kind !== 'rest'));
    }
    expect(effectivePhases(getPattern('four-corners'), { skipHolds: true })).toEqual([
      { kind: 'in', seconds: 4 },
      { kind: 'out', seconds: 4 },
    ]);
  });
});

describe('breathClock', () => {
  type Row = [BreathPatternId, PaceOpts, number, string, number, number, number, number];
  const rows: Row[] = [
    ['even-tide', {}, 0, 'in', 0, 0, 0, 0],
    ['even-tide', {}, 2750, 'in', 0, 0.5, 0, 0.5],
    ['even-tide', {}, 5500, 'out', 1, 0, 0, 1],
    ['even-tide', {}, 11000, 'in', 0, 0, 1, 0],
    ['even-tide', { gentler: true }, 4125, 'out', 1, 0, 0, 1],
    ['four-corners', {}, 4000, 'hold', 1, 0, 0, 1],
    ['four-corners', {}, 12000, 'rest', 3, 0, 0, 0],
    ['four-corners', { skipHolds: true }, 4000, 'out', 1, 0, 0, 1],
    ['lullaby-count', {}, 11000, 'out', 2, 0, 0, 1],
    ['double-sip', {}, 2000, 'top-up', 1, 0, 0, 0.8],
    ['double-sip', {}, 3000, 'out', 2, 0, 0, 1],
    ['double-sip', { gentler: true }, 2250, 'out', 2, 0, 0, 1],
  ];

  it.each(rows)('%s %j at %i ms', (id, pace, ms, kind, index, progress, cycle, lungs) => {
    const f = breathClock(getPattern(id), pace)(ms);
    expect(f.phase.kind).toBe(kind);
    expect(f.index).toBe(index);
    expect(f.progress).toBeCloseTo(progress, 6);
    expect(f.cycle).toBe(cycle);
    expect(f.lungs).toBeCloseTo(lungs, 6);
    expect(f.ended).toBe(false);
  });

  it('is nearly full one millisecond before the top of an in-breath', () => {
    const f = breathClock(getPattern('even-tide'))(5499);
    expect(f.phase.kind).toBe('in');
    expect(f.progress).toBeCloseTo(0.9998, 4);
    expect(f.lungs).toBeGreaterThan(0.999);
    expect(f.phaseRemainingMs).toBe(1);
  });

  it('treats negative and broken time as zero', () => {
    const clock = breathClock(getPattern('long-ebb'));
    expect(clock(-5000)).toEqual(clock(0));
    expect(clock(Number.NaN)).toEqual(clock(0));
  });

  it('reports the time left in the phase', () => {
    const clock = breathClock(getPattern('four-corners'));
    expect(clock(0).phaseRemainingMs).toBe(4000);
    expect(clock(5200).phaseRemainingMs).toBe(2800);
    expect(clock(5200).phase.seconds).toBe(4);
  });

  it('ends Lullaby Count exactly at four cycles, at any pace', () => {
    const normal = breathClock(getPattern('lullaby-count'));
    expect(normal(75999).ended).toBe(false);
    expect(normal(75999).cycle).toBe(3);
    const end = normal(76000);
    expect(end).toMatchObject({ index: 2, progress: 1, cycle: 3, lungs: 0, phaseRemainingMs: 0, ended: true });
    expect(end.phase.kind).toBe('out');
    expect(normal(999_999)).toEqual(end);

    const gentle = breathClock(getPattern('lullaby-count'), { gentler: true });
    expect(gentle(56999).ended).toBe(false);
    expect(gentle(57000)).toMatchObject({ index: 2, progress: 1, cycle: 3, lungs: 0, ended: true });
  });

  it('honours opts.cycles over maxCycles and runs forever without a limit', () => {
    const two = breathClock(getPattern('lullaby-count'), { cycles: 2 });
    expect(two(37999).ended).toBe(false);
    expect(two(38000)).toMatchObject({ cycle: 1, ended: true });
    const capped = breathClock(getPattern('even-tide'), { cycles: 5 });
    expect(capped(54999).ended).toBe(false);
    expect(capped(55000).ended).toBe(true);
    const free = breathClock(getPattern('even-tide'));
    expect(free(11000 * 500 + 1).ended).toBe(false);
    expect(free(11000 * 500 + 1).cycle).toBe(500);
  });

  it('keeps lungs continuous: no step above 0.02 at 16 ms sampling over three cycles', () => {
    for (const p of PATTERNS) {
      for (const pace of PACES) {
        const clock = breathClock(p, { ...pace, cycles: undefined });
        const free = p.maxCycles ? breathClock({ ...p, maxCycles: undefined }, pace) : clock;
        const total = cycleMs(p, pace) * 3;
        let prev = free(0).lungs;
        let step = 0;
        let low = prev;
        let high = prev;
        for (let t = 16; t <= total; t += 16) {
          const cur = free(t).lungs;
          step = Math.max(step, Math.abs(cur - prev));
          low = Math.min(low, cur);
          high = Math.max(high, cur);
          prev = cur;
        }
        expect(step).toBeLessThanOrEqual(0.02);
        expect(low).toBeGreaterThanOrEqual(0);
        expect(high).toBeLessThanOrEqual(1);
      }
    }
  });

  it('is empty at each cycle start and full at the end of the in-breath (or of the top-up)', () => {
    for (const p of PATTERNS) {
      for (const pace of PACES) {
        const free = breathClock({ ...p, maxCycles: undefined }, pace);
        const one = cycleMs(p, pace);
        const phases = effectivePhases(p, pace);
        let fullAt = Math.round(phases[0].seconds * 1000);
        if (phases[1]?.kind === 'top-up') fullAt += Math.round(phases[1].seconds * 1000);
        for (let c = 0; c < 3; c++) {
          expect(free(c * one).lungs).toBe(0);
          expect(free(c * one + fullAt).lungs).toBeCloseTo(1, 9);
          expect(free(c * one + fullAt - 1).lungs).toBeGreaterThan(0.999);
        }
      }
    }
  });

  it('lifts Double Sip in two distinct steps', () => {
    const clock = breathClock(getPattern('double-sip'));
    expect(clock(1999).lungs).toBeCloseTo(0.8, 3);
    expect(clock(2500).lungs).toBeCloseTo(0.9, 6);
    // Zero slope at the join: almost no movement either side of the 2 s mark.
    expect(Math.abs(clock(2016).lungs - clock(1984).lungs)).toBeLessThan(0.002);
  });
});

describe('planBreath and lengthsFor', () => {
  const plan = (patternId: BreathPatternId, seconds: number, gentler = false, skipHolds = false) =>
    planBreath({ patternId, seconds, gentler, skipHolds });

  it('returns every row of the spec table', () => {
    const rows: [BreathPatternId, boolean, [number, number][]][] = [
      ['even-tide', false, [[5, 55], [16, 176], [27, 297]]],
      ['long-ebb', false, [[6, 60], [18, 180], [30, 300]]],
      ['four-corners', false, [[4, 64], [11, 176], [19, 304]]],
      ['lullaby-count', false, [[3, 57], [4, 76], [4, 76]]],
      ['double-sip', false, [[7, 63], [20, 180], [33, 297]]],
      ['even-tide', true, [[7, 57.75], [22, 181.5], [36, 297]]],
    ];
    for (const [id, gentler, expected] of rows) {
      BREATH_LENGTHS.forEach((seconds, i) => {
        const got = plan(id, seconds, gentler);
        expect([got.cycles, got.totalMs / 1000]).toEqual(expected[i]);
        expect(got.totalMs).toBe(got.cycles * got.cycleMs);
      });
    }
  });

  it('never plans fewer than one cycle and never more than maxCycles', () => {
    for (const p of PATTERNS) {
      for (const seconds of [0, -10, 1, 5, 59, 600, 86_400]) {
        const got = plan(p.id, seconds);
        expect(got.cycles).toBeGreaterThanOrEqual(1);
        if (p.maxCycles) expect(got.cycles).toBeLessThanOrEqual(p.maxCycles);
      }
    }
    expect(plan('lullaby-count', 86_400, true, true).cycles).toBe(4);
  });

  it('offers 1, 3 and 5 minutes, or the four rounds of Lullaby Count', () => {
    expect(BREATH_LENGTHS).toEqual([60, 180, 300]);
    expect(lengthsFor(getPattern('even-tide'))).toEqual([
      { seconds: 60, label: '1 min' },
      { seconds: 180, label: '3 min' },
      { seconds: 300, label: '5 min' },
    ]);
    expect(lengthsFor(getPattern('lullaby-count'))).toEqual([{ seconds: 76, label: '4 rounds' }]);
    expect(lengthsFor(getPattern('lullaby-count'), { gentler: true })).toEqual([{ seconds: 57, label: '4 rounds' }]);
  });
});
