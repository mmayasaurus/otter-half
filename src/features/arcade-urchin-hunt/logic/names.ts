// Every pool gets a name from its seed, so both phones agree on it without storing it.
import { rng } from '@/core/gamekit';
import { POOL_ADJECTIVES, POOL_NOUNS } from '../content/copy';

export function poolName(seed: number): string {
  const s = seed >>> 0;
  return `${POOL_ADJECTIVES[s % POOL_ADJECTIVES.length]!} ${POOL_NOUNS[(s >>> 8) % POOL_NOUNS.length]!}`;
}

/** Picks a line for a moment; seeded, and never part of the game state. */
export function pickLine(lines: readonly string[], seed: number, moment: string | number): string {
  return lines[rng(seed >>> 0).fork(`cosmetic:${moment}`).int(0, lines.length - 1)]!;
}

/** Fills {name}-style slots; an unknown slot is left out. "A 8" reads "An 8". */
export function fillLine(line: string, slots: Record<string, string | number>): string {
  const filled = line.replace(/\b(a) \{(\w+)\}/gi, (_, a: string, key: string) => `${a}${slots[key] === 8 ? 'n' : ''} {${key}}`);
  return filled.replace(/\{(\w+)\}/g, (_, key: string) => String(slots[key] ?? ''));
}
