# Table Shell — `table-shell-kit`

Kind: kit · Size: L · Priority: 1 · Path: `src/kits/table-shell-kit/` · Domain deps: `table-core-kit` only ·
Platform: `@/core/ui`, `@/core/fx`, `@/core/nav`, `@/core/sdk` (identity, presence, connection, read-only
documents), `@/core/services` (`useMySetting` only)

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (sections 3, 4.1, 4.2,
5, 8). Research: `docs/research/table--digital-tabletop-ux.md` (cited as **UX §n**). Where this spec and the
overview's section 4.2 differ, this spec only **adds optional members**; a game written against the sketch
in 4.2 still type-checks against what is defined here. Where a call name differs from `table-core-kit`'s own
spec once it exists, that spec wins on names and this spec's behaviour still holds.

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
| `team` (Us vs the Tide) | `useTableSession(game, matchId, { bot })` | Left side of the turn bar shows both otters with a marker on whose go it is; right side shows the Tide mark and its level. Catch-up plays the partner's move and the Tide's reply. | yes, when the catalog lists `team` for the game and `def.bot` exists |
| `solo` (practice) | `useSoloSession(game, 'main', { bot })` | Tide mark opposite me. No catch-up on open, no undo requests (undo is always free), "Start over" in place of "Call it" and "Shelve". Works offline. | yes, when the catalog lists `solo` and `def.bot` exists |
| `tabletop` (one phone) | `useTabletopSession(game, options)` | The seat acting now is at the bottom; `Curtain` between turns in hidden-information games; no notifications, no undo requests. | later (the `Curtain` component ships in v1; the mode is switched on by adding `'tabletop'` to `SHELL_MODES`) |

A mode is offered when it is in `SHELL_MODES` (v1: `['partner', 'team', 'solo']`), in the game's catalog
entry `modes`, and, for `team` and `solo`, when `def.bot` is present. The catalog is the single switch:
if core has not built team mode yet, it leaves `team` out of the entries and the shell hides it.

### 2.2 Two phones, moment by moment (partner mode)

A = the partner who moves first in this story. Names stand in for the members' display names.

| Moment | Phone A | Phone B |
|---|---|---|
| A taps a spot (async, B not in the match) | Ghost of the move on the board, status "Happy with that?", primary **Play**, secondary **Undo** (clears the ghost). Nothing is written. | Nothing. |
| A presses **Play** | Move animates at once (perfect-information games) while the compare-and-set commit is in flight; button shows a spinner for at most the round trip. On success: status "B's go", secondary **Take it back** (free undo). | Core sends one "your turn" notification on the seat flip. The lobby row moves to **Your go** with a "New move" badge. |
| A takes it back before B looks | Board returns; status "Your go". Toast: "Taken back. Nobody saw a thing." | The row returns to "A's go". If the notification was already delivered it opens the match, which simply shows A's go. |
| B opens the match (notification or lobby) | Status changes to "B's here" on B's otter (presence). **Take it back** becomes **Oops…** as soon as B's seen marker passes the move. | Board appears as B last saw it; the Catch-up bar shows A's otter and "A drops a disc in column 4"; the move animates; a postcard shows if A attached one; then the turn bar says "Your go". |
| Both are in the match (live) | Taps commit instantly; a 3-second **Undo** chip appears unless the move revealed information. If B is considering a move, A sees it as a ghost with B's pattern. | Same. A's commits animate at normal move speed (no Catch-up chrome), with a soft chime. |
| Both commit at once in a `'both'` phase | One write wins; the other gets `stale`. The shell re-reads; if A's move is still legal it retries once silently, otherwise it clears the proposal and says "The table moved on a moment ago. Have another look." Nothing is lost on either phone. | Same rule. |
| A's phone is offline when A presses Play | The move stays as a pinned ghost: "You're offline. Your move is safe here and will be played when you're back." It is sent automatically when the connection returns if the match has not changed and the screen is still open. **Undo** drops it. | Nothing until it is sent. |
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
session layer. The shell's only persistent writes are per-member device preferences through `useMySetting`
(section 5.2) and whatever the session methods write on its behalf.

---

## 3. Public API

Entry point: `src/kits/table-shell-kit/index.ts`. Nothing else is importable.

### 3.1 Types

Types reused from `table-core-kit` and not redefined here: `Seat`, `Outcome`, `TableEvent`, `TableGame`,
`TableSession`, `TableMode`, `BotLevel`, `BotChooser`, `HeadStart`, `NewMatchOptions`, `TurnRecord`,
`RuleSpec`, `RulePreset`, `HeadStartOption`, `Comfort`, `LuckReport`, `Feat`, `BreakdownLine`, `FairSeal`,
`ResultRecord`, `ReactionId`, `CatalogEntry`.

```ts
import type { ComponentType, ReactNode } from 'react';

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
}

export interface ComfortLook {         // a look picker a game wants shown in the comfort sheet
  key: 'pieceStyle' | 'boardTheme' | 'cardBack' | 'diceSkin';
  label: string;                       // "Pieces", "Board", "Card backs", "Dice"
  options: { id: string; label: string; swatch?: () => JSX.Element }[];
}

export interface TableLayout {
  flipForSeat1?: boolean;              // informational for the View; the shell passes `me`
  multiStep?: boolean;                 // turn is built from local steps, committed with one End turn
  cellPx?: number;                     // smallest tap target on the board at 360 px width
  primaryLabel?: string;               // replaces "Play" / "End turn", e.g. "Fire", "Lock it in"
  minViewPx?: number;                  // minimum height the View needs (default 328)
}

export interface TableGameDef<S, M, E extends TableEvent, O> {
  game: TableGame<S, M, E, O>;
  ruleSpecs: RuleSpec<O>[];
  presets: RulePreset<O>[];
  headStarts?: HeadStartOption<O>[];
  rulesPages: RulesPage[];             // 3 to 6
  View: ComponentType<ViewProps<S, M, E>>;
  bot?: { connect(): ShellBotHandle<S, M>; levels: BotLevel[] };
  scoreLines?(s: S, names: [string, string]): BreakdownLine[];
  luck?(turns: TurnRecord<M, E>[], final: S): LuckReport | null;
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];
  layout?: TableLayout;
  // additions to the overview sketch, all optional
  title?: string; icon?: string;       // used only when the game has no catalog entry (tests, gallery)
  comfort?: { looks?: ComfortLook[]; cards?: boolean };   // cards: show four-colour and large-index toggles
}

// ---- what the View receives --------------------------------------------
export type PlayPhase = 'loading' | 'catchup' | 'play' | 'waiting' | 'over' | 'shelved';

export interface ProposeOptions {
  direct?: boolean;                    // the call came from a labelled button whose only meaning is this move
  note?: string;                       // postcard to attach (≤ 80 chars)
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
}

// ---- small shared shapes -----------------------------------------------
export interface MenuItem { id: string; label: string; icon?: ReactNode; danger?: boolean; disabled?: boolean; onSelect(): void }
export interface BarAction { label: string; onPress(): void; disabled?: boolean; loading?: boolean; note?: string }
export interface TableLink {           // parsed deep link (4.1)
  kind: 'lobby' | 'new' | 'match' | 'practice' | 'tabletop';
  matchId?: string; mode?: TableMode; presetId?: string; tags: Record<string, string>;
  seriesId?: string; stake?: string; rulesOpen?: boolean;
}
export const SHELL_MODES: readonly TableMode[];           // v1: ['partner', 'team', 'solo']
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
import { connectBot } from '@/kits/table-bot-kit';
import { rules, type State, type Move, type Ev, type Options } from './rules';
import { View } from './View';
import { botSpec } from './bot';
import { RULE_SPECS, PRESETS, HEAD_STARTS, RULES_PAGES } from './content';

export const def: TableGameDef<State, Move, Ev, Options> = {
  game: rules,
  ruleSpecs: RULE_SPECS, presets: PRESETS, headStarts: HEAD_STARTS, rulesPages: RULES_PAGES,
  View,
  bot: { connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
         levels: ['ripple', 'swell', 'surge'] },
  feats: (final) => (final.winLine?.diagonal ? [{ id: 'diagonal', line: 'Won on the diagonal', seat: final.winner, feed: false }] : []),
  layout: { cellPx: 46 },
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
export function ComfortSheet(p?: { open?: boolean; onClose?(): void; looks?: ComfortLook[]; cards?: boolean }): JSX.Element;
export function ResultCard(p: { session: TableSession<any, any, any>; lines?: BreakdownLine[]; luck?: LuckReport | null; feats?: Feat[];
  onRematch?(matchId: string): void; onLobby?(): void; children?: ReactNode }): JSX.Element;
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
  coach: string | null;                                   // why-line or learner line showing now
  hold: 'none' | 'committing' | 'offline';
  logLines: string[];                                     // lines announced so far, newest last (live region)
}
export function useTablePlay<S, M, E extends TableEvent, O>(
  def: TableGameDef<S, M, E, O>, session: TableSession<S, M, E>): TablePlay<S, M, E>;

/** Runs `run(events)` when a new `playing` batch arrives and calls `onPlayed` exactly once, including when
 *  speed is 'off', when `run` throws, and on unmount. A View that does not animate passes no `run`. */
export function usePlayEvents<E>(playing: E[] | null, onPlayed: () => void, run?: (events: E[]) => Promise<void> | void): void;

export function useTableRoute(): { link: TableLink; go(next: Partial<TableLink>, o?: { replace?: boolean }): void; back(): void };

// pure, unit tested
export function parseTableRoute(path: string, search: string): TableLink;
export function buildTableLink(l: Partial<TableLink>): string;            // "/?m=abc", "/?new=1&mode=team&preset=quick"
export function availableModes(entry: CatalogEntry | undefined, hasBot: boolean, paired: boolean): { mode: TableMode; locked?: 'unpaired' }[];
export function moveKey<M>(game: TableGame<any, M, any, any>, m: M): string;   // encode() or stable JSON
export function dwellMs(totalSteps: number, speed: Comfort['speed'], reducedMotion: boolean): number;
export function planCatchUp<T extends { events: unknown[] }>(turns: T[]): { play: T[]; earlier: number };
export function resultHeadline(i: ResultCopyInput): { headline: string; sub: string; tone: 'win' | 'draw' | 'tide' | 'called' };
export function recordLine(h: ReturnType<typeof headToHead>, names: Record<string, string>): string;   // "Played 41 · Sam 22 · Robin 17 · 2 drawn"
export function sanitizeStake(raw: string | undefined): string;           // trims, collapses whitespace, ≤ 60 chars
export function rulesBlocks(body: string): { kind: 'p' | 'li'; spans: { text: string; bold: boolean }[] }[];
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
   is only for a button whose label names the action (Roll, Draw, Deal, Pass).
7. **Events must be safe for both seats.** In a hidden-information game an event names what happened, not
   the hidden value ("draws from the stock"), and the View reads values it is allowed to see from `view`.
   The shell hands the same events to both phones.
8. **Illegal taps call `why`.** If the View cannot explain, it may simply call `propose` with the attempt:
   the shell checks legality, asks `game.explainIllegal`, and shows the line (4.6).
9. The View never renders its own Play, Undo or End turn buttons, turn indicator, names or scores; those
   are the turn bar's. It may render game controls that belong on the table (a Roll button, a hand, a
   sort button).
10. The View must fit the height it is given without scrolling the page (4.5) and must not assume `me` is
    seat 0.

### 3.6 Usage: a custom layout

A game that cannot use `TableGameScreen` unchanged (for example a duel where both partners fill their own
score card) composes the same parts:

```tsx
function DuelMatch({ def, matchId }: { def: Def; matchId: string }) {
  const session = useTableSession(def.game, matchId);
  const play = useTablePlay(def, session);
  const names = play.viewProps.names;
  return (
    <TableShell session={session} title="Yacht Dice" chips={ruleChips(def.ruleSpecs, session.rules as Options)}
      caption={play.coach}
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

`TableGameScreen` owns every path under `/f/<game>`. `useTableRoute` is the only code that reads the
location (through `useNav`; see the risk note in section 11 about the query string).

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
  otherwise `go({ kind: 'lobby' }, { replace: true })`. Back from the lobby: `nav.back()`.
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

1. **Record line** (only when at least one partner result exists): `recordLine(headToHead(partnerResults))`,
   for example "Played 41 · Sam 22 · Robin 17 · 2 drawn". Under it, the last five results as small discs,
   each carrying the winner's initial (or "=" for a draw) so colour is not the only signal. Results played
   with a Head Start are counted in the line and followed by "(3 with a Head Start)". If team results
   exist: a second line "Us vs the Tide · won 5 of 8". Never a streak.
2. **Your go** — active matches where it is my move, unseen ones first, then newest activity first.
3. **Their go** — active matches waiting on the partner, newest activity first.
4. **Practice card** — only with a bot and `solo` available. Shows `TideMark`, "Practice against the
   Tide", and either **Carry on** ("Swell · 9 moves in") with a text button **Start fresh**, or a level
   picker and **Start**. Practice state is read from `<game>.solo/{me.id}.main` (overview 3.6; read-only;
   "finished" is `def.game.outcome(doc.game) !== null`).
5. **Rules card** — "How to play" (opens `RulesSheet`) and "Our Rules" with the saved name and up to three
   rule chips (opens `OurRulesSheet` in `save` mode). Shows "updated by Sam" with `TimeAgo` when the
   partner was the last to save.
6. **On the Back Shelf** — collapsed by default: "2 on the Back Shelf". Expands to rows.
7. **Finished** — the five most recent results for this game; "All records" opens
   `nav.open('table-nook', '?tab=records')`.

Match row (a `ListRow`, at least 56 px tall): opponent avatar (`Avatar` of the partner, or `AvatarPair`
plus `TideMark` for team), title, status, a right-hand `TimeAgo` of the last commit, and up to two chips.

| Situation | Title | Status |
|---|---|---|
| partner match, my move, partner moved since I looked | "With Sam" | "Your go" + badge "New move" |
| partner match, my move | "With Sam" | "Your go" |
| partner match, their move | "With Sam" | "Sam's go" |
| a request is waiting for my answer | "With Sam" | "Sam has a question for you" |
| team match | "Us vs the Tide · Swell" | "Your go" or "Sam's go" (whose turn of the two) |
| shelved | as above | "On the Back Shelf" |
| finished | "With Sam" | "Went to Robin · 21–17", "Drawn · 32–32", "Robin called it" |

Second line of a row: `summary` from core if present, else "N moves in"; then the rules name if it is not
the classic preset. Chips: stake (truncated to 22 chars), series ("Game 2 of 5").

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
   Ripple "Relaxed. Makes friendly mistakes." · Swell "A fair game." · Surge "Plays for keeps."
4. **Who starts.** One line stating the default with a **Change** disclosure.
   Partner: default text "Loser of the last one starts" (or "Flip for it" for a first match); choices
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
| rules | link `preset` if valid; else Our Rules if saved; else the first preset of kind `classic`; else `defaultRules(specs)`. A preset's rules are `{ ...defaultRules(specs), ...preset.rules }`. |
| level | the member's last level for this game; else `swell`; else the middle entry of `def.bot.levels` |
| who starts | automatic (the `first` option is left undefined so core applies loser-starts, or random for a first match) |
| stake, tags, series | from the link |

Mapping to `NewMatchOptions`: Me → `first: 0`, the other side → `first: 1`, Flip for it → `first: 'random'`
(this assumes the creating member sits at seat 0, section 5.3 R9). `botLevel` is sent only for team and solo;
`stake` only when non-empty and the mode is partner or tabletop; `headStart` only for partner;
`presetId` when a preset is selected unmodified; `rulesName` when Our Rules is selected.

On create (`TableGameScreen`'s `onCreate`):

- partner or team: `createTableMatch(def.game, options)`, then `go({ kind: 'match', matchId }, { replace: true })`.
  While the promise is pending the footer button shows `loading` and the sheet cannot be dismissed. If it
  rejects with `OfflineError`: toast "You're offline. Practice works without signal; a game with Sam needs
  a connection to set up." The sheet stays open.
- solo: `go({ kind: 'practice' }, { replace: true })` and call `restart(options)` on the solo session. If a
  practice game is in progress, a confirm dialog first: "Start fresh? Your current practice game will be
  cleared."
- The chosen mode and level are remembered per member and game (5.2).

### 4.5 Play surface layout

Portrait, 360–430 px wide. Top to bottom inside `Screen` (`scroll={false}`, `padded={false}`):

| Region | Height | Content |
|---|---|---|
| Header | platform `Screen` header (about 52 px) | back, title, menu button |
| Chip row | 28 px, hidden when empty | rules name or preset title; up to 2 rule chips then "+N"; Tide level; Head Start; stake; series. Scrolls sideways inside itself, never the page. |
| Banner | 0 or 48 px | a pending request, or the offline hold |
| View area | flexible, `min-h-0`, at least `layout.minViewPx ?? 328` | `def.View`, centred; 16 px side gutters are the View's to use |
| Caption strip | 28 px, always reserved | coach or why-line; during Catch-up, the step text |
| Turn bar | 48 px status row + 56 px button row (button row collapses when there is nothing to press) + bottom safe area | 4.10 |

At 360 × 640 this leaves about 436 px for the View area with both bar rows showing. The shell sets the CSS
variable `--table-view-h` on the View area with its measured height so Views can size boards with
`min(100%, var(--table-view-h))`. If the measured height is below `minViewPx`, the chip row is hidden
first, then the caption strip overlays the bottom of the View area.

With `comfort.leftHanded` the primary and secondary buttons swap sides. Nothing else mirrors.

### 4.6 Proposals and the confirm policy

`propose(m, o)` is the single entry point. Steps, in order:

1. Ignore when `interactive` is false, except: if it is not my turn the coach line says "It's Sam's go at
   the moment." (or the fitting line from 6.4).
2. **Legality** (skipped for `layout.multiStep`): if `moveKey(m)` is not among the keys of `session.legal`,
   show `game.explainIllegal?.(view, m, me) ?? "That one's not on just now."` through `why`, and stop.
3. Compute the policy:
   `confirmPolicy({ live, cellPx: layout.cellPx, reveals: game.reveals?.(view, m) ?? false, multiStep: !!layout.multiStep, comfort })`
   where `live` is `session.partnerHere` in partner and team matches and always `true` in solo and tabletop.
4. Act on it:

| Policy | First `propose(m)` | `propose` of the same move again | Turn bar |
|---|---|---|---|
| `instant` | commit | — | no Play button |
| `instant-undo` | commit, then show the 3-second Undo chip if `session.canUndo` is not `'no'` | — | Undo chip |
| `preview` | set `proposed = m`; send the ghost (rule below) | commit, if at least 350 ms have passed since the first call and `comfort.confirm !== 'always'` | **Play** (or **End turn** for `multiStep`, or `layout.primaryLabel`) and **Undo** |
| `explicit` | with `direct: true`: commit. Otherwise set `proposed = m`. | never commits (reveals are confirmed by the button only) | primary with the note "Can't be taken back" |

Proposing a different move replaces the proposal. `cancel()` and the bar's **Undo** clear it.
`o.note` is kept with the proposal and passed to `session.play(m, { note })`.

**Ghost rule.** `session.sendGhost(move | null)` is called when the proposal changes, at most once every
250 ms (trailing edge), and with `null` on commit, cancel and unmount. Ghosts are sent only when
`session.partnerHere` is true **and the game has no `viewFor`**. A considered move in a hidden-information
game would leak a card, so those games never send or show ghosts. `ViewProps.ghost` is `session.ghost`
under the same condition, else `null`.

**Why-lines.** `why(line)` shows the line in the caption strip for 3.5 s, calls `haptics.light()`, plays
`sfx.play('tap', { pitch: 0.8 })` (never the error sound), and appends it to the live region. The same line
within 1 s is ignored. A new line replaces the old one.

**Learner coach.** When `hints` is true, it is my turn, there is no proposal and nothing has been tapped for
6 s, the caption shows the first coach line (6.5) once per match and member. `hints` is
`comfort.learnerHints === 'on'`, or `'auto'` and fewer than 3 finished partner or team results exist for
this game.

### 4.7 Commit, hold, stale and offline

`commit(m)`:

1. Clear the ghost. Set `hold = 'committing'`; the primary button shows `loading`; `interactive` is false.
2. **Optimistic animation** (only when the game has no `viewFor`): compute
   `game.apply(shown.view, m, me)` locally and enqueue its events as a batch whose "after" position is the
   local result. The move animates while the write is in flight. Hidden-information games skip this and
   animate when the commit arrives through the queue (4.8).
3. `await session.play(m, { note })`.
4. Outcomes:

| Result | Behaviour |
|---|---|
| `{ ok: true }` | `hold = 'none'`; `sfx.play('place')`, `haptics.light()`. If the policy was `instant-undo`, start the 3 s chip. The queue ignores the arriving commit if it was already played optimistically. |
| `stale` | Roll back any optimistic batch (cross-fade to `session.view`, 200 ms). If `moveKey(m)` is still in the refreshed `session.legal` and it is still my turn, retry **once** without telling the user. Otherwise clear the proposal and show "The table moved on a moment ago. Have another look." |
| `illegal` | Roll back; clear the proposal; `why(explainIllegal ?? "That one's not on just now.")`. |
| `offline` | Roll back any optimistic batch; keep `proposed = m`; `hold = 'offline'`; show the banner "You're offline. Your move is safe here and will be played when you're back." Primary becomes **Try again**; secondary **Undo** clears the hold. When `useConnection().online` turns true, and the session's commit number is unchanged, and the screen is still mounted, commit once automatically and toast "Back online. Move played." |
| the promise rejects | Treated as `stale` without a retry, plus the line "That didn't go through. Give it another tap." |

A commit in flight blocks further proposals; taps during it are dropped silently. Leaving the screen with
a held move drops it (it was never written).

### 4.8 The playback queue and Catch-up

The shell never shows `session.view` directly. It shows `shown`, which follows the session except while
batches are waiting to be animated.

```ts
interface Batch<S, E> { n: number; seat: Seat; by: MemberId | 'tide'; events: E[]; lines: string[]; note?: string;
                        after: S | null; optimistic?: boolean }
interface PlayState<S, M, E> {
  shown: { view: S; n: number } | null;       // what the View renders; n = commit number of that position
  queue: Batch<S, E>[]; playing: Batch<S, E> | null; startedAt: number;
  pace: 'catchup' | 'live';
  lastQueuedN: number;                        // highest commit number already queued or shown
  proposed: { move: M; key: string; at: number; reveals: boolean; note?: string } | null;
  hold: 'none' | 'committing' | 'offline';
  undoUntil: number | null;                   // server-clock ms; drives the 3 s chip
  lastRun: Batch<S, E>[] | null;              // kept for Replay
  earlier: number;                            // commits fast-forwarded in the current catch-up
  coach: { line: string; until: number } | null;
}
```

The reducer (`playMachine.ts`) is pure; effects (session calls, timers, sound) live in `useTablePlay`.

**Start.** When the session first becomes ready:

- If `session.catchUp` is null, or the mode is solo or tabletop: `shown = { view: session.view, n: commitNo }`.
- Otherwise a catch-up starts. `from` is the first commit of the unseen run (5.3 R2).
  `turns = (await session.history()).filter(t => t.n >= from)`.
  `{ play, earlier } = planCatchUp(turns)`: keep the **last 8 commits or the last 24 events, whichever is
  fewer commits**; the rest are counted in `earlier` and not animated.
  `shown = { view: await session.stateAt(play[0].n - 1), n: play[0].n - 1 }`, `pace = 'catchup'`, and the
  kept turns are queued.

**Feed.** Whenever the session's commit number rises above `lastQueuedN`: read `session.history()`, turn
every record with `n > lastQueuedN` into a batch (`lines = events.map(e => game.describe(e, names))`,
with `names` by seat; in team matches the couple's seat is named after `batch.by`), queue them, and set
`pace = 'live'` if the queue was empty and no catch-up is running. If the commit number **drops** below
`shown.n` (an undo or a granted take-back): clear the queue, cross-fade to `session.view` in 200 ms, and,
if I did not cause it, show the caption "Sam took that one back."

**Loop.** While nothing is playing and the queue is not empty: take the next batch, set `playing`. The
batch ends when `onPlayed` has been called (or the watchdog fires) **and** the step's minimum dwell has
passed. Then `shown = { view: batch.after ?? (batch.n === commitNo ? session.view : await session.stateAt(batch.n)), n: batch.n }`
and the loop continues. When the queue empties: `shown.view` is set to `session.view`, `session.markSeen()`
is called if any batch came from someone else, and a catch-up, if one was running, ends.

**Pace.**

| Pace | Minimum dwell per step (at 1×) | Chrome |
|---|---|---|
| `catchup` | 600 ms for runs of up to 4 steps, 520 ms for 5–6, 450 ms for 7–8 (`dwellMs`) | Catch-up bar (below) |
| `live` | 0 (the View's own 250–350 ms animation is the step) | none; a soft `sfx.play('notify', { volume: 0.4 })` when a batch from the partner starts |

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
catch-up the loop waits 1.2 s on a postcard before the next step.

**Replay.** After a catch-up (and whenever the newest commits were not mine) the status row shows a replay
icon button, label "Watch that again". It replays `lastRun` (or, after a reload, the trailing block of
history records not made by me) through the same path without calling `markSeen`. It disappears when I
commit.

**Timeouts.** Every `history()` and `stateAt()` call in this section is raced against 1,200 ms. On timeout
or rejection the queue is dropped, `shown` jumps to the session's position, and the lines of the dropped
batches are shown as a short list in the caption area for 2.5 s ("While you were away: Sam rolls a six and
a four · Sam moves two checkers"). The match stays playable.

**Auto-played moves.** If core's session auto-plays a forced move for me, it arrives as a batch by me that
this controller did not start; it is animated like any other and the caption says "Only one move there, so
it's played for you."

**End of game.** When the queue empties and `session.phase === 'over'`, wait 600 ms, then show the result
card (4.12). Celebration effects run only if the final batch was played during this mount.

### 4.9 The undo ladder and requests

The turn bar's secondary action, by priority:

| Condition | Secondary | On press |
|---|---|---|
| a proposal or a held move exists | **Undo** | `cancel()` (local only) |
| the 3 s chip is running | Undo chip with a draining ring | `session.undo()`; on `false`: "Too late for that one. Sam's seen it." |
| `session.canUndo === 'free'` and my last commit is the newest | **Take it back** | `session.undo()` at once, no dialog; toast "Taken back. Nobody saw a thing." |
| `session.canUndo === 'ask'`, partner mode, no request pending (needs R3) | **Oops…** | `session.askTakeback()`; banner "Asked Sam for that one back. Play carries on meanwhile." |
| `session.canUndo === 'no'` and my last commit in this visit was a reveal | disabled button "Can't be undone", shown for 4 s | — |
| otherwise | none | |

Requests (`session.ask`, R3) render in the banner region:

| Who sees it | Take-back | Draw |
|---|---|---|
| the asker | "Asked Sam for that one back." | "Draw offered. Play carries on meanwhile." |
| the other partner | "Robin would like that last move back." **Sure** / **Play on** | "Robin wonders: call it a draw?" **Shake on it** / **Play on** |

Buttons call `answerTakeback(bool)` / `answerDraw(bool)`. After an answer both phones show a 2.5 s
caption: "Sam gave it back. Go again." · "Sam says play on." · "You shook on a draw." · "Sam would rather
play on." While a request **by me** for a take-back is pending, `interactive` is false and the status reads
"Waiting to hear about that take-back." (I may cancel by pressing **Never mind**, which answers my own
request with `false` if core allows it; otherwise the button is not shown.) Take-back counts ("Take-backs
this match: Sam 1 · Robin 0") appear in the move log footer when core exposes them (R4). There is never a
limit.

### 4.10 Turn bar

Status row (48 px): my side on the left, the other side on the right, the status text between them.
Each side: avatar (32 px; `Avatar` with presence dot for a member, `AvatarPair` for the couple's seat in
team mode, `TideMark` for the bot), display name (truncated at 12 characters), and the score as a numeral
in the display font. Scores default to `game.scores?.(view)`; `scores` overrides them; when neither exists
the score slot is empty. The side to move has a ring around the avatar **and** a small paw marker before
the name **and** the status text, so the turn is never shown by colour alone.

Status text, first matching row wins:

| Condition | Status |
|---|---|
| `phase === 'loading'` | a `Skeleton` line |
| `hold === 'offline'` | "Waiting for signal" |
| `hold === 'committing'` | "Playing…" |
| my take-back request is pending | "Waiting to hear about that take-back." |
| `phase === 'shelved'` | "On the Back Shelf" |
| `phase === 'over'` | the result headline's short form ("Went to Sam", "Drawn", "You two won") |
| a proposal exists | "Happy with that?" |
| `phase === 'play'`, `toMove === 'both'` | "Your go. Sam's setting up too." |
| `phase === 'play'` | "Your go" |
| waiting, the Tide to move | "The Tide is thinking…" |
| waiting, `toMove === 'both'` and mine is in | "Yours is in. Sam's is still to come." |
| waiting, team mode, partner's turn of ours | "Sam's go for the two of you" |
| waiting, partner in the match | "Sam's go · Sam's here" |
| waiting | "Sam's go. We'll let you know when it's yours." |

Button row (56 px; buttons 48 px tall; the primary takes two thirds of the width):

| Phase | Primary | Secondary |
|---|---|---|
| play, proposal, policy `preview` | **Play** (`layout.primaryLabel` if set; **End turn** for `multiStep`) | **Undo** |
| play, proposal, policy `explicit` | the same label, with the note "Can't be taken back" under it | **Undo** |
| play, no proposal, `multiStep` | **End turn**, disabled | per 4.9 |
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
| Offer a draw | partner, active, no request pending, R3 available | `confirmDialog`: "Offer Sam a draw?" → `session.offerDraw()` |
| Call it | partner or team, active | `confirmDialog` (danger): "Call it here? This one goes to Sam. Well played either way." (team: "Call it? The Tide takes this one.") → `session.resign()` |
| Put it on the Back Shelf | partner or team, active | `confirmDialog`: "Put this game on the Back Shelf? It keeps its place, and either of you can bring it back." → `session.shelve()`, toast "On the Back Shelf.", go to the lobby |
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
   avatar; nothing on a draw.
2. **Headline and sub-line** from `resultHeadline` (pure; 6.2). The text is built from names, not "you",
   so **both phones show the same words**. The variant is picked by a hash of the match id, so it is
   stable across phones and reloads.
3. **Itemised score** (`lines`, from `def.scoreLines`): a two-column table using the `ScoreSheet` look,
   read-only, with a totals row. Lines with `cards` show the label only (card art belongs to the game's
   `children`).
4. **Luck report** (`luck`): the headline in the display font and up to four lines "label · mine · theirs ·
   expected". Hidden when `luck` is null.
5. **Feats** (`feats`): up to three chips with a star glyph; more collapse into "+N".
6. **Reward line** when core reports what was granted (R6): "+8 Shells each. Same for both, win or lose."
   and, when Pearls were granted, "+1 Pearl for the two of you". Omitted otherwise. The shell never
   computes amounts.
7. `children` (a game's own reveal: both fleets, the secret code, final hands).
8. Actions: **Rematch** (primary) calls `session.rematch()` and opens the returned match; the sub-label
   says who starts ("Robin starts this time"). **Back to the games** (secondary) goes to the lobby.
   Text buttons: **Look at the board**, **Fair Shake** (when seeded).
   Solo: primary **Play again** (same level), secondary **Change level** (opens the new-match sheet).
   Team: primary **Rematch**, with the level in the sub-label.
   If a rematch already exists (R6 `rematchId`), the primary reads **Join the rematch** and opens it.

A match that ended because someone called it shows the `called` tone and no luck report. A match ended by
an agreed draw shows "You shook on a draw."

Effects (once, and only when the final batch was played during this mount): winner or winning team:
`celebrate('confetti')`, `sfx.play('win')`, `haptics.success()`. The other partner: a soft
`sfx.play('success', { volume: 0.4 })`, no confetti, no "lose" sound. Draw: `celebrate('stars')` on both.
Loss to the Tide: `sfx.play('pop')` only.

### 4.13 Rules, Our Rules and Comfort sheets

**RulesSheet.** A pager over `pages` (3–6; with fewer than 3 or more than 6 it still renders and warns in
development). Each page: title in the display font, the `demo` in a 328 × 200 px inset card (only the
current page's demo is mounted), then the body rendered from `rulesBlocks`. Navigation: swipe, **Back** /
**Next** buttons (44 px) and page dots; the last page's **Next** reads **Got it**. With `honourLine`, the
last page ends with a boxed line: "The table keeps secrets on your honour: it never shows you your
partner's cards, and after the game you can check every shuffle and roll." When the game has a bot the
last page also carries: "The Tide sees only what you would see from its seat, and uses the same dice and
deck." `onOurRules`, when given, adds a text button "Our Rules" on the last page. `TableGameScreen` passes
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
"Kitchen Table Rules"). Rows whose value differs from the spec default carry a small "ours" tag. A
**Reset to classic** text button restores defaults. Two phones: the saved document is shared and
last-write-wins; if it changes underneath an open sheet in `save` mode, a line appears, "Sam just changed
these", with **Load theirs**; nothing is overwritten silently until Save is pressed. Matches in progress
keep the rules they started with.

**ComfortSheet.** Reads and writes `useComfort()`; every change is saved at once (merge write) and applies
immediately to the match underneath. Groups:

| Group | Controls |
|---|---|
| Moves | "Confirm my moves": Auto / Always / Never (`confirm`) with the help line "Auto asks when you're playing at your own pace and skips it when you're both here." · "Drag pieces" (`drag`) · "Play forced moves for me" (`autoForced`) · "Learner hints": Auto / On / Off (`learnerHints`) |
| Pace | "Animation speed": 0.5× / 1× / 2× / Off (`speed`) |
| Hands | "Left-handed layout" (`leftHanded`) |
| Cards (only when `cards`) | "Four-colour suits" (`fourColourSuits`) · "Large corner numbers" (`largeIndex`) |
| Look (one row per `looks` entry) | a swatch picker writing `pieceStyle`, `boardTheme`, `cardBack` or `diceSkin` |

Footer note: "These are yours alone. Sam's table can look different." Sound, haptics and reduced motion
are device preferences in the app's settings; the sheet links there with one line and does not duplicate
them.

### 4.14 Small parts

Each "later" item named in the module brief ships in v1 in a **small form** that is real and useful, and
gains its **full form** later. Nothing is a placeholder.

| Part | Small form (v1) | Full form (later) |
|---|---|---|
| `MoveLog` | Sheet listing every commit, oldest first, grouped by commit with the mover's avatar and the `describe` lines; auto-scrolled to the newest; footer with take-back counts when known. The polite live region (visually hidden, always mounted in `TableShell`) receives each line as its batch starts playing. | Long-press (500 ms) a commit to pin one of six reactions (6.6) with `session.react`; reactions show on the row and pop on the board during the partner's Catch-up at that step. |
| Postcards | A `note` on a batch is displayed (4.8). | A "Add a postcard" link beside **Play** in async partner matches opens an 80-character field; the text travels as `ProposeOptions.note`. |
| `FairShakeCard` | The four sea words, a **Check it** button calling `fair.verify()`, and a result line: "Every shuffle and roll checks out. 37 moves replayed." or "This game didn't replay cleanly on this phone. The result stands; try again when you're both online." `children` render below. | Roll and draw list with expectation bars; a diagram of how the seed makes a roll. |
| `Curtain` | Full-screen cover (everything beneath is `aria-hidden` and not painted): "Pass the phone to Sam", their otter, and a button "I'm Sam. Show my hand" that needs a 600 ms press-and-hold. | Used by tabletop mode once `'tabletop'` is in `SHELL_MODES`; a rotate-the-phone hint. |
| `HeadStartOffer` | One row: a `Switch` "Head Start for Robin" (the trailing partner per `headToHead(...).lopsided`) and a `Select` of `def.headStarts` labels. Calls `onAccept({ forSeat, optionId })` or `onClear`. Renders nothing when there are no options or no lopsided run. Header chip text: "Head Start: Robin, 2 corners". | An illustrated offer card, and an inbox request so the trailing partner accepts it rather than the creator choosing. |
| `SeriesChip` | "Best of 5 · Sam 2 – 1 Robin" from `useSeries(seriesId)`; nothing when the id is missing or unknown. | Tap opens the series sheet; a best-of picker in the new-match sheet; a "Make it best of three?" offer on the result card. |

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
| Lobby loading | first cache read (milliseconds) | three `Skeleton` rows. No spinner for sync. |
| Lobby empty | no matches and no results | `EmptyState`: title "The table's set", body "Start a game with Sam. One move now, the reply whenever.", action **New game**. With a bot, the practice card is below. |
| Not paired | lobby and new-match sheet | Empty-state body becomes "Practise against the Tide while your other half is on the way." Partner and team are a `PartnerGate`. |
| Match loading | `session.phase === 'loading'` | the play surface with a `Skeleton` square in the View area and a skeleton status line; no buttons. |
| Preparing Catch-up | waiting on `history` / `stateAt` (up to 1.2 s) | the same skeleton square with the caption "Sam made a move…". The newest position is never flashed before the replay. |
| Match missing | `session.phase === 'missing'` | `EmptyState`: "That table's been cleared away", body "It may have been finished on another phone.", action **Back to the games**. |
| Match error | `session.phase === 'error'` | `EmptyState`: "The table wobbled", body "Nothing's lost. Give it another go.", actions **Try again** (remounts the route) and **Back to the games**. |
| Stale commit | 4.7 | silent retry, or "The table moved on a moment ago. Have another look." |
| Offline, partner match | `useConnection().online === false` | cached position is shown and readable; a move is held as in 4.7; the banner says so. The menu's Offer a draw, Call it and Shelve are disabled with the sub-label "Needs a connection". |
| Offline, practice | — | no banner; everything works. |
| View crashed | an error thrown by `def.View` | a local error boundary around the View area: "This board tripped over something." with **Reload the board**; the turn bar and menu stay usable. |
| Bot unavailable | `def.bot.connect()` throws | practice and team are hidden for this visit and the practice card says "The Tide is out just now." |
| Shelved | `session.phase === 'shelved'` | board visible and non-interactive; status "On the Back Shelf"; primary **Bring it back** for either partner. |

---
