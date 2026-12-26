import { hash32 } from '@/kits/rpg-engine';

/** The one non-token colour of the kit. Decorative: it is only ever mixed into a surface or a line. */
export function tintOf(regionId?: string, tint?: string): string | undefined {
  return tint ?? (regionId ? `hsl(${hash32(regionId) % 360} 42% 52%)` : undefined);
}
