// Install hint decisions. Pure: user agent and flags in, what to offer out.

export type InstallPlatform = 'ios-safari' | 'ios-other' | 'android' | 'desktop' | 'unknown';

export function detectPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = userAgent || '';
  // iPadOS reports itself as a Mac; touch points give it away.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  if (ios) {
    const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(ua);
    const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok/.test(ua);
    return otherBrowser || inApp ? 'ios-other' : 'ios-safari';
  }
  if (/Android/.test(ua)) return 'android';
  if (/Windows|Macintosh|Linux|CrOS/.test(ua)) return 'desktop';
  return 'unknown';
}

export type InstallOffer =
  | { kind: 'none' }
  | { kind: 'prompt' } // the browser gave us an install prompt to show
  | { kind: 'ios-steps' } // Safari on iOS: Share → Add to Home Screen
  | { kind: 'ios-open-safari' }; // another iOS browser: installing works from Safari

export interface InstallState {
  platform: InstallPlatform;
  standalone: boolean;
  hasPrompt: boolean;
}

export function installOffer(s: InstallState): InstallOffer {
  if (s.standalone) return { kind: 'none' };
  if (s.hasPrompt) return { kind: 'prompt' };
  if (s.platform === 'ios-safari') return { kind: 'ios-steps' };
  if (s.platform === 'ios-other') return { kind: 'ios-open-safari' };
  return { kind: 'none' };
}

export const INSTALL_SNOOZE_MS = 21 * 24 * 60 * 60 * 1000;

/** Home shows the hint only when there is something to offer and it was not waved away in the last three weeks. */
export function showInstallHint(offer: InstallOffer, dismissedAt: number | null | undefined, now: number): boolean {
  if (offer.kind === 'none') return false;
  if (typeof dismissedAt === 'number' && now - dismissedAt < INSTALL_SNOOZE_MS) return false;
  return true;
}
