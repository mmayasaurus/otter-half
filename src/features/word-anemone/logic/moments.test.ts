import { describe, expect, it } from 'vitest';
import { RING, ROBIN, SAM, find } from './fixtures';
import { isFirstBloom, momentsOwed, rankToCelebrate, rankToTell } from './moments';
import { legalFinds, tideOf } from './score';
import type { FoundDoc } from '../types';

const tide = (finds: FoundDoc[], max = 40) => tideOf(legalFinds(finds, RING), max, { joint: [SAM, ROBIN] });

describe('after a claim', () => {
  const base = [find('tank', SAM)];
  it('calls only one full bloom the first', () => {
    const one = find('blanket', SAM);
    expect(isFirstBloom(tide(base), one)).toBe(true);
    expect(isFirstBloom(tide([...base, one]), find('blanket', ROBIN))).toBe(false);
    expect(isFirstBloom(tide(base), find('talk', SAM))).toBe(false);
  });
  it('celebrates a rank once, also when it was reached elsewhere', () => {
    expect(rankToCelebrate(1, tide([...base, find('table', SAM)]).rank)).toBe(2);
    expect(rankToCelebrate(2, 2)).toBeNull();
    expect(rankToCelebrate(4, 2)).toBeNull();
  });
});

describe('what a member may report', () => {
  const half = [find('tank', SAM, { pts: 15 })];
  it('a finish from Half Tide, only for someone who added a word', () => {
    expect(momentsOwed(tide(half), SAM, ROBIN, undefined)).toEqual(['finish']);
    expect(momentsOwed(tide(half), ROBIN, SAM, undefined)).toEqual([]);
    expect(momentsOwed(tide(half), SAM, ROBIN, { finish: true })).toEqual([]);
    expect(momentsOwed(tide([find('tank', SAM)]), SAM, ROBIN, undefined)).toEqual([]);
  });
  it('together from High Tide, only when both added a word', () => {
    const high = [find('tank', SAM, { pts: 25 })];
    expect(momentsOwed(tide(high), SAM, ROBIN, undefined)).toEqual(['finish']);
    const both = [...high, find('talk', ROBIN)];
    expect(momentsOwed(tide(both), SAM, ROBIN, undefined)).toEqual(['finish', 'together', 'tally']);
    expect(momentsOwed(tide(both), ROBIN, SAM, { finish: true, together: true })).toEqual(['tally']);
    expect(momentsOwed(tide(both), SAM, null, undefined)).toEqual(['finish']);
  });
});

it('King Tide is reported by either phone, whoever placed the last word', () => {
  const full = [
    find('tank', SAM, { pts: 20 }), find('talk', SAM), find('table', SAM), find('tablet', ROBIN, { pts: 20 }), find('talent', ROBIN),
  ];
  expect(momentsOwed(tide(full), SAM, ROBIN, { finish: true, together: true })).toEqual(['tally']);
  const last = [...full, find('kentle', ROBIN, { req: false, deep: true })];
  for (const [me, other] of [[SAM, ROBIN], [ROBIN, SAM]]) {
    expect(momentsOwed(tide(last), me, other, { finish: true, together: true })).toEqual(['tally', 'king']);
  }
});

it('tells the partner about a rank once, and only if this visit earned it', () => {
  const ask = { rank: 3 as const, told: 0, claimed: true, paired: true };
  expect(rankToTell(ask)).toBe(3);
  expect(rankToTell({ ...ask, told: 3 })).toBeNull();
  expect(rankToTell({ ...ask, claimed: false })).toBeNull();
  expect(rankToTell({ ...ask, paired: false })).toBeNull();
  expect(rankToTell({ ...ask, rank: 1 })).toBeNull();
});
