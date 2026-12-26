const told = new Set<string>();
/** One console warning per message, in dev builds only. */
export function warnOnce(message: string): void {
  if (!import.meta.env.DEV || told.has(message)) return;
  told.add(message);
  console.warn(`rpg-ui: ${message}`);
}

/** Whole number inside [lo, hi]. NaN counts as 0. */
export function whole(value: number, lo = 0, hi = Number.MAX_SAFE_INTEGER): number {
  if (Number.isNaN(value)) warnOnce('a number prop is NaN; showing 0');
  return Math.min(hi, Math.max(lo, Math.floor(Number.isNaN(value) ? 0 : value)));
}

export const pct = (part: number, all: number): number => (all > 0 ? (100 * part) / all : 0);
/** 'spare-line' → 'Spare Line' */
export const titleCase = (id: string): string => id.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
