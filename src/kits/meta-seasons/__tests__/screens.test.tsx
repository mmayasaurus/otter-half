// @vitest-environment happy-dom
// Every screen in every state of the demo world, and the taps that matter, without a browser.
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiRoot } from '@/core/ui';
import { COLL, pathClaimId, raftAnswerId, raftSealKey } from '../docs';
import { keepDraft, prepDraft, raftDraft, readDraft } from '../drafts';
import { giftOfStep } from '../components/GiftOpener';
import { haulWords } from '../words';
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

const type = (selector: string, value: string) => act(async () => {
  const box = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
  const proto = box instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(box, value);
  box.dispatchEvent(new Event('input', { bubbles: true }));
});
/** The app closed and opened again: the same Raft, a fresh screen. */
const reopen = async (path: string) => {
  await act(async () => root.unmount());
  root = createRoot(host);
  await act(async () => root.render(<AlmanacScreen key={path} />));
  await settle();
};
const box = () => document.querySelector('textarea')!;

describe('words that were not sent', () => {
  it('are still in the answer after a reload, and gone once it is sealed', async () => {
    await show('walking', '/almanac/raft-days/7');
    await type('textarea', 'Your terrible');
    await reopen('/almanac/raft-days/7');
    expect(box().value).toBe('Your terrible');
    await tap('Seal my answer');
    expect(readDraft(raftDraft('juno', 7))).toBeNull();
    expect(text()).not.toContain('You were still writing this');
  });
  it('are shown once more when the answers open meanwhile', async () => {
    await show('walking', '/almanac/raft-days/6');
    await type('textarea', 'A tiny kitchen, and a cat.');
    await act(async () => world!.server.phone('wren').set(COLL.raftday, raftAnswerId(6, 'wren'), { n: 6, text: 'A garden.', at: 1 }, { sealed: raftSealKey(6) }));
    await settle();
    for (const w of ['A garden.', 'A tiny kitchen with a window', 'You were still writing this', 'A tiny kitchen, and a cat.', 'is the one Wren sees']) expect(text()).toContain(w);
    await tap('Let it go');
    expect(text()).not.toContain('and a cat.');
    await reopen('/almanac/raft-days/6');
    expect(text()).not.toContain('and a cat.');
  });
  it('stay with a plan that was cut off, and are saved the next time', async () => {
    await show('walking', '/almanac/days/wren');
    await type('textarea', 'Pancakes');
    expect(readDraft(prepDraft('juno', 'wren', '2027-01-19'))).toBe('Pancakes');
    await act(async () => root.unmount()); // saved on the way out
    await settle();
    expect(readDraft(prepDraft('juno', 'wren', '2027-01-19'))).toBeNull();
    keepDraft(prepDraft('juno', 'wren', '2027-01-19'), 'Pancakes and tea');
    root = createRoot(host);
    await act(async () => root.render(<AlmanacScreen />));
    await settle();
    expect(box().value).toBe('Pancakes and tea');
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
    expect(Object.values(world!.server.dump<{ note: string }>(COLL.prep))[0].note).toBe('Pancakes and tea');
    expect(readDraft(prepDraft('juno', 'wren', '2027-01-19'))).toBeNull();
  });
});

describe('when a write fails', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  const broken = () => Promise.reject(new Error('no'));

  it('keeps the answer and says so', async () => {
    await show('walking', '/almanac/raft-days/7');
    await type('textarea', 'Your maps');
    world!.phone.set = broken;
    await tap('Seal my answer');
    expect(text()).toContain('Your words are still here');
    expect(box().value).toBe('Your maps');
  });
  it('keeps the plan and says so', async () => {
    await show('walking', '/almanac/days/wren');
    world!.phone.merge = broken;
    await type('textarea', 'Pancakes');
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
    expect(text()).toContain('Your words are still here');
    expect(box().value).toBe('Pancakes');
    keepDraft(prepDraft('juno', 'wren', '2027-01-19'), null);
  });
  it('keeps the sheet of a day open and says so', async () => {
    await show('walking', '/almanac/days/new');
    await tap(/First date$/);
    world!.phone.set = broken;
    await tap('Save');
    expect(text()).toContain('That didn\'t go through. Try once more.');
    expect(button('Save').disabled).toBe(false);
  });
  it('says so when a day stays on the list', async () => {
    const onEdit = vi.fn();
    await show('walking', <><DaysList editing="wren" onEdit={onEdit} /><UiRoot /></>);
    world!.phone.del = broken;
    await tap('Remove this day');
    await tap('Remove it');
    await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
    expect(onEdit).toHaveBeenCalledWith(null);
    expect(text()).toContain('That didn\'t go through. Try once more.');
  });
});

describe('the words around a gift', () => {
  it('names the path alone when the title already is the step', () => {
    expect(giftOfStep('frostglass', 1, 'me')).toMatchObject({ title: 'Step 1', kicker: 'Frostglass Path' });
    expect(giftOfStep('frostglass', 4, 'me')).toMatchObject({ title: 'Frost Fern Pane', kicker: 'Step 4 · Frostglass Path' });
  });
  it('speaks of one gift as one, and says whose the Shells are', async () => {
    await show('walking', '/almanac/paths');
    expect(text()).toContain('See them');
    await act(async () => world!.server.phone('wren').del(COLL.claims, pathClaimId('frostglass', 9)));
    expect(text()).toContain('See it');
    expect(haulWords({ items: [], shells: 50, pearls: 1, count: 2 })).toBe('50 Shells for each of you, 1 Pearl');
  });
  it('calls them your paths once all are walked', async () => {
    await show('walked', '/almanac/paths');
    expect(text()).toContain('Your paths');
    expect(text()).not.toContain('Other paths');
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
    expect(changesOf(before, { ...before, day: 10 })).toEqual({ month: 5, day: 10 });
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
