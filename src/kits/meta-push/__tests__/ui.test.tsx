// @vitest-environment happy-dom
// The sheet, the chip and the duties, driven by taps on the fake phone.
import { act } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFS, NOTIFY_CONFIG } from '@/core/notify';
import { PUSH_CLIENT_CONFIG } from '../config';
import { startPushDuties } from '../duties';
import { createPushStore } from '../store';
import { createFakePushPlatform } from '../testing';
import type { FakePlatformOptions } from '../testing';
import { ExplainerView } from '../ui/PushExplainerSheet';
import { OfferChipView } from '../ui/PushOfferChip';
import { StateCardView } from '../ui/PushStateCard';
import type { PushMoment } from '../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 20_000 }); // the first render on a busy machine is slow
const T0 = 1_800_000_000_000;
let root: Root | null = null;

const mount = async (el: ReactElement): Promise<void> => {
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root!.render(el));
};
beforeEach(() => void vi.useFakeTimers());
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
  vi.useRealTimers();
});
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const button = (name: string): HTMLButtonElement => {
  const all = [...document.querySelectorAll('button')];
  const hit = all.find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name);
  if (!hit) throw new Error(`no button "${name}" among ${all.map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`);
  return hit;
};
const tap = (name: string) => act(async () => button(name).click());
const text = () => document.body.textContent ?? '';
const phase = () => document.querySelector('[data-phase]')?.getAttribute('data-phase');

async function sheet(options: FakePlatformOptions = {}, over: { moment?: PushMoment; partner?: string | null; quiet?: Partial<typeof DEFAULT_PREFS.quietHours> } = {}) {
  const phone = createFakePushPlatform(options);
  const store = createPushStore({ ...phone, now: () => T0 });
  const done = vi.fn();
  await mount(
    <ExplainerView moment={over.moment ?? 'first-turn'} onDone={done} store={store} platform={phone.device.platform} look={null}
      partner={over.partner === undefined ? 'Alex' : over.partner} quietHours={{ ...DEFAULT_PREFS.quietHours, ...over.quiet }} />,
  );
  return { phone, store, done };
}

describe('PushExplainerSheet', () => {
  it('promises exactly what the config enforces, and my own quiet hours', async () => {
    await sheet({}, { quiet: { start: '22:15', end: '07:30' } });
    const rows = [...document.querySelectorAll('li')].map((li) => li.textContent ?? '');
    const { budget } = NOTIFY_CONFIG;
    const numbers = (row: string) => (row.match(/\d+/g) ?? []).map(Number);
    expect(rows).toHaveLength(4);
    expect(numbers(rows[0]!)).toEqual([budget.touchPushPerDay]);
    expect(numbers(rows[1]!)).toEqual([budget.turnPushGapMs / 3_600_000, budget.turnPushPerDay]);
    expect(numbers(rows[2]!)).toEqual([budget.appPushPerDay, budget.appPushPerWeek]);
    expect(rows[3]).toMatch(/(10:15|22:15).*(7:30)/);
    expect(document.querySelector('h2')?.textContent).toBe("Your move is on its way to Alex. Want a wave when it's your turn again?");
  });
  it('says so when quiet hours are off, and never names a partner who is not there', async () => {
    await sheet({}, { quiet: { on: false }, partner: null, moment: 'paired' });
    expect(text()).toContain('Quiet hours are off.');
    expect(document.querySelector('h2')?.textContent).toBe('Want to hear when something washes up for you?');
    expect(text()).not.toMatch(/null|undefined|\{/);
  });
  it('the sheet is announced by what it says, not by its button', async () => {
    const name = () => document.querySelector('[role="dialog"]')?.getAttribute('aria-label');
    await sheet({ answer: 'denied' });
    expect(name()).toBe(document.querySelector('h2')!.textContent);
    await tap('Turn on nudges');
    await pass(50);
    expect(name()).toBe('No problem. Everything still lands in Bottle Post.');
  });
  it('closed while the phone is asking: the answer given meanwhile is the one that counts', async () => {
    const { done } = await sheet({ delayMs: 100 });
    await pass(200);
    await tap('Turn on nudges');
    await act(async () => void document.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await pass(400);
    expect(done.mock.calls).toEqual([['subscribed']]);
  });
  it('a yes: asks, lights up, closes itself', async () => {
    const { phone, done } = await sheet({ delayMs: 50 });
    await pass(100);
    await tap('Turn on nudges');
    expect(phase()).toBe('asking');
    expect(button('Turn on nudges').disabled).toBe(true);
    expect(document.querySelector('[aria-live]')?.textContent).toBe('Your phone is asking now.');
    await pass(200);
    expect(phase()).toBe('on');
    expect(phone.registered).toHaveLength(1);
    await pass(PUSH_CLIENT_CONFIG.sheetAutoCloseMs + 300);
    expect(done.mock.calls).toEqual([['subscribed']]);
  });
  it('"Not now" and Escape are the same quiet answer', async () => {
    const one = await sheet();
    await tap('Not now');
    await pass(400);
    expect(one.done.mock.calls).toEqual([['not-asked']]);
    expect(one.phone.calls).toEqual(['GET key']);
    await act(async () => root?.unmount());
    document.body.innerHTML = '';

    const two = await sheet();
    await act(async () => void document.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await pass(400);
    expect(two.done.mock.calls).toEqual([['not-asked']]);
  });
  it('a no from the phone: the calm way back', async () => {
    const { done } = await sheet({ answer: 'denied' });
    await tap('Turn on nudges');
    await pass(50);
    expect(phase()).toBe('denied');
    expect([...document.querySelectorAll('ol li')].map((li) => li.textContent)).toEqual(['1Open Settings', '2Notifications, then Otter Half', '3Switch on Allow Notifications']);
    await tap('Got it');
    await pass(400);
    expect(done.mock.calls).toEqual([['denied']]);
  });
  it('the question was waved away: closes without a word', async () => {
    const { done } = await sheet({ answer: 'default' });
    await tap('Turn on nudges');
    await pass(400);
    expect(done.mock.calls).toEqual([['not-asked']]);
  });
  it('allowed, but the server did not answer', async () => {
    const { done } = await sheet({ register: 'offline' });
    await tap('Turn on nudges');
    await pass(50);
    expect(text()).toContain('Almost there.');
    await tap('Got it');
    await pass(400);
    expect(done.mock.calls).toEqual([['lapsed']]);
  });
  it('out of range with no key: the button waits and the sheet says why', async () => {
    const { phone } = await sheet({ key: 'offline' });
    expect(button('Turn on nudges').disabled).toBe(true);
    expect(text()).toContain('At sea.');
    await tap('Turn on nudges');
    expect(phone.calls).not.toContain('requestPermission');
  });
  it.each([
    [{ key: 'none' }, 'unsupported', 'Notifications are not part of this Raft yet.'],
    [{ worker: false }, 'unsupported', "This phone's browser can't do notifications."],
    [{ capable: false }, 'unsupported', "This phone's browser can't do notifications."],
    [{ standalone: false }, 'needs-install', 'on your Home Screen'],
    [{ permission: 'denied' }, 'denied', 'Everything still lands in Bottle Post.'],
  ] as const)('where asking is impossible there is one card and one button: %o', async (options, state, line) => {
    const { done } = await sheet(options);
    await pass(10);
    expect(phase()).toBe(state);
    expect(text()).toContain(line);
    expect(text()).not.toContain('Turn on nudges');
    await tap('Got it');
    await pass(400);
    expect(done.mock.calls).toEqual([[state]]);
  });
});

describe('the card in the Locker', () => {
  const card = async (options: FakePlatformOptions = {}, before?: (s: ReturnType<typeof createPushStore>) => Promise<unknown>) => {
    const phone = createFakePushPlatform(options);
    const store = createPushStore({ ...phone, now: () => T0 });
    await before?.(store);
    const onTurnOn = vi.fn();
    const onInstall = vi.fn();
    await mount(<StateCardView store={store} platform={phone.device.platform} onTurnOn={onTurnOn} onInstall={onInstall} />);
    await pass(0);
    return { phone, store, onTurnOn, onInstall };
  };
  const kind = () => document.querySelector('[data-kind]')?.getAttribute('data-kind');
  const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent);
  const yes = async (s: ReturnType<typeof createPushStore>) => {
    await s.prepare();
    await s.ask();
  };

  it('"Turn on" opens the explanation and never asks the phone itself', async () => {
    const { phone, onTurnOn } = await card();
    expect(kind()).toBe('not-asked');
    await tap('Turn on');
    expect(onTurnOn).toHaveBeenCalledOnce();
    expect(phone.calls).toEqual(['GET key']);
  });
  it('turns off on this phone', async () => {
    const { phone } = await card({}, yes);
    expect(text()).toContain('On for this phone.');
    await tap('Turn off on this phone');
    await pass(0);
    expect(phone.live()).toBeNull();
    expect(kind()).toBe('not-asked');
  });
  it('denied: the steps, and a look again when they are done', async () => {
    const { phone } = await card({ permission: 'denied' });
    expect(document.querySelectorAll('ol li')).toHaveLength(3);
    phone.options.permission = 'granted';
    await tap("I've changed it");
    await pass(0);
    expect(kind()).toBe('subscribed');
  });
  it('a half-made connection is tried once by itself, then by a tap', async () => {
    const { phone } = await card({ register: 'offline' }, yes);
    expect(kind()).toBe('lapsed');
    expect(phone.calls.filter((c) => c === 'PUT sub')).toHaveLength(2);
    expect(text()).toContain('Not connected yet.'); // nothing is running, so nothing says that it is
    expect(text()).not.toContain('Reconnecting');
    phone.options.register = 'ok';
    await tap('Try again');
    await pass(0);
    expect(kind()).toBe('subscribed');
  });
  it('says "reconnecting" only while it is', async () => {
    const { phone } = await card({ register: 'offline' }, yes);
    let answer = (_: 'offline') => undefined as void;
    phone.transport.register = () => new Promise((resolve) => { answer = resolve; });
    await tap('Try again');
    expect(text()).toContain('Reconnecting');
    await act(async () => answer('offline'));
    await pass(0);
    expect(text()).toContain('Not connected yet.');
  });
  it('a browser tab is shown the way to the Home Screen', async () => {
    const { onInstall } = await card({ standalone: false });
    await tap('Show me how');
    expect(onInstall).toHaveBeenCalledOnce();
  });
  it.each([
    [{ key: 'none' }, 'no-server', []],
    [{ key: 'none', standalone: false }, 'no-server', []],
    [{ capable: false }, 'unsupported', []],
    [{ worker: false }, 'unsupported', []],
    [{ key: 'offline' }, 'offline', ['Try again']],
  ] as const)('says whose fault it is: %o', async (options, want, offered) => {
    await card(options);
    expect(kind()).toBe(want);
    expect(buttons()).toEqual(offered);
  });
});

describe('PushOfferChip', () => {
  const chip = async () => {
    const onMore = vi.fn();
    const onLeave = vi.fn();
    await mount(<OfferChipView onMore={onMore} onLeave={onLeave} />);
    return { onMore, onLeave, el: document.querySelector('[role="status"]')! };
  };
  it('leaves by itself after twelve seconds', async () => {
    const { onLeave } = await chip();
    await pass(11_900);
    expect(onLeave).not.toHaveBeenCalled();
    await pass(100);
    await pass(160);
    expect(onLeave).toHaveBeenCalledOnce();
  });
  it('waits while it is touched, and takes no focus of its own', async () => {
    const { onLeave, el } = await chip();
    expect(el.contains(document.activeElement)).toBe(false);
    await act(async () => void el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await pass(30_000);
    expect(onLeave).not.toHaveBeenCalled();
    await act(async () => void el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
    await pass(12_000);
    await pass(160);
    expect(onLeave).toHaveBeenCalledOnce();
  });
  it('"Tell me more" opens the sheet, the cross lets it go', async () => {
    const { onMore, onLeave } = await chip();
    await tap('Tell me more');
    expect(onMore).toHaveBeenCalledOnce();
    await tap('Close');
    await pass(200);
    expect(onLeave).toHaveBeenCalledOnce();
  });
});

describe('the duties while the app runs', () => {
  const look = (visibility: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { value: visibility, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  async function running(options: FakePlatformOptions = {}) {
    const phone = createFakePushPlatform(options);
    const clock = { now: T0 };
    const store = createPushStore({ ...phone, now: () => clock.now });
    await store.prepare();
    await store.ask();
    phone.calls.length = 0;
    const worker = new EventTarget();
    Object.defineProperty(navigator, 'serviceWorker', { value: worker, configurable: true });
    const openPath = vi.fn();
    look('visible');
    const stop = startPushDuties({ store, device: phone.device, transport: phone.transport, now: () => clock.now, openPath });
    await vi.advanceTimersByTimeAsync(0);
    return { phone, clock, store, worker, openPath, stop };
  }
  it('clears the badge and shown notifications on start and on every return, and never raises the badge', async () => {
    const { phone, stop } = await running();
    expect(phone.calls).toEqual(['fg:true', 'badge:0', 'closeShown']);
    phone.calls.length = 0;
    look('hidden');
    look('visible');
    expect(phone.calls).toEqual(['fg:false', 'fg:true', 'badge:0', 'closeShown']);
    stop();
  });
  it('says every twenty seconds that someone is looking, only while they are', async () => {
    const { phone, stop } = await running();
    phone.calls.length = 0;
    await vi.advanceTimersByTimeAsync(41_000);
    expect(phone.calls).toEqual(['fg:true', 'fg:true']);
    look('hidden');
    phone.calls.length = 0;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(phone.calls).toEqual([]);
    stop();
    look('visible');
    expect(phone.calls).toEqual(['fg:false']);
  });
  it('checks its health after half an hour away, and at once when the subscription has gone', async () => {
    const { phone, clock, store, stop } = await running();
    const check = vi.spyOn(store, 'healthCheck');
    look('hidden');
    clock.now += PUSH_CLIENT_CONFIG.health.minHiddenMs - 1;
    look('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(check).not.toHaveBeenCalled();
    look('hidden');
    clock.now += PUSH_CLIENT_CONFIG.health.minHiddenMs;
    look('visible');
    expect(check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(0);
    look('hidden');
    phone.loseSubscription();
    look('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(check).toHaveBeenCalledTimes(2);
    expect(store.get().state).toBe('subscribed');
    stop();
  });
  it('finishes a half-made registration when the phone is back in range, and hears about permission changes', async () => {
    const { phone, store, stop } = await running({ register: 'offline' });
    expect(store.get().state).toBe('lapsed');
    phone.options.register = 'ok';
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().state).toBe('subscribed');
    phone.setPermission('denied');
    await vi.advanceTimersByTimeAsync(0);
    expect(store.get().state).toBe('denied');
    stop();
  });
  it('a tapped notification opens its place, and only a place in this app', async () => {
    const { worker, openPath, stop } = await running();
    const say = (data: unknown) => worker.dispatchEvent(new MessageEvent('message', { data }));
    say({ type: 'push-open', url: `${location.origin}/?n=b.k-1` });
    say({ type: 'push-open', url: 'https://elsewhere.example/x' });
    say({ type: 'something-else', url: '/x' });
    say(null);
    expect(openPath.mock.calls).toEqual([['/?n=b.k-1'], ['/inbox']]);
    stop();
  });
});
