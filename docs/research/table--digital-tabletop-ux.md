# Research: UX of digital board, card and dice games on phones

Domain: `table-` (classic board, card and dice games for two). Angle: interaction and flow patterns, solo AI,
and what a shared **board kit** and **playing-card kit** should provide.

Evidence key: **[S]** = backed by a source found in this research pass (see Sources). Unmarked bullets are
practitioner knowledge and reasoning, not verified this session. Numbers for layout are computed for a
360 px wide portrait viewport.

---

## 1. Inventory of findings

### 1.1 Async turn flow and notifications

- [S] The biggest thing people praise about message-thread style two-player games is "take my turn when I have
  time" — not real-time. Variety of small games in one place is the second most-cited plus.
- [S] Large tabletop platforms run every game in two tempos: real-time (minutes per move) and turn-based (days
  per move), and let a live table be **converted to turn-based** mid-game so someone can finish later.
  Extra time is granted each turn rather than as one fixed budget.
- [S] Web notifications ("it's your turn" on phone or browser while not on the site) are treated as core to
  turn-based play.
- [S] Failure reports cluster around the notification hand-off: a "your turn" notification that does not open
  the right game, games that crash when a partner's move arrives while you are mid-turn, and losing your turn
  in a timed game because of it.
- [S] The classic async failure is the **stalled match**: one player wanders off and the other is left waiting
  with nothing to do. Design writing on async games recommends mechanics native to the format (simultaneous
  secret turns, games that advance regardless of one player) rather than copying synchronous designs.
- [S] Strictly alternating turns have one large UX advantage: the game can always show everyone the complete
  current state, so nobody misses anything. Interrupts and out-of-turn reactions are what break this.
- Implication: a match list sorted "your turn / their turn / finished", several matches running at once,
  and a single deep link per match are table stakes. With many matches, one digest notification beats one
  ping per move.

### 1.2 Move confirmation versus instant moves

| Evidence | Detail |
|---|---|
| [S] Chess server preference | Move confirmation offered as *Never / Correspondence only / Correspondence and unlimited / Always*. Users keep it on for slow games only — "otherwise it's pretty annoying". Confirming costs clock time. |
| [S] Other chess app | Confirm-move is an opt-in toggle on each mobile platform. |
| [S] Tabletop platform dev guideline | Default is **no confirmation**: it slows the interface and the game. Use it only for critical or easily mis-triggered steps. |
| [S] Player pushback | Phone users scroll the board with a finger and "it's far too easy to accidentally touch a square"; one misclick can ruin a long game. Repeated requests for undo or confirm on almost every game. |
| [S] Suggested compromise | A user preference for how many confirm prompts appear; "play out your turn, then Confirm or Undo" as the standard end-of-turn pattern. |
| [S] Card app | Ships both "auto-play on selection" and "confirm"; reviewers still complain when it takes two taps to play a card. |

Conclusion: no single default is right. It depends on tempo (async vs live), reversibility, and target size.
See the default matrix in section 6.

### 1.3 Legal-move hints and last-move highlights

- Tap a piece, legal destinations appear as dots (empty) or rings (captures). This is the universal convention
  in chess-like apps and doubles as the tutorial.
- Reversi-like games show hints on empty cells before any selection; mancala highlights playable pits;
  four-in-a-row shows a ghost disc in the column under the finger.
- Last move: tint both origin and destination cells; for placement games ring the newest piece; for flip games
  mark the flipped pieces for one turn; for capture games show a faint ghost where the captured piece was.
- [S] Usability writing on board games frames the two questions a player always has as "How am I doing?" and
  "What can I do?" — score/turn status and legal options must be permanently visible, not hidden in menus.
- Forced-move rules (mandatory capture in checkers, must-follow-suit in trick games, must-use-both-dice in
  backgammon) are the top source of "the app is broken" feelings. The fix is explain-on-illegal-tap: a one-line
  reason plus a pulse on the piece that must move.

### 1.4 "What happened while I was away"

- [S] One mini-game platform's turn-based model records a turn and **replays it for the other player before
  they move**. This is the cleanest pattern found.
- [S] A reversi app is praised for left/right arrows that step the board one turn at a time after the game.
- [S] Tabletop platform replay is an exact recording: every notification sent to the client is archived and
  re-sent. Guideline: a player should be able to read the "game story" from the log alone.
- [S] Complaints: the "replay from this point" option is clunky and players do not want to replay everything on
  every turn; when "replay last moves" failed, a player could not tell what the opponent had done.
- [S] When a multi-step turn is cancelled mid-way, pieces jumping around confuse the watcher — so in-progress
  steps should stay local until the turn is committed.
- Implication: store each turn as a compact list of **animation events** (move, capture, flip, roll, draw,
  score) alongside the resulting state, so the arriving player sees a short narrated replay of only the
  partner's last turn, skippable with one tap, replayable from a button.

### 1.5 Undo and take-back requests

- [S] A major chess server has a preference for take-backs "with opponent approval"; players can switch them
  off entirely.
- [S] Community norm: grant a take-back for an obvious slip, decline otherwise; most allow them in casual games
  and not in rated ones. Nobody is obliged to grant one. Move confirmation is the recommended prevention.
- [S] Undo becomes impossible in principle once hidden information has been revealed (a card flipped, dice
  rolled) — developers say undoing past that point is not practical.
- Async gives a free extra option: until the partner has actually opened the match, a move has been seen by
  nobody, so it can be silently retracted if it revealed nothing new.

### 1.6 Timers

- [S] Real-time tables use minutes, turn-based tables use days, with time added per turn.
- [S] Timed games plus flaky delivery equals lost turns and angry reviews.
- For a couple, a clock that forfeits a game is a guilt mechanism. Clocks belong only in opt-in live modes;
  async matches should never expire into a loss.

### 1.7 Emotes

- [S] A leading digital card game restricts strangers to six preset emotes per character, designed to minimise
  harassment and typing time; opponents can be silenced. Even so, players read the presets as
  passive-aggressive and spam them, and there are standing requests to remove or auto-mute them.
- For partners the abuse problem mostly disappears and the pacing benefit remains: one-tap reactions that do
  not interrupt the move. The interesting variant is attaching a reaction to a specific move in the log.

### 1.8 Rematch, stats and ratings

- One-tap rematch with sides swapped is expected; the offer must persist asynchronously as a card, not a
  modal that vanishes.
- [S] A cribbage app offers a post-game breakdown of **luck versus decisions**; another product limits its
  post-game review to at most nine key moments in three categories (great moves, missed chances, mistakes)
  specifically to avoid annotating every move and overwhelming beginners.
- [S] Reviewers of luck-heavy games frequently feel "skill matters far less than luck"; showing luck explicitly
  defuses this.
- A two-person rating pool makes Elo nearly meaningless (it is just a transform of the win record). Useful
  numbers for two people are head-to-head record, recent form, per-starting-side record, and series scores.

### 1.9 Rules and tutorials

- [S] Game accessibility guidelines (basic tier): provide interactive tutorials, let players progress text at
  their own pace; tutorials should be replayable later.
- [S] Message-thread game collections ship with essentially no rules explanation; store listings name games
  but say nothing about how they work.
- Rule variants are the hidden trap for traditional games (is capture mandatory? does the last pit grant an
  extra turn? which gin scoring?). Both players need the active variant visible in the match header.

### 1.10 Accessibility

| Topic | Finding |
|---|---|
| Colour | [S] Never convey essential information by a fixed colour alone; double-code with shape, pattern, symbol or texture. [S] A large toy maker is adding patterns to colour-only pieces across its range. [S] Colour-blind players say the most common remaining failure is *player pieces* distinguished only by colour. |
| Target size | [S] WCAG 2.2 AA minimum is 24x24 CSS px (2.5.8); AAA is 44x44 (2.5.5). Apple recommends 44 pt, Material 48 dp. [S] Guidelines ask for interactive elements that are large and well spaced on touch screens. |
| Speed | [S] Offer an option to adjust game speed (applies to animation and replay speed here). |
| Motion | Respect reduced-motion: replace flying pieces with a cross-fade plus highlight. |
| Screen readers | A text move log ("Light: C4, flips 2") in a live region is cheap if turns are already stored as events. |
| Readability | [S] Reviewers complain when score pegs are hard to see; score must be a number as well as a picture. |

Cell sizes at 360 px wide (16 px side gutters, 328 px board):

| Board | Cell | Verdict |
|---|---|---|
| 3x3 | 109 px | fine |
| 6x7 four-in-a-row | 46 px columns | fine (tap column, not cell) |
| 2x6 mancala | 54 px pits | fine |
| 8x8 | 41 px | fine, just under 44 |
| 9x9 | 36 px | acceptable with confirm |
| 10x10 sea battle | 32 px | needs confirm or loupe |
| 13x13 | 25 px | needs zoom or loupe |
| 15x15 gomoku | 21 px | below AA minimum: zoom + confirm required |
| Backgammon, 12 points + bar | 25 px wide, tall | tap-to-auto-move, not precise drops |

### 1.11 Card-hand ergonomics on narrow screens

- [S] Successful portrait card games keep the hand at the bottom in the thumb zone and the play area above it;
  dragging a card upward makes the link between choice and destination obvious.
- [S] Hover-lift fans are a desktop idiom; touch needs lift-on-select.
- [S] On a tabletop platform, players report needing "two, three times to play the correct card" from an
  overlapped hand; elsewhere players explicitly ask for tap-to-select.
- Arithmetic: with 62 px wide cards and 12 px gutters, the visible strip per overlapped card is
  (336 - 62) / (n - 1): 7 cards = 45 px, 10 cards = 30 px, 13 cards = 23 px. So one row works to about 10
  cards; 11+ needs two rows, a horizontally scrolling fan, or grouped stacks.
- Rank and suit must sit in the top-left corner index, large, because that is the only part visible when
  overlapped. A four-colour deck option (each suit its own hue plus its own shape) helps everyone.
- Sorting controls (by suit, by rank, manual drag-reorder) are a top request in rummy-family games; auto-group
  melds in gin.

### 1.12 Drag versus tap-tap

- [S] One chess app offers drag, tap-tap, or both as a setting. Forum reports: drag causes slips; tap-then-tap
  is "probably the most reliable method on a touchscreen"; but supporting both produces its own bugs — a fast
  tap read as a tiny drag, a drag-and-return leaving the piece selected, a touch offset selecting the piece
  above.
- [S] A dragged piece is hidden under the finger, which is why chess apps magnify or offset it.
- Implication: tap-tap is the primary input everywhere; drag is an optional accelerator with a movement
  threshold (about 10 px) and a lifted, offset piece; dropping on the origin cancels cleanly.

### 1.13 Board orientation

- Each player sees their own side at the bottom; coordinates and the move log flip with it.
- Symmetric placement games (reversi, four-in-a-row, gomoku) do not flip; chess, checkers, mancala,
  backgammon and sea battle do.
- Same-room play on one phone ("tabletop mode") wants the far player's pieces and labels rotated 180 degrees,
  and for hidden hands a pass-the-phone curtain.

### 1.14 Hidden information

- Three kinds: simultaneous secrets (fleet layout, secret pick), private hands, and a hidden shared deck.
- With author-private documents only and no server logic, the first two are clean. Two real problems follow:
  1. **Resolving against an absent partner's secret.** In sea battle the attacker cannot learn hit or miss
     while the defender is offline, unless the defender's layout is on the attacker's device.
  2. **Shared deck.** Whoever must draw while the partner is away needs the deck order on their device, so the
     hiding is by interface only, not by cryptography.
- Honest position for a couples app: the threat model is accidental peeking, not cheating. But this should be
  a deliberate platform decision — see section 7.4.

### 1.15 Trust in randomness

- [S] Dice games attract constant "the dice are rigged" reviews. The stock reply "we use a random number
  generator" convinces nobody. Statistically, a few hundred games cannot show rigging, and streaks that feel
  impossible are expected by chance.
- [S] The credible responses are verifiable ones: letting users check the dice were fixed in advance and could
  not be seen by the program, built-in fairness checks, and published roll statistics.
- [S] One cribbage developer discloses that the easy AI deliberately under-scores its own hands so the human
  can catch it — disclosed handicaps are accepted; hidden ones are not.

---

## 2. Solo AI opponents in the browser

General findings:

- [S] Depth-limited minimax with alpha-beta is the workhorse; pruning matters enormously (one write-up measured
  plain minimax at about 51 s and alpha-beta at about 1.6 s for the same depth-6 search).
- [S] Move ordering from a previous shallower iteration (iterative deepening) makes pruning far more effective.
- [S] Run search in a Web Worker so the interface stays responsive; one four-in-a-row engine reports roughly
  240,000 positions per second in JavaScript.
- [S] A student reversi engine reached depth 6 before moves took more than a couple of seconds; engines switch
  to exact search near the end of the game.
- [S] For games with chance, minimax is the wrong tool; expectimax alternates choice nodes with chance nodes.
- [S] Monte Carlo search with about 200 simulations per move was chosen by one author as a baseline that runs
  acceptably on phones.
- [S] For hidden-information card games the simple approach is determinization: sample plausible hidden hands,
  search each, vote. It suffers from "strategy fusion"; information-set MCTS is the better but heavier fix.
- [S] A depth-capped AI can still lose a solved game — so test bots by self-play rather than claiming
  "unbeatable".

Technique by game (recommendations):

| Game | Technique | Notes on difficulty levels |
|---|---|---|
| Three-in-a-row variants | full minimax | trivial; add deliberate mistakes for Easy |
| Four in a Row | alpha-beta, depth 2 / 5 / 8+, centre-first move order | bitboards make this very fast |
| Reversi | alpha-beta depth 1 / 3 / 5; evaluation = square weights + mobility + corners; exact solve for last ~10 empties | [S] corners and mobility are the standard terms |
| Checkers | alpha-beta depth 2 / 5 / 8; material, kings, advancement, back-row guard | forced capture keeps branching low |
| Mancala (sowing) | alpha-beta depth 2 / 6 / 10; evaluation = store difference | extra-turn chains need care in depth counting |
| Dots and boxes | rule-based (take free boxes, never give the third side) then shallow search late | chain counting only for Hard |
| Gomoku / five-in-a-row | threat patterns + alpha-beta over cells near existing stones, depth 2-4 | restrict candidates or it explodes |
| Nine men's morris | alpha-beta depth 3-6 | three phases, same engine |
| Chess | alpha-beta depth 2-4 with piece-square tables, quiescence | largest effort; beatable-novice strength only |
| Backgammon | 1-ply expectimax: enumerate legal plays for the roll, score with pip count, blots, made points, primes | 2-ply over 21 rolls is heavy on phones; not needed |
| Yacht dice | expected value over the 32 keep choices against a per-category value table | exact per-roll maths is tiny |
| Sea battle | probability heat-map (count remaining-ship placements per cell) + hunt/target | Easy = random with target follow-up |
| Crazy Eights, Go Fish, War-likes | greedy rules | fine as is |
| Gin rummy / rummy | deadwood minimisation, track seen discards, knock thresholds by level | no search needed for a decent bot |
| Cribbage | discard by exact expected hand value over all cuts (15 pairs x 46 cuts); greedy pegging | [S] has also been studied with MCTS |
| Trick-taking (hearts, spades-style for two) | rule-based for Easy; determinized Monte Carlo (20-50 sampled deals) for Hard | must never read the real hidden hand |
| Any new original game | flat Monte Carlo or MCTS on the generic rules interface, time-boxed 200-400 ms | weak but free; good default stand-in |

Cross-cutting AI rules:

- Three named levels per game, tuned by search depth plus a per-level blunder rate and evaluation noise.
  Depth alone gives robotic "perfect until it isn't" play.
- Add a 400-900 ms "thinking" delay and animate the bot's move with the same replay events as a human move.
- Bots use the same legal-move generator as the interface, the same seeded dice and deck, and never read
  hidden state. Say so in the rules sheet.
- Search in a Web Worker with a hard time box; fall back to the best move found so far.
- Every rules engine needs property tests: random self-play to a terminal state with no illegal positions.

---

## 3. What people love

- [S] Playing on their own schedule; no pressure to be online together.
- [S] Many small familiar games in one place, each quick to start.
- [S] Being able to step back through a finished game move by move.
- [S] Manual-scoring options for purists (count your own cribbage hand, with the option for the opponent to
  claim missed points) alongside automatic scoring for everyone else.
- [S] Hints in solo play, and post-game feedback limited to a handful of key moments.
- [S] Options: auto-play versus confirm, automatic deck cut, cut for first deal — players like setting the
  ritual level themselves.
- [S] A relaxing wind-down feel; chat and stickers alongside the game.
- Seeing exactly what the partner just did, the moment the match opens.
- Legal-move dots that make rules learnable by poking.

## 4. What people complain about

- [S] Misclicks with no undo and no confirm, especially on phones while panning.
- [S] Needing several attempts to pick the right card from an overlapped hand; or the opposite, two taps where
  one would do.
- [S] Not knowing what the opponent did; clunky full-game replays as the only catch-up tool.
- [S] Notifications that open the wrong place; crashes when a move arrives mid-turn; lost turns in timed games.
- [S] Matches that stall when the other person disappears.
- [S] "Rigged" dice and cards; AI opponents suspected of cheating; luck swamping skill.
- [S] No rules explanation at all.
- [S] Player pieces distinguished only by colour; tiny hard-to-read score pegs.
- [S] Canned emotes that feel passive-aggressive and cannot be turned off by default.
- [S] Monetisation: cosmetics behind subscriptions, growing ads, pay-to-win events, lost accounts.
  (Not applicable to Otter Half, but a reminder that "no ads, nothing to buy" is itself a feature.)
- [S] Input-mode bugs when both drag and tap are active.

---

## 5. Ideas for Otter Half (original, two-player)

1. **Tide Replay.** Opening a match where it is your turn shows the board as you left it, then plays your
   partner's turn as a short narrated animation (their otter's paw makes the moves). Tap to skip; a small
   "again" button replays it. Driven by stored turn events, so every table game gets it for free.
2. **Unseen-move undo.** In async matches, your last move can be taken back freely until your partner has
   opened the match, provided it revealed nothing new (no dice rolled, no card drawn, no shot resolved).
   The moment it is seen, it locks with a small "seen" tick.
3. **"Oops" requests.** After a move is seen, one tap sends a take-back request with a sheepish otter. The
   partner grants or declines with one tap; both outcomes get playful copy. A per-match counter is shown,
   never a limit — partners police themselves.
4. **Move reactions.** Long-press any entry in the move log, or the last-move highlight, to pin a reaction to
   that exact move (delight, groan, "rude!", heart). Reactions show during the partner's Tide Replay at the
   moment that move plays.
5. **Cozy clocks only.** No match ever times out into a loss. Live mode offers an optional shared sand timer
   that just makes the active otter fidget when it runs out. Async matches that go quiet get a single gentle
   "still fancy this one?" card with *keep*, *shelve*, or *call it a draw* — chosen jointly.
6. **Shelf, not graveyard.** Shelved matches sit on a shelf in the Cove's game nook as tiny boards frozen
   mid-position, resumable any time.
7. **Fair Shake seal.** Every dice or card match gets a visible seal: both phones contribute a secret seed,
   committed before the game and revealed at the end, and a post-game "Fair Shake" card lets the couple
   verify the shuffle or roll sequence and see roll statistics (doubles count, average pips, luckiest roll).
8. **Luck and Skill card.** Post-game summary for chance games splitting the result into luck (dice or cards
   against expectation) and choices (against the solo AI's preferred play), with at most three "key moments"
   to step through. Friendly framing: "the dice loved you tonight".
9. **Seesaw handicap.** When the head-to-head in a game becomes lopsided (say five in a row), the app quietly
   offers the trailing partner a head-start option for the next match — extra starting stones, a free
   corner, first roll — and the leader can accept the challenge for bonus Shells. Record tracks handicapped
   wins separately.
10. **House Rules card.** Each traditional game has a small set of variant toggles agreed at match creation
    and shown as chips in the match header. A couple can save "our rules" per game as their default, named
    by them.
11. **Why-not hints.** Tapping an illegal destination never just buzzes: it gives a one-line reason and pulses
    the piece or card that the rule is about ("captures are a must here — this one has to jump").
12. **Learner's dots that fade.** Legal-move hints and the coach strip are on for a partner's first three
    matches of a game, then offered as a toggle. Each partner's setting is their own, so an expert and a
    beginner can share one match.
13. **Stand-in otter.** If the partner is away, any table game can be played against their otter as an AI
    stand-in at a chosen level, clearly labelled as practice; results go to a separate practice record and
    can be shared to the feed as "I practised against your otter".
14. **Tabletop mode.** One phone flat between two people: the far player's pieces, labels and buttons rotate
    180 degrees; card games add a pass-the-phone curtain. No second device required for date night.
15. **Series and trophies instead of ratings.** Best-of-3/5/7 series with alternating first move and a tiny
    engraved trophy for the Cove shelf. Head-to-head record per game, recent form dots, record by who
    started. No Elo between partners.
16. **Salvo sea battle.** To suit async, each turn fires a whole salvo (one shot per surviving ship); results
    resolve when the partner next opens the match and are shown to both in the Tide Replay. Turns the
    "partner is offline" constraint into the game's rhythm.
17. **Rematch card with stakes.** The rematch offer is a persistent card with optional playful stakes picked
    from a couple-written list ("loser makes tea"). Loser-starts or swap-sides is automatic.
18. **Comfort settings per person.** Each partner independently sets confirm-moves (auto / always / never),
    animation speed, piece style (pattern set), four-colour cards, large-index cards, left-handed hand
    layout. Stored per member, applied in every table game.

---

## 6. Recommended defaults

Confirm-move default matrix (each partner can override globally):

| Situation | Default |
|---|---|
| Async match, irreversible move, perfect information | Two-step: tap previews a ghost move, a thumb-zone **Play** button commits; plus unseen-move undo |
| Live match (both present) | Instant commit, with a 3-second undo chip unless information was revealed |
| Any cell under 36 px (10x10 and up) | Always preview then confirm, regardless of mode |
| Multi-step turns (backgammon, multi-jump, melds) | Steps are local and freely undoable; one **End turn** commit |
| Actions revealing hidden information (roll, draw, fire) | Explicit button, never undoable, labelled as such |
| Card play from hand | Tap lifts the card, second tap on it or on the pile plays; drag-up as shortcut |
| Resign, offer draw, shelve | Always a confirm dialog |

Other defaults:

- Tap-tap primary; drag optional, on by default only for boards with cells of 40 px or more.
- Animation: 250-350 ms per piece move, 450-600 ms per replayed step; speed setting 0.5x / 1x / 2x / off.
- Minimum interactive size 44 px for buttons; board cells may go to 32 px only with confirm.
- Player identity never by colour alone: each side has a colour **and** a pattern/shape (for example solid
  with ring versus light with dot), and the partner's otter avatar sits beside their captured pieces/score.
- Notifications: one "your turn" per match per turn; coalesce into a digest when three or more matches are
  waiting; never notify for emotes alone; deep link straight into the match, landing on the Tide Replay.

---

## 7. Shared framework recommendation

Split responsibilities so each `table-*` game is a small module: a pure rules engine plus a thin view.

### 7.1 Rules-engine contract (shared type, lives with the board kit or match kit)

```ts
interface TableGame<State, Move, Event> {
  setup(opts: Variant, seed: string): State
  legalMoves(s: State, player: 0 | 1): Move[]
  apply(s: State, m: Move): { state: State; events: Event[] }   // events drive animation, log, replay
  status(s: State): { over: boolean; winner?: 0 | 1 | 'draw'; scores?: [number, number] }
  describe(e: Event, names: [string, string]): string             // text log / screen reader line
  explainIllegal?(s: State, attempt: unknown): string | null      // "why-not" hints
  viewFor?(s: State, player: 0 | 1): State                        // strips hidden info for display
}
```

One contract gives every game: compare-and-set turn commits, Tide Replay, the text log, AI search, and
random self-play tests.

### 7.2 Board kit (`src/kits/table-board/`) should provide

- `<GridBoard>`: rows x cols, square or point-intersection (go-style) layout, optional coordinates,
  per-player orientation flip, safe-area aware sizing to the largest square that fits.
- Cell overlays: legal-move dot / capture ring, last-move tint, selection, check/threat pulse, ghost preview.
- `<Piece>` primitives drawn in SVG with a **style set**: colour + pattern + shape per side; stackable
  (kings, checkers on a point, mancala seed counts with a numeral).
- Input controller: tap-tap with optional drag (threshold, lifted offset piece, cancel on origin), column
  taps, loupe for dense boards, pinch-zoom only above 13x13.
- Animation queue that plays `Event[]` in order (move, capture, flip, place, slide, remove, promote), honours
  speed and reduced-motion settings, returns a promise, and can be skipped.
- `<ReplayOverlay>` (Tide Replay), `<MoveLog>` with per-move reactions, step-through controls for finished
  games.
- `<TurnBar>`: whose turn, both otters, scores/captures, variant chips, Play / Undo / End turn buttons in
  the thumb zone.
- `<ConfirmPolicy>` hook implementing the matrix above from match tempo + cell size + member preference.
- Dice: seeded dice roller with commit-reveal seeding, tumbling animation, re-roll/hold affordances for
  yacht-style games, roll history and statistics.
- AI harness: `searchInWorker(game, state, { level, timeBoxMs })` with built-in random, greedy (one-ply
  evaluation), alpha-beta with iterative deepening, expectimax, and flat Monte Carlo; per-level blunder rate.
- Shared screens: rules sheet component (illustrated cards with mini live boards), variant picker, rematch
  card, series tracker, post-game summary, tabletop-mode wrapper.
- Test helpers: random self-play fuzz, golden-position fixtures.

### 7.3 Playing-card kit (`src/kits/table-cards/`) should provide

- Card model and helpers: standard 52 + jokers, seeded shuffle, deal, sort (suit/rank, ace high/low),
  meld and run detection, scoring helpers for the common families (fifteen-counting, deadwood, trick winner).
- `<Card>` in SVG: large corner index, optional four-colour suits, large-index mode, original back designs,
  face-down state, flip animation.
- `<Hand>`: fan/overlap layout that computes the visible strip, switches to two rows or scroll above about
  10 cards, lift-on-select, multi-select for melds, drag-reorder, sort button, left-handed mirror.
- Zones: `<Pile>` (stock with count, discard showing top N), `<Meld>` rows, `<Trick>` area, opponent hand as
  a row of backs with a count.
- Motion: deal, draw, play-to-zone, collect trick, with the same event-queue contract as the board kit.
- Hidden information: hand documents private to their author; a `viewFor` discipline so components never
  receive cards the viewer should not see; pass-the-phone curtain for tabletop mode.
- Scoring widgets: running score sheet, peg-track style race display that also shows numerals, auto-count
  with an optional count-it-yourself mode.
- Bots: rule-based helpers (legal plays, safe discards, card counting of seen cards) plus determinized
  Monte Carlo that samples only from cards the bot has not seen.

### 7.4 Open question for the platform (hidden information without server logic)

With author-private documents only:

- Works well: secret layouts and picks with simultaneous reveal; private hands dealt by each player from
  their own private pile.
- Does not fully work: (a) resolving a shot or guess against an absent partner's secret; (b) a shared hidden
  deck that either partner must draw from alone.
- Options, in order of preference:
  1. A small **generic** platform primitive — a "sealed set": the Raft's Durable Object holds a shuffled list
     or a secret map, and exposes draw-to-private-document and test-a-cell operations. Generic, not
     per-feature.
  2. Interface-only hiding: the seed is derivable by both clients, never displayed, and published at the end
     through the Fair Shake seal. Acceptable for a couple if stated plainly.
  3. Design around it: salvo-style deferred resolution, or split each shared stock into two personal private
     draw piles.
- Whichever is chosen, card and sea-battle specs should state the trust model in one sentence.

---

## 8. Caveats

- Much of the sourced material is forum posts and store reviews: good for sentiment and pain points, weak for
  prevalence. Feature details attributed to specific products come from search summaries, not from first-hand
  inspection of the apps.
- Searches for last-move highlight conventions, rematch flows, board orientation and connect-four/checkers AI
  returned nothing specific; those sections are practitioner knowledge.
- AI performance figures are from individual projects on desktop hardware; phone timings need measuring.
- Layout numbers are arithmetic for 360 px, not tested on devices.

---

## 9. Sources

- Chess server forum, move confirmation options: https://lichess.org/forum/general-chess-discussion/is-there-a-way-to-disableenable-move-confirmation-during-a-game
- Chess server forum, confirmation and clock: https://lichess.org/forum/lichess-feedback/confirmation-of-move-disable-when-play-game-with-time
- Chess server forum, conditional moves in correspondence: https://lichess.org/forum/general-chess-discussion/conditional-moves-in-correspondence
- Chess app help, confirm move on mobile: https://support.chess.com/en/articles/8609803-how-do-i-turn-on-confirm-move-mobile
- Chess app forum, drag vs tap: https://www.chess.com/forum/view/general/best-way-to-move-pieces-mobile-computer-click-drag
- Chess app forum, piece movement settings: https://www.chess.com/forum/view/site-feedback/piece-movement-settings?lc=1
- Chess server forum, touch input problems: https://lichess.org/forum/lichess-feedback/lichess-mobile-260-for-android-has-input-problems
- Chess server forum, touchscreen offset: https://lichess.org/forum/lichess-feedback/problem-when-playing-on-a-touchscreen
- Take-back etiquette threads: https://lichess.org/forum/general-chess-discussion/when-should-i-accept-take-backs-and-when-should-i-decline , https://lichess.org/forum/general-chess-discussion/to-allow-or-not-allow-takebacks , https://lichess.org/forum/general-chess-discussion/takeback-etiquette?page=1
- Tabletop platform FAQ (real-time and turn-based): https://boardgamearena.com/faq
- Tabletop platform, turn-based mode FAQ thread: https://forum.boardgamearena.com/viewtopic.php?p=16616
- Tabletop platform, game clock docs: https://be.doc.boardgamearena.com/Game_clock
- Tabletop platform, game replay docs: https://en.boardgamearena.com/doc/Game_replay
- Tabletop platform, developer guidelines slides: https://www.slideshare.net/slideshow/bga-studio-guidelines/15427504
- Tabletop platform forum, confirm button threads: https://forum.boardgamearena.com/viewtopic.php?p=106518 , https://forum.boardgamearena.com/viewtopic.php?p=139222
- Tabletop platform forum, "undo should be a requirement": https://forum.boardgamearena.com/viewtopic.php?p=214959
- Tabletop platform forum, multi-step turns with undo: https://forum.boardgamearena.com/viewtopic.php?p=87196
- Tabletop platform forum, end-turn button and guidelines: https://forum.boardgamearena.com/viewtopic.php?p=66646
- Tabletop platform forum, enjoying turn-based: https://forum.boardgamearena.com/viewtopic.php?p=125281
- Tabletop platform forum, hand UI complaint: https://forum.boardgamearena.com/viewtopic.php?p=176451
- Tabletop platform bug, cannot replay last moves: https://da.boardgamearena.com/bug?id=102761
- Mini-game platform, turn-based replay feature: https://developers.snap.com/games/features/turn-based
- Reversi app review (step-through record): https://m-s-y.com/en/app/review/othello-quest/
- Async tactics game review (stalled matches): https://www.macworld.com/article/219239/ios-game-review-battles-will-charm-you-in-outwitters.html
- Asynchronicity in game design: https://www.gamedeveloper.com/game-platforms/analysis-asynchronicity-in-game-design , https://www.designer-notes.com/?p=124
- Adding asynchronicity: https://gamedeveloper.com/design/adding-asynchronicity
- Synchronous or asynchronous gameplay (opinion): https://www.gamedeveloper.com/design/opinion-synchronous-or-asynchronous-gameplay
- Message-thread game collection, store listing and reviews: https://apps.apple.com/app/gamepigeon/id1124197642 , https://justuseapp.com/en/app/1124197642/gamepigeon/contact
- Usability heuristics applied to board games: https://www.nngroup.com/articles/usability-heuristics-board-games/
- Thumb zone: https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users
- Small-screen design in mobile hits: https://gamespace.com/all-articles/news/what-mobile-hits-and-igaming-apps-share-about-small-screen-design/
- Card hand fan demo: https://cdn.jsdelivr.net/npm/cardsJS@1.1.1/fiddle.html
- Digital card game on phones (hands-on): https://techradar.com/news/mtg-arena-mobile-hands-on-with-phone-sized-fantasy-card-battles
- Digital card game feedback (screen space, tap to select): https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/46598554-ux-improvemenrt-optimize-use-of-screen-space
- Emote system wiki and discussion: https://hearthstone.wiki.gg/wiki/emote , https://us.forums.blizzard.com/en/hearthstone/t/the-emote-system-good-or-bad-and-why/135833 , https://www.pcgamesn.com/why-hearthstone-should-never-ever-get-text-chat , https://gamestudies.org/1802/articles/arjoranta_siitonen
- Game accessibility guidelines: https://gameaccessibilityguidelines.com/basic/ , https://gameaccessibilityguidelines.com/
- Accessibility basics for games: https://unity.com/blog/video-game-accessibility-basics
- Colour blindness in board games: https://www.meeplelikeus.co.uk/board-games-colour-blindness/ , https://www.colorado.edu/project/bbb/accessible-games , https://colorblindgames.com/2025/09/25/accessibility-tip-bring-your-own-meeples/
- Toy maker colour-blind programme: https://www.fastcompany.com/91146946/mattel-is-making-its-games-colorblind-accessible
- WCAG 2.2 target size minimum: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WCAG 2.1 target size (enhanced): https://www.w3.org/WAI/WCAG21/Understanding/target-size.html
- Minimum conformant element size (analysis): https://smashingmagazine.com/2024/07/getting-bottom-minimum-wcag-conformant-interactive-element-size/
- Cribbage apps (features and reviews): https://apps.apple.com/us/app/cribbage-pro/id409644287 , https://apps.apple.com/app/cribbage-premium/id301154120 , https://apps.apple.com/app/id363691477 , https://apps.apple.com/app/id6813869536
- Backgammon dice fairness: https://www.aifactory.co.uk/bg.htm , https://uk.trustpilot.com/review/backgammon-live.com , https://apps.apple.com/us/app/id6745505367 , https://significancemagazine.com/?p=336
- Dice game with friends (reviews): https://www.commonsensemedia.org/app-reviews/yahtzee-with-buddies-dice , https://apps.apple.com/us/app/id1206967173
- Post-game review design: https://blog.duolingo.com/chess-game-review/ , https://blog.duolingo.com/engineering-game-review/
- Game AI in vanilla JS: https://dev.to/lucian_lkb_1f009d/six-games-three-classic-algorithms-shipping-real-game-ai-in-vanilla-js-4009
- Web-worker minimax experiments: https://github.com/ravanbak/tic-tac-toe , https://github.com/CodeKunalTomar/OptiConnect
- Monte Carlo on phones (2048 AI): https://dev.to/gaberomualdo/performance-of-ai-algorithms-in-playing-games-empirical-evidence-from-jupiter-my-2048-ai-5hj4
- Reversi AI heuristics: https://github.com/eigenfoo/otto-othello , https://courses.cs.washington.edu/courses/cse573/04au/Project/mini1/O-Thell-Us/Othellus.pdf , https://courses.cs.washington.edu/courses/cse573/04au/Project/mini1/RUSSIA/Final_Paper.pdf
- Information-set MCTS: https://eprints.whiterose.ac.uk/75048/1/CowlingPowleyWhitehouse2012.pdf
- MCTS survey: https://arxiv.org/pdf/2103.04931
- MCTS for cribbage: https://www.cs.mun.ca/~dchurchill/publications/pdf/necec17cribbage.pdf
- Turn-based game framework (reference): https://npmjs.com/package/boardgame.io
