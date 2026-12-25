// What the two otters are doing right now because of a touch: short-lived, module-level, never stored.
import { HOME } from '../config';
import { createStore } from '../store';
import type { IncomingTouch, TouchId } from '../types';

export interface Gesture {
  touch: TouchId;
  id: string;
}
export interface Flight extends Gesture {
  /** 'out': from my otter to theirs. */
  dir: 'out' | 'in';
}
export interface StageState {
  mine: Gesture | null;
  theirs: Gesture | null;
  flights: readonly Flight[];
  /** My otter bounces when a touch arrives. */
  bounce: string | null;
  /** Shells just earned, shown under the touch row. */
  earned: { shells: number; id: string } | null;
}

const EMPTY: StageState = { mine: null, theirs: null, flights: [], bounce: null, earned: null };
export const stage = createStore<StageState>(EMPTY);
/** The touch being heard now (live or replayed). */
export const incoming = createStore<IncomingTouch | null>(null);
/** The line under the touch row about something that arrived: "Bo cooed at you." */
export const arrival = createStore<string | null>(null);
/** The Float is on screen (HomeScreen keeps it honest); elsewhere a live touch becomes a toast. */
export const floatShown = createStore(false);

export const FLIGHT_MS = 700;

/** Runs `undo` after `ms`; a no-op when the state moved on in between because each undo checks its own id. */
function later(ms: number, undo: () => void): void {
  setTimeout(undo, ms);
}

export function gesture(who: 'mine' | 'theirs', touch: TouchId, id: string): void {
  stage.set((s) => ({ ...s, [who]: { touch, id } }));
  later(HOME.POSE_MS, () => stage.set((s) => (s[who]?.id === id ? { ...s, [who]: null } : s)));
}

export function fly(dir: Flight['dir'], touch: TouchId, id: string): void {
  const key = `${dir}-${id}`;
  stage.set((s) => ({ ...s, flights: [...s.flights.slice(-3), { dir, touch, id: key }] }));
  later(FLIGHT_MS + 350, () => stage.set((s) => ({ ...s, flights: s.flights.filter((f) => f.id !== key) })));
}

export function arrive(touch: TouchId, id: string, via: IncomingTouch['via'], caption: string | null): void {
  incoming.set({ touch, id, via });
  gesture('theirs', touch, id);
  fly('in', touch, id);
  later(FLIGHT_MS, () => {
    stage.set((s) => ({ ...s, bounce: id }));
    later(400, () => stage.set((s) => (s.bounce === id ? { ...s, bounce: null } : s)));
  });
  later(HOME.POSE_MS, () => {
    if (incoming.get()?.id === id) incoming.set(null);
  });
  if (caption !== null) say(caption);
}

let captionRun = 0;
export function say(caption: string, ms: number = HOME.PHASE_IDLE_MS): void {
  const run = (captionRun += 1);
  arrival.set(caption);
  later(ms, () => {
    if (run === captionRun) arrival.set(null);
  });
}

export function earn(shells: number, id: string): void {
  stage.set((s) => ({ ...s, earned: { shells, id } }));
  later(4000, () => stage.set((s) => (s.earned?.id === id ? { ...s, earned: null } : s)));
}
