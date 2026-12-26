/**
 * Pure constructors for the Shallows. Authors write the terse form; these return plain engine shapes.
 * If a field changes in `rpg-engine`, it is fixed here and nowhere else. Problems throw while the pack loads,
 * which means in a test, never on a phone.
 */
import type {
  BanterSetDef, Beat, Bundle, ChapterDef, ChapterPack, ConditionRule, EncounterDef, FlagCond, Id, ItemBaseDef, ItemSeed,
  KnotSlot, MapNode, Mod, Option, Order, PullDef, QuestDef, RegionRules, SceneDef, Slot, SnarlDef, StatId, TraitId, TwinDef,
} from '@/kits/rpg-engine';

// ---- extras: five things the engine's types have no field for ---------------------------------

/** Read by rpg-expedition (beats), rpg-quests (questIds), rpg-story and rpg-lodge (festival). */
export interface ChapterExtras {
  beats: { arrive: Id; settle: Id[]; turn: Id; plan?: Id; tieup: Id };
  questIds: Id[];
  festival: { oona: string; toast: string; star: string; pickListId: Id };
}
/** One line under each end label, read by rpg-story. */
export interface PullExtras { endCards: [string, string] }
export type ShallowsChapter = ChapterDef & ChapterExtras;
export type ShallowsPull = PullDef & Required<Pick<PullDef, 'title' | 'intro' | 'done' | 'fray' | 'steps' | 'besides'>> & PullExtras;

const fail = (where: string, why: string): never => { throw new Error(`rpg-pack-shallows: ${where}: ${why}`); };

// ---- text limits the constructors check at once (the full lint is in the tests) -----------------

export const LABEL_MAX = 18;

// ---- art --------------------------------------------------------------------------------------

/** `want` is drawn by the art kits today when `listed`; otherwise the kit's neutral islander is drawn for `fallback`. */
const ART: Record<string, { want: Id; listed: boolean; fallback: Id }> = {
  'ch0-bramble-cleat': { want: 'folk-gull-3', listed: true, fallback: 'ch0-bramble-cleat' },
  'ch0-fennel-bowline': { want: 'npc-fennel-bowline', listed: false, fallback: 'ch0-fennel-bowline' },
  'ch1-clover-thimble': { want: 'folk-urchin-1', listed: true, fallback: 'ch1-clover-thimble' },
  'ch1-burdock-shackle': { want: 'folk-urchin-2', listed: true, fallback: 'ch1-burdock-shackle' },
  'ch1-samphire-thole': { want: 'folk-urchin-3', listed: true, fallback: 'ch1-samphire-thole' },
  'ch1-the-wrasse': { want: 'npc-the-wrasse', listed: false, fallback: 'ch1-the-wrasse' },
  'ch2-mallow-grommet': { want: 'folk-frog-1', listed: true, fallback: 'ch2-mallow-grommet' },
  'ch2-sedge-halyard': { want: 'folk-frog-2', listed: true, fallback: 'ch2-sedge-halyard' },
  'ch2-tansy-fender': { want: 'folk-seal-1', listed: true, fallback: 'ch2-tansy-fender' },
  'ch2-the-gullible': { want: 'folk-gull-1', listed: true, fallback: 'ch2-the-gullible' },
  'ch3-yarrow-lanyard': { want: 'folk-puffin-1', listed: true, fallback: 'ch3-yarrow-lanyard' },
  'ch3-briar-capstan': { want: 'folk-gull-2', listed: true, fallback: 'ch3-briar-capstan' },
};
/** The art id for one of this pack's people. Pass `listed` to ask against a real list of ids instead of the table. */
export function artOf(npcId: Id, listed?: readonly Id[]): Id {
  const row = ART[npcId] ?? fail(npcId, 'has no art row');
  return (listed ? listed.includes(row.want) : row.listed) ? row.want : row.fallback;
}

// ---- beats ------------------------------------------------------------------------------------

type Set = [flag: string, n: number][];
const sets = (s?: Set) => (s ? { set: s.map(([flag, n]) => ({ flag, n })) } : {});

export const when = (flag: string, op: FlagCond['op'] = 'set', n?: number): FlagCond => (n === undefined ? { flag, op } : { flag, op, n });
export const is = (flag: string, n: number): FlagCond => ({ flag, op: 'eq', n });

export const line = (who: Id, text: string, o: { if?: FlagCond[] } = {}): Beat => ({ ...o, k: 'line', who, text });
export const say = (text: string, ...cond: FlagCond[]): Beat => line('narrator', text, cond.length ? { if: cond } : {});
export const goto = (to: Id, ...cond: FlagCond[]): Beat => (cond.length ? { if: cond, k: 'goto', to } : { k: 'goto', to });
export const banter = (setId: Id): Beat => ({ k: 'banter', setId });
export const give = (bundle: Bundle, ...cond: FlagCond[]): Beat => (cond.length ? { if: cond, k: 'give', bundle } : { k: 'give', bundle });
/**
 * A `both` errand with two different halves: whoever comes second is led to the half that is left, and a third visit
 * to `done`. Goes before an open choice, so the choice never runs out of options.
 */
export const halves = (one: [flag: string, to: Id], two: [flag: string, to: Id], done: Id): Beat[] => [
  goto(two[1], when(one[0]), when(two[0], 'unset')),
  goto(one[1], when(two[0]), when(one[0], 'unset')),
  goto(done, when(one[0]), when(two[0])),
];
/** Remember something: a parcel that holds only a flag. Written when the run finishes, so the same scene never reads it. */
export const note = (flag: string, n = 1): Beat => ({ k: 'give', bundle: { flags: { [flag]: n } } });

export interface OptExtra { set?: Set; if?: FlagCond[]; way?: 'a' | 'b'; needs?: Option['needs']; give?: Bundle }
export function opt(id: Id, label: string, to: Id, o: OptExtra = {}): Option {
  if (label.length > LABEL_MAX) fail(id, `label "${label}" is over ${LABEL_MAX} characters`);
  if (label.endsWith('.')) fail(id, 'a label takes no full stop');
  const { set, ...rest } = o;
  return { id, label, to, ...rest, ...sets(set) };
}
export function choice(id: Id, lead: 'alternate' | 'either', options: Option[]): Beat {
  if (options.length < 2 || options.length > 3) fail(id, 'a choice has 2 or 3 options');
  return { id, k: 'choice', lead, options };
}

/** One way of a Crossroads: a plain option everybody sees and a Trait option with its own preface. */
export interface WayIn { id?: Id; label: string; trait: TraitId; traitId?: Id; traitLabel: string }
/** The beat itself. `crossroadsSections` writes the passages that go with it. */
export function crossroads(id: Id, together: boolean, options: Option[]): Beat {
  if (!together) fail(id, 'every Crossroads in this pack is a Together moment');
  if (options.length < 2 || options.length > 4) fail(id, 'a Crossroads has 2 to 4 options');
  for (const o of options) if (!o.way) fail(id, `option "${o.id}" has no way`);
  return { id, k: 'crossroads', together, options };
}
/** The standard shape of 4.10: two plain ways, two Trait ways that set `styled`, and the flag that remembers which. */
export function fork(id: Id, flag: string, a: WayIn, b: WayIn): Beat {
  const plain = (w: WayIn, way: 'a' | 'b') => opt(w.id ?? way, w.label, `way-${way}`, { way, set: [[flag, way === 'a' ? 1 : 2]] });
  const trait = (w: WayIn, way: 'a' | 'b') => opt(w.traitId ?? w.trait, w.traitLabel, `pre-${w.traitId ?? w.trait}`,
    { way, needs: { trait: w.trait, atLeast: 2 }, set: [[flag, way === 'a' ? 1 : 2], ['styled', 1]] });
  return crossroads(id, true, [plain(a, 'a'), plain(b, 'b'), trait(a, 'a'), trait(b, 'b')]);
}
/** `hands`: one line per Calling. A couple sees the one or two that are theirs. */
export const hands = (lines: Record<'breakwater' | 'whipcord' | 'weatherhand' | 'kelpwright' | 'lightkeeper' | 'rigger', string>): Beat[] =>
  Object.entries(lines).map(([calling, text]) => say(text, when(`sys-calling-${calling}`)));

export function check(id: Id, trait: TraitId, difficulty: 0 | 1 | 2 | 3, o: { flourish?: Id; sealed?: boolean } = {}): Beat {
  if (o.sealed && !o.flourish) fail(id, 'a sealed check needs a flourish');
  if (difficulty === 3 && !o.sealed) fail(id, 'difficulty 3 is for sealed checks');
  return { id, k: 'check', trait, difficulty, setback: 'setback', mixed: 'mixed', clean: 'clean',
    ...(o.flourish ? { flourish: o.flourish } : {}), ...(o.sealed ? { sealed: true } : {}) };
}
export function spotlight(trait: TraitId, atLeast: number, text: string): Beat {
  if (!text.includes('{hero}')) fail(text, 'a spotlight names its {hero}');
  return { k: 'spotlight', trait, atLeast, text };
}

export const thePull = (pullId: Id): Beat => ({ id: 'pull', k: 'pull', pullId });
export const toast = (): Beat => ({ id: 'toast', k: 'toast' });
export const star = (): Beat => ({ id: 'star', k: 'name', what: 'star' });
export const pick = (listId: Id): Beat => ({ id: 'bunk', k: 'pick', listId });

// ---- scenes -----------------------------------------------------------------------------------

export interface SceneMeta { region: Id; alt: string; est: number; yarn: string; kind?: string; together?: boolean; tags?: string[] }
const NEEDS_ID = new Set<Beat['k']>(['choice', 'crossroads', 'check', 'pull', 'toast', 'name', 'pick']);
const ENDS = new Set<Beat['k']>(['goto', 'choice', 'crossroads', 'check']);

export function scene(id: Id, title: string, meta: SceneMeta, parts: Record<Id, Beat[]>): SceneDef {
  const names = Object.keys(parts);
  if (!parts.start) fail(id, 'has no "start"');
  const seen = new Set<string>();
  for (const name of names) {
    const beats = parts[name]!;
    beats.forEach((b, i) => {
      if (NEEDS_ID.has(b.k)) {
        if (!b.id) fail(id, `a ${b.k} in "${name}" has no id`);
        if (seen.has(b.id!)) fail(id, `beat id "${b.id}" is used twice`);
        seen.add(b.id!);
      }
      if (ENDS.has(b.k) && !b.if && i < beats.length - 1) fail(id, `"${name}" goes on after its ${b.k}`);
      for (const to of targets(b)) if (!(to in parts)) fail(id, `"${name}" points at "${to}", which is not there`);
    });
  }
  const { region, kind = 'scene', ...rest } = meta;
  return { id, title, regionId: region, kind, ...rest,
    sections: ['start', ...names.filter((n) => n !== 'start')].map((n) => ({ id: n, beats: parts[n]! })) };
}
/** Every section a beat can lead to. */
export function targets(b: Beat): Id[] {
  switch (b.k) {
    case 'goto': return [b.to];
    case 'choice': case 'crossroads': return b.options.flatMap((o) => (o.to ? [o.to] : []));
    case 'check': return [b.setback, b.mixed, b.clean, ...(b.flourish ? [b.flourish] : [])];
    default: return [];
  }
}

// ---- pulls ------------------------------------------------------------------------------------

type Puzzle = NonNullable<NonNullable<PullDef['steps']>[number]['puzzles']>[number];
/** `right` is the answer that holds; each other answer carries the line it gets. Order on screen is as written. */
export function puzzle(askedOf: 0 | 1, clue: string, prompt: string, answers: [id: Id, label: string, wrong?: string][]): Puzzle {
  const right = answers.filter((a) => a[2] === undefined);
  if (right.length !== 1) fail(prompt, 'a puzzle has exactly one right answer');
  if (answers.length < 2 || answers.length > 3) fail(prompt, 'a puzzle has 2 or 3 answers');
  return { clueTo: askedOf === 0 ? 1 : 0, clue, askedOf, prompt, options: answers.map(([id, label]) => ({ id, label })),
    right: right[0]![0], wrong: Object.fromEntries(answers.filter((a) => a[2] !== undefined).map((a) => [a[0], a[2]!])) };
}
export function pull(id: Id, title: string, p: { intro: string; ends: [string, string]; endCards: [string, string]; besides: [Id, Id];
  steps: { heave: string; puzzles?: Puzzle[] }[]; done: string; fray: string }): ShallowsPull {
  if (p.steps.length !== 3) fail(id, 'a pull has three heaves');
  for (const s of p.steps) for (const end of [0, 1]) {
    if ((s.puzzles ?? []).filter((z) => z.askedOf === end).length > 1) fail(id, 'an end is asked two things in one step');
  }
  return { id, title, prompt: p.intro, beats: p.steps.length, ...p };
}

// ---- battles ----------------------------------------------------------------------------------

export const enc = (id: Id, level: number, foes: Id[], o: { snarl?: Id; lootTableId?: Id; band?: EncounterDef['band'] } = {}):
  Omit<EncounterDef, 'band'> & { band?: EncounterDef['band'] } => ({ id, level, foes: foes.map((f) => `le-${f}`), ...o });

export const always = (use: Id, target: Order['target']): Order => ({ when: { k: 'always' }, use, target });
export const saved = (n: number, use: Id, target: Order['target']): Order => ({ when: { k: 'focusAtLeast', n }, use, target });

export interface PhaseIn { below: number; ai: Order[]; firstAt?: number; every: number; rounds: 1 | 2 | 3 | 4 | 5;
  knots: KnotSlot['by'][]; sameRound?: true; line: string }
/** The Snarl and the strings that belong to it (`<id>-p1`, `-stagger`, `-settle`; the look becomes core's `look-<id>`). */
export function snarl(id: Id, name: string, chapterId: Id, s: { center: Id; art: Id; payload: Id; pull: PullDef; phases: PhaseIn[];
  scale?: { tanglePct: number; hitPct: number }; look: string; stagger: string; settle: string }):
  { def: SnarlDef; lines: Record<Id, string>; looks: Record<Id, string> } {
  const lines: Record<Id, string> = { [`${id}-stagger`]: s.stagger, [`${id}-settle`]: s.settle };
  s.phases.forEach((p, i) => { lines[`${id}-p${i + 1}`] = p.line; });
  return { lines, looks: { [id]: s.look }, def: { id, name, chapterId, center: s.center, art: s.art, pull: s.pull, ...(s.scale ? { scale: s.scale } : {}),
    staggerLineId: `${id}-stagger`, settleLineId: `${id}-settle`,
    phases: s.phases.map((p, i) => ({ belowPct: p.below, ai: p.ai, sayLineId: `${id}-p${i + 1}`,
      knots: { knots: p.knots.map((by) => ({ by })), rounds: p.rounds, every: p.every, effectId: s.payload,
        ...(p.firstAt ? { firstAt: p.firstAt } : {}), ...(p.sameRound ? { sameRound: true as const } : {}) } })) } };
}

export const regionCondition = (id: Id, name: string, desc: string, what: { rules?: ConditionRule[]; foeHitPct?: number }) =>
  ({ id, name, desc, kind: 'region' as const, ...what });

// ---- expeditions ------------------------------------------------------------------------------

/** Four story expeditions on nine rows, exactly as table 4.2 lays them out. */
export function storyPlans(ch: Id, p: { titles: [string, string, string, string]; levels: [number, number, number, number];
  u: [Id, Id, Id, Id, Id, Id, Id, Id]; k: [Id, Id, Id]; scenes: [Id, Id, Id, Id, Id, Id, Id]; pinnedScene: Id;
  secondPin?: Id; snarlEnc: Id }): ChapterDef['expeditions'] {
  const pools = (from: number, to: number, scenes: Id[], pinned?: Id) => ({
    untangle: p.u.slice(from - 1, to).filter((id) => id !== pinned), knotty: [...p.k], scene: scenes,
    cache: [`${ch}-loot-cache`], trader: [`${ch}-trader`] });
  const early = p.scenes.slice(0, 4), late = p.scenes.slice(3);
  const camp = { row: 4, kind: 'camp' as const, defId: `${ch}-camp` };
  const row = (index: number, pins: ChapterDef['expeditions'][number]['pins'], pool: ReturnType<typeof pools>) =>
    ({ index, kind: 'story' as const, title: p.titles[index]!, level: p.levels[index]!, rows: 9 as const, pins, pools: pool });
  return [
    row(0, [{ row: 0, kind: 'scene', defId: `${ch}-arrive` }, { row: 1, kind: 'untangle', defId: p.u[0] }, camp,
      { row: 8, kind: 'knotty', defId: p.k[0] }], pools(1, 3, early, p.u[0])),
    row(1, [{ row: 0, kind: 'scene', defId: `${ch}-settle`, together: true },
      ...(p.secondPin ? [{ row: 1, kind: 'untangle' as const, defId: p.secondPin }] : []), camp,
      { row: 8, kind: 'knotty', defId: p.k[1] }], pools(2, 5, early, p.secondPin)),
    row(2, [{ row: 0, kind: 'scene', defId: p.pinnedScene }, camp,
      { row: 8, kind: 'knotty', defId: p.k[2], then: { kind: 'scene', defId: `${ch}-turn` } }], pools(4, 7, late)),
    row(3, [{ row: 0, kind: 'scene', defId: `${ch}-plan`, together: true }, camp,
      { row: 8, kind: 'snarl', defId: p.snarlEnc, together: true, then: { kind: 'tieup', defId: `${ch}-tieup` } }], pools(5, 8, late)),
  ];
}
export const storyRules = (w: [untangle: number, scene: number, cache: number, trader: number], layout: string,
  o: Omit<RegionRules, 'weights' | 'fallbacks'> = {}): RegionRules => ({
  weights: { untangle: w[0], scene: w[1], knotty: 0, cache: w[2], trader: w[3] }, ...o, fallbacks: [layout.trim().split(/\s+/)] });

// ---- items ------------------------------------------------------------------------------------

/** `loot` items can turn up in the chapter's own tables; `story` ones are handed over once and are kept. */
export function item(id: Id, name: string, slot: Slot, stat: StatId, traits: string, art: Id, text: string,
  source: 'loot' | 'story' = 'loot'): ItemBaseDef {
  const [ch] = id.split('-') as [string];
  return { id, name, text, slot, stat, minIlvl: ENTRY_LEVEL[ch]!, weight: 10, tags: [source === 'loot' ? ch : `${ch}-story`],
    traits: traits.split(',').map((t) => `tr-${t.trim()}`), art: `gear-${art}`, ...(source === 'story' ? { keep: true as const } : {}) };
}
const ENTRY_LEVEL: Record<string, number> = { ch0: 1, ch1: 4, ch2: 9, ch3: 12 };
const TIE_LEVEL: Record<string, number> = { ch0: 2, ch1: 8, ch2: 11, ch3: 14 };

export interface HalfIn { id: Id; name: string; art: Id; text: string }
/** Two halves, their TwinDef, and the parcel that hands one to each hero at the tie-up. */
export function twin(id: Id, name: string, slot: Slot, stat: StatId, a: HalfIn, b: HalfIn, mods: Mod[], said: string):
  { items: ItemBaseDef[]; def: TwinDef; bundle: Bundle } {
  const [ch] = id.split('-') as [string];
  const half = (h: HalfIn, side: 'a' | 'b'): ItemBaseDef => ({ id: h.id, name: h.name, text: h.text, slot, stat, minIlvl: ENTRY_LEVEL[ch]!,
    weight: 1, tags: [`${ch}-twin`], traits: [], twin: { id, half: side }, keep: true, art: `gear-${h.art}` });
  const seed = (h: HalfIn): ItemSeed => ({ ...given(h.id, stat, TIE_LEVEL[ch]!, 1), twinKey: `twin.${ch}` });
  return { items: [half(a, 'a'), half(b, 'b')], def: { id, name, halves: [a.id, b.id], mods, line: said },
    bundle: { items: [seed(a), seed(b)] } };
}
/** An item handed over in a scene: Common unless said otherwise, with the stat line the engine's table gives that rarity. */
export const given = (baseId: Id, stat: StatId, ilvl: number, rarity: 0 | 1 = 0): ItemSeed =>
  ({ baseId, ilvl, rarity, plus: 0, stat: { id: stat, value: [2, 3][rarity]! + Math.floor(ilvl / 10) } });

// ---- errands ----------------------------------------------------------------------------------

type Step = QuestDef['steps'][number];
export const visit = (id: Id, text: string, sceneId: Id): Step => ({ id, text, by: 'either', goal: { k: 'run', kind: 'scene', defId: sceneId } });
export const both = (id: Id, text: string, sceneId: Id): Step => ({ id, text, by: 'each', goal: { k: 'both', act: sceneId } });
export const settle = (id: Id, text: string, foe: Id, n: number): Step => ({ id, text, goal: { k: 'settle', looseEndId: `le-${foe}`, n } });
export const bring = (id: Id, text: string, materialId: Id, n: number): Step => ({ id, text, goal: { k: 'collect', materialId, n } });
export const untangle = (id: Id, text: string, defId: Id): Step => ({ id, text, by: 'either', goal: { k: 'run', kind: 'untangle', defId } });
export function quest(id: Id, title: string, giver: Id | undefined, blurb: string, xp: 15 | 20 | 30, steps: Step[],
  o: { needs?: string; give?: Omit<Bundle, 'xp'> } = {}): QuestDef {
  return { id, chapterId: id.split('-')[0]!, title, ...(giver ? { giver } : {}), blurb, requires: o.needs ? [when(o.needs)] : [],
    steps, give: { xp, ...o.give } };
}

// ---- banter -----------------------------------------------------------------------------------

export type Temper = 'steady' | 'curious' | 'bold' | 'gentle' | 'wry' | 'fussy' | 'dreamy' | 'sunny';
export interface Said { who: 'a' | 'b'; text: string; by: [Temper, string][] }
export const hero = (who: 'a' | 'b', text: string, by: Partial<Record<Temper, string>> = {}): Said =>
  ({ who, text, by: Object.entries(by) as [Temper, string][] });
type Exchange = BanterSetDef['exchanges'][number];
/** One plain exchange, then one per variant with that side's Temperament set and that one line swapped. */
export function exchange(id: Id, said: Said[]): Exchange[] {
  if (said.length < 2 || said.length > 4) fail(id, 'an exchange is 2 to 4 lines');
  const base = said.map((s): ['a' | 'b', string] => [s.who, s.text]);
  return [{ lines: base }, ...said.flatMap((s, i) => s.by.map(([temper, text]): Exchange =>
    ({ [s.who]: temper, lines: base.map((l, j) => (j === i ? [s.who, text] : l)) })))];
}

// ---- small shapes -----------------------------------------------------------------------------

export const MATERIAL_MIX: Record<string, [Id, number, Id, number, number]> = {      // id, weight, id, weight, most of each
  ch0: ['spare-line', 70, 'weathered-plank', 30, 1], ch1: ['spare-line', 70, 'weathered-plank', 30, 1],
  ch2: ['tumbled-glass', 60, 'spare-line', 40, 1], ch3: ['weathered-plank', 50, 'tumbled-glass', 50, 2],
};
/** `chN-loot-snarl` and `chN-loot-cache` (4.14). The 60 for regional material is split between the region's two. */
export function chapterLoot(ch: Id): NonNullable<ChapterPack['lootTables']> {
  const [one, w1, two, w2, max] = MATERIAL_MIX[ch]!;
  const mat = (id: Id, share: number) => ({ weight: Math.floor((60 * share) / 100), drop: { k: 'material' as const, id, min: 1, max } });
  return [
    { id: `${ch}-loot-snarl`, rolls: 2, entries: [
      { weight: 60, drop: { k: 'table', id: 'loot-snarl' } }, { weight: 40, drop: { k: 'item', tag: ch } }] },
    { id: `${ch}-loot-cache`, rolls: 1, entries: [mat(one, w1), mat(two, w2),
      { weight: 30, drop: { k: 'item', tag: ch } }, { weight: 10, drop: { k: 'table', id: 'loot-mats-fine' } }] },
  ];
}
export function trader(ch: Id, shell: string, greetings: string[], items: [Id, Id], mats: [Id, Id]): NonNullable<ChapterPack['traders']>[number] {
  return { id: `${ch}-trader`, npcId: 'barnaby-crank', shell, greetings, stock: [
    { baseId: items[0], price: 'medium', limit: 1 }, { baseId: items[1], price: 'medium', limit: 1 },
    { materialId: mats[0], n: 3, price: 'small', limit: 2 }, { materialId: mats[1], n: 3, price: 'small', limit: 2 },
    { materialId: 'sturdy-patch', n: 1, price: 'small', limit: 1 }] };
}
export const tending = (ch: Id, names: string[]): NonNullable<ChapterPack['tending']> =>
  names.map((n) => ({ id: `${ch}-t-${n}`, chapterId: ch, sceneId: `${ch}-t-${n}`, weight: 10 }));
export type { MapNode };
