import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { LEFTOVER_MAX_AGE_MS, clearCheckpoint, leftoverSummary, readCheckpoint, saveCheckpoint, takeLeftover } from './checkpoint';
import { pauseRecord, startRecord } from './math';

const KEY = 'test.breath';
afterEach(() => {
  clearCheckpoint(KEY);
  vi.useRealTimers();
});

describe('checkpoints', () => {
  it('round-trips and is used once', () => {
    const t = now();
    saveCheckpoint(KEY, startRecord(t - 45_000, 180), 30, t);
    expect(readCheckpoint(KEY)).toMatchObject({ countAfterSec: 30, lastAliveAt: t });
    expect(takeLeftover(KEY)).toMatchObject({ endedBy: 'recovered', elapsedSec: 45, counted: true, completed: false, minutes: 1, endedAt: t });
    expect(takeLeftover(KEY)).toBeNull();
    expect(getPref<unknown>(`pet-calm-kit.cp.${KEY}`, 'none')).toBeNull();
  });

  it('counts only up to the last sign of life', () => {
    const rec = startRecord(0, 600);
    expect(leftoverSummary({ rec, countAfterSec: 30, lastAliveAt: 50_000 }, 5_000_000)?.elapsedSec).toBe(50);
  });

  it('counts only up to the pause for a paused session', () => {
    const rec = pauseRecord(startRecord(0, 600), 20_000);
    expect(leftoverSummary({ rec, countAfterSec: 30, lastAliveAt: 50_000 }, 60_000)).toMatchObject({ elapsedSec: 20, counted: false, endedAt: 20_000 });
  });

  it('drops notes older than 48 hours and sessions under a second', () => {
    const cp = { rec: startRecord(0, 600), countAfterSec: 30, lastAliveAt: 50_000 };
    expect(leftoverSummary(cp, 50_000 + LEFTOVER_MAX_AGE_MS)).not.toBeNull();
    expect(leftoverSummary(cp, 50_001 + LEFTOVER_MAX_AGE_MS)).toBeNull();
    expect(leftoverSummary({ ...cp, lastAliveAt: 900 }, 1000)).toBeNull();
  });
});
