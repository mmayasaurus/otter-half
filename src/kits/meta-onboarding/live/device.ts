// This phone: browser, share sheet, clipboard, storage, preferences and navigation.
import { useLocation, useSearch } from 'wouter';
import { back, go } from '@/core/nav';
import { getPref, setPref, subscribePref } from '@/core/prefs';
import { newId, now } from '@/core/sdk';
import { currentPlatform, isInstallSkipped, isStandalone, setInstallSkipped, useInstallState } from '../platform';
import type { DevicePort, NavPort, PrefsPort } from '../ports';

export const device: DevicePort = {
  origin: () => window.location.origin,
  platform: currentPlatform,
  standalone: isStandalone,
  installSkipped: isInstallSkipped,
  setInstallSkipped,
  useInstall: () => {
    const { canPrompt, installedNow, prompt } = useInstallState();
    return { canPrompt, installedNow, prompt };
  },
  async share(data) {
    if (typeof navigator.share !== 'function') return 'unavailable';
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      return err instanceof DOMException && err.name === 'AbortError' ? 'dismissed' : 'unavailable';
    }
  },
  async copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false; // no permission or no clipboard: the caller shows the text instead
    }
  },
  async paste() {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  },
  persistStorage() {
    navigator.storage?.persist?.().catch(() => false); // a wish, not a need
  },
  now,
  newId,
};

export const prefs: PrefsPort = {
  get: <T,>(key: string, fallback: T) => getPref<T | null>(key, null) ?? fallback,
  set: setPref,
  subscribe: subscribePref,
};

export const nav: NavPort = {
  useLocation: () => {
    const [path] = useLocation();
    const search = useSearch();
    return { path, search: search ? `?${search}` : '' };
  },
  go,
  back,
};
