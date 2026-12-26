// Constructors for everything this pack authors: a terse form in, `rpg-engine` shapes out. Pure, no imports at run time.
// If an engine field is ever renamed, this is the one file to change.
import type {
  BanterSetDef, Beat, Bundle, CampDef, ChapterDef, ConditionDef, EncounterDef, ExpeditionPlan, FlagCond, Id, ItemBaseDef,
  KettlePromptDef, KnotSlot, LooseEndDef, LootTableDef, MoveDef, NpcDef, Option, Order, PickListDef, PullDef, QuestDef, RegionDef,
  SceneDef, SnarlDef, TargetRule, TendingDef, TraderDef, TraitId, TwinDef,
} from '@/kits/rpg-engine';

// ---- conditions on flags ------------------------------------------------------------------------------------------
export const is = (flag: Id, n: number): FlagCond[] => [{ flag, op: 'eq', n }];
export const set = (flag: Id): FlagCond[] => [{ flag, op: 'set' }];
export const unset = (flag: Id): FlagCond[] => [{ flag, op: 'unset' }];

// ---- beats ----------------------------------------------------------------------------------------------------------
const when = (cond?: FlagCond[]): { if?: FlagCond[] } => (cond ? { if: cond } : {});

export const line = (who: Id, text: string, cond?: FlagCond[]): Beat => ({ k: 'line', who, text, ...when(cond) });
export const say = (text: string, cond?: FlagCond[]): Beat => line('narrator', text, cond);
export const banter = (setId: Id): Beat => ({ k: 'banter', setId });
export const spotlight = (trait: TraitId, atLeast: number, text: string): Beat => ({ k: 'spotlight', trait, atLeast, text });
export const goto = (to: Id, cond?: FlagCond[]): Beat => ({ k: 'goto', to, ...when(cond) });
export const give = (bundle: Bundle, cond?: FlagCond[]): Beat => ({ k: 'give', bundle, ...when(cond) });
export const mats = (mat: Id, n: number): Beat => give({ mats: { [mat]: n } });
export const toast = (id: Id): Beat => ({ k: 'toast', id });
export const nameStar = (id: Id): Beat => ({ k: 'name', what: 'star', id });
export const pick = (id: Id, listId: Id): Beat => ({ k: 'pick', id, listId });
export const pull = (id: Id, pullId: Id): Beat => ({ k: 'pull', id, pullId });
export const choice = (id: Id, lead: 'alternate' | 'either', options: Option[]): Beat => ({ k: 'choice', id, lead, options });
export const crossroads = (id: Id, options: Option[]): Beat => ({ k: 'crossroads', id, options, together: true });

export interface CheckBands { setback: Id; mixed: Id; clean: Id; flourish: Id }
export const check = (id: Id, trait: TraitId, difficulty: 0 | 1 | 2 | 3, bands: CheckBands): Beat =>
  ({ k: 'check', id, trait, difficulty, ...bands });

export interface OptMore { set?: [flag: Id, n: number][]; way?: 'a' | 'b'; needs?: Option['needs']; give?: Bundle; if?: FlagCond[] }
export function opt(id: Id, label: string, to?: Id, more: OptMore = {}): Option {
  const { set: flags, ...rest } = more;
  return { id, label, ...(to ? { to } : {}), ...rest, ...(flags ? { set: flags.map(([flag, n]) => ({ flag, n })) } : {}) };
}

// ---- scenes -----------------------------------------------------------------------------------------------------------
const DECIDES: ReadonlySet<Beat['k']> = new Set(['choice', 'crossroads', 'check', 'pull', 'toast', 'name', 'pick']);

export type SceneMeta = Omit<SceneDef, 'id' | 'title' | 'sections'>;
/** Sections in authored order. `start` has to come first; deciding beats need an id of their own, unique in the scene. */
export function scene(id: Id, title: string, meta: SceneMeta, sections: Record<Id, Beat[]>): SceneDef {
  const ids = Object.keys(sections);
  if (ids[0] !== 'start') throw new Error(`${id}: the first section has to be "start", not "${ids[0]}"`);
  const seen = new Set<Id>();
  for (const beat of Object.values(sections).flat()) {
    if (DECIDES.has(beat.k) && !beat.id) throw new Error(`${id}: a ${beat.k} beat has no id`);
    if (!beat.id) continue;
    if (seen.has(beat.id)) throw new Error(`${id}: the beat id "${beat.id}" is used twice`);
    seen.add(beat.id);
  }
  return { id, title, ...meta, sections: ids.map((key) => ({ id: key, beats: sections[key]! })) };
}

/** One outcome of a check: its line or lines, what it hands over, and back to the scene's last section. */
export const outcome = (text: string | Beat[], bundle: Bundle): Beat[] =>
  [...(typeof text === 'string' ? [say(text)] : text), give(bundle), goto('end')];

/** One Barnaby visit: two lines and a present, once, after a scene that ran short (spec 6.4). */
export function barnaby(shortFlag: Id, metFlag: Id, mat: Id, first: string, second: string): Beat[] {
  const cond: FlagCond[] = [{ flag: shortFlag, op: 'set' }, { flag: metFlag, op: 'unset' }];
  return [
    line('barnaby-crank', first, cond),
    line('barnaby-crank', second, cond),
    give({ mats: { [mat]: 2 }, flags: { [metFlag]: 1 } }, cond),
  ];
}

// ---- untanglings --------------------------------------------------------------------------------------------------------
export type EncounterInput = Omit<EncounterDef, 'band'> & { band?: EncounterDef['band'] };
/** Without a band: `definePack` fills in core's defaults. */
export const enc = (id: Id, level: number, foes: Id[], more: Omit<Partial<EncounterDef>, 'id' | 'level' | 'foes'> = {}): EncounterInput =>
  ({ id, level, foes, ...more });

/** `'a:keep'` is a Knot for seat a in the pile called keep; `'either'` is a Knot for whoever gets there. Any mark unties it. */
export const knots = (...slots: string[]): KnotSlot[] => slots.map((slot) => {
  const [by, pile] = slot.split(':');
  if (by !== 'a' && by !== 'b' && by !== 'either') throw new Error(`"${slot}" is not a Knot slot`);
  return { by, need: 'any', ...(pile ? { pile } : {}) };
});

// From a Loose End's side the engine reads `mostTangled` as the hero with the MOST Poise left. These two say it plainly.
export const FRESHER: TargetRule = 'mostTangled';
export const WEARIER: TargetRule = 'leastTangled';
export const always = (use: Id, target: TargetRule): Order => ({ when: { k: 'always' }, use, target });
export const atFocus = (n: number, use: Id, target: TargetRule): Order => ({ when: { k: 'focusAtLeast', n }, use, target });
export const under = (pct: number, use: Id, target: TargetRule): Order => ({ when: { k: 'selfPoiseBelow', pct }, use, target });

// ---- pulls -----------------------------------------------------------------------------------------------------------------
type Puzzle = NonNullable<NonNullable<PullDef['steps']>[number]['puzzles']>[number];
/** The clue stands at end `clueTo`; the question is asked of the other end. Every other option answers with `wrong`. */
export function puzzle(clueTo: 0 | 1, clue: string, prompt: string, options: [Id, string][], right: Id, wrong: string): Puzzle {
  return {
    clueTo, clue, askedOf: clueTo === 0 ? 1 : 0, prompt, right,
    options: options.map(([id, label]) => ({ id, label })),
    wrong: Object.fromEntries(options.filter(([id]) => id !== right).map(([id]) => [id, wrong])),
  };
}

// ---- expeditions -------------------------------------------------------------------------------------------------------------
export interface ExpeditionsInput {
  titles: [string, string, string, string]; levels: [number, number, number, number];
  /** Node scenes in pool order (spec 6.3), eight of them. */
  nodes: Id[];
  /** Whether the third beat scene holds a Crossroads. */
  turnTogether: boolean;
}
/** The four plans of spec 4.1, the same skeleton in every chapter of this pack. */
export function expeditions(ch: Id, i: ExpeditionsInput): ExpeditionPlan[] {
  const u = (from: number, to: number): Id[] => Array.from({ length: to - from + 1 }, (_, n) => `${ch}-enc-u${from + n}`);
  const knotty = [1, 2, 3].map((n) => `${ch}-enc-k${n}`);
  const untangle = [u(1, 3), u(2, 5), u(4, 7), u(5, 8)];
  const opening: { defId: Id; together?: true }[] = [
    { defId: `${ch}-b1` }, { defId: `${ch}-b2`, together: true }, { defId: `${ch}-v3` },
    { defId: `${ch}-b3`, ...(i.turnTogether ? { together: true as const } : {}) },
  ];
  return i.titles.map((title, n): ExpeditionPlan => ({
    index: n, kind: 'story', title, level: i.levels[n]!, rows: 9,
    pins: [
      { row: 0, lanes: [1], kind: 'scene', ...opening[n]! },
      { row: 4, lanes: [1], kind: 'camp', defId: `${ch}-camp` },
      n < 3
        ? { row: 8, lanes: [1], kind: 'knotty', defId: knotty[n]! }
        : { row: 8, lanes: [1], kind: 'snarl', defId: `${ch}-enc-snarl`, together: true, then: { kind: 'tieup', defId: `${ch}-b4` } },
    ],
    pools: {
      untangle: untangle[n]!, knotty, scene: n < 2 ? i.nodes.slice(0, 4) : i.nodes.slice(2),
      cache: [`${ch}-loot-cache`], trader: [`${ch}-trader`],
    },
  }));
}

// ---- loot --------------------------------------------------------------------------------------------------------------------
/** The three tables every chapter adds (spec 6.9). `a` and `b` are the region's two materials. */
export function lootTables(ch: Id, a: Id, b: Id): LootTableDef[] {
  const mat = (id: Id, min: number, max: number) => ({ k: 'material' as const, id, min, max });
  const item = { k: 'item' as const, tag: ch };
  return [
    { id: `${ch}-loot-cache`, rolls: 1, entries: [
      { weight: 35, drop: mat(a, 1, 2) }, { weight: 25, drop: mat(b, 1, 2) }, { weight: 30, drop: item },
      { weight: 10, drop: { k: 'table', id: 'loot-mats-fine' } }] },
    { id: `${ch}-loot-knotty`, rolls: 1, entries: [
      { weight: 40, drop: item }, { weight: 30, drop: mat(a, 2, 2) }, { weight: 30, drop: mat(b, 2, 2) }] },
    { id: `${ch}-loot-snarl`, rolls: 2, entries: [
      { weight: 60, drop: { k: 'table', id: 'loot-snarl' } }, { weight: 40, drop: item }] },
  ];
}

// ---- a chapter ------------------------------------------------------------------------------------------------------------------
export type PromptInput = Omit<KettlePromptDef, 'depth' | 'form'> & { depth?: KettlePromptDef['depth']; form?: string };
/** Display-only text the engine's types have no field for; `rpg-content` keeps it in `extras`. */
export interface Extras {
  cards: Record<Id, string[]>; looks: Record<Id, string>; settleLines: Record<Id, string>; codexLines: Record<Id, string>;
}
/** Everything one chapter holds, before `definePack`. Every list is present, so the pack's own tests can read it directly. */
export interface ChapterInput {
  id: 'ch4' | 'ch5' | 'ch6'; region: RegionDef; conditions: ConditionDef[]; npcs: NpcDef[];
  chapter: ChapterDef & Required<Pick<ChapterDef, 'tendingIds' | 'regroup' | 'together' | 'feed' | 'recap'>>;
  looseEnds: LooseEndDef[]; moves: MoveDef[]; encounters: EncounterInput[]; snarls: SnarlDef[]; pulls: PullDef[];
  scenes: SceneDef[]; quests: QuestDef[]; items: ItemBaseDef[]; lootTables: LootTableDef[]; prompts: PromptInput[]; extras: Extras;
  camps: CampDef[]; banter: BanterSetDef[]; tending: TendingDef[]; traders: TraderDef[]; pickLists: PickListDef[]; twins: TwinDef[];
  lines: Record<Id, string>;
}
