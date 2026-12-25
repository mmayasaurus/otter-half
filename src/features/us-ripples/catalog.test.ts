import { describe, expect, it } from 'vitest';
import * as catalog from './catalog';
import { ANIMS } from './anims';
import { AWAY_LABEL_MAX, CUSTOM_LABEL_MAX } from './constants';

const SOURCES = import.meta.glob<string>('./*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

const {
  ANSWERS, AWAY_PRESETS, BANNED, CARE, CHEERS, CHIPS, COPY, CUSTOM_ANIMS, CUSTOM_IDEAS, HELP, PALETTE_ORDER, RIPPLES, SELF_LINES, WEATHER,
  WIN_PLACEHOLDERS, WIN_SIZES, fill, ordinal, shelfCount, skyLine,
} = catalog;

/** Every string anywhere inside a value. */
function stringsIn(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => stringsIn(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => stringsIn(v, out));
  return out;
}
const banned = (text: string): string | undefined => BANNED.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(text));

/** Words a person could read in a source file: JSX text, and quoted strings that look like prose. */
function proseIn(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/^import [\s\S]*?;$/gm, '');
  const quoted = [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '');
  const jsx = [...code.matchAll(/>([^<>{}=;()]+)</g)].map((m) => m[1]);
  return [...quoted.filter((s) => /^[A-Z]/.test(s) || / /.test(s)), ...jsx];
}

describe('content', () => {
  it('has the full set the design asks for', () => {
    expect(PALETTE_ORDER).toHaveLength(9);
    expect(new Set(PALETTE_ORDER)).toEqual(new Set(Object.keys(RIPPLES)));
    expect(WEATHER).toHaveLength(8);
    expect(HELP).toHaveLength(7);
    expect(Object.keys(CARE)).toHaveLength(7);
    expect(AWAY_PRESETS).toHaveLength(10);
    expect(CUSTOM_ANIMS).toHaveLength(6);
    expect(CUSTOM_IDEAS).toHaveLength(12);
    expect(CHIPS).toHaveLength(16);
    expect(CHEERS).toHaveLength(4);
    expect(WIN_SIZES).toHaveLength(3);
    expect(WIN_PLACEHOLDERS).toHaveLength(8);
    for (const lines of Object.values(SELF_LINES)) expect(lines).toHaveLength(6);
  });
  it('orders all five answers for every ripple and has an animation for everything', () => {
    for (const r of Object.values(RIPPLES)) {
      expect(new Set(r.answers)).toEqual(new Set(Object.keys(ANSWERS)));
      expect(ANIMS[r.anim]).toBeDefined();
    }
    for (const c of [...Object.values(CARE), ...CUSTOM_ANIMS.map((a) => ({ anim: a.id }))]) expect(ANIMS[c.anim]).toBeDefined();
    for (const a of Object.values(ANIMS)) expect(a.move.ms).toBeLessThanOrEqual(1600);
  });
  it('fits its fields', () => {
    for (const idea of CUSTOM_IDEAS) expect(idea.label.length).toBeLessThanOrEqual(CUSTOM_LABEL_MAX);
    for (const label of AWAY_PRESETS) expect(label.length).toBeLessThanOrEqual(AWAY_LABEL_MAX);
  });
  it('fills names and counts', () => {
    expect(fill('{name} waved {n} times {x}', { name: 'Sam', n: 2 })).toBe('Sam waved 2 times {x}');
    expect(shelfCount(1)).toBe('1 win on the shelf');
    expect(shelfCount(37)).toBe('37 wins on the shelf');
    expect([1, 2, 3, 4, 11, 12, 13, 21, 100, 250].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '100th', '250th']);
    expect(skyLine('Sam', 'drizzly', 'listening-ear')).toBe("Sam's sky: drizzly · a listening ear would help");
    expect(skyLine('Sam', 'sunny')).toBe("Sam's sky: sunny");
  });
});

describe('words that never reach a screen', () => {
  it('are absent from the catalog', () => {
    const { BANNED: _list, ...rest } = catalog;
    expect(stringsIn(rest).filter(banned)).toEqual([]);
    expect(stringsIn(COPY).length).toBeGreaterThan(50);
  });
  it('are absent from every screen of the module', () => {
    const files = Object.entries(SOURCES).filter(([f]) => !f.includes('.test.') && !f.endsWith('/catalog.ts'));
    expect(files.length).toBeGreaterThan(8);
    expect(files.flatMap(([f, source]) => proseIn(source).filter(banned).map((s) => `${f}: ${s}`))).toEqual([]);
  });
});
