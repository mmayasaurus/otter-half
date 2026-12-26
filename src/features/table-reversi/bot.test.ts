import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, selfPlay } from '@/kits/table-bot-kit';
import { fork, nextInt, type Seat, type SeedCursor } from '@/kits/table-core-kit';
import { botSpec, evaluate, evaluateCount, evaluateGentle, order } from './bot';
import { canPlace, cellName, game, type RvMove, type RvState, type Size } from './rules';

/** No clock: depth alone ends a search, so the answers are the same on every machine. */
const still = { now: (): number => 0 };
const calm = {
  ...botSpec,
  levels: {
    ripple: { ...botSpec.levels.ripple, blunderRate: 0, evalNoise: 0 },
    swell: { ...botSpec.levels.swell, blunderRate: 0, evalNoise: 0 },
    surge: { ...botSpec.levels.surge, blunderRate: 0, evalNoise: 0 },
  },
};

const start = (size: Size = 8, firstSeat: Seat = 0): RvState => game.setup({ size }, { seed: 'x', n: 0 }, { firstSeat });
function after(text: string): RvState {
  let s = start();
  for (const name of text.match(/[a-h]\d/g) ?? []) s = game.apply(s, { cell: (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]!) }, s.turn).state;
  return s;
}
/** Positions from random games, never finished ones. */
function positions(count: number, seed: string, size: Size = 8): RvState[] {
  const out: RvState[] = [];
  let cur: SeedCursor = fork({ seed, n: 0 }, 'positions');
  const draw = (max: number): number => {
    const [n, next] = nextInt(cur, max);
    cur = next;
    return n;
  };
  while (out.length < count) {
    let s = start(size, draw(2) as Seat);
    for (let left = draw(size * size - 6); left > 0 && !s.over; left--) {
      const legal = game.legalMoves(s, s.turn);
      s = game.apply(s, legal[draw(legal.length)]!, s.turn).state;
    }
    if (!s.over) out.push(s);
  }
  return out;
}
const name = (m: RvMove): string => cellName(8, m.cell);

describe('judging a beach', () => {
  it('is fair to both seats: what is good for one is as bad for the other', () => {
    for (const s of [...positions(200, 'fair'), ...positions(100, 'fair', 6)]) {
      for (const judge of [evaluate, evaluateGentle, evaluateCount]) {
        const mine = judge(s, 0);
        expect(Number.isInteger(mine)).toBe(true);
        expect(mine + judge(s, 1)).toBe(0);
      }
    }
  });
  it('looks at corners first and keeps equal spots in order', () => {
    const s = start();
    expect(order(s, game.legalMoves(s, 0)).map(name)).toEqual(['e6', 'f5', 'c4', 'd3']);
    const cells = (...ids: number[]): RvMove[] => ids.map((cell) => ({ cell }));
    expect(order(s, cells(9, 1, 27, 2, 63)).map((m) => m.cell)).toEqual([63, 2, 27, 1, 9]);
  });
  it('stops fearing the spots beside a corner once it is taken', () => {
    const s = start();
    const risky = { ...s, cells: s.cells.map((c, i) => (i === 9 ? 1 : c)) } as RvState;
    const settled = { ...risky, cells: risky.cells.map((c, i) => (i === 0 ? 2 : c)) } as RvState;
    // the corner itself costs seat 0 300; what is left is the pebble on b7 becoming a good one
    const choices = (x: RvState): number => {
      const n = ([0, 1] as const).map((seat) => x.cells.filter((_, cell) => canPlace(x.cells, 8, cell, seat)).length) as [number, number];
      return Math.round((200 * Math.abs(n[0] - n[1])) / (n[0] + n[1] + 2)) * Math.sign(n[0] - n[1]);
    };
    expect(evaluate(settled, 0) - choices(settled) - (evaluate(risky, 0) - choices(risky))).toBe(-300 + 4 * (6 + 30));
  });
});

describe('the Tide at the table', () => {
  it('takes a corner when it is there', () => {
    const s = after('c4c3e6c5b3b4b5d6b2c2d1');
    expect(s.turn).toBe(1);
    for (const level of ['swell', 'surge'] as const) expect(name(decide(calm, s, 1, level, 'corner', still).move)).toBe('a1');
  });
  it('on Surge, plays the end by looking right through it', () => {
    const s = after('c4e3f4g5e2e1f5e6f7g6g4d3g7b5b4h3b6a6c2h5f1g8c6d6h6g3b7a4b3d7f2b2h4g2h2f3d1a8b8c3h7c5e7d2a2g1c8d8a3c1h1f6b1a1');
    expect(game.legalMoves(s, s.turn).map(name).sort()).toEqual(['a5', 'c7', 'e8', 'f8']);
    // the real spec, slips and all: the endgame ignores them
    for (const seed of ['one', 'two', 'three', 'four']) expect(name(decide(botSpec, s, s.turn, 'surge', seed, still).move)).toBe('a5');
  });
  it('only ever plays a legal spot', () => {
    for (const [i, s] of [...positions(150, 'legal'), ...positions(50, 'legal', 6)].entries()) {
      const legal = game.legalMoves(s, s.turn).map((m) => m.cell);
      for (const level of BOT_LEVELS) expect(legal).toContain(decide(botSpec, s, s.turn, level, `p${i}`, still).move.cell);
    }
  }, 240_000);
  it('Surge beats Ripple in at least nine of ten', () => {
    const r = selfPlay(botSpec, { games: 10, levels: ['surge', 'ripple'], rules: {}, seed: 'rv-bot', maxCommits: 60 });
    expect(r.unfinished).toBe(0);
    expect(r.wins[0]).toBeGreaterThanOrEqual(9);
  }, 480_000);
  it('Ripple loses some games to somebody who plays at random', () => {
    let cur: SeedCursor = { seed: 'rv-random', n: 0 };
    const won: [number, number] = [0, 0];
    for (let g = 0; g < 60; g++) {
      let s = start(8, (g % 2) as Seat);
      while (!s.over) {
        const legal = game.legalMoves(s, s.turn);
        const [n, next] = nextInt(cur, legal.length);
        cur = next;
        s = game.apply(s, s.turn === 0 ? legal[n]! : decide(botSpec, s, 1, 'ripple', `${g}/${s.ply}`, still).move, s.turn).state;
      }
      if (s.over.winner !== null) won[s.over.winner] += 1;
    }
    expect(won[0]).toBeGreaterThan(4);
    expect(won[1]).toBeGreaterThan(won[0]);
  }, 240_000);
  it('says honestly how it plays', () => {
    for (const level of BOT_LEVELS) expect(levelCard(botSpec, level).facts.length).toBeGreaterThan(1);
    expect(levelCard(botSpec, 'ripple').facts.join(' ')).toContain('Likes a big turn');
  });
});
