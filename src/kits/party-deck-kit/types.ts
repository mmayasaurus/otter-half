// Every exported type of the Deck Kit. Frozen: dependents compile against these names and shapes.

/** Platform member id. */
export type MemberId = string;
/** Epoch milliseconds from the platform's now(). */
export type ServerTime = number;
/** A feature id string, e.g. 'party-rather'. */
export type ModuleId = string;

// ---- tags and cards ---------------------------------------------------------------------------------------

/** Splash · Wade · Swim · Dive */
export type Depth = 1 | 2 | 3 | 4;
/** Sweet · Flirty (default cap) · Warm · Hot */
export type Heat = 0 | 1 | 2 | 3;
export type Mood = 'playful' | 'silly' | 'cozy' | 'nostalgic' | 'dreamy' | 'romantic'
                 | 'reflective' | 'grateful' | 'competitive' | 'adventurous';
export type Setting = 'anywhere' | 'together' | 'apart';
export type Topic = 'family' | 'loss' | 'money' | 'body' | 'kids' | 'faith' | 'exes' | 'health'
                  | 'alcohol' | 'work' | 'conflict' | 'intimacy';
export type Need = 'shared-history' | 'cohabiting' | 'voice' | 'drawing' | 'movement' | 'camera'
                 | 'props' | 'both-online';
/** The kinds of card a partner can privately leave out. */
export type AvoidableNeed = 'movement' | 'voice' | 'camera' | 'drawing';

export interface CardTags {
  depth: Depth;
  heat: Heat;
  /** One primary category from the deck's own list. */
  category?: string;
  /** One or two moods. */
  mood?: Mood[];
  /** Default 'anywhere'. */
  setting?: Setting;
  /** Expected talk time; 3 when absent. */
  minutes?: 1 | 3 | 10;
  /** Drives fences. */
  topics?: Topic[];
  /** The card is hidden when a need is unmet. */
  needs?: Need[];
}

/** P is the game's own payload. Plain prompts use { text }. */
export type Card<P = { text: string }> =
  { id: string; rev?: number; retired?: boolean; followUps?: string[] } & CardTags & P;

// ---- packs and decks ----------------------------------------------------------------------------------------

export interface PackDef<P> {
  id: string; title: string; blurb: string;
  kind: 'core' | 'theme' | 'season' | 'bond' | 'warm' | 'hot';
  /** core/theme/season/bond: 0 or 1 · warm: 2 · hot: 3 */
  maxHeat: Heat;
  /** Starts switched off (theme and season packs). */
  optIn?: boolean;
  unlock?: { bondLevel?: number; raftAgeDays?: number };
  /** Authored size, shown before the pack is loaded. */
  count: number;
  /** Dynamic import of bundled data. */
  load: () => Promise<Card<P>[]>;
}

export interface DeckDef<P> {
  /** '<module-id>.<deck>', e.g. 'party-rather.dilemmas'; at most 40 characters. */
  id: string;
  title: string;
  packs: PackDef<P>[];
  custom?: { maxLen?: number; rate?: number; fromCustom: (c: CustomCard) => Card<P> };
  spacing?: { noRepeatCategory?: boolean; noConsecutiveDive?: boolean; wildcardEvery?: [number, number] };
  /** Seen-set buckets; default ceil(sum of pack counts / 250), at least 1. */
  buckets?: number;
  /** Default true; false = tides roll over silently (shared packs, tiny decks). */
  ceremony?: boolean;
}

export interface Deck<P> { readonly def: DeckDef<P> }

// ---- dealing --------------------------------------------------------------------------------------------------

export interface DealFilter {
  /** Inclusive. */
  depth?: [Depth, Depth];
  /** Hard filter: the card must carry one of these. */
  moods?: Mood[];
  minutesMax?: 1 | 3 | 10;
  categories?: string[];
  packs?: string[];
  /** `custom: 'partner'`: of the bottles, only those the other member wrote. */
  include?: { custom?: boolean | 'partner'; ours?: boolean; wildcards?: boolean; saved?: boolean };
  /** What this round can offer: 'both-online', 'voice', 'drawing', 'camera'. */
  have?: Need[];
}

export type Wildcard = { text: string; act: 'say' | 'do' | 'draw' | 'timer'; seconds?: number };

export type Dealt<P> =
  | { id: string; source: 'pack' | 'custom' | 'ours' | 'saved' | 'reask'; card: Card<P>;
      /** Custom cards only; show the name only after the round's reveal. */
      authorId?: MemberId;
      /** True when this card was already seen in this tide. */
      again?: boolean }
  | { id: string; source: 'wildcard'; card: Card<Wildcard> }
  /** Only from resolve(): never render; a free skip for both partners. */
  | { id: string; source: 'resting'; stale?: boolean };

export interface DeckHandle<P> {
  status: 'loading' | 'ready' | 'error';
  /** Re-run loading after 'error'. */
  retry(): void;
  /** Display approximations, fence-blind. */
  total: number; seen: number;
  /** 0..1 through the current tide. */
  progress: number;
  /** 1 = first tide. */
  cycle: number;
  /** Next n cards: applies Tonight, fences, heat cap, needs, pack toggles, spacing, the wildcard cadence and
   *  the bottle mix, records them as seen and returns them. Call it only when creating a round, and store the
   *  ids in the round document. n is 1..30. Never contains duplicates. Never returns 'resting'. */
  deal(n: number, filter?: DealFilter): Promise<Dealt<P>[]>;
  /** Stored ids back into cards, same length and order as ids. Cards that may no longer be shown come back
   *  as { source: 'resting' }. */
  resolve(ids: string[]): Promise<Dealt<P>[]>;
  /** Fresh cards dealable now; logic only, never rendered. */
  remaining(filter?: DealFilter): number;
  /** Fresh + repeatable; deal(n) returns min(n, available). Logic only, never rendered. */
  available(filter?: DealFilter): number;
  /** Nobody engaged: the card comes back once at the back of the tide.
   *  `quiet`: put a card back as if it had not been dealt, for a pass the partner must not be able to notice. Its id
   *  leaves the shared documents, and a bottle reads "not found yet" for its author again. Only this phone remembers
   *  not to deal it straight back. */
  skip(cardId: string, opts?: { quiet?: boolean }): Promise<void>;
  heart(cardId: string, on: boolean): Promise<void>;
  saveForLater(cardId: string, on: boolean): Promise<void>;
  /** "Not for us", unattributed. */
  retire(cardId: string): Promise<void>;
  /** Device-local content note. */
  flag(cardId: string, why: 'wrong' | 'assumes' | 'dull'): void;
  hearts: { mine: ReadonlySet<string>; ours: ReadonlySet<string> };
  /** The shared save-for-later pile (card ids). */
  saved: ReadonlySet<string>;
  /** True until this member closes the ceremony. */
  justCompletedCycle: boolean;
}

// ---- pure logic -------------------------------------------------------------------------------------------------

export interface Tonight { setting: 'together' | 'apart'; mood?: Mood; setAt: ServerTime }

/** Shared "about us" facts. */
export interface RaftFacts { home: boolean; history: boolean }

export interface DealContext {
  /** null when unset or older than 8 hours. */
  tonight: Tonight | null;
  /** The union. */
  fences: ReadonlySet<Topic>;
  heatCap: Heat;
  bondLevel: number; raftAgeDays: number;
  packsOn: ReadonlySet<string>;
  /** From needsMet(). */
  needsMet: ReadonlySet<Need>;
  /** "Not for us" marks. */
  retiredIds: ReadonlySet<string>;
}

export interface PickOpts {
  skipped?: ReadonlySet<string>;
  prevSeen?: ReadonlySet<string>;
  age?: (id: string) => number;
  trail?: ReadonlySet<string>;
  preferMood?: Mood;
  /** Default true. */
  repeats?: boolean;
}

export interface LintIssue { cardId: string; rule: string; detail: string; level: 'error' | 'warn' }

export interface LintOpts<P> {
  /** Default: (c as any).text */
  textOf?: (c: Card<P>) => string;
  /** 140-character limit, time-sensitive rule on, pronoun rule off. */
  trivia?: boolean;
  /** Overrides 120 / 140. */
  maxLen?: number;
  /** The pack's maxHeat; a hotter card is an error. */
  maxHeat?: Heat;
  /** The deck's category list; an unknown category is an error. */
  categories?: string[];
  /** Tags that are errors when missing (default: warnings). */
  require?: ('category' | 'mood' | 'minutes')[];
}

// ---- comfort, Tonight, packs ---------------------------------------------------------------------------------------

export interface Comfort {
  myFences: ReadonlySet<Topic>;
  setFence(topic: Topic, on: boolean): Promise<void>;
  myAvoids: ReadonlySet<AvoidableNeed>;
  setAvoid(need: AvoidableNeed, on: boolean): Promise<void>;
  mySwitches: { warm: boolean; hot: boolean };
  setSwitch(tier: 'warm' | 'hot', on: boolean): Promise<void>;
  /** 1, or 2 when both switched Warm, or 3 when both also switched Hot. */
  heatCap: Heat;
}

// ---- bottles (custom cards) ------------------------------------------------------------------------------------------

export interface CustomCard {
  id: string; deckId: string; authorId: MemberId; text: string;
  extra?: Record<string, string>; sealed: boolean; createdAt: ServerTime; dealtAt?: ServerTime;
  /** Optional author tags. */
  tags?: { depth?: Depth; setting?: Setting; topics?: Topic[] };
}

export interface BottleField { key: string; label: string; options?: string[]; maxLen?: number; required?: boolean }

export interface BottleSlot {
  deckId: string; moduleId: ModuleId; label: string; hint: string;
  placeholder: string;
  fields?: BottleField[];
  /** Default 140. */
  maxLen?: number;
  /** The card is made only of fields (e.g. two options). */
  noText?: boolean;
}
