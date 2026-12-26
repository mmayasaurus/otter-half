// Everything the lobby lists: play-kit sessions, climbs and live rooms, sorted into one waiting stack.
import { useEffect, useMemo, useRef } from 'react';
import { db, now, useCollection, useConnection, useMe, usePartner, type Doc } from '@/core/sdk';
import { normalizeRoom, roomCollection, type RoomData } from '@/core/live';
import { useMatches, type MatchView } from '@/core/match';
import { useToday, day } from '@/core/services';
import { finishPlay, useModuleSessions, useSealedAll, useSession, type PartySession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { climbGame, type ClimbConfig } from '../game';
import { lobbyBuckets, type LobbyBuckets, type LobbySession } from '../logic/flow';
import { COLL, planClimb, planDaily, planDuel, soloDailyInput, type FinishPlan } from '../logic/plan';
import { roomActive, roomChores, roomOver, type RoomDoc } from '../logic/rooms';
import { summaryOfRoom } from '../logic/score';
import type { ClimbMove, ClimbState, DailySummary, DuelSummary, RoomState, StepItem, TriviaAnswer, ViewDoc } from '../logic/types';
import { later } from './quiet';
import { isFinishing, useCountRetry, viewId } from './useFinish';

export type TriviaSession = PartySession<{ day?: string }, StepItem, DailySummary | DuelSummary>;
export type ClimbMatch = MatchView<ClimbState, ClimbMove, ClimbConfig>;

export interface StackRow {
  key: string;
  kind: 'pop' | 'live' | 'theirs' | 'climb' | 'resume';
  title: string;
  path: string;
}

export const dailyId = (dayKey: string): string => `daily-${dayKey}`;

const NOTHING: Doc<never>[] = [];
/** How many of these sessions' questions I have answered, for up to four sessions that are still open. */
function useMyProgress(ids: readonly string[]): Map<string, number> {
  const [a = '', b = '', c = '', d = ''] = ids;
  const counts = [useSealedAll<TriviaAnswer>(a), useSealedAll<TriviaAnswer>(b), useSealedAll<TriviaAnswer>(c), useSealedAll<TriviaAnswer>(d)]
    .map((all) => all.mine.length);
  const key = counts.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => new Map([a, b, c, d].map((id, i) => [id, counts[i]!])), [a, b, c, d, key]);
}

export function useRooms(): RoomDoc[] {
  const { docs } = useCollection<RoomData<RoomState>>(roomCollection(MODULE_ID));
  return useMemo(() => docs.flatMap((d) => {
    const state = normalizeRoom<RoomState | null>(d.data, null).state;
    return state ? [{ id: d.id, state }] : [];
  }), [docs]);
}

export interface Trivia {
  today: string;
  buckets: LobbyBuckets;
  /** Today's six, once either of us has opened it. */
  daily: TriviaSession | undefined;
  dailyProgress: number;
  /** How many of today's I knew, once mine are in. */
  dailyKnown: number;
  /** Games whose documents still exist, so their results can be opened. */
  known: ReadonlySet<string>;
  stack: StackRow[];
  climbs: ClimbMatch[];
  matches: ReturnType<typeof useMatches<ClimbState, ClimbMove, ClimbConfig>>;
  liveRoom: string | null;
  canBank: boolean;
  /** Close past dailies, so that today's always has room. Never throws. */
  tidy(): Promise<void>;
}

export function useTriviaSessions(): Trivia {
  const me = useMe();
  const partner = usePartner();
  const today = useToday();
  const { online } = useConnection();
  const lists = useModuleSessions(MODULE_ID);
  const matches = useMatches(climbGame);
  const rooms = useRooms();
  const { docs: viewDocs } = useCollection<ViewDoc>(COLL.views);
  const { docs: answers } = useCollection<unknown>(COLL.answers);

  const sessions = useMemo(() => [...new Map(
    [...lists.forMe, ...lists.mineWaiting, ...lists.toReveal, ...lists.resumable, ...lists.recent].map((s) => [s.id, s as TriviaSession]),
  ).values()], [lists]);
  const seen = useMemo(() => new Set(viewDocs.filter((d) => d.data?.finishedAt).map((d) => d.id)), [viewDocs]);
  const isSeen = (id: string): boolean => seen.has(viewId(id, me.id)) || isFinishing(id, me.id);

  const count = (s: TriviaSession, member: string | undefined): number => (member ? s.sealed[member]?.length ?? 0 : 0);
  const open = useMemo(() => sessions.filter((s) => s.status === 'collecting' && count(s, me.id) < s.steps.length)
    .sort((a, b) => b.createdAt - a.createdAt).map((s) => s.id), [sessions, me.id]);
  const progress = useMyProgress(open);

  const buckets = useMemo(() => lobbyBuckets({
    me: me.id, today,
    sessions: sessions.map((s): LobbySession => ({
      id: s.id, mode: s.mode, createdBy: s.createdBy, createdAt: s.createdAt, ...(s.config.day ? { day: s.config.day } : {}),
      mineDone: count(s, me.id) === s.steps.length, partnerDone: count(s, partner?.id) === s.steps.length,
      finished: s.status === 'finished',
    })),
    unseen: new Set(sessions.filter((s) => !seen.has(viewId(s.id, me.id)) && !isFinishing(s.id, me.id)).map((s) => s.id)),
    touched: new Set(sessions.filter((s) => count(s, me.id) > 0 || (progress.get(s.id) ?? 0) > 0).map((s) => s.id)),
    diff: (a, b) => day.diff(a, b),
  }), [sessions, seen, progress, today, me.id, partner?.id]);

  const at = now();
  const liveRoom = rooms.filter((r) => r.state.kind === 'duel' && roomActive(r.state, at)).sort((a, b) => b.state.touchedAt - a.state.touchedAt)[0]?.id ?? null;

  const stack = useMemo(() => {
    const rows: StackRow[] = [];
    const name = (mode: string): string => (mode === 'daily' ? 'Daily Six' : 'Duel');
    for (const row of buckets.rows.filter((r) => r.kind === 'pop')) {
      rows.push({ key: row.id, kind: 'pop', title: `${name(row.mode)}: a result is ready to pop`, path: `/s/${row.id}` });
    }
    for (const { id, state } of rooms) {
      if (state.kind === 'duel' && state.phase === 'done' && !isSeen(id)) rows.push({ key: id, kind: 'pop', title: 'Live Duel: a result is ready to pop', path: `/r/${id}` });
    }
    for (const match of matches.finished) {
      if (match.data.status === 'finished' && !isSeen(match.id)) rows.push({ key: match.id, kind: 'pop', title: 'Climb: see how high you got', path: `/climb/m/${match.id}` });
    }
    for (const { id, state } of rooms) {
      if (!roomActive(state, at)) continue;
      const set = state.kind === 'duel' && state.phase === 'lobby';
      rows.push({ key: id, kind: 'live', title: set ? 'A live Duel is set up' : state.kind === 'duel' ? 'Jump back into your live Duel' : 'Jump back into your short climb', path: `/r/${id}` });
    }
    for (const row of buckets.rows.filter((r) => r.kind === 'theirs')) {
      const weekday = row.day ? new Date(`${row.day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' }) : '';
      rows.push({ key: row.id, kind: 'theirs', title: row.day ? `A daily six from ${weekday} is still open` : 'A Duel leg is waiting for you', path: `/s/${row.id}` });
    }
    for (const match of matches.active) {
      if (match.myTurn) rows.push({ key: match.id, kind: 'climb', title: `Your move on the Climb, step ${match.data.state.step}`, path: `/climb/m/${match.id}` });
    }
    for (const row of buckets.rows.filter((r) => r.kind === 'resume')) {
      const total = sessions.find((s) => s.id === row.id)?.steps.length ?? 0;
      rows.push({ key: row.id, kind: 'resume', title: `${name(row.mode)}: carry on, ${progress.get(row.id) ?? 0} of ${total}`, path: `/s/${row.id}` });
    }
    return rows;
    // `at` moves with every render; a room only turns idle after half an hour, so the lists above are enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buckets, rooms, matches.active, matches.finished, seen, sessions, progress]);

  // ---- tidying up --------------------------------------------------------------------------------------------
  const stale = useSession(buckets.toWithdraw[0] ?? null);
  const jobs = useRef({ buckets, stale });
  jobs.current = { buckets, stale };
  const tidy = useRef(async (): Promise<void> => undefined);
  tidy.current = async () => {
    const { buckets: b, stale: s } = jobs.current;
    const quiet = later('tidying up');
    if (b.toWithdraw.length) await s.withdraw().catch(quiet);
    for (const id of b.toFinalise) {
      await finishPlay({ id, moduleId: MODULE_ID }, soloDailyInput(me.id))
        .then(() => db.merge<ViewDoc>(COLL.views, viewId(id, me.id), { finishedAt: now() })).catch(quiet);
    }
  };
  const chores = [...buckets.toWithdraw, ...buckets.toFinalise].join(' ');
  useEffect(() => {
    if (chores && online) void tidy.current();
  }, [chores, online]);

  const swept = useRef(false);
  const { loading: roomsLoading } = useCollection<unknown>(roomCollection(MODULE_ID));
  useEffect(() => {
    if (!online || roomsLoading || swept.current) return;
    const timer = setTimeout(() => {
      swept.current = true;
      const due = roomChores(rooms, answers.length ? answers : NOTHING, me.id, now());
      const ops = [
        ...due.rooms.map((id) => ({ op: 'del' as const, coll: roomCollection(MODULE_ID), id })),
        ...due.answers.map((id) => ({ op: 'del' as const, coll: COLL.answers, id })),
      ];
      if (ops.length) void db.batch(ops).catch(later('clearing old rooms'));
    }, 3000);
    return () => clearTimeout(timer);
  }, [online, roomsLoading, rooms, answers, me.id]);

  const recount = useMemo(() => {
    const plans: FinishPlan[] = [];
    for (const s of sessions) {
      if (!s.summary || !seen.has(viewId(s.id, me.id))) continue;
      plans.push(s.summary.kind === 'daily' ? planDaily(s.id, s.config.day ?? '', s.summary) : planDuel(s.id, s.summary));
    }
    for (const { id, state } of rooms) {
      if (!roomOver(state) || !seen.has(viewId(id, me.id))) continue;
      const summary = state.kind === 'duel' ? summaryOfRoom(state) : null;
      if (summary) plans.push(planDuel(id, summary));
      else if (state.kind === 'climb' && state.climb) plans.push(planClimb(id, state.seats, state.climb, true));
    }
    for (const m of matches.finished) {
      if (m.data.status === 'finished' && seen.has(viewId(m.id, me.id))) plans.push(planClimb(m.id, m.data.players, m.data.state, false));
    }
    return plans;
  }, [sessions, rooms, matches.finished, seen, me.id]);
  useCountRetry(recount);

  const daily = sessions.find((s) => s.id === dailyId(today));
  const { mine: myDaily } = useSealedAll<TriviaAnswer>(daily?.id ?? '');
  const dailyKnown = daily ? myDaily.filter((s) => s.answer?.pick === daily.steps[s.step]?.a && s.answer?.id === daily.steps[s.step]?.id).length : 0;
  const known = useMemo(() => new Set([...sessions.map((s) => s.id), ...rooms.map((r) => r.id), ...matches.finished.map((m) => m.id)]), [sessions, rooms, matches.finished]);
  return {
    dailyKnown, known, today, buckets, daily, dailyProgress: daily ? Math.max(progress.get(daily.id) ?? 0, count(daily, me.id)) : 0,
    stack, climbs: matches.active, matches, liveRoom, canBank: lists.canBank, tidy: () => tidy.current(),
  };
}
