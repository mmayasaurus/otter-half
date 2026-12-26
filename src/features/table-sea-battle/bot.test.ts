import { describe, expect, it } from 'vitest';
import { decide } from '@/kits/table-bot-kit';
import { selfPlay } from '@/kits/table-bot-kit/testing';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { botSpec, follow, heat, pickVolley } from './bot';
import { FLEET } from './fleet';
import { CLASSIC, game } from './rules';
import type { CellMark, SeaState, Side } from './rules';

const side = (marks: Record<number, CellMark> = {}): Side => ({
  placed: true, boats: FLEET.map((len) => ({ len, at: -1, dir: -1, sunk: false, name: -1 })),
  marks: Array.from({ length: 64 }, (_, c) => marks[c] ?? 0),
});

describe('what the Tide thinks of a patch of fog', () => {
  it('knows the empty chart', () => {
    const h = heat(side(), 8);
    expect([h[0], h[8], h[27], h[28], h[35], h[36]]).toEqual([10, 15, 28, 28, 28, 28]);
    expect(Math.max(...h)).toBe(28);
    expect(h.reduce((a, b) => a + b, 0)).toBe(1344);
  });

  it('looks next to a hit, and along a line of two', () => {
    const one = heat(side({ 27: 2 }), 8);
    expect([one[26], one[19], one[28], one[35], one[0], one[27]]).toEqual([108, 108, 109, 109, 10, 0]);
    const two = heat(side({ 27: 2, 28: 2 }), 8);
    expect([two[26], two[29], two[25], two[30], two[19], two[35]]).toEqual([468, 468, 150, 150, 108, 109]);
  });

  it('ignores boats that are found and water that is known', () => {
    const s = side({ 0: 2, 1: 2, 2: 2, 3: 2, 9: 1 });
    s.boats[0] = { len: 4, at: 0, dir: 0, sunk: true, name: 3 };
    const h = heat(s, 8);
    expect([h[0], h[4], h[9]]).toEqual([0, h[4], 0]);
    expect(h[4]).toBeLessThan(28);
    expect(follow(s, 8).every((v) => v === 0)).toBe(true);
  });

  it('lets Ripple try next door only', () => {
    const f = follow(side({ 27: 2, 28: 2 }), 8);
    expect([f[26], f[29], f[19], f[36], f[0], f[27]]).toEqual([2, 2, 1, 1, 0, 0]);
    expect(follow(side({ 7: 2 }), 8)[8]).toBe(0); // the next row is not next door
  });
});

describe('volleys', () => {
  it('follow a line at Surge', () => {
    const start = game.setup(CLASSIC, { seed: 'line', n: 0 }, { firstSeat: 0 });
    const view: SeaState = { ...start, sides: [{ ...start.sides[0], placed: true }, side({ 27: 2, 28: 2 })] };
    for (let i = 0; i < 50; i++) {
      let n = i * 7919;
      const rng = (): number => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
      const cells = pickVolley(view, 0, 'surge', rng, botSpec.levels!.surge);
      expect(cells.includes(26) || cells.includes(29)).toBe(true);
      expect(new Set(cells).size).toBe(3);
    }
  });

  it('are always accepted by the real rules, a thousand in a row, from a masked view alone', () => {
    const levels: BotLevel[] = ['ripple', 'swell', 'surge'];
    let accepted = 0;
    for (let g = 0; accepted < 1000; g++) {
      const lift = g % 3 === 0 ? { headStart: { optionId: 'light-4', forSeat: (g % 2) as Seat } } : {};
      let s = game.setup(CLASSIC, { seed: `accept-${g}`, n: 0 }, { firstSeat: (g % 2) as Seat, ...lift });
      while (!s.over) {
        const turn = game.toMove(s);
        const seat: Seat = turn === 1 ? 1 : 0;
        const { move, info } = decide(botSpec, game.viewFor!(s, seat), seat, levels[g % 3]!, `accept-${g}#${accepted}`);
        expect(info.degraded).toBeUndefined();
        s = game.apply(s, move, seat).state;
        accepted += 1;
      }
    }
    expect(accepted).toBeGreaterThanOrEqual(1000);
  }, 60_000);

  it('are the same for the same seed', () => {
    const s = game.setup(CLASSIC, { seed: 'same', n: 0 }, { firstSeat: 0 });
    const a = decide(botSpec, game.viewFor!(s, 0), 0, 'swell', 'k').move;
    expect(decide(botSpec, game.viewFor!(s, 0), 0, 'swell', 'k').move).toEqual(a);
  });
});

describe('levels', () => {
  it.each<[BotLevel, BotLevel, number]>([['surge', 'ripple', 0.65], ['swell', 'ripple', 0.52]])('%s beats %s', (strong, weak, share) => {
    const r = selfPlay(botSpec, { games: 200, levels: [strong, weak], rules: CLASSIC, seed: `sea-${strong}`, maxCommits: 60 });
    expect(r.unfinished).toBe(0);
    expect(r.wins[0] / 200).toBeGreaterThanOrEqual(share);
  }, 120_000);
});
