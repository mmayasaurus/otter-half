// Every fixed line of copy the kit owns, in one place so tone can be tuned in one place.
import type { Stamp } from './types';

export const UNKNOWN_GAME_TITLE = 'the Sandbar';

export const NOTICE = {
  waiting: {
    title: 'Something for you on the Sandbar',
    body: (title: string) => `A bubble is waiting for you in ${title}.`,
  },
  reveal: {
    title: 'Pop!',
    body: (title: string) => `Your bubbles popped in ${title}. Come and see.`,
  },
  turn: { title: (title: string) => `Your go in ${title}` },
  invite: { title: (title: string) => `An invitation from ${title}` },
  quiet: { title: 'The Sandbar', body: 'Something is waiting on the Sandbar.' },
} as const;

export const MATCH_LINE = {
  none: 'Nothing to compare yet.',
  oneSame: 'Twin Tide.',
  oneDifferent: 'Two different answers. Ask about that one.',
  all: (of: number) => `Twin Tide on all ${of}.`,
  zero: (of: number) => `${of} splits out of ${of}. Plenty to talk about.`,
  some: (same: number, of: number) => `You matched on ${same} of ${of}.`,
  somePct: (same: number, of: number, pct: number) => `You matched on ${same} of ${of} (${pct}%).`,
} as const;

export const STAMP_LABELS: Readonly<Record<Stamp, string>> = Object.freeze({
  funniest: 'Funniest',
  sweetest: 'Sweetest',
  unhinged: 'Most unhinged',
});
export const QUIET_STAMP_LABEL = (title: string) => `an answer in ${title}`;

export const FEED = {
  firstPlay: (title: string) => `tried ${title} for the first time`,
  threeStars: (title: string) => `three-starred ${title}`,
  newBest: (title: string) => `set a new best in ${title}`,
  keepsake: (title: string) => `added "${title}" to the shelf`,
  deckDone: (deckTitle: string) => `finished the ${deckTitle} deck. Second tide is in.`,
} as const;

export const HANDOFF_FALLBACK = (title: string) => `Played ${title}`;

/** Phrases that never appear in party notifications or feed text (spec 4.12). Lower case. */
export const BANNED_PHRASES: readonly string[] = [
  'compatib', 'still waiting', 'waiting on you', 'has not answered', "hasn't answered", 'overdue', 'refused',
  'you should', 'you must', 'streak', 'score your relationship', 'normal couple', 'love language',
];
