import type { Json } from '@/core/sdk';
import type { UsRef } from '@/kits/us-common-kit';
import type { Envelope, EnvelopeBox, MemberId, RevealRule, SealStrength } from './types';
export function sealEnvelope<T extends Json>(_collection: string, _e: {
  to?: MemberId; label: string; rule: RevealRule; body: T; strength?: SealStrength; announce?: boolean;
  hideUntilOpenable?: boolean; meta?: Record<string, Json>;
}): Promise<string> { return Promise.reject(new Error('us-seal-kit: landing shortly')); }
export function useEnvelopes<T extends Json>(_collection: string, _q?: { box: EnvelopeBox }): Envelope<T>[] { return []; }
export function useEnvelope<T extends Json>(_collection: string, _id: string | null | undefined): Envelope<T> | undefined { return undefined; }
export function useCanOpen(_e: Envelope<unknown> | undefined): boolean { return false; }
export function openEnvelope(_collection: string, _id: string, _o?: { tellSender?: boolean }): Promise<{ told: boolean }> { return Promise.resolve({ told: false }); }
export function tellSenderNow(_collection: string, _id: string): Promise<void> { return Promise.resolve(); }
export function editEnvelope<T extends Json>(_collection: string, _id: string,
  _patch: { label?: string; body?: T; rule?: RevealRule; meta?: Record<string, Json> }): Promise<void> { return Promise.resolve(); }
export function releaseEnvelope(_collection: string, _id: string): Promise<void> { return Promise.resolve(); }
export function unsendEnvelope(_collection: string, _id: string): Promise<'removed-unopened' | 'removed-after-open'> { return Promise.resolve('removed-unopened'); }
export function markDone(_ref: UsRef): Promise<void> { return Promise.resolve(); }
export function useDoneAt(_ref: UsRef | undefined): number | undefined { return undefined; }
