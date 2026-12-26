// Every sentence the kit writes (spec 6.3 to 6.5). Warm, short, and never about who kept whom waiting. Pure.
import type { ReactionId } from './types';

export const REACTIONS: readonly { id: ReactionId; emoji: string; label: string }[] = [
  { id: 'heart', emoji: '❤️', label: 'Love it' },
  { id: 'wow', emoji: '😮', label: 'Whoa' },
  { id: 'laugh', emoji: '😂', label: 'Ha!' },
  { id: 'clap', emoji: '👏', label: 'Nice one' },
  { id: 'ouch', emoji: '🙈', label: 'Ouch' },
  { id: 'think', emoji: '🤔', label: 'Hmm' },
  { id: 'cheeky', emoji: '😏', label: 'Cheeky' },
  { id: 'otter', emoji: '🦦', label: 'Otter approved' },
];

/** Suggestions for naming a set of house rules (each at most 24 characters). */
export const RULE_NAME_IDEAS: readonly string[] = [
  'Kitchen-table rules',
  'Rainy Sunday rules',
  'The way we always play',
  'Sofa rules',
  'Quick before dinner',
  'No mercy (friendly)',
  'Tent rules',
  'Slow morning rules',
  'Second-coffee rules',
  'Our very own version',
  'Long train ride rules',
  'Loser picks the snack',
];

export const TIDE_NAME = 'The Tide';
export const US_NAME = 'You two';

export const MESSAGES = {
  stale: 'The table changed while you were moving — here is the latest. Have another look.',
  offline: "You're offline. Your move will be ready to play when you're back.",
  /** For everything that is not a move: calling it, shelving, requests and their answers. */
  offlineAction: "You're offline. Try that again when you're back.",
  notYourTurn: (name: string): string => `Hold on — it's ${name}'s go.`,
  shelved: 'This one is on the Back Shelf. Bring it back to keep playing.',
  over: 'This game is already finished.',
  busy: 'One moment — still sending your last move.',
  illegal: "That move isn't allowed here.",
  granted: (name: string): string => `${name} said yes. That move is back in your hands.`,
  retracted: (name: string): string => `${name} took that one back.`,
  forced: 'Only one move there, so the table played it for you.',
  declined: 'Not a draw yet — play on.',
  declinedTakeback: 'That one stays on the table — play on.',
  version: 'This match was started with an older set of rules. You can put it away and start a fresh one.',
  broken: 'Something is off with this match. Nothing is lost elsewhere — you can put this one away.',
  unpaired: "Your partner hasn't joined the Raft yet — the Tide is up for a game in the meantime.",
  createOffline: 'Setting up a match needs a connection. The Tide is always up for a practice game.',
  unavailable: "The table can't do that one yet.",
  setup: 'The table could not set this game up. Try the classic rules.',
  conflict: 'Your partner got there first. Have another look.',
  notOver: 'A rematch opens when this game is finished.',
} as const;

/** What the shell shows for each `errorKind`. */
export const ERROR_TEXT: Readonly<Record<'version' | 'corrupt' | 'engine', string>> = {
  version: MESSAGES.version,
  corrupt: MESSAGES.broken,
  engine: MESSAGES.broken,
};

export interface NoticeCopy {
  title: string;
  body?: string;
}

const PLAYED_WELL = 'Well played, both. Fancy a rematch?';

/** What made it their turn. 'plain' is for an item sent on a later visit, when nobody can tell any more. */
export type TurnWhy = 'fresh' | 'back' | 'granted' | 'move' | 'plain';

/** "Your turn" items. */
export function turnCopy(i: { title: string; name: string; why?: TurnWhy; scores?: [number, number]; note?: boolean }): NoticeCopy {
  const title = `Your turn in ${i.title}`;
  switch (i.why ?? 'move') {
    case 'fresh':
      return { title, body: `${i.name} set up a new game.` };
    case 'back':
      return { title, body: `${i.name} brought this one back to the table.` };
    case 'granted':
      return { title, body: MESSAGES.granted(i.name) };
    case 'plain':
      return { title };
    case 'move':
      if (i.note) return { title, body: `${i.name} made a move and left a postcard.` };
      if (i.scores) return { title, body: `${i.name} made a move · ${i.scores[0]} – ${i.scores[1]}` };
      return { title, body: `${i.name} made a move.` };
  }
}

export type OverKind = 'you-won' | 'they-won' | 'draw' | 'together' | 'called' | 'called-off';

/** The one item sent when a match ends, worded for the partner who receives it. */
export function overCopy(kind: OverKind, i: { title: string; name: string }): NoticeCopy {
  switch (kind) {
    case 'you-won':
      return { title: `You took ${i.title}!`, body: PLAYED_WELL };
    case 'they-won':
      return { title: `${i.title} goes to ${i.name}`, body: PLAYED_WELL };
    case 'draw':
      return { title: `${i.title} ended level`, body: 'Honours even.' };
    case 'together':
      return { title: `Your ${i.title} duet is complete`, body: 'Come and see how the two of you did.' };
    case 'called':
      return { title: `${i.name} called it — ${i.title} is yours` };
    case 'called-off':
      return { title: `${i.name} put ${i.title} away`, body: 'No harm done — start a fresh one whenever you like.' };
  }
}

export const askCopy = {
  draw: (i: { title: string; name: string }): NoticeCopy => ({
    title: `${i.name} suggests calling ${i.title} a draw`,
    body: 'Have a look when you like.',
  }),
  takeback: (i: { title: string; name: string }): NoticeCopy => ({
    title: `${i.name} asks: may I take that last move back?`,
    body: `It's in ${i.title}. Have a look when you like.`,
  }),
};

export const LEDGER = {
  finished: 'Finished a match',
  together: 'Played together',
  tide: 'Beat the Tide together',
  passport: 'Table Passport stamp',
  practice: 'Practice game',
} as const;

const score = (n: number): string => n.toLocaleString('en-US');

/** Feed lines are predicates: the feed puts "You two" in front. */
export const feedCopy = {
  win: (title: string, winner: string, scores?: [number, number]): string =>
    `finished ${title} — this one goes to ${winner}${scores ? `, ${score(scores[0])} – ${score(scores[1])}` : ''}`,
  draw: (title: string): string => `played ${title} to a draw`,
  duet: (title: string, points?: number): string =>
    points === undefined ? `played a ${title} duet` : `played a ${title} duet and scored ${score(points)}`,
  tide: (title: string): string => `beat the Tide at ${title} on Surge, together`,
  passport: (title: string): string => `stamped ${title} in the Table Passport`,
  withFeat: (line: string, feat?: string): string => (feat ? `${line} · ${feat}` : line),
};
