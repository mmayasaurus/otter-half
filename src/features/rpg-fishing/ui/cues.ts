// What the water sounds and feels like. Every one of these is also on the screen: phones are muted, and many never buzz.
import { haptics, semitones, sfx } from '@/core/fx';
import type { Tell } from '../model';

export const cues = {
  release(): void { sfx.tone(700, 0.18, { slideTo: 300, volume: 0.35 }); haptics.light(); },
  splash(): void { sfx.play('splash', { volume: 0.8 }); haptics.light(); },
  lap(): void { sfx.noise(420, 1.8, { q: 0.5, volume: 0.05, attack: 0.7 }); },
  hop(): void { sfx.tone(360, 0.08, { volume: 0.2 }); },
  tell(tell: Tell): void {
    if (tell === 'tap') { for (const delay of [0.05, 0.4]) sfx.tone(980, 0.05, { type: 'triangle', volume: 0.3, delay }); haptics.tap(); }
    if (tell === 'tug') { sfx.tone(150, 0.4, { volume: 0.45, attack: 0.05 }); haptics.medium(); }
    if (tell === 'drift') sfx.tone(420, 0.55, { slideTo: 520, volume: 0.16, attack: 0.15 });
    // hush: the water itself goes quiet
  },
  take(): void { sfx.tone(520, 0.13, { volume: 0.5 }); sfx.tone(260, 0.24, { volume: 0.55, delay: 0.12 }); haptics.pattern([28, 60, 28]); },
  /** `p`: how far along the fish is, 0 to 100. */
  wind(p: number): void { sfx.tone(340 * semitones((p / 100) * 12), 0.035, { type: 'triangle', volume: 0.16 }); },
  tight(): void { sfx.tone(880, 0.12, { volume: 0.22 }); haptics.light(); },
  slack(): void { sfx.tone(196, 0.16, { volume: 0.3 }); haptics.light(); },
  ease(): void { sfx.tone(620, 0.35, { slideTo: 240, volume: 0.32 }); haptics.medium(); },
  landed(isNew: boolean): void {
    (isNew ? [0, 4, 7, 12] : [0, 4, 7]).forEach((n, i) => { sfx.tone(440 * semitones(n), i === 3 ? 0.4 : 0.18, { type: 'triangle', volume: 0.45, delay: i * 0.1 }); });
    haptics.success();
  },
  stamp(): void { sfx.play('place'); haptics.medium(); },
  gone(): void { sfx.tone(392, 0.5, { slideTo: 262, volume: 0.2, attack: 0.04 }); },
  friend(): void { sfx.tone(660, 0.12, { volume: 0.22 }); sfx.tone(880, 0.16, { volume: 0.2, delay: 0.1 }); },
  gull(): void { sfx.tone(1180, 0.14, { slideTo: 820, volume: 0.14 }); sfx.tone(1120, 0.18, { slideTo: 760, volume: 0.12, delay: 0.2 }); },
};
