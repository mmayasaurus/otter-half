// Every public shape of the kit. Components live in their own files; index.ts is the only entry.
import type { ReactNode } from 'react';
import type {
  CallingId, CheckBand, HeroBuild, HeroLook, HeroStats, Id, ItemInstance, MarkId, MemberId, Bundle, Signal, SkillDef, Slot, Speed, Unlock,
} from '@/kits/rpg-engine';

export type { CallingId };
export type HeroExpression = 'calm' | 'grin' | 'oops' | 'determined' | 'sleepy' | 'touched';
export type BarSize = 'sm' | 'md';
export interface Named { name: string; desc: string }

// ----- context ---------------------------------------------------------------------------------------------------------

/** Lookups a feature builds once from its ContentIndex (`namesFromContent` does it). Every function is optional. */
export interface RpgNames {
  item?(baseId: Id): string | undefined;
  /** ItemBaseDef.art, so that finds in a RewardSummary show their own picture and not a wrapped parcel. */
  itemArt?(baseId: Id): Id | undefined;
  trait?(traitId: Id): Named | undefined;
  material?(id: Id): string | undefined;
  skill?(id: Id): string | undefined;
}
export interface RpgPartyView {
  meId: MemberId;
  /** One or two entries. `heldByFray`: Fray had this end; only RewardSummary reads it. */
  heroes: { memberId: MemberId; name: string; look?: HeroLook; heldByFray?: boolean }[];
}
export interface RpgUiProviderProps { party?: RpgPartyView; names?: RpgNames; quiet?: boolean; children: ReactNode }

// ----- screen ----------------------------------------------------------------------------------------------------------

export interface RpgScreenProps {
  title: string;
  subtitle?: string;
  /** A full app path from rpgLinks.* or link(); omitted = nav.back(). */
  back?: string;
  onBack?(): void;
  steps?: { banked: number; freeNow: boolean; cap?: number };
  regionId?: Id;
  /** Any CSS colour; overrides the tint derived from regionId. */
  tint?: string;
  party?: RpgPartyView;
  names?: RpgNames;
  banner?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  children: ReactNode;
}
export type RpgNoticeKind = 'loading' | 'needs-update' | 'missing-chapter' | 'offline' | 'error' | 'no-hero';
export interface RpgNoticeProps {
  kind: RpgNoticeKind;
  detail?: string;
  onRetry?(): void;
  onAction?(): void;
  /** One row instead of a full panel, for a notice above other content. */
  compact?: boolean;
}

// ----- battle primitives -----------------------------------------------------------------------------------------------

export interface PoiseBarProps {
  value: number; max: number; cover?: number; frazzled?: boolean; size?: BarSize;
  /** Whose bar, for screen readers. */
  label?: string;
  showNumbers?: boolean;
}
export interface TangleBarProps {
  value: number; max: number; settled?: boolean; size?: BarSize; label?: string; showNumbers?: boolean;
  /** What the action under the thumb would remove. */
  preview?: { min: number; max: number };
}
/** `preview` is the signed cost of the action under the thumb: 2 = spends 2, -1 = gains 1. */
export interface FocusPipsProps { value: number; preview?: number; max?: number; size?: BarSize }
export interface TetherMeterProps { value: number; pulse?: boolean; max?: number; spliceCost?: number; compact?: boolean }
export interface MarkChipProps {
  mark: MarkId; turns?: number;
  /** true: I set it. false: my partner set it. undefined: nobody to name. */
  mine?: boolean;
  cashableByMe?: boolean; byName?: string; size?: BarSize; onPress?(): void;
}
export interface SpeedTagProps { speed: Speed; size?: BarSize }
export interface SignalPickerProps { value?: Signal; onPick(s: Signal): void; onClear?(): void; disabled?: boolean }
export interface SignalBadgeProps { signal: Signal; fromName?: string }
export interface FrayBannerProps {
  heroName: string;
  /** Quoted Standing Order text, for example from orderText(). */
  rule?: string;
  /** Zero-based; shown as "Standing Order 2". */
  ruleIndex?: number;
  tone?: 'holding' | 'acted';
  mascot?: ReactNode;
}

// ----- cards -----------------------------------------------------------------------------------------------------------

export interface HeroCardProps {
  build: HeroBuild; stats: HeroStats; level: number; compact?: boolean; onPress?(): void;
  me?: boolean;
  poise?: { value: number; cover?: number; frazzled?: boolean };
  focus?: number; heldByFray?: boolean; expression?: HeroExpression;
}
export interface SkillCardProps {
  skill: SkillDef; affordable?: boolean; selected?: boolean; preview?: string; onPress?(): void;
  dense?: boolean; hot?: boolean; locked?: { level: number };
}
/** Structural minimum of ItemBaseDef the kit reads. Extra fields are ignored. */
export interface ItemBaseLike { id: Id; name: string; slot: Slot; text?: string; art?: Id }
export interface ItemCardProps {
  item: ItemInstance; base: ItemBaseLike; compareTo?: ItemInstance; onPress?(): void;
  compareBase?: ItemBaseLike; statValue?: number; compareStatValue?: number;
  trait?: Named; compareTrait?: Named;
  ownerLine?: string; compact?: boolean; selected?: boolean;
}

// ----- rewards ---------------------------------------------------------------------------------------------------------

export interface RewardHeroView {
  memberId: MemberId; name: string; look?: HeroLook; me: boolean; heldByFray?: boolean;
  items: { item: ItemInstance; name: string; art?: Id }[];
  mats: { id: Id; name: string; n: number }[];
  /** Loot that has not been rolled yet: one "something wrapped" row. */
  wrapped?: boolean;
}
export interface RewardView {
  xp: number;
  together?: boolean;
  level?: { from: number; to: number; into: number; toNext: number };
  unlocks?: Unlock[];
  heroes: RewardHeroView[];
  shared?: { label: string; icon?: ReactNode }[];
}
/** Structural minimum of the platform receipt. */
export interface RewardReceiptLike {
  shells: number; pearls: number; bondXp: number; duplicate?: boolean; resting?: boolean; levelUp?: { from: number; to: number };
}
/** Structural minimum of rpg-save's GrantReceipt: what really landed, per hero. */
export interface GrantReceiptLike {
  xp: number; level: { from: number; to: number }; unlocks: Unlock[];
  items: Record<MemberId, string[]>; mats: Record<MemberId, Record<Id, number>>; joint: boolean;
}
export interface RewardViewContext {
  party?: RpgPartyView; names?: RpgNames; item?(uid: string): ItemInstance | undefined;
  together?: boolean; level?: RewardView['level']; unlocks?: Unlock[];
}
export interface RewardSummaryProps {
  /** After finishRun, pass its GrantReceipt (with `item`). */
  bundle: Bundle | GrantReceiptLike | RewardView;
  item?(uid: string): ItemInstance | undefined;
  receipt?: RewardReceiptLike;
  forBoth?: boolean;
  onDone(): void;
  title?: string;
  level?: RewardView['level']; unlocks?: Unlock[];
  instant?: boolean; doneLabel?: string; quiet?: boolean;
}

// ----- dice ------------------------------------------------------------------------------------------------------------

export interface DiceTrayProps {
  /** Two faces, or three for lend-a-paw; each 1..6. */
  dice: number[];
  /** The two kept face VALUES (rollCheck().kept). */
  kept: [number, number];
  modifier: number; band: CheckBand;
  onSettled?(): void;
  /** A new key replays; default: the faces and the kept pair. */
  rollKey?: string;
  modifierParts?: { label: string; value: number }[];
  instant?: boolean; note?: string; quiet?: boolean;
}
export interface OddsHintProps { odds: Record<CheckBand, number>; withPaw?: Record<CheckBand, number>; compact?: boolean }

// ----- sealed pair -----------------------------------------------------------------------------------------------------

export type SealState = 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both';
export type SealWhat = 'plan' | 'vote' | 'answer' | 'pick' | 'ingredient';
export type RevealStyle = 'shell' | 'kettle' | 'envelope';
export interface SealedPairPanelProps {
  state: SealState; partnerName: string;
  mine?: ReactNode;
  /** Never mounted before both are sealed, whatever is passed, unless `open`. */
  theirs?: ReactNode;
  onSeal?(): void; onUnseal?(): void;
  revealStyle?: RevealStyle; what?: SealWhat;
  canSeal?: boolean; sealHint?: string;
  open?: boolean; theirsBy?: 'partner' | 'fray';
  revealed?: boolean; onRevealed?(): void; revealKey?: string;
  partnerActive?: boolean; offline?: boolean;
  layout?: 'stack' | 'split'; footer?: ReactNode; quiet?: boolean;
}

// ----- scenes and waiting ----------------------------------------------------------------------------------------------

export interface SceneChoice { id: Id; label: string; tag?: string; disabled?: boolean; tone?: 'me' | 'partner' | 'both' | 'info' }
export interface SceneFrameProps {
  regionId: Id;
  speaker?: { npcId?: Id; hero?: HeroLook; name: string };
  text: string;
  choices?: SceneChoice[];
  onChoice?(id: Id): void; onNext?(): void;
  portrait?: ReactNode; backdrop?: ReactNode; tint?: string; side?: 'left' | 'right';
  voice?: 'plain' | 'yarn' | 'form'; formTitle?: string;
  children?: ReactNode;
  textKey?: string;
}
export interface TogetherCardProps {
  /** A short noun phrase: "The Harbor Knot", "This Crossroads". */
  what: string;
  /** Epoch ms when Fray may step in; omitted = may step in now. */
  waitUntil?: number;
  /** Omitted = this moment cannot be played with Fray at all. */
  onContinueWithFray?(): void;
  onElsewhere(): void;
  /** A now() reading taken by the feature at render; required with waitUntil. */
  nowMs?: number;
  partnerName?: string; invited?: boolean; onInvite?(): void;
  /** At most 3 are shown. */
  meanwhile?: { id: string; label: string; icon?: ReactNode; onPress(): void }[];
  mascot?: ReactNode;
}
