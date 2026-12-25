// Card sounds, all through @/core/fx so the device preferences apply.
import { semitones, sfx } from '@/core/fx';

/** A quiet riffle: five slides, 45 ms apart, rising. */
export function riffle(volume: number): void {
  for (let i = 0; i < 5; i++) sfx.play('slide', { volume: 0.35 * volume, pitch: semitones(i * 2 - 2), delay: i * 0.045 });
}

export const cardSfx = {
  shuffle(): void {
    riffle(1);
  },
  lift(): void {
    sfx.play('tap', { volume: 0.4, pitch: 1.2 });
  },
  land(): void {
    sfx.play('place', { volume: 0.8 });
  },
};
