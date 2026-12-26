import { describe, expect, it } from 'vitest';
import { isIllegalMove, type AiLevel } from '@/core/match/game';
import { matchRng } from '@/core/match/rng';
import { replay, testGame } from '@/core/match/testing';
import {
  HUNT_CELLS, HUNT_SPEC, HuntGame, hiddenLeft, huntBoard, huntCells, huntView, openingCell, pingBlock, pingValue, readRecap, recapPhrase,
  type HuntMove, type HuntState,
} from './hunt';
import { botDip } from './huntBot';
import { floodCells } from './layout';
import { pack2 } from './grid';
import { drawn } from './fixtures';
import { HUNT_TARGET, PATCH_TARGET, RULES_VERSION } from './spec';

const setup = (seed: number, starter: 0 | 1 = 0): HuntState =>
  HuntGame.setup({ players: ['a', 'b'], rng: matchRng('x', 'setup'), config: { seed, starter } });
const move = (s: HuntState, m: HuntMove, seat: 0 | 1): HuntState => HuntGame.move(s, m, seat, { rng: matchRng('x', 0), now: 0 });
const dipAt = (s: HuntState, c: number): HuntState => move(s, { k: 'dip', c }, s.turn);
const covered = (s: HuntState): number[] => [...huntCells(s).keys()].filter((c) => huntCells(s)[c] === 0);
const urchin = (s: HuntState): number => covered(s).find((c) => huntBoard(s).layout[c])!;
const numbered = (s: HuntState): number => covered(s).find((c) => !huntBoard(s).layout[c] && huntBoard(s).counts[c]! > 0)!;
function refused(fn: () => unknown): boolean {
  try {
    fn();
  } catch (e) {
    return isIllegalMove(e);
  }
  return false;
}

describe('setup', () => {
  it('opens one low-tide patch and lets the configured seat start', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = setup(seed * 104_729, (seed % 2) as 0 | 1);
      const { layout, counts } = huntBoard(s);
      const cells = huntCells(s);
      const open = [...cells.keys()].filter((c) => cells[c] === 1);
      expect(open.length).toBeGreaterThanOrEqual(3);
      expect(open.some((c) => layout[c])).toBe(false);
      const start = openingCell(HUNT_SPEC, layout, counts, new Uint8Array(HUNT_CELLS), PATCH_TARGET);
      expect(open).toEqual(floodCells(HUNT_SPEC, counts, new Uint8Array(HUNT_CELLS), start).sort((a, b) => a - b));
      expect(s).toMatchObject({ starter: seed % 2, turn: seed % 2, phase: 'opening', scores: [0, 0], pingUsed: [false, false], passes: 0, rulesVersion: RULES_VERSION });
    }
  });
});

describe('a turn', () => {
  it('a found urchin scores and keeps the turn', () => {
    const s = setup(7);
    const c = urchin(s);
    const n = dipAt(s, c);
    expect(n.scores).toEqual([1, 0]);
    expect(n.turn).toBe(0);
    expect(n.phase).toBe('opening');
    expect(huntCells(n)[c]).toBe(2);
    expect(n.recap).toEqual({ seat: 0, dips: [{ c, hit: true }] });
    const two = dipAt(n, urchin(n));
    expect(two.scores).toEqual([2, 0]);
    expect(two.recap.dips).toHaveLength(2);
    expect(hiddenLeft(two)).toBe(27);
  });
  it('a safe dip passes the turn and brings the second splash exactly once', () => {
    const s = setup(7);
    const c = numbered(s);
    const n = dipAt(s, c);
    expect(n.turn).toBe(1);
    expect(n.phase).toBe('play');
    expect(n.passes).toBe(1);
    expect(n.splash.length).toBeGreaterThan(0);
    const before = huntCells(s);
    before[c] = 1;
    const { layout, counts } = huntBoard(s);
    const start = openingCell(HUNT_SPEC, layout, counts, before, PATCH_TARGET);
    expect(n.splash).toEqual(floodCells(HUNT_SPEC, counts, before, start));
    for (const cell of n.splash) expect(huntCells(n)[cell]).toBe(1);
    const again = dipAt(n, numbered(n));
    expect(again.splash).toEqual(n.splash);
    expect(again.turn).toBe(0);
    expect(covered(again).length).toBe(covered(n).length - 1);
  });
  it('splashes a different patch when the starter already opened the preferred one', () => {
    let checked = 0;
    for (let seed = 1; seed < 200 && checked < 15; seed++) {
      const s = setup(seed * 7);
      const { layout, counts } = huntBoard(s);
      const preferred = openingCell(HUNT_SPEC, layout, counts, huntCells(s), PATCH_TARGET);
      if (preferred < 0 || counts[preferred] !== 0) continue;
      const n = dipAt(s, preferred);
      checked++;
      expect(n.splash).not.toContain(preferred);
      expect(n.splash.length).toBeGreaterThan(0);
      expect(n.splash.some((c) => layout[c] || huntCells(s)[c] !== 0)).toBe(false);
    }
    expect(checked).toBe(15);
  });
  it('keeps the last turn readable until the next hunter dips', () => {
    let s = setup(7);
    s = dipAt(s, urchin(s));
    const c = numbered(s);
    s = dipAt(s, c);
    const n = huntBoard(s).counts[c]!;
    expect(readRecap(s)).toEqual({ found: 1, opened: n });
    expect(recapPhrase(s)).toBe(`found 1, then opened a ${n}`);
    expect(HuntGame.summary!(s)).toBe(`found 1, then opened a ${n}`);
    const pinged = move(s, { k: 'ping' }, 1);
    expect(pinged.recap.seat).toBe(0);
    const next = dipAt(pinged, urchin(pinged));
    expect(next.recap.seat).toBe(1);
    expect(next.recap.dips).toHaveLength(1);
  });
  it('starts a new recap when the same hunter is back after a pass', () => {
    let s = setup(9);
    s = dipAt(s, numbered(s)); // seat 0 passes
    s = dipAt(s, numbered(s)); // seat 1 passes
    s = dipAt(s, urchin(s));
    expect(s.recap).toMatchObject({ seat: 0 });
    expect(s.recap.dips).toHaveLength(1);
  });
});

describe('openingCell', () => {
  it('prefers the region closest to the target, then the lowest index', () => {
    const { spec, layout, counts } = drawn(['...*..', '...*..', '...*..']);
    const none = new Uint8Array(18);
    // Two regions: columns 0-2 (9 cells) and columns 4-5 (6 cells).
    expect(openingCell(spec, layout, counts, none, 9)).toBe(0);
    expect(openingCell(spec, layout, counts, none, 6)).toBe(5);
  });
  it('falls back to the lowest count, and to -1', () => {
    const { spec, layout, counts } = drawn(['**.', '...', '...']);
    const cells = new Uint8Array(9).fill(1);
    cells[2] = 0;
    cells[3] = 0;
    cells[0] = 0;
    cells[1] = 0;
    expect(counts[2]).toBe(1);
    expect(counts[3]).toBe(2);
    expect(openingCell(spec, layout, counts, cells, 12)).toBe(2);
    cells[2] = 1;
    cells[3] = 1;
    expect(openingCell(spec, layout, counts, cells, 12)).toBe(-1);
  });
});

describe('sonar', () => {
  it('is spent once per hunter, on their own turn, without ending it', () => {
    const s = setup(3);
    const p = move(s, { k: 'ping' }, 0);
    expect(p.pingUsed).toEqual([true, false]);
    expect(p.turn).toBe(0);
    expect(refused(() => move(p, { k: 'ping' }, 0))).toBe(true);
    expect(refused(() => move(s, { k: 'ping' }, 1))).toBe(true);
    const passed = dipAt(p, numbered(p));
    expect(move(passed, { k: 'ping' }, 1).pingUsed).toEqual([true, true]);
  });
  it('counts the clipped 3×3 block', () => {
    const { spec, layout } = drawn(['**..', '*...', '...*']);
    expect(pingValue(spec, layout, 0)).toBe(3); // corner, itself included
    expect(pingValue(spec, layout, 1)).toBe(3); // edge
    expect(pingValue(spec, layout, 5)).toBe(3); // middle
    expect(pingValue(spec, layout, 11)).toBe(1);
    expect(pingValue(spec, layout, 3)).toBe(0);
    expect(pingBlock(spec, 0)).toEqual([0, 1, 4, 5]);
    expect(pingBlock(spec, 5)).toHaveLength(9);
  });
});

describe('refusals', () => {
  it('refuses the wrong hunter, open cells, cells off the board and older rules', () => {
    const s = setup(3);
    const open = huntCells(s).indexOf(1);
    expect(refused(() => move(s, { k: 'dip', c: covered(s)[0]! }, 1))).toBe(true);
    expect(refused(() => move(s, { k: 'dip', c: open }, 0))).toBe(true);
    for (const c of [-1, 120, 1.5, Number.NaN]) expect(refused(() => move(s, { k: 'dip', c }, 0))).toBe(true);
    const found = dipAt(s, urchin(s));
    expect(refused(() => move(found, { k: 'dip', c: found.recap.dips[0]!.c }, 0))).toBe(true);
    expect(refused(() => move({ ...s, rulesVersion: RULES_VERSION + 1 }, { k: 'dip', c: covered(s)[0]! }, 0))).toBe(true);
    expect(refused(() => move(s, { k: 'swim' } as unknown as HuntMove, 0))).toBe(true);
  });
});

describe('the end', () => {
  it('comes with the fifteenth urchin and accepts nothing after it', () => {
    let s = setup(21, 1);
    for (let i = 0; i < HUNT_TARGET - 1; i++) {
      s = dipAt(s, urchin(s));
      expect(HuntGame.result(s)).toBeNull();
    }
    s = dipAt(s, urchin(s));
    expect(s.phase).toBe('over');
    expect(HuntGame.turn(s)).toBeNull();
    expect(HuntGame.result(s)).toMatchObject({ winner: 1, scores: [0, 15] });
    expect(HuntGame.summary!(s)).toBe('15 to 0');
    expect(HuntGame.moves!(s, 1)).toEqual([]);
    expect(refused(() => move(s, { k: 'dip', c: covered(s)[0]! }, 1))).toBe(true);
    expect(refused(() => move(s, { k: 'ping' }, 1))).toBe(true);
    expect(s.recap.dips.length).toBeLessThanOrEqual(30);
  });
  it('pays both hunters the same', () => {
    expect(HuntGame.rewardRules.win).toBe(0);
    expect(HuntGame.rewardRules.finish).toBeGreaterThan(0);
  });
});

describe('inbox items', () => {
  const words = (state: HuntState, event: 'start' | 'turn' | 'over', status: 'active' | 'finished' = 'active') => HuntGame.notice!({
    event, matchId: 'm1', from: { id: 'a', name: 'Mara' }, toSeat: 1, state, config: { seed: state.seed, starter: 0 }, status, result: null,
    standard: { title: 'Kit title', body: 'Kit body', link: '/f/arcade-urchin-hunt/m/m1' },
  });
  const link = '/f/arcade-urchin-hunt/hunt/m/m1';
  it('tells what the last turn left behind', () => {
    const s = setup(7);
    const c = numbered(s);
    const n = huntBoard(s).counts[c]!;
    const a = n === 8 ? 'an' : 'a';
    expect(words(dipAt(s, c), 'turn')).toEqual({ title: 'Your dip in The Hunt', body: `Mara left you ${a} ${n}.`, link });
    const lucky = dipAt(s, urchin(s));
    const after = numbered(lucky);
    expect(words(dipAt(lucky, after), 'turn')!.body).toBe(`Mara found 1 and left you ${a} ${huntBoard(s).counts[after]}.`);
  });
  it('invites to a new hunt and keeps the kit words for the end', () => {
    expect(words(setup(7), 'start')).toMatchObject({ title: 'Mara started a hunt', link });
    expect(words(setup(7), 'over', 'finished')).toEqual({ title: 'Kit title', body: 'Kit body', link });
  });
});

describe('the match kit contract', () => {
  it('survives random hunts with both starters', () => {
    const configs = Array.from({ length: 40 }, (_, i) => ({ seed: i * 9_973 + 5, starter: (i % 2) as 0 | 1 }));
    const report = testGame(HuntGame, {
      randomPlayouts: 40, config: configs, maxMoves: 160, aiLevels: [],
      check: (s) => {
        const cells = huntCells(s);
        if (cells.filter((c) => c === 2).length !== s.scores[0] || cells.filter((c) => c === 3).length !== s.scores[1]) throw new Error('scores drifted from the board');
        if (pack2(cells) !== s.cells) throw new Error('board does not pack back to itself');
      },
    });
    expect(report.draws).toBe(0);
    expect(report.unfinished).toBe(0);
  }, 60_000);
  it('the otter always has a legal dip', () => {
    testGame(HuntGame, { randomPlayouts: 10, config: [{ seed: 31, starter: 0 }, { seed: 32, starter: 1 }], maxMoves: 160 });
  }, 60_000);
  it('replays through the kit', () => {
    const s = setup(50);
    const c = numbered(s);
    const out = replay(HuntGame, [[0, { k: 'ping' }], [0, { k: 'dip', c }]], { config: { seed: 50, starter: 0 } });
    expect(out.state.turn).toBe(1);
    expect(out.state.pingUsed).toEqual([true, false]);
  });
});

function play(seed: number, starter: 0 | 1, levels: [AiLevel, AiLevel]): { winner: number; dips: number } {
  let s = setup(seed, starter);
  let dips = 0;
  while (s.phase !== 'over') {
    const c = botDip(huntView(s), levels[s.turn], matchRng(`hunt${seed}`, dips));
    s = dipAt(s, c);
    dips++;
    if (dips > 130) throw new Error('a hunt that never ends');
  }
  return { winner: s.scores[0] >= HUNT_TARGET ? 0 : 1, dips };
}

describe('the otter bot', () => {
  it('is fair to the starter: 40 to 60 % over 400 hard hunts', () => {
    let starterWins = 0;
    let dips = 0;
    for (let i = 0; i < 400; i++) {
      const starter = (i % 2) as 0 | 1;
      const r = play(i * 48_271 + 11, starter, ['hard', 'hard']);
      if (r.winner === starter) starterWins++;
      dips += r.dips;
    }
    expect(starterWins / 400).toBeGreaterThanOrEqual(0.4);
    expect(starterWins / 400).toBeLessThanOrEqual(0.6);
    expect(dips / 400).toBeGreaterThan(20);
  }, 120_000);
  it('plays better at higher levels', () => {
    let hard = 0;
    for (let i = 0; i < 60; i++) if (play(i * 991 + 3, (i % 2) as 0 | 1, ['hard', 'easy']).winner === 0) hard++;
    expect(hard).toBeGreaterThan(45);
  }, 60_000);
});
