import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, WIN, decide, levelCard, selfPlay, type BotSpec } from '@/kits/table-bot-kit';
import { nextInt, type Seat, type SeedCursor } from '@/kits/table-core-kit';
import { botSpec, evaluate, shots } from './bot';
import { TIDE_CARDS } from './content';
import { positionKey } from './moves';
import { game, legalMoves, newState, settle, type BgMove, type BgRules, type BgState } from './rules';
import { after, side } from './testkit';

/** The same Tide without slips and noise. */
const clean: BotSpec<BgState, BgMove> = {
  ...botSpec,
  levels: {
    ripple: { ...botSpec.levels.ripple, blunderRate: 0, evalNoise: 0 },
    swell: { ...botSpec.levels.swell, blunderRate: 0, evalNoise: 0 },
    surge: { ...botSpec.levels.surge, blunderRate: 0, evalNoise: 0 },
  },
};
const now = (): number => 0;
const start = (rules: BgRules = { start: 'classic' }): BgState => newState(rules, { seed: 'bg-1', n: 0 });

function randomPositions(n: number, rules?: BgRules): BgState[] {
  let cur: SeedCursor = { seed: 'bot-positions', n: 0 };
  const draw = (max: number): number => {
    const [v, next] = nextInt(cur, max);
    cur = next;
    return v;
  };
  const out: BgState[] = [];
  let s = start(rules);
  while (out.length < n) {
    out.push(s);
    const legal = legalMoves(s, s.turn);
    s = s.over ? newState(rules ?? { start: 'classic' }, { seed: `again/${out.length}`, n: 0 }) : game.apply(s, legal[draw(legal.length)]!, s.turn).state;
  }
  return out;
}

describe('counting shots', () => {
  const lone = (p: number, theirs: string, mine = ''): number => shots(side(`${p}:1 ${mine}`), side(theirs), p);
  it('knows the classic numbers for one checker behind', () => {
    // a blot on my 24 − d point… with one enemy checker d pips away and nothing in between
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((d) => lone(12, `${13 + d}:1`))).toEqual([11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3]);
  });
  it('a held point in the way takes the combinations off', () => {
    expect(lone(12, '18:1')).toBe(15);
    expect(lone(12, '18:1', '8:2 9:2 10:2 11:2')).toBe(11); // only a 5 itself
  });
  it('nobody behind it, nobody can bump it', () => expect(lone(12, '13:2 5:3')).toBe(0));
  it('from the bar', () => {
    expect(lone(4, 'bar:2 1:3')).toBe(11); // only by coming in on it
    expect(lone(4, 'bar:1 1:3')).toBe(15); // and 3-1 either way round, 2-2, 1-1
    expect(lone(10, 'bar:1 18:2', '3:2 1:2 2:2 4:2 5:2 6:2')).toBe(0); // no way in at all
  });
});

describe('evaluate', () => {
  it('is the same story from both sides', () => {
    for (const s of [...randomPositions(300), ...randomPositions(200, { start: 'hyper' })]) expect(evaluate(s, 0) + evaluate(s, 1)).toBe(0);
    expect(evaluate(start(), 0)).toBe(0);
  });
  it('a finished game is worth everything', () => {
    const over = { ...start(), over: { winner: 1 as Seat, value: 1 as const } };
    expect([evaluate(over, 0), evaluate(over, 1)]).toEqual([-WIN, WIN]);
  });
  it('in a race, counts pips, checkers off and gaps at home', () => {
    const race = { ...start(), pts: [side('6:2 off:13'), side('6:1 5:1 off:13')] as BgState['pts'] };
    expect(evaluate(race, 0)).toBeCloseTo(12.5 * (-1 + 0.5 * (8 - 10)), 6);
  });
});

describe('the Tide', () => {
  it.each([[[3, 1], '8/5 6/5'], [[4, 2], '8/4 6/4'], [[5, 3], '8/3 6/3'], [[6, 1], '13/7 8/7']] as const)('opens %o with %s', (dice, play) => {
    const s: BgState = { ...start(), turn: 0, dice: [...dice] };
    const { move } = decide(clean, s, 0, 'swell', 'x', { now });
    if (move.t !== 'play') throw new Error('it rolled');
    expect(positionKey(settle(s, 0, move.steps).state.pts)).toBe(after(s.pts, 0, play));
  });
  it('always finds a legal move, on every level', () => {
    randomPositions(120).forEach((s, i) => {
      if (s.over) return;
      const { move } = decide(botSpec, s, s.turn, BOT_LEVELS[i % 3]!, `t${i}`, { now });
      expect(legalMoves(s, s.turn)).toContainEqual(move);
    });
  });
  it('says on its card what each level is like', () => {
    for (const level of BOT_LEVELS) expect(levelCard(botSpec, level).facts).toContain(TIDE_CARDS[level]);
  });
  it.each([['swell', 'ripple', 0.65], ['surge', 'swell', 0.52]] as const)('%s beats %s', (strong, weak, share) => {
    const report = selfPlay(botSpec, { games: 200, levels: [strong, weak], rules: { start: 'classic' }, seed: `bg/${strong}` });
    const wins = report.wins[0];
    expect(wins / 200).toBeGreaterThanOrEqual(share);
  }, 240_000);
});
