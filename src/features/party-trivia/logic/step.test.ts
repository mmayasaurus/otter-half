import { describe, expect, it } from 'vitest';
import { JUPITER, KEYS, RAFT, SAMPLES, identity } from '../testing/fixtures';
import { halve, toStep, touchesFence } from './step';

describe('toStep', () => {
  it('points at the right answer, whatever the shuffle', () => {
    for (const item of SAMPLES) for (let n = 0; n < 40; n++) {
      const step = toStep(item, `seed-${n}`);
      expect(step.opts[step.a]).toBe(item.answer);
      expect([...step.opts].sort()).toEqual([item.answer, ...item.distractors].sort());
    }
  });
  it('is the same on both phones and different between games', () => {
    expect(toStep(RAFT, 'x')).toEqual(toStep(RAFT, 'x'));
    expect(new Set(Array.from({ length: 60 }, (_, n) => toStep(RAFT, `s${n}`).a)).size).toBe(4);
  });
  it('carries the number and the topics only when there are any', () => {
    expect(toStep(KEYS, 'x').num).toEqual({ value: 88, unit: 'keys' });
    expect(toStep(RAFT, 'x')).not.toHaveProperty('num');
    expect(toStep(RAFT, 'x')).not.toHaveProperty('topics');
    expect(toStep({ ...RAFT, topics: ['health'] }, 'x').topics).toEqual(['health']);
  });
});

describe('halve', () => {
  it('washes away exactly two wrong options', () => {
    for (let n = 0; n < 30; n++) {
      const step = toStep(JUPITER, `h${n}`);
      const gone = halve(step, identity);
      expect(gone).toHaveLength(2);
      expect(new Set(gone).size).toBe(2);
      expect(gone).not.toContain(step.a);
    }
  });
});

it('touchesFence compares topics', () => {
  expect(touchesFence({ topics: ['faith'] }, new Set(['faith']))).toBe(true);
  expect(touchesFence({ topics: ['faith'] }, new Set(['health']))).toBe(false);
  expect(touchesFence({}, new Set(['health']))).toBe(false);
});
