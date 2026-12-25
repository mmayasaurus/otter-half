// Small text helpers: a stable pick from a pool, and {tokens}. Pure.
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const pick = <T>(pool: readonly T[], seed: string): T => pool[hash(seed) % pool.length];
/** A steady number in 0..1 for one stalk and one purpose. */
export const seeded = (id: string, salt: string): number => (hash(`${salt}:${id}`) % 10_007) / 10_007;
export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
