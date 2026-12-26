import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { AIM_MAX, CELLS, FIELD_H, FIELD_W, KIND, MAX_STEPS, MIN_DY, PEARL_R } from './constants';
import { startWall } from './rows';
import { contact, createLaunch, dirOf, runLaunch, type SimEvent, type WallCells } from './sim';

const field = (cells: Record<number, [kind: number, hits?: number]> = {}): WallCells => {
  const wall = { kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) };
  for (const [i, [kind, hits = 0]] of Object.entries(cells)) {
    wall.kinds[Number(i)] = kind;
    wall.hits[Number(i)] = hits;
  }
  return wall;
};
const clamAt = (...cells: number[]): Uint8Array => field(Object.fromEntries(cells.map((i) => [i, [KIND.clam, 9]]))).kinds;

/** A messy mid-game wall for the random tests. */
function randomWall(seed: number): WallCells {
  const r = rng(seed);
  const wall = field();
  for (let i = 0; i < 56; i++) {
    const roll = r.int(1, 100);
    if (roll <= 45) { wall.kinds[i] = KIND.clam; wall.hits[i] = r.int(1, 60); }
    else if (roll <= 55) wall.kinds[i] = KIND.bubble;
    else if (roll <= 62) wall.kinds[i] = r.chance(0.5) ? KIND.left : KIND.right;
  }
  return wall;
}

describe('contact: the reference table', () => {
  const one = clamAt(31);
  it.each([
    [[168, 250, 0, -1, 10], 3, 31, 0, 1],
    [[130, 216, 0.8, -0.6, 20], 8.75, 31, -1, 0],
    [[140, 247, 0.8, -0.6, 20], 1.174247, 31, -0.437229, 0.89935],
    [[130, 250, 0, -1, 10], 10, -2, 0, 0],
  ])('%j', (call, t, cell, nx, ny) => {
    const [x, y, dx, dy, s] = call as [number, number, number, number, number];
    const hit = contact(one, x, y, dx, dy, s);
    expect(hit.cell).toBe(cell);
    expect(hit.t).toBeCloseTo(t, 6);
    expect(hit.nx).toBeCloseTo(nx, 6);
    expect(hit.ny).toBeCloseTo(ny, 6);
  });
  it('a seam between two clams acts as one flat face', () => {
    expect(contact(clamAt(31, 32), 192, 250, 0, -1, 10)).toMatchObject({ t: 3, cell: 31, nx: 0, ny: 1 });
  });
  it('the right edge', () => {
    const hit = contact(field().kinds, 325, 200, 0.8, -0.6, 10);
    expect(hit).toMatchObject({ cell: -1, nx: -1, ny: 0 });
    expect(hit.t).toBeCloseTo(5, 9);
  });
});

describe('contact: faces, corners and zero distance', () => {
  const one = clamAt(31); // x 144–192, y 192–240
  it('answers on all four faces', () => {
    expect(contact(one, 168, 180, 0, 1, 10)).toMatchObject({ t: 5, cell: 31, nx: 0, ny: -1 });
    expect(contact(one, 168, 252, 0, -1, 10)).toMatchObject({ t: 5, cell: 31, nx: 0, ny: 1 });
    expect(contact(one, 132, 216, 1, 0, 10)).toMatchObject({ t: 5, cell: 31, nx: -1, ny: 0 });
    expect(contact(one, 204, 216, -1, 0, 10)).toMatchObject({ t: 5, cell: 31, nx: 1, ny: 0 });
  });
  it('answers on all four corners with an outward unit normal', () => {
    for (const [qx, qy, sx, sy] of [[144, 192, -1, -1], [192, 192, 1, -1], [144, 240, -1, 1], [192, 240, 1, 1]] as const) {
      const d = Math.SQRT1_2;
      const hit = contact(one, qx + sx * 10, qy + sy * 10, -sx * d, -sy * d, 20);
      expect(hit.cell).toBe(31);
      expect(hit.nx).toBeCloseTo(sx * d, 9);
      expect(hit.ny).toBeCloseTo(sy * d, 9);
    }
  });
  it('a pearl already touching a clam bounces at once', () => {
    const hit = contact(one, 168, 247, 0, -1, 10);
    expect([hit.cell, hit.ny]).toEqual([31, 1]);
    expect(hit.t).toBeCloseTo(0, 12);
  });
  it('the row mask changes nothing but the work', () => {
    const wall = randomWall(5);
    let mask = 0;
    wall.kinds.forEach((k, i) => { if (k === KIND.clam) mask |= 1 << Math.floor(i / 7); });
    const r = rng(9);
    for (let n = 0; n < 300; n++) {
      const [dx, dy] = dirOf(r.int(-AIM_MAX, AIM_MAX));
      const at = [r.range(8, 328), r.range(8, 424)] as const;
      const full = { ...contact(wall.kinds, at[0], at[1], dx, dy, 10) };
      expect({ ...contact(wall.kinds, at[0], at[1], dx, dy, 10, mask) }).toEqual(full);
    }
  });
});

describe('whole launches from x 168', () => {
  it.each([
    ['empty, straight up', field(), 0, 1, 84, 0, 168],
    ['empty, 500', field(), 500, 1, 140, 0, 14],
    ['empty, the shallowest aim', field(), 839, 1, 482, 0, 251],
    ['a clam, one pearl', field({ 31: [KIND.clam, 3] }), 0, 1, 36, 1, 168],
    ['a clam that opens', field({ 31: [KIND.clam, 3] }), 0, 4, 96, 3, 168],
    ['a right current', field({ 31: [KIND.right] }), 0, 1, 94, 0, 115],
    ['a left current', field({ 31: [KIND.left] }), 0, 1, 94, 0, 221],
    ['a bubble', field({ 31: [KIND.bubble] }), 0, 3, 92, 0, 168],
  ] as const)('%s', (_name, wall, aim, pearls, steps, hits, nextX) => {
    const sim = runLaunch(wall, 168, aim, pearls);
    expect([sim.steps, sim.hitCount, sim.nextX]).toEqual([steps, hits, nextX]);
  });
  it('opens at zero and lets the next pearl through', () => {
    const events: SimEvent[] = [];
    const sim = createLaunch(field({ 31: [KIND.clam, 3] }), 168, 0, 4);
    while (!sim.done()) sim.step((e) => events.push(e));
    expect(sim.opened).toEqual([31]);
    expect(events.filter((e) => e.t === 'hit').map((e) => e.t === 'hit' && e.left)).toEqual([2, 1, 0]);
    expect(events.filter((e) => e.t === 'edge')).toHaveLength(1); // the fourth pearl reaches the ceiling
  });
  it('collects a bubble once', () => {
    expect(runLaunch(field({ 31: [KIND.bubble] }), 168, 0, 3).bubbles).toBe(1);
  });
  it('a current turns a pearl once per visit', () => {
    const turns: SimEvent[] = [];
    const sim = createLaunch(field({ 31: [KIND.right] }), 168, 0, 1);
    while (!sim.done()) sim.step((e) => { if (e.t === 'turn') turns.push(e); });
    expect(turns).toHaveLength(1);
  });
});

describe('every launch behaves', () => {
  it('500 random walls and aims come home, stay in the field and never fly flat', () => {
    const r = rng('launches');
    for (let n = 0; n < 500; n++) {
      const wall = randomWall(n);
      const sim = createLaunch(wall, r.int(12, 324), r.int(-AIM_MAX, AIM_MAX), r.int(1, 14));
      while (!sim.done()) {
        sim.step();
        for (const p of sim.pearls) {
          if (!p.live) continue;
          expect(p.x >= PEARL_R - 1e-6 && p.x <= FIELD_W - PEARL_R + 1e-6 && p.y >= PEARL_R - 1e-6 && p.y < FIELD_H).toBe(true);
          expect(Math.abs(p.dy)).toBeGreaterThanOrEqual(MIN_DY - 1e-9);
          const cell = Math.floor(p.y / 48) * 7 + Math.floor(p.x / 48);
          const deep = p.x % 48 > 1e-3 && p.x % 48 < 48 - 1e-3 && p.y % 48 > 1e-3 && p.y % 48 < 48 - 1e-3;
          if (deep) expect(sim.kinds[cell]).not.toBe(KIND.clam);
        }
      }
      expect(sim.steps).toBeLessThanOrEqual(MAX_STEPS);
      expect(sim.nextX).toBeGreaterThanOrEqual(12);
      expect(sim.nextX).toBeLessThanOrEqual(324);
    }
  }, 60_000);

  it('headless, watched and sped up give the same result', () => {
    for (let n = 0; n < 40; n++) {
      const wall = randomWall(1000 + n);
      const aim = rng(n).int(-AIM_MAX, AIM_MAX);
      const quiet = runLaunch(wall, 150, aim, 20);
      const watched = createLaunch(wall, 150, aim, 20);
      while (!watched.done()) for (let k = 0; k < (watched.steps > 60 ? 3 : 1); k++) watched.step(() => undefined);
      expect([watched.steps, watched.nextX, watched.hitCount, watched.opened, watched.bubbles])
        .toEqual([quiet.steps, quiet.nextX, quiet.hitCount, quiet.opened, quiet.bubbles]);
      expect(watched.kinds).toEqual(quiet.kinds);
      expect(watched.hits).toEqual(quiet.hits);
    }
  });
  it('leaves the wall it was given alone', () => {
    const wall = startWall(1, 'standard');
    const kinds = Uint8Array.from(wall.kinds);
    runLaunch(wall, 168, 300, 6);
    expect(wall.kinds).toEqual(kinds);
  });
});

it('the rules use no function that may differ between phones', () => {
  const sources = import.meta.glob<string>('./*.ts', { query: '?raw', import: 'default', eager: true });
  const files = Object.entries(sources).filter(([name]) => !name.endsWith('.test.ts'));
  expect(files.length).toBeGreaterThanOrEqual(7);
  for (const [name, source] of files) {
    expect(source, name).not.toMatch(/Math\.(sin|cos|tan|atan2?|asin|acos|pow|hypot|exp|log|random)\b|[\w)] ?\*\* ?[\w(]|Date\.now/);
  }
});
