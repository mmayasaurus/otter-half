// What a launch sounds and feels like. Rate limits live here, so a long clatter climbs the scale instead of
// turning into noise.
import { haptics, sfx } from '@/core/fx';
import { chainFrequency, isCalmEffects, playChainPop } from '@/kits/arcade-board-kit';

const HIT_GAP_MS = 45;
const BUZZ_GAP_MS = 90;

export function createSounds() {
  let lastHit = -Infinity;
  let lastBuzz = -Infinity;
  return {
    windup: () => sfx.play('whoosh', { volume: 0.35 }),
    /** `count` is the number of hits so far in this launch. */
    hit(count: number): void {
      const now = performance.now();
      if (now - lastHit < HIT_GAP_MS) return;
      lastHit = now;
      const step = isCalmEffects() ? 0 : Math.floor(count / 6);
      sfx.tone(chainFrequency(step), 0.05, { type: 'triangle', volume: 0.45 });
    },
    grumble: () => sfx.tone(90, 0.16, { type: 'sawtooth', volume: 0.22, slideTo: 78 }),
    open(nth: number): void {
      // playChainPop brings its own haptic, so it is the one that has to respect the buzz limit.
      const now = performance.now();
      if (now - lastBuzz < BUZZ_GAP_MS) {
        sfx.tone(chainFrequency(isCalmEffects() ? 0 : nth), 0.09, { type: 'triangle', volume: 0.4 });
        return;
      }
      lastBuzz = now;
      playChainPop(nth);
    },
    bubble: () => sfx.play('pop', { volume: 0.7 }),
    turn: () => sfx.tone(320, 0.12, { type: 'sine', volume: 0.16, slideTo: 470 }),
    home: () => sfx.play('place', { volume: 0.6 }),
    clatter: () => sfx.play('combo'),
    advance(): void {
      sfx.tone(70, 0.25, { type: 'triangle', slideTo: 50 });
      haptics.medium();
    },
    shore: () => sfx.play('splash'),
    find: () => sfx.play('coin'),
    tick: () => sfx.play('tick', { volume: 0.35 }),
  };
}
export type Sounds = ReturnType<typeof createSounds>;
