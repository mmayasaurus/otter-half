import { describe, expect, it } from 'vitest';
import { TIDE_BOARD, dictionary, place, rows, stateFromDiagram } from './fixtures';
import { createTestLexicon, createTileLexicon } from './lexicon';
import { newGame } from './state';
import type { Move, MoveFailure, ScoredMove, TileState } from './types';
import { checkStructure, validateMove } from './validate';

const EMPTY = rows({});
const BOARD_B = rows({ 5: '..tide.....', 6: '...no......' });
const BOARD_C = rows({ 5: '..tide.....', 6: '...notes...' });
const RAFT_DOWN = rows({ 4: 'r..........', 5: 'a..........', 6: 'f..........', 7: 't..........' });

function scored(board: string[], rack: string, move: Move): ScoredMove {
  const result = checkStructure(stateFromDiagram(board, { racks: [rack, 'eeeeeee'] }), move);
  if (!result.ok) throw new Error(result.reason);
  return result.scored;
}
const words = (s: ScoredMove): string[] => s.words.map((w) => `${w.word} ${w.base}x${w.multiplier}=${w.score}`);

describe('worked examples', () => {
  it.each<[string, string[], string, Move, string[], number]>([
    ['A', EMPTY, 'tideeee', place('t', 5, 2, 'i', 5, 3, 'd', 5, 4, 'e', 5, 5), ['tide 6x2=12'], 12],
    ['B', TIDE_BOARD, 'noeeeee', place('n', 6, 3, 'o', 6, 4), ['no 3x1=3', 'in 3x1=3', 'do 3x1=3'], 9],
    ['C', BOARD_B, 'teseeee', place('t', 6, 5, 'e', 6, 6, 's', 6, 7), ['notes 5x2=10', 'et 2x1=2'], 12],
    ['D', BOARD_C, 'nvyeeee', place('n', 7, 6, 'v', 8, 6, 'y', 9, 6), ['envy 21x1=21'], 21],
    ['E', RAFT_DOWN, 'seaeeee', place('s', 8, 0, 'e', 8, 1, 'a', 8, 2), ['sea 4x3=12', 'rafts 9x3=27'], 39],
    ['F', RAFT_DOWN, '?eaeeee', place('S', 8, 0, 'e', 8, 1, 'a', 8, 2), ['sea 3x3=9', 'rafts 8x3=24'], 33],
    [
      'G', EMPTY, 'seaweed',
      place('s', 5, 2, 'e', 5, 3, 'a', 5, 4, 'w', 5, 5, 'e', 5, 6, 'e', 5, 7, 'd', 5, 8), ['seaweed 15x2=30'], 65,
    ],
    [
      'H', rows({ 3: '...c.......', 4: '...o.......', 5: '...d.......' }), 'anhoree',
      place('a', 3, 1, 'n', 3, 2, 'h', 3, 4, 'o', 3, 5, 'r', 3, 6), ['anchor 12x4=48'], 48,
    ],
    ['J', BOARD_B, 'teeeeee', place('t', 6, 5), ['not 3x1=3', 'et 2x1=2'], 5],
    ['K', TIDE_BOARD, 'seeeeee', place('s', 5, 6), ['tides 6x1=6'], 6],
  ])('%s', (_, board, rack, move, expected, total) => {
    const result = scored(board, rack, move);
    expect(words(result)).toEqual(expected);
    expect(result.score).toBe(total);
  });

  it('adds the bonus for exactly seven tiles and lists the premiums newly covered', () => {
    const g = scored(EMPTY, 'seaweed', place('s', 5, 2, 'e', 5, 3, 'a', 5, 4, 'w', 5, 5, 'e', 5, 6, 'e', 5, 7, 'd', 5, 8));
    expect([g.fullRack, g.bonus]).toEqual([true, 35]);
    expect(g.premiumsHit).toEqual([
      { cell: 57, premium: 'ripple' }, { cell: 60, premium: 'mooring' }, { cell: 63, premium: 'ripple' },
    ]);
    const a = scored(EMPTY, 'tideeee', place('t', 5, 2, 'i', 5, 3, 'd', 5, 4, 'e', 5, 5));
    expect([a.fullRack, a.bonus]).toEqual([false, 0]);
  });

  it('scores a blank as 0 on a swell and keeps word premiums under it', () => {
    const onSwell = scored(BOARD_C, 'nv?eeee', place('n', 7, 6, 'v', 8, 6, 'Y', 9, 6));
    expect(onSwell.score).toBe(9);
    expect(onSwell.premiumsHit.map((p) => p.premium)).toEqual(['ripple', 'swell']);
  });

  it('works the same down the board, whatever order the tiles come in', () => {
    const down = scored(EMPTY, 'tideeee', place('e', 5, 5, 't', 2, 5, 'd', 4, 5, 'i', 3, 5));
    expect(down.words[0]).toMatchObject({ word: 'tide', cells: [27, 38, 49, 60], score: 12 });
    expect(down.move).toEqual(place('t', 2, 5, 'i', 3, 5, 'd', 4, 5, 'e', 5, 5));
  });
});

describe('structure failures', () => {
  const on = (board: string[], rack: string, bagCount = 40): TileState =>
    stateFromDiagram(board, { racks: [rack, 'eeeeeee'], bagCount });
  const reason = (state: TileState, move: Move): MoveFailure | 'ok' => {
    const r = checkStructure(state, move);
    return r.ok ? 'ok' : r.reason;
  };
  const swap = (letters: string): Move => ({ kind: 'swap', letters: [...letters] });

  it('game-over comes first, for every kind of move', () => {
    const over: TileState = { ...on(TIDE_BOARD, 'abc'), phase: 'over' };
    for (const move of [place('a', 5, 2), swap(''), { kind: 'pass' } as Move]) expect(reason(over, move)).toBe('game-over');
  });

  it('malformed', () => {
    const s = on(TIDE_BOARD, 'abcdefg');
    const bad: Move[] = [
      { kind: 'place', tiles: [] },
      { kind: 'place', tiles: Array.from({ length: 8 }, (_, i) => ({ cell: i, letter: 'a' })) },
      { kind: 'place', tiles: [{ cell: -1, letter: 'a' }] },
      { kind: 'place', tiles: [{ cell: 121, letter: 'a' }] },
      { kind: 'place', tiles: [{ cell: 1.5, letter: 'a' }] },
      { kind: 'place', tiles: [{ cell: 1, letter: 'a' }, { cell: 1, letter: 'b' }] },
      { kind: 'place', tiles: [{ cell: 1, letter: 'A' }] },
      { kind: 'place', tiles: [{ cell: 1, letter: '?' }] },
      { kind: 'place', tiles: [{ cell: 1, letter: 'ab' }] },
      { kind: 'place', tiles: [{ cell: 1, letter: '' }] },
      swap(''),
      swap('abcdefgh'),
      swap('A'),
      { kind: 'swap', letters: ['ab'] },
      { kind: 'dance' } as unknown as Move,
    ];
    for (const move of bad) expect([move, reason(s, move)]).toEqual([move, 'malformed']);
  });

  it('cell-taken, not-in-rack, not-in-line, gap', () => {
    const s = on(TIDE_BOARD, 'abcnn?');
    expect(reason(s, place('z', 5, 2))).toBe('cell-taken');
    expect(reason(s, place('z', 6, 2))).toBe('not-in-rack');
    expect(reason(s, place('a', 6, 2, 'a', 6, 3))).toBe('not-in-rack');
    expect(reason(s, place('X', 6, 2, 'Y', 6, 3))).toBe('not-in-rack');
    expect(reason(s, place('X', 6, 2))).toBe('ok');
    expect(reason(s, place('a', 6, 2, 'b', 7, 3))).toBe('not-in-line');
    expect(reason(s, place('a', 6, 2, 'b', 6, 3, 'c', 7, 2))).toBe('not-in-line');
    expect(reason(s, place('a', 6, 2, 'b', 6, 4))).toBe('gap');
    expect(reason(s, place('a', 5, 1, 'b', 5, 6))).toBe('ok');
    expect(reason(s, place('a', 5, 1, 'b', 5, 7))).toBe('gap');
  });

  it('reports an off-line, unconnected play as not-in-line', () => {
    expect(reason(on(TIDE_BOARD, 'ab'), place('a', 0, 0, 'b', 9, 9))).toBe('not-in-line');
  });

  it('the first play covers the mooring, with more than one tile', () => {
    const s = on(EMPTY, 'tideabc');
    expect(reason(s, place('t', 0, 0, 'i', 0, 1))).toBe('must-cover-mooring');
    expect(reason(s, place('t', 0, 0))).toBe('must-cover-mooring');
    expect(reason(s, place('t', 5, 5))).toBe('too-short');
    expect(reason(s, place('t', 5, 5, 'i', 5, 6))).toBe('ok');
  });

  it('later plays touch the raft, and the board edge does not wrap', () => {
    expect(reason(on(TIDE_BOARD, 'ab'), place('a', 0, 0, 'b', 0, 1))).toBe('not-connected');
    expect(reason(on(TIDE_BOARD, 'ab'), place('a', 0, 0))).toBe('not-connected');
    expect(reason(on(TIDE_BOARD, 'ab'), place('a', 4, 1))).toBe('not-connected');
    expect(reason(on(rows({ 5: '.......tide' }), 'ab'), place('a', 6, 0, 'b', 7, 0))).toBe('not-connected');
  });

  it('swaps need seven tiles in the bag', () => {
    expect(reason(on(TIDE_BOARD, 'ab', 7), swap('ab'))).toBe('ok');
    expect(reason(on(TIDE_BOARD, 'ab', 6), swap('ab'))).toBe('bag-too-small');
    expect(reason(on(TIDE_BOARD, 'ab', 6), swap('aa'))).toBe('not-in-rack');
    expect(reason(on(TIDE_BOARD, 'ab?', 7), swap('?'))).toBe('ok');
    expect(reason(on(TIDE_BOARD, 'ab', 0), { kind: 'pass' })).toBe('ok');
  });
});

describe('validateMove', () => {
  const lex = createTestLexicon(['tide', 'no', 'in']);
  const state = stateFromDiagram(TIDE_BOARD, { racks: ['nozzzzz', ''] });

  it('accepts known words and passes structure failures through', () => {
    const first = newGame(3, 'versus');
    const racked = { ...first, racks: [[...'tideabc'], first.racks[1]] as [string[], string[]] };
    expect(validateMove(racked, place('t', 5, 2, 'i', 5, 3, 'd', 5, 4, 'e', 5, 5), lex).ok).toBe(true);
    expect(validateMove(state, place('n', 0, 0), lex)).toEqual({ ok: false, reason: 'not-connected' });
    expect(validateMove(state, { kind: 'pass' }, lex).ok).toBe(true);
  });

  it('names the first unknown word, lists them all, and still scores the play', () => {
    const result = validateMove(state, place('n', 6, 3, 'z', 6, 4), lex);
    expect(result).toMatchObject({
      ok: false, reason: 'unknown-word', word: 'nz', unknown: ['nz', 'dz'], beyondDictionary: false,
      scored: { score: 2 + 8 + (1 + 2) + (2 + 8) },
    });
  });

  it('accepts the same play once the word has been vouched for', () => {
    const move = place('n', 6, 3, 'o', 6, 4);
    const vouched = new Set<string>();
    const core = dictionary(['tide'], vouched);
    const live = createTileLexicon(core);
    // 'in', 'no' and 'do' are ordinary two-letter words, so ask for something odder.
    expect(validateMove(state, move, live).ok).toBe(true);
    const odd = place('z', 4, 2, 'z', 4, 3);
    expect(validateMove(state, odd, live)).toMatchObject({ reason: 'unknown-word', unknown: ['zz', 'zt', 'zi'] });
    for (const w of ['zz', 'zt', 'zi']) vouched.add(w);
    expect(validateMove(state, odd, live).ok).toBe(true);
  });

  it('says when a word is longer than the dictionary', () => {
    const nine = stateFromDiagram(rows({ 5: '..seaweed..' }), { racks: ['zz', ''] });
    const move = place('z', 5, 9, 'z', 5, 10);
    const core = dictionary(['seaweed'], new Set());
    expect(validateMove(nine, move, createTileLexicon(core))).toMatchObject({ word: 'seaweedzz', beyondDictionary: true });
    const long = dictionary(['seaweed', 'seaweeds'], new Set(), 'long');
    expect(validateMove(nine, move, createTileLexicon(core, long))).toMatchObject({ beyondDictionary: false });
    const knows = dictionary(['seaweedzz'], new Set(), 'long');
    expect(validateMove(nine, move, createTileLexicon(core, knows)).ok).toBe(true);
  });
});
