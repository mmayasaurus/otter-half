import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedSet, SlipDoc } from '../types';
import { draftSlipId, planCredits, planTidy, slipId } from './credit';
import { ANA, decided, pickOf, T0 } from './fixtures';
import { createSettler, sameIds } from './settle';

const DAY = 86_400_000;
const five = [4, 2, 1, 3, 5].map((n) => decided({ at: T0 + n }, { id: `p${n}` }));

describe('credit', () => {
  const none = new Map<string, SlipDoc>();
  it('pays the first three of a day, oldest first, and counts the rest quietly', () => {
    expect(planCredits(five, none, ANA, '2026-05-12', T0 + DAY).map((c) => [c.pick.id, c.paid])).toEqual([
      ['p1', true], ['p2', true], ['p3', true], ['p4', false], ['p5', false],
    ]);
  });
  it('remembers what was paid today, and starts again tomorrow', () => {
    const slips = new Map<string, SlipDoc>(['p1', 'p2', 'x'].map((id) => [slipId(id, ANA), { v: 1, creditDay: '2026-05-12', paid: true }]));
    slips.set(slipId('y', ANA), { v: 1, creditDay: '2026-05-12', paid: false });
    expect(planCredits(five, slips, ANA, '2026-05-12', T0 + DAY).map((c) => c.paid)).toEqual([false, false, false]);
    expect(planCredits(five, slips, ANA, '2026-05-13', T0 + DAY).map((c) => c.paid)).toEqual([true, true, true]);
  });
  it('skips redos, open picks and what is older than two weeks', () => {
    const redo = decided({}, { id: 'redo', redoOf: 'p1' });
    const old = decided({ at: T0 - 14 * DAY - 1 }, { id: 'old' });
    const edge = decided({ at: T0 - 14 * DAY }, { id: 'edge' });
    expect(planCredits([redo, old, edge, pickOf()], none, ANA, '2026-05-12', T0).map((c) => c.pick.id)).toEqual(['edge']);
  });
});

describe('tidy', () => {
  it('clears the drawer after thirty days, and slips without a pick', () => {
    const now = T0 + 31 * DAY;
    const picks = [
      pickOf({ id: 'away', status: 'shelved', shelvedAt: T0 }), pickOf({ id: 'fresh', status: 'shelved', shelvedAt: now - DAY }),
      decided({}, { id: 'removed', deletedAt: T0 }), decided({}, { id: 'kept' }),
    ];
    const set = (id: string, deletedAt?: number): SavedSet => ({ id, v: 1, name: id, emoji: '🍜', question: '', mode: 'swipe', options: {}, by: ANA, createdAt: 0, deletedAt });
    const slips = ['away', 'kept', 'ghost'].map((id) => slipId(id, ANA)).concat(draftSlipId(ANA));
    expect(planTidy(picks, [set('s1', T0), set('s2')], slips, ANA, now)).toEqual({
      picks: ['away', 'removed'], sets: ['s1'], slips: [slipId('away', ANA), slipId('ghost', ANA)],
    });
  });
});

describe('the settler', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it('waits for quiet: matches that arrive late are used', () => {
    const fire = vi.fn();
    const s = createSettler<string[]>(400, sameIds, fire);
    s.push(null);
    vi.advanceTimersByTime(1000);
    expect(fire).not.toHaveBeenCalled();
    s.push([]);
    vi.advanceTimersByTime(100);
    s.push(['o02']);
    vi.advanceTimersByTime(399);
    expect(fire).not.toHaveBeenCalled();
    s.push(['o02']); // the same again does not restart the wait
    vi.advanceTimersByTime(1);
    expect(fire.mock.calls).toEqual([[['o02']]]);
  });
  it('fires once, and never after it was stopped', () => {
    const fire = vi.fn();
    const s = createSettler<string[]>(400, sameIds, fire);
    s.push(['a']);
    s.push(null);
    vi.advanceTimersByTime(1000);
    s.push(['a']);
    s.stop();
    vi.advanceTimersByTime(1000);
    expect(fire).not.toHaveBeenCalled();
  });
});
