// What the app does about push while it runs, without React: health checks, clearing the badge, the "I am looking"
// signal and pushes that were tapped (spec 4.4, 4.6, 4.7, 4.8).
import { PUSH_CLIENT_CONFIG } from './config';
import { inAppPath } from './logic/payload';
import type { PushDevice, PushTransport } from './platform';
import type { PushStore } from './store';

export interface DutyDeps {
  store: PushStore;
  device: Pick<PushDevice, 'onPermissionChange'>;
  transport: Pick<PushTransport, 'foreground'>;
  now(): number;
  /** Take the member to an in-app path that came out of a tapped notification. */
  openPath(path: string): void;
}

/** Start once the session is ready; returns the stop function. */
export function startPushDuties({ store, device, transport, now, openPath }: DutyDeps): () => void {
  let hiddenAt: number | null = document.visibilityState === 'hidden' ? now() : null;
  let beat: ReturnType<typeof setInterval> | null = null;

  const signal = (on: boolean): void => {
    transport.foreground(on);
    if (beat !== null) clearInterval(beat);
    beat = on ? setInterval(() => transport.foreground(true), PUSH_CLIENT_CONFIG.fg.beatMs) : null;
  };

  const looking = (): void => {
    if (document.visibilityState === 'hidden') {
      hiddenAt ??= now();
      signal(false);
      return;
    }
    const away = hiddenAt === null ? 0 : now() - hiddenAt;
    hiddenAt = null;
    signal(true);
    store.clearShown();
    if (away >= PUSH_CLIENT_CONFIG.health.minHiddenMs) void store.healthCheck();
    else {
      // The permission may have been changed in the system settings meanwhile.
      void store.prepare().then(() => (store.get().state === 'lapsed' ? store.healthCheck() : undefined));
    }
  };
  const leaving = (): void => signal(false);
  const online = (): void => {
    if (store.get().state === 'lapsed') void store.healthCheck();
  };
  const message = (event: MessageEvent): void => {
    const data = event.data as { type?: unknown; url?: unknown } | null;
    if (data?.type !== 'push-open') return;
    openPath(inAppPath(data.url) ?? '/inbox');
  };

  const worker = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
  document.addEventListener('visibilitychange', looking);
  window.addEventListener('pagehide', leaving);
  window.addEventListener('online', online);
  worker?.addEventListener?.('message', message);
  worker?.startMessages?.();
  const stopWatching = device.onPermissionChange(() => void store.healthCheck());

  if (document.visibilityState !== 'hidden') {
    signal(true);
    store.clearShown();
  } else signal(false);
  void store.healthCheck();

  return () => {
    document.removeEventListener('visibilitychange', looking);
    window.removeEventListener('pagehide', leaving);
    window.removeEventListener('online', online);
    worker?.removeEventListener?.('message', message);
    stopWatching();
    signal(false);
  };
}
