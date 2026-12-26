import { describe, expect, it } from 'vitest';
import { paddlePhase, voyageChip } from './quick';
import type { VoyageChipInput } from './quick';
import type { FirstRun } from './types';

const NOW = 1_800_000_000_000;
const paddle = (backAt: number, openedAt?: number) => ({ leftAt: NOW - 1000, backAt, storyId: 0, findItemId: 'keep-x', ...(openedAt ? { openedAt } : {}) });
const base: VoyageChipInput = {
  firstRun: { state: 'done' }, where: { state: 'home' }, nowMs: NOW, returned: false, warmthNow: 0, otterName: 'Mossy', voyagesInstalled: true,
};

describe('voyageChip — the seven states', () => {
  it('1 First Paddle out: counts minutes and only pulses', () => {
    const fr: FirstRun = { state: 'paddling', paddle: paddle(NOW + 170_000) };
    expect(voyageChip({ ...base, firstRun: fr })).toEqual({ kind: 'first-out', label: 'First paddle · back in 3 min', tone: 'plain', tap: 'none' });
  });
  it('never says six minutes, however late the clock on screen is', () => {
    const fr: FirstRun = { state: 'paddling', paddle: paddle(NOW + 319_000) };
    expect(voyageChip({ ...base, firstRun: fr })?.label).toBe('First paddle · back in 5 min');
  });
  it('2 First Paddle back, not opened', () => {
    for (const fr of [{ state: 'paddling', paddle: paddle(NOW) }, { state: 'returned', paddle: paddle(NOW - 9) }] as FirstRun[]) {
      expect(voyageChip({ ...base, firstRun: fr })).toEqual({ kind: 'first-back', label: 'Back with something for you', tone: 'accent', tap: 'back' });
    }
  });
  it('3 voyage out', () => {
    const c = voyageChip({ ...base, where: { state: 'voyage', until: NOW + 90 * 60_000, label: 'x' } });
    expect(c).toEqual({ kind: 'out', label: 'Out · back in 1 h 30 min', tone: 'plain', tap: 'voyages' });
  });
  it('4 voyage back', () => {
    const back = { kind: 'back', label: 'Back with something for you', tone: 'accent', tap: 'homecoming' };
    expect(voyageChip({ ...base, returned: true, warmthNow: 50 })).toEqual(back);
    expect(voyageChip({ ...base, returned: true, where: { state: 'asleep' } })).toEqual(back);
    expect(voyageChip({ ...base, returned: true, where: { state: 'voyage', until: NOW + 60_000, label: 'x' } })?.kind).toBe('out');
    expect(voyageChip({ ...base, returned: true, voyagesInstalled: false })).toBeNull();
    // once it has been looked at, a voyage that is over is simply over
    expect(voyageChip({ ...base, where: { state: 'voyage', until: NOW, label: 'x' } })?.kind).toBe('warming');
  });
  it('5 resting, asleep, in the lee', () => {
    expect(voyageChip({ ...base, where: { state: 'resting' } })).toMatchObject({ label: 'Resting', tap: 'me' });
    expect(voyageChip({ ...base, where: { state: 'asleep' } })).toMatchObject({ label: 'Asleep', tap: 'me' });
    expect(voyageChip({ ...base, where: { state: 'sheltering' } })).toMatchObject({ label: 'In the lee', tap: 'me' });
  });
  it('6 home and warm enough', () => {
    expect(voyageChip({ ...base, warmthNow: 10 })).toEqual({ kind: 'send', label: 'Send Mossy off', tone: 'primary', tap: 'voyages' });
  });
  it('7 home and still warming: nothing is locked', () => {
    expect(voyageChip({ ...base, warmthNow: 7 })).toEqual({ kind: 'warming', label: 'Warmth 7/10 for a Paddle', tone: 'plain', tap: 'voyages' });
  });
  it('the First Paddle outranks whereabouts', () => {
    const fr: FirstRun = { state: 'paddling', paddle: paddle(NOW + 60_000) };
    expect(voyageChip({ ...base, firstRun: fr, where: { state: 'voyage', until: NOW + 60_000, label: 'x' } })?.kind).toBe('first-out');
  });
  it('without pet-voyages only the First Paddle rows exist', () => {
    expect(voyageChip({ ...base, voyagesInstalled: false, warmthNow: 50 })).toBeNull();
    expect(voyageChip({ ...base, voyagesInstalled: false, where: { state: 'resting' } })).toBeNull();
    const fr: FirstRun = { state: 'returned', paddle: paddle(NOW - 1) };
    expect(voyageChip({ ...base, voyagesInstalled: false, firstRun: fr })?.kind).toBe('first-back');
  });
});

describe('paddlePhase', () => {
  it('is driven by my private doc', () => {
    expect(paddlePhase(undefined, NOW)).toBe('none');
    expect(paddlePhase({ state: 'tiny-done' }, NOW)).toBe('none');
    expect(paddlePhase({ state: 'paddling', paddle: paddle(NOW + 1) }, NOW)).toBe('out');
    expect(paddlePhase({ state: 'paddling', paddle: paddle(NOW) }, NOW)).toBe('back');
    expect(paddlePhase({ state: 'returned', paddle: paddle(NOW - 5) }, NOW)).toBe('back');
    expect(paddlePhase({ state: 'done', paddle: paddle(NOW - 5, NOW) }, NOW)).toBe('none');
    expect(paddlePhase({ state: 'skipped' }, NOW)).toBe('none');
  });
});
