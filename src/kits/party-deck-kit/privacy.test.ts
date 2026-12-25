// Static half of the attribution law (spec 2.4, acceptance item 10).
import { expect, it } from 'vitest';

const files = import.meta.glob(['./**/*.ts', './**/*.tsx', '!./**/*.test.*'],
  { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const sources = Object.entries(files).map(([file, text]) => ({ file: file.slice(2), text }));
const filesWith = (word: string) => sources.filter((s) => s.text.includes(word)).map((s) => s.file);

it('the partner half is read nowhere, and the shared halves in one file each', () => {
  expect(sources.length).toBeGreaterThan(20);
  expect(sources.filter((s) => /\btheirs\b/.test(s.text)).map((s) => s.file)).toEqual([]);
  expect(filesWith('fenceUnion')).toEqual(['store/fenceStore.ts']);
  expect(filesWith('useMutualOptIn')).toEqual(['store/consent.ts']);
});

it('no component shows a logic-only count', () => {
  for (const s of sources.filter((f) => f.file.startsWith('ui/'))) expect(s.text, s.file).not.toMatch(/\b(remaining|available)\(/);
});
