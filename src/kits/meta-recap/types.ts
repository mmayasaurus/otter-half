// Tide Report — every public type of the kit (spec 3.1) and the shapes of its documents (spec 5).
import type { ReactElement } from 'react';

// ---- shared vocabulary (structural twins of the core types; no runtime import) ---------------------------------
export type MemberId = string;
/** An absolute in-app path, e.g. '/report' or '/f/us-lists'. */
export type DeepLink = string;
/** One emoji (PLATFORM.md section 5). */
export type IconSpec = string;
/** 'YYYY-MM-DD' with a 04:00 rollover. */
export type DayKey = string;
export type DayMark = 'both' | 'one' | 'none' | 'ashore';
export type ReactionId = 'heart' | 'laugh' | 'wow' | 'proud' | 'hug';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

/** What the Logbook stores (a structural subset of KeepsakeCard in `@/core/keepsakes`). */
export interface KeepsakeCard {
  kind: string;
  /** Stable key within the kind; the Logbook keeps one card per (kind, id). */
  id?: string;
  title: string;
  day: DayKey;
  lines: string[];
  art: IconSpec;
  link?: DeepLink;
  moduleId?: string;
  by?: MemberId | 'raft';
  data?: unknown;
}

/** A card on the home screen (the shape `configureHome({ systemCards })` of meta-home takes). */
export interface HomeCard {
  id: string;
  /** Higher sits nearer the top. */
  priority: number;
  dismissible?: boolean;
  render(): ReactElement;
}

/** A settings block in the shape `registerSettingsSection` of `@/core/consent` takes. */
export interface SettingsSection {
  id: string;
  title: string;
  icon: IconSpec;
  order: number;
  render(): ReactElement;
}

// ---- cards ------------------------------------------------------------------------------------------------------
export type CardSlot = 'moment' | 'number' | 'suggestion' | 'waiting' | 'new';
/** SVG scenes drawn by this kit. */
export type SceneId = 'ripple' | 'calm' | 'tally' | 'compass' | 'crate' | 'lantern' | 'calendar' | 'bottle' | 'sprout';

export interface ReportCard {
  /** 1..40 characters. */
  title: string;
  /** 1..110 characters. May contain the token '{actors}' (see fillCard). */
  line: string;
  /** Emoji used in lists and on the keepsake. */
  art: IconSpec;
  link?: DeepLink;
  slot: CardSlot;
  scene: SceneId;
  /** String-bank key the line came from, e.g. 'number.together-days.past'. */
  key: string;
  /** What the card is about: feed item id, number source id, suggestion ref. */
  ref?: string;
  /** Fills '{actors}'; empty or absent means "We". */
  actorIds?: MemberId[];
  /** Number card only: the figure, drawn large. */
  big?: number;
}

export interface TideReport {
  /** 'YYYY-Www', the document id. Never shown. */
  week: string;
  moment: ReportCard;
  number: ReportCard;
  suggestion: ReportCard;
  reportDay: DayKey;
  /** The window: the 7 Raft days from..to, where to = reportDay - 1. */
  from: DayKey;
  to: DayKey;
  /** 'quiet': the week had no eligible feed moment. */
  kind: 'full' | 'quiet';
  /** 7, aligned with the window. */
  marks: DayMark[];
  /** Every number source at compose time. */
  snapshot: Record<string, number>;
  /** Module ids seen in the window, sorted, at most 40. */
  modules: string[];
}

// ---- inputs to the pure composers -------------------------------------------------------------------------------
/** A FeedItem normalised by sources.ts. */
export interface RecapFeedItem {
  id: string;
  at: number;
  kind: string;
  moduleId: string;
  line: string;
  lineMany?: string;
  count: number;
  weight: 1 | 2 | 3;
  /** Sorted; empty when `raft`. */
  actorIds: MemberId[];
  raft: boolean;
  reactions: Record<MemberId, ReactionId>;
  icon?: IconSpec;
  link?: DeepLink;
  /** Posted through a share gate: one partner's personal topic. Never a moment. */
  gated: boolean;
}

export type SuggestionClass = 'crate' | 'day' | 'season-step' | 'feature' | 'date-idea' | 'evergreen';
export interface SuggestionCandidate {
  cls: SuggestionClass;
  /** Stable: 'crate:3', 'day:yours.k3f:2027-02-14', 'feature:word-dive'. */
  ref: string;
  /** title, weekday, label, path, minutes ... used by the line template. */
  vars: Record<string, string | number>;
  link: DeepLink;
  art?: IconSpec;
}

/** Derived from earlier report documents, newest first. */
export interface ReportHistory {
  /** Number source ids, last 3 ready reports. */
  numbers: string[];
  /** Last 4 ready reports. */
  suggestions: { cls: SuggestionClass; ref: string }[];
  /** Feed item ids, last 4 ready reports. */
  moments: string[];
}

export interface RecapLinks {
  wake: DeepLink;
  logbook: DeepLink;
  home: DeepLink;
  play: DeepLink;
  together: DeepLink;
  almanac: DeepLink;
}

export interface ReportInput {
  raftId: string;
  week: string;
  reportDay: DayKey;
  /** Exactly 7, ascending. */
  days: DayKey[];
  /** 1 or 2. */
  members: MemberId[];
  /** Items of the window only. */
  feed: readonly RecapFeedItem[];
  /** 7. */
  marks: readonly DayMark[];
  /** Current totals by number source id. */
  numbers: Readonly<Record<string, number>>;
  /** Snapshot of the previous ready report. */
  prevNumbers: Readonly<Record<string, number>> | null;
  history: ReportHistory;
  /** Offered by other kits; 'evergreen' is added by the composer. */
  suggestions: readonly SuggestionCandidate[];
  /** Features without a trace of use so far; the composer drops the ones used in this window. */
  features: readonly RecapFeature[];
  /** Spicy-tier and hidden module ids. */
  hiddenModules: readonly string[];
  /** Art tint only; never changes a word. */
  season: SeasonId | null;
  links?: Partial<RecapLinks>;
}

export interface FirstSeasonInput {
  raftId: string;
  day: DayKey;
  members: MemberId[];
  /** Filled into the lines at save time. */
  names: Readonly<Record<MemberId, string>>;
  togetherDays: number;
  bondLevel: number;
  /** Weight-3 items since the start, plus everything of the last 90 days. */
  feed: readonly RecapFeedItem[];
  /** Server ms: items at or after this count for "most played". Default: all of them. */
  gamesSince?: number;
  /** Play and adventure module id -> title. */
  games: Readonly<Record<string, string>>;
  hiddenModules: readonly string[];
}

export interface RaftDayInput {
  raftId: string;
  /** 'YYYY-MM' */
  month: string;
  day: DayKey;
  /** Months since pairing, >= 1. Like `day`, from the Almanac's useRaftDay(). */
  n: number;
  /** The Almanac's question for this Raft Day. */
  question: { id: string; text: string };
  members: MemberId[];
  /** Items since the previous Raft Day (or the pairing). */
  feed: readonly RecapFeedItem[];
  togetherDays: number;
  /** Play and adventure module id -> title. */
  games: Readonly<Record<string, string>>;
  hiddenModules: readonly string[];
  /** Prompt text only, never an answer. */
  favourite: { text: string; link?: DeepLink } | null;
}
export interface RaftDayRow {
  key: string;
  label: string;
  text: string;
  link?: DeepLink;
  actorIds?: MemberId[];
}
export interface RaftDayCardData {
  month: string;
  day: DayKey;
  n: number;
  /** "Raft Day 7" or "One year on the Raft". */
  title: string;
  rows: RaftDayRow[];
  /** Copied from the input, always present. */
  question: { id: string; text: string };
}

export interface FreshItem {
  ref: string;
  /** 'ashore.new.event' | 'ashore.new.feature' | 'ashore.new.bond'. */
  key: string;
  vars: Record<string, string | number>;
  link: DeepLink;
}
export interface AshoreInput {
  memberId: MemberId;
  today: DayKey;
  /** Since max(last open, 14 days back). */
  feed: readonly RecapFeedItem[];
  /** My top waiting notice, already sealed-safe. */
  waiting: { title: string; link: DeepLink } | null;
  unopenedReport: { week: string } | null;
  fresh: readonly FreshItem[];
  /** Fallback for the "new" card. */
  suggestion: SuggestionCandidate | null;
  /** Nobody else aboard yet: the lines that need two are swapped for one-otter ones. Default false. */
  solo?: boolean;
  hiddenModules?: readonly string[];
  links?: Partial<RecapLinks>;
}

// ---- wiring: the kit's registry of outside data -------------------------------------------------------------------
export interface RecapFeature {
  id: string;
  title: string;
  /** Absent when the manifest names no session length. */
  minutes?: [number, number];
  game: boolean;
  /** Nothing to do in it alone: not suggested on a Raft of one. */
  needsPartner?: boolean;
  link: DeepLink;
}
export type FavouriteQuestionFn = (
  fromMs: number, toMs: number, seed: string,
) => Promise<{ text: string; link?: DeepLink } | null>;

export interface RecapWiring {
  /** Hook. Listed, non-spicy features with a two-player model. */
  useFeatures?: () => readonly RecapFeature[];
  /** Hook. Module ids that must never appear in a recap. */
  useHiddenModules?: () => readonly string[];
  /** Hooks. Extra candidates: crates, coming days, season steps, date ideas. */
  suggestionProviders?: readonly (() => readonly SuggestionCandidate[])[];
  /** Hook. Things that are new on the Raft right now, best first. */
  useFresh?: () => readonly FreshItem[];
  /** Hook. Season for the card tint. Default: null (neutral paper). */
  useSeason?: () => SeasonId | null;
  /** A favourite kept question from a window, prompt text only, or null. */
  favouriteQuestion?: FavouriteQuestionFn;
  links?: Partial<RecapLinks>;
}

/** Props every block in the slot 'meta-recap.sources' receives. Blocks render nothing. */
export interface RecapSourceProps {
  /** Replaces that provider's last offer. */
  offerSuggestions(providerId: string, candidates: readonly SuggestionCandidate[]): void;
  offerFresh(providerId: string, items: readonly FreshItem[]): void;
  /** @deprecated Accepted and ignored: the pairing day comes from the Almanac. Contributors built earlier still call it. */
  offerPairedAt(ms: number | null): void;
  offerFavouriteQuestion(fn: FavouriteQuestionFn | undefined): void;
}

// ---- documents (spec 5) -------------------------------------------------------------------------------------------
/** meta-recap.reports/{week} — shared, created once with compare-and-set. */
export interface ReportDoc {
  v: 1;
  week: string;
  reportDay: DayKey;
  from: DayKey;
  to: DayKey;
  status: 'ready' | 'skipped';
  kind?: 'full' | 'quiet';
  marks?: DayMark[];
  /** '{actors}' unfilled. */
  cards?: { moment: ReportCard; number: ReportCard; suggestion: ReportCard };
  snapshot?: Record<string, number>;
  modules?: string[];
  /** Server ms; never rendered. */
  composedAt: number;
  reactions?: Record<MemberId, ReactionId>;
  /** Deliberately no member id. `counted`: claimed with compare-and-set by the one phone that bumped the counter. */
  kept?: { at: number; cardId?: string; counted?: true };
}

/** meta-recap.raftdays/{YYYY-MM} — shared, created once with compare-and-set. */
export interface RaftDayDoc {
  v: 1;
  month: string;
  day: DayKey;
  n: number;
  card: RaftDayCardData;
  questionId: string;
  /** The page in the Logbook has been made. */
  effects?: true;
  cardId?: string;
  reactions?: Record<MemberId, ReactionId>;
  composedAt: number;
}

/** meta-recap.specials/first-season — shared, created once with compare-and-set. */
export interface FirstSeasonDoc {
  v: 1;
  day: DayKey;
  card: KeepsakeCard;
  effects?: true;
  cardId?: string;
  composedAt: number;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** meta-recap.settings/raft — shared; last write wins. */
export interface RecapSettingsDoc {
  v: 1;
  /** 0 = Sunday ... 6 = Saturday. */
  dow: Weekday;
  weekly: boolean;
}

export interface AshoreState {
  day: DayKey;
  cards: [ReportCard, ReportCard, ReportCard];
  closed: boolean;
  gift: 'none' | 'offered' | 'opened';
}

/** meta-recap.me/{memberId} — PRIVATE to that member. */
export interface RecapMeDoc {
  v: 1;
  lastOpenDay?: DayKey;
  lastOpenMs?: number;
  /** 'report:2026-W52', 'raft-day:2026-12', 'first-season'. */
  opened?: Record<string, 1>;
  /** Reward chips already shown to me. */
  chips?: Record<string, 1>;
  /** Home tiles I tucked away. */
  tucked?: Record<string, 1>;
  /** Default true. */
  welcomeBack?: boolean;
  ashore?: AshoreState;
  lastGiftDay?: DayKey;
  /** Bond level at my last first-open of a day. */
  lastBondLevel?: number;
}
