// Public types of the Otter Voice (spec 3.1 and 5).
import type { BANK } from './lines';

/** A screen has one tone. `calm` and `plain` screens carry no puns; `calm` also carries no rewards. */
export type Tone = 'warm' | 'playful' | 'plain' | 'calm';

/** `partner` is null during solo float (nobody has joined yet). */
export interface Names {
  me: string;
  partner: string | null;
  raft: string;
}

/** Values for placeholders. null, undefined and '' all mean "not available". */
export type Vars = Record<string, string | number | null | undefined>;

/** Structural twin of the DayKey in @/core/days ('YYYY-MM-DD'). Type only; no runtime import. */
export type DayKey = string;
export type DayPart = 'morning' | 'midday' | 'evening' | 'late';

export interface SayOpts {
  /** Pass a shared seed (`raftId + '|' + dayKey`) when both phones must show the same variant. */
  seed?: string;
  tone?: Tone;
}

/** A key of the shared line bank: 'greet.morning' | 'toast.saved' | … */
export type LineKey = keyof typeof BANK;

export type Family = string | readonly string[];
export type Entry = Family | { readonly text: Family; readonly solo?: Family; readonly calm?: Family };

export type CopyRule =
  | 'guilt'
  | 'blame-partner'
  | 'streak-shame'
  | 'gendered'
  | 'clinical'
  | 'countdown'
  | 'shouting'
  | 'confirmshame'
  | 'surveillance';
export interface CopyIssue {
  key: string;
  rule: CopyRule;
  excerpt: string;
}

export type ShapeRule = 'too-long' | 'placeholder' | 'solo-missing' | 'calm-tone' | 'stored-pov' | 'glossary';
export interface ShapeIssue {
  key: string;
  rule: ShapeRule;
  excerpt: string;
  detail?: string;
}

export interface LintOpts {
  /** Treat every string as a notification or nudge. */
  nudge?: boolean;
  /** Real member names to treat as person placeholders (for rendered strings). */
  names?: string[];
  /** Words the couple typed that appear in these strings: a Raft name, a list title. Whole words, exact case; no rule reads them. */
  quoted?: readonly string[];
}

/** A module's written exceptions: `{ 'rules.must': { rules: ['guilt'], why: 'Game rules use must.' } }`. */
export type CopyAllow = Record<string, { rules: (CopyRule | ShapeRule)[]; why: string }>;

export interface StringsFn<K extends string> {
  /** The exact key, with the `.solo` sibling when there is no partner, then `fill`. */
  (key: K, vars?: Vars, opts?: SayOpts): string;
  /** Picks among `prefix.1` … `prefix.N` with a stable seed. */
  any(prefix: string, vars?: Vars, opts?: SayOpts): string;
}

export type TermId =
  | 'raft' | 'partner' | 'otter' | 'cove' | 'shells' | 'pearls' | 'bond'
  | 'float' | 'compass' | 'wake' | 'bottlePost' | 'bottle' | 'dailyBottle' | 'waiting'
  | 'togetherDays' | 'tideChart' | 'pawHold' | 'tideGoal' | 'ashore' | 'quietTide' | 'tuckedIn'
  | 'tideCode' | 'boardingPass' | 'raftKey' | 'crates' | 'basket' | 'locker' | 'logbook' | 'keystones'
  | 'almanac' | 'smallTides' | 'raftDay' | 'tideReport' | 'lanternCoast'
  | 'chirp' | 'coo' | 'chuckle' | 'whistle' | 'atSea' | 'resting';

export interface GlossaryEntry {
  id: TermId;
  /** The exact form used in copy, capitals included. */
  term: string;
  /** Everyday words for the same thing; shown instead of `term` when "Plain words" is on. */
  plain: string;
  /** What it is and how to use it. */
  meaning: string;
  /** The module that owns the thing the word names. */
  owner: string;
  /** true = the casing is checked by lintShape. */
  strict: boolean;
}
