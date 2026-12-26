import { describe, expect, it } from 'vitest';
import type { YarnEntry } from '@/kits/rpg-engine';
import { YARN_KINDS } from '@/kits/rpg-save';
import { ALWAYS, BANK, type Variant } from '../content/bank';
import { buildBook } from '../fixture';
import { facts, type Facts } from './facts';
import { choose, eligible, NO_NAMES, tell, tellMany, variantFor, type Names } from './tell';

const entry = (o: Partial<YarnEntry> = {}): YarnEntry => ({ id: 'e1', at: 1000, by: 'm-a', kind: 'run.untangle', chapterId: 'fx0', data: {}, ...o });
const NAMES: Names = { ...NO_NAMES, a: 'Moss', b: 'Pip', member: (id) => ({ 'm-a': 'Moss', 'm-b': 'Pip' })[id], place: () => 'The Mutterings', thing: () => 'The Rumor' };
const EXTRA = ['errand', 'galley.page', 'fish.first'];

describe('facts', () => {
  it('reads every kind, and what each one calls its fields', () => {
    for (const { kind, data } of YARN_KINDS) {
      const f = facts(entry({ kind, data: Object.fromEntries(data.map((k) => [k, k === 'fray' ? 1 : 'x'])) }));
      expect(f).toMatchObject({ id: 'e1', at: 1000, kind, chapterId: 'fx0', by: 'm-a', fray: data.includes('fray') });
    }
    expect(facts(entry({ kind: 'level.up', data: { to: 4 } }))).toMatchObject({ level: 4 });
    expect(facts(entry({ kind: 'level.up', data: { to: 4 } })).to).toBeUndefined();
    expect(facts(entry({ kind: 'gift.given', data: { to: 'm-b', baseId: 'i' } }))).toMatchObject({ to: 'm-b', baseId: 'i' });
    expect(facts(entry({ kind: 'galley.page', data: { recipe: 'Soup' } })).title).toBe('Soup');
    expect(facts(entry({ kind: 'station.built', data: { station: 'hearth', level: 3 } }))).toMatchObject({ stationId: 'hearth', level: 3 });
    expect(facts(entry({ kind: 'splice.first', data: { name: 'rigger-whipcord' } }))).toMatchObject({ splice: 'rigger-whipcord' });
    expect(facts(entry({ data: { line: 'Oh.', frayRule: 2, best: 9 } }))).toMatchObject({ setbackLine: 'Oh.', frayRule: 2, best: 9 });
  });
  it('treats a wrong type as absent', () => {
    const f = facts(entry({ data: { rounds: 'three', pick: 7, band: 'splendid', fray: 'yes', total: NaN, splice: '' } as unknown as YarnEntry['data'] }));
    expect(f).toEqual({ id: 'e1', at: 1000, kind: 'run.untangle', chapterId: 'fx0', by: 'm-a', fray: false });
    expect(facts({ ...entry(), data: null as unknown as YarnEntry['data'] }).fray).toBe(false);
  });
});

describe('tell', () => {
  it('has five free lines for every kind there is', () => {
    for (const kind of [...YARN_KINDS.map((k) => k.kind), ...EXTRA, 'generic']) {
      const free = BANK[kind]!.one.filter((v) => !v.when && (v.needs ?? []).every((n) => (ALWAYS[kind] ?? []).includes(n)));
      expect(free.length, kind).toBeGreaterThanOrEqual(5);
    }
  });

  it('says the same thing for the same entry, and shares the work out fairly', () => {
    const used = new Map<string, number>();
    for (let i = 0; i < 5000; i++) {
      const f = facts(entry({ id: `id${i * 7919}`, data: { rounds: 3, splice: 'rigger-whipcord' } }));
      const v = variantFor(f);
      expect(variantFor({ ...f })).toBe(v);
      used.set(v.id, (used.get(v.id) ?? 0) + 1);
    }
    const open = BANK['run.untangle']!.one.filter((v) => !v.when);
    expect([...used.keys()].sort()).toEqual(open.map((v) => v.id).sort());
    for (const [id, n] of used) expect(n, id).toBeGreaterThan(5000 / open.length / 2);
  });

  it('keeps old lines when the bank grows, and retires lines without rewriting them', () => {
    const old = BANK.generic!.one;
    const grown: Variant[] = [...old, { id: 'ge99', text: 'New.', since: 5000 }, { id: 'ge98', text: 'Gone.', until: 500 }];
    for (let i = 0; i < 300; i++) {
      const f = facts(entry({ id: `g${i}`, at: 4999 }));
      expect(choose(grown.filter((v) => eligible(v, f)), f.id)).toBe(choose(old, f.id));
    }
    expect(eligible(grown.at(-2)!, facts(entry({ at: 5000 })))).toBe(true);
    expect(eligible(grown.at(-1)!, facts(entry({ at: 499 })))).toBe(true);
    expect(eligible(grown.at(-1)!, facts(entry({ at: 500 })))).toBe(false);
  });

  it('leaves no brace open, whatever is missing', () => {
    const data = { rounds: 1, splice: 'rigger-whipcord', pick: 'Wait.', other: 'Go', how: 'in-sync', name: 'Bun', to: 3, title: 'The Hat', recipe: 'Soup', fish: 'Dab', spot: 'the pier', fray: 1 };
    const keys = Object.keys(data) as (keyof typeof data)[];
    for (const kind of Object.keys(BANK)) {
      for (let i = 0; i < 80; i++) {
        const some = Object.fromEntries(keys.filter((_, k) => (i * 2654435761 >>> k) & 1).map((k) => [k, data[k]]));
        const line = tell(facts(entry({ id: `n${i}`, kind, by: i % 3 === 0 ? 'both' : i % 3 === 1 ? 'm-x' : 'fray', data: some })), i % 2 ? NAMES : NO_NAMES);
        expect(line, line).not.toMatch(/[{}]|undefined|\.\.| {2}/);
        expect(line[0], line).toBe(line[0]!.toUpperCase());
      }
    }
  });

  it('picks its line without looking at names or content', () => {
    for (let i = 0; i < 50; i++) {
      const f = facts(entry({ id: `c${i}`, kind: 'run.knotty', data: { defId: 'fx0-granny' } }));
      const shape = (s: string): string => s.replace(/a large tangle|the Rumor|Moss|a Tender/gi, '#');
      expect(shape(tell(f, NO_NAMES))).toBe(shape(tell(f, NAMES)));
    }
  });

  it('puts names where they belong', () => {
    const f = facts(entry({ by: 'both', kind: 'run.snarl' }));
    const lines = Array.from({ length: 40 }, (_, i) => tell({ ...f, id: `s${i}` }, NAMES));
    expect(lines.some((l) => l.startsWith('The Rumor is settled'))).toBe(true);
    expect(lines.some((l) => l.includes('The Tenders settled the Rumor'))).toBe(true);
    expect(tell(facts(entry({ kind: 'run.untangle', result: 'x', data: { result: 'withdrew' } } as Partial<YarnEntry>)), NAMES)).not.toContain('settled');
  });

  it('prefers the line of the scene, unless it asks for something this book does not have', () => {
    const f = facts(entry({ kind: 'run.scene', data: { defId: 's' } }));
    expect(tell(f, { ...NAMES, authored: () => '{a} and {b} met a goose.' })).toBe('Moss and Pip met a goose.');
    expect(tell(f, { ...NAMES, authored: () => '{star} rose.' })).toBe(tell(f, NAMES));
  });

  it('counts many small tangles in one line', () => {
    for (let i = 0; i < 20; i++) expect(tellMany(facts(entry({ id: `m${i}` })), 4)).toMatch(/\b4 (small tangles|tidy)/);
  });
});

describe('the frozen page', () => {
  // A shipped sentence never changes. If this fails you edited or removed a line: give the new one `since`, the old one `until`.
  it('200 entries still read the same', () => {
    const book = buildBook({ a: 'm-a', b: 'm-b', aName: 'Moss', bName: 'Pip', now: 1_800_000_000_000 }).yarn;
    const things: Record<string, string> = { 'gift.given': 'the Empty Shell', 'twokey.made': 'the Empty Shell', 'station.built': 'the Hearth', 'run.snarl': 'The Muddle', 'run.scene': 'The Toll Goose' };
    const names: Names = { ...NAMES, place: () => 'The Practice Shoal', thing: (f) => things[f.kind] }; // names of its own, so that new content does not touch it
    const lines = Array.from({ length: 200 }, (_, i) => {
      const e = book[i % book.length]!;
      const f: Facts = facts({ ...e, id: `z${i * 104729}` });
      return `${f.id} ${f.kind}: ${tell(f, names)}`;
    });
    expect(lines).toMatchSnapshot();
  });
});
