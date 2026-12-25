import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BREATH_CLOSINGS, NOTE_CHIPS, OWN_CLOSINGS } from './breath';
import { CUSTOM_ITEM, DEFAULT_ITEM_IDS, LANTERN_ITEMS, LANTERN_LINES, LINE_NEEDS_PARKED } from './lantern';
import { RAFT_CAPTIONS, fill } from './raft';

const BANNED = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|sad otter|come back|should|must|pets?|waiting for|not yet)\b/i;
const files = readdirSync(import.meta.dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
/** Every quoted string of the content files, templates included. */
const strings = files.flatMap((f) => [...readFileSync(`${import.meta.dirname}/${f}`, 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, '').matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]));

it('uses none of the banned words', () => {
  expect(strings.length).toBeGreaterThan(200);
  expect(strings.filter((s) => BANNED.test(s))).toEqual([]);
});
it('never puts a clock next to the partner', () => {
  expect(strings.filter((s) => /\{their\}|\$\{(otter|partner)\}/.test(s) && /\d\s*([ap]m\b|:\d\d|minutes?|hours?)/i.test(s))).toEqual([]);
});
it('has a bank of fourteen small things, one of them the line', () => {
  expect(LANTERN_ITEMS).toHaveLength(14);
  expect(new Set(LANTERN_ITEMS.map((i) => i.id)).size).toBe(14);
  expect(new Set(LANTERN_ITEMS.map((i) => i.icon)).size).toBe(14);
  expect(LANTERN_ITEMS.filter((i) => i.kind === 'line').map((i) => i.id)).toEqual(['tomorrow-line']);
  for (const i of [...LANTERN_ITEMS, { ...CUSTOM_ITEM, label: '' }]) {
    expect(i.label.length).toBeLessThanOrEqual(28);
    expect(i.hint.length).toBeLessThanOrEqual(60);
  }
  for (const id of DEFAULT_ITEM_IDS) expect(LANTERN_ITEMS.some((i) => i.id === id)).toBe(true);
});
it('has the lines the spec asks for, all different', () => {
  expect([LANTERN_LINES.lighting.length, LANTERN_LINES.low.length, LANTERN_LINES.out.length]).toEqual([6, 4, 8]);
  expect(LANTERN_LINES.out).toContain(LINE_NEEDS_PARKED);
  expect(NOTE_CHIPS).toHaveLength(10);
  for (const c of NOTE_CHIPS) expect(c.text.length).toBeLessThanOrEqual(40);
  expect(BREATH_CLOSINGS).toHaveLength(8);
  const captions = Object.values(RAFT_CAPTIONS).flat();
  expect(captions).toHaveLength(21);
  const all = [...Object.values(LANTERN_LINES).flat(), ...NOTE_CHIPS.map((c) => c.text), ...BREATH_CLOSINGS, ...OWN_CLOSINGS, ...captions];
  expect(new Set(all).size).toBe(all.length);
});
it('fills in names', () => {
  expect(fill('{my} and {their}, {n}', { my: 'Kombu', their: 'Miso', n: 2 })).toBe('Kombu and Miso, 2');
  expect(fill('{their}', { my: 'Kombu' })).toBe('{their}');
});
