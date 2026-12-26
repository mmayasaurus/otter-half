// The push state machine of one phone: derive, ask, repair, switch off (spec 4.1 to 4.5). Works only against the
// seams of platform.ts, so every path is tested with fakes.
import { PUSH_CLIENT_CONFIG, PUSH_PREF } from './config';
import { applicationKey, fnv1a, sameBytes } from './logic/payload';
import { derivePushState } from './logic/state';
import type { LiveSubscription, PrefStore, PushDevice, PushTransport } from './platform';
import type { PushState } from './types';

/** What this phone knows about the server's key. */
export type KeyStatus = 'loading' | 'ready' | 'offline' | 'none';

export interface PushSnapshot {
  state: PushState;
  key: KeyStatus;
  /** This browser has all the parts push needs; only the server or a missing worker can still say no. */
  capable: boolean;
  /** 'ready' means a tap on "Turn on nudges" has nothing to wait for; 'missing' that no push can ever be shown. */
  worker: 'looking' | 'ready' | 'missing';
}

export interface PushStore {
  get(): PushSnapshot;
  subscribe(fn: () => void): () => void;
  /** Load what the tap handler needs into memory: the key and the service worker. */
  prepare(): Promise<void>;
  ask(): Promise<PushState>;
  disable(): Promise<void>;
  healthCheck(): Promise<void>;
  /** The session on this phone ended: drop the subscription here without touching the person's choice. */
  forget(): Promise<void>;
  setBadge(count: number): void;
  /** The app is on screen: clear the icon badge and any notification still showing. */
  clearShown(): void;
}

interface CachedKey { key: string; at: number }

export interface PushStoreDeps {
  device: PushDevice;
  transport: PushTransport;
  prefs: PrefStore;
  now(): number;
}

export function createPushStore({ device, transport, prefs, now }: PushStoreDeps): PushStore {
  const listeners = new Set<() => void>();
  let live: LiveSubscription | null = null;
  let workerReady: boolean | null = null; // null = not looked yet
  let looked = false;
  let keyStatus: KeyStatus = cachedKey() ? 'ready' : 'loading';
  let queue: Promise<unknown> = Promise.resolve();

  function cachedKey(): CachedKey | null {
    const k = prefs.get<CachedKey | null>(PUSH_PREF.key, null);
    return k && typeof k.key === 'string' && typeof k.at === 'number' && applicationKey(k.key) ? k : null;
  }

  const endpointHash = (): string => prefs.get<string>(PUSH_PREF.endpointHash, '');
  const optedOut = (): boolean => prefs.get<boolean>(PUSH_PREF.optOut, false) === true;
  const capable = (): boolean => device.hasServiceWorker() && device.hasPushManager() && device.hasNotification();

  function derive(): PushSnapshot {
    return {
      state: derivePushState({
        platform: device.platform,
        standalone: device.standalone(),
        hasServiceWorker: device.hasServiceWorker() && workerReady !== false,
        hasPushManager: device.hasPushManager(),
        hasNotification: device.hasNotification(),
        serverReady: keyStatus === 'ready',
        permission: device.permission(),
        optedOut: optedOut(),
        // Before the first look at the subscription, trust the mark: no flash of "lapsed" at start-up.
        hasSubscription: looked ? live !== null : endpointHash() !== '',
        registered: looked ? live !== null && fnv1a(live.endpoint) === endpointHash() : endpointHash() !== '',
      }),
      key: keyStatus,
      capable: capable(),
      worker: workerReady === null ? 'looking' : workerReady ? 'ready' : 'missing',
    };
  }

  let snapshot = derive();

  function publish(): PushState {
    const next = derive();
    const same = next.state === snapshot.state && next.key === snapshot.key && next.capable === snapshot.capable && next.worker === snapshot.worker;
    if (!same) {
      snapshot = next;
      for (const fn of [...listeners]) fn();
    }
    return next.state;
  }

  /** One at a time: a health check must never re-subscribe behind a "Turn off". */
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.then(job, job);
    queue = run.catch(() => undefined);
    return run;
  }

  async function refreshKey(): Promise<void> {
    const cached = cachedKey();
    if (cached && now() - cached.at < PUSH_CLIENT_CONFIG.health.keyMaxAgeMs && keyStatus !== 'none') {
      keyStatus = 'ready';
      return;
    }
    const answer = await transport.key();
    if (answer === 'none') keyStatus = 'none';
    else if (answer === 'offline') keyStatus = cached ? 'ready' : 'offline';
    else if (applicationKey(answer.key)) {
      prefs.set<CachedKey>(PUSH_PREF.key, { key: answer.key, at: now() });
      keyStatus = 'ready';
    } else keyStatus = 'none';
  }

  function currentKey(): Uint8Array<ArrayBuffer> | null {
    const cached = cachedKey();
    return cached ? applicationKey(cached.key) : null;
  }

  async function lookAround(): Promise<void> {
    if (capable()) {
      workerReady = await device.ready();
      live = workerReady ? await device.subscription().catch(() => null) : null;
    } else live = null;
    looked = true;
  }

  async function register(sub: LiveSubscription): Promise<void> {
    const tz = device.timeZone();
    const answer = await transport.register({
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh, auth: sub.auth },
      platform: device.platform,
      tz,
    });
    if (answer === 'ok') {
      prefs.set(PUSH_PREF.endpointHash, fnv1a(sub.endpoint));
      prefs.set(PUSH_PREF.registeredAt, now());
      prefs.set(PUSH_PREF.tz, tz);
      return;
    }
    if (answer === 'refused') {
      console.warn('[meta-push] the server refused this subscription');
      await device.unsubscribe().catch(() => undefined);
      live = null;
      prefs.set(PUSH_PREF.endpointHash, '');
    }
    // offline: the next health check finishes the job
  }

  /** Permission is granted and wanted: make sure a subscription for the current key exists. */
  async function subscribeNow(): Promise<boolean> {
    const key = currentKey();
    if (!key) return false;
    looked = true;
    try {
      live = await device.subscribe(key);
      return true;
    } catch {
      live = null;
      return false;
    }
  }

  async function dropServerRow(): Promise<void> {
    if (!endpointHash()) return;
    prefs.set(PUSH_PREF.endpointHash, '');
    await transport.unregister().catch(() => undefined);
  }

  async function check(): Promise<void> {
    await refreshKey();
    await lookAround();
    const state = publish();
    if (state !== 'subscribed' && state !== 'lapsed') {
      // Only a person's "no" removes the row. A browser tab ('needs-install') on Android shares its storage and its
      // subscription with the installed app, and 'unsupported' can be a worker that is merely slow to start.
      if (state === 'denied' || state === 'not-asked') await dropServerRow();
      publish();
      return;
    }
    const key = currentKey();
    if (live && key && live.serverKey && !sameBytes(live.serverKey, key)) {
      await device.unsubscribe().catch(() => undefined); // the server's key was rotated
      live = null;
    }
    if (!live && !(await subscribeNow())) {
      publish();
      return;
    }
    const stale =
      fnv1a(live!.endpoint) !== endpointHash() ||
      now() - prefs.get<number>(PUSH_PREF.registeredAt, 0) > PUSH_CLIENT_CONFIG.health.reRegisterMs ||
      prefs.get<string>(PUSH_PREF.tz, '') !== device.timeZone();
    if (stale) await register(live!);
    publish();
  }

  return {
    get: () => snapshot,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    async prepare() {
      // The key's answer is told at once: the wait for a service worker that never comes takes seconds.
      await Promise.all([refreshKey().then(publish), lookAround()]);
      publish();
    },
    ask() {
      const before = publish();
      if (before === 'unsupported' || before === 'needs-install' || before === 'denied') return Promise.resolve(before);
      // Nothing may come before this line: iOS only shows its prompt while the tap is still "fresh".
      const answer = device.requestPermission();
      return (async () => {
        const permission = await answer.catch(() => device.permission());
        if (permission !== 'granted') {
          publish();
          return permission === 'denied' ? 'denied' : 'not-asked';
        }
        prefs.set(PUSH_PREF.optOut, false);
        return inTurn(async () => {
          if (await subscribeNow()) await register(live!);
          return publish();
        });
      })();
    },
    disable() {
      prefs.set(PUSH_PREF.optOut, true);
      publish();
      return inTurn(async () => {
        await device.unsubscribe().catch(() => undefined);
        live = null;
        await dropServerRow();
        device.setBadge(0);
        publish();
      });
    },
    healthCheck: () => inTurn(check),
    forget: () =>
      inTurn(async () => {
        if (!endpointHash() && !live) return;
        await device.unsubscribe().catch(() => undefined);
        live = null;
        prefs.set(PUSH_PREF.endpointHash, '');
        device.setBadge(0);
        publish();
      }),
    setBadge: (count) => device.setBadge(Number.isFinite(count) && count > 0 ? Math.min(Math.floor(count), PUSH_CLIENT_CONFIG.badgeMax) : 0),
    clearShown() {
      device.setBadge(0);
      void device.closeShown();
    },
  };
}
