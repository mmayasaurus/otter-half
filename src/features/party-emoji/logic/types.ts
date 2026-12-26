import type { PartyLaunch } from '@/kits/party-play-kit';
import type { Stamp } from '@/kits/party-play-kit';

export type MemberId = string;
export type Tier = 1 | 2 | 3;
export type Source = 'card' | 'bottle' | 'own';
export type Outcome = 'solved' | 'missed' | 'stumped' | 'dropped';

/** A word of the phrase as the guesser may see it: a printed little word, or a number of letters and digits. */
export type ShapeWord = { w: string } | { n: number };

/** What a card of the phrase deck carries besides its tags. */
export type Phrase = { text: string; tier: Tier; alts?: string[]; ban?: string[]; eg?: string[] };

/** A phrase on offer, copied into the draft so that the desk works without the deck. */
export interface Offer {
  id?: string; text: string; tier: Tier; cat: string; src: Source;
  alts?: string[]; ban?: string[]; by?: MemberId;
}

/** Veiled inside the match config until the glyph has an outcome. */
export interface Secret { a: string; alts?: string[]; spares: string[]; card?: string; by?: MemberId }

export interface GlyphConfig {
  /** veil key and dedupe id; in a trade '<setId>.<memberId>.<slot>' */
  rid: string;
  value: Tier;
  cat: string;
  src: Source;
  glyph: string[];
  shape: ShapeWord[];
  veil: string;
  set?: string;
  slot?: number;
}
export interface GuessMade { t: string; at: number }
export interface GlyphState extends GlyphConfig {
  guesses: GuessMade[];
  /** released so far, in clear */
  spares: string[];
  outcome: null | Outcome;
  points: number;
}
export type GlyphMove = { k: 'guess'; t: string } | { k: 'stumped' } | { k: 'drop' };

/** A glyph on this phone, read from its match document. */
export interface GlyphRound {
  id: string;
  config: GlyphConfig;
  state: GlyphState;
  makerId: MemberId;
  guesserId: MemberId;
  iMade: boolean;
  status: 'active' | 'finished' | 'abandoned';
  moveCount: number;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
  pending: boolean;
}

export type DraftKind = 'desk' | 'trade';
export interface DraftDoc {
  v: 1;
  rid: string;
  offer: Offer[];
  rerolled?: boolean;
  pick?: Offer;
  glyph: string[];
  spares: string[];
  /** the cards that were not picked are back in the deck */
  skipped?: boolean;
  /** packed: waiting for a connection, a partner or a free place */
  ready?: boolean;
  set?: string;
  slot?: number;
  updatedAt: number;
}

export interface ShelfEntry {
  v: 1;
  phrase: string;
  glyph: string[];
  /** the released ones */
  spares: string[];
  value: Tier;
  cat: string;
  src: Source;
  card?: string;
  by?: MemberId;
  maker: MemberId;
  guesser: MemberId;
  outcome: 'solved' | 'missed' | 'stumped';
  guesses: string[];
  points: number;
  runAfter: number;
  newBest: boolean;
  at: number;
  set?: string;
  seen?: Record<MemberId, number>;
  paid?: Record<MemberId, string>;
  hearts?: Record<MemberId, true>;
  stamp?: Stamp | null;
}
export interface ShelfRow extends ShelfEntry { id: string; month: string; pending: boolean }

export interface Tallies {
  v: 1; rounds: number; solved: number; points: number; run: number; best: number;
  firstTry: number; hard: number;
  /** newest first */
  months: string[];
}

export interface TradeSet {
  v: 1; each: 1 | 2 | 3; createdBy: MemberId; createdAt: number;
  status: 'open' | 'done'; early?: boolean; launch?: PartyLaunch; cats?: string[];
}
