import { describe, expect, it } from 'vitest';
import { coachLine } from './coach';
import { COACH } from './content';
import { G5, play } from './testing';

describe('the learner line', () => {
  it('takes the first that applies', () => {
    expect(coachLine(play(3, `${G5} v01`), 1)).toBe(COACH.scoop);
    expect(coachLine(play(3, 'h00 v00 h10 v01'), 1)).toBe(COACH.again);
    expect(coachLine(play(3, 'v00 v01 v02 v03 v10 v11 v12 v13 v20 v21 v22 v23'), 1)).toBe(COACH.late);
    expect(coachLine(play(3, 'h00'), 1)).toBe(COACH.trap);
    // a run on offer that nobody has started yet is not "yours" yet
    expect(coachLine(play(3, G5), 1)).toBe(COACH.trap);
  });
});
