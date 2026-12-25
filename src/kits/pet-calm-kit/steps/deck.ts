// The step deck as a pure reducer: which card is showing, which steps were done or skipped.
import type { DeckSummary, SessionSummary, StepDef } from '../types';

export interface DeckState {
  /** Index of the card that is showing. Equal to `total` once the deck is finished. */
  index: number;
  total: number;
  ids: string[];
  stepsDone: string[];
  stepsSkipped: string[];
  /** True once the last card was passed with Next or Skip. */
  passedLast: boolean;
}

export type DeckAction = { type: 'next' } | { type: 'skip' } | { type: 'back' };

export function deckInit(steps: Pick<StepDef, 'id'>[]): DeckState {
  return {
    index: 0,
    total: steps.length,
    ids: steps.map((s) => s.id),
    stepsDone: [],
    stepsSkipped: [],
    passedLast: steps.length === 0,
  };
}

function without(list: string[], id: string): string[] {
  return list.filter((x) => x !== id);
}

export function deckReduce(s: DeckState, action: DeckAction): DeckState {
  if (action.type === 'back') {
    if (s.index <= 0 || s.passedLast) return s;
    const id = s.ids[s.index - 1];
    return { ...s, index: s.index - 1, stepsDone: without(s.stepsDone, id), stepsSkipped: without(s.stepsSkipped, id) };
  }
  if (s.passedLast || s.index >= s.total) return s;
  const id = s.ids[s.index];
  const isLast = s.index === s.total - 1;
  const base = { ...s, index: s.index + 1, passedLast: isLast };
  if (action.type === 'next') {
    return { ...base, stepsDone: [...without(s.stepsDone, id), id], stepsSkipped: without(s.stepsSkipped, id) };
  }
  return { ...base, stepsSkipped: [...without(s.stepsSkipped, id), id], stepsDone: without(s.stepsDone, id) };
}

export function deckIsLast(s: DeckState): boolean {
  return s.total > 0 && s.index === s.total - 1;
}

/** `completed` = the last card was passed and at least one step was done (not only skipped). */
export function deckSummary(s: DeckState, session: SessionSummary): DeckSummary {
  return {
    ...session,
    completed: s.passedLast && s.stepsDone.length >= 1,
    stepsDone: [...s.stepsDone],
    stepsSkipped: [...s.stepsSkipped],
  };
}

/** The summary of a deck that never ran (zero steps). */
export function emptyDeckSummary(nowMs: number): DeckSummary {
  return {
    elapsedSec: 0,
    plannedSec: 0,
    completed: false,
    counted: false,
    minutes: 0,
    endedBy: 'finished',
    startedAt: nowMs,
    endedAt: nowMs,
    stepsDone: [],
    stepsSkipped: [],
  };
}

// ---- the card's timer ---------------------------------------------------------------------------

export interface TimelinePosition {
  /** Index of the running segment; the last one when finished. */
  segment: number;
  /** 0..1 inside the segment. */
  progress: number;
  /** Whole seconds left in the segment. */
  secondsLeft: number;
  finished: boolean;
}

/** Where a card's timer is after `elapsedMs` of running time. Zero-length segments are skipped. */
export function timelineAt(segments: { seconds: number }[], elapsedMs: number): TimelinePosition {
  const t = Math.max(0, elapsedMs);
  let start = 0;
  for (let i = 0; i < segments.length; i++) {
    const ms = Math.max(0, segments[i].seconds * 1000);
    if (ms > 0 && t < start + ms) {
      return { segment: i, progress: (t - start) / ms, secondsLeft: Math.ceil((start + ms - t) / 1000), finished: false };
    }
    start += ms;
  }
  return { segment: Math.max(0, segments.length - 1), progress: 1, secondsLeft: 0, finished: true };
}

export function timelineTotalMs(segments: { seconds: number }[]): number {
  return segments.reduce((sum, s) => sum + Math.max(0, s.seconds * 1000), 0);
}
