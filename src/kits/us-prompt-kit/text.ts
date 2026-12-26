// Small copy helpers and constants (spec sections 3.1, 3.2, 3.7, 6.7). Pure.
import type { AnswerForm, Depth } from './types';

export const DEPTHS: Record<Depth, { key: 'splash' | 'wade' | 'swim' | 'dive'; label: string; blurb: string }> = {
  1: { key: 'splash', label: 'Splash', blurb: 'light, silly, quick' },
  2: { key: 'wade', label: 'Wade', blurb: 'memories, opinions, small appreciations' },
  3: { key: 'swim', label: 'Swim', blurb: 'hopes, worries, what you need' },
  4: { key: 'dive', label: 'Dive', blurb: 'fears, old hurts, big futures; only when you both choose it' },
};

/** Every form except 'photo' (reserved for later). */
export const FORMS_V1: AnswerForm[] = ['text', 'pick-one', 'pick-many', 'this-or-that', 'slider', 'emoji', 'finish'];

export const TOKENS = ['partner', 'me', 'memory'] as const;
const TOKEN_RE = /\{(\w+)\}/g;

/** Replace {partner}, {me} and {memory}. Unknown tokens and a missing memory are left as written. */
export function renderText(text: string, vars: { me: string; partner: string; memory?: string }): string {
  return text.replace(TOKEN_RE, (whole, name: string) => {
    if (name === 'me') return vars.me || 'me';
    if (name === 'partner') return vars.partner || 'your partner';
    if (name === 'memory') return vars.memory && vars.memory.trim() ? vars.memory.trim() : whole;
    return whole;
  });
}

/** Tokens used in a text, in order of first appearance. */
export function tokensIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(TOKEN_RE)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

/** The "about a minute" chip on a card (spec section 3.7). */
export function timeChip(secs: number): string {
  if (secs < 20) return 'a few seconds';
  if (secs < 45) return 'half a minute';
  if (secs < 90) return 'about a minute';
  return 'a few minutes';
}

/** Composer starter stems (spec section 6.7): twelve open beginnings, rotated as placeholder text. */
export const STARTER_STEMS: string[] = [
  "What's something you've been meaning to tell me about…",
  'When did you last feel…',
  'If we had a free Saturday and no plans, would you…',
  'What do you remember about the time we…',
  "What's a small thing I do that…",
  'Where would you take me if…',
  "What's a song that reminds you of…",
  'Which of our photos would you…',
  'What were you like when you were…',
  "What's one thing you'd love us to try…",
  'How did you feel the first time we…',
  "What's been the best part of your week so far, and…",
];

export const COPY = {
  lastOfTide: "That's the last of today's tide",
  heldStays: "An answer's already sealed on this one, so it stays",
  orphan: 'The question changed while you were away. Your words are saved.',
  emptyTitle: "The tide's out",
  emptyBody: 'Nothing fits your settings right now.',
  offlineCards: "Couldn't fetch the cards yet. They'll be here once you're back online.",
  veiled: "This one touches something you've switched off. It's fine to leave it.",
  veiledDepth: "This one goes deeper than your dial. It's fine to leave it.",
  veiledRetired: "This one has been waved goodbye, and there's no other card to take its place. It's fine to leave it.",
  dialRule: "Questions only go as deep as the shallower dial. That's how it's meant to work.",
  diveRule: "Dive isn't on the dial. It's something you both choose for a single sitting.",
  topicsRule: "A topic opens only when you've both switched it on. You each see only your own switch.",
  muteRule: "Only you will ever know. Cards on this topic just won't come up.",
  tideFull: 'The tide is full. Let a few wash in first.',
  diveAsk: 'Dive goes to fears, old hurts and big futures. Do you both want that tonight?',
  diveShort: 'A Dive wants at least 15 minutes.',
} as const;
