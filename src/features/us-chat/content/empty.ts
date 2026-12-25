// Empty-thread invitations: twelve rotating one-liners, each under 60 characters (spec 6.5).
export const EMPTY_LINES: readonly string[] = [
  'Quiet waters. Say hi?',
  'First message is the hardest. A wave counts.',
  'Nothing here yet. Tell them about your lunch.',
  "This thread is all yours. Start it badly, it's fine.",
  'Two otters, one thread, zero messages. Fix that?',
  'Send a photo of whatever is in front of you.',
  'A blank page, but friendlier. Go on.',
  'Somebody has to say the first silly thing.',
  'The tide is in and the thread is open.',
  'Start with a sticker. Words can catch up.',
  'No small talk too small for this thread.',
  'What made you smile today? That will do nicely.',
];

export function emptyLine(seed: number): string {
  const n = EMPTY_LINES.length;
  return EMPTY_LINES[((Math.floor(seed) % n) + n) % n]!;
}
