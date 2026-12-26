// The Shelf's documents (spec section 5) and the few view types the logic works on.
import type { LocalDay, MemberId, Who } from '@/kits/us-common-kit';
import type { EditTracked, Removable } from '@/kits/us-plan-kit';

export type { LocalDay, MemberId, Who };

export type Kind = 'film' | 'series' | 'book' | 'podcast' | 'album' | 'game' | 'other';
export type Mood = 'cozy' | 'tense' | 'funny' | 'clever' | 'weepy' | 'background';
export type Outcome = 'finished' | 'drifted';
export type ItemState = 'want' | 'going' | 'done';

/** us-shelf.items: shared, one document per title. */
export interface ItemDoc extends Removable, EditTracked {
  v: 1;
  title: string;
  kind: Kind;
  who: Who;
  by: MemberId;
  from?: string;
  note?: string;
  moods?: Partial<Record<Mood, true>>;
  keen?: Record<MemberId, number>;
  /** position key; meaningful while on Want */
  pos: string;
  state: ItemState;
  startedAt?: number;
  /** times through, from 1 */
  round: number;
  doneBy?: Record<MemberId, LocalDay>;
  outcome?: Outcome;
  driftedDay?: LocalDay;
  /** earlier rounds, by round number */
  past?: Record<string, { day: LocalDay; outcome: Outcome }>;
  offFeed?: boolean;
  notTwin?: Record<string, true>;
  rec?: { at: number; line?: string };
  /** the last round each member's finish reward was asked for */
  paid?: Record<MemberId, number>;
}

export type PickHow = 'match' | 'tide' | 'keen' | 'solo' | 'only-one';
export type CloseReason = 'put-back' | 'redealt' | 'superseded';

/** us-shelf.nights: shared, one per Tonight? round. */
export interface NightDoc {
  v: 1;
  by: MemberId;
  at: number;
  kind: Kind | 'any';
  mood?: Mood;
  /** 2–12 item ids (one when only one thing fitted) */
  pool: string[];
  /** ids dealt just before, at most 36 */
  prev?: string[];
  tide?: { item: string; n: 0 | 1 | 2; by: MemberId; at: number };
  pick?: string;
  how?: PickHow;
  pickedBy?: MemberId;
  pickedAt?: number;
  closedAt?: number;
  reason?: CloseReason;
}

export type Otters = 1 | 2 | 3 | 4 | 5;
/** The body of a sealed part in us-shelf.ratings. A type alias, so that it counts as JSON. */
export type Verdict = { otters: Otters; line?: string };
/** What the clam's draft may hold: a line can come before the count. */
export type VerdictDraft = { otters: Otters | null; line?: string };

/** An item with the parts of its document the screens need. */
export interface Item extends ItemDoc {
  id: string;
  createdAt: number;
  createdBy: MemberId;
  pending: boolean;
}
export interface Night extends NightDoc {
  id: string;
  rev: number;
  pending: boolean;
}
