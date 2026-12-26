import { describe, expect, it } from 'vitest';
import { fork, nextInt } from '@/kits/table-core-kit';
import { FLEET, boatAt, cellsOf, fits, fleetCode, fleetProblem, moveBoat, randomFleet, slideTo, suggestedFleet, turnBoat } from './fleet';
import type { Fleet } from './fleet';

/** Ketch a8–d8, sloops a7–c7 and a6–c6, skiffs a5–b5 and a4–b4: every boat against the left edge. */
const tidy = (): Fleet => [0, 8, 16, 24, 32].map((at) => ({ at, dir: 0 as const }));

function drawing(seed: string, label: string): (max: number) => number {
  let cur = fork({ seed, n: 0 }, label);
  return (max) => {
    const [value, next] = nextInt(cur, max);
    cur = next;
    return value;
  };
}

describe('moorings', () => {
  it('knows which cells a boat covers', () => {
    expect(cellsOf(10, 0, 3)).toEqual([10, 11, 12]);
    expect(cellsOf(10, 1, 3)).toEqual([10, 18, 26]);
  });

  it('keeps boats on the chart at every edge', () => {
    for (const len of [2, 3, 4]) {
      for (let line = 0; line < 8; line++) {
        for (let along = 0; along < 8; along++) {
          expect(fits(line * 8 + along, 0, len)).toBe(along + len <= 8);
          expect(fits(along * 8 + line, 1, len)).toBe(along + len <= 8);
        }
      }
    }
    for (const at of [-1, 64, 1.5, Number.NaN]) expect(fits(at, 0, 2)).toBe(false);
    expect(fits(0, 2, 2)).toBe(false);
  });

  it('explains what is wrong with a fleet', () => {
    expect(fleetProblem(tidy())).toBeNull();
    expect(fleetProblem(tidy().slice(1))).toBe('All five boats need a mooring.');
    expect(fleetProblem(null)).toBe('All five boats need a mooring.');
    expect(fleetProblem([{ at: 5, dir: 0 }, ...tidy().slice(1)])).toBe('That boat is hanging off the chart.');
    expect(fleetProblem([null, ...tidy().slice(1)])).toBe('That boat is hanging off the chart.');
    expect(fleetProblem([{ at: 8, dir: 0 }, ...tidy().slice(1)])).toBe("Two boats can't share a mooring.");
  });

  it('finds the boat on a cell', () => {
    expect(boatAt(tidy(), 10)).toBe(1);
    expect(boatAt(tidy(), 63)).toBe(-1);
  });
});

describe('moving a boat', () => {
  it('puts the bow on the cell and slides back until it fits', () => {
    expect(moveBoat(tidy(), 0, 59)).toMatchObject({ 0: { at: 59, dir: 0 } });
    expect(moveBoat(tidy(), 0, 63)).toMatchObject({ 0: { at: 60, dir: 0 } });
    const down: Fleet = [{ at: 7, dir: 1 }, ...tidy().slice(1)];
    expect(moveBoat(down, 0, 63)).toMatchObject({ 0: { at: 39, dir: 1 } });
  });

  it('holds the boat by the cell that was grabbed', () => {
    expect(slideTo({ at: 0, dir: 0 }, 4, 60, 2)).toEqual({ at: 58, dir: 0 });
    expect(slideTo({ at: 0, dir: 0 }, 4, 56, 3)).toEqual({ at: 56, dir: 0 });
    expect(slideTo({ at: 0, dir: 1 }, 4, 36, 1)).toEqual({ at: 28, dir: 1 });
  });

  it('names the boat in the way and leaves the fleet alone', () => {
    const fleet = tidy();
    const before = structuredClone(fleet);
    expect(moveBoat(fleet, 4, 9)).toBe(1);
    expect(moveBoat(fleet, 4, 33)).toMatchObject({ 4: { at: 33, dir: 0 } }); // over its own old mooring is fine
    expect(fleet).toEqual(before);
  });
});

describe('turning a boat', () => {
  const alone = (at: number, dir: 0 | 1): Fleet => [{ at, dir }, { at: 27, dir: 0 }, { at: 43, dir: 0 }, { at: 35, dir: 0 }, { at: 51, dir: 0 }];

  it('turns around the bow and slides back at the edges', () => {
    expect(turnBoat(alone(0, 0), 0)![0]).toEqual({ at: 0, dir: 1 });
    expect(turnBoat(alone(56, 0), 0)![0]).toEqual({ at: 32, dir: 1 }); // bottom edge
    expect(turnBoat(alone(7, 1), 0)![0]).toEqual({ at: 4, dir: 0 }); // right edge
    expect(turnBoat(alone(0, 1), 0)![0]).toEqual({ at: 0, dir: 0 }); // top left corner, back along the row
  });

  it('gives up when it is boxed in', () => {
    // a skiff on a8–b8 can only go down from a8, and a7 is taken
    const fleet: Fleet = [{ at: 8, dir: 0 }, { at: 16, dir: 0 }, { at: 24, dir: 0 }, { at: 0, dir: 0 }, { at: 40, dir: 0 }];
    expect(turnBoat(fleet, 3)).toBeNull();
  });

  it('never breaks a valid fleet, whatever is tapped', () => {
    const draw = drawing('taps', 'any');
    let fleet = randomFleet(draw);
    for (let i = 0; i < 4000; i++) {
      const boat = draw(FLEET.length);
      const next = draw(3) === 0 ? turnBoat(fleet, boat) : moveBoat(fleet, boat, draw(64), draw(FLEET[boat]!));
      if (next && typeof next !== 'number') fleet = next;
      expect(fleetProblem(fleet)).toBeNull();
    }
  });
});

describe('random fleets', () => {
  it('are always valid', () => {
    const draw = drawing('valid', 'fleets');
    for (let i = 0; i < 2000; i++) expect(fleetProblem(randomFleet(draw))).toBeNull();
    expect(fleetProblem(suggestedFleet())).toBeNull();
  });

  it('match the golden vectors', () => {
    const codes = [0, 1, 2].map((i) => `p${fleetCode(randomFleet(drawing('otter', `fleet-0-${i}`)))}`);
    expect(codes).toEqual(['p0b250z1102', 'p0m2n043e03', 'p0y1d1p1f2v']);
  });
});
