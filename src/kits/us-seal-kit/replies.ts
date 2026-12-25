// ResponseTray banks (spec 6.2). Rules for every line: a full sentence; no advice, no fixing, no "but",
// no ratings. Quiet variants: no exclamation marks, no otter jokes.
import { cyrb53 } from './ids';

export type ReplyKind = 'understand' | 'validate' | 'care';
export const REPLY_KINDS: ReplyKind[] = ['understand', 'validate', 'care'];

export const REPLIES: Record<ReplyKind, string[]> = {
  understand: [
    'I get it.',
    'I think I see what you mean.',
    'Okay, I can picture that.',
    'Got it. Thank you for telling me.',
    "I'm following you, every word.",
    'That lands with me.',
    "I hear what you're saying.",
    "I'm glad I know this now.",
  ],
  validate: [
    'That makes sense.',
    "Of course you'd feel that way.",
    'Anyone would, in your spot.',
    'That adds up to me.',
    "You're not being too much about this.",
    'It makes sense that this matters to you.',
    "I'd feel the same in your place.",
    "That's a completely fair way to see it.",
  ],
  care: [
    "I'm with you.",
    "I'm here, whatever you need.",
    'On your side, always.',
    'Holding your paw on this one.',
    "You don't have to carry this alone.",
    "I'm not going anywhere.",
    'Floating right beside you.',
    "I've got you, and I've got time.",
  ],
};

export const REPLIES_QUIET: Record<ReplyKind, string[]> = {
  understand: ['I hear you.', 'I understand.', "I'm listening.", 'Thank you for telling me.'],
  validate: ['That makes sense to me.', "That's fair.", 'I can see why you feel that.', 'Your side of this makes sense.'],
  care: ["I'm here.", "I'm with you on this.", "We'll take this together.", "I care about this because I care about you."],
};

/** Used only when the feature passes no follow-up questions of its own. */
export const ASK_MORE: string[] = [
  'Tell me more?',
  'What made you think of that?',
  'When did you first notice?',
  'What would make that easier?',
  "What's the best part of it?",
  'Is there a story behind that?',
  'What do you wish I knew about this?',
  'How long has that been on your mind?',
  'What does that feel like for you?',
  'Was there a moment that brought this up?',
  'What would you like more of?',
  'How can I be there for this?',
];

/** Deterministic picks for one reader and one target, without touching a database or the game kit. */
export function seedOf(text: string): number {
  return cyrb53(text);
}

/** `count` distinct indexes below `size`, stable for a seed. */
export function seededPicks(seed: number, size: number, count: number): number[] {
  const order = Array.from({ length: size }, (_, i) => i);
  let state = seed % 2147483647 || 1;
  for (let i = order.length - 1; i > 0; i--) {
    state = (state * 48271) % 2147483647;
    const j = state % (i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return order.slice(0, Math.min(count, size));
}

/** The three follow-up chips: the feature's own (trimmed to three), or three stable generic ones. */
export function askMoreFor(askMore: readonly string[] | undefined, seed: number): string[] {
  const own = (askMore ?? []).map((q) => q.trim()).filter((q) => q.length > 0);
  if (own.length > 0) return own.slice(0, 3);
  return seededPicks(seed, ASK_MORE.length, 3).map((i) => ASK_MORE[i]!);
}

/** The reply shown for a kind: a stable starting variant for this seed, advanced by `step` on "Other words". */
export function replyFor(kind: ReplyKind, seed: number, step: number, quiet: boolean): string {
  const bank = quiet ? REPLIES_QUIET[kind] : REPLIES[kind];
  const offset = (seed + REPLY_KINDS.indexOf(kind) * 7) % bank.length;
  return bank[(offset + step) % bank.length]!;
}
