import { expect, it } from 'vitest';
import { hopList } from './hop';

it('draws at most eight, and something of everything', () => {
  expect(hopList({ 'spare-line': 2 })).toEqual(['spare-line', 'spare-line']);
  expect(hopList({ shells: 15 })).toEqual(['shells', 'shells']);
  const many = hopList({ 'shells': 400, 'spare-line': 20, 'ember-salt': 1 });
  expect(many).toHaveLength(8);
  expect(new Set(many)).toEqual(new Set(['shells', 'spare-line', 'ember-salt']));
  expect(hopList({})).toEqual([]);
});
