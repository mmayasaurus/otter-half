// The only file of the client half that touches the browser's push APIs, the page lifecycle, @/core/sdk and
// @/core/prefs. Everything else works against the two seams below; fakes live in ./testing.ts.
import * as sdk from '@/core/sdk';
import { getPref, setPref } from '@/core/prefs';
import { platformOf } from './logic/state';
import type { PushPlatform, PushSignal } from './types';

export interface LiveSubscription {
  endpoint: string;
  /** base64url, as in PushSubscription.toJSON().keys */
  p256dh: string;
  auth: string;
  /** The key it was created with, when the browser tells. */
  serverKey: ArrayBuffer | null;
}

export type Permission = 'default' | 'granted' | 'denied';

/** This phone: permission, subscription, badge, shown notifications. */
export interface PushDevice {
  platform: PushPlatform;
  standalone(): boolean;
  hasServiceWorker(): boolean;
  hasPushManager(): boolean;
  hasNotification(): boolean;
  permission(): Permission;
  /** Must reach the system API synchronously: iOS drops the tap otherwise. */
  requestPermission(): Promise<Permission>;
  /** True once an active service worker is there to show pushes; false when none turns up. */
  ready(): Promise<boolean>;
  subscription(): Promise<LiveSubscription | null>;
  subscribe(key: Uint8Array<ArrayBuffer>): Promise<LiveSubscription>;
  unsubscribe(): Promise<void>;
  timeZone(): string;
  /** Tells when the permission changes in the system settings, where the browser can. */
  onPermissionChange(fn: () => void): () => void;
  setBadge(count: number): void;
  closeShown(): Promise<void>;
}

export interface SubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  platform: PushPlatform;
  tz: string;
}

/** The server side of push, as this phone sees it. */
export interface PushTransport {
  /** 'none' = the server has no push (no VAPID keys, or no such route); 'offline' = try again later. */
  key(): Promise<{ key: string } | 'none' | 'offline'>;
  register(body: SubscriptionBody): Promise<'ok' | 'refused' | 'offline'>;
  unregister(): Promise<void>;
  /** "I am looking at the app" (spec 4.8): to the server only, never to the partner. */
  foreground(on: boolean): void;
  signals(): Promise<PushSignal[]>;
}

export interface PrefStore {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
}

// ---- the real phone --------------------------------------------------------------------------------------

const WORKER_WAIT_MS = 4_000;

type SwitchedNavigator = Navigator & {
  standalone?: boolean;
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

const nav = (): SwitchedNavigator | null => (typeof navigator === 'undefined' ? null : (navigator as SwitchedNavigator));

let registration: ServiceWorkerRegistration | null = null;

async function worker(): Promise<ServiceWorkerRegistration | null> {
  if (registration?.active) return registration;
  const container = nav()?.serviceWorker;
  if (!container) return null;
  // `ready` never settles when nothing was registered (development builds), so it only gets a moment.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const nobody = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), WORKER_WAIT_MS);
  });
  registration = await Promise.race([container.ready.catch(() => null), nobody]);
  clearTimeout(timer);
  return registration;
}

function toLive(sub: PushSubscription | null): LiveSubscription | null {
  if (!sub) return null;
  const json = sub.toJSON();
  return {
    endpoint: sub.endpoint,
    p256dh: json.keys?.p256dh ?? '',
    auth: json.keys?.auth ?? '',
    serverKey: sub.options?.applicationServerKey ?? null,
  };
}

export const browserDevice: PushDevice = {
  platform: platformOf(nav() ?? { userAgent: '' }),
  standalone: () =>
    nav()?.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches),
  hasServiceWorker: () => Boolean(nav() && 'serviceWorker' in navigator),
  hasPushManager: () => typeof window !== 'undefined' && 'PushManager' in window,
  hasNotification: () => typeof Notification !== 'undefined',
  permission: () => (typeof Notification === 'undefined' ? 'default' : Notification.permission),
  requestPermission: () => Notification.requestPermission(),
  ready: async () => Boolean(await worker()),
  subscription: async () => toLive((await (await worker())?.pushManager?.getSubscription()) ?? null),
  subscribe: async (key) => {
    // The sheet has already waited for the worker, so nothing slow happens here after a tap.
    const reg = await worker();
    if (!reg) throw new Error('no service worker');
    return toLive(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))!;
  },
  unsubscribe: async () => {
    const sub = await (await worker())?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  },
  timeZone: () => {
    try {
      return new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  },
  onPermissionChange: (fn) => {
    let stopped = false;
    let status: PermissionStatus | null = null;
    nav()
      ?.permissions?.query({ name: 'notifications' })
      .then((s) => {
        if (stopped) return;
        status = s;
        s.addEventListener?.('change', fn);
      })
      .catch(() => undefined); // not askable here: the next return to the app looks again anyway
    return () => {
      stopped = true;
      status?.removeEventListener?.('change', fn);
    };
  },
  setBadge: (count) => {
    try {
      const n = nav();
      if (!n?.setAppBadge || !n.clearAppBadge) return;
      // A refused badge (permission, unsupported launcher) is nothing anyone needs to hear about.
      void (count > 0 ? n.setAppBadge(count) : n.clearAppBadge()).catch(() => undefined);
    } catch {
      /* no badge on this launcher */
    }
  },
  closeShown: async () => {
    try {
      const reg = registration ?? (await nav()?.serviceWorker?.getRegistration?.());
      for (const shown of (await reg?.getNotifications?.()) ?? []) shown.close();
    } catch {
      /* best effort: some browsers do not list shown notifications */
    }
  },
};

// ---- the real server -------------------------------------------------------------------------------------

type Request = <T>(method: string, path: string, opts?: { body?: unknown; auth?: boolean }) => Promise<T>;

/**
 * What the data owner is asked to export from @/core/sdk (docs/requests/meta-push--worker-endpoint.md). Until both
 * are there this phone behaves exactly as with a server that has no VAPID keys: push is 'unsupported'.
 */
interface SdkPushPorts {
  request?: Request;
  setForeground?: (on: boolean) => void;
}
const ports = sdk as unknown as SdkPushPorts;

const isOffline = (err: unknown): boolean => err instanceof sdk.OfflineError;
const statusOf = (err: unknown): number => (err instanceof sdk.ApiError ? err.status : 0);

export const sdkTransport: PushTransport = {
  key: async () => {
    if (!ports.request) return 'none';
    try {
      const answer = await ports.request<{ key?: unknown }>('GET', '/api/push/key', { auth: false });
      return typeof answer?.key === 'string' ? { key: answer.key } : 'none';
    } catch (err) {
      const status = statusOf(err);
      return status === 503 || status === 404 ? 'none' : 'offline';
    }
  },
  register: async (body) => {
    if (!ports.request) return 'offline';
    try {
      await ports.request('PUT', '/api/push/sub', { body });
      return 'ok';
    } catch (err) {
      return !isOffline(err) && statusOf(err) === 400 ? 'refused' : 'offline';
    }
  },
  unregister: async () => {
    // Best effort: an orphaned row dies on the push service's next 404 or 410.
    await ports.request?.('DELETE', '/api/push/sub').catch(() => undefined);
  },
  foreground: (on) => ports.setForeground?.(on),
  signals: async () => {
    if (!ports.request) return [];
    const answer = await ports.request<{ rows?: PushSignal[] }>('GET', '/api/push/debug');
    return Array.isArray(answer?.rows) ? answer.rows : [];
  },
};

export const devicePrefs: PrefStore = { get: getPref, set: setPref };
