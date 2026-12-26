// Which gear pictures exist: shapes, tints and labels, without any path data (that is shapes/gear.ts).
import type { Id, Slot } from '@/kits/rpg-engine';
import type { GearArtInfo } from './types';

export type TintClass = 'wood' | 'rope' | 'cloth' | 'metal' | 'keepsake' | 'signal';
export type VisibleSlot = Exclude<Slot, 'memento'>;

/** shape: slot, label, tint class. */
export const GEAR_SHAPES: Record<Id, readonly [Slot, string, TintClass]> = {
  'oar': ['tool', 'oar', 'wood'], 'boathook': ['tool', 'boathook', 'wood'], 'barrel-lid': ['tool', 'barrel lid', 'wood'],
  'ladle': ['tool', 'ladle', 'wood'], 'block-hook': ['tool', 'block and hook', 'wood'],
  'heaving-line': ['tool', 'heaving line', 'rope'], 'windsock': ['tool', 'windsock', 'cloth'],
  'lantern-pole': ['tool', 'lantern pole', 'metal'],
  'scarf': ['garb', 'scarf', 'cloth'], 'gansey': ['garb', 'gansey', 'cloth'], 'slicker': ['garb', 'slicker', 'cloth'],
  'apron': ['garb', 'apron', 'cloth'], 'cork-vest': ['garb', 'cork vest', 'cloth'], 'cloak': ['garb', 'cloak', 'cloth'],
  'brim-hat': ['garb', 'brimmed hat', 'cloth'], 'glove': ['garb', 'glove', 'cloth'], 'mittens': ['garb', 'pair of mittens', 'cloth'],
  'slipper': ['garb', 'pair of slippers', 'cloth'], 'boots': ['garb', 'pair of boots', 'cloth'],
  'pendant': ['charm', 'pendant', 'metal'], 'pin': ['charm', 'pin', 'metal'], 'bell': ['charm', 'bell', 'metal'],
  'compass': ['charm', 'compass', 'metal'], 'doorknob': ['charm', 'doorknob', 'metal'], 'cup': ['charm', 'cup', 'metal'],
  'lamp': ['charm', 'signal lamp', 'signal'],
  'letter': ['memento', 'letter', 'keepsake'], 'pebble': ['memento', 'pebble', 'keepsake'],
  'ticket': ['memento', 'ticket stub', 'keepsake'], 'jar': ['memento', 'jar', 'keepsake'],
  'umbrella': ['memento', 'umbrella', 'keepsake'], 'matchbox': ['memento', 'matchbox', 'keepsake'],
  'whistle': ['memento', 'whistle', 'keepsake'], 'screw': ['memento', 'screw', 'keepsake'], 'rope-end': ['memento', 'rope end', 'keepsake'],
};

/** [g1 main material, g2 secondary, g3 detail]. The cloth tint `trim` takes the wearer's trim colour. */
export const TINTS: Record<TintClass, Record<Id, readonly [string, string, string]>> = {
  wood: { plain: ['#C79A62', '#8A5A32', '#E9D9B8'], tarred: ['#4A3B33', '#2B2320', '#B9A27E'],
    painted: ['#C9573F', '#8A5A32', '#F3E3C3'], seaworn: ['#9DA6A0', '#6C7672', '#DDE3DC'] },
  rope: { hemp: ['#C8A46A', '#8E6E3E', '#EBD9B0'], tarred: ['#514238', '#2E2622', '#A8916C'], dyed: ['#3E7A8C', '#24505E', '#E2B13C'] },
  cloth: { oat: ['#E6D8B8', '#B9A27E', '#8A5A32'], kelp: ['#5E8552', '#3C5A36', '#E2D7A8'], coral: ['#D8674F', '#9C3F2E', '#F6E3C8'],
    ink: ['#3A4F7A', '#24324F', '#D9B45A'], mustard: ['#D7A531', '#96701C', '#4A3B33'], trim: ['trim', 'trim', '#F3EBDD'] },
  metal: { brass: ['#D2A94A', '#8C6A22', '#FFF1C2'], pewter: ['#A9B0B6', '#6B737A', '#EEF2F4'], copper: ['#C77B4B', '#84482A', '#F7D9B8'] },
  keepsake: { plain: ['#EDE3CF', '#B9A27E', '#A8472F'], faded: ['#D9D2C4', '#9C9689', '#7C8A8C'], bright: ['#F6E7B8', '#D98A2B', '#2F7F86'] },
  signal: { red: ['#D2463C', '#8C6A22', '#FFE1D6'], green: ['#3E9A6B', '#8C6A22', '#DFF5DC'] },
};

/** Retired id -> its replacement. Ids are forever: never remove or reuse one, add a row here instead. */
export const ALIASES: Record<Id, Id> = {};

const PREFIX = 'gear-';

export function gearInfo(id: Id): GearArtInfo | undefined {
  const real = Object.hasOwn(ALIASES, id) ? ALIASES[id]! : id;
  if (typeof real !== 'string' || !real.startsWith(PREFIX)) return undefined;
  const cut = real.lastIndexOf('-');
  const shape = real.slice(PREFIX.length, cut);
  const tint = real.slice(cut + 1);
  if (!Object.hasOwn(GEAR_SHAPES, shape)) return undefined;
  const [slot, label, cls] = GEAR_SHAPES[shape]!;
  if (!Object.hasOwn(TINTS[cls], tint)) return undefined;
  return { id: real, slot, shape, tint, label: `${tint === 'trim' ? 'matching' : tint} ${label}`, onFigure: slot !== 'memento' };
}

export function gearIds(): Id[] {
  return Object.entries(GEAR_SHAPES).flatMap(([shape, [, , cls]]) => Object.keys(TINTS[cls]).map((tint) => `${PREFIX}${shape}-${tint}`));
}

/** At most one id per visible slot, first wins; mementos and unknown ids are skipped. */
export function pickGear(gearArt: readonly Id[]): Partial<Record<VisibleSlot, Id>> {
  const out: Partial<Record<VisibleSlot, Id>> = {};
  for (const id of gearArt) {
    const info = gearInfo(id);
    if (info && info.slot !== 'memento') out[info.slot] ??= info.id;
  }
  return out;
}
