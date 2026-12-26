import { fmt } from '@/kits/rpg-ui';

const SLOT = /\{([A-Za-z0-9_]+)/g;
/** Names into a pack's line. null when it asks for something nobody here can fill in: such a line is left out. */
export function sayNames(text: string, names: { a: string; b: string }): string | null {
  if ([...text.matchAll(SLOT)].some((m) => m[1] !== 'a' && m[1] !== 'b')) return null;
  return fmt(text, names);
}
