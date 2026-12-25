// Three ready-made otters, offered when no otter creator is registered. `fur` and `belly` are what the server
// and the avatar need; the other fields follow the pet domain's look so it can refine the same otter later.
import type { OtterLook } from '@/core/sdk';

export interface OtterPreset { id: string; name: string; line: string; look: OtterLook }

export const PRESETS: readonly OtterPreset[] = [
  {
    id: 'mossy', name: 'Mossy', line: 'Round eyes, big ideas',
    look: { fur: '#6f8a4a', belly: '#eff3d3', eyes: 'round', pattern: 'tuft', coat: 'kelp', muzzle: 'cream', whiskers: 'short', cheeks: 'none' },
  },
  {
    id: 'biscuit', name: 'Biscuit', line: 'Freckled and up early',
    look: { fur: '#c88c42', belly: '#fcebc8', eyes: 'sparkle', pattern: 'freckles', coat: 'sand', muzzle: 'pale', whiskers: 'long', cheeks: 'freckles' },
  },
  {
    id: 'drizzle', name: 'Drizzle', line: 'Fond of rain and naps',
    look: { fur: '#5f707b', belly: '#e4e9e6', eyes: 'sleepy', pattern: 'rosy', coat: 'storm', muzzle: 'silver', whiskers: 'curly', cheeks: 'blush' },
  },
];

/** A look the avatar can draw, whatever was stored. */
export function asLook(value: unknown): OtterLook {
  const v = value as Partial<OtterLook> | null | undefined;
  return v && typeof v.fur === 'string' && typeof v.belly === 'string' ? (v as OtterLook) : PRESETS[0].look;
}
