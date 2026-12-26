// Document shapes owned by pet-cove (spec section 5). Plain types only.
export type MemberId = string;
export type LocalDay = string; // 'YYYY-MM-DD'
export type ServerTime = number; // epoch ms from now()
export type ItemId = string;

export const COVE_COLL = 'pet-cove.cove';
export const COVE_ID = 'main';
export const ME_COLL = 'pet-cove.me';

export interface Welcome {
  from: MemberId | 'neighbours';
  itemId: ItemId;
  note?: string; // <= 140 chars
  claimedBy?: MemberId;
  claimedAt?: ServerTime;
}

/** pet-cove.cove / 'main' — shared, one doc per Raft. */
export interface CoveDoc {
  foundedBy: MemberId;
  foundedAt: ServerTime;
  welcome: Welcome | null;
}

export type TinyId = 'breaths' | 'sip' | 'shoulders' | 'notice';
export type FirstState = 'new' | 'met' | 'tiny-done' | 'paddling' | 'returned' | 'done' | 'skipped';

export interface Paddle {
  leftAt: ServerTime;
  backAt: ServerTime;
  storyId: number;
  findItemId: ItemId | 'shells';
  openedAt?: ServerTime;
}

export interface FirstRun {
  state: FirstState;
  resumeFrom?: 'new' | 'met' | 'tiny-done';
  foundPending?: boolean;
  tiny?: TinyId;
  paddle?: Paddle;
  doneAt?: ServerTime;
}

/** pet-cove.me / {memberId} — PRIVATE to its author. */
export interface MyCoveDoc {
  v: 1;
  firstRun: FirstRun;
  lastSeenDay?: LocalDay;
  morningSeenNight?: LocalDay;
  dockDismissedNight?: LocalDay;
  lastWaveAt?: ServerTime;
  /** `until` of the last voyage whose homecoming I have looked at */
  voyageSeen?: ServerTime;
  seenPlaces?: Record<string, LocalDay>;
  dismissed?: { giftPrompt?: boolean; meetPrompt?: boolean };
  // Reserved for the later mechanics (spec 4.8, 4.10, 4.11); never written in v1.
  wrack?: { day: LocalDay; how: 'kept' | 'gifted' };
  welcomeBack?: { shownDay: LocalDay };
  currents?: { introduced: Record<string, LocalDay>; lastDay?: LocalDay };
}

export const NOTE_MAX = 140;
export const PADDLE_MS = 300_000;
