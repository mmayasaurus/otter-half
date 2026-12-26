import type {
  CallingId, ChapterPack, ConditionDef, ContentIndex, ContentKind, CorePack, GearTuning, Id, PullDef, SnarlDef, SpliceHalfDef,
} from './types';
import { BUILTIN_STATUSES, GEAR } from './constants';
import { arr, canonical } from './util';

/** Which list of a pack feeds which kind. Core and chapter packs share the keys they have in common. */
const LISTS: readonly (readonly [key: string, kind: ContentKind])[] = [
  ['callings', 'calling'], ['skills', 'skill'], ['moves', 'move'], ['statuses', 'status'], ['weathers', 'weather'],
  ['marks', 'mark'], ['spliceHalves', 'spliceHalf'], ['families', 'family'], ['looseEnds', 'looseEnd'], ['keeps', 'keep'],
  ['pulls', 'pull'], ['snarls', 'snarl'], ['encounters', 'encounter'], ['items', 'item'], ['traits', 'trait'], ['twins', 'twin'],
  ['materials', 'material'], ['recipes', 'recipe'], ['lootTables', 'lootTable'], ['knacks', 'knack'],
  ['buffs', 'condition'], ['conditions', 'condition'], ['origins', 'origin'], ['temperaments', 'temperament'], ['npcs', 'npc'],
  ['errands', 'errand'], ['stations', 'station'], ['campActions', 'campAction'], ['banter', 'banter'], ['scenes', 'scene'],
  ['camps', 'camp'], ['prompts', 'prompt'], ['oddJobs', 'oddJob'], ['quests', 'quest'], ['tending', 'tending'],
  ['traders', 'trader'], ['caches', 'cache'], ['pickLists', 'pickList'], ['lessons', 'lesson'], ['fallbackMaps', 'map'],
];

/**
 * Builds the lookup every engine function reads. Built-in statuses first, then core, then chapters by `chapter.index`.
 * Throws one Error that lists every duplicate id: that is a content bug for tests to catch, never a runtime state.
 */
export function buildIndex(core: CorePack, chapters: ChapterPack[]): ContentIndex {
  const kinds = new Map<string, Map<Id, unknown>>();
  const halves = new Map<string, SpliceHalfDef>();
  const lines = new Map<Id, string>();
  const duplicates: string[] = [];

  const add = (kind: ContentKind, def: { id: Id }): void => {
    let map = kinds.get(kind);
    if (!map) kinds.set(kind, (map = new Map()));
    if (map.has(def.id)) duplicates.push(`${kind} "${def.id}"`);
    else map.set(def.id, def);
  };
  const addPack = (pack: Record<string, unknown>): void => {
    for (const [key, kind] of LISTS) for (const def of arr(pack[key] as { id: Id }[] | undefined)) add(kind, def);
    for (const snarl of arr(pack.snarls as SnarlDef[] | undefined)) {
      if (!snarl.pull) continue;
      // The same pull may be listed on its own as well; only a different one under the same id is a mistake.
      const listed = kinds.get('pull')?.get(snarl.pull.id) as PullDef | undefined;
      if (!listed || canonical(listed) !== canonical(snarl.pull)) add('pull', snarl.pull);
    }
    const text = pack.lines as Record<Id, string> | undefined;
    if (text) for (const id of Object.keys(text)) lines.set(id, text[id]!);
  };

  for (const s of BUILTIN_STATUSES) add('status', s);
  addPack(core);
  const ordered = chapters.map((pack, i) => ({ pack, i })).sort((x, y) => x.pack.chapter.index - y.pack.chapter.index || x.i - y.i);
  for (const { pack } of ordered) {
    add('region', pack.region);
    add('chapter', pack.chapter);
    addPack(pack);
  }
  for (const h of arr(core.spliceHalves)) halves.set(h.calling + ':' + h.half, h);
  if (duplicates.length) throw new Error('rpg-engine: duplicate ids: ' + duplicates.join(', '));

  const t = core.tuning;
  const tuning: GearTuning = { ...GEAR, ...t?.gear };
  if (t?.upgradeRarityMult) tuning.upgradeRarityMult = t.upgradeRarityMult;
  if (t?.breakDown) tuning.breakDown = t.breakDown;

  const need = <T>(kind: ContentKind) => (id: Id): T => {
    const def = kinds.get(kind)?.get(id);
    if (def === undefined) throw new RangeError(`rpg-engine: no ${kind} "${id}"`);
    return def as T;
  };
  return {
    contentV: core.contentV,
    tuning,
    calling: need('calling'), skill: need('skill'), looseEnd: need('looseEnd'), snarl: need('snarl'), encounter: need('encounter'),
    item: need('item'), recipe: need('recipe'), scene: need('scene'), chapter: need('chapter'), region: need('region'),
    move: need('move'), status: need('status'), weather: need('weather'), pull: need('pull'), npc: need('npc'),
    trait: need('trait'), twin: need('twin'), lootTable: need('lootTable'), knack: need('knack'),
    condition: need<ConditionDef>('condition'), errand: need('errand'),
    spliceHalf: (calling: CallingId, half: 'open' | 'finish') => {
      const def = halves.get(calling + ':' + half);
      if (!def) throw new RangeError(`rpg-engine: no spliceHalf "${calling}:${half}"`);
      return def;
    },
    line: (id) => lines.get(id),
    has: (kind, id) => kinds.get(kind)?.has(id) ?? false,
    get: <T = unknown>(kind: ContentKind, id: Id) => kinds.get(kind)?.get(id) as T | undefined,
    all: (kind) => Array.from(kinds.get(kind)?.values() ?? []),
  };
}
