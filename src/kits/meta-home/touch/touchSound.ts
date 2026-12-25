// The four otter calls and the tuck-in chime, synthesized (spec 4.4, 4.8). Everything goes through @/core/fx,
// which obeys the sound and haptics preferences and stays silent until the first tap of a session.
import { haptics, sfx } from '@/core/fx';
import type { TouchId } from '../types';
import { getWiring } from '../wiring';

export const OUT_VOLUME = 0.5;
export const IN_VOLUME = 0.6;

/** `memberId`: whose otter calls; the Otter Kit gives each its own pitch. */
export function playCall(touch: TouchId, volume: number, memberId?: string): void {
  const custom = getWiring().otterArt?.playCall;
  if (custom) custom(touch, { volume, memberId });
  else playBuiltInCall(touch, volume);
}

export function playBuiltInCall(touch: TouchId, volume: number): void {
  switch (touch) {
    case 'chirp':
      sfx.tone(1800, 0.07, { slideTo: 2400, volume });
      sfx.tone(1800, 0.07, { slideTo: 2400, volume, delay: 0.13 });
      break;
    case 'coo':
      sfx.tone(520, 0.42, { type: 'triangle', slideTo: 440, attack: 0.08, volume });
      break;
    case 'chuckle':
      [380, 350, 330, 300].forEach((freq, i) => {
        sfx.tone(freq, 0.05, { type: 'square', volume: volume * (1 - i * 0.18), delay: i * 0.095 });
      });
      break;
    case 'whistle':
      sfx.tone(900, 0.25, { slideTo: 1600, attack: 0.02, volume });
      sfx.tone(1600, 0.27, { slideTo: 1100, attack: 0.02, volume, delay: 0.23 });
      break;
  }
}

const RECEIPT: Record<TouchId, readonly number[]> = {
  chirp: [20],
  coo: [40, 60, 40],
  chuckle: [15, 40, 15, 40, 15],
  whistle: [60],
};

export function buzzReceipt(touch: TouchId): void {
  haptics.pattern(RECEIPT[touch]);
}

export function buzzSend(): void {
  haptics.pattern(10);
}

export function playTuckChime(): void {
  sfx.tone(660, 0.18, { volume: 0.3 });
  sfx.tone(528, 0.18, { volume: 0.3, delay: 0.2 });
}
