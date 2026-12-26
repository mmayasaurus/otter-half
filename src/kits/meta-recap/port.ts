// The seam between the engine (store.ts) and the outside world. The live phone fills it from the SDK (platform.ts)
// and the facades (sources.ts); tests and the demo page fill it from testing/fake.ts.
import type {
  DayKey, DayMark, DeepLink, FavouriteQuestionFn, FreshItem, IconSpec, KeepsakeCard, MemberId, RecapFeature,
  RecapFeedItem, RecapLinks, SeasonId, SuggestionCandidate,
} from './types';

export interface Who {
  raftId: string;
  /** Server ms the Raft was created. */
  createdAt: number;
  me: MemberId;
  /** 1 or 2, sorted by id: the first one is the anchor whose time zone names the Raft's days. */
  members: { id: MemberId; name: string; joinedAt: number }[];
}
export interface StoredDoc<T> {
  id: string;
  rev: number;
  data: T;
}
export type CreateResult = 'ok' | 'conflict' | 'offline';

/** Documents, identity, the clock and this device. */
export interface Platform {
  /** null while signed out or still starting. */
  who(): Who | null;
  now(): number;
  online(): boolean;
  /** True while the first answer of the server is still on its way. */
  syncing(): boolean;
  /** Cache, then server. Resolves offline with what the cache has. */
  load(coll: string): Promise<void>;
  loaded(coll: string): boolean;
  get<T>(coll: string, id: string): StoredDoc<T> | undefined;
  list<T>(coll: string): StoredDoc<T>[];
  /** Compare-and-set on `rev`; 0 means "must not exist yet". */
  put(coll: string, id: string, data: object, rev: number): Promise<CreateResult>;
  /**
   * Read, `fn`, compare-and-set, retried on conflict. `fn` returns undefined to leave the document alone, and may run
   * several times. 'offline' also means "no answer": ask again later.
   */
  update<T extends object>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<'ok' | 'unchanged' | 'offline'>;
  /** JSON merge patch; visible at once and queued at sea. */
  merge(coll: string, id: string, patch: object, opts?: { private?: boolean }): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
  onChange(cb: () => void): () => void;
  getPref<T>(key: string, fallback: T): T;
  setPref<T>(key: string, value: T): void;
}

/** What a grant handed back; passed to RewardChips as it is. */
export interface Receipt {
  grantId: string;
  shells: number;
  pearls: number;
  bondXp: number;
  duplicate: boolean;
  resting: boolean;
  pending?: boolean;
  quiet?: boolean;
}
export type MilestoneKey = `milestone.${string}`;

/** The other kits, reached through their facades. */
export interface Services {
  localDay(memberId: MemberId | undefined, atMs: number): DayKey;
  feedRange(fromMs: number, toMs: number): Promise<RecapFeedItem[]>;
  marks(from: DayKey, to: DayKey): Promise<{ day: DayKey; mark: DayMark }[]>;
  bumpStat(name: string): void;
  grant(req: { key: MilestoneKey; sourceId: string; quiet?: boolean }): Promise<Receipt>;
  preview(key: MilestoneKey): { shells: number; pearls: number; bondXp: number };
  saveCard(card: KeepsakeCard): Promise<string>;
  /** Back from the pages that were put away. */
  untuckCard(cardId: string): Promise<void>;
  post(p: { kind: string; line: string; weight: 1 | 3; sourceId: string; dedupeKey?: string; link: DeepLink; icon: IconSpec }): Promise<void>;
  notice(n: { kind: string; title: string; link: DeepLink; tag: string; icon: IconSpec }): Promise<void>;
  resolveNotice(tag: string): Promise<void>;
  toast(title: string, link?: DeepLink): void;
}

/** Values that other kits publish as React hooks; RecapHost keeps them current. */
export interface Live {
  /** False while the Tide Chart is still reading its cache. */
  ready: boolean;
  togetherDays: number;
  pawHolds: number;
  bondLevel: number;
  firstSeasonOpen: boolean;
  /** Raft counters by name; a missing one reads 0 and its number is never picked. */
  stats: Readonly<Record<string, number>>;
  /** My top waiting notice; a sealed one carries only its sealed line. */
  waiting: { title: string; link: DeepLink } | null;
  features: readonly RecapFeature[];
  /** Module ids with a play on record, by either of us. */
  tried: readonly string[];
  hiddenModules: readonly string[];
  suggestions: readonly SuggestionCandidate[];
  fresh: readonly FreshItem[];
  season: SeasonId | null;
  /** The latest Raft Day, as the Almanac tells it; null in solo float and before the first one. */
  raftDay: { n: number; date: DayKey; question: { id: string; text: string } } | null;
  /** The Almanac's pairing day. */
  pairedDay: DayKey | null;
  favouriteQuestion?: FavouriteQuestionFn;
  links?: Partial<RecapLinks>;
}

export const EMPTY_LIVE: Live = {
  ready: false, togetherDays: 0, pawHolds: 0, bondLevel: 0, firstSeasonOpen: false, stats: {}, waiting: null, features: [], tried: [],
  hiddenModules: [], suggestions: [], fresh: [], season: null, raftDay: null, pairedDay: null,
};
