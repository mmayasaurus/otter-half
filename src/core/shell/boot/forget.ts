// After signing out or deleting the Raft: drop what the shell itself remembered on this device.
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
}
