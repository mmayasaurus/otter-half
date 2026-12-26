// The Adventure's eleven sounds and seven touches. Device switches and audio unlock are handled by @/core/fx.
import { haptics, sfx } from '@/core/fx';
import type { BattleEvent } from '@/kits/rpg-engine';

export interface Note { f: number; d: number; at: number; wave?: 'sine' | 'triangle' | 'square' | 'sawtooth'; vol?: number }
export type RpgSfxName = 'reveal' | 'hit' | 'mark' | 'cash' | 'knot' | 'settle' | 'splice' | 'dice' | 'levelUp' | 'kettle' | 'lineLit';

const DEFAULT_VOL = 0.35;
/** f in Hz, d and at in ms. Everything sits in one pentatonic family, so overlapping sounds still agree. */
export const RECIPES: Record<RpgSfxName, readonly Note[]> = {
  reveal: [{ f: 196, d: 40, at: 0, wave: 'square', vol: 0.2 }, { f: 523, d: 90, at: 60 }, { f: 784, d: 140, at: 150 }],
  hit: [{ f: 180, d: 70, at: 0, wave: 'triangle' }],
  mark: [{ f: 659, d: 60, at: 0 }, { f: 880, d: 80, at: 70 }],
  cash: [{ f: 880, d: 50, at: 0, wave: 'triangle' }, { f: 1175, d: 50, at: 50, wave: 'triangle' }, { f: 1568, d: 140, at: 100, wave: 'triangle' }],
  knot: [{ f: 247, d: 80, at: 0, wave: 'sawtooth', vol: 0.2 }, { f: 494, d: 100, at: 90 }],
  settle: [{ f: 784, d: 100, at: 0 }, { f: 659, d: 100, at: 110 }, { f: 523, d: 220, at: 220 }],
  splice: [
    { f: 392, d: 120, at: 0 }, { f: 587, d: 120, at: 0 }, { f: 494, d: 120, at: 120 }, { f: 740, d: 120, at: 120 },
    { f: 587, d: 350, at: 260, vol: 0.25 }, { f: 880, d: 350, at: 260, vol: 0.25 }, { f: 1175, d: 350, at: 260, vol: 0.25 },
  ],
  dice: [
    { f: 300, d: 20, at: 0, wave: 'square', vol: 0.18 }, { f: 340, d: 20, at: 90, wave: 'square', vol: 0.18 },
    { f: 280, d: 20, at: 170, wave: 'square', vol: 0.18 }, { f: 320, d: 20, at: 260, wave: 'square', vol: 0.18 },
  ],
  levelUp: [
    { f: 523, d: 90, at: 0, wave: 'triangle' }, { f: 659, d: 90, at: 90, wave: 'triangle' },
    { f: 784, d: 90, at: 180, wave: 'triangle' }, { f: 1047, d: 300, at: 270, wave: 'triangle' },
  ],
  kettle: [
    { f: 196, d: 50, at: 0, wave: 'triangle', vol: 0.2 }, { f: 196, d: 50, at: 110, wave: 'triangle', vol: 0.2 },
    { f: 1320, d: 250, at: 220 }, { f: 1397, d: 300, at: 440 },
  ],
  lineLit: [{ f: 262, d: 120, at: 0 }, { f: 392, d: 120, at: 120 }, { f: 523, d: 120, at: 240 }, { f: 784, d: 500, at: 360 }],
};

const REPEAT_MS = 70;
const HIT_PITCH = [1, 1.06, 0.94];
const pending = new Set<ReturnType<typeof setTimeout>>();
const lastAt = new Map<RpgSfxName, number>();
let hits = 0;

function play(name: RpgSfxName): void {
  const t = performance.now();
  if (t - (lastAt.get(name) ?? -Infinity) < REPEAT_MS) return;
  lastAt.set(name, t);
  const pitch = name === 'hit' ? HIT_PITCH[hits++ % HIT_PITCH.length] : 1;
  for (const note of RECIPES[name]) {
    const tone = (delay: number): void =>
      sfx.tone(note.f * pitch, note.d / 1000, { type: note.wave ?? 'sine', volume: note.vol ?? DEFAULT_VOL, delay });
    if (note.at < 100) tone(note.at / 1000);
    else {
      const timer = setTimeout(() => {
        pending.delete(timer);
        tone(0);
      }, note.at);
      pending.add(timer);
    }
  }
}

export const rpgSfx = {
  reveal: (): void => play('reveal'),
  hit: (): void => play('hit'),
  mark: (): void => play('mark'),
  cash: (): void => play('cash'),
  knot: (): void => play('knot'),
  settle: (): void => play('settle'),
  splice: (): void => play('splice'),
  dice: (): void => play('dice'),
  levelUp: (): void => play('levelUp'),
  kettle: (): void => play('kettle'),
  lineLit: (): void => play('lineLit'),
  /** Cancels notes that have not started. */
  stopAll(): void {
    pending.forEach(clearTimeout);
    pending.clear();
  },
};

export const rpgHaptics = {
  seal: (): void => haptics.light(),
  reveal: (): void => haptics.medium(),
  die: (): void => haptics.tap(),
  flourish: (): void => haptics.success(),
  cash: (): void => haptics.light(),
  splice: (): void => haptics.heavy(),
  levelUp: (): void => haptics.success(),
};

/** The one mapping for battles and replays. Kinds that make no sound, and kinds from a newer engine, give null. */
export function sfxForEvent(e: BattleEvent): RpgSfxName | null {
  switch (e.t) {
    case 'hit': return 'hit';
    case 'mark': return e.op === 'add' ? 'mark' : e.op === 'cash' ? 'cash' : null;
    case 'knot': return e.op === 'untie' ? 'knot' : null;
    case 'stagger': return 'knot';
    case 'splice': return 'splice';
    case 'settle': return 'settle';
    default: return null;
  }
}
