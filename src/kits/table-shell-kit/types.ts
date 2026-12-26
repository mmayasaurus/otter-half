// What a game hands to the shell and what its View gets back (spec 3.1). Types only, plus one constant.
import type { ComponentType, JSX, ReactNode } from 'react';
import type {
  BotChooser, BotLevel, BreakdownLine, Comfort, Feat, HeadStartOption, LuckReport, Outcome, RulePreset, RuleSpec, Seat, TableEvent, TableGame,
  TableMode, TableSession, TurnRecord,
} from '@/kits/table-core-kit';
import type { OtterLook } from '@/core/sdk';

// ---- what a game supplies ------------------------------------------------------------------------------------

export interface RulesPage {
  /** At most 32 characters. */
  title: string;
  /** At most 320 characters. A blank line starts a new paragraph, "• " a bullet, **stars** are bold. */
  body: string;
  /** A tiny live board, drawn in a 328 × 200 px box. */
  demo?: () => JSX.Element;
}

/** Structural twin of table-bot-kit's BotHandle, so the shell does not depend on the bot kit. */
export interface ShellBotHandle<S, M> {
  choose: BotChooser<S, M>;
  hint?(view: S, seat: Seat): Promise<M | null>;
  dispose(): void;
  /** From the animation speed: 0.5x → 2, 1x → 1, 2x → 0.5, off → 0. */
  setPace?(multiplier: number): void;
  readonly status?: { state: 'idle' | 'thinking' | 'disposed'; purpose?: 'move' | 'hint' };
  subscribe?(listener: () => void): () => void;
}

/** What the new-match sheet says about one level. The bot kit's `levelCard(botSpec, level)` returns exactly this. */
export interface ShellLevelCard {
  name: string;
  blurb: string;
  facts: string[];
}

export interface ShellBotLines {
  thinking: Record<BotLevel, string[]>;
  hint: string[];
}

/** A look picker a game wants shown in the comfort sheet. */
export interface ComfortLook {
  key: 'pieceStyle' | 'boardTheme' | 'cardBack' | 'diceSkin';
  label: string;
  options: { id: string; label: string; swatch?: () => JSX.Element }[];
}

/** `true` shows both card toggles; the object form only those that are true. */
export type ComfortCards = boolean | { fourColour?: boolean; largeIndex?: boolean };

export interface TableLayout {
  /** Informational for the View; the shell passes `me`. */
  flipForSeat1?: boolean;
  /** The turn is built from local steps and committed with one End turn. */
  multiStep?: boolean;
  /** Smallest tap target on the board at 360 px width. */
  cellPx?: number;
  /** Replaces "Play" / "End turn". The function form is for games whose button changes by phase. */
  primaryLabel?: string | ((view: any, me: Seat) => string);
  /** Minimum height the View needs (default 328). */
  minViewPx?: number;
  /** The game decides by itself who begins: no "Who starts". */
  hideWhoStarts?: boolean;
  /** Status while both may act, e.g. "Your go. {name} can play too." */
  bothStatus?: string;
  /** The View plays its own landing sounds: the shell adds no 'place' / 'slide'. */
  ownSounds?: boolean;
}

export interface TableGameDef<S, M, E extends TableEvent, O> {
  game: TableGame<S, M, E, O>;
  ruleSpecs: RuleSpec<O>[];
  presets: RulePreset<O>[];
  headStarts?: HeadStartOption<O>[];
  /** 3 to 6 pages. */
  rulesPages: RulesPage[];
  View: ComponentType<ViewProps<S, M, E>>;
  bot?: {
    connect(): ShellBotHandle<S, M>;
    levels: BotLevel[];
    card?(level: BotLevel): ShellLevelCard;
    /** The bot kit's TIDE_LINES fits as it is. */
    lines?: ShellBotLines;
  };
  scoreLines?(s: S, names: [string, string]): BreakdownLine[];
  luck?(turns: TurnRecord<M, E>[], final: S, names: [string, string]): LuckReport | null;
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];
  layout?: TableLayout;
  /** Used only when the game has no catalog entry (tests, gallery). */
  title?: string;
  icon?: string;
  comfort?: {
    looks?: ComfortLook[];
    /** Pass the cards kit's CARD_OPTIONS, or true for both toggles. */
    cards?: ComfortCards;
    /** A kit's own picker, e.g. the dice kit's DiceSkinPicker. */
    extra?: ComponentType;
  };
  /** Which preset a new match starts on when nothing else decides. */
  defaultPresetId?: string;
  /** A game's own card above the match lists, e.g. a daily puzzle door. */
  lobbyTop?: ComponentType;
  /** One learner line for this position, or null. Shown when I hesitate. */
  coach?(view: S, me: Seat): string | null;
}

/** Any game, for components that do not look inside. */
export type AnyTableDef = TableGameDef<any, any, any, any>;

// ---- what the View receives ----------------------------------------------------------------------------------

export type PlayPhase = 'loading' | 'catchup' | 'play' | 'waiting' | 'over' | 'shelved';
export type ConfirmPolicy = 'instant' | 'instant-undo' | 'preview' | 'explicit';

export interface ProposeOptions {
  /** The call came from a labelled button whose only meaning is this move. */
  direct?: boolean;
  /** Postcard to attach (≤ 80 characters). */
  note?: string;
  /**
   * For `layout.multiStep`: proposing the same move again commits it, as a second tap does in every other game. Not when
   * the move reveals something, nor when Comfort says "always ask".
   */
  repeat?: 'commit';
}

export interface ViewProps<S, M, E> {
  session: TableSession<S, M, E>;
  /** Masked for `me`, always a position at a commit boundary; not always the newest one. */
  view: S;
  me: Seat;
  /** [] whenever `interactive` is false. */
  legal: M[];
  /** False during catch-up, while a commit is in flight, off-turn and when the match is over. */
  interactive: boolean;
  /** Events of ONE commit to animate now, starting from `view`. */
  playing: E[] | null;
  /** Call once when that animation has finished. */
  onPlayed(): void;
  propose(m: M, o?: ProposeOptions): void;
  /** My previewed move. */
  proposed: M | null;
  /** The move my partner is considering (live, perfect information only). */
  ghost: M | null;
  comfort: Comfort;
  /** Learner dots and coach lines wanted. */
  hints: boolean;
  /** A friendly illegal-move line. */
  why(line: string): void;
  /** Drop my previewed move. */
  cancel(): void;
  phase: PlayPhase;
  /** Display names by seat ("The Tide" for the bot). */
  names: [string, string];
  /** Events of the newest commit shown, for last-move marks. */
  lastEvents: E[] | null;
  /** Like `why`, but neutral: no haptic, no sound. */
  say(line: string): void;
  /** What a plain tap on `m` would do right now. */
  policyFor(m: M): ConfirmPolicy;
  /** The Tide's suggestion (solo only). Draw it as a mark, never as my proposal. */
  hint: M | null;
}

// ---- small shared shapes -------------------------------------------------------------------------------------

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** A quiet second line, e.g. "Needs a connection". */
  hint?: string;
  onSelect(): void;
}

export interface BarAction {
  label: string;
  onPress(): void;
  disabled?: boolean;
  loading?: boolean;
  note?: string;
}

export interface UndoChip {
  msLeft: number;
  onPress(): void;
}

/** A parsed deep link. */
export interface TableLink {
  kind: 'lobby' | 'new' | 'match' | 'practice' | 'tabletop';
  matchId?: string;
  mode?: TableMode;
  presetId?: string;
  tags: Record<string, string>;
  seriesId?: string;
  stake?: string;
  rulesOpen?: boolean;
}

/** Who made the moves of a catch-up. */
export interface Mover {
  name: string;
  look?: OtterLook;
  tide?: boolean;
}

export interface CatchUpStep {
  events: TableEvent[];
  lines: string[];
  note?: string;
}

export interface Caption {
  text: string;
  kind: 'why' | 'say' | 'coach' | 'notice';
}

export interface ResultCopyInput {
  matchId: string;
  mode: TableMode;
  outcome: Outcome | null;
  calledOff: boolean;
  names: [string, string];
  scores?: [number, number];
  stake?: string;
  tideSeat?: Seat;
  /** Level of the Tide, for the lines that name it. */
  botLevel?: BotLevel;
}

export type ResultTone = 'win' | 'draw' | 'tide' | 'called' | 'together' | 'off';

export interface ResultWords {
  headline: string;
  sub: string;
  short: string;
  tone: ResultTone;
}

/** The modes this shell draws. Core's `availableModes` narrows them further. */
export const SHELL_MODES: readonly TableMode[] = ['partner', 'team', 'solo'];
