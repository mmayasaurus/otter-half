import { describe, expect, it } from 'vitest';
import { COLL, LAST_CALL_MS, PING_COOLDOWN_MS, RUN_MAX_MS } from '../constants';
import type { RunDoc } from '../types';
import {
  isActiveRun, isLapsed, isLastCallItem, isNewDuringRun, lastCallOpen, pingAllowed, planEndRun, planRunRepairs, planStartRun,
  progressCaption, progressQuarter, recentLanding, runProgress,
} from './run';
import { ME, T0, YOU, row } from './testkit';

const run = (over: Partial<RunDoc> = {}): RunDoc => ({ listId: 'L', by: ME, startedAt: T0, lastCallUntil: T0 + LAST_CALL_MS, pingSent: true, ...over });

describe('a run', () => {
  it('is active until it ends, lapses or is replaced', () => {
    const list = { runId: 'r1' };
    expect(isActiveRun(list, 'r1', run(), T0 + 5)).toBe(true);
    expect(isActiveRun(list, 'r2', run(), T0 + 5)).toBe(false);
    expect(isActiveRun({ runId: null }, 'r1', run(), T0)).toBe(false);
    expect(isActiveRun(list, 'r1', run({ endedAt: T0 + 1 }), T0 + 5)).toBe(false);
    expect(isActiveRun(list, 'r1', run(), T0 + RUN_MAX_MS)).toBe(false);
    expect(isLapsed(run(), T0 + RUN_MAX_MS)).toBe(true);
    expect(isActiveRun(list, 'r1', undefined, T0)).toBe(false);
  });

  it('knows last-call things by when they were added, however late they sync', () => {
    const adds = (m: string, at: number) => row('x', 'coffee', { adds: { [m]: { at } } });
    expect(isLastCallItem(adds(YOU, T0 + 60_000), run())).toBe(true);
    expect(isLastCallItem(adds(ME, T0 + 60_000), run())).toBe(false);
    expect(isLastCallItem(adds(YOU, T0 - 1), run())).toBe(false);
    expect(isLastCallItem(adds(YOU, T0 + LAST_CALL_MS + 1), run())).toBe(false);
    expect(isNewDuringRun(adds(YOU, T0 + LAST_CALL_MS + 1), run(), ME)).toBe(true);
    expect([lastCallOpen(run(), T0), lastCallOpen(run(), T0 + LAST_CALL_MS)]).toEqual([true, false]);
  });

  it('counts what is open and what was ticked since it began', () => {
    const p = runProgress([
      row('a', 'a'), row('b', 'b', { done: true, doneAt: T0 + 9 }), row('old', 'c', { done: true, doneAt: T0 - 9 }),
      row('gone', 'd', { deletedAt: T0 + 1 }),
    ], run());
    expect(p).toEqual({ got: 1, total: 2, fraction: 0.5 });
    expect(progressCaption({ got: 1, total: 4, fraction: 0.25 })).toBe('1 of 4 in the basket');
    expect(progressCaption({ got: 2, total: 4, fraction: 0.5 })).toBe('Halfway there');
    expect(progressCaption({ got: 3, total: 4, fraction: 0.75 })).toBe('Last one!');
    expect(progressCaption({ got: 4, total: 4, fraction: 1 })).toBe('All in!');
    expect(progressQuarter({ got: 3, total: 4, fraction: 0.75 })).toBe(3);
  });

  it('keeps what was picked up when a late clear sweeps it, and drops what was removed', () => {
    const got = { done: true, doneAt: T0 + 5 };
    const p = runProgress([
      row('a', 'a', { ...got, clearedAt: T0 + 9 }), row('b', 'b', got), row('c', 'c'),
      row('before', 'd', { done: true, doneAt: T0 - 9, clearedAt: T0 + 9 }), row('removed', 'e', { ...got, deletedAt: T0 + 9 }),
      row('last time', 'f', { ...got, clearedAt: T0 - 1, doneAt: T0 - 2, adds: { [ME]: { at: T0 - 5 } } }),
    ], run());
    expect(p).toMatchObject({ got: 2, total: 3 });
  });

  it('pings once per half hour, and never about a private list or into the void', () => {
    expect(pingAllowed([], 'L', ME, T0, true, true)).toBe(true);
    expect(pingAllowed([run()], 'L', ME, T0 + 60_000, true, true)).toBe(false);
    expect(pingAllowed([run({ by: YOU })], 'L', ME, T0 + 60_000, true, true)).toBe(true);
    expect(pingAllowed([run()], 'L', ME, T0 + PING_COOLDOWN_MS + 1, true, true)).toBe(true);
    expect(pingAllowed([], 'L', ME, T0, false, true)).toBe(false);
    expect(pingAllowed([], 'L', ME, T0, true, false)).toBe(false);
  });

  it('starts and ends in one batch', () => {
    expect(planStartRun('r', 'L', ME, T0, true, false)).toMatchObject([{ op: 'set', coll: COLL.runs }, { patch: { runId: 'r' } }]);
    expect(planStartRun('r', 'L', ME, T0, true, true)[0]).toMatchObject({ opts: { private: true } });
    expect(planEndRun('r', 'L', ME, T0, 'landed', { got: 3, total: 4, fraction: 0.75 })).toMatchObject([
      { patch: { outcome: 'landed', got: 3, total: 4, endedBy: ME } }, { patch: { runId: null } },
    ]);
  });

  it('settles a double start and closes a lapsed run', () => {
    const runs = [{ id: 'mine', data: run() }, { id: 'theirs', data: run({ by: YOU }) }];
    expect(planRunRepairs({ id: 'L', runId: 'theirs' }, runs, ME, T0 + 5)).toMatchObject([{ id: 'mine', patch: { outcome: 'merged' } }]);
    expect(planRunRepairs({ id: 'L', runId: 'theirs' }, runs, YOU, T0 + 5)).toEqual([]);
    expect(planRunRepairs({ id: 'L', runId: 'mine' }, [runs[0]], YOU, T0 + RUN_MAX_MS + 5)).toMatchObject([
      { id: 'mine', patch: { outcome: 'lapsed', endedAt: T0 + RUN_MAX_MS } }, { id: 'L', patch: { runId: null } },
    ]);
  });

  it('shows the latest landing for a day', () => {
    const landed = run({ outcome: 'landed', endedAt: T0 + 9 });
    expect(recentLanding([{ id: 'a', data: landed }], 'L', T0 + 10)?.id).toBe('a');
    expect(recentLanding([{ id: 'a', data: landed }], 'L', T0 + 9 + 86_400_000)).toBeNull();
    expect(recentLanding([{ id: 'a', data: run({ outcome: 'cancelled', endedAt: T0 }) }], 'L', T0)).toBeNull();
  });
});
