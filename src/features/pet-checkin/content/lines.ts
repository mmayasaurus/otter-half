// Saved-screen lines (spec 6.6): four per state. Rough-state lines validate; they never cheerlead or advise.
import type { SeaState } from '../types';

export const SAVED_LINES: Record<SeaState, string[]> = {
  sparkling: [
    'Fur fluffed, whiskers up. Off you go.',
    'Sparkle noted. Your otter is doing a small spin.',
    'Bright water today. Written down in glitter.',
    'Noted, with a splash. Your otter approves of the bubbles.',
  ],
  still: [
    'Smooth water. Your otter is floating on its back about it.',
    'Still water, noted. Nothing needs doing with it.',
    'Calm, logged. The kelp barely moved.',
    'Easy water. Your otter has both paws behind its head.',
  ],
  choppy: [
    'Choppy water, noted. Naming it counts.',
    'Noted, without judgment. Your otter is right beside you.',
    "Stirred-up water, written down. That's all it needs for now.",
    'Chop logged. Your otter has hold of the kelp with you.',
  ],
  foggy: [
    'Fog noted. Nothing to fix right now.',
    'Low and hazy is allowed. Blanket deployed.',
    'Foggy, written down. Your otter is keeping close.',
    'Hazy water, noted. It can just be hazy.',
  ],
};

/** The same entry always gets the same line (no flicker on reload). */
export function savedLine(state: SeaState, entryId: string): string {
  const list = SAVED_LINES[state];
  let h = 0;
  for (let i = 0; i < entryId.length; i++) h = (h * 31 + entryId.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}
