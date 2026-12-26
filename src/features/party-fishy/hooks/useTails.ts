// The sets of Tall Tails: what is running, and settling the ones that ended (spec 4.10, 5.3).
import { useEffect, useMemo, useRef } from 'react';
import { matchActions, useMatches } from '@/core/match';
import { db, now, useCollection, useConnection, useMe } from '@/core/sdk';
import { finishPlay } from '@/kits/party-play-kit';
import { DRAFTS, LOG, MAX_ACTIVE_SETS, MODULE_ID, SETS_SETTLED_MAX, TAILVIEWS } from '../config';
import { guessedTales, setTier, tailsGame } from '../logic/tails';
import type { TailsMatch } from '../logic/tails';
import { setOps } from '../logic/tallies';
import type { TaleDraft } from '../logic/types';
import { countOnce } from './useFactsFinish';
import { useMyTailViews } from './useViews';

export const tailsActions = matchActions(tailsGame);

export interface SetRow { id: string; match: TailsMatch; seat: 0 | 1 }

/** Pays my side, writes the tale book and the totals, and clears my drafts away. Every part may be repeated. */
async function settle({ id, match, seat }: SetRow, me: string): Promise<void> {
  const { state, players } = match;
  const over = state.phase === 'over';
  const guessed = guessedTales(state).length;
  if (over || guessed > 0) {
    const [x, y] = state.fins;
    await finishPlay({ id, moduleId: MODULE_ID }, {
      tier: setTier(state), participants: [...players], mode: 'tails', feed: null,
      outcome: over ? { kind: 'versus', winner: x === y ? 'draw' : players[x > y ? 0 : 1] } : { kind: 'shared' },
      stats: { sets: over ? 1 : 0, fins: state.fins[seat] },
    });
    await countOnce(id, () => setOps(id, match, me, now()));
  }
  await db.load(DRAFTS);
  const mine = db.list<TaleDraft>(DRAFTS).filter((d) => d.id.startsWith(`${id}.`) && d.id.endsWith(`.${me}`));
  if (mine.length) await db.batch(mine.map((d) => ({ op: 'del' as const, coll: DRAFTS, id: d.id })));
  await db.merge(TAILVIEWS, `${id}.${me}`, { settledAt: now() });
}

const settling = new Set<string>();

/** Settles the given ended sets one after another, a few at a time. */
export function useTailsFinish(rows: readonly SetRow[], settled: (id: string) => boolean, ready: boolean): void {
  const me = useMe();
  const { online } = useConnection();
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (!online || !ready) return;
    const due = rows.filter((r) => r.match.status !== 'active' && !settled(r.id) && !settling.has(r.id) && !tried.current.has(r.id)).slice(0, SETS_SETTLED_MAX);
    if (due.length === 0) return;
    due.forEach((r) => { settling.add(r.id); tried.current.add(r.id); });
    const run = async (): Promise<void> => {
      for (const r of due) {
        try {
          await settle(r, me.id);
        } catch (err) {
          console.warn(LOG, 'settling a set', err); // the next visit tries again
        } finally {
          settling.delete(r.id);
        }
      }
    };
    void run();
  }, [rows, settled, ready, online, me.id]);
}

export interface TailsLists {
  ready: boolean;
  /** It is my move: guess a tale or write one. */
  myTurn: SetRow[];
  /** The rest of what is running. */
  out: SetRow[];
  /** Ended while I was away, with a tale of mine I have not seen the outcome of. */
  landed: SetRow[];
  full: boolean;
}

/** For the lobby. Also does the Match kit's own tidying and settles what ended while I was away. */
export function useTailsLists(): TailsLists {
  const me = useMe();
  useMatches(tailsGame);
  const { docs, loading } = useCollection<TailsMatch>(tailsGame.collection);
  const { byThing: views, loading: viewsLoading } = useMyTailViews();
  const rows = useMemo(() => docs.flatMap((d): SetRow[] => {
    const match = d.locked ? null : d.data;
    const seat = match?.players?.indexOf(me.id);
    return match?.game === tailsGame.id && (seat === 0 || seat === 1) ? [{ id: d.id, match, seat }] : [];
  }).sort((a, b) => a.match.updatedAt - b.match.updatedAt), [docs, me.id]);
  const ready = !loading && !viewsLoading;
  const isSettled = useMemo(() => (id: string) => views.get(id)?.settledAt !== undefined, [views]);
  useTailsFinish(rows, isSettled, ready);
  return useMemo(() => {
    const active = rows.filter((r) => r.match.status === 'active');
    return {
      ready,
      myTurn: active.filter((r) => r.match.turn === r.seat),
      out: active.filter((r) => r.match.turn !== r.seat),
      landed: rows.filter((r) => r.match.state.phase === 'over'
        && r.match.state.tales.some((t, k) => k % 2 === r.seat && (t.pick !== undefined || t.passed) && !(views.get(r.id)?.seen ?? []).includes(k))),
      full: active.length >= MAX_ACTIVE_SETS,
    };
  }, [rows, views, ready]);
}
