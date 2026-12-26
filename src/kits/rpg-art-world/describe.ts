// Words for every picture: labels and the text descriptions screen readers get. Plain, present tense, no judgement.
import type { Id, MarkId } from '@/kits/rpg-engine';
import { REGION_IDS, clampInt, knotStage } from './geom';
import { own, resolveFamily, resolveNpc, resolveRegion, resolveSnarl, resolveWeather, uniqueIds, STATION_IDS } from './ids';
import type {
  CastId, FamilyId, FolkSpecies, FrayMood, LooseEndMood, NpcExpression, RegionId, SnarlArtId, StationArtId, WeatherId, WorldMapProps,
} from './types';

export const REGION_LABELS: Record<RegionId, string> = {
  'pebble-harbor': 'Pebble Harbor',
  'greenhush': 'Greenhush',
  'the-mutterings': 'The Mutterings',
  'tin-whistle-cliffs': 'Tin Whistle Cliffs',
  'ledger-shoals': 'Ledger Shoals',
  'emberglass-springs': 'Emberglass Springs',
  'the-becalm': 'The Becalm',
  'winterline': 'Winterline',
  'belowdecks': 'Belowdecks',
  'the-first-mooring': 'The First Mooring',
};
const REGION_LINES: Record<RegionId, string> = {
  'pebble-harbor': 'a sandy harbor with a teal sea and a long brick-red roof',
  'greenhush': 'tall kelp in bottle green with gold light coming down',
  'the-mutterings': 'a slate-dark marsh with lilac fog and small yellow lights',
  'tin-whistle-cliffs': 'chalk cliffs under a bright sky, with red bunting',
  'ledger-shoals': 'leaning shelves half under sepia water',
  'emberglass-springs': 'black sand, turquoise pools and rising steam',
  'the-becalm': 'pink sky over water so still it mirrors everything',
  'winterline': 'mint ice floes on a navy sea under pink light',
  'belowdecks': 'a dark trench lit by small cyan lamps',
  'the-first-mooring': 'great pale roots in deep teal water',
};
const WEATHER_WORDS: Record<WeatherId, string> = {
  fog: 'Fog', drizzle: 'Drizzle', gusts: 'Gusts', sunbreak: 'Sun breaking through', flurry: 'A flurry of snow', fireflies: 'Fireflies',
};
export const MARK_LABELS: Record<MarkId, string> = {
  soaked: 'Soaked', warmed: 'Warmed', snagged: 'Snagged', dizzy: 'Dizzy', listening: 'Listening', lit: 'Lit',
};
export const FAMILY_LABELS: Record<FamilyId, string> = {
  'ravels': 'Ravel', 'left-behinds': 'Left-Behind', 'murmurs': 'Murmur', 'squalls': 'Squall',
  'clingers': 'Clinger', 'dawdles': 'Dawdle', 'reruns': 'Rerun', 'tin-things': 'Tin Thing',
};
const MOOD_WORDS: Record<LooseEndMood, string> = {
  'tangled': 'in a tangle',
  'wary': 'keeping a wary eye on you',
  'winding-up': 'winding up for something',
  'settling': 'coming undone and relaxing',
  'settled': 'settled and content',
};
const SNARL_WORDS: Record<SnarlArtId, { label: string; looks: string; center: string }> = {
  'harbor-knot': { label: 'The Harbor Knot', looks: 'a ball of mooring rope with a ferry funnel poking out', center: 'a borrowed ladder' },
  'overgrowth': { label: 'The Overgrowth', looks: 'a wall of kelp with one small lit window', center: 'a planting notebook' },
  'rumor': { label: 'The Rumor', looks: 'a speech bubble the size of a house', center: 'a few true words' },
  'return-to-sender': { label: 'Return to Sender', looks: 'a slow whirl of envelopes', center: 'one unposted letter' },
  'misfile': { label: 'The Misfile', looks: 'a wall of card drawers with every label askew', center: 'two small wrapped parcels' },
  'cold-shoulder': { label: 'The Cold Shoulder', looks: 'two shoulders of ice, back to back, with a line of frost between them', center: 'one folded blanket, big enough for two' },
  'rut': { label: 'The Rut', looks: 'a perfectly round current with small boats going round it', center: 'two mugs on a tray' },
  'long-quiet': { label: 'The Long Quiet', looks: 'a bank of fog between two small ice floes', center: 'two lanterns facing each other' },
  'unsaid': { label: 'The Unsaid', looks: 'a tall, soft shape made of folded notes', center: 'a paper boat with writing on it' },
};
/** A Snarl nobody has named. */
const ANY_SNARL = { label: 'A Snarl', looks: 'a great tangle of line', center: 'a plain coil of rope' };

export const CAST_WORDS: Record<CastId, { name: string; species: string; prop: string }> = {
  'marigold-bilge': { name: 'Marigold Bilge', species: 'a heron', prop: 'a dented ladle' },
  'dabble': { name: 'Dabble', species: 'a duckling', prop: 'an oversized quill' },
  'barnaby-crank': { name: 'Barnaby Crank', species: 'a hermit crab', prop: 'a shop awning on his shell' },
  'oona-tack': { name: 'Oona Tack', species: 'a pelican', prop: 'a captain\'s cap worn at an angle' },
  'sorrel-quay': { name: 'Sorrel Quay', species: 'a sea lion', prop: 'a neat bow tie and a leaflet' },
  'postmaster-hawser': { name: 'Postmaster Hawser', species: 'a puffin', prop: 'a rubber stamp at the ready' },
  'bosun-thistle': { name: 'Bosun Thistle', species: 'a sandpiper', prop: 'a measuring tape' },
  'hale-oarlock': { name: 'Hale Oarlock', species: 'an old otter', prop: 'a wide gray muzzle and a coil of line' },
  'hartley-splice': { name: 'Hartley Splice', species: 'an old otter', prop: 'round glasses and a lantern' },
};
const FOLK_WORDS: Record<FolkSpecies, string> = {
  urchin: 'an urchin', frog: 'a frog', puffin: 'a puffin', gull: 'a gull', crab: 'a crab', newt: 'a newt', seal: 'a seal', angler: 'an anglerfish', turtle: 'a sea turtle',
};
export const EXTRA_WORDS = { 1: 'a scarf', 2: 'a flat cap', 3: 'round spectacles', 4: 'a satchel' } as const;
const FACE_WORDS: Record<NpcExpression, string> = { plain: '', pleased: ', looking pleased', huffy: ', looking huffy', moved: ', looking moved' };
const FRAY_WORDS: Record<FrayMood, string> = {
  bouncy: 'bouncing on the spot',
  holding: 'leaning back and holding the line',
  tangled: 'tied in a loop and waving',
  proud: 'standing very proud',
  asleep: 'curled up asleep',
};
export const STATION_LABELS: Record<StationArtId, string> = {
  'workbench': 'Workbench', 'galley': 'Galley', 'chart-table': 'Chart Table', 'glasshouse': 'Glasshouse', 'bunkroom': 'Bunkroom', 'hearth': 'Hearth',
};
/** Reading order of the stations, as everywhere else in the Adventure. */
const STATION_ORDER: readonly StationArtId[] = ['workbench', 'galley', 'chart-table', 'glasshouse', 'bunkroom', 'hearth'];

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const and = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
export const regionLabel = (id: Id): string => {
  const r = resolveRegion(id);
  return r ? REGION_LABELS[r] : 'An uncharted shore';
};

export function describeLooseEnd(p: { family: Id; mood: LooseEndMood; name?: string; marks?: MarkId[] }): string {
  const f = resolveFamily(p.family);
  const kind = `a ${f ? FAMILY_LABELS[f] : 'Loose End'}`;
  const who = p.name ? `${p.name}, ${kind}` : cap(kind);
  const marks = p.marks?.length ? ` Marks: ${p.marks.map((m) => own(MARK_LABELS, m) ?? 'Unknown').join(', ')}.` : '';
  return `${who}, ${own(MOOD_WORDS, p.mood) ?? MOOD_WORDS.tangled}.${marks}`;
}

export function describeSnarl(p: { snarlId: Id; knots: { need: MarkId | 'any'; untied: boolean }[]; staggered?: boolean; settled?: boolean; name?: string }): string {
  const s = resolveSnarl(p.snarlId);
  const w = (s && SNARL_WORDS[s]) || ANY_SNARL;
  const label = p.name || w.label;
  if (p.settled) return `${label}, settled and content. At its heart: ${w.center}.`;
  const lead = p.staggered ? `${label} is off balance and has gone slack.` : `${label}: ${w.looks}, wound around ${w.center}.`;
  const knots = p.knots.map((k) => `${k.need === 'any' ? 'Any mark' : own(MARK_LABELS, k.need) ?? 'Any mark'}, ${k.untied ? 'untied' : 'tied'}.`);
  return knots.length ? `${lead} Knots: ${knots.join(' ')}` : lead;
}
export function describeSnarlCenter(snarlId: Id): string {
  const s = resolveSnarl(snarlId);
  return `${cap(((s && SNARL_WORDS[s]) || ANY_SNARL).center)}.`;
}

export function describeFray(mood: FrayMood): string {
  return `Fray, a small rope-end, ${own(FRAY_WORDS, mood) ?? FRAY_WORDS.bouncy}.`;
}

export function describeNpc(p: { npcId: Id; expression?: NpcExpression; name?: string }): string {
  const ref = resolveNpc(p.npcId);
  const face = own(FACE_WORDS, p.expression) ?? '';
  if (ref.kind === 'fray') return `${p.name || 'Fray'}, a small rope-end${face}.`;
  if (ref.kind === 'cast') {
    const c = CAST_WORDS[ref.id];
    return `${p.name || c.name}, ${c.species} with ${c.prop}${face}.`;
  }
  const kind = ref.kind === 'folk' ? FOLK_WORDS[ref.species] : 'an islander in a hood';
  const line = `${kind} with ${EXTRA_WORDS[ref.n]}${face}.`;
  return p.name ? `${p.name}, ${line}` : cap(line);
}
/** Short label for a visitor: a name if we know it, else what they are. */
export function npcLabel(npcId: Id): string {
  const ref = resolveNpc(npcId);
  if (ref.kind === 'cast') return CAST_WORDS[ref.id].name;
  if (ref.kind === 'fray') return 'Fray';
  return ref.kind === 'folk' ? FOLK_WORDS[ref.species] : 'an islander';
}

export function describeBackdrop(p: { regionId: Id; weather?: Id }): string {
  const r = resolveRegion(p.regionId);
  const w = resolveWeather(p.weather);
  return `${regionLabel(p.regionId)}: ${r ? REGION_LINES[r] : 'sand and a teal sea'}.${w ? ` ${WEATHER_WORDS[w]}.` : ''}`;
}

export const islandName = (i: { regionId: Id; name?: string }): string => i.name || regionLabel(i.regionId);
/** Islands the map can draw: known regions, first of each, under their short ids. `given` is the id as the caller wrote it. */
export function knownIslands<T extends { regionId: Id }>(islands: readonly T[]): (T & { regionId: RegionId; given: Id })[] {
  const seen = new Set<Id>();
  return islands.flatMap((i) => {
    const regionId = resolveRegion(i.regionId);
    if (!regionId || seen.has(regionId)) return [];
    seen.add(regionId);
    return [{ ...i, regionId, given: i.regionId }];
  });
}
/** Lines between two islands that are on the map, first of each. */
export function knownLines<T extends { from: Id; to: Id }>(lines: readonly T[], islands: readonly { regionId: Id }[]): (T & { from: RegionId; to: RegionId; given: [Id, Id] })[] {
  const seen = new Set<string>();
  return lines.flatMap((l) => {
    const [from, to] = [resolveRegion(l.from), resolveRegion(l.to)];
    if (!from || !to || from === to || seen.has(`${from}>${to}`) || ![from, to].every((id) => islands.some((i) => i.regionId === id))) return [];
    seen.add(`${from}>${to}`);
    return [{ ...l, from, to, given: [l.from, l.to] as [Id, Id] }];
  });
}

export function describeWorldMap(p: Pick<WorldMapProps, 'islands' | 'lines' | 'stars'>): string {
  const islands = knownIslands(p.islands);
  const here = islands.find((i) => i.state === 'current');
  const tied = islands.filter((i) => i.state === 'tied').map(islandName);
  const flags = islands.filter((i) => i.state === 'tied' && i.flag).map(islandName);
  const drawn = knownLines(p.lines, islands);
  return [
    'The Gentle Latitudes at night.',
    `${drawn.filter((l) => l.tied).length} of ${drawn.length} lines are lit.`,
    here && `You are at ${islandName(here)}.`,
    tied.length > 0 && `Tied: ${tied.join(', ')}.`,
    flags.length > 0 && `${and(flags)} ${flags.length === 1 ? 'has a flag' : 'have flags'} up.`,
    p.stars.length > 0 && `Stars: ${p.stars.map((s) => s.name).join(', ')}.`,
  ].filter(Boolean).join(' ');
}

export function describeCamp(p: {
  regionId: Id; kettle: string; guests?: Id[]; frayHolds?: boolean; frayHoldsSeat?: 'a' | 'b'; aName?: string; bName?: string; hasB: boolean;
}): string {
  const names = { a: p.aName, b: p.bName };
  const visitors = uniqueIds(p.guests ?? []).map(npcLabel);
  let who: string;
  if (!p.hasB) who = `${p.aName || 'One Tender'} sits by the fire. Fray sits close by, next to a rolled-up bedroll.`;
  else if (p.frayHolds) {
    const away = p.frayHoldsSeat ?? 'b';
    const here = away === 'a' ? 'b' : 'a';
    who = `${names[here] || 'One Tender'} sits by the fire. Fray is keeping ${names[away] ? `${names[away]}'s` : 'the other'} bedroll warm.`;
  } else {
    const pair = p.aName && p.bName ? `${p.aName} and ${p.bName}` : 'Two Tenders';
    who = `${pair} sit by the fire with their bedrolls tied together.`;
  }
  const kettle = p.kettle === 'whistling' || p.kettle === 'warming' ? p.kettle : 'cold';
  const visiting = visitors.length ? ` ${cap(and(visitors))} ${visitors.length === 1 ? 'is' : 'are'} visiting.` : '';
  return `Kettle stop at ${resolveRegion(p.regionId) ? regionLabel(p.regionId) : 'an uncharted shore'}. ${who} The kettle is ${kettle}.${visiting}`;
}

export const stationLevel = (stations: Record<string, number>, id: StationArtId): number => clampInt(stations[id], 1, 5, 1);
export function describeRopewalk(p: { stations: Record<string, number>; guests: Id[] }): string {
  const levels = STATION_ORDER.map((id) => `${STATION_LABELS[id]} level ${stationLevel(p.stations, id)}`).join(', ');
  const visitors = uniqueIds(p.guests).map(npcLabel);
  return `The Ropewalk. ${levels}.${visitors.length ? ` Staying over: ${visitors.join(', ')}.` : ''}`;
}

const PULL_WORDS = ['slack', 'tightening', 'almost snug', 'snug'] as const;
/** Words change in four steps, so a screen reader is not read a new number on every frame. */
const pullWord = (v: number): string => (v >= 100 ? 'snug' : PULL_WORDS[Math.min(2, knotStage(Number.isNaN(v) ? 0 : v))]!);
export function describeMooring(p: { regionId: Id; ends: { a: number; b: number }; lit?: boolean }): string {
  const place = resolveRegion(p.regionId) ? regionLabel(p.regionId) : 'an uncharted shore';
  if (p.lit) return `The Mooring at ${place}, tied and glowing.`;
  return `The Mooring at ${place}. The left end is ${pullWord(p.ends.a)}, the right end is ${pullWord(p.ends.b)}.`;
}
export { REGION_IDS, STATION_IDS };
