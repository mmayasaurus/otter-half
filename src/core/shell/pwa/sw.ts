// Service worker registration and the "update available" flow (production builds only).
// The worker itself is public/sw.js; its header explains the messages used here.
import { useSyncExternalStore } from 'react';

export type UpdateState = 'none' | 'ready' | 'applying';

let state: UpdateState = 'none';
let registration: ServiceWorkerRegistration | null = null;
let started = false;
let lastCheck = 0;
const listeners = new Set<() => void>();

const CHECK_EVERY_MS = 10 * 60 * 1000;
const POLL_MS = 30 * 60 * 1000;

function set(next: UpdateState): void {
  if (state === next) return;
  state = next;
  listeners.forEach((fn) => fn());
}

function supported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

/** The entry script this page is running — the worker compares it with the live index.html. */
function entryScript(): string | null {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]');
  if (!el) return null;
  try {
    return new URL(el.src, window.location.href).pathname;
  } catch {
    return null;
  }
}

function loadedAssets(): string[] {
  try {
    return performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((name) => name.startsWith(window.location.origin) && new URL(name).pathname.startsWith('/assets/'));
  } catch {
    return [];
  }
}

function watchInstalling(reg: ServiceWorkerRegistration): void {
  const worker = reg.installing;
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    // A new worker finished installing while an older one still controls the page: an update is waiting.
    if (worker.state === 'installed' && navigator.serviceWorker.controller) set('ready');
  });
}

/** Ask whether a newer deploy is live. Cheap, throttled, silent when offline. */
export function checkForUpdate(force = false): void {
  if (!registration || state !== 'none') return;
  const t = Date.now();
  if (!force && t - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = t;
  void registration.update().catch(() => undefined);
  const entry = entryScript();
  if (entry) registration.active?.postMessage({ type: 'check-update', entry });
}

/** Register the service worker. Call once at start-up; does nothing in dev or where unsupported. */
export function startServiceWorker(): void {
  if (started || !import.meta.env.PROD || !supported()) return;
  started = true;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const type = (event.data as { type?: unknown } | null)?.type;
    if (type === 'update-ready' || type === 'stale-assets') set('ready');
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A waiting worker took over because the person asked for the update: reload into the new version.
    if (state === 'applying') window.location.reload();
  });

  const register = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        if (reg.waiting && navigator.serviceWorker.controller) set('ready');
        watchInstalling(reg);
        reg.addEventListener('updatefound', () => watchInstalling(reg));
        if (!hadController) {
          // First visit: hand the worker what this page already loaded so the next start works offline.
          void navigator.serviceWorker.ready.then((ready) => ready.active?.postMessage({ type: 'warm', urls: loadedAssets() }));
        }
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdate();
        });
        window.setInterval(() => checkForUpdate(), POLL_MS);
      })
      .catch(() => {
        // No service worker (private mode, unsupported browser): the app simply works online only.
        started = false;
      });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/** Switch to the new version now. */
export function applyUpdate(): void {
  set('applying');
  const waiting = registration?.waiting;
  if (waiting) {
    waiting.postMessage({ type: 'skip-waiting' });
    // Safety net: if the handover does not happen, reload anyway.
    window.setTimeout(() => window.location.reload(), 4000);
    return;
  }
  window.location.reload();
}

/** A lazy chunk failed to load — almost always because a new version replaced it. */
export function reportStaleChunk(): void {
  if (import.meta.env.PROD && state === 'none') set('ready');
}

/** Forget cached private images (called when signing out or deleting the Raft). */
export function clearPrivateCaches(): void {
  if (!supported()) return;
  navigator.serviceWorker.controller?.postMessage({ type: 'clear-private' });
}

export function useUpdateState(): UpdateState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => 'none' as UpdateState,
  );
}
