// Pure rules, no React and no SDK: easy to unit-test (logic.test.ts).
export const NOTE_MAX = 60;

/** What a typed note is stored as: trimmed, single spaces, at most NOTE_MAX characters. Null when nothing is left. */
export function cleanNote(text: string): string | null {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean ? [...clean].slice(0, NOTE_MAX).join('').trimEnd() : null;
}

/** One warm line under the count. */
export function pileLine(count: number): string {
  if (count <= 0) return 'No pebbles yet. Somebody has to go first.';
  if (count === 1) return 'One pebble. A pile has to start somewhere.';
  if (count < 10) return 'Definitely a pile now.';
  return 'Structurally, this is a small hill.';
}
