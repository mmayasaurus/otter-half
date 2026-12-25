// Slots: how other domains plug in (otter creator, otter figure, pet items, push) without this kit importing them.
import { useSyncExternalStore } from 'react';
import type { OnboardingSlots } from './types';

let slots: OnboardingSlots = {};
const subs = new Set<() => void>();

/** Called by the shell at boot (and again whenever a provider arrives). Later calls merge over earlier ones. */
export function registerOnboardingSlots(s: OnboardingSlots): void {
  slots = { ...slots, ...s };
  subs.forEach((fn) => fn());
}
export function getSlots(): OnboardingSlots {
  return slots;
}
export function useSlots(): OnboardingSlots {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    getSlots,
    getSlots,
  );
}
/** Test seam. */
export function _resetSlotsForTests(): void {
  slots = {};
  subs.forEach((fn) => fn());
}
