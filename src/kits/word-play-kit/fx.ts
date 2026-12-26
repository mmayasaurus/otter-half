// One place that maps word events to sound and haptics. Device preferences are honoured by @/core/fx.
import { haptics, sfx } from '@/core/fx';
import type { Mark } from '@/kits/word-kit';

/**
 * Some cues play by themselves (a guess washing in, a verdict, the last seconds), also on a page nobody has touched yet.
 * Browsers refuse to vibrate then and log an error, so those moments go without.
 */
export function buzz(kind: 'tap' | 'light' | 'medium' | 'success' | 'error'): void {
  if (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false) return;
  haptics[kind]();
}

const SCALE = [392, 440, 494, 587, 659];
const REVEAL_HZ: Readonly<Record<Mark, number>> = { anchored: 660, adrift: 520, gone: 330 };

/** The rope's five-note scale; stops climbing at the tenth stone. */
export function traceNote(stepIndex: number): number {
  const n = Math.min(9, Math.max(0, stepIndex));
  return SCALE[n % 5] * (n >= 5 ? 2 : 1);
}

export const wordFx = {
  key(): void {
    sfx.play('tap', { volume: 0.5 });
    buzz('tap');
  },
  backspace(): void {
    sfx.play('tap', { volume: 0.4, pitch: 0.8 });
    buzz('tap');
  },
  pick(): void {
    sfx.play('place');
    buzz('tap');
  },
  unpick(): void {
    sfx.play('slide', { volume: 0.5 });
    buzz('tap');
  },
  shuffle(): void {
    sfx.play('whoosh', { volume: 0.5 });
    buzz('light');
  },
  /** `stepIndex` is zero-based: the first stone plays the lowest note. */
  traceStep(stepIndex: number): void {
    sfx.tone(traceNote(stepIndex), 0.06);
    buzz('tap');
  },
  accept(length: number): void {
    if (length >= 7) sfx.play('combo');
    else sfx.play('pop', { pitch: 1 + 0.08 * Math.max(0, Math.min(length - 3, 6)) });
    if (length >= 6) buzz('success');
    else buzz('light');
  },
  reject(reason: 'unknown' | 'repeat' | 'short' | 'rule' | 'bump'): void {
    if (reason === 'unknown') {
      sfx.play('error', { volume: 0.5 });
      buzz('error');
      return;
    }
    if (reason !== 'bump') sfx.play('tick');
    buzz('light');
  },
  deepFind(): void {
    sfx.play('levelup', { volume: 0.7 });
    buzz('success');
  },
  reveal(mark: Mark, index: number): void {
    sfx.tone(REVEAL_HZ[mark] + 12 * index, 0.08);
    if (mark === 'anchored') buzz('tap');
  },
  vouched(): void {
    sfx.play('success');
    buzz('success');
  },
};
