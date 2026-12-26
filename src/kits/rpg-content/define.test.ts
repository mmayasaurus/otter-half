import { describe, expect, it } from 'vitest';
import { definePack, definePrompts, fx, move, type ChapterPackInput } from './index';
import fixture from './fixture';

const base = { id: 'ch9', chapter: fixture.chapter, region: fixture.region } satisfies Partial<ChapterPackInput>;

describe('definePack', () => {
  it('fills in every list, so nobody checks for undefined', () => {
    const p = definePack({ ...base, encounters: [] });
    for (const key of ['encounters', 'looseEnds', 'moves', 'scenes', 'quests', 'items', 'prompts', 'lootTables', 'oddJobs', 'errands', 'banter'] as const) expect(p[key], key).toEqual([]);
    expect(p.contentV).toBeGreaterThan(0);
  });
  it('infers a band from what is in the untangling, and keeps a written one', () => {
    const own = { settledPct: [50, 60], rounds: [2, 3] } as { settledPct: [number, number]; rounds: [number, number] };
    const bands = Object.fromEntries(definePack({ ...base, encounters: [
      { id: 'zz1-plain', level: 1, foes: ['le-stray-thread'] }, { id: 'zz1-knot', level: 9, foes: ['le-granny-knot'] },
      { id: 'zz1-big', level: 9, foes: [], snarl: 'zz1-snarl' }, { id: 'zz1-own', level: 1, foes: ['le-stray-thread'], band: own },
    ] }).encounters.map((e) => [e.id, e.band]));
    expect(bands['zz1-own']).toEqual(own);
    expect(bands['zz1-knot']).toEqual({ settledPct: [80, 100], rounds: [5, 8] });
    expect(bands['zz1-big']!.settledPct).toEqual([65, 100]);
    expect(bands['zz1-plain']).not.toEqual(bands['zz1-knot']);
  });
  it('puts display words where an index can find them', () => {
    expect(fixture.lines!['look-fx0-the-muddle']).toMatch(/shed/);
    expect(fixture.lines!['settle-fx0-the-muddle']).toMatch(/ladder/);
  });
});

describe('builders', () => {
  it('make plain effects', () => {
    expect(fx.hit(90)).toEqual({ op: 'hit', power: 90 });
    expect(fx.cash('lit')).toEqual({ op: 'cash', mark: 'lit', bonusPct: 50 });
    expect(fx.steady(50, 'party')).toEqual({ op: 'steady', power: 50, to: 'party' });
    expect(move('mv-x', 'X', 'swift', 'hero', [fx.hit(10)], 'Does X.')).toMatchObject({ id: 'mv-x', target: 'hero', card: 'Does X.' });
  });
  it('defaults a prompt to a light one', () => {
    expect(definePrompts([{ id: 'zz1-ask', text: 'What is up?' }])).toMatchObject([{ id: 'zz1-ask', depth: 'sparks' }]);
  });
});
