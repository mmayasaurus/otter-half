// Tiny deterministic helpers. No imports, so anything may depend on this file without creating a cycle.

/** FNV-1a over UTF-16 code units, unsigned 32-bit. The same on every phone. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The ISO-8601 week of a server timestamp in UTC: 'YYYY-Www'. Both phones agree whatever their time zones. */
export function raftWeek(serverMs: number): string {
  const d = new Date(serverMs);
  // Shift to the Thursday of this ISO week: the week belongs to the year that Thursday falls in.
  const weekday = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - weekday + 3);
  const year = new Date(thursday).getUTCFullYear();
  const jan4 = Date.UTC(year, 0, 4);
  const jan4Weekday = (new Date(jan4).getUTCDay() + 6) % 7;
  const firstThursday = jan4 - jan4Weekday * 86_400_000 + 3 * 86_400_000;
  const week = 1 + Math.round((thursday - firstThursday) / (7 * 86_400_000));
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Compare 'MAJOR.MINOR.PATCH' strings numerically. Missing or non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const pa = a.split('.');
  const pb = b.split('.');
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const x = Number.parseInt(pa[i] ?? '0', 10) || 0;
    const y = Number.parseInt(pb[i] ?? '0', 10) || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** Stable variety without Math.random: the same seed always picks the same variant. */
export function pickBySeed<T>(variants: readonly T[], seed: string): T {
  return variants[hash32(seed) % variants.length];
}
