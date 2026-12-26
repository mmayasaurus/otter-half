// @vitest-environment happy-dom
// "Stay longer" starts from the present return date, so that it can never bring the date closer.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AshoreView } from '@/core/days';
import Away from './Away';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const set = vi.fn(async () => undefined);
const mine = vi.hoisted((): { view: Omit<AshoreView, 'set'> } => ({ view: { ashore: false } }));
vi.mock('@/core/days', () => ({ useAshore: () => ({ ...mine.view, set }) }));
vi.mock('@/core/copy', async (original) => ({
  ...(await original<typeof import('@/core/copy')>()), useNames: () => ({ me: 'Ada', partner: 'Bo' }),
}));

let root: Root;
let box: HTMLElement;
beforeEach(() => {
  set.mockClear();
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
});
const show = () => act(async () => root.render(<Away />));
const press = (name: string) => act(async () => {
  [...box.querySelectorAll('button')].find((b) => b.textContent === name)!.click();
});

it.each([[1, 2], [10, 11], [14, 14]])('goes on from %i days to %i', async (length, next) => {
  mine.view = { ashore: true, until: '2027-01-14', length };
  await show();
  await press('Stay longer');
  await press('Go ashore');
  expect(set).toHaveBeenCalledWith(next);
});
it('offers three days for a new break', async () => {
  mine.view = { ashore: false };
  await show();
  await press('Go ashore');
  expect(set).toHaveBeenCalledWith(3);
});
