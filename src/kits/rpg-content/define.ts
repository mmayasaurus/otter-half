import type {
  BanterSetDef, CacheDef, CampDef, ChapterDef, ChapterPack, Cond, ConditionDef, Effect, EncounterDef, ErrandDef, ExpeditionMap, Id,
  ItemBaseDef, KettlePromptDef, LessonDef, LooseEndDef, LootTableDef, MarkId, MoveDef, NpcDef, OddJobDef, PickListDef, PullDef, QuestDef,
  RecipeDef, RegionDef, SceneDef, SnarlDef, Speed, TendingDef, To, TraderDef, TwinDef,
} from '@/kits/rpg-engine';
import { coreTier, type ChapterId, type StatusId } from './ids';
import { extraLines, type PackExtras } from './extras';
import { CONTENT_V } from './version';

type Band = EncounterDef['band'];
export type EncounterInput = Omit<EncounterDef, 'band'> & { band?: Band };
export type PromptInput = Omit<KettlePromptDef, 'depth' | 'form'> & { depth?: KettlePromptDef['depth']; form?: string };

/** A `ChapterPack` with every list optional. `definePack` fills in the rest. */
export interface ChapterPackInput {
  id: ChapterId | 'fx0';
  chapter: ChapterDef;
  region: RegionDef;
  looseEnds?: LooseEndDef[]; moves?: MoveDef[]; snarls?: SnarlDef[]; encounters?: EncounterInput[];
  scenes?: SceneDef[]; camps?: CampDef[]; prompts?: KettlePromptDef[]; quests?: QuestDef[];
  oddJobs?: OddJobDef[]; errands?: ErrandDef[]; lootTables?: LootTableDef[]; items?: ItemBaseDef[];
  recipes?: RecipeDef[]; npcs?: NpcDef[]; banter?: BanterSetDef[]; lines?: Record<Id, string>;
  twins?: TwinDef[]; conditions?: ConditionDef[]; pulls?: PullDef[]; tending?: TendingDef[]; traders?: TraderDef[];
  caches?: CacheDef[]; pickLists?: PickListDef[]; lessons?: LessonDef[];
  fallbackMaps?: (ExpeditionMap & { id: Id })[];
  extras?: PackExtras;
  /** A pack may carry its own plain-JSON extras beside these; the engine ignores them. */
  [more: string]: unknown;
}

/** The bands an encounter gets when it names none. A decent pair is expected to settle nearly everything. */
export const DEFAULT_BANDS: Record<'untangle' | 'knotty' | 'snarl', Band> = {
  untangle: { settledPct: [90, 100], rounds: [3, 5] },
  knotty: { settledPct: [80, 100], rounds: [5, 8] },
  snarl: { settledPct: [65, 100], rounds: [9, 12] },
};

const LISTS = [
  'looseEnds', 'moves', 'snarls', 'scenes', 'camps', 'prompts', 'quests', 'oddJobs', 'errands', 'lootTables', 'items', 'recipes', 'npcs',
  'banter', 'twins', 'conditions', 'pulls', 'tending', 'traders', 'caches', 'pickLists', 'lessons', 'fallbackMaps',
] as const;

function trimmed<T>(x: T): T {
  if (typeof x === 'string') return x.trim() as T;
  if (Array.isArray(x)) return x.map(trimmed) as T;
  if (typeof x === 'object' && x !== null) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, trimmed(v)])) as T;
  return x;
}

/** Fills defaults and stamps `contentV`. It checks nothing: `validateAll` does, in the pack's own test. */
export function definePack(p: ChapterPackInput): ChapterPack {
  const own = new Map((p.looseEnds ?? []).map((l) => [l.id, l.tier]));
  const bandOf = (e: EncounterInput): Band => {
    const kind = e.snarl ? 'snarl' : e.foes.some((id) => (own.get(id) ?? coreTier(id)) === 4) ? 'knotty' : 'untangle';
    const { settledPct, rounds } = DEFAULT_BANDS[kind];
    return { settledPct: [...settledPct], rounds: [...rounds] };
  };
  const lists = Object.fromEntries(LISTS.map((k) => [k, p[k] ?? []]));
  return trimmed({
    ...p,
    ...lists,
    contentV: CONTENT_V,
    encounters: (p.encounters ?? []).map((e) => ({ ...e, band: e.band ?? bandOf(e) })),
    lines: { ...extraLines(p.extras), ...p.lines },
  }) as ChapterPack;
}

/** Kettle prompts with the two common defaults: depth 'sparks', form 'open'. */
export function definePrompts(p: PromptInput[]): KettlePromptDef[] {
  return p.map((x) => ({ ...x, text: x.text.trim(), depth: x.depth ?? 'sparks', form: x.form ?? 'open' }));
}

const at = (to?: To) => (to ? { to } : {});

/** Terse builders for the engine's Effect ops. `to` defaults to the action's own targets. */
export const fx = {
  hit: (power: number, hits?: number): Effect => ({ op: 'hit', power, ...(hits ? { hits } : {}) }),
  steady: (power: number, to?: To): Effect => ({ op: 'steady', power, ...at(to) }),
  cover: (power: number, turns = 1, to?: To): Effect => ({ op: 'cover', power, turns, ...at(to) }),
  mark: (mark: MarkId, turns = 2): Effect => ({ op: 'mark', mark, turns }),
  cash: (mark: MarkId, then?: Effect[]): Effect => ({ op: 'cash', mark, bonusPct: 50, ...(then ? { then } : {}) }),
  status: (id: StatusId, turns: number, to?: To): Effect => ({ op: 'status', id, turns, ...at(to) }),
  cleanse: (tag: 'bother' | 'boon' | 'marks' | 'weather' | 'all', to?: To): Effect => ({ op: 'cleanse', tag, ...at(to) }),
  focus: (n: number, to?: To): Effect => ({ op: 'focus', amount: n, ...at(to) }),
  tether: (n: number): Effect => ({ op: 'tether', amount: n }),
  untie: (n: number): Effect => ({ op: 'untie', n }),
  redirect: (): Effect => ({ op: 'redirect' }),
  decoy: (): Effect => ({ op: 'decoy' }),
  delay: (): Effect => ({ op: 'delay', rounds: 1 }),
  rally: (pct: number): Effect => ({ op: 'rally', pct }),
  weather: (id: Id, turns: number): Effect => ({ op: 'weather', id, turns }),
  when: (cond: Cond, then: Effect[], otherwise?: Effect[]): Effect => ({ op: 'if', cond, then, ...(otherwise ? { else: otherwise } : {}) }),
};

/** One Loose End move. `card` is what the rule card says about it. */
export function move(id: Id, name: string, speed: Speed, target: MoveDef['target'], effects: Effect[], card: string): MoveDef {
  return { id, name, speed, target, effects, card };
}
