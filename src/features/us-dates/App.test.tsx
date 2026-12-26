// @vitest-environment happy-dom
// The real screens, kits and services over an in-memory store.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fake, ROBIN, SAM, sdk, START } from './testing/fake';
import type { CustomCardDoc, DoneDoc, DrawDoc, PlanDoc } from './types';
import { DEFAULT_FILTERS } from './types';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/registry', async () => ({
  getFeature: (id: string) => ({ id, name: id, title: id, category: 'together', status: 'ready', icon: '🎟️' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 90_000 });

const DAY = 86_400_000;
let root: Root | null = null;
const settle = (ms = 25): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const page = (): string => document.body.textContent ?? '';
const where = (): string => window.location.pathname.replace('/f/us-dates', '') || '/';
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 15_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${where()} with: ${page().slice(0, 900)}`);
    await settle();
  }
}
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
async function open(path = '/'): Promise<void> {
  await close();
  window.history.replaceState(null, '', `/f/us-dates${path === '/' ? '' : path}`);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await until(() => !document.querySelector('[aria-busy=true]'));
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const controls = (name: string | RegExp): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('button, [role=radio], [role=switch], [role=button]')].filter((el) => (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => controls(name).length);
  await act(async () => controls(name)[0].click());
  await settle();
}
const isOff = (name: string | RegExp): boolean => controls(name)[0]?.matches(':disabled, [aria-disabled=true]') === true;

/** A write from elsewhere, with or without a screen that watches. */
const seed = (...[coll, id, data]: [string, string, object]): Promise<unknown> => act(async () => void await sdk.db.set(coll, id, data as never));
const ours = (id: string, title: string, over: Partial<CustomCardDoc> = {}): Promise<unknown> => seed('us-dates.custom', id, {
  v: 1, title, emoji: '🧺', place: 'home', cost: 'free', len: 'evening', energy: 'low', apart: false, cat: 'ours', by: ROBIN.id, at: START, ...over,
});
const planned = (cardId: string, title: string, day: string): Promise<unknown> => seed('us-dates.plans', `${cardId}_1`, {
  v: 1, cardId, round: 1, title, emoji: '🧺', cat: 'ours', day, by: ROBIN.id, at: START,
} satisfies PlanDoc);
const stamped = (cardId: string, title: string, by: string, over: Partial<DoneDoc> = {}): Promise<unknown> => seed('us-dates.done', `${cardId}_1`, {
  v: 1, planId: `${cardId}_1`, cardId, round: 1, title, emoji: '🧺', cat: 'ours', day: '2026-06-11', marks: { [by]: START }, sides: { [by]: { at: START } }, ...over,
});
const drawn = (id: string, cardIds: string[], over: Partial<DrawDoc> = {}): Promise<unknown> => seed('us-dates.draws', id, {
  v: 1, by: SAM.id, at: START, filters: DEFAULT_FILTERS, relaxed: [], cardIds, shake: 0, session: id, prev: [], ...over,
});
/** What has been paid out so far. */
const purse = (): string => JSON.stringify([fake.all('core.grants').map((d) => d.id), fake.all('core.wallet').map((d) => [d.id, d.data])]);
const pearls = (): number => fake.all('core.wallet').reduce((n, d) => n + Number((d.data as { pearls?: number }).pearls ?? 0), 0);

beforeEach(() => {
  fake.reset();
  window.localStorage.clear();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // The simulated DOM has no animation engine; motion settles at once without one.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  vi.stubGlobal('IntersectionObserver', class { observe(): void { /* nothing scrolls here */ } unobserve(): void { /* same */ } disconnect(): void { /* same */ } });
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now: START })));
});
afterEach(async () => {
  await close();
  vi.unstubAllGlobals();
});

describe('the Idea screen', () => {
  const state = (): string | null | undefined => document.querySelector('[data-state]')?.getAttribute('data-state');

  it('offers scheduling and stamping for a card in the pile', async () => {
    await ours('c_a', 'Balcony picnic');
    await open('/idea/c_a');
    expect(state()).toBe('in-pile');
    expect(controls('Schedule it')).toHaveLength(1);
    expect(controls('We did this')).toHaveLength(1);
  });

  it('shows the day of a plan, and asks once it has passed', async () => {
    await ours('c_a', 'Balcony picnic');
    await planned('c_a', 'Balcony picnic', '2026-06-13');
    await open('/idea/c_a');
    expect(state()).toBe('pencilled');
    expect(page()).toContain('Pencilled in for Saturday 13 June');
    await planned('c_a', 'Balcony picnic', '2026-06-11');
    await settle();
    expect(state()).toBe('did-it-happen');
    await tap('Let it go');
    expect(state()).toBe('in-pile');
  });

  it('shows a finished card with its stamp, and brings it back for another round', async () => {
    await ours('c_a', 'Balcony picnic');
    await stamped('c_a', 'Balcony picnic', ROBIN.id);
    await open('/idea/c_a');
    expect(state()).toBe('done');
    expect(page()).toContain('Stamped Thursday 11 June');
    await tap('Do it again');
    expect(state()).toBe('in-pile');
    expect(fake.data('us-dates.pile', 'c_a')).toMatchObject({ rounds: 2 });
  });

  it('keeps my answer private for a card that is not in the pile', async () => {
    await open('/idea/d001');
    expect(state()).toBe('not-in-pile');
    await tap('Not for us');
    const votes = fake.all('us-dates.votes');
    expect(votes.filter((v) => JSON.stringify(v.data).includes('d001')).map((v) => v.private)).toEqual([true]);
    expect(fake.all('core.inbox')).toHaveLength(0);
  });

  it('tucks away without saying who', async () => {
    await ours('c_a', 'Balcony picnic');
    await sdk.db.merge('us-dates.pile', 'c_a', { v: 1, tucked: true, tuckedAt: START });
    fake.hold(SAM);
    await open('/idea/c_a');
    expect(state()).toBe('tucked');
    expect(page()).not.toContain('Robin');
    await tap('Bring back');
    expect(state()).toBe('in-pile');
  });

  it('copes with an idea nobody has', async () => {
    await open('/idea/c_gone');
    expect(page()).toContain('This idea has drifted off.');
  });
});

describe('ordering the three', () => {
  const orderOf = async (): Promise<string[]> => {
    await tap('Seal my order');
    await until(() => page().includes('Your order is in'));
    const part = fake.all('us-dates.ranks').find((d) => (d.data as { kind?: string }).kind === 'part');
    return (part?.data as { body: { order: string[] } }).body.order;
  };

  it('gives the same order by tapping and by the Move buttons', async () => {
    await ours('c_a', 'Alpha');
    await ours('c_b', 'Bravo');
    await ours('c_c', 'Charlie');
    await drawn('draw1', ['c_a', 'c_b', 'c_c']);
    await open('/jar');
    expect(isOff('Seal my order')).toBe(true);
    for (const title of ['Charlie', 'Alpha', 'Bravo']) await tap(`Not numbered: ${title}`);
    expect(controls('First of three: Charlie')).toHaveLength(1);
    const byTaps = await orderOf();

    await close();
    fake.reset();
    await ours('c_a', 'Alpha');
    await ours('c_b', 'Bravo');
    await ours('c_c', 'Charlie');
    await drawn('draw1', ['c_a', 'c_b', 'c_c']);
    await open('/jar');
    for (const title of ['Alpha', 'Bravo', 'Charlie']) await tap(`Not numbered: ${title}`);
    await tap('Move up: Charlie');
    await tap('Move up: Charlie');
    expect(controls('Second of three: Alpha')).toHaveLength(1);
    expect(await orderOf()).toEqual(byTaps);
    expect(byTaps).toEqual(['c_c', 'c_a', 'c_b']);
  });

  it('lets me go ahead with my top pick, and plan it for tonight', async () => {
    await ours('c_a', 'Alpha');
    await ours('c_b', 'Bravo');
    await drawn('draw1', ['c_a', 'c_b']);
    await open('/jar');
    await tap('Not numbered: Bravo');
    await tap('Seal my order');
    await tap('Go with my top pick');
    await tap('Go with it');
    await until(() => page().includes('You went ahead with this one.') || controls('Skip to the result').length);
    if (controls('Skip to the result').length) await tap('Skip to the result');
    await tap('Tonight');
    expect(fake.data('us-dates.plans', 'c_b_1')).toMatchObject({ day: '2026-06-12', fromDraw: 'draw1' });
  });

  it('tells me when the jar went back on the shelf, without a name', async () => {
    await ours('c_a', 'Alpha');
    await ours('c_b', 'Bravo');
    await drawn('draw1', ['c_a', 'c_b']);
    await open('/jar');
    await act(async () => void await sdk.db.merge('us-dates.draws', 'draw1', { closedAt: START, closedReason: 'shelved' }));
    await until(() => page().includes('The jar went back on the shelf.'));
    expect(page()).not.toContain('Sam');
  });
});

describe('the second paw print', () => {
  it('needs no line, and pays both of us once', async () => {
    await ours('c_a', 'Balcony picnic');
    fake.hold(SAM);
    await stamped('c_a', 'Balcony picnic', SAM.id);
    fake.hold(ROBIN);
    await open('/done/c_a_1');
    expect(pearls()).toBe(0);
    await tap('Add a line too');
    await until(() => page().includes('Add your paw print'));
    const button = controls('I was there too').at(-1);
    expect(button?.matches(':disabled')).toBe(false);
    await act(async () => button?.click());
    await until(() => pearls() > 0);
    const done = fake.data('us-dates.done', 'c_a_1') as unknown as DoneDoc;
    expect(Object.keys(done.marks).sort()).toEqual([ROBIN.id, SAM.id]);
    expect(done.sides?.[ROBIN.id]?.line).toBeUndefined();
    await settle(200);
    const once = purse();
    await open('/');
    await settle(200);
    expect(purse()).toBe(once);
    expect(pearls()).toBe(2);
  });
});

describe('planning and stamping', () => {
  it('hands the date to the Calendar with everything it needs, and leaves the telling to it', async () => {
    await ours('c_a', 'Balcony picnic');
    await open('/idea/c_a');
    await tap('Schedule it');
    await tap('Tomorrow');
    await tap('Put it on the Calendar');
    expect(fake.data('us-dates.plans', 'c_a_1')).toMatchObject({ day: '2026-06-13', onCalendar: true });
    const handed = JSON.stringify(fake.all('us-common-kit.handoffs').map((d) => d.data));
    for (const part of ['"title":"Balcony picnic"', '"day":"2026-06-13"', '"minutes":150', '"kind":"date"', '"id":"c_a_1"']) expect(handed).toContain(part);
    expect(fake.all('core.inbox')).toHaveLength(0);
  });

  it('names nothing in the feed when a date stays between us', async () => {
    await ours('c_a', 'Balcony picnic');
    await stamped('c_a', 'Balcony picnic', SAM.id, { marks: { [SAM.id]: START, [ROBIN.id]: START }, offFeedBy: { [SAM.id]: true } });
    await open('/');
    await until(() => pearls() === 2);
    await settle(200);
    const feed = JSON.stringify(fake.all('core.activity.2026-06').map((d) => d.data));
    expect(feed).toContain('one just for us');
    expect(feed).not.toContain('Balcony');
  });

  it('counts a date from long ago without paying for it', async () => {
    await ours('c_a', 'Balcony picnic');
    await stamped('c_a', 'Balcony picnic', SAM.id, { day: '2026-04-01', marks: { [SAM.id]: START, [ROBIN.id]: START } });
    await open('/');
    await until(() => fake.all('core.mysettings').some((d) => d.id.includes('credited')));
    await settle(200);
    expect(pearls()).toBe(0);
  });

  it('keeps the photo button off out of range, and still stamps', async () => {
    await ours('c_a', 'Balcony picnic');
    await open('/idea/c_a');
    await act(async () => fake.online(false));
    await tap('We did this');
    expect(isOff('Add a photo')).toBe(true);
    expect(page()).toContain('back in range');
    await tap('Stamp it');
    await until(() => page().includes('Stamped'));
    expect(fake.data('us-dates.done', 'c_a_1')).toMatchObject({ day: '2026-06-12', cardId: 'c_a' });
    expect(fake.data('us-dates.plans', 'c_a_1')?.day).toBeUndefined();
    // Sam hears of it once, and nothing is paid for one paw print.
    expect(JSON.stringify(fake.all('core.inbox').map((d) => d.data))).toContain('Robin stamped a date in your passport');
    expect(pearls()).toBe(0);
  });
});

describe('the rest', () => {
  it('settles two shakes at once on the older one, and tells its shaker', async () => {
    for (const id of ['c_a', 'c_b', 'c_c', 'c_d']) await ours(id, `Idea ${id}`);
    await drawn('draw1', ['c_a', 'c_b'], { by: SAM.id });
    await drawn('draw2', ['c_c', 'c_d'], { by: ROBIN.id });
    await open('/jar');
    expect(controls('Not numbered: Idea c_a')).toHaveLength(1);
    expect(fake.data('us-dates.draws', 'draw2')).toMatchObject({ closedReason: 'superseded' });
    await until(() => page().includes("You both shook at once. Using Sam's two."));
  });

  it('saves an idea of our own for both of us, and asks for a name first', async () => {
    await open('/new');
    await tap('Into the Yes pile');
    expect(page()).toContain('Give it a name first.');
    const input = document.querySelector<HTMLInputElement>('input[placeholder="Balcony picnic"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, 'Kite inventory');
      input?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await tap('Into the Yes pile');
    await until(() => where() === '/pile');
    expect(page()).toContain('Kite inventory');
    expect(fake.all('us-dates.custom')[0].private).toBe(false);
  });

  it('asks on the hub whether yesterday happened, and stops after two weeks', async () => {
    await ours('c_a', 'Balcony picnic');
    await planned('c_a', 'Balcony picnic', '2026-06-11');
    await open('/');
    expect(page()).toMatch(/Balcony picnic' (happen|go)|'Balcony picnic' the plan/);
    await close();
    fake.pass(14 * DAY);
    await open('/');
    expect(page()).not.toMatch(/'Balcony picnic'/);
  });

  it('works alone: no partner, no notices, and the float is behind the gate', async () => {
    fake.reset({ solo: true });
    await open('/');
    expect(page()).toContain('What shall we do?');
    await ours('c_a', 'Alpha');
    await ours('c_b', 'Bravo');
    await drawn('draw1', ['c_a', 'c_b'], { by: ROBIN.id });
    await open('/jar');
    await tap('Not numbered: Alpha');
    await tap('Go with my top pick');
    await tap('Go with it');
    await until(() => fake.data('us-dates.draws', 'draw1')?.solo);
    expect(fake.all('core.inbox')).toHaveLength(0);
  });

  it('sends unknown paths home and a plan to its idea', async () => {
    await ours('c_a', 'Alpha');
    await planned('c_a', 'Alpha', '2026-06-13');
    await open('/plan/c_a_1');
    await until(() => where() === '/idea/c_a');
    await open('/plan/nope');
    await until(() => where() === '/pile');
    await open('/nowhere/at/all');
    await until(() => where() === '/');
  });

  it('deals twelve, and gives a card back on undo', async () => {
    await open('/deck');
    const top = (): string => document.querySelector('[data-swipe-card=top] [data-card]')?.getAttribute('data-card') ?? '';
    const first = top();
    expect(first).toMatch(/^d\d{3}$/);
    await act(async () => document.querySelector<HTMLElement>('[data-vote=no]')?.click());
    await until(() => top() !== first);
    await settle(350);
    await tap('Undo');
    await until(() => top() === first);
    for (let i = 0; i < 12; i++) {
      await act(async () => document.querySelector<HTMLElement>('[data-vote=no]')?.click());
      await settle(340);
    }
    await until(() => controls('Deal 12 more').length);
    await tap('Deal 12 more');
    await until(() => top() !== '' && top() !== first);
  });
});
