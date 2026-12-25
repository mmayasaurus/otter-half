// The only file that touches the Match kit's hooks and actions. Everything else works with rows.
import { useMemo } from 'react';
import { matchActions, useMatch, useMatches } from '@/core/match';
import { db, useCollection, useMe, type Doc } from '@/core/sdk';
import { game, type Seat } from './game';
import type { DsMatch, Row } from './model';

export const actions = matchActions(game);
export type { ActionResult } from '@/core/match';

export function rowOf(doc: Doc<DsMatch> | undefined, me: string): Row | null {
  const match = doc && !doc.locked ? doc.data : null;
  if (!doc || !match || match.game !== game.id || !match.state) return null;
  const seat = match.players.indexOf(me);
  return seat === 0 || seat === 1 ? { id: doc.id, match, mySeat: seat as Seat } : null;
}

const rowsOf = (docs: readonly Doc<DsMatch>[], me: string): Row[] =>
  docs.map((d) => rowOf(d, me)).filter((r): r is Row => r !== null);

/** Every game of ours, put-away ones included (the kit's own lists leave those out). */
export function useRows(): { loading: boolean; rows: Row[] } {
  const me = useMe();
  const { docs, loading } = useCollection<DsMatch>(game.collection);
  return useMemo(() => ({ loading: loading && docs.length === 0, rows: rowsOf(docs, me.id) }), [docs, loading, me.id]);
}

export const rowsNow = (me: string): Row[] => rowsOf(db.list<DsMatch>(game.collection), me);

/** The kit does its own tidying (stale games, old matches) while this is mounted. */
export function useKitChores(): void { useMatches(game); }

export function useRow(id: string): { loading: boolean; missing: boolean; row: Row | null } {
  const { loading, missing, match, mySeat } = useMatch(game, id);
  return useMemo(() => ({
    loading, missing: missing || (match !== undefined && mySeat === null),
    row: match && mySeat !== null ? { id, match, mySeat } : null,
  }), [loading, missing, match, mySeat, id]);
}
