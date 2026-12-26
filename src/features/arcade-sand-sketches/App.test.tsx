// @vitest-environment happy-dom
// The real screens, kits and services over an in-memory store: what is written, who may see it, and what is paid once.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, fake, sdk } from './testing/fake';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.setConfig({ testTimeout: 90_000 });

const ID = 'arcade-sand-sketches';
let root: Root | null = null;
const errors: unknown[] = [];
const settle = (ms = 30): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
const path = (): string => (window.location.pathname.replace(`/f/${ID}`, '') || '/') + window.location.search;
async function until(what: () => unknown, ms = 12_000): Promise<void> {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${path()} with: ${text().slice(0, 600)}`);
    await settle(20);
  }
}
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
  await settle(5);
}
async function open(sub = '/'): Promise<void> {
  await close();
  window.history.replaceState(null, '', `/f/${ID}${sub}`);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const buttons = (name: string | RegExp): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => buttons(name).length);
  await act(async () => buttons(name)[0]!.click());
  await settle();
}
async function write(label: string, value: string): Promise<void> {
  const field = [...document.querySelectorAll('label')].find((l) => l.textContent?.startsWith(label))!;
  const el = document.getElementById(field.htmlFor) as HTMLInputElement | HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
async function fill(leave = 0): Promise<void> {
  await until(() => window.__ss?.fill);
  await act(async () => window.__ss!.fill!({ leave }));
  await settle();
}
const solves = (): string[] => fake.all(`${ID}.solves`).map((r) => r.id).sort();
const shells = (who: typeof A): number => fake.all('core.ledger')
  .filter((r) => r.createdBy === who.id).reduce((n, r) => n + Number((r.data as { shells?: number }).shells ?? 0), 0);
const inbox = (word: string): number => fake.all('core.').filter((r) => JSON.stringify(r.data).includes(word)).length;
const LADDER = ['1111111111', '..........', '2222222222', '..........', '3333333333', '..........', '..........', '..........', '..........', '..........'];

beforeEach(() => {
  fake.reset();
  window.localStorage.clear();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // The simulated DOM has no layout and no animation engine.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 390 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 600 });
  errors.length = 0;
  // The store answers between two acts, as the real one does; React's note about that says nothing about the app.
  vi.spyOn(console, 'error').mockImplementation((...args) => { if (!String(args[0]).includes('not wrapped in act')) errors.push(args); });
});
afterEach(async () => {
  await close();
  vi.restoreAllMocks();
  expect(errors).toEqual([]);
});

describe('alone', () => {
  it('keeps unfinished sand private, brings it back, and settles a solve once', async () => {
    await open('/play/pebbles-01');
    await fill(2);
    const before = byId('ss-progress')!.textContent;
    expect(fake.all(`${ID}.work`)).toHaveLength(1); // the first change is safe at once, even if the page dies now
    await tap('Undo');
    await tap('Redo');
    await close(); // leaving saves the rest
    expect(fake.all(`${ID}.work`)).toHaveLength(1);
    expect(fake.all(`${ID}.work`)[0]!.private).toBe(true);
    await open('/play/pebbles-01');
    expect(byId('ss-progress')!.textContent).toBe(before);
    await fill();
    await until(() => byId('ss-title'));
    await until(() => shells(A) === 3);
    expect(solves()).toEqual([`pebbles-01.${A.id}`]);
    expect(fake.all(`${ID}.work`)).toHaveLength(0);
    await tap('Next sketch');
    expect(path()).toBe('/play/pebbles-02');

    fake.hold(B);
    await open('/pack');
    const tile = byId('ss-tile-pebbles-01')!;
    expect(tile.dataset.state).toBe('new');
    expect(nameOf(tile)).toContain('Robin has uncovered it');
    expect(text()).toContain('0 of 120');
  });

  it('rescues strokes whose last save never reached the database', async () => {
    await open('/play/kelp-02');
    await fill(9);
    const [saved] = fake.all(`${ID}.work`);
    const early = structuredClone(saved!.data);
    await fill(3);
    const full = byId('ss-progress')!.textContent;
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    const note = window.localStorage.getItem(`${ID}.stash`);
    expect(note).toBeTruthy();
    await close();
    await sdk.db.set(`${ID}.work`, saved!.id, early, { private: true }); // what the phone had before
    window.localStorage.setItem(`${ID}.stash`, note!);
    await open('/play/kelp-02');
    await until(() => byId('ss-progress'));
    expect(byId('ss-progress')!.textContent).toBe(full);
    expect(window.localStorage.getItem(`${ID}.stash`)).toBeNull();
  });

  it('undoes and redoes, and smooths over on request', async () => {
    await open('/play/kelp-02');
    await fill(5);
    const full = byId('ss-progress')!.textContent;
    await tap('Undo');
    expect(byId('ss-progress')!.textContent).not.toBe(full);
    await tap('Redo');
    expect(byId('ss-progress')!.textContent).toBe(full);
    await tap('Pause');
    await tap('Smooth it over');
    await until(() => buttons('Smooth it over').length === 2); // the question's own button is drawn last
    await act(async () => buttons('Smooth it over').at(-1)!.click());
    await until(() => byId('ss-progress')!.textContent!.startsWith('0 of'));
    expect(fake.all(`${ID}.work`)).toHaveLength(0);
  });
});

describe('one grid for two', () => {
  const BOARD = 's.p-shelf-04';
  it('is announced once, finished once, and pays each of us once', async () => {
    await open('/pack');
    await act(async () => byId('ss-tile-shelf-04')!.click());
    await tap('Sketch it together');
    expect(path()).toBe(`/board/${BOARD}`);
    expect(inbox('Robin started a sketch for two')).toBe(1);
    await fill(8);
    fake.hold(B);
    await open();
    expect(byId('ss-main')!.textContent).toBe('Back to our sketch');
    await open(`/board/${BOARD}`);
    expect(inbox('Robin started a sketch for two')).toBe(0);
    await fill();
    await until(() => byId('ss-title'));
    await until(() => fake.row(`${ID}.boards`, BOARD)?.status === 'done');
    const board = fake.row(`${ID}.boards`, BOARD)!;
    expect(board.cells).toEqual({});
    expect(String(board.by).length).toBeGreaterThan(10);
    expect(solves()).toEqual(['shelf-04.us']);
    await until(() => shells(B) === 8); // the first of the day, and the shared win
    expect(shells(A)).toBe(0);
    fake.hold(A);
    await open();
    await until(() => shells(A) === 5);
    await open();
    await settle(100);
    expect(shells(A)).toBe(5);
    expect(fake.all('core.activity.').filter((r) => JSON.stringify(r.data).includes('finished the sketch'))).toHaveLength(1);
    await open('/gallery/p-shelf-04');
    expect(text()).toContain('Uncovered together');
    await tap(/paw prints/);
  });

  it('uncovers offline at once and does the bookkeeping later', async () => {
    await open('/pack');
    await act(async () => byId('ss-tile-shelf-04')!.click());
    await tap('Sketch it together');
    await act(async () => fake.online(false));
    await fill();
    await until(() => byId('ss-title'));
    expect(fake.row(`${ID}.boards`, BOARD)!.status).toBe('open');
    await open(); // closed before the connection came back
    await act(async () => fake.online(true));
    await until(() => fake.row(`${ID}.boards`, BOARD)!.status === 'done');
    await until(() => solves().length === 1);
  });

  it('shows only my own side of Half the Clues, and pings only when my partner is there', async () => {
    await open('/pack');
    await act(async () => byId('ss-tile-shelf-04')!.click());
    await tap('Half the Clues');
    await tap('Start it');
    expect(byId('ss-split')!.textContent).toContain('You hold the rows');
    expect(buttons(/^Row 1, clue/)).toHaveLength(1);
    expect(buttons(/^Column A, clue/)).toHaveLength(0);
    await tap(/^Row 1, clue/);
    expect(buttons(/Look here/)[0]!.disabled).toBe(true);
    await act(async () => fake.partnerIs({ ssBoard: 'h.p-shelf-04' }));
    await tap(/Look here/);
    expect(byId('ss-ping')).not.toBeNull();
    expect(fake.sent).toHaveBeenCalledWith(`${ID}.live`, expect.objectContaining({ t: 'ping', ax: 'r', i: 0, e: 0 }));
    fake.hold(B);
    await open('/board/h.p-shelf-04');
    expect(byId('ss-split')!.textContent).toContain('You hold the columns');
    expect(buttons(/^Column A, clue/)).toHaveLength(1);
    await act(async () => fake.hear(`${ID}.live`, { t: 'ping', b: 'h.p-shelf-04', ax: 'c', i: 2, e: 4 }));
    expect(byId('ss-ping')!.getAttribute('aria-label')).toContain('Nice');
  });

  it('says so when a sketch was smoothed over', async () => {
    await open('/pack');
    await act(async () => byId('ss-tile-shelf-04')!.click());
    await tap('Sketch it together');
    await act(async () => { await sdk.db.del(`${ID}.boards`, BOARD); });
    expect(text()).toContain('smoothed over');
  });
});

describe('a gift', () => {
  async function send(): Promise<string> {
    await open('/draw');
    await act(async () => window.__ss!.draw!(LADDER));
    await until(() => byId('ss-fair')!.dataset.kind === 'fair');
    await tap('Wrap it');
    expect(fake.all(`${ID}.drafts`)[0]!.private).toBe(true);
    await write('Title', 'Three tides');
    await write('Note', 'For the shelf');
    await tap('Send to Sam');
    await until(() => path() === '/');
    return fake.all(`${ID}.gifts`)[0]!.id;
  }
  it('gives nothing away, then everything', async () => {
    const id = await send();
    expect(fake.all(`${ID}.drafts`)).toHaveLength(0);
    expect(JSON.stringify(fake.all('').map((r) => r.data))).not.toMatch(/Three tides|For the shelf/);
    fake.hold(B);
    await open();
    expect(byId('ss-main')!.textContent).toBe('Unwrap Robin\'s sketch');
    await tap('Unwrap Robin\'s sketch');
    await tap('Unwrap');
    await until(() => byId('ss-grid'));
    await fill();
    await until(() => byId('ss-title')?.textContent === 'Three tides');
    expect(byId('ss-note')!.textContent).toContain('For the shelf');
    await until(() => fake.row(`${ID}.gifts`, id)!.status === 'solved');
    await until(() => shells(B) === 8);
    await write('Say something back', 'Mine now');
    await tap('Send');
    expect(inbox('Mine now')).toBeGreaterThan(0);
    fake.hold(A);
    await open(`/gallery/g-${id}`);
    expect(text()).toContain('Mine now');
    await until(() => shells(A) === 5);
    expect(fake.all('core.activity.').filter((r) => JSON.stringify(r.data).includes('sand sketch'))).toHaveLength(1);
  });

  it('can be taken back while it is wrapped, and the other phone hears about it', async () => {
    const id = await send();
    fake.hold(B);
    await open(`/gift/${id}`);
    await tap('Unwrap');
    await until(() => byId('ss-grid'));
    fake.hold(A);
    await open(`/gift/${id}`);
    await tap('Take back');
    await tap('Take it back');
    await until(() => fake.all(`${ID}.gifts`).length === 0);
    fake.hold(B);
    await open(`/gift/${id}`);
    expect(text()).toContain('took this one back');
    expect(fake.all(`${ID}.work`)).toHaveLength(0);
  });

  it('is finished later when it was solved offline', async () => {
    const id = await send();
    fake.hold(B);
    await open(`/gift/${id}`);
    await tap('Unwrap');
    await act(async () => fake.online(false));
    await fill();
    await until(() => byId('ss-title')?.textContent === 'Three tides');
    await open();
    expect(fake.row(`${ID}.gifts`, id)!.status).toBe('wrapped');
    await act(async () => fake.online(true));
    await until(() => fake.row(`${ID}.gifts`, id)!.status === 'solved');
    await until(() => fake.all(`${ID}.work`).length === 0);
  });

  it('offers a fix for a drawing that needs a guess', async () => {
    await open('/draw');
    await act(async () => window.__ss!.draw!(['..........', '..1.......', '..........', '.......1..', '..........', '...6666...', '..666666..', '..666666..', '...6666...', '..........']));
    await until(() => byId('ss-fair')!.dataset.kind === 'stuck');
    await tap('See fixes');
    await until(() => document.querySelector('[data-testid^="ss-fix-"]'), 30_000);
    await act(async () => document.querySelector<HTMLElement>('[data-testid^="ss-fix-"]')!.click());
    await until(() => byId('ss-fair')!.dataset.kind === 'fair');
  });
});

describe('Tide Pattern', () => {
  it('stays covered while the clock stands still, and submits one run', async () => {
    await open('/pattern');
    await until(() => byId('ss-cover'));
    expect(byId('ss-table')!.closest('[aria-hidden="true"]')).not.toBeNull();
    await act(async () => byId('ss-cover')!.click());
    expect(byId('ss-cover')).toBeNull();
    await fill(6);
    await tap('Pause');
    expect(byId('ss-cover')!.textContent).toContain('so far');
    await close();
    await open('/pattern');
    expect(byId('ss-cover')!.textContent).toContain('so far');
    await act(async () => byId('ss-cover')!.click());
    await fill();
    await until(() => byId('ak-results'));
    await until(() => shells(A) >= 3);
    expect(fake.all(`${ID}.work`)).toHaveLength(0);
    expect(byId('ak-challenge')).toBeNull();
    await settle(900);
    await act(async () => byId('ss-seal')!.click());
    await until(() => byId('ss-sealed'));
    const sent = fake.all('arcade-kit.challenges');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.data).toMatchObject({ gameId: ID, style: 'blind', status: 'open' });
    await act(async () => byId('ak-retry')!.click());
    await until(() => byId('ss-cover'));
    expect(byId('ss-cover')!.textContent).not.toContain('so far');
  });
});

describe('every door', () => {
  const ROUTES = ['/', '/pack', '/pack?page=night', '/play/nope', '/together', '/board/nope', '/draw', '/draw/wrap', '/gift/nope', '/pattern', '/pattern?challenge=nope', '/gallery', '/gallery/nope', '/?mode=split', '/?mode=gift'];
  for (const solo of [false, true]) {
    it(solo ? 'opens before pairing' : 'opens on an empty shore', async () => {
      fake.reset({ solo });
      for (const route of ROUTES) {
        await open(route);
        expect(text().length, route).toBeGreaterThan(route.startsWith('/pattern?') ? -1 : 10);
      }
    });
  }
  it('opens them all offline', async () => {
    await act(async () => fake.online(false));
    for (const route of ROUTES) await open(route);
  });
});
