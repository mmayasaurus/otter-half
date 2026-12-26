// Public types of the Stage Kit. Everything here is re-exported from index.ts.
import type { ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';

/** A platform `Member` is structurally a `Who`. Plain `{ id, name, color }` objects are also valid. */
export type Who = { id: string; name: string; color: string; otter?: OtterLook };

export type PartnerState = 'away' | 'here' | 'thinking' | 'sealed';
export type BubbleState = 'empty' | 'mine' | 'theirs' | 'both';
export type Verdict = 'twin' | 'split' | 'discovery' | 'none';
export type OtterMood = 'idle' | 'curious' | 'delighted' | 'smug' | 'sleepy';
export type StampId = 'funniest' | 'sweetest' | 'unhinged';
export type DepthLevel = 1 | 2 | 3 | 4;

export type DeepPartial<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: DeepPartial<T[K]> }
      : T;

/** Every string the kit itself owns. Override with `StageLabelsProvider` (deep-merged). */
export interface StageLabels {
  exit: string;
  stepOf: (n: number, of: number) => string;
  partner: Record<PartnerState, (name: string) => string>;
  depth: [string, string, string, string];
  depthAria: (name: string) => string;
  bottleFrom: (name: string) => string;
  choices: string;
  filters: string;
  other: string;
  otherField: string;
  note: string;
  charsLeft: (n: number) => string;
  seal: string;
  sealed: string;
  unseal: string;
  sealNotReady: string;
  bubble: {
    empty: string;
    mine: string;
    theirs: (name: string, count?: number) => string;
    theirsAnon: (count?: number) => string;
    both: string;
  };
  reveal: {
    ready: string;
    answerOf: (name: string) => string;
    skipped: string;
    shown: string;
    verdict: { twin: string; split: string; discovery: string };
  };
  followUp: { later: string; laterDone: string; talking: string };
  stamps: Record<StampId, string>;
  host: (text: string) => string;
  pass: { title: (name: string) => string; ready: (name: string) => string };
  talking: { title: string; resume: string };
  book: {
    page: (n: number, of: number) => string;
    by: (name: string) => string;
    wordsFrom: (name: string, words: string[]) => string;
    prev: string;
    next: string;
    close: string;
    end: string;
    save: string;
    saved: string;
  };
  keepsake: {
    new: string;
    kinds: {
      doodle: string; book: string; reading: string; collage: string; ending: string; title: string;
      glyph: string; discovery: string; night: string; card: string; other: string;
    };
    name: (title: string, kind: string, subtitle?: string) => string;
  };
  meter: { stars: (n: number) => string };
  countdown: (seconds: number) => string;
}

// ---- component props ---------------------------------------------------------------------------

export interface SessionShellProps {
  title: string;
  /** 0-based index of the current step (matches play-kit step indexes) */
  step?: number;
  /** total steps; dots are hidden when undefined or < 2 */
  steps?: number;
  me: Who;
  partner: Who;
  /** undefined = no badge at all */
  partnerState?: PartnerState;
  onExit: () => void;
  /** top-right slot, e.g. a card menu trigger */
  menu?: ReactNode;
  /** sticky thumb-zone slot, e.g. SealButton */
  footer?: ReactNode;
  children: ReactNode;
}

export interface PartnerOtterProps {
  who: Who;
  /** default 'idle' */
  mood?: OtterMood;
  /** px, default 40, clamped to 24..96 */
  size?: number;
  /** never play an otter reaction on mood change */
  silent?: boolean;
  /** overrides the device preference when defined (RevealStage passes its own on) */
  reducedMotion?: boolean;
}

export interface PromptCardProps {
  text: string;
  /** small caps line above, e.g. the deck or category name */
  eyebrow?: string;
  /** renders a DepthBadge in the top-right corner */
  depth?: DepthLevel;
  /** bottle card: renders the "A bottle from <name>" label */
  from?: Who;
  /** small print under the text (payoff line, rule reminder) */
  note?: string;
  /** default 'lg' */
  size?: 'md' | 'lg';
  /** bottom row slot */
  actions?: ReactNode;
}

export interface DepthBadgeProps { depth: DepthLevel }

export interface FilterChipsProps<T extends string> {
  options: { id: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  /** at most one selected */
  single?: boolean;
  /** accessible name of the group, default labels.filters; give two groups on one screen different names */
  label?: string;
}

export interface ChoiceRowProps<T extends string> {
  options: { id: T; label: string; sub?: string }[];
  value?: T;
  onPick: (id: T) => void;
  /** default: 'two' for 2 options, 'four' for 4, else 'stack' */
  layout?: 'two' | 'four' | 'stack';
  disabled?: boolean;
  /** accessible name of the group, default labels.choices; the question itself is a good one */
  label?: string;
  allowOther?: {
    value?: string;
    onChange: (text: string) => void;
    /** default labels.other */
    label?: string;
    placeholder?: string;
    /** default 40 */
    max?: number;
  };
}

export interface PredictRowProps<T extends string> {
  /** e.g. "What will Sam pick?" */
  label: string;
  options: { id: T; label: string }[];
  value?: T;
  onPick: (id: T) => void;
}

export interface BecauseInputProps {
  value: string;
  onChange: (v: string) => void;
  /** default 80 */
  max?: number;
  placeholder?: string;
  /** accessible name, default labels.note */
  label?: string;
}

export interface SealButtonProps {
  /** false = disabled */
  ready: boolean;
  sealed: boolean;
  onSeal: () => void;
  /** when given and sealed, shows the "Change my answer" link */
  onUnseal?: () => void;
  labels?: { seal?: string; sealed?: string; unseal?: string; notReady?: string };
}

export interface SealedBubbleProps {
  state: BubbleState;
  /** the partner, used for the 'theirs' label and tint */
  who?: Who;
  /** stack size; shown as a number badge when > 1 */
  count?: number;
  /** makes the bubble a button (states 'theirs' and 'both') */
  onOpen?: () => void;
  /** 44 / 72 / 112 px, default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** overrides the built-in accessible label */
  label?: string;
}

export interface RevealStageProps {
  /** MY answer, always on the left */
  left: ReactNode;
  /** my PARTNER's answer, always on the right */
  right: ReactNode;
  me: Who;
  partner: Who;
  /** default 'none' */
  verdict?: Verdict;
  /** one line under the verdict, written by the caller */
  caption?: string;
  /** fires once when the ritual has settled */
  onDone?: () => void;
  /** overrides the device preference when defined */
  reducedMotion?: boolean;
  /** plain text for screen readers; null = skipped */
  answers?: { me: string | null; partner: string | null };
  /** anticipation before the pop; default 900 (300 with reduced motion) */
  delayMs?: number;
  /** default 'pop' */
  effect?: 'pop' | 'flip';
  /** default 'side' */
  layout?: 'side' | 'stack';
  /** render already revealed: no ritual, no sound, no onDone (history views) */
  instant?: boolean;
}

export interface FollowUpProps {
  /** exactly one nudge */
  text: string;
  onTellMeLater?: () => void;
  onTalking?: () => void;
  /** render "Tell me later" as already saved */
  laterDone?: boolean;
}

export interface StampTrayProps {
  onStamp: (s: StampId) => void;
  /** a StampId already given this round: shown pressed, the rest disabled */
  given?: string;
  disabled?: boolean;
}

export interface HostLineProps { text: string }

export interface WaitingPanelProps {
  headline: string;
  actions: { label: string; onPress: () => void; hint?: string }[];
}

export interface PassThePhoneProps { to: Who; onReady: () => void; hint?: string }

export interface TalkingOverlayProps {
  onResume: () => void;
  /** default labels.talking.title */
  title?: string;
}

export interface SummaryCardProps {
  title: string;
  lines: string[];
  splits?: { label: string; a: string; b: string }[];
  rewards?: { shells: number; pearls: number };
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  /** column headers for splits: [a, b] */
  people?: [Who, Who];
  children?: ReactNode;
}

export interface BookPage { text: string; by?: Who; highlights?: { word: string; by: Who }[] }

export interface ReadAloudBookProps {
  title: string;
  pages: BookPage[];
  onClose: () => void;
  onSave?: () => void;
  /** show the save action as done */
  saved?: boolean;
  /** 0-based, default 0 (the cover is always shown first unless startPage > 0) */
  startPage?: number;
}

export interface KeepsakeTileProps {
  kind: string;
  title: string;
  subtitle?: string;
  preview?: ReactNode;
  onOpen: () => void;
  /** small "new" marker (dot plus the word) */
  isNew?: boolean;
}

export interface MeterProps { value: number; of: number; label: string; stars?: 0 | 1 | 2 | 3 }

export interface CountdownRingProps { ms: number; total: number; calm?: boolean; /** px, default 56 */ size?: number }

export interface PartySfx {
  seal(): void; pop(): void; twin(): void; discovery(): void; stamp(): void; pageTurn(): void;
}
