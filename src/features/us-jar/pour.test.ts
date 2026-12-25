import { describe, expect, it } from 'vitest';
import { CHIMES, chimeFor, faceDownCount, nextFor, phaseOf, sinceOf, spillOf, togetherNow, turnedCount } from './pour';
import { ME, YOU, piece } from './testPiece';

const TODAY = '2026-12-27';
const mine = (at: number, over = {}) => piece({ at, ...over });
const theirs = (at: number, over = {}) => piece({ at, from: ME, to: YOU, ...over });

describe('phaseOf and sinceOf', () => {
  it('starts on the rim, and a tip counts only on the day it was made', () => {
    expect(phaseOf(undefined, ME, 100, 2)).toBe('rim');
    expect(phaseOf({ tips: { [YOU]: 150 } }, ME, 100, 2)).toBe('rim');
    expect(phaseOf({ tips: { [ME]: 99 } }, ME, 100, 2)).toBe('rim');
    expect(phaseOf({ tips: { [ME]: 100 } }, ME, 100, 2)).toBe('pouring');
    expect(phaseOf({ tips: { [ME]: 150 } }, ME, 100, 0)).toBe('done');
  });
  it('counts from the first tip, but never from before today', () => {
    expect(sinceOf(undefined, 500, 100)).toBe(500);
    expect(sinceOf({ firstTipAt: 300 }, 500, 100)).toBe(300);
    expect(sinceOf({ firstTipAt: 50 }, 500, 100)).toBe(100);
  });
});

describe('spillOf', () => {
  const later = mine(1, { holdForJarDay: true, openDay: '2026-12-28' });
  const due = mine(2, { holdForJarDay: true, openDay: TODAY });
  const chipA = mine(3, { kind: 'stamp' });
  const yours = theirs(4);
  const chipB = theirs(5, { kind: 'stamp' });
  const fresh = mine(6);
  const before = mine(7, { openedAt: 99 });
  const during = mine(8, { openedAt: 100 });
  const chipC = mine(9, { kind: 'stamp', openedAt: 120 });
  const all = [chipC, during, before, fresh, chipB, yours, chipA, due, later];

  it('alone, holds only what is mine: nothing still held, nothing turned before this pour', () => {
    const spill = spillOf(all, [ME], TODAY, 100);
    expect(spill.notes).toEqual([due, fresh, during]);
    expect(spill.handfuls).toEqual([{ to: ME, chips: [chipA, chipC] }]);
    expect(faceDownCount(spill)).toBe(3);
    expect(turnedCount(spill)).toBe(2);
  });
  it('together, holds both, in the order they were written, one handful each, mine first', () => {
    const spill = spillOf(all, [ME, YOU], TODAY, 100);
    expect(spill.notes).toEqual([due, yours, fresh, during]);
    expect(spill.handfuls.map((h) => h.to)).toEqual([ME, YOU]);
  });
  it('breaks a tie by id', () => {
    const a = mine(5, { id: 'a' });
    const b = mine(5, { id: 'b' });
    expect(spillOf([b, a], [ME], TODAY, 0).notes).toEqual([a, b]);
  });
  it('turns over notes oldest first, then the handful, then nothing', () => {
    expect(nextFor(spillOf(all, [ME, YOU], TODAY, 100), ME)).toEqual({ kind: 'note', id: due.id });
    expect(nextFor(spillOf(all, [ME, YOU], TODAY, 100), YOU)).toEqual({ kind: 'note', id: yours.id });
    expect(nextFor(spillOf([chipA, chipC, during], [ME], TODAY, 100), ME)).toEqual({ kind: 'handful' });
    expect(nextFor(spillOf([chipC, during], [ME], TODAY, 100), ME)).toBeNull();
  });
  it('is together only with both here and something turned over', () => {
    const some = spillOf([during, fresh], [ME, YOU], TODAY, 100);
    const none = spillOf([fresh, yours], [ME, YOU], TODAY, 100);
    expect(togetherNow(true, some, 100)).toBe(true);
    expect(togetherNow(false, some, 100)).toBe(false);
    expect(togetherNow(true, none, 100)).toBe(false);
    expect(togetherNow(true, spillOf([], [ME, YOU], TODAY, 100), 100)).toBe(false);
  });
});

describe('chimeFor', () => {
  it('rises and starts again', () => {
    expect([0, 1, 5].map(chimeFor)).toEqual([CHIMES[0], CHIMES[1], CHIMES[5]]);
    expect(chimeFor(6)).toBe(CHIMES[0]);
    expect(chimeFor(15)).toBe(CHIMES[3]);
  });
});
