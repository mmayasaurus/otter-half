// One line for each celebration card, four per kind of milestone (spec 6.3). Both phones pick the same one.
import type { Milestone } from '@/kits/us-common-kit';
import { fnv1a } from '../hash';

export const CELEBRATION_LINES: Record<Milestone['kind'], readonly [string, string, string, string]> = {
  days: [
    "That's a lot of ordinary days made better.",
    'One at a time, apparently. It adds up.',
    'A very round number, and all of it yours.',
    'The otters counted twice. It checks out.',
  ],
  months: [
    'A small number and a real thing.',
    'Worth a snack at the very least.',
    'Not a big birthday. A good one, though.',
    'Somewhere between new and always.',
  ],
  years: [
    'Another lap around the sun on the same raft.',
    'Same two otters. New ring on the tree.',
    'All four seasons, and you two in every one.',
    'The tide went out and came back, and here you both are.',
  ],
  fun: [
    'No reason at all. Celebrate anyway.',
    'The otters insisted on marking this one.',
    'Nobody sells a card for this. Good.',
    'A silly number, taken very seriously.',
  ],
};

export function celebrationLine(m: Pick<Milestone, 'id' | 'kind'>): string {
  const lines = CELEBRATION_LINES[m.kind];
  return lines[fnv1a(m.id) % lines.length];
}
