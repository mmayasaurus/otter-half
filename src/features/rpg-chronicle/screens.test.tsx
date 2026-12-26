// @vitest-environment happy-dom
// Every screen on the fixture book, with the states a two-phone scenario cannot reach quickly.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { go } from '@/core/nav';
import { lookOf } from './testing';
import { buildBook, FX } from './fixture';
import { bench } from './sources';

const h = vi.hoisted(() => {
  const docs = new Map<string, Map<string, unknown>>();
  const listeners = new Set<() => void>();
  let version = 0;
  const cache = new Map<string, { version: number; list: { id: string; data: unknown }[] }>();
  const changed = (): void => { version++; for (const l of [...listeners]) l(); };
  const coll = (c: string): Map<string, unknown> => docs.get(c) ?? docs.set(c, new Map()).get(c)!;
  const wrap = (id: string, data: unknown): { id: string; data: unknown } => ({ id, data });
  const list = (c: string): { id: string; data: unknown }[] => {
    const hit = cache.get(c);
    if (hit && hit.version === version) return hit.list;
    const fresh = [...coll(c)].map(([id, d]) => wrap(id, d));
    cache.set(c, { version, list: fresh });
    return fresh;
  };
  const set = (c: string, id: string, data: unknown): void => { coll(c).set(id, data); changed(); };
  return {
    docs, listeners, list, set, wrap, coll, changed, writes: [] as string[], me: 'm-a', hearth: 1, partner: true, doors: ['rpg-story', 'rpg-campfire'],
    get version() { return version; }, reset: () => { docs.clear(); cache.clear(); version++; },
  };
});

vi.mock('@/core/sdk', async (original) => {
  const real = await original<typeof import('@/core/sdk')>();
  const { useSyncExternalStore } = await import('react');
  const sub = (cb: () => void): (() => void) => { h.listeners.add(cb); return () => h.listeners.delete(cb); };
  const db = {
    get: (c: string, id: string) => h.list(c).find((d) => d.id === id), list: h.list, load: async () => undefined, refresh: async () => true, fetch: async (c: string) => h.list(c),
    subscribe: (_c: string, cb: () => void) => sub(cb), isLoading: () => false,
    set: async (c: string, id: string, d: unknown, o?: { private?: boolean }) => { h.writes.push(`set ${c} ${id} ${o?.private ? 'private' : 'open'}`); h.set(c, id, d); },
    merge: async (c: string, id: string, d: object) => { h.writes.push(`merge ${c} ${id}`); h.set(c, id, { ...(h.coll(c).get(id) as object), ...d }); },
  };
  return {
    ...real, db, now: () => Date.now(), useMe: () => ({ id: h.me, name: 'x' }),
    useCollection: (c: string) => ({ docs: useSyncExternalStore(sub, () => h.list(c)), loading: false }),
    useDoc: (c: string, id: string | null) => { const doc = useSyncExternalStore(sub, () => h.list(c)).find((d) => d.id === id); return { doc, data: doc?.data, loading: false }; },
  };
});
vi.mock('@/core/registry', async (original) => ({
  ...(await original<typeof import('@/core/registry')>()), useFeature: (id: string) => ({ feature: h.doors.includes(id) ? { id } : undefined, loading: false }),
}));
vi.mock('@/kits/rpg-save', async (original) => {
  const real = await original<typeof import('@/kits/rpg-save')>();
  const { useMemo, useSyncExternalStore } = await import('react');
  const sub = (cb: () => void): (() => void) => { h.listeners.add(cb); return () => h.listeners.delete(cb); };
  const hero = (memberId: string, name: string, calling: string): object => ({ memberId, name, calling, look: lookOf(name) });
  const [A, B] = [hero('m-a', 'Moss', 'breakwater'), hero('m-b', 'Pip', 'whipcord')];
  const useV = (): number => useSyncExternalStore(sub, () => h.version);
  return {
    ...real,
    RpgGate: ({ children }: { children: unknown }) => children,
    rpgMoments: { firstTry: async () => undefined },
    rpgLinks: { hub: () => '/f/rpg-hub', parse: (p: string) => ({ moduleId: p.split('/')[2], rest: '/' }) },
    useCampaign: () => { useV(); return { campaign: h.coll('campaign').get('main') ?? null, status: 'ready' }; },
    useParty: () => (h.me === 'm-a'
      ? { me: A, partner: h.partner ? B : undefined, seat: 'a', fray: !h.partner } : { me: B, partner: A, seat: 'b', fray: false }),
    useStations: () => (h.hearth > 0 ? { hearth: { level: h.hearth, progress: {} } } : {}),
    useYarn: (o: { chapterId?: string; limit?: number } = {}) => {
      const v = useV();
      // eslint-disable-next-line react-hooks/exhaustive-deps
      return useMemo(() => (h.list('rpg-save.yarn').map((d) => d.data) as { at: number; chapterId: string }[])
        .filter((e) => o.chapterId === undefined || e.chapterId === o.chapterId).sort((x, y) => y.at - x.at).slice(0, o.limit ?? 50), [v, o.chapterId, o.limit]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useCodex: (kind: string) => { const v = useV(); return useMemo(() => Object.fromEntries(h.coll(`codex.${kind}`)), [v, kind]); },
    useCounters: () => ({ 'rpg.settled': 9 }),
  };
});

const { default: App } = await import('./App');

let root: Root;
let box: HTMLElement;
const settle = async (ms = 60): Promise<void> => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };
const text = (): string => document.body.textContent ?? '';
const until = async (test: () => boolean): Promise<void> => { for (let i = 0; i < 60 && !test(); i++) await settle(50); expect(test(), text().slice(0, 600)).toBe(true); };
const open = async (path: string): Promise<void> => {
  await act(async () => root.unmount());
  go(`/f/rpg-chronicle${path}`, { replace: true });
  root = createRoot(box);
  await act(async () => root.render(<App />));
  await settle();
};
const button = (name: string | RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => { const t = b.getAttribute('aria-label') ?? b.textContent ?? ''; return typeof name === 'string' ? t.includes(name) : name.test(t); });
const press = async (name: string | RegExp): Promise<void> => { expect(button(name), String(name)).toBeDefined(); await act(async () => button(name)!.click()); await settle(); };
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

function seed(second = true): void {
  h.reset();
  const book = buildBook({ a: 'm-a', b: second ? 'm-b' : null, aName: 'Moss', bName: 'Pip', now: Date.now() - 60_000 });
  for (const e of book.yarn) h.set('rpg-save.yarn', e.id, e);
  for (const [id, p] of Object.entries(book.pages)) h.set(`rpg-story.pages.${FX}`, id, p);
  h.set('rpg-story.festivals', FX, book.festival);
  for (const c of book.codex) h.set('codex.looseEnd', c.id, { firstAt: c.firstAt, count: c.count });
  h.set('campaign', 'main', { chapterId: FX, linesTied: [FX], stars: [{ id: 's', name: 'Second Helping', chapterId: FX, by: 'm-a', at: Date.now() }], seats: { a: 'm-a', b: second ? 'm-b' : null } });
  h.writes.length = 0;
}
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.assign(h, { me: 'm-a', hearth: 1, partner: true, doors: ['rpg-story', 'rpg-campfire'] });
  bench.offline = false;
  seed();
  Element.prototype.scrollIntoView = () => undefined;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); });

describe('So Far', () => {
  it('tells the first page, and keeps still when something is added', async () => {
    await open('/');
    await until(() => byId('sofar')?.dataset.state === 'first' && byId('tale') !== null);
    const before = byId('tale')!.textContent;
    await act(async () => h.set('rpg-save.yarn', 'zz', { id: 'zz', at: Date.now(), by: 'm-b', kind: 'fish.first', chapterId: FX, data: { fish: 'Late Dab', spot: 'the pier' } }));
    await until(() => button('Dabble has added something') !== undefined);
    expect(byId('tale')!.textContent).toBe(before);
    await press('Dabble has added something');
    expect(button('Dabble has added something')).toBeUndefined();
  });
  it('moves the bookmark on "Turn the page", privately and once', async () => {
    await open('/');
    await until(() => byId('tale') !== null);
    expect(h.writes).toEqual([]);
    const told = byId('tale')!.textContent;
    await press('Turn the page');
    await until(() => byId('chapter') !== null);
    expect(h.writes).toEqual(['set rpg-chronicle.seen m-a private']);
    await open('/');
    await until(() => byId('sofar')?.dataset.state === 'quiet' && byId('tale') !== null);
    expect(text()).toContain('The last page you turned');
    expect(byId('tale')!.textContent).toBe(told);
    await press('Turn the page');
    expect(h.writes).toHaveLength(1);
  });
  it('has a kind first page', async () => {
    h.reset();
    h.set('campaign', 'main', { chapterId: 'ch0', linesTied: [], stars: [], seats: { a: 'm-a', b: null } });
    await open('/');
    await until(() => text().includes('The first page is blank'));
    await open('/c/ch0');
    await until(() => text().includes('Dabble has the date and nothing else yet.'));
    await open('/settled');
    expect(text()).toContain('The cabinet is ready');
  });
});

describe('the chapters', () => {
  it('names only what has been reached', async () => {
    h.set('campaign', 'main', { chapterId: 'ch1', linesTied: ['ch0'], stars: [], seats: { a: 'm-a', b: 'm-b' } });
    await open('/c');
    await until(() => byId('chapters')?.children.length === 2);
    expect(text()).toContain('Being written');
    expect(box.innerHTML).not.toMatch(/Chapter [2-9]/);
    for (const path of ['/c/ch5', '/c/ch5/e/x', '/c/ch5/s/x']) {
      await open(path);
      await until(() => window.location.pathname === '/f/rpg-chronicle/c');
    }
  });
  it('lists the outings, folds small tangles and opens a row', async () => {
    await open(`/c/${FX}`);
    await until(() => text().includes('First outing'));
    expect(text()).toContain('2 scenes');
    await press(/First outing/);
    await until(() => text().includes('Three untanglings along the way'));
    await press('Three untanglings');
    await press(/Stray Thread and Odd Sock|Odd Sock/);
    expect(byId('ledger')!.textContent).toContain('Settled in 4 rounds');
  });
  it('opens the section and the fold a link leads to', async () => {
    await open('/e/fx-e06');
    await until(() => document.querySelector('[data-row="fx-e06"]') !== null);
    expect(window.location.pathname).toBe(`/f/rpg-chronicle/c/${FX}/e/fx-e06`);
    await until(() => document.querySelector('[data-row="fx-e06"]')!.className.includes('chron-glow'));
  });
  it('marks a scene the other one played, and leaves the lamp dark for a missing campfire', async () => {
    h.me = 'm-b';
    h.doors = [];
    await open(`/c/${FX}/e/fx-e09`);
    await until(() => document.querySelector('[data-kind="run.camp"]') !== null);
    expect(document.querySelector('[data-kind="run.camp"] button')).toBeNull();
    expect(document.querySelector('[data-row="fx-e08"]')!.textContent).toContain('Read it');
  });
  it('keeps the rows when nothing can be downloaded', async () => {
    bench.offline = true;
    await open(`/c/${FX}`);
    await until(() => byId('signal') !== null);
    expect(document.querySelectorAll('[data-row]').length).toBeGreaterThan(5);
    for (const path of ['/', '/c', '/splices', '/settled', `/c/${FX}/s/fx-r9`]) {
      await open(path);
      await until(() => document.querySelector('h1') !== null && !text().includes('undefined'));
    }
  });
});

describe('a scene page', () => {
  it('reads the same for both, and offers the full text', async () => {
    const pages: string[] = [];
    for (const me of ['m-a', 'm-b']) {
      h.me = me;
      await open(`/c/${FX}/s/fx-r9`);
      await until(() => byId('picks') !== null);
      await settle(400);
      pages.push(byId('picks')!.textContent!);
      expect(button('Read it again')).toBeDefined();
    }
    expect(pages[0]).toBe(pages[1]);
    expect(pages[0]).toContain('The Sway settled it: Take the low rope.');
    expect(byId('plate')).toBeNull();
  });
  it('gets by without the scene room, without its page, and without both', async () => {
    h.doors = [];
    await open(`/c/${FX}/s/fx-r11`);
    await until(() => byId('picks') !== null);
    expect(button(/Read it|Join the party/)).toBeUndefined();
    h.doors = ['rpg-story'];
    h.coll(`rpg-story.pages.${FX}`).delete('fx-r9');
    h.changed();
    await open(`/c/${FX}/s/fx-r9`);
    await until(() => text().includes('The rest of this page got damp.'));
    expect(text()).toContain('Take the low rope.');
    expect(button('Read it')).toBeUndefined();
    await open(`/c/${FX}/s/nothing`);
    await until(() => text().includes('That page is not in the Yarn on this phone yet.'));
  });
  it('says nothing about a toast until both are in', async () => {
    const book = buildBook({ a: 'm-a', b: 'm-b', aName: 'Moss', bName: 'Pip', now: Date.now() });
    const put = async (toasts: object): Promise<void> => { await act(async () => h.set('rpg-story.festivals', FX, { ...book.festival, toasts })); await settle(); };
    await open(`/c/${FX}/s/fx-r11`);
    await until(() => byId('party') !== null);
    const quiet = box.innerHTML;
    await put({ 'm-b': { text: 'To rope', at: 1 } });
    expect(box.innerHTML).toBe(quiet);
    await put({ 'm-b': { text: 'To rope', at: 1 }, 'm-a': { text: '', at: 1 } });
    expect(document.querySelectorAll('[data-testid="toast"]')).toHaveLength(2);
    expect(text()).toContain('Moss raised a cup');
  });
  it('has a picture from the second hearth on, alone as well', async () => {
    h.hearth = 2;
    h.partner = false;
    seed(false);
    await open(`/c/${FX}/s/fx-r11`);
    await until(() => byId('plate') !== null && text().includes('Fray, leaning'));
  });
});

describe('Splices and the cabinet', () => {
  it('shows the two pages of this pair, and one more once it is tied', async () => {
    await open('/splices');
    await until(() => byId('splice-breakwater-whipcord') !== null);
    expect(document.querySelectorAll('[data-found="false"]')).toHaveLength(2);
    expect(document.querySelectorAll('.chron-cell')).toHaveLength(36);
    await act(async () => h.set('codex.splice', 'whipcord-breakwater', { firstAt: Date.now(), count: 14, by: 'both' }));
    await until(() => text().includes('Tied 14 times'));
    expect(text()).toContain('Pip opens, Moss finishes');
    expect(text()).not.toMatch(/\d+ ?(\/|of) ?\d+|%/);
    await open('/splices/not-a-splice');
    await until(() => window.location.pathname.endsWith('/splices'));
  });
  it('has a page for two while there is one', async () => {
    h.partner = false;
    h.hearth = 0;
    await open('/splices');
    await until(() => byId('splice-two') !== null);
  });
  it('fills the shelves, teaches in two steps and keeps strangers', async () => {
    h.set('codex.looseEnd', 'le-from-tomorrow', { firstAt: Date.now(), count: 2 });
    await open('/settled');
    await until(() => document.querySelectorAll('[data-shelf]').length === 3);
    expect([...document.querySelectorAll('[data-learned]')].map((e) => e.getAttribute('data-learned'))).toEqual(['2', '2', '1']);
    expect(text()).toContain('Something unlabeled');
    await press('And some shelves with only dust');
    expect(document.querySelectorAll('[data-shelf]')).toHaveLength(8);
    expect(text()).toContain('Some sort of');
    await act(async () => document.querySelector<HTMLElement>('[data-slot="ravels-1"]')!.click());
    await until(() => byId('specimen') !== null);
    expect(text()).toContain('Settled on 3 outings');
  });
});
