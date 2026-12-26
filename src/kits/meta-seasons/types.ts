// Public types of the Almanac kit (`@/core/almanac`). Document shapes live in ./docs.ts.
import type { ReactElement } from 'react';

/** A member id, as in `Member.id` of the SDK. */
export type MemberId = string;
/** An in-app path, e.g. '/almanac/paths'. */
export type DeepLink = string;
/** One emoji (PLATFORM.md section 5). */
export type IconSpec = string;
/** 'YYYY-MM-DD', member-local, 04:00 rollover. Structural twin of `DayKey` in `@/core/days`. */
export type DayKey = string;
/** The economy keys this kit requests. Assignable to `RewardKey` of `@/core/rewards`. */
export type RewardKey = `milestone.${string}`;

/** Structural twins of the hub's card and the Locker's section types (overview 6.6 and 6.9). */
export interface HomeCard { id: string; priority: number; dismissible?: boolean; render(): ReactElement }
export interface SettingsSection { id: string; title: string; icon: IconSpec; order: number; render(): ReactElement }

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hemisphere = 'north' | 'south';
/** 'cove' = the in-world names Welling, Longlight, Gathering, Stormlight. */
export type SeasonNames = 'nature' | 'cove';

/**
 * 'tide.glimmer-nights', 'moon.new', 'moon.full', 'moon.low-low' (alias), 'raft-day', 'yours.<id>',
 * 'season.winter', 'pack.<packId>.<eventId>'.
 */
export type EventId = string;

export interface YourDay {
  id: string;
  label: string;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
  year?: number;
  kind: 'anniversary' | 'birthday' | 'custom';
  /** Whose day it is; default 'both'. */
  honours?: MemberId | 'both';
}

export type EntryKind = 'season' | 'tide' | 'moon' | 'raft-day' | 'your-day' | 'pack';

/** One dated thing on the calendar. */
export interface AlmanacEntry {
  id: EventId;
  kind: EntryKind;
  title: string;
  icon: IconSpec;
  /** Inclusive; single-day entries have start === end. */
  start: DayKey;
  end: DayKey;
  tags: string[];
  /** One sentence of colour, already chosen for that date. */
  line?: string;
}

export interface AlmanacNow {
  season: SeasonId;
  events: EventId[];
  tags: string[];
  moon: 'new' | 'full' | null;
  raftDay: boolean;
  /** The Your Days that fall today. */
  yourDays: YourDay[];
  /** The local day this snapshot describes. */
  day: DayKey;
  /** Display name under the Raft's naming choice: 'Winter' or 'Stormlight'. */
  seasonName: string;
  /** 'winter-2026': season plus the year its first month falls in. */
  seasonKey: string;
  hemisphere: Hemisphere;
  names: SeasonNames;
  /** 0..1 through the synodic month (0 = new, 0.5 = full), for art. */
  moonAge: number;
  /** Which monthly Raft Day today is (1, 2, 3 ...) or null. */
  raftDayNumber: number | null;
  /** Subset of tags contributed by events; used by seasonalPick. */
  strongTags: string[];
  /** The one entry worth a ribbon today, by precedence. */
  headline: AlmanacEntry | null;
}

export interface AlmanacSettings {
  hemisphere: Hemisphere;
  names: SeasonNames;
  /** False until either partner has answered the season question. */
  confirmed: boolean;
  /** The pairing date; null during solo float. */
  pairedDay: DayKey | null;
}

export interface SeasonalOpts {
  /** 0..1, default 0.5: how much of a short pick soft (season) matches may take. */
  share?: number;
  /** Default false: true keeps the pool's own order inside each group. */
  keepOrder?: boolean;
  /** Default: my local today. */
  day?: DayKey;
}

export interface PathStep {
  /** 1..28 */
  n: number;
  /** Shells are one member's share; both shares land in the shared wallet. */
  reward: { shells?: number; pearls?: number; itemRef?: string };
  /** True on step 24 only. */
  headline?: boolean;
  /** The economy key that pays this step (amounts above are for display). Absent when the step pays only an item. */
  key?: RewardKey;
  /** Present on item steps. */
  name?: string;
  icon?: IconSpec;
  blurb?: string;
}

export interface PathDef {
  id: string;
  season: SeasonId;
  title: string;
  /** Exactly 28 steps. */
  steps: PathStep[];
  blurb: string;
  icon: IconSpec;
  /** 1 at launch. */
  edition: number;
  /** One sentence shown at step 28. */
  finishLine: string;
}

/** finished = 28 steps reached. */
export type PathState = 'unwalked' | 'walking' | 'finished';

export interface PathProgress {
  pathId: string;
  steps: number;
  claimed: number[];
  claimable: number[];
  state: PathState;
}

export type ClaimResult =
  | { ok: true; step: number; reward: PathStep['reward']; by: 'me' }
  /** They opened it a moment earlier. */
  | { ok: true; step: number; reward: PathStep['reward']; by: 'partner' }
  | { ok: false; step: number; reason: 'not-reached' | 'offline' | 'locked' };

export interface SeasonPathView {
  /** Resolved active path. While `open` is false: the current season's path. */
  active: PathDef;
  /** Steps on the active path, 0..28. */
  steps: number;
  /** Reached and unopened steps on the active path, ascending. */
  claimable: number[];
  /** `pathId` defaults to the active path. */
  claim(step: number, pathId?: string): Promise<ClaimResult>;
  /** Every path except the active one, in season order from the current season. */
  shelf: PathDef[];
  switchTo(pathId: string): Promise<void>;
  /** Unlock 'meta.season-path' (Bond 9 or day 18). */
  open: boolean;
  /** The date the day rule opens it, for the locked state; null once open. */
  opensOn: DayKey | null;
  progress: Record<string, PathProgress>;
  /** Steps credited for my local today. */
  stepsToday: 0 | 1 | 2 | 3;
  /** True when the couple picked this path; false when it is the default. */
  explicit: boolean;
  /** Every path has 28 steps. */
  allWalked: boolean;
  claimAll(pathId?: string): Promise<ClaimResult[]>;
}

export interface YourDaysView {
  /** Sorted by next occurrence from today. */
  days: YourDay[];
  canAdd: boolean;
  add(d: Omit<YourDay, 'id'>): Promise<YourDay | { error: 'full' | 'invalid' }>;
  update(id: string, patch: Partial<Omit<YourDay, 'id'>>): Promise<void>;
  remove(id: string): Promise<void>;
  /** years = the count on that date when `year` is set. */
  next(id: string): { date: DayKey; years: number | null };
}

/** Exists only on the preparing phone. */
export interface PrepPrompt {
  yourDay: YourDay;
  date: DayKey;
  idea: string;
  /** My private plan note, '' if none. */
  note: string;
  setNote(text: string): Promise<void>;
  dismiss(): Promise<void>;
  /** Addition: true once I tapped "Got it" (the home card hides; the edit screen still shows the card). */
  dismissed: boolean;
}

export interface RaftDayInfo {
  n: number;
  date: DayKey;
  isToday: boolean;
  /** n is a multiple of 12. */
  isYear: boolean;
  question: { id: string; text: string };
  /** My answer text, null if not written. */
  mine: string | null;
  /** 'sealed' = written, hidden until I answer. */
  theirs: 'none' | 'sealed' | { text: string };
  state: 'open' | 'mine-in' | 'theirs-in' | 'revealed';
  pearlsPaid: boolean;
  /** 1..280 chars; editable until revealed. */
  answer(text: string): Promise<void>;
}

export interface EarnedItem {
  itemRef: string;
  claimId: string;
  via: 'path' | 'tide';
  at: number;
  by: MemberId;
}

export interface AlmanacItem {
  itemRef: string;
  name: string;
  blurb: string;
  icon: IconSpec;
  /** 'season' for path items, 'tide' for small-tide gifts. */
  source: string;
}

/** A small tide: one of the eight weekend themes (4.3). */
export interface TideDef {
  id: string;
  title: string;
  theme: string;
  season: SeasonId;
  /** 0-based month inside the season (0, 1, 2). */
  monthInSeason: 0 | 1 | 2;
  /** Which Saturday of that month (1-4). */
  weekend: 1 | 2 | 3 | 4;
  tags: string[];
  icon: IconSpec;
  gift: { itemRef: string; name: string; blurb: string; icon: IconSpec };
  /** One line per day of the window: Friday, Saturday, Sunday. */
  lines: [string, string, string];
  /** Past tense, for the feed. */
  feedLine: string;
}

export interface PackDef {
  id: string;
  title: string;
  events: {
    id: string;
    title: string;
    icon: IconSpec;
    tags: string[];
    on(year: number, hemisphere: Hemisphere): { start: DayKey; end: DayKey };
  }[];
}

/** One day as the path engine needs it: `DayRecord` of `@/core/days` with `pawHold` called `held`. */
export interface ChartDayIn { day: DayKey; stamps: 0 | 1 | 2; held: boolean }

/** A notice as `@/core/notify` takes it (structural twin of NoticeInput). */
export interface NoticeInput {
  to: MemberId | 'partner' | 'both';
  cls: 'partner' | 'turn' | 'app';
  kind: string;
  moduleId: string;
  title: string;
  body?: string;
  link: DeepLink;
  tag?: string;
  actionable?: boolean;
  sealed?: boolean;
}

/** A feed post as `@/core/feed` takes it (structural twin of FeedPost). */
export interface FeedPost {
  kind: string;
  moduleId: string;
  line: string;
  actors: MemberId[] | 'raft';
  icon?: IconSpec;
  link?: DeepLink;
  weight?: 1 | 2 | 3;
  dedupeKey?: string;
}

/** A finished path, kept as a card (structural twin of the input of `saveCard` in `@/core/keepsakes`). */
export interface PathKeepsake { kind: 'season-path'; id: string; title: string; line: string; data: Record<string, unknown> }

/** Every outside call goes through this object (11.2). */
export interface AlmanacPorts {
  now(): number;
  localDay(memberId?: MemberId, atMs?: number): DayKey;
  chart(): ChartDayIn[];
  /** `opensOn`: when the day rule opens it, epoch ms; absent once open or when unknown. */
  unlock(): { open: boolean; openedAt?: number; opensOn?: number; rule: { level: number; day: number } };
  grant(req: { key: RewardKey; sourceId: string; memberId?: MemberId }): Promise<unknown>;
  preview(key: RewardKey): { shells: number; pearls: number; bondXp: number };
  notify?(n: NoticeInput): Promise<unknown>;
  /** True while class `app` news of this kind rests for both of us, because one of us is ashore. */
  hold?(kind: string): boolean;
  /** Clears the notice with this tag: mine, or both of ours when what it announced is shared. */
  resolve?(tag: string, whose?: 'me' | 'both'): Promise<void>;
  post?(p: FeedPost): Promise<void>;
  bump?(stat: string, by?: number): void;
  holidaysActive?(): boolean;
  saveCard?(card: PathKeepsake): Promise<unknown>;
}
