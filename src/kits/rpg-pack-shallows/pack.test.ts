import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { Beat, ChapterPack, SceneDef } from '@/kits/rpg-engine';
import {
  LABEL_MAX, artOf, check, choice, crossroads, exchange, fork, goto, halves, hero, line, opt, pull, puzzle, say, scene, spotlight, targets,
  type ShallowsChapter, type ShallowsPull,
} from './_kit';
import { countWords, factSets, readsOf, strings, walk, writesOf } from './_walk.test-util';
import packs from './index';

const meta = { region: 'r', alt: 'a', est: 1, yarn: 'y' };
const isLine = (b: Beat): b is Extract<Beat, { k: 'line' }> => b.k === 'line';
const beatsOf = (s: SceneDef) => s.sections.flatMap((x) => x.beats);
const byId = new Map<string, ChapterPack>(packs.map((p) => [p.id, p]));
const scenesOf = (p: ChapterPack) => p.scenes ?? [];
const ofKind = (p: ChapterPack, part: 'beat' | 's' | 'q' | 't') =>
  scenesOf(p).filter((s) => (part === 'beat' ? !/^ch\d-[sqt]-/.test(s.id) : s.id.startsWith(`${p.id}-${part}-`)));
const extras = (p: ChapterPack) => p.chapter as ShallowsChapter;

describe('constructors', () => {
  it('compiles sections in order, start first, and set tuples to objects', () => {
    const s = scene('x', 'X', meta, { late: [say('b')], start: [choice('c', 'either', [opt('a', 'A', 'late', { set: [['way', 1]] }), opt('b', 'B', 'late')])] });
    expect(s.sections.map((x) => x.id)).toEqual(['start', 'late']);
    expect(s).toMatchObject({ regionId: 'r', kind: 'scene' });
    expect(s.sections[0]!.beats[0]).toMatchObject({ options: [{ set: [{ flag: 'way', n: 1 }] }, {}] });
  });
  it('refuses missing ids, doubled ids, lost targets and beats that nobody reaches', () => {
    const two = [opt('a', 'A', 'start'), opt('b', 'B', 'start')];
    expect(() => scene('x', 'X', meta, { start: [{ k: 'toast' }] })).toThrow(/no id/);
    expect(() => scene('x', 'X', meta, { start: [choice('c', 'either', two)], more: [choice('c', 'either', two)] })).toThrow(/twice/);
    expect(() => scene('x', 'X', meta, { start: [goto('nowhere')] })).toThrow(/nowhere/);
    expect(() => scene('x', 'X', meta, { start: [goto('more'), say('hm')], more: [say('m')] })).toThrow(/goes on/);
    expect(() => scene('x', 'X', meta, { other: [say('m')] })).toThrow(/start/);
  });
  it('keeps labels short and checks honest', () => {
    expect(() => opt('a', 'x'.repeat(LABEL_MAX + 1), 't')).toThrow(/over 18/);
    expect(() => opt('a', 'Stop.', 't')).toThrow(/full stop/);
    expect(() => check('c', 'wits', 3)).toThrow(/sealed/);
    expect(() => check('c', 'wits', 2, { sealed: true })).toThrow(/flourish/);
    expect(() => spotlight('wits', 2, 'Somebody looks.')).toThrow(/hero/);
  });
  it('builds a Crossroads of two plain and two Trait options, and refuses other shapes', () => {
    const a = { label: 'A', trait: 'brawn', traitLabel: 'TA' } as const, b = { label: 'B', trait: 'heart', traitLabel: 'TB' } as const;
    const x = fork('f', 'way', a, b);
    expect(x).toMatchObject({ k: 'crossroads', together: true, options: [
      { id: 'a', way: 'a', to: 'way-a', set: [{ flag: 'way', n: 1 }] }, { id: 'b', way: 'b', to: 'way-b', set: [{ flag: 'way', n: 2 }] },
      { id: 'brawn', way: 'a', to: 'pre-brawn', needs: { trait: 'brawn', atLeast: 2 }, set: [{ flag: 'way', n: 1 }, { flag: 'styled', n: 1 }] },
      { id: 'heart', way: 'b', to: 'pre-heart' }] });
    const o = (id: string, way?: 'a' | 'b') => opt(id, id, 't', way ? { way } : {});
    expect(() => crossroads('f', true, ['1', '2', '3', '4', '5'].map((i) => o(i, 'a')))).toThrow(/2 to 4/);
    expect(() => crossroads('f', true, [o('1', 'a'), o('2')])).toThrow(/no way/);
    expect(() => crossroads('f', false, [o('1', 'a'), o('2', 'b')])).toThrow(/Together/);
  });
  it('expands an exchange to the base and one swap per variant', () => {
    const x = exchange('e', [hero('a', 'One', { wry: 'Uno' }), hero('b', 'Two', { bold: 'TWO', gentle: 'two' })]);
    expect(x).toEqual([
      { lines: [['a', 'One'], ['b', 'Two']] }, { a: 'wry', lines: [['a', 'Uno'], ['b', 'Two']] },
      { b: 'bold', lines: [['a', 'One'], ['b', 'TWO']] }, { b: 'gentle', lines: [['a', 'One'], ['b', 'two']] }]);
  });
  it('checks puzzles and pulls', () => {
    const z = puzzle(1, 'clue', 'which?', [['l', 'Left', 'no'], ['r', 'Right']]);
    expect(z).toEqual({ clueTo: 0, askedOf: 1, clue: 'clue', prompt: 'which?', options: [{ id: 'l', label: 'Left' }, { id: 'r', label: 'Right' }], right: 'r', wrong: { l: 'no' } });
    expect(() => puzzle(1, 'c', 'p', [['l', 'L'], ['r', 'R']])).toThrow(/exactly one/);
    const rest = { intro: 'i', ends: ['x', 'y'], endCards: ['x', 'y'], besides: ['n', 'm'], done: 'd', fray: 'f' } satisfies Partial<Parameters<typeof pull>[2]>;
    expect(() => pull('p', 'P', { ...rest, steps: [{ heave: '1' }] })).toThrow(/three/);
    expect(() => pull('p', 'P', { ...rest, steps: [{ heave: '1', puzzles: [z, z] }, { heave: '2' }, { heave: '3' }] })).toThrow(/two things/);
    expect(pull('p', 'P', { ...rest, steps: [{ heave: '1' }, { heave: '2' }, { heave: '3' }] })).toMatchObject({ beats: 3, prompt: 'i', ends: ['x', 'y'] });
  });
  it('leads the second visitor to the half that is left', () => {
    const s = scene('h', 'H', meta, { start: [...halves(['l', 'left'], ['r', 'right'], 'done'), choice('c', 'either', [opt('l', 'L', 'left'), opt('r', 'R', 'right')])],
      left: [say('l')], right: [say('r')], done: [say('d')] });
    const ends = (f: Record<string, number>) => walk(s, f).map((w) => w.sections.at(-1));
    expect([ends({}), ends({ l: 1 }), ends({ r: 1 }), ends({ l: 1, r: 1 })]).toEqual([['left', 'right'], ['right'], ['left'], ['done']]);
  });
  it('picks wanted art when it is listed, else the fallback', () => {
    expect(artOf('ch1-clover-thimble')).toBe('folk-urchin-1');
    expect(artOf('ch0-fennel-bowline')).toBe('folk-turtle-1');
    expect(artOf('ch1-the-wrasse')).toBe('ch1-the-wrasse');
    expect(artOf('ch1-the-wrasse', ['npc-the-wrasse'])).toBe('npc-the-wrasse');
    expect(artOf('ch1-clover-thimble', [])).toBe('ch1-clover-thimble');
    expect(() => artOf('nobody')).toThrow(/art row/);
  });
});

describe('the export', () => {
  it('is a list of chapters in index order', () => {
    expect(packs.map((p) => p.id)).toEqual(['ch0', 'ch1', 'ch2', 'ch3']);
    expect(packs.map((p) => p.chapter.index)).toEqual([0, 1, 2, 3]);
  });
});

// Spec 6.1. Beat scenes, node scenes, Crossroads, Calling lines, checks (story, errand, sealed), untanglings, knotty, own vignettes,
// lodger lines, banter exchanges, errands, Tending, items, NPCs, moves, lessons, prompts.
const QUANTITIES: Record<string, number[]> = {
  ch0: [6, 0, 1, 0, 3, 1, 0, 2, 0, 4, 3, 4, 2, 3, 6, 2, 1, 6, 2],
  ch1: [5, 8, 2, 6, 6, 2, 0, 8, 3, 6, 3, 8, 5, 3, 8, 4, 2, 4, 3],
  ch2: [5, 8, 2, 6, 6, 2, 1, 8, 3, 6, 3, 8, 5, 3, 8, 4, 2, 1, 3],
  ch3: [5, 8, 2, 6, 4, 3, 1, 8, 3, 6, 3, 8, 5, 3, 8, 2, 3, 1, 3],
};
const TIER4 = ['le-granny-knot', 'le-grudge', 'le-fish-story', 'le-tantrum', 'le-umbrella-in-june'];

describe.each(packs.map((p) => [p.id, p] as const))('%s', (id, pack) => {
  const beats = scenesOf(pack).flatMap(beatsOf);

  it('has the quantities of spec 6.1', () => {
    const checks = (list: SceneDef[], sealed: boolean) => list.flatMap(beatsOf).filter((b) => b.k === 'check' && !!b.sealed === sealed).length;
    const story = [...ofKind(pack, 'beat'), ...ofKind(pack, 's')];
    const own = new Set((pack.pickLists ?? []).flatMap((l) => l.options.map((o) => o.id)));
    const vignettes = pack.camps![0]!.vignettes;
    const plain = pack.encounters.filter((e) => !e.snarl);
    const knotty = plain.filter((e) => e.foes.some((f) => TIER4.includes(f)));
    expect([
      ofKind(pack, 'beat').length, ofKind(pack, 's').length, beats.filter((b) => b.k === 'crossroads').length,
      beats.filter((b) => b.if?.some((c) => c.flag.startsWith('sys-calling-'))).length,
      checks(story, false), checks(ofKind(pack, 'q'), false), checks(story, true),
      plain.length - knotty.length, knotty.length, vignettes.filter((v) => !v.withGuest).length, vignettes.filter((v) => own.has(v.withGuest ?? '')).length,
      pack.banter![0]!.exchanges.filter((x) => !x.a && !x.b).length, pack.quests!.length, pack.tending!.length, pack.items!.length,
      pack.npcs!.length, pack.moves!.length, pack.lessons!.length, pack.prompts!.length,
    ]).toEqual(QUANTITIES[id]);
    expect([pack.snarls!.length, pack.pulls!.length, pack.twins!.length, pack.lootTables!.length, pack.traders!.length, pack.caches!.length]).toEqual([1, 1, 1, 2, 1, 1]);
    expect(pack.caches![0]!.finds).toHaveLength(6);
    expect(pack.traders![0]!.greetings).toHaveLength(4);
    expect(pack.traders![0]!.stock).toHaveLength(5);
    expect(pack.chapter.recap).toHaveLength(3);
  });

  it('stays inside its word budget and 40 KB gzipped', () => {
    // Copy is counted once however often it is shown: both ways of a Crossroads share their two spotlights.
    const words = [...new Set(strings(pack).map((s) => s.text))].reduce((n, text) => n + countWords(text), 0);
    const size = gzipSync(JSON.stringify(pack)).length;
    if (process.env.PACK_REPORT) {
      const parts: Record<string, number> = {};
      for (const { path, text } of strings(pack)) {
        const [, top, key] = path.split('.');
        const part = top === 'scenes' ? `scenes ${/^ch\d-([sqt])-/.exec(key!)?.[1] ?? 'beat'}` : top === 'chapter' ? `chapter ${key}` : top!;
        parts[part] = (parts[part] ?? 0) + countWords(text);
      }
      console.log(`${id}: ${words} words, ${size} bytes gzipped`, JSON.stringify(parts));
    }
    const [min, max] = id === 'ch0' ? [2500, 3500] : [5000, 6500];
    expect(words).toBeGreaterThanOrEqual(min!);
    expect(words).toBeLessThanOrEqual(max!);
    expect(size).toBeLessThanOrEqual(40_000);
  });

  it('can be walked from start to an end whatever the facts, options and bands', () => {
    for (const s of scenesOf(pack)) {
      const reached = new Set<string>();
      for (const facts of factSets(pack, s)) for (const w of walk(s, facts)) w.sections.forEach((x) => reached.add(x));
      expect([s.id, s.sections.map((x) => x.id).filter((x) => !reached.has(x))]).toEqual([s.id, []]);
    }
  });

  it('keeps node scenes short: beats, words and interactions on every path', () => {
    const chat = pack.banter![0]!.exchanges.filter((x) => !x.a && !x.b);
    const chatWords = Math.round(chat.reduce((n, x) => n + x.lines.reduce((m, l) => m + countWords(l[1]), 0), 0) / chat.length);
    const off: string[] = [];
    for (const s of ofKind(pack, 's')) {
      const seen: Beat[] = beatsOf(s);
      if (seen.filter((b) => b.k === 'banter').length !== 1) off.push(`${s.id}: banter`);
      if (seen.filter((b) => b.k === 'check').length > 1) off.push(`${s.id}: checks`);
      if (seen.filter((b) => b.k === 'choice').length > 2) off.push(`${s.id}: choices`);
      const again = s.sections.some((x) => x.id === 'again');
      for (const facts of factSets(pack, s)) for (const w of walk(s, facts)) {
        if (again && w.sections.includes('again')) continue; // a second visit to a sealed check is one line on purpose
        const words = w.beats.reduce((n, b) => n + (isLine(b) || b.k === 'spotlight' ? countWords(b.text) : b.k === 'banter' ? chatWords : 0), 0);
        const acts = w.beats.filter((b) => ['choice', 'check', 'spotlight', 'crossroads'].includes(b.k)).length;
        if (w.beats.length > 14 || words < 110 || words > 220 || acts < 1 || acts > 3) off.push(`${s.id} ${w.picks.join(' ')}: ${w.beats.length} beats, ${words} words, ${acts} acts`);
      }
    }
    expect(off).toEqual([]);
  });

  it('keeps errand and Tending scenes to their size (the whole scene, counted as the sample in spec 6.10 is)', () => {
    const off: string[] = [];
    for (const [part, min, max] of [['q', 100, 160], ['t', 80, 130]] as const) for (const s of ofKind(pack, part)) {
      const words = beatsOf(s).reduce((n, b) => n + (isLine(b) || b.k === 'spotlight' ? countWords(b.text) : 0), 0);
      if (words < min || words > max) off.push(`${s.id}: ${words} words, wanted ${min} to ${max}`);
    }
    expect(off).toEqual([]);
  });

  it('gives every Tending scene one choice or spotlight, a line for each way, and one bit of material', () => {
    for (const s of ofKind(pack, 't')) {
      const all = beatsOf(s);
      expect([s.id, all.filter((b) => b.k === 'choice' || b.k === 'spotlight').length >= 1, all.some((b) => b.k === 'check')]).toEqual([s.id, true, false]);
      for (const way of [1, 2]) for (const w of walk(s, { way })) {
        expect([s.id, w.beats.some((b) => b.if?.some((c) => c.flag === 'way'))]).toEqual([s.id, true]);
        expect(w.beats.filter((b) => b.k === 'give')).toHaveLength(1);
      }
    }
  });

  it('writes every check with at least two lines behind each band and at most one flag', () => {
    for (const s of scenesOf(pack)) for (const c of beatsOf(s)) {
      if (c.k !== 'check') continue;
      for (const w of walk(s, {})) {
        const band = [c.setback, c.mixed, c.clean, c.flourish].find((x) => x && w.sections.includes(x));
        if (!band) continue;
        const from = w.sections.slice(w.sections.indexOf(band));
        const lines = from.flatMap((x) => s.sections.find((y) => y.id === x)!.beats).filter(isLine).length;
        expect([s.id, band, lines >= 2]).toEqual([s.id, band, true]);
        const flags = s.sections.find((x) => x.id === band)!.beats.flatMap((b) => (b.k === 'give' ? Object.keys(b.bundle.flags ?? {}) : []));
        expect(flags.length).toBeLessThanOrEqual(1);
      }
      if (c.setback === c.clean) throw new Error(s.id);
    }
  });

  it('spreads Traits and difficulties as spec 4.10 asks', () => {
    const checks = beats.filter((b): b is Extract<Beat, { k: 'check' }> => b.k === 'check');
    for (const t of ['brawn', 'finesse', 'wits', 'heart'] as const) {
      expect([t, checks.filter((c) => c.trait === t).length >= (id === 'ch0' ? 1 : 2)]).toEqual([t, true]);
      expect([t, beats.some((b) => b.k === 'spotlight' && b.trait === t)]).toEqual([t, true]);
    }
    if (id === 'ch0') expect(checks.every((c) => c.difficulty === 0)).toBe(true);
    else expect(checks.filter((c) => c.difficulty === 2).length).toBeLessThanOrEqual(2);
    expect(checks.filter((c) => c.sealed).length).toBe(id === 'ch2' || id === 'ch3' ? 1 : 0);
  });

  it('reads every flag it writes and writes every flag it reads', () => {
    const written = new Map<string, Set<number>>();
    for (const s of scenesOf(pack)) for (const [flag, n] of writesOf(s)) written.set(flag, (written.get(flag) ?? new Set()).add(n));
    const read = new Set(readsOf(pack).map((r) => r.cond.flag).filter((f) => !f.startsWith('sys-')));
    expect([...read].sort()).toEqual([...written.keys()].sort());
    for (const { at, cond } of readsOf(pack)) if (cond.op === 'eq') expect([at, cond.flag, written.get(cond.flag)?.has(cond.n!)]).toEqual([at, cond.flag, true]);
  });

  it('never gates the main path: only side errands need a flag', () => {
    const favor = pack.quests!.filter((q) => q.requires.length > 0);
    if (id !== 'ch0') expect(favor.length).toBeGreaterThanOrEqual(1);
    expect(pack.quests!.filter((q) => q.steps.some((s) => s.goal.k === 'both')).length).toBeGreaterThanOrEqual(id === 'ch0' ? 1 : 2);
    expect(pack.tending!.every((t) => !t.requires)).toBe(true);
    const xp = (n: number, both: boolean) => (both || n >= 3 ? 30 : n === 2 ? 20 : 15);
    for (const q of pack.quests!) if (q.id !== 'ch3-q-second-wind') expect([q.id, q.give.xp]).toEqual([q.id, xp(q.steps.length, q.steps.some((s) => s.goal.k === 'both'))]);
  });

  it('builds each Crossroads the same way, with both ways reaching the last section', () => {
    const traits: string[] = [];
    for (const s of scenesOf(pack)) for (const x of beatsOf(s)) {
      if (x.k !== 'crossroads') continue;
      expect(s.together).toBe(true);
      expect(x.options).toHaveLength(4);
      expect(x.options.filter((o) => !o.needs).map((o) => o.way)).toEqual(['a', 'b']);
      traits.push(...x.options.flatMap((o) => (o.needs?.trait ? [o.needs.trait] : [])));
      const last = s.sections.at(-1)!.id;
      for (const w of walk(s, { met: 1 })) expect([s.id, w.sections.includes(last) || w.sections.includes('after')]).toEqual([s.id, true]);
      for (const way of ['way-a', 'way-b']) {
        const inside = s.sections.find((y) => y.id === way)!.beats;
        expect(inside.filter((b) => b.k === 'spotlight').map((b) => b.k === 'spotlight' && b.trait).sort()).toEqual(
          ['brawn', 'finesse', 'heart', 'wits'].filter((t) => !x.options.some((o) => o.needs?.trait === t)));
        expect(inside.filter(isLine).length).toBeGreaterThanOrEqual(2);
      }
    }
    if (id !== 'ch0') {
      expect(traits.sort()).toEqual(['brawn', 'finesse', 'heart', 'wits']);
      const hands = scenesOf(pack).find((s) => s.id === `${id}-plan`)!;
      for (const w of walk(hands, {})) expect(w.sections).toContain('hands');
    }
  });

  it('runs the tie-up in order', () => {
    const tieup = scenesOf(pack).find((s) => s.id === pack.chapter.tieupSceneId)!;
    const order = beatsOf(tieup).filter((b) => ['pull', 'toast', 'name', 'pick', 'give'].includes(b.k)).map((b) => b.k);
    expect(order).toEqual(['pull', 'toast', 'name', 'pick', 'give']);
    const gift = beatsOf(tieup).find((b) => b.k === 'give')!;
    expect(gift.k === 'give' && gift.bundle.items?.map((i) => i.baseId)).toEqual(pack.twins![0]!.halves);
    expect(beatsOf(tieup).slice(-1).every((b) => isLine(b) && b.who === 'dabble')).toBe(true);
    expect(tieup.kind).toBe('tieup');
  });

  it('asks each pull puzzle fairly', () => {
    const p = pack.pulls![0]! as ShallowsPull;
    expect([p.ends.length, p.endCards.length, p.steps.length, p.beats]).toEqual([2, 2, 3, 3]);
    for (const step of p.steps) for (const z of step.puzzles ?? []) {
      expect(z.clueTo).not.toBe(z.askedOf);
      expect(z.options.map((o) => o.id).filter((o) => !z.wrong[o])).toEqual([z.right]);
      for (const o of z.options) expect([o.label, o.label.length <= 44]).toEqual([o.label, true]);
    }
    expect(p.steps.flatMap((s) => s.puzzles ?? [])).toHaveLength(id === 'ch0' ? 0 : id === 'ch2' ? 2 : 3);
    expect(pack.snarls![0]!.pull).toEqual(p);
  });

  it('names real scenes, encounters and quests in its plan', () => {
    const c = extras(pack), scenes = new Set(scenesOf(pack).map((s) => s.id));
    for (const s of [c.beats.arrive, ...c.beats.settle, c.beats.turn, c.beats.tieup, ...(c.beats.plan ? [c.beats.plan] : []), ...(c.tendingIds ?? [])]) expect(scenes).toContain(s);
    expect(c.questIds).toEqual(pack.quests!.map((q) => q.id));
    expect(c.tendingIds).toEqual(pack.tending!.map((t) => t.sceneId));
    expect(pack.pickLists!.map((l) => l.id)).toContain(c.festival.pickListId);
    expect(Object.keys(c.together!).sort()).toEqual(['crossroads', 'snarl', 'tieup']);
    expect(Object.keys(c.feed!).sort()).toEqual(['snarl', 'tied']);
    const pinned = c.expeditions.flatMap((x) => x.pins.flatMap((p) => [p.defId, ...(p.then ? [p.then.defId] : [])]));
    const pooled = c.expeditions.flatMap((x) => Object.values(x.pools).flat());
    const known = new Set([...scenes, ...pack.encounters.map((e) => e.id), ...pack.camps!.map((x) => x.id), ...pack.lootTables!.map((x) => x.id), ...pack.traders!.map((x) => x.id)]);
    expect([...pinned, ...pooled].filter((x) => !known.has(x))).toEqual([]);
    // Everything written for the map can come up on it.
    const usable = new Set([...pinned, ...pooled]);
    expect([...ofKind(pack, 's').map((s) => s.id), ...pack.encounters.map((e) => e.id)].filter((x) => !usable.has(x))).toEqual([]);
    for (const x of c.expeditions) for (const p of x.pins) if (p.kind === 'untangle') expect(x.pools.untangle ?? []).not.toContain(p.defId);
  });
});

describe('words', () => {
  const all = packs.flatMap(strings);
  it('keeps to the pack-local deny list', () => {
    const deny = /\b(guest|visitor's bunk|soulmate|marriage|couple|lovers?|relationship|communicat\w+|feelings matter|the moral|shells? each|pearls?|days? (ago|away)|while you were away)\b/i;
    expect(all.filter((s) => deny.test(s.text) && !/visitor|crab shell/.test(s.text)).map((s) => `${s.path}: ${s.text}`)).toEqual([]);
  });
  it('says nothing about Shells or Pearls in any parcel or table', () => {
    for (const p of packs) expect(JSON.stringify([p.lootTables, scenesOf(p).flatMap(beatsOf).filter((b) => b.k === 'give'), p.quests!.map((q) => q.give)])).not.toMatch(/shell|pearl/i);
  });
  it('uses one name per form number', () => {
    const names = new Map([['7-C', 'Notice of Intent to Be Brave'], ['3-G', 'Permission to Compost'], ['9-R', 'Acknowledgement of Non-Departure'], ['2-W', 'Short Note, Pinned']]);
    for (const { text } of all) for (const [, n, , name] of text.matchAll(/Form (\d+(-[A-Z])?)[.,] ([A-Z][A-Za-z,' -]+)/g)) if (/ (to|of) |Note/.test(name!)) expect([n, name!.replace(/[.,]?$/, '')]).toEqual([n, names.get(n!)]);
    const used = new Set(all.flatMap(({ text }) => [...text.matchAll(/\b(\d+-[A-Z])\b/g)].map((m) => m[1]!)));
    expect([...used].sort()).toEqual([...names.keys()].sort());
  });
  it('never spells Captain Quay the same wrong way twice', () => {
    const wrong = all.flatMap(({ text }) => [...text.matchAll(/Captain ([A-Z]\w+(?: [A-Z]\w+)+)/g)].map((m) => m[1]!)).filter((n) => !['Sorrel Quay', 'Oona Tack'].includes(n));
    expect(new Set(wrong).size).toBe(wrong.length);
    expect(wrong.length).toBeGreaterThanOrEqual(1);
  });
  it('mentions the biscuit tin or its biscuits sparingly in story scenes, and they never arrive', () => {
    for (const p of packs) expect(ofKind(p, 'beat').flatMap(beatsOf).filter((b) => isLine(b) && /biscuit tin|biscuits have/i.test(b.text)).length).toBeLessThanOrEqual(2);
  });
  it('gives each Temperament at least two lines a chapter', () => {
    for (const p of packs) {
      const n: Record<string, number> = {};
      for (const x of p.banter![0]!.exchanges) for (const t of [x.a, x.b]) if (t) n[t] = (n[t] ?? 0) + 1;
      for (const t of ['steady', 'curious', 'bold', 'gentle', 'wry', 'fussy', 'dreamy', 'sunny']) expect([p.id, t, (n[t] ?? 0) >= 2]).toEqual([p.id, t, true]);
    }
  });
  it('gives every earlier lodger a line at every later Kettle', () => {
    const lodgers: string[] = [];
    for (const p of packs) {
      lodgers.push(...p.pickLists![0]!.options.map((o) => o.id));
      expect(p.camps![0]!.vignettes.flatMap((v) => v.withGuest ?? []).sort()).toEqual([...lodgers].sort());
    }
  });
});

it('targets() follows every kind of branch', () => {
  expect(targets(line('x', 'y'))).toEqual([]);
  expect(targets(check('c', 'wits', 1, { flourish: 'f' }))).toEqual(['setback', 'mixed', 'clean', 'f']);
  expect(byId.size).toBe(packs.length);
});
