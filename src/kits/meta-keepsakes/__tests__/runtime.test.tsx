// @vitest-environment happy-dom
// The toast host stays for the whole session; the Logbook's own screen comes and goes on top of it.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import type { RhythmPorts } from '@/kits/meta-rhythm';
import { NO_AMBIENT } from '../kitdb';
import { LogbookRuntime } from '../runtime';
import { logbook } from '../instance';

// The rhythm kit keeps one set of ports for the whole app; this stands in for it.
const ports = vi.hoisted((): Partial<RhythmPorts> => ({}));
vi.mock('@/kits/meta-rhythm', async (original) => ({
  ...(await original<typeof import('@/kits/meta-rhythm')>()),
  configureRhythm: (next: Partial<RhythmPorts>) => Object.assign(ports, next),
}));
vi.mock('../instance', async () => {
  const { FakeRaft } = await import('../dev/fakeRaft');
  const { book } = new FakeRaft().phone('ann', []);
  return { logbook: book, bumpStat: book.bumpStat };
});
const now = vi.hoisted(() => ({ ready: false, tried: [] as string[] }));
vi.mock('../ambient', () => ({ useAmbient: () => ({ ...NO_AMBIENT, ready: now.ready }) }));
vi.mock('../wakeFeed', () => ({ useTriedInWake: () => now.tried }));
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()), useSession: () => ({ status: 'ready', me: { id: 'ann' } }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('keeps counting Paw Holds after the Logbook has been closed', async () => {
  const [host, screen] = [0, 1].map(() => createRoot(document.createElement('div'))) as [ReturnType<typeof createRoot>, ReturnType<typeof createRoot>];
  const hold = (): number => {
    ports.bumpStat?.('meta-rhythm.pawHolds', 1, { for: 'raft' });
    return logbook.readStat('meta-rhythm.pawHolds').r;
  };
  await act(async () => host.render(<LogbookRuntime />));
  expect(hold()).toBe(1);
  await act(async () => screen.render(<LogbookRuntime />));
  expect(hold()).toBe(2);
  await act(async () => screen.unmount());
  expect(hold()).toBe(3);
  await act(async () => host.unmount());
});

it('marks what I did in the Wake as tried, once the Logbook knows what is marked already', async () => {
  now.tried = ['us-ripples', 'pet-cove'];
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<LogbookRuntime />));
  expect(logbook.readStat('meta.tried').u).toBe(0);
  now.ready = true;
  await act(async () => root.render(<LogbookRuntime key="ready" />));
  expect(logbook.viewOf('meta.tried', 'mine')).toBe(2);
  expect(logbook.viewOf('meta.pillars', 'raft')).toBe(2);
  await act(async () => root.unmount());
});
