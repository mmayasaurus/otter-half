// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TrayEntry } from '../logic/parcels';

const world = vi.hoisted(() => ({ items: [] as { key: string | null }[], cleared: [] as unknown[] }));
vi.mock('@/core/services', () => ({
  useInbox: () => ({ items: world.items }),
  notify: { clear: (key: string, opts: unknown) => { world.cleared.push([key, opts]); return Promise.resolve(); } },
}));
vi.mock('../data', () => ({ FEATURE: 'pet-pockets' }));
const { useClearNotices } = await import('./useClearNotices');

const entry = (kind: 'gift' | 'paper', id: string): TrayEntry => ({ key: `${kind[0]}.${id}`, kind, id, wrap: 'wrap-x', rainy: false, arrived: 1 });
const mine = { who: 'me' };
let root: Root;
let entries: TrayEntry[] = [];
function Probe(): null { useClearNotices(entries); return null; }
const render = (): void => act(() => root.render(createElement(Probe)));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  world.items = [];
  world.cleared = [];
  root = createRoot(document.createElement('div'));
});
afterEach(() => { act(() => root.unmount()); vi.unstubAllGlobals(); });

it('clears the notices of what is drawn, paper and gifts, and no others', () => {
  world.items = ['pet-pockets:parcel:1', 'pet-goods-kit:gift:2', 'pet-pockets:parcel:9', 'pet-pockets:chirp:b', null].map((key) => ({ key }));
  entries = [entry('paper', '1'), entry('gift', '2')];
  render();
  expect(world.cleared).toEqual([['pet-pockets:parcel:1', mine], ['pet-goods-kit:gift:2', mine]]);
});
it('clears a notice that lands after its parcel', () => {
  entries = [entry('paper', '1')];
  render();
  expect(world.cleared).toEqual([]);
  world.items = [{ key: 'pet-pockets:parcel:1' }];
  render();
  expect(world.cleared).toEqual([['pet-pockets:parcel:1', mine]]);
});
