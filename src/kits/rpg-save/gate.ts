// Together moments: which nodes are one, and whether a run may start without the partner. Derived, never stored.
import type { MapNode } from '@/kits/rpg-engine';
import type { RunDoc, TogetherGateView } from './types';

export const isTogether = (node: Pick<MapNode, 'kind' | 'tags'>): boolean =>
  node.kind === 'snarl' || node.kind === 'tieup' || (node.tags ?? []).includes('together');

export function togetherGate(
  run: Pick<RunDoc, 'together' | 'waitUntil'>, facts: { partnerHere: boolean; waitsForPartner: boolean; now: number },
): TogetherGateView {
  if (!run.together) return { state: 'open' };
  if (facts.partnerHere) return { state: 'ready' };
  if (!facts.waitsForPartner || run.waitUntil === undefined || facts.now >= run.waitUntil) return { state: 'released' };
  return { state: 'waiting', until: run.waitUntil };
}
