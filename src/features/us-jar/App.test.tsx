// @vitest-environment happy-dom
// The real screens, kit and services over an in-memory store: who sees what, what is written, what is paid.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIP_MS, TUMBLE_S, tumbleDelay } from './JarVessel';
import { capacityOf, paneFor } from './mosaic';
import { A, B, fake, NOON, sdk } from './testing/fake';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, category: 'together', status: 'ready', icon: '🫙' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 90_000 });

const HOME = '/f/us-jar';
const DAY = 86_400_000;
let root: Root | null = null;
const settle = (ms = 30): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname;
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 12_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${path()} with: ${text().slice(0, 700)}`);
    await settle(20);
  }
}
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  await settle(5);
  root = null;
  document.body.innerHTML = '';
}
async function open(sub = ''): Promise<void> {
  await close();
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const buttons = (name: string | RegExp): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('button, [role=radio], [role=button]')].filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => buttons(name).length);
  await act(async () => buttons(name)[0].click());
  await settle();
}
async function write(value: string, nth = 0): Promise<void> {
  await until(() => document.querySelectorAll('textarea').length > nth);
  const el = document.querySelectorAll('textarea')[nth];
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
/** The kit and the services share this test's module graph, so a gift given here is the real one. */
async function give(from: typeof A, words: string, more: { holdForJarDay?: boolean; current?: 'carried' } = {}): Promise<string> {
  const { giveThanks } = await import('@/kits/us-common-kit');
  if (!root) await open(); // the kit learns who is who from a mounted screen
  fake.hold(from);
  fake.pass(1000);
  return giveThanks({ kind: 'note', to: from === A ? B.id : A.id, text: words, ...more });
}
async function jarDay(weekday: number): Promise<void> {
  await sdk.db.merge('us-common-kit.profile', 'main', { jarDay: weekday });
}
const purse = () => fake.all('core.ledger').map((r) => r.data as { feature: string; reason: string; shells?: number; pearls?: number });

beforeEach(() => {
  fake.reset();
  window.localStorage.clear();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // The simulated DOM has no animation engine; motion then settles at once.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  vi.stubGlobal('IntersectionObserver', class { constructor(private run: (e: { isIntersecting: boolean }[]) => void) {} observe(): void { this.run([{ isIntersecting: true }]); } disconnect(): void {} });
});
afterEach(async () => {
  await close();
  vi.unstubAllGlobals();
});

describe('what a held note gives away', () => {
  it('is only that something is there', async () => {
    await jarDay(1);
    await give(A, 'You sang in the car park', { holdForJarDay: true, current: 'carried' });
    fake.hold(B);
    await open();
    await until(() => text().includes("Something's tucked in for jar day."));
    expect(document.body.innerHTML).not.toMatch(/car park|carried/i);
    expect(document.querySelector('[data-tray]')).toBeNull();
    fake.hold(A);
    await open();
    await tap(/^Yours in the jar/);
    await until(() => text().includes('You sang in the car park'));
  });
});

describe('a read-now note', () => {
  it('waits without words, turns over once, and can be kept by its receiver only', async () => {
    const id = await give(A, 'Thanks for the tea', { current: 'carried' });
    fake.hold(B);
    await open();
    await until(() => document.querySelector('[data-tray] button'));
    expect(document.body.innerHTML).not.toMatch(/for the tea|carried/i);
    await act(async () => document.querySelector<HTMLElement>('[data-tray] button')?.click());
    await tap('Turn it over');
    await until(() => text().includes('Thanks for the tea') && text().includes('Carried'));
    await tap('Keep this one');
    expect(fake.all('us-jar.kept').map((r) => r.id)).toEqual([id]);
    expect(fake.all('us-common-kit.keepsakes').filter((r) => JSON.stringify(r.data).includes('"letter"'))).toHaveLength(1);
    await tap('Kept');
    expect(fake.all('us-jar.kept')).toHaveLength(0);
    fake.hold(A);
    await open(`/note/${id}`);
    await until(() => text().includes('Thanks for the tea'));
    expect(buttons(/^(Kept|Keep this one)$/)).toHaveLength(0);
  });
});

describe('writing', () => {
  it('needs one word somewhere, takes any part, and keeps a draft for next time', async () => {
    await open('/new');
    const send = (): HTMLButtonElement => buttons('Drop it in')[0] as HTMLButtonElement;
    await until(() => buttons('Drop it in').length);
    expect(send().disabled).toBe(true);
    await write('   ');
    expect(send().disabled).toBe(true);
    await write('Half a thought');
    await open('/new');
    await until(() => document.querySelector('textarea')?.value === 'Half a thought');
    expect(text()).toContain('Picked up where you left off.');
    await write('');
    await tap('Three small parts');
    await write('I slept', 1);
    window.history.pushState(null, '', `${HOME}/new`);
    await tap('Drop it in');
    await until(() => fake.all('us-common-kit.thanks').length === 1);
    await settle(600);
    const [note] = fake.all('us-common-kit.thanks');
    expect(JSON.stringify(note.data)).toContain('I slept');
    await open('/new');
    await until(() => buttons('Drop it in').length);
    expect([...document.querySelectorAll('textarea')].every((t) => t.value === '')).toBe(true);
  });
});

describe('a handoff from "Say more"', () => {
  const HANDOFFS = 'us-common-kit.handoffs';
  const leave = (): Promise<unknown> => sdk.db.set(HANDOFFS, 'h1', {
    to: 'us-jar', action: 'new-thanks', at: NOON, expiresAt: NOON + 600_000,
    draft: { to: B.id, current: 'steadied', about: { module: 'us-chores', kind: 'chore', id: 'shelf', title: 'Sam fixed the shelf', icon: '🧽' } },
  }, { private: true });
  const preview = (): string | null | undefined => document.querySelector('[data-preview]')?.getAttribute('data-preview');

  it('prefills the subject and the current', async () => {
    await leave();
    await open('/new');
    await until(() => text().includes('fixed the shelf'));
    expect(preview()).toBe('steadied');
  });
  it('is dropped when it turns out to be a stale copy of one already used', async () => {
    await leave();
    await open('/new');
    await until(() => text().includes('fixed the shelf'));
    await act(async () => sdk.db.del(HANDOFFS, 'h1'));
    await settle();
    expect(text()).not.toContain('fixed the shelf');
    expect(preview()).toBe('plain');
  });
  it('keeps its subject when it only runs out while I am still writing', async () => {
    await leave();
    await open('/new');
    await until(() => text().includes('fixed the shelf'));
    await act(async () => fake.pass(120_000));
    await act(async () => sdk.db.del(HANDOFFS, 'h1'));
    await settle();
    expect(text()).toContain('fixed the shelf');
    expect(preview()).toBe('steadied');
  });
});

describe('jar day', () => {
  it('alone: one at a time, oldest first, two Shells, no Pearl, nothing in the feed', async () => {
    await jarDay(5);
    await give(A, 'First of two', { holdForJarDay: true });
    await give(A, 'Second of two', { holdForJarDay: true });
    fake.hold(B);
    await open();
    await tap('Tip out the jar');
    expect(path()).toBe(`${HOME}/pour/2026-12-25`);
    await tap('Tip it out');
    await until(() => buttons(/^Turn over a piece from/).length === 1);
    expect(text()).not.toMatch(/of two/);
    await tap(/^Turn over a piece from/);
    await until(() => document.querySelectorAll('[data-face="up"]').length === 1 && document.querySelectorAll('[data-face="down"] button').length === 1);
    await settle(400);
    expect(text()).toContain('First of two');
    expect(text()).not.toContain('Second of two');
    await tap(/^Turn over a piece from/);
    await until(() => text().includes('2 new pieces in the mosaic'));
    await settle(200);
    expect(purse().reduce((n, r) => n + (r.pearls ?? 0), 0)).toBe(0);
    expect(purse().reduce((n, r) => n + (r.shells ?? 0), 0)).toBe(2);
    expect(JSON.stringify(fake.all('core.activity').map((r) => r.data))).not.toContain('tipped out');
    // Reloading comes back to the same closing card.
    await open('/pour/2026-12-25');
    await until(() => text().includes('2 new pieces in the mosaic'));
    expect(purse().reduce((n, r) => n + (r.shells ?? 0), 0)).toBe(2);
  });

  it('together: follows the other phone, pays one Pearl however often it is opened', async () => {
    await jarDay(5);
    await give(A, 'For Sam', { holdForJarDay: true });
    await give(B, 'For Robin', { holdForJarDay: true });
    fake.hold(B);
    fake.partnerIs({ usJarPour: '2026-12-25' });
    await open();
    await until(() => text().includes('Robin is at the jar'));
    await tap('Join them');
    await until(() => text().includes("You're both here."));
    expect(fake.setPresence).toHaveBeenCalledWith({ usJarPour: '2026-12-25' });
    await act(async () => fake.hear('us-jar.pour', { t: 'tip', day: '2026-12-25' }));
    await until(() => text().includes('Robin tipped the jar'));
    await until(() => text().includes("Robin's to turn over"));
    expect(text()).not.toMatch(/For Sam|For Robin/);
    await tap(/^Turn over a piece from/);
    await until(() => text().includes('For Sam') && text().includes('Opened together'));
    await open('/pour/2026-12-25');
    await until(() => text().includes('Opened together'));
    await settle(200);
    expect(purse().filter((r) => (r.pearls ?? 0) > 0)).toHaveLength(1);
    const feed = JSON.stringify(fake.all('core.activity').map((r) => r.data));
    expect(feed.match(/tipped out the jar/g)).toHaveLength(1);
    expect(feed).not.toMatch(/For Sam|For Robin/);
  });

  it('with nothing in the jar pays nothing, even side by side', async () => {
    await jarDay(5);
    fake.partnerIs({ usJarPour: '2026-12-25' });
    await open('/pour/today');
    await until(() => path().endsWith('/pour/2026-12-25'));
    await tap('Tip it out together');
    await until(() => text().includes('See the mosaic'));
    await settle(200);
    expect(purse()).toHaveLength(0);
  });

  it('left over from an earlier jar day, the pour is still offered and its address still works', async () => {
    await jarDay(4);
    fake.pass(-2 * DAY);
    await give(A, 'From Thursday', { holdForJarDay: true });
    fake.pass(2 * DAY);
    fake.hold(B);
    await open('/pour/today');
    await until(() => /\/pour\/2026-12-2[45]$/.test(path()));
    await until(() => buttons('Tip it out').length);
  });
});

describe('a finished pane', () => {
  it('is kept, paid and announced once, whichever phone sees it first, and starts the next pane', async () => {
    const cells = capacityOf(paneFor(0));
    for (let i = 0; i < cells + 1; i++) {
      const note = { from: A.id, to: B.id, at: NOON - 2 * DAY + i, kind: 'note', text: `Number ${i}`, openedAt: NOON - DAY + i };
      await sdk.db.set('us-common-kit.thanks', `seed${String(i).padStart(3, '0')}`, note);
    }
    for (const who of [A, B, A]) {
      fake.hold(who);
      await open('/mosaic');
      await until(() => document.querySelectorAll('[data-pane]').length === 2);
      await settle(700); // the mosaic waits a moment before it decides what is new
    }
    expect([...document.querySelectorAll('[data-pane]')].map((el) => [el.getAttribute('data-pane'), el.querySelectorAll('[data-piece]').length])).toEqual([['1', 1], ['0', cells]]);
    expect(fake.all('us-common-kit.keepsakes').filter((r) => JSON.stringify(r.data).includes('Finished a mosaic pane: First Pebble'))).toHaveLength(1);
    const feed = JSON.stringify(fake.all('core.activity').map((r) => r.data));
    expect(feed.match(/finished a mosaic pane/g)).toHaveLength(1);
    expect(feed).not.toContain('Number');
    expect(purse().filter((r) => r.reason === 'Finished a mosaic pane')).toHaveLength(1);
  });
});

describe('addresses', () => {
  it('all land somewhere sensible', async () => {
    const waiting = await give(A, 'Still waiting');
    fake.hold(B);
    for (const [from, to] of [['/pour/2020-01-01', ''], ['/jar/main', ''], ['/pane/2', '/mosaic'], ['/note/unknown', '/mosaic'], [`/note/${waiting}`, '']]) {
      await open(from);
      await until(() => path().replace(/\/$/, '') === HOME + to);
      expect(text()).not.toContain('Still waiting');
    }
  });
});

describe('on my own', () => {
  it('shows every screen without a partner', async () => {
    fake.reset({ solo: true });
    for (const at of ['', '/new', '/mosaic', '/pour/today']) {
      await open(at);
      await until(() => text().length > 20);
    }
    await open('/new');
    expect(document.querySelector('textarea')).toBeNull();
  });
});

it('empties even a full jar before the tipping ends, top of the heap first', () => {
  for (const count of [1, 2, 12, 32]) {
    const ends = Array.from({ length: count }, (_, i) => (tumbleDelay(i, count) + TUMBLE_S) * 1000);
    expect(ends).toEqual([...ends].sort((a, b) => a - b));
    expect(ends[count - 1]).toBeLessThan(TIP_MS);
  }
});

it('runs on the clock the tests think it does', () => {
  expect(new Date(NOON).getUTCDay()).toBe(5);
});
