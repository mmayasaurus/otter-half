// After signing out or deleting the Raft (Root calls this, whichever screen started it): drop what the shell itself remembered on this device.
import { setPref } from '@/core/prefs';
import { RECENTS_PREF } from '../hooks';
import { resetHubPrefs } from '../hubs/Hub';
import { clearDraft } from '../onboarding/draft';
import { clearPrivateCaches } from '../pwa/sw';
import { setLanding } from './landing';

export function forgetDevice(): void {
  setPref(RECENTS_PREF, []);
  resetHubPrefs();
  clearDraft();
  setLanding(null);
  clearPrivateCaches();
  void dropPushSubscription();
}

/** A phone that has left the Raft must not keep receiving its notifications. */
async function dropPushSubscription(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    await subscription?.unsubscribe();
  } catch (error) {
    console.warn('[shell] could not remove the push subscription', error);
  }
}
