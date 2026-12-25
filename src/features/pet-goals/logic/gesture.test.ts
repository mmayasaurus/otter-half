import { describe, expect, it } from 'vitest';
import { GESTURE, canHold, gestureEnd, gestureMove, gestureStart, rowOffset } from './gesture';

const W = 360;

describe('row gestures', () => {
  it('reads a short, still press as a tap', () => {
    const s = gestureMove(gestureStart(100, 100, 0), 104, 103, 80);
    expect(canHold(s)).toBe(true);
    expect(gestureEnd(s, 200, W)).toBe('tap');
    expect(gestureEnd(s, GESTURE.holdMs - 1, W)).toBe('tap');
  });

  it('is no longer a tap once the long press has had its time', () => {
    expect(gestureEnd(gestureStart(0, 0, 0), GESTURE.holdMs, W)).toBe('none');
  });

  it('ends a tap and a long press on 10 px of movement', () => {
    const s = gestureMove(gestureStart(100, 100, 0), 110, 100, 50);
    expect(canHold(s)).toBe(false);
    expect(gestureEnd(s, 60, W)).toBe('none');
    // coming home again does not revive it
    expect(gestureEnd(gestureMove(s, 100, 100, 90), 120, W)).toBe('none');
  });

  it('leaves vertical movement to the page', () => {
    const s = gestureMove(gestureStart(100, 100, 0), 97, 130, 50);
    expect(s.phase).toBe('dead');
    expect(gestureEnd(gestureMove(s, -200, 130, 100), 110, W)).toBe('none');
  });

  it('locks to a swipe after 12 px sideways and follows the finger', () => {
    const s = gestureMove(gestureStart(300, 100, 0), 287, 102, 30);
    expect(s.phase).toBe('swipe');
    expect(gestureMove(s, 200, 180, 100).dx).toBe(-100);
  });

  it('sets aside past 35% of the width, however slowly', () => {
    let s = gestureMove(gestureStart(300, 100, 0), 280, 100, 100);
    s = gestureMove(s, 300 - W * 0.35 - 1, 100, 2000);
    expect(gestureEnd(s, 3000, W)).toBe('swipe');
    s = gestureMove(s, 300 - W * 0.35 + 1, 100, 3100);
    expect(gestureEnd(s, 4000, W)).toBe('none');
  });

  it('accepts a fast flick, but not one that stopped or a tiny twitch', () => {
    let s = gestureMove(gestureStart(300, 100, 0), 280, 100, 20);
    s = gestureMove(s, 240, 100, 60);
    expect(gestureEnd(s, 65, W)).toBe('swipe');
    expect(gestureEnd(s, 400, W)).toBe('none');
    expect(gestureEnd(gestureMove(gestureStart(300, 100, 0), 280, 100, 10), 12, W)).toBe('none');
  });

  it('never sets aside on a swipe to the right', () => {
    const s = gestureMove(gestureStart(10, 100, 0), 300, 100, 100);
    expect(gestureEnd(s, 110, W)).toBe('none');
  });

  it('draws the row under the finger, or lets it lean when it cannot go', () => {
    expect(rowOffset(-120, true)).toBe(-120);
    expect(rowOffset(-120, false)).toBeGreaterThan(-18);
    expect(rowOffset(-120, false)).toBeLessThan(0);
    expect(rowOffset(200, true)).toBeLessThan(18);
    expect(rowOffset(0, true)).toBe(0);
  });
});
