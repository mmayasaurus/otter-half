// @vitest-environment happy-dom
// The real sheets and cards over the two-phone test server: every state somebody can end up in.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Phone, World } from '../testkit';

const t = vi.hoisted(() => ({
  phone: null as unknown as Phone, world: null as unknown as World, online: true, paired: true, mode: 'open',
  subs: new Set<() => void>(), worn: {} as Record<string, string>, equipped: [] as [string, string | null][], toasts: [] as string[],
}));

vi.mock('@/core/sdk', async (original) => {
  const { useReducer, useEffect } = await import('react');
  const useTick = (): void => {
    const [, tick] = useReducer((n: number) => n + 1, 0);
    useEffect(() => { t.subs.add(tick); return () => { t.subs.delete(tick); }; }, []);
  };
  const people = () => [t.phone.deps.me(), t.paired ? t.phone.deps.partner() : null].filter(Boolean);
  const session = () => ({ status: 'ready', me: t.phone.deps.me(), partner: t.paired ? t.phone.deps.partner() : null, space: { id: 'raft', members: people() } });
  let last: { key: string; value: unknown } = { key: '', value: null };
  const useSession = () => {
    useTick();
    const key = `${t.phone.deps.me()?.id}${t.paired}`;
    if (last.key !== key) last = { key, value: session() };
    return last.value;
  };
  return {
    ...(await original<object>()), useSession, useMembers: () => people(), usePartner: () => session().partner, useMe: () => session().me,
    useConnection: () => { useTick(); return { online: t.online, syncing: false, pendingWrites: 0 }; },
    useCollection: (coll: string) => { useTick(); return { docs: t.phone.deps.db.list(coll), loading: false }; },
    now: () => t.world.clock.now,
  };
});
vi.mock('@/core/services', async (original) => ({
  ...(await original<object>()), useWallet: () => t.world.wallet, useToday: () => t.phone.deps.today(), useSpaceSetting: () => [t.mode, async () => undefined],
}));
vi.mock('../store/live', () => ({ get goods() { return t.phone.goods; }, PEARL_SETTING: 'pet.pearlSpending', asPearlMode: (v: unknown) => (v === 'ask-first' ? 'ask-first' : 'open') }));
vi.mock('@/kits/pet-otter-kit', async (original) => ({
  ...(await original<object>()), useMyOtter: () => ({ look: { worn: t.worn } }), Otter: () => null, OtterAvatar: () => null, playOtterCall: () => undefined,
  equip: async (slot: string, id: string | null) => { t.equipped.push([slot, id]); },
}));
vi.mock('@/core/ui', async (original) => ({ ...(await original<object>()), toast: (m: string) => { t.toasts.push(m); return () => undefined; } }));

const { BuySheet } = await import('../ui/BuySheet');
const { GiftSheet } = await import('../ui/GiftSheet');
const { GiftReveal } = await import('../ui/GiftReveal');
const { PocketTray } = await import('../ui/PocketTray');
const { AskCard } = await import('../ui/AskCard');
const { WishButton } = await import('../ui/WishButton');
const { useAsks, useInventory, useWishes, useWrappable } = await import('../store/hooks');
const { createWorld } = await import('../testkit');

// Whole sheets with their art: a busy machine needs more than five seconds, and a test cut off half-way upsets the next.
vi.setConfig({ testTimeout: 60_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
const start = async (opts: { paired?: boolean; shells?: number; pearls?: number; mode?: 'open' | 'ask-first' } = {}): Promise<void> => {
  t.world = createWorld(opts);
  Object.assign(t, { phone: t.world.a, online: true, paired: opts.paired ?? true, mode: opts.mode ?? 'open', worn: {}, equipped: [], toasts: [] });
  await t.world.a.goods.boot.ready();
  if (opts.paired !== false) await t.world.b.goods.boot.ready();
};
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; });

const settle = async (ms = 30): Promise<void> => {
  await act(async () => { await new Promise((r) => { setTimeout(r, ms); }); for (const s of [...t.subs]) s(); });
};
const show = async (node: ReactNode): Promise<void> => { await act(async () => root.render(node)); await settle(); };
const text = (): string => document.body.textContent ?? '';
const button = (name: string | RegExp): HTMLButtonElement => {
  const all = [...document.querySelectorAll<HTMLButtonElement>('button')];
  const label = (b: HTMLButtonElement): string => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim();
  const hit = all.find((b) => (typeof name === 'string' ? label(b) === name : name.test(label(b))));
  if (!hit) throw new Error(`no button ${String(name)} among: ${all.map(label).join(' | ')}`);
  return hit;
};
const press = async (name: string | RegExp, ms?: number): Promise<void> => { const b = button(name); await act(async () => b.click()); await settle(ms); };
const off = (name: string | RegExp): boolean => button(name).disabled || button(name).getAttribute('aria-disabled') === 'true';
const nothing = (): void => undefined;

describe('BuySheet', () => {
  it('is ready, buys, and says so before it closes', async () => {
    await start();
    const done = vi.fn();
    const close = vi.fn();
    await show(<BuySheet itemId="decor-fog-bell" open onClose={close} onDone={done} />);
    expect(text()).toContain('Leaves the purse at 860 Shells');
    expect(text()).toContain('For Sam');
    expect(text()).not.toContain('A gift for Sam'); // too long next to two other choices
    await press('Bring it home');
    expect(text()).toContain('The Fog Bell is home.');
    expect(text()).not.toContain('Get another');
    expect(() => button(/Fog Bell off your wishes|Wish for/)).toThrow();
    await settle(1000);
    expect(done).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
    expect(close).toHaveBeenCalledOnce();
    expect(t.world.wallet.shells).toBe(860);
  });
  it('can be put away at once when it is home, and tells the caller once', async () => {
    await start();
    const done = vi.fn();
    const close = vi.fn();
    await show(<BuySheet itemId="hat-limpet" open onClose={close} onDone={done} />);
    await press('Bring it home');
    await press('Done');
    await settle(1000);
    expect(done).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });
  it('offers another of decor, and gifts instead of a second hat', async () => {
    await start();
    await show(<BuySheet itemId="hat-limpet" open onClose={nothing} />);
    expect(text()).toContain('A gift for Sam');
    await t.phone.goods.purchases.purchase('decor-fog-bell');
    await t.phone.goods.purchases.purchase('hat-limpet');
    await show(<BuySheet itemId="decor-fog-bell" open onClose={nothing} />);
    expect(text()).toContain('You have one.');
    expect(off('Get another')).toBe(false);
    await show(<BuySheet itemId="hat-limpet" open onClose={nothing} />);
    expect(off('Already yours')).toBe(true);
    await press('Gift one to Sam');
    expect(off('Wrap it up')).toBe(false);
  });
  it('counts what is short, waits for a signal, and does not sell what is found', async () => {
    await start({ shells: 128 });
    await show(<BuySheet itemId="decor-fog-bell" open onClose={nothing} />);
    expect(text()).toContain("12 more Shells and it's yours.");
    expect(off('Bring it home')).toBe(true);
    expect(button('Wish for the Fog Bell')).toBeTruthy();
    t.online = false;
    await settle();
    expect(text()).toContain('The market needs a signal. Your Shells are safe.');
    await show(<BuySheet itemId="decor-lantern-tree" open onClose={nothing} />);
    expect(text()).toContain("This one isn't sold.");
  });
  it('invites a partner for things made for two', async () => {
    await start({ paired: false });
    await show(<BuySheet itemId="duo-raft-knot" open onClose={nothing} />);
    expect(text()).toContain('This one is made for two otters.');
    await show(<BuySheet itemId="decor-fog-bell" open onClose={nothing} />);
    expect(text()).not.toContain('A gift for');
  });
  it('asks first, then waits; the other phone can say yes from the same sheet', async () => {
    await start({ mode: 'ask-first' });
    await show(<BuySheet itemId="duo-raft-knot" open onClose={nothing} />);
    await press('Ask Sam');
    expect(text()).toContain('Asked. It will wait on the shelf.');
    expect(t.world.spends).toEqual([]);
    t.phone = t.world.b;
    await show(<BuySheet key="b" itemId="duo-raft-knot" open onClose={nothing} />);
    expect(text()).toContain('Robin spotted this too.');
    await press('Yes, bring it home');
    expect(t.world.spends).toHaveLength(1);
  });
  it('comes back to ready when something breaks', async () => {
    await start();
    t.world.hooks.beforeSpend = () => { throw new Error('boom'); };
    await show(<BuySheet itemId="decor-fog-bell" open onClose={nothing} />);
    await press('Bring it home');
    expect(t.toasts).toEqual(["That didn't go through. Nothing was spent."]);
    expect(off('Bring it home')).toBe(false);
    expect(t.world.wallet.shells).toBe(1000);
  });
  it('goes on to the parcel for a gift, and closes only after that', async () => {
    await start();
    const close = vi.fn();
    await show(<BuySheet itemId="hat-limpet" open onClose={close} allowFor={['gift']} />);
    await press('Wrap it up', 400);
    expect(close).not.toHaveBeenCalled();
    expect(button(/^Limpet Cap/).getAttribute('aria-pressed')).toBe('true');
    expect(text()).toContain('3 parcels left today');
    await press('Send it off', 500);
    expect(text()).toContain("Tucked into Sam's pocket.");
    await press('Done');
    expect(close).toHaveBeenCalledOnce();
    expect(t.world.b.goods.cache.gifts()).toHaveLength(1);
  });
});

describe('GiftSheet', () => {
  it('takes a worn thing off when it is wrapped', async () => {
    await start();
    await t.phone.goods.purchases.purchase('hat-limpet');
    t.worn = { head: 'hat-limpet' };
    await show(<GiftSheet open onClose={nothing} />);
    await press(/^Limpet Cap/);
    expect(text()).toContain("You're wearing this. It comes off when you wrap it.");
    await press('A rainy day');
    expect(text()).toContain("You won't be told when. That's the point.");
    await press('Send it off', 500);
    expect(t.equipped).toEqual([['head', null]]);
    expect(text()).toContain('Tucked away for a rainy day.');
    expect(t.world.notices).toEqual([]);
  });
  it('says when a timed one arrives', async () => {
    await start();
    await show(<GiftSheet open onClose={nothing} preset={['g.memberA.decor-reed-mat']} />);
    await press('Pick a time');
    await press('Send it off', 500);
    expect(text()).toMatch(/It will arrive tomorrow at (9 am|09:00)\./);
  });
  it('waits for a partner before it wraps anything', async () => {
    await start({ paired: false });
    await show(<GiftSheet open onClose={nothing} />);
    expect(text()).toContain('A parcel needs somebody to go to.');
    expect(text()).toContain('Wrapping opens up as soon as your partner has joined.');
    expect(text()).not.toContain('A parcel for');
  });
  it('stops at three things, and at three parcels a day', async () => {
    await start();
    await show(<GiftSheet open onClose={nothing} />);
    const things = [...document.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')];
    expect(things.length).toBeGreaterThanOrEqual(3);
    for (const id of ['decor-reed-mat', 'decor-holdfast-stool']) await t.phone.goods.gifts.sendGift({ to: 'memberB', ownedIds: [`g.memberA.${id}`], deliver: 'rainy-day' });
    await t.phone.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.keep-smooth-pebble'], deliver: 'rainy-day' });
    await settle();
    expect(text()).toContain('Three parcels today already.');
    expect(off('Send it off')).toBe(true);
  });
  it('has somewhere to go when there is nothing to wrap', async () => {
    await start();
    t.phone.deps.db.list('pet-goods-kit.owned').forEach((d) => { if (d.id.startsWith('g.memberA')) void t.phone.deps.db.del(d.coll, d.id); });
    await settle();
    await show(<GiftSheet open onClose={nothing} ctx={{ link: '/f/pet-market' }} />);
    expect(text()).toContain('Nothing to wrap yet.');
    expect(button('To the market')).toBeTruthy();
    // a ready-made app path, not one inside the feature the sheet is shown in
    await press('To the market');
    expect(window.location.pathname).toBe('/f/pet-market');
    window.history.replaceState(null, '', '/');
  });
});

describe('something handed out without a signal', () => {
  it('is on the shelf at once, and can be wrapped once it has arrived', async () => {
    await start();
    const Mine = (): ReactNode => <><p id="mine">{useInventory({ kind: 'keepsake' }).map((o) => `${o.itemId}:${o.inUse ?? '-'}`).join()}</p><p id="wrap">{useWrappable().map((w) => w.item.itemId).join()}</p></>;
    const at = (id: string): string => document.getElementById(id)?.textContent ?? '';
    await show(<Mine />);
    t.phone.setOnline(false);
    const { id } = await t.phone.goods.inventory.grantItem('keep-echo-shell', { to: 'memberA', via: 'voyage' });
    await settle();
    expect(at('mine')).toContain('keep-echo-shell:-');
    expect(at('wrap')).not.toContain('keep-echo-shell');
    await t.phone.goods.inventory.markInUse(id, 'holt');
    await settle();
    expect(at('mine')).toContain('keep-echo-shell:holt');
    await t.phone.goods.inventory.markInUse(id, null);
    t.phone.setOnline(true);
    await settle();
    expect(at('mine')).toContain('keep-echo-shell:-');
    expect(at('wrap')).toContain('keep-echo-shell');
  });
});

describe('PocketTray and GiftReveal', () => {
  it('opens a parcel, shows the note, and thanks once', async () => {
    await start();
    const gift = await t.world.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], note: 'Dry paws.', deliver: 'now' });
    t.phone = t.world.b;
    const open = vi.fn();
    await show(<PocketTray onOpen={open} />);
    await press('A parcel from Robin');
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: gift.id, state: 'in-pocket' }));
    expect(t.world.cleared).toContain(`pet-goods-kit:gift:${gift.id}`);
    const use = vi.fn();
    await show(<GiftReveal giftId={gift.id} open onClose={nothing} onUse={use} />);
    expect(text()).toContain('From Robin');
    expect(text()).not.toContain('Dry paws.');
    await press('Untie it', 800);
    expect(text()).toContain('Dry paws.');
    expect(text()).toContain('Reed Mat');
    await press('Find it a spot');
    expect(use).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'decor-reed-mat' }));
    await press(/Nose boop/);
    expect(text()).toContain('Nose boop sent.');
    expect(() => button(/Happy spin/)).toThrow();
  });
  it('is quiet about a rainy-day parcel, and lets it wait', async () => {
    await start();
    const gift = await t.world.a.goods.gifts.sendGift({ to: 'memberB', ownedIds: ['g.memberA.decor-reed-mat'], deliver: 'rainy-day' });
    await t.world.b.goods.gifts.releaseRainy();
    t.phone = t.world.b;
    const close = vi.fn();
    await show(<GiftReveal giftId={gift.id} open onClose={close} />);
    expect(text()).toContain('Tucked away for a day like this.');
    await press('Keep it for later');
    expect(close).toHaveBeenCalledOnce();
    expect(t.world.b.goods.gifts.view(gift.id)?.state).toBe('in-pocket');
  });
});

describe('AskCard and WishButton', () => {
  const Asks = (): ReactNode => { const { incoming, outgoing } = useAsks(); return [...incoming, ...outgoing].map((a) => <AskCard key={a.id} ask={a} />); };
  it('answers from the other phone, softly', async () => {
    await start({ mode: 'ask-first' });
    await t.phone.goods.purchases.purchase('duo-tandem-float');
    await show(<Asks />);
    expect(text()).toContain("A yes from Sam brings it home.");
    t.phone = t.world.b;
    await show(<Asks key="b" />);
    expect(text()).toContain('Robin spotted this. Shall we?');
    await press('Not this tide');
    expect(() => button('Not this tide')).toThrow();
    t.phone = t.world.a;
    await show(<Asks key="a" />);
    expect(text()).toContain('Saving this one for later');
  });
  it('offers only wishes that make room, and says nothing about a parcel on its way', async () => {
    await start();
    const b = t.world.b;
    for (const id of ['decor-anemone-cushion', 'hat-limpet', 'decor-float-ring', 'decor-tiny-sled']) {
      await b.goods.wishes.toggleWish(id);
      if (id !== 'decor-anemone-cushion') continue;
      const buy = await t.phone.goods.purchases.purchase(id, { for: 'gift' });
      await t.phone.goods.gifts.sendGift({ to: 'memberB', ownedIds: [buy.ok ? buy.owned[0]!.id : ''], deliver: 'rainy-day' });
    }
    t.phone = b;
    await show(<WishButton itemId="decor-fog-bell" />);
    await press('Wish for the Fog Bell');
    expect(text()).toContain('Limpet Cap');
    expect(text()).not.toContain('Anemone Cushion');
    await press(/Limpet Cap/);
    expect(button('Take the Fog Bell off your wishes')).toBeTruthy();
  });
  it('swaps a wish when the shelf is full', async () => {
    await start();
    for (const id of ['hat-limpet', 'decor-float-ring', 'decor-tiny-sled']) await t.phone.goods.wishes.toggleWish(id);
    const Mine = (): ReactNode => useWishes('memberA').join();
    await show(<><WishButton itemId="decor-fog-bell" /><p id="mine"><Mine /></p></>);
    await press('Wish for the Fog Bell');
    expect(text()).toContain('Three wishes on the shelf. Swap one out?');
    await press(/Limpet Cap/);
    expect(document.getElementById('mine')?.textContent?.split(',').sort()).toEqual(['decor-float-ring', 'decor-fog-bell', 'decor-tiny-sled']);
    expect(button('Take the Fog Bell off your wishes').getAttribute('aria-pressed')).toBe('true');
  });
});
