// One stamp per game the two finished together (spec 4.7). The reward for it belongs to core; this only reads. Pure.
import type { CatalogEntry, ModuleId, ResultRecord } from '@/kits/table-core-kit';
import { inOrder, isFullGame } from './records';

export interface Stamp {
  game: ModuleId;
  stampedAt: number;
  first: ResultRecord;
  playedSince: number;
}

/** The modes core pays a passport stamp for. When it starts paying for team games, add 'team' in the same change. */
export const STAMP_MODES: readonly ResultRecord['mode'][] = ['partner'];

export function stamps(results: readonly ResultRecord[], entries: readonly CatalogEntry[]): Record<ModuleId, Stamp> {
  const known = new Set(entries.map((e) => e.id));
  const out: Record<ModuleId, Stamp> = {};
  for (const r of inOrder(results)) {
    if (!known.has(r.game) || !isFullGame(r) || !STAMP_MODES.includes(r.mode)) continue;
    const stamp = out[r.game];
    if (stamp) stamp.playedSince += 1;
    else out[r.game] = { game: r.game, stampedAt: r.finishedAt, first: r, playedSince: 0 };
  }
  return out;
}

/** Stamps whose arrival I have not watched, oldest first. */
export const unseenStamps = (all: Record<ModuleId, Stamp>, seen: Record<ModuleId, 1>): Stamp[] =>
  Object.values(all).filter((s) => !seen[s.game]).sort((a, b) => a.stampedAt - b.stampedAt || (a.game < b.game ? -1 : 1));

/** A fixed tilt from −7° to +7° for each game, the same on both phones. */
export function tiltOf(game: ModuleId): number {
  let h = 7;
  for (let i = 0; i < game.length; i++) h = (h * 31 + game.charCodeAt(i)) >>> 0;
  return (h % 15) - 7;
}
