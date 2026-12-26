import { describe, expect, it } from 'vitest';
import type { Seat, TurnRecord } from '@/kits/table-core-kit';
import { COACH, RULES_TEXT, reasonLine } from './content';
import { coach, featsOf, scoreLines } from './feats';
import { chessGame, decode, sideToMove } from './rules';
import type { ChessEvent, ChessMove, ChessState } from './rules';
import { NAMES, RULES, SEED, fromFen, start } from './rules.test-util';

function play(s: ChessState, text: string): { s: ChessState; turns: TurnRecord<ChessMove, ChessEvent>[] } {
  const turns = text.split(' ').filter(Boolean).map((code, i) => {
    const seat = sideToMove(s);
    const move = decode(code);
    const done = chessGame.apply(s, move, seat);
    s = done.state;
    return { n: i + 1, seat, by: 'tide', move, events: done.events, at: 0 } as unknown as TurnRecord<ChessMove, ChessEvent>;
  });
  return { s, turns };
}
const feats = (s: ChessState, text: string) => {
  const p = play(s, text);
  return featsOf(p.s, p.turns);
};

describe('feats', () => {
  it('honours a mate by a new knight (G23)', () => {
    expect(feats(fromFen('6br/5Ppk/6pp/8/8/8/8/K7 w - - 0 1', 1), 'f7f8n')).toEqual([
      { id: 'checkmate', line: 'Checkmate on move 1', feed: true, seat: 1 },
      { id: 'underpromotion', line: 'Chose a knight over a queen', feed: true, seat: 1 },
    ]);
  });
  it('honours a win without the queen', () => {
    const s = chessGame.setup(RULES, SEED, { firstSeat: 1, headStart: { forSeat: 1, optionId: 'rook' } });
    expect(feats(s, 'f2f3 e7e5 g2g4 d8h4').map((f) => f.line)).toEqual(['Checkmate on move 2', 'Won without a rook']);
  });
  it('notices a pawn that gives mate, and a capture in passing', () => {
    expect(feats(fromFen('6bk/7p/5PP1/8/8/8/8/K7 w - - 0 1'), 'g6g7').map((f) => f.id)).toEqual(['checkmate', 'pawn-mate']);
    // a new queen gives this mate, not the pawn
    expect(feats(fromFen('k7/7P/1K6/8/8/8/8/8 w - - 0 1'), 'h7h8q').map((f) => f.id)).toEqual(['checkmate']);
    expect(feats(start(), 'e2e4 a7a6 e4e5 d7d5 e5d6').map((f) => f.id)).toEqual(['in-passing']);
  });
  it('has a letter for long matches and nothing for a match that was called', () => {
    expect(featsOf({ ...start(), ply: 123 }, [])).toEqual([{ id: 'long-letter', line: 'A letter of 62 moves', feed: false }]);
    expect(feats(start(), 'e2e4 e7e5')).toEqual([]);
  });
  it('counts pieces taken', () => {
    expect(scoreLines(play(start(), 'e2e4 d7d5 e4d5').s)).toEqual([{ label: 'Pieces taken', values: [1, 0] }]);
  });
});

describe('coach', () => {
  it.each([
    [COACH.start, start(), 0],
    [COACH.check, fromFen('4r2k/8/8/8/8/8/3P4/4K3 w - - 0 1'), 0],
    [COACH.promote, fromFen('7k/P7/8/8/8/8/8/K7 w - - 0 1'), 0],
    [COACH.repeat, play(start(), 'g1f3 g8f6 f3g1 f6g8').s, 0],
    [COACH.capture, play(start(), 'e2e4 d7d5').s, 0],
    [null, { ...start(), ply: 4 }, 0],
    [null, start(), 1],
  ] as [string | null, ChessState, Seat][])('%s', (text, s, me) => expect(coach(s, me)).toBe(text));
});

describe('content', () => {
  it('keeps the pages short', () => {
    expect(RULES_TEXT).toHaveLength(6);
    for (const { title, body } of RULES_TEXT) {
      expect(title.length).toBeLessThanOrEqual(32);
      expect(body.length, title).toBeLessThanOrEqual(320);
    }
  });
  it('has a reason for every ending', () => {
    expect(reasonLine({ kind: 'win', winner: 1, reason: 'checkmate' }, 31, NAMES)).toBe('Checkmate, move 31.');
    expect(reasonLine({ kind: 'win', winner: 1, reason: 'called' }, 31, NAMES)).toBe('Sam called it. A good place to stop.');
    expect(reasonLine({ kind: 'draw', reason: 'agreed' }, 31, NAMES)).toBe('You agreed on a draw.');
    const lines = ['stalemate', 'material', 'threefold', 'fivefold', 'fifty', 'seventy-five'].map((reason) => reasonLine({ kind: 'draw', reason }, 9, NAMES));
    expect(new Set(lines).size).toBe(6);
  });
});
