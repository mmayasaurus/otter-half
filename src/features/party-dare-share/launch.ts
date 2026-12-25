// One game per Moonpath step, whichever phone gets there first (spec 4.12).
import { db, session } from '@/core/sdk';
import { handoffSessionId, type PartyLaunch } from '@/kits/party-play-kit';
import { LAUNCH_CARDS, LAUNCH_MAX, LAUNCH_MIN, LAUNCH_WAIT_MS, game, type DsConfig } from './game';
import { actions, rowsNow } from './matchApi';
import type { Row } from './model';

export type LaunchKey = Pick<PartyLaunch, 'playlistId' | 'stepIndex'>;

export function launchConfig(launch: PartyLaunch): DsConfig {
  const { playlistId, stepIndex, returnTo, rounds, filter } = launch;
  const cap = Math.min(LAUNCH_MAX, Math.max(LAUNCH_MIN, Math.round(rounds ?? LAUNCH_CARDS)));
  const deal: DsConfig['deal'] = {
    ...(filter?.minutesMax ? { minutesMax: filter.minutesMax } : {}), ...(filter?.moods?.length ? { moods: [...filter.moods] } : {}),
  };
  return { warm: false, cap, launch: { playlistId, stepIndex, returnTo }, ...(Object.keys(deal).length ? { deal } : {}) };
}

/** Both phones settle on the same game: the smallest id that has not been called off. */
export function launchedGame(rows: readonly Row[], key: LaunchKey): Row | undefined {
  return rows
    .filter(({ match: { config: { launch }, status, state } }) => launch?.playlistId === key.playlistId && launch.stepIndex === key.stepIndex
      && !(status === 'abandoned' && state.n === 0))
    .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
}

/** An empty game of mine that lost to its twin. */
export function spareTwin(row: Row, rows: readonly Row[], me: string): string | null {
  const { config: { launch }, status, state, startedBy } = row.match;
  if (!launch || status !== 'active' || state.n > 0) return null;
  const twin = launchedGame(rows, launch);
  return twin && twin.id !== row.id && startedBy === me ? twin.id : null;
}

function waitFor(me: string, key: LaunchKey, ms: number): Promise<Row | undefined> {
  return new Promise((resolve) => {
    const look = () => launchedGame(rowsNow(me), key);
    const end = (row: Row | undefined) => { clearTimeout(timer); off(); resolve(row); };
    const timer = setTimeout(() => end(look()), ms);
    const off = db.subscribe(game.collection, () => { const row = look(); if (row) end(row); });
  });
}

const running = new Map<string, Promise<{ id: string } | { offline: true } | { error: true }>>();

export function openLaunch(launch: PartyLaunch): Promise<{ id: string } | { offline: true } | { error: true }> {
  const key = handoffSessionId(launch);
  const going = running.get(key);
  if (going) return going;
  const job = start(launch).finally(() => running.delete(key));
  running.set(key, job);
  return job;
}

async function start(launch: PartyLaunch): Promise<{ id: string } | { offline: true } | { error: true }> {
  const { me, partner } = session.get();
  if (!me || !partner) return { error: true };
  await db.load(game.collection).catch(() => undefined);
  let row = launchedGame(rowsNow(me.id), launch);
  if (!row && me.id > partner.id) row = await waitFor(me.id, launch, LAUNCH_WAIT_MS);
  if (row) return { id: row.id };
  const made = await actions.create({ vs: 'partner', first: 'random', config: launchConfig(launch) });
  if (made.ok) return { id: launchedGame(rowsNow(me.id), launch)?.id ?? made.id };
  return made.reason === 'offline' ? { offline: true } : { error: true };
}
