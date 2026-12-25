import { describe, expect, it } from 'vitest';
import * as copy from './copy';
import { COVE_PLACES } from './places';
import { RIPPLE_TEMPLATES } from './ripples';

/** Every string anywhere inside a value. */
function strings(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`));
}
const visible = [
  ...strings({ ...copy }),
  ...strings(COVE_PLACES.map(({ name, blurb }) => ({ name, blurb })), 'places'),
  ...strings(RIPPLE_TEMPLATES.map(({ title }) => title), 'ripples'),
];
const BANNED = /\b(streaks?|missed|failed|lapsed|forgot|forgotten|overdue|lonely|sad|come back|should|must|pets?)\b/i;

describe('copy', () => {
  it('covers a lot of strings', () => expect(visible.length).toBeGreaterThan(200));
  it('uses none of the words the Cove never says', () => {
    expect(visible.filter(([, text]) => BANNED.test(text))).toEqual([]);
  });
  it('has the promised number of variants, all different', () => {
    for (const lines of Object.values(copy.TOAST_LINES)) expect(new Set(lines).size).toBe(4);
    for (const lines of Object.values(copy.WHERE_LINES)) expect(new Set(lines).size).toBe(5);
  });
  it('fills what it can and leaves the rest', () => {
    expect(copy.fill('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });
});
