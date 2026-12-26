// What the reader screen needs to know. A tale for two and one with Barnacle both come down to this.
import type { PartnerState, Who } from '@/kits/party-stage-kit';
import type { TaleCard } from '../content';
import type { LanternView } from '../logic/lantern';
import type { Names } from '../logic/text';
import type { Phase } from '../logic/walk';
import type { How, ChoiceId, Pair, Seat, StopAnswer, StopKind, Tale, TaleEnding, TaleNode, Walk } from '../types';

export interface StopView {
  slot: number;
  kind: StopKind;
  mine: StopAnswer | null;
  /** Only once both are in. */
  theirs: StopAnswer | null;
  how?: How;
  pick?: ChoiceId;
  /** Who holds the tide at this stop. */
  tide: Seat;
  /** When the second one was sealed, so that two phones on the page pop together. */
  sealedAt?: number;
}

export interface LanternModel {
  view: LanternView;
  light: () => void;
  out: () => void;
  /** I have tapped, and wait for the other thumb. */
  ready: boolean;
  theirsReady: boolean;
}

export interface EndView {
  ending: TaleEnding;
  /** New to the two of us (alone: new to me). */
  isNew: boolean;
  /** Reached just now, not on a later visit. */
  fresh: boolean;
  found: number;
  runs: { path: string[]; endingId: string }[];
  rewards?: { shells: number; pearls: number };
  runId: string;
  toMoonpath?: () => void;
}

export interface ReaderModel {
  solo: boolean;
  id: string;
  card: TaleCard;
  tale: Tale;
  seed: string;
  me: Who;
  other: Who;
  partnerState?: PartnerState;
  seat: Seat;
  names: Names;
  walk: Walk;
  pairs: readonly (Pair | undefined)[];
  page: number;
  node: TaleNode;
  phase: Phase;
  stop?: StopView;
  /** 0 to 1, for the tideline. */
  done: number;
  partnerSealed: boolean;
  /** Sealed here, and not yet out at sea. */
  queued: boolean;
  seal: (answer: StopAnswer) => void;
  /** Only while it can still be changed. */
  unseal?: () => void;
  touch: () => void;
  /** The reveal has settled. */
  seen: () => void;
  turn: () => void;
  /** "We know this bit", when there is a bit we know. */
  skip?: () => void;
  lantern?: LanternModel;
  end?: EndView;
  /** Takes the tale off both lobbies, after asking. */
  putBack?: () => void;
  /** Came from Moonpath: leave it open and go on. */
  keepForLater?: () => void;
}
