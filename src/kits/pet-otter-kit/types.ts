// Every exported type of the otter kit. The art half and the state half of the kit share only this file.
import type { ReactNode } from 'react';

export type MemberId = string;
/** 'YYYY-MM-DD' */
export type LocalDay = string;
/** epoch ms from now() */
export type ServerTime = number;

export type OtterStage = 'fluff' | 'paddler' | 'pocketer' | 'forager' | 'raftmate' | 'keystone';
export type CoatId = 'kelp' | 'driftwood' | 'storm' | 'sand' | 'cocoa' | 'ember' | 'midnight' | 'silvertip';
export type WearSlot = 'head' | 'face' | 'neck' | 'body' | 'paws' | 'back' | 'tail' | 'held';
export type WearableId = string;
export type KeepstoneId = string;
export type TraitId = 'pluck' | 'wonder' | 'tenderness' | 'mischief' | 'stillness';
export type Specialty = 'deep-diver' | 'clam-digger' | 'shallows-picker';

export interface OtterLook {
  coat: CoatId;
  muzzle: 'cream' | 'pale' | 'silver';
  eyes: 'round' | 'sleepy' | 'bright';
  whiskers: 'short' | 'long' | 'curly';
  cheeks: 'none' | 'blush' | 'freckles';
  /** always the member id; writes to it are ignored */
  bibSeed: string;
  worn: Partial<Record<WearSlot, WearableId>>;
  /** drawn as a small stone in the pouch from Pocketer on */
  keepstone?: KeepstoneId;
}

/** integers 0..100 */
export type Traits = Record<TraitId, number>;

export interface Pronouns {
  subject: string;
  object: string;
  possessive: string;
  /** theirs (derived when missing) */
  possessivePronoun?: string;
  /** themself (derived when missing) */
  reflexive?: string;
  /** true = "they float", false = "she floats" (default false) */
  plural?: boolean;
  /** use the name instead of any pronoun */
  nameOnly?: boolean;
}

export interface OtterProfile {
  v: 1;
  memberId: MemberId;
  name: string;
  pronouns: Pronouns;
  look: OtterLook;
  traits: Traits;
  /** the starting lean picked in the creator */
  leaning?: TraitId;
  tideDays: number;
  /** never goes down */
  stage: OtterStage;
  /** when each stage was first reached */
  stageAt?: Partial<Record<OtterStage, ServerTime>>;
  specialty?: Specialty;
  bornAt: ServerTime;
  keepBabyCoat?: boolean;
  /** true = computed defaults, no doc saved yet (never stored) */
  provisional?: boolean;
}

export type OtterDraft = {
  name: string;
  pronouns: Pronouns;
  look: Omit<OtterLook, 'bibSeed' | 'worn' | 'keepstone'>;
  leaning?: TraitId;
  keepBabyCoat?: boolean;
};

/** The stored document, `pet-otter-kit.otters/{memberId}`. */
export interface OtterDoc {
  v: 1;
  memberId: MemberId;
  name: string;
  pronouns: Pronouns;
  look: OtterLook;
  traits: Traits;
  /** today's net movement, for the daily cap; `fromPartner` counts the partner nudges applied today */
  traitDay?: { day: LocalDay; moved: Partial<Traits>; fromPartner?: number };
  leaning?: TraitId;
  tideDays: number;
  stage: OtterStage;
  stageAt: Partial<Record<OtterStage, ServerTime>>;
  specialty?: Specialty;
  bornAt: ServerTime;
  keepBabyCoat?: boolean;
  /** made in the creator while the server could not be asked; removed as soon as the document has been completed */
  creating?: { at: ServerTime; leaning?: TraitId };
}

/** A queued trait nudge, `pet-otter-kit.nudges/{id}`: for the partner's otter, or for mine while its traits are unknown. */
export interface NudgeDoc {
  to: MemberId;
  delta: Partial<Traits>;
  reason: string;
  at: ServerTime;
}

export type OtterPose =
  | 'float' | 'paws-up' | 'groom' | 'juggle' | 'dive' | 'surface' | 'wave' | 'cheer' | 'hug'
  | 'sit' | 'write' | 'weave' | 'breathe' | 'slide' | 'peek' | 'carry'
  | 'sleep-kelp' | 'nap-blanket' | 'hold-left' | 'hold-right';

export type OtterFace =
  | 'content' | 'happy' | 'delighted' | 'proud' | 'curious' | 'tender'
  | 'calm' | 'sleepy' | 'cheeky' | 'thoughtful';

export type SkyIcon = 'sparkling' | 'still' | 'choppy' | 'foggy';

export interface OtterProps {
  /** loads the profile; explicit props below win field by field */
  memberId?: MemberId;
  look?: OtterLook;
  stage?: OtterStage;
  /** default 'float' */
  pose?: OtterPose;
  /** default: the pose's own default face */
  face?: OtterFace;
  /** px width and height, default 120 */
  size?: number;
  /** default 'right' */
  facing?: 'left' | 'right';
  /** default true; idle loops; honours reduced motion */
  animate?: boolean;
  /** 0..1; when set, the pacer owns the vertical motion */
  breath?: number;
  /** 0 sleek .. 1 lofty, default 0.5 */
  loft?: number;
  sky?: SkyIcon;
  /** try-on; null previews the slot empty */
  preview?: Partial<Record<WearSlot, WearableId | null>>;
  /** coat and feature try-on */
  previewLook?: Partial<Omit<OtterLook, 'bibSeed' | 'worn'>>;
  /** override for previews */
  keepBabyCoat?: boolean;
  onTap?: () => void;
  /** accessible name; default from describeOtter() */
  label?: string;
  className?: string;
}

export interface OtterAvatarProps {
  memberId: MemberId;
  size?: 24 | 32 | 40 | 56 | 72;
  ring?: boolean;
  badge?: ReactNode;
  /** default 'content' */
  face?: OtterFace;
}

export type PairScene = 'float' | 'raft-up' | 'kelp-solo' | 'side-by-side' | 'cheer' | 'hug' | 'loom';

export interface OtterPairProps {
  scene: PairScene;
  /** px width; height is size * 0.65; default 320 */
  size?: number;
  animate?: boolean;
  breath?: number;
  /** in drawing order, left then right */
  poses?: [OtterPose, OtterPose];
  faces?: [OtterFace, OtterFace];
  /** draws a float ring with that otter's flag instead of the otter */
  away?: MemberId[];
  /** default 'raft': same picture on both phones */
  order?: 'raft' | 'me-first';
  /** which otter 'kelp-solo' shows; default me */
  solo?: MemberId;
  sky?: Partial<Record<MemberId, SkyIcon>>;
  onTap?: (memberId: MemberId) => void;
  /** default from describePair() */
  label?: string;
  /** drawn between the otters: the loom frame, a parcel */
  children?: ReactNode;
}

export interface FloatBackdropProps {
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night';
  /** default 'clear' */
  weather?: 'clear' | 'mist' | 'drizzle' | 'snow' | 'glimmer';
  /** 0..1 canopy height */
  kelp: number;
  /** default 'mid' */
  tide?: 'low' | 'mid' | 'high';
  /** width / height, default 4 / 3 */
  aspect?: number;
  /** default true */
  animate?: boolean;
  /** placed centred on the waterline */
  children?: ReactNode;
}

export interface OtterCreatorProps {
  value: OtterDraft;
  onChange(next: OtterDraft): void;
  compact?: boolean;
  /** default 'create' */
  mode?: 'create' | 'edit';
  /** default me: drives the bib preview */
  memberId?: MemberId;
}

export type OtterCall = 'chirp' | 'chuckle' | 'coo' | 'whistle' | 'twitter' | 'buzz' | 'hum' | 'squeak' | 'purr' | 'hah';

export interface OtterReactionProps {
  memberId: MemberId;
  call: OtterCall;
  onDone?(): void;
  /** default 96 */
  size?: number;
  silent?: boolean;
}

export interface StageBadgeProps {
  stage: OtterStage;
  size?: number;
  showName?: boolean;
}

export interface TraitBarsProps {
  traits: Traits;
  compact?: boolean;
}

export interface WearableDef {
  id: WearableId;
  slot: WearSlot;
  name: string;
  /** an SVG <g> in the slot's local frame (anchor at 0,0) */
  render(ctx: { pose: OtterPose; stage: OtterStage; tint?: string }): ReactNode;
  hides?: Exclude<WearSlot, 'face'>[];
  /** painted extent in the slot's local frame; used by the face-safety test */
  bbox: [x: number, y: number, w: number, h: number];
  /** required true for every 'face' item */
  seeThrough?: boolean;
}

export type OtterWriteErrorCode = 'not-yours' | 'bad-name' | 'bad-slot' | 'unknown-item' | 'bad-value';

export interface DuoTitle {
  id: string;
  title: string;
  blurb: string;
}
