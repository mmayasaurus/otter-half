// Canvas Kit — seeded sample drawings for unit tests, the playground and the README. Not exported from the kit.
import { rng } from '@/core/gamekit';
import { normalizeDrawing } from './drawing';
import type { Drawing, Stroke } from './types';

const round = Math.round;
const cap = (v: number): number => Math.min(1023, Math.max(0, round(v)));

/** Points along a parametric path, sampled every `step` ms. */
function path(
  color: number, width: number, t: number, points: number, step: number, at: (u: number) => [number, number],
): Stroke {
  const pts: number[] = [];
  for (let i = 0; i < points; i++) {
    const [x, y] = at(points === 1 ? 0 : i / (points - 1));
    pts.push(cap(x), cap(y), i === 0 ? 0 : step);
  }
  return { color, width, t, pts };
}

export function fixtureDot(): Drawing {
  return normalizeDrawing({ v: 1, aspect: 1, ms: 0, strokes: [{ color: 1, width: 2, t: 0, pts: [512, 512, 0] }] });
}

export function fixtureLine(): Drawing {
  return normalizeDrawing({ v: 1, aspect: 1, ms: 0, strokes: [{ color: 0, width: 1, t: 0, pts: [100, 200, 0, 900, 800, 240] }] });
}

/** One 400-point stroke. */
export function fixtureSpiral(): Drawing {
  const s = path(4, 1, 0, 400, 12, (u) => {
    const a = u * Math.PI * 9;
    const r = 20 + u * 420;
    return [512 + Math.cos(a) * r, 512 + Math.sin(a) * r];
  });
  return normalizeDrawing({ v: 1, aspect: 1, strokes: [s], ms: 0 });
}

/** Wandering lines: every stroke drifts in a smoothly changing direction and bounces off the edges. */
export function fixtureScribble(seed: string | number, strokes: number, pointsPerStroke: number, aspect: 1 | 0.8 = 1): Drawing {
  const r = rng(`canvas-kit:${seed}`);
  const out: Stroke[] = [];
  let t = 0;
  for (let k = 0; k < strokes; k++) {
    let x = 60 + r.next() * 900;
    let y = 60 + r.next() * 900;
    let a = r.next() * Math.PI * 2;
    let bend = 0;
    const pts: number[] = [];
    let ms = 0;
    for (let i = 0; i < pointsPerStroke; i++) {
      const dt = i === 0 ? 0 : r.int(8, 24);
      pts.push(cap(x), cap(y), dt);
      ms += dt;
      bend = bend * 0.9 + (r.next() - 0.5) * 0.14;
      a += bend;
      const speed = 6 + r.next() * 8;
      if (x + Math.cos(a) * speed < 10 || x + Math.cos(a) * speed > 1013) a = Math.PI - a;
      if (y + Math.sin(a) * speed < 10 || y + Math.sin(a) * speed > 1013) a = -a;
      x += Math.cos(a) * speed;
      y += Math.sin(a) * speed;
    }
    const s: Stroke = { color: r.int(0, 7), width: r.int(0, 2), t, pts };
    if (k > 0 && r.chance(0.12)) s.erase = true;
    out.push(s);
    t += ms + r.int(80, 900);
  }
  return normalizeDrawing({ v: 1, aspect, strokes: out, ms: t });
}

/** 30 strokes, about 35 s of pen-down time over a 60 s clock, three colours, one eraser stroke. */
export function fixtureMinuteDoodle(): Drawing {
  const r = rng('canvas-kit:minute');
  const strokes: Stroke[] = [];
  const colors = [0, 4, 1];
  for (let k = 0; k < 30; k++) {
    const cx = 170 + (k % 6) * 137;
    const cy = 170 + Math.floor(k / 6) * 170;
    const rx = 40 + r.next() * 60;
    const ry = 30 + r.next() * 60;
    const turn = r.next() * Math.PI * 2;
    const loops = 0.6 + r.next() * 1.2;
    const wobble = r.next() * 6;
    const s = path(colors[k % 3], k % 5 === 0 ? 2 : k % 2, k * 2000, 73, 16, (u) => {
      const a = turn + u * loops * Math.PI * 2;
      return [cx + Math.cos(a) * rx + Math.sin(u * 20) * wobble, cy + Math.sin(a) * ry + Math.cos(u * 17) * wobble];
    });
    if (k === 21) s.erase = true;
    strokes.push(s);
  }
  return normalizeDrawing({ v: 1, aspect: 1, strokes, ms: 60000 });
}

/** 300 strokes, 11,000 points: close to the hard cap. */
export function fixtureHeavy(): Drawing {
  const d = fixtureScribble('heavy', 300, 37);
  const extra = 11000 - 300 * 36;
  return { ...d, strokes: d.strokes.map((s, k) => (k < extra ? s : { ...s, pts: s.pts.slice(0, 36 * 3) })) };
}

/** A drawn picture rather than noise: an otter floating on its back under a small sun. For the playground. */
export function fixtureOtter(aspect: 1 | 0.8 = 1): Drawing {
  const strokes: Stroke[] = [];
  let t = 0;
  const add = (color: number, width: number, points: number, at: (u: number) => [number, number]): void => {
    const s = path(color, width, t, points, 16, at);
    strokes.push(s);
    t += (points - 1) * 16 + 260;
  };
  const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => (u: number): [number, number] => {
    const a = (a0 + (a1 - a0) * u) * Math.PI * 2;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  };
  add(2, 1, 36, arc(800, 210, 74, 74, 0, 1.03));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.2;
    add(2, 1, 6, (u) => [800 + Math.cos(a) * (104 + u * 42), 210 + Math.sin(a) * (104 + u * 42)]);
  }
  add(6, 1, 60, arc(330, 470, 128, 116, 0.08, 1.1)); // head
  add(6, 1, 16, arc(238, 384, 32, 30, 0.42, 1.0)); // ears
  add(6, 1, 16, arc(420, 382, 32, 30, 0.5, 1.08));
  add(6, 1, 70, (u) => [448 + u * 430, 520 - Math.sin(u * Math.PI) * 120 + u * 60]); // belly
  add(6, 1, 24, (u) => [876 + Math.sin(u * 3) * 60, 578 - u * 120]); // tail
  add(0, 2, 1, () => [286, 448]); // eyes
  add(0, 2, 1, () => [378, 448]);
  add(0, 1, 14, arc(332, 494, 20, 13, 0, 1.02)); // nose
  add(0, 0, 18, (u) => [296 + u * 72, 528 + Math.sin(u * Math.PI) * 20]); // smile
  add(0, 0, 8, (u) => [276 - u * 90, 500 - u * 16]); // whiskers
  add(0, 0, 8, (u) => [276 - u * 92, 516 + u * 12]);
  add(0, 0, 8, (u) => [388 + u * 70, 500 - u * 18]);
  add(0, 0, 8, (u) => [388 + u * 72, 516 + u * 8]);
  add(1, 1, 44, (u) => { // a heart on the belly
    const a = u * Math.PI * 2;
    return [650 + 3.6 * 16 * Math.sin(a) ** 3, 372 - 3.4 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
  });
  for (let k = 0; k < 3; k++) {
    add(4, k === 0 ? 2 : 1, 60, (u) => [70 + k * 40 + u * (880 - k * 60), 650 + k * 96 + Math.sin(u * Math.PI * (7 - k) + k) * 20]);
  }
  return normalizeDrawing({ v: 1, aspect, strokes, ms: t });
}
