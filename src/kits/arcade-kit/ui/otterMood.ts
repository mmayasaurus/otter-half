// The HUD otter's mood. One shell is on screen at a time, so this is a small module-level store: the hook works both
// in the component that renders ArcadeShell and anywhere below it.
import { useMemo, useSyncExternalStore } from 'react';
import type { OtterMood } from '@/core/ui';

let base: OtterMood = 'calm';
let flash: OtterMood | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((l) => l());

/** The shell's own mood: sleepy while paused or while the partner is away. */
export function setShellMood(mood: OtterMood): void {
  if (base === mood) return;
  base = mood;
  emit();
}

function react(mood: OtterMood, ms: number): void {
  if (timer) clearTimeout(timer);
  flash = mood;
  timer = setTimeout(() => {
    flash = null;
    timer = null;
    emit();
  }, ms);
  emit();
}

export function resetShellMood(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  flash = null;
  base = 'calm';
  emit();
}

const current = (): OtterMood => (base === 'sleepy' ? base : flash ?? base);

export function useShellMood(): OtterMood {
  return useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, current, current);
}

const REACT_MS = 900;

/** Lets the feature make the HUD otter react. Durations default to 900 ms. */
export function useShellOtter(): { cheer(ms?: number): void; ouch(ms?: number): void } {
  return useMemo(() => ({
    cheer: (ms = REACT_MS) => react('excited', ms),
    ouch: (ms = REACT_MS) => react('worried', ms),
  }), []);
}
