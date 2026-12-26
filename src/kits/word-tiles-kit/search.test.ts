/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mulberry32 } from './bag';
import { encodeMove } from './codec';
import { TWO_LETTER_EXTRAS, TWO_LETTER_WORDS } from './data/twos';
import { LEXICON_ONE, LEXICON_TWO, TIDE_BOARD, dictionary, place, realDictionary, rows, stateFromDiagram } from './fixtures';
import { createTestLexicon, createTileLexicon } from './lexicon';
import { SEARCH_NODE_BUDGET, generateMoves, searchMoves } from './search';
import { applyMove, newGame } from './state';
import type { Move, ScoredMove, TileLexicon, TileState } from './types';
import { checkStructure, validateMove } from './validate';

const PACKAGE_WORDS = readFileSync('node_modules/word-list/words.txt', 'utf8').split(/\r?\n/);
const BASE_WORDS = PACKAGE_WORDS.filter((w) => w.length >= 3 && w.length <= 8);

/**
 * The reference: every word at every position, no anchors, no prefixes, no cross-checks. Fills the gaps from the
 * rack in every way the blanks allow and lets `validateMove` judge.
 */
function bruteForce(state: TileState, words: readonly string[], lex: TileLexicon): Map<string, number> {
  const rack = state.racks[state.turn];
  const onRack = new Map<string, number>();
  for (const ch of rack) onRack.set(ch, (onRack.get(ch) ?? 0) + 1);
  const blanks = onRack.get('?') ?? 0;
  const letters = state.board.map((t) => t?.letter ?? '');
  // Only a shortcut for what `validateMove` would refuse anyway: spans that touch neither a tile nor the mooring.
  const isEmpty = letters.every((l) => !l);
  const near = letters.map((l, c) =>
    isEmpty ? c === 60 : Boolean(l || letters[c - 11] || letters[c + 11] || (c % 11 && letters[c - 1]) || (c % 11 < 10 && letters[c + 1])),
  );
  const reach = new Set([...rack, ...letters]);
  const plays = new Map<string, number>();

  for (const word of words) {
    if (blanks === 0 && [...word].some((ch) => !reach.has(ch))) continue;
    for (const step of [1, 11]) {
      for (let start = 0; start < 121; start++) {
        const pos = step === 1 ? start % 11 : Math.floor(start / 11);
        if (pos + word.length > 11) continue;
        let fits = true;
        let touches = false;
        for (let i = 0; i < word.length && fits; i++) {
          const there = letters[start + i * step]!;
          if (there && there !== word[i]) fits = false;
          touches ||= near[start + i * step]!;
        }
        if (!fits || !touches) continue;
        const gaps = [...word].map((letter, i) => ({ cell: start + i * step, letter })).filter((g) => !letters[g.cell]);
        if (gaps.length === 0 || gaps.length > rack.length) continue;
        const need = new Map<string, number>();
        for (const g of gaps) need.set(g.letter, (need.get(g.letter) ?? 0) + 1);
        let short = 0;
        for (const [ch, n] of need) short += Math.max(0, n - (onRack.get(ch) ?? 0));
        if (short > blanks) continue;
        for (let mask = 0; mask < 1 << gaps.length; mask++) {
          const tiles = gaps.map((g, i) => (mask & (1 << i) ? { ...g, blank: true } : g));
          // As many blanks as letters are missing: never a blank for a letter that stays on the rack.
          if (tiles.filter((t) => 'blank' in t).length !== short) continue;
          const result = validateMove(state, { kind: 'place', tiles }, lex);
          if (result.ok) plays.set(encodeMove(result.scored.move), result.scored.score);
        }
      }
    }
  }
  return plays;
}

const asMap = (moves: readonly ScoredMove[]): Map<string, number> =>
  new Map(moves.map((m) => [encodeMove(m.move), m.score]));
const sorted = (m: Map<string, number>): [string, number][] => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
const best = (moves: readonly ScoredMove[], n: number): [string, number][] =>
  moves.slice(0, n).map((m) => [encodeMove(m.move), m.score]);
const code = (move: Move): string => encodeMove(move);

/** Positions a few random plays into a game, always with something still to find out. */
function* positions(lex: TileLexicon, howMany: number, seed0: number): Generator<TileState> {
  for (let n = 0; n < howMany; n++) {
    const rng = mulberry32(seed0 + n);
    let state = newGame(seed0 * 31 + n, 'versus');
    const depth = n % 14;
    for (let i = 0; i < depth && state.phase === 'play'; i++) {
      const plays = searchMoves(state, lex, { useBlanks: false }).moves;
      const move: Move = plays.length ? plays[Math.floor(rng() * plays.length)]!.move : { kind: 'pass' };
      const check = checkStructure(state, move);
      if (!check.ok) throw new Error(check.reason);
      state = applyMove(state, check.scored);
    }
    if (state.phase !== 'over') yield state;
  }
}

describe('fixtures', () => {
  it('BM1: 21 plays, the best twice, a sorting before e', () => {
    const { moves, complete } = searchMoves(stateFromDiagram(TIDE_BOARD, { racks: ['sanoerx', ''] }), LEXICON_ONE);
    expect(moves).toHaveLength(21);
    expect(complete).toBe(true);
    expect(best(moves, 4)).toEqual([
      [code(place('a', 4, 2, 'x', 4, 3)), 42],
      [code(place('e', 4, 2, 'x', 4, 3)), 42],
      [code(place('o', 6, 4, 'x', 6, 5)), 23],
      [code(place('x', 4, 3)), 20],
    ]);
    expect(moves[0]!.words.map((w) => [w.word, w.score])).toEqual([['ax', 20], ['at', 2], ['xi', 20]]);
  });

  it('BM2: 80 plays with a blank, QUITE for 81', () => {
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['q?ietrn', ''] });
    const { moves } = searchMoves(state, LEXICON_TWO);
    expect(moves).toHaveLength(80);
    expect(best(moves, 1)).toEqual([[code(place('q', 4, 0, 'U', 4, 1, 'i', 4, 2, 't', 4, 3, 'e', 4, 4)), 81]]);
    expect(moves[0]!.words.map((w) => [w.word, w.score])).toEqual([['quite', 72], ['it', 2], ['ti', 4], ['ed', 3]]);
    expect(moves[1]!.words[0]!.word).toBe('quit');
    expect(moves[1]!.score).toBe(76);
    expect(best(moves.slice(2), 1)).toEqual([[code(place('q', 4, 3, 'i', 4, 4)), 51]]);
    expect(generateMoves(state, LEXICON_TWO, { useBlanks: false })[0]!.score).toBe(51);
  });

  it('BM3: a stuck rack finds nothing', () => {
    expect(generateMoves(stateFromDiagram(TIDE_BOARD, { racks: ['vvc', ''], bagCount: 0 }), LEXICON_ONE)).toEqual([]);
  });
});

describe('against brute force', () => {
  const rng = mulberry32(4000);
  const sample = [...new Set(Array.from({ length: 4000 }, () => BASE_WORDS[Math.floor(rng() * BASE_WORDS.length)]!))];
  const words = [...sample, ...TWO_LETTER_WORDS];
  const lex = createTestLexicon(words);

  it('finds exactly the same plays and scores on 40 positions', { timeout: 240_000 }, () => {
    let compared = 0;
    let withBlank = 0;
    for (const state of positions(lex, 40, 1)) {
      if (state.racks[state.turn].includes('?')) withBlank += 1;
      const { moves, complete } = searchMoves(state, lex, { nodeBudget: Infinity });
      expect(complete).toBe(true);
      expect(new Set(moves.map((m) => encodeMove(m.move))).size).toBe(moves.length);
      expect(sorted(asMap(moves))).toEqual(sorted(bruteForce(state, words, lex)));
      for (const m of moves) expect(checkStructure(state, m.move)).toEqual({ ok: true, scored: m });
      for (let i = 1; i < moves.length; i++) expect(moves[i]!.score).toBeLessThanOrEqual(moves[i - 1]!.score);
      compared += 1;
    }
    expect(compared).toBeGreaterThanOrEqual(38);
    expect(withBlank).toBeGreaterThan(3);
  });

  it('and with the whole dictionary on 3 positions', { timeout: 240_000 }, () => {
    const core = realDictionary();
    const everything = [...TWO_LETTER_WORDS, ...TWO_LETTER_EXTRAS, ...[3, 4, 5, 6, 7, 8].flatMap((n) => core.words(n))];
    const full = createTileLexicon(core);
    let done = 0;
    for (const state of positions(full, 14, 77)) {
      if (done === 3 || state.moves.length < 5) continue;
      const { moves } = searchMoves(state, full, { nodeBudget: Infinity, includeDenied: true });
      expect(sorted(asMap(moves))).toEqual(sorted(bruteForce(state, everything, full)));
      done += 1;
    }
    expect(done).toBe(3);
  });
});

describe('two blanks', () => {
  const words = 'tide tides teepee tepee eerie retie tiered teed deed reed need seeded ere tee it id ed de re te ti ee'.split(' ');

  it('finds every way to spend them, repeated letters included', () => {
    const lex = createTestLexicon(words);
    for (const rack of ['e??irp', '??eedtr', '??', 'tpe?e?s']) {
      const state = stateFromDiagram(TIDE_BOARD, { racks: [rack, ''] });
      const { moves } = searchMoves(state, lex);
      expect(sorted(asMap(moves))).toEqual(sorted(bruteForce(state, words, lex)));
      expect(new Set(moves.map((m) => encodeMove(m.move))).size).toBe(moves.length);
      expect(moves.some((m) => m.move.kind === 'place' && m.move.tiles.filter((t) => t.blank).length === 2)).toBe(true);
    }
  });

  it('the default budget still finds the true best play of a rack that cannot be searched to the end', { timeout: 120_000 }, () => {
    const lex = createTileLexicon(realDictionary());
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['gams?r?', ''] });
    const all = searchMoves(state, lex, { nodeBudget: Infinity });
    expect(all.nodes).toBeGreaterThan(SEARCH_NODE_BUDGET);
    for (const limit of [undefined, 1]) {
      const quick = searchMoves(state, lex, { limit });
      expect(quick.nodes).toBeLessThanOrEqual(SEARCH_NODE_BUDGET);
      expect(quick.moves[0]).toEqual(all.moves[0]);
    }
  });
});

describe('options and edges', () => {
  const words = ['tide', 'tides', 'side', 'sided', 'dies', 'set', 'sit'];

  it('limit keeps the best, the budget cuts repeatably, blanks can be switched off', () => {
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['q?ietrn', ''] });
    const all = generateMoves(state, LEXICON_TWO);
    expect(generateMoves(state, LEXICON_TWO, { limit: 5 })).toEqual(all.slice(0, 5));
    expect(generateMoves(state, LEXICON_TWO, { limit: 0 })).toEqual([]);
    const cut = searchMoves(state, LEXICON_TWO, { nodeBudget: 60 });
    expect([cut.complete, cut.nodes]).toEqual([false, 60]);
    expect(cut.moves.length).toBeLessThan(all.length);
    expect(searchMoves(state, LEXICON_TWO, { nodeBudget: 60 })).toEqual(cut);
    const plain = searchMoves(state, LEXICON_TWO, { useBlanks: false });
    expect(plain.complete).toBe(true);
    expect(plain.moves.every((m) => m.move.kind === 'place' && m.move.tiles.every((t) => !t.blank))).toBe(true);
    expect(SEARCH_NODE_BUDGET).toBeGreaterThan(0);
  });

  it('stopping early for a limit never changes what comes back', { timeout: 120_000 }, () => {
    const lex = createTileLexicon(realDictionary());
    let saved = 0;
    for (const state of positions(lex, 28, 400)) {
      const all = searchMoves(state, lex, { nodeBudget: Infinity });
      for (const limit of [1, 10]) {
        const few = searchMoves(state, lex, { nodeBudget: Infinity, limit });
        expect(few.complete).toBe(true);
        expect(few.moves).toEqual(all.moves.slice(0, limit));
        expect(few.nodes).toBeLessThanOrEqual(all.nodes);
        saved += all.nodes - few.nodes;
      }
    }
    expect(saved).toBeGreaterThan(0);
  });

  it('opens over the mooring, and finds nothing once the game is over', () => {
    const state = stateFromDiagram(rows({}), { racks: ['tide', ''] });
    const lex = createTestLexicon(words);
    const moves = generateMoves(state, lex);
    expect(sorted(asMap(moves))).toEqual(sorted(bruteForce(state, words, lex)));
    expect(moves).toHaveLength(8);
    expect(generateMoves({ ...state, phase: 'over' }, lex)).toEqual([]);
  });

  it('finds two-letter words the descent knows nothing about', () => {
    const lex = createTileLexicon(dictionary(['tide'], new Set()));
    const moves = generateMoves(stateFromDiagram(TIDE_BOARD, { racks: ['xu', ''] }), lex);
    expect(best(moves, 1)).toEqual([[code(place('x', 6, 5, 'u', 6, 6)), 9 + 2 + 1 + 9]]); // XU along, EX down
    const open = generateMoves(stateFromDiagram(rows({}), { racks: ['xu', ''] }), lex);
    expect(open.map((m) => m.words[0]!.word)).toEqual(['xu', 'xu', 'xu', 'xu']);
  });

  it('tier common keeps every word formed common', () => {
    const lex = createTestLexicon(['tide', 'tides', 'side', 'at', 'ta', 'as'], ['tide', 'side']);
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['sideat', ''] });
    const common = generateMoves(state, lex, { tier: 'common' });
    expect(common.length).toBeGreaterThan(0);
    expect(common.every((m) => m.words.every((w) => lex.isCommon(w.word)))).toBe(true);
    expect(generateMoves(state, lex).length).toBeGreaterThan(common.length);
  });

  it('never suggests a denied word unless asked, though a person may play it', () => {
    const lex = createTileLexicon(dictionary(['tide', 'tides', 'grim', 'grime'], new Set(), 'core', ['grim']));
    const state = stateFromDiagram(TIDE_BOARD, { racks: ['grim', ''] });
    expect(validateMove(state, place('g', 3, 3, 'r', 4, 3, 'm', 6, 3), lex).ok).toBe(true);
    const has = (moves: ScoredMove[]): boolean => moves.some((m) => m.words.some((w) => w.word === 'grim'));
    expect(has(generateMoves(state, lex))).toBe(false);
    expect(has(generateMoves(state, lex, { includeDenied: true }))).toBe(true);
  });
});
