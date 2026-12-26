// Art ids: what is drawn, what is planned, and how any incoming id finds its drawing. Ids are never renamed or reused.
import { hash32 } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';
import { isRegion } from './geom';
import type { CastId, FamilyId, FolkSpecies, RegionId, SnarlArtId, StationArtId, WeatherId } from './types';

export const FAMILY_IDS: readonly FamilyId[] = ['ravels', 'left-behinds', 'murmurs', 'squalls', 'clingers', 'dawdles', 'reruns', 'tin-things'];
export const SNARL_IDS: readonly SnarlArtId[] = ['harbor-knot', 'overgrowth', 'rumor', 'return-to-sender'];
export const CAST_IDS: readonly CastId[] = ['marigold-bilge', 'dabble', 'barnaby-crank', 'oona-tack', 'sorrel-quay', 'postmaster-hawser', 'bosun-thistle'];
export const FOLK_IDS: readonly FolkSpecies[] = ['urchin', 'frog', 'puffin', 'gull', 'crab'];
export const WEATHER_IDS: readonly WeatherId[] = ['fog', 'drizzle', 'gusts', 'sunbreak', 'flurry', 'fireflies'];
export const STATION_IDS: readonly StationArtId[] = ['chart-table', 'bunkroom', 'glasshouse', 'workbench', 'galley', 'hearth'];
/** Which centre object sits inside which Snarl; the last five are not drawn yet. */
export const CENTER_OF: Record<SnarlArtId, string> = {
  'harbor-knot': 'borrowed-ladder', 'overgrowth': 'planting-notes', 'rumor': 'true-words', 'return-to-sender': 'unposted-letter',
  'misfile': 'two-gifts', 'cold-shoulder': 'shared-blanket', 'rut': 'two-mugs', 'long-quiet': 'two-lanterns', 'unsaid': 'paper-boat',
};
/** A table entry by an id from outside. Only what the table itself holds counts: 'constructor' is not an art id. */
export const own = <T,>(table: Readonly<Record<string, T>>, id: string | undefined): T | undefined => (id !== undefined && Object.hasOwn(table, id) ? table[id] : undefined);

const REGIONS: readonly RegionId[] = ['pebble-harbor', 'greenhush', 'the-mutterings', 'tin-whistle-cliffs', 'ledger-shoals',
  'emberglass-springs', 'the-becalm', 'winterline', 'belowdecks', 'the-first-mooring'];
const PLANNED_SNARLS: readonly SnarlArtId[] = ['misfile', 'cold-shoulder', 'rut', 'long-quiet', 'unsaid'];
const folkIds = (species: readonly FolkSpecies[]): string[] => species.flatMap((s) => [1, 2, 3, 4].map((n) => `folk-${s}-${n}`));
const sorted = (ids: string[]): readonly Id[] => Object.freeze(ids.sort());

/** Drawn and shippable. */
export const WORLD_ART_IDS: readonly Id[] = sorted([
  ...FAMILY_IDS.map((f) => `le-${f}`),
  ...['sock', 'mitten', 'key', 'umbrella'].map((o) => `le-left-behinds-${o}`), ...['windup', 'alarm', 'thinker', 'kettle'].map((o) => `le-tin-things-${o}`),
  ...SNARL_IDS.map((s) => `snarl-${s}`), ...SNARL_IDS.map((s) => `center-${CENTER_OF[s]}`),
  ...CAST_IDS.map((c) => `npc-${c}`), 'npc-fray', ...folkIds(FOLK_IDS),
  ...REGIONS.map((r) => `region-${r}`), ...WEATHER_IDS.map((w) => `weather-${w}`), ...STATION_IDS.map((s) => `station-${s}`),
  'fray', 'camp', 'world-map', 'mooring-knot',
]);
/** Specified, accepted everywhere, not drawn yet: these show the documented fallback. */
export const WORLD_ART_PLANNED: readonly Id[] = sorted([
  ...PLANNED_SNARLS.map((s) => `snarl-${s}`), ...PLANNED_SNARLS.map((s) => `center-${CENTER_OF[s]}`),
  'npc-hale-oarlock', 'npc-hartley-splice', ...folkIds(['newt', 'seal', 'angler']),
]);
const DRAWN = new Set(WORLD_ART_IDS);
const PLANNED = new Set(WORLD_ART_PLANNED);
export const hasWorldArt = (id: Id): boolean => DRAWN.has(id);

const warned = new Set<string>();
/** One line per unknown id, in development only. Planned ids are expected, so they stay quiet. */
export function warnUnknown(kind: string, id: Id): void {
  if (!import.meta.env.DEV || PLANNED.has(id) || PLANNED.has(`${kind}-${id}`) || warned.has(`${kind}:${id}`)) return;
  warned.add(`${kind}:${id}`);
  console.warn(`[rpg-art-world] no ${kind} art for "${id}"; drawing the fallback.`);
}

const bare = (id: Id, prefix: string): string => (id.startsWith(prefix) ? id.slice(prefix.length) : id);

export function resolveFamily(id: Id): FamilyId | null {
  const f = bare(id, 'le-');
  const name = f === 'frays' ? 'ravels' : f;
  return (FAMILY_IDS as readonly string[]).includes(name) ? (name as FamilyId) : null;
}

/** Definitions whose object is fixed by their name, for callers that do not pass `art`. */
const DEF_VARIANTS: Record<string, string> = {
  'odd-sock': 'sock', 'lone-mitten': 'mitten', 'key-to-nothing': 'key', 'umbrella-in-june': 'umbrella',
  'wind-up-worry': 'windup', 'alarm-cluck': 'alarm', 'overthinker': 'thinker', 'kettle-left-on': 'kettle',
};

/** The object variant for a family: from the art id, else from the definition id, else null (the family default). */
export function resolveVariant(family: FamilyId, variants: readonly string[], art: Id | undefined, defId: Id): string | null {
  const prefix = `le-${family}-`;
  const aliased = art?.replace(/^le-frays(?=-|$)/, 'le-ravels');
  const fromArt = aliased?.startsWith(prefix) ? aliased.slice(prefix.length) : undefined;
  const pick = fromArt ?? (art && aliased !== `le-${family}` ? undefined : own(DEF_VARIANTS, defId.replace(/^(ch\d+-)?(le-)?/, '')));
  return pick && variants.includes(pick) ? pick : null;
}

export function resolveSnarl(id: Id): SnarlArtId | null {
  const s = bare(id, 'snarl-');
  const byCenter = SNARL_IDS.find((k) => `center-${CENTER_OF[k]}` === id);
  return byCenter ?? ((SNARL_IDS as readonly string[]).includes(s) ? (s as SnarlArtId) : null);
}

export type NpcRef =
  | { kind: 'cast'; id: CastId } | { kind: 'folk'; species: FolkSpecies; n: 1 | 2 | 3 | 4 } | { kind: 'fray' }
  | { kind: 'islander'; tint: 0 | 1 | 2 | 3; n: 1 | 2 | 3 | 4 };
export function resolveNpc(id: Id): NpcRef {
  const name = bare(id, 'npc-');
  if (name === 'fray') return { kind: 'fray' };
  if ((CAST_IDS as readonly string[]).includes(name)) return { kind: 'cast', id: name as CastId };
  const folk = /^folk-([a-z]+)-([1-4])$/.exec(id);
  if (folk && (FOLK_IDS as readonly string[]).includes(folk[1]!)) {
    return { kind: 'folk', species: folk[1] as FolkSpecies, n: Number(folk[2]) as 1 | 2 | 3 | 4 };
  }
  const h = hash32(id);
  return { kind: 'islander', tint: (h % 4) as 0 | 1 | 2 | 3, n: (((h >>> 8) % 4) + 1) as 1 | 2 | 3 | 4 };
}

export function resolveRegion(id: Id): RegionId | null {
  const r = bare(id, 'region-');
  return isRegion(r) ? r : null;
}
export function resolveWeather(id: Id | undefined): WeatherId | null {
  const w = id === undefined ? '' : bare(id, 'weather-');
  return (WEATHER_IDS as readonly string[]).includes(w) ? (w as WeatherId) : null;
}
/** The first of each id, in order. */
export const uniqueIds = (ids: readonly Id[]): Id[] => [...new Set(ids)];
