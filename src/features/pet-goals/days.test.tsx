// @vitest-environment happy-dom
// The real screens over an in-memory Raft of two phones with a clock that can be moved: what a day later looks like,
// when an untick stops being offered, and what a partner's phone holds.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'motion/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('@/kits/pet-cove-kit/testing'));

import { UiRoot } from '@/core/ui';
import { completeCareItem, joinCareItem, saveCareItem, setLowTide } from '@/kits/pet-cove-kit';
import type { CareItem, CareItemInput } from '@/kits/pet-cove-kit';
import { reset, setOnline, use, world } from '@/kits/pet-cove-kit/testing';
import App from './App';
import { BELLY_LINES } from './content/copy';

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

describe('a pause costs nothing', () => {
  const band = (): string => document.querySelector('#pg-band')?.textContent ?? '';
  const string = (): string => document.querySelector('svg[role=img]')?.getAttribute('aria-label') ?? '';
  /** Plant a goal and do it on `n` days in a row. The clock stops on the morning after the last one. */
  async function habit(n: number): Promise<CareItem> {
    const goal = await plant('Hum a tune');
    for (let i = 0; i < n; i++) {
      world.time = NOON + i * DAY;
      await completeCareItem(goal.id);
    }
    world.time = NOON + n * DAY;
    return goal;
  }

  it('keeps a month of rhythm through one "Not today", that day, the next, and after the next dive', async () => {
    const goal = await habit(30);
    await open('a', `/goal/${goal.id}`);
    await until(() => band().includes('Strong current'));
    await press('More');
    await pick('Not today');
    await says('Set aside for today.');
    expect(band()).toContain('Strong current');
    expect(string()).toBe('Last 14 days: done on 13.');
    world.time += DAY;
    await open('a', `/goal/${goal.id}`);
    await until(() => band());
    expect(band()).toContain('Strong current');
    expect(string()).toBe('Last 14 days: done on 12.');
    await press('Done today');
    await until(() => button('Done for today'));
    expect(band()).toContain('Strong current');
  });

  it('draws a rest as resting from its first day only, and holds the rhythm meanwhile', async () => {
    const goal = await habit(30);
    await open('a', `/goal/${goal.id}`);
    await press('More');
    await pick('Rest this goal…');
    await press('Let it rest');
    world.time += 3 * DAY;
    await open('a', `/goal/${goal.id}`);
    await until(() => string().includes('resting'));
    expect(string()).toBe('Last 14 days: done on 10, resting on 4.');
    expect(band()).toContain('Strong current');
    await press('Wake now');
    await until(() => string().includes('resting on 3.'));
    world.time += DAY;
    await open('a', `/goal/${goal.id}`);
    await until(() => string().includes('resting on 3.'));
    use('b');
    expect((await import('@/core/sdk')).db.list('pet-goals.pauses')).toEqual([]);
  });

  it('offers "Not today" only for a goal that is on the tide', async () => {
    const goal = await plant('Ring a friend', { schedule: { kind: 'weekdays', weekdays: [5], part: 'any' } }); // Fridays; this is a Tuesday
    await open('a', `/goal/${goal.id}`);
    await press('More');
    await until(() => menuItems().includes('Tuck away'));
    expect(menuItems()).not.toContain('Not today');
  });
});

describe('a double tap', () => {
  const names = (): string[] => [...document.querySelectorAll('li button.pg-row')].map((b) => b.getAttribute('aria-label') ?? '');
  const wait = (ms: number): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

  it('is one dive: the row stays under the thumb, ignores the second tap, and sinks later', async () => {
    for (const t of ['First one', 'Second one', 'Third one']) await plant(t);
    await open('a');
    await until(() => names().length === 3);
    const first = (): HTMLElement => document.querySelectorAll<HTMLElement>('li button.pg-row')[0];
    await act(async () => { first().click(); });
    await until(() => names()[0] === 'First one, done');
    await act(async () => { first().click(); }); // the same place on the screen
    await wait(100);
    expect(names()).toEqual(['First one, done', 'Second one, not done yet today', 'Third one, not done yet today']);
    expect(menuItems()).toEqual([]);
    expect(text()).toContain('1 gathered today');
    await until(() => names()[2] === 'First one, done');
    // What slid under the thumb just now is not what was aimed at.
    await act(async () => { first().click(); });
    await wait(100);
    expect(text()).toContain('1 gathered today');
    await wait(700);
    await act(async () => { first().click(); });
    await says('2 gathered today');
  });
});

describe('a double tap on a busy phone', () => {
  it('goes by when the finger came down, not by when the phone got round to it', async () => {
    await plant('Only one');
    await open('a');
    await until(() => button('Only one, not done yet today'));
    const tapAt = (at: number): Promise<void> => act(async () => {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      Object.defineProperty(click, 'timeStamp', { value: at });
      button('Only one')?.dispatchEvent(click);
    });
    const first = performance.now();
    await tapAt(first);
    await until(() => button('Only one, done'));
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    await tapAt(first + 180);
    expect(menuItems()).toEqual([]);
    await tapAt(performance.now());
    await until(() => menuItems().includes('Untick'));
  });
});

describe('the editor', () => {
  const type = async (label: string, value: string): Promise<void> => {
    const field = (): HTMLInputElement | undefined => [...document.querySelectorAll('label')].filter((l) => l.textContent?.startsWith(label)).map((l) => l.control as HTMLInputElement | null).find((c) => c) ?? undefined;
    await until(field);
    await act(async () => {
      const input = field() as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  it('saves the thirtieth goal without a word about drafts, and then says the bed is full', async () => {
    for (let i = 1; i < 30; i++) await plant(`Goal ${i}`);
    await open('a', '/new');
    await type('I will', 'The thirtieth');
    await press('Save');
    await says('Planted.');
    await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
    expect(text()).not.toContain('Not saved yet');
    expect(text()).not.toContain('full at 30');
    expect(window.location.pathname.replace(/\/$/, '')).toBe('/f/pet-goals');
    await open('a', '/new');
    await says('Your kelp bed is full at 30.');
  });

  it('says what is missing when a private goal is opened to the partner without signal, and keeps the form', async () => {
    const goal = await plant('Hum a tune');
    await open('a', `/goal/${goal.id}/edit`);
    await until(() => button('Save'));
    await act(async () => setOnline(false));
    await act(async () => { [...document.querySelectorAll<HTMLElement>('[role=radio]')].find((r) => r.textContent?.includes('Shown'))?.click(); });
    await says('sees the title and icon');
    await press('Save');
    await says('Showing a goal to your partner needs signal.');
    await until(() => button('Save') && !button('Save')?.disabled);
    await act(async () => setOnline(true));
    await press('Save');
    await says('Saved.');
  });
});

describe('links', () => {
  it('lead back to Today from a goal that was opened cold', async () => {
    const goal = await plant('Hum a tune');
    await open('a', `/goal/${goal.id}`);
    await press('Back');
    await until(() => button('Hum a tune, not done yet today'));
    expect(window.location.pathname.replace(/\/$/, '')).toBe('/f/pet-goals');
  });
});

describe('before the partner has joined', () => {
  it('everything works alone, and the dial says when it starts to matter', async () => {
    reset(NOON, { solo: true });
    const goal = await plant('Hum a tune');
    await open('a');
    await press('Hum a tune, not done yet today');
    await says('1 gathered today');
    await open('a', `/goal/${goal.id}/edit`);
    await says('Applies once your partner joins.');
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
    const facts = button('Water first')?.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(facts)?.textContent).toMatch(/dived for this one today\. A goal of ours/);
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
