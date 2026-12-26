// Public and shared types of the Float. No runtime code here.
import type { ReactElement, ReactNode } from 'react';
import type { QuickAction, TodayItem } from '@/core/registry';

export type MemberId = string;
/** An absolute in-app path, e.g. '/inbox' or '/f/us-lists'. */
export type DeepLink = string;
/** Member-local date label 'YYYY-MM-DD'. */
export type DayKey = string;

export type Pillar = 'cove' | 'together' | 'play' | 'adventure';
export type Pace = 'light' | 'regular' | 'lots';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

/** A card on the Float (overview 6.6). Higher priority sits nearer the top. */
export interface HomeCard {
  id: string;
  priority: number;
  /** undefined means true. */
  dismissible?: boolean;
  render(): ReactElement;
}

// ---- touches ---------------------------------------------------------------------------------------------
export type TouchId = 'chirp' | 'coo' | 'chuckle' | 'whistle';
export type TouchCode = 'c' | 'o' | 'k' | 'w';
export type TouchPhase = 'idle' | 'sending' | 'landed' | 'bottled' | 'queued' | 'resting' | 'practice';
export interface TouchStatus {
  phase: TouchPhase;
  touch?: TouchId;
  id?: string;
  at?: number;
  /** True when the bottle was written but the day's notice cap was already reached (4.4 step 7b). */
  stocked?: boolean;
}
export interface IncomingTouch {
  touch: TouchId;
  id: string;
  via: 'live' | 'bottle';
}

export type TouchMsg =
  | { t: 'touch'; id: string; touch: TouchId; from: MemberId; at: number }
  | { t: 'ack'; id: string; from: MemberId };

// ---- documents -------------------------------------------------------------------------------------------
export interface FloatDoc {
  memberId: MemberId;
  nap: { on: true; until: number | null } | null;
  veil: boolean;
  updatedAt: number;
}
export interface TouchSeqEntry {
  i: string;
  t: TouchCode;
}
export interface TouchDayDoc {
  from: MemberId;
  day: DayKey;
  live: number;
  bottled: number;
  seq: TouchSeqEntry[];
  updatedAt: number;
}
export type TuckReason = 'set-done' | 'ceiling' | 'chosen';
export type CoachId = 'otters' | 'touch' | 'today';
export interface MeDoc {
  firstDay: DayKey | null;
  lastOpenDay: DayKey | null;
  coach: Partial<Record<CoachId, DayKey>>;
  dismissed: Record<string, DayKey>;
  dock: string[] | null;
  touchCursor: string | null;
  napShare: boolean | null;
  tuck: { day: DayKey; reason: TuckReason } | null;
  /** When the nap I chose myself ends; my float doc may show a longer one while a quiet tide runs. */
  napUntil: number | null;
  /** The day a welcome-back moment belongs to, until it is closed. */
  welcomeDay: DayKey | null;
}

// ---- otter art -------------------------------------------------------------------------------------------
/** `hold-left` is the left otter of a pair, reaching to the right; `hold-right` the right one, reaching to the left. */
export type HomePose =
  | 'float' | 'wave' | 'hug' | 'cheer' | 'paws-up' | 'nap-blanket' | 'sleep-kelp' | 'hold-left' | 'hold-right';
export type HomeFace = 'content' | 'happy' | 'tender' | 'cheeky' | 'sleepy';
export interface OtterArtProps {
  memberId?: MemberId;
  pose: HomePose;
  face?: HomeFace;
  size: number;
  facing: 'left' | 'right';
  animate?: boolean;
  outline?: boolean;
  label?: string;
  onTap?(): void;
}
export interface OtterArt {
  /** Half the distance between the centres of two otters holding paws, as a share of `size`. Default: PlainOtter's. */
  holdReach?: number;
  Otter(p: OtterArtProps): ReactElement;
  Backdrop?(p: { timeOfDay: TimeOfDay; children?: ReactNode }): ReactElement;
  playCall?(call: TouchId, o?: { volume?: number; memberId?: MemberId }): void;
}

// ---- composition -----------------------------------------------------------------------------------------
export interface HomeLinks {
  cove: DeepLink;
  invite: DeepLink;
  inbox: DeepLink;
  purse: DeepLink;
  wake: DeepLink;
  settings: DeepLink;
  hub: DeepLink;
}
export interface HomeWiring {
  /** Otter art. Defaults to the built-in PlainOtter so the kit builds before pet-otter-kit exists. */
  otterArt?: OtterArt;
  /** Card hooks from kits that have no feature manifest. Feature modules use their manifest instead. */
  systemCards?: readonly (() => HomeCard | null)[];
  /** Rendered in place of the touch row caption while solo floating (meta-onboarding's InviteChip). */
  InviteSlot?: () => ReactElement | null;
  /** Hook. Non-null while a welcome-back moment is active (meta-recap's AshoreCards). */
  useWelcomeBack?: () => { render(): ReactElement } | null;
  /** Hook. A member's deliberately shared mood badge, or null. */
  useSky?: (memberId: MemberId) => { badge: ReactElement; label: string } | null;
  /** Hook. Season for the scene tint. Default: month plus the `hemisphere` device pref. */
  useSeason?: () => SeasonId;
  /**
   * Hook. False when my presence level in the Locker is the private one ("napping"); null while it is not known yet
   * (what I published last then stays). Default: always true.
   */
  usePresenceShared?: () => boolean | null;
  links?: Partial<HomeLinks>;
}

// ---- pure-logic shapes -----------------------------------------------------------------------------------
export interface SceneTint {
  timeOfDay: TimeOfDay;
  season: SeasonId;
  skyTop: string;
  skyLow: string;
  waterTop: string;
  waterDeep: string;
  /** Season wash colour and its opacity (0..1) laid over the sky. */
  wash: string;
  washOpacity: number;
  kelp: string;
  prop: 'petals' | 'glints' | 'leaves' | 'snow';
  propCount: number;
}

export type PartnerDrawn = 'outline' | 'hold' | 'ashore-ring' | 'nap' | 'react' | 'sky' | 'float';
export interface PartnerViewInput {
  hasPartner: boolean;
  iAmTucked: boolean;
  ashore: { ashore: boolean; until?: DayKey | null };
  /** The partner's float doc, if any. */
  float: Pick<FloatDoc, 'nap' | 'veil'> | null;
  /** Server-synchronised now, ms. */
  nowMs: number;
  /** A touch the partner otter is reacting to right now (live reply or replay), or null. */
  reacting: TouchId | null;
  /** Result of wiring.useSky(partnerId): only the label matters to the logic. */
  sky: { label: string } | null;
  /** Presence has been continuously true (and unveiled) for PRESENCE_ON_MS. */
  glowReady: boolean;
}
export interface PartnerView {
  /** 1..7, the row of the table in spec 4.3 that matched. */
  state: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  drawn: PartnerDrawn;
  pose: HomePose;
  face: HomeFace;
  /** Caption key into strings.ts, or null. `captionUntil` is set for 'ashore until'. `captionText` for the sky label. */
  caption: 'room' | 'ashore' | 'ashoreUntil' | 'napping' | 'sky' | null;
  captionUntil?: DayKey;
  captionText?: string;
  glow: boolean;
}

/** A quick action with its namespaced dock key `{moduleId}:{action.id}`. */
export interface DockAction extends QuickAction {
  key: string;
  moduleId: string;
  /** Pillar for grouping in the editor; 'meta' for built-ins. */
  group: Pillar | 'meta';
}

export type { QuickAction, TodayItem };
