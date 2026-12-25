// @vitest-environment happy-dom
// Which offers appear, and where they lead. Neighbouring modules come and go between builds, so they are set here.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import type { EntryId, Variant } from '../types';

const world = vi.hoisted(() => ({ installed: [] as string[], partner: null as { id: string; name: string } | null, open: [] as string[] }));
vi.mock('@/core/registry', async (original) => ({
  ...(await original<object>()),
  useFeature: (id: string) => ({ feature: world.installed.includes(id) ? { id } : undefined, loading: false }),
}));
vi.mock('@/core/sdk', async (original) => ({ ...(await original<object>()), usePartner: () => world.partner }));
vi.mock('@/core/nav', async (original) => ({
  ...(await original<object>()),
  useNav: () => ({ open: (id: string, path: string) => world.open.push(`${id} ${path}`) }),
}));

const { useHandOffs } = await import('./HandOffRows');
const { getEntry } = await import('../logic/menu');

function offers(id: EntryId, variant: Variant, length?: string) {
  let list: ReturnType<typeof useHandOffs> = [];
  function Probe() {
    list = useHandOffs(getEntry(id), variant, { length });
    return null;
  }
  act(() => createRoot(document.createElement('div')).render(<Probe />));
  return list;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  world.installed = ['pet-goals', 'pet-rituals', 'pet-pockets'];
  world.partner = { id: 'b', name: 'Bo' };
  world.open = [];
});

it('offers a goal and a duet for a breath, and never a favourite in v1', () => {
  const list = offers('long-ebb', { seconds: 180 }, '3 min');
  expect(list.map((o) => o.title)).toEqual(['Pin as a goal', 'Breathe this with Bo']);
  list.forEach((o) => o.go());
  const pin = new URL(world.open[0].split(' ')[1], 'http://x');
  expect(world.open[0].startsWith('pet-goals /new?')).toBe(true);
  expect(Object.fromEntries(pin.searchParams)).toEqual({ title: 'Long Ebb, 3 min', icon: '🌊', tiny: 'Three slow breaths', kind: 'breath', launch: 'breath-ebb' });
  expect(world.open[1]).toBe('pet-rituals /?tool=duet&pattern=long-ebb&seconds=180&from=pet-calm');
});

it('leaves out what is not there', () => {
  expect(offers('sense-sweep', {}).map((o) => o.id)).toEqual(['pin']);
  world.partner = null;
  expect(offers('even-tide', { seconds: 60 }).map((o) => o.id)).toEqual(['pin']);
  world.installed = [];
  expect(offers('even-tide', { seconds: 60 })).toEqual([]);
});
