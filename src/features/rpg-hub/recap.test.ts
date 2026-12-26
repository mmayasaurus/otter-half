import { describe, expect, it } from 'vitest';
import type { YarnEntry } from '@/kits/rpg-engine';
import { quietCursor, recapView, yarnFacts } from './recap';
import type { RecapInput } from './recap';

let n = 0;
const e = (by: string, kind: string, at: number, data: YarnEntry['data'] = {}): YarnEntry => ({ id: `y${n++}`, at, by, kind, chapterId: 'ch0', data: { defId: 'x', ...data } });
const view = (entries: YarnEntry[], over: Partial<RecapInput> = {}) => recapView({
  entries, recapAt: 10, meId: 'me', partnerId: 'you', items: [], levelNow: 3, levelSeen: 3, names: { me: 'Mo', you: 'Pip' },
  label: (id) => ({ 'sk-bow': 'Quick Bow', x: 'The Tea Tin' })[id], ...over,
});

describe('recapView', () => {
  it('is a gift about a partner, and nothing without one', () => {
    expect(view([])).toBeNull();
    expect(view([e('me', 'run.scene', 20), e('both', 'line.tied', 21), e('fray', 'fray.held', 22)])).toBeNull();
    expect(view([e('you', 'run.scene', 9)])).toBeNull();
    expect(view([e('you', 'run.scene', 20)], { partnerId: null })).toBeNull();
    const v = view([e('you', 'run.scene', 20), e('both', 'line.tied', 25), e('me', 'run.camp', 5)])!;
    expect(v.lines.length).toBeGreaterThan(0);
    expect(v.lines.length).toBeLessThanOrEqual(3);
    expect(v.lines.join(' ')).not.toMatch(/[{}]/);
    expect(v).toMatchObject({ cursor: 25, kitbag: false });
    expect(v.level).toBeUndefined();
  });
  it('moves the cursor by itself for news that is mine or ours', () => {
    expect(quietCursor([e('me', 'run.scene', 20), e('both', 'line.tied', 30)], 10, 'you')).toBe(30);
    expect(quietCursor([e('me', 'run.scene', 20), e('you', 'run.scene', 15)], 10, 'you')).toBeNull();
    expect(quietCursor([e('me', 'run.scene', 9)], 10, 'you')).toBeNull();
    expect(quietCursor([e('me', 'run.scene', 20)], 10, null)).toBe(20);
  });
  it('leaves a new Tender to the card that is all about them', () => {
    expect(view([e('you', 'hero.sworn', 20)])).toBeNull();
    expect(quietCursor([e('you', 'hero.sworn', 20)], 10, 'you')).toBe(20);
    expect(quietCursor([e('you', 'hero.sworn', 20), e('you', 'run.scene', 21)], 10, 'you')).toBeNull();
    const played = e('you', 'run.scene', 21); // the wording hangs on the entry's id, so both views get the same one
    expect(view([e('you', 'hero.sworn', 20), played])!.lines).toEqual(view([played])!.lines);
  });
  it('best roll: the highest flourish, plain words without its numbers', () => {
    const roll = (at: number, total?: number) => e('you', 'run.scene', at, { band: 'flourish', trait: 'wits', ...(total ? { total } : {}) });
    expect(view([roll(20, 12), roll(21, 14), roll(22, 13)])!.best).toBe('Best roll: a flourish on Wits, 14 on the dice.');
    expect(view([roll(20)])!.best).toBe('Best roll: a flourish. Somebody wrote it down.');
    expect(view([e('me', 'run.scene', 21, { band: 'flourish' }), e('you', 'run.camp', 20)])!.best).toBeUndefined();
  });
  it('biggest tug, when nothing was rolled', () => {
    expect(view([e('you', 'run.untangle', 20, { best: 31 }), e('you', 'run.knotty', 21, { best: 47 })])!.best).toBe('Biggest tug: 47 in one go.');
  });
  it('funniest setback, with or without its line', () => {
    expect(view([e('you', 'run.scene', 20, { band: 'setback', line: 'The gull kept the hat.' })])!.setback).toBe('Funniest setback: The gull kept the hat.');
    expect(view([e('you', 'run.regroup', 20)])!.setback).toContain('great dignity');
    expect(view([e('you', 'run.scene', 20, { band: 'clean' })])!.setback).toBeUndefined();
  });
  it('Fray: on my orders, by the rule, or simply there', () => {
    const held = (data: YarnEntry['data']) => e('you', 'fray.held', 20, data);
    expect(view([held({ frayFor: 'me', frayRule: 2, fraySkill: 'sk-bow' })])!.fray).toContain('Standing Order 2, Quick Bow.');
    expect(view([held({ frayFor: 'me', frayRule: 2, fraySkill: 'odd-id' })])!.fray).toBe('Fray followed your Standing Order 2 to the letter.');
    expect(view([held({ frayFor: 'you', frayRule: 2 })])!.fray).toBeUndefined();
    expect(view([e('you', 'run.snarl', 20, { fray: 1, result: 'cleared' })])!.fray).toContain('certificate');
    expect(view([e('you', 'run.snarl', 20, { fray: 1, result: 'regroup' })])!.fray).toBeUndefined();
  });
  it('the Kitbag and the level', () => {
    const item = (ownerId: string, foundBy: string, foundAt: number) => ({ ownerId, foundBy, foundAt });
    const news = [e('you', 'run.scene', 20)];
    expect(view(news, { items: [item('me', 'you', 20)] })!.kitbag).toBe(true);
    expect(view(news, { items: [item('me', 'me', 20), item('you', 'you', 20), item('me', 'you', 10)] })!.kitbag).toBe(false);
    expect(view(news, { levelNow: 4 })!.level).toBe(4);
  });
  it('reads odd data without a word', () => {
    expect(yarnFacts(e('you', 'run.scene', 1, { band: 3, total: 'x', best: Number.NaN, line: '' }))).toEqual({});
    expect(yarnFacts({ ...e('you', 'x', 1), data: undefined } as unknown as YarnEntry)).toEqual({});
  });
});
