// @vitest-environment happy-dom
// The screens with the real kits and services over an in-memory data layer: what is shown, and what is written.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL } from './constants';
import { A, B, fake, sdk } from './testing/fake';
import type { DoneDoc, ItemDoc, ListDoc, RunDoc } from './types';

vi.doMock('@/core/sdk', () => sdk);
const FEATURES = ['us-lists', 'us-chat', 'us-calendar'].map((id) => ({ id, title: id, category: 'together', status: 'ready', icon: '🛒' }));
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => FEATURES.find((f) => f.id === id),
  useFeatures: () => ({ features: FEATURES, loading: false }),
  useFeature: (id: string) => ({ feature: FEATURES.find((f) => f.id === id), loading: false }),
}));
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const ROOT = '/f/us-lists';
let root: Root | null = null;
const settle = (ms = 20): Promise<void> => act(async () => new Promise((done) => setTimeout(done, ms)));
const text = (): string => document.body.textContent ?? '';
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
  const [{ default: Screen }, { UiRoot }] = await Promise.all([what === 'App' ? import('./App') : import('./Widget'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><Screen /><UiRoot /></>));
  await until(() => text() !== '');
  await settle();
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const within = (name: string | RegExp, scope: ParentNode = document, sel = 'button,[role^=menuitem]'): HTMLElement | undefined =>
  [...scope.querySelectorAll<HTMLElement>(sel)].find((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp, scope?: () => ParentNode | null): Promise<void> {
  const find = (): HTMLElement | undefined => within(name, scope ? scope() ?? undefined : document);
  await until(find);
  await act(async () => find()?.click());
  await settle();
}
const field = (label: string | RegExp): HTMLInputElement | undefined =>
  [...document.querySelectorAll<HTMLInputElement>('input,textarea,select')].find((el) => {
    const name = el.getAttribute('aria-label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : '') ?? '';
    return typeof label === 'string' ? name.trim().startsWith(label) : label.test(name);
  });
async function type(label: string | RegExp, value: string): Promise<void> {
  await until(() => field(label));
  const el = field(label)!;
  await act(async () => {
    el.focus();
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
  await settle();
}
async function add(value: string): Promise<void> {
  await type(/^Add to /, value);
  await act(async () => field(/^Add to /)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
  await settle();
}
/** Put the keyboard away: the shortcuts come back. */
const rest = (): Promise<void> => act(async () => (document.activeElement as HTMLElement | null)?.blur());
const row = (title: string): HTMLElement | null => document.querySelector(`[data-item="${title}"]`);
const tick = (title: string): Promise<void> => tap(/ticked$/, () => row(title));
// Checkbox rows are buttons too, so `tap` finds them by the end of their spoken name.
const items = (title: string): ItemDoc[] => fake.all(COLL.items).map((d) => d.data as unknown as ItemDoc).filter((d) => d.title === title);
const feed = (): string[] => fake.all('core.activity').map((d) => JSON.stringify(d.data));
const paid = (reason: string): boolean => fake.all('core.ledger').some((d) => JSON.stringify(d.data).includes(reason));
const inbox = (): string[] => fake.all('core.inbox').map((d) => JSON.stringify(d.data));

beforeEach(() => {
  fake.reset();
  localStorage.clear(); // what counts per day on this phone starts over
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // The simulated DOM has no real animation or layout; still screens are what is tested here.
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
});
afterEach(close);
/** The server turned nothing down: every write was one this person may make. */
afterEach(() => expect(fake.refused).toEqual([]));

describe('the first opening', () => {
  it('seeds the two lists once, and leaves later names alone', async () => {
    await open();
    await until(() => document.querySelectorAll('[data-card]').length === 2);
    expect(text()).toContain('Groceries');
    expect(text()).toContain('To-dos');
    await act(async () => void fake.db.merge(COLL.lists, 'todo', { title: 'Jobs' }));
    fake.hold(B);
    await open();
    expect(text()).toContain('Jobs');
    expect(fake.all(COLL.lists)).toHaveLength(2);
  });
});

describe('groceries', () => {
  beforeEach(async () => open('/list/groceries'));

  it('sorts three things into their sections and greets a twin', async () => {
    await until(() => text().includes('Nothing to get'));
    await add('oat milk, 2 lemons, rice');
    for (const t of ['oat milk', 'lemons', 'rice']) await until(() => row(t));
    expect(row('lemons')?.textContent).toContain('×2');
    for (const s of ['Fruit & veg', 'Dairy', 'Pantry']) expect(text()).toContain(s);
    fake.hold(B);
    await open('/list/groceries');
    await add('lemon');
    expect(items('lemons')).toHaveLength(1);
    expect(Object.keys(items('lemons')[0].adds)).toHaveLength(2);
    await until(() => text().includes('You both added Lemons.'));
    await add('lemon');
    await until(() => text().includes('already on the list'));
  });

  it('ticks, undoes, settles, clears and offers the thing again', async () => {
    await add('rice, bread');
    await tick('rice');
    expect(items('rice')[0]).toMatchObject({ done: true, doneBy: A.id });
    await tap('Undo');
    expect(items('rice')[0].done).toBe(false);
    await tick('rice');
    await until(() => text().includes('Rice is in the basket'));
    await until(() => row('rice') === null);
    await tap('Clear basket');
    expect(items('rice')[0].clearedAt).toBeTruthy();
    await act(async () => field(/^Add to /)?.focus());
    await until(() => document.querySelector('[data-recents]')?.textContent?.includes('Rice'));
    await tap('Rice', () => document.querySelector('[data-recents]'));
    expect(row('rice')).not.toBeNull();
  });

  it('edits a row: note, number, section, star, rename and remove', async () => {
    await add('tahini');
    await tap('More about Tahini');
    await type('Note', 'the big jar');
    await type('Section', 'snacks');
    await tap(/Staple/, () => document.querySelector('[role=dialog]'));
    await type('Name', 'dark tahini');
    await act(async () => {
      field('Name')?.focus();
      field('Name')?.blur();
    });
    await settle();
    await until(() => row('dark tahini'));
    expect(items('dark tahini')[0]).toMatchObject({ note: 'the big jar', section: 'snacks' });
    expect(fake.all(COLL.overrides)).toHaveLength(1);
    await tap('Remove', () => document.querySelector('[role=dialog]'));
    expect(row('dark tahini')).toBeNull();
    await open('/removed');
    await tap('Bring back Dark tahini');
    expect(text()).toContain('Nothing here');
    await open('/list/groceries/staples');
    await until(() => document.querySelector('[data-staple="tahini"]'));
    await act(async () => document.querySelector<HTMLElement>('[data-staple="tahini"]')?.click());
    await settle();
    expect(document.querySelector('[data-staple="tahini"]')?.textContent).toContain('on the list');
  });

  it('sends one flare at a time and pins it', async () => {
    await tap('List options');
    await tap('Send a flare');
    await type('The one thing', 'batteries, tape');
    await until(() => text().includes('A flare carries one thing.'));
    await type('The one thing', 'batteries');
    await tap(/Send flare/);
    await until(() => row('batteries'));
    expect(text()).toContain('Up top');
    expect(inbox().filter((d) => d.includes('sent a flare'))).toHaveLength(1);
    await tick('batteries');
    expect(inbox().filter((d) => d.includes('sent a flare'))).toHaveLength(0);
  });

  it('keeps pinning after the third flare of the day, but stops pinging', async () => {
    for (const [n, thing] of ['batteries', 'tape', 'candles', 'matches'].entries()) {
      await tap('List options');
      await tap('Send a flare');
      await type('The one thing', thing);
      await tap(/^Send flare/);
      await until(() => row(thing));
      expect(items(thing)[0].flare).toBeTruthy();
      expect(inbox().filter((d) => d.includes('sent a flare'))).toHaveLength(Math.min(n + 1, 3));
      fake.pass(61_000);
      await open('/list/groceries');
    }
  });

  it('keeps ticked rows where they are when asked to, and arranges one list\'s sections', async () => {
    await add('rice, bread, lemons');
    const order = (): (string | null)[] => [...document.querySelectorAll('[data-item]')].map((el) => el.getAttribute('data-item'));
    const before = order();
    await open('/list/groceries/settings');
    await tap('Keep it in place');
    await open('/list/groceries');
    await until(() => row('rice'));
    await tick(before[0]!);
    await settle(2300);
    expect(order()).toEqual(before);
    expect(row(before[0]!)?.querySelector('[role=checkbox]')?.getAttribute('aria-checked')).toBe('true');
    expect(text()).not.toContain('In the basket');
    await rest();
    await tap('Clear ticked');
    await until(() => row(before[0]!) === null);
    expect(order()).toEqual(before.slice(1));
  });

  it('tells the partner about a burst of adds once, when I leave', async () => {
    await add('oat milk, 2 lemons');
    await add('rice');
    await open('/');
    await until(() => inbox().some((d) => d.includes('added 3 things to Groceries')));
  });
});

describe('a Tide Run', () => {
  it('goes from last call to landed, once', async () => {
    await open('/list/groceries');
    await add('rice, bread, eggs, tea');
    await rest();
    await tap(/Heading out/);
    await until(() => window.location.pathname.endsWith('/run'));
    await until(() => text().includes('Last call is out'));
    expect(inbox().filter((d) => d.includes('is heading out'))).toHaveLength(1);
    fake.pass(20_000);
    fake.hold(B);
    await open('/list/groceries');
    expect(text()).toContain('Last call!');
    await add('coffee');
    fake.hold(A);
    await open('/list/groceries/run');
    const tile = (t: string): HTMLElement | null => document.querySelector(`[data-tile="${t}"]`);
    await until(() => tile('coffee'));
    expect(tile('coffee')?.textContent).toContain('last call');
    const order = (): (string | null)[] => [...document.querySelectorAll('[data-tile]')].map((t) => t.getAttribute('data-tile'));
    const before = order();
    for (const t of ['coffee', 'rice', 'eggs']) await act(async () => tile(t)?.click());
    await settle();
    expect(order()).toEqual(before);
    await tap(/^Landed/);
    await until(() => text().includes('3 of 5'));
    const run = fake.all(COLL.runs)[0].data as unknown as RunDoc;
    expect(run).toMatchObject({ outcome: 'landed', got: 3, total: 5, endedBy: A.id });
    expect((fake.db.get(COLL.lists, 'groceries')?.data as unknown as ListDoc).runId).toBeUndefined();
    expect(inbox().filter((d) => d.includes('is heading out'))).toHaveLength(0);
    await tap('Clear basket');
    await until(() => window.location.pathname.endsWith('/list/groceries'));
    fake.hold(B);
    await open('/list/groceries');
    expect(text()).toContain('Robin landed · 3 of 5');
    expect(text()).toContain('Still open:');
    await tap(/I saw that/);
    await open('/run/' + fake.all(COLL.runs)[0].id);
    await until(() => window.location.pathname.endsWith('/list/groceries'));
  });

  it('keeps the basket out of reach while a run is on, and survives a clear that arrives late', async () => {
    await open('/list/groceries');
    await add('rice, bread, eggs, tea');
    await rest();
    await tap(/Heading out/);
    await until(() => document.querySelectorAll('[data-tile]').length === 4);
    const tile = (t: string): HTMLElement | null => document.querySelector(`[data-tile="${t}"]`);
    for (const t of ['rice', 'eggs', 'tea']) await act(async () => tile(t)?.click());
    await open('/list/groceries');
    await rest();
    expect(within('Back to the run', document, 'button')).toBeDefined();
    expect(within(/Join the run/)).toBeUndefined();
    fake.hold(B);
    await open('/list/groceries');
    await until(() => text().includes('In the basket · 3'));
    expect(within('Clear basket')).toBeUndefined();
    await until(() => within(/Join the run/));
    // A phone that was offline cleared the basket before it heard about the run.
    const ticked = fake.all(COLL.items).filter((d) => (d.data as unknown as ItemDoc).done);
    fake.pass(1000);
    await act(async () => void ticked.forEach((d) => void fake.db.merge(COLL.items, d.id, { clearedAt: sdk.now() })));
    expect(text()).toContain('3 of 4');
    await open('/');
    expect(text()).toContain('Robin is on a run · 3 of 4');
    fake.hold(A);
    await open('/list/groceries/run');
    await until(() => document.querySelectorAll('[data-tile]').length === 4);
    await act(async () => tile('tea')?.click());
    expect(tile('tea')?.getAttribute('aria-checked')).toBe('false');
    await act(async () => tile('tea')?.click());
    await tap(/^Landed.*3 of 4/);
    await until(() => paid('Finished a shopping run'));
    expect(fake.all(COLL.runs)[0].data).toMatchObject({ got: 3, total: 4 });
  });

  it('pays only the phone that ended it when both press Landed at once', async () => {
    await open('/list/groceries');
    await add('rice, bread, eggs');
    await rest();
    await tap(/Heading out/);
    await until(() => document.querySelectorAll('[data-tile]').length === 3);
    for (const t of document.querySelectorAll<HTMLElement>('[data-tile]')) await act(async () => t.click());
    const update = sdk.db.update;
    const race = vi.spyOn(sdk.db, 'update').mockImplementation(async (coll, id, fn) => {
      await fake.db.merge(COLL.runs, id, { endedAt: sdk.now(), endedBy: B.id, outcome: 'landed', got: 3, total: 3 });
      return update(coll, id, fn);
    });
    await tap(/^Landed/);
    await until(() => text().includes('3 of 3'));
    await settle(100);
    expect(race).toHaveBeenCalled();
    race.mockRestore();
    expect(fake.all(COLL.runs)[0].data).toMatchObject({ endedBy: B.id });
    expect(paid('Finished a shopping run')).toBe(false);
  });

  it('pays for a run on a list of my own without a word to anybody', async () => {
    await open('/new');
    await type('Name', 'Secret shop');
    await tap('Just me');
    await tap('Create');
    await add('rice, bread, eggs');
    await rest();
    await tap(/Heading out/);
    await until(() => document.querySelectorAll('[data-tile]').length === 3);
    for (const t of document.querySelectorAll<HTMLElement>('[data-tile]')) await act(async () => t.click());
    await settle();
    await tap(/^Landed/);
    await until(() => text().includes('3 of 3'));
    await until(() => paid('Finished a shopping run'));
    expect(inbox()).toHaveLength(0);
    expect(feed()).toHaveLength(0);
  });
});

describe('to-dos', () => {
  it('leaves a flared to-do up top until it settles, then lowers the flare for the next turn', async () => {
    await open('/list/todo');
    await add('bins every day');
    await until(() => row('bins'));
    await tap('More about Bins');
    await tap('Flare this', () => document.querySelector('[role=dialog]'));
    await until(() => text().includes('Up top'));
    await tick('bins');
    expect(text()).toContain('Up top');
    expect(items('bins')[0].flare ?? null).toBeNull();
    await until(() => !text().includes('Up top'));
    expect(row('bins')).not.toBeNull();
  });

  it('moves a repeat on, writes one completion, and undoes it', async () => {
    await open('/list/todo');
    await add('bins every thu @them');
    expect(items('bins')[0]).toMatchObject({ who: B.id, due: '2026-12-31' });
    fake.hold(B);
    await open('/list/todo');
    await tick('bins');
    expect(items('bins')[0].due).toBe('2027-01-07');
    await until(() => text().includes('Done · last 14 days · 1'));
    fake.hold(A);
    await open('/list/todo');
    await tap(/Done · last 14 days/);
    await until(() => document.querySelector('[data-done="bins"]')?.textContent?.includes('Sam'));
    expect(within(/I saw that/)).toBeDefined();
    await tap('Undo Bins');
    expect(items('bins')[0].due).toBe('2026-12-31');
    const done = fake.all(COLL.history).map((d) => d.data as unknown as DoneDoc);
    expect(done).toHaveLength(1);
    expect(done[0].undoneAt).toBeTruthy();
  });

  it('shows what is due today, and only mine or ours', async () => {
    await open('/list/todo');
    await add('post parcel today');
    await add('feed the plants today @them');
    await open('/');
    await until(() => text().includes('For today'));
    expect(text()).toContain('Post parcel');
    expect(text()).not.toContain('Feed the plants');
    fake.pass(86_400_000);
    await open('/');
    expect(text()).toContain('from Fri');
    expect(text().toLowerCase()).not.toContain('overdue');
  });

  it('keeps a row for today where it was ticked', async () => {
    await open('/list/todo');
    await add('early today 9am, middle today 11am, late today 2pm');
    await open('/');
    const order = (): (string | null)[] => [...document.querySelectorAll('[data-item]')].map((r) => r.getAttribute('data-item'));
    await until(() => order().length === 3);
    expect(order()).toEqual(['early', 'middle', 'late']);
    await tick('middle');
    expect(order()).toEqual(['early', 'middle', 'late']);
    await tick('early');
    expect(order()).toEqual(['early', 'middle', 'late']);
    await tick('middle');
    expect(order()).toEqual(['early', 'middle', 'late']);
    expect(items('middle')[0].done).toBe(false);
  });

  it('lets one of us take it', async () => {
    await open('/list/todo');
    await add('call the landlord');
    await tap('I’ve got this');
    expect(items('call the landlord')[0].dibs).toMatchObject({ by: A.id });
    fake.hold(B);
    await open('/list/todo');
    expect(within('I’ve got this')).toBeUndefined();
    expect(row('call the landlord')?.innerHTML).toContain('Robin has this one');
  });
});

describe('private lists', () => {
  it('hand over everything that hangs on them, so the partner can finish what I once undid', async () => {
    await open('/new');
    await tap(/^To-dos|To-do/, () => document.querySelector('[role=radiogroup]'));
    await type('Name', 'Party');
    await tap('Just me');
    await tap('Create');
    await add('order cake');
    await tick('order cake');
    await tick('order cake');
    const id = fake.all(COLL.lists).find((l) => l.private)!.id;
    expect(fake.all(COLL.history)).toHaveLength(1);
    await open(`/list/${id}/settings`);
    await tap(/^Share with/);
    await tap('Share it');
    await until(() => !fake.all(COLL.lists).find((l) => l.id === id)?.private);
    expect(fake.all('us-lists').filter((d) => d.private)).toEqual([]);
    fake.hold(B);
    await open(`/list/${id}`);
    await tick('order cake');
    expect(items('order cake')[0]).toMatchObject({ done: true, doneBy: B.id });
  });

  it('do not share themselves later when there was no signal', async () => {
    await open('/new');
    await type('Name', 'Surprise');
    await tap('Just me');
    await tap('Create');
    await add('candles');
    const id = fake.all(COLL.lists).find((l) => l.private)!.id;
    await open(`/list/${id}/settings`);
    fake.online(false);
    await tap(/^Share with/);
    await tap('Share it');
    await until(() => text().includes('Sharing needs a connection'));
    await until(() => within(/^Share with/) && !within(/^Share with/)?.hasAttribute('disabled'));
    await open('/');
    fake.online(true);
    await settle(200);
    expect(fake.all('us-lists').filter((d) => d.coll !== COLL.history && !d.private).map((d) => d.id).sort()).toEqual(['groceries', 'todo']);
  });

  it('copy a to-do list with its days, and without what is finished', async () => {
    await open('/list/todo');
    await add('post parcel today 9am, old thing');
    await tick('old thing');
    await open('/list/todo/settings');
    await tap('Duplicate as a private list');
    await until(() => fake.all(COLL.items).some((d) => d.private));
    const copies = fake.all(COLL.items).filter((d) => d.private).map((d) => d.data as unknown as ItemDoc);
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({ title: 'post parcel', due: '2026-12-25', time: '09:00' });
  });

  it('stay on one phone until they are shared, whole', async () => {
    await open('/new');
    await tap(/^Checklist|Checklist/, () => document.querySelector('[role=radiogroup]'));
    await type('Name', 'Surprise');
    await tap('Just me');
    await tap('Create');
    await add('candles, playlist');
    const id = fake.all(COLL.lists).find((l) => l.private)!.id;
    expect(fake.all(COLL.items).every((d) => d.private)).toBe(true);
    fake.hold(B);
    await open('/');
    expect(text()).not.toContain('Surprise');
    await open(`/list/${id}`);
    expect(text()).toContain('This list has drifted off');
    fake.hold(A);
    await open(`/list/${id}/settings`);
    fake.online(false);
    await tap(/^Share with/);
    await tap('Share it');
    await until(() => text().includes('Sharing needs a connection'));
    expect(fake.all(COLL.lists).find((l) => l.id === id)?.private).toBe(true);
    fake.online(true);
    await until(() => !within('Share it'));
    await tap(/^Share with/);
    await tap('Share it');
    await until(() => !fake.all(COLL.lists).find((l) => l.id === id)?.private);
    expect(fake.all(COLL.items).some((d) => d.private)).toBe(false);
    expect(inbox()).toHaveLength(0);
  });
});

describe('packing', () => {
  it('scales, sorts into panes, archives, and starts from last time', async () => {
    await open('/new/packing');
    await type('Where to', 'Seal Bay');
    await tap(/Beach/);
    expect(text()).toMatch(/\d+ things, scaled for 2 nights/);
    await type('Start from', '');
    await tap('Create');
    await add('socks, kite @us');
    await until(() => row('socks')?.textContent?.includes('×3'));
    expect(row('kite')).toBeNull();
    await tap(/^Ours/);
    await tap('I’ll bring it');
    await tick('kite');
    await tap(/^Mine/);
    await tick('socks');
    await until(() => text().includes('All packed'));
    await tap('Archive this trip');
    await until(() => text().includes('Archived · 1'));
    await open('/new/packing');
    await tap(/Beach/);
    await until(() => text().includes('Like last time: Seal Bay'));
    expect(text()).toContain('2 things, scaled for 2 nights');
  });
});

describe('templates and handovers', () => {
  it('saves a list and starts another from it', async () => {
    await open('/list/groceries');
    await add('rice, 2 lemons');
    await tap('List options');
    await tap('Save as template');
    await tap('Save');
    await open('/templates');
    await until(() => text().includes('2 things'));
    await tap('Use Groceries');
    await tap('Create');
    await until(() => row('lemons'));
    expect(row('lemons')?.textContent).toContain('×2');
    expect(fake.all(COLL.lists)).toHaveLength(3);
  });

  it('takes things in from another feature', async () => {
    await open('/');
    const { handoff } = await import('@/kits/us-common-kit');
    await act(async () => handoff({ to: 'us-lists', action: 'add-items', draft: { listKind: 'groceries', items: ['tomatoes', 'basil', 'salt'] } }));
    await until(() => text().includes('Add 3 things'));
    await tap('Leave out salt');
    await tap('Add 2 things');
    await until(() => row('basil'));
    expect(row('tomatoes')).not.toBeNull();
    expect(row('salt')).toBeNull();
  });
});

describe('alone, away and offline', () => {
  it('shows nothing that needs a partner before there is one', async () => {
    fake.reset({ solo: true });
    await open('/list/todo');
    await add('water plants today');
    expect(within('I’ve got this')).toBeUndefined();
    await tap('List options');
    expect(within('Send a flare')).toBeUndefined();
    await open('/new');
    expect(text()).not.toContain('Just me');
    await open('/list/groceries');
    await add('rice');
    await rest();
    await tap(/Heading out/);
    await until(() => document.querySelector('[data-tile="rice"]'));
    expect(text()).not.toContain('Last call');
  });

  it('says it once when there is no signal, and keeps working', async () => {
    await open('/list/groceries');
    fake.online(false);
    await until(() => text().includes('Everything you do here will sync.'));
    await add('rice');
    expect(row('rice')).not.toBeNull();
  });

  it('gives the home card one live line', async () => {
    await open('/list/groceries');
    await add('rice, 2 lemons');
    await open('', 'Widget');
    expect(text()).toContain('2 to get');
    expect(text()).toContain('Rice');
  });
});
