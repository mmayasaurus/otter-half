import { expect, it } from 'vitest';
import { fmt, lintTemplate } from '@/kits/rpg-ui';
import { ALL_LINES, DIGESTS, HINTS, LESSONS, NOTABLE, OPENINGS, pickLine, REGROUPS, SEALED } from './strings';

it('every line passes the lint of the Adventure', () => {
  const problems = ALL_LINES.flatMap((l) => lintTemplate(l.t, l.keys).map((why) => `${why} :: ${l.t}`));
  expect(problems).toEqual([]);
});

it('every line fills in with the keys it declares', () => {
  for (const l of ALL_LINES) {
    const numeric = new Set(['n', 'm', 'k']);
    const text = fmt(l.t, Object.fromEntries(l.keys.map((k) => [k, numeric.has(k) ? 2 : 'Mo'])));
    expect(text).not.toMatch(/[{}]|…/);
  }
});

it('has the quantities of the spec, all different', () => {
  expect([OPENINGS.length, SEALED.length, REGROUPS.length, Object.keys(HINTS).length]).toEqual([16, 12, 16, 8]);
  expect(Object.values(NOTABLE).flat()).toHaveLength(14);
  expect(Object.values(DIGESTS).flat()).toHaveLength(10);
  expect(Object.keys(LESSONS)).toHaveLength(6);
  const prose = [...OPENINGS, ...SEALED, ...REGROUPS, ...Object.values(HINTS), ...Object.values(NOTABLE).flat()].map((l) => l.t);
  expect(new Set(prose).size).toBe(prose.length);
});

it('picks a line for any number', () => {
  expect(pickLine(['a', 'b'], -3)).toBe('b');
  expect(pickLine(['a', 'b'], 4)).toBe('a');
});
