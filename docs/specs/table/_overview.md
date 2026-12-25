# The Driftwood Table — domain overview (`table-*`)

Status: architecture for spec writers and builders. Binding inputs: `docs/BRIEF.md` and the two research notes
`docs/research/table--classic-games-catalog.md` (rules, test vectors, naming sheet; cited below as **Catalog §n**)
and `docs/research/table--digital-tabletop-ux.md` (interaction patterns, bots, kit shape; cited as **UX §n**).
Where this file and `docs/PLATFORM.md` disagree on a platform call name, PLATFORM.md wins; the shapes and
ownership rules here still hold.

Numbers in this file are starting values for tuning. Every game here is a traditional public-domain design
under a generic name, drawn in our own style. Nothing copies another product's name, board look, scorecard
layout, deck or wording.

---

## 1. Vision

Every couple has a drawer with a deck of cards, a few dice and the one board game they always play. The
Driftwood Table is that drawer: 28 traditional games for two on a table the otters built from driftwood. One
move at breakfast and the reply at midnight should feel like a small hello, and a whole game on the sofa should
feel like game night.

What makes it ours:

1. **A move is a hello.** Async by default. Opening a match first replays what your partner did (their otter's
   paw makes the moves), with any postcard or reaction they attached. Then it is your go.
2. **Never left waiting.** Every game has something to do alone: practice against **the Tide** (our house
   opponent), a solo or daily variant, or a game where both play at their own pace (Yacht Dice, Code Breaker).
3. **No clocks, no forfeits, no ratings.** A match never times out into a loss. Either partner can put a match
   on **the Back Shelf** and pick it up months later. Two people do not need Elo; they need a head-to-head
   record, recent form, and a trophy that changes hands.
4. **Shells for playing, glory for winning.** Both partners earn the same Shells for finishing a match. The
   winner gets the record, the trophy and the bragging rights. A skill gap never becomes a currency gap.
5. **Luck you can check.** Every shuffle and roll comes from a per-match seed (**Fair Shake**). Rolls cannot be
   re-rolled by refreshing, and the result screen shows a luck report, so nobody blames the app or each other.
6. **Our Rules.** Traditional games come with family arguments. Each game opens on a rules card with variant
   toggles; the couple saves and names their house rules once.
7. **Kind to a skill gap.** Luck-leaning defaults, opt-in **Head Start**, and **Us vs the Tide** (the couple
   plays one side together against the bot, alternating moves).
8. **One contract, many small games.** A game is a pure rules engine plus a thin view. Six kits supply
   everything else, so each game is a small module one engineer can build without touching anyone's files.

Long arcs for years of play: head-to-head records per game, best-of series, three travelling trophies, the
**Table Passport** (a stamp for each game you have finished together), **Tonight's Table** (a drafted
three-game evening), a **Twist of the Week**, and a deep backlog of further traditional games (section 9).

---

## 2. Lineup

35 modules: 6 kits and 29 features. This is above the suggested 30 because the scope names 29 games and each
game is its own module. Pig and War are merged into one feature (The Decider), Capture Go lives inside Go, and
everything at priority 3 can be dropped without affecting anything else. Nothing is XL.

Size: S 300–600 lines, M 600–1500, L 1500–3000, assuming the kits exist.
Deps use short names: **core** = `table-core-kit`, **shell** = `table-shell-kit`, **bot** = `table-bot-kit`,
**board** = `table-board-kit`, **cards** = `table-cards-kit`, **dice** = `table-dice-kit`.

| # | id | Title | Kind | One-line pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|---|
| 1 | `table-core-kit` | Table Engine | kit | The rules contract, match sessions (partner, team, solo, one-phone), turn log, undo ladder, seeds and sealed state, Our Rules, comfort settings, catalog, results. Headless. | L | 1 | none |
| 2 | `table-shell-kit` | Table Shell | kit | The shared screens around every game: lobby, new-match sheet, turn bar, catch-up replay, move log, rules sheet, result card, Fair Shake card. One component gives a game its whole route. | L | 1 | core |
| 3 | `table-bot-kit` | The Tide (bot harness) | kit | Web Worker search for any game that implements the contract: alpha-beta, expectimax, Monte Carlo, rule-based; three levels with human-like mistakes; hints. | M | 1 | core |
| 4 | `table-board-kit` | Board Kit | kit | SVG boards (grid, points, hex, graph, pits, backgammon points), original piece sets, tap-tap input with optional drag and loupe, animation queue, edge grid. | L | 1 | core |
| 5 | `table-cards-kit` | Playing-Card Kit | kit | Card model, seeded deals, meld and counting helpers, original SVG deck, hand fan, piles, meld rows, card grid, card motion. | L | 1 | core |
| 6 | `table-dice-kit` | Dice Kit | kit | Seeded dice, tumbling dice with hold toggles, pip faces, roll history, luck report. | M | 1 | core |
| 7 | `table-nook` | The Driftwood Table (hub) | feature | The domain's home: game shelf with filters, every match in one list, Back Shelf, records, trophies, Table Passport, Twist of the Week, Tonight's Table. | L | 1 | core, shell |
| 8 | `table-four-in-a-row` | Four in a Row | feature | Drop sea-glass discs into a driftwood rack; four in a line wins. The reference module for the domain. | S | 1 | core, shell, bot, board |
| 9 | `table-reversi` | Reversi | feature | Bracket and flip two-sided pebbles; the whole board can turn on the last move. | S | 1 | core, shell, bot, board |
| 10 | `table-mancala` | Mancala | feature | Sow pebbles around the pits, chain extra turns, capture across the board. | S | 1 | core, shell, bot, board |
| 11 | `table-dots-boxes` | Dots and Boxes | feature | Draw one line at a time; close a tide pool to claim it and go again. | S | 1 | core, shell, bot, board |
| 12 | `table-checkers` | Checkers | feature | Forced jumps, multi-jump chains and crowned kings, explained as you play. | M | 1 | core, shell, bot, board |
| 13 | `table-chess` | Chess | feature | Correspondence chess with postcards, a gentle bot, piece-odds head starts and Us vs the Tide. | M | 1 | core, shell, bot, board |
| 14 | `table-sea-battle` | Sea Battle | feature | Hide a small fleet on a tide chart and trade volleys of three shots per visit. | M | 1 | core, shell, bot, board |
| 15 | `table-code-breaker` | Code Breaker | feature | Set a secret code for your partner; they crack it in one sitting, then set one for you. | S | 1 | core, shell |
| 16 | `table-yacht` | Yacht Dice | feature | Thirteen turns of five dice; duel at your own pace, or share one card as a duet. | M | 1 | core, shell, bot, dice |
| 17 | `table-ten-thousand` | Ten Thousand | feature | Push-your-luck dice: bank it or roll again and risk the lot. | S | 1 | core, shell, bot, dice |
| 18 | `table-gin-rummy` | Gin Rummy | feature | The classic two-hand rummy: draw, discard, knock, with auto-arranged melds and itemised scoring. | L | 1 | core, shell, bot, cards |
| 19 | `table-golf` | Golf | feature | Six face-down cards, swap toward the lowest score, pairs in a column cancel. | M | 1 | core, shell, bot, cards |
| 20 | `table-backgammon` | Backgammon | feature | The full race-and-hit game with honest dice and a luck report. | L | 2 | core, shell, bot, board, dice |
| 21 | `table-cribbage` | Cribbage | feature | Fifteen-two and a peg track; counted for you with every point explained, or count it yourself. | L | 2 | core, shell, bot, cards |
| 22 | `table-crazy-eights` | Crazy Eights | feature | Match suit or rank, eights are wild, optional action-card house rules. | M | 2 | core, shell, bot, cards |
| 23 | `table-dominoes` | Dominoes | feature | Draw and Block games with a chain that snakes neatly around a phone screen. | M | 2 | core, shell, bot, dice |
| 24 | `table-liars-dice` | Liar's Dice | feature | Five hidden dice each, rising bids, and one question: do you believe them? | M | 2 | core, shell, bot, dice |
| 25 | `table-gomoku` | Gomoku | feature | Five in a row on a 13×13 grid, with a loupe for small cells and a swap rule for fairness. | S | 2 | core, shell, bot, board |
| 26 | `table-ultimate-ttt` | Ultimate Tic-Tac-Toe | feature | Nine small boards in one; your move chooses where your partner must play. | S | 2 | core, shell, bot, board |
| 27 | `table-morris` | Nine Men's Morris | feature | Place, slide and fly; every mill removes one of theirs. | M | 2 | core, shell, bot, board |
| 28 | `table-shut-the-box` | Shut the Box | feature | Roll and flip tiles down; duel over five rounds or try to shut it together. | S | 2 | core, shell, bot, dice |
| 29 | `table-deciders` | The Decider | feature | One-minute luck duels (Pig, one-pass War) for settling who cooks. | M | 2 | core, shell, dice, cards |
| 30 | `table-go` | Go 9×9 | feature | Small-board Go with area scoring, plus First Catch, a capture game that teaches it. | L | 3 | core, shell, bot, board |
| 31 | `table-hex` | Hex | feature | Connect your two shores across a field of hexagons; there are no draws. | S | 3 | core, shell, bot, board |
| 32 | `table-race` | Lagoon Lap | feature | A cross-and-circle race: roll, launch, bump your partner home, with no-choice turns played for you. | M | 3 | core, shell, bot, board, dice |
| 33 | `table-go-fish` | Go Fish | feature | Ask for a rank, collect pairs, remember what they asked for. | S | 3 | core, shell, bot, cards |
| 34 | `table-speed` | Speed | feature | A real-time card race for when you are both here; no turns, just fast thumbs. | M | 3 | core, shell, cards |
| 35 | `table-rummy` | Rummy | feature | Basic rummy: meld on the table, lay off on each other's melds, go out first. | M | 3 | core, shell, bot, cards |

---

## 3. Shared concepts and who owns them

### 3.1 Glossary (user-facing words)

| Word | Meaning |
|---|---|
| **The Driftwood Table** | The hub (`table-nook`) and the domain's name in the app. |
| **The Tide** | The house opponent (bot). Levels: **Ripple** (easy), **Swell** (medium), **Surge** (hard). It never taunts. |
| **Catch-up** | The short replay of what your partner (or the Tide) did since you last looked. Skippable, replayable. |
| **Our Rules** | The couple's saved variant choices for a game, with a name they pick. |
| **Fair Shake** | The per-match seed behind every shuffle and roll, shown as four sea words and checkable after the game. |
| **Luck report** | Result-screen panel: rolls or draws against expectation ("the dice loved you tonight"). |
| **Back Shelf** | Where shelved matches wait. Shelving is not a result. |
| **Head Start** | Opt-in handicap offered to the trailing partner after a lopsided run. Recorded separately. |
| **Us vs the Tide** | Team mode: both partners share one side and alternate moves against the bot. |
| **One-phone mode** | Pass-and-play on a single phone, with a curtain for hidden hands. |
| **Postcard** | A one-line note attached to a move, shown as the piece lands in Catch-up. |
| **Friendly stake** | A free-text line on a match ("loser makes tea"). Text only, never currency. |
| **Series** | Best of 3, 5 or 7 with alternating first move. |
| **Trophies** | Three travelling trophies: the **Driftwood Crown** (boards), the **Kelp Cup** (hands: cards and tiles), the **Lucky Limpet** (dice). |
| **Table Passport** | One stamp per game the two of you have finished together. |
| **Tonight's Table** | A drafted evening of three games (one luck, one skill, one bluff or mix) with a combined result. |
| **Twist of the Week** | A rotating variant preset of a familiar game. |

### 3.2 Ownership table

| Concept / state | Owner | Notes |
|---|---|---|
| Rules contract `TableGame`, seats, outcomes, events | core | Every game implements it. Pure functions only. |
| Seeds and random draws (`SeedCursor`) | core | Serialisable cursor stored inside game state. Built on the Game kit's seeded generator. |
| Match session (create, load, commit with compare-and-set, seat flips, notifications) | core, on the platform Match kit | A turn may be several commits by one seat. "Your turn" fires only when the seat to move changes. |
| Turn log and history replay | core | One small doc per commit. Any position is rebuilt from setup + moves. |
| Seen marker, undo ladder, take-back and draw requests, shelve, reactions, postcards, stakes | core (state), shell (UI) | See 3.4. |
| Sealed state and `viewFor` discipline | core | See 3.5. Components never receive what the viewer may not see. |
| Our Rules (variant specs, saved defaults), presets, Head Start options | core (store), shell (sheet), each game (the spec list) | |
| Comfort settings per member | core (store), shell (sheet) | Confirm policy, speed, piece style, card options, left-handed, learner hints. |
| Catalog of all table games | core | Static registry authored once from section 6. Games and the hub read it; nobody else edits it. |
| Result records, head-to-head maths, series | core | One record per finished partner or team match. The hub and result cards read them. |
| Rewards, feed posts and stats for a finished match | core result pipeline | Games never call platform rewards directly. See 5.2. |
| Lobby, new-match sheet, turn bar, catch-up, move log, rules sheet, result card, Fair Shake card, curtain, score sheet, race track | shell | `TableGameScreen` composes all of them. |
| Bot search, levels, hints | bot | Each game supplies an evaluation or policy and a tiny worker entry file. |
| Board geometry, pieces, marks, board input, board animation, themes | board | |
| Card model, deals, melds, counting helpers, card components and motion, card backs | cards | |
| Dice values from a seed, dice components, luck report maths, dice skins | dice | Also exports `PipFace`, used for domino tiles. |
| Trophies, passport, Tonight's Table, Twist of the Week, Back Shelf view | `table-nook` | Derived from core result records; nook owns only `table-nook.nights` and `table-nook.picks`. |
| A game's rules engine, view, evaluation, rules pages, feats | that game's feature | |

### 3.3 Session modes (uniform across games)

| Mode | Seats | Storage | When the partner is away |
|---|---|---|---|
| `partner` | me vs my partner | Match kit match + core turn docs | Async turns. If both are in the match (presence), live behaviours switch on: instant commit with a 3-second undo chip, ghost preview of the move the partner is considering. Same match, no mode switch. |
| `team` (Us vs the Tide) | the couple (alternating who moves) vs the Tide | as `partner` | The Tide's reply is computed on the mover's phone and committed with their move, so nobody waits for the bot. Perfect-information games only in v1. |
| `solo` | me vs the Tide | one private doc per member and game (also cached offline) | Fully offline. Not posted to the feed. Record kept separately from head-to-head. |
| `tabletop` (one-phone) | both partners on one device | local only | Not applicable; same room. Board flips or the far side rotates 180°; hidden-hand games show a curtain between turns. |

Speed is the only game that needs the platform Live kit (ready check, synced countdown, host-authoritative
relay). Everything else is document writes.

### 3.4 Turn, commit, catch-up and the undo ladder

- **Commit granularity.** Steps that reveal nothing (sliding checkers, picking dice to hold, arranging melds)
  stay local and freely undoable. A commit happens at **Play / End turn**, or immediately for an action that
  reveals information (roll, draw, fire). `TableGame.reveals(state, move)` marks the latter.
- **Seat flips.** `toMove(state)` says who acts next (`0`, `1`, `'both'` for simultaneous phases such as fleet
  placement or crib discards, `null` when over). One seat may commit several times in a row (roll, then move).
- **Catch-up.** Core keeps `lastRun`: the events of every commit the other seat made since the seat flipped.
  The shell plays those events through the game's own view at 450–600 ms a step, shows any postcard, then hands
  over. One tap skips; a button replays. Driven by `Applied.events`, so every game gets it for free.
- **Undo ladder.** (1) Local steps: always. (2) *Free undo*: a committed move can be taken back until the
  partner's seen marker passes it, if it revealed nothing. (3) *Live undo*: 3-second chip when both are present.
  (4) *Oops request*: after it is seen, one tap asks; the partner grants or declines with one tap. A per-match
  count is shown, never a limit. (5) Reveal actions are never undoable, and the button says so.
- **Flow helpers.** `forced(state, seat)` lets the session auto-play a single compulsory move (forced pass,
  only one legal play, "go" in cribbage) with a toast, if the member's comfort setting allows.
- **Why-not hints.** Tapping an illegal target calls `explainIllegal` and shows one friendly line plus a pulse
  on the piece the rule is about. Never a bare buzz.
- **No timers.** A match quiet for 14 days gets one "Still fancy this one?" card in the hub (keep / shelve /
  call it a draw, agreed by both). No push is sent for it.

### 3.5 Hidden information and randomness: the honour table

The platform has no per-feature server code, so a shared stock or a roll cannot be hidden from both phones
while still being usable by a partner who is alone (Catalog §6.9, UX §7.4). The domain adopts one model:

- **Sealed, not secret.** Full game state, including both hands, the stock order, fleets, codes and cupped
  dice, lives in the shared match document inside a masked field (`Sealed<S>`). Core unseals it, runs the pure
  engine, and hands components only `viewFor(state, me)`, where hidden things are replaced by `HIDDEN`. The app
  never renders what you should not see, and raw data is not human-readable at a glance. It is not a vault: a
  determined partner with developer tools could look. For two people who chose to play together on their
  phones, that is the right trade, and it is what makes every game fully playable while the partner is away
  (instant hit-or-miss in Sea Battle, instant answers in Go Fish, a whole Code Breaker puzzle in one sitting).
- **Fair Shake.** A match seed is created from device entropy and the match id at creation. Every shuffle and
  roll is `f(seed, counter)`, with the counter stored in state and advanced by compare-and-set. Rolls are
  identical on both phones and cannot be re-rolled by refreshing or reinstalling. After the game the Fair
  Shake card shows the seed as four sea words, re-runs the whole game from seed and moves, confirms it matches,
  and reveals what was hidden (both fleets, the stock order).
- **One sentence in every hidden-information game's rules sheet:** "The table keeps secrets on your honour: it
  never shows you your partner's cards, and after the game you can check every shuffle and roll."
- **Upgrade path, not v1.** If the platform later offers a generic sealed-set primitive or a server stamp on
  writes (section 5.5), core swaps the implementation behind `Sealed` and `SeedCursor`. No game changes.
- Bots receive `viewFor(state, botSeat)` only, use the same seeds, and never read hidden state. The rules sheet
  says so.

### 3.6 Data model (owned by core unless stated)

Collections are namespaced by the module that owns the data. `<game>` is a feature id such as `table-reversi`.

```ts
// Match kit match document for module <game>; core owns the `table` payload inside it.
interface TableMatchPayload {
  v: number;                               // TableGame.version
  mode: 'partner' | 'team';
  rules: Record<string, unknown>; rulesName?: string; presetId?: string;
  seed: string;
  game: unknown | Sealed<unknown>;         // full engine state; sealed when the game has viewFor
  commitNo: number;                        // total commits; compare-and-set guard with the doc revision
  toMove: 0 | 1 | 'both' | null;
  lastRun: { seat: 0 | 1; by: MemberId | 'tide'; from: number; events: TableEvent[]; note?: string } | null;
  seen: Record<MemberId, number>;          // highest commitNo each member has watched
  ask?: { kind: 'takeback' | 'draw'; by: MemberId; at: ServerTime };
  shelvedBy?: MemberId;
  stake?: string; headStart?: HeadStart; botLevel?: BotLevel;
  seriesId?: string; tags?: Record<string, string>;   // e.g. { night: '<id>', twist: '2027-W03' }
}
// <game>.turns/{matchId}.{commitNo}   one small doc per commit (history, time-lapse, reactions)
interface TurnDoc { matchId: string; n: number; seat: 0 | 1; by: MemberId | 'tide'; move: string; at: ServerTime;
                    note?: string; reactions?: Record<MemberId, ReactionId> }
// <game>.solo/{memberId}.{slot}       PRIVATE to its author; one or two practice slots per game
interface SoloDoc { v: number; rules: Record<string, unknown>; seed: string; game: unknown; moves: string[];
                    botLevel: BotLevel; updatedAt: ServerTime }
// table-core-kit.rules/{game}         the Raft's saved Our Rules for a game
// table-core-kit.comfort/{memberId}   per-member comfort settings (shared, not private)
// table-core-kit.results/{matchId}    one ResultRecord per finished partner or team match (4.1)
// table-core-kit.series/{seriesId}    best-of series
// table-nook.nights/{nightId}, table-nook.picks/{memberId}   owned by the hub (favourites, drafted evenings)
```

- Compare-and-set: every commit, take-back grant, draw agreement, shelve and series update.
- Merge writes: `seen.<memberId>`, reactions, comfort.
- Ephemeral channel `table:<matchId>` (only while both are present): `ghost` (move being considered),
  `pointer`, `emote`. Never required for correctness.
- Sizes stay small: a sealed card-game state is a few hundred bytes; turn docs are under 200 bytes each.

### 3.7 Interaction defaults (from UX §6; each member can override in comfort settings)

| Situation | Default |
|---|---|
| Async match, irreversible move, perfect information | Tap previews a ghost; a thumb-zone **Play** button commits; free undo until seen. |
| Both present (live) | Instant commit with a 3-second undo chip unless information was revealed. |
| Any cell under 36 px (10×10 and larger) | Always preview then confirm; loupe above the finger. |
| Multi-step turns (backgammon, multi-jumps, melds, dice holds) | Steps are local; one **End turn** commit. |
| Roll, draw, fire | Explicit button, never undoable, labelled as such. |
| Card from hand | Tap lifts, second tap on the card or the pile plays; drag-up is a shortcut. |
| Call it (resign), offer draw, shelve | Always a confirm dialog. |

Other fixed rules: tap-tap is primary and drag is an optional accelerator (10 px threshold, lifted offset
piece, dropping on the origin cancels). Each side is a colour **and** a pattern or shape. The partner's otter
sits beside their score. Buttons are at least 44 px. Animation 250–350 ms a move, speed 0.5× / 1× / 2× / off,
reduced motion swaps flights for cross-fades. A text move log (from `describe`) feeds a polite live region.
Learner hints (legal-move dots, coach line) are on for a member's first three matches of a game, then a toggle.

### 3.8 Standard game module layout

Every game feature uses the same files, so a builder can copy `table-four-in-a-row` and fill it in:

```
src/features/table-<game>/
  index.tsx        default export: <TableGameScreen def={def} />
  def.ts           TableGameDef: rule specs, presets, head starts, rules pages, feats, score lines
  rules.ts         the pure engine: TableGame<State, Move, Event, Rules>
  rules.test.ts    golden vectors from Catalog §6 + fuzzSelfPlay
  View.tsx         the board, built from kit components; plays events it is handed
  bot.ts           evaluation or policy + level tuning (omit if no bot)
  bot.worker.ts    two lines: serveBot(spec)
  content.ts       rules pages and all copy
```

---

## 4. Kit APIs

Sketches for the kit spec writers to firm up. `MemberId`, `ModuleId`, `ServerTime` and `DeepLink` come from
the platform.

### 4.1 `table-core-kit` (headless)

```ts
// ---- seats, outcomes, events ------------------------------------------
export type Seat = 0 | 1;
export type Outcome =
  | { kind: 'win'; winner: Seat; reason: string; margin?: number; value?: number }   // value: gammon 2, skunk 2 ...
  | { kind: 'draw'; reason: string };
export interface TableEvent { t: string; seat?: Seat; [k: string]: unknown }          // one animation/log unit
export interface Applied<S, E> { state: S; events: E[] }
export class IllegalMoveError extends Error { reason: string }

// ---- seeded randomness that lives inside game state --------------------
export interface SeedCursor { seed: string; n: number }
export function newSeed(matchId: string): string;
export function seedWords(seed: string): [string, string, string, string];           // "kelp · lantern · pebble · gull"
export function fork(cur: SeedCursor, label: string): SeedCursor;                     // independent stream (per seat, per deal)
export function nextInts(cur: SeedCursor, count: number, maxExclusive: number): [number[], SeedCursor];
export function shuffled<T>(cur: SeedCursor, items: readonly T[]): [T[], SeedCursor];

// ---- the contract every game implements --------------------------------
export interface TableGame<S, M, E extends TableEvent = TableEvent, O = Record<string, unknown>> {
  id: ModuleId;                                         // 'table-reversi'
  version: number;                                      // bump when S changes shape
  setup(rules: O, seed: SeedCursor, ctx: { firstSeat: Seat; headStart?: HeadStart }): S;
  toMove(s: S): Seat | 'both' | null;
  legalMoves(s: S, seat: Seat): M[];
  apply(s: S, m: M, seat: Seat): Applied<S, E>;         // pure; throws IllegalMoveError
  outcome(s: S): Outcome | null;
  scores?(s: S): [number, number];
  viewFor?(s: S, seat: Seat | 'spectator'): S;          // present only in hidden-information games
  reveals?(s: S, m: M): boolean;                        // true: new information appears, never undoable
  forced?(s: S, seat: Seat): M | null;                  // a single compulsory move the session may auto-play
  explainIllegal?(s: S, attempt: unknown, seat: Seat): string | null;
  describe(e: E, names: [string, string]): string;      // one line for the log and screen readers
  encode?(m: M): string; decode?(t: string): M;         // compact history; JSON by default
}
export const HIDDEN = -1;                               // what a view holds in place of a hidden card, die or cell
export type Sealed<T> = { $sealed: string };

// ---- sessions ----------------------------------------------------------
export type TableMode = 'partner' | 'team' | 'solo' | 'tabletop';
export type BotLevel = 'ripple' | 'swell' | 'surge';
export interface HeadStart { forSeat: Seat; optionId: string }
export interface NewMatchOptions<O> {
  mode: TableMode; rules: O; rulesName?: string; presetId?: string;
  first?: Seat | 'loser-starts' | 'random';             // default 'loser-starts', random for a first match
  botLevel?: BotLevel; headStart?: HeadStart; stake?: string;
  seriesId?: string; tags?: Record<string, string>;
}
export function createTableMatch<O>(game: TableGame<any, any, any, O>, o: NewMatchOptions<O>): Promise<{ matchId: string }>;

export interface TurnRecord<M, E> { n: number; seat: Seat; by: MemberId | 'tide'; move: M; events: E[]; at: ServerTime;
                                    note?: string; reactions?: Record<MemberId, ReactionId> }
export type BotChooser<S, M> = (view: S, seat: Seat, level: BotLevel, seed: string) => Promise<M>;

export interface TableSession<S, M, E> {
  phase: 'loading' | 'active' | 'over' | 'shelved' | 'missing' | 'error';
  matchId: string; mode: TableMode; rules: unknown; rulesName?: string;
  seats: [SeatInfo, SeatInfo];                          // member or 'tide', name, colour, otter look
  me: Seat;                                             // tabletop: the seat acting now
  view: S;                                              // already viewFor(me)
  toMove: Seat | 'both' | null; myTurn: boolean; legal: M[];
  outcome: Outcome | null;
  catchUp: { seat: Seat; events: E[]; note?: string } | null; markSeen(): void;
  play(m: M, extra?: { note?: string }): Promise<{ ok: true } | { ok: false; reason: 'stale' | 'illegal' | 'offline' }>;
  canUndo: 'free' | 'live' | 'ask' | 'no'; undo(): Promise<boolean>;
  askTakeback(): Promise<void>; answerTakeback(grant: boolean): Promise<void>;
  offerDraw(): Promise<void>; answerDraw(accept: boolean): Promise<void>;
  resign(): Promise<void>; shelve(): Promise<void>; unshelve(): Promise<void>;
  react(commitNo: number, r: ReactionId | null): Promise<void>;
  history(): Promise<TurnRecord<M, E>[]>; stateAt(commitNo: number): Promise<S>;
  partnerHere: boolean; ghost: M | null; sendGhost(m: M | null): void;
  fair: FairSeal;
  rematch(o?: Partial<NewMatchOptions<unknown>>): Promise<{ matchId: string }>;
}
export function useTableSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, matchId: string, opts?: { bot?: BotChooser<S, M> }): TableSession<S, M, E>;
export function useSoloSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, slot: string, opts: { bot: BotChooser<S, M> }): TableSession<S, M, E> & { restart(o: NewMatchOptions<unknown>): void };
export function useTabletopSession<S, M, E extends TableEvent>(game: TableGame<S, M, E, any>, o: NewMatchOptions<unknown>): TableSession<S, M, E>;

export interface FairSeal { words: string[]; verify(): Promise<{ ok: boolean; commitsChecked: number }>; finalState?: unknown }

// ---- Our Rules, presets, comfort ---------------------------------------
export type RuleSpec<O> =
  | { key: keyof O & string; kind: 'toggle'; label: string; help: string; default: boolean }
  | { key: keyof O & string; kind: 'choice'; label: string; help: string; default: string | number;
      options: { value: string | number; label: string }[] };
export interface RulePreset<O> { id: string; title: string; blurb: string; kind: 'classic' | 'quick' | 'twist'; rules: Partial<O> }
export interface HeadStartOption<O> { id: string; label: string; apply(rules: O): Partial<O> }
export function defaultRules<O>(specs: RuleSpec<O>[]): O;
export function useOurRules<O>(game: ModuleId, specs: RuleSpec<O>[]): { rules: O; name?: string; save(r: O, name?: string): Promise<void> };
export function ruleChips<O>(specs: RuleSpec<O>[], rules: O): string[];   // non-default choices, for the match header

export interface Comfort {
  confirm: 'auto' | 'always' | 'never'; drag: boolean; speed: 0.5 | 1 | 2 | 'off';
  autoForced: boolean; learnerHints: 'auto' | 'on' | 'off'; leftHanded: boolean;
  pieceStyle: string; boardTheme: string; fourColourSuits: boolean; largeIndex: boolean; cardBack: string; diceSkin: string;
}
export function useComfort(): [Comfort, (patch: Partial<Comfort>) => void];
export function confirmPolicy(i: { live: boolean; cellPx?: number; reveals: boolean; multiStep: boolean; comfort: Comfort }):
  'instant' | 'instant-undo' | 'preview' | 'explicit';

// ---- catalog, results, series ------------------------------------------
export interface CatalogEntry {
  id: ModuleId; title: string; blurb: string;
  family: 'board' | 'hands' | 'dice'; flavour: 'skill' | 'luck' | 'mix' | 'bluff' | 'reflex';
  minutes: [number, number]; asyncFit: 'A' | 'B' | 'C' | 'live';
  weight: 1 | 2 | 3; minCommitsEach: number;            // reward tier and anti-farm floor
  modes: TableMode[]; hidden: boolean;
  presets: { id: string; title: string; kind: 'classic' | 'quick' | 'twist' }[];
}
export const TABLE_CATALOG: readonly CatalogEntry[];
export function catalogEntry(id: ModuleId): CatalogEntry;

export interface ResultRecord {
  matchId: string; game: ModuleId; mode: 'partner' | 'team'; finishedAt: ServerTime;
  outcome: Outcome; seats: [MemberId | 'tide', MemberId | 'tide']; firstSeat: Seat;
  scores?: [number, number]; commits: number; presetId?: string; rulesName?: string;
  headStart?: HeadStart; feats: string[]; tags: Record<string, string>; rewarded: boolean;
}
export function useResults(filter?: { game?: ModuleId; tag?: [string, string]; limit?: number }): ResultRecord[];
export function headToHead(results: ResultRecord[]): {
  wins: Record<MemberId, number>; draws: number; form: (MemberId | 'draw')[]; byFirstSeat: [number, number]; lopsided?: MemberId };
export interface Series { id: string; game: ModuleId | 'mixed'; bestOf: 3 | 5 | 7; score: Record<MemberId, number>;
                          matchIds: string[]; winner?: MemberId }
export function startSeries(game: ModuleId | 'mixed', bestOf: 3 | 5 | 7): Promise<Series>;
export function useSeries(id: string | undefined): Series | null;

export interface LuckReport { headline: string; lines: { label: string; values: [string, string]; expected?: string }[] }
export interface Feat { id: string; line: string; seat?: Seat; feed: boolean }          // "Shut the box!", "Five of a kind"
export interface BreakdownLine { label: string; values: [number | string, number | string]; cards?: number[] }

// ---- test helpers ------------------------------------------------------
export function fuzzSelfPlay<S, M>(game: TableGame<S, M, any, any>, o: {
  games: number; rules: unknown; seed: string; maxCommits: number; invariant?(s: S): void }): { finished: number; longest: number };
export function replay<S, M>(game: TableGame<S, M, any, any>, rules: unknown, seed: string, first: Seat, moves: M[]): S;
```

### 4.2 `table-shell-kit` (shared screens)

```ts
export interface RulesPage { title: string; body: string; demo?: () => JSX.Element }   // 3–6 pages; demo = tiny live board
export interface ViewProps<S, M, E> {
  session: TableSession<S, M, E>; view: S; me: Seat; legal: M[];
  interactive: boolean;                     // false during catch-up, off-turn, or when over
  playing: E[] | null; onPlayed(): void;    // events to animate now (catch-up, the Tide's reply, my own commit)
  propose(m: M): void;                      // goes through confirmPolicy: ghost + Play, instant, or explicit
  proposed: M | null; ghost: M | null;      // my previewed move; the move my partner is considering (live)
  comfort: Comfort; hints: boolean;
  why(line: string): void;                  // friendly illegal-move line
}
export interface TableGameDef<S, M, E extends TableEvent, O> {
  game: TableGame<S, M, E, O>;
  ruleSpecs: RuleSpec<O>[]; presets: RulePreset<O>[]; headStarts?: HeadStartOption<O>[];
  rulesPages: RulesPage[];
  View: ComponentType<ViewProps<S, M, E>>;
  bot?: { connect(): BotHandle<S, M>; levels: BotLevel[] };
  scoreLines?(s: S, names: [string, string]): BreakdownLine[];
  luck?(turns: TurnRecord<M, E>[], final: S): LuckReport | null;
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];
  layout?: { flipForSeat1?: boolean; multiStep?: boolean; cellPx?: number; primaryLabel?: string };
}
/** The whole route for a game: lobby → new match → play → result. Reads ?m, ?new, ?mode, ?preset, ?tag, ?series, ?stake. */
export function TableGameScreen<S, M, E extends TableEvent, O>(p: { def: TableGameDef<S, M, E, O> }): JSX.Element;

// Building blocks, exported for games with unusual layouts (Speed, The Decider, Yacht duel)
export function TableLobby(p: { def: TableGameDef<any, any, any, any> }): JSX.Element;       // your turn / their turn / finished, record, practice, rules
export function NewMatchSheet(p: { def: TableGameDef<any, any, any, any>; onCreate(o: NewMatchOptions<unknown>): void }): JSX.Element;
export function TableShell(p: { session: TableSession<any, any, any>; title: string; chips?: string[]; menu?: MenuItem[];
                                footer?: ReactNode; children: ReactNode }): JSX.Element;
export function TurnBar(p: { session: TableSession<any, any, any>; scores?: [ReactNode, ReactNode];
                             primary?: { label: string; onPress(): void; disabled?: boolean };
                             secondary?: { label: string; onPress(): void } }): JSX.Element;
export function CatchUp(p: { events: TableEvent[]; lines: string[]; note?: string; speed: Comfort['speed'];
                             onDone(): void; children(playing: TableEvent[] | null, onPlayed: () => void): ReactNode }): JSX.Element;
export function MoveLog(p: { session: TableSession<any, any, any>; describe(e: TableEvent): string }): JSX.Element;   // long-press to react
export function RulesSheet(p: { pages: RulesPage[]; honourLine?: boolean }): JSX.Element;
export function OurRulesSheet<O>(p: { specs: RuleSpec<O>[]; presets: RulePreset<O>[]; value: O; onChange(r: O, name?: string): void }): JSX.Element;
export function ComfortSheet(): JSX.Element;
export function ResultCard(p: { session: TableSession<any, any, any>; lines?: BreakdownLine[]; luck?: LuckReport | null; feats?: Feat[] }): JSX.Element;
export function FairShakeCard(p: { fair: FairSeal; children?: ReactNode }): JSX.Element;       // children: revealed fleets, stock order, roll list
export function Curtain(p: { toName: string; onReady(): void }): JSX.Element;                  // one-phone hand-over
export function ScoreSheet(p: { columns: [string, string]; rows: { label: string; values: [ReactNode, ReactNode]; open?: [boolean, boolean] }[];
                                totals?: [number, number]; onPick?(rowIndex: number): void }): JSX.Element;
export function RaceTrack(p: { target: number; scores: [number, number]; marks?: number[] }): JSX.Element;   // peg-track style, always with numerals
export function SeriesChip(p: { seriesId?: string }): JSX.Element; export function StakeChip(p: { text?: string }): JSX.Element;
export function HeadStartOffer(p: { def: TableGameDef<any, any, any, any>; onAccept(h: HeadStart): void }): JSX.Element;
```

### 4.3 `table-bot-kit`

```ts
export interface LevelTuning { depth?: number; rollouts?: number; timeBoxMs: number; blunderRate: number; evalNoise: number; thinkMs: [number, number] }
export interface Strategy<S, M> { pick(game: TableGame<S, M, any, any>, view: S, seat: Seat, tune: LevelTuning, rng: () => number): M }
export function alphaBeta<S, M>(o: { evaluate(s: S, seat: Seat): number; order?(s: S, moves: M[]): M[]; quiet?(s: S): boolean }): Strategy<S, M>;   // iterative deepening, time-boxed
export function expectimax<S, M>(o: { evaluate(s: S, seat: Seat): number; chances?(s: S): { p: number; state: S }[] }): Strategy<S, M>;
export function monteCarlo<S, M>(o: { determinize?(view: S, seat: Seat, rng: () => number): S; playout?(s: S, rng: () => number): Outcome }): Strategy<S, M>;
export function greedy<S, M>(o: { score(s: S, m: M, seat: Seat): number }): Strategy<S, M>;
export function ruleBased<S, M>(pick: (view: S, legal: M[], seat: Seat, level: BotLevel, rng: () => number) => M): Strategy<S, M>;

export interface BotSpec<S, M> { game: TableGame<S, M, any, any>; strategy: Strategy<S, M> | Record<BotLevel, Strategy<S, M>>;
                                 levels: Record<BotLevel, LevelTuning> }
export function serveBot<S, M>(spec: BotSpec<S, M>): void;                        // call inside the game's bot.worker.ts
export interface BotHandle<S, M> { choose: BotChooser<S, M>; hint(view: S, seat: Seat): Promise<M | null>; dispose(): void }
export function connectBot<S, M>(makeWorker: () => Worker, spec: BotSpec<S, M>): BotHandle<S, M>;   // falls back to time-sliced search on the main thread
export const DEFAULT_LEVELS: Record<BotLevel, LevelTuning>;                       // ripple: shallow + 25 % blunders; surge: deep + 2 %
```

### 4.4 `table-board-kit`

```ts
export type CellId = number;
export interface Geometry {
  kind: 'cells' | 'points' | 'hex' | 'graph' | 'pits' | 'track';
  width: number; height: number;                                    // viewBox units
  cells: { id: CellId; x: number; y: number; r: number; shape: 'square' | 'circle' | 'hex' | 'pit' | 'store' | 'triangle'; label: string }[];
  lines?: [number, number, number, number][];                       // board markings
  neighbours(id: CellId): CellId[];
}
export function squareGrid(rows: number, cols: number, o?: { on?: 'cells' | 'points'; checkered?: boolean; coords?: boolean; stars?: CellId[] }): Geometry;
export function hexRhombus(n: number): Geometry;
export function graphBoard(nodes: { x: number; y: number }[], links: [number, number][]): Geometry;   // morris, race loops
export function pitBoard(perSide: number): Geometry;                // two rows of houses and two stores
export function pointsBoard(): Geometry;                            // 24 points, bar, two bear-off trays
export function at(g: Geometry, row: number, col: number): CellId;

export interface Token { id: string; cell: CellId; side: Seat | 'neutral'; kind?: string; count?: number; crowned?: boolean; stack?: number }
export type Mark = { cell: CellId; side?: Seat;
  kind: 'legal' | 'capture' | 'selected' | 'last-from' | 'last-to' | 'ghost' | 'forced' | 'threat' | 'win' | 'hint' | 'hit' | 'miss' };
export function Board(p: {
  geometry: Geometry; tokens: Token[]; marks?: Mark[]; flip?: boolean;
  renderToken?(t: Token, px: number): ReactNode;                    // defaults to the member's piece style
  onCell?(id: CellId): void; onDrag?(from: CellId, to: CellId): void; canDrag?(id: CellId): boolean;
  loupe?: boolean; describeCell?(id: CellId): string; overlay?: ReactNode;
}): JSX.Element;
export function useSelectMove(o: { canSelect(c: CellId): boolean; targets(from: CellId): { cell: CellId; capture?: boolean }[];
                                   onMove(from: CellId, to: CellId): void; why?(c: CellId): string | null }):
  { selected: CellId | null; marks: Mark[]; onCell(id: CellId): void; onDrag(from: CellId, to: CellId): void; clear(): void };
export type BoardAnim =
  | { t: 'place' | 'remove' | 'flip' | 'promote' | 'pulse'; token?: string; cell: CellId; side?: Seat }
  | { t: 'move' | 'drop' | 'hop'; token: string; from?: CellId; to: CellId; via?: CellId[] }
  | { t: 'sow'; from: CellId; path: CellId[] } | { t: 'line'; cells: CellId[]; side: Seat };
export function useBoardAnimator(speed: Comfort['speed']): { run(a: BoardAnim[]): Promise<void>; skip(): void; busy: boolean; layer: ReactNode };

// Original piece art: colour + pattern + shape per side, never colour alone
export function Disc(p: PieceProps): JSX.Element; export function Stone(p: PieceProps): JSX.Element;
export function Checker(p: PieceProps & { crowned?: boolean }): JSX.Element; export function Pebbles(p: { count: number }): JSX.Element;   // always with a numeral
export function ChessPiece(p: { kind: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'; side: Seat }): JSX.Element;
export function EdgeGrid(p: { rows: number; cols: number; edges: Record<string, Seat>; boxes: (Seat | null)[]; last?: string[];
                              ghost?: string | null; onEdge?(edgeId: string): void }): JSX.Element;      // dots and boxes, 40 px hit areas
export const PIECE_STYLES: readonly PieceStyle[]; export const BOARD_THEMES: readonly BoardTheme[];      // 3 of each in v1
```

### 4.5 `table-cards-kit`

```ts
export type CardId = number;                                         // 0..51 standard, 52..53 jokers, HIDDEN = face down
export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export function suitOf(c: CardId): Suit; export function rankOf(c: CardId): number;   // 1 = ace .. 13 = king
export function cardId(suit: Suit, rank: number): CardId; export function cardName(c: CardId): string;   // "seven of hearts"
export function freshDeck(o?: { jokers?: 0 | 1 | 2; ranks?: number[] }): CardId[];
export function deal(cur: SeedCursor, deck: CardId[], hands: number[]): { hands: CardId[][]; stock: CardId[]; cur: SeedCursor };
export function sortHand(cards: CardId[], by: 'suit' | 'rank', o?: { aceHigh?: boolean }): CardId[];
// meld and counting helpers (pure, unit tested with Catalog §6 vectors)
export function findSets(cards: CardId[]): CardId[][]; export function findRuns(cards: CardId[], o?: { aceHigh?: boolean; min?: number }): CardId[][];
export function bestMelds(cards: CardId[], value: (c: CardId) => number): { melds: CardId[][]; deadwood: CardId[]; total: number };
export function layoffs(deadwood: CardId[], onto: CardId[][]): { laid: { card: CardId; meld: number }[]; left: CardId[] };
export function fifteens(cards: CardId[]): CardId[][]; export function pairsIn(cards: CardId[]): CardId[][]; export function runsIn(cards: CardId[]): CardId[][];
export function maskZone(cards: CardId[], visible: boolean): CardId[];   // for viewFor: replaces cards with HIDDEN

export function PlayingCard(p: { id: CardId; size?: 'sm' | 'md' | 'lg'; selected?: boolean; dimmed?: boolean; glow?: boolean; onTap?(): void }): JSX.Element;
export function Hand(p: { cards: CardId[]; selected?: CardId[]; playable?: CardId[]; onTap?(c: CardId): void; onPlay?(c: CardId): void;
                          onReorder?(cards: CardId[]): void; sortButton?: boolean; groups?: CardId[][] }): JSX.Element;   // fan to 10, two rows or scroll above
export function OpponentHand(p: { count: number }): JSX.Element;
export function Pile(p: { top?: CardId; count: number; label: string; faceDown?: boolean; fan?: number; onTap?(): void; glow?: boolean }): JSX.Element;
export function MeldRow(p: { melds: CardId[][]; owner?: Seat; onMeldTap?(i: number): void }): JSX.Element;
export function CardGrid(p: { rows: number; cols: number; cards: CardId[]; onTap?(i: number): void; marks?: Record<number, 'pair' | 'new'> }): JSX.Element;
export type CardAnim = { t: 'deal' | 'draw' | 'play' | 'discard' | 'flip' | 'collect' | 'bounce'; card: CardId; from: ZoneRef; to: ZoneRef };
export function useCardAnimator(speed: Comfort['speed']): { run(a: CardAnim[]): Promise<void>; skip(): void; layer: ReactNode };
export const CARD_BACKS: readonly CardBack[];                        // original designs; 3 in v1
```

### 4.6 `table-dice-kit`

```ts
export function rollDice(cur: SeedCursor, count: number, sides?: number): [number[], SeedCursor];
export interface RollRecord { seat: Seat; dice: number[]; kept?: boolean[]; commitNo: number }
export function Die(p: { value: number; held?: boolean; rolling?: boolean; size?: number; onTap?(): void }): JSX.Element;
export function DiceTray(p: { dice: number[]; held?: boolean[]; rolling?: boolean; selectable?: boolean[]; onToggle?(i: number): void; onSettled?(): void }): JSX.Element;
export function RollButton(p: { label?: string; left?: number; disabled?: boolean; onRoll(): void }): JSX.Element;   // "Roll (2 left)"; says rolls cannot be undone
export function PipFace(p: { value: number; size: number }): JSX.Element;                                            // also used for domino halves
export function RollHistory(p: { rolls: RollRecord[]; names: [string, string] }): JSX.Element;
export function luckReport(rolls: RollRecord[], o?: { sides?: number; countDoubles?: boolean }): LuckReport;         // mean vs expected, doubles vs expected, luckiest roll
export const DICE_SKINS: readonly DiceSkin[];
```

---

## 5. How it all connects

### 5.1 Flow

```
                      ┌──────────── table-nook (hub) ────────────┐
                      │ shelf · all matches · Back Shelf · records │
   deep links  <──────┤ trophies · passport · twist · Tonight's   ├──── reads results, series, catalog
   /f/table-<game>    └───────────────────────────────────────────┘
          │
          ▼
  table-<game>:  def.ts + rules.ts + View.tsx + bot.ts
          │  <TableGameScreen def>                       (shell)
          ▼
  useTableSession ── compare-and-set commits ──> Match kit match doc + <game>.turns     (core)
          │                    │
          │                    ├─ seat flips ──> "your turn" notification (Match kit)
          │                    └─ match over ──> result pipeline: ResultRecord, rewards, feed, stats, series
          ├─ bot (worker)                                           (bot)
          └─ View uses Board / Hand / DiceTray and plays events     (board, cards, dice)
```

Rules of connection:

- **Features never import each other.** The hub knows games only through `TABLE_CATALOG` and deep links, and
  shows a tile only if the platform's feature registry has that module.
- **One result pipeline.** When `outcome` becomes non-null, core writes the `ResultRecord`, grants rewards,
  updates stats and series, and posts feed moments. Game modules only supply `feats` and `scoreLines`.
- **Tags carry context.** The hub starts matches by deep link with `tag=night:<id>` or `tag=twist:<week>`;
  the tag is copied into the result record, which is how Tonight's Table learns its scores.
- **Kits do not know games.** No kit contains a rule of any specific game. Cribbage counting helpers and meld
  search live in the cards kit because several games share them.

### 5.2 Platform services

| Service | How the table domain uses it |
|---|---|
| Match kit | Match creation, compare-and-set turn writes, "your turn" notifications, rematch, resign, lobby list. Core adds the payload in 3.6. If the Match kit cannot hold several commits per turn or a custom payload, core falls back to plain synced documents with the same shapes. |
| Synced documents | Turn docs, Our Rules, comfort, results, series, hub docs. Private documents only for solo practice. |
| Realtime and presence | Presence decides live behaviours. Channel `table:<matchId>` for ghost moves and emotes. Presence text is "at the Driftwood Table", never the specific game. |
| Live kit | `table-speed` only. |
| Game kit | Seeded generator (under `SeedCursor`), synthesized sounds (click, slide, flip, shuffle, dice rattle, chime), haptics, particles for wins. |
| Rewards | Through the core result pipeline, reason codes `table.<game>.<event>`, inside platform daily caps. Table below. |
| Notifications and inbox | "Your turn" once per seat flip (the platform bundles several waiting matches into one). Requests (take-back, draw, rematch, head start, series) are inbox items, not pushes. Nothing is sent for reactions, postcards alone, quiet matches, or anything that tells one partner the other has not played. |
| Activity feed | See list below. Solo practice, resignations and shelving never post. |
| Stats and head-to-head | Per game: played, wins per member, draws, by first seat, with Head Start counted separately. Domain: `table.finished`, `table.team-wins`, `table.passport`. |
| Deep links | Section 5.3. |

Rewards (starting values; `w` is the catalog weight 1–3):

| Event | Shells (each partner) | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, win, lose or draw, each seat past `minCommitsEach` | 4 × w | none | 5 × w |
| Us vs the Tide won | 4 × w | 1, first team win of the day | 8 × w |
| Duet target reached (Yacht, Shut the Box) | 4 | 1 for the top tier, first of the day | 10 |
| Solo practice game finished | 1, at most 5 a day | none | none |
| Table Passport stamp (first finished partner match of a game) | 10 | 1 | 20 |
| Series decided | 6 | 1 | 15 |
| Tonight's Table finished | 10 | 1 | 25 |

The winner earns nothing extra in currency. Called-off matches below the commit floor earn nothing.

Feed moments: partner match finished (one line, score, a feat if any); a trophy changes hands; a series is
decided; a passport stamp; a team win at Surge; a Decider verdict if the couple ticks "post it"; rare feats
(five of a kind, a shut box, a 29 hand, a gammon, checkmate, a gin hand).

### 5.3 Deep links

| Link | Opens |
|---|---|
| `/f/table-nook?tab=shelf\|matches\|records\|passport\|night` | The hub on that tab. |
| `/f/table-<game>` | That game's lobby. |
| `/f/table-<game>?m=<matchId>` | The match, landing on Catch-up. Used by "your turn" notifications. |
| `/f/table-<game>?new=1&mode=partner\|team\|solo\|tabletop&preset=<id>&tag=<k>:<v>&series=<id>&stake=<text>` | The new-match sheet, pre-filled. |
| `/f/table-deciders?q=<text>&game=pig\|war` | The Decider with the question filled in (for Together's decision tools). |

### 5.4 Boundaries with other domains (please check against their overviews)

| Topic | Owner | Note |
|---|---|---|
| Word, puzzle, arcade, party and conversation games | their domains | Not built here. Pairs (concentration) is left to arcade; say so if they want it here. |
| Chat | Together | A match offers postcards and move reactions only; the menu links to chat. |
| Decision tools (coin, wheel, "what shall we eat") | Together | The Decider is a game they can deep-link to. |
| Couple-written stake lists, photo decks, prompt tiles | Together, party | v1 stakes are free text. Pulling from lists is deferred until those domains expose a reader. |
| Otter art in turn bars and Catch-up | Cove (`OtterAvatar` from the otter kit, via the platform identity) | We use the avatar the platform exposes; no dependency on pet kits is declared. |
| Table skins as Cove items; a trophy on the otters' shelf | Cove goods | Deferred. v1 ships three free themes per kit. We publish trophy holders as stats for the Cove to read. |
| Global Play tab, onboarding, reward caps, push delivery | meta | The hub is the table section only. |

### 5.5 Asks of the platform (none are blockers)

1. **Match kit:** allow several commits per turn with a seat-flip flag, an opaque payload, and listing matches
   across module ids with the `table-` prefix (for the hub's single list).
2. **Feature registry:** a way to ask whether a module id is installed.
3. **Optional, later:** a generic sealed-set primitive in the Raft's Durable Object (hold a shuffled list or a
   secret map; draw to a private document; test a cell), or a server stamp on writes that core can mix into
   rolls so even a determined partner cannot predict them. Either drops in behind `Sealed` and `SeedCursor`.
4. **Stats:** head-to-head entries that accept two tags (who started, head start used).

---

## 6. Catalog seed (authored once in `table-core-kit`; also the defaults for each game spec)

Async fit: A great, B fine, C best live, live = needs both online. `w` = reward weight. Floor = `minCommitsEach`.

| Game | Family | Flavour | Minutes | Async | w | Floor | Classic (default) | Quick preset | Twist presets | The Tide | Head Start |
|---|---|---|---|---|---|---|---|---|---|---|---|
| four-in-a-row | board | skill | 3–8 | A | 1 | 4 | 7×6, loser starts | none | Pop Out; five in a row on 9×6 | alpha-beta depth 2 / 5 / 8, centre first | always moves first |
| reversi | board | skill | 10–20 | A | 2 | 8 | 8×8, fixed opening | 6×6 | Open centre | alpha-beta 1 / 3 / 5, corners + mobility, exact last 8 | 1–4 corners |
| mancala | board | skill | 5–10 | A | 1 | 5 | 4 seeds, capture needs a non-empty opposite house | 3 seeds | 6 seeds; empty capture; swap after first move | alpha-beta 2 / 6 / 10 | +2 or +4 in store |
| dots-boxes | board | skill | 5–10 | A | 1 | 8 | 5×5 boxes | 3×3 | Border drawn; 6×6 | rules, chain counting at Surge | none |
| checkers | board | skill | 10–20 | A | 2 | 8 | English rules, forced capture | none | Relaxed jumps; Giveaway | alpha-beta 2 / 5 / 8 | leader starts with 11 or 10 men |
| chess | board | skill | 20–60 | A | 3 | 8 | Standard, no clock | none | none in v1 | alpha-beta 2–4 + quiescence | knight, rook or queen odds |
| sea-battle | board | mix | 10–15 | A | 2 | 4 | 8×8 chart, fleet 4-3-3-2-2, volleys of 3 | none | Classic 10×10 single shots, fire again on a hit; Salvo; no touching | probability heat-map | leader fires 2 a volley |
| code-breaker | board | skill | 5–10 | A | 1 | 1 | 4 slots, 6 symbols, repeats, 10 guesses, best of 3 rounds | single round | Easy (no repeats); Hard (5 of 8) | candidate elimination (as rival guesser) | +2 guesses |
| yacht | dice | mix | 8–12 | A | 2 | 13 | 13-box card, no joker | Lower deck (7 boxes) | Duet (shared card, targets) | expected value over 32 keep choices | +20 points |
| ten-thousand | dice | luck | 10–15 | A | 2 | 4 | to 5,000 | to 2,500 | to 10,000 with a 500 opening threshold | bank thresholds by dice left and score gap | +500 |
| gin-rummy | hands | mix | 15–30 | B | 3 | 6 | to 100, knock at 10, gin 25, undercut 25 | to 50 | Oklahoma; straight gin | deadwood search, discard safety, knock thresholds | +20 points |
| golf | hands | mix | 8–25 | A | 2 | 6 | 3 holes | single hole | Full nine; jokers | expected-value rules | 5 strokes |
| backgammon | board | mix | 10–25 | B | 3 | 8 | single game, cube off | Hyper (3 checkers) | none in v1 | 1-ply expectimax | none in v1 |
| cribbage | hands | mix | 15–30 | C | 3 | 10 | to 121, auto count | to 61 | Count it yourself | exact discard value + greedy pegging | 15 points |
| crazy-eights | hands | luck | 5–20 | B | 2 | 6 | to 100, draw up to three | single hand | Action cards | greedy with suit counting | none |
| dominoes | hands | mix | 15–25 | B | 2 | 6 | Draw game to 100 | to 50 | Block game | greedy with pip tracking | +20 points |
| liars-dice | dice | bluff | 5–10 | B | 2 | 6 | 5 dice each, ones wild | 3 dice each | Spot-on calls; no wilds | binomial odds + bluff rate | leader starts with 4 dice |
| gomoku | board | skill | 5–15 | A | 1 | 6 | 13×13, five or more, swap offer after stone 3 | 9×9 | Exactly five | threat patterns + alpha-beta 2–4 near stones | none |
| ultimate-ttt | board | skill | 5–10 | A | 1 | 8 | standard, drawn boards count for neither | none | Most boards breaks a tie | Monte Carlo, time-boxed | none |
| morris | board | skill | 10–20 | A | 2 | 10 | nine men, flying on | six men | No flying | alpha-beta 3–6 | leader starts with 8 men |
| shut-the-box | dice | luck | 3–6 | A | 1 | 3 | tiles 1–9, best of 5 rounds | best of 3 | Long box (1–12); Duet | exact expected-value table | none |
| deciders | dice | luck | 1–3 | A | 1 | 1 | Pig to 50 | none | One-pass War; Pig to 100; two-dice Pig | hold-at-20 family | none |
| go | board | skill | 10–20 | A | 3 | 10 | 9×9, area scoring, komi 7 | First Catch (capture game) | First to 3 captures | Monte Carlo playouts | 2–4 stones |
| hex | board | skill | 5–15 | A | 1 | 6 | 9×9, swap rule | 7×7 | 11×11 | Monte Carlo + shortest-path estimate | none |
| race | board | luck | 10–20 | B | 2 | 8 | 2 tokens each, 32-square lap | none | Classic 4 tokens on 52 | priority rules | none |
| go-fish | hands | luck | 5–10 | B | 1 | 4 | pairs | none | Books of four | memory by level | none |
| speed | hands | reflex | 1–3 | live | 1 | 0 | classic | none | Same rank also plays | reaction delay by level | none |
| rummy | hands | mix | 10–20 | B | 2 | 6 | 10 cards, to 100 | 7 cards | Going rummy doubles | meld-aware greedy | none |

---

## 7. Build order

**Wave 0: kits, in parallel, contracts first.** Each kit lands `types.ts` and exported stubs on day one so
features compile against them.

1. `table-core-kit` (critical path), then `table-shell-kit` on top of it.
2. `table-board-kit`, `table-cards-kit`, `table-dice-kit`, `table-bot-kit` alongside.
3. `table-four-in-a-row` is built with the kits as the **reference module**: it is the smallest complete game
   and exercises session, board, bot, catch-up, undo, result and rewards end to end.

**Wave 1: the core shelf (priority 1).** Twelve features, no shared files:
`table-reversi`, `table-mancala`, `table-dots-boxes`, `table-checkers`, `table-chess`, `table-sea-battle`,
`table-code-breaker`, `table-yacht`, `table-ten-thousand`, `table-gin-rummy`, `table-golf`, and `table-nook`.
After this wave every kit has at least two consumers and the sealed-state path is proven twice.

**Wave 2: evening rituals and variety (priority 2).** `table-backgammon`, `table-cribbage`,
`table-crazy-eights`, `table-dominoes`, `table-liars-dice`, `table-gomoku`, `table-ultimate-ttt`,
`table-morris`, `table-shut-the-box`, `table-deciders`.

**Wave 3: depth (priority 3).** `table-go`, `table-hex`, `table-race`, `table-go-fish`, `table-speed`,
`table-rummy`.

Kit features that may land after wave 1 without blocking games: team mode, one-phone mode, Oops requests,
series, Head Start, postcards and reactions, Fair Shake verification, extra themes.

Checks that span modules (two phones):

- A moves while B is offline; B opens from the notification, lands in the right match, watches Catch-up, moves.
- A commits, undoes before B has looked, commits something else; B sees only the final move. After B looks, A's
  undo becomes an Oops request.
- Both phones commit at once in a `'both'` phase: one write wins, the other retries, nothing is lost.
- A roll made on A shows the same dice on B. Killing and reopening the app shows the same roll.
- In any hidden-information game, B's device never renders A's hand; the Fair Shake card verifies after the game.
- A finished partner match gives both partners the same Shells exactly once, writes one result record, updates
  the head-to-head, and stamps the passport if it was the first of that game.
- Shelving on A moves the match to the Back Shelf on both phones; either partner can bring it back.

Every rules engine ships golden vectors from Catalog §6 and a `fuzzSelfPlay` run (hundreds of random games to
a terminal state with no illegal positions and no infinite games).

---

## 8. Naming and tone

Voice: a cozy game night. Warm, playful, a little witty, never gloating. Second person, gender-neutral.

| Do | Do not |
|---|---|
| "This one goes to Sam. Well played, both." | "You lost." |
| "Call it" (resign) and "Put it on the Back Shelf" | "Forfeit", "abandon", "quit" |
| "Captures are a must here — this one has to jump." | A bare error buzz |
| "The dice loved you tonight." | "Random number generator" |
| "Still fancy this one?" (once, in the hub) | "Your partner is waiting", "You haven't played in 5 days" |
| "The Tide plays e5." | Bot trash talk, or a bot that pretends to be the partner |
| "Head Start: Robin begins with two corners." | "Handicap", "easy mode", "pity" |

Rules for names and looks:

- Games ship under the generic names in section 2. Never use a trademarked game name, and never imitate a
  commercial board, scorecard, deck or packaging (full sheet: Catalog §7). In particular: Four in a Row uses
  sea-glass discs with patterns in a driftwood rack; Sea Battle is a tide chart with splash and buoy marks and
  small boats of our own naming (dinghy, skiff, sloop, ketch); Yacht Dice has our own box labels and layout;
  Crazy Eights uses the standard deck only; Code Breaker uses shells and sea creatures with distinct shapes;
  the race game has its own name (Lagoon Lap) and lagoon-shaped board.
- Our own names for shared features: the Tide, Catch-up, Our Rules, Fair Shake, Back Shelf, Head Start,
  Postcard, Table Passport, Tonight's Table, Twist of the Week, Driftwood Crown, Kelp Cup, Lucky Limpet.
- Bot levels are Ripple, Swell, Surge. Never "Low Tide" (the Cove uses it for rest).
- No gambling frame. Shells are never wagered. The backgammon cube, when it arrives, is a scoring device.
  Friendly stakes are words only. Pub games are described without drinking.
- Sides are identified by the partner's otter and name plus a pattern, not by "black" and "white" alone; say
  "dark" and "light" where a traditional term is needed.
- Rules text is freshly written, three to six short pages per game with a tiny live board on each, and a
  "How scoring works" page for any game with a score.
- No streaks. Records are cumulative: "Played 41 · Sam 22 · Robin 17 · 2 drawn".

Accessibility defaults for every module: colour plus pattern or shape for every side and suit; four-colour
suits and large-index cards as options; 44 px controls; preview-then-confirm on small cells; reduced-motion
variants; animation speed setting; text move log for screen readers; scores always as numerals as well as
pictures; left-handed hand layout; sounds and haptics independent and optional.

---

## 9. Explicitly deferred

Not in any v1 spec; listed so nobody builds them by accident and so later waves have a backlog.

- **More traditional games** (all with rules in the catalog): Royal Game of Ur, Oware, Fox and Geese, Tablut,
  Chinese Checkers, Sixty-Six, German Whist, Scopa, Thirty-One, Durak, Spite and Malice, Cassino, Bezique or
  two-hand Pinochle, Dominoes All Fives, Rummy 500 with deep discard pickup, dice minis (Ship-Captain-Crew,
  Midnight, Threes, Mexico, poker dice, Beetle), SOS, Konane, Nim.
- **Bigger variants:** 13×13 Go, 15×15 Gomoku with zoom, Chess960 and mini chess boards, international
  draughts, backgammon match play with the doubling cube and Crawford rule, four-card and nine-card Golf,
  Yacht joker rule and other scorecards.
- **Analysis:** post-game key moments, "luck versus choices" against the bot's preferred play, 15-second match
  time-lapse shared to the feed, conditional pre-moves.
- **True vault secrecy** (owner-answers or a platform sealed set) and two-party seed shaking.
- **Seasonal Otter Decathlon** (a month-long, low-pressure league across ten games).
- **Table skins as Cove items**, trophies displayed in the Cove, the trophy holder's otter carrying it.
- **Stakes pulled from the couple's lists**, prompt-under-the-tile twists, Pairs from the couple's photos.
- **Spectating a partner's solo game**, web push wording, data export.
- **Never, by design:** ratings between partners, clocks that forfeit, wagering Shells or Pearls, ads or
  pay-to-continue, bots that read hidden state or dice, hidden bot handicaps, nagging about an unplayed turn.
