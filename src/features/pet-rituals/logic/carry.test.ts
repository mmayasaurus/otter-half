import { expect, it } from 'vitest';
import { carryDay, carryItem, cleanLine, planCarry } from './carry';
import type { Carried } from './carry';

const at = (d: number, h: number, m = 0): number => new Date(2026, 11, d, h, m).getTime();
const item = (id: string, date: string): Carried => ({ id, schedule: { kind: 'once', date } });

it('lands on the day after the night', () => {
  expect(carryDay(at(25, 23, 30))).toBe('2026-12-26');
  expect(carryDay(at(26, 1, 30))).toBe('2026-12-26');
  expect(carryDay(at(26, 4, 59))).toBe('2026-12-26');
  expect(carryDay(at(26, 5))).toBe('2026-12-27');
  expect(carryDay(at(31, 23))).toBe('2027-01-01');
});
it('tidies a line', () => {
  expect(cleanLine('  Call \n the   dentist ')).toBe('Call the dentist');
  expect(cleanLine(' \n ')).toBe('');
  expect(cleanLine('x'.repeat(80))).toHaveLength(60);
  expect([...cleanLine('🏮'.repeat(80))]).toHaveLength(60);
});
it('carries one line at a time', () => {
  const upsert = { title: 'Call the dentist', date: '2026-12-26' };
  expect(planCarry([], 'Call the dentist', at(25, 23, 30))).toEqual({ archive: [], upsert });
  expect(planCarry([], 'Call the dentist', at(26, 1, 30))).toEqual({ archive: [], upsert });
  expect(planCarry([item('A', '2026-12-26')], 'Buy stamps', at(25, 23, 50))).toEqual({ archive: [], update: { id: 'A', title: 'Buy stamps' } });
  expect(planCarry([item('A', '2026-12-24')], 'Call the dentist', at(25, 23))).toEqual({ archive: ['A'], upsert });
  expect(planCarry([item('A', '2026-12-26'), item('B', '2026-12-20')], '   ', at(25, 23))).toEqual({ archive: ['A'] });
});
it('is a private once-item', () => {
  expect(carryItem('m', 'Buy stamps', '2026-12-26')).toMatchObject({ mode: 'mine', share: 'me', module: 'pet-rituals', schedule: { kind: 'once', date: '2026-12-26', part: 'morning' } });
});
