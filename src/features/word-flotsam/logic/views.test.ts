import { describe, expect, it } from 'vitest';
import { BANK_AFTER_MS } from '../config';
import type { RoundDoc, Row, RunDoc, SoloRunDoc } from './types';
import { historyOf, isBankable, lobbyCards, openRounds, roundRowState, runIdOf, sharedCatches, staleRounds, staleSolo } from './views';

const round = (over: Partial<RoundDoc> = {}): RoundDoc => ({
  v: 1, kind: 'rack', name: 'Knotted Buoy', style: 'clash', way: 'ghost', createdBy: 'me', createdAt: 10, status: 'open', ...over,
});
const run = (over: Partial<RunDoc> = {}): RunDoc => ({ round: 'r', member: 'me', way: 'ghost', startedAt: 20, endsAt: 90_020, ...over });
const state = (r: RoundDoc, mine?: RunDoc) => roundRowState(r, { me: 'me', partner: 'you', run: mine });
const done = run({ submittedAt: 50 });

describe('roundRowState', () => {
  it('names every situation', () => {
    expect(state(round())).toBe('fresh');
    expect(state(round({ played: { you: 40 } }))).toBe('ghost-waiting');
    expect(state(round(), run())).toBe('playing');
    expect(state(round({ played: { me: 50 } }), done)).toBe('sealed');
    expect(state(round({ played: { me: 50, you: 40 } }), done)).toBe('reveal-ready');
    expect(state(round({ played: { me: 50, you: 40 }, status: 'done' }), { ...done, seenAt: 60 })).toBe('revealed');
    expect(state(round({ played: { me: 50, you: 40 }, status: 'done' }))).toBe('revealed');
    expect(state(round({ played: { you: 40 }, status: 'banked' }))).toBe('banked');
    expect(state(round({ played: { you: 40 }, status: 'banked' }), run())).toBe('playing');
    expect(state(round({ played: { me: 50, you: 90 }, status: 'banked' }), done)).toBe('reveal-ready');
  });
  it('trusts my run when the round has not heard yet', () => {
    expect(state(round(), done)).toBe('sealed');
  });
});

describe('the lobby', () => {
  const rows: Row<RoundDoc>[] = [
    { id: 'fresh', data: round({ createdAt: 1 }) },
    { id: 'knots', data: round({ kind: 'untangle', style: null, played: { you: 5 }, createdAt: 2 }) },
    { id: 'old', data: round({ played: { you: 5 }, createdAt: 3 }) },
    { id: 'dare', data: round({ played: { you: 5 }, createdAt: 9, challenge: { by: 'you', tease: 'Race you.', at: 6 } }) },
    { id: 'seen', data: round({ played: { me: 5, you: 6 }, createdAt: 4 }) },
    { id: 'wait', data: round({ played: { me: 5 }, createdAt: 5 }) },
    { id: 'kept', data: round({ played: { you: 5 }, status: 'banked' }) },
  ];
  const runs = new Map([[runIdOf('seen', 'me'), done], [runIdOf('wait', 'me'), done]]);
  it('puts the most urgent first and shows the tease', () => {
    const { forYou, sealed } = lobbyCards({ me: 'me', partner: 'you', rounds: rows, runs });
    expect(forYou.map((c) => [c.kind, c.row.id])).toEqual([['ghost', 'dare'], ['ghost', 'old'], ['reveal', 'seen'], ['untangle', 'knots'], ['fresh', 'fresh']]);
    expect(forYou[0].tease).toBe('Race you.');
    expect(sealed.map((r) => r.id)).toEqual(['wait']);
  });
  it('counts what still waits for somebody', () => {
    expect(openRounds(rows, ['me', 'you'])).toBe(5);
  });
  it('lets a round be banked after three days alone', () => {
    const r = round({ played: { me: 0 } });
    expect(isBankable(r, 'me', 'you', BANK_AFTER_MS - 1)).toBe(false);
    expect(isBankable(r, 'me', 'you', BANK_AFTER_MS)).toBe(true);
    expect(isBankable(round({ played: { me: 0, you: 1 } }), 'me', 'you', BANK_AFTER_MS)).toBe(false);
    expect(isBankable({ ...r, status: 'banked' }, 'me', 'you', BANK_AFTER_MS)).toBe(false);
  });
});

describe('looking back', () => {
  const solo = (id: string, by: string, at: number): Row<SoloRunDoc> => ({ id, data: { by, at, calm: false, cleared: 1, played: 1, score: 9, racks: [], longest: '', words: 1 } });
  const rounds: Row<RoundDoc>[] = [1, 2, 3].map((n) => ({ id: `r${n}`, data: round({ status: 'done', played: { me: n * 10, you: n * 10 + 1 } }) }));
  it('mixes rounds and runs, newest first', () => {
    const items = historyOf([...rounds, { id: 'open', data: round() }], [solo('s1', 'me', 25)], 3);
    expect(items.map((i) => i.row.id)).toEqual(['r3', 's1', 'r2']);
    expect(staleRounds(rounds, 2)).toEqual(['r1']);
    expect(staleSolo([solo('a', 'me', 1), solo('b', 'me', 2), solo('c', 'you', 0)], 'me', 1)).toEqual(['a']);
  });
  it('counts the catches we share', () => {
    const summary = (me: boolean, you: boolean) => ({ score: {}, raw: {}, count: {}, shared: 0, winner: 'draw' as const, caught: { me, you }, best: {} });
    expect(sharedCatches([{ id: 'a', data: round({ summary: summary(true, true) }) }, { id: 'b', data: round({ summary: summary(true, false) }) }])).toBe(1);
  });
});
