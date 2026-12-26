import { describe, expect, it } from 'vitest';
import { IllegalMoveError, fuzzSelfPlay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { cellNamed as at, legalFrom, open, readFen } from './engine';
import { chessGame, claimable, decode, encode, keyOf, materialLead, oddsFen, repeats, sideToMove } from './rules';
import type { ChessState, MoveEvent, OddsPiece } from './rules';
import { RULES, SEED, fromFen, legalTexts, line, start } from './rules.test-util';

const BUSY = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const CASTLES = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
const SHUFFLE = 'g1f3 g8f6 f3g1 f6g8';
const field = (s: ChessState, i: number): string => s.fen.split(' ')[i]!;
const times = (text: string, n: number): string => Array(n).fill(text).join(' ');

function perft(s: ChessState, depth: number): number {
  const moves = chessGame.legalMoves(s, sideToMove(s));
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(chessGame.apply(s, m, sideToMove(s)).state, depth - 1), 0);
}

describe.each([0, 1] as Seat[])('golden vectors, light in seat %i', (light) => {
  const dark: Seat = light === 0 ? 1 : 0;
  const fen = (f: string): ChessState => fromFen(f, light);

  it('G1 counts the opening', () => {
    expect([perft(start(light), 1), perft(start(light), 2)]).toEqual([20, 400]);
    if (light === 0) expect(perft(start(light), 3)).toBe(8902);
  }, 60_000);
  it('G2 counts a busy middlegame', () => {
    expect([perft(fen(BUSY), 1), perft(fen(BUSY), 2)]).toEqual([48, 2039]);
    if (light === 0) expect(open(BUSY).chess.perft(3)).toBe(97862);
  }, 60_000);
  it('G3 mates in two', () => {
    const { s, events } = line(start(light), 'f2f3 e7e5 g2g4 d8h4');
    expect(s.over).toEqual({ kind: 'win', winner: dark, reason: 'checkmate' });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ san: 'Qh4#', mate: true, check: true, kingCell: at('e1'), seat: dark, light: false, no: 2 });
    expect(chessGame.toMove(s)).toBeNull();
    expect(chessGame.legalMoves(s, light)).toEqual([]);
  });
  it('G4 takes in passing', () => {
    const { s, events } = line(start(light), 'e2e4 a7a6 e4e5 d7d5 e5d6');
    expect(events[0]).toMatchObject({ san: 'exd6', ep: true, captured: { piece: 'p', cell: at('d5') } });
    expect(s.taken[light]).toBe('p');
  });
  it('G5 loses the chance after one move', () => {
    expect(() => line(start(light), 'e2e4 a7a6 e4e5 d7d5 h2h3 h7h6 e5d6')).toThrow(IllegalMoveError);
  });
  it('G6 refuses to expose the king in passing', () => {
    const { s } = line(fen('8/8/8/8/k3p2Q/8/3P4/3K4 w - - 0 1'), 'd2d4');
    expect(field(s, 3)).toBe('-');
    expect(() => line(s, 'e4d3')).toThrow(IllegalMoveError);
  });
  it('G7 drops the castling right of a captured rook', () => {
    expect(field(line(fen('r3k2r/8/8/8/8/8/6B1/4K2R w Kkq - 0 1'), 'g2a8').s, 2)).toBe('Kk');
  });
  it('G8 castles both ways', () => {
    const a = line(fen(CASTLES), 'e1g1');
    expect(a.events[0]).toMatchObject({ san: 'O-O', rook: { from: at('h1'), to: at('f1') } });
    const b = line(a.s, 'e8c8');
    expect(b.events[0]).toMatchObject({ san: 'O-O-O', rook: { from: at('a8'), to: at('d8') } });
    expect(b.s.fen).toBe('2kr3r/8/8/8/8/8/8/R4RK1 w - - 2 2');
  });
  it('G9 and G10 look only at the squares the king crosses', () => {
    const nine = legalTexts(fen('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1'));
    expect([nine.includes('e1c1'), nine.includes('e1g1')]).toEqual([true, false]);
    expect(legalTexts(fen('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'))).toContain('e1c1');
  });
  it('G11 and G12 tell stalemate from checkmate', () => {
    const eleven = line(fen('7k/5Q2/8/8/8/8/8/K7 w - - 0 1'), 'f7g6');
    expect(eleven.s.over).toEqual({ kind: 'draw', reason: 'stalemate' });
    expect(eleven.events[1]).toEqual({ t: 'end', seat: light, reason: 'stalemate' });
    const twelve = '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1';
    expect(line(fen(twelve), 'f1f8').s.over).toMatchObject({ kind: 'win', winner: light });
    expect(line(fen(twelve), 'f1f7').s.over).toEqual({ kind: 'draw', reason: 'stalemate' });
  });
  it('G13 offers a claim at three', () => {
    const { s } = line(start(light), times(SHUFFLE, 2));
    expect([s.over, claimable(s), repeats(s)]).toEqual([null, 'threefold', 3]);
    const moves = legalTexts(s);
    expect([moves.length, moves.at(-1)]).toEqual([21, '=']);
    const end = line(s, '=');
    expect(end.s.over).toEqual({ kind: 'draw', reason: 'threefold' });
    expect(end.events).toEqual([{ t: 'claim', seat: light, reason: 'threefold' }]);
    expect(end.s.fen).toBe(s.fen);
  });
  it('G14 ends by itself at five', () => {
    const { s } = line(start(light), times(SHUFFLE, 4));
    expect([s.ply, s.over]).toEqual([16, { kind: 'draw', reason: 'fivefold' }]);
  });
  it('G15 counts lost castling rights as another position', () => {
    const { s } = line(fen(CASTLES), times('a1b1 a8b8 b1a1 b8a8', 2));
    expect([claimable(s), repeats(s)]).toEqual([null, 2]);
  });
  it('G16 to G18 keep the move clock', () => {
    const rook = '4k3/8/8/8/8/8/8/R3K3 w - -';
    expect(claimable(line(fen(`${rook} 99 80`), 'a1a2').s)).toBe('fifty');
    expect(line(fen(`${rook} 99 80`), 'a1a2').s.over).toBeNull();
    expect(line(fen(`${rook} 149 80`), 'a1a2').s.over).toEqual({ kind: 'draw', reason: 'seventy-five' });
    expect(line(fen('4k3/8/4K3/8/8/8/8/R7 w - - 149 80'), 'a1a8').s.over).toMatchObject({ reason: 'checkmate' });
  });
  it('G19 to G21 know when nobody can win', () => {
    expect(line(fen('4k3/8/8/8/8/8/3n4/4K3 w - - 0 1'), 'e1d2').s.over).toEqual({ kind: 'draw', reason: 'material' });
    expect(line(fen('4k3/8/8/2b5/8/8/3pB3/4K3 w - - 0 1'), 'e1d2').s.over).toBeNull();
    expect(line(fen('4k3/8/8/8/8/8/8/3NKN2 w - - 0 1'), 'e1e2').s.over).toBeNull();
  });
  it('G22 lists a promotion four times', () => {
    const moves = legalTexts(fen('7k/P7/8/8/8/8/8/K7 w - - 0 1'));
    expect(moves).toHaveLength(7);
    expect(moves.filter((m) => m.startsWith('a7a8')).sort()).toEqual(['a7a8b', 'a7a8n', 'a7a8q', 'a7a8r']);
  });
  it('G23 mates with a new knight', () => {
    const { s, events } = line(fen('6br/5Ppk/6pp/8/8/8/8/K7 w - - 0 1'), 'f7f8n');
    expect(s.over).toMatchObject({ winner: light, reason: 'checkmate' });
    expect(events[0]).toMatchObject({ promo: 'n', mate: true });
  });
  it('G24 plays the match of the browser scenario', () => {
    const { s } = line(start(light), 'a2a3 a7a6 b2b3 b7b6 c2c3 c7c5 h2h3 h7h6 a3a4 a6a5 e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7');
    expect([s.over, s.ply]).toEqual([{ kind: 'win', winner: light, reason: 'checkmate' }, 17]);
  });

  it.each([
    ['knight', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1', 19, 'r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 20],
    ['rook', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1', 20, '1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1', 20],
    ['queen', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1', 21, 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 20],
  ] as [OddsPiece, string, number, string, number][])('gives a head start of a %s', (piece, byLight, n1, byDark, n2) => {
    const lend = (forSeat: Seat): ChessState => chessGame.setup(RULES, SEED, { firstSeat: light, headStart: { forSeat, optionId: piece } });
    for (const [s, f, n, giver] of [[lend(dark), byLight, n1, light], [lend(light), byDark, n2, dark]] as const) {
      expect(s.fen).toBe(f);
      expect(oddsFen(piece, giver === light)).toBe(f);
      expect(s.odds).toEqual({ giver, piece });
      expect(legalTexts(s)).toHaveLength(n);
      expect(materialLead(s)?.seat).toBe(giver === light ? dark : light);
    }
  });
});

describe('rules', () => {
  it('ignores a head start it does not know', () => {
    const s = chessGame.setup(RULES, SEED, { firstSeat: 1, headStart: { forSeat: 0, optionId: 'toString' } });
    expect([s.odds, s.fen]).toEqual([null, start(1).fen]);
  });
  it('has the agreed key for the opening', () => expect(keyOf(start().fen)).toBe('1zrufmh543o'));
  it('starts counting again after a pawn move or a capture', () => {
    expect(line(start(), SHUFFLE).s.reps).toHaveLength(5);
    expect(line(start(), `${SHUFFLE} e2e4`).s.reps).toHaveLength(1);
  });
  it('refuses the wrong seat, nonsense, bad promotions and early claims with friendly lines', () => {
    const seven = fromFen('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    const said = (s: ChessState, m: unknown, seat: Seat = 0): string => {
      try {
        chessGame.apply(s, m as never, seat);
      } catch (e) {
        expect(e).toBeInstanceOf(IllegalMoveError);
        return (e as Error).message;
      }
      return 'allowed';
    };
    expect(said(start(), decode('e7e5'), 1)).toMatch(/not on just now/);
    expect(said(seven, decode('a7a8'))).toBe('Choose what the pawn becomes first.');
    expect(said(seven, decode('a1a2q'))).toBe('Only a pawn on the far side becomes something new.');
    expect(said(start(), { t: 'claim' })).toBe("There's no draw to call just now.");
    expect(said(start(), { t: 'move', from: 99, to: -1 })).toMatch(/not on just now/);
    expect(said(start(), decode('e2e5'))).toBe('Pawns step forward and capture diagonally.');
  });
  it('writes moves as text and reads them back', () => {
    for (const text of legalTexts(fromFen(BUSY))) expect(encode(decode(text))).toBe(text);
    for (const text of ['e2e4', 'e7e8n', '=']) expect(encode(decode(text))).toBe(text);
    for (const text of ['', 'e2', 'e9e4', 'e7e8k', 'O-O', 'e2e4 ']) expect(() => decode(text), text).toThrow();
  });
  it('counts material from the board', () => {
    expect(materialLead(start())).toBeNull();
    expect(materialLead(fromFen('7k/8/8/8/8/8/8/KQ6 w - - 0 1', 1))).toEqual({ seat: 1, by: 9 });
  });
  it('keeps the listed moves in step with chess.js', () => {
    expect(legalFrom(BUSY)).toHaveLength(open(BUSY).chess.moves().length);
    expect(readFen(BUSY).castling).toBe('KQkq');
  });
  it.each([0, 1] as Seat[])('survives random play with seat %i first', (firstSeat) => {
    const kings = (s: ChessState): number => readFen(s.fen).men.filter((m) => m.piece === 'k').length;
    const report = fuzzSelfPlay(chessGame, {
      games: 4, rules: RULES, seed: `play ${firstSeat}`, maxCommits: 1200, firstSeat,
      invariant: (s: ChessState) => {
        if (kings(s) !== 2) throw new Error('a king went missing');
        if (s.reps.length !== Number(field(s, 4)) + 1 || s.reps.length > 151) throw new Error('the position list and the move clock disagree');
        if (JSON.stringify(s).length > 3072) throw new Error('the state outgrew 3 KB');
      },
    });
    expect(report.finished).toBe(4);
  }, 60_000);
  it('survives random play with every head start', () => {
    for (const optionId of ['knight', 'rook', 'queen']) {
      expect(fuzzSelfPlay(chessGame, { games: 1, rules: RULES, seed: optionId, maxCommits: 1200, headStart: { forSeat: 1, optionId } }).finished).toBe(1);
    }
  }, 60_000);
  it('gives move events the shape the board needs', () => {
    const e = line(start(), 'e2e4').events[0] as MoveEvent;
    expect(e).toEqual({ t: 'move', seat: 0, no: 1, light: true, from: at('e2'), to: at('e4'), piece: 'p', san: 'e4' });
  });
});
