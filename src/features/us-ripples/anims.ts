// Animation presets as data (spec section 8). Positions are for a 72 px otter facing its partner:
// positive x always points at the partner, and the stage mirrors it for the otter on the right.
import { haptics, sfx, type SfxName } from '@/core/fx';
import type { OtterMood } from '@/core/ui';
import type { AnimId, AnswerKind, CheerKind } from './types';

/** Keyframes of the otter itself. Every track starts and ends at rest. */
export interface Move {
  ms: number;
  x?: number[];
  y?: number[];
  rotate?: number[];
  scale?: number[];
  scaleX?: number[];
  scaleY?: number[];
  times?: number[];
}
/** Something small that appears beside the otter: an emoji, or a drawn shape. */
export interface Prop {
  glyph: string | 'ring' | 'drop' | 'dash';
  /** start, from the otter's centre */
  x: number;
  y: number;
  /** travel */
  dx?: number;
  dy?: number;
  delay?: number;
  ms?: number;
  size?: number;
  /** grows to this many times its size (rings) */
  grow?: number;
}
export type Cue =
  | { sfx: SfxName; volume?: number; pitch?: number; delay?: number }
  | { tone: number; sec: number; delay?: number };
export type Buzz = 'light' | 'medium' | 'success';

export interface Act {
  move: Move;
  props: Prop[];
  mood?: OtterMood;
}
export interface Anim extends Act {
  cues: Cue[];
  buzz: Buzz;
}

const burst = (glyph: string, n: number, radius: number, over: Partial<Prop> = {}): Prop[] =>
  Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI / Math.max(4, n));
    return {
      glyph, x: Math.cos(angle) * 20, y: Math.sin(angle) * 20 - 8,
      dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius, delay: i * 60, ms: 900, size: 16, ...over,
    };
  });

export const ANIMS: Record<AnimId, Anim> = {
  'float-heart': {
    move: { ms: 1500, y: [0, -4, 3, -4, 0] },
    props: [
      { glyph: '💗', x: 8, y: -26, dx: 6, dy: -34, ms: 1200, size: 18 },
      { glyph: '💗', x: 22, y: -18, dx: 12, dy: -38, delay: 180, ms: 1200, size: 14 },
      { glyph: '💗', x: -6, y: -22, dx: -4, dy: -36, delay: 320, ms: 1200, size: 12 },
    ],
    mood: 'love', cues: [{ sfx: 'pop' }], buzz: 'light',
  },
  peek: {
    move: { ms: 1300, y: [0, 30, 30, -4, 0], rotate: [0, 0, 0, 8, 0], times: [0, 0.2, 0.35, 0.65, 1] },
    props: [{ glyph: '👀', x: 34, y: -28, dy: -8, delay: 620, ms: 900, size: 22 }],
    mood: 'excited', cues: [{ sfx: 'whoosh' }], buzz: 'light',
  },
  'open-arms': {
    move: { ms: 1500, scale: [1, 1.12, 1.12, 1], times: [0, 0.4, 0.65, 1] },
    props: [{ glyph: 'ring', x: 0, y: 0, ms: 1300, size: 44, grow: 2.6 }],
    mood: 'love', cues: [{ tone: 196, sec: 0.3 }], buzz: 'medium',
  },
  sparkle: {
    move: { ms: 900, rotate: [0, -6, 6, -6, 6, 0] },
    props: burst('✨', 5, 26, { ms: 800 }),
    mood: 'happy', cues: [{ sfx: 'match' }], buzz: 'light',
  },
  roll: {
    move: { ms: 900, rotate: [0, 360] },
    props: [
      { glyph: 'drop', x: -20, y: 18, dx: -14, dy: -18, delay: 120, ms: 700, size: 9 },
      { glyph: 'drop', x: 20, y: 18, dx: 14, dy: -22, delay: 260, ms: 700, size: 11 },
      { glyph: 'drop', x: 6, y: 22, dx: 4, dy: -34, delay: 400, ms: 700, size: 8 },
    ],
    mood: 'happy', cues: [{ sfx: 'slide' }], buzz: 'light',
  },
  puff: {
    move: { ms: 1100, scale: [1, 1.18, 1.18, 1], times: [0, 0.3, 0.6, 1] },
    props: burst('⭐', 5, 30, { delay: 260, ms: 800, size: 15 }),
    mood: 'excited', cues: [{ sfx: 'success' }], buzz: 'medium',
  },
  reach: {
    move: { ms: 1500, x: [0, 24, 24, 0], times: [0, 0.4, 0.6, 1] },
    props: [0, 1, 2, 3].map((i) => ({ glyph: 'dash', x: -28 + i * 9, y: 30, delay: 120 + i * 80, ms: 900, size: 6 })),
    mood: 'love', cues: [{ sfx: 'whoosh' }], buzz: 'light',
  },
  sunrise: {
    move: { ms: 1500, y: [0, -10, -10, 0], times: [0, 0.45, 0.7, 1] },
    props: [{ glyph: '☀️', x: -34, y: 6, dx: 16, dy: -44, ms: 1500, size: 26 }],
    mood: 'happy', cues: [{ tone: 392, sec: 0.25 }, { tone: 523, sec: 0.3, delay: 0.22 }], buzz: 'light',
  },
  moonrise: {
    move: { ms: 1600, y: [0, 6, 6, 0], times: [0, 0.4, 0.75, 1] },
    props: [
      { glyph: '🌙', x: -34, y: 4, dx: 16, dy: -42, ms: 1600, size: 24 },
      { glyph: '✨', x: 16, y: -34, delay: 500, ms: 900, size: 11 },
      { glyph: '✨', x: 32, y: -22, delay: 720, ms: 880, size: 9 },
    ],
    mood: 'sleepy', cues: [{ tone: 330, sec: 0.4 }], buzz: 'light',
  },
  wave: {
    move: { ms: 1200, rotate: [0, 12, -12, 12, -12, 12, 0] },
    props: [{ glyph: '👋', x: 34, y: -22, dy: -6, ms: 1100, size: 22 }],
    mood: 'happy', cues: [{ sfx: 'pop' }], buzz: 'light',
  },
  bounce: {
    move: { ms: 1000, y: [0, -18, 0, -12, 0], scaleX: [1, 0.94, 1.1, 0.96, 1], scaleY: [1, 1.08, 0.9, 1.04, 1] },
    props: [],
    mood: 'excited', cues: [{ sfx: 'tap' }, { sfx: 'tap', delay: 0.42 }], buzz: 'light',
  },
  splash: {
    move: { ms: 1100, y: [0, 24, -14, 0], times: [0, 0.35, 0.65, 1] },
    props: burst('drop', 6, 32, { delay: 420, ms: 700, size: 9 }),
    mood: 'excited', cues: [{ sfx: 'splash' }], buzz: 'light',
  },
};

/** The two-otter scenes: what the left and right otter do at the same moment. */
export interface Scene {
  left?: Act;
  right?: Act;
  /** a ring sets off from the left otter and travels to the right one */
  ring?: boolean;
  cues: Cue[];
  buzz?: Buzz;
}
export type Side = 'left' | 'right';

const act = (id: AnimId): Act => ANIMS[id];
const still = (mood?: OtterMood): Act => ({ move: { ms: 900, y: [0, -3, 0] }, props: [], mood });

/** One otter performs a ripple. When it is my own send, a ring may travel to a partner who is here. */
export function soloScene(id: AnimId, side: Side, ring = false): Scene {
  const anim = ANIMS[id];
  return { [side]: anim, ring, cues: anim.cues, buzz: anim.buzz };
}

/** An answer, performed by both. `by` is the side of the person who answered. */
export function answerScene(kind: AnswerKind, by: Side): Scene {
  const pair = (who: Act, other: Act): Pick<Scene, 'left' | 'right'> => (by === 'left' ? { left: who, right: other } : { left: other, right: who });
  switch (kind) {
    case 'wave':
      return { left: act('wave'), right: act('wave'), cues: [{ sfx: 'pop' }], buzz: 'light' };
    case 'squeeze': {
      const lean: Act = { move: { ms: 1500, x: [0, 46, 46, 0], rotate: [0, 8, 8, 0], times: [0, 0.35, 0.7, 1] }, props: [], mood: 'love' };
      const heart: Prop = { glyph: '💞', x: 40, y: -26, dy: -26, delay: 480, ms: 1000, size: 24 };
      return { ...pair({ ...lean, props: [heart] }, lean), cues: [{ sfx: 'match', delay: 0.3 }], buzz: 'medium' };
    }
    case 'chat':
      return { ...pair({ ...act('bounce'), props: [{ glyph: '💬', x: 32, y: -28, dy: -8, ms: 1300, size: 24 }] }, still('happy')), cues: [{ sfx: 'pop' }], buzz: 'light' };
    case 'call':
      return {
        ...pair({ move: { ms: 1200, rotate: [0, -8, 8, -8, 8, 0] }, props: [{ glyph: '🐚', x: 32, y: -18, ms: 1300, size: 24 }], mood: 'happy' }, still('happy')),
        cues: [{ tone: 660, sec: 0.12 }, { tone: 784, sec: 0.12, delay: 0.16 }, { tone: 660, sec: 0.12, delay: 0.42 }], buzz: 'light',
      };
    case 'omw':
      return {
        ...pair(
          { move: { ms: 1600, x: [0, 90, 90, 0], y: [0, -4, 3, 0], times: [0, 0.5, 0.75, 1] }, props: [{ glyph: '⛵', x: -26, y: 20, dx: 60, ms: 1100, size: 20 }], mood: 'excited' },
          still('love'),
        ),
        cues: [{ sfx: 'whoosh' }], buzz: 'light',
      };
  }
}

/** The four ways to celebrate a win, always by both otters. */
export function cheerScene(cheer: CheerKind): Scene {
  const cues: Cue[] = [{ sfx: 'levelup' }];
  switch (cheer) {
    case 'splash-dance': {
      const dance: Act = { move: { ms: 1500, y: [0, -20, 0, -20, 0, -10, 0], scaleY: [1, 1.08, 0.9, 1.08, 0.9, 1.04, 1] }, props: burst('drop', 6, 34, { ms: 900, size: 9 }), mood: 'excited' };
      return { left: dance, right: dance, cues, buzz: 'success' };
    }
    case 'kelp-confetti': {
      const arms: Act = {
        move: { ms: 1500, y: [0, -12, -12, 0], scale: [1, 1.1, 1.1, 1], times: [0, 0.3, 0.7, 1] },
        props: [...burst('🌿', 3, 40, { ms: 1200, size: 16 }), ...burst('⭐', 4, 34, { delay: 160, ms: 1100, size: 13 })], mood: 'excited',
      };
      return { left: arms, right: arms, cues, buzz: 'success' };
    }
    case 'victory-lap':
      return {
        left: { move: { ms: 1600, x: [0, 70, 130, 70, 0], y: [0, -26, 0, 26, 0] }, props: [{ glyph: '🏁', x: 0, y: -40, delay: 900, ms: 700, size: 20 }], mood: 'happy' },
        right: { move: { ms: 1600, x: [0, 70, 130, 70, 0], y: [0, 26, 0, -26, 0] }, props: [], mood: 'happy' },
        cues, buzz: 'success',
      };
    case 'tail-drum': {
      const drum: Act = {
        move: { ms: 1500, rotate: [0, -5, 5, -6, 6, -8, 8, -9, 9, -9, 9, 0], times: [0, 0.2, 0.36, 0.48, 0.58, 0.66, 0.73, 0.79, 0.84, 0.88, 0.92, 1] },
        props: [{ glyph: '🌟', x: 0, y: -34, dy: -18, delay: 1100, ms: 900, size: 26 }], mood: 'excited',
      };
      return { left: drum, right: drum, cues, buzz: 'success' };
    }
  }
}

export function playCues(scene: Pick<Scene, 'cues' | 'buzz'>, volume = 1): void {
  for (const cue of scene.cues) {
    if ('sfx' in cue) sfx.play(cue.sfx, { volume: (cue.volume ?? 0.8) * volume, pitch: cue.pitch, delay: cue.delay });
    else sfx.tone(cue.tone, cue.sec, { volume: 0.4 * volume, delay: cue.delay });
  }
  if (scene.buzz === 'medium') haptics.medium();
  else if (scene.buzz === 'success') haptics.success();
  else if (scene.buzz === 'light') haptics.light();
}

/** Sending: my otter performs, a ring sets off, and a partner who is here perks up as it arrives. */
export function sendScene(id: AnimId, partnerHere: boolean): Scene {
  const perk: Act = { move: { ms: 1500, y: [0, 0, -9, 0], scale: [1, 1, 1.05, 1], times: [0, 0.62, 0.8, 1] }, props: [], mood: 'happy' };
  return { ...soloScene(id, 'left', true), ...(partnerHere ? { right: perk } : {}) };
}

/** A playful poke: a small splash on one otter. */
export function pokeScene(side: Side): Scene {
  const splash: Act = { move: { ms: 520, y: [0, 7, -5, 0] }, props: burst('drop', 5, 26, { delay: 0, ms: 520, size: 8 }), mood: 'happy' };
  return { [side]: splash, cues: [{ sfx: 'splash', volume: 0.4 }], buzz: 'light' };
}
