// Colours. Integer maths only, so every phone and every test gets the same hex string.
import type { Id } from '@/kits/rpg-engine';
import { resolveRegion } from './ids';
import type { CastId, FamilyId, FolkSpecies, MotifId, RegionId } from './types';

/** The one shared lantern amber: on screen it always means "tied, warm or done". */
export const AMBER = '#F2A93B';
/** Outlines and eyes. */
export const INK = '#26323B';
/** Sticker rim, and labels on night scenes. */
export const PAPER = '#FBF3E0';
export const NIGHT_SEA = '#0F3A44';
export const NIGHT_SKY = '#0B2430';
export const LINE_SLACK = '#8FA3A8';
/** Rope: Fray, the Mooring, the tie between two bedrolls. */
export const ROPE = '#D9B77E';
export const ROPE_SHADE = '#B8935A';
export const WOOD = '#8A6246';
export const WOOD_DARK = '#5F4334';

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Per channel: floor((x * (100 - pct) + y * pct) / 100). */
export function mix(x: string, y: string, pct: number): string {
  const a = channels(x);
  const b = channels(y);
  const out = a.map((v, i) => Math.floor((v * (100 - pct) + b[i]! * pct) / 100));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** Perceived lightness, 0 to 255. */
export function luma(hex: string): number {
  const [r, g, b] = channels(hex);
  return Math.floor((299 * r + 587 * g + 114 * b) / 1000);
}

export const shadeOf = (body: string): string => mix(body, INK, 22);

export interface RegionPalette { a: string; b: string; c: string; amber: string; motif: Id }

const region = (a: string, b: string, c: string, motif: MotifId): RegionPalette => ({ a, b, c, amber: AMBER, motif });

/** a is the field, b the forms, c the accent. */
export const REGION_COLORS: Record<RegionId, RegionPalette> = {
  'pebble-harbor': region('#E9D6AE', '#3E9C98', '#B5533C', 'pebbles'),
  'greenhush': region('#2F6B4F', '#1F3F66', '#E8C860', 'fronds'),
  'the-mutterings': region('#4C5870', '#B9A6D9', '#F0E27A', 'reeds'),
  'tin-whistle-cliffs': region('#8CC6E8', '#F4F1E8', '#D2463C', 'bunting'),
  'ledger-shoals': region('#C9A77C', '#2D3F73', '#EE7F6B', 'shelves'),
  'emberglass-springs': region('#2E2A2B', '#45C2B8', '#E8763A', 'steam'),
  'the-becalm': region('#F3C6C4', '#FAF7F2', '#A9B4BD', 'ripples'),
  'winterline': region('#1D2C54', '#A8E3CF', '#F29AC2', 'floes'),
  'belowdecks': region('#15131C', '#C2377F', '#4FD8E6', 'lamps'),
  'the-first-mooring': region('#0F4A50', '#EFE8D8', '#D98A1F', 'roots'),
};
export const REGION_PALETTES: Record<Id, RegionPalette> = REGION_COLORS;

export function regionPalette(regionId: Id): RegionPalette {
  return REGION_COLORS[resolveRegion(regionId) ?? 'pebble-harbor'];
}

/** The lightest of a, b and c: how an island reads on the night sea. */
export function islandFill(regionId: Id): string {
  const { a, b, c } = regionPalette(regionId);
  return [a, b, c].reduce((best, x) => (luma(x) > luma(best) ? x : best));
}

/** The flat stage band of the battle backdrop: always clearly apart from the field. */
export function stageColor(field: string): string {
  return luma(field) < 110 ? mix(field, PAPER, 35) : mix(field, INK, 12);
}

export interface FamilyColors { bodies: [string, string, string, string]; detail: string }
export const FAMILY_COLORS: Record<FamilyId, FamilyColors> = {
  'ravels': { bodies: ['#D9B77E', '#C99A5B', '#B07A4A', '#8C5E3C'], detail: '#F4E6C3' },
  'left-behinds': { bodies: ['#7FA8D9', '#5F8FCB', '#4A6FB0', '#3B548C'], detail: '#F2EFE6' },
  'murmurs': { bodies: ['#F7D9C4', '#F2B9A0', '#E8937E', '#C96A5F'], detail: '#FFF6EC' },
  'squalls': { bodies: ['#C9D6E2', '#A9BCD0', '#8798B8', '#66709A'], detail: '#E8F1F7' },
  'clingers': { bodies: ['#B7C9A6', '#93B089', '#6F946F', '#4F7459'], detail: '#E9E2C8' },
  'dawdles': { bodies: ['#E3B7C8', '#D195B4', '#B8749F', '#935985'], detail: '#F4E3D0' },
  'reruns': { bodies: ['#9FD9CF', '#72C4BA', '#4AA59F', '#337F82'], detail: '#EAF7F2' },
  'tin-things': { bodies: ['#C8CED3', '#A7B1B8', '#87939C', '#66727C'], detail: '#C9774B' },
};
/** The body of a family this build has never heard of. */
export const NEUTRAL_BODY = '#A9B8A6';

export interface PersonColors { body: string; second: string; prop: string }
export const CAST_COLORS: Record<CastId, PersonColors> = {
  'marigold-bilge': { body: '#8FA7B3', second: '#F1EEE4', prop: '#C9774B' },
  'dabble': { body: '#F4D35E', second: '#F2A65A', prop: '#F1EEE4' },
  'barnaby-crank': { body: '#E07A5F', second: '#D9C7A3', prop: '#B5533C' },
  'oona-tack': { body: '#F6F1E7', second: '#F2B05E', prop: '#2F4B6E' },
  'sorrel-quay': { body: '#7A6657', second: '#B9A493', prop: '#3E9C98' },
  'postmaster-hawser': { body: '#2E3440', second: '#F6F1E7', prop: '#D2463C' },
  'bosun-thistle': { body: '#C2A27A', second: '#F3EBDD', prop: '#E8C860' },
  'hale-oarlock': { body: '#8C6A52', second: '#DDD8CE', prop: '#D9B77E' },
  'hartley-splice': { body: '#A98F78', second: '#F3EFE6', prop: '#F2A93B' },
};

/** Four tints per species, chosen to sit inside that species' home region. */
export const FOLK_TINTS: Record<FolkSpecies, { bodies: [string, string, string, string]; second: string; props: [string, string, string, string] }> = {
  urchin: { bodies: ['#8E6FA8', '#B5687A', '#5F7FA8', '#A8744F'], second: '#F1E3CF', props: ['#3E9C98', '#B5533C', '#E9D6AE', '#E8C860'] },
  frog: { bodies: ['#7FAE5E', '#5E9A78', '#B3A04C', '#8C9FBF'], second: '#EDE8C4', props: ['#E8C860', '#4C5870', '#B9A6D9', '#B5533C'] },
  puffin: { bodies: ['#3A4356', '#4A3F4C', '#34505A', '#54503F'], second: '#F4EFE4', props: ['#D2463C', '#8CC6E8', '#E8C860', '#3E9C98'] },
  gull: { bodies: ['#EDEBE4', '#DCE3E8', '#F0E0CF', '#D5DDD2'], second: '#8E9BA6', props: ['#D2463C', '#2F4B6E', '#3E9C98', '#A8744F'] },
  crab: { bodies: ['#D9694F', '#E39A5A', '#C25B72', '#5E8FA3'], second: '#F3DCC0', props: ['#2D3F73', '#3E9C98', '#F1EEE4', '#8A6246'] },
  newt: { bodies: ['#DDB04E', '#4F97A3', '#8FB05E', '#A58FA0'], second: '#F4E2D0', props: ['#B5533C', '#E8C860', '#3E6F9C', '#2F8F88'] },
  seal: { bodies: ['#9FB3C6', '#B8A898', '#7F8AA3', '#D3D9DE'], second: '#F6F1E7', props: ['#D2463C', '#3E9C98', '#F29AC2', '#2F4B6E'] },
  angler: { bodies: ['#8A6BA0', '#5B8696', '#A8607F', '#6C78A8'], second: '#CDEFF0', props: ['#E8C860', '#F29AC2', '#E9D6AE', '#E07A5F'] },
  turtle: { bodies: ['#7F9F6A', '#6FA39A', '#A3A064', '#8C97A8'], second: '#DCC9A0', props: ['#B5533C', '#2F4B6E', '#3E9C98', '#E8C860'] },
};
/** A person this build has never met: four calm coats, picked from the id. */
export const ISLANDER_TINTS = {
  bodies: ['#6F8F8A', '#8A7896', '#A88468', '#7088A3'] as const,
  second: '#EBD9C2',
  props: ['#E8C860', '#3E9C98', '#B5533C', '#F1EEE4'] as const,
};
