import { describe, expect, it } from 'vitest';
import { lintText, TEXT_LIMIT } from '@/kits/rpg-content/testing';
import { lintTemplate } from '@/kits/rpg-ui';
import { COMBO_IDS } from './camp';
import { COMBOS } from './content/combos';
import { EMBERS } from './content/embers';
import { BANKED, FALLBACK_CAMP, FRAY_BANTER, WHISTLES } from './content/lines';
import { SPARKS } from './content/sparks';
import { ACTION_COPY, quote, STRINGS } from './strings';
import type { Form } from './types';

const FORMS: Form[] = ['open', 'guess', 'either-or', 'co-written', 'appreciation', 'remember-when', 'dream', 'naming', 'dare'];
const ALL = [...SPARKS, ...EMBERS];

describe('the bank', () => {
  it('60 of each depth, every form well stocked', () => {
    expect(SPARKS).toHaveLength(60);
    expect(EMBERS).toHaveLength(60);
    for (const bank of [SPARKS, EMBERS]) for (const form of FORMS) expect(bank.filter((p) => p.form === form).length, form).toBeGreaterThanOrEqual(5);
    expect(SPARKS.every((p) => p.depth === 'sparks')).toBe(true);
    expect(EMBERS.every((p) => p.depth === 'embers')).toBe(true);
  });
  it('ids are unique and never look like a chapter\'s', () => {
    expect(new Set(ALL.map((p) => p.id)).size).toBe(120);
    expect(ALL.some((p) => /^ch\d/.test(p.id))).toBe(false);
  });
  it('no two say nearly the same', () => {
    const SMALL = new Set('the a an of to in on is it you your two what which they them their that and or for with from at do does did have has be then guess theirs name when be if by so one'.split(' '));
    const bag = (s: string): Set<string> => new Set(s.toLowerCase().match(/[a-z']+/g)!.filter((w) => !SMALL.has(w)));
    ALL.forEach((p, i) => ALL.slice(i + 1).forEach((q) => {
      const x = bag(p.text);
      const y = bag(q.text);
      const shared = [...x].filter((w) => y.has(w)).length;
      if (Math.min(x.size, y.size) > 3) expect(shared / Math.min(x.size, y.size), `${p.id} and ${q.id}`).toBeLessThanOrEqual(0.5);
      expect([...x].sort().join(), `${p.id} and ${q.id}`).not.toBe([...y].sort().join());
    }));
  });
  it('is kind, short and assumes nothing', () => {
    const wrong = ALL.flatMap((p) => [
      ...lintText(p.text, 'prompt').map((r) => `${p.id}: ${r}`),
      ...(p.options ?? []).flatMap((o) => [...lintText(o, 'line'), ...(o.length > 22 ? ['too long'] : [])].map((r) => `${p.id} option: ${r}`)),
      ...(p.stems ?? []).flatMap((s) => [...lintText(s, 'line'), ...(s.length > 44 ? ['too long'] : [])].map((r) => `${p.id} stem: ${r}`)),
      ...((p.form === 'either-or') !== Boolean(p.options) || (p.form === 'co-written') !== Boolean(p.stems) ? [`${p.id}: parts`] : []),
      ...(p.form === 'guess' && !p.text.endsWith('Then guess theirs.') ? [`${p.id}: guess`] : []),
      ...(/annoy|worst|bad at|wrong|hate|better than me|score|rank|out of ten/i.test(p.text) ? [`${p.id}: fishing`] : []),
    ]);
    expect(wrong).toEqual([]);
  });
});

it('fifteen results, two lines each', () => {
  expect(Object.keys(COMBOS).sort()).toEqual([...COMBO_IDS].sort());
  const names = Object.values(COMBOS).map((c) => c.name);
  expect(new Set(names).size).toBe(15);
  for (const { name, lines } of Object.values(COMBOS)) {
    expect(name.length).toBeLessThanOrEqual(32);
    expect(lintText(name, 'line')).toEqual([]);
    for (const l of lines) expect(lintText(l, 'desc'), l).toEqual([]);
  }
});

it('the lines around the fire', () => {
  expect(new Set(WHISTLES).size).toBe(20);
  expect(FALLBACK_CAMP.vignettes).toHaveLength(6);
  expect(new Set(BANKED).size).toBe(12);
  const lines = [...WHISTLES, ...BANKED, ...FALLBACK_CAMP.vignettes.map((v) => v.text), ...FRAY_BANTER.flatMap((x) => x.lines.map((l) => l.text))];
  expect(lines.flatMap((l) => [...lintText(l, 'line'), ...lintTemplate(l)].map((r) => `${l}: ${r}`))).toEqual([]);
});

it('every string of the interface is kind and fills in', () => {
  const names = ['hero', 'partner', 'n', 'item', 'name', 'other', 'first', 'second', 'what', 'chapter', 'action', 'gain'];
  const wrong = Object.entries(STRINGS).flatMap(([key, s]) => [
    ...lintText(s.replace(/\{(\w+)'s\}/g, '{$1}').replace(/\{n\|[^}]*\}/g, '{n}'), 'line', names).map((r) => `${key}: ${r}`),
    // the spec's own line about the music; "has not" is about the Kettle
    ...(key === 'kettle.festival' ? [] : lintTemplate(s)).map((r) => `${key}: ${r}`),
    ...(/\b(ago|since|days?|waited|waiting for \d)\b/i.test(s) ? [`${key}: tells how long`] : []),
  ]);
  expect(wrong).toEqual([]);
  expect(TEXT_LIMIT.prompt).toBe(140);
  for (const { name, line } of Object.values(ACTION_COPY)) {
    expect(name.length).toBeLessThanOrEqual(18);
    expect([...lintText(name, 'button'), ...lintText(line, 'desc')]).toEqual([]);
  }
});

it('never cuts what somebody wrote', () => {
  const long = 'that shelf, obviously, and the way it is nearly level now, x'.padEnd(80, 'y');
  expect(quote('kettle.guess.mine', { partner: 'Birch', other: long })).toContain(long);
});
