import { describe, expect, it } from 'vitest';
import type { ExpeditionMap, MapNode, NodeKind } from '@/kits/rpg-engine';
import { buttonFor, costOf, dockState, followKey, followUpOf, forkFrom, forkOutcome, isCoin, pending, resolveEntry, syncOf, waysOf } from './flow';
import type { ButtonInput, DockInput, PendingInput } from './flow';

const DAY = 86_400_000;
describe('resolveEntry', () => {
  const exp = (id: string, status: 'active' | 'done' | 'left', o: { kind?: 'story' | 'far' | 'short'; doneAt?: number } = {}) =>
    ({ id, kind: o.kind ?? 'story' as const, status, startedAt: 1, doneAt: o.doneAt });
  const now = 100 * DAY;
  const go = (exps: ReturnType<typeof exp>[], trips = {}, owed: string[] = []) => resolveEntry(exps, trips, 'a', now, (e) => owed.includes(e.id));
  it('1. an active story comes first', () => {
    expect(go([exp('far', 'active', { kind: 'far' }), exp('s', 'active'), exp('d', 'done', { doneAt: now })], {}, ['d'])).toEqual({ show: 'expedition', id: 's' });
  });
  it('2. then the newest finished one with something left to play', () => {
    expect(go([exp('d1', 'done', { doneAt: now - 5 }), exp('d2', 'done', { doneAt: now }), exp('f', 'active', { kind: 'far' })], {}, ['d1', 'd2'])).toEqual({ show: 'expedition', id: 'd2' });
  });
  it('3. then a summary I have not opened, for two weeks', () => {
    const d = exp('d', 'done', { doneAt: now - 13 * DAY });
    expect(go([d, exp('f', 'active', { kind: 'far' })])).toEqual({ show: 'summary', id: 'd' });
    expect(go([d], { d: { read: { a: 1 } } })).toEqual({ show: 'none' });
    expect(go([d], { d: { read: { b: 1 } } })).toEqual({ show: 'summary', id: 'd' });
    expect(go([{ ...d, doneAt: now - 15 * DAY }])).toEqual({ show: 'none' });
  });
  it('4. then a Far Line', () => {
    expect(go([exp('f', 'active', { kind: 'far' })])).toEqual({ show: 'expedition', id: 'f' });
  });
  it('5. else nothing', () => expect(go([exp('l', 'left')])).toEqual({ show: 'none' }));
});

describe('forks', () => {
  const both = { bothLocked: true, theirsByFray: false };
  it.each([
    ['agreed', { ...both, mine: 'x', theirs: 'x' }, 2, true],
    ['split', { ...both, mine: 'x', theirs: 'y' }, 2, false],
    ['one seal', { bothLocked: false, theirsByFray: false, mine: 'x' }, 2, false],
    ['Fray sealed it', { bothLocked: true, theirsByFray: true, mine: 'x', theirs: 'x' }, 2, false],
    ['only one way', { ...both, mine: 'x', theirs: 'x' }, 1, false],
  ])('%s', (_name, picks, size, want) => expect(syncOf(picks, 'x', size)).toBe(want));
  it('names the winner the same way on both phones', () => {
    const n = { id: 'y', row: 3 };
    const mineOnA = forkOutcome({ ...both, mine: 'x', theirs: 'y' }, n, 2, 'a', 'b');
    const mineOnB = forkOutcome({ ...both, mine: 'y', theirs: 'x' }, n, 2, 'b', 'a');
    expect(mineOnA).toEqual({ k: 'split', row: 3, winner: 'b', other: 'a' });
    expect(mineOnB).toEqual(mineOnA);
    expect(forkOutcome({ ...both, mine: 'y', theirs: 'y' }, n, 2, 'a', 'b')).toEqual({ k: 'agreed', row: 3 });
    expect(forkOutcome({ mine: 'y', bothLocked: false, theirsByFray: false }, n, 2, 'a', 'b')).toBeNull();
    expect(forkOutcome({ ...both, mine: 'q', theirs: 'r' }, n, 2, 'a', 'b')).toBeNull();
  });
  it('calls only the first split a coin', () => {
    expect(isCoin({}, 1)).toBe(true);
    expect(isCoin({ 'split.1.a': 1, 'sync.0': 1 }, 1)).toBe(true);
    expect(isCoin({ 'split.1.a': 1 }, 5)).toBe(false);
  });
});

describe('dockState', () => {
  const base: DockInput = { reveal: false, followUp: false, status: 'active', regrouped: false, sealed: false, ways: 2, cost: 1, banked: 3 };
  const run = (together: boolean, gate: 'open' | 'ready' | 'waiting' | 'released') => ({ run: { together, gate } });
  it.each<[string, Partial<DockInput>, string]>([
    ['1 reveal', { reveal: true, ...run(true, 'waiting') }, 'reveal'],
    ['2 waiting', run(true, 'waiting'), 'together'],
    ['2 released', { ...run(true, 'released'), followUp: true }, 'together'],
    ['3 open run', { ...run(false, 'open'), followUp: true }, 'resume'],
    ['3 both here', run(true, 'ready'), 'resume'],
    ['4 follow-up, even when the expedition is over', { followUp: true, status: 'done' }, 'follow-up'],
    ['5 finished', { status: 'done', regrouped: true }, 'finished'],
    ['6 regrouped', { regrouped: true, sealed: true }, 'regrouped'],
    ['7 sealed', { sealed: true }, 'sealed'],
    ['8 resting', { ways: 1, banked: 0 }, 'resting'],
    ['9 one free way', { ways: 1, banked: 0, cost: 0 }, 'go'],
    ['9 one way', { ways: 1 }, 'go'],
    ['10 fork, Steps or not', { banked: 0 }, 'fork'],
  ])('%s', (_n, over, want) => expect(dockState({ ...base, ...over })).toBe(want));
  it('has nothing to reveal without an open run', () => expect(dockState({ ...base, reveal: true })).toBe('fork'));
});

describe('buttonFor', () => {
  const base: ButtonInput = { nodeId: 'x', ways: ['x', 'y'], openNodeId: null, joinPartner: false, partnerVoted: false, partnerMayPick: false, cost: 1, banked: 2, freeNow: false };
  it.each<[string, Partial<ButtonInput>, unknown]>([
    ['only way', { ways: ['x'] }, { button: 'go', caption: 'uses-step', act: 'open' }],
    ['only way, both here', { ways: ['x'], freeNow: true, cost: 0 }, { button: 'go', caption: 'free', act: 'open' }],
    ['only way, already paid', { ways: ['x'], cost: 0, banked: 0 }, { button: 'go', caption: 'no-step', act: 'open' }],
    ['fork, partner may pick', { partnerMayPick: true }, { button: 'seal', caption: 'both-open', act: 'open' }],
    ['fork, theirs is in', { partnerVoted: true, partnerMayPick: true }, { button: 'seal-see', caption: 'theirs-in', act: 'open' }],
    ['fork, nobody to wait for', {}, { button: 'take', caption: 'uses-step', act: 'open' }],
    ['my pick is this one', { myVote: 'x', resolvesAt: 9 }, { button: 'sealed', caption: 'waits', act: null }],
    ['my pick is another', { myVote: 'y', resolvesAt: 9 }, { button: 'change', caption: 'waits', act: 'open' }],
    ['my pick waited', { myVote: 'x' }, { button: 'take', caption: 'uses-step', act: 'open' }],
    ['no Steps, one way', { ways: ['x'], banked: 0 }, { button: null, caption: 'resting', act: null }],
    ['no Steps, fork', { banked: 0 }, { button: 'vote', caption: 'vote-counts', act: 'vote' }],
    ['no Steps, fork, picked', { banked: 0, myVote: 'x' }, { button: 'sealed', caption: 'vote-counts', act: null }],
    ['open here', { openNodeId: 'x' }, { button: 'back-in', caption: null, act: 'enter' }],
    ['open here, by my partner', { openNodeId: 'x', joinPartner: true }, { button: 'join', caption: null, act: 'enter' }],
    ['open elsewhere', { openNodeId: 'y' }, { button: null, caption: 'elsewhere', act: null }],
    ['out of reach', { ways: ['y'] }, null],
  ])('%s', (_n, over, want) => expect(buttonFor({ ...base, ...over })).toEqual(want));
  it('charges a Step only for a stop alone', () => {
    const f = { partnerHere: false, together: false, far: false, paid: false };
    expect(costOf(f)).toBe(1);
    for (const k of Object.keys(f)) expect(costOf({ ...f, [k]: true })).toBe(0);
  });
});

describe('follow-ups', () => {
  const n = (id: string, row: number, kind: NodeKind, next: string[], tags?: string[]): MapNode => ({ id, row, lane: 1, kind, next, ...(tags ? { tags } : {}) });
  const map: ExpeditionMap = { genV: 1, start: ['a'], finale: 'c', nodes: [
    n('a', 0, 'camp', ['b'], ['then:untangle:enc-1']), n('b', 1, 'untangle', ['c']), n('c', 2, 'snarl', [])] };
  const chapter = { tieupSceneId: 'ch-tie' };
  const run = (id: string, over: Partial<PendingInput['runs'][number]> = {}): PendingInput['runs'][number] =>
    ({ id, defId: 'enc-1', status: 'done', returnTo: '/e', openedAt: 1, origin: { free: true }, outcome: { result: 'settled', bundleKey: 'k' }, ...over });
  const ask = (over: Partial<PendingInput> = {}) => pending({ exp: { map, path: ['a'] }, chapter, tied: false, follow: {}, runs: [], returnTo: '/e', ...over });

  it('reads the tag, then falls back to the tie-up of a Snarl', () => {
    expect(followUpOf(map.nodes[0]!, chapter)).toEqual({ kind: 'untangle', defId: 'enc-1' });
    expect(followUpOf(map.nodes[2]!, chapter)).toEqual({ kind: 'tieup', defId: 'ch-tie' });
    expect(followUpOf(map.nodes[2]!, {})).toBeNull();
    expect(followUpOf(map.nodes[1]!, chapter)).toBeNull();
  });
  it('opens under one name on both phones', () => {
    const p = ask()!;
    expect(followKey('x-1', p)).toBe('then.x-1.a');
    expect(ask({ runs: [run('r1', { status: 'open', outcome: undefined })], follow: { a: 'r1' } })).toMatchObject({ openRunId: 'r1' });
  });
  it('is over once a run of it advanced, whoever opened it', () => {
    expect(ask({ follow: { a: 'r1' }, runs: [run('r1')] })).toBeNull();
    expect(ask({ runs: [run('elsewhere')] })).toBeNull();
    expect(ask({ runs: [run('other', { returnTo: '/somewhere' })] })).not.toBeNull();
  });
  it('stays after a regroup, and the retry has the name rpg-battle gives it', () => {
    const p = ask({ follow: { a: 'r1' }, runs: [run('r1', { outcome: { result: 'regroup', bundleKey: 'k' } })] })!;
    expect(followKey('x-1', p)).toBe('again.r1');
    const again = [run('r1', { outcome: { result: 'regroup', bundleKey: 'k' } }), run('r2', { openedAt: 2 })];
    expect(ask({ follow: { a: 'r1' }, runs: again })).toBeNull();
  });
  it('counts a swept run as played, but a tie-up only when the line is tied', () => {
    expect(ask({ follow: { a: 'gone' } })).toBeNull();
    const top = { exp: { map, path: ['a', 'b', 'c'] }, follow: { a: 'gone', c: 'gone-2' } };
    expect(ask(top)).toMatchObject({ kind: 'tieup', retryOf: 'gone-2' });
    expect(ask({ ...top, tied: true })).toBeNull();
  });
  it('goes on offering an older one when the next stop was opened from elsewhere', () => {
    expect(ask({ exp: { map, path: ['a', 'b'] } })?.node.id).toBe('a');
  });
  it('knows the ways on', () => {
    expect(waysOf({ map, at: null, status: 'active' }).map((x) => x.id)).toEqual(['a']);
    expect(waysOf({ map, at: null, status: 'done' })).toEqual([]);
    expect(forkFrom({ map, at: 'a' }).map((x) => x.id)).toEqual(['b']);
  });
});
