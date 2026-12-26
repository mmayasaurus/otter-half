import { describe, expect, it } from 'vitest';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { AIM_MAX, CELLS, KIND } from './constants';
import { aimFromPoint, degreesOf, dialAim, spotOf, tracePreview } from './aim';
import { startWall } from './rows';
import { createLaunch, dirOf, type WallCells } from './sim';

const LEVELS: ComfortLevel[] = ['calm', 'rolling', 'choppy'];
const empty = (): WallCells => ({ kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) });

describe('from finger to aim', () => {
  it('follows the finger exactly', () => {
    expect(aimFromPoint(80, 60)).toBe(500);
    expect(dirOf(500)).toEqual([0.8, -0.6]);
    expect(aimFromPoint(0, 200)).toBe(0);
    expect(aimFromPoint(-80, 60)).toBe(-500);
  });
  it('stops at 80 degrees', () => {
    expect(aimFromPoint(300, 9)).toBe(AIM_MAX);
    expect(aimFromPoint(-300, 9)).toBe(-AIM_MAX);
  });
  it('holds fire below the line and close to home', () => {
    expect([aimFromPoint(100, 8), aimFromPoint(100, -40), aimFromPoint(10, 20)]).toEqual([null, null, null]);
    expect(aimFromPoint(0, 28)).toBe(0);
  });
  it('the dial turns with sideways movement', () => {
    expect([dialAim(0, 10), dialAim(100, -30), dialAim(800, 50), dialAim(-800, -50)]).toEqual([40, -20, AIM_MAX, -AIM_MAX]);
  });
});

describe('the dotted line', () => {
  it('has the length of each comfort level on an empty field', () => {
    // From x 168 at (0.8, -0.6): the right edge after 201.25 units, then the ceiling, then the left edge.
    const [calm, rolling, choppy] = LEVELS.map((level) => tracePreview(empty(), 168, 500, level));
    expect(choppy).toMatchObject({ rings: [] });
    expect(choppy!.length).toBeCloseTo(160, 9);
    expect(rolling!.rings).toHaveLength(2);
    expect(rolling!.length).toBeCloseTo(201.25 + 96, 6);
    expect(calm!.rings).toHaveLength(4);
    expect(calm!.length).toBeGreaterThan(rolling!.length);
  });
  it('stops choppy at the first bounce when that comes sooner', () => {
    const wall = empty();
    wall.kinds[45] = KIND.clam; // column 3, row 6: its lower face is at y 336
    wall.hits[45] = 5;
    const line = tracePreview(wall, 168, 0, 'choppy');
    expect(line.length).toBeCloseTo(425 - 343, 9);
    expect(line.rings).toEqual([168, 343]);
  });
  it('bounces first exactly where the first pearl does, also through a current', () => {
    const currents = empty();
    currents.kinds.fill(KIND.right, 28, 35);
    for (const wall of [empty(), startWall(1, 'standard'), startWall(8, 'choppy'), currents]) {
      for (let aim = -AIM_MAX; aim <= AIM_MAX; aim += 59) {
        const sim = createLaunch(wall, 200, aim, 6);
        let first: [number, number] | null = null;
        while (!first && !sim.done()) sim.step((e) => { if (!first && (e.t === 'edge' || e.t === 'hit')) first = [e.x, e.y]; });
        for (const level of LEVELS) {
          const { rings, length } = tracePreview(wall, 200, aim, level);
          if (rings.length > 0) expect(rings.slice(0, 2)).toEqual(first);
          else expect(length).toBeGreaterThanOrEqual(160 - 1e-9); // only the short line may end before a bounce
        }
      }
    }
  });
  it('drops a dot every 12 units', () => {
    const { dots, length } = tracePreview(empty(), 168, 0, 'rolling');
    expect(dots.length / 2).toBe(Math.floor(length / 12));
    expect(dots.slice(0, 4)).toEqual([168, 413, 168, 401]);
  });
});

it('names the place where the partner stands', () => {
  expect([12, 83, 84, 143, 144, 192, 193, 252, 253, 324].map(spotOf)).toEqual([
    'left-bank', 'left-bank', 'left', 'left', 'centre', 'centre', 'right', 'right', 'right-bank', 'right-bank',
  ]);
});

it('reads an aim in degrees', () => {
  expect([0, 839, -839, 500, 577].map(degreesOf)).toEqual([0, 80, -80, 53, 60]);
});
