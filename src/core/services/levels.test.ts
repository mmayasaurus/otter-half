import { describe, expect, it } from 'vitest';
import { levelFor, levelInfo, xpForLevel, xpForNext } from './levels';

describe('Bond level curve', () => {
  it('follows 50 + 25n + n² per step', () => {
    expect(xpForNext(1)).toBe(76);
    expect(xpForNext(2)).toBe(104);
    expect(xpForNext(3)).toBe(134);
    expect(xpForNext(10)).toBe(400);
    expect(xpForNext(50)).toBe(3800);
  });

  it('accumulates the steps', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(76);
    expect(xpForLevel(3)).toBe(180);
    expect(xpForLevel(4)).toBe(314);
    expect(xpForLevel(5)).toBe(480);
    let sum = 0;
    for (let level = 1; level <= 80; level++) {
      expect(xpForLevel(level)).toBe(sum);
      sum += xpForNext(level);
    }
  });

  it('maps xp to a level at exact thresholds', () => {
    expect(levelFor(0)).toBe(1);
    expect(levelFor(75)).toBe(1);
    expect(levelFor(76)).toBe(2);
    expect(levelFor(179)).toBe(2);
    expect(levelFor(180)).toBe(3);
    for (let level = 1; level <= 200; level++) {
      expect(levelFor(xpForLevel(level))).toBe(level);
      expect(levelFor(xpForLevel(level + 1) - 1)).toBe(level);
    }
  });

  it('starts quick and slows down', () => {
    // A typical together day is about 100 XP: several levels in the first week, far fewer later.
    expect(levelFor(700)).toBeGreaterThanOrEqual(5);
    expect(levelFor(700)).toBeLessThanOrEqual(7);
    for (let level = 1; level < 100; level++) expect(xpForNext(level + 1)).toBeGreaterThan(xpForNext(level));
  });

  it('is safe with junk input and never caps', () => {
    expect(levelFor(-50)).toBe(1);
    expect(levelFor(Number.NaN)).toBe(1);
    expect(levelFor(1e9)).toBeGreaterThan(1000);
  });

  it('reports progress inside the level', () => {
    expect(levelInfo(0)).toEqual({ level: 1, xpIntoLevel: 0, xpForNext: 76, progress: 0 });
    expect(levelInfo(38)).toEqual({ level: 1, xpIntoLevel: 38, xpForNext: 76, progress: 0.5 });
    expect(levelInfo(76)).toEqual({ level: 2, xpIntoLevel: 0, xpForNext: 104, progress: 0 });
    const info = levelInfo(179);
    expect(info.level).toBe(2);
    expect(info.progress).toBeCloseTo(103 / 104);
  });
});
