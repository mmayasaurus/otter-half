import { describe, expect, it } from 'vitest';
import { barnacle } from '@/kits/party-play-kit';
import { step } from '../testing/fixtures';
import { housePick, readRun, soloAnswer, soloDeal, soloNext, soloScore, soloStart, type House, type SoloRun } from './solo';

const never: House = { knows: () => false, pick: (_seed, options) => options[0]! };
const always: House = { ...never, knows: () => true };
function full(picks: number[], house: House): SoloRun {
  let run = soloStart('run', ['art', 'food', 'music']);
  picks.forEach((pick, i) => { run = soloNext(soloAnswer(soloDeal(run, 'art', step(`s${i}`)), pick, house), ['body']); });
  return run;
}

describe('the spar', () => {
  it('scores 100 a round and 200 for the seventh', () => {
    const run = full([0, 0, 1, 1, 1, 1, 0], never);
    expect(run.phase).toBe('done');
    expect(soloScore(run)).toEqual({ me: 400, barnacle: 0, correct: 3, answered: 7 });
    expect(soloScore(full([1, 1, 1, 1, 1, 1, 1], always))).toMatchObject({ me: 0, barnacle: 800 });
  });
  it('ignores what does not belong to the phase', () => {
    const run = soloStart('r', ['art']);
    expect(soloAnswer(run, 0, never)).toBe(run);
    expect(soloNext(run, [])).toBe(run);
    const open = soloDeal(run, 'art', step('x'));
    expect(soloDeal(open, 'art', step('y'))).toBe(open);
  });
  it('Barnacle is seeded: the same on every reload, and a miss is a real miss', () => {
    for (let round = 1; round <= 40; round++) {
      const pick = housePick(barnacle, 'id', round, step('x', 3, 2));
      expect(pick).toBe(housePick(barnacle, 'id', round, step('x', 3, 2)));
      expect([0, 1, 2, 3]).toContain(pick);
    }
    expect(housePick(never, 'id', 1, step('x', 1, 0))).not.toBe(0);
  });
  it('restores a stored run and refuses anything else', () => {
    const run = soloAnswer(soloDeal(soloStart('r', ['art']), 'art', step('x')), 1, never);
    expect(readRun(JSON.stringify(run))).toEqual(run);
    expect(readRun(JSON.stringify(full([0, 0, 0, 0, 0, 0, 0], never)))).not.toBeNull();
    for (const bad of [null, '', '{', '{}', JSON.stringify({ ...run, picks: [] }), JSON.stringify({ ...run, v: 2 })]) {
      expect(readRun(bad)).toBeNull();
    }
  });
});
