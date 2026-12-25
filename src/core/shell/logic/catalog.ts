// What the hubs show: filtering, grouping, search and the "surprise us" pick. Pure functions over the registry.
import type { Category, Feature, PlayGroup } from '@/core/registry';

export type HubCategory = Exclude<Category, 'system'>;

export const HUBS: Array<{ id: HubCategory; path: string; title: string; blurb: string; emoji: string }> = [
  { id: 'cove', path: '/cove', title: 'The Cove', blurb: 'Your otters, their home, and looking after yourselves.', emoji: '🦦' },
  { id: 'together', path: '/together', title: 'Together', blurb: 'Everyday life for two: lists, notes, plans and little rituals.', emoji: '💞' },
  { id: 'play', path: '/play', title: 'Play', blurb: 'Games for two — a quick round now, or a move whenever.', emoji: '🎲' },
  { id: 'adventure', path: '/adventure', title: 'Adventure', blurb: 'One long story you play through side by side.', emoji: '🗺️' },
];

export const PLAY_GROUPS: Array<{ id: PlayGroup; label: string; emoji: string }> = [
  { id: 'word', label: 'Word', emoji: '🔤' },
  { id: 'arcade', label: 'Arcade', emoji: '🕹️' },
  { id: 'table', label: 'Tabletop', emoji: '♟️' },
  { id: 'party', label: 'Party', emoji: '🎉' },
];

/** A feature that may appear as a tile: not hidden, and listed. Everything else is reachable by URL only. */
export function isBrowsable(f: Feature): boolean {
  return f.status !== 'hidden' && f.listed;
}

export function browsable(features: Feature[]): Feature[] {
  return features.filter(isBrowsable);
}

export function inCategory(features: Feature[], category: Category): Feature[] {
  return browsable(features).filter((f) => f.category === category);
}

export function inGroup(features: Feature[], group: PlayGroup | null): Feature[] {
  return group ? features.filter((f) => f.group === group) : features;
}

/** How many tiles each Play group has (groups with none are not offered as chips). */
export function groupCounts(features: Feature[]): Record<PlayGroup, number> {
  const counts: Record<PlayGroup, number> = { word: 0, arcade: 0, table: 0, party: 0 };
  for (const f of features) if (f.group) counts[f.group]++;
  return counts;
}

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Score one feature against one search word. 0 = no match. */
function scoreWord(f: Feature, word: string): number {
  const title = fold(f.title);
  if (title === word) return 100;
  if (title.startsWith(word)) return 80;
  if (title.split(' ').some((w) => w.startsWith(word))) return 60;
  if (title.includes(word)) return 45;
  const keys = f.keywords.map(fold);
  if (keys.some((k) => k === word)) return 40;
  if (keys.some((k) => k.split(' ').some((w) => w.startsWith(word)))) return 30;
  const tagline = fold(f.tagline);
  if (tagline.split(' ').some((w) => w.startsWith(word))) return 20;
  if (tagline.includes(word) || keys.some((k) => k.includes(word))) return 10;
  return 0;
}

/**
 * Search title, tagline and keywords. Every word typed must match somewhere; best matches first, ties keep the
 * registry order. An empty query returns the list unchanged.
 */
export function searchFeatures(features: Feature[], query: string): Feature[] {
  const words = fold(query).split(' ').filter(Boolean);
  if (words.length === 0) return features;
  const scored: Array<{ f: Feature; score: number; i: number }> = [];
  features.forEach((f, i) => {
    let total = 0;
    for (const w of words) {
      const s = scoreWord(f, w);
      if (s === 0) return;
      total += s;
    }
    scored.push({ f, score: total, i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((s) => s.f);
}

/**
 * "Surprise us": a random pick, steering away from what was played most recently so the suggestion feels
 * fresh. `random` returns a number in [0, 1).
 */
export function surprise(features: Feature[], recentIds: string[], random: () => number): Feature | null {
  if (features.length === 0) return null;
  const recent = new Set(recentIds.slice(0, Math.min(5, Math.max(0, features.length - 1))));
  const pool = features.filter((f) => !recent.has(f.id));
  const from = pool.length > 0 ? pool : features;
  return from[Math.min(from.length - 1, Math.floor(random() * from.length))];
}
