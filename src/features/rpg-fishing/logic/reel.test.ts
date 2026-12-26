import { describe, expect, it } from 'vitest';
import type { Fight, Pattern } from '../model';
import { createReel, stepReel, type Reel } from './reel';
import { STEP } from './tuning';

const PATTERNS: Pattern[] = ['drifter', 'darter', 'sulker', 'diver'];
const FIGHTS: Fight[] = [1, 2, 3, 4];
const reel = (o: Partial<Parameters<typeof createReel>[0]> = {}): Reel => createReel({ seed: 's', castId: 'c', pattern: 'drifter', fight: 1, ...o });

/** A small random stream for the thumbs only. */
function noise(seed: number): () => number {
  let x = seed * 2654435761 >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
/** Sees the line as it was `delay` ago, aims at the band give or take `aim`, and thinks again every `delay`. */
function thumb(delay: number, aim: number, seed: number): (r: Reel) => boolean {
  const next = noise(seed);
  const lag = Math.round(delay / STEP);
  const seen: [number, number, number][] = [];
  let off = 0;
  let n = 0;
  let held = true;
  return (r) => {
    if (n++ % 40 === 0) off = (next() * 2 - 1) * aim;
    seen.push([r.T, r.v, r.B]);
    const was = seen[seen.length - 1 - lag];
    if (!was) return held;
    // people feel where a moving needle is going
    held = was[0] + was[1] * delay < was[2] + off;
    return held;
  };
}
function play(r: Reel, hold: (r: Reel) => boolean, max = 120): { end: string; t: number } {
  while (r.t < max) {
    const e = stepReel(r, hold(r));
    if (e === 'landed' || e === 'slipped') return { end: e, t: r.t };
  }
  return { end: 'still on', t: r.t };
}
function lossOf(delay: number, aim: number, fight: Fight, runs = 500): number {
  let lost = 0;
  for (let i = 0; i < runs; i++) {
    const r = reel({ castId: `${delay}.${i}`, pattern: PATTERNS[i % 4]!, fight });
    if (play(r, thumb(delay, aim, i + 1)).end !== 'landed') lost++;
  }
  return lost / runs;
}

describe('the band', () => {
  it.each<[Pattern, number, number]>([['drifter', 30, 70], ['darter', 25, 75], ['sulker', 25, 62], ['diver', 28, 70]])('%s stays between %i and %i, and gets about', (pattern, lo, hi) => {
    for (const relaxed of [false, true]) {
      for (let c = 0; c < 20; c++) {
        const r = reel({ castId: `b${c}`, pattern, relaxed });
        let min = 100;
        let max = 0;
        for (let i = 0; i < 60 * 60; i++) {
          stepReel(r, r.T < r.B);
          min = Math.min(min, r.B); max = Math.max(max, r.B);
        }
        expect(min).toBeGreaterThanOrEqual(lo);
        expect(max).toBeLessThanOrEqual(hi);
        expect(max - min).toBeGreaterThan(25);
      }
    }
  });
  it('stands still the first time somebody reels', () => {
    const r = reel({ pattern: 'diver', frozen: 1.5 });
    for (let i = 0; i < 89; i++) stepReel(r, false);
    expect(r.B).toBe(50);
    for (let i = 0; i < 10; i++) stepReel(r, false);
    expect(r.B).toBeLessThan(50);
  });
  it('is the same for the same cast and another for another', () => {
    const path = (castId: string): number[] => { const r = reel({ castId, pattern: 'darter' }); return Array.from({ length: 600 }, () => { stepReel(r, false); return r.B; }); };
    expect(path('x')).toEqual(path('x'));
    expect(path('x')).not.toEqual(path('y'));
  });
});

describe('the line', () => {
  it('too tight: eases off, costs a fifth, and never loses the fish', () => {
    const r = reel();
    r.P = 50; r.T = 100; r.B = 50;
    let eased = 0;
    for (let i = 0; i < 60 * 3 && !eased; i++) if (stepReel(r, true) === 'ease') eased = i;
    expect(eased / 60).toBeCloseTo(2.8, 1);
    expect(r.P).toBeCloseTo(30, 0);
    expect(r.T).toBe(r.B);
  });
  it('too slack for 1.8 seconds after the first second: it slips', () => {
    const r = reel({ pattern: 'drifter' });
    r.T = 0;
    let at = 0;
    while (!at) if (stepReel(r, false) === 'slipped') at = r.t;
    expect(at).toBeCloseTo(2.8, 1);
  });
  it('cannot slip on the arranged first catch', () => {
    const r = reel({ safe: true });
    for (let i = 0; i < 60 * 30; i++) expect(stepReel(r, false)).not.toBe('slipped');
    expect(r.slack).toBe(0);
  });
  it('landing wins a tie', () => {
    const r = reel();
    r.t = 5; r.T = 0; r.slack = 1.799; r.P = 100;
    expect(stepReel(r, false)).toBe('landed');
  });
  it('held down all the way it neither lands nor goes', () => {
    for (const pattern of PATTERNS) for (const fight of FIGHTS) for (let c = 0; c < 12; c++) {
      expect(play(reel({ castId: `h${c}`, pattern, fight }), () => true, 90).end, `${pattern} ${fight}`).toBe('still on');
    }
  });
});

describe('relaxed', () => {
  it('lands everything with no thumb at all, within 32 seconds', () => {
    for (const pattern of PATTERNS) for (const fight of FIGHTS) for (let c = 0; c < 12; c++) for (const hold of [false, true]) {
      const { end, t } = play(reel({ castId: `r${c}`, pattern, fight, relaxed: true }), () => hold, 40);
      expect(end).toBe('landed');
      expect(t).toBeLessThanOrEqual(32.05);
    }
  });
});

describe('three kinds of thumb, 500 fish each and grade', () => {
  it('a steady one loses under 1 percent of any grade', () => {
    for (const fight of FIGHTS) expect(lossOf(0.25, 3, fight), `grade ${fight}`).toBeLessThan(0.01);
  });
  it('an average one loses under 3 percent of easy fish and under 12 of stout ones', () => {
    expect(lossOf(0.35, 10, 1)).toBeLessThan(0.03);
    expect(lossOf(0.35, 10, 2)).toBeLessThan(0.03);
    expect(lossOf(0.35, 10, 4)).toBeLessThan(0.12);
  });
  it('a clumsy one still lands most, and all of them relaxed', () => {
    expect(lossOf(0.5, 18, 1)).toBeLessThan(0.2);
    expect(lossOf(0.5, 18, 4)).toBeLessThan(0.5);
    let total = 0;
    for (let i = 0; i < 200; i++) {
      const { end, t } = play(reel({ castId: `cl${i}`, pattern: PATTERNS[i % 4]!, fight: FIGHTS[(i >> 2) % 4]!, relaxed: true }), thumb(0.5, 18, i + 1));
      expect(end).toBe('landed');
      total += t;
    }
    expect(total / 200).toBeLessThan(14);
  });
  it('takes a sensible time', () => {
    const times = Array.from({ length: 200 }, (_, i) => play(reel({ castId: `t${i}`, pattern: PATTERNS[i % 4]!, fight: FIGHTS[(i >> 2) % 4]! }), thumb(0.25, 3, i + 1)).t);
    expect(Math.min(...times)).toBeGreaterThan(4.4);
    expect(Math.max(...times)).toBeLessThan(25);
  });
});
