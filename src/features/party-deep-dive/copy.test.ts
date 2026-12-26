// The words on the screens (spec 9): none of the banned ones, in any string or JSX text of this module.
import { describe, expect, it } from 'vitest';

const files = import.meta.glob<string>(['./*.ts', './parts/*.{ts,tsx}', './screens/*.tsx', './App.tsx', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true });
const BANNED = /\b(compatibility|score|fail(ed|s)?|lose|loses|wrong|streak|refused|overdue|still waiting on|should|must)\b/i;

/** Quoted strings with a space in them (so not identifiers, classes aside) and text between tags. */
function wordsOf(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
  return [
    ...[...code.matchAll(/'((?:[^'\\\n]|\\.)* (?:[^'\\\n]|\\.)*)'|"([^"\n]* [^"\n]*)"|`([^`]* [^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? ''),
    ...[...code.matchAll(/>([^<>{}=;]+)</g)].map((m) => m[1] ?? ''),
  ].filter((t) => !t.startsWith('[party-deep-dive]'));
}

describe('copy', () => {
  it('finds the files', () => expect(Object.keys(files).length).toBeGreaterThan(15));
  it.each(Object.entries(files))('%s keeps to the tone', (_, source) => {
    expect(wordsOf(source).filter((t) => BANNED.test(t))).toEqual([]);
  });
});
