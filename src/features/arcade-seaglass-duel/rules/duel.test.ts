import { describe, expect, it } from 'vitest';
import { IllegalMove } from '@/core/match/game';
import { createRng } from '@/core/match/rng';
import { testGame } from '@/core/match/testing';
import {
  SgCodecError, applyMove, deserializeState, legalMoves, objectiveStatus, sgRng, validateLevel,
} from '@/kits/arcade-seaglass-kit';
import { HEAD_START, MAX_ROUNDS, RULES_VERSION, TARGET } from './constants';
import { createDuelRules, duelLevel, gainOf, ownerOf, reduceSwap, roundOf, setupDuel, type DuelEngine, type DuelState } from './duel';
import { passGame } from './game';
import { BAD_MOVE, MOVE, playBots, scripted } from './testkit';

/** Seat 0 owns 0, 2, 5; seat 1 owns 1, 3, 4. */
const start = (rules: ReturnType<typeof scripted>, patch: Partial<DuelState> = {}): DuelState => ({
  ...rules.setupDuel(createRng('fixed')), colours: [[0, 2, 5], [1, 3, 4]], ...patch,
});
const NOTHING = [0, 0, 0, 0, 0, 0];

describe('the deal', () => {
  it('splits the six colours three and three, with the head start on seat 1', () => {
    for (let i = 0; i < 60; i++) {
      const s = setupDuel(createRng(`deal-${i}`));
      expect([...s.colours[0], ...s.colours[1]].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      expect(s.colours.map((c) => c.length)).toEqual([3, 3]);
      expect(s.colours[0]).toEqual([...s.colours[0]].sort());
      expect(s).toMatchObject({ meters: [0, HEAD_START], turnSeat: 0, swapsLeft: 2, turnsDone: 0, recap: null, over: null, rules: RULES_VERSION });
      const sg = deserializeState(s.packed);
      expect(sg.status).toBe('playing');
      expect(legalMoves(sg).length).toBeGreaterThan(0);
      expect(objectiveStatus(sg)).toEqual([]);
    }
  });

  it('deals on a valid board whatever the seed', () => {
    for (const seed of [0, 1, 2, 3, 4, 5, 7, 0x7fffffff, 0x80000000, 0xffffffff]) {
      const level = duelLevel(seed);
      expect(validateLevel(level)).toEqual([]);
      expect(level.current?.row).toBeGreaterThanOrEqual(2);
      expect(level.current?.row).toBeLessThanOrEqual(5);
    }
    expect(duelLevel(4).current?.dir).toBe(1);
    expect(duelLevel(3).current?.dir).toBe(-1);
  });

  it('gives every colour one owner', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map((g) => ownerOf([[0, 2, 5], [1, 3, 4]], g))).toEqual([0, 1, 0, 1, 1, 0, null]);
  });
});

describe('ownership scoring', () => {
  it('pays the owner, whoever made the swap', () => {
    const cleared = [3, 0, 2, 0, 1, 0];
    const zero = scripted([cleared]);
    const a = zero.reduceSwap(start(zero), MOVE, 0);
    expect(a.meters).toEqual([5, HEAD_START + 1]);
    expect(a.gifted).toEqual([1, 0]);
    expect(a.bestSwap).toEqual([5, 0]);

    const one = scripted([cleared]);
    const b = one.reduceSwap(start(one, { turnSeat: 1 }), MOVE, 1);
    expect(b.meters).toEqual([5, HEAD_START + 1]);
    expect(b.gifted).toEqual([0, 5]);
    expect(b.bestSwap).toEqual([0, 1]);
  });

  it('keeps the best single swap and adds up the gifts', () => {
    const rules = scripted([[4, 2, 0, 0, 0, 0], [0, 3, 3, 0, 0, 0]]);
    let s = rules.reduceSwap(start(rules), MOVE, 0);
    s = rules.reduceSwap(s, MOVE, 0);
    expect(s.bestSwap).toEqual([4, 0]);
    expect(s.gifted).toEqual([5, 0]);
  });

  it('accounts for every piece the real engine removes: specials, cascades and the drift included', () => {
    const seen = { special: 0, chain: 0, drift: 0 };
    let swaps = 0;
    for (let m = 0; swaps < 300; m++) {
      const s = setupDuel(createRng(`count-${m}`));
      const rng = sgRng(m + 1);
      let sg = deserializeState(s.packed);
      for (let i = 0; i < 40 && swaps < 300; i++, swaps++) {
        const moves = legalMoves(sg);
        const special = moves.filter(({ a, b }) => sg.cells[a].tile?.special || sg.cells[b].tile?.special);
        const pool = special.length ? special : moves;
        const { state, steps, tally } = applyMove(sg, pool[Math.floor(rng.next() * pool.length)]);
        const gain = gainOf(tally.byGlass, s.colours);
        expect(gain[0] + gain[1]).toBe(tally.byGlass.reduce((n, x) => n + x, 0));
        // Counted a second time from what the steps show leaving the board; a moonstone belongs to nobody.
        const gone = steps.reduce((n, step) => n + (step.t === 'clear' ? step.cells.length : 0), 0);
        const stones = tally.cleared.length - (gain[0] + gain[1]);
        expect(gone).toBe(tally.cleared.length);
        expect(stones).toBeGreaterThanOrEqual(0);
        expect(stones).toBeLessThanOrEqual(tally.specialsUsed.filter((k) => k === 'moonstone').length);
        if (tally.specialsUsed.length) seen.special++;
        if (tally.chains > 1) seen.chain++;
        if (tally.currentShifted) seen.drift++;
        sg = state;
      }
    }
    expect(seen.special).toBeGreaterThan(10);
    expect(seen.chain).toBeGreaterThan(10);
    expect(seen.drift).toBeGreaterThan(10);
  });
});

describe('turns', () => {
  it('are exactly two swaps by one seat', () => {
    const rules = scripted([]);
    let s = start(rules);
    s = rules.reduceSwap(s, MOVE, 0);
    expect(s).toMatchObject({ turnSeat: 0, swapsLeft: 1, turnsDone: 0 });
    expect(roundOf(s)).toBe(1);
    s = rules.reduceSwap(s, MOVE, 0);
    expect(s).toMatchObject({ turnSeat: 1, swapsLeft: 2, turnsDone: 1 });
    s = rules.reduceSwap(rules.reduceSwap(s, MOVE, 1), MOVE, 1);
    expect(s).toMatchObject({ turnSeat: 0, swapsLeft: 2, turnsDone: 2 });
    expect(roundOf(s)).toBe(2);
  });

  it('refuse the wrong seat, a pair that lines nothing up, and a settled board', () => {
    const rules = scripted([]);
    const s = start(rules);
    expect(() => rules.reduceSwap(s, MOVE, 1)).toThrow(new IllegalMove("Hold on, it's not your turn yet."));
    expect(() => rules.reduceSwap(s, BAD_MOVE, 0)).toThrow(new IllegalMove("Those two don't line anything up."));
    const over = { ...s, over: { winner: 0, reason: 'target' } } satisfies DuelState;
    expect(() => rules.reduceSwap(over, MOVE, 0)).toThrow(new IllegalMove('This board is already settled.'));
    expect(rules.duelMoves(over)).toEqual([]);
  });

  it('say so when the board comes from another build of the engine', () => {
    const good = setupDuel(createRng('codec'));
    expect(() => reduceSwap({ ...good, packed: 'zz' }, MOVE, 0)).toThrow(IllegalMove);
    const boom = createDuelRules({
      deserializeState: () => { throw new SgCodecError('rules-version'); },
    } as unknown as DuelEngine);
    expect(() => boom.reduceSwap(good, MOVE, 0)).toThrow('This board needs a different tide. Refresh and try again.');
  });
});

describe('the end', () => {
  const at = (meters: [number, number], script: number[][], patch: Partial<DuelState> = {}): DuelState => {
    const rules = scripted(script);
    let s = start(rules, { meters, ...patch });
    for (let i = 0; i < 2; i++) s = rules.reduceSwap(s, MOVE, s.turnSeat);
    return s;
  };

  it('comes at the end of a turn that reaches the target', () => {
    expect(at([TARGET - 3, 40], [[3, 0, 0, 0, 0, 0], NOTHING]).over).toEqual({ winner: 0, reason: 'target' });
    expect(at([40, TARGET - 3], [NOTHING, [0, 3, 0, 0, 0, 0]]).over).toEqual({ winner: 1, reason: 'target' });
    expect(at([TARGET - 4, 40], [[3, 0, 0, 0, 0, 0], NOTHING]).over).toBeNull();
  });

  it('waits for the second swap when the first one passes the target', () => {
    const rules = scripted([[0, 9, 0, 0, 0, 0], [12, 0, 0, 0, 0, 0]]);
    let s = start(rules, { meters: [55, 55] });
    s = rules.reduceSwap(s, MOVE, 0);
    expect(s.meters).toEqual([55, 64]);
    expect(s.over).toBeNull();
    s = rules.reduceSwap(s, MOVE, 0);
    expect(s.over).toEqual({ winner: 0, reason: 'target' }); // both past the target: the higher tide
  });

  it('is a draw on level tides, at the target and on the round cap', () => {
    expect(at([58, 58], [[2, 2, 0, 0, 0, 0], NOTHING]).over).toEqual({ winner: 'draw', reason: 'target' });
    const last = { turnSeat: 1, turnsDone: MAX_ROUNDS * 2 - 1 } as const;
    expect(at([30, 30], [NOTHING, NOTHING], last).over).toEqual({ winner: 'draw', reason: 'rounds' });
    expect(at([31, 30], [NOTHING, NOTHING], last).over).toEqual({ winner: 0, reason: 'rounds' });
    expect(at([30, 31], [NOTHING, NOTHING], last).over).toEqual({ winner: 1, reason: 'rounds' });
    expect(at([30, 31], [NOTHING, NOTHING], { turnSeat: 0, turnsDone: MAX_ROUNDS * 2 - 2 }).over).toBeNull();
  });

  it('names the round it happened in', () => {
    expect(roundOf({ turnsDone: 23, over: null })).toBe(12);
    expect(roundOf({ turnsDone: 24, over: { winner: 0, reason: 'rounds' } })).toBe(12);
    expect(roundOf({ turnsDone: 9, over: { winner: 0, reason: 'target' } })).toBe(5);
    expect(roundOf({ turnsDone: 8, over: { winner: 0, reason: 'target' } })).toBe(4);
  });
});

describe('as a match-kit game', () => {
  it('survives random playouts with every practice level', () => {
    const report = testGame(passGame, {
      randomPlayouts: 10,
      check: (s) => {
        if (s.swapsLeft < 1 || s.swapsLeft > 2) throw new Error('a turn is one or two swaps');
      },
    });
    expect(report.unfinished).toBe(0);
    expect(report.longest).toBeLessThanOrEqual(MAX_ROUNDS * 4);
    expect(report.aiMovesChecked).toBeGreaterThan(0);
  }, 60_000);

  it('drifts the current exactly as a round closes', () => {
    playBots('drift', 1, {
      each: (s, before) => {
        const a = deserializeState(before.packed);
        const b = deserializeState(s.packed);
        expect(b.currentIn === 4 && a.currentIn === 1).toBe(before.turnSeat === 1 && before.swapsLeft === 1);
      },
    });
  });

  it('keeps the stored state small and sums it up in one line', () => {
    const over = playBots('size', 2);
    expect(JSON.stringify(over).length).toBeLessThan(2500);
    expect(passGame.summary?.(over)).toBe(`${over.meters[0]} to ${over.meters[1]}`);
    expect(passGame.summary?.(setupDuel(createRng('x')))).toBe('Round 1 of 12');
  });
});
