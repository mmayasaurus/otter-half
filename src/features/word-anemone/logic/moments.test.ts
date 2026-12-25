import { describe, expect, it } from 'vitest';
import { RING, ROBIN, SAM, find } from './fixtures';
import { momentsForClaim, momentsOwed, rankToTell } from './moments';
import { legalFinds, tideOf } from './score';
import type { FoundDoc } from '../types';

const tide = (finds: FoundDoc[], max = 40) => tideOf(legalFinds(finds, RING), max, { joint: [SAM, ROBIN] });
const types = (list: { type: string }[]) => list.map((m) => m.type);

describe('after a claim', () => {
  const base = [find('tank', SAM)];
  it('notices a rank going up, and nothing when it does not', () => {
    const next = find('table', SAM);
    expect(momentsForClaim(tide(base), tide([...base, next]), next)).toEqual([{ type: 'rank', rank: 2 }]);
    const small = find('talk', SAM);
    expect(momentsForClaim(tide([...base, next]), tide([...base, next, small]), small)).toEqual([]);
  });
  it('celebrates every full bloom but calls only one the first', () => {
    const one = find('blanket', SAM);
    const two = { ...find('blanket', ROBIN), w: 'blanketta' };
    expect(momentsForClaim(tide(base), tide([...base, one]), one)[0]).toEqual({ type: 'bloom', first: true });
    expect(momentsForClaim(tide([...base, one]), tide([...base, one, two]), two)[0]).toEqual({ type: 'bloom', first: false });
  });
  it('crowns King Tide once both have three words', () => {
    const full = [find('tank', SAM), find('talk', SAM), find('table', SAM), find('tablet', ROBIN, { pts: 40 }), find('talent', ROBIN)];
    const last = find('kentle', ROBIN, { req: false, deep: true });
    expect(types(momentsForClaim(tide(full), tide([...full, last]), last))).toEqual(['king']);
  });
});

describe('what a member may report', () => {
  const half = [find('tank', SAM, { pts: 15 })];
  it('a finish from Half Tide, only for someone who added a word', () => {
    expect(types(momentsOwed(tide(half), SAM, ROBIN, undefined))).toEqual(['finish']);
    expect(momentsOwed(tide(half), ROBIN, SAM, undefined)).toEqual([]);
    expect(momentsOwed(tide(half), SAM, ROBIN, { finish: true })).toEqual([]);
    expect(momentsOwed(tide([find('tank', SAM)]), SAM, ROBIN, undefined)).toEqual([]);
  });
  it('together from High Tide, only when both added a word', () => {
    const high = [find('tank', SAM, { pts: 25 })];
    expect(types(momentsOwed(tide(high), SAM, ROBIN, undefined))).toEqual(['finish']);
    const both = [...high, find('talk', ROBIN)];
    expect(types(momentsOwed(tide(both), SAM, ROBIN, undefined))).toEqual(['finish', 'together', 'tally']);
    expect(types(momentsOwed(tide(both), ROBIN, SAM, { finish: true, together: true }))).toEqual(['tally']);
    expect(types(momentsOwed(tide(both), SAM, null, undefined))).toEqual(['finish']);
  });
});

it('tells the partner about a rank once, and only if this visit earned it', () => {
  const ask = { rank: 3 as const, told: 0, claimed: true, paired: true };
  expect(rankToTell(ask)).toBe(3);
  expect(rankToTell({ ...ask, told: 3 })).toBeNull();
  expect(rankToTell({ ...ask, claimed: false })).toBeNull();
  expect(rankToTell({ ...ask, paired: false })).toBeNull();
  expect(rankToTell({ ...ask, rank: 1 })).toBeNull();
});
