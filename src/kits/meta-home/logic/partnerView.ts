// What I see of my partner's otter (spec 4.3). First matching row wins.
import type { HomePose, PartnerView, PartnerViewInput, TouchId } from '../types';

export const TOUCH_POSE: Readonly<Record<TouchId, HomePose>> = {
  chirp: 'wave',
  coo: 'hug',
  chuckle: 'cheer',
  whistle: 'paws-up',
};

/** A nap is on while `until` is null or still ahead. */
export function napActive(nap: { on: true; until: number | null } | null | undefined, nowMs: number): boolean {
  return Boolean(nap && nap.on && (nap.until === null || nap.until > nowMs));
}

export function partnerView(input: PartnerViewInput): PartnerView {
  const glow = input.glowReady && input.float?.veil !== true;
  if (!input.hasPartner) {
    return { state: 1, drawn: 'outline', pose: 'float', face: 'content', caption: 'room', glow: false };
  }
  if (input.iAmTucked) {
    return { state: 2, drawn: 'hold', pose: 'hold-right', face: 'sleepy', caption: null, glow: false };
  }
  if (input.ashore.ashore) {
    const until = input.ashore.until ?? undefined;
    return {
      state: 3, drawn: 'ashore-ring', pose: 'float', face: 'content',
      caption: until ? 'ashoreUntil' : 'ashore', ...(until ? { captionUntil: until } : {}), glow: false,
    };
  }
  if (napActive(input.float?.nap, input.nowMs)) {
    return { state: 4, drawn: 'nap', pose: 'nap-blanket', face: 'sleepy', caption: 'napping', glow: false };
  }
  if (input.reacting) {
    return { state: 5, drawn: 'react', pose: TOUCH_POSE[input.reacting], face: 'happy', caption: null, glow };
  }
  if (input.sky) {
    return {
      state: 6, drawn: 'sky', pose: 'float', face: 'content', caption: 'sky', captionText: input.sky.label, glow,
    };
  }
  return { state: 7, drawn: 'float', pose: 'float', face: 'content', caption: null, glow };
}
