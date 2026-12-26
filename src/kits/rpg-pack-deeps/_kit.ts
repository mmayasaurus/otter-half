// Every shape this pack authors is built here, so a field renamed upstream is fixed in one file. Pure; no rules, no state.
import type {
  Beat, Bundle, Cond, ConditionDef, EncounterDef, ExpeditionPlan, FlagCond, Id, ItemBaseDef, LooseEndDef, LootTableDef, OddJobDef, Option, Order, PinDef, Pools, PullDef,
  SceneDef, SnarlDef, TargetRule, TraderDef, TraitId,
} from '@/kits/rpg-engine';

// ---- conditions on flags -------------------------------------------------------------------------------------------
export const is = (flag: Id, n: number): FlagCond[] => [{ flag, op: 'eq', n }];
export const set = (flag: Id): FlagCond[] => [{ flag, op: 'set' }];
export const unset = (flag: Id): FlagCond[] => [{ flag, op: 'unset' }];

// ---- beats -----------------------------------------------------------------------------------------------------------
const when = (cond?: FlagCond[]): { if?: FlagCond[] } => (cond ? { if: cond } : {});
export const line = (who: Id, text: string, cond?: FlagCond[]): Beat => ({ k: 'line', who, text, ...when(cond) });
/** `const rowan = by('ch7-rowan')`, then `rowan('…')` is a line of theirs. */
export const by = (who: Id) => (text: string, cond?: FlagCond[]): Beat => line(who, text, cond);
export const say = by('narrator');
export const goto = (to: Id, cond?: FlagCond[]): Beat => ({ k: 'goto', to, ...when(cond) });
export const give = (bundle: Bundle, cond?: FlagCond[]): Beat => ({ k: 'give', bundle, ...when(cond) });
export const mats = (id: Id, n: number): Beat => give({ mats: { [id]: n } });
/** Remember something for a later scene. */
export const note = (flag: Id, n = 1, cond?: FlagCond[]): Beat => give({ flags: { [flag]: n } }, cond);
/** A job in two halves keeps one flag: 1 when the first half is done, 2 when both are. If both partners are about, the scene goes straight on
 *  into the second half, because one run then counts for both of them. Alone, it stops here and the other half keeps. */
export const halfway = (flag: Id, second: Id): Beat[] => [note(flag, 1, unset('sys-both-here')), goto(second, set('sys-both-here'))];
export const banter = (setId: Id): Beat => ({ k: 'banter', setId });
export const spotlight = (trait: TraitId, atLeast: number, text: string): Beat => ({ k: 'spotlight', trait, atLeast, text });
export const pull = (pullId: Id): Beat => ({ k: 'pull', id: 'pull', pullId });
export const unsaid = (): Beat => ({ k: 'unsaid', id: 'pages' });
export const toast = (): Beat => ({ k: 'toast', id: 'toast' });
export const star = (): Beat => ({ k: 'name', id: 'star', what: 'star' });

export interface OptMore { set?: [flag: Id, n: number][]; way?: 'a' | 'b'; needs?: Option['needs'] }
/** One option. It leads to the section named like its id unless `to` says otherwise. */
export function opt(id: Id, label: string, to: Id = id, more: OptMore = {}): Option {
  const { set: flags, ...rest } = more;
  return { id, label, to, ...rest, ...(flags ? { set: flags.map(([flag, n]) => ({ flag, n })) } : {}) };
}
/** Two partners take turns at these; `either` is for a scene that belongs to one of them. */
export const choice = (id: Id, options: Option[], lead: 'alternate' | 'either' = 'alternate'): Beat => ({ k: 'choice', id, lead, options });
/** A check that leads to the sections `setback`, `mixed`, `clean` and, when it has one, `flourish`. */
export const check = (id: Id, trait: TraitId, difficulty: 0 | 1 | 2 | 3 = 2, more: { flourish?: true; sealed?: true } = {}): Beat => ({
  k: 'check', id, trait, difficulty, setback: 'setback', mixed: 'mixed', clean: 'clean',
  ...(more.flourish ? { flourish: 'flourish' } : {}), ...(more.sealed ? { sealed: true } : {}),
});

/** A Trait option of a Crossroads: its label, and the line it plays before it joins its way. */
export type TraitWay = [trait: TraitId, label: string, preface: Beat];
/** The standard Crossroads: two plain ways and one Trait way into each. The sections `a` and `b` are the scene's own. */
export function cross(id: Id, flag: Id, a: [label: string, trait: TraitWay], b: [label: string, trait: TraitWay]): { beat: Beat; sections: Section[] } {
  const plain = (way: 'a' | 'b', label: string) => opt(way, label, way, { way, set: [[flag, way === 'a' ? 1 : 2]] });
  const gated = (way: 'a' | 'b', [trait, label]: TraitWay) =>
    opt(trait, label, `pre-${trait}`, { way, needs: { trait, atLeast: 2 }, set: [[flag, way === 'a' ? 1 : 2]] });
  return {
    beat: { k: 'crossroads', id, together: true, options: [plain('a', a[0]), plain('b', b[0]), gated('a', a[1]), gated('b', b[1])] },
    sections: [at(`pre-${a[1][0]}`, a[1][2], goto('a')), at(`pre-${b[1][0]}`, b[1][2], goto('b'))],
  };
}

// ---- scenes ------------------------------------------------------------------------------------------------------------
export type Section = SceneDef['sections'][number];
/** A named part of a scene. A plain string is a line of the narrator's. */
export const at = (id: Id, ...beats: (Beat | string)[]): Section => ({ id, beats: beats.map((b) => (typeof b === 'string' ? say(b) : b)) });

export type SceneMeta = Omit<SceneDef, 'id' | 'title' | 'sections' | 'regionId' | 'kind'>;
/** `scene('winterline', 'pool')` gives the constructor for one region and one kind of scene. The first section starts. */
export const scene = (regionId: Id, kind: string) => (id: Id, title: string, meta: SceneMeta, ...sections: Section[]): SceneDef =>
  ({ id, title, regionId, kind, ...meta, sections });

// ---- untanglings ---------------------------------------------------------------------------------------------------------
export const BANDS = {
  untangle: { settledPct: [90, 100], rounds: [3, 5] },
  knotty: { settledPct: [80, 100], rounds: [6, 8] },
  snarl: { settledPct: [65, 100], rounds: [9, 12] },
} satisfies Record<string, EncounterDef['band']>;
export const enc = (id: Id, level: number, foes: Id[], kind: keyof typeof BANDS = 'untangle', more: Partial<EncounterDef> = {}): EncounterDef =>
  ({ id, level, foes, band: structuredClone(BANDS[kind]), ...more });

export const ALWAYS: Cond = { k: 'always' };
/** Under this much of its own Tangle. */
export const under = (pct: number): Cond => ({ k: 'selfPoiseBelow', pct });
/** It has saved this much Focus, and spends it on the move. Loose Ends gain 1 a round, so 2 means every other round. */
export const saved = (n: number): Cond => ({ k: 'focusAtLeast', n });
export const rule = (cond: Cond, use: Id, target: TargetRule): Order => ({ when: cond, use, target });

/** One Loose End with everything the rule card, the codex and the settling need. */
export interface LooseEndRow {
  id: Id; name: string; family: Id; behavior: LooseEndDef['behaviors'][number]; tier: 3 | 4; archetype: LooseEndDef['archetype']; becomes: Id; art?: Id;
  rules: [when: Cond, use: Id, target: TargetRule, card: string][]; look: string; settle: string; codex: string; params?: LooseEndDef['params'];
}
export const looseEnd = (r: LooseEndRow): LooseEndDef => ({
  id: r.id, name: r.name, family: r.family, tier: r.tier, archetype: r.archetype, behaviors: [r.behavior],
  ai: r.rules.map(([cond, use, target]) => rule(cond, use, target)), becomes: r.becomes, lootTableId: `loot-${r.family}-high`,
  art: r.art ?? `le-${r.family}`, ...(r.params ? { params: r.params } : {}),
});
const each = <T>(rows: LooseEndRow[], f: (r: LooseEndRow) => T): Record<Id, T> => Object.fromEntries(rows.map((r) => [r.id, f(r)]));
export const wordsOf = (rows: LooseEndRow[], more: { looks: Record<Id, string>; settleLines: Record<Id, string>; codexLines: Record<Id, string> }) => ({
  cards: each(rows, (r) => r.rules.map((x) => x[3])),
  looks: { ...each(rows, (r) => r.look), ...more.looks },
  settleLines: { ...each(rows, (r) => r.settle), ...more.settleLines },
  codexLines: { ...each(rows, (r) => r.codex), ...more.codexLines },
});

/** The words for a picture that is not simply its shape, next to the words of the Loose Ends. */
export const withLooks = <T extends { looks: Record<Id, string> }>(words: T, looks: Record<Id, string>): T => ({ ...words, looks: { ...words.looks, ...looks } });

/** A Snarl whose Knots take any mark. The lines `chN-p1` to `-p3`, `-stagger` and `-settled` belong to it. */
export const snarl = (chapterId: Id, def: Omit<SnarlDef, 'chapterId' | 'phases' | 'staggerLineId' | 'settleLineId'>,
  phases: Omit<SnarlDef['phases'][number], 'sayLineId'>[]): SnarlDef => ({
  ...def, chapterId, staggerLineId: `${chapterId}-stagger`, settleLineId: `${chapterId}-settled`,
  phases: phases.map((p, i) => ({ ...p, sayLineId: `${chapterId}-p${i + 1}` })),
});

// ---- pulls ------------------------------------------------------------------------------------------------------------------
type Puzzle = NonNullable<NonNullable<PullDef['steps']>[number]['puzzles']>[number];
/** The clue stands at end `clueTo`, the question at the other. The first option is right; `show` is the order they are listed in. */
export function puzzle(clueTo: 0 | 1, clue: string, prompt: string, options: [string, string, string], show: [number, number, number], wrong: string): Puzzle {
  const all = options.map((label, i) => ({ id: ['x', 'y', 'z'][i]!, label }));
  return { clueTo, clue, askedOf: clueTo ? 0 : 1, prompt, options: show.map((i) => all[i]!), right: 'x', wrong: { y: wrong, z: wrong } };
}

// ---- loot --------------------------------------------------------------------------------------------------------------------
type Entry = LootTableDef['entries'][number];
export const mat = (weight: number, id: Id, min: number, max = min): Entry => ({ weight, drop: { k: 'material', id, min, max } });
/** Anything with the pack's own tag. */
export const deeps = (weight: number): Entry => ({ weight, drop: { k: 'item', tag: 'deeps' } });
export const twinDrop = (weight: number): Entry => ({ weight, drop: { k: 'table', id: 'loot-twin' } });
export const table = (id: Id, rolls: number, ...entries: Entry[]): LootTableDef => ({ id, rolls, entries });
export const cacheTable = (ch: Id): LootTableDef =>
  table(`${ch}-loot-cache`, 2, mat(40, 'tumbled-glass', 1, 2), mat(30, 'weathered-plank', 1, 2), deeps(25), mat(5, 'ember-salt', 1));
export const chapterTables = (ch: Id): LootTableDef[] => [
  cacheTable(ch),
  table(`${ch}-loot-knotty`, 1, deeps(55), twinDrop(5), mat(10, 'ember-salt', 1), mat(30, 'weathered-plank', 2)),
  table(`${ch}-loot-snarl`, 2, deeps(70), mat(30, 'ember-salt', 1, 2)),
];

// ---- items -----------------------------------------------------------------------------------------------------------------
type Look = Pick<ItemBaseDef, 'id' | 'name' | 'slot' | 'stat' | 'text'> & { art: Id };
const base = ({ art, ...x }: Look, minIlvl: number): Omit<ItemBaseDef, 'traits'> => ({ ...x, minIlvl, weight: 10, art: `gear-${art}` });
/** Late gear: turns up through the tag `deeps`. */
export const late = (minIlvl: number, traits: [Id, Id], x: Look): ItemBaseDef => ({ ...base(x, minIlvl), tags: ['deeps'], traits: traits.map((t) => `tr-${t}`) });
/** Half of a Twin. Never in a loot table. */
export const half = (minIlvl: number, twinId: Id, side: 'a' | 'b', x: Look): ItemBaseDef => ({ ...base(x, minIlvl), traits: [], keep: true, twin: { id: twinId, half: side } });
/** The parcel of a tie-up: both halves of a Twin, Fine, at the Snarl's level. The shared key makes `rpg-save` deal one to each hero and link them. */
export const twinGift = (ch: Id, ilvl: number, halves: ItemBaseDef[]): Bundle => ({
  items: halves.filter((i) => i.twin).map((i) => ({ baseId: i.id, ilvl, rarity: 1, plus: 0, stat: { id: i.stat, value: 3 + Math.floor(ilvl / 10) }, twinKey: `twin.${ch}` })),
});
/** Made by both partners at the Workbench, and only there. */
export const storied = (trait: Id, x: Look): ItemBaseDef => ({ ...base(x, 22), traits: [], fixedTrait: `tr-${trait}`, storied: true });

/** Barnaby Crank, in this island's shell. */
export const trader = (ch: Id, shell: string, itemId: Id, greetings: [string, string, string, string]): TraderDef => ({
  id: `${ch}-trader`, npcId: 'barnaby-crank', shell, greetings, stock: [
    { baseId: itemId, price: 'large', limit: 1 },
    { materialId: 'tumbled-glass', n: 3, price: 'small', limit: 2 }, { materialId: 'weathered-plank', n: 3, price: 'small', limit: 2 },
  ],
});

// ---- small jobs --------------------------------------------------------------------------------------------------------------
type JobRow = [slug: string, title: string, text: string, goal: OddJobDef['goal'], n: number, pair?: 'pair'];
export const jobs = (ch: Id, minChapter: number, rows: JobRow[]): OddJobDef[] =>
  rows.map(([slug, title, text, goal, n, pair]) => ({ id: `${ch}-job-${slug}`, title, text, goal, n, pair: pair === 'pair', weight: 6, minChapter }));

// ---- expeditions ---------------------------------------------------------------------------------------------------------------
export const poolScenes = (scenes: SceneDef[]): Id[] => scenes.filter((s) => s.kind === 'node').map((s) => s.id);
/** The four expeditions of chapters 7 and 8. `foes` holds 12 untanglings, 4 knotty ones and the Snarl, in that order. */
export function storyPlans(ch: Id, titles: [string, string, string, string], from: number, foes: EncounterDef[], scene: Id[]): ExpeditionPlan[] {
  const u = foes.slice(0, 12).map((e) => e.id), k = foes.slice(12, 16).map((e) => e.id), last = foes[16]!.id;
  const camp: PinDef = { row: 4, kind: 'camp', defId: `${ch}-camp` };
  const start = (slug: string, together?: true): PinDef => ({ row: 0, kind: 'scene', defId: `${ch}-${slug}`, ...(together ? { together } : {}) });
  const end = (i: number): PinDef => ({ row: 8, kind: 'knotty', defId: k[i]! });
  const pools = (a: number, b: number, knotty: number): Pools =>
    ({ untangle: u.slice(a - 1, b), knotty: [k[knotty]!], scene, cache: [`${ch}-loot-cache`], trader: [`${ch}-trader`] });
  const plan = (index: number, level: number, pins: PinDef[], p: Pools): ExpeditionPlan => ({ index, kind: 'story', title: titles[index]!, level, rows: 9, pins, pools: p });
  return [
    plan(0, from, [start('arrive'), camp, end(0)], pools(1, 4, 1)),
    plan(1, from + 1, [start('settle', true), camp, end(1)], pools(3, 7, 3)),
    plan(2, from + 1, [start('third'), camp, { row: 7, kind: 'scene', defId: `${ch}-turn` }, end(2)], pools(5, 9, 3)),
    plan(3, from + 2, [start('plan', true), camp,
      { row: 8, kind: 'snarl', defId: last, together: true, then: { kind: 'tieup', defId: `${ch}-tieup` } }], pools(8, 12, 3)),
  ];
}
/** What a Far Line through this region may hold: everything free, and never a Turn, a tie-up or a Snarl. */
export const farPools = (ch: Id, foes: EncounterDef[], scene: Id[], withTrader = true): Pools & { campId: Id } => {
  // The found things of chapter 8 come once, with the story, and not again on every Far Line.
  const calm = foes.filter((e) => !e.snarl && e.lootTableId !== `${ch}-loot-found`), knotty = calm.filter((e) => e.band.rounds[1] === BANDS.knotty.rounds[1]);
  return { untangle: calm.filter((e) => !knotty.includes(e)).map((e) => e.id), knotty: knotty.map((e) => e.id), scene, cache: [`${ch}-loot-cache`],
    ...(withTrader ? { trader: [`${ch}-trader`] } : {}), campId: `${ch}-camp` };
};
/** A hand layout, rows separated by spaces, as spec 4.2 prints it. */
export const layout = (rows: string): string[] => rows.trim().split(/\s+/);

/** A Far Lines condition is foul when it makes something harder. Derived, so no extra field is needed. */
export const isFoul = (c: ConditionDef): boolean => !!c.weather || (c.foePct?.tangle ?? 0) > 0 || (c.foePct?.power ?? 0) > 0;
