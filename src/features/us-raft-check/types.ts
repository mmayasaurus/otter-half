// Raft Check — the shapes of spec section 5. Pure types; every document carries `v: 1`.
import type { CareCurrent, LocalDay, MemberId } from '@/kits/us-common-kit';

export type { CareCurrent, LocalDay, MemberId };

/** ISO week from day.weekKey(): '2026-W52', Monday start. */
export type Week = string;
/** `deeper` and `refresh` belong to the Long length (later). */
export type Step = 'thanks' | 'well' | 'week' | 'topic' | 'deeper' | 'refresh' | 'ask' | 'plan';
export type Length = 'quick' | 'standard' | 'long';
/** The two lengths v1 offers. */
export type V1Length = Exclude<Length, 'long'>;
export type Mode = 'own' | 'room';

/** `q` is the nudge exactly as it read when I answered. */
export type Answer = { q?: string; text: string };
/** At most two currents. */
export type Ask = { currents: CareCurrent[]; line?: string; q?: string };
export type Side = { well?: Answer; week?: Answer; ask?: Ask; plan?: string };

export type RoomState = {
  host: MemberId;
  length: Length;
  firstUp: MemberId;
  beat: string;
  beatAt: number;
  startedAt: number;
  lastAt: number;
  /** echo attempts in the current topic turn */
  tries?: number;
  /** removed in the same write that ends the session */
  topics?: Partial<Record<MemberId, boolean>>;
  /** never says who asked */
  breather?: { backAt: number };
  endedAt?: number;
  endedHow?: 'finished' | 'set-aside';
  together?: boolean;
};

/** us-raft-check.sessions, id = check id. Shared. */
export type CheckDoc = {
  v: 1;
  week: Week;
  n: number;
  mode: 'own' | 'room' | 'live';
  /** own: when each half was tucked in */
  at?: Partial<Record<MemberId, number>>;
  room?: RoomState;
  /** room: optional notes, per speaker */
  sides?: Partial<Record<MemberId, Side>>;
  /** room: the shared beats */
  shared?: { week?: string; plan?: string };
  deletedAt?: number;
};

/** us-raft-check.halves. Written only through useSealedPair (pairId = own check id). */
export type HalfBody = Side & {
  v: 1;
  length: Length;
  /** id of the note in the Sea-Glass Jar */
  thanks?: { id: string; text: string; current?: CareCurrent };
  hasTopic?: true;
};

export type TopicWords = { feel?: { words: string[]; text?: string }; about?: string; love?: string };
/** us-raft-check.topics, id = `${checkId}.${memberId}`. Shared, courtesy-sealed with the half; fades after 30 days. */
export type TopicDoc = TopicWords & { v: 1; by: MemberId; checkId: string; at: number };

export type PrepTag = 'well' | 'week' | 'topic' | 'ask';
/** us-raft-check.prep. Private: every write passes { private: true }. */
export type PrepDoc = { v: 1; text: string; tag?: PrepTag; at: number; usedIn?: string };

/** us-raft-check.drafts/half. Private, written only through usePrivateDraft. */
export type Draft = {
  v: 1;
  length: Length;
  step: Step;
  at: number;
  editing?: string;
  body: Partial<HalfBody>;
  topic?: TopicWords;
  usedPrep: string[];
  hintsDismissed: string[];
};

/** A check with its id, as the pure logic sees it. */
export type Check = { id: string; data: CheckDoc };
/** What the logic needs to know about a sealed pair. The kit's PairState fits it. */
export type PairLike = {
  status: 'empty' | 'mine-only' | 'theirs-only' | 'both' | 'revealed';
  mine?: { body?: HalfBody; sealedAt: number; removed?: boolean; openToPartner: false | string };
  theirs?: { body?: HalfBody; via?: string; sealedAt?: number; removed?: boolean };
  waiting?: 'partner' | 'rule' | 'sync';
  seenAt?: number;
};
export type Pairs = ReadonlyMap<string, PairLike>;

export type Prefs = {
  mode: Mode | null;
  length: V1Length;
  invite: boolean;
  ring: boolean;
  awake: boolean;
  facing: boolean;
  introSeen: boolean;
};
