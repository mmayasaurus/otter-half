// The offer chip's little state machine (spec 4.2): at most one chip per session, 1.5 s after a turn went out.
import { PUSH_CLIENT_CONFIG, PUSH_PREF } from './config';
import { readOffers, recordOffer, shouldOffer } from './logic/offer';
import type { PrefStore } from './platform';
import type { PushMoment, PushState } from './types';

export interface OfferSnapshot {
  /** The chip should be visible. */
  chip: boolean;
  /** The sheet was opened from the chip. */
  sheet: boolean;
}

export interface OfferStore {
  get(): OfferSnapshot;
  subscribe(fn: () => void): () => void;
  /** I just handed a turn over. `where` is read again when the delay is over. */
  turnHandedOver(where: () => { path: string; hasPartner: boolean }): void;
  /** The chip is on screen now: this is the offer that counts. Safe to call repeatedly. */
  chipShown(): void;
  open(): void;
  dismiss(): void;
  closeSheet(): void;
  /** An explainer opened by another surface (onboarding) counts once; settings never does. */
  sheetOpened(moment: PushMoment): void;
  /** Would this moment be offered now? */
  allowed(c: { moment: PushMoment; path: string; hasPartner: boolean }): boolean;
}

export function createOfferStore(deps: {
  prefs: PrefStore;
  now(): number;
  state(): PushState;
  later(fn: () => void, ms: number): void;
}): OfferStore {
  const listeners = new Set<() => void>();
  let snapshot: OfferSnapshot = { chip: false, sheet: false };
  let usedThisSession = false;
  let counted = false;

  const set = (next: OfferSnapshot): void => {
    if (next.chip === snapshot.chip && next.sheet === snapshot.sheet) return;
    snapshot = next;
    for (const fn of [...listeners]) fn();
  };
  const count = (): void => {
    deps.prefs.set(PUSH_PREF.offers, recordOffer(readOffers(deps.prefs.get(PUSH_PREF.offers, null)), deps.now()));
  };
  const allowed: OfferStore['allowed'] = (c) =>
    shouldOffer(readOffers(deps.prefs.get(PUSH_PREF.offers, null)), {
      ...c,
      state: deps.state(),
      nowMs: deps.now(),
      optedOut: deps.prefs.get<boolean>(PUSH_PREF.optOut, false) === true,
    });

  return {
    get: () => snapshot,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    turnHandedOver(where) {
      if (usedThisSession || !allowed({ moment: 'first-turn', ...where() })) return;
      usedThisSession = true;
      deps.later(() => {
        if (allowed({ moment: 'first-turn', ...where() })) set({ chip: true, sheet: false });
      }, PUSH_CLIENT_CONFIG.offers.chipDelayMs);
    },
    chipShown() {
      if (!snapshot.chip || counted) return;
      counted = true;
      count();
    },
    open: () => set({ chip: false, sheet: true }),
    dismiss: () => set({ ...snapshot, chip: false }),
    closeSheet: () => set({ ...snapshot, sheet: false }),
    sheetOpened(moment) {
      if (moment !== 'settings') count();
    },
    allowed,
  };
}
