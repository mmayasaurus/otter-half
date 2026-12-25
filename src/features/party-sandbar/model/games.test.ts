import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { awayOptions, gamesByFamily, quickDips, tagsFor, type AwayInput } from './games';
import { game } from './fixtures';

const eight = Array.from({ length: 8 }, (_, i) => game(`party-g${i}`, { best: i < 3 ? 'together' : i < 6 ? 'both' : 'apart' }));

describe('quickDips', () => {
  it('is the same for the same seed whatever the input order, and differs by seed', () => {
    const ids = (seed: string, list = eight) => quickDips(list, 'apart', rng(seed)).map((g) => g.id);
    expect(ids('day-1')).toEqual(ids('day-1', [...eight].reverse()));
    expect(new Set(['a', 'b', 'c', 'd', 'e'].map((s) => ids(s).join())).size).toBeGreaterThan(1);
  });
  it('shows at most six, tonight-suited first, and only games with a dip', () => {
    const dips = quickDips(eight, 'apart', rng('x'));
    expect(dips).toHaveLength(6);
    expect(dips.slice(0, 5).every((g) => g.best !== 'together')).toBe(true);
    expect(quickDips([game('party-a', { quick: undefined })], 'apart', rng('x'))).toEqual([]);
  });
});

describe('gamesByFamily', () => {
  it('keeps the family order, leaves out empty ones and sorts inside', () => {
    const groups = gamesByFamily([
      game('party-z', { family: 'coop' }),
      game('party-c', { title: 'C', priority: 2 }),
      game('party-b', { title: 'B', best: 'together' }),
      game('party-a', { title: 'D', best: 'apart' }),
    ], 'apart');
    expect(groups.map((g) => g.id)).toEqual(['talk', 'coop']);
    expect(groups[0]!.games.map((g) => g.title)).toEqual(['D', 'B', 'C']);
  });
});

describe('tagsFor', () => {
  it('names time, pace and place, four at most', () => {
    expect(tagsFor(game('party-a', { best: 'together' }), true)).toEqual(['1–10 min', 'anytime', 'live', 'best side by side']);
    expect(tagsFor(game('party-a', { minutes: [5, 5], paces: ['live'], best: 'apart', solo: true }), true)).toEqual(['5 min', 'live', 'great apart', 'solo ok']);
    expect(tagsFor(game('party-a', { paces: ['async', 'live', 'one-phone'], solo: true }), true)).toHaveLength(4);
  });
  it('always says "needs two" to someone who is alone', () => {
    expect(tagsFor(game('party-a', { paces: ['async', 'live', 'one-phone'], best: 'together' }), false)).toEqual(['1–10 min', 'anytime', 'live', 'needs two']);
    expect(tagsFor(game('party-a', { solo: true }), false)).not.toContain('needs two');
  });
});

describe('awayOptions', () => {
  const ctx = (over: Partial<AwayInput> = {}): AwayInput => ({
    games: eight, setting: 'apart', rand: rng('d'), paired: true, canBank: () => true, hasSlots: true, hasKeepsakes: true, ...over,
  });
  const kinds = (c: AwayInput) => awayOptions(c).map((o) => o.kind);

  it('lists what applies, in order', () => {
    const solo = [...eight, game('party-solo', { solo: true })];
    expect(kinds(ctx({ games: solo }))).toEqual(['bubble', 'bottle', 'solo', 'shelf']);
    expect(kinds(ctx())).toEqual(['bubble', 'bottle', 'shelf']);
    expect(kinds(ctx({ canBank: () => false }))).toEqual(['bottle', 'shelf']);
  });
  it('never offers the same game twice', () => {
    expect(kinds(ctx({ games: [game('party-only', { solo: true })] }))).toEqual(['bubble', 'bottle', 'shelf']);
  });
  it('offers the first bankable dip of the day', () => {
    const first = quickDips(eight, 'apart', rng('d'))[0]!.id;
    expect(awayOptions(ctx())[0]).toMatchObject({ kind: 'bubble', moduleId: first });
    expect(awayOptions(ctx({ canBank: (id) => id !== first }))[0]).not.toMatchObject({ moduleId: first });
  });
  it('leaves no bubble without a partner', () => {
    expect(kinds(ctx({ paired: false }))).toEqual(['bottle', 'shelf']);
  });
  it('always finds two to four', () => {
    for (const paired of [true, false]) for (const hasSlots of [true, false]) for (const hasKeepsakes of [true, false]) {
      for (const games of [[], eight, [game('party-s', { solo: true })]]) for (const can of [true, false]) {
        const n = awayOptions(ctx({ paired, hasSlots, hasKeepsakes, games, canBank: () => can }));
        expect(n.length).toBeGreaterThanOrEqual(2);
        expect(n.length).toBeLessThanOrEqual(4);
        expect(new Set(n.map((o) => o.kind)).size).toBe(n.length);
      }
    }
  });
});
