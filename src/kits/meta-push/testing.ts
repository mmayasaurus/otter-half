// Fakes of the two seams for the tests and the demo page. Never imported by the app.
import type { LiveSubscription, Permission, PrefStore, PushDevice, PushTransport, SubscriptionBody } from './platform';
import type { PushPlatform } from './types';

/** A syntactically valid VAPID public key (65 bytes, uncompressed point) that belongs to nobody. */
export const FAKE_KEY = `B${'A'.repeat(86)}`;
export const OTHER_KEY = `B${'E'.repeat(86)}`;

export interface FakePlatformOptions {
  platform?: PushPlatform;
  standalone?: boolean;
  capable?: boolean;
  worker?: boolean;
  permission?: Permission;
  /** What the phone's own question will answer. */
  answer?: Permission;
  key?: string | 'none' | 'offline';
  /** What the server says to a registration. */
  register?: 'ok' | 'refused' | 'offline';
  tz?: string;
  /** How long each step takes; 0 keeps to plain promises. */
  delayMs?: number;
}

export function createFakePushPlatform(options: FakePlatformOptions = {}) {
  const o = { platform: 'ios', standalone: true, capable: true, worker: true, permission: 'default', answer: 'granted', key: FAKE_KEY, register: 'ok', tz: 'Europe/Lisbon', delayMs: 0, ...options } as Required<FakePlatformOptions>;
  const calls: string[] = [];
  const stored = new Map<string, unknown>();
  const registered: SubscriptionBody[] = [];
  const permissionWatchers = new Set<() => void>();
  let live: LiveSubscription | null = null;
  let endpoints = 0;
  let badge = 0;
  const wait = (): Promise<void> => (o.delayMs > 0 ? new Promise((r) => setTimeout(r, o.delayMs)) : Promise.resolve());

  const device: PushDevice = {
    platform: o.platform,
    standalone: () => o.standalone,
    hasServiceWorker: () => o.capable,
    hasPushManager: () => o.capable,
    hasNotification: () => o.capable,
    permission: () => o.permission,
    requestPermission: async () => {
      calls.push('requestPermission');
      await wait();
      if (o.permission === 'default') o.permission = o.answer;
      return o.permission;
    },
    ready: async () => o.worker,
    subscription: async () => live,
    subscribe: async (key) => {
      calls.push('subscribe');
      if (o.permission !== 'granted') throw new Error('not allowed');
      live ??= { endpoint: `https://push.invalid/${++endpoints}`, p256dh: 'p', auth: 'a', serverKey: key.slice().buffer };
      return live;
    },
    unsubscribe: async () => {
      calls.push('unsubscribe');
      live = null;
    },
    timeZone: () => o.tz,
    onPermissionChange: (fn) => {
      permissionWatchers.add(fn);
      return () => {
        permissionWatchers.delete(fn);
      };
    },
    setBadge: (count) => {
      badge = count;
      calls.push(`badge:${count}`);
    },
    closeShown: async () => {
      calls.push('closeShown');
    },
  };
  const transport: PushTransport = {
    key: async () => {
      calls.push('GET key');
      await wait();
      return o.key === 'none' || o.key === 'offline' ? o.key : { key: o.key };
    },
    register: async (body) => {
      calls.push('PUT sub');
      await wait();
      if (o.register === 'ok') registered.push(body);
      return o.register;
    },
    unregister: async () => {
      calls.push('DELETE sub');
    },
    foreground: (on) => {
      calls.push(`fg:${on}`);
    },
    signals: async () => [],
  };
  const prefs: PrefStore = {
    get: <T,>(key: string, fallback: T): T => (stored.has(key) ? (stored.get(key) as T) : fallback),
    set: (key, value) => {
      stored.set(key, value);
    },
  };
  return {
    device, transport, prefs, calls, registered, options: o,
    pref: (key: string): unknown => stored.get(key),
    badge: () => badge,
    live: () => live,
    /** iOS drops subscriptions without telling anyone. */
    loseSubscription: () => {
      live = null;
    },
    setPermission: (p: Permission) => {
      o.permission = p;
      for (const fn of permissionWatchers) fn();
    },
  };
}
