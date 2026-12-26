// The recovery hooks of the public API (spec 3.5) apart from the Raft key (key.ts): a second device works; boarding
// passes and the device list answer "not available", and no screen shows a control for them.
import { getPref, setPref, usePref } from '@/core/prefs';
import { session } from '@/core/sdk';
import type { BoardingPassState, DevicesState, RecoveryPrefsState } from '../types';
import { MAX_DEVICES } from './device';
import { NotAvailableError } from './unavailable';

const refuse = (what: string) => () => Promise.reject(new NotAvailableError(what));

const NO_PASS: BoardingPassState = Object.freeze({
  allowed: false, current: null, issue: () => Promise.resolve({ ok: false, reason: 'not-allowed' } as const), cancel: () => Promise.resolve(),
});
const NO_PREFS: RecoveryPrefsState = Object.freeze({ allowPasses: false, setAllowPasses: () => Promise.resolve(false) });
const NO_DEVICES: DevicesState = Object.freeze({
  devices: [], max: MAX_DEVICES,
  rename: refuse('the device list'), remove: refuse('the device list'), approveHeld: refuse('the device list'),
});

export const useBoardingPass = (): BoardingPassState => NO_PASS;
export const useRecoveryPrefs = (): RecoveryPrefsState => NO_PREFS;
export const useDevices = (): DevicesState => NO_DEVICES;

/** A ten-minute, single-use code that signs one more device in as me. Needs a connection. */
export function linkAnotherDevice(): Promise<{ code: string; expiresAt: number }> {
  return session.linkDevice();
}

const LINKED_PREF = 'locker.linkedOnce';

/** Another device is known to be aboard as me: linked from this phone, or this phone was the one linked. */
export function useLinkedOnce(): boolean {
  return usePref<boolean>(LINKED_PREF, false)[0];
}

export function rememberLinked(): void {
  if (!getPref<boolean>(LINKED_PREF, false)) setPref(LINKED_PREF, true);
}
