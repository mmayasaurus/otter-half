import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, selfPlay, type LevelTuning } from '@/kits/table-bot-kit';
import { parseCards, suitOf } from '@/kits/table-cards-kit';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { WEIGHTS, botSpec, scoreMove } from './bot';
import { CLASSIC, encode, game, legalMoves, viewFor, type CrazyState } from './rules';

const SINGLE = { ...CLASSIC, length: 'single' as const };
/** Seat 0 to move on its masked view. */
const table = (h0: string, theirs: number, pile: string, o: Partial<CrazyState> = {}): CrazyState => {
  const p = parseCards(pile);
  const s = game.setup(SINGLE, { seed: 'bot', n: 0 }, { firstSeat: 0 });
  return { ...viewFor(s, 0), hands: [parseCards(h0), Array(theirs).fill(-1)], pile: p, suit: suitOf(p[p.length - 1]!), ...o };
};
/** The level's habits without its slips. */
const sure: Record<BotLevel, LevelTuning> = Object.fromEntries(
  BOT_LEVELS.map((l) => [l, { ...botSpec.levels[l], blunderRate: 0, evalNoise: 0 }])) as Record<BotLevel, LevelTuning>;
const calm = { ...botSpec, levels: sure };
const choice = (s: CrazyState, level: BotLevel): string => encode(decide(calm, s, 0, level, 'seed').move);

describe('the Tide', () => {
  it('goes out when it can, at every level and with slips', () => {
    for (const level of BOT_LEVELS) for (const seed of ['a', 'b', 'c']) expect(encode(decide(botSpec, table('7H', 4, '5H'), 0, level, seed).move)).toBe('p:7H');
  });
  it('keeps an eight while another card fits, from Swell on', () => {
    for (const level of ['swell', 'surge'] as const) expect(choice(table('8C 7H 2S KD', 6, '5H'), level)).toBe('p:7H');
  });
  it('names the suit it holds most of', () => {
    for (const level of BOT_LEVELS) expect(choice(table('8C 2S KS QS 4D', 2, '5H', { drawn: 3 }), level)).toBe('p:8C>S');
  });
  it('sheds the expensive card, and Surge aims at a suit you drew on', () => {
    expect(choice(table('2H KH 4S', 5, '5H'), 'swell')).toBe('p:KH');
    const s = table('5S 5C 9D', 6, '5H', { wants: [null, 'clubs'] });
    expect(choice(s, 'surge')).toBe('p:5C');
    expect(scoreMove(s, { t: 'play', card: parseCards('5C')[0]! }, 0, WEIGHTS.surge) - scoreMove(s, { t: 'play', card: parseCards('5S')[0]! }, 0, WEIGHTS.surge)).toBe(60);
  });
  it('says truthfully what it does', () => {
    expect(levelCard(botSpec, 'ripple').facts.join(' ')).toMatch(/once in 4 moves.*Spends its eights freely.*Never sees your cards or the stock/);
    expect(levelCard(botSpec, 'surge').facts.join(' ')).toContain('remembers what you drew on');
  });
  it('plays 200 hands at each level on masked views without a hitch', () => {
    for (const level of BOT_LEVELS) {
      for (let g = 0; g < 200; g++) {
        let s = game.setup(SINGLE, { seed: `solo${g}`, n: 0 }, { firstSeat: (g % 2) as Seat });
        for (let n = 0; s.phase !== 'over'; n++) {
          const { move } = decide(botSpec, viewFor(s, s.turn), s.turn, level, `${g}.${n}`);
          expect(legalMoves(s, s.turn).map(encode)).toContain(encode(move));
          s = game.apply(s, move, s.turn).state;
        }
      }
    }
  }, 600_000);
  it('gets stronger from level to level', () => { // measured: 0.79, 0.75 and 0.55
    const share = (a: BotLevel, b: BotLevel): number => {
      const r = selfPlay(botSpec, { games: 1000, levels: [a, b], rules: SINGLE, seed: 'bands' });
      return r.wins[0] / (r.wins[0] + r.wins[1]);
    };
    const found = { surgeRipple: share('surge', 'ripple'), swellRipple: share('swell', 'ripple'), surgeSwell: share('surge', 'swell') };
    expect(found.surgeRipple).toBeGreaterThan(0.65);
    expect(found.surgeRipple).toBeLessThan(0.85);
    expect(found.swellRipple).toBeGreaterThan(0.6);
    expect(found.swellRipple).toBeLessThan(0.8);
    expect(found.surgeSwell).toBeGreaterThan(0.5);
    expect(found.surgeSwell).toBeLessThan(0.62);
  }, 600_000);
});
