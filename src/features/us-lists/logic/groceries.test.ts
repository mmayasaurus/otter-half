import { describe, expect, it } from 'vitest';
import { nameId, normalizeName } from '@/kits/us-plan-kit';
import { AUTO_SWEEP_MS, COLL } from '../constants';
import { SECTION_TERMS, SYNONYM_PAIRS } from '../content/sections.data';
import type { BuyDoc, SectionId } from '../types';
import { mergeSectionOrder, moveSection, SECTION_ORDER, sectionFor, sectionIndex } from './sections';
import { buyDays90, rankPlain, rankSuggestions, recents, staples } from './suggest';
import { autoSweepTargets, planSweep, planUncheckAll, planUnsweep, undoTickPatch, untickPatch } from './sweep';
import type { SweepContext } from './sweep';
import { applyPatch } from './patch';
import { ME, Store, T0, TODAY, YOU, item, row } from './testkit';

describe('section content', () => {
  it('agrees on the section of every term, with a generous vocabulary', () => {
    const where = new Map<string, SectionId>();
    let n = 0;
    for (const section of SECTION_ORDER) {
      for (const term of SECTION_TERMS[section]) {
        n++;
        const norm = normalizeName(term);
        expect(norm, term).not.toBe('');
        expect(where.get(norm) ?? section, term).toBe(section);
        where.set(norm, section);
      }
    }
    expect(n).toBeGreaterThanOrEqual(450);
    expect(SECTION_TERMS.other).toEqual([]);
  });
  it('sends regional names to the same aisle', () => {
    expect(SYNONYM_PAIRS.length).toBeGreaterThanOrEqual(25);
    for (const [a, b] of SYNONYM_PAIRS) {
      expect(sectionFor(a), a).toBe(sectionFor(b));
      expect(sectionFor(a), a).not.toBe('other');
    }
  });
});

describe('sectionFor', () => {
  it('goes override, exact, suffix, any word, other', () => {
    expect(sectionFor('tahini', new Map([['tahini', 'chilled' as const]]))).toBe('chilled');
    expect(sectionFor('Tahini')).toBe('pantry');
    expect(sectionFor('cherry tomatoes on the vine')).not.toBe('other');
    expect(sectionFor('really nice tomatoes')).toBe('produce');
    expect(sectionFor('tomato soup')).toBe('pantry');
    expect(sectionFor('garlic zzz')).toBe('produce');
    expect(sectionFor('🍕')).toBe('other');
  });
  it.each([
    ['frozen', ['frozen mango', 'frozen spinach', 'peas']],
    ['bakery', ['apple pie', 'cherry pie', 'lemon tart', 'cheesecake']],
    ['pantry', ['lemon curd', 'cornflakes', 'bran flakes', 'linguine', 'fusilli', 'tinned peaches', 'chicken stock', 'tomato ketchup']],
    ['drinks', ['ginger ale', 'soda', 'smoothie', 'mint tea', 'cherry juice', 'pear cider']],
    ['chilled', ['potato salad']],
    ['snacks', ['peanut butter cups', 'salt and vinegar crisps']],
    ['baking', ['pumpkin seeds', 'chilli flakes', 'garlic powder', 'almond flour']],
    ['household', ['fish food', 'hamster food', 'tea lights', 'fairy lights', 'coffee filters', 'dog treats', 'foil', 'kitchen foil']],
    ['care', ['baby food', 'baby shampoo', 'fish oil']],
    ['produce', ['baby carrots', 'jacket potatoes', 'cherry tomatoes']],
    ['protein', ['vegan mince', 'smoked sausages', 'fish cakes']],
  ])('puts these in %s', (section, titles) => {
    expect(titles.filter((t) => sectionFor(t) !== section)).toEqual([]);
    expect(sectionFor('flibber')).toBe('other');
    expect(sectionFor('')).toBe('other');
  });
  it('completes a stored order and moves within it', () => {
    const order = mergeSectionOrder(['care', 'nope', 'care', 'dairy']);
    expect(order.slice(0, 3)).toEqual(['care', 'dairy', 'produce']);
    expect(order).toHaveLength(13);
    expect(moveSection(order, 'dairy', -1)[0]).toBe('dairy');
    expect(moveSection(order, 'care', -1)).toEqual(order);
  });
});

const buy = (title: string, days: string[], over: Partial<BuyDoc> = {}) => ({
  id: title,
  data: { kind: 'buy' as const, title, norm: normalizeName(title), section: 'pantry' as const, lastAt: 1, buys: Object.fromEntries(days.map((d) => [d, 1 as const])), ...over },
});

describe('suggestions', () => {
  const vocab = sectionIndex().vocab;
  it('puts our own history first, then better matches, then what we buy more', () => {
    const history = [buy('tomato chutney', ['2027-01-10']), buy('toasted oats', ['2027-01-10', '2027-01-11']), buy('green tomatoes', [])];
    const got = rankSuggestions('to', history, vocab, new Set([normalizeName('toasted oats')]), TODAY).map((s) => s.label);
    expect(got.slice(0, 3)).toEqual(['toasted oats', 'tomato chutney', 'green tomatoes']);
    expect(got).toHaveLength(6);
    expect(rankSuggestions('to', history, vocab, new Set([normalizeName('toasted oats')]), TODAY)[0].hint).toBe('on the list');
    expect(rankSuggestions('to', history, vocab, new Set(), TODAY)[0].hint).toBe('Pantry');
  });
  it('matches inside a word only from three letters, and nothing for nothing', () => {
    expect(rankSuggestions('ut', [buy('butter', [])], [], new Set(), TODAY)).toEqual([]);
    expect(rankSuggestions('utt', [buy('butter', [])], [], new Set(), TODAY)).toHaveLength(1);
    expect(rankSuggestions('  ', [], vocab, new Set(), TODAY)).toEqual([]);
  });
  it('ranks plain packing words with our own trips first', () => {
    expect(rankPlain('so', ['solar lamp'], ['socks', 'soap bar'], new Set()).map((s) => s.label)).toEqual(['solar lamp', 'soap bar', 'socks']);
  });
  it('lists recents that are not open and staples by how often', () => {
    const history = [buy('a', [], { lastAt: 5 }), buy('b', [], { lastAt: 9 }), buy('c', [], { lastAt: null })];
    expect(recents(history, new Set(['b'])).map((d) => d.title)).toEqual(['a']);
    const st = staples([
      buy('rice', ['2027-01-01', '2027-01-05', '2027-01-09']), buy('tea', [], { star: true }), buy('salt', ['2027-01-01']),
    ], TODAY);
    expect(st.starred.map((d) => d.title)).toEqual(['tea']);
    expect(st.often.map((d) => d.title)).toEqual(['rice']);
    expect(buyDays90({ '2026-01-01': 1, '2027-01-14': 1 }, TODAY)).toBe(1);
  });
});

describe('clear basket', () => {
  const ctx = (store: Store, now: number, over: Partial<SweepContext> = {}): SweepContext => ({
    now, today: TODAY, history: true, historyId: (t) => nameId('buy', t),
    existingHistory: (id) => store.get<BuyDoc>(COLL.history, id), ...over,
  });
  const ticked = (id: string, title: string, over = {}) => row(id, title, { done: true, doneAt: T0, section: 'dairy', ...over });

  it('counts one buy day however many phones clear the same basket', () => {
    const s = new Store();
    const rows = [ticked('a', 'milk')];
    planSweep(rows, ctx(s, T0 + 1)).forEach((b) => s.apply(b));
    planSweep(rows, ctx(s, T0 + 2)).forEach((b) => s.apply(b));
    expect(s.get<BuyDoc>(COLL.history, nameId('buy', 'milk'))).toMatchObject({ buys: { [TODAY]: 1 }, section: 'dairy' });
    expect(Object.keys(s.get<BuyDoc>(COLL.history, nameId('buy', 'milk'))!.buys!)).toEqual([TODAY]);
  });
  it('forgets buy days older than 180 days, chunks big baskets and skips open rows', () => {
    const s = new Store();
    s.docs.set(`${COLL.history}/${nameId('buy', 'milk')}`, buy('milk', ['2026-01-01', '2027-01-02']).data);
    planSweep([ticked('a', 'milk')], ctx(s, T0)).forEach((b) => s.apply(b));
    expect(Object.keys(s.get<BuyDoc>(COLL.history, nameId('buy', 'milk'))!.buys!).sort()).toEqual(['2027-01-02', TODAY]);
    const many = Array.from({ length: 120 }, (_, i) => ticked(`i${i}`, `thing ${i} q`));
    const batches = planSweep([...many, row('open', 'open')], ctx(s, T0));
    expect(batches.map((b) => b.length)).toEqual([100, 100, 40]);
  });
  it('writes no history for checklists and private history for private lists', () => {
    const s = new Store();
    expect(planSweep([ticked('a', 'x')], ctx(s, T0, { history: false }))[0]).toHaveLength(1);
    expect(planSweep([ticked('a', 'x')], ctx(s, T0, { isPrivate: true }))[0][1]).toMatchObject({ opts: { private: true } });
  });
  it('undo puts back the earlier cycle boundary, so past adds stay past', () => {
    const before = ticked('a', 'milk', { clearedAt: T0 - 50, adds: { [YOU]: { at: T0 - 100 }, [ME]: { at: T0 - 10 } } });
    const after = applyPatch<typeof before.data>(before.data, { clearedAt: T0 + 5 });
    const op = planUnsweep([before])[0];
    if (op.op !== 'merge') throw new Error('expected a merge');
    expect(applyPatch(after, op.patch)).toEqual(before.data);
  });
  it('sweeps only what has been in the basket for twelve hours', () => {
    const rows = [ticked('old', 'a', { doneAt: T0 - AUTO_SWEEP_MS - 1 }), ticked('new', 'b', { doneAt: T0 - 5 }), row('open', 'c')];
    expect(autoSweepTargets(rows, T0).map((r) => r.id)).toEqual(['old']);
  });
  it('unchecks everything and can take it back', () => {
    const s = new Store();
    const rows = [ticked('a', 'x', { doneBy: ME }), row('b', 'y')];
    s.docs.set(`${COLL.items}/a`, rows[0].data);
    const plan = planUncheckAll(rows);
    s.apply(plan.ops);
    expect(s.rows()[0].data.done).toBe(false);
    s.apply(plan.undo);
    expect(s.rows()[0].data).toMatchObject({ done: true, doneAt: T0, doneBy: ME });
  });
  it('undoing a tick brings back the flare it answered', () => {
    const before = item('milk', { flare: { by: YOU, at: T0 } });
    const after = applyPatch<typeof before>(before, { done: true, doneAt: T0 + 1, doneBy: ME, flare: null });
    expect(after.flare).toBeUndefined();
    expect(applyPatch(after, undoTickPatch(before))).toEqual(before);
    expect(applyPatch<typeof before>(after, untickPatch()).done).toBe(false);
  });
});
