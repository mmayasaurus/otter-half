// The push state of this phone as a pure function (spec 4.1), and what kind of phone it is.
import type { PushEnv, PushPlatform, PushState } from '../types';
import { STRINGS } from '../strings';

/** First matching row of the table in spec 4.1 wins. */
export function derivePushState(env: PushEnv): PushState {
  if ((env.platform === 'ios' || env.platform === 'android') && !env.standalone) return 'needs-install';
  if (!env.hasServiceWorker || !env.hasPushManager || !env.hasNotification || !env.serverReady) return 'unsupported';
  if (env.permission === 'denied') return 'denied';
  if (env.permission === 'default') return 'not-asked';
  if (env.optedOut) return 'not-asked';
  if (env.hasSubscription && env.registered) return 'subscribed';
  return 'lapsed';
}

/** iPads that ask for desktop pages report themselves as a Mac with a touch screen. */
export function platformOf(nav: { userAgent: string; platform?: string; maxTouchPoints?: number }): PushPlatform {
  if (/iPhone|iPad|iPod/.test(nav.userAgent)) return 'ios';
  if (nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1) return 'ios';
  if (/Android/.test(nav.userAgent)) return 'android';
  return 'desktop';
}

/** The steps to the system switch, for the denied card. */
export function systemPathFor(platform: PushPlatform): string[] {
  switch (platform) {
    case 'ios':
      return [STRINGS['signal.path.ios.1'], STRINGS['signal.path.ios.2'], STRINGS['signal.path.ios.3']];
    case 'android':
      return [STRINGS['signal.path.android.1'], STRINGS['signal.path.android.2'], STRINGS['signal.path.android.3']];
    default:
      return [STRINGS['signal.path.desktop.1'], STRINGS['signal.path.desktop.2']];
  }
}
