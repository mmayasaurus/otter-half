// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { dwell } from './RandomCard';
import { clock } from './TalkOverlay';

describe('time on screen', () => {
  it('tells a flick from a look from a conversation', () => {
    expect(dwell(50)).toEqual({ seen: null, talked: false });
    expect(dwell(9_999)).toEqual({ seen: 'passed', talked: false });
    expect(dwell(10_000)).toEqual({ seen: 'shown', talked: false });
    expect(dwell(45_000)).toEqual({ seen: 'shown', talked: true });
  });
  it('counts up without hours', () => {
    expect([clock(-5), clock(0), clock(61_900), clock(3_725_000)]).toEqual(['0:00', '0:00', '1:01', '62:05']);
  });
});
