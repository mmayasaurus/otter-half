import { describe, expect, it } from 'vitest';
import type { PairState } from '@/kits/us-seal-kit';
import { attemptPairId } from './model';
import type { TideAnswer } from './model';
import { sidesOf } from './pairs';

const DAY = '2026-12-20';
const P = 'fx-004';
const body = (s: string): TideAnswer => ({ v: 1, promptId: P, form: 'text', value: { form: 'text', text: s }, label: '' });
const st = (over: Partial<PairState<TideAnswer>>): PairState<TideAnswer> => ({ ready: true, status: 'empty', ...over });
const mine = (over: object = {}) => ({ sealedAt: 1, pending: false, openToPartner: false as const, locked: false, ...over });
const map = (...states: PairState<TideAnswer>[]) => new Map(states.map((s, gen) => [attemptPairId(DAY, P, gen), s] as const));

describe('sidesOf', () => {
  it('nothing yet: a first answer goes into the pair itself', () => {
    expect(sidesOf(new Map(), DAY, P)).toMatchObject({ mine: { live: false, removed: false }, theirs: { live: false }, nextGen: 0 });
  });
  it('reads a sealed partner answer as present but unreadable, hint included', () => {
    const s = sidesOf(map(st({ theirs: { exists: true, teaser: 'pancakes' } })), DAY, P);
    expect(s.theirs).toEqual({ live: true, removed: false, gen: 0, teaser: 'pancakes' });
  });
  it('after a take-back the next answer goes one attempt further, more than once', () => {
    const gone = st({ mine: mine({ removed: true, locked: true }), theirs: { exists: true, body: body('theirs') } });
    expect(sidesOf(map(gone), DAY, P)).toMatchObject({ mine: { live: false, removed: true }, nextGen: 1 });
    expect(sidesOf(map(gone, st({ mine: mine({ removed: true, locked: true }) })), DAY, P).nextGen).toBe(2);
  });
  it('shows the newest live attempt and points later actions at it', () => {
    const s = sidesOf(map(st({ mine: mine({ removed: true, locked: true }) }), st({ mine: mine({ body: body('take two') }) })), DAY, P);
    expect(s.mine).toMatchObject({ live: true, gen: 1, body: body('take two') });
    expect(s.nextGen).toBe(1);
  });
  it('finds a partner answer written again', () => {
    const s = sidesOf(map(st({ mine: mine({ body: body('m') }), theirs: { exists: true, removed: true } }), st({ theirs: { exists: true, body: body('new') } })), DAY, P);
    expect(s.mine.gen).toBe(0);
    expect(s.theirs).toMatchObject({ live: true, gen: 1, body: body('new') });
  });
});
