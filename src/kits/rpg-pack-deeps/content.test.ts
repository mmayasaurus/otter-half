import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasChapter, loadChapter, loadCore, manifest } from '@/kits/rpg-content';
import { collectIds, gateParty, mergeLocks, validateAll, type IdLock, type LintAllow } from '@/kits/rpg-content/testing';
import { buildIndex, rollLoot, type Beat, type CallingId, type ChapterPack, type Id, type SceneDef } from '@/kits/rpg-engine';
import { ART_IDS } from '@/kits/rpg-art';
import { WORLD_ART_IDS, WORLD_ART_PLANNED } from '@/kits/rpg-art-world';
import { factSets, reads, strings, walk, writes, type Path } from './_walk.test-util';
import lockJson from './ids.lock.json';
import { isFoul } from './_kit';
import { DEEPS } from './ids';
import packs from './index';
import allowJson from './lint-allow.json';
import { DEEPS_SCENARIO } from './testing';

const core = await loadCore();
const index = buildIndex(core, packs);
const lock = lockJson as IdLock;
const lockFile = new URL('./ids.lock.json', import.meta.url);
const chapter = (id: Id): ChapterPack => packs.find((p) => p.id === id)!;
const ids = packs.map((p) => p.id);
const rows = ids.map((id) => [id, chapter(id)] as const);
const beatsOf = (s: SceneDef): Beat[] => s.sections.flatMap((x) => x.beats);
const scenesOf = (p: ChapterPack): SceneDef[] => p.scenes ?? [];
const roleOf = (s: SceneDef): string => s.id.split('-')[1]!; // `s` pool, `q` errand, `tend` visit, anything else is fixed

describe('content rules', () => {
  it('keeps every id it has ever shipped (RPG_LOCK_WRITE=1 appends new ones)', () => {
    const mine = collectIds(core, packs), theirs = collectIds(core, []);
    const own = Object.fromEntries(Object.entries(mine).map(([kind, all]) => [kind, all.filter((id) => !theirs[kind]?.includes(id))]).filter(([, all]) => all!.length)) as IdLock['ids'];
    if (process.env.RPG_LOCK_WRITE === '1') writeFileSync(lockFile, `${JSON.stringify({ v: 1, ids: mergeLocks(lock, { v: 1, ids: own }).ids }, null, 1)}\n`);
    expect((JSON.parse(readFileSync(lockFile, 'utf8')) as IdLock).ids).toEqual(own);
  });
  it('is valid content', () => {
    // The core guards its own ids with its own lock, so here its half is simply what it has today.
    const issues = validateAll({ core, chapters: packs, lock: mergeLocks({ v: 1, ids: collectIds(core, []) }, lock), allow: allowJson as LintAllow,
      artIds: [...ART_IDS, ...WORLD_ART_IDS], plannedArtIds: WORLD_ART_PLANNED });
    expect(issues.filter((i) => !i.path.startsWith('core'))).toEqual([]); // the core's own findings are the core's own test
  });
  it('gives every exception a reason', () => {
    for (const a of (allowJson as LintAllow).allow) expect(a.why.length, a.path).toBeGreaterThan(20);
  });
});

/** Spec 3.2. */
const COUNTS: Record<string, Record<string, number>> = {
  ch7: { npcs: 4, looseEnds: 8, moves: 7, encounters: 17, snarls: 1, scenes: 21, banter: 1, camps: 1, prompts: 12, quests: 3, oddJobs: 6, errands: 2,
    lootTables: 3, items: 7, recipes: 0, conditions: 0, pulls: 1, twins: 1, tending: 3, traders: 1 },
  ch8: { npcs: 3, looseEnds: 8, moves: 10, encounters: 17, snarls: 1, scenes: 23, banter: 1, camps: 1, prompts: 12, quests: 3, oddJobs: 6, errands: 2,
    lootTables: 4, items: 12, recipes: 0, conditions: 0, pulls: 1, twins: 1, tending: 4, traders: 1 },
  ch9: { npcs: 0, looseEnds: 0, moves: 0, encounters: 6, snarls: 0, scenes: 16, banter: 1, camps: 1, prompts: 8, quests: 1, oddJobs: 3, errands: 0,
    lootTables: 5, items: 6, recipes: 4, conditions: 12, pulls: 1, twins: 0, tending: 3, traders: 0 },
};
const MORE: Record<string, { exchanges: number; plans: number; layouts: number; depths: [sparks: number, embers: number, coals: number]; pool: number; roles: string[] }> = {
  ch7: { exchanges: 8, plans: 4, layouts: 2, depths: [5, 5, 2], pool: 10, roles: ['arrive', 'settle', 'third', 'turn', 'plan', 'tieup'] },
  ch8: { exchanges: 8, plans: 4, layouts: 2, depths: [5, 5, 2], pool: 11, roles: ['arrive', 'settle', 'third', 'turn', 'plan', 'tieup'] },
  ch9: { exchanges: 6, plans: 2, layouts: 1, depths: [3, 4, 1], pool: 5, roles: ['arrive', 'hale', 'one', 'far', 'word', 'tieup', 'epilogue'] },
};

describe.each(rows)('%s', (id, p) => {
  it('is found by the registry, and stands alone', async () => {
    expect(hasChapter(id as Parameters<typeof hasChapter>[0])).toBe(true);
    expect((await loadChapter(id as Parameters<typeof loadChapter>[0])).id).toBe(id);
    const alone = buildIndex(core, [p]);
    for (const s of scenesOf(p)) expect(alone.scene(s.id)).toBe(s);
  });
  it('holds what the spec budgets', () => {
    expect(Object.fromEntries(Object.keys(COUNTS[id]!).map((k) => [k, (p[k] as unknown[]).length]))).toEqual(COUNTS[id]);
    const more = MORE[id]!;
    expect(p.banter![0]!.exchanges).toHaveLength(more.exchanges);
    expect(p.camps![0]!.vignettes).toHaveLength(4);
    expect(p.chapter.expeditions).toHaveLength(more.plans);
    expect(p.region.rules.fallbacks).toHaveLength(more.layouts);
    expect(['sparks', 'embers', 'deep-coals'].map((d) => p.prompts!.filter((k) => k.depth === d).length)).toEqual(more.depths);
    expect(scenesOf(p).filter((s) => roleOf(s) === 's')).toHaveLength(more.pool);
    expect(scenesOf(p).map(roleOf).filter((r) => !['s', 'q', 'tend'].includes(r))).toEqual(more.roles);
  });
  it('agrees with the manifest', () => {
    const m = manifest.chapters.find((x) => x.id === id)!;
    expect([p.chapter.title, p.chapter.regionId, p.chapter.levels], `${id}: the pack and rpg-content/manifest.ts disagree`).toEqual([m.title, m.regionId, m.levelBand]);
  });
  it('travels in 40 KB', async () => {
    const zipped = await new Response(new Blob([JSON.stringify(p)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    if (process.env.PACK_REPORT) console.log(`${id}: ${zipped.byteLength} bytes gzipped`);
    expect(zipped.byteLength).toBeLessThanOrEqual(40_000);
  });
  it('asks for every Trait, and seals one check', () => {
    const checks = scenesOf(p).flatMap((s) => beatsOf(s).flatMap((b) => (b.k === 'check' ? [b] : [])));
    for (const t of ['brawn', 'finesse', 'wits', 'heart']) expect(checks.filter((c) => c.trait === t).length, t).toBeGreaterThanOrEqual(id === 'ch9' ? 1 : 2);
    expect(checks.filter((c) => c.sealed)).toHaveLength(id === 'ch9' ? 0 : 1);
    expect(checks.filter((c) => c.difficulty === 3).length).toBeLessThanOrEqual(2);
  });
  it('offers a Crossroads two plain ways and two Trait ways', () => {
    for (const s of scenesOf(p)) for (const b of beatsOf(s)) if (b.k === 'crossroads') {
      expect(b.options.map((o) => [o.way, !!o.needs]), s.id).toEqual([['a', false], ['b', false], ['a', true], ['b', true]]);
      for (const o of b.options) {
        if (o.needs) expect([o.id, o.needs.atLeast]).toEqual([o.needs.trait, 2]);
        expect(o.set!.map((f) => f.n)).toEqual([o.way === 'a' ? 1 : 2]);
      }
    }
  });
});

const INTERACTIVE = new Set<Beat['k']>(['choice', 'crossroads', 'check', 'spotlight', 'pull', 'unsaid', 'toast', 'name']);
/** Spec 4.11: words on every path, and how often a player is asked for something. */
const limits = (s: SceneDef): { words: [number, number]; asks: [number, number]; checks: number } => {
  switch (roleOf(s)) {
    case 's': return { words: [110, 220], asks: [1, 3], checks: 1 };
    case 'q': return { words: [60, 220], asks: [1, 3], checks: 1 };
    case 'tend': return { words: [80, 130], asks: [1, 1], checks: 0 };
    default: return { words: [150, 320], asks: [1, 4], checks: 1 };
  }
};
describe('scenes', () => {
  const every = packs.flatMap((p) => scenesOf(p).map((s) => [s.id, p, s] as const));
  it.each(every)('%s reaches an end every way, at the right length', (_, p, s) => {
    const { words, asks, checks } = limits(s);
    // A tie-up and a visit come after the chapter's Crossroads, so those have been answered by then.
    const answered = scenesOf(p).flatMap((x) => beatsOf(x).flatMap((b) => (b.k === 'crossroads' ? b.options.flatMap((o) => o.set!.map((f) => f.flag)) : [])));
    const late = ['tend', 'tieup'].includes(roleOf(s));
    const facts = factSets(packs, p.id, s).filter((f) => !late || answered.every((flag) => f[flag] !== 0)).flatMap((f) => [{ ...f, 'sys-unsaid': 0 }, { ...f, 'sys-unsaid': 1 }]);
    const all: Path[] = facts.flatMap((f) => walk(s, f));
    expect(all.length).toBeGreaterThan(0);
    const long = all.map((x) => x.words);
    if (process.env.PACK_REPORT) console.log(`${s.id}: ${Math.min(...long)} to ${Math.max(...long)} words, ${all.length} paths`);
    expect([Math.min(...long) >= words[0], Math.max(...long) <= words[1]], `${s.id} runs ${Math.min(...long)} to ${Math.max(...long)} words`).toEqual([true, true]);
    for (const x of all) {
      const n = x.beats.filter((b) => INTERACTIVE.has(b.k)).length;
      expect(n >= asks[0] && n <= asks[1], `${s.id}: ${n} interactions`).toBe(true);
      expect(x.bands.length).toBeLessThanOrEqual(checks);
    }
  });
  it('pay in materials for a clean pool check, or for a pool scene without one', () => {
    for (const [sid, p, s] of every) if (roleOf(s) === 's') for (const f of factSets(packs, p.id, s)) for (const x of walk(s, f)) {
      const n = x.beats.reduce((sum, b) => sum + (b.k === 'give' ? Object.values(b.bundle.mats ?? {}).reduce((a, c) => a + c, 0) : 0), 0);
      const well = !x.bands.length || x.bands.some((b) => b === 'clean' || b === 'flourish');
      expect(well ? n >= 1 && n <= 3 : n === 0, `${sid} ${x.bands.join()} gives ${n}`).toBe(true);
    }
  });
  it('never gate a line on the pages being left blank, and at most one a scene on their being used', () => {
    for (const [sid, p, s] of every) {
      const gated = reads(s, p.id).filter((r) => r.cond.flag === 'sys-unsaid');
      expect(gated.length, sid).toBeLessThanOrEqual(1);
      for (const g of gated) expect(g.cond.op, sid).toBe('set');
    }
    for (const { path, text } of packs.flatMap((p) => strings(p))) expect(/\bblank (page|sheet)|left (it |them )?blank/i.test(text) && !/labels?/i.test(text), `${path}: ${text}`).toBe(false);
  });
});

/** Spec 5.2, with this pack's two additions (README). `where` lists who writes and who reads each flag. */
const FLAGS: Record<string, { writes: string[]; reads: string[]; values: number[] }> = {
  'ch7:side': { values: [1, 2], writes: ['ch7-settle'], reads: ['ch7-turn', 'ch7-s-roll-call', 'ch7-q-spare-change', 'ch7-q-nine-chimneys'] },
  'ch7:asked-sorrel': { values: [1], writes: ['ch7-s-perfect-hitch'], reads: ['ch7-tieup', 'ch9-tieup'] },
  'ch7:count': { values: [1], writes: ['ch7-s-roll-call'], reads: ['ch7-plan', 'ch7-tend-roll-call'] },
  'ch7:favor-oil': { values: [1], writes: ['ch7-s-oil'], reads: ['ch7-q-stranger'] },
  'ch7:stranger': { values: [1, 2], writes: ['ch7-q-stranger'], reads: ['ch7-q-stranger', 'ch7-tend-lantern'] },
  'ch7:way': { values: [1, 2], writes: ['ch7-plan'], reads: ['ch7-tieup', 'ch7-tend-lantern'] },
  'ch8:form': { values: [1, 2], writes: ['ch8-settle'], reads: ['ch8-s-forms', 'ch8-tieup', 'ch8-q-return-counter', 'ch8-q-fray-picks'] },
  'ch8:spoon': { values: [1], writes: ['ch8-s-pigeonholes'], reads: ['ch8-tend-shelves', 'ch8-tieup'] },
  'ch8:ladder': { values: [1], writes: ['ch8-s-pigeonholes'], reads: ['ch8-tend-shelves', 'ch8-tieup'] },
  'ch8:boot': { values: [1], writes: ['ch8-s-pigeonholes'], reads: ['ch8-tend-shelves', 'ch8-tieup'] },
  'ch8:dill': { values: [1], writes: ['ch8-s-small-lamp'], reads: ['ch8-plan', 'ch8-tend-shelves'] },
  'ch8:favor-label': { values: [1], writes: ['ch8-s-labels'], reads: ['ch8-q-unclaimed'] },
  'ch8:unclaimed': { values: [1, 2], writes: ['ch8-q-unclaimed'], reads: ['ch8-q-unclaimed', 'ch8-tend-desk'] },
  'ch8:way': { values: [1, 2], writes: ['ch8-plan'], reads: ['ch8-tieup'] },
  'ch9:hale-word': { values: [1, 2, 3], writes: ['ch9-hale'], reads: ['ch9-word-back', 'ch9-tieup', 'ch9-far-light', 'ch9-q-spare-chair'] },
  'ch9:hartley-word': { values: [1, 2, 3], writes: ['ch9-far-light'], reads: ['ch9-word-back', 'ch9-tieup'] },
  'ch9:chair': { values: [1, 2], writes: ['ch9-q-spare-chair'], reads: ['ch9-q-spare-chair', 'ch9-tend-porch'] },
  'ch9:way': { values: [1, 2], writes: ['ch9-word-back'], reads: ['ch9-tieup', 'ch9-tend-porch'] },
};
describe('flags', () => {
  it('are written and read where the README says', () => {
    const found: Record<string, { writes: Set<string>; reads: Set<string>; values: Set<number> }> = {};
    const slot = (name: string) => (found[name] ??= { writes: new Set(), reads: new Set(), values: new Set() });
    for (const p of packs) {
      for (const s of scenesOf(p)) for (const [flag, n] of writes(s)) { const f = slot(`${p.id}:${flag}`); f.writes.add(s.id); f.values.add(n); }
      for (const d of [...scenesOf(p), ...p.quests!, ...p.camps!, ...p.tending!]) for (const { name, cond } of reads(d, p.id)) if (!cond.flag.startsWith('sys-')) slot(name).reads.add(d.id);
    }
    const plain = Object.fromEntries(Object.entries(found).filter(([k]) => /^ch[789]:/.test(k))
      .map(([k, v]) => [k, { values: [...v.values].sort(), writes: [...v.writes].sort(), reads: [...v.reads].sort() }]));
    const want = Object.fromEntries(Object.entries(FLAGS).filter(([k]) => ids.includes(k.split(':')[0]!))
      .map(([k, v]) => [k, { values: v.values, writes: [...v.writes].sort(), reads: v.reads.filter((r) => ids.includes(r.split('-')[0]!)).sort() }]));
    expect(plain).toEqual(want);
  });
});

/** One scene, played by each partner on a day of their own, or by both in one sitting. */
const HALVES = [
  ['ch7', 'ch7-q-stranger', 'stranger', 'leave', 'light', 'ch7-tend-lantern'],
  ['ch8', 'ch8-q-unclaimed', 'unclaimed', 'leave', 'second', 'ch8-tend-desk'],
  ['ch9', 'ch9-q-spare-chair', 'chair', 'leave', 'second', 'ch9-tend-porch'],
] as const;
describe.each(HALVES)('%s: a job in two halves, %s', (ch, id, flag, first, second, visit) => {
  const s = scenesOf(chapter(ch)).find((x) => x.id === id)!;
  const inside = (p: Path, section: string) => s.sections.find((x) => x.id === section)!.beats.some((b) => p.beats.includes(b));
  /** What the run leaves behind, and which halves it went through. */
  const told = (facts: Record<string, number>) => walk(s, facts).map((p) => ({
    leaves: p.beats.flatMap((b) => (b.k === 'give' ? [b.bundle.flags?.[flag]] : [])), halves: [inside(p, first), inside(p, second)],
    asks: p.beats.filter((b) => b.k === 'choice').length,
  }));
  const all = <T>(list: T[], want: T) => { expect(list.length).toBeGreaterThan(0); for (const x of list) expect(x).toEqual(want); };
  it('stops after the first half when the other partner is not about', () => all(told({}), { leaves: [1], halves: [true, false], asks: 1 }));
  it('gives whoever comes next the second half, together or not', () => {
    all(told({ [flag]: 1 }), { leaves: [2], halves: [false, true], asks: 1 });
    all(told({ [flag]: 1, 'sys-both-here': 1 }), { leaves: [2], halves: [false, true], asks: 1 });
  });
  it('plays both halves for two who are here together', () => all(told({ 'sys-both-here': 1 }), { leaves: [2], halves: [true, true], asks: 2 }));
  it('still has a half for a partner who was about, and did not join in', () => all(told({ [flag]: 2 }), { leaves: [2], halves: [false, true], asks: 1 }));
  it('opens the second half with one line that fits', () => {
    const openers = s.sections.find((x) => x.id === second)!.beats.filter((b) => b.if);
    expect(openers.map((b) => b.if)).toEqual([[{ flag, op: 'unset' }], [{ flag, op: 'eq', n: 1 }], [{ flag, op: 'eq', n: 2 }]]);
  });
  it('is remembered on a visit once both halves are done, and not before', () => {
    const later = scenesOf(chapter(ch)).find((x) => x.id === visit)!, lines = (n: number) => walk(later, { [flag]: n, way: 1 }).map((p) => p.beats.length);
    expect(lines(1)).toEqual(lines(0));
    expect(lines(2)).toEqual(lines(0).map((n) => n + 1));
  });
});

describe('rewards', () => {
  it.each(['ch7', 'ch8'] as const)('%s hands over its Twin in the tie-up, once, one half to each hero', (id) => {
    const p = chapter(id), pair = p.twins![0]!, tie = scenesOf(p).find((s) => s.id === `${id}-tieup`)!;
    const gifts = packs.flatMap((x) => scenesOf(x)).flatMap((s) => beatsOf(s).flatMap((b) => (b.k === 'give' && b.bundle.items ? [[s.id, b.bundle.items] as const] : [])));
    const mine = gifts.filter(([sid]) => sid.startsWith(id));
    expect(mine.map(([sid]) => sid)).toEqual([tie.id]);
    const items = mine[0]![1], snarl = p.encounters.find((e) => e.snarl)!;
    expect(items.map((i) => i.baseId)).toEqual(pair.halves);
    for (const i of items) {
      const base = p.items!.find((x) => x.id === i.baseId)!;
      expect([i.twinKey, i.ilvl, i.rarity, i.plus]).toEqual([`twin.${id}`, snarl.level, 1, 0]);
      // The same stat line as a roll of the engine's would have.
      expect(i.stat).toEqual({ id: base.stat, value: index.tuning.rarityBase[1] + Math.floor(i.ilvl / index.tuning.ilvlDiv) });
    }
    // After the pull, so that it is part of the festival. Every way through the tie-up meets it.
    const kinds = beatsOf(tie).map((b) => b.k);
    expect(kinds.filter((k) => ['pull', 'name', 'give'].includes(k))).toEqual(['pull', 'name', 'give']);
    for (const way of [1, 2]) for (const x of walk(tie, { way })) expect(x.beats.filter((b) => b.k === 'give')).toHaveLength(1);
  });
  it('never name a currency', () => {
    for (const p of packs) for (const { path, text } of strings({ q: p.quests, l: p.lootTables, r: p.recipes, s: p.scenes, i: p.items }))
      expect(/\b(shells|pearls)\b/i.test(text), `${path}: ${text}`).toBe(false);
  });
  it('tag late gear, and keep the rest out of the tables', () => {
    for (const p of packs) for (const i of p.items!) {
      const kind = i.twin ? 'twin' : i.storied ? 'storied' : i.tags?.includes('ch8-found') ? 'found' : 'late';
      expect([i.id, i.tags ?? []]).toEqual([i.id, kind === 'late' ? ['deeps'] : kind === 'found' ? ['ch8-found'] : []]);
      expect(i.minIlvl, i.id).toBe({ ch7: 18, ch8: 20, ch9: 22 }[p.id]);
      if (kind === 'twin' || kind === 'found') expect(i.keep, i.id).toBe(true);
    }
  });
  it.runIf(ids.includes('ch8'))('hand each Calling its own found thing, whoever is there', () => {
    const callings: CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
    const things = chapter('ch8').items!.filter((i) => i.tags?.includes('ch8-found'));
    expect(things.map((i) => i.callings)).toEqual(callings.map((c) => [c]));
    for (let n = 0; n < 2000; n++) {
      const pair = [callings[n % 6]!, callings[Math.floor(n / 6) % 6]!] as const;
      const heroes = gateParty(index, 20 + (n % 3), ...pair).heroes.map((h) => h.build);
      const { drops } = rollLoot({ tableId: 'ch8-loot-found', level: 21, heroes, pity: {}, seed: `found|${n}`, key: 'loot' }, index);
      // Both heroes get theirs in the one roll, whoever was present for it (R7).
      const got = heroes.map((h) => drops[h.memberId]!.map((d) => (d.k === 'item' ? [d.item.baseId, d.item.rarity >= 1] : [d.k, false])));
      expect(got).toEqual(pair.map((c) => [[things.find((i) => i.callings![0] === c)!.id, true]]));
    }
  });
});

describe.runIf(ids.includes('ch9'))('after the finale', () => {
  const far = () => chapter('ch9').conditions!;
  it('names the twelve conditions, and each says exactly what its data does', () => {
    expect(far().filter((c) => !isFoul(c)).map((c) => c.id)).toEqual([...DEEPS.farFair]);
    expect(far().filter(isFoul).map((c) => c.id)).toEqual([...DEEPS.farFoul]);
    const word: Record<string, string> = { gusts: 'Gusts', drizzle: 'Drizzle', chill: 'Chill', downpour: 'Downpour' };
    for (const c of far()) {
      const marks = Object.values(c.perks?.markTurns ?? {}), p = c.perks ?? {};
      expect([0, 6]).toContain(marks.length);
      // `startCoverPct` is the one number said in words: "a little cover".
      const data = [p.startFocus, marks[0], p.cashBonusPct, p.steadyPct, p.firstHitPct, c.foePct?.power, c.foePct?.tangle].filter((n) => n !== undefined).map(Math.abs);
      expect([c.id, (c.desc.match(/\d+/g) ?? []).map(Number)]).toEqual([c.id, data]);
      expect(/a little cover/.test(c.desc), c.id).toBe(p.startCoverPct !== undefined);
      if (c.weather) expect(c.desc.startsWith(word[c.weather]!), c.id).toBe(true);
      expect(/ less/.test(c.desc), c.id).toBe((c.foePct?.power ?? 0) < 0);
    }
  });
  it('opens four Storied recipes that take the same from each partner', () => {
    const made = chapter('ch9').recipes!;
    expect(made.map((r) => r.resultBaseId)).toEqual([...DEEPS.storied]);
    for (const r of made) expect([r.id, r.kind, r.resultRarity, r.cost, r.station, r.stationLevel, r.requires, Object.keys(r.each!).length])
      .toEqual([r.id, 'craft', 3, undefined, 'workbench', 5, { flag: 'sys-tied-ch9' }, 3]);
  });
  it('never offers a Turn, a tie-up, a Snarl or the found things on a Far Line', () => {
    for (const p of packs) {
      const { campId, ...pools } = p.region.rules.far!;
      expect(campId).toBe(`${p.id}-camp`);
      expect(pools.scene!.map((id) => index.scene(id).kind)).toEqual(pools.scene!.map(() => 'node'));
      for (const id of [...pools.untangle!, ...pools.knotty!]) expect([id, index.encounter(id).snarl, index.encounter(id).lootTableId === 'ch8-loot-found']).toEqual([id, undefined, false]);
    }
  });
  it('draws the things that used to be stand-ins as what they are', () => {
    const artOf = (id: string) => [...packs.flatMap((p) => p.items ?? []), ...packs.flatMap((p) => p.looseEnds ?? [])].find((x) => x.id === id)?.art;
    const now = { 'ch7-it-mitts': 'gear-mittens-ink', 'ch7-it-knob-n': 'gear-doorknob-brass', 'ch8-it-diving-boots': 'gear-boots-ink', 'ch8-it-umbrella': 'gear-umbrella-faded',
      'ch8-it-found-whistle': 'gear-whistle-plain', 'ch8-it-found-rope': 'gear-rope-end-faded', 'ch9-it-second-cup': 'gear-cup-copper', 'ch8-le-unclaimed-trunk': 'le-left-behinds-trunk' };
    expect(Object.fromEntries(Object.keys(now).map((id) => [id, artOf(id)]))).toEqual(now);
  });
  it('has the ids that features look up', () => {
    for (const id of [...Object.values(DEEPS.farLoot)]) expect(index.lootTable(id).id).toBe(id);
    for (const id of [...Object.values(DEEPS.unsaid), ...Object.values(DEEPS.finale)]) expect(index.scene(id).id).toBe(id);
    expect(packs.map((p) => [p.chapter.unsaid?.later, p.chapter.finale?.latePaw]))
      .toEqual([[undefined, undefined], [DEEPS.unsaid.later, undefined], [undefined, DEEPS.finale.tieup]]);
    expect(packs.flatMap((p) => p.twins!.map((t) => t.id))).toEqual([...DEEPS.twins]);
    expect(packs.map((p) => p.region.id)).toEqual(Object.values(DEEPS.regions));
  });
});

describe('pulls', () => {
  it('resolve by id, whether or not a Snarl holds them', () => {
    for (const [ch, id] of Object.entries(DEEPS.pulls)) if (ids.includes(ch)) {
      expect(index.pull(id)?.beats).toBe(3);
      const tie = scenesOf(chapter(ch)).find((s) => s.id === `${ch}-tieup`)!;
      expect(beatsOf(tie).filter((b) => b.k === 'pull').map((b) => b.pullId)).toEqual([id]);
    }
  });
  it('ask each end only what the other end can tell it', () => {
    for (const p of packs) for (const pull of p.pulls!) for (const s of pull.steps!) for (const z of s.puzzles ?? []) {
      expect(z.clueTo).not.toBe(z.askedOf);
      expect(Object.keys(z.wrong).sort()).toEqual(z.options.map((o) => o.id).filter((o) => o !== z.right).sort());
    }
  });
});

describe.runIf(ids.length === 3)('the two-phone scenario', () => {
  it('starts each step at a stop that exists, with flags the story can have set', () => {
    expect(DEEPS_SCENARIO.map((s) => s.step).join('')).toBe('abcdef');
    for (const s of DEEPS_SCENARIO) {
      const plan = chapter(s.chapterId).chapter.expeditions[s.expedition]!, pin = plan.pins.find((p) => p.row === s.row)!;
      expect([s.step, plan.level]).toEqual([s.step, s.level]);
      expect([[pin.kind, pin.defId], [pin.then?.kind, pin.then?.defId]], s.step).toContainEqual([s.kind, s.defId]);
      for (const [ch, flags] of Object.entries(s.flags)) for (const [flag, n] of Object.entries(flags)) expect(FLAGS[`${ch}:${flag}`]?.values, `${s.step} ${ch}:${flag}`).toContain(n);
    }
  });
});
