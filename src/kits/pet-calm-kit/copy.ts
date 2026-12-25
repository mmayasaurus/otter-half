// Every word the Calm Kit shows. Voice: warm, short, lightly witty, second person, no health promises.
import type { BreathBasis, BreathPattern, BreathPhaseKind, SafetyKind } from './types';

export const BASIS_LABEL: Record<BreathBasis, string> = {
  'well-studied': 'Well-studied',
  promising: 'Promising',
  traditional: 'Traditional',
};

/** Shown wherever a list of basis chips appears. */
export const BASIS_LEGEND =
  'Labels say how much research sits behind a pattern, not how nice it feels. Pick what suits you.';

export const PHASE_WORDS: Record<BreathPhaseKind, { word: string; sub?: string }> = {
  in: { word: 'Breathe in' },
  'top-up': { word: 'One more sip' },
  hold: { word: 'Pause softly', sub: 'or keep flowing' },
  out: { word: 'Breathe out' },
  rest: { word: 'Rest here', sub: 'or keep flowing' },
};

/** The word and optional sub line for a phase of a pattern (pattern overrides win). */
export function phaseWords(p: BreathPattern, kind: BreathPhaseKind): { word: string; sub?: string } {
  const base = PHASE_WORDS[kind];
  const override = p.words?.[kind];
  return override ? { word: override, sub: base.sub } : base;
}

export const SAFETY_TEXT: Record<SafetyKind, { full: string; compact: string }> = {
  breath: {
    full: 'Stop any time. If you feel dizzy or tingly, let your breath return to its own pace. Pauses are always optional.',
    compact: 'Stop any time. Breathe normally if dizzy.',
  },
  stretch: {
    full: "Go gently, about half effort. Skip anything that hurts or doesn't suit your body today. Stop any time.",
    compact: "Half effort. Skip what doesn't suit you.",
  },
  general: {
    full: 'This is a cozy routine, not medical care. Take what helps and leave the rest.',
    compact: 'A cozy routine, not medical care.',
  },
};

export const PACER_COPY = {
  begin: 'Begin',
  pause: 'Pause',
  resume: 'Resume',
  finish: 'Finish here',
  stepOut: 'Step out',
  cues: 'Cues',
  sound: 'Sound',
  vibration: 'Vibration',
  words: 'Words',
  cueVolume: 'Cue volume',
  gentler: 'Gentler pace',
  gentlerSub: 'Every count a quarter shorter.',
  noHolds: 'No holds',
  noHoldsSub: 'Just in and out.',
  settle: 'Settle in',
  paused: 'Paused. Pick up on the next breath in.',
  tapForSound: 'Tap anywhere for sound.',
  lessThanMinute: 'Less than a minute left',
  startingTogether: (n: number) => `Starting together in ${n}`,
  minutesLeft: (n: number) => `About ${n} ${n === 1 ? 'minute' : 'minutes'} left`,
} as const;

/** The accessible label of the session bar. Never a digital clock. */
export function timeLeftLabel(remainingMs: number): string {
  if (remainingMs < 60_000) return PACER_COPY.lessThanMinute;
  return PACER_COPY.minutesLeft(Math.round(remainingMs / 60_000));
}

export const SCENE_TEXT = {
  solo: 'Your otter floats on a slow swell',
  duet: 'Both otters float paw to paw',
  echo: "Your otter floats beside a soft echo of your partner's otter",
  paused: 'Your otter rests at low water under a ribbon of kelp',
  done: 'The water has settled flat',
  still: 'A tide gauge fills as you breathe in and drains as you breathe out',
} as const;

export type ClosingPool = 'full' | 'early' | 'duet';

/** Three pools of eight. At most 60 characters; no times, no amounts, no comparing, no promised effect. */
export const CLOSING_LINES: Record<ClosingPool, string[]> = {
  full: [
    "That's the tide turned. Nicely floated.",
    'Fur fluffed, shoulders lower. Good.',
    'A few slow ones in the bank.',
    "The water's a little flatter now.",
    'Back on the raft. Whiskers dry.',
    'Swell ridden, start to end.',
    'That was a proper float.',
    "The kelp's still swaying. You can stop.",
  ],
  early: [
    'Short float. Still a float.',
    'You stopped where you needed to. Good call.',
    'Out of the water already. Fair enough.',
    'A dip counts as a swim.',
    'Enough is a fine place to stop.',
    'The swell will keep. Off you go.',
    'Paws on dry land. Good.',
    'Some floats are just a toe in. Lovely.',
  ],
  duet: [
    'Two otters, one swell.',
    'Same swell, different shores.',
    'Breathed in step. Paws still linked.',
    'One tide, two sets of whiskers.',
    'You rose and fell together. Tidy.',
    'A shared swell. Nothing else needed.',
    'Side by side on the same water.',
    'The raft held. So did you two.',
  ],
};

/** Small stable string hash (FNV-1a). Same input, same number, on every phone. */
export function seedIndex(seed: string | number, size: number): number {
  const text = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  return size > 0 ? (h >>> 0) % size : 0;
}

/** A seeded pick: both phones of a duet pass the shared `startAt` and show the same line. */
export function closingLine(pool: ClosingPool, seed: string | number): string {
  const lines = CLOSING_LINES[pool];
  return lines[seedIndex(seed, lines.length)];
}

export const SOUND_COPY = {
  tapToStart: 'Tap to start sound',
  muted: 'Sound is switched off in Settings',
  hint: 'Sounds play while Otter Half is open and your screen is on.',
  help: 'No sound? Check the silent switch and volume.',
  volume: 'Volume',
  stopAfter: 'Stop after',
  play: 'Play',
  stop: 'Stop',
  fadesIn: (m: number) => `Fades out in ${m} min`,
  fadingNow: 'Fading out',
} as const;

export function stopAfterLabel(sec: number | null): string {
  if (sec === null) return 'Off';
  if (sec >= 3600) return sec === 3600 ? '1 hour' : `${Math.round(sec / 3600)} hours`;
  return `${Math.round(sec / 60)} min`;
}

export const STEP_COPY = {
  next: 'Next',
  done: 'Done',
  skip: 'Skip',
  back: 'Back',
  finish: 'Finish here',
  standard: 'Standard version',
  startTimer: 'Start the timer',
  pauseTimer: 'Pause the timer',
  timerDone: 'Timer finished',
  of: (i: number, total: number) => `${i} of ${total}`,
} as const;
