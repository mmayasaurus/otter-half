// The seam between the Float and everything it does not own. Components and hosts reach the SDK, the facades and
// the services only through `port()`. `platform.tsx` installs the live one; the demo page and tests install an
// in-memory one. A port is installed once, before the first render, and never swapped while mounted, so its
// `use…` members are ordinary hooks with a stable identity.
import type { ComponentType, ReactNode } from 'react';
import type { Category, Feature } from '@/core/registry';
import type { OtterLook } from '@/core/sdk';
import type { DayKey, DeepLink, Pace, TouchMsg } from './types';

export interface Person {
  id: string;
  name: string;
  color: string;
  otter: OtterLook;
}

export interface PortDoc<T> {
  id: string;
  data: T;
}

export interface PortDb {
  get<T>(coll: string, id: string): T | undefined;
  list<T>(coll: string): PortDoc<T>[];
  load(coll: string): Promise<void>;
  merge(coll: string, id: string, patch: Record<string, unknown>, opts?: { private?: boolean }): Promise<unknown>;
  /** Add one to a counter and merge the other fields, as one change. */
  count(coll: string, id: string, field: string, patch: Record<string, unknown>): Promise<void>;
  del(coll: string, id: string): Promise<void>;
  useDocs<T>(coll: string): { docs: readonly PortDoc<T>[]; loading: boolean };
}

export interface PortNotice {
  id: string;
  tag?: string;
  moduleId: string;
  unread: boolean;
}

export interface TouchNotice {
  kind: string;
  title: string;
  titleMany: string;
  link: DeepLink;
  tag: string;
}

export interface HomePort {
  // identity
  useMe(): Person | null;
  usePartner(): Person | null;
  useRaftName(): string;
  me(): Person | null;
  partner(): Person | null;
  // time and ids
  now(): number;
  newId(): string;
  useDay(): DayKey;
  day(): DayKey;
  /** Whole days from `b` to `a`. */
  dayDiff(a: DayKey, b: DayKey): number;
  addDays(day: DayKey, n: number): DayKey;
  /** A date the way the app writes it in a sentence ("Friday"). */
  softDate(day: DayKey): string;
  // sync
  db: PortDb;
  useConnection(): { online: boolean; pending: number };
  online(): boolean;
  // presence and the touch channel
  usePresence(): { online: boolean; route: string | null };
  partnerOnline(): boolean;
  channel: { send(msg: TouchMsg): void; on(cb: (msg: TouchMsg, from: string) => void): () => void };
  // rhythm
  useTuckedIn(): { tuckedIn: boolean; tuckIn(why: 'set-done' | 'ceiling' | 'manual'): Promise<void> };
  usePace(): [Pace, (p: Pace) => void];
  /** `set`: whole days from today, or null for "I'm back". Mine only. */
  useAshore(memberId?: string): { ashore: boolean; until?: DayKey; set(days: number | null): Promise<void> };
  usePawHold(): { complete: boolean; live: boolean };
  stampRitual(): Promise<void>;
  // economy
  useWallet(): { resting: boolean };
  useBond(): { introduced: boolean };
  grant(key: 'first.try' | 'ritual.note', sourceId: string, quiet: boolean): Promise<{ shells: number }>;
  // Bottle Post and the Wake
  useInbox(): { items: readonly PortNotice[]; waiting: number; unread: number; markRead(id: string): void };
  useQuietTide(): { until: number | null; set(hours: 1 | 4 | 24 | null): Promise<void> };
  quietUntil(): number | null;
  sendTouchNotice(n: TouchNotice): Promise<void>;
  toast(t: { title: string; link?: DeepLink; icon?: string }): void;
  useHasFeed(days: number): boolean;
  postExchange(line: string, day: DayKey): Promise<void>;
  // stats
  /** The three counters of spec 7, mine alone. */
  bump(name: 'sent' | 'live' | 'answered'): void;
  // features
  /** Every feature this couple can see right now (spicy ones only while both opted in). */
  useFeatures(): { features: readonly Feature[]; loading: boolean };
  hasFeature(id: string): boolean;
  /** Ids of the features opened on this phone, newest first. The same array until it changes. */
  useRecentFeatures(): readonly string[];
  // navigation
  go(path: DeepLink, opts?: { replace?: boolean }): void;
  /** A kit in this build owns the screen at this path. */
  hasScreen(path: DeepLink): boolean;
  /** Current search string, without '?'. */
  useSearch(): string;
  // pieces drawn by their owners
  ui: HomePieces;
}

export interface HomePieces {
  BondRing: ComponentType<{ size?: number }>;
  WalletChip: ComponentType<{ currency: 'shells' | 'pearls'; onPress?(): void }>;
  WaitingTray: ComponentType<{ max: number; plainOverflow?: boolean }>;
  WakeFeed: ComponentType<{ days: number; limit: number }>;
  TideChart: ComponentType<{ compact?: boolean }>;
  TogetherDays: ComponentType<{ size?: 'sm' | 'lg' }>;
  PawHoldPad: ComponentType<{ size?: number }>;
  /** Contributions of other kits to a named slot. */
  Blocks: ComponentType<{ slot: string }>;
  /** Hook: ids of the kits that contribute to a slot. */
  useBlockKits(slot: string): readonly string[];
}

export type { Category, Feature, ReactNode };

let current: HomePort | null = null;

/** Install the platform once, before anything of the Float renders. */
export function installPort(next: HomePort): void {
  current = next;
}

export function port(): HomePort {
  if (!current) throw new Error('meta-home: no platform installed (import @/kits/meta-home, or call installPort)');
  return current;
}
