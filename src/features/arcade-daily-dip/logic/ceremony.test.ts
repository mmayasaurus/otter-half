import { describe, expect, it } from 'vitest';
import { ceremonyFor, ceremonyKind, phaseTimes, reached, type CeremonyInput } from './ceremony';

const DAY = '2026-12-25';
const base: CeremonyInput = {
  raftDay: DAY, better: 'higher', par: { shallow: 3000, deep: 15000 }, dayOf: () => DAY,
  mine: { score: 12400, at: 1, onDay: true }, theirs: { score: 11900, at: 2, onDay: true },
};

describe('a pair ceremony', () => {
  it('uses its own maths when the kit sends no pair score', () => {
    const c = ceremonyFor('pair', base);
    expect(c).toMatchObject({ halves: { mine: 84, theirs: 81 }, pair: 83, band: 'high-tide', pearlDay: true, late: false });
    expect(c.lineSet).toBe('close');
    expect(c.starfish).toEqual({ mine: true, theirs: false });
  });
  it('is the same number and band on the other phone', () => {
    const other = ceremonyFor('pair', { ...base, mine: base.theirs!, theirs: base.mine });
    expect(other).toMatchObject({ pair: 83, band: 'high-tide', lineSet: 'close', starfish: { mine: false, theirs: true } });
  });
  it("shows the kit's number with the kit's band", () => {
    expect(ceremonyFor('pair', { ...base, kitScore: 82, kitBand: 'spring-tide' })).toMatchObject({ pair: 82, band: 'spring-tide' });
    expect(ceremonyFor('pair', { ...base, kitScore: 62, kitBand: 'wave' }).band).toBe('high-tide');
  });
  it('respects lower-is-better and gives a dead heat two starfish', () => {
    const lower = { ...base, better: 'lower' as const };
    expect(ceremonyFor('pair', lower).starfish).toEqual({ mine: false, theirs: true });
    const tie = ceremonyFor('pair', { ...base, theirs: { ...base.theirs!, score: 12400 } });
    expect(tie.starfish).toEqual({ mine: true, theirs: true });
    expect(tie.lineSet).toBe('dead-heat');
  });
  it('drops gauge, band and starfish on mixed rules, but keeps the Pearl day', () => {
    const c = ceremonyFor('pair', { ...base, mixedRules: true, kitScore: 70, kitBand: 'wave' });
    expect(c).toMatchObject({ pair: undefined, band: undefined, lineSet: 'mixed', pearlDay: true, comparable: true });
    expect(c.starfish).toEqual({ mine: false, theirs: false });
  });
  it('does not set numbers from different pools side by side', () => {
    expect(ceremonyFor('pair', { ...base, split: true })).toMatchObject({ comparable: false, halves: undefined, lineSet: 'mixed' });
  });
  it('is unrated without a band or a kit score', () => {
    expect(ceremonyFor('pair', { ...base, par: undefined })).toMatchObject({ pair: undefined, lineSet: 'unrated' });
  });
  it('knows a late pair and who caught up, with and without onDay', () => {
    const late = { ...base, theirs: { score: 1, at: 5, onDay: false } };
    expect(ceremonyFor('pair', late)).toMatchObject({ late: true, pearlDay: false, lineSet: 'late' });
    expect(ceremonyFor('pair', { ...late, mine: late.theirs, theirs: base.mine }).lineSet).toBe('late-me');
    // Across time zones the one who caught up can still have dipped first.
    const zones = { ...base, mine: { score: 5, at: 9, onDay: true }, theirs: { score: 5, at: 2, onDay: false } };
    expect(ceremonyFor('pair', zones).lineSet).toBe('late');
    expect(ceremonyFor('pair', { ...zones, mine: zones.theirs, theirs: zones.mine }).lineSet).toBe('late-me');
    const dayOf = (at: number): string => (at > 3 ? '2026-12-26' : DAY);
    expect(ceremonyFor('pair', { ...base, dayOf, mine: { score: 1, at: 1 }, theirs: { score: 1, at: 5 } }).late).toBe(true);
    expect(ceremonyFor('pair', { ...base, dayOf, mine: { score: 1, at: 1 }, theirs: { score: 1, at: 2 } }).pearlDay).toBe(true);
  });
});

it('a solo ceremony has my own mark and nothing about a pair, even when the partner is readable', () => {
  expect(ceremonyFor('solo', base)).toEqual({
    kind: 'solo', halves: { mine: 84 }, starfish: { mine: false, theirs: false }, lineSet: 'solo',
    pearlDay: false, late: false, comparable: true,
  });
});

it('picks the ceremony from the state', () => {
  expect(ceremonyKind('pair-ready')).toBe('pair');
  expect(ceremonyKind('pair-seen')).toBe('pair');
  expect(ceremonyKind('solo-ready')).toBe('solo');
  expect(ceremonyKind('solo-seen')).toBe('solo');
  for (const s of ['open', 'sealed', 'closed', 'not-yet', 'catch-up', 'unavailable'] as const) expect(ceremonyKind(s)).toBeUndefined();
});

describe('phases', () => {
  it('run in order, skip the gauge when there is none, and collapse in quick style', () => {
    const full = phaseTimes(false, true);
    expect(full.map(([p]) => p)).toEqual(['pair', 'line', 'rewards', 'done']);
    expect(full.map(([, t]) => t)).toEqual([...full.map(([, t]) => t)].sort((a, b) => a - b));
    expect(phaseTimes(false, false).map(([p]) => p)).toEqual(['line', 'rewards', 'done']);
    expect(phaseTimes(true, true)).toEqual([['done', 150]]);
    expect(reached('line', 'pair')).toBe(true);
    expect(reached('counting', 'pair')).toBe(false);
  });
});
