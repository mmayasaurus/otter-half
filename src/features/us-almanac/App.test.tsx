// @vitest-environment happy-dom
// The page with the real kit and services over an in-memory data layer: who sees what, and what is written.
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays } from './days';
import { A, B, fake, sdk } from './testing/fake';

// The app is imported afresh for every opening; doMock hands each copy the same store.
vi.doMock('@/core/sdk', () => sdk);
const FEATURES = [
  { id: 'us-almanac', category: 'together', status: 'ready' },
  { id: 'us-tide-question', category: 'together', status: 'ready', icon: '🐚' },
  { id: 'word-demo', category: 'play', status: 'ready' },
];
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => FEATURES.find((f) => f.id === id),
  useFeatures: () => ({ features: FEATURES, loading: false }),
  useFeature: (id: string) => ({ feature: FEATURES.find((f) => f.id === id), loading: false }),
}));

vi.setConfig({ testTimeout: 150_000 });

const TODAY = '2026-12-25';
const HOME = '/f/us-almanac';
let root: Root | null = null;

/** Real time, real scheduler: the screens update as they would on a phone. */
const settle = (ms = 60): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function open(path = HOME): Promise<void> {
  await close();
  vi.resetModules();
  window.history.replaceState(null, '', path);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  root.render(<><App /><UiRoot /></>);
  await until(() => text() !== '');
  // The page and setup ignore the second tap of a double tap.
  await settle(450);
}
async function close(): Promise<void> {
  root?.unmount();
  await settle(0);
  root = null;
  document.body.innerHTML = '';
}
const text = (): string => document.body.textContent ?? '';
/** Waits for something to be true: the machine may be slow, the app is not judged on it. */
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 25_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${window.location.pathname} with: ${text().slice(0, 900)}`);
    await settle(20);
  }
}
/** Setup takes a tap once a step has been there for a moment. */
const pause = (): Promise<void> => settle(450);
const sees = (words: string): Promise<void> => until(() => text().includes(words));
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const find = (name: string | RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => find(name));
  find(name)?.click();
  await settle();
}
async function tapItem(name: string): Promise<void> {
  const item = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('[role^=menuitem]')].find((el) => nameOf(el) === name);
  await until(item);
  item()?.click();
  await settle();
}
async function type(selector: string, value: string): Promise<void> {
  await until(() => document.querySelector(selector));
  const el = document.querySelector<HTMLInputElement>(selector);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);
  el?.dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}
const seeSetup = async (who: typeof A): Promise<void> => {
  const { settings } = await import('@/core/services');
  fake.hold(who);
  await settings.setMine('us-almanac.setupDone', true);
  fake.hold(A);
};
const since = async (day: string): Promise<void> => {
  const { settings } = await import('@/core/services');
  await settings.setSpace('us-almanac.sinceNote', { from: null, to: day, by: A.id, at: 1, n: 1 });
  await fake.write('us-common-kit.profile', 'main', { togetherSince: day });
};

beforeEach(() => {
  fake.reset();
  // The simulated DOM rejects cancelled animations with nobody listening; still screens are what is tested here.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} disconnect(): void {} });
});
afterEach(close);

describe('setup', () => {
  it('meets each person once, and shows the second what the first said', async () => {
    await open();
    await until(() => window.location.pathname === `${HOME}/setup`);
    await type('input[type=date]', '2021-03-12');
    await pause();
    find("That's the day")?.click();
    // The second tap of a double tap lands on the next step's button.
    await until(() => find('Next'));
    find('Next')?.click();
    await sees('Where are you these days?');
    await pause();
    await tap('Skip');
    await sees('Pick a jar day');
    await pause();
    find('Done')?.click();
    await until(() => find(/tap to change unit/));
    find(/tap to change unit/)?.click();
    expect(window.location.pathname).toBe(HOME);
    await sees('2,114');

    fake.hold(B);
    await open();
    await sees('Robin says you two began on');
    await tap('Not now');
    await open();
    expect(window.location.pathname).toBe(HOME);
  });

  it('is never started by a deep link', async () => {
    await open(`${HOME}/bigger-than-an-app`);
    expect(window.location.pathname).toBe(`${HOME}/bigger-than-an-app`);
    await sees("That's all. No quiz, no score.");
    expect(fake.setPresence).not.toHaveBeenCalled();
  });
});

describe('together since', () => {
  it('tells the partner in one line however often it changes, and says plainly who moved it', async () => {
    await seeSetup(A);
    await seeSetup(B);
    await since('2021-03-12');
    await open();
    for (const day of ['2021-04-01', '2021-04-02']) {
      await tap('Counter options');
      await tapItem('Change the date');
      await type('[role=dialog] input[type=date]', day);
      await tap('Save');
    }
    await sees('You changed this from');
    const lines = fake.all('core.inbox').filter((d) => JSON.stringify(d.data).includes('together-since date'));
    expect(lines).toHaveLength(1);
    fake.hold(B);
    await open();
    await sees('Robin changed this from');
  });

  it('notes a change made elsewhere without a name', async () => {
    await seeSetup(A);
    await since('2021-03-12');
    await fake.write('us-common-kit.profile', 'main', { togetherSince: '2021-05-05' });
    await open();
    await until(() => text().includes('Changed from'));
  });

  it('refuses a day ahead', async () => {
    await seeSetup(A);
    await open();
    await tap('Set the date');
    await type('[role=dialog] input[type=date]', addDays(TODAY, 1));
    expect(find('Save')?.disabled).toBe(true);
  });
});

describe('a milestone', () => {
  const thousand = addDays(TODAY, -1000);
  beforeEach(async () => {
    await seeSetup(A);
    await seeSetup(B);
    await since(thousand);
  });

  it('is kept and rewarded once, celebrated by each, and put away privately', async () => {
    await open();
    await sees('1,000 days together');
    await tap('Celebrate');
    await until(() => !find('Celebrate'));
    const mark = fake.all('us-almanac.seenMilestones');
    expect(mark).toHaveLength(1);
    expect(mark[0]).toMatchObject({ private: true, createdBy: A.id, data: { cheered: true } });
    expect(fake.all('core.inbox').filter((d) => JSON.stringify(d.data).includes('Robin is celebrating 1,000 days together'))).toHaveLength(1);

    fake.hold(B);
    await open();
    expect(find('Celebrate')).toBeDefined();
    await tap('Put this away');
    expect(fake.all('us-almanac.seenMilestones')).toHaveLength(2);
    const kept = fake.all('us-common-kit.keepsakes').filter((d) => JSON.stringify(d.data).includes('1,000 days together'));
    expect(kept).toHaveLength(1);
    expect(fake.all('core.activity').filter((d) => JSON.stringify(d.data).includes('reached 1,000 days together'))).toHaveLength(1);
  });

  it('cheers over the wire when both are here, and plays a cheer once', async () => {
    fake.partnerIs({ usAlmanac: true });
    await open();
    await sees('Both here');
    fake.receive('us-almanac.live', { t: 'cheer', id: 'days-1000' });
    await settle();
    await sees('Sam is celebrating 1,000 days together');
    expect(find('Celebrate')).toBeDefined();
    await tap('Celebrate');
    expect(fake.sent).toHaveBeenCalledWith('us-almanac.live', { t: 'cheer', id: 'days-1000' });
    expect(fake.all('core.inbox').filter((d) => JSON.stringify(d.data).includes('celebrating'))).toHaveLength(0);
  });
});

describe('the page', () => {
  it('works for one: no wave, no difference line, nobody told', async () => {
    fake.reset({ solo: true });
    await seeSetup(A);
    await open();
    await sees('A seat saved beside you');
    expect(find(/send a wave/i)).toBeUndefined();
    expect(text()).not.toContain('Same time for you both');
    await tap('Set the date');
    await type('[role=dialog] input[type=date]', '2021-03-12');
    await tap('Save');
    await sees('2,114');
    expect(fake.all('core.inbox')).toHaveLength(0);
  });

  it('never shows a nought, and invites instead', async () => {
    await seeSetup(A);
    await open();
    await sees('Your numbers start the moment you two do something here.');
    expect(document.querySelectorAll('[data-number]')).toHaveLength(0);
    fake.write('us-common-kit.profile', 'numbers', { bottlesSent: 1, doodles: 1204 });
    await settle();
    expect([...document.querySelectorAll('[data-number]')].map((el) => el.getAttribute('data-number'))).toEqual(['bottlesSent', 'doodles']);
    await sees('1,204');
    await sees('bottle sent');
  });

  it('shows rows for features that are here, and leaves the rest out', async () => {
    await seeSetup(A);
    await open();
    await sees('Question depth and topics');
    expect(text()).not.toContain('Seen marks in Chat');
    await sees('Notifications and quiet hours');
    await tap(/Waves$/);
    await sees('You have 3 of 3 left today.');
  });

  it('claims nothing about a partner whose zone is not known', async () => {
    await seeSetup(A);
    await fake.write('us-common-kit.profile', 'main', { apartMode: true, places: { [A.id]: { tz: 'America/New_York' } } });
    await open();
    await sees('Their place goes here');
    await sees("Sam's sky goes here");
    expect(text()).not.toMatch(/Same time for you both|Sam is .* (ahead|behind)/);
    expect(document.querySelector('[aria-label="Two skies"]')?.textContent?.match(/\d:\d\d/g) ?? []).toHaveLength(1);
    await fake.write('us-common-kit.profile', 'main', { apartMode: true, places: { [A.id]: { tz: 'America/New_York' }, [B.id]: { tz: 'Europe/Lisbon' } } });
    await sees('Sam is 5 hours ahead');
    await until(() => (document.querySelector('[aria-label="Two skies"]')?.textContent?.match(/\d:\d\d/g) ?? []).length === 2);
  });

  it('says one glad thing a day, which either of you can put away and bring back', async () => {
    await seeSetup(A);
    await since('2021-03-12');
    await open();
    const line = (): string => document.querySelector('[data-testid=fun-fact] p')?.textContent ?? '';
    await until(line);
    const first = line();
    await tap('Fact options');
    await tapItem('Not this one');
    await until(() => line() && line() !== first);
    expect(fake.all('us-almanac.facts')).toHaveLength(1);
    fake.hold(B);
    await open(`${HOME}/numbers`);
    await tap('Bring back 1 hidden fun fact');
    expect(fake.all('us-almanac.facts')).toHaveLength(0);
  });

  it('remembers the first of each thing', async () => {
    await seeSetup(A);
    await fake.write('us-common-kit.keepsakes', 'k1', { kind: 'laugh', day: '2026-03-04', at: 1, title: 'The soup incident', by: 'both', source: { module: 'us-memories', kind: 'memory', id: 'k1', title: 'The soup incident', emoji: '😂' } });
    await open();
    await sees('First laugh saved');
    await sees('The soup incident');
  });

  it('counts years apart for partners in different zones', async () => {
    await seeSetup(A);
    await fake.write('us-common-kit.profile', 'main', { places: { [A.id]: { tz: 'Asia/Kolkata' }, [B.id]: { tz: 'UTC' } } });
    await open();
    await sees('Sam is 5 hours 30 minutes behind');
  });
});

describe('key dates', () => {
  beforeEach(() => seeSetup(A));

  it('adds, removes, undoes', async () => {
    await open(`${HOME}/dates/new?kind=countdown`);
    await type('[role=dialog] input[type=text]', 'Lisbon');
    await type('[role=dialog] input[type=date]', addDays(TODAY, 12));
    await tap('Save');
    await sees('Lisbon');
    await sees('12 days');
    const [doc] = fake.all('us-common-kit.dates');
    await open(`${HOME}/date/${doc.id}`);
    await tap('Remove');
    await sees('Removed');
    await tap('Undo');
    expect(fake.all('us-common-kit.dates')[0].data).not.toHaveProperty('deletedAt');
  });

  it('keeps what my partner changes while my editor is open', async () => {
    await fake.write('us-common-kit.dates', 'd1', { kind: 'countdown', title: 'Lisbon', day: addDays(TODAY, 12), yearly: false, who: 'both', emoji: '🧳', createdBy: A.id });
    await open(`${HOME}/date/d1`);
    await type('[role=dialog] input[type=date]', addDays(TODAY, 20));
    const stored = (): Record<string, unknown> => fake.all('us-common-kit.dates')[0].data as Record<string, unknown>;
    await fake.write('us-common-kit.dates', 'd1', { ...stored() as object, title: 'Lisbon, big suitcase' } as never);
    await until(() => document.querySelector<HTMLInputElement>('[role=dialog] input[type=text]')?.value === 'Lisbon, big suitcase');
    await tap('Save');
    expect(stored()).toMatchObject({ title: 'Lisbon, big suitcase', day: addDays(TODAY, 20) });
  });

  it('gives the together-since row its own sheet, and forgets a date that is gone', async () => {
    await since('2021-03-12');
    await open(`${HOME}/date/together-since`);
    await until(() => document.querySelector('[role=dialog]')?.textContent?.includes('Together since'));
    expect(find('Remove')).toBeUndefined();
    await open(`${HOME}/date/nope`);
    await until(() => window.location.pathname === `${HOME}/dates`);
  });
});

describe('milestones', () => {
  it('scrolls to a linked one once, after the celebration card has taken its room', async () => {
    const seenAt: { card: boolean; focus: boolean; block: unknown }[] = [];
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true, writable: true,
      value(this: Element, o?: { block?: unknown }) {
        seenAt.push({ card: document.querySelector('[data-testid=celebration]') !== null, focus: this.hasAttribute('data-focus'), block: o?.block });
      },
    });
    await since(addDays(TODAY, -1000));
    await open(`${HOME}/milestone/days-900`);
    await until(() => seenAt.length > 0);
    await settle(200);
    expect(seenAt).toEqual([{ card: true, focus: true, block: 'center' }]);
    await open(`${HOME}/milestone/days-1000`);
    await until(() => seenAt.length > 1);
    expect(seenAt[1]).toEqual({ card: true, focus: true, block: 'nearest' });
  });

  it('opens at a linked one, and explains itself without a date', async () => {
    await open(`${HOME}/milestones`);
    await sees('Milestones start with a date');
    await since('2021-03-12');
    await open(`${HOME}/milestone/days-1000`);
    await sees('1,000 days together');
    await tap(/^Ahead/).catch(() => undefined);
  });
});
