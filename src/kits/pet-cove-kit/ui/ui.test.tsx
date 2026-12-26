// @vitest-environment happy-dom
// Pressing things: the toast and its Undo, the Today list, and the paw pad.
import { act } from 'react';
import type { ReactNode } from 'react';
import { MotionGlobalConfig } from 'motion/react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('../testing/fakeSdk'));

import { day } from '@/core/services';
import { amend } from '../amend';
import { CareToast, CovePeek, PawHold, ShareDial, TodayList, logCare, saveCareItem, setLowTide, useCareToday, useToday } from '..';
import type { CareResult, RaftUpResult } from '..';
import { reset, setOnline, use, world } from '../testing/fakeSdk';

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

describe('the day', () => {
  it('turns over by itself at midnight, and is not worked out again on every render', async () => {
    await act(async () => { await logCare({ kind: 'breath', source: 'pet-calm' }); });
    await show(<div><Count /><Done /></div>);
    expect(output()).toBe('1');
    const asked = vi.spyOn(day, 'today');
    for (let i = 0; i < 5; i++) await act(async () => root.render(<div title={String(i)}><Count /><Done /></div>));
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();
    world.time = NOON + 13 * 3_600_000;
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(output()).toBe('0');
  });
});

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

describe('the toast after the fact', () => {
  const toastText = (): string | null | undefined => document.querySelector('[role=status][aria-label="Care logged"]')?.textContent;
  it('puts its Shells right when the receipt says something else', async () => {
    let result: CareResult | undefined;
    await act(async () => { result = await logCare({ kind: 'breath', source: 'pet-calm' }); });
    await show(<CareToast result={result as CareResult} />);
    expect(toastText()).toContain('+2 Shells');
    await act(async () => amend((result as CareResult).entry.id, { shells: -2 }));
    expect(toastText()).not.toContain('Shells');
  });
  it('makes room for the offline strip', async () => {
    let result: CareResult | undefined;
    await act(async () => { result = await logCare({ kind: 'breath', source: 'pet-calm' }); });
    const frame = (): HTMLElement => document.querySelector('[role=status][aria-label="Care logged"]')?.parentElement as HTMLElement;
    await show(<CareToast key="on" result={result as CareResult} />);
    expect(frame().getAttribute('style')).not.toContain('translate');
    setOnline(false);
    await show(<CareToast key="off" result={result as CareResult} />);
    expect(frame().getAttribute('style')).toContain('translate');
    setOnline(true);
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
  const finger = (el: Element, type: string, y: number): Promise<void> =>
    act(async () => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: 20, clientY: y })); });
  const tapEnd = (el: Element): Promise<void> => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); });
  const titles = (): (string | null)[] => [...host.querySelectorAll('li > button:first-child')].map((b) => b.getAttribute('aria-label'));

  it('takes ticks on different rows in the same moment', async () => {
    await act(async () => { await add(); await add({ title: 'Read' }); });
    await show(<><Done /><TodayList /></>);
    await act(async () => { button('Tick Stretch').click(); button('Tick Read').click(); });
    await wait(50);
    expect(output()).toBe('2');
  });
  it('ticks a row once for two taps in the same moment', async () => {
    await act(async () => { await add({ schedule: { kind: 'daily', perDay: 3 } }); });
    await show(<><Count /><TodayList /></>);
    await act(async () => { const b = button('Tick Stretch'); b.click(); b.click(); });
    await wait(50);
    expect(output()).toBe('1');
  });
  it('logs nothing when a scroll begins on a tick', async () => {
    await act(async () => { await add(); });
    await show(<><Count /><TodayList /></>);
    const tick = button('Tick Stretch');
    await finger(tick, 'pointerdown', 100);
    await finger(tick, 'pointermove', 80);
    for (let i = 0; i < 3; i++) await wait(200);
    await finger(tick, 'pointerup', 60);
    await tapEnd(tick);
    await wait(30);
    expect(output()).toBe('0');
    await finger(tick, 'pointerdown', 100); // the browser took the gesture over
    await finger(tick, 'pointercancel', 100);
    for (let i = 0; i < 3; i++) await wait(200);
    expect(output()).toBe('0');
    await finger(tick, 'pointerdown', 100); // and a plain tap still ticks
    await finger(tick, 'pointermove', 103);
    await finger(tick, 'pointerup', 103);
    await tapEnd(tick);
    await wait(30);
    expect(output()).toBe('1');
  });
  it('logs the tiny version on a long press, once', async () => {
    await act(async () => { await add(); });
    const Tiny = (): ReactNode => <output>{useCareToday().map((e) => (e.tiny ? 'tiny' : 'full')).join()}</output>;
    await show(<><Tiny /><TodayList /></>);
    const tick = button('Tick Stretch');
    await finger(tick, 'pointerdown', 100);
    for (let i = 0; i < 3; i++) await wait(200);
    expect(output()).toBe('tiny');
  });
  it('keeps a ticked row in its place for a moment, then lets it sink', async () => {
    await act(async () => { await add(); world.time += 1; await add({ title: 'Read' }); });
    await show(<TodayList />);
    await click('Tick Stretch');
    expect(titles()).toEqual(['Stretch, done', 'Read']);
    for (let i = 0; i < 9; i++) await wait(200);
    expect(titles()).toEqual(['Read', 'Stretch, done']);
  });
  it('opens an activity by its full address and tells it the way back, also inside a feature', async () => {
    await act(async () => { await add({ launch: '/f/pet-calm?tool=breath' }); });
    history.replaceState(null, '', '/f/pet-cove/today?tab=list');
    await show(<TodayList />);
    await click('Open Stretch');
    const to = new URL(location.href);
    expect(to.pathname).toBe('/f/pet-calm');
    expect(to.searchParams.get('tool')).toBe('breath');
    expect(to.searchParams.get('from')).toBe('/f/pet-cove/today?tab=list');
    history.replaceState(null, '', '/f/pet-cove/');
    await show(<CovePeek key="card" variant="card" onOpen={() => undefined} />);
    await click('Tick: Stretch');
    expect(location.pathname).toBe('/f/pet-calm');
    history.replaceState(null, '', '/');
  });
  it('tells a screen reader the tiny version and keeps the focus on the row', async () => {
    await act(async () => { await add(); });
    await show(<TodayList />);
    const row = button('Stretch');
    expect(document.getElementById(row.getAttribute('aria-describedby') ?? '')?.textContent).toBe('One reach');
    button('Tick Stretch').focus();
    await click('Tick Stretch');
    expect(document.activeElement).toBe(button('Stretch, done'));
  });
  it('folds away in a Low Tide and opens on request', async () => {
    await act(async () => { await add(); await setLowTide({ on: true }); });
    await show(<TodayList />);
    expect(host.textContent).not.toContain('Stretch');
    await click('Show my list anyway');
    expect(host.textContent).toContain('Stretch');
  });
});

describe('ShareDial', () => {
  it('offers to remember a level, unless the module shares piece by piece', async () => {
    const dial = (more: object): ReactNode => <ShareDial value="full" onChange={() => undefined} category="journal" {...more} />;
    await show(dial({}));
    expect(host.textContent).toContain('Make this my usual');
    await show(dial({ hideUsual: true }));
    expect(host.textContent).not.toContain('Make this my usual');
    expect(host.textContent).toContain('Just me');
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
