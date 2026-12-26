import { describe, expect, it, vi } from 'vitest';
import { PUSH_CLIENT_CONFIG, PUSH_PREF } from '../config';
import { applicationKey } from '../logic/payload';
import { createOfferStore } from '../offers';
import { createPushStore } from '../store';
import { createFakePushPlatform, FAKE_KEY, OTHER_KEY } from '../testing';
import type { FakePlatformOptions } from '../testing';

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;

function setup(options: FakePlatformOptions = {}) {
  const phone = createFakePushPlatform(options);
  const clock = { now: T0 };
  const store = createPushStore({ ...phone, now: () => clock.now });
  return { phone, clock, store };
}
/** A phone that has said yes and is registered. */
async function on(options: FakePlatformOptions = {}) {
  const s = setup(options);
  await s.store.prepare();
  await s.store.ask();
  s.phone.calls.length = 0;
  return s;
}

describe('ask', () => {
  it('granted: subscribes with the 65-byte key, registers and remembers', async () => {
    const { phone, store } = setup();
    const subscribe = vi.spyOn(phone.device, 'subscribe');
    await store.prepare();
    expect(store.get()).toMatchObject({ state: 'not-asked', key: 'ready', worker: 'ready' });
    expect(await store.ask()).toBe('subscribed');
    expect(subscribe.mock.calls[0]![0]).toBeInstanceOf(Uint8Array);
    expect(subscribe.mock.calls[0]![0]).toHaveLength(65);
    expect(phone.registered).toEqual([{ endpoint: 'https://push.invalid/1', keys: { p256dh: 'p', auth: 'a' }, platform: 'ios', tz: 'Europe/Lisbon' }]);
    expect(phone.pref(PUSH_PREF.registeredAt)).toBe(T0);
    expect(phone.pref(PUSH_PREF.optOut)).toBe(false);
  });

  it('the phone\'s question is reached synchronously, before anything else', async () => {
    const { phone, store } = setup();
    await store.prepare();
    phone.calls.length = 0;
    void store.ask();
    expect(phone.calls).toEqual(['requestPermission']); // same tick as the tap: nothing was awaited first
  });

  it('denied and dismissed', async () => {
    const no = setup({ answer: 'denied' });
    await no.store.prepare();
    expect(await no.store.ask()).toBe('denied');
    expect(no.store.get().state).toBe('denied');
    const shrug = setup({ answer: 'default' });
    await shrug.store.prepare();
    expect(await shrug.store.ask()).toBe('not-asked');
    expect(shrug.phone.registered).toEqual([]);
  });

  it('server out of reach: lapsed, and the next check finishes the job without asking', async () => {
    const { phone, store } = setup({ register: 'offline' });
    await store.prepare();
    expect(await store.ask()).toBe('lapsed');
    phone.options.register = 'ok';
    phone.calls.length = 0;
    await store.healthCheck();
    expect(store.get().state).toBe('subscribed');
    expect(phone.calls).toEqual(['PUT sub']);
  });

  it('server refuses the subscription: it is dropped here too', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { phone, store } = setup({ register: 'refused' });
    await store.prepare();
    expect(await store.ask()).toBe('lapsed');
    expect(phone.live()).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('never reaches the prompt where asking is impossible', async () => {
    for (const options of [{ standalone: false }, { capable: false }, { key: 'none' as const }, { permission: 'denied' as const }, { worker: false }]) {
      const { phone, store } = setup(options);
      await store.prepare();
      const before = store.get().state;
      expect(await store.ask()).toBe(before);
      expect(phone.calls).not.toContain('requestPermission');
    }
  });
});

describe('the server key', () => {
  it('no keys on the server: unsupported, nothing throws', async () => {
    const { phone, store } = setup({ key: 'none' });
    await store.healthCheck();
    expect(store.get()).toMatchObject({ state: 'unsupported', key: 'none' });
    expect(phone.calls).toEqual(['GET key']);
  });
  it('its answer is told without waiting for the service worker', async () => {
    const { phone, store } = setup({ key: 'none', standalone: false });
    phone.device.ready = () => new Promise(() => undefined);
    void store.prepare();
    await vi.waitFor(() => expect(store.get()).toMatchObject({ state: 'needs-install', key: 'none' }));
  });
  it('is cached for a day, and the cache survives being out of range', async () => {
    const { phone, clock, store } = await on();
    await store.healthCheck();
    expect(phone.calls).not.toContain('GET key');
    clock.now += DAY;
    phone.options.key = 'offline';
    await store.healthCheck();
    expect(phone.calls).toContain('GET key');
    expect(store.get()).toMatchObject({ state: 'subscribed', key: 'ready' });
  });
  it('out of range with nothing cached says so', async () => {
    const { store } = setup({ key: 'offline' });
    await store.prepare();
    expect(store.get()).toMatchObject({ key: 'offline', capable: true });
  });
});

describe('healthCheck', () => {
  it('a dropped subscription is made again without any question', async () => {
    const { phone, store } = await on();
    phone.loseSubscription();
    await store.healthCheck();
    expect(phone.calls).toEqual(['subscribe', 'PUT sub']);
    expect(store.get().state).toBe('subscribed');
  });
  it('a rotated key: unsubscribe, subscribe, register', async () => {
    const { phone, clock, store } = await on();
    clock.now += DAY;
    phone.options.key = OTHER_KEY;
    await store.healthCheck();
    expect(phone.calls).toEqual(['GET key', 'unsubscribe', 'subscribe', 'PUT sub']);
    expect([...new Uint8Array(phone.live()!.serverKey!)]).toEqual([...applicationKey(OTHER_KEY)!]);
    expect(store.get().state).toBe('subscribed');
  });
  it('registers again after a day (the server may have lost the row) and after a change of time zone, not in between', async () => {
    const { phone, clock, store } = await on();
    await store.healthCheck();
    expect(phone.calls).toEqual([]);
    phone.options.tz = 'America/New_York';
    await store.healthCheck();
    expect(phone.registered.at(-1)!.tz).toBe('America/New_York');
    phone.calls.length = 0;
    clock.now += PUSH_CLIENT_CONFIG.health.reRegisterMs + 1;
    await store.healthCheck();
    expect(phone.calls).toEqual(['GET key', 'PUT sub']);
  });
  it('switched off here: leaves everything alone', async () => {
    const { phone, store } = await on();
    await store.disable();
    phone.calls.length = 0;
    await store.healthCheck();
    expect(phone.calls).toEqual([]);
    expect(store.get().state).toBe('not-asked');
  });
  it('permission taken away in the system settings: the server row goes', async () => {
    const { phone, store } = await on();
    phone.setPermission('denied');
    await store.healthCheck();
    expect(phone.calls).toEqual(['DELETE sub']);
    expect(phone.pref(PUSH_PREF.endpointHash)).toBe('');
    expect(store.get().state).toBe('denied');
  });
  it('a browser tab beside the installed app never switches the app off', async () => {
    const { phone, store } = await on({ platform: 'android' });
    phone.options.standalone = false;
    await store.healthCheck();
    expect(store.get().state).toBe('needs-install');
    expect(phone.calls).toEqual([]);
    phone.options.standalone = true;
    await store.healthCheck();
    expect(store.get().state).toBe('subscribed');
  });
  it('a worker that is slow to start does not lose the registration', async () => {
    const { phone, store } = await on();
    phone.options.worker = false;
    await store.healthCheck();
    expect(store.get().state).toBe('unsupported');
    expect(phone.calls).toEqual([]);
  });
});

describe('start-up', () => {
  it('trusts the mark until it has looked, so nothing flashes "lapsed"', async () => {
    const { phone, clock } = await on();
    const next = createPushStore({ ...phone, now: () => clock.now }); // the app was closed and opened again
    expect(next.get().state).toBe('subscribed');
    phone.loseSubscription();
    phone.options.register = 'offline';
    await next.prepare();
    expect(next.get().state).toBe('lapsed');
  });
});

describe('disable and forget', () => {
  it('off: unsubscribed, row deleted, badge cleared; on again needs a tap but no question', async () => {
    const { phone, store } = await on();
    await store.disable();
    expect(phone.calls).toEqual(['unsubscribe', 'DELETE sub', 'badge:0']);
    expect(store.get().state).toBe('not-asked');
    phone.options.answer = 'denied'; // would show if the phone really asked again
    expect(await store.ask()).toBe('subscribed');
  });
  it('a check that is already running cannot switch it on again', async () => {
    const { phone, store } = await on();
    phone.loseSubscription();
    const check = store.healthCheck();
    await store.disable();
    await check;
    expect(phone.live()).toBeNull();
    expect(store.get().state).toBe('not-asked');
  });
  it('signing out drops the subscription but keeps the choice', async () => {
    const { phone, store } = await on();
    await store.forget();
    expect(phone.live()).toBeNull();
    expect(phone.pref(PUSH_PREF.optOut)).toBe(false);
    phone.calls.length = 0;
    await store.forget();
    expect(phone.calls).toEqual([]);
    await store.healthCheck(); // the next person to sign in here
    expect(store.get().state).toBe('subscribed');
  });
});

describe('badge and listeners', () => {
  it('caps at 99 and treats odd numbers as none', () => {
    const { phone, store } = setup();
    for (const [n, shown] of [[3, 3], [250, 99], [0, 0], [-2, 0], [Number.NaN, 0], [2.7, 2]] as const) {
      store.setBadge(n);
      expect(phone.badge()).toBe(shown);
    }
    store.clearShown();
    expect(phone.calls.slice(-2)).toEqual(['badge:0', 'closeShown']);
  });
  it('tells listeners about real changes only', async () => {
    const { store } = setup();
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    await store.prepare();
    const n = heard.mock.calls.length;
    expect(n).toBeGreaterThan(0);
    await store.prepare();
    expect(heard).toHaveBeenCalledTimes(n);
    stop();
    await store.ask();
    expect(heard).toHaveBeenCalledTimes(n);
  });
});

describe('the offer chip', () => {
  function offers(state: 'not-asked' | 'denied' = 'not-asked') {
    const phone = createFakePushPlatform();
    const clock = { now: T0 };
    const later: { fn: () => void; ms: number }[] = [];
    const s = { state: state as 'not-asked' | 'denied' | 'subscribed' };
    const store = createOfferStore({ prefs: phone.prefs, now: () => clock.now, state: () => s.state, later: (fn, ms) => later.push({ fn, ms }) });
    return { phone, clock, later, s, store, here: () => ({ path: '/', hasPartner: true }) };
  }
  it('appears 1.5 s after a turn went out, once per session, and counts once', () => {
    const { store, later, phone, here } = offers();
    store.turnHandedOver(here);
    expect(later.map((l) => l.ms)).toEqual([1500]);
    expect(store.get().chip).toBe(false);
    later[0]!.fn();
    expect(store.get().chip).toBe(true);
    store.chipShown();
    store.chipShown();
    expect(phone.pref(PUSH_PREF.offers)).toEqual({ count: 1, lastAt: T0 });
    store.dismiss();
    expect(store.get()).toEqual({ chip: false, sheet: false });
    store.turnHandedOver(here);
    expect(later).toHaveLength(1);
  });
  it('the sheet behind the chip is the same offer; one opened elsewhere is its own; settings never counts', () => {
    const { store, later, phone, here } = offers();
    store.turnHandedOver(here);
    later[0]!.fn();
    store.chipShown();
    store.open();
    expect(store.get()).toEqual({ chip: false, sheet: true });
    store.closeSheet();
    expect(phone.pref(PUSH_PREF.offers)).toMatchObject({ count: 1 });
    store.sheetOpened('settings');
    expect(phone.pref(PUSH_PREF.offers)).toMatchObject({ count: 1 });
    store.sheetOpened('paired');
    expect(phone.pref(PUSH_PREF.offers)).toMatchObject({ count: 2 });
  });
  it('looks again when the delay is over', () => {
    const { store, later, s, here } = offers();
    store.turnHandedOver(here);
    s.state = 'subscribed';
    later[0]!.fn();
    expect(store.get().chip).toBe(false);
  });
  it('stays away when asking is impossible or the last offer is fresh', () => {
    const denied = offers('denied');
    denied.store.turnHandedOver(denied.here);
    expect(denied.later).toHaveLength(0);
    const fresh = offers();
    fresh.phone.prefs.set(PUSH_PREF.offers, { count: 1, lastAt: T0 - DAY });
    fresh.store.turnHandedOver(fresh.here);
    expect(fresh.later).toHaveLength(0);
    expect(fresh.store.allowed({ moment: 'paired', path: '/', hasPartner: true })).toBe(false);
    fresh.clock.now += 6 * DAY;
    expect(fresh.store.allowed({ moment: 'paired', path: '/', hasPartner: true })).toBe(true);
  });
});

it('the fake key is not anybody\'s', () => expect(FAKE_KEY).not.toBe(OTHER_KEY));
