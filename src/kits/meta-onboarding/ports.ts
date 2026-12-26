// Everything this kit needs from the rest of the app, as one injectable object. The real wiring lives in
// live/ (the only files that import '@/core/sdk', the services and the meta facades); tests and the demo page
// plug in the in-memory one from testing/. Nothing else in the kit knows where data comes from.
import { createContext, useContext, type ComponentType, type Context } from 'react';
import type {
  DayKey, DeepLink, JoinFailure, MemberId, OnboardingSlots, Platform, PromptOutcome, RaftId, RaftPeek, RewardReceipt,
} from './types';

export type Res<T, E> = { ok: true; value: T } | { ok: false; reason: E };
export const ok = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });
export const no = <E>(reason: E): { ok: false; reason: E } => ({ ok: false, reason });

// ---- identity -------------------------------------------------------------------------------------------

export interface MemberSetup { name: string; color: string; otter: unknown }
export interface RaftMember { id: MemberId; name: string; color: string; otter: unknown }
export interface RaftInfo {
  id: RaftId;
  name: string;
  createdAt: number;
  /** In the order they came aboard. */
  members: RaftMember[];
  /** Me. */
  me: MemberId;
  firstAboard: MemberId;
  /** Set once the first member said "yes, that's my person". */
  confirmedMemberId?: MemberId;
  /** The Raft was started through this kit, so "Is this your person?" applies. */
  launched: boolean;
}

export interface CodeTicket { code: string; expiresAt: number }

/** What a code looks like: how many symbols and which ones. See codes.ts. */
export interface CodeShape { length: number; alphabet: string; hint: string }

export interface IdentityPort {
  /** Live. `undefined` while the session is being read, `null` when there is no session. */
  useRaft(): RaftInfo | null | undefined;
  raft(): RaftInfo | null;
  /** The server no longer knows this member, who had been let aboard but not confirmed. */
  useRemoved(): boolean;
  clearRemoved(): void;
  createRaft(i: { raftName: string; me: MemberSetup }): Promise<Res<void, 'offline' | 'invalid'>>;
  /** The live code of a Raft that still has room, or null when there is none (or it has expired). */
  currentCode(): Promise<Res<CodeTicket | null, 'offline'>>;
  useCode(): CodeTicket | null;
  /** Revokes any previous code. */
  mintCode(): Promise<Res<CodeTicket, 'offline' | 'full'>>;
  /** ok with `null`: the server has no way to look before joining. */
  peekCode(code: string): Promise<Res<RaftPeek | null, JoinFailure>>;
  joinByCode(i: { code: string; me: MemberSetup; attemptId: string }): Promise<Res<void, JoinFailure>>;
  /** Server ms until which `slow-down` holds, when known. */
  retryAt(): number | undefined;
  confirmPartner(memberId: MemberId): Promise<Res<void, 'gone' | 'offline'>>;
  /**
   * 'member': only that member leaves. 'restart': the server cannot remove one member, so declining dissolves
   * this Raft and starts a fresh one with the same name.
   */
  removal: 'member' | 'restart';
  removeUnconfirmedMember(memberId: MemberId): Promise<Res<void, 'already-confirmed' | 'gone' | 'offline'>>;
  /** A short-lived code that signs one more phone in as me. */
  linkPhone(): Promise<Res<CodeTicket, 'offline'>>;
  leaveSoloRaft(): Promise<Res<void, 'not-solo' | 'offline'>>;
  updateMe(patch: Partial<MemberSetup>): Promise<Res<void, 'offline'>>;
  codeShape: CodeShape;
}

// ---- documents ------------------------------------------------------------------------------------------

/** `locked`: my person's sealed document. It exists, its content (`data`) is null until I have written mine. */
export interface StoredDoc<T> { id: string; data: T; private: boolean; createdBy: MemberId; locked?: boolean }
export interface DocPort {
  use<T>(coll: string): { docs: StoredDoc<T>[]; loading: boolean };
  load(coll: string): Promise<void>;
  get<T>(coll: string, id: string): StoredDoc<T> | undefined;
  /** Optimistic; works offline. `sealed` counts on create: hidden until both have written one with that key. */
  set<T extends object>(coll: string, id: string, data: T, opts?: { private?: boolean; sealed?: string }): Promise<void>;
  /** Optimistic JSON merge patch (null removes a key); works offline; creates the document when missing. */
  merge(coll: string, id: string, patch: object, opts?: { private?: boolean }): Promise<void>;
  del(coll: string, id: string): Promise<void>;
  /** Read, change, compare-and-set, retried on conflict. `undefined` from fn leaves it alone. Needs the server. */
  update<T extends object>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<void>;
  /**
   * Replaces a shared document with a private one under another id, in one step. False when it is gone, or when
   * `allowed` says no to what it holds at that moment. Needs the server.
   */
  makePrivate<T extends object>(coll: string, id: string, as: { id: string; data: T }, allowed: (cur: T) => boolean): Promise<boolean>;
}

// ---- rewards, notices, feed, days -----------------------------------------------------------------------

export type OnboardingGrantKey =
  | 'milestone.paired' | 'milestone.otter-made' | 'milestone.first-touch' | 'milestone.raft-built' | 'ritual.question';
export interface MoneyPort {
  grant(key: OnboardingGrantKey, sourceId: string): Promise<RewardReceipt>;
  pairHalf(key: 'pair.crate' | 'pair.question', pairId: string): Promise<RewardReceipt>;
  /** Shells every new member starts with (paid by the economy engine itself). 0 when unknown. */
  starterShells(): number;
}

export interface NoticeSpec {
  kind: 'pair.joined' | 'question.reveal' | 'question.left' | 'gift.arrived';
  cls: 'partner' | 'turn';
  title: string;
  body?: string;
  link: DeepLink;
  tag: string;
  actionable?: boolean;
  sealed?: boolean;
}
export interface FeedSpec {
  kind: string;
  line: string;
  lineMany?: string;
  icon: string;
  link?: DeepLink;
  weight: 1 | 2 | 3;
  dedupeKey?: string;
  sourceId: string;
}
export interface NewsPort {
  /** To the other member. Quietly does nothing when nobody else is aboard. */
  send(n: NoticeSpec): Promise<void>;
  resolve(tag: string): Promise<void>;
  post(p: FeedSpec): Promise<void>;
  bump(stat: 'crates-both' | 'raft-built', by?: number): void;
}

export interface DaysPort {
  useToday(): DayKey;
  today(): DayKey;
  dayOf(ms: number): DayKey;
  /** a − b in days. */
  diff(a: DayKey, b: DayKey): number;
  add(day: DayKey, n: number): DayKey;
  stampRitual(): Promise<void>;
}

// ---- hooks and parts of neighbours ------------------------------------------------------------------------

export interface PawView { mine: boolean; theirs: boolean; complete: boolean; everMine: boolean }
export interface RaftKeyView {
  /** false: this build has no Raft keys. */
  available: boolean;
  mine: boolean;
  theirs: boolean;
  /** Words, while this phone has them. */
  words: string[] | null;
  /** Makes (or replaces) the key; null when there is no connection. */
  make(): Promise<string[] | null>;
}
/** 'loading' until it is known whether nudges exist in this build. */
export type PushView = 'loading' | null | NonNullable<OnboardingSlots['push']>;

export interface HooksPort {
  usePaw(): PawView;
  useBondLevel(): number;
  useAshore(): boolean;
  usePearlShelf(): { open: boolean; level: number; opensOn?: number };
  /** Ids of the features this build has. */
  useFeatureIds(): ReadonlySet<string>;
  useRaftKey(): RaftKeyView;
  useOnline(): boolean;
  usePush(): PushView;
  /** Times I sent a home touch (a chirp, a wave). */
  useTouchesSent(): number;
}
export interface PartsPort {
  PawPad: ComponentType<{ size?: number }>;
  TideGoal: ComponentType;
  Chips: ComponentType<{ receipt: RewardReceipt | null }>;
  /** A button that wants to be held (or tapped twice), for things that cannot be undone. */
  Hold: ComponentType<{ label: string; onConfirm(): void }>;
}

// ---- the device -------------------------------------------------------------------------------------------

export interface DevicePort {
  origin(): string;
  platform(): Platform;
  standalone(): boolean;
  /** The person chose to carry on in the browser on this device. */
  installSkipped(): boolean;
  setInstallSkipped(value: boolean): void;
  /** The browser's own install prompt (Android). */
  useInstall(): { canPrompt: boolean; installedNow: boolean; prompt(): Promise<PromptOutcome> };
  /** 'unavailable': no share sheet on this device. */
  share(d: { title: string; text: string; url: string }): Promise<'shared' | 'dismissed' | 'unavailable'>;
  copy(text: string): Promise<boolean>;
  paste(): Promise<string | null>;
  persistStorage(): void;
  /** Server-synchronised ms. */
  now(): number;
  newId(): string;
}

export interface PrefsPort {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
  subscribe(key: string, fn: () => void): () => void;
}

export interface NavPort {
  /** Path without query, and the query string. */
  useLocation(): { path: string; search: string };
  go(path: string, opts?: { replace?: boolean }): void;
  back(): void;
}

export interface Env {
  identity: IdentityPort;
  docs: DocPort;
  money: MoneyPort;
  news: NewsPort;
  days: DaysPort;
  hooks: HooksPort;
  parts: PartsPort;
  device: DevicePort;
  prefs: PrefsPort;
  nav: NavPort;
}

// ---- which environment ------------------------------------------------------------------------------------

let installed: Env | null = null;
/** Called once by live/install.ts; the demo and tests use <EnvProvider> instead. */
export function installEnv(env: Env): void {
  installed = env;
}
const EnvContext: Context<Env | null> = createContext<Env | null>(null);
export const EnvProvider = EnvContext.Provider;

export function useEnv(): Env {
  const env = useContext(EnvContext) ?? installed;
  if (!env) throw new Error("meta-onboarding: import it through '@/kits/meta-onboarding' (or wrap it in EnvProvider)");
  return env;
}
