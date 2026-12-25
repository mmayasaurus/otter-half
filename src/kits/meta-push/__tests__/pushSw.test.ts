// Runs public/push-sw.js in a fake worker scope: it must always show something, and read exactly like parsePushData.
import { describe, expect, it, vi } from 'vitest';
import source from '../public/push-sw.js?raw';
import { parsePushData } from '../logic/payload';

const ORIGIN = 'https://raft.example';

interface FakeWindow { visibilityState: string; focus(): Promise<unknown>; postMessage(m: unknown): void }

function scope(windows: FakeWindow[] = [], badge = true) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const self = {
    location: { origin: ORIGIN },
    navigator: badge ? { setAppBadge: vi.fn(async () => undefined), clearAppBadge: vi.fn(async () => undefined) } : {},
    registration: { showNotification: vi.fn(async (_title: string, _options: Record<string, unknown>) => undefined) },
    clients: { matchAll: vi.fn(async () => windows), openWindow: vi.fn(async () => undefined) },
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      handlers[type] = fn;
    },
  };
  new Function('self', source)(self);
  const fire = async (type: string, event: object): Promise<void> => {
    const waits: Promise<unknown>[] = [];
    handlers[type]!({ ...event, waitUntil: (p: Promise<unknown>) => waits.push(p) });
    expect(waits).toHaveLength(1);
    await Promise.all(waits);
  };
  return { self, push: (data: object | null) => fire('push', { data }), click: (data: unknown) => {
    const close = vi.fn();
    return fire('notificationclick', { notification: { close, data } }).then(() => close);
  } };
}
const text = (value: string) => ({ text: () => value });
const payload = (n: object, top: object = {}) => JSON.stringify({ web_push: 8030, notification: { title: 'Hello', navigate: `${ORIGIN}/?n=a1`, tag: 'a1', ...n }, ...top });

describe('push', () => {
  it('shows the message, then sets the badge', async () => {
    const { self, push } = scope();
    await push(text(payload({ body: 'There' }, { app_badge: 4 })));
    expect(self.registration.showNotification.mock.calls).toEqual([
      ['Hello', { body: 'There', tag: 'a1', renotify: true, data: { url: `${ORIGIN}/?n=a1` }, icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', lang: 'en' }],
    ]);
    expect(self.navigator.setAppBadge).toHaveBeenCalledWith(4);
  });
  it('a zero clears the badge; no badge support is fine', async () => {
    const { self, push } = scope();
    await push(text(payload({}, { app_badge: 0 })));
    expect(self.navigator.clearAppBadge).toHaveBeenCalledOnce();
    const plain = scope([], false);
    await plain.push(text(payload({}, { app_badge: 2 })));
    expect(plain.self.registration.showNotification).toHaveBeenCalledOnce();
  });
  it.each([
    ['an empty event', null],
    ['text that is not JSON', text('hello')],
    ['JSON without the marker', text('{"notification":{"title":"x","navigate":"/"}}')],
    ['another origin', text(payload({ navigate: 'https://elsewhere.example/' }))],
    ['data that cannot be read', { text: () => { throw new Error('gone'); } }],
  ])('%s still shows exactly one bottle', async (_name, data) => {
    const { self, push } = scope();
    await push(data);
    expect(self.registration.showNotification).toHaveBeenCalledOnce();
    const [title, options] = self.registration.showNotification.mock.calls[0]!;
    expect(title).toBe('A bottle washed up');
    expect(options.data).toEqual({ url: `${ORIGIN}/inbox` });
  });
  it('reads every message exactly as parsePushData does', async () => {
    const samples: (string | null)[] = [
      null, '', 'null', '[]', '7', '{', payload({}), payload({ body: 'x'.repeat(300), title: '\u{1F9A6}'.repeat(99) }), payload({ title: '' }),
      payload({ app_badge: 2 }), payload({ app_badge: 2 }, { app_badge: 5 }), payload({}, { app_badge: -1 }), payload({}, { app_badge: 1.8 }),
      payload({ tag: undefined }), payload({ navigate: '/inbox' }), payload({ navigate: 'https://' }), payload({ body: 5, tag: 5 }),
      JSON.stringify({ web_push: 8030, notification: [] }), JSON.stringify([{ web_push: 8030 }]),
    ];
    for (const sample of samples) {
      const { self, push } = scope();
      await push(sample === null ? null : text(sample));
      const [title, options] = self.registration.showNotification.mock.calls[0]!;
      const badge = self.navigator.setAppBadge!.mock.calls as unknown as [number][];
      const cleared = self.navigator.clearAppBadge!.mock.calls.length > 0;
      const shown = {
        title, url: (options.data as { url: string }).url,
        ...(options.body === undefined ? {} : { body: options.body }),
        ...(options.tag === undefined ? {} : { tag: options.tag }),
        ...(badge[0] ? { badge: badge[0][0] } : cleared ? { badge: 0 } : {}),
      };
      expect(shown, String(sample)).toEqual(parsePushData(sample, ORIGIN));
    }
  });
});

describe('notificationclick', () => {
  const win = (visibilityState = 'hidden', focus = async (): Promise<unknown> => undefined) => ({ visibilityState, focus: vi.fn(focus), postMessage: vi.fn() });
  it('focuses the window that is open and tells it where to go', async () => {
    const hidden = win();
    const visible = win('visible');
    const { self, click } = scope([hidden, visible]);
    const close = await click({ url: `${ORIGIN}/?n=a1` });
    expect(close).toHaveBeenCalledOnce();
    expect(visible.focus).toHaveBeenCalledOnce();
    expect(visible.postMessage).toHaveBeenCalledWith({ type: 'push-open', url: `${ORIGIN}/?n=a1` });
    expect(hidden.postMessage).not.toHaveBeenCalled();
    expect(self.clients.openWindow).not.toHaveBeenCalled();
  });
  it('a refused focus still delivers the message', async () => {
    const stubborn = win('hidden', async () => { throw new Error('no'); });
    await scope([stubborn]).click({ url: `${ORIGIN}/` });
    expect(stubborn.postMessage).toHaveBeenCalledOnce();
  });
  it('opens the app when it is closed', async () => {
    const { self, click } = scope();
    await click({ url: `${ORIGIN}/?n=a1` });
    expect(self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/?n=a1`);
    await click(undefined);
    expect(self.clients.openWindow).toHaveBeenLastCalledWith(`${ORIGIN}/`);
  });
});
