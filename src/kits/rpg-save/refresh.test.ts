import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HANDOVER_MS, refresh } from './refresh';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

/** A browser with a newer version that is `installing` or `waiting`; it takes over when asked, if `obeys`. */
function browser(state: 'installing' | 'waiting' | 'none', obeys = true) {
  const container = new EventTarget();
  const worker = Object.assign(new EventTarget(), {
    state: state === 'installing' ? 'installing' : 'installed',
    postMessage: vi.fn((m: unknown) => { if (obeys) setTimeout(() => container.dispatchEvent(new Event('controllerchange')), 50); return m; }),
  });
  const registration = {
    update: vi.fn(() => Promise.resolve()),
    installing: state === 'installing' ? worker : null, waiting: state === 'waiting' ? worker : null,
  };
  const workers = Object.assign(container, { getRegistration: () => Promise.resolve(registration) });
  return { workers: workers as unknown as NonNullable<Parameters<typeof refresh>[0]>, worker, registration };
}

it('lets the new version take over before the page starts again', async () => {
  const { workers, worker } = browser('waiting');
  const reload = vi.fn();
  const done = refresh(workers, reload);
  await vi.advanceTimersByTimeAsync(20);
  expect(worker.postMessage).toHaveBeenCalledWith({ type: 'skip-waiting' });
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(40);
  await done;
  expect(reload).toHaveBeenCalledTimes(1);
});

it('waits for one that is still arriving', async () => {
  const { workers, worker } = browser('installing');
  const reload = vi.fn();
  const done = refresh(workers, reload);
  await vi.advanceTimersByTimeAsync(500);
  expect(worker.postMessage).not.toHaveBeenCalled();
  worker.state = 'installed';
  worker.dispatchEvent(new Event('statechange'));
  await vi.advanceTimersByTimeAsync(60);
  await done;
  expect(reload).toHaveBeenCalledTimes(1);
});

it('starts again all the same when nothing takes over, nothing is there, or asking fails', async () => {
  const reload = vi.fn();
  const slow = refresh(browser('waiting', false).workers, reload);
  await vi.advanceTimersByTimeAsync(HANDOVER_MS);
  await slow;
  await refresh(browser('none').workers, reload);
  await refresh(undefined, reload);
  const broken = browser('none');
  broken.registration.update.mockRejectedValue(new Error('no signal'));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await refresh(broken.workers, reload);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(reload).toHaveBeenCalledTimes(4);
});
