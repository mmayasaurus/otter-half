import { describe, expect, it } from 'vitest';
import { swipeOf } from './useSwipe';

describe('swiping a card', () => {
  it('needs a clear sideways movement', () => {
    expect([swipeOf(-64, 0), swipeOf(64, 39), swipeOf(-200, -20)]).toEqual(['next', 'back', 'next']);
    expect([swipeOf(-63, 0), swipeOf(120, 40), swipeOf(-120, -60), swipeOf(0, 0)]).toEqual([null, null, null, null]);
  });
});
