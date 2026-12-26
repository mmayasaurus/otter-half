import { confirmDialog, toast } from '@/core/ui';
import { removePuzzle } from '../data';
import type { Puzzle, Seats } from '../data';

/** Asks, removes, says so. True when it is gone. `before` runs between the yes and the removal (leave the board). */
export async function askToRemove(puzzle: Puzzle, seats: Seats, before?: () => void): Promise<boolean> {
  const { gift, status, by } = puzzle.data;
  const unread = gift && gift.to === seats.mySeat && status !== 'done';
  const done = status === 'done';
  const yes = await confirmDialog({
    title: done ? 'Remove this mosaic from the gallery?' : 'Take this mosaic off the table?',
    body: done ? 'This takes it down for both of you.'
      : unread ? `This is a surprise from ${seats.at(by)?.name ?? 'your partner'}. The note goes with it, unread.`
        : 'The pieces go back in the box for both of you. The photo itself stays where it was.',
    confirmLabel: done ? 'Remove' : 'Take it off', cancelLabel: 'Keep it', danger: true,
  });
  if (!yes) return false;
  before?.();
  try {
    await removePuzzle(puzzle.id);
  } catch {
    toast("That didn't work. Try again?", { tone: 'warn' });
    return false;
  }
  toast(done ? 'Taken down from the gallery.' : 'Taken off the table.');
  return true;
}
