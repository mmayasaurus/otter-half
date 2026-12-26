import { describe, expect, it } from 'vitest';
import { ceremonyFor, ceremonyKind, comfortKnown, phaseTimes, reached, rewardCaption, type CeremonyInput } from './ceremony';

const base: CeremonyInput = {
  better: 'higher', par: { floor: 2_000, target: 12_000 }, rating: { score: 80, band: 'spring-tide' },
  mine: { score: 12_400, at: 1, onDay: true }, theirs: { score: 7_000, at: 2, onDay: true },
};
const swap = (c: CeremonyInput): CeremonyInput => ({ ...c, mine: c.theirs!, theirs: c.mine });

describe('a pair ceremony', () => {
  it("shows the kit's number and band, with bars that average to it, on both phones", () => {
    expect(ceremonyFor('pair', base)).toEqual({
      kind: 'pair', halves: { mine: 100, theirs: 60 }, pair: 80, band: 'spring-tide', lineSet: 'spring-tide',
      starfish: { mine: true, theirs: false }, late: false, split: false,
    });
    expect(ceremonyFor('pair', swap(base))).toMatchObject({
      halves: { mine: 60, theirs: 100 }, pair: 80, band: 'spring-tide', lineSet: 'spring-tide', starfish: { mine: false, theirs: true },
    });
    expect(ceremonyFor('pair', { ...base, rating: { score: 62, band: 'wave' } }).band).toBe('high-tide');
  });
  it('never makes up a number: no kit score, or a variant this build does not know, is unrated', () => {
    expect(ceremonyFor('pair', { ...base, rating: undefined })).toMatchObject({ pair: undefined, band: undefined, lineSet: 'unrated' });
    expect(ceremonyFor('pair', { ...base, par: undefined })).toMatchObject({ pair: undefined, band: undefined, halves: undefined, lineSet: 'unrated' });
  });
  it('respects lower-is-better and gives a dead heat two starfish', () => {
    const lower = { ...base, better: 'lower' as const, par: { floor: 60, target: 25 } };
    expect(ceremonyFor('pair', lower).starfish).toEqual({ mine: false, theirs: true });
    const tie = ceremonyFor('pair', { ...base, theirs: { ...base.theirs!, score: 12_400 } });
    expect(tie).toMatchObject({ starfish: { mine: true, theirs: true }, lineSet: 'dead-heat' });
  });
  it('drops gauge, band and starfish on mixed rules, and the bars too in different pools', () => {
    const none = { pair: undefined, band: undefined, lineSet: 'mixed', starfish: { mine: false, theirs: false } };
    expect(ceremonyFor('pair', { ...base, mixedRules: true })).toMatchObject({ ...none, halves: { mine: 100, theirs: 60 }, split: false });
    expect(ceremonyFor('pair', { ...base, split: true })).toMatchObject({ ...none, halves: undefined, split: true });
  });
  it('is late when either result was submitted after its day, and tells each phone who was later', () => {
    const late = { ...base, theirs: { score: 7_000, at: 5, onDay: false } };
    expect(ceremonyFor('pair', late)).toMatchObject({ late: true, lineSet: 'late', pair: 80 });
    expect(ceremonyFor('pair', swap(late))).toMatchObject({ late: true, lineSet: 'late-me', pair: 80 });
  });
  it('calls two dips close only when they really are, not when both bars are full or both are at the floor', () => {
    const lineSet = (mine: number, theirs: number, band: 'spring-tide' | 'ripple') => ceremonyFor('pair', {
      ...base, rating: { score: band === 'ripple' ? 20 : 100, band }, mine: { score: mine, at: 1 }, theirs: { score: theirs, at: 2 },
    }).lineSet;
    expect(lineSet(12_000, 60_000, 'spring-tide')).toBe('spring-tide');
    expect(lineSet(0, 2_000, 'ripple')).toBe('ripple');
    expect(lineSet(12_300, 12_000, 'spring-tide')).toBe('close');
    expect(lineSet(1_900, 2_000, 'ripple')).toBe('close');
    expect(lineSet(60_000, 60_000, 'spring-tide')).toBe('dead-heat');
  });
  it('is still a pair when only the partner\'s number is out of reach', () => {
    const gone = { ...base, theirs: undefined, rating: { score: 71, band: 'wave' as const } };
    expect(ceremonyFor('pair', gone)).toEqual({
      kind: 'pair', halves: { mine: 100 }, pair: 71, band: 'high-tide', lineSet: 'high-tide',
      starfish: { mine: false, theirs: false }, late: false, split: false,
    });
    expect(ceremonyFor('pair', { ...gone, split: true })).toMatchObject({ kind: 'pair', pair: undefined, lineSet: 'mixed', halves: undefined });
    expect(ceremonyFor('pair', { ...gone, rating: undefined }).kind).toBe('solo');
  });
  it('counts an entry that does not say so as on-day', () => {
    expect(ceremonyFor('pair', { ...base, mine: { score: 1, at: 9 }, theirs: { score: 2, at: 1 } }).late).toBe(false);
  });
});

it('a solo ceremony has my own mark and nothing about a pair, even when the partner is readable', () => {
  expect(ceremonyFor('solo', base)).toEqual({
    kind: 'solo', halves: { mine: 100 }, starfish: { mine: false, theirs: false }, lineSet: 'solo', late: false, split: false,
  });
});

it('knows a comfort level only for a run it still has', () => {
  expect(comfortKnown({ durationMs: 60_000 })).toBe(true);
  expect(comfortKnown({ durationMs: 0 })).toBe(false);
});

it('says what the day was worth', () => {
  expect(rewardCaption({ late: false, split: false }, true)).toBe('Pearl day: you both dipped today');
  expect(rewardCaption({ late: false, split: false }, false)).toBe('Pearl day: you both dipped that day');
  expect(rewardCaption({ late: true, split: false }, false)).toBe('This one came in on a later tide. The pearl and the shell still count.');
  expect(rewardCaption({ late: false, split: true }, true)).toBe('You dipped in different pools today. Still counts.');
  expect(rewardCaption({ late: true, split: true }, false)).toBe('You dipped in different pools that day. Still counts.');
});

it('picks the ceremony from the state', () => {
  expect(ceremonyKind('pair-ready')).toBe('pair');
  expect(ceremonyKind('pair-seen')).toBe('pair');
  expect(ceremonyKind('solo-ready')).toBe('solo');
  expect(ceremonyKind('solo-seen')).toBe('solo');
  for (const s of ['open', 'sealed', 'closed', 'not-yet', 'unavailable'] as const) expect(ceremonyKind(s)).toBeUndefined();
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
