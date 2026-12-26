// The order rows keep while the list is being ticked. A finished row belongs at the bottom of its group, but if it sank
// at once the next goal would slide under the thumb and take the second half of a double tap. Pure.

/** Rows stay put for this long after the last tick, then finished ones sink. */
export const STEADY_MS = 1500;
/** After rows did move, taps are ignored for this long: they were aimed at what was there before. */
export const MOVED_MS = 600;

/** What is on screen keeps its place; what is new goes right behind the row it belongs after. */
export function steadyOrder(shown: readonly string[], natural: readonly string[]): string[] {
  const wanted = new Set(natural);
  const out = shown.filter((key) => wanted.has(key));
  const placed = new Set(out);
  natural.forEach((key, i) => {
    if (placed.has(key)) return;
    out.splice(i === 0 ? 0 : out.indexOf(natural[i - 1]) + 1, 0, key);
    placed.add(key);
  });
  return out;
}

export const sameOrder = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((key, i) => key === b[i]);

/** Did anything that was on screen change places (or leave from above something else)? Rows added at the end do not count. */
export const rowsMoved = (before: readonly string[], after: readonly string[]): boolean => before.some((key, i) => after[i] !== key);
