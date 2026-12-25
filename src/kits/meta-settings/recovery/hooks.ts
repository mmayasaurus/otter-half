// The recovery hooks and actions of the public API (spec 3.5). What works on today's platform is a second device.
// Raft keys, boarding passes and the device list answer "not available": no screen shows a control for them.
import { getPref, setPref, usePref } from '@/core/prefs';
import { session } from '@/core/sdk';
import type {
  BoardingPassState, DevicesState, RaftKeyState, RecoveryPrefsState, RedeemInput, RedeemResult,
} from '../types';
import { MAX_DEVICES } from './device';
import { NotAvailableError } from './unavailable';

const refuse = (what: string) => () => Promise.reject(new NotAvailableError(what));

const NO_KEY: RaftKeyState = Object.freeze({ has: false, wordsOnThisPhone: null, make: refuse('a Raft key'), qrPayload: () => null });
const NO_KEYS = Object.freeze({ mine: false, theirs: false });
const NO_PASS: BoardingPassState = Object.freeze({
  allowed: false, current: null, issue: () => Promise.resolve({ ok: false, reason: 'not-allowed' } as const), cancel: () => Promise.resolve(),
});
const NO_PREFS: RecoveryPrefsState = Object.freeze({ allowPasses: false, setAllowPasses: () => Promise.resolve(false) });
const NO_DEVICES: DevicesState = Object.freeze({
  devices: [], max: MAX_DEVICES,
  rename: refuse('the device list'), remove: refuse('the device list'), approveHeld: refuse('the device list'),
});

export const useRaftKey = (): RaftKeyState => NO_KEY;
export const useRaftKeyStatus = (): { mine: boolean; theirs: boolean } => NO_KEYS;
export const useBoardingPass = (): BoardingPassState => NO_PASS;
export const useRecoveryPrefs = (): RecoveryPrefsState => NO_PREFS;
export const useDevices = (): DevicesState => NO_DEVICES;

/** Rejects with NotAvailableError: there is nothing to redeem yet. A second device comes aboard with a link code. */
export function redeem(input: RedeemInput): Promise<RedeemResult> {
  return Promise.reject(new NotAvailableError(`a ${input.kind}`));
}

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
