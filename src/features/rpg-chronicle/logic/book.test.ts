import { describe, expect, it } from 'vitest';
import { buildIndex, type ContentIndex, type YarnEntry } from '@/kits/rpg-engine';
import { loadEverything } from '@/kits/rpg-content/testing';
import { FAMILY_MARGIN } from '../content/margins';
import { BANK } from '../content/bank';
import { buildBook, FX } from '../fixture';
import { cabinet, type CodexLike } from './cabinet';
import { facts, type Facts } from './facts';
import { encounterName, namesFrom } from './names';
import { partyOpen, readFestival, readPage, toastsOf, type ScenePageDoc } from './pages';
import { chipsOf, picksOf } from './picks';
import { composeRecap, wordsOf } from './recap';
import { parentOf, resolveEntry } from './resolve';
import { nextSeen, openWindow, within, type Window } from './seen';
import { CALLINGS, mine, parseSplice, spliceIdOf, step } from './splices';
import { buildTimeline, findRow, scenesOf } from './timeline';

const NOW = 1_800_000_000_000;
const book = buildBook({ a: 'm-a', b: 'm-b', aName: 'Moss', bName: 'Pip', now: NOW });
const yarn = book.yarn.map(facts);
const pages = Object.entries(book.pages).map(([id, d]) => readPage(id, d)!);
const page = (id: string): ScenePageDoc => pages.find((p) => p.runId === id)!;
let n = 0;
const f = (o: Partial<Facts>): Facts => ({ id: `t${String(n++).padStart(5, '0')}`, at: n * 10, kind: 'run.untangle', chapterId: 'ch1', by: 'm-a', fray: false, ...o });
const recap = (list: Facts[], me = 'm-a') => composeRecap(list, { me, partner: me === 'm-a' ? 'm-b' : 'm-a', set: 'new' })!;

describe('composeRecap', () => {
  it('stays within its budget for a thousand windows', () => {
    const kinds = [...Object.keys(BANK), 'odd.kind'];
    let seed = 7;
    const rnd = (k: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * k); };
    for (let i = 0; i < 1000; i++) {
      const list = Array.from({ length: 1 + rnd(24) }, () => f({
        kind: kinds[rnd(kinds.length)]!, by: ['m-a', 'm-b', 'both', 'fray'][rnd(4)]!, fray: rnd(2) === 1, rounds: 1 + rnd(9), best: rnd(40), name: 'Second Helping',
        ...(rnd(2) ? { pick: 'Take the low rope and hold on', how: ['in-sync', 'sway', 'coin'][rnd(3)]!, other: 'Take the high rope and wave' } : {}),
        ...(rnd(3) === 0 ? { band: (['setback', 'mixed', 'clean', 'flourish'] as const)[rnd(4)]!, total: 4 + rnd(12) } : {}),
      }));
      const r = recap(list);
      expect(wordsOf(r)).toBeLessThanOrEqual(75);
      expect(r.tale.length).toBeGreaterThanOrEqual(1);
      expect(r.tale.length).toBeLessThanOrEqual(3);
      expect(r.cards.length).toBeLessThanOrEqual(4);
      const used = [...r.tale, ...r.cards].map((x) => x.f.id);
      expect(new Set(used).size).toBe(used.length);
      expect(r.tale.map((l) => l.f.at)).toEqual(r.tale.map((l) => l.f.at).sort((x, y) => x - y));
      const told = r.tale.map((l) => l.f.kind);
      if (new Set(told).size !== told.length) expect(new Set(told).size).toBe(told.length - 1);
    }
  });

  it('chooses each card by its own preferences', () => {
    const own = f({ kind: 'run.scene', pick: 'Wait', how: 'solo', by: 'm-a' });
    const ours = f({ kind: 'run.scene', pick: 'Low rope.', how: 'sway', other: 'High rope', by: 'both' });
    const plain = f({ kind: 'run.scene', pick: 'Knock', by: 'm-b' });
    const text = (list: Facts[], kind: string, me?: string): string | undefined => recap([f({ kind: 'level.up', level: 2 }), ...list], me).cards.find((c) => c.kind === kind)?.text;
    expect(text([own, ours, plain], 'choice')).toBe('Low rope. The other idea was: High rope.');
    expect(text([own, { ...ours, how: 'in-sync' }], 'choice')).toBe('In Sync: Low rope.');
    expect(text([own, plain], 'choice')).toBe('Wait.');
    expect(text([f({ kind: 'run.scene', pick: 'Who?' })], 'choice')).toBe('Who?');

    const low = f({ kind: 'run.camp', band: 'flourish', total: 11 });
    const high = f({ kind: 'run.camp', band: 'flourish', total: 15 });
    expect(recap([f({ kind: 'level.up', level: 2 }), high, low, f({ best: 90 })]).cards.find((c) => c.kind === 'roll')!.f).toBe(high);
    expect(text([f({ best: 9 }), f({ best: 31 }), f({ best: 12 })], 'roll')).toBe('One tug undid 31 at once.');
    expect(text([f({ kind: 'run.scene', band: 'setback', setbackLine: 'The rope sneezed.' })], 'setback')).toBe('The rope sneezed.');

    const order = f({ kind: 'fray.held', by: 'm-b', frayFor: 'm-a', frayRule: 2, fraySkill: 'sk' });
    const names = { ...namesFrom(null, []), skill: () => 'Snapline' };
    expect(composeRecap([f({ kind: 'level.up', level: 2 }), order], { me: 'm-a', partner: 'm-b', set: 'new', names })!.cards[0]!.text)
      .toBe('Standing Order 2, Snapline. It worked. Fray would like it framed.');
    // the one who was there gets no card about Fray standing in for the other
    expect(recap([f({ kind: 'level.up', level: 2 }), order], 'm-b').cards).toEqual([]);
    expect(recap([f({ kind: 'level.up', level: 2 }), f({ by: 'm-b', fray: true })]).cards[0]!.kind).toBe('fray');
    expect(recap([f({ kind: 'level.up', level: 2 }), f({ by: 'm-a', fray: true })]).cards).toEqual([]);
  });

  it('gathers small tangles, folds the knot into the line, and gives a second of the best kind', () => {
    const three = [f({}), f({}), f({ by: 'm-b' })];
    expect(recap(three).tale).toHaveLength(1);
    expect(recap(three).tale[0]!.text).toMatch(/\b3 (small|tidy)/);
    expect(recap(three.slice(0, 2)).tale).toHaveLength(2);
    const tied = recap([f({ kind: 'run.tieup' }), f({ kind: 'line.tied' })]);
    expect(tied.tale.map((l) => l.f.kind)).toEqual(['line.tied']);
    expect(recap([f({ kind: 'run.tieup' }), f({ kind: 'line.tied', chapterId: 'ch2' })]).tale).toHaveLength(2);
  });

  it('tells a window of one, and says nothing about an empty one', () => {
    const r = recap([f({ kind: 'run.scene', pick: 'Wait', band: 'setback' })]);
    expect([r.tale.length, r.cards.length]).toEqual([1, 0]);
    expect(composeRecap([], { me: 'm-a', partner: null, set: 'new' })).toBeNull();
  });

  it('tells the same story again when nothing is new', () => {
    const o = { me: 'm-a', partner: 'm-b' };
    const [x, y] = [composeRecap(yarn, { ...o, set: 'new' })!, composeRecap([...yarn].reverse(), { ...o, set: 'quiet' })!];
    expect([y.tale, y.cards]).toEqual([x.tale, x.cards]);
  });
});

describe('the bookmark', () => {
  const at = (w: Window | null): (number | string)[] => (w ? [w.from, w.to, w.state] : []);
  it('opens the first page, or its newest sixty', () => {
    expect(openWindow([], undefined)).toBeNull();
    expect(at(openWindow([5, 3, 9], undefined))).toEqual([0, 9, 'first']);
    const many = Array.from({ length: 100 }, (_, i) => (i + 1) * 10);
    const w = openWindow(many, undefined)!;
    expect(many.filter((x) => within(x, w))).toHaveLength(60);
  });
  it('shows what is new, then the same page again', () => {
    const w = openWindow([10, 20, 30], { cursor: 10, prev: 0 })!;
    expect(at(w)).toEqual([10, 30, 'new']);
    const seen = nextSeen({ v: 1, memberId: 'm-a', cursor: 10, prev: 0 }, w, 'm-a', 1000)!;
    expect(seen).toEqual({ v: 1, memberId: 'm-a', cursor: 30, prev: 10 });
    const again = openWindow([10, 20, 30], seen)!;
    expect(at(again)).toEqual([10, 30, 'quiet']);
    expect(nextSeen(seen, again, 'm-a', 1000)).toBeNull();
  });
  it('never goes back, whichever of my phones was here first', () => {
    const w = openWindow([10, 20, 30], { cursor: 10, prev: 0 })!;
    expect(nextSeen({ v: 1, memberId: 'm-a', cursor: 30, prev: 20 }, w, 'm-a', 1000)).toBeNull();
    expect(nextSeen({ v: 1, memberId: 'm-a', cursor: 45, prev: 20 }, w, 'm-a', 1000)).toBeNull();
    expect(nextSeen({ v: 2, memberId: 'm-a', cursor: 1, prev: 0 }, w, 'm-a', 1000)).toBeNull();
  });
  it('leaves an entry from the future new until its time has come', () => {
    const w = openWindow([10, 5000], { cursor: 5, prev: 0 })!;
    const seen = nextSeen({ v: 1, memberId: 'm-a', cursor: 5, prev: 0 }, w, 'm-a', 100)!;
    expect(seen.cursor).toBe(100);
    expect(openWindow([10, 5000], seen)!.state).toBe('new');
  });
});

describe('the timeline', () => {
  const lines = buildTimeline(FX, yarn, pages);
  const ids = (list: Facts[], p: ScenePageDoc[] = []): string[] => scenesOf(buildTimeline('ch1', list, p)).map((r) => r.f.runId!);

  it('has a section for each outing, with the line and the star under the knot', () => {
    expect(lines.map((s) => [s.kind, s.n, s.scenes])).toEqual([['before', 0, 0], ['outing', 1, 2], ['outing', 2, 2], ['since', 0, 0]]);
    const knot = scenesOf(lines).find((r) => r.f.kind === 'run.tieup')!;
    expect(knot.subs.map((s) => s.kind)).toEqual(['line.tied', 'star.named']);
    expect(lines[1]!.rows.filter((r) => r.k === 'fold').map((r) => (r.k === 'fold' ? r.rows.length : 0))).toEqual([3]);
  });

  it('lists a finished scene once, whether it has an entry, a page or both', () => {
    const done = (id: string, doneAt?: number): ScenePageDoc => ({ runId: id, at: 1, cast: [], marks: [], took: ['m-b'], ...(doneAt ? { doneAt } : {}) });
    const e = f({ kind: 'run.scene', runId: 'r1' });
    expect(ids([e])).toEqual(['r1']);
    expect(ids([], [done('r1', 5)])).toEqual(['r1']);
    expect(ids([e], [done('r1', 5)])).toEqual(['r1']);
    expect(ids([e, { ...e, id: 'zz', at: e.at + 1 }], [done('r1', 5), done('r2')])).toEqual(['r1']);
    const only = scenesOf(buildTimeline('ch1', [], [done('r9', 5)]))[0]!;
    expect([only.id, only.f.by]).toEqual(['p-r9', 'm-b']);
  });

  it('puts the knot before its line when both came in one breath', () => {
    const s = buildTimeline('ch1', [f({ id: 'a', at: 9, kind: 'line.tied' }), f({ id: 'b', at: 9, kind: 'run.tieup', runId: 'k' }), f({ at: 12, kind: 'star.named', name: 'Bun' })], []);
    expect(s).toHaveLength(1);
    expect(scenesOf(s)[0]!.subs.map((x) => x.kind)).toEqual(['line.tied', 'star.named']);
  });

  it('filters, and finds a row again', () => {
    expect(buildTimeline(FX, yarn, pages, 'scenes').flatMap((s) => s.rows)).toHaveLength(4);
    expect(scenesOf(buildTimeline(FX, yarn, pages, 'choices')).map((r) => r.f.runId)).toEqual(['fx-r5', 'fx-r9']);
    expect(buildTimeline('ch1', [f({})], [], 'choices')).toEqual([]);
    const star = yarn.find((x) => x.kind === 'star.named')!;
    expect(findRow(lines, star.id)!.rowId).toBe(yarn.find((x) => x.kind === 'run.tieup')!.id);
    expect(findRow(lines, yarn.find((x) => x.runId === 'fx-r3')!.id)!.fold).toBeTruthy();
    expect(findRow(lines, 'nobody')).toBeUndefined();
  });

  it('is quick with a thousand entries', () => {
    const kinds = Object.keys(BANK);
    const many = Array.from({ length: 1000 }, (_, i) => f({ kind: kinds[i % kinds.length]!, runId: `r${i}` }));
    buildTimeline('ch1', many, pages);
    const times = Array.from({ length: 9 }, () => { const t = performance.now(); buildTimeline('ch1', many, pages); return performance.now() - t; }).sort((x, y) => x - y);
    expect(times[2]!).toBeLessThan(16);
  });
});

describe('a scene page', () => {
  it('shows each mark as it was, and skips what it does not know', () => {
    expect(picksOf(page('fx-r5')).map((c) => (c.k === 'pick' || c.k === 'check' ? c.text : c.k))).toEqual([
      'Moss picked: Pay in biscuit', 'Moss picked: Take the high rope', 'Pip tried it',
    ].map((s, i) => (i === 2 ? 'Fray tried it' : s)));
    const [sway, sync, coin, roll] = picksOf(page('fx-r9'));
    expect(sway).toEqual({
      k: 'cross', sync: false, settled: 'The Sway settled it: Take the low rope.',
      picks: [{ id: 'm-a', name: 'Moss', label: 'Take the high rope' }, { id: 'm-b', name: 'Pip', label: 'Take the low rope' }],
    });
    expect(sync).toMatchObject({ k: 'cross', sync: true });
    expect(sync).not.toHaveProperty('settled');
    expect(coin).toMatchObject({ settled: 'The current settled it: Take the low rope.' });
    expect(roll).toMatchObject({ k: 'check', text: 'Pip tried it', paw: 'With a paw from Moss', modifier: 2, band: 'flourish' });
    expect(picksOf(page('fx-r11'), undefined, ['The ladder end', 'The ferry end'])).toEqual([{ k: 'pull', lines: ['The ladder end: Moss', 'The ferry end: Pip'] }]);
    expect(chipsOf(page('fx-r9'))).toEqual(['Moss: Take the high rope', 'Pip: Take the low rope']);
  });

  it('knows Fray at the rope, and a paw that came later', () => {
    const solo = buildBook({ a: 'm-a', b: null, aName: 'Moss', bName: '', now: NOW });
    const p = readPage('fx-r11', solo.pages['fx-r11'])!;
    expect(picksOf(p)).toEqual([{ k: 'pull', lines: ['One end: Moss', 'The other end: Fray, leaning'] }]);
    p.pull![1].late = 'm-z';
    expect(picksOf(p, () => 'Tansy')).toEqual([{ k: 'pull', lines: ['One end: Moss', 'The other end: Fray, leaning', 'A paw from Tansy, too'] }]);
    p.pull![0] = { helped: false };
    expect(picksOf(p)[0]).toMatchObject({ lines: ['The other end: Fray, leaning', 'A paw from A Tender, too'] });
  });

  it('survives any nonsense', () => {
    expect(readPage('x', null)).toBeUndefined();
    const p = readPage('x', { cast: 'no', marks: [null, 4, { k: 'cross', picks: [] }, { k: 'check', dice: [9] }], pull: { ends: [1] }, took: {} })!;
    expect(p).toEqual({ runId: 'x', at: 0, cast: [], marks: [], took: [] });
    expect(picksOf(p)).toEqual([]);
    expect(readFestival(7)).toBeUndefined();
  });

  it('keeps toasts to itself until both are in', () => {
    const knot = page('fx-r11');
    const one = readFestival({ toasts: { 'm-b': { text: 'To ladders', at: 1 } } });
    expect(toastsOf(one, knot)).toBeUndefined();
    expect(toastsOf(undefined, knot)).toBeUndefined();
    const two = readFestival({ toasts: { 'm-b': { text: 'To ladders', at: 1 }, 'm-a': { text: '', at: 2 } } });
    expect(toastsOf(two, knot)).toEqual([{ name: 'Moss', text: '' }, { name: 'Pip', text: 'To ladders' }]);
    const solo = readPage('k', buildBook({ a: 'm-a', b: null, aName: 'Moss', bName: '', now: NOW }).pages['fx-r11'])!;
    expect(toastsOf(readFestival({ toasts: { 'm-a': { text: 'Hi', at: 1 } } }), solo)).toEqual([{ name: 'Moss', text: 'Hi' }]);
    expect([partyOpen(one, knot, 'm-a', 'Bun'), partyOpen(one, knot, 'm-b', 'Bun'), partyOpen(one, knot, 'm-b', undefined), partyOpen(two, page('fx-r9'), 'm-a', undefined)])
      .toEqual([true, false, true, false]);
  });
});

describe('links', () => {
  it('sends every kind to its place', () => {
    expect(resolveEntry(f({ kind: 'run.scene', runId: 'r/1' }))).toBe('/c/ch1/s/r%2F1');
    expect(resolveEntry(f({ kind: 'run.tieup', runId: 'r1' }))).toBe('/c/ch1/s/r1');
    expect(resolveEntry(f({ id: 'q', kind: 'run.scene' }))).toBe('/c/ch1/e/q');
    expect(resolveEntry(f({ kind: 'splice.first', splice: 'rigger-whipcord' }))).toBe('/splices/rigger-whipcord');
    for (const kind of [...Object.keys(BANK), 'odd.kind'].filter((k) => !/scene|tieup/.test(k))) expect(resolveEntry(f({ id: 'q', kind }))).toBe('/c/ch1/e/q');
    expect(resolveEntry(f({ chapterId: '' }))).toBe('/c');
  });
  it('finds the nearest page above a wrong address', () => {
    expect(['/c/ch1/e', '/c/ch1/s', '/c/ch1/x/y', '/splices/a/b', '/settled/a', '/nope', '/e'].map(parentOf)).toEqual(['/c/ch1', '/c/ch1', '/c/ch1', '/splices', '/settled', '/', '/']);
  });
});

describe('Splices', () => {
  it('reads all 36 ids, and nothing else', () => {
    for (const a of CALLINGS) for (const b of CALLINGS) expect(parseSplice(spliceIdOf(a, b))).toEqual({ opener: a, finisher: b });
    expect(['whipcord', 'whipcord-', 'whipcord-baker', '-rigger', ''].map((s) => parseSplice(s))).toEqual(Array(5).fill(undefined));
    expect(parseSplice('left-hand-right', ['left', 'left-hand', 'right'])).toEqual({ opener: 'left-hand', finisher: 'right' });
  });
  it('gives each of the 21 pairs its one or two pages', () => {
    let pairs = 0;
    CALLINGS.forEach((a, i) => CALLINGS.slice(i).forEach((b) => {
      pairs++;
      expect(mine(a, b)).toEqual(a === b ? [`${a}-${a}`] : [`${a}-${b}`, `${b}-${a}`]);
    }));
    expect(pairs).toBe(21);
    expect([mine('rigger', undefined), mine('rigger', 'baker')]).toEqual([[], []]);
  });
  it('walks the table with the arrow keys and stops at its edges', () => {
    expect([step('ArrowUp', 0, 2), step('ArrowDown', 0, 2), step('ArrowRight', 3, 5), step('Home', 3, 4), step('End', 3, 4), step('a', 1, 1)])
      .toEqual([[0, 2], [1, 2], [3, 5], [3, 0], [3, 5], null]);
  });
});

describe('the cabinet', async () => {
  const { core, chapters } = await loadEverything();
  const index: ContentIndex = buildIndex(core, chapters);
  const defs = index.all('looseEnd') as { id: string; family: string; tier: number; name: string }[];
  const got = (count = 1, firstAt = 5): CodexLike => ({ count, firstAt });

  it('has a slot for every creature in every pack', () => {
    const full = cabinet(index, Object.fromEntries(defs.map((d) => [d.id, got()])));
    expect(full.unknown).toEqual([]);
    expect(full.shelves.map((s) => s.slots.length)).toEqual(Array(8).fill(4));
    const placed = full.shelves.flatMap((s) => s.slots.flatMap((t) => [t.face!, ...t.cousins.map((c) => c.def)]));
    expect(placed.map((d) => d.id).sort()).toEqual(defs.map((d) => d.id).sort());
    for (const s of full.shelves) for (const t of s.slots) expect([t.face!.family, t.face!.tier, core.looseEnds.some((d) => d.id === t.face!.id)]).toEqual([s.family.id, t.tier, true]);
    expect(full.shelves.map((s) => s.family.id).every((id) => FAMILY_MARGIN[id])).toBe(true);
  });

  it('adds cousins up, lets one stand in for the face, and keeps strangers', () => {
    const own = new Set(core.looseEnds.map((d) => d.id));
    const cousin = defs.find((d) => !own.has(d.id))!;
    const face = core.looseEnds.find((d) => d.family === cousin.family && d.tier === cousin.tier)!;
    const slot = (codex: Record<string, CodexLike>) => cabinet(index, codex).shelves.find((s) => s.family.id === cousin.family)!.slots[cousin.tier - 1]!;
    expect(slot({ [cousin.id]: got(2, 9) })).toMatchObject({ face: { id: cousin.id }, cousins: [], count: 2, firstAt: 9 });
    const both = slot({ [cousin.id]: got(2, 9), [face.id]: got(3, 12) });
    expect([both.face!.id, both.cousins[0]!.def.id, both.count, both.firstAt]).toEqual([face.id, cousin.id, 5, 9]);
    expect(cabinet(index, { 'le-new': got(4, 7), 'le-odd-sock': got() }).unknown).toEqual([{ id: 'le-new', count: 4, firstAt: 7 }]);
  });

  it('learns the habit first and the answer later', () => {
    const learned = (codex: Record<string, CodexLike>): number => cabinet(index, codex).shelves.find((s) => s.family.id === 'ravels')!.learned;
    expect([learned({}), learned({ 'le-kink': got(1) }), learned({ 'le-kink': got(2) }), learned({ 'le-kink': got(3) }), learned({ 'le-kink': got(), 'le-stray-thread': got() })])
      .toEqual([0, 1, 1, 2, 2]);
  });

  it('calls an untangling after whoever was in it', () => {
    const all = index.all('encounter') as { id: string }[];
    for (const e of all) expect(encounterName(index, e.id), e.id).toBeTruthy();
    expect(encounterName(index, 'nowhere')).toBeUndefined();
  });

  it('has a scene line for every scene of every pack that Dabble tells without a gap', () => {
    const names = namesFrom(index, [{ memberId: 'm-a', name: 'Moss' }, { memberId: 'm-b', name: 'Pip' }]);
    const scenes = index.all('scene') as { id: string; yarn?: unknown }[];
    expect(scenes.length).toBeGreaterThan(50);
    for (const s of scenes) expect(typeof (s.yarn ?? ''), s.id).toBe('string');
    const e: YarnEntry = { id: 'x', at: 1, by: 'both', kind: 'run.scene', chapterId: 'ch0', data: { defId: scenes[0]!.id } };
    expect(names.thing(facts(e))).toBeTruthy();
  });
});
