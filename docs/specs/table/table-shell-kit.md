# Table Shell — `table-shell-kit`

Kind: kit · Size: L · Priority: 1 · Path: `src/kits/table-shell-kit/` · Domain deps: `table-core-kit` only ·
Platform: `@/core/ui`, `@/core/fx`, `@/core/nav`, `@/core/sdk` (identity, presence, connection, read-only
documents), `@/core/services` (`useMySetting` only)

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (sections 3, 4.1, 4.2,
5, 8). Research: `docs/research/table--digital-tabletop-ux.md` (cited as **UX §n**). Where this spec and the
overview's section 4.2 differ, this spec only **adds optional members**; a game written against the sketch
in 4.2 still type-checks against what is defined here.

`table-core-kit` is **built**. Every core name used below was checked against `src/kits/table-core-kit/`
(`index.ts`, `types.ts`, `session.ts`, `solo.ts`); if they ever differ, core's code and README win on names and this
spec's behaviour still holds. Core already does the compare-and-set, the retries, the optimistic overlay, ghost
throttling, forced moves and the seen marker's delay. **The shell must not do any of these a second time.**

Numbers are starting values for tuning.

---

## 1. Summary and fantasy

The Table Shell is the driftwood table itself: everything around the board that is the same in every game.
A game module hands over one object (`TableGameDef`: rules engine, a board view, rules pages, content) and
gets its whole route back: the lobby, the new-match sheet, the playing screen with both otters and a
thumb-zone Play button, the replay of what your partner did, the result card and the rematch.

For the couple this is what makes 28 games feel like one place. Opening a match always goes the same way:
the board appears as you left it, your partner's otter makes their move in front of you, any postcard lands,
and then it is your go. Undo, "call it", the Back Shelf, Our Rules and the comfort settings are always where
they were in the last game. For engineers it means a game is rules plus a view; nobody rebuilds a lobby.

---

## 2. Modes and two-player model

The shell owns **no synced state**. It renders `table-core-kit` sessions and calls their methods. All four
session modes run through the same play surface.

### 2.1 What the shell does in each mode

| Mode | Session hook (core) | What is different on screen | v1 |
|---|---|---|---|
| `partner` | `useTableSession(game, matchId)` | Both otters. Catch-up on open. Free undo until seen. Ghost of the partner's considered move when both are in the match (perfect-information games only). | yes |
| `team` (Us vs the Tide) | `useTableSession(game, matchId, { bot })` | Left side of the turn bar shows both otters with a marker on whose go it is; right side shows the Tide mark and its level. Catch-up plays the partner's move and the Tide's reply. | built behind the switch, hidden for now: `TABLE_CAPS.team` is false in core |
| `solo` (practice) | `useSoloSession(game, 'main', { bot })` | Tide mark opposite me. No catch-up on open, no undo requests (undo is free unless something was revealed), a **Hint** button, "Start over" in place of "Call it" and "Shelve". Works offline. | yes, when `def.bot` exists |
| `tabletop` (one phone) | `useTabletopSession(game, options)` | The seat acting now is at the bottom; `Curtain` between turns in hidden-information games; no notifications, no undo requests. | later (`TABLE_CAPS.tabletop` is false; the `Curtain` component ships in v1) |

A mode is offered when it is in `SHELL_MODES` (v1: `['partner', 'team', 'solo']`), in core's
`availableModes(gameId)` (which already combines the game's catalog entry with `TABLE_CAPS`), and, for `team` and
`solo`, when `def.bot` is present. Core is the single switch: today it offers `partner` and `solo`. When core turns
`team` on, the screens described here appear with no change to any game, so v1 writes the team branches and tests
them against a fake session, but draws nothing for them on a real phone.

### 2.2 Two phones, moment by moment (partner mode)

A = the partner who moves first in this story. Names stand in for the members' display names.

| Moment | Phone A | Phone B |
|---|---|---|
| A taps a spot (async, B not in the match) | Ghost of the move on the board, status "Happy with that?", primary **Play**, secondary **Undo** (clears the ghost). Nothing is written. | Nothing. |
| A presses **Play** | A move that reveals nothing animates at once while the compare-and-set commit is in flight. A roll, a draw or a shot shows "Playing…" until the server has it, then animates (4.7). On success: status "B's go", secondary **Take it back** (free undo). | Core sends one "your turn" notification on the seat flip. The lobby row moves to **Your go**. |
| A takes it back before B looks | Board returns; status "Your go". Toast: "Taken back. Nobody saw a thing." | The row returns to "A's go". If the notification was already delivered it opens the match, which simply shows A's go. |
| B opens the match (notification or lobby) | Status changes to "B's here" on B's otter (presence). **Take it back** becomes **Oops…** as soon as B's seen marker passes the move. | Board appears as B last saw it; the Catch-up bar shows A's otter and "A drops a disc in column 4"; the move animates; a postcard shows if A attached one; then the turn bar says "Your go". |
| Both are in the match (live) | Taps commit instantly; a 3-second **Undo** chip appears unless the move revealed information. If B is considering a move, A sees it as a ghost with B's pattern. | Same. A's commits animate at normal move speed (no Catch-up chrome), with a soft chime. |
| Both commit at once in a `'both'` phase | One write wins; the other gets `stale`. Core re-reads and retries silently while A's move still makes sense; otherwise the proposal is cleared and core's line is shown: "The table changed while you were moving — here is the latest. Have another look." Nothing is lost on either phone. | Same rule. |
| A's phone is offline when A presses Play | The move stays as a pinned ghost: "You're offline. Your move will be ready to play when you're back." It is sent automatically when the connection returns if the match has not changed and the screen is still open. **Undo** drops it. | Nothing until it is sent. |
| A offers a draw / asks for a take-back | Banner: "Asked B. Play carries on meanwhile." | Banner with two buttons. An inbox item (from core), never a push. |
| A shelves the match | Confirm dialog, then the lobby; the match is under **On the Back Shelf** on both phones. | If B has it open: board goes non-interactive, bar says "On the Back Shelf", primary **Bring it back**. |
| The match ends on A's move | Result card after the move animates. Confetti only if A won (or the team won). | Catch-up first, then the same result card with the same headline text. |

### 2.3 When the partner is away

Nothing in the shell waits for the partner. Specifically:

- The lobby always has something to press: **New game**, a practice card (if the game has a bot), the rules.
- A waiting match shows "B's go" and "We'll let you know when it's yours." There is **no nudge button**, no
  "last seen", no timer and no count of days (overview 3.4, 5.2, section 8). The platform's general
  "nudge once an hour" pattern is deliberately not used in this domain.
- Not paired yet (`usePartner() === null`): the lobby opens; `partner` and `team` are replaced by the
  platform `PartnerGate` inside the new-match sheet; practice works.
- Offline: practice is fully playable. Partner matches are readable from cache; a move waits as described
  in 2.2.

### 2.4 What the shell never does

It grants no rewards, posts nothing to the feed, records no stats, sends and clears no notifications, opens
no channels, sets no presence and writes no documents of its own. All of that is core's result pipeline and
session layer. The shell's only persistent writes are per-member preferences through `useMySetting`
(section 5.2) and whatever the session methods write on its behalf.

---

## 3. Public API

Entry point: `src/kits/table-shell-kit/index.ts`. Nothing else is importable.

### 3.1 Types

Types reused from `table-core-kit` and not redefined here: `Seat`, `Outcome`, `TableEvent`, `TableGame`,
`TableSession`, `TableMode`, `BotLevel`, `BotChooser`, `HeadStart`, `NewMatchOptions`, `TurnRecord`,
`RuleSpec`, `RulePreset`, `HeadStartOption`, `Comfort`, `LuckReport`, `Feat`, `BreakdownLine`, `FairSeal`,
`ResultRecord`, `ReactionId`, `CatalogEntry`, `SeatInfo`, `MatchSummary`. The index re-exports none of them: a game
imports engine types from `@/kits/table-core-kit` and shell types from here.

```ts
import type { ComponentType, JSX, ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';

// ---- what a game supplies ----------------------------------------------
export interface RulesPage {
  title: string;                       // ≤ 32 chars
  body: string;                        // ≤ 320 chars; blank line = new paragraph; "• " starts a bullet; **bold**
  demo?: () => JSX.Element;            // tiny live board, drawn in a 328 × 200 px box
}

/** Structural twin of table-bot-kit's BotHandle, so the shell does not depend on the bot kit. */
export interface ShellBotHandle<S, M> {
  choose: BotChooser<S, M>;
  hint?(view: S, seat: Seat): Promise<M | null>;
  dispose(): void;
  // optional, used when present; connectBot's handle has them all
  setPace?(multiplier: number): void;                       // from the animation speed: 0.5x → 2, 1x → 1, 2x → 0.5, off → 0
  readonly status?: { state: 'idle' | 'thinking' | 'disposed'; purpose?: 'move' | 'hint' };
  subscribe?(listener: () => void): () => void;
}

/** What the new-match sheet says about one level. `levelCard(botSpec, level)` of the bot kit returns exactly this. */
export interface ShellLevelCard { name: string; blurb: string; facts: string[] }

export interface ComfortLook {         // a look picker a game wants shown in the comfort sheet
  key: 'pieceStyle' | 'boardTheme' | 'cardBack' | 'diceSkin';
  label: string;                       // "Pieces", "Board", "Card backs", "Dice"
  options: { id: string; label: string; swatch?: () => JSX.Element }[];
}

export interface TableLayout {
  flipForSeat1?: boolean;              // informational for the View; the shell passes `me`
  multiStep?: boolean;                 // turn is built from local steps, committed with one End turn
  cellPx?: number;                     // smallest tap target on the board at 360 px width
  /** Replaces "Play" / "End turn", e.g. "Lock it in". The function form is for games whose button changes by phase. */
  primaryLabel?: string | ((view: any, me: Seat) => string);
  minViewPx?: number;                  // minimum height the View needs (default 328)
  hideWhoStarts?: boolean;             // the game decides by itself (simultaneous phases, opening roll): no "Who starts"
  bothStatus?: string;                 // status while both may act, e.g. "Your go. {name} can play too." ({name} = partner)
  ownSounds?: boolean;                 // the View plays its own landing sounds: the shell adds no 'place' / 'slide'
}

export interface TableGameDef<S, M, E extends TableEvent, O> {
  game: TableGame<S, M, E, O>;
  ruleSpecs: RuleSpec<O>[];
  presets: RulePreset<O>[];
  headStarts?: HeadStartOption<O>[];
  rulesPages: RulesPage[];             // 3 to 6
  View: ComponentType<ViewProps<S, M, E>>;
  bot?: { connect(): ShellBotHandle<S, M>; levels: BotLevel[]; card?(level: BotLevel): ShellLevelCard;
         lines?: { thinking: Record<BotLevel, string[]>; hint: string[] } };   // the bot kit's TIDE_LINES fits as is
  scoreLines?(s: S, names: [string, string]): BreakdownLine[];
  luck?(turns: TurnRecord<M, E>[], final: S, names: [string, string]): LuckReport | null;
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];
  layout?: TableLayout;
  // additions to the overview sketch, all optional
  title?: string; icon?: string;       // used only when the game has no catalog entry (tests, gallery)
  comfort?: {
    looks?: ComfortLook[];
    cards?: boolean | { fourColour?: boolean; largeIndex?: boolean };   // true = both toggles; pass the cards kit's CARD_OPTIONS
    extra?: ComponentType;             // a kit's own picker, e.g. the dice kit's DiceSkinPicker
  };
  defaultPresetId?: string;            // which preset a new match starts on when nothing else decides (4.4)
  lobbyTop?: ComponentType;            // a game's own card above the match lists, e.g. a daily puzzle door
  /** One learner line for this position, or null. Shown by the shell when I hesitate (4.6). */
  coach?(view: S, me: Seat): string | null;
}

// ---- what the View receives --------------------------------------------
export type PlayPhase = 'loading' | 'catchup' | 'play' | 'waiting' | 'over' | 'shelved';

export interface ProposeOptions {
  direct?: boolean;                    // the call came from a labelled button whose only meaning is this move
  note?: string;                       // postcard to attach (≤ 80 chars)
  repeat?: 'commit';                   // for multiStep: proposing the same move again commits it (4.6)
}

export interface ViewProps<S, M, E> {
  session: TableSession<S, M, E>;
  view: S;                             // masked for `me`; see the View contract in 3.5
  me: Seat;
  legal: M[];                          // [] whenever `interactive` is false
  interactive: boolean;                // false during catch-up, while a commit is in flight, off-turn, when over
  playing: E[] | null;                 // events of ONE commit to animate now
  onPlayed(): void;                    // call once when that animation has finished
  propose(m: M, o?: ProposeOptions): void;
  proposed: M | null;                  // my previewed move
  ghost: M | null;                     // the move my partner is considering (live, perfect information only)
  comfort: Comfort;
  hints: boolean;                      // learner dots and coach lines wanted
  why(line: string): void;             // friendly illegal-move line
  // additions to the overview sketch
  cancel(): void;                      // drop my previewed move
  phase: PlayPhase;
  names: [string, string];             // display names by seat ("The Tide" for the bot)
  lastEvents: E[] | null;              // events of the newest commit shown, for last-move marks
  say(line: string): void;             // like `why`, but neutral: no haptic, no sound ("That finishes your word")
  policyFor(m: M): 'instant' | 'instant-undo' | 'preview' | 'explicit';   // what a tap on m would do right now
  hint: M | null;                      // the Tide's suggestion (solo only); draw it as a mark, never as my proposal
}

// ---- small shared shapes -----------------------------------------------
export interface MenuItem { id: string; label: string; icon?: ReactNode; danger?: boolean; disabled?: boolean; onSelect(): void }
export interface BarAction { label: string; onPress(): void; disabled?: boolean; loading?: boolean; note?: string }
export interface TableLink {           // parsed deep link (4.1)
  kind: 'lobby' | 'new' | 'match' | 'practice' | 'tabletop';
  matchId?: string; mode?: TableMode; presetId?: string; tags: Record<string, string>;
  seriesId?: string; stake?: string; rulesOpen?: boolean;
}
export const SHELL_MODES: readonly TableMode[];           // v1: ['partner', 'team', 'solo']; core's caps narrow it (2.1)
```

### 3.2 `TableGameScreen` — the whole route

```ts
/** Lobby → new match → play → result. Reads ?m, ?new, ?mode, ?preset, ?tag, ?series, ?stake (and ?rules). */
export function TableGameScreen<S, M, E extends TableEvent, O>(p: { def: TableGameDef<S, M, E, O> }): JSX.Element;
```

A complete game module root:

```tsx
// src/features/table-four-in-a-row/App.tsx
import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';
export default function App() { return <TableGameScreen def={def} />; }
```

```ts
// src/features/table-four-in-a-row/def.ts
import type { TableGameDef } from '@/kits/table-shell-kit';
import { connectBot, levelCard } from '@/kits/table-bot-kit';
import { rules, type State, type Move, type Ev, type Options } from './rules';
import { View } from './View';
import { botSpec } from './bot';
import { RULE_SPECS, PRESETS, HEAD_STARTS, RULES_PAGES } from './content';

export const def: TableGameDef<State, Move, Ev, Options> = {
  game: rules,
  ruleSpecs: RULE_SPECS, presets: PRESETS, headStarts: HEAD_STARTS, rulesPages: RULES_PAGES,
  View,
  bot: { connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
         levels: ['ripple', 'swell', 'surge'], card: (level) => levelCard(botSpec, level) },
  feats: (final) => (final.winLine?.diagonal ? [{ id: 'diagonal', line: 'Won on the diagonal', seat: final.winner, feed: false }] : []),
  layout: { cellPx: 46 },
  coach: (view, me) => (threatens(view, other(me)) ? 'Three in a row already. Somebody should look at that.' : null),
};
```

A View written against the contract (board-kit calls are illustrative):

```tsx
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';

export function View(p: ViewProps<State, Move, Ev>) {
  const anim = useBoardAnimator(p.comfort.speed);
  usePlayEvents(p.playing, p.onPlayed, (events) => anim.run(events.map(toBoardAnim)));

  const marks = [
    ...(p.hints && p.interactive ? p.legal.map((m) => ({ cell: landing(p.view, m.col), kind: 'legal' as const })) : []),
    ...(p.proposed ? [{ cell: landing(p.view, p.proposed.col), kind: 'ghost' as const, side: p.me }] : []),
    ...(p.ghost ? [{ cell: landing(p.view, p.ghost.col), kind: 'ghost' as const, side: other(p.me) }] : []),
  ];
  return (
    <Board geometry={GEOMETRY} tokens={tokensOf(p.view)} marks={marks} overlay={anim.layer}
      onCell={(cell) => {
        if (!p.interactive) return;
        const col = colOf(cell);
        if (isFull(p.view, col)) p.why('That column is full to the top.');
        else p.propose({ col });
      }} />
  );
}
```

### 3.3 Building blocks

Exported for games with unusual layouts (Speed, The Decider, Yacht duel) and for the hub. Props marked `+`
are additions to the overview sketch and are optional.

```ts
export function TableLobby(p: { def: TableGameDef<any, any, any, any>;
  onOpenMatch?(matchId: string): void; onNew?(): void }): JSX.Element;                      // + both callbacks

export function NewMatchSheet(p: { def: TableGameDef<any, any, any, any>; onCreate(o: NewMatchOptions<unknown>): void;
  open?: boolean; onClose?(): void; initial?: Partial<TableLink>; busy?: boolean }): JSX.Element;   // + open, onClose, initial, busy

export function TableShell(p: { session: TableSession<any, any, any>; title: string; chips?: string[]; menu?: MenuItem[];
  footer?: ReactNode; children: ReactNode;
  banner?: ReactNode; caption?: ReactNode; onBack?(): void }): JSX.Element;                  // + banner, caption, onBack

export function TurnBar(p: { session: TableSession<any, any, any>; scores?: [ReactNode, ReactNode];
  primary?: { label: string; onPress(): void; disabled?: boolean };
  secondary?: { label: string; onPress(): void };
  status?: string; undoChip?: { msLeft: number; onPress(): void } | null;
  primaryLoading?: boolean; primaryNote?: string; onReplay?(): void; leftHanded?: boolean }): JSX.Element;   // + from status on

export interface CatchUpStep { events: TableEvent[]; lines: string[]; note?: string }
export function CatchUp(p: { events: TableEvent[]; lines: string[]; note?: string; speed: Comfort['speed'];
  onDone(): void; children(playing: TableEvent[] | null, onPlayed: () => void): ReactNode;
  steps?: CatchUpStep[]; onStep?(index: number): void; by?: { name: string; look?: OtterLook; tide?: boolean };
  earlier?: number }): JSX.Element;                                                          // + from steps on

export function MoveLog(p: { session: TableSession<any, any, any>; describe(e: TableEvent): string;
  open?: boolean; onClose?(): void }): JSX.Element;                                          // long-press to react (full form)
export function RulesSheet(p: { pages: RulesPage[]; honourLine?: boolean;
  open?: boolean; onClose?(): void; title?: string; onOurRules?(): void }): JSX.Element;
export function OurRulesSheet<O>(p: { specs: RuleSpec<O>[]; presets: RulePreset<O>[]; value: O; onChange(r: O, name?: string): void;
  open?: boolean; onClose?(): void; name?: string; mode?: 'save' | 'pick' | 'view' }): JSX.Element;
export function ComfortSheet(p?: { open?: boolean; onClose?(): void; looks?: ComfortLook[];
  cards?: boolean | { fourColour?: boolean; largeIndex?: boolean }; extra?: ComponentType }): JSX.Element;
export function ResultCard(p: { session: TableSession<any, any, any>; lines?: BreakdownLine[]; luck?: LuckReport | null; feats?: Feat[];
  onRematch?(matchId: string): void; onLobby?(): void; children?: ReactNode;
  record?: ResultRecord; celebrate?: boolean; onDismiss?(): void }): JSX.Element;            // + from record on
export function FairShakeCard(p: { fair: FairSeal; children?: ReactNode }): JSX.Element;
export function Curtain(p: { toName: string; onReady(): void; look?: OtterLook }): JSX.Element;
export function ScoreSheet(p: { columns: [string, string];
  rows: { label: string; values: [ReactNode, ReactNode]; open?: [boolean, boolean]; hint?: string }[];
  totals?: [number, number]; onPick?(rowIndex: number): void; pickColumn?: 0 | 1; picked?: number | null }): JSX.Element;
export function RaceTrack(p: { target: number; scores: [number, number]; marks?: number[];
  names?: [string, string]; previous?: [number, number] }): JSX.Element;
export function SeriesChip(p: { seriesId?: string }): JSX.Element;
export function StakeChip(p: { text?: string }): JSX.Element;
export function HeadStartOffer(p: { def: TableGameDef<any, any, any, any>; onAccept(h: HeadStart): void;
  value?: HeadStart | null; onClear?(): void }): JSX.Element;
export function TideMark(p: { size?: number; thinking?: boolean; level?: BotLevel }): JSX.Element;   // the Tide's avatar: an original wave glyph
```

Every sheet-type component takes `open` and `onClose`. When `open` is omitted the component renders its
content inline (no overlay), which is how the sketch's prop-less forms behave.

### 3.4 Hooks and pure helpers

```ts
/** The play controller: proposal, confirm policy, commit, playback queue, catch-up, undo. Used by TableGameScreen;
 *  exported so custom layouts can reuse it with their own chrome. */
export interface TablePlay<S, M, E> {
  viewProps: ViewProps<S, M, E>;
  phase: PlayPhase;
  status: string;                                         // the turn bar line (4.10)
  primary: BarAction | null; secondary: BarAction | null;
  undoChip: { msLeft: number; onPress(): void } | null;
  catchUp: { active: boolean; step: number; total: number; lines: string[]; note?: string; earlier: number;
             by: { name: string; look?: OtterLook; tide?: boolean } | null;
             skip(): void; replay(): void; canReplay: boolean };
  caption: { text: string; kind: 'why' | 'say' | 'coach' | 'notice' } | null;   // the line showing now
  askHint: (() => void) | null;                           // solo with a hinting bot, on my turn; else null
  hold: 'none' | 'committing' | 'offline';
  logLines: string[];                                     // lines announced so far, newest last (live region)
}
export function useTablePlay<S, M, E extends TableEvent, O>(
  def: TableGameDef<S, M, E, O>, session: TableSession<S, M, E>, o?: { bot?: ShellBotHandle<S, M> }): TablePlay<S, M, E>;

/** Runs `run(events)` when a new `playing` batch arrives and calls `onPlayed` exactly once, including when
 *  speed is 'off', when `run` throws, and on unmount. A View that does not animate passes no `run`. */
export function usePlayEvents<E>(playing: E[] | null, onPlayed: () => void, run?: (events: E[]) => Promise<void> | void): void;

export function useTableRoute(): { link: TableLink; go(next: Partial<TableLink>, o?: { replace?: boolean }): void; back(): void };

// pure, unit tested
export function parseTableRoute(path: string, search: string): TableLink;
export function buildTableLink(l: Partial<TableLink>): string;            // "/?m=abc", "/?new=1&mode=team&preset=quick"
/** SHELL_MODES ∩ core's availableModes(id), minus bot modes without a bot. Not named availableModes: core exports that. */
export function offeredModes(coreModes: readonly TableMode[], hasBot: boolean, paired: boolean): { mode: TableMode; locked?: 'unpaired' }[];
export function moveKey<M>(game: TableGame<any, M, any, any>, m: M): string;   // encode() or stable JSON
export function dwellMs(totalSteps: number, speed: Comfort['speed'], reducedMotion: boolean): number;
export function planCatchUp<T extends { events: unknown[] }>(turns: T[]): { play: T[]; earlier: number };
export interface ResultCopyInput { matchId: string; mode: TableMode; outcome: Outcome | null; calledOff: boolean;
  names: [string, string]; scores?: [number, number]; stake?: string; tideSeat?: Seat }
export function resultHeadline(i: ResultCopyInput):
  { headline: string; sub: string; short: string; tone: 'win' | 'draw' | 'tide' | 'called' | 'together' | 'off' };
export function nextStarter(r: Pick<ResultRecord, 'outcome' | 'firstSeat'>): Seat;   // same rule as core: loser, else the other starter
export function unseenRecords<T extends { by: string; events: unknown[] }>(all: T[], me: string,
  run: { events: unknown[]; truncated: boolean }): T[];                    // which commits a catch-up run is made of (4.8)
export function recordLine(h: HeadToHead, names: Record<string, string>): string;   // "Played 41 · Sam 22 · Robin 17 · 2 drawn"
export function sanitizeStake(raw: string | undefined): string;           // trims, collapses whitespace, ≤ 60 chars
export function rulesBlocks(body: string): { kind: 'p' | 'li'; spans: { text: string; bold: boolean }[] }[];
export interface TrackLayout { lanes: [{ x: number; y: number }, { x: number; y: number }]; ticks: { x: number; label: string }[] }   // px
export function trackLayout(target: number, scores: [number, number], marks: number[], widthPx: number): TrackLayout;
```

`TableShellGallery` is exported lazily (`export const TableShellGallery = lazy(() => import('./gallery/Gallery'))`)
for the kit's own two-phone test (section 11).

### 3.5 The View contract

These rules are what make Catch-up, live arrivals and optimistic moves work the same way in every game.

1. **`view` is always a position at a commit boundary**, already masked for `me`. It is not always the
   newest position: while a commit's events are waiting to be animated the shell holds `view` at the
   position **before** that commit.
2. **`playing` non-null means: animate these events starting from `view`.** They are the events of exactly
   one commit, in order. While `playing` is non-null, `interactive` is false and `legal` is empty.
3. **Call `onPlayed()` exactly once per batch** when the animation is done (`usePlayEvents` does this).
   The shell then re-renders with the position after the commit and `playing` null, or the next batch.
   Animators must hold their last frame until `playing` changes so nothing snaps back for a frame.
4. If `onPlayed` is not called within the watchdog time (`1500 + 350 × events.length` ms, divided by the
   speed factor, capped at 6 s), the shell moves on by itself.
5. **Local steps are the View's own state.** A multi-step View (`layout.multiStep`) keeps its steps in
   component state and calls `propose(compositeMove)` whenever the composite changes, so the turn bar can
   show **End turn**. When `proposed` goes from a move to `null` (Undo, a rollback, a stale commit) the
   View clears its local steps.
6. **`propose` is the only way to make a move.** A View never calls `session.play` itself. `direct: true`
   is only for a button whose label names the action (Roll, Draw, Deal, Pass). It commits at once under every
   policy; `policyFor(m)` tells a View whether a plain tap would commit or preview.
7. **Events must be safe for both seats.** In a hidden-information game an event names what happened, not
   the hidden value ("draws from the stock"), and the View reads values it is allowed to see from `view`.
   The shell hands the same events to both phones.
8. **Illegal taps call `why`.** If the View cannot explain, it may simply call `propose` with the attempt:
   the shell checks legality, asks `game.explainIllegal`, and shows the line (4.6).
9. The View never renders its own Play, Undo or End turn buttons, turn indicator, names or scores; those
   are the turn bar's. It may render game controls that belong on the table (a Roll button, a hand, a
   sort button).
10. **`session.view` is not `view`.** Core's session can already contain my move while it is in flight, and my partner's
    move the moment it arrives. A View draws the `view` prop only.
11. **Rolls, draws and flips arrive when they are certain.** After `propose` of a move for which `game.reveals` is true,
    `view` stays put and `playing` stays null while `session.busy` is true; `playing` comes once the server has the move.
    Draw the wait as anticipation (a shaking cup, a card tugged at the stock), never as a value. A View that also waits
    for `session.busy` to clear before it turns a card over is correct and needs no change.
12. The View must fit the height it is given without scrolling the page (4.5) and must not assume `me` is
    seat 0. Seats belong to people, not to turns: seat 0 is the same partner in every match (core sorts the two members).

### 3.6 Usage: a custom layout

A game that cannot use `TableGameScreen` unchanged (for example a duel where both partners fill their own
score card) composes the same parts:

```tsx
function DuelMatch({ def, matchId }: { def: Def; matchId: string }) {
  const session = useTableSession(def.game, matchId, { feats: def.feats });   // always pass feats: the finishing phone records them
  const play = useTablePlay(def, session);
  const names = play.viewProps.names;
  return (
    <TableShell session={session} title="Yacht Dice" chips={ruleChips(def.ruleSpecs, session.rules as Options)}
      caption={play.caption?.text}
      footer={<TurnBar session={session} status={play.status}
        primary={play.primary ?? undefined} secondary={play.secondary ?? undefined} undoChip={play.undoChip} />}>
      <def.View {...play.viewProps} />
      <ScoreSheet columns={names} rows={rowsOf(play.viewProps.view)} pickColumn={play.viewProps.me}
        onPick={(i) => play.viewProps.propose({ t: 'score', box: i })} />
      {session.outcome && <ResultCard session={session} lines={def.scoreLines?.(play.viewProps.view, names)} />}
    </TableShell>
  );
}
```

---

## 4. Rules and mechanics

### 4.1 Routes and deep links

`TableGameScreen` owns every path under `/f/<game>`. `useTableRoute` is the only code that reads the location: the path
through `useNav()`, the query string through wouter's `useSearch()` in that one file (see the risk note in 11.4).

| Input | Parsed as | Notes |
|---|---|---|
| `/` with no parameters | `lobby` | |
| `?m=<matchId>` or path `/m/<matchId>` | `match` | Both forms are accepted because "your turn" links may be built by the Match kit. Wins over `new`. |
| `?m=practice` | `practice` | Solo slot `main`. |
| `?m=tabletop` | `tabletop` | Only when the mode is enabled; otherwise treated as `lobby`. |
| `?new=1` or path `/new` | `new` | Lobby with the new-match sheet open. |
| `&mode=partner\|team\|solo\|tabletop` | `mode` | An unavailable mode falls back to the first available in the order partner, team, solo, tabletop. |
| `&preset=<id>` | `presetId` | Must be a preset id of this game or the literal `ours`; anything else is ignored. |
| `&tag=<k>:<v>` (repeatable) | `tags[k] = v` | `k`: 1–16 chars of `[a-z]`; `v`: 1–40 chars of `[A-Za-z0-9._-]`. At most 4 tags; bad ones are dropped. |
| `&series=<id>` | `seriesId` | ≤ 80 chars of `[A-Za-z0-9._-]`. |
| `&stake=<text>` | `stake` | URL-decoded, passed through `sanitizeStake`. |
| `&rules=1` | `rulesOpen` | Opens the rules sheet on top of whatever screen is shown. |

Navigation rules:

- Opening a match from the lobby pushes `?m=<id>`. Creating a match **replaces** `?new=1…` with `?m=<id>`,
  so Back from a new match goes to the lobby, not to the sheet.
- Back from a match: `nav.back()` if this screen was reached from inside the feature in this page session;
  otherwise `go({ kind: 'lobby' }, { replace: true })`. "Reached from inside" is a counter in a module variable that
  `useTableRoute` raises on every push it makes. Back from the lobby: `nav.back()`.
- Closing the new-match sheet replaces the URL with the lobby URL. Sheets other than new-match and rules
  are not in the URL.
- A reload at any URL restores the same screen. A proposal (ghost) is not restored after a reload.

### 4.2 Screen state machine

```
route kind        component        session hook            inner phases
lobby / new   →   LobbyRoute       none                    lobby (+ NewMatchSheet when kind = new)
match         →   MatchRoute       useTableSession         loading → catchup → play ⇄ waiting → over
                                                           (or shelved / missing / error)
practice      →   PracticeRoute    useSoloSession          setup (no game yet) → play ⇄ waiting → over
tabletop      →   TabletopRoute    useTabletopSession      curtain ⇄ play → over
```

All three play routes render one `PlaySurface` (controller + `TableShell` + `def.View` + `TurnBar` +
`ResultCard`). Phase mapping from the session and the controller:

| `PlayPhase` | When |
|---|---|
| `loading` | `session.phase === 'loading'`, or the first shown position is not known yet |
| `catchup` | the playback queue is draining batches that were made while I was not watching (4.8) |
| `play` | `session.phase === 'active'`, `session.myTurn`, queue empty |
| `waiting` | `session.phase === 'active'`, not my turn, queue empty (includes "the Tide is thinking") |
| `over` | `session.phase === 'over'` and the queue is empty |
| `shelved` | `session.phase === 'shelved'` |

`session.phase === 'missing'` and `'error'` replace the play surface with the states in 4.15.

### 4.3 Lobby

Built on `Screen` (`title` = catalog title, back button, actions: a "How to play" icon button and a menu
with **Our Rules** and **Comfort**). Sections, top to bottom:

0. **`def.lobbyTop`**, when the game has one, above everything else and inside its own error boundary.
1. **Record line** (only when `headToHead(useResults({ game }), [seat0Id, seat1Id])` has something in it):
   `recordLine`, for example "Played 41 · Sam 22 · Robin 17 · 2 drawn". Under it, the last five entries of `form`
   as small discs, each carrying the winner's initial (or "=" for a draw) so colour is not the only signal. Core
   counts Head Start matches apart, so the line ends with "(+3 with a Head Start)" when there are any. Team
   results, when they exist, get a second line "Us vs the Tide · won 5 of 8". Never a streak.
2. **Your go** — `useTableMatches({ game, status: 'active' })` rows with `myTurn` and no `shelvedBy`, rows with a
   request for me first, then newest `movedAt` first.
3. **Their go** — the other active, unshelved rows, newest `movedAt` first.
4. **Practice card** — only with a bot and `solo` offered. Shows `TideMark`, "Practice against the Tide", and
   either **Carry on** ("Swell · 9 moves in", from `botLevel` and `commitNo`) with a text button **Start fresh**,
   or a level picker and **Start**. It reads `useSoloSession(def.game, 'main', { bot: idleBot })`: `empty` or
   phase `'missing'` means "no game". `idleBot` is a chooser whose promise never settles, so the Tide never
   moves while only the lobby is watching (the practice route's own session asks again).
5. **Rules card** — "How to play" (opens `RulesSheet`) and "Our Rules" with the saved name and up to three
   rule chips (opens `OurRulesSheet` in `save` mode).
6. **On the Back Shelf** — rows with `shelvedBy`. Collapsed by default: "2 on the Back Shelf".
7. **Finished** — `useResults({ game, limit: 5 })`; a row opens the finished match (`?m=`). "All records" opens
   `nav.open('table-nook', '/records')`. Matches put away early (`status: 'called-off'`) are listed nowhere.

Match row (a `ListRow`, at least 56 px tall): opponent avatar (`Avatar` of the partner, or `AvatarPair`
plus `TideMark` for team), title, status, a right-hand `TimeAgo` of the last commit, and up to two chips.

| Situation | Title | Status |
|---|---|---|
| partner match, my move | "With Sam" | "Your go" as a `Badge` in the game's tone |
| partner match, their move | "With Sam" | "Sam's go" |
| a request is waiting for my answer | "With Sam" | "Sam has a question for you" |
| team match | "Us vs the Tide · Swell" | "Your go" or "Sam's go" (whose turn of the two) |
| shelved | as above | "On the Back Shelf" |
| finished | "With Sam" | "Went to Robin · 21–17", "Drawn · 32–32", "Robin called it", "Together · 48" (duet) |

Second line of a row: the running score "21 – 17" when `scores` is present, else, for games that are not `hidden`,
"N moves in" (`commitNo`), else "Just begun" / "Under way" (`commitNo < 2` or not). Then the rules name if there is
one, or the preset's title when it is not the classic preset. Chips: stake (truncated to 22 chars). A row whose
`ask` is not mine opens the match, where the banner has the buttons; there are no answer buttons in the list.

A row is one button and holds no other controls (UI kit rule). Shelving lives in the match menu (4.11); a row on the
Back Shelf opens its match, where **Bring it back** is the primary button.

All five lists are cached documents, so the lobby draws at once and works offline.

Footer (sticky, thumb zone): **New game** (primary). When at least one match is in **Your go**, the footer
shows two buttons: **New game** (secondary) and **Play your go** (primary), which opens the first row.

Limits: at most 6 active (not shelved, not finished) partner or team matches per game. At the cap, **New
game** still opens the sheet, with partner and team disabled and the line "That's a full table. Finish one,
or pop one on the Back Shelf." Practice is never capped.

### 4.4 New-match sheet

A platform `Sheet` (max height 88 % of the viewport, content scrolls, sticky footer). Sections:

1. **Who's playing.** One card per available mode, as a radio group:
   "With Sam" (partner) · "Us vs the Tide" (team; sub-line "You two share a side and take turns") ·
   "Practice" (solo; "Just you and the Tide. Works offline.") · "One phone" (tabletop; "Pass it across the
   sofa"). When not paired, partner and team are replaced by one `PartnerGate` block.
2. **Rules.** A radio list: "Our Rules: <name>" if saved (pre-selected), then each preset (title, blurb,
   and a tag "Classic", "Quick" or "Twist"). Below, the chips from `ruleChips` for the current choice and a
   text button **Tweak…** that opens `OurRulesSheet` in `pick` mode. A tweak turns the selection into
   "Custom for this game" unless the couple ticks "Save as Our Rules".
3. **The Tide's level** (team and solo only). `SegmentedControl` of `def.bot.levels`, each with one line:
   `def.bot.card?.(level)` supplies the blurb and, behind "What does that mean?", the list of facts (how often it
   slips, how far it looks, the honour line). Without `card`: Ripple "Relaxed. Makes friendly mistakes." · Swell
   "A fair game." · Surge "Plays for keeps."
4. **Who starts.** Left out when `layout.hideWhoStarts`. One line stating the default with a **Change** disclosure.
   Partner: default text "Whoever didn't take the last one starts" (or "Flip for it" for a first match); choices
   Me · Sam · Flip for it. Team: "You two start" · "The Tide starts" · Flip for it. Solo: "You start" ·
   "The Tide starts" · Flip for it.
5. **Friendly stake** (partner and tabletop only). Collapsed link "Add a friendly stake"; expands to a
   `TextField`, 60 characters, with a rotating placeholder from the stake examples (section 6). Helper
   text: "Just words between you two." If the text mentions shells or pearls (case-insensitive whole
   word), the helper changes to "Stakes are words only. Shells and Pearls stay out of it." This never
   blocks.
6. **Series line** (only when the link carries `series`): `SeriesChip` and "This game counts toward it."
7. **Head Start** (partner only; only when `def.headStarts` has entries and `headToHead(...).lopsided` is
   set): the `HeadStartOffer` row (4.14).

Footer button: **Set the table** (partner, team, tabletop) or **Start practice** (solo).

Defaults (`defaultDraft`, pure):

| Field | Default |
|---|---|
| mode | link `mode` if available; else the member's last mode for this game if available; else the first available |
| rules | link `preset` if valid; else Our Rules if saved; else `def.defaultPresetId`; else the first preset of kind `classic`; else `defaultRules(specs)`. Two presets may have kind `quick`. A preset's rules are core's `applyPreset(specs, preset)`. Only `def.presets` are listed; an id that is not among them is ignored without a message. |
| level | the member's last level for this game; else `swell`; else the middle entry of `def.bot.levels` |
| who starts | automatic (the `first` option is left undefined so core applies loser-starts, or random for a first match) |
| stake, tags, series | from the link |

Mapping to `NewMatchOptions`:

- `first`: Me → my seat, the other side → the other seat, Flip for it → `'random'`, automatic → left out. Seats are
  **stable per person**, not "the creator is seat 0": seat 0 is the member with the earlier `joinedAt`, then the
  smaller id. `seatOfMember(me, partner)` in `newMatch.ts` mirrors that rule and is tested against the seats of a real
  created match. Unpaired (solo): my seat is 0.
- `botLevel` only for team and solo. `stake` only when non-empty and the mode is partner or tabletop. `presetId` when
  a preset is selected unmodified, or when `matchPreset` finds one that equals the tweaked rules. `rulesName` when
  Our Rules is selected and has a name. `tags`, `seriesId` from the link.
- `headStart` only for partner, and with it `rules = { ...rules, ...option.apply(rules) }`: core stores the head
  start but leaves the merge to the caller.

On create (`TableGameScreen`'s `onCreate`):

- partner or team: `createTableMatch(def.game, options)`, then `go({ kind: 'match', matchId }, { replace: true })`.
  While the promise is pending the footer button shows `loading` and the sheet cannot be dismissed. It rejects with
  core's `TableError`; its `message` is a finished sentence ("Setting up a match needs a connection. The Tide is
  always up for a practice game.") and is shown as an inline line above the footer, not as a toast. The sheet stays
  open with everything as chosen.
- solo: `go({ kind: 'practice' }, { replace: true })` and call `restart(options)` on the solo session
  (core throws `TableError('setup')` when the rules do not fit; same inline line). If a
  practice game is in progress, a confirm dialog first: "Start fresh? Your current practice game will be
  cleared."
- The chosen mode and level are remembered per member and game (5.2).

### 4.5 Play surface layout

Portrait, 360–430 px wide. Top to bottom inside `Screen` (`scroll={false}`, `padded={false}`):

| Region | Height | Content |
|---|---|---|
| Header | platform `Screen` header (56 px) | back, title, menu button |
| Chip row | 24 px, hidden when empty | rules name or preset title; up to 2 rule chips then "+N"; Tide level; Head Start; stake; series. Scrolls sideways inside itself, never the page. |
| Banner | 0 or 48 px | a pending request, or the offline hold |
| View area | flexible, `min-h-0`, at least `layout.minViewPx ?? 328` | `def.View`, centred; 16 px side gutters are the View's to use |
| Caption strip | 28 px, always reserved | why-line, `say`, coach line or core's `notice`; during Catch-up, the step text |
| Turn bar | 44 px status row + 52 px button row (button row collapses when there is nothing to press) + bottom safe area | 4.10 |

At 360 × 640 this leaves **436 px** for the View area with the chip row and both bar rows showing
(640 − 56 − 24 − 28 − 44 − 52), and 460 px without chips. Treat 436 as a promise: some twenty Views are laid out against it
and several use all of it, so no row may grow in its normal state. The shell sets the CSS
variable `--table-view-h` on the View area with its measured height so Views can size boards with
`min(100%, var(--table-view-h))`. If the measured height is below `minViewPx`, the chip row is hidden
first, then the caption strip overlays the bottom of the View area. Each comes back only when the View would still have
`minViewPx` with it in place; otherwise the two would take turns for ever at some heights.

With `comfort.leftHanded` the primary and secondary buttons swap sides. Nothing else mirrors.

### 4.6 Proposals and the confirm policy

`propose(m, o)` is the single entry point. Steps, in order:

1. Ignore when `interactive` is false, except: if it is not my turn the caption shows the fitting line from 6.4,
   for example "It's Sam's go at the moment."
2. **Legality** (skipped for `layout.multiStep`, whose `legal` list may be only a sample; core's `play` still
   refuses what `apply` refuses): if `moveKey(m)` is not among the keys of `session.legal` (a `Set` built once per position),
   show `game.explainIllegal?.(view, m, me) ?? "That one's not on just now."` through `why`, and stop.
3. Compute the policy:
   `confirmPolicy({ live, cellPx: layout.cellPx, reveals: game.reveals?.(view, m) ?? false, multiStep: !!layout.multiStep, comfort })`
   where `live` is `session.partnerHere` in partner and team matches and always `true` in solo and tabletop. The same
   function is what `ViewProps.policyFor` calls. `o.direct` skips this step: commit.
4. Act on it:

| Policy | First `propose(m)` | `propose` of the same move again | Turn bar |
|---|---|---|---|
| `instant` | commit | — | no Play button |
| `instant-undo` | commit; the 3-second Undo chip shows while `session.canUndo === 'live'` (4.9) | — | Undo chip |
| `preview` | set `proposed = m`; send the ghost (rule below) | commit, if at least 350 ms have passed since the first call and `comfort.confirm !== 'always'` | **Play** (or **End turn** for `multiStep`, or `layout.primaryLabel`) and **Undo** |
| `explicit` | with `direct: true`: commit. Otherwise set `proposed = m`. | never commits (reveals are confirmed by the button only) | primary with the note "Can't be taken back" as a small second line inside the button |

With `layout.multiStep` a repeated proposal only replaces the first one, because a View proposes the whole turn on every
change. A View in which a second tap means "yes" passes `{ repeat: 'commit' }`, and the `preview` row above then applies.

Proposing a different move replaces the proposal. `cancel()` and the bar's **Undo** clear it.
`o.note` is kept with the proposal and passed to `session.play(m, { note })`.

`layout.primaryLabel` replaces both **Play** and **End turn**, also while the button is disabled for want of a
proposal; the function form is called with the shown `view` and `me` on each render.

**Ghost rule.** `session.sendGhost(move | null)` is called when the proposal changes, and with `null` on cancel and
unmount. Core limits the rate (5 a second), and drops ghosts of hidden-information games and of moves that reveal
something, so the shell calls it without conditions. `ViewProps.ghost` is `session.ghost`.

**Why-lines.** `why(line)` shows the line in the caption strip for 3.5 s, calls `haptics.light()`, plays
`sfx.play('tap', { pitch: 0.8 })` (never the error sound), and appends it to the live region. The same line
within 1 s is ignored. A new line replaces the old one. `say(line)` does the same without haptic or sound and
stays until the proposal or the position changes, or 6 s pass.

**Learner coach.** When `hints` is true, it is my turn, there is no proposal and nothing has been tapped for
6 s, the caption shows `def.coach?.(view, me)`, else the general line (6.5), once per position and at most three
times per match. `hints` is core's `useLearnerHints(game.id)`: comfort 'on', or 'auto' during my first three plays.

**Hint** (solo only). When the bot handle has `hint`, the menu of a practice game starts with "What would the Tide
do?" and the caption strip carries a small lamp button on my turn. Pressing it awaits `handle.hint(view, me)`; the
answer goes to `ViewProps.hint` and the caption shows one line of `def.bot.lines?.hint` ("A nudge from the Tide.").
It clears when I propose or commit. `null` or a rejection: "The Tide has no opinion on this one." An answer or a
rejection that comes after I have moved, undone or left is dropped without a word (an error named `BotCancelled` always
is). Never in partner or
team matches: it would be the phone playing your partner for you.

**Postcards.** In a partner match that is not live, with `TABLE_CAPS.notes`, a proposal shows a text link "Add a
postcard" at the right of the caption strip. It opens `promptDialog` (label "A line to go with your move", 80
characters, not required, placeholder from 6.7). The text is kept with the proposal as its `note`; the link then
reads "Postcard added" and opens it again. A View that has its own field passes `propose(m, { note })` instead, and
the link starts filled in.

### 4.7 Commit, hold, stale and offline

Core's `session.play` checks the move, writes it with compare-and-set, retries up to three times while the partner's
write did not concern it, and takes it back out if it cannot land. A move that reveals nothing is in `session.view` and
`justPlayed` **at once**; one that reveals something only when the server has it (Core §4.5 step 8). The shell adds
presentation only.

`commit(m)`:

1. Clear the proposal. Set `hold = 'committing'`; `interactive` is false; the primary button shows `loading` only
   if the write takes longer than 250 ms, so a normal move never flickers.
2. `const p = session.play(m, note ? { note } : undefined)`. The new `justPlayed.key` arrives with the next snapshot
   and becomes a batch (4.8). For a move that reveals nothing that is at once, so it animates while the write is in
   flight, in hidden games too. **When `game.reveals(view, m)` is true** (partner and team; solo writes are local) no batch
   may play before the result is `ok`: the status says "Playing…", the View sees `session.busy`, and the board stands
   still. The shell enforces this itself by gating the batch (`Batch.gated`), so it also holds while core still shows such
   moves early, and because a follow-up forced step can be the part that reveals.
3. Act on the resolved result; `session.play` never rejects. Every failure has a displayable `message`.

| Result | Behaviour |
|---|---|
| `{ ok: true }` | `hold = 'none'`; `haptics.light()`; `sfx.play('place')` unless `layout.ownSounds`. If `commitNo` differs from the batch's number (the partner's half of a `'both'` phase landed first), set `lastQueuedN` to it. |
| `stale` | Drop the optimistic or gated batch, cross-fade to `session.view` in 200 ms, clear the proposal, show `message`. No retry: core has already tried. |
| `illegal`, `not-your-turn`, `shelved`, `over` | As `stale`, with `game.explainIllegal?.(view, m, me)` in place of `message` when it returns a line. |
| `busy` | Ignore. The first write is still on its way. |
| `offline` | Drop the optimistic or gated batch; put `proposed = m` (and its note) back; `hold = 'offline'` with `heldAt = commitNo`; banner "You're offline. Your move will be ready to play when you're back." Primary becomes **Try again**; secondary **Undo** clears the hold. |

**Held move.** When `session.online` turns true, `commitNo === heldAt`, it is still my turn and the screen is still
mounted, `commit(m)` runs once by itself, after which the caption says "Back online. Move played." If the position has
changed meanwhile the hold becomes a normal proposal if the move is still legal, else it is cleared with the stale line.

A commit in flight blocks further proposals; taps during it are dropped silently. Leaving the screen with a held
move drops it: it was never written, and the lobby says "Your go" as before.

**Notices.** `session.notice` is shown once per `key` in the caption strip for 3.5 s with core's own `text`, then
`dismissNotice()`. Kinds `stale` and `offline` that follow my own `commit` are swallowed, because the table above has
already spoken. `shelved` also refreshes the phase.

### 4.8 The playback queue and Catch-up

The shell never shows `session.view` directly. It shows `shown`, which follows the session except while
batches are waiting to be animated. A **batch** is one commit.

```ts
interface Batch<S, E> { key: string; n: number; seat: Seat; by: MemberId | 'tide'; auto?: boolean; events: E[]; lines: string[];
                        note?: string; after: S | null }        // after null = ask stateAt(n) before it plays
interface PlayState<S, M, E> {
  shown: { view: S; n: number } | null;       // what the View renders; n = commit number of that position
  queue: Batch<S, E>[]; playing: Batch<S, E> | null; startedAt: number;
  pace: 'catchup' | 'live';
  lastQueuedN: number;                        // highest commit number already queued or shown
  doneKeys: string[];                         // justPlayed / catchUp keys already queued (last 8)
  proposed: { move: M; key: string; at: number; reveals: boolean; note?: string } | null;
  hold: 'none' | 'committing' | 'offline'; heldAt: number | null;
  lastRun: Batch<S, E>[] | null;              // kept for Replay
  earlier: number;                            // commits fast-forwarded in the current catch-up
  caption: { text: string; kind: 'why' | 'say' | 'coach' | 'notice'; until: number } | null;
}
```

The reducer (`playMachine.ts`) is pure; effects (session calls, timers, sound) live in `useTablePlay`.

**Where batches come from.** Three inputs, each handled once per key:

| Input | Batch or batches |
|---|---|
| a new `session.justPlayed` | One batch: its events, `by` me, the Tide or "auto", `n = commitNo`, `after = session.view` **captured in that render** (a fast Tide reply must not overwrite it). This is the only source in solo. |
| a new `session.catchUp`, and exactly one commit is new (`commitNo === lastQueuedN + 1`, no earlier partner batch still unseen) | One batch from `catchUp.events`, `lines` and `note`. No history read: this is every ordinary live move. |
| a new `session.catchUp` otherwise | `records = unseenRecords(await session.history(), me.id, catchUp)`, without those already queued (`n ≤ lastQueuedN` while mounted). One batch per record: `lines = events.map(session.describe)`, `after` from `session.stateAt(n)`, all asked for in parallel; the last one is `session.view`. |

`unseenRecords` (pure): from the end of the history walk back over records whose `by` is not me, or that the table played
for me (`auto`: such a reply is stored in the same write as my partner's move, and I have not seen it either), down to
`catchUp.from` when it is given, else until their events add up to `catchUp.events.length`; the whole trailing block when `truncated`. Numbers may have gaps, because an undone
commit's number is never reused; nothing may assume `n - 1` exists, and `stateAt(n - 1)` is still correct (core returns
the position after the latest commit at or before it).

**Start.** When the session first becomes ready:

- `session.catchUp` is null, or the mode is solo or tabletop: `shown = { view: session.view, n: commitNo }`,
  `lastQueuedN = commitNo`. A `justPlayed` that is already there is marked done, not played.
- Otherwise a catch-up starts: records as above, then `{ play, earlier } = planCatchUp(records)`, which keeps the
  **last 8 commits or the last 24 events, whichever is fewer commits** and counts the rest in `earlier`.
  `shown = { view: await session.stateAt(play[0].n - 1), n: play[0].n - 1 }`, and the kept records are queued.

`pace` is `'live'` when `catchUp.live`, else `'catchup'`. If the app was in the background for a while, core reports
the run as not live, and it gets the full Catch-up treatment.

**Loop.** While nothing is playing and the queue is not empty: take the next batch, set `playing`. The
batch ends when `onPlayed` has been called (or the watchdog fires) **and** the step's minimum dwell has
passed. Then `shown = { view: batch.after, n: batch.n }` and the loop continues. When the queue empties:
`shown.view = session.view`; `session.markSeen()` is called if any batch came from someone else (core itself
delays a live marker by 3.5 s so the undo chip is honest); a catch-up, if one was running, ends.

In solo, `markSeen()` on a finished game means "result looked at" and empties the slot. The shell therefore calls it
in solo only when the player leaves the finished game (result card actions, Back), never from the loop.

**Retraction and resync.** `notice.kind === 'retracted'` (core: "Sam took that one back."), or an empty queue with a
`session.view` that is not the same position as `shown.view` (compared with `canonicalJson`; this covers my own undo, a
granted take-back and the partner's half of a `'both'` phase): clear the queue, cross-fade to `session.view` in 200 ms,
set `lastQueuedN = commitNo`. `commitNo` stays where it was after an undo in partner matches and goes down in solo, so
it is never used to detect one.

**Both at once.** While `toMove === 'both'` and mine is not finished, the other side's commits are not animated:
`shown.view` moves to `session.view` at once, `lastEvents` is set, the caption says the line, and `interactive` stays
true, so my half-built turn is never interrupted. The commit that ends the phase animates normally.

**Pace.**

| Pace | Minimum dwell per step (at 1×) | Chrome |
|---|---|---|
| `catchup` | 600 ms for runs of up to 4 steps, 520 ms for 5–6, 450 ms for 7–8 (`dwellMs`) | Catch-up bar (below) |
| `live` | 0 (the View's own 250–350 ms animation is the step) | none; a soft `sfx.play('slide', { volume: 0.6 })` when a batch from the partner or the Tide starts (not with `ownSounds`) |

Speed setting: 0.5× doubles the dwell, 2× halves it. With speed `off` or reduced motion the dwell is fixed
at 700 ms per step so the caption can be read, the View is expected to cross-fade, and Skip is still
offered.

**Catch-up bar.** During a catch-up the caption strip and the turn bar's status row are replaced by:
the mover's `OtterAvatar` (or `TideMark`), the current step's first line ("Sam drops a disc in column 4";
a second line if the commit has more, then "+2 more"), step dots (a counter "3 / 8" above 6 steps), and a
**Skip** button (44 px). Tapping the board also skips. If `earlier > 0`, the first step is preceded for
900 ms by "Earlier: 5 more moves" (they are in the move log). Skip: clear the queue, set `shown` to the
session's position, call `markSeen()`, end the catch-up.

**Postcard.** When a batch with a `note` finishes, a postcard bubble slides in above the caption strip
with the mover's otter and the text. It stays until I tap it, propose a move, or 6 s pass. During a
catch-up the loop waits 1.2 s on a postcard before the next step. If the commit it came with is not played (its events are
hidden from me, or it is too far back), it comes with the last one of theirs that is.

**Replay.** After a catch-up (and whenever the newest commits were not mine) the status row shows a replay
icon button, label "Watch that again". It replays `lastRun` (or, after a reload, the trailing block of
history records not made by me; the button is hidden if there are none, for example 60 days on) through the same
path without calling `markSeen`. It disappears when I commit.

**Timeouts.** Every `history()` and `stateAt()` call in this section is raced against 1,200 ms. On timeout
or rejection, or when the history is empty, the queue is dropped, `shown` jumps to the session's position, and
`catchUp.lines` (at most three, then "+4 more") are shown as a short list in the caption
area for 2.5 s ("While you were away: Sam rolls a six and a four · Sam moves two checkers"). A `catchUp.note` appears as the
postcard all the same, and Replay is offered once the history has arrived. The match stays playable.

**Auto-played moves.** Core plays a compulsory move for me 600 ms after the table is quiet (comfort "Play forced
moves for me"); it arrives as `justPlayed.by === 'auto'`, is animated like any other, and core's `forced` notice
says "Only one move there, so the table played it for you." Core waits while `catchUp` is open, so a forced move
never starts during a replay. When my partner's phone plays it for me in the same write as their move, it comes as the
second batch of that run, and the shell says the same line. Core does not know
about a proposal, so Views should not offer a preview of a lone move.

**End of game.** When the queue empties, `session.phase === 'over'` and `session.busy` is false, wait 600 ms, then
show the result card (4.12). Celebration effects run only if the final batch was played during this mount.

### 4.9 The undo ladder and requests

The turn bar's secondary action, by priority:

| Condition | Secondary | On press |
|---|---|---|
| a proposal or a held move exists | **Undo** | `cancel()` (local only) |
| `canUndo === 'live'` and my last commit went through `instant-undo` | Undo chip with a ring that drains over 3 s from the commit | `session.undo()`; on `false`: "Too late for that one. Sam's seen it." |
| `canUndo` is `'free'` or `'live'` | **Take it back** | `session.undo()` at once, no dialog; caption "Taken back. Nobody saw a thing." (solo: "Taken back.") |
| `canUndo === 'ask'`, no request open | **Oops…** | `session.askTakeback()`; the banner below appears |
| `canUndo === 'no'` and my last commit in this visit was a reveal | disabled button "Can't be undone", shown for 4 s | — |
| otherwise | none | |

Requests render in the banner region from `session.asking`:

| Who sees it | Take-back | Draw |
|---|---|---|
| the asker (`mine`) | "Asked Sam for that one back." **Never mind** | "Draw offered. Play carries on meanwhile." |
| the other partner | "Robin would like that last move back." **Sure** / **Play on** | "Robin wonders: call it a draw?" **Shake on it** / **Play on** |

The answer buttons call `answerTakeback(bool)` / `answerDraw(bool)`; **Never mind** calls `answerTakeback(false)`,
which core accepts from the asker too. A request never blocks play: whoever is to move may move, and core closes the
request with it. A "no" arrives at the asker as core's `declined` notice; a granted take-back shows as a resync (4.8)
plus the caption "Sam gave it back. Go again."; an agreed draw goes straight to the result card. There is never a
limit on take-backs, and no count of them is shown in v1 (R4).

### 4.10 Turn bar

Status row (44 px; it may grow with large text): my side on the left, the other side on the right, the status text between them.
Each side: avatar (32 px; `Avatar` with presence dot for a member, `AvatarPair` for the couple's seat in
team mode, `TideMark` for the bot), display name (truncated at 12 characters), and the score as a numeral
in the display font. Scores default to `game.scores?.(shown.view)`, so they change with the animation and not before it; `scores`
overrides them; when neither exists
the score slot is empty. The side to move has a ring around the avatar **and** a small paw marker before
the name **and** the status text, so the turn is never shown by colour alone.

Status text, first matching row wins:

| Condition | Status |
|---|---|
| `phase === 'loading'` | a `Skeleton` line |
| `hold === 'offline'` | "Waiting for signal" |
| `hold === 'committing'` | "Playing…" |
| `phase === 'shelved'` | "On the Back Shelf" |
| `phase === 'over'` | the result headline's short form ("Went to Sam", "Drawn", "You two won") |
| a proposal exists | "Happy with that?" |
| `phase === 'play'`, `toMove === 'both'` | `layout.bothStatus` with `{name}` filled in, else "Your go. Sam's setting up too." |
| `phase === 'play'` | "Your go" |
| waiting, the Tide to move | `def.bot.lines?.thinking[level][commitNo % 3]`, else "The Tide is having a think…". The `TideMark` gets `thinking`, the View area `aria-busy`. |
| waiting, `toMove === 'both'` and mine is in | "Yours is in. Sam's is still to come." |
| waiting, team mode, partner's turn of ours | "Sam's go for the two of you" |
| waiting, partner in the match | "Sam's go · Sam's here" |
| waiting | "Sam's go. We'll let you know when it's yours." |

Button row (52 px; buttons 48 px tall; the primary takes two thirds of the width):

| Phase | Primary | Secondary |
|---|---|---|
| play, proposal, policy `preview` | **Play** (`layout.primaryLabel` if set; **End turn** for `multiStep`) | **Undo** |
| play, proposal, policy `explicit` | the same label, with the note "Can't be taken back" as a second line (12 px) inside the button, so the row keeps its height | **Undo** |
| play, no proposal, `multiStep` | **End turn** (or `primaryLabel`), disabled | per 4.9 |
| play, no proposal | none | per 4.9 |
| waiting | none | per 4.9 |
| hold offline | **Try again** | **Undo** |
| shelved | **Bring it back** (`session.unshelve()`) | none |
| over | **See the result** (re-opens the result card if it was dismissed) | none |

The row is not rendered when both slots are empty. In tabletop mode the bar sits at the bottom for the
acting seat; the far side's name and score are rotated 180° at the top edge of the View area.

### 4.11 Menu

`TableShell` shows a menu button (label "Game menu") that opens the platform `Menu`. Default items from
`TableGameScreen`, in order; `menu` passed by a custom layout is appended after "Move log".

| Item | Shown when | Action |
|---|---|---|
| How to play | always | `RulesSheet` |
| Rules for this game | the match has non-default rules or a rules name | `OurRulesSheet` in `view` mode with the match's rules |
| Comfort | always | `ComfortSheet` with `def.comfort` |
| Move log | always | `MoveLog` sheet |
| Chat with Sam | partner or team, paired | `nav.open('us-chat')` |
| Offer a draw | `session.canOfferDraw` | `confirmDialog`: "Offer Sam a draw?" → `session.offerDraw()` |
| Call it | partner or team, active | `confirmDialog` (danger): "Call it here? This one goes to Sam. Well played either way." (team: "Call it? The Tide takes this one.") → `session.resign()`. When either partner has made fewer moves than core's `payFor(game, session.presetId).minCommitsEach` (in team mode half
of it, rounded up; counted from `history()`, without automatic ones), core records no result, and the body reads "It's early days, so this one just gets put away. Nobody takes it." |
| Put it on the Back Shelf | partner or team, active | `confirmDialog`: "Put this game on the Back Shelf? It keeps its place, and either of you can bring it back." → `session.shelve()`, toast "On the Back Shelf.", go to the lobby |
| What would the Tide do? | solo, the bot has `hint`, my go | 4.6 |
| Start over | solo | `confirmDialog`: "Start fresh? This practice game will be cleared." → new-match sheet in solo mode |
| Fair Shake | the match is over and the game uses a seed (`session.fair.words.length > 0`) | `FairShakeCard` in a sheet |

Every confirm dialog uses the platform `confirmDialog`; destructive wording never says forfeit, abandon or
quit.

### 4.12 Result card

Shown when `phase === 'over'` and the queue has drained. A card that rises over the lower 60–70 % of the
screen (the final position stays visible above it; the View keeps its winning marks). It can be dismissed
by swiping down or **Look at the board**, and reopened from the turn bar.

Contents, top to bottom:

1. Both sides' avatars with final scores as numerals; a small laurel of kelp (original SVG) on the winner's
   avatar, taken from `outcome.winner` and **never from the higher score** (in some games the lower score wins);
   nothing on a draw; both avatars together under one laurel for a duet (`outcome.kind === 'together'`), with one to
   three small shells for tiers 1 to 3.
2. **Headline and sub-line** from `resultHeadline` (pure; 6.2). The text is built from names, not "you",
   so **both phones show the same words**. The variant is picked by a hash of the match id, so it is
   stable across phones and reloads.
3. **Itemised score** (`lines`, from `def.scoreLines`): a two-column table using the `ScoreSheet` look,
   read-only, with a totals row. Lines with `cards` show the label only (card art belongs to the game's
   `children`).
4. **Luck report** (`luck`, computed once from `history()` and `fair.finalState ?? view`): the headline in the display font and up to four lines "label · mine · theirs ·
   expected". Hidden when `luck` is null.
5. **Feats** (`feats`): up to three chips with a star glyph; more collapse into "+N".
6. **Reward line**, from the match's `ResultRecord` (found in `useResults({ game })` by `matchId`): when `rewarded`,
   "Shells for you both, the same whoever took it."; when `passport` too, "New stamp: Reversi is in your Table
   Passport." Omitted otherwise, and in solo. No amounts: core grants them and the app's purse shows them (R6).
7. `children` (a game's own reveal: both fleets, the secret code, final hands).
8. Actions: **Rematch** (primary) calls `session.rematch()` and opens the returned match; the sub-label
   says who starts ("Robin starts this time", from `nextStarter(record)`; left out with `hideWhoStarts` or without a
   record). **Back to the games** (secondary) goes to the lobby.
   Text buttons: **Look at the board**, **Fair Shake** (when seeded).
   Solo: primary **Play again** (same level), secondary **Change level** (opens the new-match sheet).
   Team: primary **Rematch**, with the level in the sub-label.
   If `session.rematchId` is set, the primary reads **Join the rematch** and opens it. If both tap at the same moment,
   core gives both the same match. A Head Start is never carried over silently: the sub-label becomes "Head Start
   again?" with a `Checkbox`, unticked, when the finished match had one.

A match that ended because someone called it (`outcome.reason === 'called'`) shows the `called` tone and no luck
report. A match ended by an agreed draw (`reason === 'agreed'`) shows "You shook on a draw." A match put away before
it counted (`session.calledOff`, no outcome) shows a small card in the `off` tone: "Put away early", "It didn't get
far enough to count. The table's free again.", with **New game** and **Back to the games**; no score, no effects.

Effects (once, and only when the final batch was played during this mount): winner or winning team:
`celebrate('confetti')`, `sfx.play('win')`, `haptics.success()`. The other partner: `sfx.play('tap')` and a slow
settle of the card, no confetti, no "lose" sound. Draw or duet: `sfx.play('success')`, plus `celebrate('stars')` on
both phones for a duet of tier 3. New passport stamp: `celebrate('shells')` 900 ms later. Loss to the Tide:
`sfx.play('pop')` only. `ResultCard` runs them when its `celebrate` prop is true.

### 4.13 Rules, Our Rules and Comfort sheets

**RulesSheet.** A pager over `pages` (3–6; with fewer than 3 or more than 6 it still renders and warns in
development). Each page: title in the display font, the `demo` in a 328 × 200 px inset card (only the
current page's demo is mounted), then the body rendered from `rulesBlocks`. Navigation: swipe, **Back** /
**Next** buttons (44 px) and page dots; the last page's **Next** reads **Got it**. With `honourLine`, the
last page ends with a boxed line: "The table keeps secrets on your honour: it never shows you your
partner's cards, and after the game you can check every shuffle and roll." When the game has a bot the
last page also carries: "The Tide plays from its own seat: it sees only what you would see there, uses the same dice
and the same deck, and never peeks." `onOurRules`, when given, adds a text button "Our Rules" on the last page. `TableGameScreen` passes
`honourLine = catalogEntry(id).hidden`.

**OurRulesSheet.** Three modes:

| Mode | Used from | Behaviour |
|---|---|---|
| `save` (default) | lobby rules card, lobby menu | Edit and save the Raft's default. Footer: **Save as Our Rules**; calls `onChange(rules, name)` with the name field's value (or the previous name). The caller persists with `useOurRules(...).save`. |
| `pick` | new-match sheet "Tweak…" | Footer: **Use for this game** → `onChange(rules)`; a checkbox "Also save as Our Rules" makes it `onChange(rules, name)`. |
| `view` | in-match menu | Read-only list with the line "Set when this game began." No footer action. |

Layout: a row of preset chips (tapping one loads `{ ...defaultRules(specs), ...preset.rules }` into the
form); then one row per `RuleSpec`: `toggle` → `Switch` with label and help; `choice` → `SegmentedControl`
for up to 4 options, `Select` above that; then "Name your rules" (`TextField`, 24 characters, placeholder
from core's `RULE_NAME_IDEAS`, picked by day). Rows whose value differs from the spec default carry a small "ours" tag. A
**Reset to classic** text button restores defaults. Two phones: the saved document is shared and
last-write-wins; if `useOurRules` returns different rules underneath an open sheet in `save` mode, a line appears, "Sam just changed
these", with **Load theirs**; nothing is overwritten silently until Save is pressed. Matches in progress
keep the rules they started with.

**ComfortSheet.** Reads and writes `useComfort()`; every change is saved at once (merge write) and applies
immediately to the match underneath. Groups:

| Group | Controls |
|---|---|
| Moves | "Confirm my moves": Auto / Always / Never (`confirm`) with the help line "Auto asks when you're playing at your own pace and skips it when you're both here." · "Drag pieces" (`drag`) · "Play forced moves for me" (`autoForced`) · "Learner hints": Auto / On / Off (`learnerHints`) |
| Pace | "Animation speed": 0.5× / 1× / 2× / Off (`speed`) |
| Hands | "Left-handed layout" (`leftHanded`) |
| Cards (only when `cards`) | "Four-colour suits" (`fourColourSuits`) · "Large corner numbers" (`largeIndex`); with the object form only the toggles that are `true` |
| Look (one row per `looks` entry, then `extra`) | a swatch picker (radio group, 56 px swatches, label under each) writing `pieceStyle`, `boardTheme`, `cardBack` or `diceSkin` |

Footer note: "These are yours alone. Sam's table can look different." Sound, haptics and reduced motion
are device preferences in the app's settings; the sheet links there with one line and does not duplicate
them.

### 4.14 Small parts

Each "later" item named in the module brief ships in v1 in a **small form** that is real and useful, and
gains its **full form** later. Nothing is a placeholder.

| Part | Small form (v1) | Full form (later) |
|---|---|---|
| `MoveLog` | Sheet listing every commit from `history()`, read when the sheet opens, oldest first, with the mover's avatar, the `describe` lines and any postcard; auto-scrolled to the newest; 60 rows at a time with "Show earlier". Empty history: "The moves of this one have been tidied away. The result is safe." The polite live region (visually hidden, always mounted in `TableShell`) receives each line as its batch starts playing. | Long-press (500 ms) a commit to pin one of the eight reactions (6.6) with `session.react`; reactions show on the row and pop on the board during the partner's Catch-up at that step. |
| Postcards | A `note` on a batch is displayed (4.8), and "Add a postcard" writes one (4.6). | Small stationery: six original card backs to choose from. |
| `FairShakeCard` | The four sea words, a **Check it** button calling `fair.verify()`, and a result line: "Every shuffle and roll checks out. 37 moves replayed." or "This game didn't replay cleanly on this phone. The result stands; try again when you're both online." `children` render below. | Roll and draw list with expectation bars; a diagram of how the seed makes a roll. |
| `Curtain` | Full-screen cover (everything beneath is `aria-hidden` and not painted): "Pass the phone to Sam", their otter, and a button "I'm Sam. Show my hand" that needs a 600 ms press-and-hold. | Used by tabletop mode once `'tabletop'` is in `SHELL_MODES`; a rotate-the-phone hint. |
| `HeadStartOffer` | One row: a `Switch` "Head Start for Robin" (the trailing partner per `headToHead(...).lopsided`) and a `Select` of `def.headStarts` labels. Calls `onAccept({ forSeat, optionId })` or `onClear`. Renders nothing when there are no options or no lopsided run. Header chip text: "Head Start: Robin, 2 corners". | An illustrated offer card, and an inbox request so the trailing partner accepts it rather than the creator choosing. |
| `SeriesChip` | "Best of 5 · Sam 2 – 1 Robin" from `useSeries(seriesId)`; nothing when the id is missing or unknown (always so while `TABLE_CAPS.series` is false). | Tap opens the series sheet; a best-of picker in the new-match sheet; a "Make it best of three?" offer on the result card. |

Other small parts, complete in v1:

- **`StakeChip`**: a handshake glyph and the text, truncated to 22 characters; tapping opens a dialog with
  the full line and "A friendly stake. Words only." Renders nothing when `text` is empty.
- **`ScoreSheet`**: two score columns under the two names. Rows are 32 px tall, or 44 px when pickable.
  A row is pickable when `onPick` is given and `open?.[pickColumn]` is true: it shows the offered value in
  the muted style with a dashed outline, `picked` highlights the chosen row, and tapping calls
  `onPick(rowIndex)`. Filled cells use the display font. `hint` is a muted third line under the label.
  The totals row is sticky at the bottom of the sheet's own scroll area. It is a real `<table>` with
  column headers for screen readers.
- **`RaceTrack`**: two lanes, 328 × 56 px, from 0 to `target`. Each side's marker has its own shape (a
  filled circle with a dot; a rounded square with a ring) as well as its colour; `previous` draws a faint
  trailing marker. `marks` draw labelled ticks ("91"). Each lane ends with the numeral "87 / 121". Markers
  slide in 300 ms (cross-fade under reduced motion). `trackLayout` clamps scores to `[0, target]` and keeps
  two markers at the same score from overlapping (they are in separate lanes).
- **`TideMark`**: three stacked wave curls in a circle, drawn in SVG with `currentColor` and the `primary`
  token; `thinking` makes the curls roll gently (2 s loop; static with a "…" under reduced motion);
  `level` adds one, two or three small dots under the mark. It is never an otter.

### 4.15 States defined once

| State | Where | What is shown |
|---|---|---|
| Lobby loading | first cache read (milliseconds) | three `Skeleton` rows while `useTableMatches().loading`. No spinner for sync. |
| Lobby empty | no matches and no results | `EmptyState`: title "The table's set", body "Start a game with Sam. One move now, the reply whenever.", action **New game**. With a bot, the practice card is below. |
| Not paired | lobby and new-match sheet | Empty-state body becomes "Practise against the Tide while your other half is on the way." Partner and team are a `PartnerGate`. |
| Match loading | `session.phase === 'loading'` | the play surface with a `Skeleton` square in the View area and a skeleton status line; no buttons. |
| Preparing Catch-up | waiting on `history` / `stateAt` (up to 1.2 s) | the same skeleton square with the caption "Sam made a move…". The newest position is never flashed before the replay. |
| Match missing | `session.phase === 'missing'` | `EmptyState`: "That table's been cleared away", body "It may have been finished on another phone.", action **Back to the games**. |
| Match error | `session.phase === 'error'` | `EmptyState`: "The table wobbled", body `ERROR_TEXT[errorKind]` from core, actions **Put it away** (`session.resign()`, the one call that works here, then the lobby) and **Back to the games**. `session.view` is undefined, so `def.View` is not mounted. |
| Stale commit | 4.7 | core's line in the caption; the board shows the latest position |
| Offline, partner match | `session.online === false` | cached position is shown and readable; a move is held as in 4.7; the banner says so. The menu's Offer a draw, Call it and Shelve are disabled with the sub-label "Needs a connection". |
| Offline, practice | — | no banner; everything works. |
| View crashed | an error thrown by `def.View` | a local error boundary around the View area: "This board tripped over something. Nothing's lost." with **Reload the board**; the turn bar and menu stay usable. |
| Bot unavailable | `def.bot.connect()` throws | practice and team are hidden for this visit and the practice card says "The Tide is out just now." |
| Shelved | `session.phase === 'shelved'` | board visible and non-interactive; status "On the Back Shelf"; primary **Bring it back** for either partner. |

---

## 5. Data model

### 5.1 What the shell stores

No collections, no sealed documents, no channels, no presence of its own. Everything two phones share about a match
lives in core's documents, written by core with compare-and-set. The shell keeps:

| What | Where | Shape | Scope |
|---|---|---|---|
| Last choices | `useMySetting('table-shell-kit.last', {})` | `Record<gameId, { mode?: TableMode; level?: BotLevel }>` (5.2) | mine, synced across my own devices, hidden from my partner |
| `PlayState` (4.8) | reducer in memory | shown position, queue, proposal, hold, caption | this mount |
| Open sheets, move log page, coach counters | component state | — | this mount |
| "Reached from inside" counter | module variable | number | this page load |

### 5.2 Preferences

```ts
type LastChoices = Record<string, { mode?: TableMode; level?: BotLevel }>;
const LAST = 'table-shell-kit.last';
// example value: { "table-reversi": { "mode": "partner" }, "table-four-in-a-row": { "mode": "solo", "level": "surge" } }
```

Written once per created match, as a merge over the latest value (`{ ...last, [game]: { ...last[game], mode, level } }`);
`level` only when the mode has one. A stored mode or level that is no longer offered is ignored, not repaired.
Comfort belongs to core (`useComfort`), Our Rules to core (`useOurRules`).

### 5.3 What the shell reads and writes through core

| Core call | Used for | How it is written (by core) |
|---|---|---|
| `useTableMatches({ game, status: 'active' })` | lobby rows, the table cap | read-only |
| `useResults({ game })`, `headToHead` | record line, finished rows, result card, lopsided check | read-only |
| `useOurRules(game, specs)` | rules card, sheets, default rules | last-write-wins |
| `useComfort()`, `useLearnerHints(game)` | everything | merge write to my own document |
| `createTableMatch`, `session.rematch` | new match, rematch | one batch; the rematch id is deterministic, so two taps make one match |
| `session.play`, `undo`, `askTakeback`, `answerTakeback`, `offerDraw`, `answerDraw`, `resign`, `shelve`, `unshelve` | the turn bar, banner and menu | compare-and-set, retried by core while still valid |
| `session.markSeen()` | end of the queue | merge write to my own marker |
| `session.sendGhost()` | considered moves | channel, never stored |
| `useSoloSession(game, 'main', { bot })` | practice | private document, written locally first, works offline |

Conflict rules seen by a player are in 4.7. Growth: nothing here grows; `last` has one small entry per game (28 at most).

### 5.4 Requirements on core

"Built" means checked in the code. The rest are requests with a behaviour that works today; none blocks v1.

| # | Need | State | Until then |
|---|---|---|---|
| R1 | A session whose `view`, `justPlayed`, `catchUp`, `notice` and `busy` change together in one snapshot | built | — |
| R2 | `catchUp.from`: number of the first commit in the unseen run | request | `unseenRecords` works it out from the event count (4.8) |
| R3 | Open requests on the session (`asking`) and on list rows (`ask`) | built | — |
| R4 | Take-back counts per partner on the session (stored already as `oops`) | request | not shown |
| R5 | `history()` cached between calls, `stateAt(n)` at any number including gaps | built | — |
| R6 | Amounts granted for a match, `rematchId` | `rematchId` built; amounts requested | reward line without numbers (4.12) |
| R7 | `MatchSummary.unseen: boolean` | request | rows say "Your go" without a "new" mark |
| R8 | A read-only look at a practice slot, `useSoloSummary(game, slot)` | request | `useSoloSession` with `idleBot`. Known wart: a compulsory move of mine may be auto-played while the lobby is open. |
| R9 | `stablePlayers` exported from the index | request | mirrored in `seatOfMember`, tested against a created match |
| R10 | `updatedBy` / `updatedAt` from `useOurRules` | request | "updated by Sam" is left out |
| R11 | Moves that reveal stay out of `view` and `justPlayed` until the server has them (Core §4.5 step 8) | specified, not built | the shell's own gate (4.7) gives the same result on screen |
| R12 | `payFor(game, presetId)` for weight and floor (Core §3.7) | specified, not built | `catalogEntry(game).minCommitsEach`; only the "early days" sentence can be wrong, for Go's First Catch |

File them as one request, `docs/requests/table-shell-kit--core.md`, when building.

---

## 6. Content

All words live in `copy.ts` as typed constants, so a test can check lengths and banned words. Tone: a friend at the
same table. Short, specific, never a scoreboard, never about how long anyone took. `{a}` is the winner or the person
acting, `{b}` the other partner; names, never "you", wherever both phones show the line. No line contains: lose,
lost, loser, beat (except of the Tide), forfeit, abandon, quit, resign, finally, still waiting, streak, days since.

| Set | Quantity (v1) | Max length |
|---|---|---|
| Stake placeholders (6.1) | 24 | 60 |
| Result headlines (6.2) | 6 per win tone, 4 per other tone | 40 |
| Result sub-lines (6.2) | 6 per win tone, 4 per other tone | 70 |
| Statuses and captions (6.3) | about 45, all quoted in section 4 | 60 |
| Not-your-turn lines (6.4) | 6 | 60 |
| General coach lines (6.5) | 8 | 70 |
| Reactions (6.6) | 8, from core | — |
| Postcard placeholders (6.7) | 16 | 60 |
| Tide lines (6.8) | 3 fallback thinking lines, 3 level lines | 60 |

### 6.1 Stake placeholders (`STAKE_IDEAS`)

Small favours that cost nothing and suit any couple. Never money, chores as punishment, bodies, or Shells and Pearls.
The sheet shows one, picked by day and game, and an "Another idea" text button steps through them; tapping the
placeholder's chip fills it in.

- "Whoever takes it picks tonight's film"
- "One cup of tea, delivered to the sofa"
- "The good blanket until bedtime"
- "First shower tomorrow"
- "A story from before we met"
- "Winner names the next plant"
- "The comfy hoodie, one day"
- "One song, sung out loud, no skipping"
- "Choice of the Sunday walk"
- "The last biscuit in the tin"

### 6.2 Result words (`RESULT_COPY`)

`resultHeadline` picks headline and sub-line separately with `hash(matchId + 'h') % n` and `hash(matchId + 's') % n`,
so both phones and every reload agree. "short" is the turn bar form.

| Tone | When | Headlines (examples) | Sub-lines (examples) | Short |
|---|---|---|---|---|
| `win` | partner match with a winner | "This one goes to {a}." · "{a} takes the table." · "{a} has it." · "Chalk one up for {a}." | "Well played, both." · "{b} made that a proper game." · "The otters would like another." · "Close enough to argue about over dinner." (only when `margin` ≤ 10 % of the higher score) | "Went to {a}" |
| `draw` | `draw`, any reason but agreed | "All square." · "Nobody budged." · "Even stevens at the table." | "That takes two." · "Same again?" | "Drawn" |
| `draw` | agreed | "You shook on a draw." | "Honours even." | "Drawn" |
| `called` | `reason === 'called'` | "{b} called it. This one goes to {a}." | "Well played either way." · "The table's free again." | "Went to {a}" |
| `together` | duet, tier 0 | "Not quite this time." | "The two of you made {score}. The sea will wait." | "Together · {score}" |
| `together` | tier 1, 2, 3 | "You did it together." · "Now that was teamwork." · "The whole cove is talking." (one set per tier) | "{score} between you." | "Together · {score}" |
| `win` | team beat the Tide | "You two turned the Tide." · "High water, dry feet." | "Same side suits you." | "You two won" |
| `tide` | the Tide won, team or solo | "The Tide comes in." · "The Tide takes this one." | "It goes out again, too." · "It was only at {level}." | "The Tide's" |
| `win` | solo, I won | "You turned the Tide." | "On {level}, no less." | "Yours" |
| `off` | `calledOff` | "Put away early." | "It didn't get far enough to count. The table's free again." | "Put away" |

A stake adds a line under the sub-line in every tone with a winner: "On the table: the last biscuit in the tin." It never
says who owes what.

### 6.3 Statuses, captions and toasts

Exactly the strings quoted in section 4; section 4 is the reference for when each is shown. Where core has its own
sentence (`session.notice.text`, `PlayResult.message`, `TableError.message`, `ERROR_TEXT`), core's text is shown as it
is and not reworded here.

### 6.4 Not your turn (`NOT_YOUR_TURN`)

Shown when a View calls `propose` or the board is tapped off-turn; index = taps in this visit modulo 6, so repeated
tapping gets a small answer rather than the same line.

1. "It's {a}'s go at the moment."
2. "Hands off the driftwood. {a}'s thinking."
3. "Have a plan ready. {a}'s up."
4. "Nice idea. Hold on to it for your go."
5. "The otters say {a} first."
6. "Admiring the board is allowed."

For the Tide: "The Tide's having its go." With a replay available, every second line is "Fancy watching that move again?"

### 6.5 General coach lines (`COACH`)

Used when the game has no `def.coach` line for the position. Picked by `commitNo % n` within the group.

- Tap games: "Tap a spot to try it. Nothing counts until you press Play." · "The dots show where you can go."
- `multiStep`: "Build your turn a step at a time. End turn seals it."
- Live: "Taps count at once when you're both here. Undo has three seconds."
- After an `explicit` preview: "This one shows something new, so it can't be taken back."
- First practice game: "The lamp asks the Tide what it would do."
- After a first async move: "That's it. Put the phone down; we'll say when it's your go."
- First match with hidden cards: "Your cards are only on your phone's screen."

### 6.6 Reactions

Core's eight `REACTIONS` (heart, wow, laugh, clap, ouch, think, cheeky, otter) with core's labels. v1 displays any
reaction already present on a record in the move log; adding one is the full form of `MoveLog` (4.14).

### 6.7 Postcard placeholders (`POSTCARD_IDEAS`)

"I've been planning that since breakfast" · "Don't look too closely at the left side" · "This is a trap. Or is it?" ·
"Played from the bus" · "Your go, sleepyhead" · "I regret this already" · "For you, with love and menace" ·
"The otter told me to" · … (16). Placeholders only: the text sent is always the person's own.

### 6.8 The Tide

Fallback thinking lines, when the bot kit's are not supplied: "The Tide is having a think…" · "The Tide rolls it
over…" · "The Tide is finding its line…". It never taunts, never apologises, and is never called a person.

---

## 7. Rewards, notifications, activity feed, stats

The shell grants nothing, notifies nobody, posts nothing and records no stats. Core's result pipeline does all four,
once per match, from whichever phone gets there. What the player sees and who produces it:

| Moment | Produced by core | What the shell adds |
|---|---|---|
| A rewarded partner match ends | 4 × weight Shells each (the same for both), 5 × weight Bond XP; one feed line; stats for each | the reward line without amounts |
| First rewarded partner result of a game | passport stamp: 10 Shells each, 1 Pearl | "New stamp…" line and `celebrate('shells')` |
| A duet, or a match called before the commit floor | 2 or 4 Shells each; nothing for one that was put away early | tone `together` or `off` |
| A finished practice game | 1 Shell, at most 5 a day | nothing: no counter, no "2 of 5 today" |
| My move hands the turn over | one "Your turn" notification with a link `?m=<id>` | opens that link (4.1) |
| Draw or take-back request | an inbox item, never a push | the banner (4.9) |
| Head Start used | the result is counted apart from the plain record | "(+3 with a Head Start)" in the record line |

`def.feats` reaches core through `useTableSession(..., { feats: def.feats })`. The result card computes the same feats
locally for display only. Forgetting to pass them is a bug no player would report, so a unit test covers it.

---

## 8. Juice and delight

### 8.1 The first thirty seconds

Second 0: the lobby is already drawn from the cache; "The table's set", two otters either side of an empty board
outline, one big **New game**. Second 3: the sheet rises with everything chosen already (With Sam, Classic, Flip for
it), so the thumb only has to press **Set the table**. Second 5: the board slides up 24 px and settles (260 ms), the
two avatars take their seats from the left and the right (180 ms each, 60 ms apart), a coin-sized shell flips once in the
status row and lands on whoever starts. Second 8: the legal spots breathe once and the first coach line appears if nothing
is tapped. The first move goes down with a knock and a small tick in the hand. "Sam's go. We'll let you know when it's yours."

### 8.2 After a month

The lobby has become theirs: the record line, a handful of discs, "Our Rules: Kitchen-table rules" preselected, a stake
from last week's film night still readable on a finished match. Opening a waiting game is a small present: the partner's
otter leans in, makes the move, the postcard lands. Headlines rotate, coach lines have gone quiet, animations run at the
speed each of them likes. Nothing nags, and an unfinished match from three weeks ago looks exactly as welcome as today's.

### 8.3 Motion, sound and touch

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Turn passes to me | the paw marker hops from their name to mine (240 ms) | `notify` at 0.4 only in a live match | `haptics.light()` in a live match |
| Preview set | **Play** grows from 0.96 to 1 (140 ms) | — | — |
| My commit lands | the View's own | `place` (not with `ownSounds`) | `haptics.light()` |
| Partner's or the Tide's move starts | the View's own | `slide` at 0.6 (not with `ownSounds`) | — |
| Undo or a granted take-back | 200 ms cross-fade | `whoosh` | `haptics.light()` |
| Forced move played for me | the View's own | `tick` | — |
| Postcard arrives | slides in 220 ms, tilts 2° | `pop` | — |
| Illegal tap | the caption nudges 4 px | `tap`, pitch 0.8 | `haptics.light()` |
| Curtain lifts | parts from the middle, 320 ms | `flip` | — |
| Match ends | card rises 320 ms, score counts up over 500 ms | 4.12 | 4.12 |

### 8.4 Otters

- In a partner match both otters sit in the turn bar. The one to move looks `calm`, the other `happy`; when both are in the
  match and one is considering a move the waiting one leans 3° toward the board.
- During Catch-up the mover's otter fills the left of the bar at 44 px and blinks between steps.
- Ending: winner `excited`, other `happy`, never `worried`. Draw: both `love`. Practice against the Tide: mine is `calm`,
  and `happy` whatever the result.
- A tap on the partner's avatar shows a small name tag: "Sam · here now" or just "Sam". No "last seen".

---

## 9. Accessibility and settings

- **Everything by touch or key.** Sheets, pager, bars and rows are ordinary focusable controls from the UI kit. Boards
  bring their own keyboard support; the shell adds: `Escape` = `cancel()` when a proposal exists; `Enter` on a focused
  View cell is the View's; no other shortcuts.
- **Live region.** One polite `role="log"` in `TableShell` gets each batch's lines as it starts, why-lines, notices, and
  "Your go" when the turn arrives. During a Catch-up of more than 4 steps the lines are joined into one announcement so a
  screen reader is not flooded. Thinking is announced only after one second.
- **Focus.** When Catch-up ends, focus goes to the View if it was in the bar; when a proposal appears, focus is *not*
  moved (the bar announces "Happy with that? Play or Undo."). The result card takes focus on its headline and gives it back
  to **See the result**.
- **Not by colour alone.** Turn = ring + paw + words; form discs carry initials; race markers differ in shape; the "ours"
  tag is a word.
- **Reduced motion** (`useReducedMotion()`) or speed `off`: slides become 160 ms cross-fades, no counting, no hopping,
  `TideMark` static, Catch-up steps 700 ms with readable captions; `celebrate` already adapts by itself.
- **Targets** 44 × 44 px at least with 8 px between; text at 200 % zoom wraps in the status row to two lines and the
  chip row scrolls inside itself; the View keeps `minViewPx` by dropping the chip row first (4.5).
- **Left-handed** swaps the bar's buttons, the hint lamp and the postcard link.
- **Settings.** All in `ComfortSheet` (4.13): per person, private to nobody but relevant only to their own phone. Sound,
  haptics, theme and reduced motion stay in the app's settings.
- **Consent and kindness.** Stakes are words only; there is no way to mark a stake as unpaid. Draws and take-backs can
  always be declined without a reason, and the wording of a "no" is always "play on".

---

## 10. Acceptance checklist

Tested with the kit's own bench games (11.3): `pebbles` (open information, tap to move), `shells` (hidden hand, `viewFor`,
a move that reveals) and `duo` (`'both'` phase, `multiStep`). "A" and "B" are the two phones.

1. A module whose `App` is only `<TableGameScreen def={def} />` gives lobby, new match, play, result and rematch with no
   other code, and type-checks against the example in 3.2.
2. A creates a match with two taps from an empty lobby; it appears under **Their go** or **Your go** on B within 2 s.
   Back on A's phone leads to the lobby, not to the sheet.
3. A taps a spot while B is away: ghost, "Happy with that?", **Play** and **Undo**; nothing is written until **Play**. With
   both phones in the match the same tap commits at once and shows the 3 s Undo chip.
4. B, opening the link `?m=<id>` cold after three unseen commits by A, first sees the old position, then three steps with
   captions, then the current position and "Your go". Total time at 1× is under 3 s plus the View's animations. Skip ends it at
   once. The newest position is never visible before the replay.
5. With 12 unseen commits only the last 8 play and "Earlier: 4 more moves" shows; all 12 are in the move log.
6. A takes a move back before B looks: B's board and lobby return to A's go. After B has watched it, the button is
   **Oops…**; B's **Sure** restores the position on both phones, **Play on** does not, and both see the matching caption.
7. With A's connection cut, **Play** keeps the move as a ghost with the offline banner; reconnecting plays it exactly once. If B
   changed the match in between, it is not played.
8. In `duo`, both phones commit in the same second: both commits land, neither phone loses its half-built turn, and no
   error text shows.
9. In `shells`, no phone's DOM, live region, move log or ghost channel contains the other partner's hidden values
   before the match is over; the revealing move needs the button and then shows "Can't be undone". With the network slowed to 2 s, nothing it
   reveals is in the DOM before the answer; with the connection cut during the write, nothing ever is.
10. A View that throws, one that never calls `onPlayed`, and one that calls it twice all leave the match playable
    (error boundary, watchdog ≤ 6 s, second call ignored).
11. The match ends on A: both phones show the same headline and sub-line; confetti only on the winner's phone; after a
    reload the card shows the same words and no celebration. Tapping **Rematch** on both phones within a second opens the same
    match on both.
12. "Call it" before the commit floor ends in "Put away early" with no reward line; after it, in the `called` tone with the reward line.
13. Shelving on A turns B's open board non-interactive with **Bring it back**; pressing it on B restores play on both.
14. Practice works from lobby to result in airplane mode, survives a reload mid-game, and **Play again** starts at the same
    level. The Tide never moves while only the lobby is open.
15. Before pairing: practice can be played, the partner card is a `PartnerGate`, and nothing crashes on `usePartner() === null`.
16. Every query form in 4.1 parses as listed (table test), unknown values are ignored, and `?preset=` of an unknown id
    opens the sheet on the default.
17. Changing any comfort control applies to the match under the sheet without a reload, on that phone only.
18. At 360 × 640 with chips and both bar rows, the View area is at least 436 px tall, and proposing a move does not change
    its height; there is no page scroll in any direction, and
    `--table-view-h` equals its height. Both themes pass; reduced motion shows no slides.
19. `copy.test.ts` passes: lengths, quantities and the banned words of section 6. The status table of 4.10 has one test per row.
20. No request, document or notification is produced by the shell itself: a test with a fake core session finds no other
    writes than `useMySetting`.

---

## 11. Build notes

### 11.1 Size and files

L, one focused session. No new packages. Everything except `playMachine`, `useTablePlay` and `PlaySurface` is plain UI.

| File | Holds | ~Lines |
|---|---|---|
| `index.ts` | public surface | 60 |
| `types.ts` | 3.1 | 150 |
| `route.ts`, `useTableRoute.ts` | parse, build; hook (the only `wouter` import) | 150 |
| `playMachine.ts` | reducer of 4.8, pure | 300 |
| `catchup.ts` | `unseenRecords`, `planCatchUp`, `dwellMs`, watchdog time | 90 |
| `useTablePlay.ts` | effects: session calls, timers, sound, captions | 340 |
| `bars.ts` | pure functions for status, primary, secondary (4.9, 4.10) | 170 |
| `newMatch.ts` | `offeredModes`, `defaultDraft`, `toOptions`, `seatOfMember`, `sanitizeStake`, `nextStarter` | 170 |
| `copy.ts`, `result.ts` | section 6; `resultHeadline`, `recordLine` | 260 |
| `TableGameScreen.tsx`, `PlaySurface.tsx` | routes, error boundary, bot handle life cycle, result timing | 330 |
| `TableShell.tsx`, `TurnBar.tsx`, `CatchUp.tsx` | layout, bar, bar during replay, postcard bubble | 380 |
| `TableLobby.tsx`, `NewMatchSheet.tsx` | 4.3, 4.4 | 430 |
| `ResultCard.tsx`, `RulesSheet.tsx`, `OurRulesSheet.tsx`, `ComfortSheet.tsx`, `MoveLog.tsx` | 4.12 to 4.14 | 520 |
| `small/*.tsx` | `ScoreSheet`, `RaceTrack`, `TideMark`, `StakeChip`, `SeriesChip`, `HeadStartOffer`, `FairShakeCard`, `Curtain` | 380 |
| `gallery/*`, `dev/*`, `e2e.play.mjs`, `README.md`, tests | 11.3 | 700 |

Build in this order, keeping each step usable: pure files with tests → `useTablePlay` on a fake session → `PlaySurface`
with `pebbles` → lobby and new match → Catch-up → result and rematch → sheets → small parts → two-phone run.

### 11.2 Things that are easy to get wrong

1. **Doing core's work twice.** No local `apply`, no retry, no ghost timer, no forced-move timer, no 3 s undo timer.
2. **Drawing `session.view`.** It is ahead of `shown.view` during every animation (3.5 rule 10).
3. **Late results.** `history()` and `stateAt()` resolve after a newer snapshot may have come. Give each request the
   queue's epoch number and drop answers from an older epoch (undo, retraction, unmount).
4. **Bot handle.** `connect()` once per play route, in an effect; `dispose()` on unmount; React's development double mount must not
   leave two workers. `setPace` on every change of the speed setting. A handle error hides nothing: core plays a
   simple move when the chooser fails.
5. **`def` identity.** Games export a constant, but tests may build one per render: read `def` through a ref in effects, and
   key sessions on `def.game`.
6. **Long matches** (some games reach 350 commits): `history()` is read only for a catch-up of more than one commit, the move
   log, the result card and the "Call it" dialog, never on each commit.
7. **Watchdog in a background tab.** Timers stall when the phone locks. On `visibilitychange` to visible, a batch older than its
   watchdog time finishes at once.
8. **`setState` after unmount** from a held move: the reconnect effect belongs to the mount.

### 11.3 Tests, bench and two-phone run

Unit tests (`*.test.ts(x)`, fake timers, a hand-made `TableSession`): route table; `defaultDraft` and `toOptions` with every link
form; `unseenRecords` with number gaps, partly seen runs and truncation; `planCatchUp` limits; `dwellMs` table; the reducer (live
move, fast Tide reply during my animation, retraction mid-step, stale roll-back, both-phase, watchdog, skip on the last
step, double `onPlayed`); the policy × phase matrix for the bar; `resultHeadline` stable per id and equal from both seats;
`rulesBlocks`; `trackLayout`; copy checks; `RulesSheet`, `OurRulesSheet`, `NewMatchSheet` and `TurnBar` with Testing Library.

`dev/demo.html` follows `table-core-kit/dev`: a standalone page on the real SDK and local Worker that mounts
`TableGameScreen` for the three bench games (query `?game=pebbles`), plus `TableShellGallery` (`?gallery=1`) with every sheet, bar
state and small part in both themes. Bench games are fixtures of about 80 lines each and are not exported. They use catalog ids
of real, light games so core's catalog accepts them, exactly as core's own bench does.

`e2e.play.mjs` covers items 2, 3, 4, 6, 7, 11 and 13 of section 10 on two browsers, with screenshots of the lobby, a preview,
a catch-up step, the result on both phones and the comfort sheet in dark mode.

### 11.4 Risks and assumptions

| Risk or assumption | Mitigation |
|---|---|
| `useNav()` has no query string. | Import `useSearch` from `wouter` in `useTableRoute.ts` only, as `pet-pockets` and `meta-economy` do; support `docs/requests/pet-pockets--nav-query.md`. When `useNav().query` exists it is a one-line change. `link(game, '?m=x')` gives `/f/<game>/?m=x`; both forms with and without the slash must parse. |
| A cold deep link has no history. | 4.1: replace to the lobby instead of `nav.back()`. |
| Team mode, tabletop and series are switched off in core. | Branches are written and unit-tested against fakes; they show themselves when core's caps change. Do not add shell flags. |
| Some Views animate and play sounds, others do not. | `layout.ownSounds`; the board and dice kits' games set it. |
| 436 px is tight for tall games. | Row heights in 4.5 are fixed to give exactly that; `minViewPx`, chip row first to go; games above 436 px must scroll inside themselves. |
| The bench may not find a route for `/dev/kit/<id>`. | The kit uses its own `dev/demo.html`, not an app route. |

### 11.5 Additions beyond the overview's sketch

All optional: `layout.hideWhoStarts`, `bothStatus`, `ownSounds`, function `primaryLabel`; `bot.card`, `bot.lines`, optional handle members;
`comfort.cards` as an object, `comfort.extra`; `defaultPresetId`, `lobbyTop`, `coach`; `ViewProps.say`, `policyFor`, `hint`,
`cancel`, `phase`, `names`, `lastEvents`; the third argument of `luck`. Renamed from the first draft of this spec: the helper
`availableModes` is now `offeredModes`, and `TablePlay.coach` is now `caption`.

They answer requests in the game specs as follows.

| Asked by | Answer |
|---|---|
| `table-code-breaker` A1, A2, A4, A5 | `lobbyTop`; `hideWhoStarts` with `bothStatus`; hidden games never show "N moves in"; a disabled primary shows `primaryLabel` |
| `table-sea-battle` A1, A2 | function `primaryLabel`; the same disabled label |
| `table-shut-the-box` A2, A5 | the other side's commits do not block a `'both'` phase (4.8); `bothStatus` |
| `table-backgammon` A6 | `hideWhoStarts` |
| `table-cribbage` A3 | `defaultPresetId` |
| `table-chess` A6, `table-gin-rummy`, `table-liars-dice` | "Add a postcard" is in v1; `propose(m, { note })` works and wins over the shell's field |
| `table-mancala`, `table-reversi`, `table-dominoes`, `table-golf` and others with coach lines | `def.coach(view, me)` |
| `table-dots-boxes` A5 | `ViewProps.say` |
| `table-crazy-eights` | `ViewProps.policyFor`; history is not read per commit |
| `table-dice-kit`, `table-cards-kit`, `table-board-kit` | `luck` gets names; `comfort.extra`; `comfort.cards = CARD_OPTIONS`-shaped object; `ownSounds` |
| `table-bot-kit` | `setPace`, `status`, `lines`, level card, **Hint** in practice only |
| `table-yacht` A1, `table-deciders` A1, `table-dice-kit`, `table-ten-thousand` A3 | reveals wait for the server (4.7, 3.5 rule 11) |
| `table-yacht` A2, A7 | `hideWhoStarts` with `bothStatus`; the disabled primary reads `primaryLabel` |
| `table-rummy`, `table-go`, `table-liars-dice`, `table-sea-battle` | `multiStep` skips the single-move legality check (4.6 step 2) |
| `table-nook` | link builders are exported (`buildTableLink`); every query in overview 5.3 is honoured; shelved matches open read-only |

### 11.6 v1 and later

**v1:** everything in sections 3 and 4 not marked otherwise: `TableGameScreen`, lobby, new-match sheet, play surface, turn bar,
Catch-up and Replay, undo ladder and requests, result card and rematch, rules, Our Rules and comfort sheets, practice with
Hint, postcards, and the small forms of 4.14.

**Later, in this order:** (1) reactions from the move log, popping during the partner's Catch-up; (2) team mode polish once core
turns it on; (3) the illustrated Fair Shake card; (4) series: chip, picker, "best of three?" offer; (5) one-phone play with the
curtain; (6) the Head Start offer as a request to the partner; (7) stationery for postcards; (8) a 15-second replay of a finished match.
If the session runs short, cut from the end of 11.1's build order: `RaceTrack`, `Curtain`, Hint, then the postcard link; never the
queue, the offline hold or the two-phone run.

### 11.7 Changes

**26 December 2026 (review).** Written while the kit was being built; items 1 and 2 may touch code that exists.

1. **Row heights** (4.5, 4.10): chip row 24 px, status row 44 px, button row 52 px, platform header 56 px. The first figures
   added up to 424 px, not the 436 px that the game specs were given. In the current draft the rows are 36, 48 and 56 px,
   which leaves 416 px: too little for Yacht (436), Chess (432), Sea Battle and Morris (428).
2. The note "Can't be taken back" sits inside the button, so the board does not shrink when a move is proposed.
3. **Reveals wait for the server** (2.2, 3.5 rule 11, 4.7). The draft's `gated` batches already do this; the text said the
   opposite. The old rule 11 is now rule 12.
4. Late or cancelled hints are dropped silently (4.6).
5. The "Call it" text uses `payFor` with the match's preset (4.11, R12).
6. Asked for by all games and already in this spec, unchanged: `coach`, `luck` with names, `ownSounds`, `bot.card`, `multiStep`.
