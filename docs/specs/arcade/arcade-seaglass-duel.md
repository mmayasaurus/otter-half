# arcade-seaglass-duel — Tug of Tides

Kind: feature · Size: M · Priority: 2 · Folder: `src/features/arcade-seaglass-duel/` · Route: `/f/arcade-seaglass-duel`
Depends on: `arcade-kit`, `arcade-board-kit`, `arcade-seaglass-kit`
Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/services`, `@/core/match`, `@/core/nav`, `@/core/prefs`

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 5, 7, 11, 12), `docs/specs/arcade/_overview.md`,
`docs/specs/arcade/arcade-kit.md` (challenges 4.3, comfort 4.6, Kelp Tug 4.8, live link 4.10),
`docs/specs/arcade/arcade-seaglass-kit.md` (engine rules section 4, two-phone contract section 2, codec 5.3).

Originality: this is our own versus game on our own swap-match engine. The swap rule is generic; the 7×8 board,
the glass tokens, the specials, the current, and above all the colour-ownership rule (three colours score for
each partner no matter who lines them up) are ours. There are no levels, no lives, no boosters and no other
product's names or art anywhere in this module, in UI copy or in code comments.

Honest note on numbers: the engine was still stubs when this was written. The match-length and balance figures
in section 4.9 come from a throwaway prototype of the kit's written rules (3,000 bot matches per setting), not
from the real engine. They already show that the brief's three-piece head start is probably too generous.
Section 11.4 defines the gate that settles it on the real engine, with an exact tuning rule.

---

## 1. Summary and fantasy

One tide pool of sea glass, passed back and forth between two phones. At the start the tide deals three glass
colours to each of you, and from then on **every piece that leaves the board pays the partner who owns its
colour, whoever made the match**. So each swap is a small trade: what it brings to your tide against what it
washes your partner's way. You make two swaps, pass the board, and your partner opens it later to watch your
turn play back before taking their own.

It is fun for two because nothing on the board is neutral. A big cascade you set off may fill your partner's
meter; a careful modest swap may starve it. The current drifts a row as each round closes, so the board you get
back is never quite the one you left. And when one of you is away there is still something to do: a sealed
"Same Tide" score run on an identical board, or a practice match against an otter.

**The first thirty seconds.** The tide deals: six glass tokens fan out, three slide to your side and three to
your partner's, and the board puts a rim on every piece. Your first swap rings up a chain, your water rises, and
then a few pieces wash into your partner's bar too, with a line such as "That one washed 5 Jo's way." The whole
idea of the game has landed without reading a rule.

**After a month.** The deal, the board and the drifting row are new every match, so the same colours are friends
one week and trouble the next. Matches are short (about nine turns between you), the opener alternates, the
weekly rope gives a win somewhere to go, and two people who know each other start to play the person: starving
their coral, leaving a Wave where the drift will spoil it, or handing over a gift on purpose.

---

## 2. Modes and two-player model

| Mode (id) | Model | Board | Ends when | Stored in | Build tier |
|---|---|---|---|---|---|
| **Pass the Board** (`pass`) | versus, async alternating turns (platform Match kit) | one shared 7×8 board, six colours, three owned by each partner | a tide reaches 60 at the end of a turn, or 12 rounds are done | one Match kit document, one compare-and-set write per swap | must-have |
| **Same Tide** (`tide`) | versus, async same-seed duel (arcade-kit challenge), also a solo score run | each plays privately on an identical five-colour board with the same refill stream | 20 swaps made | arcade-kit run and challenge data, plus one small move-log document per player per challenge | must-have |
| **Practice** (`practice`) | versus the otter bot (Match kit AI seat) | as Pass the Board | as Pass the Board | one Match kit document | must-have |
| **Race the Tide** (`race`) | versus, live, both online (`useVersusLink`) | parallel private boards from one seed | 90 seconds | arcade-kit link document and channel | next |

There is no co-op mode in v1 (see "later").

**Exactly what happens when the partner is away**

| Situation | What I can do right now |
|---|---|
| It is my turn in a passed board | Take my two swaps. They need the server, not the partner. The partner gets a "your turn" inbox item |
| It is their turn | Watch nothing, wait for nothing: the turn strip offers "Dip a Same Tide" and "Practice with the otter". No nudge button of our own, no "waiting" escalation |
| No match is running | Start one. If it is the partner's turn to open, the match is created and waits for them; I begin with the head start |
| Any time | Play a Same Tide free run (works offline), turn it into a sealed challenge, answer an open challenge, play a practice match |
| Partner has not joined the Raft yet | Same Tide free runs and Practice work. Pass the Board shows the platform `PartnerGate`; the challenge button is disabled by the kit with its own reason |
| I am offline | Same Tide free runs work fully (results sync later). Passed boards and practice matches show the board read-only with "Swaps need a connection. A Same Tide dip works offline." |

**What each partner sees in Pass the Board** (A is the mover, B the other partner):

| Moment | Phone A | Phone B |
|---|---|---|
| A starts a match and A opens | Start sheet, then the board with the colour deal card; strip "Your turn · 2 swaps" | Inbox item "Your turn in Tug of Tides" arrives only after A's second swap. The lobby card shows the match |
| A makes swap 1 | The swap animates at once (optimistic); board input locks until the write is confirmed; meters count up when the cascade settles; strip "1 swap left" | If B has this match open: the same cascade animates within about a second and B's meters count up the same amounts. Otherwise nothing |
| A makes swap 2 | Animates; if the round just closed the current drifts; strip "Jo's turn. We'll let you know."; solo suggestions appear | "Your turn in Tug of Tides" (Match kit notification); lobby card badge "Your turn" |
| B opens the match later | — | The board appears as it was before A's turn, A's two swaps replay with their gains, then "Your turn · 2 swaps" and input unlocks |
| A tide reaches 60 at the end of a turn, or round 12 closes | Result card under the board, Kelp rope knot, same Shells line, Rematch | The same, after the final turn's replay; the Match kit also sends "… ended" to the inbox |

Both phones always converge on the same board: the mover's phone writes the board, and the watcher's phone
re-derives the animation from the stored swap and checks it reached the same serialised board (section 4.7).

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby (`ArcadeLobby`). Also hosts Same Tide runs, results, launch notices and the reveal, driven by `useArcadeLaunch` exactly like the kit's example root |
| `/pass` | All matches: the Match kit lobby (your turn first, history, new match against partner or otter) |
| `/pass/m/:matchId` | A passed board or a practice match |
| `/race` | Race the Tide (next tier; route exists only when `KIT_CAPS.versusLink` is true) |

Deep links: `?challenge=<id>` and `?daily=<raftDay>` are handled by `useArcadeLaunch` and `LaunchNotice`
(this game has no daily variant, so a daily link always lands on the kit's "other game" or "past" card).
`?match=<id>` replaces the route with `/pass/m/<id>`. `?mode=pass|tide|practice|race` behaves as a tap on that
mode card.

### 3.1 Lobby (`/`)

Purpose: pick a way to play; see what is waiting.

`<ArcadeLobby gameId="arcade-seaglass-duel" howTo={HOW_TO} describeComfort={describeComfort} modes={…} extras={…} />`.
The kit renders open challenges, bests for `same-tide`, the rivalry line, the comfort row and how-to.

Mode cards, top to bottom:

| Card | `model` | Blurb | Badge and state | On select |
|---|---|---|---|---|
| Pass the Board | `async-turns` | "Three colours each, one board. Two swaps, then pass it on." | "Your turn" when any active partner match has `myTurn`. With an active match the blurb becomes its summary: "Round 5 of 12 · you 31, Jo 28" | Active partner match exists: open it (my-turn match first, else the newest). None: open the start sheet (3.2) |
| Same Tide | `async-duel`, `variantId: 'same-tide'` | "Same starting tide, 20 swaps each, scores sealed until you have both dipped." | — | Start a free run with `newSeed()` |
| Practice with the otter | `solo`, `needsPartner: false` | "A full match against a practice otter. It follows your comfort level." | "Your turn" is never shown here (the otter moves at once) | Active practice match exists: open it. None: create one (3.2, bot row) |
| Race the Tide (next) | `live-versus`, `needsPartnerOnline: true` | "Both here? Ninety seconds, same starting tide, side by side." | Hidden unless `KIT_CAPS.versusLink` | `nav.go('/race')` |

`extras`: a `ChallengeButton` ("Send Jo a fresh tide", `variantId="same-tide"`, `rulesVersion={RULES_VERSION}`,
`onPlayNow` starts the challenge run) and a `ListRow` "All matches" that goes to `/pass`.

States: the kit shows skeletons while collections load from cache (milliseconds). Not paired: Pass the Board
shows `PartnerGate` through `needsPartner`. Offline: cards stay enabled; Pass and Practice explain themselves on
their own screens.

### 3.2 Start sheet (Pass the Board and Practice)

A UI kit `Sheet` opened from the Pass the Board card when no partner match is active.

- Title: "A fresh tide".
- Opener line, decided by `nextOpener` (4.2): "You open this one. Jo begins 3 pieces up." or "Jo opens this
  one. You begin 3 pieces up."
  The number is `HEAD_START`; if tuning (11.4) sets it to 0, the second sentence is left out here and in the
  how-to.
- Three rule chips: "3 colours each (dealt at the start)", "2 swaps a turn", "First tide to 60".
- Primary button "Deal the colours": `create({ vs: 'partner', first })` through the Match kit, then
  `nav.go('/pass/m/<id>')`. While the create call is pending the button shows `loading`.
- Errors: the Match kit's own messages in a `toast` (offline: "You are offline. …"; not paired never happens
  here because of the gate). The sheet stays open.

Practice needs no sheet: `create({ vs: 'ai', aiLevel: byComfort(comfort, { calm: 'easy', rolling: 'medium',
choppy: 'hard' }), first: 'me' })`, then navigate. The human opens a fresh practice match and the otter gets the
head start. The Match kit's Rematch swaps seats and keeps the otter's level, so in a practice rematch the otter
opens and the human gets the head start. To play at a changed comfort level, start a fresh one from the lobby.

### 3.3 Match screen (`/pass/m/:matchId`)

Purpose: play, watch and finish one passed board. It renders inside the Match kit's match frame (`MatchShell`:
both otters, whose turn, resign, rematch), **not** inside `ArcadeShell`. This is the one deliberate exception to
overview rule 1, shared with the other Match kit games of the arcade.

Layout at 390×844, top to bottom, inside the kit frame:

1. **Tide meters** (`TideMeters`, 72 px): two rows, mine first.
   Each row: `Avatar` (32 px) · name · three `SeaTokenIcon`s for that partner's colours inside the same rim
   style the board uses (mine: solid ring with a notch; theirs: dashed ring) · a water-fill bar from 0 to 60
   with tick marks at 20 and 40 · the count in `font-display` ("31"). When a tide is within 10 of the target
   the count is followed by "9 to go". The head start is drawn as a paler first segment with a tiny "+3" tag
   until that tide passes 3 + 10.
2. **Turn strip** (`TurnStrip`, 40 px): left "Round 5 of 12" ("Last round" in round 12); centre the status
   line (table below); right the kit's `CurrentMarker` ("drifts in 2").
3. **Board**: `SwapBoard` at full screen width (the frame content is unpadded here), `tintFor` set from the
   deal, `tintColors={{ mine: me.color, theirs: opponentColor }}`.
4. **Footer** (thumb zone, 56 px): contextual buttons (table below).

| State | Status line | Board | Footer |
|---|---|---|---|
| Loading (match not in cache yet) | — | `Skeleton` board block | — |
| Match missing | `EmptyState` "This board has drifted out of sight." | — | "Back to Tug of Tides" |
| First visit to this match on this device | **Deal card** overlay: "The tide has dealt." · "Yours: teal, coral, moss" (icons with glyphs and solid rims) · "Jo's: amber, violet, pearl" (dashed rims) · "Every piece pays its owner, whoever lines it up." · button "Got it" | visible behind, dimmed | — |
| Replaying the other side's turn | "Jo's turn · swap 1 of 2" | `disabled`; animates the stored swaps; a tap anywhere skips to the end | "Skip" |
| My turn, 2 swaps | "Your turn · 2 swaps" | enabled | "Replay Jo's turn" (hidden on the very first turn and when the setting is off) |
| My turn, 1 swap | "1 swap left" | enabled | — |
| My swap is being written | unchanged; after 400 ms "Sending…" | `disabled` | — |
| Their turn, they are on this screen (presence) | "Jo is here, choosing…" | `disabled`; their swaps animate as they land | — |
| Their turn, away | "Jo's turn. We'll let you know." | `disabled` | "Dip a Same Tide" · "Practice" (hidden inside a practice match) |
| Otter's turn (practice) | "The otter is thinking…" | `disabled`; the otter's swaps animate as they land | — |
| Offline, my turn | "Swaps need a connection. A Same Tide dip works offline." | `disabled` | "Dip a Same Tide" |
| Finished | Result line (4.5) | `disabled`, final board | **Result card** (below) |
| Version too new for this build | Card "This board was started on a newer tide. Refresh to keep playing." | hidden | "Refresh" (`location.reload()`) |
| Version older than this build | Card "The tide tables changed under this board, so it can't go on. Start a fresh one whenever you like." | hidden | "A fresh tide" (opens 3.2) |
| I am not a player (watching the partner's practice match) | "Watching from the shore." | `disabled`; seat 0 drawn as "mine" | — |

Interactions on my turn:

- A committed gesture arrives through `onMove(move)`. If `isLegalMove(shown, move)` is false: run the kit's
  `applyMove` locally to get its `invalid` step (the wiggle), write nothing, spend nothing.
- Otherwise: apply the swap locally at once (the cascade starts within one frame), lock the board, and call
  the Match kit's `play(move)`. On success the lock lifts when both the write and the animation are done.
  On failure (`conflict`, `offline`, `error`): `toast` the kit's message, drop the optimistic result and show
  the document's board again without animation.
- Meters trail the animation: they count up when `onStepsDone` fires for that swap, with `floatText('+5')` on
  each row that gained. They never jump ahead of a replay (4.7).
- On a first visit that also has an unseen turn, the deal card comes first and the replay starts after "Got it".

**Result card** (replaces the footer and slides up over the lower third of the board once the last animation
ends): the result line; a three-cell stat row ("Rounds 9", "Washed your way 14", "Best swap 9"); the compact
`KelpRope` with the knot animating toward the winner (partner matches only); "Same Shells for you both."; and
the buttons "Rematch" (the Match kit's rematch, which swaps the opener) and "Back". In a practice match the
rope and the Shells line are replaced by "Practice tides don't move the rope."

### 3.4 All matches (`/pass`)

The Match kit's `MatchLobby` for the game `arcade-seaglass-duel.pass`, unchanged: active matches (your turn
first), "New game" versus partner (routed through our start sheet so the opener rule holds) or versus the otter,
and history rows ("Round 9 · 61 to 54"). Empty state from the kit: invite to start one.

### 3.5 Same Tide run (at `/`, inside `ArcadeShell`)

Purpose: 20 swaps on a seeded five-colour board for the highest score.

- `<ArcadeShell gameId context={run.context} hud={<Hud score={state.score} moves={state.movesLeft}
  best={bests.mine?.score} />} howTo={TIDE_HOWTO} settings={<SgSettingsRows />} …>`.
- Under the HUD: the kit's `MovesPill` ("12 swaps") and `CurrentMarker`.
- Board: `<SwapBoard {...game.boardProps} hintAfterMs={hintDelay} />` from
  `useSwapGame(freePlayLevel(seed, 20), seed)`. No tint rims: there is no ownership in this mode.
- In a challenge run the shell shows the kit's `ChallengeBanner` ("Sealed dip" or "Chasing 3,120 · 2 dips
  left").
- The run ends when `state.status === 'won'` (a score run ends as `won` at zero swaps) **and** the last
  animation has finished (`onStepsDone`). The results screen is shown in that frame.
- Pause: the shell pauses on backgrounding; there is no clock in this mode, so a pause changes nothing but
  `durationMs` (active time only).
- Leaving mid-run: the shell's own confirm copy. Nothing is submitted, no attempt is spent.

### 3.6 Same Tide results

`<ResultsScreen result outcome onRetry onExit extra={<SplashPanel … />} />`.

- `extra` is the **splash panel**: "Your biggest splash: swap 14 · chain ×4 · 23 pieces · 680 points" and a
  "Watch it" button that opens `CascadeReplay` (3.7) for my own run only.
- A free run shows the kit's `ChallengeButton` ("Send this tide to Jo"), which passes the run as `first`.
- A sealed run that leaves the challenge open shows the kit's sealed line and never the partner's score. If my
  dip was the second one, the kit shows its reveal inline on this screen (`outcome.challenge.status` is
  `'revealed'`); `extra` then renders the two-sided cascade replays of 3.7 in place of the splash panel.
- "Dip again" starts a new free run with a new seed without navigation.

### 3.7 Same Tide reveal (launch state `closed`)

Purpose: open a settled challenge together.

When `launch.kind === 'challenge'` and `launch.state === 'closed'` this module renders its own screen instead
of the bare `LaunchNotice`: a `Screen` titled "Same Tide" containing `<ChallengeReveal view onDone />` and,
once `onDone` has fired and the status is `revealed`, the **cascade replays**:

- One board at 300 px wide (`SwapBoard`, `disabled`, no hint), a `SegmentedControl` "Yours | Jo's", a caption
  ("Jo's biggest splash: swap 9 · chain ×3 · 17 pieces · 410 points") and "Watch again".
- On first show it auto-plays mine, waits 800 ms, switches the control and plays theirs. With reduced motion
  it does not auto-play: it shows the settled board after each splash and the captions.
- Missing or unverifiable log (4.8): that side's caption reads "Jo's splash is still drifting in." and fills
  in when the document arrives. A drifted challenge shows only the kit's drift notice, no replays.
- Footer: "Dip a fresh tide" (free run) and "Back".

Every other non-playable launch state uses `<LaunchNotice launch onBack={launch.clear} onFreeRun={…} />`.

### 3.8 Race the Tide (`/race`, next tier)

`LiveLobby` (ready check, synced 3-2-1) → `ArcadeShell` with `link`, `wakeLock`, a `Hud` with `timerMs`
counting down from 90 000 and my score, the board, and a `PartnerPane` showing the partner's otter, their score
counting up, their swap count and a "×3" pop when they chain. After the round: the kit's series result with
"Race again" (`link.rematch()`) and "Back". Away handling is the kit's `HoldingYourSpot`. Rules in 4.10.

---

## 4. Rules and mechanics

### 4.1 Constants (`rules/constants.ts`)

```ts
import { SG_RULES_VERSION } from '@/kits/arcade-seaglass-kit';

export const GAME_ID = 'arcade-seaglass-duel';
export const PASS_GAME_ID = 'arcade-seaglass-duel.pass';   // Match kit game id; matches live at /pass/m/:id
export const DUEL_RULES = 1;                                // bump when anything in section 4 changes results
export const RULES_VERSION = SG_RULES_VERSION * 100 + DUEL_RULES;   // an engine bump is a bump here too

export const TARGET = 60;            // pieces
export const HEAD_START = 3;         // pieces, to the partner who plays second; starting value, settled by 11.4
export const SWAPS_PER_TURN = 2;
export const MAX_ROUNDS = 12;        // 24 turns, 48 swaps
export const DUEL_GLASSES = 6;
export const CURRENT_EVERY = 4;      // the current drifts as each round closes
export const DUEL_LEVEL_MOVES = 60;  // the engine's move budget; never reached (48 swaps at most)

export const TIDE_MOVES = 20;        // Same Tide
export const RACE_MS = 90_000;       // Race the Tide
export const RACE_MOVES = 60;

export const BOT_SKILL = { easy: 0.35, medium: 0.6, hard: 0.9 } as const;
export const OWN_WEIGHT = 2;         // bot and hint: value of clearing my own colour
export const THEIR_WEIGHT = -1;      // bot and hint: cost of clearing the other side's colour
export const HINT_MS = { calm: 5000, rolling: 7000, choppy: null } as const;
```

### 4.2 Setting up a passed board

**The board.** A custom level from `duelLevel(seed)`; `createState(duelLevel(seed), seed)` gives the settled
starting board.

```ts
export function duelLevel(seed: number): LevelDef {
  return { id: 'd-' + seed.toString(36), index: 0, glasses: 6, mask: '', moves: 60, objectives: [],
           specials: 3, stars: [0, 0, 0], band: 'rolling',
           current: { row: 2 + (seed % 4), dir: seed & 4 ? 1 : -1, every: 4 } };
}
```

Six colours, no holes, no blockers, all three specials, the current on one of rows 2 to 5. It must pass the
kit's `validateLevel` (unit test).

**Seats.** Seat 0 always opens. Seat 1 starts with `HEAD_START` pieces on their meter.

**The opener** of a fresh match against the partner is chosen by the pure function

```ts
/** Who opens the next fresh match. `last` is the newest partner match in useMatches().active or .finished,
 *  by data.startedAt. Called-off matches are not in either list, so they do not affect the order. */
export function nextOpener(last: { players: [string, string] } | undefined, me: string): 'me' | 'partner';
```

- no earlier partner match → `'me'` (the creator is here now, so they open and the partner gets the head start);
- otherwise the member who was seat 1 last time opens: `last.players[0] === me ? 'partner' : 'me'`.

The result is passed as the Match kit's `first` option. The kit's own Rematch already swaps seats, so a rematch
chain alternates by itself. A fresh practice match seats the human at 0; a practice rematch swaps the seats like
any other. Nothing may assume that the otter is seat 1: use `mySeat` and the Match kit's `opponent`.

**The deal** (inside the Match kit's `setup`, using only its `rng`):

```ts
const seed = rng.int(0, 0xffffffff);
const order = rng.shuffle([0, 1, 2, 3, 4, 5]);
const colours: [number[], number[]] = [order.slice(0, 3).sort(), order.slice(3).sort()];
```

Every glass index belongs to exactly one seat. The deal never changes during a match.

### 4.3 A swap

One swap is one Match kit move (`{ a, b }`, the kit's `Move`, gesture order kept because a special-pair combo
is centred on `b`). The kit's reducer for this game is `reduceSwap(state, move, seat)`:

1. Throw `IllegalMove("This board is already settled.")` if `state.over`; `IllegalMove("Hold on, it's not
   your turn yet.")` if `seat !== state.turnSeat`.
2. `sg = deserializeState(state.packed)`. An `SgCodecError` becomes `IllegalMove("This board needs a
   different tide. Refresh and try again.")`.
3. If `!isLegalMove(sg, move)`: `IllegalMove("Those two don't line anything up.")`. (The UI never sends such a
   move; this guards the reducer.)
4. `r = applyMove(sg, move)`. This resolves everything: cascades, special activations, the current's drift
   and its free cascade when due, and a reshuffle if no swap is left.
5. **Ownership scoring.** `gain[s] = Σ r.tally.byGlass[g] for g in state.colours[s]`, for both seats.
   `meters[s] += gain[s]`.
6. Bookkeeping: `gifted[seat] += gain[other]`; `bestSwap[seat] = max(bestSwap[seat], gain[seat])`; the recap
   (4.6) starts or grows; `packed = serializeState(r.state)`.
7. `swapsLeft -= 1`. If it reached 0 the turn ends (4.4).

What counts, precisely:

- A piece counts when its **tile is removed**, by any means: a match, a Wave, a Whirlpool, a Moonstone, a
  cascade, the current's free cascade. `byGlass` is the engine's count of exactly that.
- A Wave or Whirlpool piece counts as one piece of its own colour when it is removed. Creating a special
  counts nothing extra (the piece under the pivot was removed and counted).
- A Moonstone is colourless: removing it pays nobody. Swapping it with a piece gathers every piece of that
  piece's colour, all of which pay that colour's owner.
- Specials sweep mixed colours, so they pay both sides in whatever proportion they hit.
- The engine's point score and chain multipliers are **not** used in this mode. A piece is a piece.
- The mover is irrelevant to scoring. A swap may pay only the other side; that is legal and sometimes forced.
- The drift's free cascade is part of the swap that triggered it and is scored the same way.
- A reshuffle moves pieces without removing any: nobody gains.

### 4.4 Turns, rounds, the end

- A turn is exactly `SWAPS_PER_TURN` swaps by one seat. Both swaps are always played, even if a tide passes 60
  on the first.
- `turnsDone` counts finished turns. `round = floor(turnsDone / 2) + 1` while playing (1 to 12).
- With `CURRENT_EVERY = 4` and four swaps per round, **the current drifts as each round closes**, right after
  seat 1's second swap. Seat 1 can set the drift up; seat 0 always opens on freshly drifted water.
- **End check, only when a turn ends:** if `max(meters) >= TARGET` or `turnsDone >= MAX_ROUNDS * 2`, the match
  is over:
  - `winner = meters[0] > meters[1] ? 0 : meters[1] > meters[0] ? 1 : 'draw'`;
  - `reason = max(meters) >= TARGET ? 'target' : 'rounds'`.
  Otherwise the turn passes: `turnSeat = other`, `swapsLeft = 2`.
- Consequences, all intended: a mover whose first swap pushed the other tide past 60 still has a second swap
  to overtake; both tides can be at 60 or more, then the higher wins; equal tides are a tie at any point
  ("ties allowed"); seat 0 may reach 60 before seat 1 has had the matching turn, which the head start is
  meant to offset (4.9 measures whether it needs to).
- No clocks. A match with no move for 21 days is put away by the Match kit as abandoned: no result, no rope.
- Resigning is the Match kit's "resign". A resigned match records the kit's own stats but **does not move the
  Kelp rope** (4.5).

### 4.5 Results and the rope

| Outcome | Result line (name = display name of the winner) |
|---|---|
| Target reached | "Mara takes the knot, 61 to 54." |
| Round cap, higher tide | "Twelve rounds done. Mara's tide is higher, 52 to 47." |
| Tie | "Dead heat at 58. The rope stays put." |
| Resigned | "Jo let this one drift. No knot this time." |
| Practice, I am ahead / behind / level | "Your tide wins, 60 to 41." / "The otter's tide wins, 62 to 55. Good practice." / "Level with the otter at 57." |

On every phone that sees a **finished partner match whose `result.reason` is not `'resign'`**, call once
(idempotent on the key):

```ts
recordOutcome({ gameId: GAME_ID, kind: 'versus',
  winner: result.winner === 'draw' ? 'tie' : match.players[result.winner], key: 'pass:' + matchId });
```

It is called (a) by the match screen when it shows a finished match, and (b) by a lobby-level sweep over
finished partner matches from `useMatches()` that this device has not handled yet (device-local set of the
last 30 handled ids), so the rope moves even if only one partner ever opens the finished board.

**Both callers skip a match whose `finishedAt` is more than 14 days old.** arcade-kit prunes its outcome ledger
after 30 days. Without this limit, a new device, or simply reopening an old board, would find no record of the
key and move the rope and the rivalry a second time. A match that nobody's phone saw within 14 days does not
move the rope.

### 4.6 The turn record ("recap")

The match state keeps the **current or most recent turn** so the other partner can watch it:

```ts
interface Recap {
  seat: 0 | 1;
  turn: number;                         // 1-based turn number (turnsDone + 1 when it began)
  before: string;                       // serialised board before the turn's first swap
  moves: Array<{ a: number; b: number }>;        // 1 or 2 swaps
  gains: Array<[number, number]>;       // per swap: pieces gained by seat 0, seat 1
}
```

A new recap replaces the old one on the first swap of each turn; the second swap appends to it.

**Deviation from the architect's wording, on purpose:** the record stores the swaps and the board before them,
not the engine's raw step list. A step list for a long cascade is several kilobytes, while board plus swap
determines it exactly (the kit's determinism rule), so the watcher re-derives identical steps with `applyMove`.
The required unit test is therefore "replaying a stored turn record reaches the stored board" (11.3).

`replayRecap(recap)` (pure): deserialise `before`, apply each move with `applyMove`, return for each swap
`{ state, steps, gain }` plus the final serialised board. It throws if a move is invalid.

### 4.7 Showing the board on each phone (`planCatchUp`)

The screen keeps a **shown** board (what `SwapBoard` displays) and reconciles it with the match document. The
decision is a pure function, run whenever the document changes or an animation finishes, never while one is
playing and never while my own write is pending:

```ts
type CatchUp =
  | { kind: 'none' }
  | { kind: 'adopt'; packed: string }                                        // show it, no animation
  | { kind: 'play'; from: string; moves: Move[]; gains: Array<[number, number]>; seat: 0 | 1 };

export function planCatchUp(shown: string | null, s: DuelState,
  opts: { mySeat: 0 | 1 | null; replayUnseenTurn: boolean }): CatchUp;
```

1. `shown === s.packed` → `none`.
2. `s.recap` is null → `adopt` (a fresh match).
3. Build the chain `c0 = recap.before`, `c1`, `c2` by replaying the recap. If `shown === c_i` for some
   `i < recap.moves.length` → `play` from `c_i` with the remaining moves. This covers watching live (one swap
   arrives at a time) and the otter's two swaps arriving together.
4. `shown === null` (first paint) and `opts.replayUnseenTurn` → `play` from `recap.before` with all moves.
5. Otherwise → `adopt`.

After a `play` finishes, the phone checks `serializeState(shownState) === s.packed`. On a mismatch (a missed
update, a different build) it adopts `s.packed` silently and logs one `console.warn`.

`replayUnseenTurn` is true when: the recap belongs to the other seat, it is complete (two swaps), the member
setting "Replay partner's turn" is on, and this device has not yet finished a replay of `recap.turn` for this
match. That last fact is a device-local preference (`arcade-seaglass-duel.seen`: match id → turn number, the 12
most recent matches). On a second device the replay simply plays once more.

Pacing of a replay: status line "Jo's turn · swap 1 of 2"; 500 ms hold; swap 1 animates; meters count up;
450 ms; swap 2; meters; 450 ms; then the turn strip changes and input unlocks. A tap on the board or "Skip"
fast-forwards to the final board and meters. "Replay Jo's turn" runs it again from `recap.before` (only while I
have not swapped this turn).

When the document arrives finished, the same replay runs first and the result card appears after it.

**Meters during a `play`.** The stored `meters` are the values *after* the last recorded swap. When a plan starts,
the shown meters are set to `s.meters` minus the sum of the plan's `gains`, and each swap's gain is added as its
animation ends. A skip or an `adopt` shows `s.meters` directly.

**The finish plays once.** The overflow, sound and `celebrate` of section 8 run only when the finishing swap was
animated on this screen (my own swap, a live swap or a replay). Reopening a finished board shows the still final
board and the result card.

### 4.8 Same Tide

- **Board:** `freePlayLevel(seed, TIDE_MOVES)` and `createState(level, seed)`: five colours, all specials, the
  current every 4 swaps. Both players of a challenge get the same starting board and draw from the same refill
  stream; once their swaps differ, so do their boards. Copy says "same starting tide", never "same pieces".
- **Score:** the engine's `state.score` after the 20th swap has resolved (points, higher is better, catalog
  variant `same-tide`). Chain multipliers, special bonuses and the drift's free cascades all count as the kit
  defines them.
- **Submit:** `submitRun({ gameId, variantId: 'same-tide', seed, rulesVersion: RULES_VERSION, score,
  durationMs, comfort, context, runId, detail: { chain: totals.bestChain, pieces: totals.tiles,
  splash: best.tally.points } })`, with the results screen shown in the same frame.
- **Comfort** changes only the idle hint (4.11). The board, the stream and the scoring are identical for both.
- **Challenges** use the kit unchanged: blind by default (one sealed dip each), chase if the sender picks it
  (three dips for the chaser). A version mismatch, expiry and attempts are all the kit's rules.
- **Move log.** The reveal replays each side's biggest splash, so both players' swaps have to be stored.

  ```ts
  // arcade-seaglass-duel.tides / <challengeId>.<memberId>      plain db.set, one writer: that member
  interface TideLogDoc { v: 1; challengeId: string; seed: number; rules: number; score: number; moves: string; }
  ```

  It cannot simply be written when a run counts as `'challenge'`: a free run that is sent as a challenge from the
  results screen was submitted as `'free'`, and the kit creates the challenge afterwards without telling the
  feature. So logging takes two steps:
  1. When **any** Same Tide run ends, save `{ seed, rules, score, moves }` in the device-local list
     `arcade-seaglass-duel.runs` (newest first, 12 entries).
  2. `App.tsx` keeps one effect over the `tides` collection and these views: `useOpenChallenges({ gameId })`, the
     launch's challenge and the last `outcome.challenge`. The last two matter because the kit drops a revealed
     challenge from the open list as soon as I have seen it, which can happen on the results screen. The pure
     function `logsToPublish(views, localRuns, tides, myId)` returns the documents to write: for each view with a
     `mine` entry, the local run with the same seed, rules version and score, unless my stored document already
     has that score. This covers a sealed dip, a free run sent afterwards, and a chaser's better second dip.
  A run played on another of my devices, or pushed off the list, has no log; that side shows the "still drifting
  in" caption and nothing else changes.
  The log is hidden by the honour system the platform prescribes: no screen reads the partner's log until the
  challenge is `revealed`.
- **Move codec** (`encodeMoves` / `decodeMoves`): each swap is `code = a * 4 + dir`, where `dir` is 0 right
  (`b = a + 1`), 1 down (`b = a + 7`), 2 left (`b = a − 1`), 3 up (`b = a − 7`); two lowercase base-36
  characters, zero-padded. 20 swaps are 40 characters. `decodeMoves` throws on an odd length, a code above
  223, or a direction that leaves the board (for example right from column 6).
- **Biggest splash** (`bestCascade(seed, moves)`, pure): replay the log on `freePlayLevel(seed, 20)`; the best
  swap is the one with the highest `tally.points`; ties go to the higher `tally.chains`, then the earlier swap.
  Returns `{ index, before, after, steps, tally, finalScore }`, or `null` if any swap is invalid. The reveal
  uses a log only when `rules === RULES_VERSION`, `seed` equals the challenge seed and `finalScore` equals the
  stored score; otherwise that side shows the "still drifting in" caption.

### 4.9 Balance notes (prototype figures; the gate in 11.4 decides)

A throwaway prototype of the kit's written rules (six colours, all specials, the drift, the bot's evaluation with
the ownership weights) played 3,000 bot matches per row. Special pairs used the kit's "until combos are built"
rule, and the refill stream was not the kit's exact one, so treat these as close, not final.

| Both bots | Target | Head start | Seat 0 wins (of decided) | Ties | Rounds: 10% / median / 90% | Reached round 12 |
|---|---|---|---|---|---|---|
| skill 0.6 | 60 | 0 | 49.7% | 2.1% | 3 / 5 / 6 | 0% |
| skill 0.6 | 60 | 2 | 43.3% | 1.6% | 3 / 4 / 6 | 0% |
| skill 0.6 | 60 | **3 (brief)** | **40.2%** | 1.8% | 3 / 4 / 6 | 0% |
| skill 1 | 60 | 0 | 50.0% | 2.0% | 3 / 4 / 5 | 0% |
| skill 1 | 60 | 3 | 40.5% | 1.9% | 3 / 4 / 5 | 0% |
| skill 0.6 | 100 | 3 | 41.3% | 1.8% | 6 / 7 / 9 | 0% |

What this says:

- A swap clears about 6.8 pieces, cascades and drift included, and the mover's side keeps about 62% of them.
  Each tide rises by roughly 13 a round.
- **Opening appears to be worth nothing**, so any head start tilts the match toward the second player; three
  pieces costs the opener about ten points of win rate. The brief asks for three, so three stays the starting
  value, and 11.4 says exactly when to lower it. Alternating openers keeps a pair of matches even either way.
- A match lasts four or five rounds, eight to ten turns: a few days of passing the board at one or two turns
  each a day. That suits async play, so the target stays at 60.
- The 12-round cap is a safety net that ordinary matches never reach. It still has to work and be tested.
- Skill matters gently: a 0.9 bot opening against a 0.35 bot with the head start won 49.8%, against 40% to 41%
  for equal bots in the same seats.

### 4.10 Race the Tide (next tier)

- `link = useVersusLink<never, RaceView>({ gameId: GAME_ID, variantId: 'same-tide', bestOf: 1,
  rulesVersion: RULES_VERSION })`; `interface RaceView { s: number; n: number; c: number }` (score, swaps made,
  highest chain of the last swap).
- Each phone runs its own board: `freePlayLevel(link.seed, RACE_MOVES)` with `createState(level, link.seed)`.
  No events are exchanged. `publishView` is called after every swap.
- The round is 90 000 ms of **active** time starting at `link.startAt`. The clock stops while the kit holds the
  round (partner away) and restarts on the kit's new `startAt` with what was left on this phone's own clock.
  The two clocks can drift apart by the few seconds the kit needs to notice an absence; accepted for a casual
  race and stated in the README.
- A swap committed before the clock reaches zero counts in full, cascade included. At zero the board locks;
  when the last animation ends the phone calls `link.finishRound({ score: state.score, survived: true })`.
  Using all 60 swaps early ends that phone's round at once with its score.
- The kit resolves the round by score (equal is a tie), records the outcome on the rope, pays `versus.played`
  and records stats. The feature calls none of those itself, and a race is **not** submitted as a `same-tide`
  run (different rules, so it must not touch the 20-swap bests).
- No hints in a race, whatever the comfort level.

### 4.11 Comfort levels

`describeComfort(level)` returns the lines for `ComfortPicker`:

| Level | Idle hint (Pass the Board, Practice, Same Tide) | Practice otter | Lines shown |
|---|---|---|---|
| calm | after 5 s | skill 0.35 (`'easy'`) | "A hint ripples after 5 quiet seconds" · "The practice otter plays loosely" · "Scoring is the same for everyone" |
| rolling (default) | after 7 s | skill 0.6 (`'medium'`) | "A hint ripples after 7 quiet seconds" · "The practice otter plays a steady game" · "Scoring is the same for everyone" |
| choppy | none | skill 0.9 (`'hard'`) | "No hints" · "The practice otter plays sharp" · "Scoring is the same for everyone" |

- In Pass the Board each partner's level sets **only their own hint timing**. Meters, target, head start and
  the board never depend on comfort. A running practice match keeps the level it was created with.
- The kit switch "Show hints" (`useSgPrefs().hints`) off means no hint anywhere.
- **Ownership-aware hint and bot.** Both use the kit's `botMove` with colour weights:

  ```ts
  export function weightsFor(colours: [number[], number[]], seat: 0 | 1): number[];   // length 6: own 2, theirs −1
  export function duelHint(sg: SgState, colours, seat): Move | null;
  // = botMove(sg, sgRng(sg.movesMade), 1, { glassWeight: weightsFor(colours, seat) }); null when not playing
  // Match kit ai(state, seat, level, rng) = botMove(deserializeState(state.packed), rng, BOT_SKILL[level],
  //                                                 { glassWeight: weightsFor(state.colours, seat) })
  ```

  In Pass the Board and Practice the board's built-in hint is switched off (`hintAfterMs={null}`), because it
  ignores ownership and would happily suggest feeding the other side. The module runs its own idle timer
  (reset by any touch, any animation and any turn change; my turn only) and shows `duelHint` (see 11.5 for how
  it is drawn). Same Tide uses the board's built-in hint with `hintAfterMs={HINT_MS[comfort]}`.
- The bot never reads the refill stream and never looks past one pass, exactly like the kit's hint.

### 4.12 Edge cases

| Case | Behaviour |
|---|---|
| Same member, two devices, both swap | The second write fails with the kit's `conflict`; that device drops its optimistic result and adopts the document |
| App closed after my first swap | The swap is already stored. On return: the board after it, "1 swap left" |
| I open while the partner has made one swap | Adopt the current board (no replay of a half turn); their second swap animates live if I stay |
| Offline mid-turn | The swap is refused (`offline`), the optimistic cascade is dropped, the board returns to the stored one. The player has seen that cascade; honour system, accepted |
| No swap left on the board | The engine reshuffles inside `applyMove`; the kit's banner explains; nobody gains |
| A swap gains nothing for the mover | Legal. The turn strip stays neutral; no scolding copy |
| Both tides pass 60 in one turn | Higher tide wins; equal is a tie |
| Round 12 ends level | Tie; the rope's together meter gains one (the kit's rule for ties) |
| The match's `rules` differs from `RULES_VERSION` | Newer than this build: "Refresh" card. Older: "can't go on" card; the match is left to the kit's stale rule and never moves the rope. `deserializeState` throwing `rules-version` is treated as "older" |
| Partner leaves the Raft or the match document is deleted | "This board has drifted out of sight." |
| Practice rematch | Seats swap: the otter (seat 0) opens as soon as the board is shown; "mine" rims, meters and copy follow `mySeat` |
| Finished board opened weeks later | Still board and result card; no rope call after 14 days (4.5), no finish effects (4.7) |
| Practice while watching from the partner's phone | Read-only, no rope, no rewards for the watcher (the Match kit pays only players) |
| Challenge log write is still queued at reveal time | That side's replay caption says it is drifting in; it appears when the document syncs |

---

## 5. Data model

### 5.1 Collections

| Collection | Owner and writer | Document | Write style |
|---|---|---|---|
| `arcade-seaglass-duel.pass.matches` | Match kit | `MatchDoc<DuelState, Move, {}>`, one per match, about 2 KB | **compare-and-set per swap** (the kit's `play`) |
| `arcade-seaglass-duel.pass.match-marks` | Match kit | its "result recorded" markers | kit-internal |
| `arcade-seaglass-duel.tides` | this module | `TideLogDoc`, id `<challengeId>.<memberId>`, about 120 bytes | plain optimistic `db.set`; one writer per document |
| `arcade-kit.*` | arcade-kit | bests, challenges, entries, sealed pairs, links, outcomes, weeks, comfort | through kit functions only |

Private documents: none. Sealed values: the Same Tide scores, sealed by arcade-kit. The move logs rely on the
honour system (4.8).

### 5.2 The match state

```ts
export interface DuelState {
  v: 1;
  rules: number;                      // RULES_VERSION when the match was created
  seed: number;                       // uint32 board seed
  colours: [number[], number[]];      // glass indices owned by seat 0 and seat 1; three each, ascending
  packed: string;                     // serializeState after the last swap (level inlined, about 450 chars)
  meters: [number, number];           // pieces; starts [0, HEAD_START]
  turnSeat: 0 | 1;
  swapsLeft: 1 | 2;
  turnsDone: number;                  // 0..24
  recap: Recap | null;                // 4.6
  gifted: [number, number];           // pieces each seat's swaps paid to the other seat
  bestSwap: [number, number];         // most pieces a seat gained for itself with one of its own swaps
  over: null | { winner: 0 | 1 | 'draw'; reason: 'target' | 'rounds' };
}
```

Match kit binding (`rules/game.ts`):

```ts
export const passGame = defineGame<DuelState, Move, Record<string, never>>({
  id: PASS_GAME_ID, name: 'Tug of Tides', icon: '🌊',
  setup: ({ rng }) => setupDuel(rng),
  turn: (s) => (s.over ? null : s.turnSeat),
  move: (s, move, seat) => reduceSwap(s, move, seat),
  result: (s) => (s.over ? { winner: s.over.winner, reason: s.over.reason, scores: s.meters } : null),
  ai: (s, seat, level, rng) => duelBotMove(s, seat, level, rng),
  moves: (s) => legalMoves(deserializeState(s.packed)),
  summary: (s) => (s.over ? `${s.meters[0]} to ${s.meters[1]}` : `Round ${roundOf(s)} of 12`),
  historyLimit: 4,                                    // the recap carries the replay; keeps the document small
  minMoves: 4,                                        // called off without stats before one full round
  rewards: { win: 0, aiWin: { easy: 0, medium: 0, hard: 0 } },   // same Shells for both, see section 7
});
```

`MatchDoc.moveCount` is the board's sequence number and `MatchDoc.lastMove.move` its last swap, which are the
`seq` and `last` fields of the kit's recommended shared-board document.

### 5.3 Preferences and presence

- Member setting (synced across my devices): `useMySetting('arcade-seaglass-duel.replays', true)` "Replay
  partner's turn".
- Device-local (`@/core/prefs`): `arcade-seaglass-duel.seen` (match id → last replayed turn, 12 entries),
  `arcade-seaglass-duel.dealt` (match ids whose deal card was shown, 12 entries),
  `arcade-seaglass-duel.roped` (finished match ids already passed to `recordOutcome`, 30 entries),
  `arcade-seaglass-duel.runs` (my last 12 Same Tide runs with their encoded swaps, 4.8).
- Presence: on the match screen `setPresence({ totMatch: matchId })`, cleared on unmount. "Jo is here" is
  shown when `usePresence().online && state.totMatch === matchId`.

### 5.4 Channel traffic

None of our own. Race the Tide uses arcade-kit's `arcade-kit.vs.arcade-seaglass-duel` channel through
`useVersusLink` (heartbeats and the `RaceView` mini-view, about 30 bytes each).

---

## 6. Content needed

There are no levels, word lists or question banks. The content is a copy deck of about 60 strings in
`content.ts`. Tone: warm, short, sea vocabulary, credits both people, never blames a swap. Words to avoid are
listed in the overview (no "lose", "fail", "game over", "streak"). "Pieces" is the word for scored tiles in UI.

| Group | Quantity | Examples (the builder writes the rest) |
|---|---|---|
| How-to, Pass the Board (`HOW_TO`) | 6 steps, then the kit's `SG_HOWTO` steps for swapping, Wave, Whirlpool, Moonstone and the current | 1. "Three colours are yours" / "The tide deals three glass colours to each of you. Yours wear a solid rim, your partner's a dashed one." 2. "Every piece pays its owner" / "Whoever lines them up, cleared glass fills its owner's tide. Clear their coral and their tide rises." 3. "Two swaps, then pass" / "Make two swaps and the board is theirs. They'll watch your turn play back before taking their own." 4. "Waves pay everyone" / "A Wave or a Whirlpool sweeps up every colour in its path, and each piece still goes to its owner." 5. "The current turns with the round" / "After both of you have played, the marked row drifts one step. Plan for the water you'll get back." 6. "First tide to 60" / "Reach 60 pieces by the end of a turn and the knot is yours. After 12 rounds the higher tide takes it; level tides share it. Whoever plays second starts 3 pieces up." |
| How-to, Same Tide (`TIDE_HOWTO`) | 3 steps | "Same starting tide" / "You both begin on the identical board. After your first swaps your pools go their own ways." · "20 swaps" / "Chains multiply your score. Plan around the drifting row." · "Sealed until you've both dipped" / "Neither score shows until both are in. Then you open them together." |
| Turn strip | 10 | "Your turn · 2 swaps" · "1 swap left" · "Jo's turn · swap 1 of 2" · "Jo is here, choosing…" · "Jo's turn. We'll let you know." · "The otter is thinking…" · "Last round" |
| Gift lines (toast-sized line under the strip after a swap pays the other side 4 or more; one of 5 variants, cosmetic random pick) | 5 for my swap, 5 for theirs | Mine: "That one washed 5 Jo's way." · "A generous tide: 6 for Jo." · "The sea shares. 4 to Jo." Theirs, during replay: "Jo's swap washed 5 your way." · "A gift on the tide: 6 for you." |
| Milestones | 6 | "Your tide passes 20." · "Halfway up the rocks." (40) · "9 to go." · "Jo is 5 from the top." |
| Result lines | 8 (table 4.5) plus the stat labels "Rounds", "Washed your way", "Washed their way", "Best swap" | "Mara takes the knot, 61 to 54." · "Dead heat at 58. The rope stays put." · "Same Shells for you both." · "Practice tides don't move the rope." |
| Start sheet and deal card | 8 | "A fresh tide" · "You open this one. Jo begins 3 pieces up." · "The tide has dealt." · "Every piece pays its owner, whoever lines it up." |
| Same Tide and reveal | 8 | "Your biggest splash: swap 14 · chain ×4 · 23 pieces · 680 points" · "Jo's splash is still drifting in." · "Send this tide to Jo" · "Dip a fresh tide" |
| Notices | 6 | "Swaps need a connection. A Same Tide dip works offline." · "This board was started on a newer tide. Refresh to keep playing." · "This board has drifted out of sight." |
| Comfort lines | 9 (table 4.11) | — |
| Screen-reader lines | 8 templates | "Your tide: 31 of 60 pieces. Your colours: teal, coral, moss." · "Jo swapped twice. 7 pieces for Jo, 2 for you." · "Round 5 of 12. Your turn, 2 swaps." |
| Manifest | title, tagline, description, keywords | "Tug of Tides" · "Three colours each, one board, pass it on" |

All partner names are interpolated from `usePartner()`; "the otter" stands in for the practice opponent, which
has no name of its own.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** (winner and the other partner always receive the same amount):

| Moment | Who gets what | Paid by | Key |
|---|---|---|---|
| A passed board finishes (partner match, at least 4 swaps played) | each partner 5 Shells and 5 Bond XP; no win bonus | Match kit (`rewards: { win: 0 }`) | kit's `…:match:<id>:finish:<member>` |
| A practice match finishes | the player 2 Shells; no bonus for beating the otter | Match kit (`aiWin` all 0) | kit's |
| First Same Tide run of the day | the player 3 Shells (`run.first-of-day`) | arcade-kit `submitRun` | kit's |
| Same Tide personal best | the player 3 Shells (`run.personal-best`) | arcade-kit | kit's |
| A Same Tide challenge is revealed | 5 Shells each, 6 XP, a Pearl for the couple's first reveal of the day (`challenge.both-played`) | arcade-kit | kit's |
| A race finishes (next tier) | 5 Shells each (`versus.played`) | arcade-kit link | kit's |

The module itself calls no reward function. It must **not** call `rewardMoment('versus.played')` for passed
boards: the Match kit already pays.

**Kelp Tug:** `recordOutcome` for finished, non-resigned partner matches (4.5): a knot for the winner, or one
on the together meter for a tie. Challenge reveals and races move the rope through the kit.

**Notifications** (event-driven only):

| Event | Sent by | Text |
|---|---|---|
| The turn passes to the partner | Match kit, one item per match, cleared when they move | "Your turn in Tug of Tides" · "Mara moved · Round 5 of 12" |
| A match ends | Match kit | its standard result line |
| Challenge received, challenge ready to open | arcade-kit | its standard lines |

Nothing is sent after a first swap (the turn has not passed), nothing for practice matches, no reminders.

**Activity feed:** the Match kit posts each finished partner match once; arcade-kit posts challenge reveals and
new raft bests. The module posts nothing of its own.

**Stats:** Match kit: plays, wins, ties and head-to-head for `arcade-seaglass-duel` (partner and otter kept
apart by the kit). arcade-kit: personal, partner and raft best for `same-tide`, rivalry (knots and ties from
passed boards, challenges and races). Shown in the lobby by the kit. Nothing about time spent, hint use or
attempt counts is shown to the partner.

---

## 8. Juice and delight

- **Meters are water.** Each bar fills like a rising tide with a small wave crest that bobs for 600 ms after a
  gain. Passing 20 and 40 plays a soft two-note chime (`sfx.tone`) and flashes the tick mark; within 10 of the
  target the crest glows and the count shows "to go".
- **Gains land after the cascade.** When `onStepsDone` fires, each gaining row counts up over 400 ms with up to
  8 quiet `tick`s and a `floatText('+5')`. Visual twin for every tick: the number itself.
- **Ownership is always readable.** Rims on the board (solid with a notch for mine, dashed for theirs) match
  the rims around the colour chips next to each name.
- **The deal.** On the first visit six glass tokens fan out from the centre and slide into two rows of three,
  120 ms apart, each with a `pop`; then the rims draw themselves on the board.
- **Turn replay** feels like a short film: the status line names whose turn it is, the kit's cascade animation
  and pitch ladder play as recorded, then "Your turn" slides in with `sfx.play('notify')` at low volume and
  `haptics.light()`.
- **Gift moments.** A swap that pays the other side 4 or more shows a gift line (section 6). During a replay,
  a gift to me makes my otter cheer (`useShellOtter` is not available in the Match frame, so the cheer is the
  frame's otter mood if it exposes one, otherwise a small bounce on my avatar in the meter row).
- **The drift.** When the round closes the kit's row slide plays; the turn strip's round label flips to the
  next number with a small tide-line wipe.
- **Finish** (once, 4.7). The winning tide overflows its bar with a splash (`sfx.play('win')` for the winner's phone,
  `sfx.play('splash')` on the other: never the platform's `lose` sound), both avatars bump together, the Kelp
  rope's knot slides one mark, and `celebrate('shells')` runs on **both** phones. A tie makes both bars shimmer
  and the rope's flag wobble in place.
- **Same Tide reveal.** After the kit's count-up, the biggest-splash replays play back to back, each ending
  with its caption popping in.
- **Calm effects / reduced motion:** count-ups snap, the deal card appears without the fan, replays use the
  kit's shortened steps, no bobbing crest, no `celebrate` burst (a still badge instead).
- Haptics: `light` on my committed swap (the kit does this), `medium` when a tide passes 40, `success` at the
  finish for both. Never the only signal.

---

## 9. Accessibility and settings

- **Colour is never the only signal.** Each glass has its glyph (board kit tokens); ownership is a rim shape
  (solid with notch versus dashed) on the board and on the chips; meter rows are labelled with names.
- **Real DOM around the canvas.** Meters are `role="progressbar"` with `aria-valuenow`, `aria-valuemax="60"`
  and a label such as "Your tide: 31 of 60 pieces. Your colours: teal, coral, moss." The turn strip is a polite
  live region. After a replay it announces one summary line: "Jo swapped twice. 7 pieces for Jo, 2 for you."
- **Input** is the kit's: swipe, tap-then-tap, and keyboard on the focusable board. Nothing in this module
  needs a drag. All buttons are real `<button>`s of at least 44 px.
- **No time pressure** in the must-have modes. The only timed mode is Race the Tide, which is optional and
  labelled with its length.
- **Replays are optional:** the setting "Replay partner's turn" (default on) lives in the match frame's
  settings and in the Same Tide pause sheet. When off, the board opens on the current position and the strip
  shows the summary line for 4 seconds instead.
- **Settings rows** (pause sheet in Same Tide; settings sheet in the match frame): the kit's `SgSettingsRows`
  ("Show hints", "Bigger glyphs"), "Replay partner's turn", and Comfort (through the lobby's `ComfortPicker`).
- **Themes and scaling:** chrome uses semantic tokens only and works in both themes; the board draws its own
  water. Text scales to 200%: at large sizes the meter rows wrap the colour chips under the name and the board
  keeps its width.
- **Reduced motion** as in section 8. Sound off loses nothing: every sound has a visual twin.
- **Kind by default:** comfort levels are shown openly for both partners and described by what they change.

---

## 10. Acceptance checklist

Rules and logic (unit tests):

- [ ] `setupDuel` deals a partition of the six colours into two sets of three, starts the meters at `[0, 3]`,
      seat 0 to move with 2 swaps, and a settled board that passes `validateLevel`.
- [ ] Ownership scoring: with a stubbed engine tally of `byGlass = [3, 0, 2, 0, 1, 0]` and colours
      `[[0, 2, 5], [1, 3, 4]]`, a swap by either seat adds 5 to seat 0 and 1 to seat 1; with the real engine,
      over 300 random swaps `gain[0] + gain[1]` always equals the sum of `tally.byGlass`, including swaps that
      fire specials, cascade and trigger the drift.
- [ ] A turn is exactly two swaps; the turn passes only after the second; a swap by the wrong seat, an illegal
      pair and a swap on a finished match each throw `IllegalMove`.
- [ ] The match ends only at the end of a turn: at 60 or more (higher tide wins, also when both pass 60), and
      after turn 24 (higher tide wins); equal tides give `'draw'` in both cases; a tide passing 60 on a first
      swap does not end the turn.
- [ ] `nextOpener` returns `'me'` with no history and alternates afterwards; the head start always belongs to
      seat 1.
- [ ] `replayRecap` of every stored turn record in 100 bot-versus-bot matches reaches exactly the stored
      `packed` board and the stored meters.
- [ ] `planCatchUp` returns the right plan for: nothing changed, first paint with an unseen turn, first paint
      mid-turn, one live swap, two swaps arriving together, and an unrelated board (adopt).
- [ ] `encodeMoves` / `decodeMoves` round-trip 1,000 random swap lists and reject malformed input;
      `bestCascade` picks the highest-scoring swap with the stated tie-breaks and its `finalScore` equals a
      straight replay's score.
- [ ] `logsToPublish` covers a sealed dip, a free run sent as a challenge afterwards and a chaser's better dip,
      and returns nothing when the log is already stored or the run is not on this device.
- [ ] A finished match older than 14 days is never passed to `recordOutcome`.
- [ ] The balance gate of 11.4 passes, or the constants were tuned and the README says how.

Screens (by hand and by screenshot at 390×844 and 360×740, both themes):

- [ ] The lobby shows the three must-have mode cards, the "Your turn" badge when a passed board waits for me,
      and the kit's bests, rivalry and comfort rows; nothing scrolls sideways at 360 px.
- [ ] On a passed board the rims, the colour chips and the meter rows agree about who owns what, and are
      distinguishable in greyscale.
- [ ] My swap animates at once, the meters rise only after the cascade settles, and an illegal swap wiggles
      without writing anything.
- [ ] With the connection off, a passed board is read-only with the offline line, and a Same Tide free run
      can be played to its results screen.
- [ ] A Same Tide run ends after exactly 20 swaps, shows results within the same frame, offers "Send this
      tide to Jo", and a sealed run never shows the partner's score before the reveal.
- [ ] A practice match can be played to the end against each comfort level; the otter always makes two legal
      swaps; no rope movement and no partner notification result from it. In a practice rematch the otter opens and
      the rims, meters and result line are still right.

Two phones (`e2e.play.mjs`, phones A and B of a fresh Raft):

- [ ] A starts a passed board and makes two swaps. B receives the inbox item, opens the match, **sees A's two
      swaps replay**, and afterwards both phones show identical meter numbers and the same serialised board.
- [ ] B makes two swaps while A keeps the match open: A watches both cascades arrive live, and after each the
      two phones again agree on meters and board. The round label on both reads "Round 2 of 12".
- [ ] A match driven to its end through the dev hook shows the result card on both phones with the same line,
      the Kelp rope moved by exactly one knot (or one together mark for a tie) no matter how many times either
      phone reopens the match, and "Rematch" creates one new match in which the other partner opens.
- [ ] A plays a Same Tide **free** run and sends it from the results screen as a blind challenge; B opens the
      challenge link and plays 20 swaps on
      a board identical to A's start (same serialised start state), and both phones then show the reveal with
      both scores and both biggest-splash captions.

---

## 11. Build notes

### 11.1 Size and files

Size M: about 1,300 lines without tests for the must-have tier; Race the Tide adds about 150.

```
src/features/arcade-seaglass-duel/
  feature.ts               manifest (below)
  App.tsx                  routes, useArcadeLaunch handling, Same Tide run state, rope sweep, log publishing
  README.md                what is built, deviations, tuning results, later list
  content.ts               copy deck, HOW_TO, TIDE_HOWTO, describeComfort
  rules/constants.ts
  rules/duel.ts            DuelState, duelLevel, setupDuel, reduceSwap, roundOf, weightsFor, duelHint, duelBotMove
  rules/game.ts            defineGame binding (passGame)
  rules/opener.ts          nextOpener
  rules/recap.ts           replayRecap, planCatchUp
  rules/tideLog.ts         encodeMoves, decodeMoves, bestCascade, verifyLog, logsToPublish
  rules/*.test.ts          next to each file, plus rules/balance.test.ts
  screens/Lobby.tsx        ArcadeLobby with mode cards, extras, start sheet
  screens/PassMatch.tsx    the Match kit Board component: shown-board hook, replay, optimistic swap, result card
  screens/TideRun.tsx      Same Tide run inside ArcadeShell
  screens/TideReveal.tsx   ChallengeReveal plus CascadeReplay
  screens/Race.tsx         next tier
  ui/TideMeters.tsx  ui/TurnStrip.tsx  ui/DealCard.tsx  ui/ResultCard.tsx  ui/CascadeReplay.tsx
  ui/HintOverlay.tsx       only if the board cannot take an external hint (11.5)
  ui/useSharedBoard.ts     shown state, step queue, trailing meters
  e2e.play.mjs
```

```ts
// feature.ts
export default defineFeature({
  id: 'arcade-seaglass-duel', title: 'Tug of Tides', tagline: 'Three colours each, one board, pass it on',
  icon: '🌊', load: () => import('./App'), keywords: ['swap', 'match', 'sea glass', 'versus', 'turns'],
  shelf: 'puzzle', models: ['versus', 'async-turns'], minutes: [1, 4], soloPlay: 'stand-in', offlineSolo: true,
  needsPartner: false,
});
```

### 11.2 Build order

1. `rules/` with tests, using an injected engine so they run before the kit's engine lands: `createDuelRules(
   engine)` takes `{ createState, applyMove, isLegalMove, legalMoves, serializeState, deserializeState,
   botMove }` and `rules/duel.ts` exports the instance bound to the real kit. Exact-number tests use a fake
   engine; invariant, replay and balance tests use the real one.
2. `TideRun` and results (solo, offline-capable), then the challenge path and the move log.
3. `PassMatch` on the Match kit: static board, my swaps, catch-up and replay, result card, rope.
4. Practice (the same screen with the AI seat), lobby polish, reveal replays.
5. Race the Tide if time allows.

### 11.3 Unit tests (pure logic, all required for v1)

| File | Must cover |
|---|---|
| `duel.test.ts` | deal partition; `duelLevel` validity; ownership sums for plain matches, specials, cascades and drift swaps; `gifted` and `bestSwap`; two swaps per turn; every `IllegalMove`; end at target, both past target, round cap, ties; head start; a first-swap 60 not ending the turn |
| `opener.test.ts` | first match, alternation, practice ignored, newest of active and finished wins; the 14-day limit of the rope sweep |
| `recap.test.ts` | recap starts and grows correctly; `replayRecap` reaches the stored board and meters (100 bot matches); every `planCatchUp` branch; mismatch detection |
| `tideLog.test.ts` | codec round trip and rejections; `bestCascade` tie-breaks; `verifyLog` accepts a true log and rejects a wrong seed, score or version; every `logsToPublish` case |
| `bot.test.ts` | `duelBotMove` is always legal; over 200 positions the weighted bot gains more own pieces per swap than an unweighted one; `duelHint` is deterministic |
| `balance.test.ts` | the gate below |

### 11.4 Balance gate

`balance.test.ts` plays 1,000 bot-versus-bot matches on the real engine (both seats skill 0.6 with ownership
weights, seeds `sgSeed('tot-balance', i)`) and asserts:

- seat 0 wins between 45% and 55% of decided matches;
- the median match ends in rounds 4 to 8;
- fewer than 5% of matches end on the round cap; fewer than 8% are ties.

**Expect the first assertion to fail with `HEAD_START = 3`** (the prototype gave 40.2%). The tuning rule, so
nobody has to ask:

1. Run the batch for `HEAD_START` 3, 2, 1 and 0 and ship the **largest value that passes** the 45% to 55% test.
   The prototype points to 1 or 0. All copy interpolates the constant; at 0 the head-start sentences and the
   "+3" tag on the meter are left out, and the opener still alternates.
2. If the median is outside rounds 4 to 8, change `TARGET` in steps of 10 (50 to 100), then repeat step 1.
3. Never move the assertions to fit the numbers. Record the final constants and the measured table in the README.

If 1,000 matches take longer than 30 seconds, run 300 in the normal suite with the band widened to 42% to 58%,
and the full batch behind an environment variable. Any change to `TARGET` or `HEAD_START` after release bumps
`DUEL_RULES`.

### 11.5 Bindings to confirm before coding (read `docs/api/*.md` and the kit READMEs)

1. **Match kit mounting.** The game id `arcade-seaglass-duel.pass` gives the kit base path `/pass`, so the
   kit's lobby and match frame mount at `/pass` and `/pass/m/:id` (`MatchLobby`, `MatchShell`, `useMatch`,
   `useMatches`) while `ArcadeLobby` owns `/`. If the kit can only mount through `createMatchFeature` at the
   feature root, file `docs/requests/arcade-seaglass-duel--match-mount.md` and fall back to the overview's
   section 5.1 alternative: one document per match in `arcade-seaglass-duel.pass.matches` holding `DuelState`,
   swaps applied with `db.update` and the same `reduceSwap`, `notify.partner({ kind: 'turn' })` when the turn
   passes, and the practice otter moved by the human's phone.
   Checked at spec time in `src/core/match`: `defineGame` accepts the dotted id and derives the base path and
   the collection; `useMatch`, `useMatches`, `create({ first, aiLevel })`, seat-swapping rematches, two moves in
   a row by one seat (the AI seat included) and "your turn" only when the turn passes all work as used here.
   `MatchLobby` and `MatchShell` were not written yet. If `MatchLobby` cannot route "New game" to our start
   sheet, leave its own dialog in place: whoever it seats first is seat 0 and every rule still holds.
2. **Hint override.** Request `SwapBoardProps.hintMove?: Move | null` from the seaglass kit
   (`docs/requests/arcade-seaglass-duel--hint-move.md`): when given, the board pulses that move instead of its
   own. Until it exists, draw `HintOverlay`: two pulsing rings in a DOM layer over the board, positioned with
   the board kit's `fitBoard(SG_SIZE, area, { pad: 6 })` (the same call the renderer makes).
3. **Negative colour weights.** `botMove`'s `glassWeight` must accept `-1`. If the kit clamps at zero, use
   `[2, 0]` and note it.
4. **`tally.byGlass`** must include pieces removed by the drift's free cascade. The 300-swap invariant test
   compares it with a count taken from the `clear` and `activate` steps and will show any gap.
5. **Catalog.** The arcade-kit entry must read: icon 🌊, genre "swap-match duel", models `async-turns`,
   `async-duel`, `solo`, `live-versus`; variant `same-tide`, title "Same Tide", points, higher,
   `approxSeconds: 120`, `daily: false`, `duel: true`, `ghost: false`. Its par is unused (no daily). The entry in
   `src/kits/arcade-kit/catalog.ts` already matches.
6. **Match frame.** Confirm what `MatchShell` renders around the board (settings entry, otter moods, whether
   its content area can be unpadded) and where the resign and rematch buttons live, so the result card does
   not duplicate them.
7. **Device preferences.** Use the `@/core/prefs` get and set helpers for the three device-local keys of 5.3.
8. **Dev hook for the two-phone run.** In development builds only, the match and run screens expose
   `window.__tot = { hint(): Move | null, play(move): Promise<void>, packed(): string, meters(): number[] }`
   so `e2e.play.mjs` can swap on a canvas board and compare the two phones.

### 11.6 Risks

- **Head start.** The brief's value of three looks unfair to the opener (4.9). Do not ship it untested; follow
  the tuning rule in 11.4.
- **Match length in async play.** Eight to ten turns is a few days at one or two turns each a day. The result
  card, the rematch and the 21-day stale rule keep that tidy. If the real engine gives very different lengths,
  tune `TARGET` by 11.4.
- **Feeding feels bad.** A forced swap that pays only the other side can sting. The copy treats it as the sea
  being generous, the hint avoids it where it can, and the meters only move after the cascade so the moment
  reads as an event, not a penalty.
- **Document size.** Two inlined boards make the state about 1 KB. Each history entry is about 95 bytes, so the
  limit of 4 entries keeps the whole match near 2 KB; it is rewritten on every swap, which is why it stays small.
- **Optimistic swap versus refused write.** The player briefly sees a cascade that is then dropped. Rare
  (needs a failed write), explained by the kit's toast.
- **Old-version matches** cannot be resumed and leave quietly through the stale rule; a resign to clear one
  from the lobby would record a kit loss. Accepted for v1; a kit "call off" action would fix it.
- **Kit timing.** The engine was stubs at spec time. The injected-engine tests keep this module moving; the
  screens need `SwapBoard`.

### 11.7 Scope

**v1 (must ship):** Pass the Board on the Match kit with the colour deal, ownership scoring, two-swap turns,
head start, alternating opener, drift per round, end rules and ties, turn replay with live watching, result
card and rope; Same Tide free runs, blind and chase challenges through the kit, move log and biggest-splash
replays at the reveal; Practice against the otter at three comfort levels; ownership-aware hint; every unit
test in 11.3; the two-phone run.

**Next:** Race the Tide (4.10, 3.8); resumable sealed runs through `useRunDraft` when `KIT_CAPS.drafts` is on
(save the encoded swaps after each move); a "what would this pay" preview on tap-select.

**Later:** co-op two-hand boards where one partner can only make row Waves and the other only column Waves;
drafting your colours instead of a random deal; best-of-three matches with a carried head start; a calling-off
action for boards from an old rules version; per-member records for biggest single swap; a "partner's finger"
peek on shared boards.
