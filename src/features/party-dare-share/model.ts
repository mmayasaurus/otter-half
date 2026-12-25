// The shapes of this module's own documents (spec 5.2) and the lists the screens work with.
import type { MatchDoc } from '@/core/match/game';
import type { DoneMove, DsConfig, DsMove, DsState, How, Kind, Place, Seat } from './game';

export type DsMatch = MatchDoc<DsState, DsMove, DsConfig>;

/** One game with its id and my seat in it. */
export interface Row { id: string; match: DsMatch; mySeat: Seat }

/** party-dare-share.drafts/<matchId | new>.<me>, private: the card in my hand. Always replaced as a whole. */
export interface Draft {
  v: 1;
  /** The turn this card is for; a draft for another turn is stale. */
  turn: number;
  kind: Kind;
  cardId: string;
  bottle: boolean;
  authorId?: string;
  setting: Place;
  /** What I have typed so far. */
  input?: { how: How; text?: string };
  /** Composed and waiting for the network. */
  ready?: DoneMove;
  /** Only in 'new.<me>': the game to create with the first card. */
  pending?: { config: DsConfig };
}

/** party-dare-share.signals/<matchId>, shared. */
export interface Signal { wrap?: { at: number }; warmRest?: true }

export type StampId = 'funniest' | 'sweetest' | 'unhinged';
/** party-dare-share.extras/<matchId>.<n>, shared. */
export interface Extra { stamp?: StampId; photoGone?: true }
