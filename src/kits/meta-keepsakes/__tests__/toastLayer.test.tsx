// @vitest-environment happy-dom
import { act, createElement, type HTMLAttributes, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogbookContext } from '../context';
import { TOAST_GAP_MS, TOAST_GATHER_MS, TOAST_MS, TOAST_SEEN_MS } from '../config';
import { FakeRaft, type Phone } from '../dev/fakeRaft';
import { ToastLayer, useQuietScreen } from '../toasts';
import { keystone, wholeSet } from './fixtures';

// Movement is not what is tested here, and happy-dom has no real animations.
vi.mock('motion/react', () => {
  const plain = (tag: string) => ({ children, className }: HTMLAttributes<HTMLElement>) => createElement(tag, { className }, children);
  return { AnimatePresence: ({ children }: { children?: ReactNode }) => children, motion: { div: plain('div'), span: plain('span') } };
});

const told = vi.hoisted(() => vi.fn());
vi.mock('@/core/ui', async (original) => ({ ...(await original<typeof import('@/core/ui')>()), toast: told }));

/** Why Bottle Post is asked to wait right now. */
const held = vi.hoisted(() => new Set<string>());
vi.mock('@/core/notify', () => ({ notify: { holdToasts: (why: string) => { held.add(why); return () => held.delete(why); } } }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const stone = keystone({ tiers: [1, 2, 3], pace: 1 });
const other = keystone({ id: 'word-dive.wordy', title: 'Wordy', source: { stat: 'word-dive.words' }, tiers: [1, 90, 200], pace: 9 });
function Calm() {
  useQuietScreen();
  return <p>calm</p>;
}

let root: Root;
let box: HTMLElement;
let raft: FakeRaft;
let me: Phone;
beforeEach(async () => {
  told.mockClear();
  vi.useFakeTimers();
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  raft = new FakeRaft();
  me = raft.phone('ann', [{ keystones: [stone, other] }]);
  await me.book.engine.run();
  raft.clock += 1000;
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
  vi.useRealTimers();
});
const show = (calm: boolean) => act(async () => {
  root.render(<LogbookContext.Provider value={me.book}>{calm && <Calm />}<ToastLayer /></LogbookContext.Provider>);
});
const raise = () => act(async () => {
  me.book.bumpStat('word-dive.plays');
  await me.book.engine.run();
  await vi.advanceTimersByTimeAsync(TOAST_GATHER_MS + 1);
});
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const toast = (): string => box.querySelector('[role=status] button')?.textContent ?? '';

describe('the Keystone toast', () => {
  it('is a polite status that never takes the focus', async () => {
    await show(false);
    await raise();
    const status = box.querySelector('[role=status]')!;
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(toast()).toContain('Deep Divers');
    expect(document.activeElement).toBe(document.body);
  });
  it('is remembered as seen after a second and goes by itself', async () => {
    await show(false);
    await raise();
    expect(me.book.engine.waiting(me.book.core.world()!)).toHaveLength(1);
    await wait(TOAST_SEEN_MS + 50);
    expect(me.book.engine.waiting(me.book.core.world()!)).toHaveLength(0);
    await wait(TOAST_MS + 1000);
    expect(toast()).toBe('');
  });
  it('keeps Bottle Post waiting for as long as it is on screen', async () => {
    await show(false);
    expect(held.size).toBe(0);
    await raise();
    expect([...held]).toEqual(['keystone']);
    await wait(TOAST_MS + 1);
    expect(toast()).toBe('');
    expect(held.size).toBe(0);
  });
  it('waits while a quiet screen is open and appears after it', async () => {
    await show(true);
    await raise();
    await wait(5000);
    expect(toast()).toBe('');
    await show(false);
    await wait(TOAST_GAP_MS + 50);
    expect(toast()).toContain('Deep Divers');
  });
  it('stays away when it is switched off, and leaves nothing waiting', async () => {
    me.ambient({ toasts: false });
    await show(false);
    await raise();
    expect(toast()).toBe('');
    expect(me.book.engine.waiting(me.book.core.world()!)).toHaveLength(0);
  });
  it('tells about a finished shelf, once the quiet screen is gone', async () => {
    const shelf = wholeSet(6);
    me.book.core.registry.defineSet(shelf);
    await show(true);
    await act(async () => {
      for (let i = 0; i < 6; i++) await me.book.keepsakes.collect(shelf.id);
      await me.book.engine.run();
    });
    expect(raft.shells('ann')).toBe(60);
    expect(told).not.toHaveBeenCalled();
    await show(false);
    await wait(2 * TOAST_GATHER_MS + 1);
    expect(told).toHaveBeenCalledWith(expect.stringMatching(/Beach Finds.*60 Shells/), expect.objectContaining({ icon: '🪨' }));
  });
  it('lets the stones of the same breath go first', async () => {
    const shelf = wholeSet(6);
    me.book.core.registry.defineSet(shelf);
    await show(false);
    await act(async () => {
      for (let i = 0; i < 6; i++) await me.book.keepsakes.collect(shelf.id);
      await me.book.engine.run();
      me.book.bumpStat('word-dive.plays');
      await me.book.engine.run();
    });
    await wait(TOAST_GATHER_MS + 1);
    expect(toast()).toContain('Deep Divers');
    await wait(TOAST_MS - 50);
    expect(told).not.toHaveBeenCalled();
    for (const ms of [51, TOAST_GAP_MS + 1, 2 * TOAST_GATHER_MS + 1]) await wait(ms);
    expect(toast()).toBe('');
    expect(told).toHaveBeenCalledTimes(1);
  });
  it('leaves a finished shelf to its own page when toasts are off', async () => {
    const shelf = wholeSet(6);
    me.book.core.registry.defineSet(shelf);
    me.ambient({ toasts: false });
    await show(false);
    await act(async () => {
      for (let i = 0; i < 6; i++) await me.book.keepsakes.collect(shelf.id);
      await me.book.engine.run();
    });
    expect(raft.shells('ann')).toBe(60);
    await wait(5000);
    expect(told).not.toHaveBeenCalled();
  });
  it('shows two stones one after the other', async () => {
    await show(false);
    await act(async () => {
      me.book.bumpStat('word-dive.plays', 2);
      await me.book.engine.run();
    });
    await wait(TOAST_GATHER_MS + 1);
    expect(toast()).toContain('Sandstone');
    for (const ms of [TOAST_MS + 1, TOAST_GAP_MS + 1, TOAST_GATHER_MS + 1]) await wait(ms);
    expect(toast()).toContain('Sea-glass');
  });
  it('gathers many stones of one breath into one summary', async () => {
    await show(false);
    await act(async () => {
      me.book.bumpStat('word-dive.plays', 3);
      me.book.bumpStat('word-dive.words', 1);
      await me.book.engine.run();
    });
    await wait(TOAST_GATHER_MS + 1);
    expect(toast()).toContain('4 Keystones');
    await wait(TOAST_SEEN_MS + 50);
    expect(me.book.engine.waiting(me.book.core.world()!)).toHaveLength(0);
  });
});
