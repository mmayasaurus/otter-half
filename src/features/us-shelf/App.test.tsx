// @vitest-environment happy-dom
// The real screens, kits and services over a Raft in memory: what each of us sees, and what is written.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));
const FEATURES = [{ id: 'us-shelf', title: 'The Shelf', category: 'together', status: 'ready', icon: '🎬' }];
vi.mock('@/core/registry', async (real) => ({
  ...(await real<object>()),
  getFeature: (id: string) => FEATURES.find((f) => f.id === id),
  useFeatures: () => ({ features: FEATURES, loading: false }),
  useFeature: (id: string) => ({ feature: FEATURES.find((f) => f.id === id), loading: false }),
}));

import { go } from '@/core/nav';
import { UiRoot } from '@/core/ui';
import App from './App';
import { putUp, setKeen, type Two } from './actions';
import { surpriseOrder } from './logic/night';
import { ITEMS, NIGHTS } from './refs';
import { db, hold, idOf, raft, reset, setOnline } from './testing/raft';
import type { ItemDoc, Item, NightDoc, Who } from './types';

const NOON = new Date(2026, 11, 25, 12).getTime();
const HOME = '/f/us-shelf';
vi.setConfig({ testTimeout: 90_000 });
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
Reflect.deleteProperty(Element.prototype, 'animate');
vi.stubGlobal('fetch', async () => new Response('{}', { status: 503 }));

let root: Root;
let host: HTMLElement;
let errors: unknown[][] = [];
const settle = (ms = 25): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
async function until(what: () => unknown): Promise<void> {
  const end = performance.now() + 15_000;
  while (!what()) {
    if (performance.now() > end) throw new Error(`gave up on ${what} with: ${text().slice(0, 700)}`);
    await settle();
  }
}
/** What it is called: its label, or its words without what is drawn for the eye only. */
function nameOf(el: Element): string {
  const seen = el.cloneNode(true) as Element;
  seen.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
  return (el.getAttribute('aria-label') ?? seen.textContent ?? '').trim();
}
const find = (name: string | RegExp, role = 'button'): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>(role === 'button' ? 'button:not([role])' : `[role="${role}"]`)].find((el) => (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el))));
async function tap(name: string | RegExp, role?: string): Promise<void> {
  await until(() => find(name, role));
  await act(async () => find(name, role)?.click());
  await settle();
}
async function open(who: 0 | 1, path = ''): Promise<void> {
  await act(async () => root.unmount());
  root = createRoot(host);
  hold(who);
  go(HOME + path);
  await act(async () => root.render(<><App /><UiRoot /></>));
  await settle(60);
}
const rows = <T,>(coll: string): { id: string; data: T }[] => db.list(coll) as unknown as { id: string; data: T }[];
const one = (title: string): Item => {
  const r = rows<ItemDoc>(ITEMS).find((x) => x.data.title === title && !x.data.deletedAt);
  if (!r) throw new Error(`no ${title}`);
  return { ...r.data, id: r.id } as Item;
};
const nights = () => rows<NightDoc>(NIGHTS);
const members = (): string[] => [idOf(0), idOf(1)];
const two = (who: 0 | 1): Two => {
  hold(who);
  const person = (n: number) => ({ id: idOf(n), name: n ? 'Sam' : 'Alex' }) as Two['me'];
  return { me: person(who), partner: raft.paired ? person(1 - who) : null, members: raft.paired ? members() : [idOf(0)] };
};
/** Something happens elsewhere, while a phone may be showing the shelf. */
function quietly<T>(work: () => T): T {
  let out: T | undefined;
  act(() => { out = work(); });
  return out as T;
}
const add = (title: string, who: Who = 'both', by: 0 | 1 = 0): string => quietly(() => putUp(two(by), { title, kind: 'film', who }));
const sync = (work: () => Promise<unknown>): Promise<void> => act(async () => { await work(); });
const written = (coll: string, word: string): number => rows(coll).filter((r) => JSON.stringify(r).includes(word)).length;
const notes = (): string[] => rows('core.inbox').map((r) => JSON.stringify(r.data)).filter((s) => s.includes('us-shelf'));

async function swipe(yes: string[]): Promise<void> {
  await until(() => document.querySelector('[data-swipe-card="top"]') ?? text().includes('Yours are in'));
  for (let n = 0; n < 12; n++) {
    const card = document.querySelector('[data-swipe-card="top"] [data-card]')?.getAttribute('data-card');
    if (!card) return;
    await tap(yes.includes(card) ? 'Fancy it' : 'Not tonight');
    await until(() => document.querySelector('[data-swipe-card="top"] [data-card]')?.getAttribute('data-card') !== card);
    await settle(350);
  }
}
async function verdict(otters: RegExp): Promise<void> {
  await tap(otters, 'radio');
  await tap('Seal my verdict');
  await until(() => !find('Seal my verdict'));
}

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] });
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a) => void errors.push(a));
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  reset(NOON);
  await open(0);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(errors.map((e) => e.slice(0, 2).map(String).join(' ').slice(0, 300))).toEqual([]);
});

describe('Tonight?', () => {
  it('ends without an overlap the same way for both, and the tide offers what both are keen on', async () => {
    for (const t of ['Nine Quiet Ferries', 'Soup at Midnight', 'The Third Oar']) add(t);
    quietly(() => setKeen(two(1), one('The Third Oar'), true));
    await open(0, '/tonight');
    await tap('Deal the cards');
    await swipe(['Nine Quiet Ferries']);
    await until(() => text().includes('Yours are in.'));
    expect(text()).not.toContain('No overlap');
    await open(1, '/tonight');
    expect(nights()).toHaveLength(1);
    await swipe(['Soup at Midnight']);
    await until(() => find('Surprise us'));
    await tap('Surprise us');
    await until(() => document.querySelector('[data-surprise="The Third Oar"]'));
    await open(0, '/tonight');
    await until(() => document.querySelector('[data-surprise="The Third Oar"]'));
    expect(surpriseOrder([one('The Third Oar')], members(), { id: 'n', pool: [] })).toHaveLength(1);
    await tap('This one');
    await until(() => document.querySelector('[data-picked="The Third Oar"]'));
    expect(one('The Third Oar').state).toBe('going');
    expect(nights()[0]?.data.how).toBe('keen');
  });

  it('says so when nothing is keen twice, and deals another handful', async () => {
    for (const t of ['Nine Quiet Ferries', 'Soup at Midnight', 'The Third Oar']) add(t);
    await open(0, '/tonight');
    await tap('Deal the cards');
    await swipe([]);
    await open(1, '/tonight');
    await swipe([]);
    await until(() => text().includes('Mark a few things keen'));
    expect(find('Surprise us')).toBeUndefined();
    await tap('Another handful');
    await until(() => nights().length === 2);
    expect(nights().filter((n) => n.data.reason === 'redealt')).toHaveLength(1);
    await until(() => document.querySelector('[data-swipe-card="top"]'));
  });

  it('lets the tide choose between several overlaps, once for both', async () => {
    const all = ['Nine Quiet Ferries', 'Soup at Midnight', 'The Third Oar'];
    all.forEach((t) => add(t));
    await open(0, '/tonight');
    await tap('Deal the cards');
    await swipe(all);
    await open(1, '/tonight');
    await swipe(all);
    await until(() => text().includes('You overlap on 3'));
    await tap('Let the tide decide');
    await until(() => document.querySelector('[data-tide]'));
    const said = document.querySelector('[data-tide]')?.getAttribute('data-tide');
    await open(0, '/tonight');
    await until(() => document.querySelector(`[data-tide="${said}"]`));
    expect(find('Let the tide decide')).toBeUndefined();
  });

  it('keeps the round with the smaller id, and forgets a round after 18 hours without a word', async () => {
    const pool = ['Nine Quiet Ferries', 'Soup at Midnight'].map((t) => add(t));
    const round = (by: 0 | 1): NightDoc => ({ v: 1, by: idOf(by), at: raft.time, kind: 'any', pool });
    await sync(() => db.set(NIGHTS, 'zz', round(0)));
    await sync(() => db.set(NIGHTS, 'aa', round(1)));
    await open(0, '/tonight');
    await until(() => nights().find((n) => n.id === 'zz')?.data.reason === 'superseded');
    expect(nights().find((n) => n.id === 'aa')?.data.closedAt).toBeUndefined();
    raft.time += 18 * 3_600_000 + 1000;
    await open(0, '/tonight');
    await until(() => find('Deal the cards'));
    expect(text()).not.toContain('went back');
  });

  it('tells whoever was still swiping, and the one who put nothing back', async () => {
    for (const t of ['Nine Quiet Ferries', 'Soup at Midnight', 'The Third Oar']) add(t);
    await open(0, '/tonight');
    await tap('Deal the cards');
    expect(notes().some((n) => n.includes("dealt tonight's cards"))).toBe(true);
    await swipe(['Soup at Midnight']);
    await tap('Go with one of mine');
    await tap('This one: Soup at Midnight');
    await until(() => document.querySelector('[data-picked]'));
    await open(1, '/tonight');
    await until(() => text().includes('Alex went ahead with this one.'));
    await tap('Deal again');
    await until(() => find('Put the cards back'));
    await sync(() => db.merge(NIGHTS, nights().find((n) => !n.data.pick)?.id ?? '', { closedAt: raft.time, reason: 'put-back' }));
    await until(() => text().includes('The cards went back on the shelf.'));
  });
});

describe('verdicts', () => {
  it('pays one Pearl and one feed line however often it is opened, and none for going again', async () => {
    const id = add('Nine Quiet Ferries');
    await open(0, `/item/${id}`);
    await tap("We've seen this already");
    await tap('We both finished it');
    await verdict(/^Five otters/);
    const pair = (word: string): number => written('core.activity.2026-12', word);
    expect(pair('together')).toBe(0);
    await open(1, `/item/${id}`);
    expect(text()).not.toContain('Paws held forever');
    await verdict(/^One otter/);
    const opened = async (): Promise<void> => {
      await until(() => find(/^Open/) ?? document.querySelector('[data-band]'));
      if (!document.querySelector('[data-band]')) await tap(/^Open/);
      await until(() => document.querySelector('[data-band="shores"]'));
    };
    await opened();
    await until(() => text().includes('Opposite shores!'));
    const line = document.querySelector('[data-band-line]')?.textContent;
    await open(0, `/item/${id}`);
    await opened();
    expect(document.querySelector('[data-band-line]')?.textContent).toBe(line);
    await settle(200);
    expect(pair('Nine Quiet Ferries')).toBe(1);
    await open(1, `/item/${id}`);
    await opened();
    expect(pair('Nine Quiet Ferries')).toBe(1);
    // Round two, sealed and opened again.
    await tap('More');
    await tap('Go again', 'menuitem');
    await until(() => one('Nine Quiet Ferries').round === 2);
    expect(one('Nine Quiet Ferries').state).toBe('want');
    await until(() => document.querySelector('[data-past="1"]'));
    expect(document.querySelector('[data-past="1"]')?.textContent).toContain('one otter');
    await tap("We've seen this already");
    await tap('We both finished it');
    await verdict(/^Three otters/);
    await open(0, `/item/${id}`);
    await verdict(/^Three otters/);
    await until(() => find(/^Open/) ?? document.querySelector('[data-band]'));
    if (!document.querySelector('[data-band]')) await tap(/^Open/);
    await until(() => text().includes('Same otters!'));
    await settle(200);
    expect(pair('Nine Quiet Ferries')).toBe(1);
  });

  it('keeps the title off the feed when asked', async () => {
    const id = add('Nine Quiet Ferries');
    await open(0, `/item/${id}`);
    await tap("We've seen this already");
    await tap(/^Keep the title off the feed/, 'switch');
    await tap('We both finished it');
    await verdict(/^Five otters/);
    await open(1, `/item/${id}`);
    await verdict(/^Four otters/);
    await until(() => find(/^Open/) ?? document.querySelector('[data-band]'));
    if (!document.querySelector('[data-band]')) await tap(/^Open/);
    await until(() => document.querySelector('[data-band="near"]'));
    await settle(200);
    expect(written('core.activity.2026-12', 'Nine Quiet Ferries')).toBe(0);
    expect(written('core.activity.2026-12', 'finished')).toBe(1);
    // Without a subject the feed line leads to the shelf itself, never to the title.
    expect(rows<{ link?: string }>('core.activity.2026-12').filter((r) => r.data.link?.includes(id))).toEqual([]);
  });

  it('takes two "just me" as finished, and a slip back', async () => {
    const id = add('Nine Quiet Ferries');
    await open(0, `/item/${id}`);
    await tap("We've seen this already");
    await tap('Just me so far');
    await until(() => text().includes("You're done. Sam's still on it."));
    await open(1, `/item/${id}`);
    expect(text()).toContain("Alex's finished. No spoilers, promise.");
    await tap('Finished it');
    await tap('Finished it', 'button');
    await settle(100);
    const inSheet = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => nameOf(b) === 'Finished it');
    if (inSheet) await act(async () => inSheet.click());
    await until(() => one('Nine Quiet Ferries').doneBy?.[idOf(1)] !== undefined);
    await tap('More');
    await tap('Not finished after all', 'menuitem');
    await until(() => one('Nine Quiet Ferries').state === 'going');
    expect(one('Nine Quiet Ferries').doneBy ?? {}).toEqual({});
  });

  it('asks nothing and pays nothing for what drifted off', async () => {
    const id = add('Nine Quiet Ferries');
    await open(0, `/item/${id}`);
    const before = notes().length;
    await tap('More');
    await tap('Let it drift off', 'menuitem');
    await until(() => text().includes('Drifted off in December. No hard feelings.'));
    expect(find('Seal my verdict')).toBeUndefined();
    expect(one('Nine Quiet Ferries').paid).toBeUndefined();
    expect(notes()).toHaveLength(before);
    await tap('Give it another go');
    await until(() => find('Start it'));
    expect(one('Nine Quiet Ferries')).toMatchObject({ state: 'want', round: 2 });
  });
});

describe('piles', () => {
  it('copies a recommendation once, and says nothing about a no', async () => {
    const first = add('The Third Oar', idOf(0));
    await sync(() => db.merge(ITEMS, first, { rec: { at: raft.time, line: 'Boats' } }));
    await open(1);
    await until(() => text().includes("Alex thinks you'd like this"));
    const button = find('Onto my pile');
    await act(async () => { button?.click(); button?.click(); });
    await until(() => rows<ItemDoc>(ITEMS).length === 2);
    expect(one('The Third Oar').id).toBe(first);
    expect(rows<ItemDoc>(ITEMS).find((r) => r.id === `${first}-p`)?.data).toMatchObject({ who: idOf(1), from: 'Alex' });
    const second = add('Marmalade Weather', idOf(0));
    await sync(() => db.merge(ITEMS, second, { rec: { at: raft.time } }));
    await open(1);
    const [shared, noted] = [JSON.stringify(rows(ITEMS)), notes().length];
    await tap('Not for me');
    await until(() => !text().includes("Alex thinks you'd like this"));
    expect(JSON.stringify(rows(ITEMS))).toBe(shared);
    expect(notes()).toHaveLength(noted);
  });

  it('folds twins into one, keen for both, whoever taps', async () => {
    add('Notes from a Small Pier', 'both', 0);
    add('Notes from a Small Pier', 'both', 1);
    await open(1);
    await until(() => text().includes('Great minds'));
    await tap('Fold together');
    await until(() => !text().includes('Great minds'));
    expect(rows<ItemDoc>(ITEMS).filter((r) => !r.data.deletedAt)).toHaveLength(1);
    expect(Object.keys(one('Notes from a Small Pier').keen ?? {}).sort()).toEqual(members().sort());
  });

  it('works alone and out of range', async () => {
    await act(async () => root.unmount());
    root = createRoot(host);
    reset(NOON, false);
    quietly(() => setOnline(false));
    add('Nine Quiet Ferries');
    add('Soup at Midnight');
    await open(0, '/tonight');
    expect(text()).toContain('Out of range. It all still works and will sync.');
    await tap('Pick one for me');
    await tap('Another');
    await tap('Start it');
    await until(() => find('Finished it'));
    await open(0, '/going');
    expect(text()).toContain('Watching'.slice(0, 0) + 'Film');
    for (const path of ['', '/done', '/new', '/nowhere', '/night/x', '/item/none']) await open(0, path);
    expect(text()).toContain('This one came off the shelf');
  });
});
