import { describe, expect, it } from 'vitest';
import { SHAPES, WHY } from './content';
import { cellNamed as at } from './engine';
import { between, describe as say, explainIllegal, whyNot } from './explain';
import { NAMES, fromFen, line, start } from './rules.test-util';

const ask = (fen: string, from: string, to?: string) => whyNot(fromFen(fen), { from: at(from), ...(to ? { to: at(to) } : {}) }, 0, NAMES);
const START = start().fen;

describe('why not', () => {
  it.each([
    ['pinned, nowhere to go', '4r2k/8/8/8/8/8/4N3/4K3 w - - 0 1', 'e2', undefined, WHY.pinned, ['e1']],
    ['pinned, tried anyway', '4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2', 'a2', WHY.pinned, ['e1']],
    ['in check', '4r2k/8/8/8/8/8/3P4/4K3 w - - 0 1', 'd2', 'd3', WHY.inCheck, ['e1']],
    ['watched', '3r3k/8/8/8/8/8/8/4K3 w - - 0 1', 'e1', 'd1', WHY.kingWatched, undefined],
    ['own piece', START, 'a1', 'a2', WHY.ownPiece, undefined],
    ['blocked slider', START, 'a1', 'a5', WHY.blocked, ['a2']],
    ['blocked bishop', START, 'c1', 'g5', WHY.blocked, ['d2']],
    ['blocked pawn', '4k3/8/8/8/8/4p3/4P3/4K3 w - - 0 1', 'e2', 'e4', WHY.blocked, ['e3']],
    ['stuck', START, 'a1', undefined, WHY.stuck, undefined],
    ['pawn shape', START, 'e2', 'e5', SHAPES.p, undefined],
    ['knight shape', START, 'b1', 'b4', SHAPES.n, undefined],
    ['bishop shape', '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1', 'c1', 'c4', SHAPES.b, undefined],
    ['rook shape', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1', 'b3', SHAPES.r, undefined],
    ['queen shape', '4k3/8/8/8/8/8/8/Q3K3 w - - 0 1', 'a1', 'b3', SHAPES.q, undefined],
    ['king shape', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'e1', 'e4', SHAPES.k, undefined],
    ['castling: rights', '4k3/8/8/8/8/8/8/R3K2R w - - 0 1', 'e1', 'g1', WHY.castleRights, undefined],
    ['castling: between', '4k3/8/8/8/8/8/8/RN2K2R w KQ - 0 1', 'e1', 'c1', WHY.castleBlocked, undefined],
    ['castling: check', '4k3/8/8/4r3/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1', WHY.castleInCheck, undefined],
    ['castling: watched', '4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1', 'g1', WHY.castleWatched, undefined],
  ] as [string, string, string, string | undefined, string, string[] | undefined][])('%s', (_n, fen, from, to, text, pulse) => {
    expect(ask(fen, from, to)).toEqual({ line: text, ...(pulse ? { pulse: pulse.map(at) } : {}) });
  });

  it('names the partner, and stays quiet when there is nothing to say', () => {
    expect(ask(START, 'e7')?.line).toBe('That one belongs to Robin.');
    expect(ask(START, 'e4')).toBeNull();
    expect(ask(START, 'e2')).toBeNull();
    expect(ask(START, 'e2', 'e4')).toBeNull();
    expect(whyNot(start(1), { from: at('a1') }, 0, NAMES)).toBeNull();
  });
  it('answers whatever the shell hands it', () => {
    expect(explainIllegal(start(), { t: 'move', from: at('a1'), to: at('a3') }, 0)).toBe(WHY.blocked);
    for (const odd of [null, 'x', {}, { from: 'a1' }, { t: 'claim' }]) expect(explainIllegal(start(), odd, 0)).toBeNull();
  });
  it('walks lines', () => {
    expect(between(at('a1'), at('d4'))).toEqual([at('b2'), at('c3')]);
    expect(between(at('a1'), at('b3'))).toBeNull();
  });
});

describe('words for moves', () => {
  const last = (fen: string | null, moves: string): string => {
    const { events } = line(fen ? fromFen(fen) : start(), moves);
    return say(events.at(-1)!, NAMES);
  };
  it('reads like the examples', () => {
    expect(last(null, 'e2e4')).toBe('1. Sam: pawn to e4 (e4)');
    expect(last('4k3/8/8/8/8/2K5/1n5P/8 b - - 0 7', 'b2a4')).toBe('7… Robin: knight to a4 (Na4+), check');
    expect(last('4k3/8/8/8/8/8/8/4K2R w K - 0 12', 'e1g1')).toBe('12. Sam: castles short (O-O)');
    expect(last('r3k3/8/8/8/8/8/8/4K3 b q - 0 12', 'e8c8')).toBe('12… Robin: castles long (O-O-O)');
    expect(last(null, 'e2e4 a7a6 e4e5 d7d5 e5d6')).toBe('3. Sam: pawn takes pawn on d6, in passing (exd6)');
    expect(last('1n5k/P7/8/8/8/8/8/K7 w - - 0 4', 'a7b8q')).toBe('4. Sam: pawn takes knight on b8, becomes a queen (axb8=Q+), check');
    expect(last(null, 'f2f3 e7e5 g2g4 d8h4')).toBe('2… Robin: queen to h4 (Qh4#), checkmate');
  });
  it('explains the draws', () => {
    expect(last(null, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8 =')).toBe('Sam calls it a draw: the same position three times.');
    expect(last('4k3/8/8/8/8/8/8/R3K3 w - - 99 80', 'a1a2 =')).toBe('Robin calls it a draw: fifty quiet moves each.');
    expect(last('7k/5Q2/8/8/8/8/8/K7 w - - 0 1', 'f7g6')).toBe('Stalemate. No legal move, no check, nobody wins.');
  });
});
