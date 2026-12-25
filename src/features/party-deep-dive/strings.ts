// Lines used in more than one place, and the kit labels this game words its own way.
import type { WaitReason } from './logic/view';
import type { DeepPartial, StageLabels } from '@/kits/party-stage-kit';

export const LABELS: DeepPartial<StageLabels> = {
  exit: 'Leave the dive',
  stepOf: (n, of) => `Card ${n} of ${of}`,
  talking: { title: "Tap when you're back", resume: "We're back" },
};

export const WAITING: Record<WaitReason, string> = {
  'needs-pick': "Sealed and floating. The next cards are chosen once you're both in.",
  ahead: 'Three bubbles ahead. The rest opens up once a few have popped.',
  'all-sealed': "Every bubble sealed. They'll pop as they're answered.",
  'offline-deal': 'The next card needs a signal. Your sealed answers are safe.',
  opening: "Every bubble sealed. They'll pop as soon as there's a signal.",
};

export const SEALED = "Sealed. It pops when you've both answered.";
export const SKIPPED = 'Skip. Plenty more in the sea.';
export const DRIFTED = 'That one drifted by. Plenty more in the sea.';
export const SWAPPED = "That card drifted by. Here's another.";
export const SURFACING = 'Coming up for air.';
export const LATER_NEUTRAL = 'A Deep Dive card to come back to';

export const bubbles = (n: number): string => (n === 1 ? '1 bubble' : `${n} bubbles`);
