// Every fixed line of copy the kit owns, in one place so tone can be tuned in one place.
import type { Stamp } from './types';

/** Flat, so the repository's copy lint can read it. {game}, {title}, {same}, {of} and {pct} are filled in below. */
export const STRINGS = {
  'game.unknown': 'the Sandbar',
  'notice.waiting.title': 'Something for you on the Sandbar',
  'notice.waiting.body': 'A bubble is waiting for you in {game}.',
  'notice.reveal.title': 'Pop!',
  'notice.reveal.body': 'Your bubbles popped in {game}. Come and see.',
  'notice.turn.title': 'Your go in {game}',
  'notice.invite.title': 'An invitation from {game}',
  'notice.quiet.title': 'The Sandbar',
  'notice.quiet.body': 'Something is waiting on the Sandbar.',
  'match.none': 'Nothing to compare yet.',
  'match.oneSame': 'Twin Tide.',
  'match.oneDifferent': 'Two different answers. Ask about that one.',
  'match.all': 'Twin Tide on all {of}.',
  'match.zero': '{of} splits out of {of}. Plenty to talk about.',
  'match.some': 'You matched on {same} of {of}.',
  'match.somePct': 'You matched on {same} of {of} ({pct}%).',
  'stamp.funniest': 'Funniest',
  'stamp.sweetest': 'Sweetest',
  'stamp.unhinged': 'Most unhinged',
  'stamp.quietLabel': 'an answer in {game}',
  'feed.firstPlay': 'tried {game} for the first time',
  'feed.threeStars': 'three-starred {game}',
  'feed.newBest': 'set a new best in {game}',
  'feed.keepsake': 'added "{title}" to the shelf',
  'handoff.fallback': 'Played {game}',
  'reward.quiet': 'A round on the Sandbar',
  'reward.pair': 'First game together today',
  'reward.coop': 'Brilliant teamwork',
} as const;

/** For the copy lint: what is on purpose. */
export const COPY_ALLOW = {
  'notice.reveal.title': { rules: ['shouting'], why: 'The sound of the bubble popping, worded this way by the spec (4.12).' },
} as const;

type Key = keyof typeof STRINGS;
const fill = (key: Key, values: Readonly<Record<string, string | number>>): string => (
  STRINGS[key].replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole)));
const withGame = (key: Key) => (game: string): string => fill(key, { game });

export const UNKNOWN_GAME_TITLE = STRINGS['game.unknown'];

export const NOTICE = {
  waiting: { title: STRINGS['notice.waiting.title'], body: withGame('notice.waiting.body') },
  reveal: { title: STRINGS['notice.reveal.title'], body: withGame('notice.reveal.body') },
  turn: { title: withGame('notice.turn.title') },
  invite: { title: withGame('notice.invite.title') },
  quiet: { title: STRINGS['notice.quiet.title'], body: STRINGS['notice.quiet.body'] },
} as const;

export const MATCH_LINE = {
  none: STRINGS['match.none'],
  oneSame: STRINGS['match.oneSame'],
  oneDifferent: STRINGS['match.oneDifferent'],
  all: (of: number) => fill('match.all', { of }),
  zero: (of: number) => fill('match.zero', { of }),
  some: (same: number, of: number) => fill('match.some', { same, of }),
  somePct: (same: number, of: number, pct: number) => fill('match.somePct', { same, of, pct }),
} as const;

export const STAMP_LABELS: Readonly<Record<Stamp, string>> = Object.freeze({
  funniest: STRINGS['stamp.funniest'],
  sweetest: STRINGS['stamp.sweetest'],
  unhinged: STRINGS['stamp.unhinged'],
});
export const QUIET_STAMP_LABEL = withGame('stamp.quietLabel');

export const FEED = {
  firstPlay: withGame('feed.firstPlay'),
  threeStars: withGame('feed.threeStars'),
  newBest: withGame('feed.newBest'),
  keepsake: (title: string) => fill('feed.keepsake', { title }),
} as const;

/** What people read next to an amount: in the toast ("+4 Shells. Deep Dive") and in the wallet. */
export const REWARD_REASON = {
  finish: (game: string, quiet: boolean) => (quiet || game === UNKNOWN_GAME_TITLE ? STRINGS['reward.quiet'] : game),
  pair: STRINGS['reward.pair'],
  coop: STRINGS['reward.coop'],
} as const;

export const HANDOFF_FALLBACK = withGame('handoff.fallback');

/** Phrases that never appear in party notifications or feed text (spec 4.12). Lower case. */
export const BANNED_PHRASES: readonly string[] = [
  'compatib', 'still waiting', 'waiting on you', 'has not answered', "hasn't answered", 'overdue', 'refused',
  'you should', 'you must', 'streak', 'score your relationship', 'normal couple', 'love language',
];
