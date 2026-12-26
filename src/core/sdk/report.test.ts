import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { QUIET, WRITE_GRACE, createConnectionReport, type RawConnection } from './report';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(raw: Partial<RawConnection> = {}) {
  const state: RawConnection = { online: true, refreshing: false, pendingWrites: 0, oldestWrite: null, ...raw };
  const changed = vi.fn();
  const report = createConnectionReport(() => state, changed);
  const put = (next: Partial<RawConnection>) => {
    Object.assign(state, next);
    report.update();
  };
  put({});
  changed.mockClear();
  return { report, changed, put };
}

it('says nothing about writes that are confirmed quickly, however many there are', () => {
  const { report, changed, put } = setup();
  for (let i = 0; i < 20; i++) {
    put({ pendingWrites: 1, oldestWrite: Date.now() });
    vi.advanceTimersByTime(150);
    put({ pendingWrites: 0, oldestWrite: null });
    vi.advanceTimersByTime(50);
  }
  expect(changed).not.toHaveBeenCalled();
  expect(report.get()).toEqual({ online: true, syncing: false, pendingWrites: 0 });
});

it('reports a write that has to wait', () => {
  const { report, changed, put } = setup();
  put({ pendingWrites: 2, oldestWrite: Date.now() });
  vi.advanceTimersByTime(WRITE_GRACE);
  expect(report.get()).toEqual({ online: true, syncing: true, pendingWrites: 2 });
  put({ pendingWrites: 0, oldestWrite: null });
  vi.advanceTimersByTime(QUIET);
  expect(report.get()).toEqual({ online: true, syncing: false, pendingWrites: 0 });
  expect(changed.mock.calls.length).toBeLessThanOrEqual(3);
});

it('offline, every waiting write counts at once, and keeps counting while it is delivered', () => {
  const { report, put } = setup({ online: false });
  put({ pendingWrites: 1, oldestWrite: Date.now() });
  expect(report.get()).toEqual({ online: false, syncing: false, pendingWrites: 1 });
  put({ pendingWrites: 3 });
  put({ online: true });
  expect(report.get()).toEqual({ online: true, syncing: true, pendingWrites: 3 });
});

it('reading is reported at once, and back-to-back reads as one', () => {
  const { report, changed, put } = setup();
  put({ refreshing: true });
  expect(report.get().syncing).toBe(true);
  for (let i = 0; i < 5; i++) {
    put({ refreshing: false });
    vi.advanceTimersByTime(QUIET / 2);
    put({ refreshing: true });
  }
  put({ refreshing: false });
  expect(changed).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(QUIET);
  expect(report.get().syncing).toBe(false);
  expect(changed).toHaveBeenCalledTimes(2);
});
