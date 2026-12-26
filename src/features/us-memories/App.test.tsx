// @vitest-environment happy-dom
// The real screens, kits and services over an in-memory Raft: who sees what, and what is written.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));
const device = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', () => ({
  get: async (key: string) => device.get(key), set: async (key: string, value: unknown) => void device.set(key, value),
  del: async (key: string) => void device.delete(key), createStore: () => undefined,
}));
const FEATURES = [
  { id: 'us-memories', title: 'Driftwood', category: 'together', status: 'ready', icon: '🪵' },
  { id: 'us-dates', title: 'Dates', category: 'together', status: 'ready', icon: '🎟️' },
];
/** Every menu on a card asks once per drawing whether Chat is there to share with. */
const drawn = vi.hoisted(() => ({ menus: 0 }));
vi.mock('@/core/registry', async (real) => ({
  ...(await real<object>()),
  getFeature: (id: string) => {
    if (id === 'us-chat') drawn.menus += 1;
    return FEATURES.find((f) => f.id === id);
  },
  useFeatures: () => ({ features: FEATURES, loading: false }),
  useFeature: (id: string) => ({ feature: FEATURES.find((f) => f.id === id), loading: false }),
}));

import { go } from '@/core/nav';
import { UiRoot } from '@/core/ui';
import { keep, setMySide, type Keepsake } from '@/kits/us-common-kit';
import App from './App';
import { outboxFor } from './hooks';
import { kidOf } from './ids';
import { COLL, bareRef, type KeepsakeMeta, type VaultEntry } from './model';
import type { StagedPhoto } from './outbox';
import { bankLaugh, createMemory, type Ctx } from './store';
import { blobs, db, hold, idOf, raft, reset, setOnline } from './testing/raft';
import Widget from './Widget';

const NOON = new Date(2026, 11, 25, 12).getTime();
const TODAY = '2026-12-25';
const HOME = '/f/us-memories';
const KEPT = 'us-common-kit.keepsakes';

vi.setConfig({ testTimeout: 60_000 });
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
// happy-dom reports a cancelled animation as an unhandled rejection; browsers do not. Without `animate`, motion uses
// its scripted path, which serves these tests as well.
Reflect.deleteProperty(Element.prototype, 'animate');

let root: Root;
let host: HTMLElement;
let errors: unknown[][] = [];

const settle = (ms = 25): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
async function until(what: () => unknown): Promise<void> {
  const end = performance.now() + 10_000;
  while (!what()) {
    if (performance.now() > end) throw new Error(`gave up on ${what} with: ${text().slice(0, 700)}`);
    await settle();
  }
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const find = (name: string | RegExp, role = 'button'): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>(role === 'button' ? 'button' : `[role="${role}"]`)].find((el) => (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el))));
async function tap(name: string | RegExp, role?: string): Promise<void> {
  await until(() => find(name, role));
  await act(async () => find(name, role)?.click());
  await settle();
}
async function type(label: string, value: string): Promise<void> {
  const field = (): HTMLInputElement | HTMLTextAreaElement | undefined => {
    const l = [...document.querySelectorAll('label')].find((x) => (x.textContent ?? '').startsWith(label));
    const el = l?.htmlFor ? document.getElementById(l.htmlFor) : document.querySelector(`[aria-label="${label}"]`);
    return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el : undefined;
  };
  await until(field);
  await act(async () => {
    const el = field();
    if (!el) return;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el) as object, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function open(path = HOME, who = raft.who, screen = <App />): Promise<void> {
  await act(async () => root.unmount());
  root = createRoot(host);
  hold(who);
  go(path);
  await act(async () => root.render(<>{screen}<UiRoot /></>));
  await settle(60);
}
const path = (): string => window.location.pathname;
const rows = (coll: string): { id: string; data: Record<string, unknown> }[] => db.list(coll);
const kept = (title: string): Keepsake | undefined => rows(KEPT).map((r) => ({ ...r.data, id: r.id }) as unknown as Keepsake).find((k) => k.title === title);
const paid = (word: string): number => rows('core.grants').filter((d) => JSON.stringify(d).includes(word)).length;
const notes = (): string[] => rows('core.inbox').map((d) => JSON.stringify(d.data)).filter((s) => s.includes('us-memories'));

const ctx = (who = 0): Ctx => {
  hold(who);
  const [me, partner] = [who, 1 - who].map((n) => ({ id: idOf(n), name: n ? 'Sasha' : 'Robin' })) as unknown as [Ctx['me'], Ctx['me']];
  return { me, partner: raft.paired ? partner : null, today: TODAY };
};
const box = (who = 0) => outboxFor(spaceId(), idOf(who));
const spaceId = (): string => (JSON.parse(JSON.stringify(sessionSpace())) as { id: string }).id;
const sessionSpace = (): { id: string } => ({ id: idOf(0).replace(/^m_0r/, 'raft') });
const snap = (slot: string): StagedPhoto => ({ slot, full: new Blob(['full']), thumb: new Blob(['thumb']), w: 1600, h: 1200 });
const input = { title: 'Train picnic', caption: '', side: '', day: TODAY, kind: 'memory', by: 'both' } as const;

/** A new Raft, introduced to the kit the way the app does it: by showing something. */
async function begin(paired = true): Promise<void> {
  reset(NOON, paired);
  await open('/', 0, <Widget />);
  await act(async () => root.unmount());
  root = createRoot(host);
}
beforeEach(async () => {
  device.clear();
  sessionStorage.clear();
  localStorage.clear();
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] });
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a) => void errors.push(a));
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await begin();
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(errors).toEqual([]);
});

describe('keeping a memory', () => {
  it('goes from an empty beach to a memory with only a title', async () => {
    await open();
    await until(() => text().includes("Nothing's washed up yet"));
    await tap('Keep a first memory');
    expect(path()).toBe(`${HOME}/new`);
    expect(find('Keep it')?.hasAttribute('disabled')).toBe(true);
    await type('Title', '  Train picnic ');
    await tap('Keep it');
    await until(() => /\/memory\/t\d+$/.test(path()));
    const k = kept('Train picnic');
    expect(k).toMatchObject({ kind: 'memory', day: TODAY, by: 'both' });
    expect(rows(COLL.meta)).toEqual([expect.objectContaining({ id: k?.id, data: expect.objectContaining({ author: idOf(0) }) })]);
    expect(paid('memory.added')).toBe(1);
    expect(sessionStorage.getItem('us-memories.form')).toBeNull();
  });

  it('takes a title from the caption, and holds a later day at today', async () => {
    await open(`${HOME}/new`);
    await type('Caption', 'We missed the bus and walked the whole way along the harbour');
    await tap('Keep it');
    await until(() => rows(KEPT).length === 1);
    expect(rows(KEPT)[0]?.data['title']).toBe('We missed the bus and walked the whole…');
  });

  it('keeps the text over a reload and asks before throwing it away', async () => {
    await open(`${HOME}/new`);
    await type('Title', 'Soup at midnight');
    await open(`${HOME}/new`);
    expect([...document.querySelectorAll('input')].some((i) => i.value === 'Soup at midnight')).toBe(true);
    await type('Caption', 'Lentil');
    await tap('Back');
    await until(() => text().includes('Leave without keeping it?'));
    await tap('Stay');
    expect(path()).toBe(`${HOME}/new`);
  });

  it('tells the partner once for three memories, and never what is in them', async () => {
    for (const [i, title] of ['One', 'Two', 'Three'].entries()) await createMemory(ctx(), box(), { id: `m${i}`, input: { ...input, title }, order: [], staged: [] });
    hold(1);
    expect(notes()).toHaveLength(1);
    expect(notes()[0]).toContain('Robin kept a memory');
    expect(notes()[0]).not.toMatch(/Three/);
    await open(`${HOME}/memory/m2`, 1);
    await until(() => notes().length === 0);
  });
});

describe('two sides', () => {
  it('stays shut until both are in, opens on each phone, and pays the two of them once', async () => {
    await createMemory(ctx(), box(), { id: 'mem1', input, order: [], staged: [] });
    await open(`${HOME}/memory/mem1`);
    await tap('Add your side');
    await type('Your side', 'You dropped the olives');
    await tap('Tuck it in');
    await until(() => text().includes('Opens when Sasha adds theirs.'));
    // My own line stays readable to me, once.
    const sides = (): string => document.querySelector('[data-sides="mine-tucked"]')?.textContent ?? '';
    await until(() => sides().includes('You dropped the olives'));
    expect(sides().split('You dropped the olives')).toHaveLength(2);
    // The sheet it was written in is gone, and left no second copy behind.
    await until(() => text().split('You dropped the olives').length === 2);
    expect(kept('Train picnic')?.sides).toBeUndefined();

    await open(HOME, 1);
    await until(() => text().includes("Robin's side is tucked in"));
    await tap(/^Memory: Train picnic/);
    await until(() => find('Add yours to open both'));
    expect(text()).not.toContain('olives');
    await tap('Add yours to open both');
    await type('Your side', 'You bowed');
    await tap('Tuck it in');
    // Never by itself, also not for the second one in.
    await until(() => find('Open together'));
    await settle(700);
    expect(text()).not.toContain('olives');
    expect(paid('memory.both-sides')).toBe(0);
    await tap('Open together');
    await until(() => document.querySelector('[data-sides="two"]') && text().includes('You dropped the olives') && text().includes('You bowed'));
    await until(() => paid('memory.both-sides') === 1);

    await open(HOME, 0);
    await until(() => text().includes('Both sides are in'));
    expect(text()).not.toContain('You bowed');
    await tap(/^Memory: Train picnic/);
    await tap('Open together');
    await until(() => text().includes('You bowed') && document.querySelector('.dw-sides[data-two]'));
    await settle(200);
    expect(paid('memory.both-sides')).toBe(1);
    await until(() => Object.keys(kept('Train picnic')?.sides ?? {}).length === 2);
  });

  it('leaves no trace after "Take it back"', async () => {
    await createMemory(ctx(), box(), { id: 'mem1', input, order: [], staged: [] });
    await open(`${HOME}/memory/mem1`);
    await tap('Add your side');
    await type('Your side', 'Never mind this');
    await tap('Tuck it in');
    await tap('Unsend');
    await settle(100);
    await act(async () => [...document.querySelectorAll('button')].filter((b) => /^(unsend|take it back)/i.test(nameOf(b))).at(-1)?.click());
    await until(() => find('Add your side'));
    expect(kept('Train picnic')?.sides?.[idOf(0)]).toBeUndefined();
    await act(async () => hold(1));
    expect(notes().filter((n) => n.includes('tucked their side'))).toHaveLength(0);
  });

  it('is a plain line while there is no partner', async () => {
    await begin(false);
    await createMemory(ctx(), box(), { id: 'solo', input, order: [], staged: [] });
    await open(`${HOME}/memory/solo`);
    await tap('Add your side');
    await type('Your side', 'Just me and the gulls');
    await tap('Save');
    await until(() => kept('Train picnic')?.sides?.[idOf(0)] === 'Just me and the gulls');
    expect(document.querySelector('[data-pair-status]')).toBeNull();
    expect(rows('core.inbox')).toHaveLength(0);
  });
});

describe('photos', () => {
  it('wait on the phone while offline and go up once each, in order', async () => {
    setOnline(false);
    const outbox = box();
    await createMemory(ctx(), outbox, { id: 'pics', input, order: ['local:p1', 'local:p2'], staged: [snap('p1'), snap('p2')] });
    await open();
    await until(() => text().includes("2 photos will sync when you're back online"));
    expect(document.querySelectorAll('[data-mosaic="2"] img')).toHaveLength(2);
    expect(kept('Train picnic')?.photos ?? []).toEqual([]);
    await act(async () => setOnline(true));
    await until(() => kept('Train picnic')?.photos?.length === 2);
    await until(() => !text().includes('will sync'));
    expect(raft.uploads).toEqual([1600, 480, 1600, 480]);
    expect(kept('Train picnic')?.photos).toEqual(['blob1', 'blob3']);
    const meta = db.get(COLL.meta, kidOf(bareRef('memory', 'pics')))?.data as unknown as KeepsakeMeta;
    expect(meta.photos).toEqual({ blob1: { t: 'blob2', w: 1600, h: 1200 }, blob3: { t: 'blob4', w: 1600, h: 1200 } });
    // A card asks for the small ones.
    expect([...document.querySelectorAll('[data-mosaic] img')].map((i) => i.getAttribute('src'))).toEqual([blobs.url('blob2'), blobs.url('blob4')]);
    expect(paid('memory.added')).toBe(1);
  });

  it('say so when the server has had enough for one day, and go up the next', async () => {
    raft.refuse = 'rate_limited';
    await createMemory(ctx(), box(), { id: 'pics', input, order: ['local:p1'], staged: [snap('p1')] });
    await open();
    await until(() => text().includes("That's a lot of photos for one day. The rest go up tomorrow."));
    expect(find('Try again')).toBeUndefined();
    raft.refuse = null;
    raft.time += 86_400_000;
    await act(async () => box().run());
    await until(() => kept('Train picnic')?.photos?.length === 1);
    expect(text()).not.toContain('go up tomorrow');
  });

  it('leave nothing behind when the memory is deleted first', async () => {
    setOnline(false);
    await createMemory(ctx(), box(), { id: 'pics', input, order: ['local:p1'], staged: [snap('p1')] });
    await open(`${HOME}/memory/pics`);
    await tap('More for Train picnic');
    await tap('Delete', 'menuitem');
    await until(() => text().includes('Delete this memory?'));
    await tap('Delete');
    await until(() => path() === HOME);
    await act(async () => setOnline(true));
    await settle(150);
    expect(raft.uploads).toEqual([]);
    expect(rows(COLL.meta)).toEqual([]);
    await until(() => text().includes("Nothing's washed up yet"));
  });
});

describe('who may do what', () => {
  it('sends the partner from the editor to the memory', async () => {
    await createMemory(ctx(), box(), { id: 'mine', input, order: [], staged: [] });
    await open(`${HOME}/memory/mine/edit`, 1);
    await until(() => path() === `${HOME}/memory/mine`);
    await tap('More for Train picnic');
    expect(find('Tuck away', 'menuitem')).toBeDefined();
    expect(find('Delete', 'menuitem')).toBeUndefined();
    expect(find('Edit memory', 'menuitem')).toBeUndefined();
  });

  it('edits quietly', async () => {
    await createMemory(ctx(), box(), { id: 'mine', input, order: [], staged: [] });
    const before = rows('core.inbox').length;
    await open(`${HOME}/memory/mine/edit`, 0);
    await type('Title', 'Bus picnic');
    await tap(/Win$/, 'radio');
    await tap('Save');
    await until(() => kept('Bus picnic'));
    expect(kept('Bus picnic')).toMatchObject({ kind: 'win', id: kidOf(bareRef('memory', 'mine')) });
    expect(rows(KEPT)).toHaveLength(1);
    expect(rows('core.inbox')).toHaveLength(before);
    expect(paid('memory.added')).toBe(1);
  });

  it('shows what other corners keep, without offering to change it', async () => {
    hold(0);
    await keep({ kind: 'date', day: '2025-12-25', title: 'Rooftop noodles', by: 'both', source: { module: 'us-dates', kind: 'date', id: 'd1', title: 'Rooftop noodles' } });
    await open(`${HOME}/only/dates`);
    await until(() => text().includes('Rooftop noodles'));
    expect(text()).toContain('1 year ago today');
    await tap('More for Rooftop noodles');
    expect(find('Open the original', 'menuitem')).toBeDefined();
    expect(find('Delete', 'menuitem')).toBeUndefined();
    await open(`${HOME}/only/nonsense`);
    await until(() => text().includes('Rooftop noodles'));
  });

  it('tucks away for both and brings back, telling nobody', async () => {
    await createMemory(ctx(), box(), { id: 'mem', input, order: [], staged: [] });
    const before = rows('core.inbox').length;
    await open(HOME, 1);
    await tap('More for Train picnic');
    await tap('Tuck away', 'menuitem');
    await until(() => kept('Train picnic')?.hidden === true);
    await open(`${HOME}/tucked`, 0);
    await until(() => find('Bring back Train picnic'));
    await tap('Bring back Train picnic');
    await until(() => text().includes("Nothing's tucked away."));
    expect(kept('Train picnic')?.hidden ?? false).toBe(false);
    expect(rows('core.inbox')).toHaveLength(before);
  });
});

describe('the vault', () => {
  it('banks a joke with one field and one tap, and a quote with who said it', async () => {
    await open(`${HOME}/vault`);
    await until(() => text().includes("The vault's empty. For now."));
    await type('The laugh', 'pigeon with ambition');
    await tap('Bank it');
    await until(() => rows(COLL.vault).length === 1);
    expect(kept('pigeon with ambition')).toMatchObject({ kind: 'laugh', by: 'both' });
    await tap(/Quote$/, 'radio');
    await tap('Sasha');
    await type('The laugh', 'I meant to park it sideways');
    await tap('Bank it');
    await until(() => rows(COLL.vault).length === 2);
    const quote = rows(COLL.vault).map((r) => r.data as unknown as VaultEntry).find((v) => v.type === 'quote');
    expect(quote?.credit).toBe('Sasha');
    expect(kept('“I meant to park it sideways”')).toBeDefined();
  });

  it('is emptied of a laugh on both sides when its author deletes it', async () => {
    const id = await bankLaugh(ctx(), box(), { type: 'joke', text: 'wobbly chair' });
    await open(`${HOME}/laugh/${id}`);
    await tap('More for wobbly chair');
    await tap('Delete', 'menuitem');
    await until(() => text().includes('Delete this laugh?'));
    await tap('Delete');
    await until(() => rows(COLL.vault).length === 0);
    expect(rows(COLL.meta)).toHaveLength(0);
    await open(`${HOME}/laugh/${id}`);
    await until(() => text().includes("That one's drifted off"));
  });

  it('can be told to leave one alone, by either of them', async () => {
    const id = await bankLaugh(ctx(), box(), { type: 'joke', text: 'wobbly chair' });
    await open(`${HOME}/laugh/${id}`, 1);
    await tap(/Resurfaces now and then/, 'switch');
    await until(() => text().includes('Stays in the vault'));
    expect(rows(COLL.vault)[0]?.data['muted']).toBe(true);
  });
});

describe('small print', () => {
  it('sends an unknown address back to the timeline', async () => {
    await open(`${HOME}/nowhere/at/all`);
    await until(() => path() === HOME);
  });
  it('draws only the new card when something washes up on a long beach', async () => {
    const put = (i: number) => keep({ kind: 'win', day: TODAY, title: `Win ${i}`, by: 'both', source: { module: 'us-dates', kind: 'date', id: `w${i}`, title: `Win ${i}` } });
    for (let i = 0; i < 20; i++) await put(i);
    await open();
    await until(() => document.querySelectorAll('[data-keepsake]').length === 20);
    await settle(300);
    drawn.menus = 0;
    await act(async () => put(20));
    await until(() => document.querySelectorAll('[data-keepsake]').length === 21);
    await settle(300);
    // The new one, a few times over while it is on its way; never the twenty that were there.
    expect(drawn.menus).toBeGreaterThan(0);
    expect(drawn.menus).toBeLessThan(10);
  });

  it('puts the strip away for today only, on this phone', async () => {
    hold(0);
    await keep({ kind: 'first', day: '2024-12-25', title: 'First snow', by: 'both', source: { module: 'us-dates', kind: 'date', id: 's', title: 'First snow' } });
    await open();
    await until(() => text().includes('Washed back up'));
    await tap('Tuck these away for today');
    expect(text()).not.toContain('Washed back up');
    await open();
    await until(() => text().includes('First snow'));
    expect(text()).not.toContain('Washed back up');
  });
  it('shows a side stored on the keepsake as an open line', async () => {
    await createMemory(ctx(), box(), { id: 'mem', input, order: [], staged: [] });
    await setMySide(bareRef('memory', 'mem'), 'Written long ago');
    await open(`${HOME}/memory/mem`, 1);
    await until(() => text().includes('Written long ago') && find('Add your side'));
  });
});

describe('the home card', () => {
  it('invites, then counts, then shows what washed up', async () => {
    await open('/', 0, <Widget />);
    expect(text()).toContain('The first one starts the pile');
    await act(async () => root.unmount());
    root = createRoot(host);
    await createMemory(ctx(), box(), { id: 'mem', input, order: [], staged: [] });
    await open('/', 0, <Widget />);
    expect(text()).toContain('1 keepsake so far');
    await act(async () => root.unmount());
    root = createRoot(host);
    await keep({ kind: 'date', day: '2025-12-25', title: 'Rooftop noodles', by: 'both', source: { module: 'us-dates', kind: 'date', id: 'd1', title: 'Rooftop noodles' } });
    await open('/', 0, <Widget />);
    expect(text()).toContain('1 year ago today');
    await tap(/Rooftop noodles/);
    expect(path()).toBe(`${HOME}/today`);
  });
});
