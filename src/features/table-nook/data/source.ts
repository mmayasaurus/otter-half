// The only file that knows where matches live and how to act on one without opening it (spec 5.1).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, useConnection } from '@/core/sdk';
import { toast } from '@/core/ui';
import { TableError, useResults, useTableMatches } from '@/kits/table-core-kit';
import type { ResultRecord } from '@/kits/table-core-kit';
import { TOAST } from '../content/copy';
import { toRows } from '../logic/matches';
import type { MatchRow } from '../logic/matches';

/** Core's two collections. Its hooks deliver the data; whether a read failed only the data layer can tell. */
const READS = ['table-core-kit.index', 'table-core-kit.results'];

export type ReadState = 'loading' | 'ready' | 'failed';

export interface TableData {
  rows: MatchRow[];
  results: ResultRecord[];
  state: ReadState;
  retry(): void;
}

export function useTableData(installed: ReadonlySet<string>): TableData {
  const { matches } = useTableMatches();
  const results = useResults();
  const [state, setState] = useState<ReadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const { online } = useConnection(); // coming back into signal is a retry of its own

  useEffect(() => {
    let live = true;
    Promise.all(READS.map((coll) => db.load(coll))).then(
      () => live && setState('ready'),
      (err: unknown) => {
        console.error('[table-nook] could not read the table', err);
        if (live) setState('failed');
      },
    );
    return () => {
      live = false;
    };
  }, [attempt, online]);

  const rows = useMemo(() => toRows(matches, installed), [matches, installed]);
  const retry = useCallback(() => {
    setState('loading');
    setAttempt((n) => n + 1);
  }, []);
  return useMemo(() => ({ rows, results, state, retry }), [rows, results, state, retry]);
}

/**
 * Runs one of core's operations on a match and says what went wrong. Core answers `false` when there was nothing left to
 * do (the match moved on or ended): that is fine here, the row shows its new state by itself.
 */
export async function runOnMatch(operation: () => Promise<boolean>): Promise<{ ok: boolean; changed: boolean }> {
  try {
    return { ok: true, changed: await operation() };
  } catch (err) {
    const reason = err instanceof TableError ? err.reason : null;
    if (reason === 'offline') toast(TOAST.offline);
    else if (reason === 'conflict') toast(TOAST.conflict);
    else {
      console.error('[table-nook] a table action failed', err);
      toast(TOAST.failed);
    }
    return { ok: false, changed: false };
  }
}
