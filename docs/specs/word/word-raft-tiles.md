# Raft Tiles — `word-raft-tiles`

Feature · size L (at the ceiling) · priority 2 · domain `word-` (the Word Shore)
Depends on: `word-kit`, `word-tiles-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `ui`, `fx`,
`gamekit`, `services`, `match`, `nav`, `registry`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4.5, 6),
`docs/specs/word/word-tiles-kit.md` (the rulebook; authoritative for every rule and number of the game),
`docs/specs/word/word-play-kit.md`, `docs/specs/word/word-duo-kit.md`.
All of these kits and the Match kit (`docs/api/match.md`) are built. Where a kit's `index` or `README.md` differs from
a call quoted here, the kit wins and this module adapts (the division of ownership does not change).

**Originality note.** Raft Tiles is our own game in a traditional genre (lay letter tiles crossword-style, score
letter values). Everything that gives a tile game its identity is ours and lives in `word-tiles-kit`: the 11×11
pinwheel board, the 82-tile bag, the values, the 35-point Full Haul, the premium names (ripple, swell, current,
surge, mooring), the equal-turns ending. This module adds our own look (pebble tiles on a driftwood raft, wave and
arrow glyphs), our own flow and freshly written copy. Nothing here reproduces another product's board, numbers,
names, art or text.

Manifest: `id: 'word-raft-tiles'`, `title: 'Raft Tiles'`, `tagline: 'A slow crossword of driftwood letters, one
turn at a time'`, `icon: '🪵'`, `keywords: ['crossword', 'tiles', 'letters', 'board', 'turns', 'co-op']`,
`needsPartner: false` (solo works unpaired), `shelf: 'word'`, `models: ['versus', 'coop', 'async-turns']`,
`minutes: [2, 5]` (one turn), `soloPlay: 'full'`, `offlineSolo: true`. No widget in v1.

Contents: 1 Summary · 2 Modes · 3 Screens · 4 Rules and mechanics · 5 Data model · 6 Content · 7 Rewards,
notifications, feed, stats · 8 Juice · 9 Accessibility · 10 Acceptance · 11 Build notes

---

## 1. Summary and fantasy

Two otters are building a raft out of driftwood letters. Each turn one of them lays a word that locks into the
words already there; the raft grows a plank or two a day, for days. There is no clock and nobody is ever waited
on: you play your turn when you have a quiet minute, and the board is exactly as your partner left it, with their
last word still glowing.

It is the long game of the Word Shore. For two it works because it is a conversation in slow motion: a word left
on the board is a small message ("you left me the surge?!"), a vouched word becomes part of the couple's private
dictionary, and the recap afterwards turns a loss into a story ("the bag was kinder to Robin") instead of a
verdict. The couple twists: **Build** mode drops the rivalry and puts both racks face up on one raft with one
score to push past a par, and any turn can carry a one-line **note** that arrives with the "your turn" ping.

**The first thirty seconds.** Two taps from the lobby (**New game**, **Launch**) you are standing on "The Wobbly
Lantern" with seven pebble tiles and a rope ring in the middle. You put three tiles down and the strip already says
`TEA 6`; you find a fourth and it jumps. **Play** settles the tiles one by one, the score counts up, the bag tosses
you new letters, and your partner's phone says "Your turn in Raft Tiles · Sam moved · TEAM for 14 · 64 tiles left ·
“beat that”". There is nothing to configure and nothing to read first.

**After a month.** Every bag is different, and three games can run at once, so there is usually a turn waiting. The
couple's own history grows underneath: vouched words that only count on this Raft, records with a face on them
(best turn, longest word, best Build), rematch series on one named raft, deep finds in the Pocket, three visiting
otters of rising strength, and a recap that always has "the one that got away" to groan about together.

---

## 2. Modes and two-player model

### 2.1 Three modes

| Mode | Kit mode | Who | Model (overview) | Storage |
|------|----------|-----|------------------|---------|
| **Versus** | `versus` | partner vs partner | A, async turns | Match kit match, game id `word-raft-tiles` |
| **Build** (co-op) | `coop` | both partners, one shared score, both racks open | E + A, shared state with alternating turns | Match kit match, game id `word-raft-tiles.coop` |
| **Solo** | `solo` | me vs a visiting otter (bot level 1, 2 or 3) | — | one private document per member, plain writes, works offline |

Rules are identical in all three (section 4); only scoring at the end and rack visibility differ.

### 2.2 How the two phones stay in step

- The only durable game data is `{ seed, mode, rulesVersion, log }` (`log` = encoded moves). Board, racks, bag
  order, scores, turn and phase are always `replay(seed, mode, decodeMoves(log))` on each phone. Nothing hidden
  is stored; racks are casually secret (overview 3.4) and drawn only through `visibleRacks()`.
- **A move is one compare-and-set write** of the match document, made by the Match kit (`play`). Only the seat
  to move can produce a legal next state, so conflicts happen only when the same partner has the game open on two
  devices, or a move races a resignation. On conflict: re-read, `reconcileDraft`, toast, show the board again.
- **Words are checked once, on the mover's phone, at the time of the move.** `replay` never consults the
  dictionary, so differing dictionary builds or a later un-vouched word can never change a game already played.
- **No realtime channel is used.** While both have the same game open, a move reaches the other phone through
  the normal document sync within about a second. Presence is used for one touch only: a small "here now" dot on
  the partner's avatar while both have the *same* game open. `usePresence().at` carries only the feature, never a
  sub-path, so the partner game screen calls `setPresence({ raftTiles: gameId })` on mount and
  `setPresence({ raftTiles: null })` on unmount, and shows the dot when `usePresence().state.raftTiles === gameId`.
- **No private or sealed documents in partner games.** Drafts (tiles arranged but not played) never leave the
  device (5.3). The solo game and its recap are private documents because they are nobody else's business.

### 2.3 What each partner sees

| Moment | The partner who acts | The other partner |
|--------|----------------------|-------------------|
| Sam starts a Versus game | Lands on the board with seven tiles; Sam is seat 0 and moves first ("You start, you're here.") | The game appears in their lobby under **Waiting on Sam**; no notification yet |
| Sam plays a word | Tiles settle, score counts up, new tiles hop from the bag to the rack, the action row becomes the waiting panel | Inbox: "Your turn in Raft Tiles · Sam moved · TIDE for 12 · 61 tiles left" (plus Sam's note, if any). Lobby card moves to **Your turn**. On opening: Sam's tiles drop in one by one, the words count up, the tiles stay marked as Sam's until Robin plays |
| Robin tries a word the dictionary lacks | "KELPY isn't in our dictionary." with **That's a word!**; the tiles stay put and the turn is not used | `VouchInbox` row "Robin thinks KELPY is a word" on the Word Shore. If Sam vouches, Robin's preview turns valid by itself and a toast says so |
| Robin goes out (bag empty) as seat 1 | Result card at once | "You won Raft Tiles!" / "Robin won Raft Tiles" from the Match kit; result card on opening |
| Sam (seat 0) goes out | Banner "Final turn: Robin gets one more." | Banner "Final turn: Sam went out. One last turn for you." |
| Build mode, any turn | Plays from their own rack; sees the partner's rack face up above their own | Same view mirrored; shared score and par bar identical on both phones |
| Rematch tapped on both phones | Both land in the same new game (deterministic id from the Match kit), seats swapped | Same |

### 2.4 When the partner is away (never a dead end, never a nag)

- It is my turn: nothing about the partner matters. I can arrange tiles, see the live score, ask for a vouch and
  play (playing needs a connection; offline, the draft stays on the device and I play when I am back).
- It is their turn: the game simply waits. The waiting panel (3.4) says "Robin's turn. No rush." and offers, in
  this order, up to three things: **my turn in another Raft Tiles game**, **my solo game** (or "Play a visiting
  otter"), **today's Tide Table** (`link('word-tide-table', '/')`, hidden when the registry has no such feature).
- There is **no nudge button and no reminder of any kind** in this module. The only messages are "your turn"
  (replaced, never stacked: one inbox item per game) and "game over".
- A game with no move for 60 days is put away quietly by the Match kit (`staleDays: 60`): no result, no stats,
  no message.
- Not paired yet (`usePartner() === null`): Solo is fully available; Versus and Build sit behind `PartnerGate`.

---

## 3. Screens and flows

Routes inside `/f/word-raft-tiles`. Every screen renders the UI kit `Screen`. `MatchLobby` and `MatchShell` from
the Match kit are **not** used (the lobby mixes three sources and the board needs every vertical pixel); the
module uses the kit's hooks and actions through one adapter file (11.3).

| Route | Screen |
|-------|--------|
| `/` | Lobby |
| `/new`, `/new/:mode` | New game (`versus`, `coop` or `solo` preselects that card) |
| `/m/:id` | Versus game (the Match kit's link format, so its notifications land here) |
| `/coop/m/:id` | Build game |
| `/solo` | Solo game |
| `/m/:id/recap` · `/coop/m/:id/recap` · `/solo/recap` | Recap |
| anything else (also an unknown `:mode`) | Redirect to `/` with `nav.go('/', { replace: true })` |

Options live in the path because `useNav()` exposes no query string. The redirect row matters: from a cold
notification link `nav.back()` climbs one path level (`/m/abc` → `/m`), which must land in the lobby.

### 3.1 Lobby `/`

Purpose: show whose turn it is in every game, start a new one, never leave the player with nothing to do.

Top to bottom:

1. **Your turn**: one card per partner game where I am to move, newest move first. Card: `MiniBoard` (55 px
   picture of occupied cells), raft name, mode chip (**Versus** / **Build**), "Robin played NOTES for 12 · 2 h
   ago" (`TimeAgo`), score line ("You 112 · Robin 98", or "Together 210 · par 395"), bag count. Whole card is a
   button → the game.
2. **Waiting on {partner}**: same card, muted, text "Robin's turn" and no time pressure wording.
3. **Solo**: my active solo game, if any ("You vs Diver · 88–74 · your turn") → `/solo`.
4. **Start**: primary button **New game** → `/new`. When three partner games are active the button stays enabled
   (solo is always possible) and `/new` explains the limit.
5. `VouchInbox` (word-play-kit), only when there are asks for me.
6. **Records** strip: head-to-head from `useStats('word-raft-tiles')` (wins me / partner / draws), each partner's
   best turn (word and score), longest word, best Build ("412 · high tide"), Full Hauls.
7. **Finished**: the 10 most recent finished games (partner games from both match collections plus my solo
   log): name, mode, score line, result word ("You won by 14", "Draw", "High tide"). Tap → the finished game
   (result card open).
8. Header action "?" opens `HowToSheet` (6.5); it opens by itself on the first visit (`useHowTo`).

States: **empty** (no games at all) → `EmptyState` with the raft illustration, "No raft on the water yet." and
two buttons, **New game** and **Play a visiting otter** (→ `/new/solo`). **Loading** → cached documents
render at once; no spinner for sync. **Offline** → a chip "Offline: solo still works; shared games wait for a
connection". **Unpaired** → sections 1 and 2 are replaced by one `PartnerGate` card. A game whose
`rulesVersion` is unsupported shows "Needs an app update" on its card.

### 3.2 New game `/new`

Three option cards (radio group), then one button.

| Card | Text | Extra control |
|------|------|---------------|
| **Versus** | "Take turns against {partner}. Days, not minutes." | — |
| **Build together** | "One raft, one score, both racks face up. Beat the par." | — |
| **Solo** | "A visiting otter is always up for a game." | `SegmentedControl` of the three `BOT_LEVELS` names with the chosen level's blurb underneath |

Button **Launch** → creates the game and replaces the route with the game screen (`nav.go(path, { replace: true })`).

- A raft name is generated at creation (4.12) and shown under the cards with a small "another name" refresh
  button.
- Versus and Build: creation is a Match kit `create` (`vs: 'partner'`, `first: 'me'`, `config: { mode, name }`);
  it needs the server. Offline → the two cards are disabled with "Launching a shared game needs a connection."
- Limit: when `activePartnerGames >= 3` the two cards are disabled with "Three rafts are already on the water.
  Finish one, or put one away, to launch another." (4.11).
- Solo with an active solo game: `confirmDialog` "Put away your game against Diver? It won't count." (a game with
  6 or more moves is recorded as a loss first, see 4.10).
- Unpaired: Versus and Build are wrapped in `PartnerGate`; Solo is preselected.
- Errors: `create` resolves with `null` and the adapter's `error` holds the Match kit's sentence; show it in a toast,
  clear it, and leave the screen as it was.

### 3.3 Game screen (all three modes)

Reference layout at 360 × 640 (heights in px; the stack never needs to scroll at 640 or taller):

```
header      48   ‹  The Patient Barnacle                         ⋯
score bar   44   (otter) You 112 ▁▁▁     [bag 31]     98 Robin (otter)
board      351   11 × 11, 31 px cells, 1 px gaps
[coop only  28   Robin's rack: seven 22 px tiles, read-only]
strip       32   ANCHOR 48 · NO 3                              51
rack        52   seven 44 px tiles
actions     48   (shuffle|recall) (swap)            [ Play · 51 ]
           575   + safe areas (603 in Build)
```

**Board size.** `cell = clamp(28, floor((min(W, 430) − 18) / 11), 38)`, further limited to
`floor((H − 234 − safeAreas − (coop ? 28 : 0)) / 11)`; measured once with a `ResizeObserver` on the board slot and
written to a CSS variable `--cell`. 360 px wide → 31, 390 → 33, 430 → 37. No pinch-zoom, no panning. On a
viewport too short for 28 px cells the screen body scrolls vertically and the rack and action row stay sticky at
the bottom.

**Header.** Back, the raft name (truncated), and a `⋯` `Menu`: What's left · Turn log · How to play · Settings ·
Pass this turn (my turn only) · Resign (Versus, Solo) / Put this raft away (Build).

**Score bar.**
- Versus and Solo: my `OtterAvatar` (28 px), name, running score on the left; the opponent mirrored on the right
  (the bot is drawn as a visiting otter, 6.4). The seat to move has a soft pulsing underline and the caption
  "Your turn" / "Robin's turn" / "Diver is thinking…". Centre: the **bag chip** (sack glyph + `bagCount`), a
  button that opens the What's left sheet.
- Build: both avatars on the left, the shared running score large in the centre, bag chip on the right, and under
  the row a 4 px **par bar**: fill = `shared / (1.25 × par)`, ticks at 70%, 100% and 125% of par, caption
  "Par 395". Until a par is stored in the game (4.9) the caption reads "Par: measuring…" and the bar is empty.
- Phase banners replace the caption: `final-turns` → "Final turn"; finished → "Game over".

**Board.** Three layers (11.4): the base (premium cells and played tiles), the draft layer (my unplayed tiles,
the cursor, the drop target) and the drag ghost.
- Empty premium cells show their glyph (4.2). Played tiles are `LetterTile size="fill"`; a blank has a dotted
  inner ring and no value.
- **Last move:** the tiles of the most recent place move by the *other* seat carry that seat's owner cue (the
  3 px bar in the member colour, solid or dashed per `OwnerStyle`) until I play. The bot uses `ink-2` and solid.
- Tapping a played tile shows an info chip for 1.6 s: "Q · 11 · Robin, turn 6" (or "blank as U · 0").
- Tapping an empty premium cell (besides its normal effect, 4.5) shows a chip "Swell · Letter ×3" for 1.2 s.

**Preview strip** (one line, priority order):
1. Game finished → "Game over" and a **Result** button that reopens the result card.
2. Not my turn → the last-move banner: "You played ANCHOR for 48." / "Robin swapped 3 tiles." / "Robin passed."
3. My turn, nothing arranged → the opponent's last move ("Robin played NOTES for 12."), or on an empty board
   "The first word crosses the mooring in the middle."
4. Tiles arranged, structure not legal → `REASON_COPY[reason]` in neutral ink (guidance, not an error).
5. Legal structure → one chip per formed word, main word first: `ANCHOR 48`, `NO 3` (a chip with a multiplier
   reads `ANCHOR 12 ×4`; tapping the strip toggles between totals and the breakdown), a `+35 Full Haul` chip
   when seven tiles are down, and the total right-aligned in `font-display`. More than three chips collapse to
   "+2 more" (tap opens a small sheet with all of them).
6. With live checking on (9) and an unknown word → the same chips; each unknown word is dotted-underlined with a
   small "?" and the total is greyed. Dictionary still loading → chips without verdicts and the text "Unpacking
   the dictionary…".

**Rack.** Seven slots. Tiles are `LetterTile size="md" value={…}`; blanks show an empty face. Interactions in 4.5.
When it is not my turn the rack is still visible and can be reordered and shuffled, nothing else.

**Action row (my turn).** Left: one icon button that is **Shuffle** when nothing is arranged and **Recall** when
tiles are on the board; **Swap** (opens the swap sheet). Right, filling the row: **Play · {score}** (primary).
Play is disabled when nothing is arranged, the structure is not legal, or the dictionary is not ready; it is
enabled for an unknown word so that pressing it names the word and offers the vouch (4.6). While a move is being
written the button shows `loading`. With the left-handed setting the row is mirrored.

**Waiting panel (not my turn).** Replaces the action row: "Robin's turn. No rush." and up to three link buttons
(2.4). In Solo it reads "{Bot} is thinking…" with no links (the bot answers within about a second).

**Sheets and dialogs.**

| Sheet | Content | Notes |
|-------|---------|-------|
| **Blank picker** | "This blank is a…" and 26 letter buttons (7 per row, 44 px) | Opens when a blank is placed. Cancel returns the tile to the rack |
| **Swap** | My seven tiles (`md`); tap to mark any number; "Swapping uses your turn and scores 0."; **Swap N tiles**; secondary **Pass instead** | The button is disabled until one tile is marked; when `bagCount < 7` the sheet shows `REASON_COPY['bag-too-small']` and only **Pass instead**. Any draft is recalled first |
| **Pass** | "Pass this turn? You score 0." plus the stall warning from 4.8 when it applies; **Pass** / **Keep playing** | A small `Sheet`, not a system dialog |
| **What's left** | 26 letters plus the blank in a 7-column grid, each with its unseen count (0 = dimmed); header "38 tiles you can't see: 31 in the bag, 7 on Robin's rack"; footer "14 vowels · 22 consonants · 2 blanks" | Build: "31 in the bag" (both racks are visible, so they are not counted). Rules in 4.7 |
| **Turn log** | Newest first: turn number, who, words with scores or "swapped 3" / "passed", turn score, running totals, the note if any | Tapping a row closes the sheet and pulses that move's cells for 2 s |
| **Resign** | `confirmDialog`: Versus "Resign this game? Robin takes the win." · Solo "Give up against Diver?" · Build "Put this raft away? It ends here for both of you." | Before 6 moves the text is "Call this game off? It won't count." |
| **Settings** | The five settings in section 9 | — |
| **How to play** | `HowToSheet` with the steps in 6.5 and the premium legend | — |

**Result card.** Slides up over the lower half of the board the first time I see the game finished, and from the
**Result** button afterwards.
- Versus and Solo: headline (6.3) · both final scores with the working shown ("125 − 13 for Q, U left on the
  rack = 112") · the highest-scoring turn and the longest word (`summarise`) · what I was paid (Shells, from
  `granted` or the `wordMoment` result; the line is simply absent when `granted` is `null`, which happens when the
  lobby or another device had already recorded the result) · both otters on the finished raft (section 8).
- Build: the shared score, the par and the rating name with its tide picture · "+25 Clear deck" when both racks
  are empty · one line per partner with their contribution · the Pearl, when earned.
- Buttons: **Rematch** (Match kit `rematch`; Solo: "Play again", same level, seats swapped) · **See the recap**
  · **Back to the shore** (lobby). A resigned or called-off game shows a short card with only the last button
  (plus Rematch when it was resigned).

**States of the game screen.**

| State | What is shown |
|-------|---------------|
| Dictionary loading | Board and rack fully usable for arranging; verdicts and Play wait; strip says "Unpacking the dictionary…" |
| Dictionary failed | The strip becomes "The dictionary didn't load." with **Try again** (`useDictionary().retry`); the game stays viewable |
| Offline, my turn | Everything works except the write. Play → toast "You're offline. Your tiles will stay right here." Solo plays normally |
| Game not found | `EmptyState` "This raft has drifted away." with **Back to the shore** |
| Unsupported rules (`!isSupported(rulesVersion)`) | Board hidden; "This game needs a newer version of the app." with **Reload** (`location.reload()` is the one allowed exception to the nav rule; if `docs/api` names a shell helper for updating, use that) |
| Corrupt log (`TileReplayError`) | "This raft's log is tangled." with **Put it away** (resign) and **Back** |
| Conflict on Play | Toast with the Match kit's conflict message; the draft is reconciled; the board shows the latest state |
| Game abandoned | `EmptyState` "This raft was put away." with **Back to the shore** |

### 3.4 Recap `…/recap`

Purpose: the story of the game. Computed on demand (4.13), then stored so it opens instantly on both phones.

1. Header: raft name, final score line, rating in Build.
2. **The one that got away.** Versus: one card per seat, mine first. Solo: mine only. Build: one card, "the one
   you both missed". Each card: a 220 px picture of the board at that turn with the better play ghosted in
   (dashed tiles) and the caption "Turn 9: you played NOTES for 12. QUIET across row 4 was worth 38." When no
   gap reached 8 points: "Nothing big got away. Tidy."
3. **The bag and the choices.** Two pairs of bars, one pair per seat: **Found** (`bySeat.found` %) and **Bag**
   (`bySeat.luck`, 0–100), then one sentence from the matrix in 6.3. Always shown as a pair, never as a grade.
4. **Highlights**: longest word · highest-scoring turn · Full Hauls · deep finds made in this game (each with
   the finder's `OwnerBadge`).
5. **Turn by turn**: one thin two-tone bar per move, played score over best score, in seat colours with dashed
   outlines for the second-joined partner (never colour alone).
6. Buttons: **Rematch** · **Back to the game**.

States: not computed yet → a card "Want the story of this game? It takes a few seconds to work out." with
**Work it out**; while computing, a progress bar "Combing the tide line… 12 / 27" (the screen stays responsive,
4.13); dictionary not ready → the button waits with "Unpacking the dictionary…"; game not finished → redirect to
the game.

---

## 4. Rules and mechanics

`word-tiles-kit` owns the rules; section 4 of its spec is the rulebook and is not repeated in full. This section
states what the feature needs from it, and everything the feature adds. The feature never hard-codes a tile
value, a count or a premium position: it reads `RAFT_RULES`, `PREMIUM_INFO`, `BOT_LEVELS` and `REASON_COPY`.

### 4.1 The game in brief (for the builder and for the how-to copy)

- Board 11×11 (`cell = row × 11 + col`), mooring at cell 60. 82 tiles (80 letters, 2 blanks), rack of 7.
- A turn is exactly one of: **place** 1–7 tiles in one line forming one unbroken run that touches the raft (the
  first play covers the mooring), **swap** 1–7 tiles (only while the bag holds at least 7), or **pass**.
- Every run of two or more letters created by the play, along and across, must be a word. Words of 2 letters
  come from the kit's own list, 3–8 from the dictionary plus the Raft lexicon, 9–11 from the long dictionary when
  present, otherwise only by vouching.
- Score per word: letter values (ripple ×2, swell ×3 for a tile placed this turn), then the word multiplied for
  each current or the mooring (×2) and surge (×3) covered this turn. Seven tiles in one turn add 35 (**Full
  Haul**). A blank is worth 0.
- The game ends when someone empties their rack with the bag empty, or after four scoreless turns in a row;
  seat 1 always gets the same number of turns as seat 0 (`phase: 'final-turns'`). Leftover tiles are deducted
  from their holder; nothing is transferred. Equal scores are a draw. Build adds 25 when both racks are empty.

### 4.2 Premium glyphs (ours; shape first, colour second)

Mnemonic taught by the how-to: **waves lift one letter, arrows carry the whole word; one mark doubles, more marks
triple.**

| Premium | Glyph in the empty cell | Cell fill | Glyph ink |
|---------|-------------------------|-----------|-----------|
| `ripple` (letter ×2) | one small wave crest | `primary-soft` | `primary` |
| `swell` (letter ×3) | three stacked wave crests | `primary-soft` | `primary` |
| `current` (word ×2) | one arrow | `accent-soft` | `accent` |
| `surge` (word ×3) | a double arrow | `accent-soft` | `accent` |
| `mooring` (start, word ×2) | a rope ring | `surface-2` | `ink-2` |
| `none` | — | `surface` | — |

Glyphs are inline SVG shapes applied as CSS masks (`mask-image` with a data URI; colour from the token through
`background-color`), so 121 cells cost no SVG nodes. Arrows point along the reading direction (right-down
diagonal), never at a neighbouring cell. With the "Premium labels" setting each premium cell also prints `×2` or
`×3` under the glyph (Nunito 700, 26% of the cell). The board frame is a 3 px `line` border with rope-lash
notches every two cells; gaps between cells are 1 px `line`.

### 4.3 Seats, order and turn ownership

- Versus and Build: the creator is seat 0 and moves first (`first: 'me'`); a rematch swaps seats (Match kit).
- Solo: the human is seat 0 in the first game against a level; **Play again** alternates `humanSeat`.
- `mySeat` comes from the Match kit view (or `humanSeat`); `myTurn = status === 'active' && state.turn === mySeat`.

### 4.4 The draft (tiles arranged but not played)

```ts
interface DraftTile { cell: number; rackIndex: number; letter: string; blank: boolean }   // letter = letter shown
interface Draft {
  atMove: number;                       // log.length the draft was made for
  tiles: DraftTile[];                   // in the order they were put down
  order: number[];                      // display order of my rack indices (a permutation of 0..rack.length-1)
  picked: number | null;                // rack index currently lifted
  cursor: { cell: number; dir: 'across' | 'down' } | null;
}
```

`rack = visibleRacks(state, mySeat).mine`; a `rackIndex` names one physical tile. The rack row shows `order`
without the indices used by `tiles`. Invariants (unit-tested): at most `rack.length` tiles; no two tiles share a
cell or a `rackIndex`; every cell is empty in `state.board`; `blank` is true exactly when `rack[rackIndex] === '?'`.

The draft is a pure reducer (`game/draft.ts`). It never validates words or geometry; the verdict is computed
beside it. Whenever `log.length !== draft.atMove` the tiles are passed through
`reconcileDraft(state, mySeat, tiles)` and `atMove` is updated; if it is no longer my turn the tiles are recalled.
The draft is saved to the device 300 ms after the last change (5.3) and restored on mount.

### 4.5 Putting tiles down: taps, cursor, drag

Every action has a tap path; drag is an extra.

| Gesture | Effect |
|---------|--------|
| Tap a rack tile, no cursor | Lift it (`picked`); tapping it again puts it down; tapping another rack tile lifts that one instead |
| Tap an empty cell with a tile lifted | Place the lifted tile there. A blank opens the blank picker first; cancelling returns it |
| Tap an empty cell with nothing lifted | Set the **cursor** on it pointing across; a second tap on the same cell turns it down; a third removes it. The cursor is a small arrow in the cell |
| Tap a rack tile while the cursor is set | Place it at the cursor, then move the cursor to the next empty cell in its direction, skipping occupied cells; at the board edge the cursor disappears. This is the fast "type the word" path |
| Tap one of my unplayed tiles on the board | Return it to the rack (to the first free slot) |
| **Recall** | Return all unplayed tiles; clear cursor and lift |
| **Shuffle** | New random `order` for the tiles still on the rack (`Math.random` is fine: cosmetic). Guaranteed to differ from the current order when the rack has two or more distinct letters |
| Drag a rack tile | After 8 px of movement a ghost tile (scale 1.15) follows the finger, raised 36 px so the thumb does not hide it. The cell under the ghost's centre is the drop target and is outlined. Drop on an empty cell → place (blank → picker). Drop on the rack → reorder to that slot. Drop anywhere else → back where it was |
| Drag one of my unplayed board tiles | Same ghost; drop on another empty cell → move; drop on the rack → return |

Notes:
- A tile may be put on any empty cell; nothing is refused at placement time. The strip explains what is wrong.
- Placing a tile clears `picked`. Lifting a tile clears the cursor only when the cursor cell is no longer empty.
- Sound and haptics: lift `wordFx.pick()`, place `sfx.play('place')` + `haptics.tap()`, return
  `wordFx.unpick()`, shuffle `wordFx.shuffle()`.
- Drag implementation rules are in 11.4 (they are the main performance risk).

### 4.6 Verdict, preview and Play

`lex = createTileLexicon(core, long)` (4.14). With at least one draft tile:

```ts
const move: Move = { kind: 'place', tiles: draft.tiles.map(({ cell, letter, blank }) => ({ cell, letter, blank })) };
const verdict = lex ? validateMove(state, move, lex) : checkStructure(state, move);
```

Recomputed on every draft change and whenever the vouched set changes (`useDictionary().lexiconRev` in the
dependency list; the dictionary object itself keeps its identity), so a vouch that arrives while I am looking turns
the preview valid without a tap.

| Verdict | Strip | Play button |
|---------|-------|-------------|
| structure failure | `REASON_COPY[reason]` | disabled, label "Play" |
| `ok` | word chips and total | enabled, "Play · {score}" |
| `unknown-word` | chips from `verdict.scored`, unknown ones marked (when live checking is on), total greyed | enabled, "Play · {score}" |
| `unknown-word` with `beyondDictionary`, long list not tried yet | total greyed, "Checking the long words…" while it loads (4.14), then one of the two rows above | disabled while loading |
| no lexicon yet (structure ok) | chips, "Unpacking the dictionary…" | disabled |

**Pressing Play**, in order:

1. `unknown-word` → nothing is written. The draft tiles wobble (the `WordRow` shake timing from word-play-kit:
   3 cycles, 320 ms), and `useWordToast().say('unknown', text, { word: verdict.word, moduleId: 'word-raft-tiles' })`
   with `text` = "{WORD} isn't in our dictionary." (several unknown: "{WORD} and {N} more aren't in our
   dictionary."; `beyondDictionary`: "Our dictionary stops at eight letters. Ask {partner} to vouch for
   {WORD}."). The toast carries **That's a word!** when the word is askable (word-play-kit 4.9). The turn is not
   used and there is no penalty or counter of any kind.
2. `ok`, setting "Ask before playing" on → `confirmDialog` "Play ANCHOR for 48?".
3. Build only: attach the par if I have one and the game has none; if this move would end the game and no par
   is known anywhere, finish the par run first (4.9).
4. `act.play({ code: encodeMove(move), note, par, lexVersion })` (5.2). Partner games resolve after the server
   answers; Solo resolves at once.
5. Result handling. `play` never rejects: it resolves `true` when the move is in, otherwise `false` with the Match
   kit's friendly sentence in `message` (the kit does not expose a reason code, and none is needed):

| Outcome | What happens |
|---------|--------------|
| `online === false` before writing (partner games) | Nothing is sent. Toast "You're offline. Your tiles will stay right here." |
| `true` | Clear the draft and the note; run the celebration (section 8); report deep finds, bests and the big-turn moment (7); if the game is now over, open the result flow |
| `false` (conflict, connection lost mid-write, stale state, already finished) | Toast `message`, then `clearMessage()`. The draft is kept and reconciled against the live document by the rule in 4.4: tiles that still fit stay where they are, and everything is recalled if it is no longer my turn |

One effect on the game screen owns the last row (`message !== null` → toast, clear), so resign and rematch failures
are covered by the same code. A second tap while `busy` is true does nothing.

Swap and pass go through the same step 4 with `{ kind: 'swap', letters }` (checked with `checkStructure` first)
or `{ kind: 'pass' }`.

**Vouching inside a turn.** Asking is the word-play-kit flow and is not limited per turn beyond that kit's own
queue of five. The partner decides in any `VouchInbox`. In Versus the partner is also the opponent; that is
intended (it is their Raft's dictionary too) and the how-to says so. A vouched word is valid from then on in
every word game; a declined one can be asked again after seven days.

### 4.7 What's left

`unseen[letter] = distribution[letter] (blanks: rules.blanks under '?') − tiles on the board (a blank tile counts
as '?', not as its letter) − my rack − (Build only) my partner's rack`. Never read `state.bag`. Invariant
(unit-tested): the counts sum to `bagCount + theirCount` in Versus and Solo, and to `bagCount` in Build. After
the game is over the sheet shows all zeros except the leftover racks, which are listed by seat.

### 4.8 Turn-state copy driven by the kit's state

- `phase === 'final-turns'`, my turn: banner "Final turn: {name} went out. One last turn for you." (or, when
  `endReason === 'stalled'`, "Final turn: the raft has stalled. One last turn for you.").
- Stall warning in the Pass and Swap sheets, with `left = RAFT_RULES.stallTurns − state.scorelessStreak`:
  `left === 1` and I am seat 1 → "This ends the game."; `left === 1` and I am seat 0 → "This ends the game after
  {partner}'s final turn."; `left === 2` → "Two more scoreless turns end the game."; otherwise nothing.
- Bag at 0: the bag chip reads "0" with the caption "Bag's empty" and swaps are no longer offered.

### 4.9 Build mode: par and rating

- Par is `coopPar` of the kit: a number that belongs to this seed, computed once and stored in the game
  (`stored.par`, with `stored.lexVersion`). The stored value is the only par either phone ever shows.
- **Computing.** When a Build game with no stored par is open and the lexicon is ready, the phone runs
  `createParRun(seed, lex)` in the background: one `step()` per `requestIdleCallback` (fallback `setTimeout`
  50 ms), paused while a drag is active or the document is hidden. The finished number is cached on the device
  (5.3).
- **Storing.** The par travels with a move: while `stored.par` is absent, a mover who has a finished par attaches
  `{ par, lexVersion }` to their `RaftMove`, and the game's `move` function stores it (first one wins, inside the
  same compare-and-set as the move). A phone whose cached par differs from the stored one discards its own.
- **A move that would end the game** (`applyMove(state, verdict.scored).phase === 'over'`) with no stored par is
  held until my par run has finished: the Play button shows `loading` with the caption "Measuring the raft…" and
  the run is stepped with `setTimeout(0)` until done.
- **Result.** `final = finalScores(state)`; `rating = coopRating(final.shared, par)`: `ebb` below 70% of par,
  `flow` from 70%, `high-tide` from 100%, `spring-tide` from 125%. Match kit result: `'both'` when
  `final.shared >= par` (the pair beat the par; the kit pays the Pearl), otherwise `'nobody'`. If a game somehow
  ends with no stored par, the result is `'both'` and the card shows the score without a rating.
- During the game the par bar uses the running total `scores[0] + scores[1]`.

### 4.10 Solo and the visiting otter

- State lives in my private solo document (5.2); every write is a plain `db.set`, so Solo works offline once the
  dictionary is cached.
- **My move:** `checkStructure` (and the word check, as in 4.6) → append the code → write.
- **The otter's move:** an effect on the game screen. When `status === 'active'`, `state.turn !== humanSeat` and
  the lexicon is ready: show "{Bot} is thinking…", wait at least 900 ms, yield one frame, then
  `botMove(state, lex, level, rngFor(seed, log.length))` where
  `rngFor = (seed, n) => { const r = rng(seedFrom(seed, n)); return () => r.next(); }` (gamekit). Append and
  write. One run per `log.length` (guarded by a ref); if the app closes mid-thought the same move is produced
  next time. The otter's words are never recorded as deep finds and never ask for vouches.
- **End:** when `phase === 'over'` the document gets `status: 'finished'`, `finishedAt`, and the game is reported
  once (7.1). **Give up** with 6 or more moves in the log finishes it as a loss (`resigned: true`); with fewer it
  becomes `status: 'abandoned'` and nothing is reported.
- One solo game per member at a time. Starting another replaces the document (after the confirm in 3.2).
- When a solo game finishes, a row is added to my solo log (5.2); the 20 newest rows are kept.

### 4.11 Limits

| Limit | Value | Enforcement |
|-------|-------|-------------|
| Active partner games (Versus + Build together) | 3 | Checked on `/new` against both match collections in the local cache. Two phones launching at the same instant can briefly make 4; that is accepted and simply blocks further launches |
| Rematch | not limited | A rematch continues a raft that was already on the water, so it is allowed even when it makes a fourth active game; new launches stay blocked until fewer than 3 are active |
| Active solo games | 1 per member | By document id |
| Note length | 60 characters | Trimmed, control characters removed, in the input and again in `move` |
| Resignation before | 6 moves = called off (`minMoves: 6`) | Match kit; Solo mirrors it |
| Idle game | put away after 60 days (`staleDays: 60`) | Match kit cleanup |
| Finished games kept | Match kit default (40 per collection) | Match kit cleanup; recaps of deleted games are deleted with them on the next lobby visit |

### 4.12 Raft names

`raftName(n)` = `'The ' + ADJECTIVES[n % 24] + ' ' + NOUNS[floor(n / 24) % 24]` with `n` a random integer at
creation (the refresh button picks another). Stored in the match `config.name` (Solo: in the solo document) and
kept through rematches; a rematch shows "· game 2" from `seriesGame`. Lists in 6.1.

### 4.13 Recap computation

- Only for finished games that were played to the end or resigned after 6 moves.
- If a recap document exists for the game (5.2), show it. Otherwise **Work it out** runs
  `job = createAnalysis(seed, mode, moves, lex)` one `step()` per `setTimeout(0)`, updating the progress bar from
  `job.done / job.total`.
- From `job.result()`:
  - `moves[i] = [playedScore, bestScore, rackQuality]` from `perMove`.
  - `bySeat` as returned (`found` and `luck` are 0–100).
  - **Missed plays.** Build: `[analysis.bestMissed]` (may be `null`). Versus and Solo: for each seat (Solo: the
    human seat only) the `perMove` entry of that seat with the largest `gap`, earliest on ties, `null` when the
    largest gap is under 8. For a chosen entry that is not `analysis.bestMissed`, the better play is found with
    one more search: `searchMoves(replay(seed, mode, moves.slice(0, index)), lex, { limit: 1 }).moves[0]`.
- Store the recap with `db.set(coll, gameId, doc, { ifRev: 0 })` (create-if-absent, so phones never show two
  different analyses). `ConflictError` → load and show the stored one. `OfflineError` → show the local result
  and try the write again on the next visit. Solo recaps are private documents.
- Highlights need no analysis: `summarise(state)` for the longest word, best play and Full Hauls; deep finds =
  the distinct words in `state.history` for which `core.isDeepFind(word)` is true, each credited to the seat that
  played it (the otter's are left out).

### 4.14 Dictionary and lexicon

`useTileLexicon()` in `platform/lexicon.ts` wraps `useDictionary('core')` and `createTileLexicon(core, long)` and
returns `{ lex, core, status, rev, retry, needLong() }`, with `rev = lexiconRev`. Deep-find questions go to `core`;
board validity goes to `lex`. Nothing else in the module touches a dictionary.

**Long words on demand.** The long list (2 to 15 letters) costs about 20 MB of memory and only matters for a run of
9 to 11 letters, so it is not loaded up front. The first time a verdict comes back with `beyondDictionary`, the
screen calls `needLong()`, which runs `loadDictionary('long')` once per session, rebuilds `lex` and re-runs the
verdict. If the load fails (or word-kit ships without it), `long` stays `null`, the kit's eight-letter limit applies
and the toast offers the vouch (4.6).

### 4.15 Edge cases

- **Both tap Rematch:** one game (deterministic id); the second tap joins it.
- **Partner resigns while I am arranging:** the game turns finished under me; the draft is dropped and the result
  card opens.
- **Same partner on two devices:** the second device's Play gets `conflict`; its draft is reconciled.
- **A vouched word is later removed from the lexicon:** no effect on any game (replay never checks words).
- **A 0-point play** (for example two blanks) counts as scoreless for the stall rule; the strip shows the total 0
  and the stall warning text of 4.8 is shown under it when `left <= 2`.
- **Lone tile forming two words:** both chips appear; the kit scores each once.
- **Opening a game from a notification before the documents have synced:** the screen waits on
  `db.load(collection)` with a `Skeleton` board for at most the load, then shows "not found" if it is still absent.
- **Dictionary builds differ between the phones:** a word one phone accepts and the other would not is still on
  the board for both; the recap is whatever the first phone computed.
- **The otter cannot move** (no play, small bag): `botMove` passes; two passes each end the game by the stall rule.
- **Late-start test games** (11.6) are ordinary games whose log happens to start long. No rule, screen or replay
  knows about them.

---

## 5. Data model

### 5.1 Collections

| Collection | Id | Written by | Write type |
|------------|----|-----------|------------|
| `word-raft-tiles.matches` | Match kit id | Match kit | **compare-and-set** on every move, resign, rematch; create-if-absent on create |
| `word-raft-tiles.coop.matches` | Match kit id | Match kit | same |
| `word-raft-tiles.match-marks`, `word-raft-tiles.coop.match-marks` | Match kit | Match kit | create-if-absent (settle markers) |
| `word-raft-tiles.recaps` | game id | first phone to compute | **create-if-absent** (`ifRev: 0`); Solo recaps `private: true` |
| `word-raft-tiles.solo` | member id | its owner | plain `db.set`, **`private: true`** |
| `word-raft-tiles.solo-log` | solo game id | its owner | plain `db.set`, **`private: true`**; old rows deleted by the owner |
| `word-raft-tiles.records` | member id, and `raft` | each member for their own; either for `raft` | `db.merge` (own); `db.update` (`raft`, keep the higher value) |
| `word-raft-tiles.tally` | (word-duo-kit) | `wordMoment`, `useBothPlayedTally` | merges |
| `word-kit.lexicon`, `word-kit.finds` | (word-kit) | only through `useLexicon()` and `recordFind()` | — |

No sealed documents. No channel traffic in v1 (**ephemeral messages: none**). One document per game is correct
here (a game is at most about 60 short codes, under 2 KB): the move list is the thing compare-and-set protects.

### 5.2 Document shapes

```ts
import type { TileMode, Seat } from '@/kits/word-tiles-kit';

// state inside the Match kit document (MatchDoc<RaftStored, RaftMove, RaftConfig>) and inside SoloDoc
interface RaftStored {
  seed: number;                 // uint32 from the Match kit setup rng: rng.int(0, 0xffffffff)
  mode: TileMode;               // 'versus' | 'coop' | 'solo'
  rulesVersion: number;         // RULES_VERSION at creation
  log: string[];                // encodeMove(...) per turn, append-only
  par?: number;                 // Build only; stored once (4.9)
  lexVersion?: string;          // lexicon version the par was computed with
  notes?: Record<string, string>;   // move index → note (≤ 60 chars)
}
interface RaftMove { code: string; note?: string; par?: number; lexVersion?: string }
interface RaftConfig { mode: 'versus' | 'coop'; name: string; late?: true /* read by setup in DEV builds only, 11.6 */ }

// word-raft-tiles.solo/<memberId>            private
interface SoloDoc {
  v: 1; gameId: string;         // newId() at creation; the ref for rewards and the recap id
  name: string; level: 1 | 2 | 3; humanSeat: Seat;
  game: RaftStored;             // mode 'solo'
  status: 'active' | 'finished' | 'abandoned';
  resigned?: true; reported?: true;           // reported: 7.1 ran on some device
  startedAt: number; updatedAt: number; finishedAt: number | null;
}

// word-raft-tiles.solo-log/<gameId>          private
interface SoloLogDoc { level: 1 | 2 | 3; name: string; scores: [number, number]; humanSeat: Seat;
  outcome: 'win' | 'loss' | 'draw'; bestWord: string | null; bestScore: number; finishedAt: number }

// word-raft-tiles.recaps/<gameId>            (match id, or solo gameId; solo: private)
interface RecapDoc {
  v: 1; kind: 'versus' | 'coop' | 'solo'; lexVersion: string; by: string; at: number;
  moves: [played: number, best: number, quality: number][];
  bySeat: [SeatReview, SeatReview];           // from the kit
  missed: (Missed | null)[];                  // versus: [seat 0, seat 1] · solo: [human] · coop: [overall]
}
interface Missed { index: number; seat: Seat; playedScore: number; bestScore: number;
  bestCode: string /* encodeMove of the better play */; bestWord: string }

// word-raft-tiles.records/<memberId>
interface RecordsDoc {
  bestTurn?: { word: string; score: number; at: number };
  longest?: { word: string; at: number };
  bestGame?: { score: number; at: number };   // my final score in a Versus or Solo game
  fullHauls?: number;                         // db.inc
  deepFinds?: number;                         // db.inc, first-time finds I made on the board
}
// word-raft-tiles.records/raft
interface RaftRecordsDoc { bestBuild?: { shared: number; par: number; rating: CoopRating; at: number } }
```

**The two Match kit games** (`game/defs.ts`; both share every function):

```ts
const shared = {
  setup: ({ rng, config }) => ({
    mode: config.mode, rulesVersion: RULES_VERSION,
    ...(import.meta.env.DEV && config.late ? lateStart() : { seed: rng.int(0, 0xffffffff), log: [] }),   // 11.6
  }),
  turn: (s) => { const st = replayCached(s); return st.phase === 'over' ? null : st.turn; },
  move: (s, m, seat) => {
    const st = replayCached(s);
    if (st.turn !== seat) throw new IllegalMove('Hold on, it is not your turn yet.');
    const r = checkStructure(st, decodeMove(m.code));              // dictionary-free; words were checked on screen
    if (!r.ok) throw new IllegalMove(REASON_COPY[r.reason]);
    const next: RaftStored = { ...s, log: [...s.log, m.code] };
    const note = cleanNote(m.note);
    if (note) next.notes = { ...s.notes, [s.log.length]: note };
    if (s.mode === 'coop' && s.par == null && Number.isInteger(m.par) && m.par! >= 100) {
      next.par = m.par; if (m.lexVersion) next.lexVersion = m.lexVersion;
    }
    return next;
  },
  result: (s) => resultOf(s),      // null until phase 'over'; versus: finalScores winner; coop: 4.9
  summary: (s) => summaryOf(s),    // 'ANCHOR for 48 · 31 tiles left' (+ ' · “note”'); 'swapped tiles · …'; 'passed · …'
  icon: '🪵', historyLimit: 1, minMoves: 6, staleDays: 60,
  rewards: { finish: 10, win: 5, xp: 10, coopWinPearls: 1 },
};
export const versusGame = defineGame<RaftStored, RaftMove, RaftConfig>({ id: 'word-raft-tiles', name: 'Raft Tiles', ...shared });
export const buildGame  = defineGame<RaftStored, RaftMove, RaftConfig>({ id: 'word-raft-tiles.coop', name: 'Raft Tiles Build', coop: true, ...shared });
```

`replayCached(s)` memoises the last 8 replays by `seed`, `mode` and the joined log. `decodeMove` throwing is turned
into `IllegalMove`. States and moves are plain JSON: absent optional fields are left out, never set to `undefined`
(the Match kit's `testGame` checks this). Neither game defines `ai`
(Solo does not use the Match kit). `historyLimit: 1` because the log is already in the state.

### 5.3 Device-local state (never synced; `idb-keyval`, keys prefixed `word-raft-tiles:`)

| Key | Value | Purpose |
|-----|-------|---------|
| `draft:<gameId>` | `Draft` | Unplayed arrangement and rack order; survives reloads and app switches |
| `seen:<gameId>` | number | `log.length` I have watched arrive; drives the arrival animation |
| `par:<matchId>` | `{ par: number; lexVersion: string }` | A finished par run waiting to travel with my next move |
| `note:<gameId>` | string | An unsent turn note |

Entries of games that are no longer active are removed on lobby visits. The word-tiles-kit spec suggests a
private document for drafts; device storage is used instead because a draft changes on every tap and has no
reason to touch the network (recorded as a deviation in the README).

### 5.4 Derived, never stored

Board, racks, bag, running scores, whose turn, phase, final scores, what's left, lobby card text, the result
card, highlights. All from `replay` and the kit's helpers.

---

## 6. Content needed

All copy in `data/copy.ts` as one typed object; voice per overview section 8: warm, brief, a little dry, on the
couple's side. Words appear in uppercase; `{p}` is the partner's name. Never use currency words (shell, pearl) in
names or flavour text, and nothing that echoes another tile game's vocabulary: our terms are raft, plank, bag,
rack, Full Haul, mooring, ripple, swell, current, surge.

### 6.1 Raft names (24 adjectives × 24 nouns = 576)

Gentle, slightly silly, seaworthy in spirit. No real ship names, nothing grim, no currency words.
Examples: The Patient Barnacle · The Lopsided Heron · The Salty Crumpet · The Wobbly Lantern · The Mossy Kettle
· The Humming Driftwood · The Second-hand Gull · The Unhurried Kelp.

### 6.2 Strip, toast and banner lines (about 45)

| Group | Quantity | Examples |
|-------|----------|----------|
| Hints (nothing arranged) | 4 | "Tap a tile, then a square. Or drag it." · "The first word crosses the mooring in the middle." · "Tap a square first to type along it." |
| Praise by turn score | 2 each for 10–19, 20–29, 30–49, 50+ | "Tidy." · "Nice plank." · "That's a proper word." · "What a haul!" |
| Full Haul | 3 | "Full Haul! All seven, +35." · "Seven tiles, one word. The raft creaks with pride." |
| Unknown word | 3 (single, several, beyond eight letters) | as in 4.6 |
| Turn state | 8 | "Robin's turn. No rush." · "Final turn: Sam went out. One last turn for you." · "Bag's empty." · "Two more scoreless turns end the game." |
| Offline, conflict, errors | 6 | "You're offline. Your tiles will stay right here." · "This raft has drifted away." |
| Build | 5 | "Par: measuring…" · "Measuring the raft…" · "Past par. Everything from here is gravy." |
| Vouch arrivals (in game) | 2 | "Sam vouched for KELPY. Try it now." |
| Note field | 2 | placeholder "Add a note for {p}" · helper "Arrives with your move." |

### 6.3 Result and recap lines (about 50)

Versus and Solo headline by final margin (2 variants each, chosen by `hashSeed(gameId) % 2`): by a whisker
(1–5) "By a whisker: {winner} by {n}." · close (6–20) "{winner} by {n}. Rematch material." · clear (21–60)
"{winner} takes it by {n}." · big (61+) "{winner}, by a nautical mile." · draw "Dead level at {n}. Paws held."
· resigned "{loser} waved it off. {winner} takes the raft."

Build line per rating (3 variants each): `ebb` "A small raft is still a raft." · `flow` "It floats, and it's
yours." · `high-tide` "Past par. That is a proper raft." · `spring-tide` "Way past par. Somebody call the
harbour."

Recap sentence for "The bag and the choices" (Versus and Solo). With `W` the winner, `L` the other,
`dFound = found[W] − found[L]`, `dLuck = luck[W] − luck[L]`; "level" means `|dFound| < 5` or `|dLuck| < 6`:

| Found | Bag | Sentence |
|-------|-----|----------|
| draw (any) | | "Dead level. Neither the bag nor the two of you could be separated." |
| W ahead (≥ 5) | W behind (≤ −6) | "{W} won this on choices: {x}% of the points on offer, with the rougher tiles." |
| W ahead | level | "An even bag. {W} simply found more of it." |
| W ahead | W ahead (≥ 6) | "{W} had the kinder bag and used it well." |
| level | W ahead | "You found about the same share. The bag leaned {W}'s way." |
| level | level | "Nothing in it. A few points here, a tile there." |
| level | W behind | "{W} won with the rougher tiles. That is hard to do." |
| W behind (≤ −5) | W ahead | "The bag did some heavy lifting. {L} found more of what was there ({y}% to {x}%)." |
| W behind | level or behind | "{L} found a bigger share of their chances; {W}'s chances were simply worth more." |

Build uses one of three lines from the pair's combined found share: under 50% "Plenty left on the table for next
time." · 50–69% "You found most of what the bag offered." · 70%+ "You two barely missed a thing."

Missed-play captions (3 templates): "Turn {n}: you played {WORD} for {a}. {BEST} was worth {b}." · swap or pass:
"Turn {n}: you swapped. {BEST} was sitting there for {b}." · none: "Nothing big got away. Tidy."

### 6.4 The visiting otters (Solo)

Names and blurbs come from `BOT_LEVELS` (Paddler, Diver, Navigator). Each is drawn with `OtterAvatar` and a fixed
look defined in `config.ts` (distinct fur and belly colours and eyes: Paddler sandy with `sparkle` eyes, Diver
dark brown with `round` eyes, Navigator grey with `sleepy` eyes; no cosmetic ids).

Speech-bubble lines: 3 otters × 9 triggers × 2 variants = 54 short lines (≤ 60 characters). Triggers: `open`
(first move of the game), `my-big` (the human scored 30+), `their-big` (the otter scored 30+), `my-full-haul`,
`swap`, `pass`, `win`, `lose`, `draw`. A bubble always shows for those triggers; on an ordinary otter move a
line from a 6-line `small` pool per otter shows only when `hashSeed(gameId, String(index)) % 3 === 0`. Voices:
Paddler is delighted by everything, Diver is steady and fair, Navigator is dry and never gloats.
Examples: Paddler, open: "Ooh, the middle bit! I love the middle bit." · Paddler, my-big: "You know SO many
words." · Diver, swap: "Throwing these back. Bad tide." · Diver, lose: "Well played. Same time tomorrow?" ·
Navigator, their-big: "The surge was open. I took it." · Navigator, my-full-haul: "Seven. Noted, with respect."
· Navigator, lose: "I'll be thinking about that one all week."

### 6.5 How to play (`HowToSheet`, 7 steps, each with a small SVG) and the legend

1. "Lay a word with tiles from your rack. The first one crosses the mooring in the middle."
2. "Every new word touches the raft, and everything that touches has to spell a word, across and down."
3. "Waves lift one letter: one wave doubles it, three triple it. Arrows carry the whole word: one arrow doubles
   it, two triple it. Each works once."
4. "Use all seven tiles in one turn for a Full Haul: 35 extra."
5. "Stuck? Swap tiles or pass. There is no clock, ever."
6. "Not in our dictionary? Ask {p} to vouch. If they say it's a word, it's a word on this Raft for good."
7. "When the bag is empty and someone runs out of tiles, the game ends, with the same number of turns for you
   both. Tiles left on a rack cost their value."

Legend: one row per premium with its glyph and `PREMIUM_INFO[p].name` and `.effect`.

### 6.6 Art (inline SVG and CSS, original)

Five premium glyphs (as mask shapes) · sack glyph for the bag · cursor arrow · rope-lash board frame · the
finished-raft scene for the result card (a plank raft on two wave lines; otters come from `OtterAvatar`) · a
little flag · four tide pictures for the Build ratings (one wave line at four heights against a marker post) ·
seven how-to vignettes. Icons such as shuffle, undo and swap may come from `lucide-react`.

### 6.7 Test fixtures

`game/fixtures.ts`: the kit's lexicons L1 and L2 through `createTestLexicon`; a 12-move recorded game (seed and
log) used for view, recap and lobby tests; `LATE_GAME`, a full recorded game under the normal rules, and the cut
that `lateStart()` returns (11.6).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Partner games are settled by the **Match kit** (finish reward, win bonus, Bond XP, the Build Pearl, stats,
head-to-head, "your turn" and "game over" notifications). Solo games and all extras go through
**`wordMoment`**. To avoid paying twice, this module never sends a `finished` event for a Match kit game.

### 7.1 Events

| When | Who reports | Call |
|------|-------------|------|
| A Versus or Build game ends | Match kit, on each phone | `finish: 10` Shells and `xp: 10` each; `win: 5` to the winner; Build at or above par: 1 Pearl (`'both'`) |
| A Versus game ends in a draw | each phone (the call is safe from both) | `wordMoment(M, { type: 'together', ref: matchId, reason: 'draw' })` |
| A Solo game ends (played out, or given up after 6+ moves) | the owner's phone, in the handler that ends it; guarded by `SoloDoc.reported` | `wordMoment(M, { type: 'finished', ref: gameId, mode: 'solo', vsBot: true, outcome, score })` |
| I play a turn that beats my best turn score (partner games and Solo) | my phone, after a successful play | `wordMoment(M, { type: 'best', key: 'turn', value, higherIsBetter: true })` and merge `RecordsDoc.bestTurn` |
| My final score beats my best (Versus, Solo) | my phone, when I first see the result | `best` with `key: 'game'`; merge `bestGame` |
| A Build game's shared score beats the Raft's best | either phone | `db.update` on `records/raft` (the Raft's best lives there), and `best` with `key: 'build'` from each phone, because the kit keeps bests per member |
| (Any `best`) | | The kit takes the first value as a silent baseline, so decide "New best!" from `RecordsDoc`, and merge it even for the first game |
| I play a longer word than ever before | my phone | merge `RecordsDoc.longest` (no reward) |
| I play a Full Haul | my phone | `db.inc(records, me, 'fullHauls', 1)` (no reward; the moment is the reward) |
| A word I played is a first-time deep find | `word-kit`, inside `recordFind` | see 7.5 |
| I move in a partner game on the same Raft day as my partner's previous move in it (`raftDayKey(match.lastMove.at) === raftDayKey()`) | my phone | `useBothPlayedTally(M).markToday()` |

`M = 'word-raft-tiles'`. A loss pays the same finish reward as a win apart from the small win bonus. No Pearls
are requested anywhere except the Match kit's Build Pearl and the draw moment.

### 7.2 Notifications

| Trigger | Sent by | Text | Key |
|---------|---------|------|-----|
| It becomes my partner's turn | Match kit | "Your turn in Raft Tiles" · "{me} moved · {summary}" where `summary` is "ANCHOR for 48 · 31 tiles left", with " · “{note}”" appended when the move carried a note | `turn:<matchId>` (one per game, replaced each turn, cleared when they move) |
| A partner game ends | Match kit | its result titles | `over:<matchId>` |
| A vouch is asked | word-play-kit | its batched "Vouch for a word?" | (kit) |

Nothing else, ever: no reminders, no "still waiting", no nudge.

### 7.3 Activity feed (each once, keyed)

- **Game finished** (played to the end, partner games only): the phone that plays the last move posts, right
  after `play` resolves, with the Match kit's own result key `'<game.id>:match:<matchId>:result'` so the feed
  holds exactly one item per game:
  - I won: "won Raft Tiles 212–198 against {p} · best word ANCHOR for 48"
  - I lost: "finished Raft Tiles · {p} took it 212–198 · best word ANCHOR for 48"
  - Draw (`together: true`): "drew Raft Tiles with {p} at 205 · best word ANCHOR for 48"
  - Build (`together: true`): "built a raft worth 412 with {p} (par 395) · best word ANCHOR for 48"
  "Best word" is `summarise(state).bestPlay`. If the Match kit's generic line wins the race for the key, that is
  acceptable; the builder files `docs/requests/word-raft-tiles--match-feed-text.md` asking for a
  `feedText?(match, seat, opponentName)` hook on `GameDef`, and switches to it when it exists.
- **A turn of 50 or more** in a partner game: `wordMoment(M, { type: 'milestone', key: 'big:<matchId>:<index>',
  feedText: 'played ANCHOR for 52 in Raft Tiles', link, icon: '🌊' })`.
- This module posts nothing for resigned games, Solo games or routine turns. For a resigned Versus game the Match
  kit posts its own single line; a Build raft that was put away posts nothing. Deep-find milestones and vouched
  words are posted by `word-kit`.

### 7.4 Stats

From the Match kit: plays, wins, losses, draws, head-to-head (Versus); Build as `done`. From `wordMoment`: Solo
plays and results versus the bot, best values. Kept by the feature (5.2): best turn, longest word, best game,
Full Hauls, deep finds played, the Raft's best Build. Recap numbers (`found`, `luck`) are never posted, never
recorded as stats and never compared in the feed.

### 7.5 Deep finds on the board

After an accepted place move of mine, for each distinct word in `scored.words` with `core.isDeepFind(word)`:

```ts
const isNew = !isKnownFind(word);
const { first } = await recordFind(word, 'word-raft-tiles');      // not awaited by the celebration
if (isNew && first) { say('deep-find', undefined, { word }); db.inc('word-raft-tiles.records', me.id, 'deepFinds', 1); }
```

`recordFind` pays the Shells and handles the 25, 50, 100, … milestones with its own keys, and queues the find on the
phone when offline (Solo in flight mode). This module must **not** grant or post anything for a deep find: a second
grant under the kit's key would swallow the kit's own payout. When several words of one turn are new, one toast
names the longest and adds "+N more".

---

## 8. Juice and delight

- **Placing:** the tile squashes onto the cell (`sfx.play('place')`, `haptics.tap()`); the drop target cell
  breathes while a drag hovers over it.
- **Play accepted:** my tiles settle one by one (90 ms apart) and lose their lifted look; each word chip counts
  up in reading order ("ANCHOR 12 … ×4 … 48"), then the total lands in the score bar with `floatText('+48')`;
  `wordFx.accept(mainWord.length)`. Praise toast by score band.
- **Premiums hit** (`scored.premiumsHit`, in order, as the tiles settle): ripple = one ring spreading from the
  cell; swell = the tile bobs up and down once; current = a streak along the word; surge = a wave washing the
  whole word. Four distinct 400 ms animations, transform and opacity only.
- **Full Haul:** `celebrate('stars')`, `haptics.success()`, a "+35 Full Haul" ribbon across the board, the
  rack bounces as seven new tiles arrive.
- **Drawing tiles:** new tiles (`history[i].drawn`, in order) hop from the bag chip to the rack, 70 ms apart,
  with `sfx.play('pop', { volume: 0.4 })`; the bag count ticks down.
- **A move arrives** (opening a game where `log.length > seen`): the other seat's tiles drop in one by one,
  the words count up in the strip, `sfx.play('notify', { volume: 0.5 })` once. Swap or pass: the banner only.
- **Otter cameos:** the score-bar otter of the seat to move bobs gently. The visiting otter speaks in a small
  bubble (6.4). An otter tucks a deep find into its pocket (the kit toast). On the result card both otters sit on
  the finished raft, the winner holding a little flag with the best word on it; on a draw they hold paws; in
  Build they both hold the flag and the tide picture rises to the rating.
- **Game over:** Versus win `sfx.play('win')` + `celebrate('confetti')`; loss `sfx.play('lose', { volume: 0.5 })`
  and no confetti; draw `celebrate('hearts')`; Build at or above par `celebrate('pearls')` once.
- **Rejected word:** tiles wobble, `wordFx.reject('unknown')`; nothing red, nothing lost.
- **Partner here now:** a small dot on their avatar; their move then arrives live with the same drop-in.

Everything goes through `@/core/fx` and `wordFx`; no currency sounds except the platform's own on payout.

---

## 9. Accessibility and settings

- **No drag required.** Tap-then-tap and the cursor path cover placing, moving (return, then place) and
  reordering is cosmetic. Every control is a real `<button>` of at least 44 px (board cells are smaller on
  purpose; their hit areas tile the board exactly with no dead gaps).
- **Board for screen readers.** The board is a `role="grid"` with 11 rows; each cell is a button labelled from
  `cellName(cell)` plus its content: "row 6, column 3, Ripple, letter ×2, empty" · "row 6, column 6, letter T,
  worth 1, played by Sam" · "row 4, column 2, your tile A, not played yet" · "…, blank as U". Arrow keys move
  focus between cells when a keyboard is attached.
- **Turns are announced.** A polite live region speaks `describeMove(entry)` with the mover's name when a move
  arrives ("Robin played NOTES across from row 7, column 4 for 12"), the preview total when it changes ("ANCHOR
  48, total 51"), and every toast (word-play-kit host).
- **Never colour alone.** Premiums differ by glyph and have names; seats differ by solid or dashed owner bars
  and initials; unknown words are underlined and marked "?"; blanks have a dotted ring.
- **Reduced motion** (`useReducedMotion`): no count-ups, drop-ins, bobbing or ribbons; states change with a
  120 ms fade and one sound.
- **Text scaling:** all text outside the board is in rem and wraps; the strip grows to two lines at large sizes.
  Letters on the board scale with the cell, which is fixed by the viewport.
- **No timers anywhere.** Nothing in the module is time-limited, including bot thinking (which is only a delay).
- **Both themes:** semantic tokens only; premium fills use the `-soft` tokens so they stay calm in Night Cove.

Settings (per member, `useMySetting('word-raft-tiles.<key>', default)`), in the Settings sheet:

| Key | Default | Effect |
|-----|---------|--------|
| `liveCheck` | `true` | Mark unknown words in the strip while arranging. Off: words are only checked on Play |
| `confirmPlay` | `false` | Ask "Play ANCHOR for 48?" before writing a move |
| `boardValues` | `'auto'` | Tile values on board tiles: `'auto'` shows them when the cell is 34 px or larger; `'on'`; `'off'`. Rack tiles always show values |
| `premiumLabels` | `false` | Print ×2 / ×3 in premium cells |
| `leftHanded` | `false` | Mirror the action row so Play sits on the left |

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-raft-tiles` is clean and the unit tests in 11.5 pass.
2. The board is 11×11 with no zoom or horizontal scroll: 31 px cells at 360 px wide, 33 at 390, 37 at 430; the
   whole game screen fits without scrolling at 360 × 640 in Versus and in Build.
3. Premium cells, tile values, the bag and bot names all come from the kit (`RAFT_RULES`, `PREMIUM_INFO`,
   `BOT_LEVELS`): no copy of those numbers exists in this module (checked by a grep in review and by test 11.5).
4. A tile can be placed by tap-then-tap, by cursor typing and by drag; a tapped unplayed tile returns to the
   rack; Recall and Shuffle work; a blank opens the letter picker and shows as "blank as U" worth 0.
5. The strip names every word formed with its score and the total, shows the Full Haul chip at seven tiles, and
   shows the kit's reason line for each structural failure; Play is disabled exactly when nothing is arranged,
   the structure is illegal or the dictionary is not ready.
6. Pressing Play with an unknown word writes nothing, names the word, and offers **That's a word!**; after the
   partner vouches on the other phone the same arrangement becomes playable without re-placing a tile.
7. **Two-phone Versus scenario:** A launches a Versus game and plays a word; within about a second B's lobby
   shows the game under **Your turn** with an inbox item whose body names the word and score; opening it on B
   shows A's tiles marked as A's and the same scores as on A; B's rack is B's own and A's is not shown; B plays,
   A's inbox item appears and B's is cleared; both boards are identical after every move.
8. A swap is offered only while the bag has 7 or more tiles, costs the turn and scores 0; a pass asks for
   confirmation; the stall warnings appear at the stated counts.
9. What's left: counts sum to bag plus the opponent's rack in Versus and to the bag in Build, and never reveal
   the order of the bag.
10. Ending: when seat 0 goes out, seat 1 sees the final-turn banner and gets exactly one turn; the result card
    shows deductions for leftover tiles, the winner (or a draw), the best turn and longest word; **Rematch**
    tapped on both phones lands both in one new game with seats swapped.
11. Resign: before 6 moves the game is called off with no result; from 6 moves the other partner wins and is
    told so; in Build it ends for both.
12. Three active partner games block a fourth launch with the stated message; Solo can still be started.
13. Solo: the otter answers within about 2 seconds at every level, never plays an invalid move, and a whole
    game can be played in flight mode after one online load; the result is rewarded once when back online.
14. **Two-phone Build scenario:** both racks are visible on both phones; the shared score and the par bar match
    on both; the par appears after one of the first moves and is the same number on both phones; the result
    card shows the rating, and the Pearl only at or above par.
15. Offline in a partner game: arranging and previewing work, Play explains itself, and the arrangement is still
    there after a reload and can be played when back online.
16. Opening a game that the other partner moved in plays the arrival animation once (not again on reload) and a
    screen reader hears the move described. The "here now" dot shows only while both phones have the same game open.
17. Recap: computing shows progress without freezing input; the stored recap opens instantly on the other
    phone; the missed-play cards, the two bar pairs and the sentence follow 4.13 and 6.3; a game with no gap of
    8 or more says so.
18. Rewards, stats, notifications and feed items fire once per event across reloads and both phones; a played-out
    partner game produces exactly one feed item, a 50+ turn one more; a first-time deep find pays exactly once, and
    this module makes no `rewards.grant` call for it.
19. Unpaired: only Solo is enabled and nothing errors. Dictionary failure: games stay viewable and a retry is
    offered. An unsupported `rulesVersion` shows the update panel instead of a wrong board. Back from a cold
    notification link lands in the lobby, never on a blank route.
20. Works in both themes at 360 and 430 px; reduced motion and the five settings behave as in section 9;
    `node scripts/play.mjs word-raft-tiles` passes and its screenshots (lobby, empty board, mid-game with a
    draft, waiting panel, result card, Build, recap) have been looked at.

---

## 11. Build notes

### 11.1 Size and order

L, at the ceiling. Target **at most 3,000 lines of source** (tests and `e2e.play.mjs` not counted, about 550
more): must-have about 2,450, then-tier about 550. Build in this order; each step leaves something shippable:

1. `game/` pure logic with tests (draft reducer, views, game definitions) against the kit's fixtures.
2. Solo on the game screen (proves board, rack, taps, verdict, bot driver, result card) — no server needed.
3. Drag. 4. Versus through the Match kit: adapter, lobby, new game, notifications, resign, rematch.
5. Reporting (bests, deep finds, feed). 6. Build mode with par. 7. Recap. 8. Notes, cursor typing, turn log.

If the source passes 2,500 lines before step 6, cut in this order and list the cuts in the README: turn log,
cursor typing, turn notes, the turn-by-turn bars in the recap.

### 11.2 Suggested files (`src/features/word-raft-tiles/`)

| File | Contents | ~Lines |
|------|----------|--------|
| `feature.ts` | manifest | 15 |
| `App.tsx` | route switch | 60 |
| `config.ts` | limits, timings, score bands, bot looks | 50 |
| `game/defs.ts` | `versusGame`, `buildGame`, `replayCached`, `resultOf`, `summaryOf`, `cleanNote` | 110 |
| `game/draft.ts` | the draft reducer and cursor stepping | 170 |
| `game/view.ts` | `GameView` assembly helpers, unseen counts, strip model, lobby cards, result model, stall text | 190 |
| `game/solo.ts` | solo document transitions, `rngFor`, log row | 80 |
| `game/recap.ts` | recap document from an analysis, missed plays, sentence choice | 110 |
| `game/names.ts`, `data/names.ts` | `raftName`, word lists | 50 |
| `game/fixtures.ts`, `game/late-game.ts` + `game/*.test.ts` | fixtures, `lateStart()`, tests (not counted) | 450 |
| `platform/match.ts` | the only file importing `@/core/match` (11.3) | 120 |
| `platform/lexicon.ts` | `useTileLexicon` | 40 |
| `platform/report.ts` | bests, records, deep finds, feed post, big-turn moment, solo settle, tally | 110 |
| `hooks/useGame.ts` | one `GameView` from a match or the solo document | 130 |
| `hooks/useDraft.ts` | reducer state, persistence, reconcile, verdict | 90 |
| `hooks/useTileDrag.ts` | pointer drag (11.4) | 120 |
| `hooks/useBackground.ts` | bot driver, par run, analysis stepper | 110 |
| `components/Board.tsx`, `premiums.css` | base layer, draft layer, glyph masks | 210 |
| `components/Rack.tsx`, `ScoreBar.tsx`, `PreviewStrip.tsx`, `ActionRow.tsx` (with the waiting panel) | | 300 |
| `components/Sheets.tsx` | blank picker, swap, pass, what's left, turn log, settings | 230 |
| `components/ResultCard.tsx`, `MiniBoard.tsx` | | 170 |
| `screens/Lobby.tsx`, `NewGame.tsx`, `Game.tsx`, `Recap.tsx` | | 590 |
| `data/copy.ts`, `data/howto.tsx` | strings, how-to steps and vignettes | 170 |
| `e2e.play.mjs`, `README.md` | | — |

### 11.3 The Match kit adapter (`platform/match.ts`)

Import only from `@/core/match`; `docs/api/match.md` is the reference. Things to know: `matchActions(game).create(…)`
starts a match in code; `useMatches(game).finished` holds only the newest 20; `play` resolves `false` when the move
was not accepted; the kit writes its own turn, game-over and result items (keys `turn:<id>`, `over:<id>`). This file exposes exactly the
following and nothing of the kit leaks past it:

```ts
type PartnerKind = 'versus' | 'coop';
interface PartnerGame { kind: PartnerKind; id: string; name: string; stored: RaftStored;
  status: 'active' | 'finished' | 'abandoned'; mySeat: Seat | null; myTurn: boolean;
  players: [string, string]; result: MatchResult | null; lastMoveAt: number | null; lastMoveBy: string | null;
  startedAt: number; updatedAt: number; seriesGame: number; pending: boolean }

export function usePartnerGames(): {                       // both collections, two useMatches calls
  active: PartnerGame[]; finished: PartnerGame[]; loading: boolean;
  create(kind: PartnerKind, name: string): Promise<string | null>;       // vs 'partner', first 'me'
  creating: boolean; error: string | null; clearError(): void };
export function usePartnerGame(kind: PartnerKind, id: string): {
  game: PartnerGame | undefined; loading: boolean; missing: boolean; busy: boolean; online: boolean;
  play(move: RaftMove): Promise<boolean>; resign(): Promise<boolean>; rematch(): Promise<string | null>;
  message: string | null; clearMessage(): void; rematchId: string | null;
  granted: { shells: number; pearls: number; xp: number } | null };
export function gamePath(kind: PartnerKind, id: string): string;         // '/m/<id>' | '/coop/m/<id>'
```

How it maps to the kit:

- `usePartnerGames` calls `useMatches(versusGame)` and `useMatches(buildGame)` and merges the lists (each `finished`
  list is capped at 20 by the kit). Those hooks also record results that finished while I was away and run the
  60-day clean-up, so this module does neither. Called-off games are in neither list; they just leave the lobby.
- `usePartnerGame` calls `useMatch(kind === 'coop' ? buildGame : versusGame, id)`. Mount the game screen with
  `key={kind + id}` so the hook never switches games. It settles a finished match by itself; never call `settle`.
- The variant id `word-raft-tiles.coop` gives the kit's `basePath` `/coop`, which is why Build notifications link
  to `/coop/m/:id`. Do not rename either.
- `play` and `resign` resolve to a boolean, `create` and `rematch` to an id or `null`; the explanation is in
  `message` / `error` after the next render, so show it from an effect, not from the click handler.

If something needed is not exported from the public index, write `docs/requests/word-raft-tiles--match-<topic>.md`
and work around it inside this file only.

### 11.4 Board and drag implementation rules (the performance risk)

- **Three layers.** `BoardBase` is memoised on `(log.length, lastMoveKey, settings)` and renders the 121 cells
  once per move: premium classes and played tiles. One delegated `onClick` on the grid reads `data-cell`; cells
  have no per-cell closures. `DraftLayer` is absolutely positioned over it and renders only my unplayed tiles,
  the cursor and the drop-target outline, each placed with `transform: translate3d(col × pitch, row × pitch, 0)`.
  The drag ghost is a single fixed-position element.
- **No React state per pointer move.** `useTileDrag` uses pointer events with `setPointerCapture`; on drag start
  it caches the board and rack rectangles and `pitch = cell + 1`; on each `pointermove` it writes the ghost's
  transform and the drop-target's transform directly to their `style` inside one `requestAnimationFrame`; the
  target cell is arithmetic (`floor((x − left) / pitch)`), never `elementFromPoint`. React state changes only on
  drop.
- `touch-action: none` on rack tiles and my unplayed board tiles; `touch-action: manipulation` on the board;
  `user-select: none` everywhere in the play area. A press that moves less than 8 px is a tap.
- Animations use transform and opacity only; no layout-affecting properties change during a drag or a count-up.
- Do not use `@dnd-kit` here (it re-renders through React context on every move and adds weight for no gain).
- Budget check on a mid-range phone profile (4× CPU throttle in the Playwright run is a fair stand-in): a drag
  holds 60 fps and a tap-place commits in one frame.

### 11.5 Pure-logic units that need tests

- **Draft reducer:** every row of the gesture table in 4.5; invariants after random action sequences (property
  test); cursor stepping over occupied cells and off the edge in both directions; blank assignment and cancel;
  shuffle preserves the multiset and changes the order; restore plus `reconcileDraft` after the log grows.
- **Game definitions:** `setup` shape; `move` appends, rejects out-of-turn and structurally illegal codes with
  `IllegalMove`, stores a note (cleaned and capped), stores the first par only in `coop` and never overwrites
  it; `turn` and `result` on the recorded fixture and on `LATE_GAME` played out, plus `resultOf` on hand-made
  final states (winner, draw, Build above and below par, missing par); `summaryOf` for place,
  swap, pass and with a note. Run the Match kit's `testGame` helper on both games.
- **Views:** unseen counts and their invariant for all three modes; strip model for each verdict kind; stall
  text matrix (seat × `left`); lobby card ordering and the three-game limit; result model (deductions text,
  margin bands, resigned, called off).
- **Solo:** transitions (my move, otter move, finish, give up before and after 6 moves), `rngFor` determinism,
  log row.
- **Recap:** per-seat missed play choice (ties, the under-8 rule, human-only in Solo, overall in Build); the
  nine-row sentence matrix including its boundaries (4, 5, 6); round-trip of `RecapDoc`.
- **Names:** `raftName` is deterministic and no list entry contains a currency word.
- **No copied numbers:** a test that renders the base layer from a `TileRules` object with a changed premium
  layout and values and sees the change on screen (proves the module reads the kit, not constants).

### 11.6 End-to-end script and the late-start test game

- In DEV builds the game screen exposes `window.__raftTiles = { arrange(n = 0) }`, which runs
  `searchMoves(state, lex, { limit: n + 1 })` and loads the n-th best play into the draft through the reducer
  (it resolves `false` when there is no play; the script then passes). The script taps **Play** like a person would.
- **Late-start game.** A normal game is 24 to 30 turns, too long to click through. `/new/versus/late`,
  `/new/coop/late` and `/new/solo/late` (matched only when `import.meta.env.DEV`; otherwise they redirect to `/`)
  launch a game whose log is already mostly played, under the **normal rules**: `lateStart()` returns
  `{ seed: LATE_GAME.seed, log: LATE_GAME.log.slice(0, LATE_GAME.cut) }`. Because only the log is unusual, replay,
  the otter, the par run and the recap all work on it unchanged. Do not fork the tile rules instead: the kit's
  `createParRun` and `createAnalysis` take no custom rules, so par and recap would break on such a game.
- **Making the fixture.** `LATE_GAME = { seed, log, cut }` in `game/late-game.ts` is recorded once by a throwaway
  script (level 2 plays both seats with the real dictionary) and committed. Pick a seed that ends by `rack-out`, and
  the largest even `cut` (so seat 0 is to move) from which best-play-only continuation takes 8 to 14 more turns:
  at least 6, because the Match kit pays and posts nothing for a match below `minMoves`. A unit test replays it and
  asserts `cut` is even, the phase at the cut is `'play'` and the full log ends the game.
- Script coverage: checklist items 6, 7, 10 and 14 (late-start games) and 11 on two phones; a Solo game start and
  one exchange; the recap opened on both phones. Report anything that could not be run because a kit was missing.

### 11.7 Risks

- **One open request.** The Match kit has no `feedText` hook (7.3); ask for it, do not patch the kit. Start from the
  reducer pattern in the `word-tiles-kit` README.
- **Drag performance on mid-range phones.** Follow 11.4 exactly; the tap paths are complete without drag, so
  drag may ship a step later without blocking anything.
- **The line ceiling.** Rules, scoring, search, bot, analysis, codec and copy for failures are the kit's; if a
  pure helper here turns out to be generic (unseen counts, for example), offer it to the kit by request instead
  of growing this module.
- **Search cost.** The otter's move, the par run and the recap all call the kit's search. All three are sliced or
  delayed (4.9, 4.10, 4.13); none may run inside a render or a pointer handler. If a phone still stutters, the
  kit's node budget is the lever, not a time-based cut.
- **Par piggyback.** The par is only stored when a move carries it; the hold rule in 4.9 guarantees one exists
  before a Build game can end normally.
- **Feed race** with the Match kit's generic post (7.3): harmless either way; resolved properly by the hook.
- **Offline.** Partner moves need the server by design (compare-and-set); every such action has a stated
  message and keeps the draft. Solo and all previews do not.
- **Casual secrecy.** A curious partner can derive the other rack. Accepted by the domain; do not obfuscate.

### 11.8 Scope split

**v1 must-have:** Versus with full rules and validation through the kit; the board with taps and drag; live
score preview naming each word; blank picker; shuffle and recall; swap and pass sheets; explicit Play; unknown
words named with the vouch prompt; last move highlighted with the arrival animation; what's left; lobby with up
to three games and whose turn it is; "your turn" and "game over" notifications; resign; rematch; equal final
turns, deductions and the result card; Solo against the three visiting otters, offline-capable; rewards, bests,
deep finds and the feed items; how-to; settings; all states in 3.3.

**v1 then (same module, in this order):** Build mode with par and ratings; the recap; turn notes; cursor
typing; the turn log; the "days we both played" tally; tile and premium info chips.

**Later (not in this build):** "Low tide", a daily best-move puzzle on a stored position; partner hints in
Build (point at a cell, gift a word start); a live timed mode for the same room; a live shared draft in Build
over a channel so each can watch the other arrange; the bot, par and recap in a Web Worker; a handicap for
mismatched players (extra tile or head start); a home widget with the number of rafts waiting on me; photo-style
sharing of a finished raft into chat; alternate board layouts through `TileRules`.

---

## Changes (critic pass, after the kits were built)

No rule, shape or screen changed. Bests are per member in the kit, so the Raft's best Build lives in `records/raft`
(7.1); the Match kit facts in 11.3 replace the "read them first" note.
