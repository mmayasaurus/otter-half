// Everything the kit assumes about the platform, in one place (spec 11.4). Verified against docs/api/sdk.md,
// docs/api/services.md and src/core/nav.ts; the README lists each assumption and what was found.
import { db } from '@/core/sdk';
import { useNotifyPrefs } from '@/core/notify';
import { getPref, setPref } from '@/core/prefs';

/** Every collection the kit owns. Nothing else may write them. */
export const COLL = {
  profile: 'us-common-kit.profile',
  dates: 'us-common-kit.dates',
  keepsakes: 'us-common-kit.keepsakes',
  comments: 'us-common-kit.comments',
  reactions: 'us-common-kit.reactions',
  thanks: 'us-common-kit.thanks',
  sky: 'us-common-kit.sky',
  waves: 'us-common-kit.waves',
  handoffs: 'us-common-kit.handoffs',
  marks: 'us-common-kit.marks',
} as const;

export const PROFILE_ID = 'main';
export const NUMBERS_ID = 'numbers';
/** Presence key that says which thread this phone has open. */
export const THREAD_PRESENCE = 'usThread';

export const DEV: boolean = Boolean(import.meta.env?.DEV);

/** Resolves once the local cache of a collection has been read (at once when it already has). Never rejects. */
export async function cached(coll: string): Promise<void> {
  if (!db.isLoading(coll)) return;
  try {
    await db.load(coll);
  } catch (error) {
    report(`loading ${coll}`, error);
  }
}

/** For writes nobody awaits. A refused write is rolled back and surfaced by the platform's own toast. */
export function report(what: string, error: unknown): void {
  console.warn(`us-common-kit: ${what} failed`, error);
}

export function background(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => report(what, error));
}

/**
 * My quiet hours from the notification settings, for the mirror in places[me].quiet. Switched off reads as a window
 * that never opens. It answers the platform's defaults until those settings have been read. A "quiet tide" is
 * nobody's business but mine, so it is not part of this.
 */
export function useMyQuietHours(): { from: string; to: string } {
  const [{ quietHours }] = useNotifyPrefs();
  return quietHours.on ? { from: quietHours.start, to: quietHours.end } : { from: '00:00', to: '00:00' };
}

/** Small device-local values, kept apart per member because one browser can hold two sign-ins in development. */
export const local = {
  get<T>(name: string, tag: string, fallback: T): T {
    return getPref<T>(`us-common-kit.${name}.${tag}`, fallback);
  },
  set<T>(name: string, tag: string, value: T): void {
    setPref(`us-common-kit.${name}.${tag}`, value);
  },
};
