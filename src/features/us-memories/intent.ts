// "Open that screen with its side sheet (or its editor) already up": a note one screen leaves for the next. It goes stale
// by itself, so nothing has to clear it and rendering twice reads it twice.
type What = 'side' | 'edit';
let note: { kid: string; what: What; at: number } | null = null;
const FRESH_MS = 1_500;

export function leaveIntent(kid: string, what: What): void {
  note = { kid, what, at: performance.now() };
}
export const takeIntent = (kid: string, what: What): boolean =>
  note !== null && note.kid === kid && note.what === what && performance.now() - note.at < FRESH_MS;
