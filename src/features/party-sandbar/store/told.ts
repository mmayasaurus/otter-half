// "Told" with a four-second way back (spec 3.4). Held outside React on purpose: play-kit's functions need its
// provider, and when the whole Sandbar unmounts that provider goes before any screen inside it does. App.tsx
// therefore flushes first, and a story ticked a second before leaving is still recorded.
export const UNDO_MS = 4000;

type Commit = () => void;
const waiting = new Map<string, { timer: ReturnType<typeof setTimeout>; commit: Commit }>();

export function tellSoon(id: string, commit: Commit): void {
  undoTold(id);
  waiting.set(id, { commit, timer: setTimeout(() => settle(id), UNDO_MS) });
}

/** True when there was still something to take back. */
export function undoTold(id: string): boolean {
  const w = waiting.get(id);
  if (!w) return false;
  clearTimeout(w.timer);
  return waiting.delete(id);
}

function settle(id: string): void {
  const w = waiting.get(id);
  if (undoTold(id)) w?.commit();
}

export function flushTold(): void {
  for (const id of [...waiting.keys()]) settle(id);
}
