// @vitest-environment happy-dom
// Every screen in every state of the demo world, and the taps that matter, without a browser.
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, pathClaimId } from '../docs';
import { changesOf, DaysList } from '../components/YourDaysEditor';
import { type DemoState, type DemoWorld, loadDemo } from '../dev/seed';
import AlmanacScreen from '../screens/AlmanacScreen';
import HomeBlock from '../blocks/HomeBlock';
import SettingsBlock from '../blocks/SettingsBlock';

// Real renders on a shared, busy machine: the limit is there to catch a hang, not to measure speed.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

let root: Root;
let host: HTMLElement;
let world: DemoWorld | null = null;
const errors = vi.fn();

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  vi.spyOn(console, 'error').mockImplementation(errors);
  errors.mockClear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  world?.stop();
  host.remove();
  vi.restoreAllMocks();
});

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
async function show(state: DemoState, path: string | ReactNode, as: 'juno' | 'wren' = 'juno'): Promise<void> {
  world = await loadDemo(state, as);
  if (typeof path === 'string') history.pushState(null, '', path);
  await act(async () => root.render(typeof path === 'string' ? <AlmanacScreen key={path} /> : path));
  await settle();
}
const text = () => (document.body.textContent ?? '').replace(/\u00a0/g, ' ');
const button = (name: string | RegExp) => {
  const all = [...document.body.querySelectorAll('button')];
  const found = all.find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
    return typeof name === 'string' ? label.trim() === name : name.test(label);
  });
  if (!found) throw new Error(`no button ${name}; there are: ${all.map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`);
  return found;
};
const tap = async (name: string | RegExp) => {
  await act(async () => button(name).click());
  await settle();
};

const TOUR: [DemoState, string, string[]][] = [
  ['new', '/almanac', ['The Almanac', 'Monday 4 January', 'Which season is it where you are?', 'Not now']],
  ['locked', '/almanac', ['Opens at Bond 9, or on Tuesday 12 January', 'Add the days that are yours', 'First Slides', 'Fri 8 to Sun 10 January']],
  ['locked', '/almanac/paths', ['Season paths open at Bond 9, or on Tuesday 12 January, whichever comes first.', 'Frostglass Path']],
  ['walking', '/almanac', ['Frostglass Path · step 11 of 28', 'Wren\'s birthday · Tuesday 19 January', 'Month 8']],
  ['walking', '/almanac/paths', ['step 11 of 28', 'Wren opened 2 gifts:', 'Open all (3)', 'Other paths', 'Step 9 of 28', '2 gifts to open']],
  ['walking', '/almanac/paths/greenwater', ['Greenwater Path', 'Walk this one', 'Open all (2)']],
  ['walking', '/almanac/paths/nowhere', ['That path isn\'t in this Almanac']],
  ['walking', '/almanac/days', ['Up to six days that are yours.', 'Sunday 14 February · 6 years', 'Add a day']],
  ['walking', '/almanac/days/new', ['A day that\'s yours', 'Wren\'s birthday', 'My birthday']],
  ['walking', '/almanac/days/wren', ['Only you can see this.', 'Remove this day']],
  ['walking', '/almanac/days/gone', ['That day isn\'t on the list']],
  ['walking', '/almanac/raft-days', ['Month 7', 'An answer is waiting for you', 'Your answer is in', 'Answers revealed']],
  ['walking', '/almanac/raft-days/5', ['singing the wrong words', 'ate all the ice cream']],
  ['walking', '/almanac/raft-days/7', ['Wren\'s answer is sealed until yours is in.', 'Seal my answer']],
  ['walking', '/almanac/raft-days/99', ['That Raft Day hasn\'t come round yet']],
  ['tide', '/almanac/tide/tide.first-slides', ['Washed up: open it', 'Fri 8 to Sun 10 January']],
  ['solo', '/almanac/raft-days', ['Raft Days begin once you\'re both aboard.']],
  ['new', '/almanac/days', ['No days yet']],
  ['walked', '/almanac/paths', ['All four paths walked.', '2 gifts are still wrapped there']],
  ['glow', '/almanac', ['Glimmer Nights']],
];

describe('every screen', () => {
  it.each(TOUR)('%s %s', async (state, path, words) => {
    await show(state, path);
    for (const w of words) expect(text()).toContain(w);
    expect(errors.mock.calls.map((c) => String(c[0]).slice(0, 200))).toEqual([]);
  });
});

describe('opening', () => {
  it('opens one gift, then all, and shows what was inside', async () => {
    await show('walking', '/almanac/paths');
    expect(button(/^Step 8 of 28, .*reached, not opened$/)).toBeTruthy();
    await tap(/^Step 8 of 28/);
    expect(world!.server.dump<{ by: string }>(COLL.claims)[pathClaimId('frostglass', 8)].by).toBe('juno');
    expect(text()).toContain('for each of you');
    await tap('Lovely');
    await tap(/^Open all \(2\)/);
    expect(text()).toContain('Opened 2 gifts');
    expect(button(/^Step 11 of 28, .*opened$/)).toBeTruthy();
  });
  it('says it needs a connection and keeps the gift wrapped', async () => {
    await show('walking', '/almanac/paths');
    await act(async () => world!.phone.setOnline(false));
    await tap(/^Step 8 of 28/);
    expect(text()).toContain('This one needs a connection.');
    expect(button(/^Step 8 of 28, .*reached, not opened$/)).toBeTruthy();
  });
  it('reads a stone further along without opening it', async () => {
    await show('walking', '/almanac/paths');
    await tap(/^Step 24 of 28, .*further along$/);
    expect(text()).toContain('A little further along the trail.');
  });
  it('brings the tide\'s gift into the Cove', async () => {
    await show('tide', '/almanac/tide/tide.first-slides');
    await tap('Washed up: open it');
    expect(text()).toContain('In the Cove since Saturday 9 January 2027');
  });
  it('lets the strip go once it is closed', async () => {
    await show('walking', '/almanac/paths');
    await tap('Close');
    expect(text()).not.toContain('Wren opened 2 gifts');
  });
});

describe('answers and days', () => {
  it('reveals a sealed pair on the second answer', async () => {
    await show('walking', '/almanac/raft-days/7');
    const box = document.querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Your terrible maps.');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await tap('Seal my answer');
    expect(text()).toContain('Your terrible maps.');
    expect(text()).toContain('That you still leave the last bite for me.');
  });
  it('settles the season question for the Raft', async () => {
    await show('new', '/almanac');
    await tap('That\'s right');
    expect(world!.server.dump<{ confirmedBy: string }>(COLL.settings).raft.confirmedBy).toBe('juno');
  });
  it('adds a day from a starter chip', async () => {
    await show('locked', <DaysList editing="new" onEdit={() => undefined} />);
    await tap(/Our anniversary$/);
    await tap('Save');
    expect(Object.values(world!.server.dump(COLL.yourdays))).toEqual([
      { label: 'Our anniversary', month: 1, day: 4, kind: 'anniversary', honours: 'both' },
    ]);
  });
});

describe('changing a day', () => {
  it('saves only what I changed, so the other phone\'s edit stays', () => {
    const before = { label: 'First swim', month: 5, day: 9, year: 2020, kind: 'custom' as const, honours: 'both' };
    expect(changesOf(before, before)).toEqual({});
    expect(changesOf(before, { ...before, day: 10 })).toEqual({ day: 10 });
    expect(changesOf(before, { ...before, year: undefined })).toEqual({ year: undefined });
  });
});

describe('blocks', () => {
  it('shows the honoured partner nothing private', async () => {
    await show('walking', <HomeBlock />, 'wren');
    expect(text()).toContain('Open gift');
    expect(text()).not.toContain('birthday');
  });
  it('shows the preparing partner the card', async () => {
    await show('walking', <HomeBlock />);
    expect(text()).toContain('Wren\'s birthday is on Tuesday 19 January');
    await tap('Got it');
    expect(text()).toContain('Open gift');
  });
  it('shows the settings', async () => {
    await show('walking', <SettingsBlock />);
    for (const w of ['Our seasons', 'Season names', 'Show moon tides', '3 of 6']) expect(text()).toContain(w);
  });
});
