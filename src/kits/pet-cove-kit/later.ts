// Ripples and finish-line cheers ship after v1 (spec 4.12, 4.13). Their contract is final and their exports are
// quiet until then: no ripples, nothing completed, no cheer accepted.
import type { LocalDay, Ripple, RippleEvent } from './types';

const NONE: Ripple[] = [];
export function useRipples(_day?: LocalDay): Ripple[] {
  return NONE;
}
export function noteRippleEvent(_event: RippleEvent): Promise<string[]> {
  return Promise.resolve([]);
}
export function attachCheer(_itemId: string, _text: string): Promise<boolean> {
  return Promise.resolve(false);
}
