// @vitest-environment happy-dom
// A folded note is used up by being seen. A sheet that is sliding away shows it to nobody.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ExpeditionMap } from '@/kits/rpg-engine';
import type { WaymarkDoc } from '../logic/types';
import type { Road } from '../road';
import { MarksAt } from './Waymarks';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const map: ExpeditionMap = { genV: 1, start: ['a'], finale: 'b', nodes: [
  { id: 'a', row: 0, lane: 1, kind: 'scene', next: ['b'] }, { id: 'b', row: 1, lane: 1, kind: 'snarl', next: [] }] };
const mark: WaymarkDoc = { v: 1, id: 'x.b.wren', expeditionId: 'x', nodeId: 'b', row: 1, from: 'wren', text: 'Ticklish', stamp: null, onArrival: true, at: 1 };
const merge = vi.fn(() => Promise.resolve());
const road = (openNodeId: string | null): Road => ({
  me: 'tansy', marks: [mark], exp: { map, at: 'a', path: ['a'], openNodeId, status: 'active' }, deps: { me: 'tansy', db: { merge }, now: () => 5 },
  nameOf: () => 'Wren', lookOf: () => undefined,
}) as unknown as Road;

let root: Root;
let box: HTMLElement;
beforeEach(() => { merge.mockClear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box); });
afterEach(() => { act(() => root.unmount()); box.remove(); });
const show = (openNodeId: string | null, shown: boolean): void => act(() => root.render(<MarksAt road={road(openNodeId)} nodeId="b" onWrite={() => undefined} shown={shown} />));

it('keeps the words out of the page until arrival', () => {
  show(null, true);
  expect(box.textContent).not.toContain('Ticklish');
  expect(merge).not.toHaveBeenCalled();
});
it('is read once it unfolds in front of its reader', () => {
  show('b', true);
  expect(box.textContent).toContain('Ticklish');
  expect(merge).toHaveBeenCalledTimes(1);
});
it('is not used up by a sheet that was closing when the stop opened', () => {
  show(null, true);
  show(null, false);
  show('b', false);
  expect(merge).not.toHaveBeenCalled();
});
