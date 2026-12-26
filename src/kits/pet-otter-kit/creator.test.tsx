// @vitest-environment happy-dom
// The creator can be fetched ahead of time, and a fetch that failed can be repeated.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { OtterDraft } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let signal = true;
let fetches = 0;
let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.resetModules(); // the loaded panel lives in the module
  signal = true;
  fetches = 0;
  vi.doMock('./CreatorPanel', () => {
    fetches += 1;
    if (!signal) throw new Error('Failed to fetch dynamically imported module');
    return { default: () => <input aria-label="Name" /> };
  });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.doUnmock('./CreatorPanel'); });

const settle = (): Promise<void> => act(async () => { await vi.dynamicImportSettled(); await Promise.resolve(); });
const SLOW = { timeout: 30_000 }; // the module graph is loaded afresh in each test
const draft = { name: 'Miso' } as OtterDraft;

it('is there at once when it was loaded ahead of time', SLOW, async () => {
  const { OtterCreator, loadCreator } = await import('./OtterCreator');
  await Promise.all([loadCreator(), loadCreator()]);
  expect(fetches).toBe(1);
  act(() => root.render(<OtterCreator value={draft} onChange={() => undefined} />));
  expect(host.querySelector('input')).not.toBeNull();
});

it('says so when it cannot be loaded, and loads on the next try', SLOW, async () => {
  const { OtterCreator, loadCreator } = await import('./OtterCreator');
  signal = false;
  await expect(loadCreator()).rejects.toThrow();
  await act(async () => { root.render(<OtterCreator value={draft} onChange={() => undefined} />); });
  await settle();
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector('input')).toBeNull();
  signal = true;
  await act(async () => { host.querySelector('button')!.click(); });
  await settle();
  expect(host.querySelector('input')).not.toBeNull();
  expect(host.querySelector('[role="alert"]')).toBeNull();
});
