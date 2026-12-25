// Every exported type of the Compass (meta-hub). No runtime code here.
import type { ReactElement } from 'react';
import type {
  ContentTier,
  Feature,
  QuickAction,
  Shelf,
  SoloPlay,
  TodayItem,
  TwoPlayerModel,
} from '@/core/registry';

export type { ContentTier, QuickAction, SoloPlay, TodayItem, TwoPlayerModel };

/** The four places a couple browses. `meta-` (system) features belong to no pillar and never show in the hub. */
export type Pillar = 'cove' | 'together' | 'play' | 'adventure';
export type ShelfId = Shelf;
/** An absolute in-app path such as '/f/us-lists' or '/hub/play?sheet=word-ladder'. */
export type DeepLink = string;
export type MemberId = string;

/** How a feature keeps its record on the sheet. */
export type RecordKind = 'versus' | 'none' | { coopStat: string };

/**
 * A feature as the hub sees it: the registry's manifest with every optional hub field resolved to a value.
 * Whatever a `feature.ts` leaves out is derived (see derive.ts); `derived` lists which fields were.
 */
export interface HubFeature {
  id: string;
  title: string;
  tagline: string;
  /** One emoji. */
  icon: string;
  pillar: Pillar;
  shelf: ShelfId;
  models: TwoPlayerModel[];
  /** Whole minutes: [shortest, longest]. */
  minutes: [min: number, max: number];
  soloPlay: SoloPlay;
  offlineSolo: boolean;
  tags: string[];
  /** The manifest's `keywords`, lower-cased. */
  searchTerms: string[];
  contentTier: ContentTier;
  /** Shown on the sheet; the tagline when the manifest has no description. */
  description: string;
  /** "How it works alone" override; the sheet falls back to a default per `soloPlay`. */
  soloNote?: string;
  /** Play / Open / Set out (by pillar) unless the manifest says otherwise. */
  openLabel: string;
  /** Where an accepted invite lands. Default `/f/<id>`. */
  inviteLink: DeepLink;
  /** false hides "Invite partner". */
  invitable: boolean;
  record: RecordKind;
  /** false keeps it out of Featured and Surprise. */
  featurable: boolean;
  /** false = resolvable and openable, but never on a shelf. */
  listed: boolean;
  /** status 'hidden' in the registry: reachable by URL only, not even found by title search. */
  hidden: boolean;
  beta: boolean;
  /** The registry's sort order inside a hub (lower first). */
  order: number;
  needsPartner: boolean;
  /** App version the feature arrived in, when its manifest carries one. */
  addedIn?: string;
  quickActions: QuickAction[];
  todayItem?: () => TodayItem | null;
  /** Names of the hub fields that were derived rather than declared. */
  derived: string[];
  /** The registry entry this was built from. */
  source: Feature;
}

/** Compatibility alias: the hub spec calls the resolved manifest `FeatureManifest`. */
export type FeatureManifest = HubFeature;

export interface HubTodayItem extends TodayItem {
  /** The feature whose manifest supplied the item. */
  moduleId: string;
  pillar: Pillar;
}

export interface HomeCard {
  id: string;
  /** Higher shows first. */
  priority: number;
  dismissible?: boolean;
  render(): ReactElement;
}

export interface SettingsSection {
  id: string;
  title: string;
  /** One emoji. */
  icon: string;
  /** Lower shows first. */
  order: number;
  render(): ReactElement;
}

export interface ManifestIssue {
  id: string;
  field: string;
  rule: string;
  message: string;
}

export type FilterChip = 'live' | 'turns' | 'solo' | 'room' | 'quick' | 'sea';

export interface FeatureFilter {
  pillar?: Pillar;
  shelf?: ShelfId;
  model?: TwoPlayerModel;
  /** Keeps features whose shortest session fits: `minutes[0] <= maxMinutes`. */
  maxMinutes?: number;
  query?: string;
  chips?: FilterChip[];
}

export interface SearchHit {
  m: HubFeature;
  score: number;
}

export interface Featured {
  /** UTC ISO week, 'YYYY-Www'. */
  week: string;
  game: string | null;
  together: string | null;
}

export interface RankSignals {
  /** My private opens. */
  opened: Record<string, { last: number }>;
  myPins: string[];
  ourPins: string[];
  featured: string[];
  online: boolean;
  nowMs: number;
}

export interface SuggestCtx {
  partnerHere: boolean;
  minutes?: number;
  seed: string;
  pillar?: Pillar;
  limit?: number;
}

export type InviteWhen = 'now' | 'tonight' | 'whenever';

/** meta-hub.pins/{memberId}.{featureId} — shared; written (set, delete) only by its owner. */
export interface HubPin {
  memberId: MemberId;
  featureId: string;
  at: number;
}

/** meta-hub.invites/{fromMemberId}.{featureId} — shared; the sender sets, the recipient answers with compare-and-set. */
export interface HubInvite {
  id: string;
  from: MemberId;
  to: MemberId;
  featureId: string;
  when: InviteWhen;
  /** Server ms of the latest send. */
  at: number;
  /** Send count for this pair; picks the copy variant. */
  n: number;
  state: 'open' | 'joined' | 'later';
  answeredAt?: number;
}

/** meta-hub.opened/{memberId}.{featureId} — PRIVATE to its author. */
export interface HubOpened {
  featureId: string;
  first: number;
  last: number;
  n: number;
}

/** meta-hub.me/{memberId} — PRIVATE to its author. */
export interface HubMe {
  /** App version at this member's first run ('' when the build carries no version). */
  baseline: string;
  /** App version → server ms this member first ran it. */
  versions: Record<string, number>;
  /**
   * Feature id → server ms this member's phone first saw the feature in the registry; 0 = it was already there
   * on the member's first run (never "new"). Drives the "new" dot for manifests without `addedIn`.
   */
  seen?: Record<string, number>;
  /** "Forget my recents" cut-off. */
  hiddenBefore?: number;
  /** Settings: skip the first-tap sheet. */
  straightIn?: boolean;
  /** Settings: show the "Right now" card (default true). */
  suggestions?: boolean;
}

/** meta-hub.tally/raft — three quiet Raft-wide counters; nothing per member. */
export interface HubTally {
  invitesJoined?: number;
  surprisesTaken?: number;
  ourShelf?: number;
}

export interface TileBadges {
  /** Waiting turns of mine in this feature. */
  turn: number;
  invited: boolean;
  isNew: boolean;
  fresh: boolean;
  pin: 'ours' | 'mine' | null;
  /** null while online; while offline, whether the feature works without signal. */
  atSea: 'ok' | 'needs-signal' | null;
}

export interface Favorites {
  /** My pins, newest first, at most 6. */
  ids: string[];
  /** Pinned by both, newest meeting first. */
  ours: string[];
  /** The partner's pins — used only for "On Sam's shelf" on a sheet. */
  partner: string[];
  full: boolean;
  /** Pin or unpin. When the shelf is full, pinning does nothing (the sheet offers a swap). */
  toggle(id: string): void;
  swap(outId: string, inId: string): void;
}

export interface InviteState {
  /** An open invite to me that is still shown. */
  incoming: HubInvite | null;
  /** My latest invite for this feature, whatever its state. */
  outgoing: HubInvite | null;
  canSend: boolean;
  /** I have sent today's five. */
  restingToday: boolean;
  send(when: InviteWhen): Promise<void>;
  answer(how: 'joined' | 'later'): Promise<void>;
}
