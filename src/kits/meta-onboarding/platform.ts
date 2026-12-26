// Install detection: which browser this is, whether we are running as an installed app, and the stashed
// Android install prompt. `detectPlatform` is pure; everything else touches the DOM defensively so the file can
// be imported in tests and before React mounts.
import { useCallback, useSyncExternalStore } from 'react';
import { getPref, setPref, usePref } from '@/core/prefs';
import { early } from './shell';
import type { InstallState, Platform, PromptOutcome } from './types';

export const PREF_INSTALL_SKIPPED = 'meta-onboarding.installSkipped';

const IN_APP = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|Twitter|Snapchat|Pinterest|LinkedInApp|GSA\//;
const IOS_OTHER = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/;

/** Pure: first matching rule wins (spec 4.1). */
export function detectPlatform(ua: string, maxTouchPoints: number, platform: string): Platform {
  const agent = ua || '';
  const ios = /iPhone|iPad|iPod/.test(agent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  if (ios) {
    if (IN_APP.test(agent)) return 'ios-inapp';
    if (IOS_OTHER.test(agent)) return 'ios-other';
    return 'ios-safari';
  }
  if (/Android/.test(agent)) {
    if (agent.includes('; wv)') || IN_APP.test(agent)) return 'android-inapp';
    if (/Chrome\//.test(agent) && !/Firefox/.test(agent)) return 'android-chromium';
    return 'android-other';
  }
  return 'desktop';
}

/** 'ios' | 'android' | 'desktop' — which honest note and which steps apply. */
export function platformFamily(p: Platform): 'ios' | 'android' | 'desktop' {
  return p.startsWith('ios') ? 'ios' : p.startsWith('android') ? 'android' : 'desktop';
}

export function currentPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  return detectPlatform(navigator.userAgent ?? '', navigator.maxTouchPoints ?? 0, navigator.platform ?? '');
}

/** display-mode standalone | fullscreen | minimal-ui, or iOS `navigator.standalone`. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    for (const mode of ['standalone', 'fullscreen', 'minimal-ui']) {
      if (window.matchMedia?.(`(display-mode: ${mode})`).matches) return true;
    }
  } catch {
    /* matchMedia unavailable: fall through */
  }
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

// ---- the stashed beforeinstallprompt ------------------------------------------------------------------

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Snapshot {
  canPrompt: boolean;
  installedNow: boolean;
  standalone: boolean;
}

let stashed: InstallPromptEvent | null = null;
let installedNow = false;
let listening = false;
let snapshot: Snapshot = { canPrompt: false, installedNow: false, standalone: false };
const subs = new Set<() => void>();

function refresh(): void {
  const next: Snapshot = { canPrompt: stashed !== null, installedNow, standalone: isStandalone() };
  if (next.canPrompt === snapshot.canPrompt && next.installedNow === snapshot.installedNow && next.standalone === snapshot.standalone) {
    return;
  }
  snapshot = next;
  subs.forEach((fn) => fn());
}

/**
 * Takes over the `beforeinstallprompt` that shell.ts has been listening for since the app started, and listens for
 * `appinstalled`. Safe to call more than once and outside a browser.
 */
export function captureInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  early.tell = () => {
    stashed = early.prompt as InstallPromptEvent | null;
    refresh();
  };
  early.tell();
  window.addEventListener('appinstalled', () => {
    installedNow = true;
    stashed = null;
    refresh();
  });
  try {
    window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', refresh);
  } catch {
    /* older browsers: the snapshot refreshes on the next subscribe */
  }
  refresh();
}

/** Uses the stashed event once; afterwards `canPrompt` is false until the browser fires a new event. */
export async function promptInstall(): Promise<PromptOutcome> {
  const event = stashed;
  if (!event) return 'unavailable';
  stashed = null;
  early.prompt = null;
  refresh();
  try {
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    return 'unavailable';
  }
}

function subscribe(fn: () => void): () => void {
  captureInstallPrompt();
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}
const getSnapshot = (): Snapshot => snapshot;
const SERVER: Snapshot = { canPrompt: false, installedNow: false, standalone: false };

export function isInstallSkipped(): boolean {
  return getPref<boolean>(PREF_INSTALL_SKIPPED, false) === true;
}
export function setInstallSkipped(value: boolean): void {
  setPref(PREF_INSTALL_SKIPPED, value);
}

export function useInstallState(): InstallState {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => SERVER);
  const [skipped, setSkipped] = usePref<boolean>(PREF_INSTALL_SKIPPED, false);
  const skip = useCallback(() => setSkipped(true), [setSkipped]);
  return {
    platform: currentPlatform(),
    standalone: snap.standalone || isStandalone(),
    canPrompt: snap.canPrompt,
    prompt: promptInstall,
    installedNow: snap.installedNow,
    skipped: skipped === true,
    skip,
  };
}

/** Test seam: forget the stashed prompt and listeners' state (never used by app code). */
export function _resetInstallForTests(): void {
  stashed = null;
  installedNow = false;
  snapshot = { canPrompt: false, installedNow: false, standalone: false };
}
