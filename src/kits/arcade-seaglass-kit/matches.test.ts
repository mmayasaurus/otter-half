import { describe, expect, it } from 'vitest';
import { bytesOf } from './board';
import { classifyGroup, findGroups, madeCode, pivotOf } from './matches';
import { board, cell } from './testkit';

const groupsOf = (changes: Record<string, string>) => findGroups(bytesOf(board(changes)));
const paint = (glass: string, spots: Array<[number, number]>): Record<string, string> =>
  Object.fromEntries(spots.map(([c, r]) => [`${c},${r}`, glass]));

describe('findGroups', () => {
  it('finds nothing on the quiet board', () => expect(groupsOf({})).toEqual([]));

  it.each([[3, null], [4, 'wave'], [5, 'moonstone'], [6, 'moonstone']] as const)('a straight line of %i makes %s', (n, made) => {
    const spots = Array.from({ length: n }, (_, k) => [k, 0] as [number, number]);
    const next = n < 7 ? { [`${n},0`]: 'f.' } : {};
    const [group, ...rest] = groupsOf({ ...paint('d.', spots), ...next });
    expect(rest).toEqual([]);
    expect(group.cells).toEqual(spots.map(([c, r]) => cell(c, r)));
    expect(group.glass).toBe(3);
    expect(group.longest).toBe(n);
    expect(classifyGroup(group, 3)).toBe(made);
  });

  const L: Array<[number, number]> = [[1, 1], [1, 2], [1, 3], [2, 3], [3, 3]];
  const T: Array<[number, number]> = [[1, 1], [2, 1], [3, 1], [2, 2], [2, 3]];
  const PLUS: Array<[number, number]> = [[2, 1], [1, 2], [2, 2], [3, 2], [2, 3]];
  it.each([['L', L, [1, 3]], ['T', T, [2, 1]], ['plus', PLUS, [2, 2]]] as const)('merges the runs of a %s into one group with its corner as pivot', (_n, spots, corner) => {
    const state = board({ ...paint('d.', spots as Array<[number, number]>), '0,3': 'f.', '4,3': 'f.', '1,0': 'f.', '1,4': 'f.', '2,4': 'f.', '4,2': 'f.', '0,2': 'f.', '2,0': 'f.', '0,1': 'f.', '4,1': 'f.' });
    const groups = findGroups(bytesOf(state)).filter((g) => g.glass === 3);
    expect(groups).toHaveLength(1);
    expect(groups[0].cells).toHaveLength(5);
    expect(groups[0].hasH && groups[0].hasV).toBe(true);
    expect(classifyGroup(groups[0], 3)).toBe('whirlpool');
    expect(pivotOf(groups[0], 'whirlpool', bytesOf(state), null)).toBe(cell(corner[0], corner[1]));
  });

  it('a T whose bar is four long is still a whirlpool, and a five-bar beats it', () => {
    const four = groupsOf({ ...paint('d.', [[0, 1], [1, 1], [2, 1], [3, 1], [1, 2], [1, 3]]), '4,1': 'f.', '1,4': 'f.', '1,0': 'f.' }).filter((g) => g.glass === 3);
    expect(four).toHaveLength(1);
    expect(classifyGroup(four[0], 3)).toBe('whirlpool');
    const five = groupsOf({ ...paint('d.', [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [1, 3]]), '5,1': 'f.', '1,4': 'f.', '1,0': 'f.' }).filter((g) => g.glass === 3);
    expect(classifyGroup(five[0], 3)).toBe('moonstone');
    expect(classifyGroup(five[0], 2)).toBe('whirlpool');
  });

  it('keeps two separate groups apart in one pass', () => {
    const groups = groupsOf({ '3,0': 'f.', ...paint('d.', [[0, 0], [1, 0], [2, 0]]), ...paint('a.', [[4, 7], [5, 7], [6, 7]]) });
    expect(groups.map((g) => [g.glass, g.cells.length])).toEqual([[3, 3], [0, 3]]);
  });

  it.each(['#.', '1.', 'A.', 'M.'])('a run is broken by %s', (breaker) => {
    expect(groupsOf({ '0,0': 'd.', '1,0': 'd.', '2,0': breaker, '3,0': 'd.', '4,0': 'd.', '5,0': 'f.' }).filter((g) => g.glass === 3)).toEqual([]);
  });

  it('tangled tiles, Waves and Whirlpools match like any glass', () => {
    expect(groupsOf({ '0,0': 'dk', '1,0': 'd-', '2,0': 'd@', '3,0': 'f.' })[0].cells).toEqual([0, 1, 2]);
  });
});

describe('what a group makes', () => {
  const lineOf = (n: number) => findGroups(bytesOf(board({ ...paint('d.', Array.from({ length: n }, (_, k) => [k, 0] as [number, number])), [`${n},0`]: 'f.' })))[0];
  it('falls through the tiers', () => {
    expect([3, 2, 1, 0].map((tier) => classifyGroup(lineOf(5), tier))).toEqual(['moonstone', 'wave', 'wave', null]);
    expect([1, 0].map((tier) => classifyGroup(lineOf(4), tier))).toEqual(['wave', null]);
  });
  it('puts a cascade Wave on the second cell of its run, along the run', () => {
    const state = board({ ...paint('d.', [[0, 0], [1, 0], [2, 0], [3, 0]]), '4,0': 'f.' });
    const [group] = findGroups(bytesOf(state));
    expect(pivotOf(group, 'wave', bytesOf(state), null)).toBe(1);
    expect(madeCode(group, 'wave', null)).toBe(1);
  });
  it('a swap decides the pivot and the direction', () => {
    const state = board({ ...paint('d.', [[0, 0], [1, 0], [2, 0], [3, 0]]), '4,0': 'f.' });
    const [group] = findGroups(bytesOf(state));
    const swap = { a: cell(2, 1), b: cell(2, 0) };
    expect(pivotOf(group, 'wave', bytesOf(state), swap)).toBe(2);
    expect(madeCode(group, 'wave', swap)).toBe(2);
  });
  it('moves off a tangled pivot, and makes nothing when everything is tangled', () => {
    const some = board({ '0,0': 'dk', '1,0': 'dk', '2,0': 'd.', '3,0': 'd.', '4,0': 'f.' });
    expect(pivotOf(findGroups(bytesOf(some))[0], 'wave', bytesOf(some), null)).toBe(2);
    const all = board({ '0,0': 'dk', '1,0': 'dk', '2,0': 'dk', '3,0': 'dk', '4,0': 'f.' });
    expect(pivotOf(findGroups(bytesOf(all))[0], 'wave', bytesOf(all), null)).toBe(-1);
  });
});
