// Waiting until something has been quiet for a while (spec 4.5 step 1): the kit records a match a moment after both
// votes are there, and resolving in that moment would call a real match "nothing crossed".
export interface Settler<T> { push(value: T | null): void; stop(): void }

/** `fire` runs once, `quietMs` after the last change of `value`. null means "not ready": it stops the wait. */
export function createSettler<T>(quietMs: number, same: (a: T, b: T) => boolean, fire: (value: T) => void): Settler<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let held: { value: T } | null = null;
  const stop = (): void => {
    clearTimeout(timer);
    held = null;
  };
  return {
    stop,
    push(value) {
      if (value === null) return stop();
      if (held && same(held.value, value)) return;
      clearTimeout(timer);
      held = { value };
      timer = setTimeout(() => fire(value), quietMs);
    },
  };
}
export const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().join() === [...b].sort().join();
