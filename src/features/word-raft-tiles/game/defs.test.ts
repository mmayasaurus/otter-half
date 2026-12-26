import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { testGame } from '@/core/match/testing';
import { createRng } from '@/core/match/rng';
import { RULES_VERSION, applyMove, encodeMove, generateMoves, pickSwap } from '@/kits/word-tiles-kit';
import type { Seat } from '@/kits/word-tiles-kit';
import { createTileLexicon } from '@/kits/word-tiles-kit';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { buildGame, cleanNote, moveInWords, replayCached, resultFrom, resultOf, storyOf, summaryOf, versusGame } from './defs';
import type { RaftConfig, RaftMove, RaftStored } from './defs';
import { position, stored, twelveMoves, wholeGame } from './fixtures';
import { LATE_GAME, lateStart } from './late-game';

const ctx = { rng: createRng('x'), now: 1 };
const setup = (config: RaftConfig) => versusGame.setup({ players: ['a', 'b'], rng: createRng('s'), config });
const refused = (run: () => unknown): boolean => {
  try {
    run();
    return false;
  } catch (e) {
    return isIllegalMove(e);
  }
};
const next = (s: RaftStored, m: RaftMove, seat = replayCached(s).turn as Seat) => (s.mode === 'coop' ? buildGame : versusGame).move(s, m, seat, ctx);

describe('the stored game', () => {
  it('starts empty, with a seed from the kit, or late in development', () => {
    const s = setup({ mode: 'versus', name: 'The Mossy Kettle' });
    expect(s).toEqual({ seed: s.seed, mode: 'versus', rulesVersion: RULES_VERSION, log: [] });
    expect(Number.isInteger(s.seed) && s.seed >= 0 && s.seed <= 0xffffffff).toBe(true);
    expect(setup({ mode: 'coop', name: 'x', late: true })).toMatchObject({ ...lateStart(), mode: 'coop' });
  });

  it('appends a move and refuses the wrong seat, a bad code and an illegal shape', () => {
    const s = stored('versus');
    const code = LATE_GAME.log[0]!;
    expect(next(s, { code }).log).toEqual([code]);
    expect(s.log).toEqual([]);
    expect(refused(() => next(s, { code }, 1))).toBe(true);
    expect(refused(() => next(s, { code: 'nonsense' }))).toBe(true);
    expect(refused(() => next(s, { code: encodeMove({ kind: 'place', tiles: [{ cell: 0, letter: 'q' }] }) }))).toBe(true);
  });

  it('keeps a cleaned, short note and leaves out an empty one', () => {
    const code = LATE_GAME.log[0]!;
    expect(next(stored('versus'), { code, note: ' for\nyou\u0007 ' }).notes).toEqual({ 0: 'for you' });
    expect('notes' in next(stored('versus'), { code, note: '  \n ' })).toBe(false);
    expect(cleanNote('é'.repeat(80))).toHaveLength(60);
    expect(cleanNote(undefined)).toBe('');
  });

  it('stores the first par, in Build only, and never replaces it', () => {
    const code = LATE_GAME.log[0]!;
    const one = next(stored('coop'), { code, par: 395, lexVersion: 'v1' });
    expect(one).toMatchObject({ par: 395, lexVersion: 'v1' });
    expect(next(one, { code: LATE_GAME.log[1]!, par: 500, lexVersion: 'v2' })).toMatchObject({ par: 395, lexVersion: 'v1' });
    expect('par' in next(stored('versus'), { code, par: 395 })).toBe(false);
    expect('par' in next(stored('coop'), { code, par: 12.5 })).toBe(false);
  });
});

describe('the recorded late game', () => {
  it('is mid-game at an even cut and ends by the full log', () => {
    expect(LATE_GAME.cut % 2).toBe(0);
    const cut = stored('versus', lateStart().log);
    expect(replayCached(cut)).toMatchObject({ phase: 'play', turn: 0 });
    expect(versusGame.turn(cut)).toBe(0);
    expect(versusGame.result(cut)).toBeNull();
    const rest = LATE_GAME.log.length - LATE_GAME.cut;
    expect(rest).toBeGreaterThanOrEqual(8);
    expect(rest).toBeLessThanOrEqual(14);
    expect(replayCached(wholeGame())).toMatchObject({ phase: 'over', endReason: 'rack-out' });
    expect(versusGame.turn(wholeGame())).toBeNull();
    expect(versusGame.result(wholeGame())).toMatchObject({ winner: 0, scores: [247, 236] });
  });
});

describe('results', () => {
  const over = (scores: [number, number], racks: [string[], string[]], mode: 'versus' | 'coop' = 'versus') =>
    position({ 5: '...tide....' }, { mode, phase: 'over', endReason: 'rack-out', scores, racks });
  it('names a winner after deductions, or nobody', () => {
    expect(resultFrom(over([50, 48], [['q'], []]))?.winner).toBe(1);
    expect(resultFrom(over([50, 50], [[], []]))?.winner).toBe('draw');
    expect(resultFrom(position({}))).toBeNull();
  });
  it('compares a Build with its par', () => {
    const s = over([200, 175], [[], ['e']], 'coop');
    const shared = 374;
    expect(resultFrom(s, shared)?.winner).toBe('both');
    expect(resultFrom(s, shared + 1)?.winner).toBe('nobody');
    expect(resultFrom(s)?.winner).toBe('both');
    expect(resultOf({ ...wholeGame('coop'), par: 335 })?.winner).toBe('both');
  });
});

describe('one-line summaries', () => {
  it('names the play, the bag and the note, never a rack', () => {
    const s = twelveMoves();
    const state = replayCached(s);
    expect(summaryOf(s)).toBe(`${moveInWords(state.history[11]!)} · ${state.bagCount} tiles left`);
    expect(summaryOf({ ...s, notes: { 11: 'for you' } })).toMatch(/ · “for you”$/);
    expect(summaryOf(stored('versus', ['-']))).toMatch(/^passed · /);
    const rack = replayCached(stored('versus')).racks[0];
    expect(summaryOf(stored('versus', [`s${pickSwap(rack).join('')}`]))).toMatch(/^swapped .*tiles? · /);
    expect(summaryOf(stored('versus'))).toBe('');
    expect(summaryOf(wholeGame())).toContain('the bag is empty');
  });
});

describe('the line in the feed', () => {
  const state = replayCached(wholeGame());
  it('tells who won, by what, with the best word', () => {
    expect(storyOf(state, undefined, 0, 'Robin')).toBe('won Raft Tiles 247–236 against Robin · best word QUAKE for 38');
    expect(storyOf(state, undefined, 1, 'Sam')).toBe('finished Raft Tiles · Sam took it 247–236 · best word QUAKE for 38');
    const even = position({}, { phase: 'over', scores: [205, 205], racks: [[], []] });
    expect(storyOf(even, undefined, 1, 'Sam')).toBe('drew Raft Tiles with Sam at 205');
  });
  it('tells what two of us built', () => {
    expect(storyOf(replayCached(wholeGame('coop')), 335, 0, 'Robin')).toBe('built a raft worth 483 with Robin (par 335) · best word QUAKE for 38');
  });
});

describe("the Match kit's own checks", () => {
  const lex = createTileLexicon(loadTestDictionary('core'));
  const moves = (s: RaftStored): RaftMove[] => {
    const state = replayCached(s);
    const plays = generateMoves(state, lex, { limit: 3, useBlanks: false, tier: 'common' }).map((m) => ({ code: encodeMove(m.move) }));
    const rack = state.racks[state.turn];
    return [...plays, { code: '-' }, ...(state.bagCount >= 7 ? [{ code: `s${rack.slice(0, 2).join('')}`, note: 'hm' }] : [])];
  };
  for (const [game, mode] of [[versusGame, 'versus'], [buildGame, 'coop']] as const) {
    it(`accepts ${mode}`, () => {
      const report = testGame(game, { randomPlayouts: 6, config: { mode, name: 'The Test Raft' }, moves });
      expect(report.unfinished).toBe(0);
    }, 60_000);
  }
  it('replays what applying gives', () => {
    const s = twelveMoves();
    const before = replayCached({ ...s, log: s.log.slice(0, 11) });
    expect(applyMove(before, replayCached(s).history[11]!)).toEqual(replayCached(s));
  });
});
