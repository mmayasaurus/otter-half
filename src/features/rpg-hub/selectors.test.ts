import { describe, expect, it } from 'vitest';
import type { ContentIndex, NodeKind } from '@/kits/rpg-engine';
import type { QuestDoc, RunDoc, SealDoc } from '@/kits/rpg-save';
import { contentLabel, halvesForMe, pendingFollowUp, readDocs, slateItems, titleOf, wroteOrders } from './selectors';

const defs: Record<string, unknown> = {
  'scene:tea': { title: 'Tea at Dusk' }, 'looseEnd:odd-sock': { name: 'Odd Sock' }, 'snarl:knot': { name: 'The Harbor Knot' },
  'encounter:one': { foes: ['odd-sock'] }, 'encounter:two': { foes: ['odd-sock', 'later'] }, 'encounter:big': { foes: [], snarl: 'knot' },
  'oddJob:gulls': { title: 'Count the gulls' }, 'skill:bow': { name: 'Quick Bow' },
};
const index = { get: (kind: string, id: string) => defs[`${kind}:${id}`] } as unknown as ContentIndex;
const run = (id: string, over: object = {}): RunDoc => ({
  id, kind: 'scene', defId: 'turn', origin: { free: true }, returnTo: '/f/rpg-expedition/e/x', status: 'open', together: false, openedBy: 'me', openedAt: 10, ...over,
}) as unknown as RunDoc;

it('names of things, or nothing when the content is not here', () => {
  expect(titleOf(index, 'scene', 'tea')).toBe('Tea at Dusk');
  expect(titleOf(index, 'untangle', 'one')).toBe('Odd Sock');
  expect(titleOf(index, 'knotty', 'two')).toBe('Odd Sock and friends');
  expect(titleOf(index, 'snarl', 'big')).toBe('The Harbor Knot');
  expect(titleOf(index, 'snarl', 'knot')).toBe('The Harbor Knot');
  expect(titleOf(index, 'camp', 'tea')).toBeUndefined();
  expect(titleOf(null, 'scene', 'tea')).toBeUndefined();
  expect(contentLabel(index, 'bow')).toBe('Quick Bow');
  expect(contentLabel(index, 'nobody')).toBeUndefined();
});

it('leaves out what is sealed, odd or from a newer build', () => {
  expect(readDocs('runs', [{ data: null }, { data: { v: 99 } }, { data: {} }, { data: { v: 1, id: 'r' } }])).toEqual([{ v: 1, id: 'r' }]);
});

describe('the second half of a stop', () => {
  const of = (kind: NodeKind, tags: string[] = [], over: Partial<Parameters<typeof pendingFollowUp>[0]> = {}) => pendingFollowUp({
    expedition: { id: 'x', path: ['n1'], map: { nodes: [{ id: 'n1', row: 0, lane: 0, kind, defId: 'd', next: [], tags }] } } as never,
    runs: [], follow: {}, tieupSceneId: 'tie', lineTied: false, returnTo: '/f/rpg-expedition/e/x', ...over,
  });
  it('comes from a tag, or from a Snarl', () => {
    expect(of('camp', ['then:scene:turn'])).toEqual({ nodeId: 'n1', kind: 'scene', defId: 'turn' });
    expect(of('snarl')).toEqual({ nodeId: 'n1', kind: 'tieup', defId: 'tie' });
    expect(of('snarl', [], { lineTied: true })).toBeNull();
    expect(of('snarl', [], { tieupSceneId: undefined })).toBeNull();
    expect(of('scene')).toBeNull();
    expect(pendingFollowUp({ expedition: undefined, runs: [], follow: {}, tieupSceneId: 'tie', lineTied: false, returnTo: '' })).toBeNull();
  });
  it('is over once a run of it is, and not after a regroup', () => {
    const then = ['then:scene:turn'];
    expect(of('camp', then, { runs: [run('r')], follow: { n1: 'r' } })).toMatchObject({ openRunId: 'r' });
    expect(of('camp', then, { runs: [run('r', { status: 'done', outcome: { result: 'cleared' } })], follow: { n1: 'r' } })).toBeNull();
    expect(of('camp', then, { runs: [run('r', { status: 'done', outcome: { result: 'regroup' } })], follow: { n1: 'r' } })).not.toBeNull();
    // the retry is another run with the same scene
    expect(of('camp', then, { runs: [run('r', { status: 'done', outcome: { result: 'regroup' } }), run('s', { openedAt: 20 })], follow: { n1: 'r' } })).toMatchObject({ openRunId: 's' });
    expect(of('camp', then, { follow: { n1: 'swept' } })).toBeNull();
    expect(of('snarl', [], { follow: { n1: 'swept' } })).toMatchObject({ kind: 'tieup' });
    expect(of('camp', then, { runs: [run('other', { defId: 'else', status: 'done', outcome: { result: 'cleared' } })] })).not.toBeNull();
  });
});

describe('halves that are mine to add', () => {
  const seal = (memberId: string, over: object = {}): SealDoc => ({ ctx: 'c', memberId, locked: true, by: memberId, runId: 'r', ...over }) as unknown as SealDoc;
  const of = (seals: SealDoc[], runs: RunDoc[] = [run('r')], answers?: { runId: string; memberId: string; sealedAt: number }[], partnerId: string | null = 'you') =>
    halvesForMe({ seals, runs, meId: 'me', partnerId, ...(answers ? { answers } : {}) });
  it('one row per open run where the other end is sealed and mine is not', () => {
    expect(of([seal('you')])).toEqual([{ runId: 'r', kind: 'scene', defId: 'turn', what: 'vote', openedAt: 10 }]);
    expect(of([seal('you'), seal('you', { ctx: 'd' })])).toHaveLength(1);
    expect(of([seal('you'), seal('me')])).toEqual([]);
    expect(of([seal('you'), seal('me', { locked: false })])).toHaveLength(1);
    expect(of([seal('you', { locked: false })])).toEqual([]);
    expect(of([seal('you', { by: 'fray' })])).toEqual([]);
    expect(of([seal('you')], [run('r', { status: 'done' })])).toEqual([]);
    expect(of([seal('you')], undefined, undefined, null)).toEqual([]);
    expect(of([seal('you')], [run('r', { kind: 'cache' })])[0]?.what).toBe('pick');
  });
  it('a plan counts for the round it was made for', () => {
    const fight = [run('r', { kind: 'untangle', battle: { round: 2 } })];
    expect(of([seal('you', { epoch: 2 }), seal('me', { epoch: 1 })], fight)[0]?.what).toBe('plan');
    expect(of([seal('you', { epoch: 1 })], fight)).toEqual([]);
  });
  it('a Kettle question outlives its run; the newest is enough', () => {
    const answer = (runId: string, memberId: string, sealedAt: number) => ({ runId, memberId, sealedAt });
    expect(of([], [], [answer('k1', 'you', 1), answer('k2', 'you', 5)])).toEqual([{ runId: 'k2', kind: 'camp', what: 'kettle', openedAt: 5 }]);
    expect(of([], [], [answer('k2', 'you', 5), answer('k2', 'me', 6)])).toEqual([]);
    const camp = [run('r', { kind: 'camp' })];
    expect(of([seal('you')], camp, [answer('r', 'me', 1), answer('r', 'you', 1)])).toEqual([]);
    expect(of([seal('you')], camp, [answer('r', 'you', 7)])).toHaveLength(1);
  });
});

it('the Slate: two flags at most, known jobs, and fresh chalk in the morning', () => {
  const quest = (questId: string, startedAt: number, state = 'active'): QuestDoc => ({ questId, startedAt, state }) as unknown as QuestDoc;
  const quests = [quest('tend.greenhush.s.1', 3), quest('tend.pebble-harbor.s.1', 1), quest('tend.wrack-row.s.1', 9), quest('tend.x.s.1', 0, 'done'), quest('errand', 0)];
  expect(slateItems({ quests, board: { day: '2026-01-02', jobs: [{ jobId: 'gulls' }, { jobId: 'gone' }] }, index, today: '2026-01-02' }))
    .toEqual({ flags: ['pebble-harbor', 'greenhush'], jobs: [{ id: 'gulls', title: 'Count the gulls' }] });
  expect(slateItems({ quests: [], board: { day: '2026-01-01', jobs: [] }, index, today: '2026-01-02' }).jobs[0]?.id).toBe('fresh');
  expect(slateItems({ quests: [], board: undefined, index: null, today: '2026-01-02' }).jobs).toHaveLength(1);
});

it('orders count as written once they changed after the swearing-in', () => {
  expect([wroteOrders(1000, 1000), wroteOrders(1000, 6001), wroteOrders(undefined, 5), wroteOrders(5, undefined)]).toEqual([false, true, true, true]);
});
