// Sound and touch that belong to the lists rather than to one screen.
import { haptics, semitones, sfx } from '@/core/fx';
import { now } from '@/core/sdk';

let streak = 0;
let lastTick = 0;
/** Each tick within four seconds of the last one climbs a step, up to seven. */
export function tickSound(): void {
  const t = now();
  streak = t - lastTick < 4000 ? Math.min(7, streak + 1) : 0;
  lastTick = t;
  sfx.play('pop', { pitch: semitones(streak) });
  haptics.tap();
}
export function untickSound(): void {
  sfx.play('tap', { pitch: semitones(-3) });
  haptics.tap();
}
