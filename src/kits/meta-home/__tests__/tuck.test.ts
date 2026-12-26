import { describe, expect, it } from 'vitest';
import { tuckDecision } from '../logic';

const base = { settled: true, alreadyTucked: false, setSize: 4, completeCount: 1, walletResting: false, chose: false };

describe('tuckDecision', () => {
  it.each([
    ['already tucked', { alreadyTucked: true, chose: true, walletResting: true }, null],
    ['chosen', { chose: true }, 'chosen'],
    ['chosen before anything settled', { chose: true, settled: false }, 'chosen'],
    ['not settled', { settled: false, walletResting: true, completeCount: 4 }, null],
    ['shell ceiling', { walletResting: true }, 'ceiling'],
    ['ceiling wins over set-done', { walletResting: true, completeCount: 4 }, 'ceiling'],
    ['set done', { completeCount: 4 }, 'set-done'],
    ['set not done', {}, null],
    ['two are a set', { setSize: 2, completeCount: 2 }, 'set-done'],
    ['one done thing does not end the day', { setSize: 1, completeCount: 1 }, null],
    ['an empty set never tucks', { setSize: 0, completeCount: 0 }, null],
  ] as const)('%s', (_name, over, want) => {
    expect(tuckDecision({ ...base, ...over })).toBe(want);
  });
});
