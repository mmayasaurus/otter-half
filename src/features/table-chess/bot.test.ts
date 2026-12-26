import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, WIN, decide, fakeClock, levelCard, selfPlay } from '@/kits/table-bot-kit';
import type { BotSpec, SearchContext } from '@/kits/table-bot-kit';
import { CLAIM_SCORE, botSpec, evaluate } from './bot';
import { open } from './engine';
import { chessGame, encode, sideToMove } from './rules';
import type { ChessMove, ChessState } from './rules';
import { fromFen, line, start } from './rules.test-util';

const quiet: BotSpec<ChessState, ChessMove> = {
  ...botSpec,
  levels: Object.fromEntries(BOT_LEVELS.map((l) => [l, { ...botSpec.levels[l], blunderRate: 0, evalNoise: 0, maxNodes: 40_000 }])) as typeof botSpec.levels,
};
const still = { now: () => 0 };
const best = (fen: string, level = BOT_LEVELS[0]!, spec = quiet): string => {
  const s = fromFen(fen);
  return encode(decide(spec, s, sideToMove(s), level, 'x', still).move);
};
const rank = (s: ChessState, extra: Partial<SearchContext<ChessState, ChessMove>> = {}, depth = 2) => {
  const job = (botSpec.strategy as Record<string, { begin(c: SearchContext<ChessState, ChessMove>): ReturnType<import('@/kits/table-bot-kit').Strategy<ChessState, ChessMove>['begin']> }>).surge!.begin({
    game: chessGame, view: s, seat: sideToMove(s), level: 'surge', tune: { ...quiet.levels.surge, depth }, rng: () => 0.5, now: () => 0, deadline: 1, ...extra,
  });
  while (!job.step(Infinity));
  return job.result();
};

describe('the Tide at chess', () => {
  it.each([
    ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8'],
    ['r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'h5f7'],
    ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', 'd8h4'],
    ['4k3/8/4K3/8/8/8/8/R7 w - - 99 80', 'a1a8'],
  ])('takes mate in one at every level, slips and noise included: %s', (fen, mate) => {
    for (const level of BOT_LEVELS) for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const s = fromFen(fen);
      expect(encode(decide(botSpec, s, sideToMove(s), level, seed, still).move)).toBe(mate);
    }
  }, 60_000);

  it('sees mate in one even when only the first look is finished', () => {
    const r = rank(fromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), {}, 1);
    expect([encode(r.moves[0]!.move), r.moves[0]!.score]).toEqual(['d1d8', WIN - 1]);
  });

  it('takes a hanging queen', () => {
    for (const level of BOT_LEVELS) expect(best('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', level)).toBe('c3d5');
  });

  it('judges a position the same from both sides', () => {
    const pairs = [
      ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 'r3k2r/pppbbppp/2n2q1P/1P2p3/3pn3/BN2PNP1/P1PPQPB1/R3K2R b KQkq - 0 1'],
      ['8/5k2/8/3Q4/8/2K5/8/8 w - - 0 1', '8/8/2k5/8/3q4/8/5K2/8 b - - 0 1'],
      ['8/2p5/3k4/8/1P6/4K3/8/8 w - - 0 1', '8/8/4k3/1p6/8/3K4/2P5/8 b - - 0 1'],
    ];
    for (const [a, b] of pairs) {
      expect(evaluate(open(a!).raw, 'w')).toBe(evaluate(open(b!).raw, 'b'));
      expect(evaluate(open(a!).raw, 'b')).toBe(0 - evaluate(open(a!).raw, 'w'));
    }
    expect(evaluate(open(start().fen).raw, 'w')).toBe(0);
  });

  it('keeps the last whole look when the clock runs out, and ranks every legal move', () => {
    const s = fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    const before = JSON.stringify(s);
    const clock = fakeClock({ perReadMs: 1 });
    const r = rank(s, { now: clock.now, deadline: 60 }, 4);
    expect(r.timedOut).toBe(true);
    expect(r.depth).toBeGreaterThanOrEqual(1);
    expect(r.depth).toBeLessThan(4);
    expect(r.moves.map((c) => encode(c.move)).sort()).toEqual(chessGame.legalMoves(s, 0).map(encode).sort());
    expect(JSON.stringify(s)).toBe(before);
  });

  it('calls a draw only when it is clearly worse', () => {
    const shuffled = (fen: string, moves: string): ChessState => line(fromFen(fen), `${moves} ${moves}`).s;
    const worse = shuffled('3qk3/8/8/8/8/8/8/3NK3 w - - 0 1', 'd1f2 d8d7 f2d1 d7d8');
    expect(rank(worse).moves[0]).toEqual({ move: { t: 'claim' }, score: CLAIM_SCORE, exact: true });
    const better = shuffled('3nk3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d2 d8f7 d2d1 f7d8');
    expect(rank(better).moves.at(-1)).toEqual({ move: { t: 'claim' }, score: CLAIM_SCORE, exact: false });
  });

  it('avoids a position that has been there before when it is winning', () => {
    const { s } = line(fromFen('3nk3/8/8/8/8/8/8/3QK3 w - - 0 1'), 'd1d2 d8f7 d2d1 f7d8 d1d2 d8f7 d2d1 f7d8 d1d2 d8f7');
    const back = rank(s).moves.find((c) => encode(c.move) === 'd2d1')!;
    expect(back).toMatchObject({ score: 0, exact: true });
  });

  it('mates with a queen against a bare king', () => {
    let s = fromFen('8/8/3k4/8/8/8/3QK3/8 w - - 0 1');
    for (let n = 0; n < 80 && !s.over; n++) s = chessGame.apply(s, decide(quiet, s, sideToMove(s), 'swell', `m${n}`, still).move, sideToMove(s)).state;
    expect(s.over).toEqual({ kind: 'win', winner: 0, reason: 'checkmate' });
  }, 60_000);

  it('plays whole legal games against itself', () => {
    const fast = { ...botSpec, levels: { ...botSpec.levels, ripple: { ...botSpec.levels.ripple, depth: 1, maxNodes: 2000 } } };
    const r = selfPlay(fast, { games: 2, levels: ['ripple', 'ripple'], rules: {}, seed: 'chess', maxCommits: 400 });
    expect(r.commits).toBeGreaterThan(20);
    expect(r.wins[0] + r.wins[1] + r.draws + r.unfinished).toBe(2);
  }, 60_000);

  it('says honestly what each level does', () => {
    const facts = BOT_LEVELS.map((l) => levelCard(botSpec, l).facts.join(' '));
    expect(facts[0]).toContain('about once in 4 moves');
    expect(facts[1]).toContain('about once in 10 moves');
    expect(facts[2]).toContain('about once in 50 moves');
    for (const f of facts) expect(f).toContain('beginners up to casual players');
  });
});
