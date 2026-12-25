// Stored shapes and view types of the Voyages module (spec section 5.2; differences are listed in README.md).
import type { MemberId, ServerTime } from '@/kits/pet-otter-kit';
import type { CoveSeason, TideLevel, TimeOfDay, VoyageLength, VoyageStory } from '@/kits/pet-world-kit';
import type { ItemId } from '@/kits/pet-goods-kit';

export type { MemberId, ServerTime, VoyageLength };

/** '<UTC YYYY-MM>.<newId()>': the month names the collection the voyage lives in. */
export type VoyageId = string;

export interface Berth {
  voyageId: VoyageId;
  destinationId: string;
  length: VoyageLength;
  departedAt: ServerTime;
  returnsAt: ServerTime;
}
/** `pet-voyages.dock/now`. A berth is free once now >= returnsAt. */
export interface DockDoc {
  v: 1;
  berths: Record<MemberId, Berth | null>;
  /** local day -> the voyage that holds that day's Pearl; the newest ten are kept */
  pearls?: Record<string, VoyageId>;
}

export interface Granted { shells: number; pearls: number; xp: number; facts: string[] }

export type SeatHow = 'launch' | 'merge' | 'hop' | 'ride';
export interface CrewSeat {
  role: 'paddling' | 'riding';
  how: SeatHow;
  joinedAt: ServerTime;
  /** satchel item id. Honour system: never rendered for the other partner before the story is ashore */
  packed?: string;
  /** Warmth for this seat; 0 when riding */
  cost: number;
  /** set once the Warmth was really taken */
  paidAt?: ServerTime;
  /** 0..3, written only by this member's phone */
  care: number;
}

export interface Loot {
  shells: number;
  xp: number;
  joint: boolean;
  /** local day of the return, fixed at settle so that both phones and any takeover agree */
  day: string;
  keepsakeItemId: ItemId | null;
  keepsakeOwner: MemberId | 'raft';
  factId: string | null;
  discoveryIsNew: boolean;
}

export interface StandIn { replyId: string; line: string }
export type PairKind = 'match' | 'contrast';
export interface Reveal {
  at: ServerTime;
  by: MemberId;
  mode: 'solo' | 'both' | 'standin';
  pair?: PairKind;
  standIns?: Record<MemberId, StandIn>;
  late?: { at: ServerTime };
}

export interface VoyageDoc {
  v: 1;
  destinationId: string;
  length: VoyageLength;
  departedAt: ServerTime;
  returnsAt: ServerTime;
  launchedBy: MemberId;
  fast?: true;
  /** captured at launch */
  sky: { season: CoveSeason; tide: TideLevel; timeOfDay: TimeOfDay; special?: 'tide' | 'season' };
  crew: Record<MemberId, CrewSeat>;
  /** the crew's return notices went out */
  noticedAt?: ServerTime;
  // set at settle
  story?: VoyageStory;
  loot?: Loot;
  settledBy?: MemberId;
  settledAt?: ServerTime;
  lootDone?: true;
  granted?: Granted;
  /** 0..3, only grows */
  sideGranted?: number;
  // set at reveal
  reveal?: Reveal;
  /** `ownedId` once a card is in the goods inventory; `none` when this place had no card left to give */
  postcard?: { by: MemberId; at: ServerTime; ownedId?: string; none?: true };
}

/** `pet-voyages.replies/<voyageId>.<memberId>`; author and time come from the Doc itself. */
export interface ReplyDoc { voyageId: VoyageId; replyId: string; line: string; auto?: true }

/** A reply as the pure functions see it. `replyId` and `line` are absent while it is sealed. */
export interface ReplyView {
  memberId: MemberId;
  createdAt: ServerTime;
  locked: boolean;
  replyId?: string;
  line?: string;
  auto?: boolean;
}

/** My setting `pet-voyages.unpacked`. */
export type UnpackedMarks = Record<VoyageId, 1>;
export type StoryPace = 'beats' | 'all';

/** A voyage with its id, as the screens pass it around. */
export interface Voyage { id: VoyageId; data: VoyageDoc }
