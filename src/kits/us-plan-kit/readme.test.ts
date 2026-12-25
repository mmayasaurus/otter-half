// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import * as kit from '.';
import readme from './README.md?raw';

const ctx = (mode: string) => ({ today: '2027-01-13', me: 'a', partner: 'b', mode, weekStartsOn: 1 });

const examples = readme.split('\n').flatMap((line) => {
  const m = /^(\S.*) \/\/ → (.+)$/.exec(line);
  return m ? [[m[1], m[2]] as const] : [];
});

it('found the examples', () => {
  expect(examples.length).toBeGreaterThan(35);
});

it.each(examples)('%s', (code, result) => {
  const names = Object.keys(kit);
  const run = new Function('ctx', ...names, `return (${code});`) as (...args: unknown[]) => unknown;
  expect(run(ctx, ...Object.values(kit))).toEqual(JSON.parse(result));
});

it('mentions every export', () => {
  for (const name of Object.keys(kit)) expect(readme, name).toContain(name);
});
