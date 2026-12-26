// Pure helpers for Home: recently opened features, which widgets to show, wallet changes, file names.
import type { Feature } from '@/core/registry';

export interface Recent {
  id: string;
  at: number;
}

export const RECENTS_MAX = 12;

/** Put a feature at the front of the recents list (no duplicates, bounded). */
export function pushRecent(list: Recent[], id: string, at: number): Recent[] {
  return [{ id, at }, ...list.filter((r) => r.id !== id)].slice(0, RECENTS_MAX);
}

/** One list from several sources: the latest time wins per feature, newest first, bounded. */
export function mergeRecents(...lists: Recent[][]): Recent[] {
  const latest = new Map<string, number>();
  for (const list of lists) for (const r of list) latest.set(r.id, Math.max(latest.get(r.id) ?? 0, r.at));
  return [...latest].map(([id, at]) => ({ id, at })).sort((a, b) => b.at - a.at).slice(0, RECENTS_MAX);
}

/** Recents that still exist and may be shown, newest first. */
export function resolveRecents(list: Recent[], features: Feature[], limit = 8): Feature[] {
  const byId = new Map(features.map((f) => [f.id, f] as const));
  const out: Feature[] = [];
  for (const r of list) {
    const f = byId.get(r.id);
    if (f && f.status !== 'hidden' && f.listed) out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}

export const WIDGETS_MAX = 8;
export const WIDGETS_AUTO = 6;

/**
 * Which widgets Home shows.
 * - If the person has chosen (`chosen` is a list), exactly those, in their order, skipping ones that no longer exist.
 * - Otherwise an automatic set: features with something unread first, then recently opened, then registry order.
 * Hidden features never get a widget on Home. At most WIDGETS_MAX either way.
 */
export function pickWidgets(features: Feature[], chosen: string[] | null | undefined, unread: Map<string, number>, recents: Recent[]): Feature[] {
  const candidates = features.filter((f) => typeof f.widget === 'function' && f.status !== 'hidden');
  if (Array.isArray(chosen)) {
    const byId = new Map(candidates.map((f) => [f.id, f] as const));
    const out: Feature[] = [];
    for (const id of chosen) {
      const f = byId.get(id);
      if (f && !out.includes(f)) out.push(f);
    }
    return out.slice(0, WIDGETS_MAX);
  }
  const recentRank = new Map(recents.map((r, i) => [r.id, i] as const));
  const scored = candidates.map((f, i) => ({
    f,
    i,
    unread: unread.get(f.id) ?? 0,
    recent: recentRank.has(f.id) ? (recentRank.get(f.id) as number) : Number.POSITIVE_INFINITY,
  }));
  scored.sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0) || a.recent - b.recent || a.i - b.i);
  return scored.slice(0, WIDGETS_AUTO).map((s) => s.f);
}

export interface WalletLike {
  shells: number;
  pearls: number;
  xp: number;
  level: number;
}

export interface WalletGain {
  shells: number;
  pearls: number;
  xp: number;
  levelUp: number | null;
}

/**
 * What grew between two wallet readings. Spending (a drop) is not a gain and reports zero. Nothing can grow from a wallet
 * without any XP: that is what a phone shows before it has heard from the server, and the whole purse is not news.
 */
export function walletGain(prev: WalletLike, next: WalletLike): WalletGain | null {
  if (prev.xp === 0) return null;
  const gain: WalletGain = {
    shells: Math.max(0, next.shells - prev.shells),
    pearls: Math.max(0, next.pearls - prev.pearls),
    xp: Math.max(0, next.xp - prev.xp),
    levelUp: next.level > prev.level ? next.level : null,
  };
  return gain.shells > 0 || gain.pearls > 0 || gain.levelUp !== null ? gain : null;
}

/** "+5 Shells", "+1 Pearl", "+5 Shells and 1 Pearl". */
export function gainText(gain: WalletGain): string {
  const parts: string[] = [];
  if (gain.shells > 0) parts.push(`${gain.shells} ${gain.shells === 1 ? 'Shell' : 'Shells'}`);
  if (gain.pearls > 0) parts.push(`${gain.pearls} ${gain.pearls === 1 ? 'Pearl' : 'Pearls'}`);
  return parts.length ? `+${parts.join(' and ')}` : '';
}

/** File name for "export all data": otter-half-our-raft-2026-12-25.json */
export function exportFileName(spaceName: string, date: Date): string {
  const slug = spaceName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return `otter-half-${slug || 'raft'}-${day}.json`;
}

/** Does what was typed match the Raft's name closely enough to confirm deleting it? */
export function confirmsDelete(typed: string, spaceName: string): boolean {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return norm(typed).length > 0 && norm(typed) === norm(spaceName);
}

export type GrantNews = 'none' | 'level' | 'amounts';

/**
 * What to say about a reward earned on this phone. A quiet grant is shown by the feature that made it, so only a new
 * Bond level is news. With the economy kit on board, levels and the kit's own payouts have their moment there.
 */
export function grantNews(event: { key?: string; quiet?: boolean; levelUp: unknown }, kitEconomy: boolean): GrantNews {
  if (kitEconomy && event.key?.startsWith('meta-economy:')) return 'none';
  if (event.levelUp && !kitEconomy) return 'level';
  return event.quiet ? 'none' : 'amounts';
}
