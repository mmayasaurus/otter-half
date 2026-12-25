// The kit's own small sounds, synthesised through @/core/fx (which follows the device's sound and haptics prefs).
import { haptics, sfx } from '@/core/fx';

const run = (notes: readonly number[], step: number, seconds: number, volume = 0.5): void =>
  notes.forEach((freq, i) => sfx.tone(freq, seconds, { delay: i * step, volume, attack: 0.01 }));

export const sounds = {
  /** Both in: a glassy two-note tink. */
  lit: () => run([880, 1320], 0.09, 0.16),
  halfLit: () => sfx.tone(660, 0.2, { volume: 0.3, attack: 0.02 }),
  /** One step of the hum under a hold; `f` runs from 0 to 1. Played in slices, so letting go falls silent. */
  hum: (f: number) => sfx.tone(220 + 220 * f, 0.34, { slideTo: 220 + 220 * Math.min(1, f + 0.12), volume: 0.28, attack: 0.05 }),
  stamp: () => {
    sfx.tone(150, 0.16, { slideTo: 90, volume: 0.7 });
    haptics.medium();
  },
  meet: () => {
    run([392, 587.3], 0.1, 0.5, 0.5);
    haptics.pattern([15, 60, 30]);
  },
  spin: () => run([523.3, 587.3, 659.3, 784, 1046.5], 0.17, 0.3, 0.4),
  tide: () => sfx.play('whoosh', { volume: 0.6 }),
  tuck: () => sfx.tone(196, 0.9, { volume: 0.5, attack: 0.08 }),
  milestone: () => run([392, 493.9, 587.3, 784], 0.22, 0.9, 0.4),
};
