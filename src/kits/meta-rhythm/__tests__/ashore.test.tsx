// @vitest-environment happy-dom
// "Stay longer" must never offer a shorter break than the one already set.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { AshoreView } from '../types';

const away = vi.hoisted(() => ({ view: null as unknown }));
vi.mock('../hooks', async (original) => ({ ...(await original<typeof import('../hooks')>()), useAshore: () => away.view as AshoreView }));
const { AshoreSheet } = await import('../components/Ashore');

let root: Root;
const set = vi.fn(async (_days: number | null) => {});
const press = (name: string) =>
  act(async () => [...document.querySelectorAll('button')].find((b) => b.textContent === name)!.click());
async function show(view: Partial<AshoreView>): Promise<void> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  away.view = { ashore: false, set, ...view };
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<AshoreSheet open onClose={() => {}} />));
}
afterEach(async () => {
  await act(async () => root.unmount());
  set.mockClear();
});

it.each([[7, 8], [13, 14], [14, 14]])('from %i days, staying longer starts at %i', async (length, offered) => {
  await show({ ashore: true, until: '2026-03-16', length });
  await press('Stay longer');
  await press('Set the date');
  expect(set).toHaveBeenCalledExactlyOnceWith(offered);
});
it('starts a new break at a few days', async () => {
  await show({});
  await press('Go ashore');
  expect(set).toHaveBeenCalledExactlyOnceWith(3);
});
