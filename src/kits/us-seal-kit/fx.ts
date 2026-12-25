// Sound and touch, with one switch for `quiet`. Device preferences are honoured inside @/core/fx.
import { haptics, sfx, type SfxName, type SfxOptions } from '@/core/fx';

export interface Juice {
  sound(name: SfxName, o?: SfxOptions): void;
  tone(freq: number, seconds: number): void;
  touch(kind: 'tap' | 'light' | 'medium' | 'success'): void;
}
const LOUD: Juice = {
  sound: (name, o) => { sfx.play(name, o); },
  tone: (freq, seconds) => { sfx.tone(freq, seconds); },
  touch: (kind) => { haptics[kind](); },
};
const SILENT: Juice = { sound() {}, tone() {}, touch() {} };

export const juice = (quiet: boolean | undefined): Juice => (quiet ? SILENT : LOUD);
