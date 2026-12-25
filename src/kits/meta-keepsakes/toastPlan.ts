// Which toasts to show now (spec 4.6). Pure.
import { TOAST_FRESH_MS, TOAST_SINGLE_MAX } from './config';
import type { TierKey } from './types';

/** A stored tier this member has not seen a toast for. */
export interface UnseenTier {
  docId: string;
  k: TierKey;
  at: number;
  title: string;
}
export interface ToastInput<T extends UnseenTier> {
  unseen: readonly T[];
  now: number;
  enabled: boolean;
  /** A quiet screen is open, or the page is hidden. */
  hold: boolean;
  /** When the Keystones chapter opened for me. */
  revealAt?: number;
}
export type ToastPlan<T extends UnseenTier> =
  | { kind: 'none' }
  | { kind: 'hold' }
  /** Mark everything seen, show nothing. */
  | { kind: 'silent'; tiers: T[] }
  | { kind: 'summary'; tiers: T[]; reveal: boolean }
  | { kind: 'single'; tier: T };

export function toastPlan<T extends UnseenTier>(input: ToastInput<T>): ToastPlan<T> {
  const tiers = [...input.unseen].sort((a, b) => a.at - b.at || (a.docId + a.k < b.docId + b.k ? -1 : 1));
  if (tiers.length === 0) return { kind: 'none' };
  if (!input.enabled) return { kind: 'silent', tiers };
  if (input.hold) return { kind: 'hold' };
  const reveal = input.revealAt !== undefined && tiers.some((tier) => tier.at <= input.revealAt!);
  const old = tiers.some((tier) => input.now - tier.at > TOAST_FRESH_MS);
  if (reveal || old || tiers.length > TOAST_SINGLE_MAX) return { kind: 'summary', tiers, reveal };
  return { kind: 'single', tier: tiers[0]! };
}
