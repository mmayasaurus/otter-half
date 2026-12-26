import type { Id } from '@/kits/rpg-engine';
import { ALIASES, gearIds } from './gear-index';
import { POSES } from './types';

/** Bumped whenever ids are added or a drawn id changes meaning. */
export const ART_V: number = 2;

export const CALLINGS = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'] as const;
export const MARKS = ['soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit'] as const;
export const NODE_KINDS = ['untangle', 'knotty', 'scene', 'camp', 'trader', 'cache', 'snarl', 'tieup'] as const;
export const FX_KINDS = ['splash', 'glow', 'spark', 'knot-undo', 'line-light', 'shell-crack', 'confetti'] as const;
export const MATERIALS = ['spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt'] as const;
/** The first 20 are drawn; the rest show the open paw in the right roundel until they are. */
export const GLYPHS = [
  'basic', 'guard', 'rally', 'wave', 'current', 'step-in', 'loop', 'flick', 'sidestep', 'cloud', 'gust', 'mist', 'brew',
  'poultice', 'beam', 'song', 'decoy', 'snare', 'tug', 'splice',
  'shield-plank', 'rope-crack', 'drizzle', 'sunbreak', 'kelp-wrap', 'steam', 'flare', 'dazzle', 'spring', 'pulley', 'soothe',
  'listen', 'coax', 'hitch', 'whip', 'belay',
] as const;
const KINS = ['otter', 'hare', 'stoat', 'heron', 'seal', 'newt'];

export const ART_INDEX: { gear: readonly Id[]; skill: readonly Id[]; material: readonly Id[] } = /* @__PURE__ */ (() => ({
  gear: gearIds().sort(),
  skill: GLYPHS.flatMap((g) => [`sk-${g}`, ...CALLINGS.map((c) => `sk-${g}-${c}`)]).sort(),
  material: MATERIALS.map((m) => `mat-${m}`).sort(),
}))();

/** Every id content may refer to: sorted, unique, permanent. */
export const ART_IDS: readonly Id[] = /* @__PURE__ */ (() => [...new Set([
  ...ART_INDEX.gear, ...ART_INDEX.skill, ...ART_INDEX.material,
  ...MARKS.map((m) => `mark-${m}`), ...CALLINGS.map((c) => `crest-${c}`), ...NODE_KINDS.map((k) => `node-${k}`),
  ...FX_KINDS.map((k) => `fx-${k}`), ...KINS.map((k) => `kin-${k}`), ...POSES.map((p) => `pose-${p}`),
])].sort())();

export function hasArt(id: Id): boolean {
  return ART_IDS.includes(id) || Object.hasOwn(ALIASES, id);
}
