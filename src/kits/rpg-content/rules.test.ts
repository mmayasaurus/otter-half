import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Beat, ChapterPack, Effect } from '@/kits/rpg-engine';
import core from './core';
import type { FullCorePack } from './extras';
import fixture from './fixture';
import { collectArtRefs, collectIds, testingLeaks, validateAll, type LintAllow } from './testing';
import { readRecord } from './testing/files';

const allow = readRecord<LintAllow>('lint-allow.json')!;
type Loose = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- the point here is to break typed data
interface Copy { core: FullCorePack; fx: ChapterPack; c: Loose; f: Loose }
const run = (change: (x: Copy) => void, more: Partial<Parameters<typeof validateAll>[0]> = {}): string[] => {
  const x = { core: structuredClone(core), fx: structuredClone(fixture) } as Copy;
  x.c = x.core as unknown as Loose;
  x.f = x.fx as unknown as Loose;
  change(x);
  return validateAll({ core: x.core, chapters: [x.fx], allow, ...more }).map((i) => i.rule);
};
const at = <T extends { id: string }>(list: readonly T[] | undefined, id: string): T & Loose => list!.find((d) => d.id === id)!;
const hit = (effects: readonly Effect[]) => effects.find((e) => e.op === 'hit')!;
const line = (text: string): Beat => ({ k: 'line', who: 'narrator', text });
/** Swaps the first line of the fixture's first scene for another one. */
const say = (text: string) => (x: Copy) => { x.fx.scenes![0]!.sections[0]!.beats[0] = line(text); };
const section = (x: Copy, scene: string, id: string) => at(at(x.fx.scenes, scene).sections, id);

/** One broken copy per rule: every rule must be able to fail. */
const BREAKS: [rule: string, change: (x: Copy) => void][] = [
  ['shape.type', (x) => { x.c.skills[0].cost = 'two'; }],
  ['shape.unknown-key', (x) => { x.c.skills[0].flavor = 'salt'; }],
  ['shape.missing', (x) => { delete x.c.skills[0].speed; }],
  ['id.grammar', (x) => { x.f.oddJobs[0].id = 'fx0-Job--Goose'; }],
  ['id.duplicate', (x) => { x.f.oddJobs[1].id = x.f.oddJobs[0].id; }],
  ['id.reserved', (x) => { x.f.oddJobs[0].id = 'partner'; }],
  ['id.pack-prefix', (x) => { x.f.oddJobs[0].id = 'job-goose'; }],
  ['id.core-ids', (x) => { x.core.marks.reverse(); }],
  ['ref.missing', (x) => { at(x.fx.encounters, 'fx0-two-threads').foes = ['le-nobody']; }],
  ['ref.deprecated', (x) => { at(x.core.looseEnds, 'le-stray-thread').deprecated = true; }],
  ['skill.schedule', (x) => { x.core.skills.find((s) => s.unlock === 11)!.unlock = 9; }],
  ['skill.matrix', (x) => { at(x.core.skills, 'bw-slosh').effects.push({ op: 'mark', mark: 'lit', turns: 2 }); }],
  ['skill.level-one-link', (x) => { for (const s of x.core.skills) if (s.unlock === 1 && s.calling === 'breakwater') s.effects = [{ op: 'hit', power: 90 }]; }],
  ['skill.budget', (x) => { const e = hit(at(x.core.skills, 'bw-slosh').effects); if (e.op === 'hit') e.power = 250; }],
  ['skill.orphan', (x) => { at(x.core.skills, 'bw-slosh').unlock = 13; }],
  ['skill.priority', (x) => { x.core.callings[0]!.loadoutPriority.pop(); }],
  ['matrix.overview', (x) => { x.core.callings[0]!.applies = ['soaked', 'lit']; }],
  ['splice.names', (x) => { x.core.spliceHalves[0]!.nameFragment = 'Seawallwall'; }],
  ['status.unused', (x) => { x.core.statuses.push({ ...at(x.core.statuses, 'sipping'), id: 'spare' }); }],
  ['status.bounds', (x) => { at(x.core.statuses, 'sipping').mods = { powerPct: -95 }; }],
  ['ai.shape', (x) => { x.core.looseEnds[0]!.ai.push(structuredClone(x.core.looseEnds[0]!.ai[0]!)); }],
  ['family.complete', (x) => { x.core.looseEnds[0]!.tier = 2; }],
  ['loot.weights', (x) => { x.core.lootTables[0]!.entries[0]!.weight = 0; }],
  ['loot.cycle', (x) => { x.fx.lootTables![0]!.entries.push({ weight: 1, drop: { k: 'table', id: 'fx0-loot-crate' } }); }],
  ['loot.empty', (x) => { x.fx.lootTables![0]!.entries = [{ weight: 1, drop: { k: 'nothing' } }]; }],
  ['loot.currency', (x) => { x.fx.quests![0]!.give.mats = { shells: 5 }; }],
  ['loot.keep', (x) => { at(x.core.lootTables, 'loot-ravels-low').entries = [{ weight: 1, drop: { k: 'item' } }]; }],
  ['item.slots', (x) => { x.core.items[0]!.slot = 'charm'; }],
  ['item.traits', (x) => { x.core.items[0]!.traits = []; }],
  ['item.twin', (x) => { x.core.twins[0]!.halves.reverse(); }],
  ['recipe.cost', (x) => { x.core.recipes[0]!.cost = { 'spare-line': 0 }; }],
  ['recipe.two-key', (x) => { const r = x.core.recipes.find((y) => y.toPlus === 4)!; r.cost = r.each; delete r.each; }],
  ['knack.pool', (x) => { x.core.knacks[0]!.tag = 'open'; }],
  ['orders.default', (x) => { x.core.callings[0]!.defaultOrders[0]!.orders.rules[0]!.when = { k: 'selfPoiseBelow', pct: 37 }; }],
  ['encounter.band', (x) => { x.fx.encounters[0]!.band = { settledPct: [90, 80], rounds: [3, 5] }; }],
  ['encounter.foes', (x) => { x.fx.encounters[0]!.foes = []; }],
  ['encounter.tier-level', (x) => { at(x.fx.encounters, 'fx0-two-threads').foes = ['le-granny-knot']; }],
  ['snarl.phases', (x) => { x.fx.snarls![0]!.phases.reverse(); }],
  ['scene.start', (x) => { x.fx.scenes![0]!.sections = []; }],
  ['scene.reach', (x) => { x.fx.scenes![0]!.sections.push({ id: 'attic', beats: [line('Nobody comes up here.')] }); }],
  ['scene.dead-end', (x) => { section(x, 'fx0-fork', 'paid').beats[1] = { k: 'goto', to: 'nowhere' }; }],
  ['scene.gated-off', (x) => {
    const b = section(x, 'fx0-fork', 'start').beats.at(-1)!;
    if (b.k === 'choice') for (const o of b.options) o.needs = { trait: 'wits', atLeast: 2 };
  }],
  ['scene.crossroads', (x) => { const b = section(x, 'fx0-vote', 'start').beats.at(-1)!; if (b.k === 'crossroads') b.options.pop(); }],
  ['scene.check', (x) => { delete (section(x, 'fx0-vote', 'cross').beats[0] as Loose).mixed; }],
  ['flag.unwritten', (x) => { x.fx.tending![0]!.requires = [{ flag: 'never-written', op: 'set' }]; }],
  ['flag.unread', (x) => { x.fx.quests![0]!.give.flags = { 'toll-settled': 1, unseen: 1 }; }],
  ['quest.acyclic', (x) => {
    const q = x.fx.quests![0]!;
    const make = (id: string, wants: string, gives: string) => ({ ...structuredClone(q), id, requires: [{ flag: wants, op: 'set' as const }], give: { flags: { [gives]: 1 } } });
    x.fx.quests!.push(make('fx0-q-egg', 'hen', 'egg'), make('fx0-q-hen', 'egg', 'hen'));
  }],
  ['quest.completable', (x) => { x.fx.quests![0]!.requires = [{ flag: 'never-written', op: 'set' }]; }],
  ['chapter.shape', (x) => { x.fx.chapter.expeditions[0]!.pins[0]!.defId = 'fx0-nothing'; }],
  ['text.length', (x) => { x.core.skills[0]!.name = 'A Very Long Name for a Small Move'; }],
  ['text.placeholder', say('{who} waves.')],
  ['text.form', say('A gray  goose.')],
  ['tone.harm', say('The goose will attack.')],
  ['tone.retired', say('It holds with a holdfast.')],
  ['tone.pressure', say('You must hurry.')],
  ['tone.role', say('A guest arrives.')],
  ['tone.partner-terms', say('Ask your spouse.')],
  ['tone.pronoun', say('She waves back.')],
  ['tone.assume', (x) => { x.fx.prompts![0]!.text = 'What would you change about our house?'; }],
  ['tone.names', say('It looks like Hyrule.')],
  ['text.form', say('It is *a* coil.')],
  ['banter.fallback', (x) => { x.core.banter[0]!.exchanges = x.core.banter[0]!.exchanges.filter((e) => e.a || e.b); }],
  ['banter.fallback', (x) => { x.fx.banter = [{ ...structuredClone(x.core.banter[0]!), id: 'fx0-banter', exchanges: x.core.banter[0]!.exchanges.filter((e) => e.a || e.b) }]; }],
  ['shape.type', (x) => { x.fx.scenes![0]!.est = 4; }],
];

/** Every place a pack can put words, each with a line nobody may ship. */
const BAD = 'The goose will attack.';
const PLACES: [where: string, change: (x: Copy) => void][] = [
  ['fx0.chapter.festival.toast', (x) => { x.f.chapter.festival = { toast: BAD }; }],
  ['fx0.chapter.festival.stalls.1.sign', (x) => { x.f.chapter.festival = { stalls: [{ sign: 'Pie' }, { sign: BAD }] }; }],
  ['fx0.snarls.fx0-the-muddle.pull.endCards.0', (x) => { x.f.snarls[0].pull.endCards = [BAD, 'The rope is dry.']; }],
  ['fx0.camps.fx0-camp.extras.sign', (x) => { x.f.camps[0].extras = { sign: BAD }; }],
  ['fx0.extras.looks.fx0-the-muddle', (x) => { x.f.extras = { looks: { 'fx0-the-muddle': BAD } }; }],
  ['fx0.extras.cards.fx0-the-muddle.0', (x) => { x.f.extras = { cards: { 'fx0-the-muddle': [BAD] } }; }],
  ['fx0.chapter.beats.0', (x) => { x.f.chapter.beats = [BAD]; }],
  ['fx0.chapter.tending', (x) => { x.f.chapter.tending = BAD; }],
  ['fx0.scenes.fx0-hello.extras.note', (x) => { x.f.scenes[0].extras = { note: BAD }; }],
  ['fx0.lines.odd-remark', (x) => { x.f.lines = { ...x.f.lines, 'odd-remark': BAD }; }],
  ...['look', 'settle', 'codex', 'card'].map((k): [string, (x: Copy) => void] => [`fx0.lines.${k}-by-hand`, (x) => { x.f.lines = { ...x.f.lines, [`${k}-by-hand`]: BAD }; }]),
];

describe('every rule can fail', () => {
  const untouched = run(() => {});
  it.each(BREAKS)('%s', (rule, change) => {
    expect(untouched).toEqual([]);
    expect(run(change)).toContain(rule);
  });

  it.each(PLACES)('reads the words at %s', (where, change) => {
    const x = { core, fx: structuredClone(fixture) } as Copy;
    x.f = x.fx as unknown as Loose;
    change(x);
    expect(validateAll({ core, chapters: [x.fx], allow }).filter((i) => i.rule === 'tone.harm').map((i) => i.path)).toEqual([where]);
  });
  it('reads a line copied from extras once, and again when the copy was changed', () => {
    const fx = structuredClone(fixture);
    const [key] = Object.entries(fx.lines!).find(([k]) => k.startsWith('look-'))!;
    fx.lines![key] = BAD;
    expect(validateAll({ core, chapters: [fx], allow }).map((i) => [i.rule, i.path])).toEqual([['tone.harm', `fx0.lines.${key}`]]);
  });

  it('id.removed and id.unlocked', () => {
    const ids = collectIds(core, [fixture]);
    expect(run(() => {}, { lock: { v: 1, ids } })).toEqual([]);
    expect(run(() => {}, { lock: { v: 1, ids: { ...ids, oddJob: [...ids.oddJob!, 'job-long-gone'] } } })).toEqual(['id.removed']);
    expect(run(() => {}, { lock: { v: 1, ids: { ...ids, oddJob: ids.oddJob!.slice(1) } } })).toEqual(['id.unlocked']);
  });

  it('bundle.size', () => {
    let n = 1;
    const noise = () => Array.from({ length: 26 }, () => String.fromCharCode(97 + ((n = (n * 48271) % 2147483647) % 26))).join('');
    expect(run((x) => { for (let i = 0; i < 2500; i++) x.core.lines[`noise-${i}`] = noise(); })).toContain('bundle.size');
  });

  it('bundle.testing-leak', () => {
    const source = "import { validateAll } from '@/kits/rpg-content/testing';";
    expect(testingLeaks({ 'features/x/App.tsx': source, 'features/x/a.test.ts': source, 'features/x/b.ts': "import '@/kits/rpg-content';" }).map((i) => i.path)).toEqual(['features/x/App.tsx']);
    for (const from of ['../rpg-content/testing', '../../kits/rpg-content/testing.ts', '@/kits/rpg-content/testing/gates', '/src/kits/rpg-content/testing/words.ts'])
      for (const s of [`import { x } from '${from}';`, `const x = await import("${from}");`]) expect(testingLeaks({ 'games/x/index.ts': s }), s).toHaveLength(1);
    expect(testingLeaks({ 'a.ts': "import '@/kits/rpg-content/testing-notes';", 'kits/rpg-content/testing/gates.ts': source })).toEqual([]);
  });
});

describe('art', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('fails a missing picture, and only prints a planned one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ids = [...new Set(collectArtRefs(core, [fixture]).map((a) => a.id))];
    const some = ids.find((id) => id.startsWith('le-'))!;
    expect(run(() => {}, { artIds: ids })).toEqual([]);
    expect(run(() => {}, { artIds: ids.filter((i) => i !== some) })).toContain('art.missing');
    expect(run(() => {}, { artIds: ids.filter((i) => i !== some), plannedArtIds: [some] })).toEqual([]);
    expect(warn.mock.calls.flat().join(' ')).toContain(some);
  });
  it('wants words for every picture that has none of its own', () => {
    const quiet = (change: (x: Copy) => void) => run(change);
    expect(quiet((x) => { delete x.core.lines['look-le-kink']; })).toEqual(['art.unused']);
    expect(quiet((x) => { delete x.f.lines['look-fx0-the-muddle']; })).toEqual(['art.unused']);
    expect(quiet((x) => { x.core.items[0]!.art = 'gear-teacup-kelp'; })).toEqual(['art.unused']);
  });
  it('wants an icon for every buff', () => {
    const ids = collectArtRefs(core, [fixture]).map((a) => a.id);
    expect(run((x) => { delete x.core.buffs[0]!.icon; }, { artIds: ids })).toContain('art.unused');
  });
});

describe('the allow file', () => {
  it('lets a judgement call through, but only with a reason', () => {
    expect(run(() => {}, { allow: undefined }).sort()).toEqual(allow.allow.filter((a) => !a.path.startsWith('core.')).map((a) => a.rule).sort());
    const blank = { v: 1 as const, allow: allow.allow.map((a) => ({ ...a, why: ' ' })) };
    expect(run(() => {}, { allow: blank })).toEqual(expect.arrayContaining(['encounter.tier-level', 'allow.stale']));
  });
  it('reports an entry that matches nothing', () => {
    expect(run(() => {}, { allow: { v: 1, allow: [...allow.allow, { path: 'core.x', rule: 'tone.role', why: 'gone' }] } })).toEqual(['allow.stale']);
  });
  it('never excuses a plain error', () => {
    const x = { v: 1 as const, allow: [...allow.allow, { path: 'fx0.scenes.fx0-hello.sections.start.beats.0.text', rule: 'tone.harm', why: 'please' }] };
    expect(run(say('The goose will attack.'), { allow: x })).toContain('tone.harm');
  });
});

describe('packs', () => {
  it('takes the documented extras as plain JSON and nothing else', () => {
    expect(run((x) => { x.f.chapter.festival = { stalls: ['pie', 'rope'] }; })).toEqual([]);
    expect(run((x) => { x.f.chapter.festival = { open: () => true }; })).toContain('shape.type');
    expect(run((x) => { x.f.chapter.carnival = 1; })).toContain('shape.unknown-key');
  });
  it('lets a chapter name the scene of its two pages and its late paw, and checks both', () => {
    expect(run((x) => { x.fx.chapter.unsaid = { later: 'fx0-hello' }; x.fx.chapter.finale = { latePaw: 'fx0-vote' }; })).toEqual([]);
    expect(run((x) => { x.fx.chapter.unsaid = { later: 'fx0-nowhere' }; })).toEqual(['ref.missing']);
    expect(run((x) => { x.fx.chapter.finale = { latePaw: 'fx0-nowhere' }; })).toEqual(['ref.missing']);
  });
  it('may read a flag of a chapter that is not loaded', () => {
    expect(run((x) => { x.fx.tending![0]!.requires!.push({ flag: 'ch3:letter', op: 'set' }); })).toEqual([]);
    expect(run((x) => { x.fx.tending![0]!.requires = [{ flag: 'zz9:letter', op: 'set' }]; })).toContain('ref.missing');
  });
  it('lets a lodger be a bunk option or somebody from the cast', () => {
    const lodger = (id: string) => (x: Copy) => { x.fx.camps![0]!.vignettes[0]!.withGuest = id; };
    expect(run(lodger('dabble'))).toEqual([]);
    expect(run(lodger('odd-parcel'))).toEqual(['ref.missing']);
    const bunk = { id: 'fx0-bunk', title: 'Who Stays', options: ['odd-parcel', 'a-gull'].map((id) => ({ id, label: 'Somebody', blurb: 'Has a bag packed.' })) };
    expect(run((x) => { lodger('odd-parcel')(x); x.fx.pickLists = [bunk]; })).toEqual([]);
  });
  it('takes a scene of four minutes and a whole sentence as a puzzle answer', () => {
    expect(run((x) => {
      x.fx.scenes![0]!.est = 240;
      const options = [{ id: 'moss', label: 'I would moss the whole arch for your scoop.' }, { id: 'marsh', label: 'I would cross the whole marsh for your soup.' }];
      x.fx.snarls![0]!.pull.steps![0]!.puzzles = [{ clueTo: 0, clue: 'It was about soup.', askedOf: 1, prompt: 'What was it?', options, right: 'marsh', wrong: { moss: 'Close, and very odd.' } }];
    })).toEqual([]);
  });
  it('knows the system flags', () => {
    expect(run((x) => { x.fx.tending![0]!.requires = [{ flag: 'tied', op: 'set' }, { flag: 'sys-calling-rigger', op: 'set' }]; })).toEqual([]);
    expect(run((x) => { x.fx.tending![0]!.requires = [{ flag: 'sys-calling-baker', op: 'set' }]; })).toContain('ref.missing');
  });
});
