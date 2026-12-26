// @vitest-environment happy-dom
// Pressing things: the toast and its Undo, the Today list, and the paw pad.
import { act } from 'react';
import type { ReactNode } from 'react';
import { MotionGlobalConfig } from 'motion/react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('../testing/fakeSdk'));

import { CareToast, PawHold, TodayList, logCare, saveCareItem, setLowTide, useCareToday, useToday } from '..';
import type { CareResult, RaftUpResult } from '..';
import { reset, use, world } from '../testing/fakeSdk';

// Whole scenarios over the real services: slow only because of a busy machine, never because of a timer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const NOON = new Date(2026, 2, 10, 12).getTime();
let root: Root;
let host: HTMLElement;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const wait = (ms: number): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const show = async (node: ReactNode): Promise<void> => { await act(async () => root.render(node)); await wait(20); };
const button = (name: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name);
  if (!found) throw new Error(`no button "${name}" in: ${[...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`);
  return found;
};
const click = async (name: string): Promise<void> => { await act(async () => button(name).click()); await wait(20); };
const pointer = (el: Element, type: string): Promise<void> => act(async () => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1 })); });
const key = (el: Element, type: string): Promise<void> => act(async () => { el.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true })); });

beforeEach(() => {
  // happy-dom answers a frame request at once, which would keep act() busy for as long as the pad is held.
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 30));
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
  reset(NOON);
  use('a');
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const Count = (): ReactNode => <output>{useCareToday().length}</output>;
const Done = (): ReactNode => <output>{useToday().filter((r) => r.done > 0).length}</output>;
const output = (): string | null | undefined => document.querySelector('output')?.textContent;

describe('CareToast', () => {
  it('takes the entry back with Undo', async () => {
    let result: CareResult | undefined;
    await act(async () => { result = await logCare({ kind: 'breath', source: 'pet-calm' }); });
    const undone = vi.fn();
    await show(<><Count /><CareToast result={result as CareResult} onUndo={undone} /></>);
    expect(output()).toBe('1');
    expect(document.querySelector('[role=status][aria-label="Care logged"]')?.textContent).toMatch(/Warmth/);
    await click('Undo');
    expect(undone).toHaveBeenCalledWith(true);
    expect(output()).toBe('0');
  });
  it('waits while it is touched', async () => {
    let result: CareResult | undefined;
    await act(async () => { result = await logCare({ kind: 'breath', source: 'pet-calm' }); });
    const done = vi.fn();
    await show(<CareToast result={result as CareResult} durationMs={700} onDone={done} />);
    const toast = document.querySelector('[role=status][aria-label="Care logged"]') as Element;
    await pointer(toast, 'pointerdown');
    await wait(900);
    expect(done).not.toHaveBeenCalled();
    await pointer(toast, 'pointerup');
    // act() applies state changes when it ends, so every stage gets its own wait: time is up, out, gone.
    for (let i = 0; i < 6; i++) await wait(250);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('TodayList', () => {
  const add = (over: object = {}) => saveCareItem({ owner: 'm_a', mode: 'mine', module: 'pet-goals', title: 'Stretch', icon: '🐚', tiny: 'One reach', kind: 'goal', schedule: { kind: 'daily' }, share: 'me', ...over });
  it('ticks, shows it elsewhere, and undoes from the row', async () => {
    await act(async () => { await add(); });
    await show(<><Done /><TodayList /></>);
    await click('Tick Stretch');
    expect(output()).toBe('1');
    expect(document.body.textContent).toContain('+5');
    await act(async () => ([...host.querySelectorAll('button')].find((b) => b.textContent === 'Undo') as HTMLButtonElement).click());
    await wait(20);
    expect(output()).toBe('0');
    expect(button('Tick Stretch')).toBeTruthy();
  });
  it('folds away in a Low Tide and opens on request', async () => {
    await act(async () => { await add(); await setLowTide({ on: true }); });
    await show(<TodayList />);
    expect(host.textContent).not.toContain('Stretch');
    await click('Show my list anyway');
    expect(host.textContent).toContain('Stretch');
  });
});

describe('PawHold', () => {
  it('records nothing when lifted early', async () => {
    const complete = vi.fn();
    await show(<><Count /><PawHold holdMs={20_000} onComplete={complete} /></>);
    const pad = button('Hold paws');
    await pointer(pad, 'pointerdown');
    await wait(60);
    await pointer(pad, 'pointerup');
    expect(host.textContent).toContain('No rush.');
    await wait(50);
    expect(complete).not.toHaveBeenCalled();
    expect(output()).toBe('0');
  });
  it('completes by keyboard and shows the night', async () => {
    world.time = NOON + 9 * 3_600_000;
    const got: RaftUpResult[] = [];
    await show(<PawHold holdMs={120} onComplete={(r) => got.push(r)} />);
    await key(button('Hold paws'), 'keydown');
    for (let i = 0; i < 6; i++) await wait(100);
    expect(got).toEqual([{ state: 'kelp-solo', pearl: false }]);
    expect(host.textContent).toContain('Wrapped in kelp. Sleep well.');
  });
});
