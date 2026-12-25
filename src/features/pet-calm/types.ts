// Shared shapes of Still Water. Plain data only; nothing here imports runtime code.
import type { BreathIntent, BreathPatternId } from '@/kits/pet-calm-kit';
import type { CareKind, ShareLevel } from '@/kits/pet-cove-kit';

export type ToolId = 'breath' | 'sweep' | 'unknot' | 'listen' | 'pause' | 'tide';
/** The same four words the calm kit uses for breath intents. */
export type Intent = BreathIntent;
export type IntentFilter = Intent | 'all';
export type PauseId = 'kind-minute' | 'paws-up' | 'savour';
export type EntryId = BreathPatternId | 'sense-sweep' | 'unknot' | 'listen' | PauseId;
/** At most a minute · 61 to 180 s · 181 to 300 s. */
export type LengthBucket = 'quick' | 'mid' | 'long';
export type BucketFilter = LengthBucket | 'any';

export interface PinInfo {
  title: string;
  icon: string;
  tiny: string;
  /** A row of Forage's launch catalog, when it has one for this entry. */
  launch?: string;
}

export interface MenuEntry {
  id: EntryId;
  tool: ToolId;
  name: string;
  blurb: string;
  icon: string;
  intents: Intent[];
  /** Every length this entry can run at. */
  lengthsSec: number[];
  /** Open-ended: passes every length filter. */
  open?: boolean;
  lengthLabel: string;
  kind: CareKind;
  /** Stage 2 entries stay out of the list until they are built. */
  stage: 1 | 2;
  pin: PinInfo;
}

export type UnknotStops = 4 | 7;
export type UnknotStyle = 'squeeze' | 'notice';

export interface Variant {
  seconds?: number;
  stops?: UnknotStops;
  style?: UnknotStyle;
  scape?: string;
}

export interface Recent {
  entry: EntryId;
  variant: Variant;
  at: number;
}

/** What every kit summary has in common (BreathSummary, DeckSummary, SessionSummary, or a local tally). */
export interface RunSummary {
  counted: boolean;
  minutes: number;
  completed: boolean;
}

export interface RunEnd {
  tool: ToolId;
  ref: string;
  summary: RunSummary;
  extra?: {
    traysFilled?: number;
    stopsDone?: number;
    hadText?: boolean;
    scapeName?: string;
    patternName?: string;
    lengthLabel?: string;
  };
}

export interface RunCtx {
  item?: string;
  lee: boolean;
  shareDefault: ShareLevel;
  duo: boolean;
  paired: boolean;
  /** Who sees entries of the care item in `item`, when it is one of mine: the Cove engine lets the item decide. */
  itemShare?: ShareLevel;
}

/** Exactly what goes to the Cove engine's `logCare`. */
export interface CareInput {
  kind: CareKind;
  source: 'pet-calm';
  refId: string;
  minutes: number;
  share: ShareLevel;
  label?: string;
  together?: boolean;
}

// ---- device-local preferences (never synced, never visible to the partner) -----------------------

export type LaneId = 'see' | 'touch' | 'hear' | 'smell' | 'taste' | 'inside' | 'move' | 'still' | 'near' | 'kind';

/** 'pet-calm.sweep' */
export interface SweepPrefs {
  lanes: (LaneId | null)[];
  intro: boolean;
}
/** 'pet-calm.unknot' */
export interface UnknotPrefs {
  stops: UnknotStops;
  style: UnknotStyle;
  auto: boolean;
}
/** 'pet-calm.ui' */
export interface UiPrefs {
  leePinned: boolean;
}
/** One record of 'pet-calm.outbox'. */
export interface OutboxRecord {
  tryId: string;
  input: CareInput;
  /** The tool's own `refId`, for when the care item in `input.refId` turns out to be done for the day. */
  plainRef: string;
  at: number;
  day: string;
}
/** 'pet-calm.cpmeta.<resumeKey>': written when a session starts, gone when it ends. */
export interface CpMeta {
  tool: ToolId;
  ref: string;
  lee: boolean;
  item?: string;
  duo: boolean;
  /** Enough to rebuild the label and the recent after a killed page. */
  variant?: Variant;
}

export type Query = Record<string, string>;
