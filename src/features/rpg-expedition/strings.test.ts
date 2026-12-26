import { describe, expect, it } from 'vitest';
import { lintTemplate } from '@/kits/rpg-ui';
import { KEYS, KIND, S, SETS, SHELLS, SINCE, STAMP_NAMES, softTime } from './strings';

const all: [string, string][] = [
  ...Object.entries(S), ...Object.entries(SINCE),
  ...Object.entries(SETS).flatMap(([k, list]) => list.map((t, i): [string, string] => [`${k}.${i}`, t])),
  ...Object.entries(KIND).flatMap(([k, v]): [string, string][] => [[`${k}.name`, v.name], [`${k}.line`, v.line]]),
  ...Object.entries(STAMP_NAMES), ...SHELLS.map((t, i): [string, string] => [`shell.${i}`, t]),
];

describe('strings', () => {
  it.each(all)('%s is kind, short and well-formed', (_key, template) => {
    expect(lintTemplate(template, KEYS)).toEqual([]);
  });
  it('holds as many lines as the spec asks for', () => {
    const n = Object.fromEntries(Object.entries(SETS).map(([k, l]) => [k, l.length]));
    expect(n).toMatchObject({ setOff: 4, sync: 6, split: 6, regroup: 5, lid: 5, closer: 6, resting: 3 });
    expect(SETS.greeting.length + SETS.back.length).toBe(8);
    expect(Object.keys(SINCE)).toHaveLength(5);
    expect(Object.keys(STAMP_NAMES)).toHaveLength(16);
  });
  it('speaks softly about time', () => {
    expect(softTime(5 * 60_000)).toBe('in a few minutes');
    expect(softTime(60 * 60_000)).toBe('in about an hour');
    expect(softTime(118 * 60_000)).toBe('in about 2 hours');
  });
});
