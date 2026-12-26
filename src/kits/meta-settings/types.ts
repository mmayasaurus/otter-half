// Public types of the Locker (meta-settings). Everything here is re-exported from index.ts and `@/core/consent`.
import type { ReactElement, ReactNode } from 'react';

/** A member's id (the platform's `Member.id`). */
export type MemberId = string;
/** A member-local calendar day, 'YYYY-MM-DD'. */
export type DayKey = string;
/** An absolute in-app path such as '/settings/privacy' or link('us-chat', '/new'). */
export type DeepLink = string;
/** One emoji, as everywhere on the platform. */
export type IconSpec = string;

// ---------------------------------------------------------------- 3.1 share levels
export type ShareLevel = 'private' | 'summary' | 'full';
export type PrivacyTopic = 'mood' | 'goals' | 'journal' | 'play' | 'presence' | 'purchases';
export type PresenceDetail = 'area' | 'here' | 'napping';

/** A line for the shared feed (the shape `@/core/feed` posts). */
export interface FeedPost {
  kind: string;
  moduleId: string;
  /** One sentence, past tense, "we" or a name. */
  line: string;
  actors: MemberId[] | 'raft';
  icon?: IconSpec;
  link?: DeepLink;
  weight?: 1 | 2 | 3;
  dedupeKey?: string;
}

// ---------------------------------------------------------------- 3.2 mutual switches
export type MutualSwitchId = 'tier.spicy' | 'packs.holidays' | `custom.${string}`;

export interface MutualSwitchDef {
  id: MutualSwitchId;
  /** 'meta-settings' for the two built-ins. */
  moduleId: string;
  /** At most 28 characters. */
  title: string;
  /** At most 140 characters; says what opens. */
  blurb: string;
  /** Optional longer paragraph in the row's sheet. */
  detail?: string;
  icon: IconSpec;
  /** Notices about this switch hide their text on lock screens. */
  sealed: boolean;
  order: number;
}

export type LetThemKnowResult = 'sent' | 'already-sent' | 'not-on' | 'no-partner';

export interface MutualSwitchState {
  mine: boolean;
  /** Both keys on, Raft paired and together. Never exposes the partner's key. */
  active: boolean;
  /** The consent documents have loaded; while false, `mine` and `active` are false. */
  ready: boolean;
  /** Turning off takes effect at once for both. */
  setMine(on: boolean, o?: { letThemKnow?: boolean }): Promise<void>;
  canLetThemKnow: boolean;
  letThemKnow(): Promise<LetThemKnowResult>;
  noticeSentOn?: DayKey;
}

// ---------------------------------------------------------------- 3.3 settings sections
export interface SettingsSection {
  /** The module id, or '<moduleId>.<suffix>'. */
  id: string;
  /** At most 28 characters. */
  title: string;
  icon: IconSpec;
  /** Features: 100-899. Built-ins use 10-90 and 900-990. */
  order: number;
  /** Optional one-line current value for the index row, at most 40 characters. */
  summary?: string;
  /** Called only on /settings/x/:id. */
  render(): ReactElement;
}

export interface SettingsGroupProps { title?: string; note?: string; children: ReactNode }
export interface SwitchRowProps {
  label: string; hint?: string; value: boolean; onChange(v: boolean): void; disabled?: boolean; disabledWhy?: string;
}
export interface ChoiceRowProps<T extends string> {
  label: string; value: T; options: { value: NoInfer<T>; label: string; hint?: string }[]; onChange(v: NoInfer<T>): void;
}
export interface SegmentRowProps<T extends string> {
  label: string; value: T; options: { value: NoInfer<T>; label: string }[]; onChange(v: NoInfer<T>): void;
}
export interface TimeRowProps { label: string; value: string | null; onChange(v: string | null): void; clearable?: boolean }
export interface LinkRowProps { label: string; value?: string; link: DeepLink; icon?: IconSpec }
export interface ActionRowProps {
  label: string; hint?: string; onPress(): void; tone?: 'plain' | 'calm-danger'; disabled?: boolean; disabledWhy?: string;
}
export interface InfoNoteProps { tone?: 'plain' | 'calm'; children: ReactNode }
export interface HoldButtonProps { label: string; holdMs?: number; onConfirm(): void; tone?: 'plain' | 'calm-danger' }

// ---------------------------------------------------------------- 3.4 export
export interface ExportProgress { phase: 'reading' | 'photos' | 'packing'; done: number; total: number }

export interface ExportDoc {
  id: string;
  by: MemberId;
  at: number;
  updatedAt: number;
  private?: true;
  data: unknown;
}

export interface ExportRule {
  /** Exact collection name, e.g. 'us-seal-kit.pairs'. */
  collection: string;
  /** false leaves the collection out (default true). */
  include?: boolean;
  /** Return null to drop the document. */
  redact?(doc: ExportDoc, me: MemberId): ExportDoc | null;
  /** Blob ids; the default is a deep scan for blob-id strings. */
  photoRefs?(doc: ExportDoc): string[];
}

export interface ExportFile {
  format: 'otter-half.export';
  version: 1;
  /** ISO 8601 */
  exportedAt: string;
  exportedBy: { id: MemberId; name: string };
  app: { version: string };
  raft: { id: string; name: string; pairedAt: string | null };
  members: { id: MemberId; name: string; color: string }[];
  complete: boolean;
  lastSyncAt: string | null;
  notes: string[];
  /** Key = collection name, documents sorted by id. */
  collections: Record<string, ExportDoc[]>;
  photos: { included: boolean; files: { blobId: string; path: string; bytes: number }[]; missing: string[] };
}

export interface BuildExportInput {
  me: MemberId;
  members: { id: MemberId; name: string; color: string }[];
  raft: { id: string; name: string; pairedAt: number | null };
  appVersion: string;
  nowMs: number;
  complete: boolean;
  lastSyncAt: number | null;
  collections: Record<string, ExportDoc[]>;
  rules: ExportRule[];
}

export type DeliverResult = 'shared' | 'downloaded' | 'cancelled';

// ---------------------------------------------------------------- 3.5 recovery, devices, leaving
export type DeviceKind = 'iphone' | 'ipad' | 'android-phone' | 'android-tablet' | 'computer';

export interface Device {
  id: string;
  label: string;
  kind: DeviceKind;
  addedAt: number;
  lastSeenDay: DayKey;
  thisDevice: boolean;
  via: 'pairing' | 'raft-key' | 'boarding-pass';
  /** A boarding-pass device whose private pages have not arrived yet. */
  heldUntil?: number;
}

export interface RaftKeyState {
  /** The server holds a key for me. */
  has: boolean;
  /** Six words, only on the phone that made the key. */
  wordsOnThisPhone: string[] | null;
  /** Creates or replaces; the old key stops working at once. */
  make(): Promise<string[]>;
  /** `${origin}/aboard#k=word-word-word-word-word-word` */
  qrPayload(): string | null;
}

export type IssuePassResult =
  | { ok: true; code: string; goodUntil: number }
  | { ok: false; reason: 'offline' | 'not-allowed' | 'too-many' };

export interface BoardingPassState {
  /** Partner exists, allows passes, and I am not a held device. */
  allowed: boolean;
  current: { code: string; goodUntil: number; usedAt?: number } | null;
  issue(): Promise<IssuePassResult>;
  cancel(): Promise<void>;
}

export interface RecoveryPrefsState { allowPasses: boolean; setAllowPasses(v: boolean): Promise<boolean> }

export interface DevicesState {
  devices: Device[];
  max: 3;
  rename(id: string, label: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** "That's me" from another of my phones. */
  approveHeld(id: string): Promise<void>;
}

export type RedeemResult =
  | { ok: true; memberId: MemberId; heldUntil?: number }
  | { ok: false; reason: 'unknown' | 'expired' | 'used' | 'offline' | 'rate-limited' | 'raft-ended'; retryAt?: number }
  | { ok: false; reason: 'devices-full'; devices: Pick<Device, 'id' | 'label' | 'kind' | 'addedAt' | 'lastSeenDay'>[] };

export type RedeemInput =
  | { kind: 'raft-key'; words: string[]; replaceDeviceId?: string }
  | { kind: 'boarding-pass'; code: string };

export type RaftLife =
  | { state: 'together' }
  | { state: 'winding-down'; leftBy: MemberId; leftAt: number; purgeAt: number };

/** not-yet: the date has not come and I gave notice. changed: the notice was called off meanwhile. */
export interface LeaveResult { ok: boolean; reason?: 'offline' | 'held' | 'not-yet' | 'changed' }

// ---------------------------------------------------------------- 3.6 storage health, shell-mounted pieces
export interface StorageHealthState {
  /** null: the browser cannot tell. */
  persisted: boolean | null;
  canAskToProtect: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  photoCacheBytes: number | null;
  lastSyncAt: number | null;
  outbox: number;
  online: boolean;
  askToProtect(): Promise<boolean>;
  syncNow(): Promise<void>;
  clearPhotoCache(): Promise<void>;
  refreshLocalCopy(): Promise<{ ok: boolean; reason?: 'offline' | 'outbox-not-empty' }>;
}

/** A card for the home screen's card sources. */
export interface HomeCard { id: string; priority: number; dismissible?: boolean; render(): ReactElement }

// ---------------------------------------------------------------- 5.1 synced documents
/** meta-settings.privacy/{memberId} — PRIVATE to the member. */
export interface PrivacyDoc {
  v: 1;
  /** A missing topic reads as DEFAULT_LEVELS[topic]. */
  levels: Partial<Record<PrivacyTopic, ShareLevel>>;
  /** The one-time "from now on" line has been shown. */
  loweredNoteSeen?: true;
}

/**
 * meta-settings.consent/{switchId} — shared; each member merges only their own entries.
 * The keys themselves live in the platform settings service (`settings.setOptIn(id, on)`), see README.
 */
export interface ConsentDoc {
  v: 1;
  /** When my key was last turned on through this kit (identifies the on-period). */
  onAt?: Record<MemberId, number>;
  /** Last "let them know": when, and for which on-period. */
  notice?: Record<MemberId, { at: number; forOnAt: number }>;
}

/**
 * meta-settings.flags/{memberId} — shared; written only by that member. `keyId` is random and says nothing about the
 * words: it lets my other phones notice that the words they kept belong to a key I have replaced.
 */
export interface FlagsDoc { v: 1; hasRaftKey: boolean; raftKeyMadeDay?: DayKey; keyId?: string }

/** meta-settings.life/raft — shared; changed by either phone with compare-and-set. Missing reads as together. */
export type LifeDoc =
  | { v: 1; state: 'together' }
  | { v: 1; state: 'winding-down'; leftBy: MemberId; leftAt: number; purgeAt: number };
