import { describe, expect, it, vi } from 'vitest';
import { rng } from '@/core/gamekit';
import {
  ByteReader, ByteWriter, decodeDrawing, DrawingDecodeError, encodeDrawing, fnv1a, fromBase64Url, toBase64Url, tryDecodeDrawing, unzigzag,
  zigzag,
} from './codec';
import { LIMITS } from './constants';
import { defaultAlt, drawingFacts, emptyDrawing, inkUsed, isBlank, normalizeDrawing, simplify } from './drawing';
import { fit, previewOf } from './fit';
import { fixtureDot, fixtureHeavy, fixtureLine, fixtureMinuteDoodle, fixtureOtter, fixtureScribble, fixtureSpiral } from './fixtures';
import { distU, flattenStroke, pointCount, quantise, rdpKeep, settledSamples, strokeDuration, strokeLength } from './geometry';
import type { Drawing, Stroke } from './types';

// Plain computing, no waiting: on a crowded machine it can take longer than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

const FIXTURES: Record<string, Drawing> = {
  dot: fixtureDot(), line: fixtureLine(), spiral: fixtureSpiral(), minute: fixtureMinuteDoodle(), heavy: fixtureHeavy(),
  otter: fixtureOtter(), tallOtter: fixtureOtter(0.8), blank: emptyDrawing(0.8),
};
const stroke = (pts: number[], more: Partial<Stroke> = {}): Stroke => ({ color: 0, width: 1, t: 0, pts, ...more });

function randomDrawing(seed: number): Drawing {
  const r = rng(`canvas-kit-test:${seed}`);
  const strokes: Stroke[] = [];
  for (let k = r.int(0, 12); k > 0; k--) {
    const pts: number[] = [];
    for (let i = r.int(1, 40); i > 0; i--) pts.push(r.int(0, 1023), r.int(0, 1023), r.int(0, 11000));
    const s = stroke(pts, { color: r.int(0, 7), width: r.int(0, 2), t: r.int(0, 90000) });
    if (r.chance(0.2)) s.erase = true;
    strokes.push(s);
  }
  return { v: 1, aspect: seed % 2 ? 0.8 : 1, strokes, ms: r.int(0, 100000) };
}

describe('codec', () => {
  it('round-trips every fixture and 200 random drawings to the normalised drawing', () => {
    for (const d of Object.values(FIXTURES)) expect(decodeDrawing(encodeDrawing(d))).toEqual(normalizeDrawing(d));
    for (let i = 0; i < 200; i++) {
      const d = randomDrawing(i);
      expect(decodeDrawing(encodeDrawing(d))).toEqual(normalizeDrawing(d));
    }
  });
  it('leaves timing out on request and keeps the shape', () => {
    const d = FIXTURES.minute;
    const plain = decodeDrawing(encodeDrawing(d, { timing: false }));
    expect(plain.ms).toBe(0);
    expect(plain.strokes.map((s) => s.pts.filter((_, i) => i % 3 !== 2))).toEqual(d.strokes.map((s) => s.pts.filter((_, i) => i % 3 !== 2)));
    expect(plain.strokes.every((s) => s.t === 0 && strokeDuration(s) === 0)).toBe(true);
    expect(encodeDrawing(d, { timing: false }).length).toBeLessThan(encodeDrawing(d).length);
  });
  it('keeps a busy minute under 12,000 characters', () => {
    expect(encodeDrawing(FIXTURES.minute).length).toBeLessThan(12000);
  });
  it('zigzags and writes varints at the edges', () => {
    for (const n of [0, 1, -1, 63, -64, 64, 1023, -1023]) expect(unzigzag(zigzag(n))).toBe(n);
    const w = new ByteWriter();
    const values = [0, 127, 128, 1023, 16383, 16384, 100000, 2 ** 31];
    values.forEach((v) => w.varint(v));
    const r = new ByteReader(fromBase64Url(w.toString()));
    expect(values.map(() => r.varint())).toEqual(values);
    expect(r.done).toBe(true);
  });
  it('writes url-safe base64 for all three remainders', () => {
    for (const bytes of [[], [255], [255, 254], [255, 254, 253], [0, 0, 62, 63]]) {
      const s = toBase64Url(Uint8Array.from(bytes));
      expect(s).toMatch(/^[A-Za-z0-9_-]*$/);
      expect([...fromBase64Url(s)]).toEqual(bytes);
    }
  });
  it('refuses anything that is not a drawing', () => {
    const raw = (...bytes: number[]): string => toBase64Url(Uint8Array.from(bytes));
    const bad = [
      '', 'not-a-drawing', '***', 'A', raw(2, 0, 0), raw(1, 8, 0), raw(1, 0), raw(1, 0, 1), raw(1, 0, 1, 0, 0),
      raw(1, 0, 1, 0, 1, 255, 127, 0), raw(1, 0, 1, 0, 2, 0, 0, 1, 1), raw(1, 0, 0, 9), raw(1, 0, 255, 255, 3),
      raw(1, 0, 1, 0, 255, 255, 255, 3), raw(1, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255),
    ];
    for (const s of bad) {
      expect(() => decodeDrawing(s), s).toThrow(DrawingDecodeError);
      expect(tryDecodeDrawing(s)).toBeNull();
    }
    const good = encodeDrawing(FIXTURES.otter);
    expect(tryDecodeDrawing(good.slice(0, -4))).toBeNull();
    expect(tryDecodeDrawing(null as unknown as string)).toBeNull();
  });
  it('hashes like FNV-1a', () => {
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });
});

describe('normalizeDrawing', () => {
  it('clamps, rounds, sorts and drops what cannot be drawn, without touching its input', () => {
    const input = {
      v: 1, aspect: 7, ms: 5,
      strokes: [
        stroke([10, 10, 0, 20, 20, 99999], { t: 50, color: 12, width: -1 }),
        stroke([5.4, 2000, 77, -3, 1, 2.6, 9], { t: 10, erase: false }),
        stroke([1, 1, 0], { t: 0, erase: true }),
        stroke([]),
      ],
    } as unknown as Drawing;
    const before = JSON.stringify(input);
    expect(normalizeDrawing(input)).toEqual({
      v: 1, aspect: 1, ms: 10050,
      strokes: [{ color: 0, width: 1, t: 10, pts: [5, 1023, 0, 0, 1, 3] }, { color: 7, width: 0, t: 50, pts: [10, 10, 0, 20, 20, 10000] }],
    });
    expect(JSON.stringify(input)).toBe(before);
  });
  it('throws on another version', () => {
    for (const bad of [null, {}, { v: 2, strokes: [] }, { v: 1 }]) expect(() => normalizeDrawing(bad as unknown as Drawing)).toThrow(TypeError);
  });
});

describe('facts and text', () => {
  it('describes drawings in words', () => {
    expect(defaultAlt(emptyDrawing())).toBe('A blank page.');
    expect(defaultAlt(fixtureDot())).toBe('A doodle: 1 line, in Coral.');
    const two: Drawing = { v: 1, aspect: 1, ms: 42000, strokes: [stroke([0, 0, 0]), stroke([9, 9, 0], { t: 1, color: 1 })] };
    expect(defaultAlt(two, 'Sam')).toBe('A doodle by Sam: 2 lines in 42 seconds, in Ink and Coral.');
    two.strokes.push(stroke([5, 5, 0], { t: 2, color: 3 }), stroke([5, 5, 0], { t: 3, erase: true }));
    expect(defaultAlt({ ...two, ms: 1000 }, ' ')).toBe('A doodle: 3 lines in 1 second, in Ink, Coral and Kelp.');
  });
  it('counts ink without the eraser, 12 for a dot, in true page units', () => {
    const d: Drawing = {
      v: 1, aspect: 0.8, ms: 0,
      strokes: [stroke([100, 100, 0, 100, 180, 5]), stroke([5, 5, 0], { t: 6 }), stroke([0, 0, 0, 900, 0, 5], { t: 7, erase: true })],
    };
    expect(inkUsed(d)).toBeCloseTo(112);
    expect(drawingFacts(d)).toMatchObject({ blank: false, strokes: 3, points: 5, colors: [0] });
    expect(isBlank({ ...d, strokes: d.strokes.slice(2) })).toBe(true);
  });
});

describe('simplify', () => {
  const toLine = (s: Stroke, i: number, thin: Stroke, aspect: number): number => {
    const [px, py] = [s.pts[i * 3], s.pts[i * 3 + 1] / aspect];
    let best = Infinity;
    for (let k = 1; k < pointCount(thin); k++) {
      const [ax, ay, bx, by] = [thin.pts[k * 3 - 3], thin.pts[k * 3 - 2] / aspect, thin.pts[k * 3], thin.pts[k * 3 + 1] / aspect];
      const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
      const t = l2 ? Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2)) : 0;
      best = Math.min(best, Math.hypot(ax + t * (bx - ax) - px, ay + t * (by - ay) - py));
    }
    return best;
  };
  it('stays within epsilon, keeps ends and duration, and settles after one pass', () => {
    for (const d of [FIXTURES.spiral, fixtureScribble(1, 6, 80), fixtureScribble(2, 6, 80, 0.8)]) {
      for (const epsilon of [1.5, 6, 25]) {
        const thin = simplify(d, epsilon);
        expect(simplify(thin, epsilon)).toEqual(thin);
        d.strokes.forEach((s, k) => {
          const t = thin.strokes[k];
          expect(pointCount(t)).toBeLessThanOrEqual(pointCount(s));
          expect(t.pts.slice(0, 2)).toEqual(s.pts.slice(0, 2));
          expect(t.pts.slice(-3, -1)).toEqual(s.pts.slice(-3, -1));
          expect(strokeDuration(t)).toBe(strokeDuration(s));
          let worst = 0;
          for (let i = 0; i < pointCount(s); i++) worst = Math.max(worst, toLine(s, i, t, d.aspect));
          expect(worst).toBeLessThanOrEqual(epsilon + 1e-6);
        });
      }
    }
  });
  it('keeps the corners of a square on the drawn curve, not only on the point list', () => {
    const pts: number[] = [];
    for (const [x0, y0, dx, dy] of [[200, 200, 1, 0], [800, 200, 0, 1], [800, 800, -1, 0], [200, 800, 0, -1]]) {
      for (let k = 0; k < 60; k++) pts.push(x0 + dx * k * 10, y0 + dy * k * 10, pts.length ? 8 : 0);
    }
    const square: Drawing = { v: 1, aspect: 1, ms: 0, strokes: [stroke(pts)] };
    const thin = simplify(square);
    expect(pointCount(thin.strokes[0])).toBeLessThan(15);
    const line = flattenStroke(thin.strokes[0], 1);
    for (const [x, y] of [[800, 200], [800, 800], [200, 800]]) {
      let near = Infinity;
      for (let i = 0; i < line.length; i += 3) near = Math.min(near, Math.hypot(line[i] - x, line[i + 1] - y));
      expect(near).toBeLessThan(4);
    }
    expect(simplify(thin)).toEqual(thin);
  });
  it('copes with degenerate strokes', () => {
    const same = stroke([5, 5, 0, 5, 5, 10, 5, 5, 10]);
    expect(rdpKeep(same.pts, 1, 1)).toEqual([0, 2]);
    expect(simplify({ v: 1, aspect: 1, ms: 0, strokes: [same] }).strokes[0].pts).toEqual([5, 5, 0, 5, 5, 20]);
    expect(rdpKeep([1, 1, 0], 1, 1)).toEqual([0]);
  });
});

describe('geometry', () => {
  it('quantises the page corners and clamps outside', () => {
    expect(quantise(0, 0, 300, 375)).toEqual([0, 0]);
    expect(quantise(300, 375, 300, 375)).toEqual([1023, 1023]);
    expect(quantise(-5, 999, 300, 375)).toEqual([0, 1023]);
    expect(distU(0, 0, 0, 80, 0.8)).toBeCloseTo(100);
  });
  it('flattens in steps of at most 6 u with times that never go back, from end to end', () => {
    for (const d of Object.values(FIXTURES)) {
      for (const s of d.strokes) {
        const line = flattenStroke(s, d.aspect);
        const n = line.length;
        expect(line.slice(0, 3)).toEqual([s.pts[0], s.pts[1], 0]);
        expect(line[n - 3]).toBeCloseTo(s.pts[s.pts.length - 3]);
        expect(line[n - 1]).toBeCloseTo(strokeDuration(s));
        let longest = 0;
        let forward = true;
        for (let i = 3; i < n; i += 3) {
          longest = Math.max(longest, distU(line[i - 3], line[i - 2], line[i], line[i + 1], d.aspect));
          forward &&= line[i + 2] >= line[i - 1] - 1e-9;
        }
        expect(longest).toBeLessThanOrEqual(6.0001);
        expect(forward).toBe(true);
      }
    }
  });
  it('knows which samples stay put when a point is added', () => {
    const full = FIXTURES.spiral.strokes[0];
    for (const n of [1, 2, 3, 4, 50, 200]) {
      const part = { ...full, pts: full.pts.slice(0, n * 3) };
      const next = { ...full, pts: full.pts.slice(0, n * 3 + 3) };
      const line = flattenStroke(part, 1);
      const settled = settledSamples(part, 1, line);
      expect(settled).toBeGreaterThan(0);
      expect(flattenStroke(next, 1).slice(0, settled * 3)).toEqual(line.slice(0, settled * 3));
    }
  });
  it('measures length', () => expect(strokeLength(stroke([0, 0, 0, 30, 40, 5, 30, 40, 5]), 1)).toBe(50));
});

describe('fit and previewOf', () => {
  it.each(Object.entries(FIXTURES))('previews %s in 2 KB, or in less when asked', (_name, d) => {
    for (const max of [2048, 256]) {
      const s = previewOf(d, max);
      expect(s.length).toBeLessThanOrEqual(max);
      expect(decodeDrawing(s).aspect).toBe(d.aspect);
      expect(isBlank(decodeDrawing(s))).toBe(isBlank(d));
    }
  });
  it('never turns a drawing into a blank page, however hard it is thinned', () => {
    const wave = (k: number, erase: boolean): Stroke => {
      const pts: number[] = [];
      for (let i = 0; i < 40; i++) pts.push(20 + i * 25, 100 + ((k * 37) % 800) + (i % 2) * 90, i === 0 ? 0 : 16);
      return erase ? { color: 0, width: 1, erase, t: k * 700, pts } : { color: k % 8, width: 1, t: k * 700, pts };
    };
    const page = (inks: number, rubs: number): Drawing => normalizeDrawing({
      v: 1, aspect: 1, ms: 0, strokes: Array.from({ length: inks + rubs }, (_, k) => wave(k, k >= inks)),
    });
    for (const [d, max] of [[page(20, 100), 900], [page(20, 200), 2048]] as const) {
      const got = decodeDrawing(previewOf(d, max));
      const inks = got.strokes.filter((s) => !s.erase).length;
      expect(inks).toBeGreaterThanOrEqual(1);
      expect(got.strokes.length - inks).toBeLessThanOrEqual(inks * 12); // the erasing went with the ink
      expect(got.strokes.length).toBeGreaterThanOrEqual(5);
    }
    const zigzag: number[] = [];
    for (let i = 0; i < 1000; i++) zigzag.push((i * 389) % 1024, (i * 701) % 1024, i === 0 ? 0 : 10);
    const dense: Drawing = { v: 1, aspect: 1, ms: 9990, strokes: [stroke(zigzag)] };
    for (const timing of [true, false]) {
      const thin = fit(dense, 2048, timing);
      expect(thin.encoded.length).toBeLessThanOrEqual(2048);
      expect(thin.encoded.length).toBeGreaterThan(1600); // no more is given up than it takes
      const [line] = thin.drawing.strokes;
      expect([...line.pts.slice(0, 2), ...line.pts.slice(-3, -1)]).toEqual([...zigzag.slice(0, 2), ...zigzag.slice(-3, -1)]);
      expect(strokeDuration(line)).toBe(9990);
    }
  });
  it('refuses a preview size too small for any drawing', () => {
    expect(() => previewOf(FIXTURES.dot, 100)).toThrow(RangeError);
  });
  it('leaves a drawing alone when it fits, thins it when it does not, drops the shortest lines last', () => {
    expect(fit(FIXTURES.minute, 29500, true)).toMatchObject({ epsilon: 1.5, dropped: 0, drawing: FIXTURES.minute });
    const thinned = fit(FIXTURES.minute, 6000, true);
    expect(thinned.encoded.length).toBeLessThanOrEqual(6000);
    expect(thinned.epsilon).toBeGreaterThan(1.5);
    expect(thinned.dropped).toBe(0);
    const cut = fit(FIXTURES.heavy, 2048, false);
    expect(cut.epsilon).toBe(35);
    expect(cut.dropped).toBeGreaterThan(0);
    expect(decodeDrawing(cut.encoded).strokes.length).toBeGreaterThan(20);
  });
  it('saves the heaviest page within the storage limit', () => {
    expect(fit(FIXTURES.heavy, LIMITS.SAVE_MAX_CHARS, true)).toMatchObject({ dropped: 0 });
  });
});
