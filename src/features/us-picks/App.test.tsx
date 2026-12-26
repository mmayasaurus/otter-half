// @vitest-environment happy-dom
// The real screens, kits and services over an in-memory store: every way to decide, from both sides.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, fake } from './testing/fake';
import type { PickDoc } from './types';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, title: id, category: 'together', status: 'ready', icon: '⚖️' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 60_000 });

const HOME = '/f/us-picks';
let root: Root | null = null;
const settle = (ms = 25): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
async function until(what: () => unknown, ms = 9_000): Promise<void> {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${window.location.pathname} with: ${text().slice(0, 900)}`);
    await settle();
  }
}
const see = (words: string): Promise<void> => until(() => text().includes(words));
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  await settle(5);
  root = null;
  document.body.innerHTML = '';
}
async function open(sub = '', as = A): Promise<void> {
  await close();
  fake.hold(as);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
function nameOf(el: Element): string {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden=true]').forEach((icon) => icon.remove());
  return (el.getAttribute('aria-label') ?? copy.textContent ?? '').trim();
}
const buttons = (name: string | RegExp): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>('button, [role=radio], [role=menuitem], [role=switch]')].filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp, nth = 0): Promise<void> {
  const ready = (): boolean => buttons(name)[nth]?.disabled === false;
  await until(ready).catch((e: Error) => { throw new Error(`${name}: ${e.message}`); });
  await act(async () => buttons(name)[nth]!.click());
  await settle();
}
async function write(label: string, value: string): Promise<void> {
  const find = (): HTMLInputElement | undefined => [...document.querySelectorAll('label')].filter((l) => l.textContent?.includes(label)).map((l) => (l.control ?? document.getElementById(l.htmlFor)) as HTMLInputElement)[0];
  await until(find);
  const el = find()!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
const picks = (): (PickDoc & { id: string })[] => fake.all('us-picks.picks').map((r) => ({ ...(r.data as unknown as PickDoc), id: r.id }));
const pick = (id: string): PickDoc => picks().find((p) => p.id === id)!;
const winnerOf = (id: string): string | undefined => pick(id).options[pick(id).result?.winner ?? '']?.title;
const here = (): string => window.location.pathname.split('/pick/')[1]!;

async function ask(options: string, way: RegExp, more?: () => Promise<void>): Promise<string> {
  await open('/new');
  await write('What are we deciding?', 'Which one?');
  await write('Add an option', options);
  await tap('Add');
  await tap(way);
  await more?.();
  await tap(/^(Start|Send the question|Ask the tide)$/);
  await until(() => window.location.pathname.includes('/pick/'));
  return here();
}
const top = (): string | undefined => document.querySelector('[data-swipe-card="top"] h2')?.textContent ?? undefined;
async function swipe(n: number, vote: (title: string) => 'yes' | 'no' | 'later'): Promise<void> {
  for (let i = 0; i < n; i += 1) {
    await until(top);
    const title = top()!;
    await act(async () => document.querySelector<HTMLButtonElement>(`[data-vote="${vote(title)}"]`)?.click());
    await until(() => top() !== title);
    await settle(450); // the pile ignores a second press that comes too fast to be meant
  }
}
const only = (...yes: string[]) => (t: string): 'yes' | 'no' => (yes.includes(t) ? 'yes' : 'no');

beforeEach(() => {
  fake.reset();
  window.localStorage.clear();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined }); // no animation engine here
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ now: Date.now() })));
});
afterEach(async () => {
  await close();
  vi.unstubAllGlobals();
});

describe('swipe', () => {
  it('counts a half that was left at once, keeps it secret, and reveals one match to both', async () => {
    const id = await ask('Tacos, Soup, Toast', /^Swipe/);
    await swipe(3, only('Soup'));
    await see("That's your half.");
    expect(pick(id).halves).toBeUndefined();
    await open(`/pick/${id}`, B); // A left inside the four seconds
    expect(Object.keys(pick(id).halves?.swipe ?? {})).toEqual([A.id]);
    const cache = JSON.stringify(fake.cached('us-picks.votes').filter((r) => r.createdBy === A.id));
    expect(cache).not.toMatch(/o01|o03/);
    await swipe(3, only('Soup'));
    await see('You both said yes: Soup');
    await open(`/pick/${id}`, B);
    await until(() => pick(id).status === 'decided');
    expect(pick(id).result).toMatchObject({ via: 'match' });
    expect(winnerOf(id)).toBe('Soup');
    await see('You both said yes.');
    await open(`/pick/${id}`, A);
    await until(() => document.querySelector('[data-testid="winner"]'));
    await until(() => text().includes('Tell the chat') || text().includes('Ask again, out loud'));
    await open(`/pick/${id}`, A);
    expect(document.querySelector('[data-testid="winner"]')?.textContent).toBe('Soup'); // no second show
  });

  it('settles a match in mid-pile', async () => {
    const id = await ask('Tacos, Soup, Toast', /^Swipe/);
    let first = '';
    await swipe(1, (t) => ((first = t), 'yes'));
    await open(`/pick/${id}`, B);
    await swipe(3, only(first));
    await tap("That'll do");
    expect(winnerOf(id)).toBe(first);
  });

  it('finds what one said Maybe and the other Yes to, and never says who', async () => {
    const id = await ask('Tacos, Soup, Toast', /^Swipe/);
    await swipe(3, (t) => (t === 'Toast' ? 'later' : 'no'));
    await open(`/pick/${id}`, B);
    await swipe(3, only('Toast'));
    expect(text()).not.toContain('both');
    await open(`/pick/${id}`, B);
    await see("No matching yeses, but you're both open to this one.");
    expect(text()).not.toMatch(/maybe/i);
    await tap('Go with Toast');
    expect(pick(id).result).toMatchObject({ via: 'near' });
  });

  it('crosses two orders in secret; a dead heat goes to the tide', async () => {
    const id = await ask('Tacos, Soup, Toast', /^Swipe/);
    await swipe(3, only('Tacos', 'Soup'));
    await open(`/pick/${id}`, B);
    await swipe(3, only('Tacos', 'Soup'));
    await open(`/pick/${id}`, B);
    await see('Down to 2');
    await tap('Soup');
    await tap('Seal my order');
    await see("Your order's in");
    await open(`/pick/${id}`, A);
    await see('Down to 2');
    expect(text()).not.toMatch(/First|Sam put/);
    await tap('Tacos');
    await tap('Seal my order');
    await see('A dead heat, so the tide chose.');
    expect(pick(id).result).toMatchObject({ via: 'overlap-tide' });
  });

  it('offers a way on when nothing crossed, and one person can go ahead alone', async () => {
    const id = await ask('Tacos, Soup, Toast', /^Swipe/);
    await swipe(3, () => 'no');
    await open(`/pick/${id}`, A);
    await tap('Go ahead with one of mine');
    await see('Any of them, then.');
    await close();
    await open(`/pick/${id}`, B);
    await swipe(3, () => 'yes');
    await open(`/pick/${id}`, B);
    await see('Try other options');
    await tap('Let the tide pick');
    await see('Nothing crossed, so the tide stepped in.');
  });
});

describe('strike-out', () => {
  it('goes round: three listed, one struck, the lister chooses', async () => {
    const id = await ask('Sweep, Mop, Dust', /^Strike-out/);
    await see('Let the tide strike');
    await open(`/pick/${id}`, B);
    await tap('Strike Mop');
    await tap('Strike Dust'); // one is all it takes
    expect(document.querySelectorAll('[data-cut]')).toHaveLength(1);
    await act(async () => fake.online(false));
    await tap('Send one out to sea');
    await see('Kept here for when');
    expect(pick(id).stage).toBe('strike');
    await open(`/pick/${id}`, B);
    expect(document.querySelectorAll('[data-cut]')).toHaveLength(1);
    await act(async () => fake.online(true));
    await tap('Send one out to sea');
    await see('has the last word');
    await open(`/pick/${id}`, A);
    await see('Yours to choose');
    await tap(/Dust/);
    await tap("That's the one");
    await see('You had the last word.');
    expect(winnerOf(id)).toBe('Dust');
  });
  it('never needs the other one to finish', async () => {
    const id = await ask('Sweep, Mop, Dust', /^Strike-out/);
    await tap('Let the tide strike');
    await see('Yours to choose');
    await close();
    await open(`/pick/${id}`, B);
    await tap('Let the tide choose');
    await see('The tide had the last word.');
  });
});

describe('the tide', () => {
  it('says what it said before, and writes down that it was asked again', async () => {
    const first = await ask('Me, You', /^Tide/);
    await tap('Flip it');
    await see('The coin has spoken.');
    const second = await ask('You, Me', /^Tide/);
    await tap('Flip it');
    await see('The tide already answered this today');
    await tap('Ask anyway');
    await see('Asked again.');
    expect(pick(second)).toMatchObject({ redoOf: first, status: 'decided' });
    expect(pick(first).redoneBy).toBe(second);
  });
  it('spins out of range, and tells the one who was out', async () => {
    const id = await ask('North, South, East', /^Tide/, () => tap('Wheel'));
    await act(async () => fake.online(false));
    await tap('Spin it');
    expect(pick(id).status).toBe('decided');
    await act(async () => fake.online(true));
    await open(`/pick/${id}`, B);
    await see('The tide rolled while you were out');
    expect(document.querySelector('[data-testid="winner"]')).toBeNull();
    await tap('Just tell me');
    await see('The wheel has spoken.');
  });
  it('hides what is under a clam until one is tapped', async () => {
    const id = await ask('Ana, Bo, Cy', /^Tide/, () => tap('Clams'));
    await tap('Shuffle');
    await see('Tap a clam');
    expect(buttons(/clam$/).map(nameOf).sort()).toEqual(['First clam', 'Second clam', 'Third clam']);
    expect(document.querySelector('.up-clams')?.textContent).not.toMatch(/Ana|Bo|Cy/);
    await tap('Second clam');
    await see('Your clam knew.');
    expect(pick(id).tide?.slot).toBe(1);
  });
});

describe('alone on the raft', () => {
  it('has the tide, and nobody is told', async () => {
    fake.reset({ solo: true });
    await open('/new/deck/food');
    await see('8 in');
    expect(buttons(/^Swipe/)).toHaveLength(0);
    await tap('Ask the tide');
    await tap('Spin it');
    await see('The wheel has spoken.');
    expect(fake.all('core.inbox')).toHaveLength(0);
  });
});

describe('the unsent form', () => {
  const question = (): string => document.querySelector('input')?.value ?? '';
  it('takes twenty options from another feature, and ends when I leave', async () => {
    await open();
    const { handoff } = await import('@/kits/us-common-kit');
    await act(async () => handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'Which name?', options: Array.from({ length: 20 }, (_, i) => `Name ${i}`) } }));
    await until(() => question() === 'Which name?');
    await see('16 in');
    await act(async () => { // back, the way the phone's own button does it
      window.history.pushState(null, '', HOME);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await until(() => !fake.all('us-common-kit.handoffs').length && !fake.all('us-picks.slips').some((r) => r.id.startsWith('draft.')));
    await open('/new');
    expect(question()).toBe('');
  });
});

describe('usuals, decks, the log', () => {
  it('keeps a usual, starts it in two taps and remembers the last answer', async () => {
    await open('/sets/new');
    await write('Name', 'Fridays');
    await write('Add an option', 'Boat film, Train film, Dog film');
    await tap('Add');
    await tap('Create');
    await open();
    await tap(/Fridays/);
    await see('3 in');
    await tap(/^Strike-out/);
    await tap('Send the question');
    await tap('Let the tide strike');
    await tap(/film/);
    await tap("That's the one");
    await see('You had the last word.');
    await open();
    await see('Last time: ');
    await open('/log');
    await see('Fridays?');
  });
  it('never deals a hidden card again', async () => {
    await open('/decks/takeaway', B);
    await tap(/^Hide /);
    const hidden = nameOf(buttons(/^Offer /)[0]!).replace(/^Offer | again$/g, '');
    await open('/new/deck/takeaway', A);
    await see('8 in');
    for (let i = 0; i < 4; i += 1) {
      expect(buttons(hidden)).toHaveLength(0);
      await tap('Shuffle');
    }
  });
  it('pays three times a day, and once for each of us', async () => {
    for (let i = 0; i < 4; i += 1) {
      await ask(`Left ${i}, Right ${i}`, /^Tide/);
      await tap('Flip it');
      await see('The coin has spoken.');
    }
    await until(() => fake.all('us-picks.slips').filter((r) => (r.data as { creditDay?: string }).creditDay).length === 4);
    expect(fake.all('us-picks.slips').filter((r) => (r.data as { paid?: boolean }).paid)).toHaveLength(3);
    expect(JSON.stringify(fake.all('core.inbox').map((r) => r.data))).not.toMatch(/Left \d.*wins|Right \d.*wins/);
    expect(fake.all('core.inbox')).toHaveLength(1);
  });
  it('says so when a pick is not there', async () => {
    await open('/pick/nobody');
    await see('This one drifted off.');
  });
});
