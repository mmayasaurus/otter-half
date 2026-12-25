// The rules of Dare or Share: pure, deterministic, no React and no SDK. The match document holds only what both
// partners may know, so nothing here can record a pass, a swap or who ended the game.
import { IllegalMove, defineGame } from '@/core/match/game';

export type Seat = 0 | 1;
export type Kind = 'share' | 'dare';
export type How = 'aloud' | 'typed' | 'did' | 'photo' | 'text' | 'report';
export type Place = 'together' | 'apart';

/** Concurrent active games that are not wrapped. */
export const MAX_ACTIVE = 3;
/** "Keep going or call it a night?" at 10, 20, 30 cards. */
export const SUGGEST_EVERY = 10;
/** Cards for the standard and the quick reward tier. */
export const STANDARD_MIN = 6;
export const QUICK_MIN = 2;
/** Cap of a launched game when the launch names no number of rounds. */
export const LAUNCH_CARDS = 6;
export const LAUNCH_MIN = 2;
export const LAUNCH_MAX = 20;
/** Code points: typed answers and text dares, and the note on a reported dare. */
export const ANSWER_MAX = 280;
export const NOTE_MAX = 80;
/** Turns kept in the match state; older ones are counted, not kept. */
export const LOG_KEEP = 40;
/** About one dealt card in this many is a waiting bottle. */
export const BOTTLE_RATE = 5;
export const PHOTO_KEEP_DAYS = 30;
export const PHOTO_KEEP_GAMES = 30;
export const STALE_DAYS = 30;
/** Weight of the other kind after two turns of mine of the same kind. */
export const OTTER_BIAS = 3;
export const HINT_TTL_MS = 60_000;
/** How long the phone that does not deal waits for a launched game to appear. */
export const LAUNCH_WAIT_MS = 4_000;

const ANSWER_LINES = 6;
const ID = /^[A-Za-z0-9._-]{1,80}$/;

export interface DsConfig {
  /** Chosen in the New game sheet; makes the game quiet for good. */
  warm: boolean;
  /** Stop after this many cards (launched games); null = open-ended. */
  cap: number | null;
  /** Set for launched games. */
  launch?: { playlistId: string; stepIndex: number; returnTo: string };
  /** The parts of a launch filter this game honours; both phones deal from the same document. */
  deal?: { minutesMax?: 1 | 3 | 10; moods?: string[] };
}

export interface TurnEntry {
  /** 1-based turn number. */
  n: number;
  seat: Seat;
  /** Server time. */
  at: number;
  kind: Kind;
  cardId: string;
  /** A card the partner wrote. */
  bottle: boolean;
  authorId?: string;
  /** Tonight when the card was dealt ('apart' when unset). */
  setting: Place;
  how: How;
  text?: string;
  blobId?: string;
}

export interface DsState {
  v: 1;
  /** Completed cards. */
  n: number;
  next: Seat;
  /** Per seat: completed cards, of which dares, of which bottles. */
  count: [number, number];
  dares: [number, number];
  bottles: [number, number];
  /** The newest LOG_KEEP turns, oldest first. */
  log: TurnEntry[];
  over: null | { reason: 'enough' | 'cap'; at: number };
  /** Copied from the config: the rules need both. */
  warm: boolean;
  cap: number | null;
}

export type DoneMove = { t: 'done' } & Omit<TurnEntry, 'n' | 'seat' | 'at'>;
export type DsMove = DoneMove | { t: 'enough' };

export const MESSAGES = {
  cannot: "That card can't be finished that way.",
  long: 'That answer is a little long. 280 characters at most.',
  longNote: 'That note is a little long. 80 characters at most.',
  empty: 'Add a few words first.',
  warmPhoto: 'Photos stay out of Warm games.',
  over: 'This game is already wrapped up.',
  turn: 'This card belongs to the other side of the table.',
} as const;

const FITS: Record<Kind, readonly How[]> = { share: ['aloud', 'typed'], dare: ['did', 'photo', 'text', 'report'] };

/** Characters as a person counts them, near enough: code points. */
export const lengthOf = (text: string): number => Array.from(text).length;

/** Tidy typed text: no control characters, single spaces, trimmed lines, at most six of them. */
export function cleanText(raw: string): string {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[^\P{Cc}\n]/gu, '')
    .replace(/[ \u00a0]+/g, ' ')
    .split('\n')
    .map((l) => l.trim());
  const kept: string[] = [];
  for (const line of lines) if (line !== '' || (kept.length > 0 && kept[kept.length - 1] !== '')) kept.push(line);
  return kept.slice(0, ANSWER_LINES).join('\n').trim();
}

/** A reported dare keeps one line. */
export const cleanNote = (raw: string): string => cleanText(raw).replace(/\s*\n+\s*/g, ' ').trim();

export function newState(config: Pick<DsConfig, 'warm' | 'cap'>): DsState {
  return { v: 1, n: 0, next: 0, count: [0, 0], dares: [0, 0], bottles: [0, 0], log: [], over: null, warm: config.warm, cap: config.cap };
}

const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
const refuse = (message: string): never => { throw new IllegalMove(message); };

function checkedText(move: DoneMove): string | undefined {
  const raw = move.text;
  if (raw !== undefined && typeof raw !== 'string') refuse(MESSAGES.cannot);
  if (move.how === 'typed' || move.how === 'text') {
    const text = cleanText(raw ?? '');
    if (text === '') refuse(MESSAGES.empty);
    if (lengthOf(text) > ANSWER_MAX) refuse(MESSAGES.long);
    return text;
  }
  if (move.how === 'report') {
    const note = cleanNote(raw ?? '');
    if (lengthOf(note) > NOTE_MAX) refuse(MESSAGES.longNote);
    return note === '' ? undefined : note;
  }
  if (raw !== undefined) refuse(MESSAGES.cannot);
  return undefined;
}

const bump = (pair: readonly [number, number], seat: Seat, by: number): [number, number] =>
  (seat === 0 ? [pair[0] + by, pair[1]] : [pair[0], pair[1] + by]);

export function applyMove(state: DsState, move: DsMove, seat: Seat, { now }: { now: number }): DsState {
  if (state.over) refuse(MESSAGES.over);
  if (seat !== state.next) refuse(MESSAGES.turn);
  if (move.t === 'enough') return { ...state, over: { reason: 'enough', at: now } };
  if (move.t !== 'done') refuse(MESSAGES.cannot);

  const { kind, cardId, bottle, authorId, setting, how, blobId } = move;
  const fits = Object.prototype.hasOwnProperty.call(FITS, kind) && FITS[kind].includes(how);
  if (!fits || !isId(cardId) || typeof bottle !== 'boolean' || (setting !== 'together' && setting !== 'apart')) refuse(MESSAGES.cannot);
  if (authorId !== undefined && (typeof authorId !== 'string' || authorId === '' || authorId.length > 80)) refuse(MESSAGES.cannot);
  if (how === 'photo' && state.warm) refuse(MESSAGES.warmPhoto);
  if (how === 'photo' ? !isId(blobId) : blobId !== undefined) refuse(MESSAGES.cannot);
  const text = checkedText(move);

  const n = state.n + 1;
  const entry: TurnEntry = { n, seat, at: now, kind, cardId, bottle, setting, how };
  if (authorId !== undefined) entry.authorId = authorId;
  if (text !== undefined) entry.text = text;
  if (blobId !== undefined) entry.blobId = blobId;
  return {
    ...state, n, next: seat === 0 ? 1 : 0,
    count: bump(state.count, seat, 1),
    dares: bump(state.dares, seat, kind === 'dare' ? 1 : 0),
    bottles: bump(state.bottles, seat, bottle ? 1 : 0),
    log: [...state.log, entry].slice(-LOG_KEEP),
    over: state.cap !== null && n >= state.cap ? { reason: 'cap', at: now } : null,
  };
}

/**
 * `rewards`, `feed` and `stats` are off: finishPlay is the only payer, poster and counter, which is what lets a
 * Warm game stay out of the feed. There is no `summary` on
 * purpose, so that the kit's turn notice reads the same for every game and never says anything about a card.
 */
export const game = defineGame<DsState, DsMove, DsConfig>({
  id: 'party-dare-share',
  name: 'Dare or Share',
  icon: '🎲',
  coop: true,
  defaultConfig: { warm: false, cap: null },
  setup: ({ config }) => newState(config),
  turn: (s) => (s.over ? null : s.next),
  move: applyMove,
  result: (s) => (s.over ? { winner: 'both', reason: s.over.reason } : null),
  historyLimit: 1,
  staleDays: STALE_DAYS,
  rewards: false,
  feed: false,
  stats: false,
});
