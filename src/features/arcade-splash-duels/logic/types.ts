// The splash interface (spec 4.1). One splash is a pure prompt generator, a pure reducer over a tape of inputs and a
// pure settlement; the picture is a separate React component that only reads the state it is given.
import type { ComponentType } from 'react';
import type { Rng } from '@/core/gamekit';
import type { ComfortLevel, Seed } from '@/kits/arcade-kit';

export const GAME_ID = 'arcade-splash-duels';
export const VARIANT_ID = 'gauntlet3';
/** Raise it whenever the same seed and inputs could give another score. */
export const RULES_VERSION = 1;

export type SplashId = 'quick-paws' | 'heave-ho' | 'number-nibbles' | 'thumb-type' | 'shell-count' | 'tide-order';
export type SplashFamily = 'reflex' | 'mind' | 'fingers';

/** One input or display event: ms since "go" on this phone, a code, up to two small integers. */
export type TapeEvent = readonly [t: number, code: number, a?: number, b?: number];
export type Tape = readonly TapeEvent[];
/** Reserved code: "time has reached t". Never stored in a tape. */
export const TICK = 0;

/** One player's generosity, from their comfort level (spec 4.2). */
export interface Ease {
  level: ComfortLevel;
  extraMs: number;
  freeSlips: number;
  slipMs: number;
  perfectMs: number;
  goodMs: number;
  showPct: number;
  reach: number;
  hints: boolean;
}

export interface SplashScore {
  /** Integer 0..1000; the only number that decides anything. */
  points: number;
  /** The splash's natural stat (avg ms, pull, correct count ...). */
  raw: number;
  /** 'avg 312 ms · 1 false start' */
  line: string;
  slips: number;
}

export interface SplashProgress {
  /** 0..100 */
  p: number;
  /** Splash-specific live value (Heave Ho: pull). */
  x?: number;
}

/** The rules of one splash. Methods, so that a typed splash still fits the untyped registry. */
export interface SplashRules<P = unknown, S = unknown> {
  id: SplashId;
  title: string;
  verb: string;
  icon: string;
  blurb: string;
  howTo: readonly string[];
  family: SplashFamily;
  /** Base play window, 8,000..25,000. */
  windowMs: number;
  /** True: `ease.extraMs` is added to the window. */
  usesExtra: boolean;
  /** Pure; never reads comfort. */
  generate(seed: Seed): P;
  init(prompt: P): S;
  /** Pure reducer. Returns the same object when nothing changed, so a frame without news costs no render. */
  step(prompt: P, state: S, ev: TapeEvent, ease: Ease): S;
  settle(prompt: P, state: S, ease: Ease, windowMs: number): SplashScore;
  progress(prompt: P, state: S): SplashProgress;
  /** When everything has been answered: the moment the splash may end before its window closes. */
  endsAt(prompt: P, state: S, ease: Ease): number | undefined;
  /** Pebble's inputs, judged like a player's (always with the rolling ease). */
  bot(prompt: P, level: ComfortLevel, random: Rng): Tape;
}

/** Milliseconds since "go"; the only clock a splash reads. */
export interface SplashClock {
  now(): number;
  /** The same clock at a `performance.now()`-style stamp, such as `event.timeStamp`. */
  at(stamp: number): number;
}

export interface SplashPlayProps<P = unknown, S = unknown> {
  prompt: P;
  ease: Ease;
  /** Live state, already advanced to the current frame by the runner. */
  state: S;
  windowMs: number;
  clock: SplashClock;
  tint: { body: string; accent: string };
  /** `stamp` is the event's own time stamp: a tap is timed at the finger, not at the next frame. */
  record(code: number, a?: number, b?: number, stamp?: number): void;
  /** Live values of the other side (partner or Pebble). */
  partner?: SplashProgress;
  /** useCalmEffects() */
  calm: boolean;
}

export type SplashPlay = ComponentType<SplashPlayProps>;
export interface SplashDef extends SplashRules {
  Play: SplashPlay;
}
