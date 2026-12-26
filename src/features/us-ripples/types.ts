// Document shapes (spec section 5). Everything is shared except the private seen map.
import type { HelpTag, SkyKind } from '@/kits/us-common-kit';

export type { HelpTag, SkyKind };
export type MemberId = string;

export type RippleKind =
  | 'thinking' | 'look' | 'hug' | 'good-thing' | 'bored' | 'proud' | 'miss'
  | 'morning' | 'night' | 'custom' | 'care';
export type BuiltinKind = Exclude<RippleKind, 'custom' | 'care'>;
export type AnswerKind = 'wave' | 'squeeze' | 'chat' | 'call' | 'omw';
export type AnimId =
  | 'float-heart' | 'peek' | 'open-arms' | 'sparkle' | 'roll' | 'puff' | 'reach'
  | 'sunrise' | 'moonrise' | 'wave' | 'bounce' | 'splash';

export interface Ripple {
  from: MemberId;
  to: MemberId;
  kind: RippleKind;
  /** snapshot at send time, so later edits to the catalog or a custom slot never rewrite history */
  label: string;
  emoji: string;
  anim: AnimId;
  slot?: 1 | 2;
  care?: HelpTag;
  note?: string;
  photo?: { id: string; w: number; h: number };
  at: number;
  /** scheduled good morning / goodnight only */
  deliverAt?: number;
  /** sent without a notification because the partner's sky asked for quiet */
  quiet?: boolean;
  /** written by the receiver, once */
  answer?: { kind: AnswerKind; at: number };
  /** the photo was saved as a keepsake: never remove the blob */
  kept?: boolean;
  /**
   * The sender took it back. The document stays for a week so that an answer still on its way from an offline phone
   * lands on it, instead of creating a new document that holds nothing but the answer.
   */
  takenBack?: number;
}

export interface CustomRipple {
  emoji: string;
  label: string;
  anim: AnimId;
  updatedBy: MemberId;
  updatedAt: number;
}

export type WinSize = 'minnow' | 'dolphin' | 'whale';
export type CheerKind = 'splash-dance' | 'kelp-confetti' | 'victory-lap' | 'tail-drum';
export interface WinReply {
  by: MemberId;
  at: number;
  cheer: CheerKind;
  asks: string[];
  ask?: string;
  text?: string;
}
export interface Win {
  by: MemberId;
  at: number;
  /** local day of the sharer */
  day: string;
  text: string;
  size: WinSize;
  /** 0..5 material variant */
  trophy: number;
  reply?: WinReply;
  more?: { text: string; at: number };
  deletedAt?: number;
}

export interface PawPrint {
  from: MemberId;
  to: MemberId;
  leftAt: number;
  day: string;
  pressedAt?: number;
  pressedBy?: MemberId;
  /** taken back, or washed out to make room; kept for a week for the same reason as `Ripple.takenBack` */
  takenBack?: number;
}

/** id 'sq-' + linkAt */
export interface SqueezeRecord {
  linkAt: number;
  day: string;
  secs: number;
}

export interface Totals {
  ripples?: number;
  answers?: number;
  wins?: number;
  cheers?: number;
  squeezes?: number;
  prints?: number;
  holdSecs?: number;
}

/** Private to its owner: what has already landed on my phone. Never shown, never shared. */
export interface SeenDoc {
  ids?: Record<string, number>;
}
export type SeenMap = Readonly<Record<string, number>>;

export interface Hours {
  am: number;
  pm: number;
}

/** A document reduced to what the pure rules need. */
export interface Row<T> {
  id: string;
  data: T;
  pending?: boolean;
}

export type LiveMsg = { t: 'poke' } | { t: 'cheer'; winId: string; cheer: CheerKind };
export interface HoldSignal {
  t0: number;
  beat: number;
}
