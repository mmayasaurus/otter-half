// Everything the shell derives from the inbox: tile and tab badges, and the "waiting for you" tray on Home.
import type { Category, Feature } from '@/core/registry';

/** The part of an inbox item the shell relies on (the services area owns the full type). */
export interface InboxLike {
  id: string;
  feature: string;
  title: string;
  body?: string | null;
  link?: string | null;
  kind?: string | null;
  /** When it was sent (epoch ms). */
  at?: number;
  /** When it was read; null or missing while unread. */
  readAt?: number | null;
}

export function isUnread(item: InboxLike): boolean {
  return item.readAt == null;
}

/** Unread items per feature id — the number on a feature's tile. */
export function badgesByFeature(items: InboxLike[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const item of items) {
    if (!isUnread(item)) continue;
    out.set(item.feature, (out.get(item.feature) ?? 0) + 1);
  }
  return out;
}

/** Unread items per hub — the number on a tab. Items of unknown or system features count for no tab. */
export function badgesByCategory(perFeature: Map<string, number>, features: Feature[]): Record<Category, number> {
  const out: Record<Category, number> = { cove: 0, together: 0, play: 0, adventure: 0, system: 0 };
  const category = new Map(features.map((f) => [f.id, f.category] as const));
  for (const [id, count] of perFeature) {
    const cat = category.get(id);
    if (cat) out[cat] += count;
  }
  return out;
}

/** Badge text: nothing for zero, the number up to 9, then '9+'. */
export function badgeLabel(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  return count > 9 ? '9+' : String(Math.floor(count));
}

/**
 * The Home tray: unread things that want a tap, turns first, newest first within a kind, one row per
 * feature-and-kind so ten moves in one game do not flood the screen.
 */
export function waitingForYou<T extends InboxLike>(items: T[], limit = 4): Array<{ item: T; more: number }> {
  const rank = (kind: string | null | undefined) => (kind === 'turn' ? 0 : kind === 'gift' ? 1 : kind === 'nudge' ? 2 : 3);
  const unread = items.filter(isUnread).sort((a, b) => rank(a.kind) - rank(b.kind) || (b.at ?? 0) - (a.at ?? 0));
  const rows: Array<{ item: T; more: number }> = [];
  const seen = new Map<string, { item: T; more: number }>();
  for (const item of unread) {
    const key = `${item.feature}:${item.kind ?? 'info'}:${item.link ?? ''}`;
    const row = seen.get(key);
    if (row) {
      row.more++;
      continue;
    }
    const fresh = { item, more: 0 };
    seen.set(key, fresh);
    rows.push(fresh);
  }
  return rows.slice(0, limit);
}

/** One line for the tray header. */
export function waitingHeadline(turns: number, others: number): string {
  if (turns === 0 && others === 0) return 'Nothing is waiting';
  if (turns > 0 && others === 0) return turns === 1 ? 'Your move in one game' : `Your move in ${turns} games`;
  if (turns === 0) return others === 1 ? 'One thing washed up for you' : `${others} things washed up for you`;
  return `${turns === 1 ? 'Your move in one game' : `Your move in ${turns} games`}, and ${others} more`;
}

/** Only links inside the app are followed: '/f/us-lists/abc' yes, 'https://…' or '//evil' no. */
export function safeLink(link: string | null | undefined): string | null {
  if (!link || typeof link !== 'string') return null;
  if (!link.startsWith('/') || link.startsWith('//') || link.includes('\\')) return null;
  return link;
}

/** Is the person already looking at what this link points to? ('/' only counts as Home itself.) */
export function isShowing(path: string, target: string): boolean {
  const clean = (p: string) => p.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  const here = clean(path);
  const there = clean(target);
  if (here === there) return true;
  return there !== '/' && here.startsWith(`${there}/`);
}

/** Where tapping an inbox item goes: its own link, else its feature, else the inbox. */
export function targetOf(item: InboxLike, features: Feature[]): string {
  return safeLink(item.link) ?? (features.some((f) => f.id === item.feature) ? `/f/${item.feature}` : '/inbox');
}
