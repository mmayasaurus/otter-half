// @vitest-environment happy-dom
// The screens with the real kits and services over an in-memory data layer: what is shown, and what is written.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, DAY_MS, LID_IDLE_MS } from './constants';
import { A, B, fake, sdk } from './testing/fake';

vi.doMock('@/core/sdk', () => sdk);
const FEATURES = ['us-wishes', 'us-chat', 'us-calendar', 'us-jar', 'us-almanac'].map((id) => ({ id, title: id, category: 'together', status: 'ready', icon: '🌠' }));
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => FEATURES.find((f) => f.id === id),
  useFeatures: () => ({ features: FEATURES, loading: false }),
  useFeature: (id: string) => ({ feature: FEATURES.find((f) => f.id === id), loading: false }),
}));
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const ROOT = '/f/us-wishes';
const HIDDEN = ['us-wishes.stash', 'us-wishes.onit'];
let root: Root | null = null;
const settle = (ms = 20): Promise<void> => act(async () => new Promise((done) => setTimeout(done, ms)));
const text = (): string => document.body.textContent ?? '';
/** Every word in the document, the values of fields and the labels included. */
const everything = (): string => document.documentElement.outerHTML + [...document.querySelectorAll('input,textarea')].map((el) => (el as HTMLInputElement).value).join(' ');
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 9000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${window.location.pathname} with: ${text().slice(0, 700)}`);
    await settle();
  }
}
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
async function open(path = '', what: 'App' | 'Widget' = 'App'): Promise<void> {
  await close();
  vi.resetModules();
  window.history.replaceState(null, '', ROOT + path);
  const [{ default: Page }, { UiRoot }] = await Promise.all([what === 'App' ? import('./App') : import('./Widget'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><Page /><UiRoot /></>));
  await until(() => text() !== '');
  await settle();
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const button = (name: string | RegExp, scope: ParentNode = document): HTMLElement | undefined =>
  [...scope.querySelectorAll<HTMLElement>('button,[role^=menuitem],[role=tab],[role=radio],[role=switch]')].find((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => button(name));
  await act(async () => button(name)?.click());
  await settle();
}
const field = (label: string): HTMLInputElement | undefined =>
  [...document.querySelectorAll<HTMLInputElement>('input,textarea,select')].find((el) =>
    (el.getAttribute('aria-label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : '') ?? '').trim().startsWith(label));
async function type(label: string, value: string): Promise<void> {
  await until(() => field(label));
  const el = field(label)!;
  await act(async () => {
    el.focus();
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
async function pickPhoto(): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
  await act(async () => {
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'x.png', { type: 'image/png' })] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle();
}
let visibility = 'visible';
async function see(state: 'visible' | 'hidden'): Promise<void> {
  visibility = state;
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
}
const data = (coll: string) => fake.all(coll).map((d) => d.data as Record<string, unknown>);
const inbox = (to: string) => data('core.inbox').filter((d) => d.to === to);
const dream = (id: string, over: object = {}, by = B.id) => fake.db.set(COLL.dreams, id, { v: 1, title: `Dream ${id}`, cat: 'food', pos: `a${id}`, by, createdAt: sdk.now(), wants: { [by]: 1 }, ...over });
const wish = (id: string, over: object = {}, by = B.id) => fake.db.set(COLL.wishes, id, { v: 1, title: `Wish ${id}`, pos: `a${id}`, by, createdAt: sdk.now(), ...over });
const idea = (id: string, over: object = {}) => fake.db.set('us-wishes.stash', id, { v: 1, title: `Secret ${id}`, by: A.id, status: 'idea', createdAt: sdk.now(), ...over }, { private: true });
const birthday = (day: string, who = B.id) => fake.db.set('us-common-kit.dates', 'bday', { kind: 'birthday', title: 'Sam turns one more', day, yearly: true, who, createdBy: A.id });
const lift = () => tap('Lift the lid');

beforeEach(() => {
  fake.reset();
  localStorage.clear();
  visibility = 'visible';
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  // The simulated DOM has no real animation or layout; still screens are what is tested here.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  URL.createObjectURL ??= () => 'blob:x';
  URL.revokeObjectURL ??= () => undefined;
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
});
afterEach(async () => {
  await close();
  vi.useRealTimers();
  expect(fake.refused).toEqual([]);
});

describe('Someday', () => {
  it('adds on top in one step, and offers the twin before adding it again', async () => {
    await open();
    expect(text()).toContain('Nothing up there yet.');
    await type('Add a dream', 'Paris, in winter');
    await tap('Add');
    await until(() => document.querySelectorAll('[data-row]').length === 1);
    expect(data(COLL.dreams)).toMatchObject([{ title: 'Paris, in winter', by: A.id, wants: { [A.id]: expect.any(Number) } }]);
    await type('Add a dream', ' paris, IN winter');
    await tap('Add');
    expect(text()).toContain('Already up there');
    expect(data(COLL.dreams)).toHaveLength(1);
    await tap('Add anyway');
    expect(data(COLL.dreams)).toHaveLength(2);
  });
  it('a spark is added only by its own button', async () => {
    await open();
    const first = [...document.querySelectorAll('[data-sparks] button')][0] as HTMLElement;
    expect(data(COLL.dreams)).toHaveLength(0);
    await act(async () => first.click());
    await settle();
    expect(data(COLL.dreams)).toHaveLength(1);
  });
  it('marks only my own side', async () => {
    await dream('1');
    await open('/dream/1');
    await tap('Me too');
    expect(data(COLL.dreams)[0].wants).toEqual({ [A.id]: expect.any(Number), [B.id]: 1 });
    await tap("I'm in ✓");
    expect(data(COLL.dreams)[0].wants).toEqual({ [B.id]: 1 });
  });
  it('asks whether I was there, and takes "not me" for an answer', async () => {
    await dream('1', { done: { day: '2026-12-24', marks: { [B.id]: sdk.now() }, sides: {} } });
    await open();
    expect(text()).toContain('Sam says you two did this: Dream 1');
    await tap('Not me');
    expect(document.querySelector('[data-asked]')).toBeNull();
    expect(data('core.ledger')).toHaveLength(0);
  });
  it('credits a dream done together once, however often it opens', async () => {
    await dream('1', { done: { day: '2026-12-24', marks: { [A.id]: sdk.now(), [B.id]: sdk.now() } } });
    await open();
    await until(() => data('core.mysettings').some((d) => d.key === 'us-wishes.credited'));
    const paid = JSON.stringify(data('core.wallet'));
    expect(paid).not.toBe('[]');
    await open('/dream/1');
    await settle(80);
    expect(JSON.stringify(data('core.wallet'))).toBe(paid);
  });
});

describe('We did it', () => {
  it('keeps every word when the photo breaks off, and saves without it', async () => {
    await dream('1');
    fake.uploads('fail');
    await open('/dream/1/done');
    await type('One line to remember it by', 'We got soaked');
    await pickPhoto();
    await tap('Put it in the stars');
    await until(() => text().includes("The photo didn't make it."));
    expect(data(COLL.dreams)[0].done).toBeUndefined();
    expect(field('One line to remember it by')?.value).toBe('We got soaked');
    await tap('Save without it');
    await until(() => document.querySelector('[data-celebration="one"]'));
    expect(data(COLL.dreams)[0]).toMatchObject({ done: { sides: { [A.id]: { line: 'We got soaked' } } } });
    await tap('Lovely');
    expect(window.location.pathname).toBe(`${ROOT}/dream/1`);
  });
  it('says why there is no photo button offline, and works without one', async () => {
    await dream('1');
    fake.online(false);
    await open('/dream/1/done');
    expect(text()).toContain('Photos need a connection. Save now and add it later.');
    await tap('Put it in the stars');
    await until(() => document.querySelector('[data-celebration]'));
  });
  it("starts on my partner's day", async () => {
    await dream('1', { done: { day: '2026-12-20', marks: { [B.id]: 5 } } });
    await open('/dream/1/done');
    expect(text()).toMatch(/20.*says Sam/);
    await tap('Put it in the stars');
    await until(() => document.querySelector('[data-celebration="pair"]'));
    expect(data(COLL.dreams)[0].done).toMatchObject({ day: '2026-12-20' });
  });
});

describe('Wishlists', () => {
  it('never has four hints on', async () => {
    for (const id of ['1', '2', '3']) await wish(id, { hintAt: 1 }, A.id);
    await wish('4', {}, A.id);
    await open('/lists/mine');
    await tap('Hint hint: Wish 4');
    expect(text()).toContain('Three hints at a time keeps them juicy. Swap one?');
    expect(data(COLL.wishes).filter((d) => d.hintAt !== undefined)).toHaveLength(3);
    await tap('Swap out Wish 2');
    expect(data(COLL.wishes).filter((d) => d.hintAt !== undefined).map((d) => d.title)).toEqual(['Wish 1', 'Wish 3', 'Wish 4']);
  });
  it('asks the same thing whether or not somebody is on it, and tells only the marker', async () => {
    const ask = async (): Promise<string> => {
      await open('/lists/mine');
      await tap('More for Wish 1');
      await tap('Got it myself');
      await until(() => document.querySelector('[role=dialog],[role=alertdialog]'));
      return document.querySelector('[role=dialog],[role=alertdialog]')?.textContent ?? '';
    };
    await wish('1');
    fake.hold(B);
    const before = await ask();
    await tap('Leave it on');
    fake.hold(A);
    await open('/lists/theirs');
    await tap("I'm on it");
    expect(text()).toContain("Your secret's safe");
    fake.hold(B);
    expect(await ask()).toBe(before);
    const from = fake.log.length;
    await tap('Yes, I have it');
    expect(fake.log.slice(from).every((l) => !HIDDEN.includes(l.op.coll))).toBe(true);
    expect(everything()).not.toMatch(/on it/i);
    fake.hold(A);
    await open('/stash');
    await lift();
    expect(text()).toContain('Sam has got this one already');
    await tap('Clear');
    expect(data('us-wishes.onit')).toHaveLength(0);
  });
});

describe('The lid', () => {
  it('has nothing in the document until it is lifted, on any stash address', async () => {
    await idea('1', { notes: 'hush' });
    for (const path of ['/stash', '/stash/1', '/stash/1/give', '/stash/removed']) {
      await open(path);
      await until(() => document.querySelector('[data-lid="closed"]'));
      expect(everything()).not.toMatch(/Secret 1|hush/);
    }
    await open('/stash');
    await lift();
    expect(text()).toContain('Secret 1');
    await tap('Someday');
    await tap('Stash');
    expect(everything()).not.toContain('Secret 1');
  });
  it('falls when the page is hidden, takes the focus and keeps a half-typed idea', async () => {
    await open('/stash/new');
    await lift();
    await type('Idea', 'Half a thou');
    await see('hidden');
    expect(document.querySelector('[data-lid="closed"]')).not.toBeNull();
    expect(everything()).not.toContain('Half a thou');
    expect(text()).toContain('Stash covered');
    expect(nameOf(document.activeElement!)).toBe('Lift the lid');
    await see('visible');
    await lift();
    await until(() => field('Idea')?.value === 'Half a thou');
  });
  it('falls after two quiet minutes', async () => {
    await idea('1');
    await open('/stash');
    vi.useFakeTimers();
    await act(async () => button('Lift the lid')?.click());
    await act(async () => void vi.advanceTimersByTime(LID_IDLE_MS - 1000));
    act(() => void document.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    await act(async () => void vi.advanceTimersByTime(LID_IDLE_MS - 1000));
    expect(text()).toContain('Secret 1');
    await act(async () => void vi.advanceTimersByTime(1500));
    expect(everything()).not.toContain('Secret 1');
  });
  it('can be left off', async () => {
    await idea('1');
    await open();
    await tap('More');
    await tap('Settings');
    await tap(/^Cover my stash/);
    await open('/stash');
    await until(() => text().includes('Secret 1'));
  });
});

describe('Stash', () => {
  it('shows a birthday 45 days away and not 46, and never mine', async () => {
    const at = (days: number): string => new Date(Date.UTC(2025, 11, 25 + days)).toISOString().slice(0, 10);
    for (const [day, who, shown] of [[at(45), B.id, true], [at(46), B.id, false], [at(10), A.id, false]] as const) {
      await birthday(day, who);
      await open('/stash');
      await lift();
      expect(document.querySelector('[data-coming-up]') !== null, `${day} ${who}`).toBe(shown);
    }
  });
  it('saves field by field, refuses a riddle of an amount and leaves no trace', async () => {
    await idea('1');
    await open('/stash/1');
    await lift();
    const shared = (): string => JSON.stringify(fake.all('').filter((d) => !d.private));
    const before = shared();
    await type('Budget', '5k');
    await act(async () => field('Budget')?.blur());
    await until(() => text().includes("Couldn't read that amount"));
    expect(data('us-wishes.stash')[0].budget).toBeUndefined();
    await type('Budget', '12.50');
    await act(async () => field('Budget')?.blur());
    await until(() => data('us-wishes.stash')[0].budget);
    expect(data('us-wishes.stash')[0].budget).toMatchObject({ minor: 1250 });
    await tap('Wrapped');
    expect(data('us-wishes.stash')[0].status).toBe('wrapped');
    await tap('More');
    await tap('Remove');
    await until(() => button('Undo'));
    expect(everything()).not.toContain('Secret 1');
    await tap('Undo');
    await until(() => data('us-wishes.stash')[0].deletedAt === undefined);
    await tap(/^Secret 1/);
    await tap('Given');
    await until(() => text().includes('You gave it.'));
    expect(shared()).toBe(before);
  });
  it('tells the story once, and only what was shown', async () => {
    await idea('1', { notes: 'hush', budget: { minor: 999, cur: 'USD' }, thought: 'You were cold' });
    await open('/stash/1/give');
    await lift();
    await tap('Next');
    await tap('Show Sam the story');
    expect(data(COLL.gifts)).toHaveLength(0);
    await until(() => button('Yes, show them'));
    await act(async () => {
      button('Yes, show them')?.click();
      button('Yes, show them')?.click();
    });
    await until(() => document.querySelector('[data-gift]'));
    expect(data(COLL.gifts)).toEqual([{ v: 1, by: A.id, day: '2026-12-25', title: 'Secret 1', thought: 'You were cold', shownAt: expect.any(Number) }]);
    expect(inbox(B.id)).toHaveLength(1);
    fake.hold(B);
    await open('/gift/1');
    expect(text()).not.toContain('You were cold');
    await tap('Unwrap the story');
    expect(text()).toContain('You were cold');
  });
});

describe('On my own', () => {
  it('everything but their list works, and a partner who joins gets no backlog', async () => {
    fake.reset({ solo: true });
    await open();
    await type('Add a dream', 'Something old');
    await tap('Add');
    await open('/lists/theirs');
    expect(text()).toContain('Their list goes here');
    await open('/lists/mine');
    await type('Add a wish', 'A hat');
    await tap('Add');
    await tap('Hint hint: A hat');
    await idea('1');
    await open('/stash/1/give');
    await lift();
    await tap('Next');
    expect(text()).toContain('Saved. When your partner joins, you can show them the story.');
    expect(data('us-wishes.stash')[0].status).toBe('given');
    fake.pass(DAY_MS);
    fake.join();
    await open();
    await settle(80);
    expect(inbox(B.id)).toHaveLength(0);
    fake.pass(1000);
    await type('Add a dream', 'Something new');
    await tap('Add');
    await see('hidden');
    await until(() => inbox(B.id).length > 0);
    expect(inbox(B.id)).toMatchObject([{ title: 'Robin put a new dream up', body: 'Something new' }]);
  });
});

describe('Digests', () => {
  it('five dreams are one notification', async () => {
    await open();
    for (const t of ['a', 'b', 'c', 'd', 'e']) {
      await type('Add a dream', t);
      await tap('Add');
      fake.pass(10);
    }
    expect(inbox(B.id)).toHaveLength(0);
    await see('hidden');
    await until(() => inbox(B.id).length > 0);
    expect(inbox(B.id)).toMatchObject([{ title: 'Robin put 5 new dreams up' }]);
    await see('visible');
    await type('Add a dream', 'f');
    await tap('Add');
    await see('hidden');
    await settle(60);
    expect(inbox(B.id)).toMatchObject([{ title: 'Robin put 5 new dreams up' }]);
  });
});

describe('Elsewhere', () => {
  it('an address that leads nowhere is friendly', async () => {
    for (const path of ['/dream/x', '/gift/x', '/dream/x/done']) {
      await open(path);
      expect(text()).toContain('This one drifted off');
    }
    await open('/nowhere/at/all');
    await until(() => window.location.pathname === ROOT);
    await open('/lists');
    await until(() => window.location.pathname === `${ROOT}/lists/mine`);
  });
  it('the drawer for both of us never mentions the stash', async () => {
    await dream('1', { deletedAt: sdk.now(), deletedBy: B.id });
    await wish('2', { deletedAt: sdk.now(), deletedBy: B.id });
    await idea('3', { deletedAt: sdk.now() });
    await open('/removed');
    expect(text()).toContain('Dream 1');
    expect(text()).not.toMatch(/Wish 2|Secret 3|stash|chest/i);
    await tap('Restore Dream 1');
    expect(data(COLL.dreams)[0].deletedAt).toBeUndefined();
    await open('/stash/removed');
    await lift();
    await tap('Restore Secret 3');
    expect(data('us-wishes.stash')[0].deletedAt).toBeUndefined();
  });
  it('the home card asks, tells, suggests, and never shows the stash or a wish', async () => {
    await open('', 'Widget');
    expect(text()).toContain("What's one thing you'd love to do someday?");
    await idea('1');
    await wish('1', { hintAt: 1 });
    await dream('1', {}, A.id);
    const from = fake.log.length;
    await open('', 'Widget');
    expect(text()).toContain('What about: Dream 1?');
    await dream('2');
    await open('', 'Widget');
    expect(text()).toContain('New from Sam: Dream 2');
    expect(everything()).not.toMatch(/Secret|Wish 1/);
    expect(fake.log.slice(from).filter((l) => l.op.coll.startsWith('us-wishes.') && l.by === A.id && l.op.id !== '2')).toHaveLength(0);
  });
});
