import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, decide, levelCard, selfPlay } from '@/kits/table-bot-kit';
import type { BotLevel } from '@/kits/table-core-kit';
import { BOOK, botSpec, evaluate, turned } from './bot';
import { TIDE } from './content';
import { finishing, game, phaseOf, type GomokuState } from './rules';
import { EXACT, OPEN, QUICK, SWAP, after, start } from './testkit';

// no clock, so a busy machine cannot change an answer
const plays = (s: GomokuState, level: BotLevel, seed: string, spec = botSpec): string => game.encode!(decide(spec, s, s.turn, level, seed, { now: () => 0 }).move);
const seeds = (level: BotLevel): string[] => Array.from({ length: level === 'surge' ? 10 : 50 }, (_, i) => `s${i}`);
/** Surge with a node cap, where only the rules of the answer matter. */
const quick = { ...botSpec, levels: { ...botSpec.levels, surge: { ...botSpec.levels.surge, maxNodes: 400 } } };

/** The same unfinished positions every time, from all three phases. */
function positions(n: number): GomokuState[] {
  let x = 11;
  const pick = (k: number): number => {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    return (x >>> 8) % k;
  };
  return Array.from({ length: n }, (_, i) => {
    let s = start([SWAP, OPEN, { ...QUICK, swap: true }, { ...EXACT, swap: true }][i % 4]!, (i % 2) as 0 | 1);
    for (let left = pick(i % 3 ? 5 : 40); left > 0; left--) {
      const moves = game.legalMoves(s, s.turn);
      const next = game.apply(s, moves[pick(moves.length)]!, s.turn).state;
      if (next.over) break;
      s = next;
    }
    return s;
  });
}

describe('the Tide', () => {
  it.each([...BOT_LEVELS])('at %s it finishes, and blocks what one stone can block', (level) => {
    for (const seed of seeds(level)) {
      expect(plays(after(OPEN, '78 0 79 2 80 4 81'), level, seed)).toBe('82'); // one way to stop it
      expect(plays(after(OPEN, '78 40 79 41 80 42 81 43'), level, seed)).toBe('82'); // win before you block
      expect(['82', '87']).toContain(plays(after(OPEN, '83 0 84 2 85 4 86 6'), level, seed));
    }
  }, 120_000);
  it.each(['swell', 'surge'] as const)('at %s it answers an open three', (level) => {
    for (const seed of seeds(level)) expect(['82', '86']).toContain(plays(after(OPEN, '83 0 84 2 85'), level, seed));
  }, 240_000);
  it('only ever plays legal moves, and the same ones for the same seed', () => {
    const all = positions(100);
    expect(new Set(all.map(phaseOf)).size).toBe(3);
    for (const [i, s] of all.entries()) {
      for (const level of BOT_LEVELS) {
        const code = plays(s, level, `p${i}`, quick);
        expect(game.explainIllegal!(s, game.decode!(code), s.turn)).toBeNull();
        expect(plays(s, level, `p${i}`, quick)).toBe(code);
      }
    }
  }, 240_000);
  it('judges a position the same from both sides', () => {
    for (const s of positions(60)) expect(evaluate(s, 0) + evaluate(s, 1)).toBe(0);
    const four = after(OPEN, '78 0 79 2 80 4 81 6');
    expect(finishing(four.cells, 13, false)[0]).toEqual([82]);
    expect(evaluate(four, 0)).toBe(50_000);
  });
});

describe('its opening', () => {
  it('has only legal entries, whichever way the board is turned', () => {
    for (const size of [13, 9] as const) {
      for (const entry of BOOK[size]) {
        const forms = Array.from({ length: 8 }, (_, way) => entry.map((c) => turned(size, c, way)));
        expect(new Set(forms.map(String)).size).toBeGreaterThan(1);
        for (const form of forms) expect(phaseOf(after({ ...SWAP, size }, form.join(' ')))).toBe('choice');
      }
      expect(new Set(Array.from({ length: 8 }, (_, way) => turned(size, 1, way))).size).toBe(8);
    }
  });
  it('stays with one entry for all three stones', () => {
    for (const size of [13, 9] as const) {
      const known = new Set(BOOK[size].flatMap((e) => Array.from({ length: 8 }, (_, way) => e.map((c) => turned(size, c, way)).join(' '))));
      for (let i = 0; i < 20; i++) {
        let s = start({ ...SWAP, size });
        for (let n = 0; n < 3; n++) s = game.apply(s, game.decode!(plays(s, 'ripple', `o${i}.${n}`)), 0).state;
        expect(known).toContain(s.log.join(' '));
      }
    }
  });
  it('still has an idea after a first stone from somewhere else', () => {
    for (const size of [13, 9] as const) {
      for (let cell = 0; cell < size * size; cell++) {
        const s = after({ ...SWAP, size }, String(cell));
        const next = after({ ...SWAP, size }, `${cell} ${plays(s, 'surge', 'hint')}`);
        expect(game.legalMoves(next, 0)).toContainEqual(game.decode!(plays(next, 'surge', 'hint')));
      }
    }
  });
});

it('gets stronger from Ripple to Swell', () => {
  const r = selfPlay(botSpec, { games: 20, levels: ['swell', 'ripple'], rules: { ...QUICK, swap: true }, seed: 'gomoku' });
  expect(r.unfinished).toBe(0);
  expect(r.wins[0]).toBeGreaterThanOrEqual(15);
}, 240_000);

it('says truthfully how strong each level is', () => {
  expect(levelCard(botSpec, 'ripple').facts).toEqual(expect.arrayContaining([TIDE.ripple, 'Slips on purpose about once in 2 moves.', TIDE.missesThrees, TIDE.all]));
  expect(levelCard(botSpec, 'swell').facts[0]).toBe(TIDE.swell);
  expect(levelCard(botSpec, 'surge').facts).toEqual(expect.arrayContaining([TIDE.surge, 'Never slips on purpose.']));
});
