import { describe, expect, test } from 'vitest';
import { FAMILIES } from './bundles';
import { catchUpLine, didWhat, HOW_TO, line, LINES, RAFT_NAMES, type LineKey } from '../content';
import { fleetView, hasOpenLash, raftLook, raftName, roman, unclaimedMilestones } from './fleet';
import { newRun } from './rules';

describe('fleet', () => {
  test('five sections make a raft', () => {
    expect(fleetView(undefined)).toEqual({ sections: 0, rafts: 0, onNext: 0 });
    expect(fleetView(4)).toEqual({ sections: 4, rafts: 0, onNext: 4 });
    expect(fleetView(23)).toEqual({ sections: 23, rafts: 4, onNext: 3 });
    expect(fleetView(-1).sections).toBe(0);
  });

  test('names run in order and later laps are numbered', () => {
    expect(raftName(0)).toBe(RAFT_NAMES[0]);
    expect(raftName(40)).toBe(`${RAFT_NAMES[0]} II`);
    expect(raftName(83)).toBe(`${RAFT_NAMES[3]} III`);
    expect([4, 9, 14, 40, 90].map(roman)).toEqual(['IV', 'IX', 'XIV', 'XL', 'XC']);
    expect(raftLook(7)).toEqual({ hull: 3, pennant: 1 });
  });

  test('milestones are claimed once', () => {
    expect(unclaimedMilestones(0, [])).toEqual([]);
    expect(unclaimedMilestones(6, [])).toEqual([1, 5]);
    expect(unclaimedMilestones(6, [1])).toEqual([5]);
    expect(unclaimedMilestones(60, [1, 5, 10, 25, 50])).toEqual([]);
  });

  test('a section is open only while its placement can still be taken back', () => {
    const before = newRun({ seed: 3, recipe: 'standard', rotation: false, limit: null });
    const lashed = { ...before, lashes: 1 };
    expect(hasOpenLash({ core: lashed, undo: before })).toBe(true);
    expect(hasOpenLash({ core: { ...lashed, status: 'stuck' }, undo: before })).toBe(true);
    expect(hasOpenLash({ core: { ...lashed, status: 'over' }, undo: before })).toBe(false);
    expect(hasOpenLash({ core: lashed, undo: null })).toBe(false);
    expect(hasOpenLash({ core: lashed, undo: lashed })).toBe(false);
    // The Shared Deck keeps more than the core in its undo step.
    expect(hasOpenLash({ core: lashed, undo: { core: before } })).toBe(true);
    expect(hasOpenLash({ core: { ...lashed, status: 'finished' }, undo: { core: before } })).toBe(false);
  });
});

describe('content', () => {
  test('40 different raft names of at most four words', () => {
    expect(RAFT_NAMES).toHaveLength(40);
    expect(new Set(RAFT_NAMES).size).toBe(40);
    expect(RAFT_NAMES.every((n) => n.split(' ').length <= 4)).toBe(true);
  });

  test('three to five variants of every line, and no discouraging words anywhere', () => {
    const text: string[] = HOW_TO.map((s) => s.body);
    for (const [key, lines] of Object.entries(LINES)) {
      expect(lines.length, key).toBeGreaterThanOrEqual(3);
      expect(lines.length, key).toBeLessThanOrEqual(5);
      for (const l of lines) text.push(typeof l === 'string' ? l : l('Robin'));
    }
    expect(text.join(' ')).not.toMatch(/\b(lose|lost|fail(ed)?|game over|streak)\b/i);
    expect(HOW_TO).toHaveLength(6);
  });

  test('lines are stable for a seed and move with the count', () => {
    const pick = (n: number) => line('plank', 5, n);
    expect(pick(3)).toBe(pick(3));
    expect(new Set(Array.from({ length: 20 }, (_, n) => pick(n))).size).toBeGreaterThan(1);
    expect(line('notMine' satisfies LineKey, 5, 1, 'Robin')).toContain('Robin');
  });

  test('catch-up captions', () => {
    expect(catchUpLine('Robin', 'Spar', { rows: 0, cols: 1, chain: 1 })).toBe('Robin laid a spar. Mast raised!');
    expect(catchUpLine('Robin', 'Peg', { rows: 0, cols: 0, chain: 0 })).toBe('Robin tucked a peg in.');
    expect(catchUpLine('Robin', 'Peg', { rows: 1, cols: 0, chain: 3 })).toBe("Robin tucked a peg in. Plank! Chain's at 3.");
    expect(FAMILIES.every((f) => !didWhat(f.name).startsWith('laid a ') || ['Slat', 'Spar'].includes(f.name))).toBe(true);
  });
});
