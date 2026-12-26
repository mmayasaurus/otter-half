// What the board remembers while other screens are open: where it was scrolled to, and which pin to show next.
// Device memory only; nothing here is synced or stored.
import { useSyncExternalStore } from 'react';

/** Last known view, so a note written on another screen lands where its author was looking. */
export const boardView = { scrollTop: 0, height: 600, scale: 0.36 };

export type RevealHow = 'drop' | 'select' | 'wiggle' | 'show';
export interface Reveal {
  id: string;
  how: RevealHow;
}

let reveal: Reveal | null = null;
const listeners = new Set<() => void>();

export function requestReveal(next: Reveal | null): void {
  reveal = next;
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
export const useReveal = (): Reveal | null => useSyncExternalStore(subscribe, () => reveal, () => null);

/** The viewer route that already has the board under it in the history (see App.tsx). */
export const viewerStack = { path: '' };

const NEW_DOODLE = 'us-board.newDoodle';
const TOLD_DOODLE = 'us-board.toldDoodle';
function readKey(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null; // storage blocked: the doodle is then treated as an existing one
  }
}
function writeKey(key: string, value: string | null): void {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    /* storage blocked: see readKey() */
  }
}
/** The doodle created in this visit: removed again if it stays empty, counted as a pin if it does not. */
export const newDoodle = {
  get: (): string | null => readKey(NEW_DOODLE),
  set: (id: string | null): void => writeKey(NEW_DOODLE, id),
  /** Counted and told already, because the app was put away in the middle of it. */
  told: (id: string): boolean => readKey(TOLD_DOODLE) === id,
  setTold: (id: string): void => writeKey(TOLD_DOODLE, id),
};

/** A link to a pin that has been washed: the wash page opens it. */
export const washViewer = { id: '' };
/** Pins that have already wiggled in this session, by what was new about them. */
export const wiggled = new Map<string, number>();
