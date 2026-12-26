// @vitest-environment happy-dom
// The real screens over the real kits and services, on an in-memory Raft (testing/raft.ts).
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));

import { go } from '@/core/nav';
import { settings } from '@/core/services';
import { STAPLES, findItems, purchase, sendGift, toggleWish } from '@/kits/pet-goods-kit';
import App from './App';
import { COPY } from './content/copy';
import { PENDING, WRAPPED } from './hooks/wrap';
import { db, hold, idOf, raft, reset, setOnline } from './testing/raft';

const NOON = new Date(2027, 0, 14, 12).getTime();
const TODAY = '2027-01-14';
const DISH = 'decor-scallop-dish';
const ROPE = 'ring-rope';
const M = '/f/pet-market';
let root: Root;
let host: HTMLElement;
let warnings: unknown[][] = [];

// Each test opens the whole app several times. One that is cut off keeps running and spoils all that follow.
vi.setConfig({ testTimeout: 60_000 });
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
// happy-dom reports a cancelled animation as an unhandled rejection; browsers do not (Web Animations: `finished` is
// marked as handled). Without `animate`, motion uses its scripted path, which is just as good for these tests.
Reflect.deleteProperty(Element.prototype, 'animate');
const settle = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
/** Puts the app away, then hands the phone over. */
async function pass(who: 0 | 1): Promise<void> {
  await act(async () => { root.unmount(); });
  root = createRoot(host);
  hold(who);
}
async function open(path: string): Promise<void> {
  await act(async () => { root.unmount(); });
  root = createRoot(host);
  go(path);
  await act(async () => { root.render(<App />); });
  await settle();
}
const text = (): string => document.body.textContent ?? '';
const buttons = (): HTMLButtonElement[] => [...document.querySelectorAll('button')];
const button = (name: string | RegExp): HTMLButtonElement | undefined => buttons().find((b) => {
  const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
  return typeof name === 'string' ? label === name : name.test(label);
});
async function tap(name: string | RegExp, ms?: number): Promise<void> {
  const b = button(name);
  if (!b) throw new Error(`no button ${String(name)} among: ${buttons().map((x) => x.getAttribute('aria-label') ?? x.textContent).join(' | ')}`);
  await act(async () => { b.click(); });
  await settle(ms);
}
const cards = (): string[] => [...document.querySelectorAll('[data-item]')].map((e) => e.getAttribute('data-item') ?? '');
const shells = (): number => Number(/has (\d+) Shell/.exec(document.querySelector('[data-testid="wallet"]')?.getAttribute('aria-label') ?? '')?.[1]);
const setting = (key: string): unknown => settings.getMine<unknown>(key, null);

beforeEach(() => {
  reset(NOON);
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] });
  warnings = [];
  vi.spyOn(console, 'error').mockImplementation((...a) => { warnings.push(a); });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(warnings).toEqual([]);
});

describe('the stall', () => {
  it('shows one dated table of eight, the same to both, and notes what was seen', async () => {
    await open(M);
    expect(text()).toContain('Thursday 14 January');
    const mine = cards();
    expect(mine).toHaveLength(8);
    expect(db.get('pet-market.days', TODAY)?.data.seen.slice().sort()).toEqual([...mine].sort());
    await pass(1);
    await open(M);
    expect(cards()).toEqual(mine);
  });
  it('gives each of us one welcome basket', async () => {
    await open(M);
    const first = shells();
    await open(M);
    expect(shells()).toBe(first);
    await pass(1);
    await open(M);
    expect(shells()).toBe(first + 30);
    await open(M);
    expect(shells()).toBe(first + 30);
  });
  it('lays one fresh table per person, keeps the earlier ones and never repeats a thing', async () => {
    await open(M);
    const first = cards();
    await tap(COPY.stall.ask);
    const second = cards();
    expect(second).toHaveLength(8);
    expect(second.some((id) => first.includes(id))).toBe(false);
    expect(text()).toContain(COPY.stall.asked);
    await pass(1);
    await open(M);
    expect(cards()).toEqual(second);
    await tap(COPY.stall.ask);
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(3);
    expect(button(COPY.stall.ask)).toBeUndefined();
    expect(Object.keys(db.get('pet-market.days', TODAY)?.data.fresh)).toHaveLength(2);
  });
  it('turns to the new day by itself', async () => {
    await open(`${M}?table=1`);
    vi.setSystemTime(NOON + 86_400_000);
    raft.time = NOON + 86_400_000;
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
    await settle();
    expect(text()).toContain('Friday 15 January');
    expect(window.location.search).toBe('');
  });
});

describe('alone, offline and lost', () => {
  it('opens every screen without a partner', async () => {
    reset(NOON, false);
    await open(M);
    expect(cards()).toHaveLength(8);
    await tap(COPY.stall.ask);
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
    await open(`${M}/wishes?who=partner`);
    expect(text()).toContain(COPY.wishes.gate);
    await open(`${M}/gift/${DISH}`);
    expect(text()).toContain(COPY.wishes.gate);
    await open(`${M}/item/${DISH}`);
    expect(button(/^Get it for me/)).toBeDefined();
    expect(button(/^Wrap it for/)).toBeUndefined();
  });
  it('disables buying offline and says so, but hearts still work', async () => {
    await open(`${M}/item/${DISH}`);
    await act(async () => { setOnline(false); });
    await settle();
    expect(text()).toContain(COPY.offlineBuy);
    expect(button(/^Get it for me/)?.disabled).toBe(true);
    await tap(/^Wish for the/);
    expect(button(/, on your wishes/)?.getAttribute('aria-pressed')).toBe('true');
  });
  it('knows its way back from an unknown thing and from half a path', async () => {
    await open(`${M}/item/never-heard-of-it`);
    expect(text()).toContain(COPY.unknown);
    await tap(COPY.back);
    expect(window.location.pathname).toBe(M);
    await open(`${M}/item/${DISH}?from=pet-holt`);
    await act(async () => { go(`${M}/item`, { replace: true }); });
    await settle();
    expect(window.location.pathname).toBe('/f/pet-holt');
  });
  it('shows Pearl asks at the address their notice leads to', async () => {
    await open(`${M}/pearls`);
    expect(text()).toContain(COPY.asks.empty);
  });
});

/** Both baskets, then Sasha's phone in hand with Robin wishing for the dish. */
async function wished(): Promise<void> {
  await open(M);
  await pass(1);
  await open(M);
  await pass(0);
  await toggleWish(DISH);
  await pass(1);
}

describe('a gift', () => {
  it('goes from a wish to a pocket, and leaves one private mark', async () => {
    await wished();
    await open(`${M}/wishes?who=partner`);
    const before = shells();
    await tap(/^Wrap the/);
    expect(window.location.pathname).toBe(`${M}/gift/${DISH}`);
    await tap(/^Wrap it/, 80);
    await tap(COPY.gift.skip);
    expect(text()).toContain(COPY.gift.sentNow);
    expect(setting(WRAPPED)).toEqual({ [DISH]: { day: TODAY, wish: true } });
    await tap(COPY.back);
    expect(shells()).toBe(before - 20);
    await open(`${M}/wishes?who=partner`);
    expect(text()).toContain('You wrapped this on 14 January.');
    await pass(0);
    await open(`${M}/wishes`);
    expect(document.querySelector(`[data-testid="wish-${DISH}"]`)).not.toBeNull();
    await open(M);
    expect(text()).toContain(COPY.stall.pocket);
  });

  const parcels = (): number => db.list('pet-goods-kit.gifts').length;
  it('is finished on the next visit when the app closed after paying, without paying or sending twice', async () => {
    await wished();
    const got = await purchase(DISH, { for: 'gift' });
    if (!got.ok) throw new Error(got.reason);
    const ownedId = got.owned[0]!.id;
    await db.set('x', 'x', {}); // any write, to move the ids along
    await settings.setMine(PENDING, { itemId: DISH, deliver: { at: NOON - 5 }, note: 'hi', startedAt: NOON, ownedId, wish: true });
    raft.time = NOON + 60_000;
    await open(M);
    const left = shells();
    await settle(60);
    expect(parcels()).toBe(1);
    expect(db.list('pet-goods-kit.gifts')[0].data).toMatchObject({ deliver: 'now', note: 'hi' });
    expect(setting(PENDING)).toBeNull();
    await open(M);
    expect(parcels()).toBe(1);
    expect(shells()).toBe(left);
  });
  it('is only marked when the parcel had gone out already', async () => {
    await wished();
    const got = await purchase(DISH, { for: 'gift' });
    if (!got.ok) throw new Error(got.reason);
    const ownedId = got.owned[0]!.id;
    await sendGift({ to: idOf(0), ownedIds: [ownedId], deliver: 'now' });
    await settings.setMine(PENDING, { itemId: DISH, deliver: 'now', startedAt: NOON, ownedId, wish: true });
    raft.time = NOON + 60_000;
    await open(M);
    await settle(60);
    expect(parcels()).toBe(1);
    expect(setting(WRAPPED)).toMatchObject({ [DISH]: { wish: true } });
  });
  it('waits on the wishes page when it cannot be sent', async () => {
    await wished();
    await open(`${M}/gift/${DISH}`);
    raft.failBatch = true;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await tap(/^Wrap it/, 80);
    expect(window.location.pathname).toBe(`${M}/wishes`);
    expect(text()).toContain(COPY.wishes.stash);
    expect(parcels()).toBe(0);
    expect(setting(PENDING)).toBeNull();
  });
  it('sends whoever tries to wrap a thing for two, or one that is away, to a closer look', async () => {
    await open(M);
    const out = new Set(cards());
    for (const id of ['duo-double-hammock', ...findItems({ source: 'market', kind: 'decor' }).map((d) => d.id).filter((x) => !out.has(x) && !STAPLES.includes(x)).slice(0, 1)]) {
      await open(`${M}/gift/${id}`);
      expect(window.location.pathname).toBe(`${M}/item/${id}`);
      expect(button(/^Wrap it for/)).toBeUndefined();
    }
  });
  it('is refused with the ribbon line after three in a day', async () => {
    await open(M);
    await pass(1);
    await open(M);
    await pass(1);
    // three small things of my own go out first
    for (const id of ['scarf-kelp-frond', 'decor-reed-mat', 'decor-holdfast-stool']) {
      const mine = db.list('pet-goods-kit.owned').find((d: any) => d.data.owner === idOf(1) && d.data.itemId === id);
      await sendGift({ to: idOf(0), ownedIds: [mine.id], deliver: 'now' });
    }
    await open(`${M}/gift/${DISH}`);
    expect(text()).toContain(COPY.gift.ribbon);
    expect(button(/^Wrap it/)?.disabled).toBe(true);
  });
});

describe('buying', () => {
  it('takes a confirm step, lowers the wallet and closes the second purchase of a wearable', async () => {
    await open(M);
    await open(`${M}/item/${ROPE}`);
    const before = shells();
    expect(button(/^For the Raft/)).toBeUndefined();
    await tap(/^Get it for me/);
    expect(shells()).toBe(before);
    await tap('Bring it home', 1100);
    expect(shells()).toBe(before - 25);
    expect(text()).toContain(COPY.bought.mine);
    await tap(COPY.bought.later);
    expect(text()).toContain(COPY.item.wardrobe);
    expect(button(/^Get it for me/)).toBeUndefined();
  });
  it('says exactly how much is missing', async () => {
    await open(`${M}/item/${DISH}`);
    expect(document.querySelector('[data-testid="short"]')?.textContent).toBe(COPY.short(20, 'shells'));
    expect(button(/^For the Raft/)).toBeDefined();
  });
});
