import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLUNDER_ANY, BOT_LEVELS } from './types';
import type { BotSpec } from './types';
import { TIDE_HONOUR_LINE, TIDE_LINES } from './copy';
import { connectBot, localBot } from './connect';
import { checkSpec, DEFAULT_LEVELS, levelCard, spanOf, tuneLevels } from './levels';
import { alphaBeta } from './strategies/alphaBeta';
import { greedy, ruleBased, switchStrategy, withTuning } from './strategies/simple';
import { fixtures } from './testing';
import { ticSpec } from './testkit';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

describe('tuneLevels', () => {
  it('spreads a patch over fresh defaults', () => {
    const l = tuneLevels({ surge: { depth: 8 } });
    expect(l.surge).toEqual({ ...DEFAULT_LEVELS.surge, depth: 8 });
    expect(l.ripple).toEqual(DEFAULT_LEVELS.ripple);
    expect(l.ripple).not.toBe(DEFAULT_LEVELS.ripple);
    expect(warn).not.toHaveBeenCalled();
  });
  it('clamps to the hard limits, one warning per field', () => {
    const { swell } = tuneLevels({ swell: {
      depth: 900, rollouts: 1, maxNodes: 1, timeBoxMs: 60_000, blunderRate: 0.9, blunderSpan: -4, evalNoise: -1, thinkMs: [9000, -5],
    } });
    expect(swell).toEqual({
      depth: 64, rollouts: 8, maxNodes: 100, timeBoxMs: 1500, blunderRate: 0.5, blunderSpan: 0, evalNoise: 0, thinkMs: [0, 2500],
    });
    expect(warn).toHaveBeenCalledTimes(8);
    expect(String(warn.mock.calls[0]![0])).toMatch(/swell.*depth/);
  });
  it('rounds whole numbers and repairs nonsense', () => {
    const { ripple } = tuneLevels({ ripple: { depth: 2.6, timeBoxMs: NaN, evalNoise: undefined, thinkMs: [NaN, 3] } });
    expect(ripple.depth).toBe(3);
    expect(ripple.timeBoxMs).toBe(DEFAULT_LEVELS.ripple.timeBoxMs);
    expect(ripple.evalNoise).toBe(DEFAULT_LEVELS.ripple.evalNoise);
    expect(ripple.thinkMs).toEqual(DEFAULT_LEVELS.ripple.thinkMs);
  });
  it('derives a missing span from the slip rate', () => {
    const t = { timeBoxMs: 100, evalNoise: 0, thinkMs: [0, 0] as [number, number] };
    expect([0.2, 0.05, 0.04].map((blunderRate) => spanOf({ ...t, blunderRate }))).toEqual([BLUNDER_ANY, 250, 80]);
  });
});

describe('checkSpec', () => {
  it('names the game when a level or strategy is missing', () => {
    const levels = tuneLevels({});
    const noLevel = { ...ticSpec(levels), levels: { ripple: levels.ripple, swell: levels.swell } } as never;
    const noStrategy = { ...ticSpec(levels), strategy: { ripple: ticSpec(levels).strategy } } as never;
    expect(() => localBot(noLevel)).toThrow(/table-fixture-three.*surge/);
    expect(() => connectBot(() => { throw new Error('no'); }, noStrategy)).toThrow(/table-fixture-three.*swell/);
    const onlyPick = { ...ticSpec(levels), strategy: { name: 'mine', describe: () => '', pick: () => ({ cell: 0 }) } } as never;
    expect(() => localBot(onlyPick)).toThrow(/ripple.*needs begin\(\)/);
  });
  it('clamps a hand-written spec once', () => {
    const spec = ticSpec({ ...tuneLevels({}), surge: { ...DEFAULT_LEVELS.surge, timeBoxMs: 9999 } });
    expect(checkSpec(spec).surge.timeBoxMs).toBe(1500);
    checkSpec(spec);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain('table-fixture-three');
  });
});

describe('levelCard', () => {
  it('tells the truth about the default levels', () => {
    const spec = ticSpec(tuneLevels({}));
    const facts = (l: (typeof BOT_LEVELS)[number]) => levelCard(spec, l).facts;
    expect(facts('ripple').join(' ')).toContain('once in 4 ');
    expect(facts('swell').join(' ')).toContain('once in 10 ');
    expect(facts('surge').join(' ')).toContain('once in 50 ');
    expect(facts('surge')[0]).toBe('Looks up to 6 steps ahead.');
    for (const l of BOT_LEVELS) expect(facts(l).at(-1)).toBe(TIDE_HONOUR_LINE);
    expect(levelCard(spec, 'ripple').name).toBe('Ripple');
  });
  it('adds disclosures word for word and drops what does not apply', () => {
    const spec: BotSpec<any, any> = {
      game: fixtures.nim, strategy: greedy({ score: () => 0 }),
      levels: tuneLevels({ surge: { blunderRate: 0, evalNoise: 0 } }),
      disclosures: { surge: ['Counts in threes.'], all: ['Always opens low.'], ripple: ['Forgets things.'] },
    };
    expect(levelCard(spec, 'surge').facts).toEqual([
      'Picks whatever looks best right now.', 'Never slips on purpose.', 'Counts in threes.', 'Always opens low.', TIDE_HONOUR_LINE,
    ]);
  });
  it('quotes what withTuning really applies, however deep it is wrapped', () => {
    const g = greedy<any, any>({ score: () => 0 });
    const card = (strategy: BotSpec<any, any>['strategy'], level: (typeof BOT_LEVELS)[number]) =>
      levelCard({ game: fixtures.nim, strategy, levels: tuneLevels({}) }, level).facts;
    const loose = withTuning(g, { blunderRate: 0.5, evalNoise: 300 });
    expect(card(loose, 'surge')).toEqual(expect.arrayContaining(['Slips on purpose about once in 2 moves.', 'Often misjudges a close call.']));
    expect(card({ ripple: withTuning(g, { blunderRate: 0, evalNoise: 0 }), swell: g, surge: g }, 'ripple').slice(1))
      .toEqual(['Never slips on purpose.', TIDE_HONOUR_LINE]);
    // The innermost patch wins when it runs, so it must win on the card.
    expect(card(withTuning(loose, { blunderRate: 0 }), 'swell')).toContain('Slips on purpose about once in 2 moves.');
    expect(card(withTuning(loose, () => ({ blunderRate: 0 })), 'swell')).toContain('Slips on purpose about once in 2 moves.');
    expect(card({ ...loose, describe: () => 'My own words.' }, 'swell').slice(0, 2)).toEqual(['My own words.', 'Slips on purpose about once in 2 moves.']);
    // Clamped like the real thing, and unknown (so left alone) when it depends on the position.
    expect(card(withTuning(g, { blunderRate: 3 }), 'swell')).toContain('Slips on purpose about once in 2 moves.');
    expect(card(withTuning(g, () => ({ blunderRate: 0 })), 'swell')).toContain('Slips on purpose about once in 10 moves.');
  });
  it('describes every strategy', () => {
    const t = DEFAULT_LEVELS.swell;
    const ab = alphaBeta<any, any>({ evaluate: () => 0 });
    expect(ab.describe({ ...t, depth: 1 })).toBe('Looks one step ahead.');
    expect(withTuning(ab, { depth: 12 }).describe(t)).toBe('Looks up to 12 steps ahead.');
    expect(withTuning(ab, () => ({ depth: 12 })).describe(t)).toBe('Looks up to 4 steps ahead.');
    expect(switchStrategy(() => ab).describe(t)).toBe('Changes its approach as the game goes on.');
    expect(ruleBased(() => 0).describe(t)).toBe('Follows a handful of sensible habits.');
    expect(ruleBased(() => 0, { describe: 'Banks early.' }).describe(t)).toBe('Banks early.');
  });
});

it('has three short status lines for every level', () => {
  for (const lines of [...Object.values(TIDE_LINES.thinking), TIDE_LINES.hint]) {
    expect(new Set(lines).size).toBe(3);
    for (const line of lines) expect(line.split(' ').length).toBeLessThanOrEqual(12);
  }
});
