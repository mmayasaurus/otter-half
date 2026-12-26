import { describe, expect, it } from 'vitest';
import { lintTemplate } from '@/kits/rpg-ui';
import { ALL_STRINGS, ASIDES, FRAY_TODAY, LABELS, PROLOGUE, S, labelOf, pickVariant } from './strings';
import { TODAY_LABELS } from './today';

const all = [...ALL_STRINGS, ...Object.values(TODAY_LABELS)];

describe('strings', () => {
  it('every line passes the lint of the Adventure', () => {
    const problems = all.flatMap((s) => {
      // the prologue is read aloud on its own card; its sentences are held to the limit one by one
      const parts = (PROLOGUE as readonly string[]).includes(s) ? s.split(/(?<=\.) /) : [s];
      return parts.flatMap((p) => lintTemplate(p).map((why) => `${p} -> ${why}`));
    });
    expect(problems).toEqual([]);
  });
  it('nothing about a partner says when, how long, or what is missing', () => {
    const about = all.filter((s) => /\{partner/.test(s));
    expect(about.length).toBeGreaterThan(2);
    for (const s of about) expect(s).not.toMatch(/\b(ago|since|last|yet|still|hours?|days?|hasn't|has not)\b|\d+ ?(day|hour)/i);
  });
  it('the sets are full and hold no doubles', () => {
    expect(ASIDES).toHaveLength(8);
    expect(FRAY_TODAY).toHaveLength(6);
    const rows: string[] = Object.values(LABELS).flat();
    for (const row of Object.values(LABELS)) expect(new Set(row).size).toBe(row.length);
    expect(new Set([...ASIDES, ...FRAY_TODAY]).size).toBe(14);
    expect(Object.keys(S).length + rows.length).toBeGreaterThan(140);
  });
  it('variants are stable, and labels start with a capital', () => {
    expect(pickVariant(ASIDES, '42')).toBe(pickVariant(ASIDES, '42'));
    expect(labelOf('resume.fray', 'k', { title: 'the Snarl' })).toBe('The Snarl, with Fray');
  });
});

it('every say() hands over what its line asks for', () => {
  const sources = import.meta.glob<string>(['./*.{ts,tsx}', '!./*.test.ts', '!./strings.ts'], { query: '?raw', import: 'default', eager: true });
  const problems: string[] = [];
  let calls = 0;
  for (const [file, src] of Object.entries(sources)) {
    for (const [, key, vars] of src.matchAll(/say\('([a-z.-]+)'(?:, \{([^}]*)\})?/g)) {
      calls++;
      const line = (S as Record<string, string>)[key!] ?? '';
      if (!line) problems.push(`${file}: ${key} is not a string`);
      const given = [...(vars ?? '').matchAll(/(?:^|,)\s*(\w+)\s*(?=[:,]|$)/g)].map((m) => m[1]);
      for (const [, name] of line.matchAll(/\{(\w+)/g)) if (!given.includes(name)) problems.push(`${file}: ${key} without ${name}`);
    }
  }
  expect(calls).toBeGreaterThan(35);
  expect(problems).toEqual([]);
});
