// @vitest-environment happy-dom
// A slow start: the goals are on screen while the rest is still being read. In a file of its own, because the module
// remembers that a member's data has been read once.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionGlobalConfig } from 'motion/react';
import { expect, it, vi } from 'vitest';

// The kit's in-memory Raft, with a door in front of loading.
const door = vi.hoisted(() => ({ closed: null as Promise<void> | null }));
vi.mock('@/core/sdk', async () => {
  const raft = await import('@/kits/pet-cove-kit/testing');
  return { ...raft, db: { ...raft.db, load: async (): Promise<void> => { await door.closed; } } };
});

import { saveCareItem } from '@/kits/pet-cove-kit';
import { reset } from '@/kits/pet-cove-kit/testing';
import App from './App';

vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

it('never folds a group under the thumb of someone who ticked before everything was read', async () => {
  reset(new Date(2026, 2, 10, 12).getTime());
  await saveCareItem({ owner: 'm_a', mode: 'mine', module: 'pet-goals', title: 'Hum a tune', icon: '🐚', kind: 'goal', schedule: { kind: 'daily', part: 'any' }, share: 'me' });
  let loaded = (): void => undefined;
  door.closed = new Promise((resolve) => { loaded = resolve; });
  window.history.replaceState(null, '', '/f/pet-goals');
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const row = (state: string): HTMLElement | undefined =>
    [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label')?.startsWith(`Hum a tune, ${state}`));
  const wait = (ms: number): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
  await act(async () => root.render(<App />));
  for (let i = 0; i < 400 && !row('not done'); i++) await wait(25);
  // The tap and the end of loading land in the same breath, before the tick has reported back.
  await act(async () => { row('not done')?.click(); loaded(); door.closed = null; });
  for (let i = 0; i < 400 && !row('done') && !document.body.textContent?.includes('1 gathered today'); i++) await wait(25);
  await wait(300);
  expect(document.body.textContent).toContain('1 gathered today');
  expect(row('done')).toBeDefined();
  await act(async () => root.unmount());
});
