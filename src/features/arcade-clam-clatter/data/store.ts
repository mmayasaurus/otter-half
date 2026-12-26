// Everything Clam Clatter keeps: my private runs, the one Shared Wall (compare-and-set), chalk lines, the book of
// past walls and the windowsill. A launch is always written down here before anybody sees it fly.
import { useEffect, useMemo, useState } from 'react';
import { ConflictError, OfflineError, db, now, useCollection, useDoc, useMe, useSession } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import { activity, day, notify, stats, useMySetting } from '@/core/services';
import { link } from '@/core/nav';
import { ARCADE_GAMES, newSeed, recordOutcome, rewardMoment, seedFrom, submitCoopRecord } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { FINDS, copy, type Find } from '../content';
import { isRunDoc, isStaleRun, savedState } from '../logic/run';
import { bringAshore, findOrder, isJointWall, isWallDoc, launchOnWall, logId, logOf, newWall, type WallLaunch } from '../logic/turns';
import type { ChalkDoc, RunDoc, Seat, ShelfDoc, WallDoc, WallLogDoc } from '../logic/types';
import { clock } from './clock';

export const GAME_ID = 'arcade-clam-clatter';

const C = {
  walls: `${GAME_ID}.walls`,
  chalk: `${GAME_ID}.chalk`,
  log: `${GAME_ID}.log`,
  shelf: `${GAME_ID}.shelf`,
  runs: `${GAME_ID}.runs`,
} as const;
const WALL_ID = 'shared';
const SHELF_ID = 'total';

const json = (value: unknown): Json => value as Json;

/** Side work that must never stop the game: a missing connection is expected, anything else is reported. */
function background(what: string, work: () => Promise<unknown>): void {
  work().catch((error: unknown) => {
    if (!(error instanceof OfflineError)) console.warn(`[clam-clatter] could not ${what}`, error);
  });
}

export type WriteResult = 'ok' | 'conflict' | 'offline';

/** Compare-and-set writes answer in one of three ways; anything else is a bug and is thrown. */
async function guarded(work: () => Promise<unknown>): Promise<WriteResult> {
  try {
    await work();
    return 'ok';
  } catch (error) {
    if (error instanceof ConflictError) return 'conflict';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

const ANSWER_LIMIT_MS = 4000;

/**
 * False while "nothing here" may only mean "not here yet": a new device or an emptied browser starts without a cache.
 * True once the server has answered, when we are offline, or after a few seconds of silence.
 */
function useAnswered(coll: string, limitMs = ANSWER_LIMIT_MS): boolean {
  const [answered, setAnswered] = useState(false);
  useEffect(() => {
    let live = true;
    const done = (): void => {
      if (live) setAnswered(true);
    };
    const timer = setTimeout(done, limitMs);
    db.load(coll).then(done, done);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [coll, limitMs]);
  return answered;
}

// ---------------------------------------------------------------- my own memory

/** The last launch I have watched; `ended` once I have also seen that wall's end card. */
export interface Seen { wallNo: number; moveNo: number; ended?: true }
const NOTHING_SEEN: Seen = { wallNo: 0, moveNo: 0 };
/** Where the services keep a member's own settings (docs/api/services.md, "Collections the services own"). */
const MY_SETTINGS = 'core.mysettings';
const REMEMBER_LIMIT_MS = 1500;

/** `known` says when the value can be trusted: a setting reads as its fallback until it has been loaded. */
export function useSeen(): { seen: Seen; known: boolean; remember: (seen: Seen) => void } {
  const [seen, set] = useMySetting<Seen>(`${GAME_ID}.seen`, NOTHING_SEEN);
  const answered = useAnswered(MY_SETTINGS, REMEMBER_LIMIT_MS);
  return { seen, known: answered || seen !== NOTHING_SEEN, remember: (next) => background('remember what I watched', () => set(next)) };
}

export type FireMode = 'release' | 'button';
export const useFireMode = (): [FireMode, (mode: FireMode) => void] => {
  const [mode, set] = useMySetting<FireMode>(`${GAME_ID}.fireMode`, 'release');
  return [mode === 'button' ? 'button' : 'release', (next) => background('save a setting', () => set(next))];
};
export const useAutoFast = (): [boolean, (on: boolean) => void] => {
  const [on, set] = useMySetting<boolean>(`${GAME_ID}.autoFast`, false);
  return [on === true, (next) => background('save a setting', () => set(next))];
};
export const useEndlessBest = (): [number, (rows: number) => void] => {
  const [rows, set] = useMySetting<number>(`${GAME_ID}.endlessBest`, 0);
  return [rows, (next) => background('keep the longest hold', () => set(next))];
};

// ---------------------------------------------------------------- my runs

/** `loading` holds until a missing run is known to be the last word, so a fresh wall never overwrites a kept one. */
export function useSavedRun(slot: string): { run: RunDoc | undefined; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<RunDoc>(C.runs, me ? `${me.id}.${slot}` : null);
  const answered = useAnswered(C.runs);
  const run = isRunDoc(data) ? data : undefined;
  return { run, loading: loading || (savedState(run) !== 'resume' && !answered) };
}

export function saveRun(memberId: string, slot: string, run: RunDoc): void {
  background('save the run', () => db.set(C.runs, `${memberId}.${slot}`, run, { private: true }));
}

/** The results have been read; nobody comes back to this one. Only ever removes the run it was asked about. */
export function dropRun(memberId: string, slot: string, runId: string): void {
  const id = `${memberId}.${slot}`;
  if (db.get<RunDoc>(C.runs, id)?.data?.runId !== runId) return;
  background('put a finished run away', () => db.del(C.runs, id));
}

export function tidyRuns(memberId: string): void {
  background('tidy old runs', async () => {
    const docs = await db.fetch<RunDoc>(C.runs);
    const yesterday = day.add(day.today(), -1);
    const mine = `${memberId}.`;
    const old = docs.filter((d) => d.id.startsWith(mine) && isStaleRun(d.id.slice(mine.length), d.data, d.updatedAt, now(), yesterday));
    if (old.length > 0) await db.batch(old.slice(0, 50).map((d): BatchOp => ({ op: 'del', coll: C.runs, id: d.id })));
  });
}

/** Does the installed catalog know Endless? Then the kit keeps its records and shows its results. */
export const endlessIsCatalogued = (): boolean =>
  ARCADE_GAMES.some((game) => game.id === GAME_ID && game.variants.some((variant) => variant.id === 'endless'));

/** Endless without a catalog entry: my own best, my statistics, and the first run of the day. */
export function countEndlessHere(run: RunDoc): void {
  background('count an Endless run', async () => {
    await stats.record(GAME_ID, { result: 'done', vs: 'solo', mode: 'endless', key: `endless:${run.runId}` });
    await rewardMoment('run.first-of-day', { gameId: GAME_ID });
  });
}

// ---------------------------------------------------------------- the Shared Wall

export interface WallView {
  doc: Doc<WallDoc> | undefined;
  wall: WallDoc | undefined;
  loading: boolean;
}

export function useWall(): WallView {
  const { doc, data, loading } = useDoc<WallDoc>(C.walls, WALL_ID);
  const answered = useAnswered(C.walls);
  return { doc, wall: isWallDoc(data) ? data : undefined, loading: loading || (!doc && !answered) };
}

const turnKey = (memberId: string): string => `${GAME_ID}:turn:${memberId}`;
const ashoreKey = (wallNo: number): string => `${GAME_ID}:ashore:${wallNo}`;
const wallLink = (): string => link(GAME_ID, '/wall');

export async function startWall(opts: { view: WallView; me: Member; partner: Member; comfort: ComfortLevel }): Promise<WriteResult> {
  const { view, me, partner, comfort } = opts;
  if (view.wall?.core.status === 'playing') return 'conflict';
  const wall = newWall({
    wallNo: (view.wall?.wallNo ?? 0) + 1, seed: newSeed(), seats: [me.id, partner.id], comfort, at: clock(),
  });
  return guarded(() => db.set(C.walls, WALL_ID, wall, { ifRev: view.doc?.rev ?? 0 }));
}

/** The Raft day on which this phone last asked for the "first of the day" reward (the grant itself is keyed). */
let rewardedDay = '';

/** One launch: decided, written down with its finds and its place in the book, and only then shown. */
export async function launchWall(opts: {
  view: WallView; me: Member; partner: Member; seat: Seat; aim: number; coverActive: boolean; jointBest: number | undefined;
}): Promise<{ result: WriteResult; launch?: WallLaunch }> {
  const { view, me, partner, seat, aim, coverActive, jointBest } = opts;
  if (!view.doc || !view.wall) return { result: 'conflict' };
  const launch = launchOnWall(view.wall, seat, aim, { at: clock(), coverActive });
  const { wall } = launch;
  const { rev } = view.doc;
  const result = await guarded(() => db.batch([
    { op: 'set', coll: C.walls, id: WALL_ID, data: json(wall), opts: { ifRev: rev } },
    ...(launch.found ? [{ op: 'inc', coll: C.shelf, id: SHELF_ID, field: 'finds', by: 1 } satisfies BatchOp] : []),
    ...(launch.ashore ? [{ op: 'set', coll: C.log, id: logId(wall.wallNo), data: json(logOf(wall)) } satisfies BatchOp] : []),
  ]));
  if (result !== 'ok') return { result };

  const { rows } = wall.core;
  background('clear my turn notice', () => notify.clear(turnKey(me.id)));
  if (launch.ashore) ashoreNews(wall, me, partner, jointBest);
  else {
    const cover = wall.last?.cover === true;
    background('pass the turn', () => notify.partner({
      feature: GAME_ID, kind: 'turn', title: copy.notify.turnTitle, link: wallLink(), key: turnKey(partner.id),
      body: cover ? copy.notify.coverBody(me.name) : copy.notify.turnBody(me.name, launch.outcome.opened.length, rows),
    }));
  }
  const { mark } = launch;
  if (mark !== null) {
    background('reward a high-tide mark', () => rewardMoment('coop.milestone', { gameId: GAME_ID, key: `clam-mark:${mark}`, big: mark >= 50 }));
    background('post a high-tide mark', () => activity.post({
      feature: GAME_ID, icon: '🐚', together: true, key: `${GAME_ID}:mark:${mark}`, link: wallLink(), text: copy.feed.mark(mark),
    }));
  }
  const today = day.today();
  if (rewardedDay !== today) {
    rewardedDay = today;
    background('reward the first launch of the day', () => rewardMoment('run.first-of-day', { gameId: GAME_ID }));
  }
  return { result, launch };
}

/** Said once, by the phone whose write ended the wall. */
function ashoreNews(wall: WallDoc, me: Member, partner: Member, jointBest: number | undefined): void {
  const { rows } = wall.core;
  for (const memberId of wall.seats) background('clear a turn notice', () => notify.clear(turnKey(memberId)));
  background('say that the wall came ashore', () => notify.partner({
    feature: GAME_ID, kind: 'info', title: copy.notify.ashoreTitle(rows), body: copy.notify.ashoreBody, link: wallLink(), key: ashoreKey(wall.wallNo),
  }));
  if (!isJointWall(wall)) return;
  const record = rows > 0 && (jointBest === undefined || rows > jointBest);
  background('post the wall', () => activity.post({
    feature: GAME_ID, icon: '🐚', together: true, key: `${GAME_ID}:wall:${wall.wallNo}`, link: wallLink(), text: copy.feed.ashore(rows, record),
  }));
}

/** Either partner may end a wall early, or put away one from other rules. */
export async function endWall(view: WallView, me: Member, partner: Member, jointBest: number | undefined): Promise<WriteResult> {
  if (!view.doc || view.wall?.core.status !== 'playing') return 'conflict';
  const wall = bringAshore(view.wall, clock());
  const { rev } = view.doc;
  const result = await guarded(() => db.batch([
    { op: 'set', coll: C.walls, id: WALL_ID, data: json(wall), opts: { ifRev: rev } },
    { op: 'set', coll: C.log, id: logId(wall.wallNo), data: json(logOf(wall)) },
  ]));
  if (result === 'ok') ashoreNews(wall, me, partner, jointBest);
  return result;
}

/** My own statistics: once per ended wall, however often this is called. */
export function countWall(wallNo: number): void {
  background('note the wall in my statistics', () => stats.record(GAME_ID, { result: 'done', vs: 'partner', mode: 'wall', key: `wall:${wallNo}` }));
}

/** Walls whose end this phone has already dealt with since it was opened. */
const settled = new Set<string>();

/**
 * Records, the rope, my share of the Shells and my statistics for a wall that has ended. Every call is keyed or only
 * ever raises a record, so a second phone, a reload or a second look changes nothing.
 */
export function settleWall(wall: WallDoc, me: Member): void {
  const once = `${me.id}.${wall.wallNo}.${wall.startedAt}`;
  if (wall.core.status !== 'ashore' || settled.has(once)) return;
  settled.add(once);
  const { rows, bestClatter } = wall.core;
  const key = `clam-wall:${wall.wallNo}`;
  background('keep the joint records', async () => {
    await submitCoopRecord(GAME_ID, 'wall-rows', rows, 'higher');
    await submitCoopRecord(GAME_ID, 'wall-clatter', bestClatter, 'higher');
  });
  if (isJointWall(wall)) {
    background('count the wall for both', async () => {
      await recordOutcome({ gameId: GAME_ID, kind: 'coop', key });
      await rewardMoment('coop.win', { gameId: GAME_ID, key });
    });
  }
  countWall(wall.wallNo);
  background('clear the news', () => notify.clear(ashoreKey(wall.wallNo)));
}

// ---------------------------------------------------------------- chalk

export function useChalk(memberId: string | undefined): ChalkDoc | undefined {
  return useDoc<ChalkDoc>(C.chalk, memberId ?? null).data;
}

export function saveChalk(memberId: string, wall: WallDoc, aim: number): void {
  background('leave a chalk line', () => db.set(C.chalk, memberId, { wallNo: wall.wallNo, moveNo: wall.moveNo, aim } satisfies ChalkDoc));
}

// ---------------------------------------------------------------- the book and the windowsill

export function useWallLog(): { walls: WallLogDoc[]; loading: boolean } {
  const { docs, loading } = useCollection<WallLogDoc>(C.log);
  const walls = docs.map((d) => d.data).filter((w) => typeof w?.wallNo === 'number' && typeof w.rows === 'number').sort((a, b) => b.wallNo - a.wallNo);
  return { walls, loading };
}

/** The finds on our sill, in the order they came: the same on both phones. */
export function useSill(): { finds: Find[]; order: Find[]; raw: number; loading: boolean } {
  const { data, loading } = useDoc<ShelfDoc>(C.shelf, SHELF_ID);
  const { space } = useSession();
  const spaceId = space?.id ?? '';
  const order = useMemo(() => findOrder(FINDS, seedFrom('clam-finds', spaceId)), [spaceId]);
  // The counter may run past the last find; the sill is simply full then.
  const raw = Math.max(0, Math.floor(data?.finds ?? 0));
  return { finds: order.slice(0, raw), order, raw, loading };
}

/** Both partners have to switch this on before either may take a launch for the other. */
export const COVER_KEY = `${GAME_ID}.cover`;
