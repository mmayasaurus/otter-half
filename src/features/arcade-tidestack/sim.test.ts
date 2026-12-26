import { describe, expect, it } from 'vitest';
import type { Piece } from './pieces';
import { COLS, COMFORT, COMFORT_ORDER, IN, SPRINT_STEPS, chainPoints, riseAmount, riseInterval, type Mode } from './rules';
import {
  createSim, dropSwells, durationOf, hashState, landingY, receiveSwell, removeRows, stepSim, type SimEvent, type SimState,
} from './sim';
import { grid, put, scripted } from './testing';

function start(mode: Mode = 'endless', comfort: 'calm' | 'rolling' | 'choppy' = 'rolling', seed = 1): SimState {
  const s = createSim({ mode, seed, comfort });
  stepSim(s, []);
  return s;
}
/** Replace the falling piece and the stack, then drop. */
function dropOn(s: SimState, rows: string[], piece: Piece, tide = 0): SimEvent[] {
  put(s.cells, rows);
  s.tide = tide;
  s.phase = 'falling';
  s.piece = { ...piece };
  return stepSim(s, [IN.DROP]);
}
const run = (s: SimState, n: number): SimEvent[] => {
  const all: SimEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...stepSim(s, []));
  return all;
};
const find = <T extends SimEvent['t']>(events: SimEvent[], t: T) =>
  events.find((e): e is Extract<SimEvent, { t: T }> => e.t === t);

describe('falling and settling', () => {
  it('spawns on the first step', () => {
    const s = createSim({ mode: 'endless', seed: 1, comfort: 'calm' });
    expect(stepSim(s, [])).toEqual([{ t: 'spawn', kind: s.piece!.kind }]);
    expect(s.queue.length).toBeGreaterThanOrEqual(6);
  });

  it.each(COMFORT_ORDER)('falls and settles at the %s pace', (comfort) => {
    const s = start('sandbox', comfort);
    const { gravity, lockDelay } = COMFORT[comfort];
    const y = s.piece!.y;
    run(s, gravity - 1);
    expect(s.piece!.y).toBe(y);
    run(s, 1);
    expect(s.piece!.y).toBe(y - 1);
    s.piece!.y = landingY(s);
    run(s, lockDelay - 1);
    expect(s.piecesLocked).toBe(0);
    expect(find(run(s, 1), 'lock')).toBeDefined();
    expect(s.piecesLocked).toBe(1);
  });

  it.each(COMFORT_ORDER)('cannot be stalled past its resets on %s', (comfort) => {
    const s = start('sandbox', comfort);
    s.piece = { kind: 'crate', rot: 0, x: 3, y: 0 };
    const { lockDelay, lockResets } = COMFORT[comfort];
    let steps = 0;
    while (s.piecesLocked === 0 && steps < 5000) {
      stepSim(s, [steps % 2 ? IN.LEFT : IN.RIGHT]);
      steps += 1;
    }
    expect(steps).toBeLessThanOrEqual(lockDelay + lockResets + 1);
    expect(steps).toBeGreaterThanOrEqual(lockDelay);
  });

  it('refuses a floor nudge once the resets are gone', () => {
    const s = start('sandbox');
    s.piece = { kind: 'twig', rot: 0, x: 2, y: -1 };
    s.resetsLeft = 0;
    expect(find(stepSim(s, [IN.CW]), 'rotate')).toBeUndefined();
    s.resetsLeft = 1;
    expect(find(stepSim(s, [IN.CW]), 'rotate')).toEqual({ t: 'rotate', nudged: true });
    expect(s.resetsLeft).toBe(0);
  });

  it('pays a point per row for stepping down and dropping, and lands on the outline', () => {
    const s = start();
    const from = s.piece!.y;
    stepSim(s, [IN.DOWN]);
    expect(s.score).toBe(1);
    const y = landingY(s);
    const fell = s.piece!.y - y;
    const lock = find(stepSim(s, [IN.DROP]), 'lock')!;
    expect(s.score).toBe(from - y);
    expect(lock.dropped).toBe(fell);
    expect(Math.min(...lock.cells.map((i) => Math.floor(i / COLS)))).toBe(0);
  });

  it('ignores inputs between pieces', () => {
    const s = start();
    stepSim(s, [IN.DROP]);
    expect(s.phase).toBe('entry');
    const q = [...s.queue];
    stepSim(s, [IN.DROP, IN.POCKET]);
    expect(s.pocket).toBeNull();
    expect(s.queue).toEqual(q);
    run(s, 3);
    expect(s.phase).toBe('falling');
  });
});

describe('the pocket', () => {
  it('keeps a piece, once per piece, and gives it back at the top', () => {
    const s = start();
    const first = s.piece!.kind;
    const next = s.queue[0];
    stepSim(s, [IN.POCKET]);
    expect(s.pocket).toBe(first);
    expect(s.piece!.kind).toBe(next);
    stepSim(s, [IN.POCKET]);
    expect(s.pocket).toBe(first);
    stepSim(s, [IN.DROP]);
    run(s, 4);
    const second = s.piece!.kind;
    stepSim(s, [IN.CW, IN.DOWN, IN.POCKET]);
    expect(s.piece).toMatchObject({ kind: first, rot: 0 });
    expect(s.pocket).toBe(second);
  });

  it('washes over when the swapped piece has no room', () => {
    const s = start();
    s.pocket = 'crate';
    s.piece = { kind: 'pearl', rot: 0, x: 0, y: 15 };
    for (let row = 11; row < 16; row++) for (let col = 2; col < 6; col++) s.cells[row * COLS + col] = 1;
    stepSim(s, [IN.POCKET]);
    expect(s.phase).toBe('over');
    expect(s.overReason).toBe('washed');
  });
});

describe('clears and the tide', () => {
  const pearl: Piece = { kind: 'pearl', rot: 0, x: 7, y: 5 };

  it('scores rows, recedes by one row each, and pays the unused rows', () => {
    const upright: Piece = { kind: 'plank', rot: 1, x: 5, y: 6 };
    const wants = [[1, 100], [2, 300], [3, 600], [4, 1000]] as const;
    for (const [k, points] of wants) {
      const s = start();
      const rows = Array.from({ length: 4 }, (_, i) => (i >= 4 - k ? 'XXXXXXX.' : 'XX.XXXX.'));
      const events = dropOn(s, rows, upright, 6);
      const clear = find(events, 'clear')!;
      expect(clear.rows).toHaveLength(k);
      expect(clear.points).toBe(points + (k === 4 ? 800 : 0));
      expect(s.tide).toBe(6 - k);
      expect(s.phase).toBe('clearing');
      expect(s.chain).toBe(1);
    }
  });

  it('doubles the recede for a pearl row and pays low tide', () => {
    const s = start();
    const events = dropOn(s, ['X.......', 'XXXXXXX.'], pearl, 1);
    expect(find(events, 'clear')).toMatchObject({ pearlRows: 1, lowTide: 150, points: 100 + 200 + 150, cleanRaft: false });
    expect(s.tide).toBe(0);
  });

  it('remembers a pearl cell until its row goes', () => {
    const s = start();
    dropOn(s, ['XXXXXP..'], { kind: 'pearl', rot: 0, x: 6, y: 3 }, 3);
    expect(find(dropOn(s, ['XXXXXPX.'], { kind: 'twig', rot: 1, x: 6, y: 4 }, 3), 'clear')).toMatchObject({ pearlRows: 1 });
  });

  it('pays a clean raft and grows a chain that caps at eleven', () => {
    const s = start();
    expect(find(dropOn(s, ['XXXXXXX.'], pearl, 5), 'clear')).toMatchObject({ cleanRaft: true, points: 100 + 200 + 800 });
    expect(find(dropOn(s, ['X.......', 'XXXXXXX.'], pearl, 5), 'clear')).toMatchObject({ chain: 2, points: 350 });
    expect([1, 2, 3, 11, 12, 40].map(chainPoints)).toEqual([0, 50, 100, 500, 500, 500]);
    dropOn(s, ['X.......'], pearl, 0);
    expect(s.chain).toBe(0);
    expect(s.bestChain).toBe(2);
  });

  it('compacts the rows above a gap', () => {
    const g = grid('X.......', 'XXXXXXXX', '.X......', 'XXXXXXXX');
    removeRows(g, [0, 2]);
    expect(g).toEqual(grid('X.......', '.X......'));
  });

  it('lands a rise only after the top-line check, so it never sinks the piece just placed', () => {
    const s = start();
    s.pendingRises = 1;
    const rows = Array.from({ length: 13 }, () => 'XX......');
    dropOn(s, rows, { kind: 'pearl', rot: 0, x: 0, y: 13 });
    expect(s.phase).toBe('entry');
    expect(s.tide).toBe(1);
    expect(s.pendingRises).toBe(0);
  });

  it('tolerates cells over the rope, but not a piece that settles or cannot spawn there', () => {
    const s = start();
    dropOn(s, Array.from({ length: 13 }, () => 'X.......'), { kind: 'pearl', rot: 0, x: 7, y: 9 }, 4);
    expect(s.phase).toBe('entry');
    dropOn(s, Array.from({ length: 13 }, () => 'X.......'), { kind: 'pearl', rot: 0, x: 0, y: 14 }, 4);
    expect(s.overReason).toBe('washed');

    const t = start();
    t.pendingRises = 3;
    dropOn(t, Array.from({ length: 13 }, () => '..XXXX..'), { kind: 'pearl', rot: 0, x: 0, y: 9 });
    expect(t.phase).toBe('entry');
    run(t, 4);
    expect(t.overReason).toBe('washed');
  });

  it('lets a clear save a piece that settled across the rope', () => {
    const s = start();
    const rows = [...Array.from({ length: 1 }, () => 'XXXXXXX.'), ...Array.from({ length: 9 }, () => 'XXXXX...')];
    // An upright twig fills the gap in row 9 and stands two rows above it: rows 9–11, tide 3 → screen rows 12–14.
    put(s.cells, rows);
    for (let row = 6; row < 9; row++) s.cells[row * COLS + 7] = 1;
    s.tide = 3;
    s.phase = 'falling';
    s.piece = { kind: 'twig', rot: 1, x: 6, y: 12 };
    const events = stepSim(s, [IN.DROP]);
    expect(find(events, 'clear')!.rows).toEqual([9]);
    expect(s.tide).toBe(2);
    expect(s.phase).toBe('clearing');
  });

  it('drops any rise past the highest water', () => {
    const s = start();
    s.pendingRises = 9;
    dropOn(s, ['........'], { kind: 'pearl', rot: 0, x: 0, y: 3 }, 9);
    expect(s.tide).toBe(13);
    expect(s.tideMax).toBe(13);
  });
});

describe('the tide table', () => {
  it('tightens from twenty seconds to eight, then rises in spring tides', () => {
    expect([0, 1, 2, 3, 23, 24, 99].map(riseInterval)).toEqual([1200, 1200, 1140, 1140, 540, 480, 480]);
    expect([0, 24, 35, 36, 47, 48, 60].map(riseAmount)).toEqual([1, 1, 1, 2, 2, 3, 4]);
    const until = (n: number): number => Array.from({ length: n }, (_, i) => riseInterval(i)).reduce((a, b) => a + b, 0);
    expect(until(6)).toBe(6840);
    expect(until(7)).toBeGreaterThan(SPRINT_STEPS);
  });

  it('gives a tidy sprint exactly six rises and ends on step 7200', () => {
    const s = createSim({ mode: 'sprint', seed: 3, comfort: 'calm' });
    const at: number[] = [];
    let before = 0;
    let last: SimEvent[] = [];
    while (s.phase !== 'over') {
      s.cells.fill(0); // a very tidy player
      last = stepSim(s, []);
      if (s.tideRises > before) at.push(s.step);
      before = s.tideRises;
    }
    expect(at).toEqual([1200, 2400, 3540, 4680, 5760, 6840]);
    expect(s.step).toBe(SPRINT_STEPS);
    expect(last.at(-1)).toEqual({ t: 'over', reason: 'time' });
    expect(durationOf(s.step)).toBe(120_000);
    expect(stepSim(s, [IN.DROP])).toEqual([]);
    expect(s.step).toBe(SPRINT_STEPS);
  });

  it('counts a lock on the very last step', () => {
    const s = start('sprint');
    s.step = SPRINT_STEPS - 1;
    dropOn(s, ['XXXXXXX.', 'XXXXXXX.'], { kind: 'pearl', rot: 0, x: 7, y: 2 }, 0);
    expect(s.phase).toBe('over');
    expect(s.piecesLocked).toBe(1);
  });

  it('ends an endless run sooner or later whatever the player does', () => {
    for (const style of ['dropper', 'tidy'] as const) {
      const s = createSim({ mode: 'endless', seed: 11, comfort: 'calm' });
      const play = scripted(style);
      while (s.phase !== 'over' && s.step < 200_000) stepSim(s, play(s));
      expect(s.overReason).toBe('washed');
    }
  });
});

describe('bailing out', () => {
  it('empties a sprint well, takes 500 points, freezes the tide clock and keeps the pocket', () => {
    const s = start('sprint');
    s.score = 1200;
    s.pocket = 'boot';
    s.pendingRises = 1;
    const events = dropOn(s, Array.from({ length: 14 }, () => 'X.......'), { kind: 'pearl', rot: 0, x: 0, y: 14 });
    expect(find(events, 'bail')).toBeDefined();
    expect(s).toMatchObject({ phase: 'bailing', score: 700, tide: 0, pendingRises: 0, chain: 0, bails: 1, pocket: 'boot' });
    expect(s.cells.every((v) => v === 0)).toBe(true);
    const clock = s.tideClock;
    run(s, 179);
    expect(s.phase).toBe('bailing');
    expect(s.tideClock).toBe(clock);
    run(s, 1);
    expect(s.phase).toBe('falling');
    run(s, 1);
    expect(s.tideClock).toBe(clock - 1);
  });

  it('never goes below zero, and costs nothing in the try-out well', () => {
    const s = start('sprint');
    s.score = 20;
    dropOn(s, Array.from({ length: 14 }, () => 'X.......'), { kind: 'pearl', rot: 0, x: 0, y: 14 });
    expect(s.score).toBe(0);
    const t = start('sandbox');
    dropOn(t, Array.from({ length: 14 }, () => 'X.......'), { kind: 'pearl', rot: 0, x: 0, y: 14 });
    expect(t).toMatchObject({ phase: 'bailing', phaseTimer: 60, score: 0 });
  });
});

describe('a duel well', () => {
  const idle: Piece = { kind: 'pearl', rot: 0, x: 0, y: 5 };
  it('gives one whole piece of warning, then lands the swell', () => {
    const s = start('duel');
    receiveSwell(s, 2);
    dropOn(s, ['........'], idle);
    expect(s.tide).toBe(0);
    expect(s.swellQueue).toEqual([{ rows: 2, armed: true }]);
    const events = dropOn(s, ['........'], idle);
    expect(find(events, 'swell-in')).toEqual({ t: 'swell-in', rows: 2 });
    expect(find(events, 'tide')).toEqual({ t: 'tide', from: 0, to: 2, cause: 'swell' });
  });

  it('puts what it sends in the outbox and ignores odd numbers', () => {
    const s = start('duel');
    receiveSwell(s, 0);
    receiveSwell(s, 1.5);
    receiveSwell(s, -3);
    expect(s.swellQueue).toEqual([]);
    const events = dropOn(s, ['XX.XXXX.', 'XXXXXXX.', 'XXXXXXX.', 'XXXXXXX.'], { kind: 'plank', rot: 1, x: 5, y: 6 });
    expect(find(events, 'swell-out')).toEqual({ t: 'swell-out', rows: 2 });
    expect(s.outbox).toBe(2);
  });

  it('forgets every swell once the rival has gone', () => {
    const s = start('duel');
    receiveSwell(s, 3);
    dropOn(s, ['........'], idle);
    s.outbox = 2;
    s.swellCarry = 1;
    dropSwells(s);
    const events = dropOn(s, ['........'], idle);
    expect(find(events, 'swell-in')).toBeUndefined();
    expect(s).toMatchObject({ tide: 0, outbox: 0, swellCarry: 0, swellQueue: [] });
  });
});

describe('the bag tray', () => {
  it('shows what is still to come out of the current bag', () => {
    const s = createSim({ mode: 'sandbox', seed: 5, comfort: 'calm' });
    expect(s.bagLeft).toHaveLength(9);
    const dealt: string[] = [];
    for (let i = 0; i < 28; i++) {
      while (s.phase !== 'falling') stepSim(s, []);
      dealt.push(s.piece!.kind);
      const inBag = i < 9 ? i : i < 18 ? i - 9 : i - 18;
      expect(s.bagLeft).toHaveLength((i < 18 ? 9 : 10) - inBag - 1);
      expect(s.bagLeft).not.toContain(s.piece!.kind);
      s.cells.fill(0);
      stepSim(s, [IN.DROP]);
    }
    expect(dealt.filter((k) => k === 'pearl')).toHaveLength(1);
  });
});

describe('hashing', () => {
  it('is equal for equal runs and different after any difference', () => {
    const a = start('endless', 'calm', 4);
    const b = start('endless', 'calm', 4);
    run(a, 50);
    run(b, 50);
    expect(hashState(a)).toBe(hashState(b));
    stepSim(a, [IN.LEFT]);
    stepSim(b, []);
    expect(hashState(a)).not.toBe(hashState(b));
  });
});
