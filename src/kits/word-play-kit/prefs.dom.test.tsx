// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useHowTo } from './prefs';

/** What this phone knows about the player, and when it has finished reading it. */
const phone = vi.hoisted(() => ({ seen: false, read: () => undefined as void, loaded: Promise.resolve() as Promise<void>, set: vi.fn(() => Promise.resolve()) }));
vi.mock('@/core/sdk', async (original) => {
  const sdk = await original<typeof import('@/core/sdk')>();
  return { ...sdk, db: { ...sdk.db, load: () => phone.loaded } };
});
vi.mock('@/core/services', async (original) => {
  const services = await original<typeof import('@/core/services')>();
  return { ...services, useMySetting: () => [phone.seen, phone.set], settings: { ...services.settings, getMine: () => phone.seen } };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let guide: ReturnType<typeof useHowTo>;
function Probe() {
  guide = useHowTo('word-demo');
  return null;
}
const draw = () => act(async () => root.render(<Probe />));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  vi.useFakeTimers();
  phone.seen = false;
  phone.set.mockClear();
  phone.loaded = new Promise((resolve) => (phone.read = resolve));
  root = createRoot(document.createElement('div'));
  await draw();
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});

it('greets a new player after 400 ms, once', async () => {
  phone.read();
  await wait(390);
  expect(guide.open).toBe(false);
  await wait(20);
  expect(guide).toMatchObject({ open: true, firstVisit: true });
  await act(async () => guide.hide());
  expect(guide.open).toBe(false);
  expect(phone.set).toHaveBeenCalledExactlyOnceWith(true);
});

it('waits for a slow phone to remember, and leaves a returning player alone', async () => {
  await wait(5000);
  expect(guide.open).toBe(false);
  phone.seen = true;
  phone.read();
  await draw();
  await wait(1000);
  expect(guide).toMatchObject({ open: false, firstVisit: false });
});

it('takes its greeting back when the news comes later still, but never a sheet the player opened', async () => {
  phone.read(); // offline: there was nothing to read yet
  await wait(500);
  expect(guide.open).toBe(true);
  phone.seen = true;
  await draw();
  expect(guide.open).toBe(false);
  await act(async () => guide.show());
  expect(guide.open).toBe(true);
  await act(async () => guide.hide());
  expect(guide.open).toBe(false);
  expect(phone.set).not.toHaveBeenCalled();
});

it('opens on demand before anything has been read', async () => {
  await act(async () => guide.show());
  expect(guide.open).toBe(true);
  phone.read();
  await wait(1000);
  expect(guide.open).toBe(true);
});
