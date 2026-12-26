import { describe, expect, it } from 'vitest';
import type { PickAction, PickCtx, PickDoc } from '../types';
import { ANA, BO, decided, pickOf, T0 } from './fixtures';
import { howLine, runnerUpLine } from './lines';
import { applyPick, createPick, resolveRunoff, resolveSwipe, spinPatch, strikesAllowed, survivors } from './pick';
import { clamHiding, tideOutcome } from './tide';

const ctx = (me: string, now = T0 + 60_000): PickCtx => ({ me, partner: me === ANA ? BO : ANA, now, nonce: `n-${me}` });
const roles = { lister: ANA, striker: BO };
const names = { me: ANA, myName: 'Ana', partnerName: 'Bo' };

describe('createPick', () => {
  const base = { question: 'Dinner?', emoji: '🍜', options: ['A1', 'B2', 'C3'].map((title) => ({ title })) };
  it('starts each way of deciding at its first stage', () => {
    const make = (n: object): PickDoc => createPick({ ...base, mode: 'swipe', ...n }, { me: ANA, partner: BO, now: T0 });
    expect(make({})).toMatchObject({ stage: 'swipe', order: ['o01', 'o02', 'o03'], by: ANA, movedAt: T0 });
    expect(make({ mode: 'strike' })).toMatchObject({ stage: 'strike', strike: { lister: ANA, striker: BO } });
    expect(make({ mode: 'strike', lister: BO })).toMatchObject({ stage: 'list', order: [], strike: { lister: BO, striker: ANA } });
    expect(make({ mode: 'tide', tool: 'clams', best3: true }).tide).toEqual({ tool: 'clams' });
    expect(JSON.stringify(make({}))).not.toContain('null');
    expect(Object.values(make({}))).not.toContain(undefined);
  });
});

describe('strike-out', () => {
  const at = (patch: Partial<PickDoc>) => pickOf({ mode: 'strike', strike: roles, ...patch });
  it('runs list, strike, choose', () => {
    const listed = applyPick(at({ stage: 'list', options: {}, order: [] }), { type: 'list', options: [{ title: 'X' }, { title: 'Y' }, { title: 'Z' }, { title: 'Q' }] }, ctx(ANA))!;
    expect(listed).toMatchObject({ stage: 'strike', order: ['o01', 'o02', 'o03', 'o04'], lastNonce: 'n-mem-ana' });
    const struck = applyPick({ id: 'p', ...listed }, { type: 'strike', ids: ['o03', 'o01'] }, ctx(BO))!;
    expect(struck).toMatchObject({ stage: 'choose', strike: { struck: ['o01', 'o03'], struckBy: BO } });
    expect(survivors(struck)).toEqual(['o02', 'o04']);
    const end = applyPick({ id: 'p', ...struck }, { type: 'choose', id: 'o04' }, ctx(ANA))!;
    expect(end).toMatchObject({ status: 'decided', result: { winner: 'o04', via: 'chosen', by: ANA } });
    expect(end.strike).toEqual(struck.strike);
  });
  it('lets the tide step in for either of you', () => {
    const tide = applyPick(at({ stage: 'strike' }), { type: 'tide-strike' }, ctx(ANA))!;
    expect(tide.strike).toMatchObject({ struckBy: 'tide' });
    expect(tide.strike?.struck).toHaveLength(2);
    const end = applyPick({ id: 'pick-1', ...tide }, { type: 'tide-choose' }, ctx(BO))!;
    expect(survivors(tide)).toContain(end.result!.winner);
    expect(end.result?.via).toBe('tide-choice');
  });
  it('swaps the roles when the striker would rather list', () => {
    expect(applyPick(at({ stage: 'list' }), { type: 'swap-roles' }, ctx(BO))?.strike).toEqual({ lister: BO, striker: ANA });
  });
  it('always leaves two', () => {
    expect([3, 4, 5].map(strikesAllowed)).toEqual([1, 2, 2]);
    expect(applyPick(at({ stage: 'strike', }), { type: 'strike', ids: [] }, ctx(BO))?.stage).toBe('choose');
  });
  it('refuses the wrong person, too many strikes, repeats and unknown ids', () => {
    const no: [Partial<PickDoc>, PickAction, string][] = [
      [{ stage: 'strike' }, { type: 'strike', ids: ['o01'] }, ANA],
      [{ stage: 'strike' }, { type: 'strike', ids: ['o01', 'o02', 'o03'] }, BO],
      [{ stage: 'strike' }, { type: 'strike', ids: ['o01', 'o01'] }, BO],
      [{ stage: 'strike' }, { type: 'strike', ids: ['o09'] }, BO],
      [{ stage: 'strike' }, { type: 'tide-strike' }, BO],
      [{ stage: 'strike' }, { type: 'choose', id: 'o01' }, ANA],
      [{ stage: 'choose', strike: { ...roles, struck: ['o01'] } }, { type: 'choose', id: 'o01' }, ANA],
      [{ stage: 'choose', strike: { ...roles, struck: ['o01'] } }, { type: 'choose', id: 'o02' }, BO],
      [{ stage: 'choose' }, { type: 'tide-choose' }, ANA],
      [{ stage: 'choose' }, { type: 'strike', ids: [] }, BO],
      [{ stage: 'list' }, { type: 'list', options: [{ title: 'a' }, { title: 'b' }] }, ANA],
      [{ stage: 'list' }, { type: 'list', options: [{ title: 'a' }, { title: 'b' }, { title: 'c' }] }, BO],
      [{ stage: 'list' }, { type: 'swap-roles' }, ANA],
    ];
    for (const [patch, action, who] of no) expect(applyPick(at(patch), action, ctx(who)), `${patch.stage} ${action.type}`).toBeNull();
    const three = pickOf({ mode: 'strike', stage: 'strike', strike: roles, titles: ['a', 'b', 'c'] });
    expect(applyPick(three, { type: 'strike', ids: ['o01', 'o02'] }, ctx(BO))).toBeNull();
  });
});

describe('swipe', () => {
  const halves = { swipe: { [ANA]: 1, [BO]: 2 } };
  it('has four endings, whatever order the matches arrive in', () => {
    expect(resolveSwipe(['o02'], ['o02', 'o03'])).toEqual({ to: 'decided', winner: 'o02' });
    expect(resolveSwipe(['o04', 'o02'], [])).toEqual({ to: 'runoff', finalists: ['o02', 'o04'], near: false });
    expect(resolveSwipe(['o02', 'o04'], [])).toEqual(resolveSwipe(['o04', 'o02'], []));
    expect(resolveSwipe([], ['o05', 'o01'])).toEqual({ to: 'runoff', finalists: ['o01', 'o05'], near: true });
    expect(resolveSwipe([], [])).toEqual({ to: 'none' });
  });
  it('resolves only with both halves in, and only once', () => {
    const go: PickAction = { type: 'resolve-swipe', main: ['o02'], near: [] };
    expect(applyPick(pickOf({ halves: { swipe: { [ANA]: 1 } } }), go, ctx(ANA))).toBeNull();
    const first = applyPick(pickOf({ halves }), go, ctx(ANA))!;
    expect(first).toMatchObject({ status: 'decided', result: { via: 'match', winner: 'o02' } });
    expect(applyPick({ id: 'pick-1', ...first }, go, ctx(BO))).toBeNull();
    const run = applyPick(pickOf({ halves }), { type: 'resolve-swipe', main: ['o03', 'o01'], near: [] }, ctx(ANA))!;
    expect(run).toMatchObject({ stage: 'runoff', finalists: ['o01', 'o03'], near: false, halves });
    expect(applyPick({ id: 'pick-1', ...run }, go, ctx(BO))).toBeNull();
  });
  it('takes a match early, but only a real one', () => {
    expect(applyPick(pickOf(), { type: 'match', id: 'o02', matches: ['o02'] }, ctx(BO))?.result).toMatchObject({ via: 'match', winner: 'o02', by: BO });
    expect(applyPick(pickOf(), { type: 'match', id: 'o02', matches: ['o01'] }, ctx(BO))).toBeNull();
  });
  it('goes ahead alone only while my half is in and yours is not', () => {
    const solo: PickAction = { type: 'solo', id: 'o03' };
    expect(applyPick(pickOf({ halves: { swipe: { [ANA]: 1 } } }), solo, ctx(ANA))?.result).toMatchObject({ via: 'solo', by: ANA });
    expect(applyPick(pickOf({ halves: { swipe: { [ANA]: 1 } } }), solo, ctx(BO))).toBeNull();
    expect(applyPick(pickOf({ halves }), solo, ctx(ANA))).toBeNull();
    expect(applyPick(pickOf({ halves: { swipe: { [ANA]: 1 } } }), { type: 'solo', id: 'o99' }, ctx(ANA))).toBeNull();
  });
  it('lets the tide pick when nothing crossed', () => {
    const p = applyPick(pickOf({ stage: 'none' }), { type: 'tide-pick' }, ctx(ANA))!;
    expect(p).toMatchObject({ status: 'decided', stage: 'none', result: { via: 'tide-choice' } });
  });
});

describe('runoff', () => {
  const F = ['o01', 'o02', 'o03'];
  it('finds a clear winner, and says when you both put it first', () => {
    expect(resolveRunoff('p', F, ['o02', 'o01'], ['o02', 'o03'])).toMatchObject({ winner: 'o02', via: 'overlap', bothFirst: true });
  });
  it('breaks a tie the same way on both phones', () => {
    const ab = resolveRunoff('p', ['o01', 'o02'], ['o01'], ['o02']);
    expect(ab.via).toBe('overlap-tide');
    expect(resolveRunoff('p', ['o01', 'o02'], ['o02'], ['o01'])).toEqual(ab);
    const apart = resolveRunoff('q', F, ['o01'], ['o02']);
    expect(F).toContain(apart.winner);
    expect(resolveRunoff('q', F, ['o02'], ['o01'])).toEqual(apart);
  });
  it('names a runner-up only when it is mutual', () => {
    const r = resolveRunoff('p', F, ['o01', 'o02', 'o03'], ['o01', 'o02', 'o03']);
    expect(r).toMatchObject({ winner: 'o01', runnerUp: 'o02' });
    expect(r.margin).toBeGreaterThan(0);
    expect(resolveRunoff('p', F, ['o01', 'o02'], ['o01', 'o03']).runnerUp).toBeUndefined();
  });
  it('writes it with both halves only, and one finalist needs no order', () => {
    const near = pickOf({ stage: 'runoff', near: true, finalists: ['o03'] });
    expect(applyPick(near, { type: 'resolve-runoff', a: ['o03'], b: ['o03'] }, ctx(ANA))).toBeNull();
    expect(applyPick(near, { type: 'near', id: 'o03' }, ctx(ANA))?.result?.via).toBe('near');
    expect(applyPick(near, { type: 'near', id: 'o01' }, ctx(ANA))).toBeNull();
    expect(applyPick(near, { type: 'not-tonight' }, ctx(BO))?.stage).toBe('none');
    const two = pickOf({ stage: 'runoff', finalists: ['o01', 'o03'], halves: { runoff: { [ANA]: 1, [BO]: 1 } } });
    expect(applyPick(two, { type: 'not-tonight' }, ctx(BO))).toBeNull();
    expect(applyPick(two, { type: 'near', id: 'o01' }, ctx(BO))).toBeNull();
    expect(applyPick(two, { type: 'resolve-runoff', a: ['o03'], b: ['o03'] }, ctx(ANA))?.result).toMatchObject({ winner: 'o03', bothFirst: true });
    expect(['o01', 'o03']).toContain(applyPick(two, { type: 'tide-pick' }, ctx(ANA))?.result?.winner);
  });
  it('ignores late halves of an earlier stage', () => {
    const p = pickOf({ stage: 'runoff', finalists: ['o01', 'o03'], halves: { swipe: { [ANA]: 1, [BO]: 1 } } });
    expect(applyPick(p, { type: 'resolve-runoff', a: ['o01'], b: ['o01'] }, ctx(ANA))).toBeNull();
  });
});

describe('the tide', () => {
  it('writes the same answer whoever spins', () => {
    const p = pickOf({ mode: 'tide', stage: 'tide', tide: { tool: 'wheel' } });
    const a = spinPatch(p, { me: ANA, now: 1 });
    expect(spinPatch(p, { me: BO, now: 2 }).result.winner).toBe(a.result.winner);
    expect(a.result.winner).toBe(tideOutcome(p).winner);
    expect(spinPatch(p, { me: ANA, now: 1 }, 'before').redoOf).toBe('before');
  });
  it('opens the clam that was tapped, through the guard', () => {
    const p = pickOf({ mode: 'tide', stage: 'tide', tide: { tool: 'clams' } });
    const end = applyPick(p, { type: 'clam', slot: 3, redoOf: 'x' }, ctx(BO))!;
    expect(end).toMatchObject({ status: 'decided', redoOf: 'x', tide: { slot: 3, spunBy: BO }, result: { winner: clamHiding(p)[3] } });
    for (const slot of [-1, 5, 1.5]) expect(applyPick(p, { type: 'clam', slot }, ctx(BO))).toBeNull();
    expect(applyPick({ ...p, tide: { tool: 'wheel' } }, { type: 'clam', slot: 1 }, ctx(BO))).toBeNull();
  });
});

describe('ending', () => {
  it('puts away and brings back at the same stage', () => {
    const away = applyPick(pickOf({ stage: 'none' }), { type: 'shelve' }, ctx(ANA))!;
    expect(away).toMatchObject({ status: 'shelved', stage: 'none', shelvedAt: T0 + 60_000 });
    const back = applyPick({ id: 'p', ...away }, { type: 'restore' }, ctx(BO))!;
    expect(back).toMatchObject({ status: 'open', stage: 'none' });
    expect('shelvedAt' in back).toBe(false);
    expect(applyPick({ id: 'p', ...away, nextId: 'q' }, { type: 'restore' }, ctx(BO))).toBeNull();
  });
  it('does nothing to a pick that is over', () => {
    const actions: PickAction[] = [
      { type: 'shelve' }, { type: 'match', id: 'o01', matches: ['o01'] }, { type: 'tide-pick' }, { type: 'restore' },
      { type: 'tide-strike' }, { type: 'clam', slot: 0 }, { type: 'resolve-swipe', main: ['o01'], near: [] },
    ];
    for (const a of actions) expect(applyPick(decided(), a, ctx(ANA)), a.type).toBeNull();
    for (const a of actions.filter((x) => x.type !== 'restore')) expect(applyPick(pickOf({ status: 'shelved' }), a, ctx(ANA)), a.type).toBeNull();
  });
  it('never changes the pick it was given', () => {
    const p = Object.freeze(pickOf({ mode: 'strike', stage: 'strike', strike: Object.freeze({ ...roles }) }));
    expect(() => applyPick(p, { type: 'strike', ids: ['o01'] }, ctx(BO))).not.toThrow();
    expect('id' in applyPick(p, { type: 'strike', ids: ['o01'] }, ctx(BO))!).toBe(false);
  });
});

describe('the words', () => {
  it('says how it was decided, for each way', () => {
    const line = (r: object, patch: object = {}): string => howLine(decided(r, patch), names);
    expect(line({ via: 'match' })).toBe('You both said yes.');
    expect(line({ via: 'overlap', bothFirst: true })).toBe('You both put this first.');
    expect(line({ via: 'chosen' }, { strike: { ...roles, struckBy: 'tide' } })).toBe("You had the last word. The tide did Bo's striking.");
    expect(line({ via: 'chosen' }, { strike: { lister: BO, striker: ANA, struckBy: 'tide' } })).toBe('Bo had the last word. The tide did your striking.');
    expect(line({ via: 'solo', by: BO })).toBe('Bo went ahead with this one.');
    expect(line({ via: 'tide' }, { tide: { tool: 'coin', best3: true } })).toBe('Two out of three.');
    expect(line({ via: 'tide' }, { tide: { tool: 'clams', spunBy: BO } })).toBe("Bo's clam knew.");
    expect(line({ via: 'tide-choice' }, { stage: 'runoff' })).toBe('All good options, so the tide picked.');
    expect(line({ via: 'tide-choice' }, { stage: 'choose' })).toBe('The tide had the last word.');
    expect(line({ via: 'tide-choice' }, { stage: 'none' })).toBe('Nothing crossed, so the tide stepped in.');
  });
  it('words the margin', () => {
    const by = (margin: number): string | null => runnerUpLine(decided({ runnerUp: 'o02', margin }));
    expect([0, 1, 2, 3, 5].map(by)).toEqual([
      'Runner-up, by a whisker: Soup', 'Runner-up, by a whisker: Soup', 'Runner-up, by a paw: Soup',
      'Runner-up, by a clear stretch: Soup', 'Runner-up, by a clear stretch: Soup',
    ]);
    expect(runnerUpLine(decided())).toBeNull();
  });
});
