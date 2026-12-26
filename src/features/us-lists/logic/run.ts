// The Tide Run (spec 4.8): one shopping run per grocery list. Pure state rules; the screens do the writes.
import type { BatchOp, Json } from '@/core/sdk';
import { COLL, LAST_CALL_MS, PING_COOLDOWN_MS, RUN_MAX_MS } from '../constants';
import type { ListDoc, MemberId, RunDoc } from '../types';
import type { ItemRow } from './itemState';

export const isValidRun = (r: RunDoc | null | undefined): r is RunDoc =>
  !!r && typeof r.listId === 'string' && typeof r.by === 'string' && typeof r.startedAt === 'number';

/** A list's run is active when the list points at it, it has not ended and it is younger than four hours. */
export function isActiveRun(list: Pick<ListDoc, 'runId'> | undefined, runId: string | undefined, run: RunDoc | null | undefined, now: number): boolean {
  if (!list?.runId || !runId || list.runId !== runId || !isValidRun(run)) return false;
  return run.endedAt == null && now - run.startedAt < RUN_MAX_MS;
}

/** Past its four hours without having been ended: the first phone to notice closes it. */
export function isLapsed(run: RunDoc | null | undefined, now: number): boolean {
  return isValidRun(run) && run.endedAt == null && now - run.startedAt >= RUN_MAX_MS;
}

export const lastCallOpen = (run: RunDoc, now: number): boolean => now < run.lastCallUntil;

/** An item is a last-call item when someone other than the shopper added it inside the last-call window. */
export function isLastCallItem(row: ItemRow, run: RunDoc): boolean {
  if (!row.view.visible) return false;
  return Object.entries(row.data.adds).some(
    ([m, s]) => m !== run.by && s && typeof s.at === 'number' && s.at >= run.startedAt && s.at <= run.lastCallUntil,
  );
}

/** Added by someone other than the shopper after the run started (the "new" dot in shop mode). */
export function isNewDuringRun(row: ItemRow, run: RunDoc, me: MemberId): boolean {
  return Object.entries(row.data.adds).some(([m, s]) => m !== me && s && typeof s.at === 'number' && s.at >= run.startedAt);
}

export interface RunProgress { got: number; total: number; fraction: number }

/**
 * Ticked on this run and swept away before it ended. The basket cannot be cleared while a run is on, but a clear
 * from a phone that was offline can still arrive; what was picked up stays picked up.
 */
export const sweptDuring = (row: ItemRow, run: Pick<RunDoc, 'startedAt'>): boolean =>
  row.view.cleared && !row.view.removed && row.data.done === true
  && (row.data.doneAt ?? 0) >= run.startedAt && (row.data.clearedAt ?? 0) >= run.startedAt;

/** Is this row part of the run: still to get, or got since it started? */
export const inRun = (row: ItemRow, run: Pick<RunDoc, 'startedAt'>): boolean =>
  (row.view.visible ? row.data.done !== true || (row.data.doneAt ?? 0) >= run.startedAt : sweptDuring(row, run));

/** Progress of a run: everything open, plus whatever was ticked since it started. */
export function runProgress(rows: readonly ItemRow[], run: Pick<RunDoc, 'startedAt'>): RunProgress {
  let got = 0;
  let total = 0;
  for (const r of rows) {
    if (!inRun(r, run)) continue;
    total++;
    if (r.data.done === true) got++;
  }
  return { got, total, fraction: total > 0 ? got / total : 0 };
}

/** May this start send the last-call ping? Shared list, a partner, and no pinged run of mine in the last 30 min. */
export function pingAllowed(runs: readonly RunDoc[], listId: string, me: MemberId, now: number, shared: boolean, hasPartner: boolean): boolean {
  if (!shared || !hasPartner) return false;
  return !runs.some((r) => isValidRun(r) && r.listId === listId && r.by === me && r.pingSent === true && r.startedAt > now - PING_COOLDOWN_MS);
}

type MergeOp = Extract<BatchOp, { op: 'merge' }>;

export function planStartRun(runId: string, listId: string, me: MemberId, now: number, pingSent: boolean, isPrivate: boolean): BatchOp[] {
  const data: RunDoc = { listId, by: me, startedAt: now, lastCallUntil: now + LAST_CALL_MS, pingSent };
  return [
    { op: 'set', coll: COLL.runs, id: runId, data: data as unknown as Json, ...(isPrivate ? { opts: { private: true } } : {}) },
    { op: 'merge', coll: COLL.lists, id: listId, patch: { runId } },
  ];
}

export function planEndRun(
  runId: string, listId: string, me: MemberId, now: number,
  outcome: 'landed' | 'cancelled', progress: RunProgress,
): [endRun: MergeOp, clearPointer: MergeOp] {
  return [
    { op: 'merge', coll: COLL.runs, id: runId, patch: { endedAt: now, endedBy: me, outcome, got: progress.got, total: progress.total } },
    { op: 'merge', coll: COLL.lists, id: listId, patch: { runId: null } },
  ];
}

/**
 * Housekeeping a phone does when it looks at a list's runs:
 *  - my own run that lost a double start (the list points elsewhere) is marked merged;
 *  - a lapsed run is closed at startedAt + 4 h and the list pointer cleared.
 */
export function planRunRepairs(
  list: { id: string; runId?: string | null },
  runs: readonly { id: string; data: RunDoc }[],
  me: MemberId,
  now: number,
): BatchOp[] {
  const ops: BatchOp[] = [];
  for (const r of runs) {
    if (!isValidRun(r.data) || r.data.listId !== list.id || r.data.endedAt != null) continue;
    if (isLapsed(r.data, now)) {
      ops.push({ op: 'merge', coll: COLL.runs, id: r.id, patch: { endedAt: r.data.startedAt + RUN_MAX_MS, outcome: 'lapsed' } });
      if (list.runId === r.id) ops.push({ op: 'merge', coll: COLL.lists, id: list.id, patch: { runId: null } });
    } else if (r.data.by === me && list.runId && list.runId !== r.id) {
      ops.push({ op: 'merge', coll: COLL.runs, id: r.id, patch: { endedAt: now, outcome: 'merged' } });
    }
  }
  return ops;
}

/** The most recent landed run of a list that ended less than 24 h ago (for the Landed card). */
export function recentLanding(runs: readonly { id: string; data: RunDoc }[], listId: string, now: number): { id: string; data: RunDoc } | null {
  let best: { id: string; data: RunDoc } | null = null;
  for (const r of runs) {
    if (!isValidRun(r.data) || r.data.listId !== listId || r.data.outcome !== 'landed' || r.data.endedAt == null) continue;
    if (now - r.data.endedAt >= 86_400_000) continue;
    if (!best || r.data.endedAt > (best.data.endedAt ?? 0)) best = r;
  }
  return best;
}

/** Progress words for the run card. */
export function progressCaption(p: RunProgress): string {
  if (p.total === 0) return 'Nothing on the list yet';
  if (p.got >= p.total) return 'All in!';
  if (p.total - p.got === 1 && p.got > 0) return 'Last one!';
  if (p.got * 2 === p.total) return 'Halfway there';
  return `${p.got} of ${p.total} in the basket`;
}

/** Which quarter (0–4) a run has reached; the live region announces each new one. */
export const progressQuarter = (p: RunProgress): number => (p.total === 0 ? 0 : Math.floor(p.fraction * 4));
