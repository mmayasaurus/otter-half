// Small per-phone notes that survive a reload. Storage can be missing or full; nothing here is needed to play.
export function keep(area: 'local' | 'session', key: string, value: unknown): void {
  try {
    const store = area === 'local' ? localStorage : sessionStorage;
    if (value === null) store.removeItem(key);
    else store.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn('[party-trivia] this phone could not keep a note', error);
  }
}
export function recallText(area: 'local' | 'session', key: string): string | null {
  try {
    return (area === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    // Storage is blocked: the same as nothing kept.
    return null;
  }
}
export function recall<T>(area: 'local' | 'session', key: string): T | null {
  const text = recallText(area, key);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    // Not something this version wrote.
    return null;
  }
}

/** A drawn question waits here until the move that carries it has been accepted, so a retry deals nothing new. */
export async function stashed<T>(key: string, draw: () => Promise<T>): Promise<T> {
  const waiting = recall<T>('session', key);
  if (waiting) return waiting;
  const fresh = await draw();
  keep('session', key, fresh);
  return fresh;
}
