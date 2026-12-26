// @vitest-environment happy-dom
// The real screens over an in-memory Raft of two phones with a clock that can be moved: what a day later looks like,
// when an untick stops being offered, and what a partner's phone holds.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));

import { UiRoot } from '@/core/ui';
import { completeCareItem, joinCareItem, saveCareItem, setLowTide } from '@/kits/pet-cove-kit';
import type { CareItem, CareItemInput } from '@/kits/pet-cove-kit';
import App from './App';
import { BELLY_LINES } from './content/copy';
import { reset, use, world } from './testing/raft';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Tuesday 10 March 2026, noon */
const NOON = new Date(2026, 2, 10, 12).getTime();

let root: Root | null = null;
let host: HTMLElement;
const close = async (): Promise<void> => { await act(async () => root?.unmount()); root = null; host?.remove(); };

/** Open Forage on one phone, as if the app had just been started. */
async function open(phone: 'a' | 'b', path = '/'): Promise<void> {
  await close();
  use(phone);
  window.history.replaceState(null, '', `/f/pet-goals${path}`);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => { root?.render(<><App /><UiRoot /></>); await new Promise((r) => setTimeout(r, 40)); });
}
/** Wait for something to come true: the machine is shared, so no fixed pause is long enough. */
async function until(what: () => unknown): Promise<void> {
  const end = performance.now() + 15_000;
  while (!what()) {
    if (performance.now() > end) throw new Error(`never happened: ${what} in: ${document.body.textContent}`);
    await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
  }
}
const text = (): string => document.body.textContent ?? '';
const says = (words: string): Promise<void> => until(() => text().includes(words));
const button = (name: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith(name));
const press = async (name: string): Promise<void> => {
  await until(() => button(name));
  await act(async () => { button(name)?.click(); await new Promise((r) => setTimeout(r, 40)); });
};
const menuItems = (): string[] => [...document.querySelectorAll('[role=menuitem]')].map((m) => m.textContent ?? '');
const pick = async (name: string): Promise<void> => {
  const item = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((x) => x.textContent === name);
  await until(item);
  await act(async () => { item()?.click(); await new Promise((r) => setTimeout(r, 40)); });
};
const plant = (title: string, over: Partial<CareItemInput> = {}): Promise<CareItem> => saveCareItem({
  owner: 'm_a', mode: 'mine', module: 'pet-goals', title, icon: '🐚', kind: 'goal', schedule: { kind: 'daily', part: 'any' }, share: 'me', ...over,
});

beforeEach(() => reset(NOON));
afterEach(close);

describe('across a day', () => {
  it('offers Untick for ten minutes, then opens the goal instead', async () => {
    await plant('Hum a tune');
    await open('a');
    await press('Hum a tune, not done yet today');
    await until(() => button('Hum a tune, done'));
    world.time = NOON + 9 * MINUTE;
    await open('a');
    await press('Any time');
    await press('More for Hum a tune');
    await until(() => menuItems().includes('Untick'));
    world.time = NOON + 11 * MINUTE;
    await open('a');
    await press('Any time');
    await press('More for Hum a tune');
    await until(() => menuItems().includes('Open'));
    expect(menuItems()).not.toContain('Untick');
    await press('Hum a tune, done');
    await until(() => button('Done for today'));
    expect(window.location.pathname).toMatch(/^\/f\/pet-goals\/goal\//);
    expect(button('Done for today')?.disabled).toBe(true);
    await press('More');
    await until(() => menuItems().includes('Tuck away'));
    expect(menuItems()).not.toContain('Untick');
  });

  it('floats a set-aside goal back the next day, looking like any other', async () => {
    await plant('Hum a tune');
    await plant('Water the fern');
    await open('a');
    await until(() => button('Hum a tune'));
    const before = button('Hum a tune')?.outerHTML;
    await press('More for Hum a tune');
    await pick('Not today');
    await says('1 set aside for today');
    await until(() => !button('Hum a tune, '));
    world.time = NOON + DAY;
    await open('a');
    await until(() => !text().includes('set aside'));
    await until(() => button('Hum a tune'));
    expect(button('Hum a tune')?.outerHTML).toBe(before);
  });

  it('puts a weekly goal on the shelf once its week is full, and still takes a tick', async () => {
    const goal = await plant('Ring a friend', { schedule: { kind: 'times-per-week', times: 1, part: 'evening' } });
    await completeCareItem(goal.id);
    world.time = NOON + DAY;
    await open('a');
    await says('The Whenever shelf is open');
    await says('done for this week');
    await press('Ring a friend');
    await says('1 gathered today');
    world.time = NOON + 6 * DAY; // the Monday after
    await open('a');
    await until(() => button('Ring a friend, not done yet today'));
  });

  it('tucks a finished one-off away by itself on a later day', async () => {
    const goal = await plant('Post the parcel', { schedule: { kind: 'once', part: 'any' } });
    await completeCareItem(goal.id);
    await open('a');
    await says('Any time · 1 gathered');
    world.time = NOON + DAY;
    await open('a');
    await until(() => !text().includes('Post the parcel'));
    await open('a', '/tucked?tab=away');
    await until(() => button('Plant Post the parcel again'));
  });

  it('opens and folds the shelf on an empty tide, and says so when there is no shelf', async () => {
    await plant('Hum a tune', { schedule: { kind: 'anytime' } });
    await open('a');
    await until(() => button('Hum a tune'));
    await press('Whenever you like');
    await until(() => !button('Hum a tune'));
    await press('Whenever you like');
    await press('Hum a tune, whenever');
    await says('1 gathered today');
    reset(NOON);
    await plant('Water the fern', { pausedUntil: '2026-03-20' });
    await open('a');
    await says('Floating is a fine plan.');
    await until(() => !text().includes('Whenever'));
  });
});

describe('the page of one goal', () => {
  it('ticks, unticks, rests, wakes, tucks away and brings back', async () => {
    const goal = await plant('Hum a tune');
    await open('a', `/goal/${goal.id}`);
    await press('Done today');
    await until(() => button('Done for today'));
    await says('1 dive in the last 30 days');
    await press('More');
    await pick('Untick');
    await until(() => button('Done today'));
    await press('More');
    await pick('Rest this goal…');
    await press('Let it rest');
    await press('Wake now');
    await until(() => !button('Wake now'));
    await press('More');
    await pick('Tuck away');
    await until(() => text().includes('Tuck this away?') && button('Tuck away'));
    await press('Tuck away');
    await until(() => window.location.pathname.replace(/\/$/, '') === '/f/pet-goals');
    await open('a', '/tucked?tab=away');
    await press('Bring back Hum a tune');
    await says('Nothing tucked away.');
  });

  it('asks after an exercise that logged nothing, and not after one that did', async () => {
    const goal = await plant('Name one feeling', { launch: '/f/pet-checkin/new' });
    await open('a', `/?returned=${goal.id}`);
    await says('Did you do it?');
    await press('Tick it');
    await until(() => button('Name one feeling, done'));
    await open('a', `/?returned=${goal.id}`);
    await until(() => button('Name one feeling') ?? button('Any time'));
    expect(text()).not.toContain('Did you do it?');
  });
});

describe('a partner', () => {
  it('holds nothing of a private goal and lists nothing of a shown one', async () => {
    await plant('Secret stretch', { tiny: 'One reach', anchor: 'After I wake up' });
    const shown = await plant('Open stretch', { mode: 'mine-flagged', share: 'full' });
    await completeCareItem(shown.id);
    for (const path of ['/', '/tucked', '/tucked?tab=away', `/goal/${shown.id}`]) {
      await open('b', path);
      await until(() => document.querySelector('h1, h2'));
      expect(text(), path).not.toMatch(/stretch/i);
    }
    await says("That goal isn't here.");
  });
});

describe('goals of ours', () => {
  const ours = (mode: 'parallel' | 'either', title: string): Promise<CareItem> =>
    plant(title, { owner: 'raft', mode, module: 'pet-holdfasts', share: 'full', tiny: 'Three sips' });

  it('sit in both lists, and say who has been', async () => {
    const [apart, either] = [await ours('parallel', 'Water first'), await ours('either', 'Empty sink')];
    use('b');
    await joinCareItem(apart.id);
    await joinCareItem(either.id);
    use('a');
    await completeCareItem(apart.id);
    await completeCareItem(either.id);
    await open('b');
    await says('Ours');
    await until(() => button('Water first') && button('Empty sink'));
    expect(button('Water first, not done yet today')?.textContent).toMatch(/dived for this one today/);
    expect(button('Empty sink, done')?.textContent).toMatch(/brought this one up/);
    await press('More for Water first');
    await until(() => menuItems().length > 0);
    expect(menuItems()).toEqual(['Open in Holdfast Garden', '🐚Did the tiny version']); // and never "Not today"
  });
});

describe('the last tick of the day', () => {
  it('fills the belly once, and not again after an untick', async () => {
    const full = (): boolean => BELLY_LINES.some((l) => text().includes(l));
    await plant('Hum a tune');
    await open('a');
    await press('Hum a tune, not done yet today');
    await until(full);
    await press('More for Hum a tune');
    await pick('Untick');
    await until(() => !full() && button('Hum a tune, not done yet today'));
    await press('Hum a tune, not done yet today');
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    expect(full()).toBe(false);
  });
});

describe('Low Tide', () => {
  it('replaces the list, plays no finale, and gives it back for a look', async () => {
    await plant('Hum a tune');
    await setLowTide({ on: true });
    await open('a');
    await says('Low Tide');
    await until(() => !button('Hum a tune'));
    await press('🫶Just a squeeze');
    await says("Squeezed. That's plenty.");
    await press('Peek at my list');
    await press('Hum a tune, not done yet today');
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    expect(BELLY_LINES.some((l) => text().includes(l))).toBe(false);
    await press('Tuck the list back in');
    await until(() => !button('Hum a tune'));
  });
});
