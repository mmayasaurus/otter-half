// Install hint: captures the browser's install prompt (Chromium) and knows when to show iOS guidance.
import { useSyncExternalStore } from 'react';
import { usePref } from '@/core/prefs';
import { detectPlatform, installOffer, showInstallHint, type InstallOffer } from '../logic/install';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
let started = false;
let version = 0;
const listeners = new Set<() => void>();

function bump(): void {
  version++;
  listeners.forEach((fn) => fn());
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** Start listening for the install prompt. Call once, early — the event fires soon after load. */
export function startInstallWatcher(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // keep it for our own, calmer hint
    deferred = event as BeforeInstallPromptEvent;
    bump();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    bump();
  });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', bump);
}

export const INSTALL_DISMISSED_PREF = 'shell.installDismissedAt';

export interface InstallHint {
  offer: InstallOffer;
  /** Home should show the hint card (something to offer and not recently waved away). */
  visible: boolean;
  /** Show the browser's install prompt. Resolves true when the app was installed. */
  install(): Promise<boolean>;
  dismiss(): void;
}

export function useInstallHint(): InstallHint {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    () => 0,
  );
  const [dismissedAt, setDismissedAt] = usePref<number | null>(INSTALL_DISMISSED_PREF, null);
  const offer: InstallOffer =
    installed || typeof navigator === 'undefined'
      ? { kind: 'none' }
      : installOffer({
          platform: detectPlatform(navigator.userAgent, navigator.maxTouchPoints),
          standalone: isStandalone(),
          hasPrompt: deferred !== null,
        });
  return {
    offer,
    visible: showInstallHint(offer, dismissedAt, Date.now()),
    install: async () => {
      const event = deferred;
      if (!event) return false;
      await event.prompt();
      const choice = await event.userChoice;
      deferred = null; // a prompt can be used once
      if (choice.outcome === 'accepted') installed = true;
      else setDismissedAt(Date.now());
      bump();
      return choice.outcome === 'accepted';
    },
    dismiss: () => setDismissedAt(Date.now()),
  };
}
