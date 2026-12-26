import { expect, it } from 'vitest';
import { recap, YARN_KINDS, YARN_TEMPLATES, yarnLine, type YarnEntry } from './index';
import { freeze } from './testkit';

const entry = (i: number, kind: string, by: YarnEntry['by'] = 'm-b', data: YarnEntry['data'] = {}): YarnEntry => ({ id: 'y' + i, at: 1000 + i, by, kind, chapterId: 'ch-fx', data });
const names = { 'm-a': 'Alder', 'm-b': 'Birch' };

it('tells at most three things, the same way every time', () => {
  const kinds = [...YARN_KINDS, 'something-newer'];
  const entries = freeze(Array.from({ length: 50 }, (_, i) => entry(i, kinds[i % kinds.length]!, (['m-a', 'm-b', 'both', 'fray'] as const)[i % 4]!, i % 2 ? { fish: 'Pocket Eel', title: 'Mend the net', name: 'Birch' } : {})));
  const out = recap(entries.slice(), 1000, 'm-a', { names });
  expect(out.lines).toHaveLength(3);
  expect(out.highlights).toHaveLength(3);
  expect(recap(entries.slice().reverse(), 1000, 'm-a', { names })).toEqual(out);
  for (const line of recap(entries.slice(), 0, 'm-a', { names, include: 'all', max: 50 }).lines) {
    expect(line).not.toMatch(/[{}]|undefined|\b(ch|sc|mv)-|\b[a-z]+\.[a-z]+\b/);
    expect(line).not.toMatch(/\b(yesterday|today|tomorrow|days?|weeks?|hours?|ago|since|finally|while)\b/i);
  }
});

it('leaves out the reader, orders by weight, prints oldest first', () => {
  const entries = [entry(1, 'line.tied'), entry(2, 'run.untangle'), entry(3, 'run.untangle'), entry(4, 'run.camp'), entry(5, 'gift.given', 'm-a'), entry(6, 'run.scene')];
  const out = recap(entries, 0, 'm-a', { names });
  expect(out.highlights.map((e) => e.kind)).toEqual(['line.tied', 'run.untangle', 'run.scene']);
  expect(out.lines[1]).toMatch(/^2 /);
  expect(recap(entries, 6000, 'm-a')).toEqual({ lines: [], highlights: [] });
});

it('every kind has a line that needs nothing, and all of them fit', () => {
  expect(YARN_KINDS).toHaveLength(27);
  let lines = 0;
  for (const kind of YARN_KINDS) {
    const t = YARN_TEMPLATES[kind]!;
    expect(t.one.length, kind).toBeGreaterThanOrEqual(2);
    expect(t.one.at(-1), kind).not.toMatch(/\{(?!by\}|n\})/);
    for (const text of [...t.one, ...(t.many ?? [])]) {
      lines++;
      expect(text.length, text).toBeLessThanOrEqual(120);
    }
    expect(yarnLine(entry(1, kind), 'm-a', { names })).not.toBe('');
  }
  console.log(`yarn: ${lines} lines`);
  expect(yarnLine(entry(1, 'nobody.knows'))).toBe('');
});

it('never prints an id: a value nobody has a name for counts as missing', () => {
  const e = entry(1, 'fish.first', 'm-b', { fish: 'fs-pocket-eel' });
  const safe = 'A new fish was introduced to everybody and then went home.';
  const first = [1, 2, 3, 4].map((i) => ({ ...e, id: 'z' + i })).find((x) => yarnLine(x, 'm-a', { label: () => 'Pocket Eel' }) !== safe)!;
  expect(yarnLine(first, 'm-a', { label: () => 'Pocket Eel' })).toBe('Your partner landed a Pocket Eel. It was asked to sign the book, and did.');
  expect(yarnLine({ ...first, data: { fish: 'Pocket Eel' } }, 'm-a')).toContain('Pocket Eel');
  expect(yarnLine(first, 'm-a')).toBe(safe);
  expect(yarnLine(first, 'm-a', { label: () => undefined })).toBe(safe);
  expect(recap([first], 0, 'm-a').lines).toEqual([safe]);
  const templates = { t: { one: ['{x}!', 'Something.'] } };
  const says = (data: YarnEntry['data']): string[] => [1, 2, 3, 4].map((i) => yarnLine({ ...entry(1, 't', 'm-b', data), id: 'z' + i }, 'm-a', { templates }));
  for (const x of ['undertow', 'ch2-enc-rumor', 'run.scene']) expect(new Set(says({ x }))).toEqual(new Set(['Something.']));
  for (const x of ['Mend the net', '12', 7]) expect(says({ x })).toContain(`${x}!`);
  // What somebody typed as a name is printed the way it was typed.
  expect(yarnLine(entry(1, 't', 'm-b', { name: 'anne-lou' }), 'm-a', { templates: { t: { one: ['{name}.'] } } })).toBe('anne-lou.');
});

it('speaks of you, your partner, both and Fray', () => {
  const templates = { t: { one: ['{by}.'] } };
  const by = (who: YarnEntry['by']): string => yarnLine(entry(1, 't', who), 'm-a', { templates });
  expect([by('m-a'), by('m-b'), by('both'), by('fray')]).toEqual(['You.', 'Your partner.', 'Both of you.', 'Fray.']);
});
