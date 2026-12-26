// Small factories for the tests of this folder.
import { TABLE_CATALOG } from '@/kits/table-core-kit';
import type { CatalogEntry, MatchSummary, ResultRecord } from '@/kits/table-core-kit';
import { rng } from '@/core/gamekit';
import type { MatchRow } from './matches';
import type { SlotId } from './draft';

export const A = 'm-a';
export const B = 'm-b';
export const PAIR = [A, B] as const;
export const NAMES = { [A]: 'Sam', [B]: 'Robin' };
export const T0 = Date.UTC(2026, 10, 1, 12);
export const HOUR = 3_600_000;

export const CATALOG = TABLE_CATALOG;
export const byId = (id: string): CatalogEntry => CATALOG.find((e) => e.id === `table-${id}`)!;

export function entry(id: string, over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id, title: id, blurb: '', family: 'board', flavour: 'skill', minutes: [5, 10], asyncFit: 'A', weight: 1, minCommitsEach: 3, modes: ['partner', 'solo'],
    hidden: false, presets: [{ id: 'classic', title: 'Classic', kind: 'classic' }], ...over,
  };
}

let made = 0;
/** A finished partner match won by A, an hour after the one made before it. */
export function result(over: Partial<ResultRecord> = {}): ResultRecord {
  made += 1;
  return {
    matchId: `r-${String(made).padStart(6, '0')}`, game: 'table-four-in-a-row', mode: 'partner', finishedAt: T0 + made * HOUR,
    outcome: { kind: 'win', winner: 0, reason: 'line' }, seats: [A, B], firstSeat: 0, commits: 12, feats: [], tags: {}, rewarded: true, weight: 1, ...over,
  };
}

export const wonBy = (who: string, over: Partial<ResultRecord> = {}): ResultRecord =>
  result({ outcome: { kind: 'win', winner: who === A ? 0 : 1, reason: 'line' }, ...over });
export const drawn = (over: Partial<ResultRecord> = {}): ResultRecord => result({ outcome: { kind: 'draw', reason: 'full' }, ...over });

export function row(over: Partial<MatchRow> = {}): MatchRow {
  made += 1;
  return {
    matchId: `m-${String(made).padStart(6, '0')}`, game: 'table-reversi', mode: 'partner', status: 'active', waitingOn: [A], commitNo: 4,
    startedAt: T0, lastCommitAt: T0 + made, summary: 'Move 4', tags: {}, quiet: false, ...over,
  };
}

export function summary(over: Partial<MatchSummary> = {}): MatchSummary {
  return {
    matchId: 'm1', game: 'table-reversi', mode: 'partner', status: 'active', myTurn: true, awaiting: [A], tags: {}, startedAt: T0, movedAt: T0 + HOUR,
    quiet: false, commitNo: 3, ...over,
  };
}

export const random = (seed: string, slot: SlotId, roll: number): number => rng(seed).fork(slot).fork(String(roll)).next();
