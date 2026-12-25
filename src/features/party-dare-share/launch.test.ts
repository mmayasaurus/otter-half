import { describe, expect, it } from 'vitest';
import { newState } from './game';
import { launchConfig, launchedGame, spareTwin } from './launch';
import type { DsMatch, Row } from './model';

const launch = { playlistId: 'p1', stepIndex: 2, returnTo: '/f/party-date-night/run/p1' };
const row = (id: string, over: Partial<DsMatch> = {}, n = 0): Row => {
  const config = launchConfig(launch);
  return { id, mySeat: 0, match: {
    v: 1, game: 'party-dare-share', players: ['a', 'b'], state: { ...newState(config), n }, turn: 0, moveCount: n, status: 'active',
    result: null, config, seed: 's', aiLevel: null, startedAt: 1, startedBy: 'a', updatedAt: 1, finishedAt: null, lastMove: null,
    history: [], seriesId: 'x', seriesGame: 1, rematchId: null, ...over,
  } };
};

describe('a launched game', () => {
  it('is capped at six cards unless told otherwise, within reason', () => {
    expect(launchConfig(launch)).toEqual({ warm: false, cap: 6, launch });
    expect([1, 2, 9, 99].map((rounds) => launchConfig({ ...launch, rounds }).cap)).toEqual([2, 2, 9, 20]);
  });
  it('keeps only the parts of a filter it honours', () => {
    expect(launchConfig({ ...launch, filter: { minutesMax: 3, moods: ['cozy'], depth: [1, 4], categories: ['x'] } }).deal).toEqual({ minutesMax: 3, moods: ['cozy'] });
    expect(launchConfig({ ...launch, filter: { depth: [1, 4] } })).not.toHaveProperty('deal');
  });
  it('is the same one on both phones', () => {
    const other = { ...row('a0'), match: { ...row('a0').match, config: launchConfig({ ...launch, stepIndex: 3 }) } };
    expect(launchedGame([row('b2'), row('b1'), other], launch)?.id).toBe('b1');
    expect(launchedGame([row('b2'), row('b1', { status: 'abandoned' })], launch)?.id).toBe('b2');
    expect(launchedGame([row('b1', { status: 'finished' }, 6)], launch)?.id).toBe('b1');
    expect(launchedGame([other], launch)).toBeUndefined();
  });
  it('gives up its empty twin, on the phone that made it', () => {
    const rows = [row('b1'), row('b2')];
    expect(spareTwin(rows[1]!, rows, 'a')).toBe('b1');
    expect(spareTwin(rows[1]!, rows, 'b')).toBeNull();
    expect(spareTwin(rows[0]!, rows, 'a')).toBeNull();
    expect(spareTwin(row('b2', {}, 1), rows, 'a')).toBeNull();
  });
});
