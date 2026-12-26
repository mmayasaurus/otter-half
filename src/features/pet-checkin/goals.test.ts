import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CareItem } from '@/kits/pet-cove-kit';
import { leftUnticked, quietGoalIds } from './goals';

const kit = vi.hoisted(() => {
  class CoveError extends Error {
    constructor(readonly code: string) { super(code); }
  }
  return { CoveError, logCare: vi.fn(), undoCare: vi.fn(() => Promise.resolve(true)), setSky: vi.fn(), markGentleDay: vi.fn() };
});
vi.mock('@/kits/pet-cove-kit', () => kit);
const { logFluff, rememberGoals } = await import('./bridge');

const goal = (id: string, mode: CareItem['mode'], over: Partial<CareItem> = {}): CareItem => ({ id, mode, ...over }) as CareItem;
const GOALS = [goal('mine', 'mine', { prevIds: ['before'] }), goal('shown', 'mine-flagged'), goal('both', 'parallel'), goal('one', 'either'), goal('side', 'side-by-side')];
const answer = (id: string, share = 'me') => ({ entry: { id, share } });
const refs = (): unknown[] => kit.logCare.mock.calls.map(([input]) => (input as { refId: string }).refId);

it('only a goal that is mine alone is quiet, also under an earlier id', () => {
  expect([...quietGoalIds(GOALS)].sort()).toEqual(['before', 'mine']);
  expect(leftUnticked(GOALS, 'shown')?.id).toBe('shown');
  expect(leftUnticked(GOALS, 'mine')).toBeUndefined();
  expect(leftUnticked(GOALS, 'unknown')).toBeUndefined();
  expect(leftUnticked(GOALS, undefined)).toBeUndefined();
});

describe('logFluff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    kit.logCare.mockImplementation((input: { refId: string }) => Promise.resolve(answer(`c-${input.refId}`)));
    rememberGoals(GOALS);
  });
  it('ticks a goal of mine and always asks for "me"', async () => {
    await logFluff('e1', 'mine');
    expect(kit.logCare).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ refId: 'mine', share: 'me' }));
  });
  it('never logs against a goal my partner can see, or one it does not know', async () => {
    for (const id of ['shown', 'both', 'one', 'side', 'unknown']) await logFluff('e1', id);
    expect(refs()).toEqual(['e1', 'e1', 'e1', 'e1', 'e1']);
  });
  it('counts on its own when the goal is done for today', async () => {
    kit.logCare.mockRejectedValueOnce(new kit.CoveError('done-for-today'));
    await logFluff('e1', 'mine');
    expect(refs()).toEqual(['mine', 'e1']);
  });
  it('takes an entry back that came out visible after all', async () => {
    kit.logCare.mockResolvedValueOnce(answer('leaky', 'full'));
    expect((await logFluff('e1', 'mine')).entry.id).toBe('c-e1');
    expect(kit.undoCare).toHaveBeenCalledExactlyOnceWith('leaky');
  });
});
