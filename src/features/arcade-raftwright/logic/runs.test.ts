import { describe, expect, it } from 'vitest';
import { cellsAt, unpackBoard } from './deck';
import { nearestSpot } from './snap';
import { RULES_VERSION } from './rules';
import { MAX_GAP_MS, closeRun, freshRun, isOtherState, laySolo, openRun, resultOf, takeBack, turnBundle, type RunRequest } from './runs';
import type { RunDoc } from './types';

const ids = { seed: 77, runId: 'r1', at: 1000 };
const free: RunRequest = { variant: 'endless', context: { kind: 'free' }, comfort: 'rolling' };
const daily: RunRequest = { variant: 'deck20', context: { kind: 'daily', raftDay: '2026-05-01' }, comfort: 'choppy', seed: 9 };

/** Lays bundles wherever the first one fits until nothing is left to do. */
function playOut(start: RunDoc): RunDoc {
  let run = start;
  for (let guard = 0; run.core.status === 'playing' && guard < 5000; guard++) {
    const board = unpackBoard(run.core.board);
    const move = run.core.tray.flatMap((held, slot) => {
      if (!held) return [];
      for (let i = 0; i < 63; i++) {
        const spot = nearestSpot(board, held.code, i % 7, Math.floor(i / 7));
        if (spot) return [{ slot, ...spot }];
      }
      return [];
    })[0]!;
    run = laySolo(run, move.slot, move.col, move.row, 1000).run;
  }
  return run;
}

describe('opening a run', () => {
  it('starts with the asked seed, or a new one', () => {
    expect(openRun(undefined, daily, ids).run.core).toMatchObject({ seed: 9, limit: 20, recipe: 'standard' });
    expect(openRun(undefined, free, ids).run.core).toMatchObject({ seed: 77, limit: null, recipe: 'standard' });
  });
  it('uses the choppy pile only in free Endless', () => {
    expect(freshRun({ ...free, comfort: 'choppy' }, ids).core.recipe).toBe('choppy');
    expect(freshRun({ ...free, comfort: 'choppy', variant: 'deck20' }, ids).core.recipe).toBe('standard');
    expect(freshRun({ ...free, comfort: 'choppy', context: { kind: 'challenge', challengeId: 'c' } }, ids).core.recipe).toBe('standard');
  });
  it('picks a saved deck up again, and never restarts a daily on another seed', () => {
    const saved = freshRun(daily, ids);
    expect(openRun(saved, daily, { ...ids, runId: 'r2' })).toEqual({ run: saved, state: 'playing', outdated: false });
    expect(openRun(saved, { ...daily, seed: 10 }, { ...ids, runId: 'r2' }).run.runId).toBe('r2');
    expect(openRun(saved, { ...daily, fresh: true }, { ...ids, runId: 'r2' }).run.runId).toBe('r2');
  });
  it('drops a deck from other rules and says so', () => {
    const old = { ...freshRun(free, ids), rulesVersion: RULES_VERSION - 1 };
    const opened = openRun(old, free, { ...ids, runId: 'r2' });
    expect(opened.outdated).toBe(true);
    expect(opened.run.rulesVersion).toBe(RULES_VERSION);
  });
  it('counts a finished deck that was cut off, once', () => {
    const over = closeRun(playOut(freshRun({ ...free, variant: 'deck20' }, ids)));
    const request: RunRequest = { ...free, variant: 'deck20' };
    expect(openRun(over, request, ids)).toEqual({ run: over, state: 'count', outdated: false });
    expect(openRun({ ...over, submitted: true }, request, { ...ids, runId: 'r2' })).toMatchObject({ state: 'playing', run: { runId: 'r2' } });
  });
});

describe('playing', () => {
  it('counts a long pause as one minute at most', () => {
    const run = freshRun(free, ids);
    const code = run.core.tray[0]!.code;
    expect(cellsAt(code, 0, 0).length).toBeGreaterThan(0);
    expect(laySolo(run, 0, 0, 0, 5 * MAX_GAP_MS).run.activeMs).toBe(MAX_GAP_MS);
    expect(laySolo(run, 0, 0, 0, 1200.4).run.activeMs).toBe(1200);
  });
  it('takes one bundle back, exactly, and only one', () => {
    const run = freshRun(free, ids);
    const laid = laySolo(run, 0, 0, 0, 10).run;
    const back = takeBack(laid)!;
    expect(back.run.core).toEqual(run.core);
    expect(back.lashed).toBe(false);
    expect(takeBack(back.run)).toBeNull();
  });
  it('turns bundles only in calm', () => {
    const calm = freshRun({ ...free, comfort: 'calm' }, { ...ids, seed: 3 });
    const slot = calm.core.tray.findIndex((s) => s!.code >= 6 && s!.code <= 9 || s!.code === 2);
    if (slot >= 0) expect(turnBundle(calm, slot).core.tray[slot]!.code).not.toBe(calm.core.tray[slot]!.code);
    const rolling = freshRun(free, ids);
    expect(turnBundle(rolling, 0).core).toEqual(rolling.core);
  });
  it('closes only a finished deck and reports it', () => {
    const run = freshRun({ ...free, variant: 'deck20' }, ids);
    expect(closeRun(run).core.status).toBe('playing');
    const over = closeRun(playOut(run));
    expect(over.core.status).toBe('over');
    expect(over.undo).toBeNull();
    const result = resultOf(over, { bundles: 'B', planks: 'P', masts: 'M', lashes: 'L', chain: 'C' });
    expect(result).toMatchObject({ variantId: 'deck20', seed: 77, runId: 'r1', score: over.core.score, durationMs: over.activeMs });
    expect(Object.keys(result.detail!)).toEqual(['B', 'P', 'M', 'L', 'C']);
  });
});

describe('telling two copies of a run apart', () => {
  it('sees a move, a turn or another run, and nothing else', () => {
    const run = freshRun({ ...free, comfort: 'calm' }, ids);
    expect(isOtherState(run, structuredClone(run))).toBe(false);
    expect(isOtherState(run, { ...run, submitted: true, activeMs: 5 })).toBe(false);
    expect(isOtherState(run, { ...run, runId: 'r2' })).toBe(true);
    const spot = nearestSpot(unpackBoard(run.core.board), run.core.tray[0]!.code, 3, 3)!;
    expect(isOtherState(run, laySolo(run, 0, spot.col, spot.row, 0).run)).toBe(true);
  });
});
