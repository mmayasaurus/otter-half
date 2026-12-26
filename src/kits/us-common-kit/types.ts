// Every exported type of Together Common. Features import these from '@/kits/us-common-kit'.
import type { Member } from '@/core/sdk';

export type MemberId = string; // Member.id from @/core/sdk
export type LocalDay = string; // 'YYYY-MM-DD', same format as day.today()
export type BlobId = string;

/** What `useUs()` hands back. */
export interface UsContext {
  me: Member;
  partner: Member | null;
  profile: TogetherProfile;
  today: LocalDay;
}

// ── Who ──────────────────────────────────────────────────────────────────────────────────────────────────
export type Who = MemberId | 'both';

// ── Together profile ─────────────────────────────────────────────────────────────────────────────────────
export interface PlaceInfo {
  /** typed by hand, ≤ 40 chars: "Lisbon", "Mum's place" */
  label?: string;
  /** IANA zone, seeded from the device, never from GPS */
  tz: string;
  /** default false: ask before changing tz */
  followDevice?: boolean;
  /** 'HH:mm' local; mirror of the platform quiet hours */
  quiet?: { from: string; to: string };
}
export interface TogetherProfile {
  togetherSince?: LocalDay;
  /** when togetherSince was last changed (epoch ms); written by the kit */
  sinceSetAt?: number;
  /** "we're apart right now"; either partner can flip it */
  apartMode: boolean;
  places: Record<MemberId, PlaceInfo>;
  /** 0 Sunday, 1 Monday */
  weekStartsOn: 0 | 1;
  /** weekly day for the jar and Raft Check (0 Sunday) */
  jarDay: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** ISO 4217 code, display only */
  currency: string;
}
export type ProfilePatch = {
  [K in keyof Omit<TogetherProfile, 'sinceSetAt'>]?: K extends 'places' ? Record<MemberId, Partial<PlaceInfo>> : TogetherProfile[K] | null;
};

/** Raft-wide cumulative numbers ("Our numbers"). Only ever go up. Never per person. */
export type UsNumber =
  | 'questionsTogether' | 'ripplesSent' | 'winsShared' | 'squeezes' | 'bottlesSent'
  | 'bottlesOpened' | 'thanksGiven' | 'jarsTipped' | 'datesDone' | 'firsts' | 'picksDecided' | 'runsLanded'
  | 'itemsTicked' | 'routinesDone' | 'eventsPlanned' | 'memoriesKept' | 'doodles' | 'deckNights'
  | 'dreamsDone' | 'giftsGiven' | 'shelfFinished' | 'raftChecks' | 'messagesSent' | 'placesPinned'
  | 'dateNightsKept' | 'todosDone' | 'tripsPacked' | 'greatMinds'; // asked for by us-calendar and us-lists

// ── Refs and handoffs ────────────────────────────────────────────────────────────────────────────────────
export type UsModuleId =
  | 'us-chat' | 'us-ripples' | 'us-tide-question' | 'us-lists' | 'us-calendar'
  | 'us-bottles' | 'us-memories' | 'us-jar' | 'us-board' | 'us-almanac' | 'us-decks' | 'us-dates'
  | 'us-picks' | 'us-wishes' | 'us-raft-check' | 'us-shelf' | 'us-chores' | 'us-tab' | 'us-common-kit'
  | (string & {}); // any feature id may be pointed at (a game win, a Cove item)

export interface UsRef {
  module: UsModuleId;
  kind: string;
  id: string;
  title: string;
  emoji?: string;
}

export type Handoff =
  | { to: 'us-calendar'; action: 'new-event'; draft: { title: string; day?: LocalDay; minutes?: number; kind?: string; from?: UsRef } }
  | { to: 'us-lists'; action: 'add-items'; draft: { listKind?: 'groceries' | 'todo' | 'packing'; items: string[]; from?: UsRef } }
  | { to: 'us-memories'; action: 'new-memory'; draft: { title: string; day: LocalDay; photos?: BlobId[]; from?: UsRef } }
  | { to: 'us-picks'; action: 'new-pick'; draft: { question: string; options: string[]; from?: UsRef } }
  | { to: 'us-chat'; action: 'compose'; draft: { text?: string; share?: UsRef } }
  | { to: 'us-bottles'; action: 'new-note'; draft: { text?: string; label?: string; from?: UsRef } }
  | { to: 'us-jar'; action: 'new-thanks'; draft: { to: MemberId; about?: UsRef; current?: CareCurrent } };
export type HandoffAction = Handoff['action'];
export type HandoffDraft<A extends HandoffAction> = Extract<Handoff, { action: A }>['draft'];

// ── Key dates and milestones ─────────────────────────────────────────────────────────────────────────────
export type KeyDateKind = 'anniversary' | 'birthday' | 'countdown' | 'visit' | 'custom';
export interface KeyDate {
  id: string;
  kind: KeyDateKind;
  /** ≤ 60 chars */
  title: string;
  day: LocalDay;
  yearly: boolean;
  /** yearly date whose year is unknown or unwanted */
  noYear?: boolean;
  who: Who;
  emoji?: string;
  from?: UsRef;
  createdBy: MemberId;
  deletedAt?: number;
  /** synthesized from the profile, not a stored doc */
  fixed?: 'together-since';
}
export type KeyDateInput = Omit<KeyDate, 'id' | 'createdBy' | 'fixed'> & { id?: string };
export interface Occurrence {
  day: LocalDay;
  inDays: number;
  turning?: number;
}
export interface Milestone {
  id: string;
  day: LocalDay;
  label: string;
  kind: 'days' | 'months' | 'years' | 'fun';
}

// ── Keepsakes ────────────────────────────────────────────────────────────────────────────────────────────
export type KeepsakeKind =
  | 'memory' | 'date' | 'first' | 'laugh' | 'win' | 'letter' | 'answer'
  | 'doodle' | 'milestone' | 'gift' | 'capsule' | 'dream' | 'trip';
export interface Keepsake {
  id: string;
  day: LocalDay;
  at: number;
  kind: KeepsakeKind;
  title: string;
  body?: string;
  photos?: BlobId[];
  by: Who;
  source: UsRef;
  /** one line each */
  sides?: Partial<Record<MemberId, string>>;
  hidden?: boolean;
  deletedAt?: number;
  /** true while my change to it is on its way (set by useKeepsakes; never stored) */
  pending?: boolean;
}
export type KeepInput = Omit<Keepsake, 'id' | 'at' | 'pending'> & {
  /** required for kind 'answer' (Splash, Wade, Swim, Dive) */
  depth?: 1 | 2 | 3 | 4;
  /** caller's own flag: "this is not scrapbook material" */
  heavy?: boolean;
};
export type KeepResult = { ok: true; id: string } | { ok: false; reason: 'heavy' | 'invalid' };
export interface KeepsakeQuery {
  kinds?: KeepsakeKind[];
  from?: LocalDay;
  to?: LocalDay;
  limit?: number;
  includeHidden?: boolean;
}

// ── Threads and reactions ────────────────────────────────────────────────────────────────────────────────
export interface Comment {
  id: string;
  key: string;
  by: MemberId;
  at: number;
  text?: string;
  sticker?: string;
  editedAt?: number;
  pending: boolean;
}

// ── Thanks and care currents ─────────────────────────────────────────────────────────────────────────────
export type CareCurrent =
  | 'noticed' | 'told' | 'held' | 'carried' | 'chosen'
  | 'surprised' | 'cheered' | 'played-with' | 'steadied' | 'given-room';
export interface Thanks {
  id: string;
  from: MemberId;
  to: MemberId;
  at: number;
  kind: 'note' | 'stamp';
  text?: string;
  parts?: { did?: string; says?: string; meant?: string };
  current?: CareCurrent;
  about?: UsRef;
  holdForJarDay?: boolean;
  /** set by the kit when held */
  openDay?: LocalDay;
  openedAt?: number;
}
/** sealed: body withheld from the reader */
export type ThanksView = Thanks & { sealed: boolean };
export type ThanksInput = Omit<Thanks, 'id' | 'from' | 'at' | 'openDay' | 'openedAt'>;
export interface ThanksQuery {
  to?: MemberId;
  from?: MemberId;
  since?: number;
  kind?: Thanks['kind'];
  about?: UsRef;
}

// ── Sky ──────────────────────────────────────────────────────────────────────────────────────────────────
export type SkyKind = 'sunny' | 'breezy' | 'cloudy' | 'foggy' | 'drizzly' | 'stormy' | 'starry' | 'glowing';
export type HelpTag = 'company' | 'space' | 'distraction' | 'listening-ear' | 'snack' | 'hug' | 'cheering';
export interface Sky {
  by: MemberId;
  kind: SkyKind;
  help?: HelpTag;
  /** ≤ 60 chars */
  note?: string;
  /** "Open Water": proud solo time */
  away?: { label: string; backAt?: number };
  setAt: number;
  expiresAt: number;
}
export type SkyInput = Omit<Sky, 'by' | 'setAt' | 'expiresAt'>;

// ── Waves ────────────────────────────────────────────────────────────────────────────────────────────────
export type WavePreset = 'wave' | 'splash' | 'paw-tap' | 'left-you-something';
export type WaveResult = 'sent' | 'held-for-quiet-hours' | 'cap-reached' | 'too-soon' | 'no-partner';
export interface IncomingWave {
  id: string;
  preset: WavePreset;
  about?: UsRef;
  at: number;
  quiet: boolean;
}

// ── Moments ──────────────────────────────────────────────────────────────────────────────────────────────
export type UsMomentKind =
  | 'question.answered' | 'question.pair' | 'question.together' | 'question.written'
  | 'ripple.sent' | 'ripple.answered' | 'win.shared' | 'win.cheered' | 'squeeze.together' | 'squeeze.milestone'
  | 'bottle.sent' | 'bottle.opened' | 'capsule.sealed' | 'capsule.opened'
  | 'jar.note' | 'thanks.stamp' | 'jar.opened-together' | 'jar.opened-solo' | 'jar.pane'
  | 'date.matched' | 'date.done' | 'first.logged' | 'pick.decided'
  | 'list.item-ticked' | 'list.ticked' | 'list.run-landed' | 'list.todo-done' | 'list.packed'
  | 'list.twin-add'
  | 'routine.done.light' | 'routine.done.medium' | 'routine.done.heavy'
  | 'event.added' | 'event.surprise-revealed'
  | 'calendar.planned' | 'calendar.date-kept' | 'calendar.surprise-revealed'
  | 'memory.added' | 'memory.both-sides' | 'laugh.banked'
  | 'board.pinned' | 'doodle.pinned' | 'board.drew-together'
  | 'deck.session' | 'deck.session-together'
  | 'wish.added' | 'dream.done' | 'gift.given'
  | 'shelf.finished' | 'shelf.finished-together'
  | 'raft-check.half' | 'raft-check.together' | 'raft-check.topic'
  | 'tab.treat' | 'tab.slip-redeemed' | 'tab.entry' | 'tab.evened'
  | 'chat.exchange' | 'chat.message' | 'place.pinned'
  | 'milestone.reached' | 'milestone.small'
  | 'thread.comment' | 'reaction.set' | 'sky.set' | 'wave.sent'
  | (string & {});

export interface MomentOpts {
  /** idempotency key for once-per-Raft effects, e.g. a LocalDay, a week key, an object id. Once-only kinds fall
   *  back to refKey(about) */
  key?: string;
  /** link target for the feed line; supplies {title} */
  about?: UsRef;
  /** overrides {title} in the feed template (≤ 40 chars, never private content) */
  text?: string;
  /** NO REWARD and no feed line; counters still count. For heavy or backdated content only: never pass it just
   *  because a kind has no feed line, that cancels the payment */
  quiet?: boolean;
  /** pay and count as usual but post no feed line, for something only one of you can see (kit extension) */
  noFeed?: boolean;
  /** counter amount for bulk actions (default 1) */
  n?: number;
}

export interface MomentDef {
  /** owner shown in the wallet history and feed */
  feature: UsModuleId;
  /** short human words for the reward toast and the wallet row, at most 40 characters; '' for kinds that never pay */
  reason: string;
  /** paid to the wallet for the phone that calls it */
  actor?: { shells?: number; xp?: number };
  /** actor part pays at most this many times per person per local day */
  perDay?: number;
  /** paid once per Raft per key; requires opts.key */
  raft?: { pearls?: number; xp?: number };
  /** predicate template; '{title}' is opts.text ?? opts.about.title */
  feed?: string;
  /** "quiet line": at most one per person per day for this kind */
  feedOncePerDay?: boolean;
  /** shared daily feed key for kinds that post "the same line, same daily key" (kit extension, optional) */
  feedGroup?: string;
  /** feed icon (one emoji; kit extension, optional) */
  icon?: string;
  /** the feed line to use when a '{title}' template has no title (kit extension, optional) */
  feedBare?: string;
  /** "each" kinds: the actor part is paid once per key, so it is skipped without one (kit extension, optional) */
  needsKey?: boolean;
  /** count under another kind's mark, so two kinds with one key count once (kit extension, optional) */
  markAs?: string;
  /** Raft counter to raise */
  number?: UsNumber;
  /** documented no-op: reward silence by design */
  silent?: boolean;
}

// ── Two Skies ────────────────────────────────────────────────────────────────────────────────────────────
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';
export interface ZoneClock {
  day: LocalDay;
  hour: number;
  minute: number;
  weekday: number;
}
export interface TimeForBoth {
  mine: string;
  theirs: string;
  sameDay: boolean;
  theirDayOffset: -1 | 0 | 1;
  /** false while the partner's zone is not stored yet (or there is no partner): `theirs` is then my own time, so do not show it as theirs */
  theirsKnown: boolean;
}
