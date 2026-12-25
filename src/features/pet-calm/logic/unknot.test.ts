import { describe, expect, it } from 'vitest';
import { buildUnknot, plannedSeconds, stopsDone } from './unknot';

const ids = (stops: 4 | 7) => buildUnknot(stops, 'squeeze').map((s) => s.id);

describe('buildUnknot', () => {
  it('runs from the feet upward between an intro and an outro', () => {
    expect(ids(4)).toEqual(['intro', 'lower', 'middle', 'arms4', 'face-neck', 'outro']);
    expect(ids(7)).toEqual(['intro', 'feet', 'legs', 'belly', 'shoulders', 'arms', 'neck', 'face', 'outro']);
  });
  it('squeezes for five and lets go for fifteen, with different cues', () => {
    for (const s of buildUnknot(7, 'squeeze').slice(1, -1)) {
      expect(s.timeline).toEqual([{ label: 'Squeeze gently', seconds: 5, cue: 'in' }, { label: 'Let go', seconds: 15, cue: 'out' }]);
    }
  });
  it('rests for twenty in the no-squeeze style, with its own words', () => {
    const notice = buildUnknot(4, 'notice');
    const squeeze = buildUnknot(4, 'squeeze');
    for (const s of notice.slice(1, -1)) expect(s.timeline).toEqual([{ label: 'Rest here', seconds: 20, cue: 'out' }]);
    notice.slice(0, -1).forEach((s, i) => expect(s.body).not.toBe(squeeze[i].body));
  });
  it('takes 100 and 160 seconds in either style', () => {
    for (const style of ['squeeze', 'notice'] as const) {
      expect(plannedSeconds(buildUnknot(4, style))).toBe(100);
      expect(plannedSeconds(buildUnknot(7, style))).toBe(160);
    }
  });
  it('lets every stop be skipped', () => {
    expect(buildUnknot(7, 'squeeze').every((s) => s.skippable !== false)).toBe(true);
  });
});

it('counts real stops only', () => {
  expect(stopsDone(['intro', 'feet', 'legs', 'outro'])).toBe(2);
  expect(stopsDone(['intro'])).toBe(0);
});
