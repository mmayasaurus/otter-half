import { describe, expect, it } from 'vitest';
import { TABLE_CAPS, TABLE_CATALOG, availableModes, catalogEntry, payFor } from './catalog';
import { MESSAGES, REACTIONS, RULE_NAME_IDEAS, feedCopy, overCopy, turnCopy } from './copy';

describe('the catalog', () => {
  it('has 28 games with unique ids', () => {
    expect(TABLE_CATALOG).toHaveLength(28);
    expect(new Set(TABLE_CATALOG.map((e) => e.id)).size).toBe(28);
  });
  it.each(TABLE_CATALOG.map((e) => [e.id, e] as const))('%s is well formed', (id, e) => {
    expect(id).toMatch(/^table-[a-z0-9-]+$/);
    expect(e.blurb).toMatch(/\.$|\?$/);
    expect(e.presets[0]).toEqual({ id: 'classic', title: id === 'table-deciders' ? 'Pig to 50' : 'Classic', kind: 'classic' });
    expect(e.presets.filter((p) => p.kind === 'classic')).toHaveLength(1);
    expect(new Set(e.presets.map((p) => p.id)).size).toBe(e.presets.length);
    for (const p of e.presets) {
      if (p.id === 'quick') expect(p.kind).toBe('quick');
      expect(p).not.toHaveProperty('later');
      if (p.blurb !== undefined) expect(p.blurb).toMatch(/[.?]$/);
    }
    expect([1, 2, 3]).toContain(e.weight);
    expect(e.minutes[0]).toBeLessThanOrEqual(e.minutes[1]);
    if (e.modes.includes('team')) expect(e.hidden).toBe(false);
    expect(e.modes).toContain('partner');
  });
  it('says what a preset is worth, falling back to the game', () => {
    expect(payFor('table-go')).toEqual({ weight: 3, minCommitsEach: 10 });
    expect(payFor('table-go', 'quick')).toEqual({ weight: 1, minCommitsEach: 2 });
    expect(payFor('table-go', 'first-three')).toEqual({ weight: 1, minCommitsEach: 5 });
    expect(payFor('table-dots-boxes', 'quick')).toEqual({ weight: 1, minCommitsEach: 6 }); // a whole small game can end with 7
    expect(payFor('table-go', 'made-up')).toEqual({ weight: 3, minCommitsEach: 10 });
    expect(() => payFor('table-nope')).toThrow();
  });
  it('lists only presets that ship', () => {
    const ids = (id: string) => catalogEntry(id).presets.map((p) => p.id);
    expect(ids('table-gin-rummy')).toEqual(['classic', 'quick', 'one-hand']);
    expect(ids('table-yacht')).toEqual(['classic']);
    expect(catalogEntry('table-golf').best).toBe('low');
  });
  it('offers only modes this build can do', () => {
    expect(availableModes('table-chess')).toEqual(['partner', 'solo']);
    expect(TABLE_CAPS.team || TABLE_CAPS.tabletop).toBe(false);
    expect(() => catalogEntry('table-nope')).toThrow('not in the table catalog');
  });
});

describe('copy', () => {
  it('has eight reactions and twelve short rule names', () => {
    expect(REACTIONS).toHaveLength(8);
    expect(new Set(REACTIONS.map((r) => r.id)).size).toBe(8);
    expect(RULE_NAME_IDEAS).toHaveLength(12);
    for (const name of RULE_NAME_IDEAS) expect(name.length).toBeLessThanOrEqual(24);
  });
  it('words the turn item for each situation', () => {
    const i = { title: 'Reversi', name: 'Sam' };
    expect(turnCopy({ ...i, why: 'fresh' })).toEqual({ title: 'Your turn in Reversi', body: 'Sam set up a new game.' });
    expect(turnCopy({ ...i, scores: [12, 9] }).body).toBe('Sam made a move · 12 – 9');
    expect(turnCopy({ ...i, scores: [12, 9], note: true }).body).toBe('Sam made a move and left a postcard.');
    expect(turnCopy(i).body).toBe('Sam made a move.');
    expect(turnCopy({ ...i, why: 'granted' }).body).toMatch(/said yes/);
    expect(turnCopy({ ...i, why: 'plain', scores: [1, 2] })).toEqual({ title: 'Your turn in Reversi' });
  });
  it('never says who lost or who kept whom waiting', () => {
    const all = [
      ...(['you-won', 'they-won', 'draw', 'together', 'called', 'called-off'] as const).flatMap((k) => Object.values(overCopy(k, { title: 'T', name: 'N' }))),
      ...Object.values(MESSAGES).map((m) => (typeof m === 'string' ? m : m('N'))), feedCopy.win('T', 'N', [1, 2]), feedCopy.draw('T'),
    ].join('\n');
    expect(all).not.toMatch(/you lost|forfeit|waiting for you|days/i);
  });
});
