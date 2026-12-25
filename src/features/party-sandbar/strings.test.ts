import { describe, expect, it } from 'vitest';
import { checkCopy } from '@/kits/party-play-kit';
import { SPARKS } from './content/sparks';
import * as strings from './strings';

const BANNED = /compatib|\bfail|\blos(e|es|er|ing|t)\b|\bwrong|\bstreak|\brefused|\boverdue|still waiting on|\bshould\b|\bmust\b|love language|has not answered|hasn't answered|last seen/i;

/** Every string an export can produce; functions are called with believable arguments. */
function spoken(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function') {
    const before = out.length;
    for (const args of [['Pip', 'cozy', 'today', '1 heart'], ['One', 1], [1, 1], [3, 7]]) {
      try {
        const said: unknown = (value as (...a: unknown[]) => unknown)(...args);
        if (typeof said === 'string') out.push(said);
      } catch { /* this one takes the other kind of argument */ }
    }
    if (out.length === before) throw new Error(`never spoke: ${String(value)}`);
  } else if (Array.isArray(value)) value.forEach((v) => spoken(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => spoken(v, out));
  return out;
}

describe('copy', () => {
  const said = [...spoken({ ...strings }), ...SPARKS.map((s) => s.text)];
  it('collects everything, functions included', () => {
    expect(said.length).toBeGreaterThan(300);
    expect(said).toContain("Pip's to tell");
    expect(said).toContain('3 waiting · 7 found');
  });
  it('contains no banned word', () => {
    expect(said.filter((s) => BANNED.test(s))).toEqual([]);
  });
  it('passes the party copy check', () => {
    expect(said.flatMap((s) => checkCopy(s).map((why) => `${why}: ${s}`))).toEqual([]);
  });
});

describe('sparks', () => {
  it('are short and unique', () => {
    expect(SPARKS.filter((s) => s.text.length > 90)).toEqual([]);
    expect(new Set(SPARKS.map((s) => s.id)).size).toBe(52);
    expect(new Set(SPARKS.map((s) => s.text)).size).toBe(52);
    expect(SPARKS.every((s, i) => s.id === `spk-${String(i + 1).padStart(4, '0')}`)).toBe(true);
  });
});
