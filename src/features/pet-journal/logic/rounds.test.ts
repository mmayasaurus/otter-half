import { describe, expect, it } from 'vitest';
import type { ReplyRow, RoundDocView, TideSet } from '../types';
import { SEAL_MS, canKeep, canSeal, cleanThings, currentRound, foldReplies, nextOpening, parseSetId, pickRound, planTakeBackSet, revealsDue, roundState, windowOf } from './rounds';
import { addDays, weekOf } from './weeks';

const view = (over: Partial<RoundDocView> = {}): RoundDocView => ({
  id: '2026-W52.m_a', round: '2026-W52', mode: 'sealed', at: 1000, open: false, locked: false, pending: false, ...over,
});

describe('the weekly window', () => {
  it('the worked example: Friday, A on Sundays, B on Wednesdays, B has written W52', () => {
    const today = '2026-12-25';
    expect(currentRound(today, 0)).toBe('2026-W51');
    expect(windowOf('2026-W51', 0)).toEqual({ from: '2026-12-20', to: '2026-12-26' });
    // A wrote W51 last Sunday: joining B's set fills A's W52 as well
    expect(pickRound({ today, T: 0, off: false, mine: ['2026-W51'], theirs: ['2026-W52'] })).toEqual({ round: '2026-W52', why: 'join' });
    expect(nextOpening({ today, T: 0, mine: ['2026-W51', '2026-W52'] })).toBe('2027-01-03');
    expect(pickRound({ today: '2026-12-27', T: 0, off: false, mine: ['2026-W51', '2026-W52'], theirs: ['2026-W52'] })).toBeNull();
    // B, on the same Friday, has the current week done
    expect(pickRound({ today, T: 3, off: false, mine: ['2026-W52'], theirs: [] })).toBeNull();
    expect(nextOpening({ today, T: 3, mine: ['2026-W52'] })).toBe('2026-12-30');
  });
  it('crosses from week 53 into week 1', () => {
    expect(pickRound({ today: '2027-01-03', T: 0, off: false, mine: ['2026-W52'], theirs: [] })).toEqual({ round: '2026-W53', why: 'mine' });
    expect(pickRound({ today: '2027-01-06', T: 3, off: false, mine: ['2026-W53'], theirs: [] })).toEqual({ round: '2027-W01', why: 'mine' });
    expect(nextOpening({ today: '2027-01-03', T: 0, mine: ['2026-W53'] })).toBe('2027-01-10');
  });
  it('for every weekday the window holds today, and one set closes it', () => {
    for (let i = 0; i < 21; i++) {
      const today = addDays('2026-12-20', i);
      for (let T = 0; T < 7; T++) {
        const r = currentRound(today, T);
        const w = windowOf(r, T);
        expect(w.from <= today && today <= w.to, `${today} ${T}`).toBe(true);
        expect(pickRound({ today, T, off: false, mine: [], theirs: [] })).toEqual({ round: r, why: 'mine' });
        expect(pickRound({ today, T, off: false, mine: [r], theirs: [] })).toBeNull();
        expect(nextOpening({ today, T, mine: [r] })).toBe(addDays(w.to, 1));
      }
    }
  });
  it('with no day chosen only a partner’s set opens one', () => {
    const base = { today: '2026-12-25', T: 0, off: true, mine: [] };
    expect(pickRound({ ...base, theirs: [] })).toBeNull();
    expect(pickRound({ ...base, theirs: ['2026-W51'] })).toEqual({ round: '2026-W51', why: 'join' });
    expect(pickRound({ ...base, theirs: ['2026-W40'] })).toBeNull();
  });
  it('a partner a time zone ahead may be one week further, never more', () => {
    const today = '2026-12-27'; // Sunday of W52
    expect(weekOf(addDays(today, 1))).toBe('2026-W53');
    expect(pickRound({ today, T: 0, off: false, mine: ['2026-W52'], theirs: ['2026-W53'] })).toEqual({ round: '2026-W53', why: 'join' });
    expect(pickRound({ today, T: 0, off: false, mine: ['2026-W52'], theirs: ['2027-W02'] })).toBeNull();
  });
});

describe('what a round looks like', () => {
  it('covers every pair', () => {
    const sealed = view(), open = view({ open: true }), own = view({ mode: 'own' });
    const theirsSealed = view({ id: '2026-W52.m_b', locked: true });
    expect(roundState()).toBe('none');
    expect(roundState(undefined, theirsSealed)).toBe('theirs-sealed');
    expect(roundState(undefined, open)).toBe('theirs-open');
    expect(roundState(sealed)).toBe('mine-sealed');
    expect(roundState(open)).toBe('mine-open');
    expect(roundState(open, open)).toBe('both-open');
    expect(roundState(sealed, theirsSealed)).toBe('settling');
    expect(roundState(sealed, open)).toBe('settling');
    expect(roundState(own, open)).toBe('own');
  });
  it('opens a set after a day, or as soon as the partner’s is open', () => {
    const mine = [view()];
    expect(revealsDue(mine, [], 1000 + SEAL_MS - 1)).toEqual([]);
    expect(revealsDue(mine, [], 1000 + SEAL_MS)).toEqual(['2026-W52.m_a']);
    expect(revealsDue(mine, [view({ id: '2026-W52.m_b', open: true })], 2000)).toEqual(['2026-W52.m_a']);
    expect(revealsDue(mine, [view({ round: '2026-W51', open: true })], 2000)).toEqual([]);
  });
  it('never opens a set kept for me, one that is open, or one still on its way', () => {
    const late = 1000 + 9 * SEAL_MS;
    expect(revealsDue([view({ mode: 'own' }), view({ open: true }), view({ pending: true })], [view({ open: true })], late)).toEqual([]);
  });
  it('reads ids', () => {
    expect(parseSetId('2026-W52.m_a')).toEqual({ round: '2026-W52', member: 'm_a', own: false });
    expect(parseSetId('2026-W52.m_a.own')).toEqual({ round: '2026-W52', member: 'm_a', own: true });
    expect(parseSetId('m_a')).toBeNull();
  });
});

describe('a set', () => {
  it('needs the third card and one other to be tucked in, anything to be kept', () => {
    const t = (...s: string[]) => s.map((text) => ({ text }));
    expect(canSeal(t('a', '', 'c'))).toBe(true);
    expect(canSeal(t('', 'b', 'c'))).toBe(true);
    expect(canSeal(t('a', 'b', ' '))).toBe(false);
    expect(canSeal(t('', '', 'c'))).toBe(false);
    expect([canKeep(t('', 'b', '')), canKeep(t('', ' ', ''))]).toEqual([true, false]);
  });
  it('cleans what was typed', () => {
    expect(cleanThings([{ text: ' soup ', why: ' ' }, { text: '', why: 'orphan' }, { text: 'x'.repeat(300), why: 'y' }]))
      .toEqual([{ text: 'soup' }, { text: '' }, { text: 'x'.repeat(200), why: 'y' }]);
  });
  it('comes home privately, with its newest replies folded in', () => {
    const set: TideSet = { v: 1, by: 'm_a', round: '2026-W52', day: '2026-12-25', at: 1000, mode: 'sealed', things: [{ text: 'soup' }, { text: '' }, { text: 'you' }], careId: 'c1' };
    const reply = (id: string, target: string, at: number): ReplyRow => ({ id, v: 1, target, from: 'm_b', kind: 'line', text: id, at });
    const ops = planTakeBackSet(set, 'm_a', [reply('r1', '2026-W52.m_a', 5), reply('r2', 'other', 6)]);
    expect(ops.map((o) => [o.op, 'id' in o ? o.id : ''])).toEqual([['del', '2026-W52.m_a'], ['set', '2026-W52.m_a.own'], ['del', 'r1']]);
    expect(ops[1]).toMatchObject({ opts: { private: true }, data: { mode: 'own', careId: 'c1', kept: [{ kind: 'line', text: 'r1', at: 5 }] } });
  });
  it('keeps six replies at most, the newest', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ v: 1 as const, target: 't', from: 'm_b', kind: 'paw' as const, paw: 'held', at: i }));
    expect(foldReplies([{ kind: 'line', text: 'old', at: -1 }], many).map((k) => k.at)).toEqual([3, 4, 5, 6, 7, 8]);
  });
});
