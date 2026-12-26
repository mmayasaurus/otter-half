import { describe, expect, it } from 'vitest';
import { decide, levelCard, selfPlay } from '@/kits/table-bot-kit';
import { HIDDEN, fork, nextInt, otherSeat, shuffled } from '@/kits/table-core-kit';
import type { BotLevel, Seat, SeedCursor } from '@/kits/table-core-kit';
import { botSpec, score } from './bot';
import { CLASSIC, game } from './rules';
import type { DominoState } from './rules';

const LEVELS: BotLevel[] = ['ripple', 'swell', 'surge'];

/** Real positions from random play. */
function positions(count: number, seed: string): DominoState[] {
  const out: DominoState[] = [];
  let cur: SeedCursor = { seed, n: 0 };
  for (let g = 0; out.length < count; g++) {
    let s = game.setup({ ...CLASSIC, target: 1 }, fork({ seed, n: 0 }, `g${g}`), { firstSeat: 0 } as never);
    while (game.toMove(s) !== null && out.length < count) {
      if (s.phase === 'play') out.push(s);
      const seat = game.toMove(s) as Seat;
      const legal = game.legalMoves(s, seat);
      const [i, next] = nextInt(cur, legal.length);
      cur = next;
      s = game.apply(s, legal[i]!, seat).state;
    }
  }
  return out;
}

describe('the Tide', () => {
  it.each(LEVELS)('%s always answers with a legal move', (level) => {
    for (const [i, s] of positions(200, `legal-${level}`).entries()) {
      const { move } = decide(botSpec, game.viewFor!(s, s.turn), s.turn, level, `m${i}`);
      expect(game.explainIllegal!(s, move, s.turn)).toBeNull();
    }
  });
  it('cannot tell which hidden tiles are where', () => {
    for (const [i, s] of positions(120, 'swap').entries()) {
      const other = otherSeat(s.turn);
      const [mixed] = shuffled({ seed: `mix${i}`, n: 0 }, [...s.hands[other], ...s.bones]);
      const n = s.hands[other].length;
      const swapped: DominoState = { ...s, hands: other === 0 ? [mixed.slice(0, n), s.hands[1]] : [s.hands[0], mixed.slice(0, n)], bones: mixed.slice(n) };
      for (const m of game.legalMoves(s, s.turn)) {
        expect(score(swapped, m, s.turn, 'surge')).toBe(score(s, m, s.turn, 'surge'));
        expect(score(game.viewFor!(s, s.turn), m, s.turn, 'surge')).toBe(score(s, m, s.turn, 'surge'));
      }
      expect(game.viewFor!(s, s.turn).hands[other].every((id) => id === HIDDEN)).toBe(true);
    }
  });
  it('tells you what each level does', () => {
    for (const level of LEVELS) expect(JSON.stringify(levelCard(botSpec, level))).toMatch(/heaviest tile|options open|drawn for/);
  });
  it('gets better level by level', () => {
    const rate = (a: BotLevel, b: BotLevel): number => {
      const r = selfPlay(botSpec, { games: 60, levels: [a, b], rules: { ...CLASSIC, target: 100 }, seed: 'tide', maxCommits: 2200 });
      expect(r.unfinished).toBe(0);
      return r.wins[0] / 60;
    };
    const table = { surgeRipple: rate('surge', 'ripple'), surgeSwell: rate('surge', 'swell'), swellRipple: rate('swell', 'ripple') };
    expect(table.surgeRipple).toBeGreaterThan(0.6);
    expect(table.surgeSwell).toBeGreaterThan(0.5);
    expect(table.swellRipple).toBeGreaterThan(0.5);
  }, 240_000);
});
