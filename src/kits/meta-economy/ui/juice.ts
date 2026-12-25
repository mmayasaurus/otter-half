// The kit's own small sounds (spec section 8), all synthesized, plus the two device preferences.
import { haptics, sfx } from '@/core/fx';
import { getPref, usePref } from '@/core/prefs';

export type ChipMode = 'lively' | 'subtle' | 'off';
export const CHIPS_PREF = 'meta-economy.chips';
export const SOUNDS_PREF = 'meta-economy.sounds';

export const useChipMode = (): [ChipMode, (mode: ChipMode) => void] => usePref<ChipMode>(CHIPS_PREF, 'lively');
export const useSounds = (): [boolean, (on: boolean) => void] => usePref<boolean>(SOUNDS_PREF, true);

const audible = (): boolean => getPref<boolean>(SOUNDS_PREF, true);
function tones(notes: readonly (readonly [freq: number, seconds: number, delay?: number, volume?: number])[]): void {
  if (!audible()) return;
  for (const [freq, seconds, delay = 0, volume = 0.7] of notes) sfx.tone(freq, seconds, { delay, volume });
}

export const juice = {
  shells(): void {
    tones([[880, 0.06], [1320, 0.06, 0.07]]);
    haptics.tap();
  },
  pearl(): void {
    tones([[1568, 0.6], [2093, 0.6, 0.02, 0.45]]);
    haptics.pattern([12, 80, 12]);
  },
  half(): void {
    tones([[1568, 0.35, 0, 0.3]]);
  },
  levelUp(): void {
    tones([[523, 0.18], [659, 0.18, 0.08], [784, 0.18, 0.16], [1047, 0.5, 0.24], [2093, 0.7, 0.34, 0.25], [2637, 0.7, 0.4, 0.18]]);
    haptics.pattern([30, 90, 12]);
  },
  ripple(): void {
    if (audible()) sfx.tone(520, 0.14, { slideTo: 980, volume: 0.5 });
    haptics.light();
  },
  crate(): void {
    if (audible()) {
      sfx.play('place', { volume: 0.7 });
      sfx.tone(988, 0.07, { delay: 0.12, volume: 0.5 });
    }
    haptics.light();
  },
  pouch(): void {
    if (audible()) sfx.play('whoosh', { volume: 0.35 });
    tones([[880, 0.06, 0.3], [1320, 0.06, 0.37], [1568, 0.06, 0.44]]);
    haptics.pattern([10, 60, 10, 60, 10]);
  },
  lantern(): void {
    if (audible()) {
      sfx.play('whoosh', { volume: 0.4, pitch: 0.5 });
      sfx.tone(392, 0.9, { delay: 0.18, attack: 0.12, volume: 0.6 });
    }
    haptics.medium();
  },
  spend(): void {
    if (audible()) sfx.play('tap');
  },
};
