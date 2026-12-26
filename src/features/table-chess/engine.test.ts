import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { INTERNALS, cellNamed, cellOf, colourOf, legalFrom, open, readFen, seatOf, squareOf } from './engine';
import type { Raw } from './engine';

const START = new Chess().fen();
const BUSY = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

function perft(raw: Raw, depth: number): number {
  let n = 0;
  for (const m of raw.moves(false)) {
    const mover = raw.turn();
    raw.make(m);
    if (!raw.kingAttacked(mover)) n += depth > 1 ? perft(raw, depth - 1) : 1;
    raw.undo();
  }
  return n;
}

describe('engine', () => {
  it('finds every member of chess.js it relies on', () => {
    const chess = new Chess() as unknown as Record<string, unknown>;
    for (const name of INTERNALS) expect(chess[name], name).toBeDefined();
  });

  it('counts the same positions as the public perft, and puts the board back', () => {
    for (const fen of [START, BUSY]) {
      const { chess, raw } = open(fen);
      expect(perft(raw, 2)).toBe(chess.perft(2));
      expect(chess.fen()).toBe(fen);
    }
  });

  it('follows the turn, the clock and the captures while moves are made', () => {
    const { chess, raw } = open('4k3/8/8/8/8/8/3n4/4K3 w - - 7 30');
    const take = raw.moves(true).find((m) => m.captured)!;
    expect(squareOf(cellOf(take.to))).toBe('d2');
    raw.make(take);
    expect([raw.turn(), raw.half(), chess.get('d2')?.type]).toEqual(['b', 0, 'k']);
    raw.undo();
    expect([raw.turn(), raw.half(), raw.board[take.to]?.type]).toEqual(['w', 7, 'n']);
  });

  it('numbers cells from a8 to h1', () => {
    expect(['a8', 'h8', 'a1', 'h1', 'e4'].map(cellNamed)).toEqual([0, 7, 56, 63, 36]);
    for (let c = 0; c < 64; c++) expect(cellNamed(squareOf(c))).toBe(c);
  });

  it('turns seats into colours and back for both ways of sitting', () => {
    for (const light of [0, 1] as const) for (const seat of [0, 1] as const) expect(seatOf(colourOf(seat, light), light)).toBe(seat);
    expect(colourOf(1, 1)).toBe('w');
  });

  it('reads a FEN without the engine', () => {
    const p = readFen(BUSY);
    expect(p.men).toHaveLength(32);
    expect(p.men.find((m) => m.cell === cellNamed('e5'))).toEqual({ cell: 28, piece: 'n', colour: 'w' });
    expect([p.turn, p.castling, p.half, p.no]).toEqual(['w', 'KQkq', 0, 1]);
  });

  it('remembers legal moves without changing the answer', () => {
    const first = legalFrom(START);
    expect(legalFrom(START)).toBe(first);
    for (let i = 1; i <= 80; i++) legalFrom(`4k3/8/8/8/8/8/8/R3K3 w - - ${i} 90`);
    expect(legalFrom(START)).not.toBe(first);
    expect(legalFrom(START)).toEqual(first);
  });
});
