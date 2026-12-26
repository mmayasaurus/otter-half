import { describe, expect, it } from 'vitest';
import { mulberry32 } from './bag';
import { botMove, pickSwap, rackQuality } from './bot';
import { encodeMove } from './codec';
import { LEXICON_ONE, TIDE_BOARD, dictionary, realDictionary, stateFromDiagram } from './fixtures';
import { createTestLexicon, createTileLexicon } from './lexicon';
import { generateMoves, searchMoves } from './search';
import { applyMove, newGame } from './state';
import type { BotLevel, TileState } from './types';
import { validateMove } from './validate';

const LEVELS: BotLevel[] = [1, 2, 3];
const lex = createTileLexicon(realDictionary());

describe('rackQuality', () => {
  it.each([
    ['eartsin', 83], ['vvuuqii', 14], ['??zooed', 76], ['ran?ret', 69], ['lsdmnoz', 53],
  ])('%s is %i', (rack, quality) => {
    expect(rackQuality([...rack])).toBe(quality);
  });

  it('stays within 0 and 100', () => {
    expect(rackQuality([])).toBe(40);
    expect(rackQuality([...'vvvvvvv'])).toBe(0);
    expect(rackQuality([...'??'])).toBe(70);
    expect(rackQuality([...'??asent'])).toBeLessThanOrEqual(100);
  });
});

describe('pickSwap', () => {
  it.each([
    ['vvuuqii', 'vvuuqi'], ['?saerqz', 'aqz'], ['eeeettt', 'eeett'], ['??ssera', 'era'], ['erat', 'e'], ['q', 'q'], ['?s', 's'], ['', ''],
  ])('%s throws %s', (rack, thrown) => {
    expect(pickSwap([...rack]).join('')).toBe(thrown);
  });
});

describe('botMove', () => {
  it('BM3: passes with an empty bag, swaps with a full one, at every level', () => {
    for (const level of LEVELS) {
      const stuck = (bagCount: number): TileState => stateFromDiagram(TIDE_BOARD, { racks: ['vvc', ''], bagCount });
      expect(botMove(stuck(0), LEXICON_ONE, level, Math.random)).toEqual({ kind: 'pass' });
      expect(botMove(stuck(6), LEXICON_ONE, level, Math.random)).toEqual({ kind: 'pass' });
      expect(botMove(stuck(20), LEXICON_ONE, level, Math.random)).toEqual({ kind: 'swap', letters: ['v', 'v', 'c'] });
    }
  });

  it('chooses from the stated part of the ranking', () => {
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['sanoerx', ''] });
    const ranked = generateMoves(state, LEXICON_ONE);
    const rolls = Array.from({ length: 60 }, (_, i) => i / 60);
    const rankOf = (level: BotLevel, ...values: number[]): number => {
      let i = 0;
      const chosen = encodeMove(botMove(state, LEXICON_ONE, level, () => values[i++ % values.length]!));
      return ranked.findIndex((m) => encodeMove(m.move) === chosen);
    };
    const easy = rolls.map((r) => rankOf(1, r));
    expect(Math.min(...easy)).toBeGreaterThanOrEqual(11);
    // Ten plays make up the lower half; the ones with three tiles go first.
    const roomy = ranked.slice(11).some((m) => m.move.kind === 'place' && m.move.tiles.length >= 3);
    const tilesOf = (i: number): number => { const { move } = ranked[i]!; return move.kind === 'place' ? move.tiles.length : 0; };
    if (roomy) expect(easy.every((i) => tilesOf(i) >= 3)).toBe(true);
    else expect(easy.every((i) => tilesOf(i) >= 2)).toBe(true);

    expect(new Set(rolls.map((r) => rankOf(2, r)))).toEqual(new Set([0, 1])); // 42, 42, then 23 is under 60%
    expect(rankOf(3, 0.69)).toBe(0);
    expect(rankOf(3, 0.7, 0)).toBe(1);
    expect(rankOf(3, 0.7, 0.99)).toBe(1);
  });

  it('levels 2 and 3 swap a hopeless rack rather than play for scraps', () => {
    const only = createTestLexicon(['tide', 'it']);
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['ivvuuuu', ''], bagCount: 20 });
    expect(generateMoves(state, only)[0]!.score).toBeLessThan(5);
    expect(botMove(state, only, 1, () => 0).kind).toBe('place');
    expect(botMove(state, only, 2, () => 0).kind).toBe('swap');
    expect(botMove(state, only, 3, () => 0).kind).toBe('swap');
    expect(botMove({ ...state, bagCount: 6, bag: state.bag.slice(0, 6) }, only, 2, () => 0).kind).toBe('place');
  });

  it('never plays a denied word, even at full strength', () => {
    const rude = createTileLexicon(dictionary(['tide', 'grim', 'grime', 'gem'], new Set(), 'core', ['grim', 'grime']));
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['grime', ''], bagCount: 0 });
    for (let i = 0; i < 20; i++) {
      const check = validateMove(state, botMove(state, rude, 3, () => i / 20), rude);
      expect(check.ok && check.scored.words.some((w) => rude.isDenied!(w.word))).toBe(false);
    }
  });

  it('never suggests a form of a denied word, however well it scores', { timeout: 120_000 }, () => {
    const core = realDictionary();
    const denied = (word: string): boolean => core.isDenied(word) || (/[^s]s$/.test(word) && core.isDenied(word.slice(0, -1)) && !core.isFamiliar(word));
    const traps = [4, 5, 6, 7].flatMap((n) => core.words(n)).filter((w) => denied(w) && w.length >= 4);
    expect(traps.length).toBeGreaterThan(40);
    // The rack spells the word exactly and the raft is empty: before the check, most of these were the best play.
    for (const trap of traps) {
      const state: TileState = { ...newGame(1, 'solo'), racks: [[...trap], [...'eeeeeee']] };
      const recap = searchMoves(state, lex, { limit: 1 }).moves;
      const check = validateMove(state, botMove(state, lex, 3, () => 0.9), lex);
      const words = [...recap.flatMap((m) => m.words), ...(check.ok ? check.scored.words : [])];
      expect([check.ok, words.map((w) => w.word).filter(denied)], trap).toEqual([true, []]);
    }
  });

  it('is always legal, and level 1 stays with common words, over 300 positions', { timeout: 240_000 }, () => {
    let seen = 0;
    const tilesPerTurn: Record<BotLevel, number[]> = { 1: [], 2: [], 3: [] };
    for (let seed = 1; seen < 300; seed++) {
      const rng = mulberry32(seed);
      let state = newGame(seed, 'solo');
      while (state.phase !== 'over' && seen < 300) {
        const moves = LEVELS.map((level) => botMove(state, lex, level, rng));
        moves.forEach((move, i) => {
          const check = validateMove(state, move, lex);
          expect(check.ok).toBe(true);
          if (!check.ok) return;
          if (move.kind === 'place') tilesPerTurn[LEVELS[i]!].push(move.tiles.length);
          if (i < 2) expect(check.scored.words.filter((w) => !lex.isCommon(w.word))).toEqual([]);
        });
        const next = validateMove(state, moves[seen % 3]!, lex);
        if (!next.ok) throw new Error(next.reason);
        state = applyMove(state, next.scored);
        seen += 1;
      }
    }
    const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(tilesPerTurn[1])).toBeGreaterThan(1.7);
  });

  it('same position, same roll, same move', () => {
    const state = newGame(5, 'solo');
    for (const level of LEVELS) {
      expect(botMove(state, lex, level, mulberry32(3))).toEqual(botMove(state, lex, level, mulberry32(3)));
    }
  });
});
