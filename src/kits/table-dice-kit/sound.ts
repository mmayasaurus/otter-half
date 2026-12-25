// Dice noises, built from the platform's synth. The platform has no dice sound, so a rattle is a scatter of
// very short woody clicks that thins out as the dice slow down.
import { sfx } from '@/core/fx';

const JITTER = [0, 9, -7, 12, -4];

export interface Click {
  at: number;
  freq: number;
}

/** When each click of a rattle falls (ms) and how high it is. Fixed pattern: cosmetics never use the seed. */
export function rattlePlan(durationMs: number, freeDice: number): Click[] {
  const ticks = Math.min(4 + 2 * freeDice, 14);
  return Array.from({ length: ticks }, (_, k) => ({
    at: Math.max(0, durationMs * (k / ticks) ** 0.8 + JITTER[k % 5]!),
    freq: 1700 + 130 * ((k * 5) % 7),
  }));
}

/** Rattle for `durationMs`. Returns a function that silences whatever has not sounded yet. */
export function playRattle(durationMs: number, freeDice: number): () => void {
  const timers = rattlePlan(durationMs, freeDice).map(({ at, freq }) =>
    setTimeout(() => sfx.tone(freq, 0.02, { type: 'square', volume: 0.18, attack: 0.001, slideTo: freq * 0.55 }), at),
  );
  return () => timers.forEach(clearTimeout);
}

/** The j-th die coming to rest, each a touch higher than the last. */
export function playLanding(j: number): void {
  sfx.play('place', { volume: 0.35, pitch: 0.9 + 0.06 * j });
}
