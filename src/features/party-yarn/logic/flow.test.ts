import { describe, expect, it } from 'vitest';
import { DAY_MS } from '../config';
import { A, B, MIN, T0, yarnOf } from './fixtures';
import { bucketOf, isBecalmed, phaseOf, toldAtOf, viewOf } from './flow';
import type { FlowInput } from './flow';

const told = yarnOf(8);
const input = (patch: Partial<FlowInput> = {}): FlowInput => ({
  yarn: yarnOf(2), hasBook: false, myTurn: true, lineSent: false, bind: null, me: A,
  title: { mineSealed: false, revealed: false, pa: null, pb: null }, ...patch,
});
const both = { mineSealed: true, revealed: true, pa: 'One', pb: 'Two' };
const where = (patch: Partial<FlowInput>, now = T0 + 10 * MIN) => [viewOf(input(patch)), bucketOf(input(patch), now)];

describe('views and buckets', () => {
  it('covers every row of the table', () => {
    expect(where({ meta: { drifted: 1 } })).toEqual(['drifted', null]);
    expect(where({ yarn: { ...told, state: { ...told.state, drifted: true } } })).toEqual(['drifted', null]);
    expect(where({ meta: { drifted: 1 }, yarn: told, hasBook: true })).toEqual(['drifted', null]);
    expect(where({ yarn: told, hasBook: true })).toEqual(['bound', null]);
    expect(where({ lineSent: true })).toEqual(['sending', 'my-line']);
    expect(where({})).toEqual(['write', 'my-line']);
    expect(where({ myTurn: false })).toEqual(['folded', 'folded']);
    expect(where({ yarn: told })).toEqual(['title', 'title-me']);
    expect(where({ yarn: told, title: both, bind: 'together' })).toEqual(['binding', 'title-me']);
    expect(where({ yarn: told, title: both })).toEqual(['vote', 'title-me']);
    expect(where({ yarn: told, title: both, meta: { picks: { [A]: 'a' } } })).toEqual(['vote', 'title-floating']);
    expect(where({ yarn: told, title: both, meta: { picks: { [B]: 'a' } } })).toEqual(['vote', 'title-me']);
    expect(where({ yarn: told, title: { ...both, revealed: false, pb: null } })).toEqual(['pages', 'title-floating']);
    expect(where({ yarn: told, title: { ...both, revealed: false, pb: null }, bind: 'solo' })).toEqual(['pages', 'title-me']);
  });
  it('becalms a yarn after 30 untouched days, mine or not, and never a told one', () => {
    const last = T0 + 2 * MIN;
    expect(where({}, last + 30 * DAY_MS)).toEqual(['write', 'my-line']);
    expect(where({}, last + 30 * DAY_MS + 1)).toEqual(['write', 'becalmed']);
    expect(where({ myTurn: false }, last + 31 * DAY_MS)).toEqual(['folded', 'becalmed']);
    expect(where({ yarn: told }, last + 99 * DAY_MS)).toEqual(['title', 'title-me']);
    expect(isBecalmed(yarnOf(0), T0 + 31 * DAY_MS)).toBe(true);
  });
  it('knows the phase and when a yarn was told', () => {
    expect([phaseOf(input()), phaseOf(input({ yarn: told }))]).toEqual(['writing', 'told']);
    expect(toldAtOf(told)).toBe(T0 + 8 * MIN);
  });
});
