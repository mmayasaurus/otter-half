// Debounced draft writes (spec 4.2): one timer per draft, shared by every hook instance, flushed when the owner
// unmounts and when the page is hidden, so the last words typed are never lost.

export const DRAFT_DEBOUNCE_MS = 600;

interface Waiting { timer: ReturnType<typeof setTimeout>; write: () => void }
const waiting = new Map<string, Waiting>();
let listening = false;

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('pagehide', flushAllDrafts);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAllDrafts();
  });
}

export function scheduleDraft(key: string, write: () => void): void {
  listen();
  const old = waiting.get(key);
  if (old) clearTimeout(old.timer);
  waiting.set(key, { write, timer: setTimeout(() => flushDraft(key), DRAFT_DEBOUNCE_MS) });
}
/** Forgets a write that has not happened yet (the words were sealed or cleared). */
export function cancelDraft(key: string): void {
  const w = waiting.get(key);
  if (!w) return;
  clearTimeout(w.timer);
  waiting.delete(key);
}
export function flushDraft(key: string): void {
  const w = waiting.get(key);
  if (!w) return;
  cancelDraft(key);
  w.write();
}
export function flushAllDrafts(): void {
  for (const key of [...waiting.keys()]) flushDraft(key);
}
