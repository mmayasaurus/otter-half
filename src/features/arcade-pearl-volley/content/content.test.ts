import { describe, expect, it } from 'vitest';
import { CURRENT_NAMES, MY_WIN, PEBBLE_SAYS, RALLY_BEST, RALLY_CALLS, RALLY_LINES, THEIR_WIN, inWords } from './copy';
import { LOOKS, lookFor } from './looks';

const SOURCE = import.meta.glob<string>('./copy.ts', { query: '?raw', import: 'default', eager: true });

describe('the words', () => {
  it('are all there, and all different', () => {
    const wins = [...MY_WIN.close, ...MY_WIN.clear];
    const theirs = [...THEIR_WIN.close, ...THEIR_WIN.clear].map((line) => line('Sam'));
    const rally = [...RALLY_LINES.map((line) => line('Twenty')), RALLY_BEST];
    const names = Object.values(CURRENT_NAMES).flat();
    const calls = Object.values(RALLY_CALLS).flat();
    expect([wins, theirs, rally, PEBBLE_SAYS, names, calls].map((set) => new Set(set).size)).toEqual([6, 6, 6, 10, 9, 9]);
    for (const name of names) expect(name).not.toMatch(/left|right|up|down/i);
  });
  it('never blame, and never call it by the words we do not use', () => {
    const text = SOURCE['./copy.ts'];
    expect(text).toContain('PEBBLE_SAYS');
    expect(text).not.toMatch(/\b(lives|game over|loser|lose|lost|fail|failed|streak|easy|missed)\b(?!:|Failed)/i);
  });
  it('count aloud', () => {
    expect([0, 13, 20, 23, 99, 100].map(inWords)).toEqual(['Zero', 'Thirteen', 'Twenty', 'Twenty-three', 'Ninety-nine', '100']);
  });
});

describe('pearl looks', () => {
  it('open one by one, and a closed one falls back to Moon', () => {
    expect(LOOKS.map((l) => l.opensAt)).toEqual([0, 10, 25, 50, 100]);
    expect(lookFor('squall', 50).id).toBe('squall');
    expect(lookFor('squall', 49).id).toBe('moon');
    expect(lookFor('nonsense', 999).id).toBe('moon');
    expect(new Set(LOOKS.map((l) => l.pattern)).size).toBe(5);
  });
});
