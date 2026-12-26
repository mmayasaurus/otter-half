import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, selfPlay } from '@/kits/table-bot-kit';
import { fuzzSelfPlay } from '@/kits/table-core-kit';
import { parseCards } from '@/kits/table-cards-kit';
import { HABITS, botSpec, danger, partners, weigh } from './bot';
import { VECTORS, position, readyToKnock } from './dev/positions';
import { CLASSIC, encode, game, type GinState } from './rules';

const card = (code: string): number => parseCards(code)[0]!;
const TO_50 = { ...CLASSIC, target: 50 as const };

describe('the Tide', () => {
  it('knows the ways a card can be matched', () => {
    expect(partners(card('7D'))).toHaveLength(6);
    expect(partners(card('AS'))).toHaveLength(4);
    expect(partners(card('KS'))).toHaveLength(4);
    expect(partners(card('2S'))).toHaveLength(5);
  });

  it('counts what it can see, and picks only when it remembers them', () => {
    const s = position({ hands: ['7D KC KS', '7H 2C'], pile: '7S', over: { picked: [[], parseCards('7H')] } });
    // 7S lies in the pile: one set left (7H 7C), and three runs
    expect(danger(game.viewFor!(s, 0), 0, card('7D'), false)).toBe(4);
    expect(danger(game.viewFor!(s, 0), 0, card('7D'), true)).toBe(7);
  });

  it('takes what fits, leaves what does not, and knocks when it is worth it', () => {
    const best = (s: GinState): string => {
      const list = weigh(game.viewFor!(s, 0), game.legalMoves(s, 0), 0, HABITS.surge);
      return encode(list.sort((a, b) => b.score - a.score)[0]!.move);
    };
    expect(best(position({ hands: ['7D 8D KC KS 2H 4C JC AS 5H 9S', VECTORS[1].d.replace('5S', 'TC').replace('9H', '3C')], pile: '9D' }))).toBe('t');
    expect(best(position({ hands: ['7D 8D KC KS 2H 4C JC AS 5H 9S', VECTORS[1].d.replace('5S', 'TC').replace('9H', '3C')], pile: 'QH'.replace('QH', 'JD') }))).toBe('d');
    expect(best(readyToKnock('S1'))).toBe('k:KH');
    expect(best(readyToKnock('S5'))).toBe('k:JS');
  });

  it('decides the same whatever I hold', () => {
    const s = readyToKnock('S1', { over: { phase: 'draw' } });
    const base: GinState = { ...s, hands: [s.hands[0].slice(0, 10), s.hands[1]] };
    const swapped: GinState = { ...base, hands: [base.hands[0], base.stock.slice(0, 10)], stock: [...base.hands[1], ...base.stock.slice(10)] };
    for (const level of BOT_LEVELS) {
      for (const seed of ['a', 'b', 'c']) {
        const pick = (x: GinState) => encode(decide(botSpec, game.viewFor!(x, 0), 0, level, seed).move);
        expect(pick(swapped)).toBe(pick(base));
      }
    }
  });

  it('says honestly what it forgets', () => {
    expect(levelCard(botSpec, 'ripple').facts.join(' ')).toMatch(/forgets which cards you picked up/);
    expect(levelCard(botSpec, 'surge').facts.join(' ')).toMatch(/remembers what you picked up/);
  });

  it('gets better level by level, and every point adds up', () => {
    const sound = (s: GinState): void => {
      for (const seat of [0, 1] as const) if (s.lines.reduce((n, l) => n + (l.to === seat ? l.points : 0), 0) !== s.score[seat]) throw new Error('points went missing');
    };
    // the kit's self-play has no invariant hook: the engine under test checks itself on every move
    const checked = { ...botSpec, game: { ...game, apply: (...a: Parameters<typeof game.apply>) => {
      const next = game.apply(...a);
      sound(next.state);
      if (!next.state.end && new Set([...next.state.hands.flat(), ...next.state.stock, ...next.state.discard]).size !== 52) throw new Error('a card went missing');
      return next;
    } } };
    const easy = selfPlay(checked, { games: 100, levels: ['surge', 'ripple'], rules: TO_50, seed: 'gin-a', maxCommits: 3000 });
    const middle = selfPlay(checked, { games: 100, levels: ['surge', 'swell'], rules: TO_50, seed: 'gin-b', maxCommits: 3000 });
    expect([easy.unfinished, middle.unfinished]).toEqual([0, 0]);
    expect(easy.wins[0]).toBeGreaterThanOrEqual(80);
    expect(middle.wins[0]).toBeGreaterThanOrEqual(60);
  }, 300_000);
});

it('also survives random opponents', () => {
  expect(fuzzSelfPlay(game, { games: 2, rules: TO_50, seed: 'mixed', maxCommits: 3000 }).finished).toBe(2);
}, 60_000);
