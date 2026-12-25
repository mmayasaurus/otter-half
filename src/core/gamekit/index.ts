// @/core/gamekit — the canvas and game-logic toolkit: loop, input, seeded random numbers, grids,
// particles, tweens, on-screen controls and the HUD / pause / game-over components.
// Reference with examples: docs/api/gamekit.md

// Seeded random numbers — identical on both phones
export { rng, rngFromState, seedFrom, randomSeed } from './rng';
export type { Rng, RngState, Seed } from './rng';
export { dailySeed, dailySeedFor, localDayKey } from './daily';

// Canvas surface
export { GameCanvas } from './GameCanvas';
export type { GameCanvasHandle, GameCanvasProps, Surface } from './GameCanvas';
export { computeFit, fitToCss, fitToLogical, pickDpr } from './surface';
export type { Fit, FitMode } from './surface';

// Loop and game-time timers
export { createLoop } from './loop';
export type { Loop, LoopOptions, LoopStats } from './loop';
export { useGameLoop } from './useGameLoop';
export type { UseGameLoopOptions } from './useGameLoop';
export { createTimers } from './timers';
export type { Timers } from './timers';

// Input
export { createInput, DEFAULT_KEYS } from './input';
export type { ActionInput, Input, InputEvents, InputOptions, KeyInput } from './input';
export { createGestures, swipeDirection } from './gestures';
export type {
  ActivePointer,
  DragGesture,
  GestureEvents,
  GestureHost,
  GestureOptions,
  GestureRecognizer,
  PinchGesture,
  PointerGesture,
  PointerSample,
  SwipeDirection,
  SwipeGesture,
  TapGesture,
} from './gestures';

// Motion and maths
export {
  approach,
  circleRectOverlap,
  circlesOverlap,
  clamp,
  clamp01,
  damp,
  dist,
  dist2,
  ease,
  invLerp,
  lerp,
  pointInRect,
  rectsOverlap,
  remap,
  resolveEase,
  tween,
  wrap,
} from './math';
export type { EaseFn, EaseName, Point, Rect } from './math';
export { createTweens } from './tweens';
export type { TweenHandle, TweenOptions, Tweens } from './tweens';
export { createParticles } from './particles';
export type { EmitOptions, Particles, ParticlesConfig, ParticleShape, Span } from './particles';
export { createShake } from './shake';
export type { ScreenShake, ScreenShakeOptions } from './shake';

// Grids
export {
  applyGravity,
  cloneGrid,
  findMatches,
  findRuns,
  floodFill,
  forEachCell,
  fromIndex,
  gridGet,
  gridLine,
  gridSet,
  gridWith,
  inBounds,
  makeGrid,
  mapGrid,
  neighbours,
  toIndex,
} from './grid';
export type { Adjacency, FindRunsOptions, GravityMove, Grid, Run, RunDirection } from './grid';

// On-screen controls
export { ActionButton, DPad } from './controls';
export type { ActionButtonProps, Direction, DPadProps, RepeatOptions } from './controls';

// HUD, pause menu, result card
export { GameHud, GameOver, PauseOverlay } from './hud';
export type {
  GameHudProps,
  GameOutcome,
  GameOverProps,
  GameOverRewards,
  HudSlot,
  HudTone,
  PauseOverlayProps,
} from './hud';

// Theme colours for canvas drawing
export { onThemeChange, themeColors, useThemeColors } from './tokens';
export type { TokenName } from './tokens';
