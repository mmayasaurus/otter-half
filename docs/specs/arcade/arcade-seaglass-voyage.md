# arcade-seaglass-voyage — Sea Glass Voyage

Kind: feature · Size: L · Priority: 1 · Depends on: `arcade-kit`, `arcade-board-kit`, `arcade-seaglass-kit`
Route: `/f/arcade-seaglass-voyage` · Catalog variant hosted here: `tide15` (points, higher is better)
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Originality: this is our own swap-match campaign (genre word in UI: "swap-match"). The 7×8 board, the glass
tokens, Wave / Whirlpool / Moonstone specials, sand, barnacles, tangles, anchors and the current all come from
`arcade-seaglass-kit`. The chart, islands, names, copy and the rescue hand-off are written fresh for this
module. Never name or imitate another product, in UI or in code comments.

Kit and platform names below have been checked against the published kits; section 11.4 records the bindings and
section 12 lists what changed.

Two words that are easy to confuse, used strictly throughout:

- **Band** — how hard a level is: `LevelDef.band` (`calm` · `rolling` · `choppy`). A `choppy` level is marked
  on the chart as "choppy water".
- **Comfort** — the player's own, openly shown setting from `arcade-kit` (`calm` · `rolling` · `choppy`).

---

## 1. Summary and fantasy

Two otters sail one sea chart together. The chart is a chain of islands, twelve swap-match levels each, and
the couple owns it jointly: whoever clears a level opens the next one for both, so nobody is ever stuck behind
the other. Each partner still earns their own stars, shown side by side on every level, and a level you have
both cleared gets a gold "paired" pin. When someone is stuck they can hand the exact board to their partner
("take the wheel") for three free moves, and get it back with a replay of what their partner did.

It is the arcade's long-haul co-op: two minutes at a time, on separate schedules, with a shared trail of pins
that shows how far you have come together.

---

## 2. Modes and two-player model

| Mode | Model | What it is |
|---|---|---|
| **The Voyage** | async persistent co-op (AC) | The campaign. One chart per Raft. Any unlocked level is playable by either partner at any time. |
| **Take the wheel** | async hand-off | A stuck player sends their exact board; the partner plays up to three free moves on it and sends it back with a replay. |
| **Pass the level** | async nudge | A stuck player flags a level for the partner to clear on their own board. |
| **Open Sea** | async persistent co-op | After the last island, generated levels continue the same chart without end. |
| **Tide 15** (`tide15`) | solo · async same-seed duel · Daily Dip | Most points in exactly 15 moves on a free board. Hosted here for the Daily Dip and challenges. |

There is no live mode and no versus mode in this module (versus swap-match is `arcade-seaglass-duel`).

**Rules of the shared chart**

1. Level 1 is open from the start. Level `n + 1` opens for **both** partners the moment **either** clears
   level `n`.
2. Either partner may play any open level, as often as they like. There are no lives, no energy, no waiting,
   nothing to buy.
3. Stars are personal. Each partner has their own 0–3 stars and best score per level. They are always shown
   side by side, mine on the left.
4. A level both partners have cleared is **paired** and shows a gold pin. The first new pairing of a day
   earns the couple a Pearl.
5. Finishing an island (all twelve levels cleared by at least one partner) is a co-op milestone with a
   feed post.

**What each partner sees**

- Both phones show the same chart: the same open levels, the same pins, both boats. Changes made on one phone
  appear on the other within about a second while both are online, and on next connection otherwise.
- My boat sits at my furthest level; my partner's boat sits at theirs. If they are at the same level the two
  boats float side by side with a rope between them.
- While my partner is online and inside this feature their boat bobs with a small wake. Nothing else about
  their activity is shown: no attempt counts, no time played, no "last played".

**When the partner is away, offline, or not yet joined**

- Every level is solo-playable. The campaign never waits for the partner: my own clears keep opening levels.
- Play works fully offline. Levels are bundled, and progress writes are optimistic and queued. Shared
  bookkeeping that needs the server (section 5.3) settles on the next connection.
- A "take the wheel" or "pass" request waits in the partner's inbox. I can keep playing other levels, start
  the same level afresh, or cancel the request and play on. Requests **expire quietly after 72 hours** with no
  message to either side and no mark against anyone.
- Not paired yet (`usePartner() === null`): the partner's star column reads "Stars for two, once your partner
  joins the Raft", rescue options render inside `PartnerGate`, and paired pins simply cannot occur yet.

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby (`<ArcadeLobby>`) |
| `/map` | The chart. Optional `?focus=<n>` scrolls to level `n`. |
| `/level/:n` | Level screen: intro → play → outro |
| `/rescue/:rid` | Rescue screen: helper view or requester's replay view, by who I am |
| `/tide` | Tide 15 play. Optional `?daily=<raftDay>` or `?challenge=<id>` |

Deep-link parameters on the feature root (module contract rule 2): `?daily=<raftDay>` and `?challenge=<id>`
redirect (replace) to `/tide` with the same parameter; `?mode=tide15` redirects to `/tide`; `?mode=voyage`
redirects to `/map`; `?match=` is ignored (no Match kit modes here). `/tide` reads its launch with
`useArcadeLaunch('arcade-seaglass-voyage', RULES_VERSION)`: only `state: 'play'` starts a board, every other state
renders the kit's `<LaunchNotice>`.

### 3.1 Lobby (`/`)

Purpose: entry point, one tap from playing.

- `<ArcadeLobby gameId="arcade-seaglass-voyage" modes hero extras howTo describeComfort />`.
- **Hero** — `ChartStrip`: a 96 px tall slice of the chart showing the five nodes around the shared frontier,
  both boats, and a primary button **"Sail on · Level 38"** that goes straight to `/level/<frontier>`. Tapping
  the strip itself opens `/map`.
- **Mode cards**
  1. `voyage` — title "The Voyage", blurb "Level 38 · Kelpwick Shoals · 31 paired", model `async-coop`,
     opens `/map`.
  2. `tide15` — title "Tide 15", blurb "Most points in 15 moves", model `async-duel`, opens `/tide`.
- **Extras** — `BoardsWaiting` panel, shown only when it has rows. One row per rescue that involves me:
  - "Sam needs a paw · Level 37" plus their note → `/rescue/<rid>` (I am the helper).
  - "Sam took the wheel on your Level 31 board" → `/rescue/<rid>` (replay waiting for me).
  - "Your Level 37 board is with Sam" with a **Cancel** text button (my open request).
  - "Sam passed Level 40 to you" → `/level/40`.
- The kit lobby already renders bests, open challenges, today's dip entry, the comfort picker and how-to-play.
- `describeComfort` strings (a prop of `ArcadeLobby`):
  - calm: "+5 moves on every voyage level" · "Idle hint after 4 seconds"
  - rolling: "Standard moves" · "Idle hint after 8 seconds"
  - choppy: "3 fewer moves on every voyage level" · "No idle hint"
  - shared footer line: "Star scores are the same at every comfort level. Tide 15 always has exactly 15 moves."

States: loading — cached data renders at once, no spinner. Empty — a brand-new Raft shows "Level 1 · Pebble
Landing" and no extras panel. Offline — a small "offline, your progress will sync" chip from `useConnection()`.

### 3.2 The chart (`/map`)

Purpose: see the whole voyage, pick any open level, see both partners' stars and pins.

Layout: a vertical scroller. Level 1 is at the bottom and the voyage climbs upward. Each island is one
**segment** 888 px tall: a 120 px banner (island name, landmark art, blurb) above twelve node rows of 64 px.

- **Node position.** For level `n`, `slot = (n − 1) % 12`, `chapter = floor((n − 1) / 12)`.
  `xFrac = X_SLOTS[slot]`, mirrored (`1 − xFrac`) on odd chapters, with
  `X_SLOTS = [0.50, 0.68, 0.80, 0.70, 0.50, 0.30, 0.20, 0.30, 0.50, 0.70, 0.78, 0.60]`.
  `x = 44 + xFrac × (width − 88)`. `y` (from the segment bottom) `= 32 + slot × 64`.
- **Route line.** One `<svg>` per segment draws quadratic curves through consecutive nodes: solid in the
  `primary` token up to the frontier, dashed in `line` beyond it.
- **Level node.** A real `<button>`, 52 px circle, level number in `font-display`.
  - Left half-ring = me, right half-ring = partner. Each half-ring has three arc segments, one per star,
    filled in that member's colour; unfilled segments use `line`. A tiny initial sits under each half.
  - **Paired:** a gold (`shell` token) pin head on top of the node with a small knot glyph.
  - **Frontier** (open, cleared by nobody): a slow pulsing ring and a "next" tag.
  - **Choppy water** (`band === 'choppy'`): a wave-crest glyph above the node.
  - **Locked:** a small dim buoy. Tapping it shows a toast: "Clear Level 37 first. Either of you will do."
  - **Passed to me:** a little flag in the partner's colour.
  - `aria-label` example: "Level 37, choppy water. You: 2 stars. Sam: 3 stars. Paired."
- **Boats.** A small code-drawn raft carrying `OtterAvatar` (size 28) beside each member's boat level
  (section 4.3): mine to the left of the node, the partner's to the right. Tapping the partner's boat shows a
  toast "Sam is at Level 31". The partner's boat bobs with a wake while `usePresence()` reports them online in
  this feature; their otter's eyes are closed while they are offline.
- **Sticky header pill:** the name of the island currently in view, plus totals: "You 84 ★ · Sam 79 ★ ·
  31 paired".
- **Sticky footer (thumb zone):** primary **"Sail on · Level 38"** and an `IconButton` "Find our boats" that
  scrolls to my boat (second tap: the partner's boat).
- **Open Sea.** Above the last island: an "Open Sea" banner, then segments titled "Open Sea · League 1, 2, …".
  Nodes are rendered up to `unlocked + 6`; the last six fade into fog.
- **Tap an open node** → `/level/<n>`.

On mount the scroller places the frontier node at 60% of the viewport height (or the `?focus` level). If the
shared frontier moved since I last looked, my boat sails node to node (700 ms per node, at most three nodes
animated, then it jumps). Pins that became paired since I last looked stamp in one after another (at most
three), and a newly finished island shows the chapter card (section 3.6). "Since I last looked" is kept per
member with `useMySetting` (section 5.5).

Rendering: only segments within two segments of the viewport are mounted.

States: loading — nodes render from cache at once; before the first cache read (milliseconds) show twelve
`Skeleton` circles. Empty — a new Raft sees Level 1 pulsing and both boats moored at it. Error — a
level-generation error in Open Sea shows the node with a "choppy chart" retry toast; nothing else on this
screen can fail.

### 3.3 Level screen (`/level/:n`)

If `n` is not a positive integer or `n > unlocked`, redirect (replace) to `/map?focus=<unlocked>` with the
locked-level toast.

**Phase A — intro** (a normal `<Screen title="Level 37" subtitle="Kelpwick Shoals" back>`):

- Band badge when choppy: "Choppy water — a tougher one. Unlimited tries, as always."
- Objectives: `<ObjectiveBar>` on a throwaway preview state, plus one plain-text line per objective.
- Moves, with the comfort adjustment shown openly: "24 moves" or "29 moves (24 + 5, calm)".
- The current, when the level has one: a 7×8 mini grid with the drifting row highlighted and an arrow, plus
  "The current: row 6 slides one tile to the right every 4 moves." (`row + 1`, counted from the top). Levels
  without a current say "Still water: no current here."
- New-element tip card when this is the first level containing an element (section 4.8).
- Stars so far, two columns: my `OtterAvatar`, my stars and best score; the partner's avatar, stars, best
  score and their comfort wave icon. "Not sailed yet" where there is no clear.
- Pass banner when the partner passed this level to me: "Sam passed this one to you." plus their note.
- Primary button, thumb zone:
  - no saved board: **"Dip in"**;
  - saved board for this level: **"Resume · 14 moves left"** with a secondary "Start fresh";
  - my board for this level is moored with the partner (open wheel request): a card "Moored with Sam.
    Waiting for their three moves. No rush." with **"Play it myself instead"** (cancels the request,
    section 4.6) and "Start fresh".
- Secondary: "Comfort" opens the comfort picker sheet.

**Phase B — play** (inside `<ArcadeShell gameId wakeLock={false}>`):

- HUD: `<Hud score moves objective={<ObjectiveBar state />} />`, `<MovesPill>`, `<CurrentMarker>` when the
  level has a current, my otter in the corner.
- **Star meter** under the HUD: a thin bar filled to `score / (stars[2] × 1.1)`, with tick marks at
  `stars[1]` and `stars[2]`. The first star is an anchor icon at the left end that turns into a star when the
  level is cleared.
- `<SwapBoard state steps onMove hintAfterMs disabled onStepsDone />`.
- Pause sheet rows (`ArcadeShell settings`): "Idle hint" switch; **"Ask for a paw…"** (opens the rescue
  sheet, 3.4); "Start over" (new board, no penalty, no confirmation needed if fewer than 3 moves were made,
  otherwise `confirmDialog`); "Back to the chart" with the line "Your board will keep." Voyage boards are saved, so
  pass `saved` to the shell once the kit has it (`docs/requests/arcade-sand-sketches--shell-saved-play.md`); until then
  its "Leave this dip?" question is wrong here.
- Backgrounding the app or `visibilitychange` pauses and saves; nothing is ever recorded as an unsuccessful
  attempt.

**Phase C — out of moves** (a `Sheet` over the settled board, title "Tide's out"):

- One line naming what was left, for example "So close: 3 sand tiles to go." (section 4.9), then a random
  kind line from the content set.
- Buttons: **"Dip again"** (primary; a new board for the same level is on screen within 300 ms),
  "Pass it to Sam" (only when nobody has cleared this level, a partner exists and no open pass exists for it),
  "Back to the chart".

**Phase D — outro** (after a clear; replaces `<ResultsScreen>`, see 11.4 note 1):

- Stars pop in one at a time, score counts up, the leftover-moves finale bonus is shown as its own line.
- Two columns, side by side: me (stars this run, "best 3 ★ · 18,400") and the partner (their stars and best,
  or "Not sailed yet").
- Lines that appear when true: "New best for you." · "Level 38 is open for you both." · "Paired! You have
  both cleared this one." with the gold pin stamp · "With a paw from Sam." (helped run) · the reward row
  (`<Currency>` for each grant).
- Buttons: **"Next level"** (primary, → `/level/<n+1>` intro), "Dip again", "Chart".
- If this clear finished an island, the chapter card (3.6) shows before the buttons.

### 3.4 Rescue sheet ("Ask for a paw")

Opened from the pause sheet. Two option cards:

1. **Take the wheel** — "Send Sam this exact board. They get three free moves on it, then it sails back to
   you with a replay. Your own moves stay untouched." A note field (max 80 characters) with preset chips.
   Button "Send the board".
2. **Pass the level** — "Hand this level to Sam to clear on their own board. Whoever clears it opens the next
   one for you both." Same note field. Button "Pass it over".

Each card explains itself when unavailable instead of disappearing:

| Condition | Card shows |
|---|---|
| No partner yet | `PartnerGate` |
| Wheel already used on this board | "The wheel has already been borrowed on this board." |
| I have another open wheel request | "Your Level 31 board is still with Sam." plus "Cancel that one" |
| Level already cleared by someone (pass only) | "Sam has already charted this one, so there is nothing to pass." |
| An open pass already exists for this level (pass only) | "Already passed. It is waiting with Sam." |

After sending the wheel: toast "Board sent. Sam has it now.", and the screen returns to the intro phase in its
moored state. After passing: toast "Passed to Sam.", play continues if I want.

### 3.5 Rescue screen (`/rescue/:rid`)

**Helper view** (the rescue is `open` and I am not its author):

- Header "Sam's board · Level 37", their note in a speech bubble beside their otter.
- Objectives via `<ObjectiveBar>`, a label "Sam's moves: 9" (informational; my moves do not use theirs), and
  three pips "Your three moves".
- `<SwapBoard>` on their exact board. Hints follow **my** comfort level. There is no undo.
- After each counted move a pip empties. After the third move, or as soon as the level is cleared, the
  "Send it back" sheet opens: optional note (max 80 characters, preset chips), button **"Send it back"**.
  From the first counted move on, a "Send back now" button is also available.
- Leaving the screen writes nothing shared; my moves so far are kept as a private draft and restored on return.

**Replay view** (the rescue is `returned` and I am its author):

- Header "Sam took the wheel", their return note.
- The board starts at the state I sent. For each of the partner's moves: a paw marker in their colour shows
  the two tiles for 500 ms, then the kit animates the steps; 400 ms pause between moves. "Skip" jumps to the
  end. A caption summarises each move for screen readers and at reduced motion (section 9).
- Button **"Take it from here"** → loads the returned board as my saved board and opens `/level/<n>` directly
  in the play phase (or the outro, if the partner's moves cleared the level). If I have a different saved
  voyage board, `confirmDialog` first: "Starting this replaces your saved Level 40 board."

**Other states**

| Situation | Screen shows |
|---|---|
| Unknown id, `cancelled`, or `drifted` | `EmptyState`: "This board has drifted off. Nobody is stuck." + "Back to the chart" |
| `open` and I am the author | "Moored with Sam. No rush." + "Play it myself instead" |
| `returned` and I am the helper | "Sent back to Sam." plus my own moves as a replay |
| `returned` and already taken (`seen`) | The replay stays watchable; the button reads "Back to the chart" |
| Rules version differs from mine | "Your chart is a different print from Sam's. Update both phones and ask again." (no write) |
| Offline when sending back | "You are offline. Your moves are saved here; send them when you are back." |
| `kind: 'pass'` | Redirect (replace) to `/level/<n>` |

### 3.6 Chapter card

A full-width card (on the outro, and once on each partner's chart): island landmark art, "Kelpwick Shoals,
charted together", the island's arrival line, both otters, totals for the island ("You 31 ★ · Sam 28 ★ ·
9 paired"), and the next island's name. Button "Onward". After the last island it reads "Every island
charted. The Open Sea starts here."

### 3.7 Tide 15 (`/tide`)

- Inside `<ArcadeShell>`: HUD with score and `<MovesPill>` counting down from 15; the shell's own `<ChallengeBanner>` (pass `context`) when the
  run answers a challenge; a "Today's dip" tag when it is the daily.
- Pause sheet: "Idle hint" switch and "Save for later" (the run is kept and resumed). Free runs also get
  "Start over". Daily and challenge runs have no restart.
- When the 15th move has settled: `submitRun(...)` then `<ResultsScreen result outcome onRetry onExit
  canChallenge />`. `onRetry` starts a new free run with a fresh seed; for daily and challenge runs it is
  offered only while the kit reports attempts left.
- Opening a `?daily` link for a day I have already dipped, or a `?challenge` link with no attempts left,
  shows the kit's view of that result (`<ChallengeReveal>` or the sealed state) instead of a board.
- A `?daily` link whose daily is not this game returns to the lobby with the toast "Today's dip is a
  different game."

---

## 4. Rules and mechanics

All board rules (matching, specials, blockers, gravity, refill, the current, reshuffle, the finale) are the
kit's. This section defines everything the feature adds. Constants live in `logic/constants.ts`.

```ts
export const CHAPTER_LEN = 12;
export const HELP_MOVES = 3;
export const RESCUE_TTL_MS = 72 * 60 * 60 * 1000;
export const RETURNED_KEEP_MS = 14 * 24 * 60 * 60 * 1000;
export const TIDE_MOVES = 15;
export const MIN_LEVEL_MOVES = 6;
export const NOTE_MAX = 80;
export const OPEN_SEA = true;                 // false caps the chart at the last bundled level
const LOCAL_RULES = 1;
export const RULES_VERSION = SG_RULES_VERSION * 100 + LOCAL_RULES;   // module contract rule 3
```

### 4.1 Levels and chapters

- Levels are numbered from 1. `CAMPAIGN_LEN = VOYAGE_LEVELS.length` (about 120). Level `n ≤ CAMPAIGN_LEN` is
  `VOYAGE_LEVELS[n − 1]`.
- `chapterOf(n) = floor((n − 1) / 12)` (0-based), `slotOf(n) = (n − 1) % 12`.
  `CAMPAIGN_CHAPTERS = ceil(CAMPAIGN_LEN / 12)`. If the bundled set is not a multiple of twelve the last
  island is simply shorter; its last level is `min(CAMPAIGN_LEN, (c + 1) × 12)`.
- **Open Sea**: level `n > CAMPAIGN_LEN` is `generateLevel(n, seedFrom('sgv-open-sea', n))`. It is the same
  level on both phones. Results are memoised in memory. After the chart mounts, the frontier and the level
  after it are generated in an idle callback so the intro opens instantly.
- With `OPEN_SEA === false`, `unlocked` is capped at `CAMPAIGN_LEN` and the outro of the last level shows
  "Every island charted. More sea is on its way." instead of "Next level".

### 4.2 Attempts, seeds, comfort

- An **attempt** is one board for one level. A new attempt uses `seed = newSeed()` (a fresh board every try).
- The level given to `createState` is the bundled level with adjusted moves:
  `moves = max(MIN_LEVEL_MOVES, level.moves + byComfort(comfort, { calm: 5, rolling: 0, choppy: −3 }))`.
  Objectives and star thresholds are never changed by comfort.
- Comfort is captured when the attempt starts. Changing comfort mid-attempt changes hint timing at once and
  moves from the next attempt on.
- **Hint timing**: `hintAfterMs = byComfort(comfort, { calm: 4000, rolling: 8000, choppy: null })`; the
  "Idle hint" switch (a per-member setting, default on) forces `null` when off.
- A move goes through `applyMove(state, move)`. If the first step is `invalid` the state is unchanged and no
  move is spent. Input is accepted while earlier steps are still animating; moves are applied in arrival order.
- After every counted move the attempt is saved (section 5.4). Each member has one saved voyage board.
  Starting a level while a board for a different level is saved replaces it silently when that board has fewer
  than 3 moves made, otherwise after `confirmDialog` ("Starting Level 41 replaces your saved Level 40 board.").
- The attempt ends when `state.status` is `won` or `lost`. The kit's finale (leftover moves turned into
  specials and detonated) runs inside the winning `applyMove`; `state.score` after that call is final.

### 4.3 Stars, progress, the chart

```ts
/** 0 when not cleared. A cleared level is never below one star. */
export function starsFor(level: LevelDef, score: number, won: boolean): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  const [, two, three] = [...level.stars].sort((a, b) => a - b);
  return (1 + (score >= two ? 1 : 0) + (score >= three ? 1 : 0)) as 1 | 2 | 3;
}
```

- One star = the level was cleared. Two and three stars need `score ≥ stars[1]` and `score ≥ stars[2]`.
  `stars[0]` is only a reference point for the star meter. Thresholds are identical for every comfort level
  and for helped runs.
- **Progress** is one document per member per level, created on that member's first clear and only ever
  improved (`mergeProgress`, section 5.2): stars and best score each keep their maximum, independently.
  Unsuccessful attempts write nothing.
- **Chart derivation** (`deriveChart`, pure; input: the map document, all progress documents, open rescues,
  my id, the partner's id):
  - `highestCleared` = the largest level with a progress document from either member (0 if none).
  - `unlocked = max(1, map.furthest ?? 1, highestCleared + 1)`, capped per 4.1 when Open Sea is off.
    Deriving it from progress means an offline clear opens the next level on that phone immediately and the
    two phones agree as soon as they sync.
  - Level `n` is **open** when `n ≤ unlocked`, **cleared** when either member has a progress document,
    **paired** when both do, the **frontier** when `n === unlocked` and it is not cleared.
  - `boatLevel(member) = min(unlocked, highestClearedBy(member) + 1)`; a member with no clears is at level 1.
  - `stars(member)` = the sum of that member's stars. `pairedCount` = the number of paired levels.
  - `chaptersDone` = the number of campaign chapters `c` with `unlocked > lastLevelOf(c)`.
- **Tie-breaks and simultaneous play.** Both partners clearing the same level at the same time, online or
  offline, is not a conflict: each writes only their own progress document, both documents survive, the
  level becomes paired and the next level opens once.

### 4.4 The shared ledger (compare-and-set)

The map document holds three numbers that only ever rise: `furthest`, `paired`, `chapters`. They exist so
that once-only shared effects happen exactly once even when both phones notice at the same time.

`settle()` runs whenever the phone is online and `deriveChart` yields a target above the ledger (debounced
500 ms), using `db.update` (read, raise, compare-and-set, retried on conflict):

```ts
export interface Ledger { furthest: number; paired: number; chapters: number; }
/** Returns undefined when nothing needs raising. The caller then throws a marker inside db.update to write nothing;
 *  returning undefined from db.update itself would DELETE the ledger. */
export function raiseLedger(cur: Ledger | undefined, target: Ledger): { next: Ledger; diff: Ledger } | undefined;
```

The phone whose compare-and-set succeeds performs the effects for the `diff` of that successful write:

| Ledger field raised | Effects, performed once by the winning phone |
|---|---|
| `paired` | `rewardMoment('coop.win', { gameId, key: 'paired-<ledger.paired>' })` once per settle (the kit gives the day's first one a Pearl); `submitCoopRecord(gameId, 'paired-levels', paired, 'higher')` |
| `chapters` | For each newly finished chapter `c`: `rewardMoment('coop.milestone', { gameId, key: 'chapter-<c>' })`, the feed post and the partner notification of section 7 |
| `furthest` | `submitCoopRecord(gameId, 'levels-charted', furthest − 1, 'higher')` |

**Both partners are paid for a pairing.** `coop.win` gives 5 Shells to the phone that calls it, so the winner of the
settle write must not be the only caller. Whenever the chart is shown online and `map.paired > seenPaired` (5.5), that
phone calls `rewardMoment('coop.win', { gameId, key: 'paired-<map.paired>' })` before raising `seenPaired`. The key
makes it harmless on the phone that already called it, and it also repairs a winner that closed the app between the
write and the reward. For the same reason each phone repeats the feed post and `coop.milestone` for every chapter
between `seenChapters` and `map.chapters`; both are keyed and happen once.

`OfflineError` is swallowed (settle runs again when the connection returns). A phone that loses the race
finds nothing left to raise and does nothing. Both phones show the celebration UI from their own "seen"
counters (5.5), so both partners get the moment whoever won the write.

### 4.5 Take the wheel

**Asking.** `canAskWheel` is true when: a partner exists, the attempt is `playing`, `movesLeft ≥ 1`, the
wheel has not been used on this attempt, and I have no other `open` wheel rescue. Sending writes one rescue
document holding `before = serializeState(state)` and sets `wheelUsed` on the attempt and `rescueId` to
the new id. One wheel per attempt, whether or not it comes back.

**While it is out.** My saved board stays exactly as sent and is shown as moored. I may:

- wait and play other levels (subject to the saved-board rule in 4.2: replacing the moored board in my slot
  does not affect the rescue, because the board travels in the rescue document);
- "Start fresh" on the same level (the rescue stays open and can still come back later);
- "Play it myself instead": cancel with compare-and-set on the rescue document (`status: 'cancelled'`),
  clear the partner's inbox item, and resume the board. `ConflictError` means the partner returned it a
  moment ago: show the replay view instead. `OfflineError`: "Cannot reach the Raft right now. Try again in a
  moment, or start fresh."

**Helping.** The helper's moves are free: they do not use the requester's moves.

```ts
/** One free move: lend a single move, apply, and count it only if it was a real move. */
export function helpMove(state: SgState, move: Move):
  { state: SgState; steps: Step[]; counted: boolean } {
    const r = applyMove(withExtraMoves(state, 1), move);   // withExtraMoves is the seaglass kit's
  if (r.steps[0]?.t === 'invalid') return { state, steps: r.steps, counted: false };
  return { state: r.state, steps: r.steps, counted: true };
}
```

- Lending one move immediately before each helper move keeps `movesLeft` identical to what was sent, and
  keeps the finale honest if the helper's move clears the level.
- The helper may make at most `HELP_MOVES` counted moves, and none after the board's status leaves `playing`.
  `addHelpMove(draft, move)` rejects anything beyond that (unit-tested).
- The current, refills and reshuffles all advance normally during helper moves; the board genuinely moves on.
- **Sending back** is a compare-and-set write on the rescue document (`ifRev` = the revision the helper
  loaded): `status: 'returned'`, `moves`, `after = serializeState(state)`, `won`, `backNote`, `returnedAt`.
  At least one counted move is required. On success the helper's phone, once:
  clears the request's inbox item, notifies the requester, calls `rewardMoment('gift.solved', { gameId, key: rid })`, records the
  stat, deletes its draft, and — if `won` — raises `ledger.furthest` to at least `level + 1` with the same
  `db.update` raise that `settle` uses (passed as an explicit target, because no progress document exists
  yet), so the next level opens for both at once.
  `ConflictError` → "Sam sailed on without it. No harm done." and the draft is discarded.

**Taking it back.** The requester's replay is recomputed, not stored: start from `deserializeState(before)`,
apply `helpMove` for each stored move, and animate the steps. If `serializeState(result) !== after` the
replay is skipped and `after` is loaded directly. "Take it from here" sets my saved board to `after` with
`helped: true`, `wheelUsed: true`, `rescueId` cleared, and merges `seen: true` into the rescue. If `won`, the
clear is recorded as **my** clear (my stars, my progress document, `helped: true`) when I take it; the helper
earns no stars for it.

**Expiry.** An `open` rescue with `now() > expiresAt` is treated as `drifted` by both phones. The author's
phone writes `status: 'drifted'` with compare-and-set on its next settle and clears the inbox item. A drifted
wheel leaves the author's saved board untouched and playable; `wheelUsed` stays true for that board.
`returned` rescues never expire; the author's phone deletes rescues that are `cancelled`, `drifted`, `done`,
or `returned` and `seen`, once they are older than `RETURNED_KEEP_MS`.

### 4.6 Pass the level

- Available only while nobody has cleared the level and no `open` pass exists for it. Either the pause sheet
  or the out-of-moves sheet can send it. It writes a rescue document with `kind: 'pass'` and notifies the
  partner.
- The partner sees a flag on that node and a row in `BoardsWaiting`. They play the level normally on their
  own board.
- The pass is fulfilled when **anyone** clears the level. The phone that records that clear merges
  `status: 'done', doneBy` into the pass and clears its inbox item. If the clearer is not the author, the
  author is notified once ("Sam cleared Level 37. The way is open.").
- Passes drift after 72 hours exactly like wheel requests.

### 4.7 Tide 15

- Board: `level = freePlayLevel(seed, TIDE_MOVES)`, `state = createState(level, seed)`.
- Seed: `useDaily(raftDay).seed` for the daily, `useChallenge(id).seed` for a challenge, `newSeed()` for a
  free run. A challenge or daily whose `rulesVersion` differs from `RULES_VERSION` is not started;
  `<LaunchNotice>` explains it.
- Comfort changes only hint timing here; the move count is always 15 so the same seed is the same contest.
- The run ends when `movesLeft === 0` or the status leaves `playing`, after the last steps settle.
  Score = `state.score`. No finale.
- `submitRun({ gameId, variantId: 'tide15', seed, rulesVersion: RULES_VERSION, score, durationMs, comfort,
  context, detail: { bestMove, longestChain }, runId })`, with `runId = newId()` made when the run starts and kept in
  the saved board, so sending a finished run a second time after a reload counts once. `durationMs` counts unpaused play time only.
  `bestMove` = the largest `tally.points` of a single move; `longestChain` = the largest `tally.chains`.
- Daily and challenge runs are saved after every move and can only be resumed, never restarted (4.2 does not
  apply; each context has its own saved run, section 5.4).

### 4.8 New-element tips

`levelElements(level)` builds a throwaway state and reports which of these the level contains:
`current`, `sand`, `deep-sand` (a sand value of 2), `barnacle`, `tangle`, `anchor`, `holes`, `six-glass`
(`glasses === 6`). `ELEMENT_INTRO` maps each element to the first campaign level containing it, computed once
(lazily) by scanning `VOYAGE_LEVELS`. The intro of exactly that level shows the element's tip card. The three
specials get tips on fixed early levels: Wave on level 2, Whirlpool on level 4, Moonstone on level 7.

### 4.9 "What was left" line

When an attempt runs out of moves, `remainingText(state)` names the nearest unmet objective, using
`state.progress[i]` against `level.objectives[i]`:
score → "1,200 points short" · collect → "4 teal glass to go" · clear-sand → "3 sand tiles to go" (count the
cells with sand) · sink-anchors → "1 anchor still afloat" · crack-barnacles → "2 barnacles left".
With several unmet objectives, show the one with the smallest remaining fraction. If nothing can be computed,
show no line.

### 4.10 Edge cases

| Case | Behaviour |
|---|---|
| Both partners clear the same frontier level at once | Both progress documents are kept; the level is paired at once; the ledger settles once (4.4) |
| I replay a cleared level and score lower | Nothing changes; the outro shows this run's stars and "Your best stays 3 ★" |
| Same member on two devices, both offline, clears the same level | Last write wins on that one document; a later run repairs it. Accepted |
| Partner clears level `n` while I am mid-attempt on it | My attempt continues; my clear then pairs the level |
| The helper's third move triggers a reshuffle or a current shift | Normal kit behaviour, all inside the replay |
| The requester starts a fresh attempt and clears the level before the wheel returns | The returned board is still offered; taking it replaces the saved board as usual |
| The helper opens a rescue that the author cancelled seconds ago | The `ifRev` write conflicts; the helper sees "Sam sailed on without it" |
| A `?challenge` link for a challenge that has drifted | The kit's drifted view; no board |
| The kit's rules version changes | Stars already earned stay. Saved boards and open rescues with another version are discarded quietly ("New tide charts arrived, so that board was set aside.") |
| The partner leaves the Raft or is not yet joined | Solo play continues; partner columns show the not-joined text |

---

## 5. Data model

All collections are namespaced `arcade-seaglass-voyage.*`. Ids use only `[A-Za-z0-9._-]`.

### 5.1 Overview

| Collection | Document id | Visibility | Write style |
|---|---|---|---|
| `.progress` | `L<5-digit level>.<memberId>` (for example `L00037.m_abc`) | shared | plain `db.set`, written only by that member |
| `.map` | `chart` (single document) | shared | compare-and-set only (`db.update`) |
| `.rescues` | `newId()` | shared | create: plain `db.add`; return, cancel, drift: `ifRev`; pass done and `seen`: plain `db.merge` |
| `.attempts` | `<memberId>.voyage`, `<memberId>.tide.<ctx>`, `<memberId>.help` | **private** to the author | plain `db.set`, debounced |

There is no channel traffic in v1. Presence is read-only (`usePresence()`), used for the bobbing boat.

### 5.2 Progress

```ts
interface ProgressDoc {
  level: number;
  member: MemberId;
  stars: 1 | 2 | 3;
  best: number;                 // best score on any clear
  comfort: ComfortLevel;        // comfort of the run that set the current stars
  helped: boolean;              // that run used a returned wheel
  firstAt: number;              // now() of the first clear
  bestAt: number;               // now() of the last improvement
  rv: number;                   // RULES_VERSION of the last improvement
}

export interface ClearRun { stars: 1 | 2 | 3; score: number; comfort: ComfortLevel; helped: boolean; at: number; rv: number; }
export function mergeProgress(prev: ProgressDoc | undefined, level: number, member: MemberId, run: ClearRun): ProgressDoc;
```

`mergeProgress`: `stars = max`, `best = max`. `comfort` and `helped` come from the run when it raised the
stars, or tied the stars with a higher score; otherwise they stay. `firstAt` is kept from `prev`. `bestAt` and
`rv` change only when stars or best improved. If nothing improved, no write is made.

### 5.3 Map ledger

```ts
interface MapDoc { v: 1; furthest: number; paired: number; chapters: number; }
// absent document === { furthest: 1, paired: 0, chapters: 0 }
```

Written only through `db.update` (compare-and-set with retry). Every field only rises. See 4.4.

### 5.4 Rescues and attempts

```ts
type RescueStatus = 'open' | 'returned' | 'done' | 'cancelled' | 'drifted';

interface RescueDoc {
  kind: 'wheel' | 'pass';
  level: number;
  from: MemberId;               // the author (requester)
  status: RescueStatus;         // wheel: open → returned | cancelled | drifted;  pass: open → done | cancelled | drifted
  createdAt: number;
  expiresAt: number;            // createdAt + RESCUE_TTL_MS
  note?: string;                // ≤ 80 chars
  // wheel only
  rv?: number;                  // RULES_VERSION at send time
  before?: string;              // serializeState, under 1 KB
  moves?: Move[];               // the helper's counted moves, 1..3
  after?: string;               // serializeState after those moves
  won?: boolean;                // the helper's moves cleared the level
  backNote?: string;            // ≤ 80 chars
  returnedAt?: number;
  seen?: boolean;               // the author took the board back
  // pass only
  doneBy?: MemberId;
}

interface AttemptDoc {          // private; one per member per slot
  slot: 'voyage' | 'tide';
  level?: number;               // voyage only
  context?: RunContext;         // tide only: free | daily | challenge
  seed: number;
  rv: number;
  comfort: ComfortLevel;
  state: string;                // serializeState
  activeMs: number;             // unpaused play time so far
  wheelUsed: boolean;
  rescueId?: string;            // set while this board is moored
  helped: boolean;
    bestMove: number;
  longestChain: number;
  runId?: string;               // tide only: made at the start, passed to submitRun
}

interface HelpDraftDoc { rid: string; moves: Move[]; }   // private; id `<memberId>.help`
```

- Attempt ids: `<memberId>.voyage`; `<memberId>.tide.free`, `<memberId>.tide.d-<raftDay>`,
  `<memberId>.tide.c-<challengeId>`. Created with `{ private: true }`.
- Attempt saves are plain optimistic writes, debounced to at most one every 2 seconds, and flushed
  immediately on pause, `visibilitychange`, route change, a clear, or running out of moves.
- An attempt document is deleted when its run ends. Stale `tide.d-*` documents (older than two Raft days) are
  deleted when the lobby mounts.
- A rescue document is about 2 KB at most (two packed states, three moves, two notes).

### 5.5 Settings (platform services, not collections)

| Key (`useMySetting`) | Default | Meaning |
|---|---|---|
| `arcade-seaglass-voyage.hint` | `true` | Idle hint allowed |
| `arcade-seaglass-voyage.seenFurthest` | `1` | Last frontier my chart animated to |
| `arcade-seaglass-voyage.seenPaired` | `0` | Paired count my chart has stamped |
| `arcade-seaglass-voyage.seenChapters` | `0` | Chapter cards I have been shown |
| `arcade-seaglass-voyage.replayFast` | `false` | Rescue replays at double speed |

Comfort is stored by `arcade-kit` (`useComfort`), not here.

---

## 6. Content needed

The level layouts themselves are `arcade-seaglass-kit` content (`VOYAGE_LEVELS`). This module writes the chart
dressing and all copy. Everything is freshly written, warm, lightly witty, gender-neutral, PG, and avoids the
words lives, game over, lose, fail and streak.

### 6.1 Islands (`content/chapters.ts`) — 10 entries plus Open Sea

```ts
interface Chapter {
  name: string; blurb: string;            // blurb ≤ 70 chars, shown on the banner
  arrival: string;                        // ≤ 110 chars, shown on the chapter card
  landmark: 'jetty' | 'kelp' | 'stair' | 'lighthouse' | 'arch' | 'lanterns' | 'garden' | 'reef';
  tint: 'primary-soft' | 'play-soft' | 'shell-soft' | 'pearl-soft' | 'accent-soft' | 'cove-soft'
      | 'together-soft' | 'adventure-soft';
}
```

Blurbs are flavour only; they must not promise a specific mechanic, because the level set belongs to the
kit. If the kit ships more chapters than there are entries, extra islands are named "Uncharted Isle 11", …

Examples (the builder writes all ten):

| # | Name | Blurb | Arrival line |
|---|---|---|---|
| 1 | Pebble Landing | Where every voyage starts: shallow, sunny, forgiving. | "Feet wet, pockets full of glass. Not a bad first day at sea." |
| 2 | Kelpwick Shoals | Green water, slow tides, something always tickling your toes. | "The kelp waved you through. It does that for people it likes." |
| 3 | The Sandbar Stair | A staircase the tide builds and unbuilds twice a day. | "Top of the stair. The view is mostly more sea, and it is lovely." |
| 4 | Barnacle Row | A crusty old harbour wall with opinions. | "The barnacles have agreed to let you pass. Grudgingly." |
| 5 | Anchor Deep | Dark, calm water. Things sink here on purpose. | "Somewhere below, a great many anchors are having a rest." |
| 6 | Lantern Rocks | Somebody keeps these lit. Nobody knows who. | "The lanterns flickered twice as you left. Probably a goodbye." |
| 7 | Whistling Arch | The wind plays one note here, very confidently. | "You sailed through the arch and the note changed. Just for you two." |
| 10 | Moonwake Reef | The last island before the map runs out of ink. | "The chart ends here. The sea, happily, does not." |

Open Sea: banner "Open Sea", blurb "No islands, no edges. Just the two of you and the tide."

Landmarks are eight small code-drawn SVG components (about 30 lines each), reused and tinted.

### 6.2 New-element tips (`content/copy.ts`) — 11 entries

Structure: `{ element, title, body }`, body ≤ 140 characters, one idea each. Examples:

| Element | Title | Body |
|---|---|---|
| `wave` | Waves | "Line up four and you get a Wave. Set it off and it washes a whole line clean." |
| `whirlpool` | Whirlpools | "An L or T of five spins up a Whirlpool. It clears everything close to it." |
| `moonstone` | Moonstones | "Five in a row makes a Moonstone. Swap it with any glass to collect every piece of that colour." |
| `current` | The current | "See the marked row? It slides one tile every few moves. Plan a move ahead and let it help." |
| `sand` | Sand | "Match on top of sand to brush it away. Clear it all to finish." |
| `barnacle` | Barnacles | "Barnacles do not move. Match right next to them to crack them off." |
| `tangle` | Tangles | "Tangled glass is stuck in kelp. Match it once to free it." |
| `anchor` | Anchors | "Anchors want the seabed. Clear what is under them and down they go." |

### 6.3 Short lines

| Set | Quantity | Examples |
|---|---|---|
| Out-of-moves lines | 10 | "The tide went out a touch early." · "That board was being difficult on purpose." · "Nearly. The sea respects the effort." · "Fresh board, fresh luck." |
| Outro, one star | 6 | "Cleared, and that is what counts." · "Across in one piece." |
| Outro, two stars | 6 | "Tidy sailing." · "The gulls are impressed. They rarely are." |
| Outro, three stars | 6 | "Flawless. Somebody frame this board." · "Three stars and not a ripple wasted." |
| Wheel request presets | 6 | "Fresh eyes, please." · "That anchor will not budge." · "Find me a Whirlpool?" · "I trust you completely." |
| Wheel return presets | 6 | "Left you a Wave on the right." · "The sand is nearly gone." · "Go get it." · "I may have made it worse. Lovingly." |
| Pass presets | 4 | "This one has your name on it." · "Tag, you are it." |
| Moored lines | 4 | "Your board is in good paws." · "Moored with Sam. No rush." |
| How-to steps (`HowToStep[]`) | 6 | "Swap two neighbours to line up three." · "One chart for two: clear a level and it opens the next for you both." · "Stuck? Pause and ask for a paw." |

All lines that mention the partner take their display name as a parameter; none assume anything about them.

### 6.4 What this module needs from the bundled level set

The feature works with whatever `VOYAGE_LEVELS` contains. For the campaign to feel right, these are requested
of the kit owner (section 11.4): about 120 levels; level 1 nearly impossible to miss; new elements arriving
in the first island roughly every other level (Wave by 2, Whirlpool by 4, the current by 5, sand by 6,
Moonstone by 7); in each island about three `choppy` levels (slots 4, 8 and 11 as a guide) and never two
choppy levels in a row; the twelfth level of each island a generous `rolling` send-off.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (all through `rewardMoment`; amounts and daily caps belong to the platform)

| Moment | When | Who triggers it |
|---|---|---|
| `run.first-of-day` | Every campaign clear (the kit pays it once per game per day) | The clearing phone |
| `coop.win`, key `paired-<n>` | The ledger's `paired` count rises (first of the day gives a Pearl) | Each partner's own phone, once per value it sees (4.4) |
| `coop.milestone`, key `chapter-<c>` | An island is finished (one per chapter; one grant for the couple) | Whichever phone gets there first |
| `gift.solved` | A wheel rescue is sent back | The helper's phone, after the compare-and-set succeeds |
| Tide 15 | Everything inside `submitRun` | The kit |

No reward depends on comfort, on stars, or on who was faster. An unsuccessful attempt costs nothing.

**Notifications** (event-driven only; every one has a key so it is sent once and can be cleared)

| Event | To | Title / body | Kind | Key | Cleared when |
|---|---|---|---|---|---|
| Wheel requested | partner | "Mara needs a paw on Level 37" / the note, or "Three free moves on their exact board." | `turn` | `…:wheel:<rid>` | returned, cancelled or drifted |
| Wheel returned | author | "Sam took the wheel on Level 37" / the return note, or "Watch what they did." | `gift` | `…:wheel-back:<rid>` | the author takes the board |
| Level passed | partner | "Mara passed Level 37 to you" / the note | `nudge` | `…:pass:<rid>` | done, cancelled or drifted |
| Passed level cleared | author | "Sam cleared Level 37" / "The way is open." | `info` | `…:pass-done:<rid>` | opened |
| Island finished | partner | "Kelpwick Shoals, charted together" | `info` | `…:chapter:<c>` | opened |

Links use `link('arcade-seaglass-voyage', …)` to `/rescue/<rid>`, `/level/<n>` or `/map?focus=<n>`. There are
no reminders, no "your partner is waiting", and no notification for ordinary clears or for stars.

**Activity feed** (`activity.post`, text is a predicate)

- Routine, at most one per Raft day, key `arcade-seaglass-voyage:day:<day>`; whichever happens first that
  day posts: "cleared Level 38 on the Sea Glass Voyage" or "took the wheel for Mara on Level 37".
- Milestone, always posts, `together: true`, key `…:chapter:<c>`: "charted Kelpwick Shoals on the Sea Glass
  Voyage, together".
- Tide 15 result cards are posted by the kit.
- Feed text never mentions attempts, time played, or stars lower than the partner's.

**Stats** (`stats.record('arcade-seaglass-voyage', …)`)

- Each campaign clear: `{ result: 'done', score, vs: 'solo', mode: 'voyage' }`.
- Each wheel returned: `{ result: 'done', vs: 'partner', mode: 'rescue' }` (helper's phone).
- Joint records via `submitCoopRecord`: `levels-charted`, `paired-levels`.
- Shown in the feature itself (derived from progress, no extra storage): stars per partner, three-star
  count per partner, paired count, islands charted.

---

## 8. Juice and delight

- **Chart.** Water shimmer behind the route (CSS gradient drift, paused under reduced motion). The boat sails
  node to node with a small wake; the frontier ring pulses slowly. A new paired pin drops in with a squash,
  the knot ties itself, `sfx.play('pearl')` and `haptics.success()`.
- **Boats.** Idle bob; when both boats share a node, a rope joins them and both otters hold paws. The
  partner's otter sleeps (eyes closed) while they are offline and wakes with a small stretch when they appear.
- **Play.** Cascade pops use the board kit's pitch ladder. My HUD otter cheers on a chain of three or more
  and on any special made, and looks sympathetic for a moment when moves run out.
- **Star meter.** Each threshold crossed mid-level gives a small star flash and `sfx.tone` one step higher.
- **Outro.** Stars pop in 250 ms apart with rising tones; three stars fire `celebrate('stars')`. A granted
  Pearl fires `celebrate('pearls')` and `floatText('+1', …)` on the wallet line.
- **Island finished.** `celebrate('confetti')`, a flag runs up the landmark, both otters high-five on the
  chapter card.
- **Take the wheel.** Sending: the board shrinks into a bottle that floats off the top of the screen
  (`sfx.play('whoosh')`). Replay: the partner's paw marker taps the two tiles before each move; the partner's
  otter peeks in from the HUD corner while their moves play. Returned boards arrive with `sfx.play('notify')`.
- **Tide 15.** The moves pill ticks (`sfx.play('tick')`) on the last three moves.
- Every sound has a visual twin; haptics never carry information; shakes use `shakeSpec` and respect calm
  effects.

---

## 9. Accessibility and settings

- Every level node, boat and control is a real `<button>` with a full text label (state, both partners'
  stars, paired, choppy). Chart nodes are reachable in level order.
- Stars are never colour-only: mine are always the left half-ring and the left column, with initials beneath.
- "Choppy water" is a glyph plus a text label, in the intro and in the node's label.
- Board accessibility (tap-then-tap as an alternative to swiping, token glyphs) comes from `SwapBoard`.
- Rescue replay has a text caption per move for screen readers and reduced motion: "Sam swapped two tiles in
  row 3 and cleared 5 glass, making a Wave." (built from the move's steps: counts of `clear` cells and any
  `special` steps).
- Reduced motion (`useReducedMotion()`): no boat travel or pin drop animation (they appear in place), no
  water shimmer, the replay runs with cross-fades, celebrations become a static badge.
- Text scales to 200% without horizontal scrolling; the intro and outro columns stack vertically below
  340 px of available width.
- Touch targets are at least 44 px; primary actions sit in the thumb zone.
- Settings (pause sheet and lobby): idle hint on or off; rescue replay speed normal or fast; comfort level
  via the kit's picker. Sound, haptics and motion follow device preferences.
- Copy never frames comfort, hints or rescues as weakness: comfort is described by what it changes; a rescue
  is "a paw".

---

## 10. Acceptance checklist

1. A new Raft sees Level 1 open, everything else locked, both boats at Level 1; tapping a locked node
   explains how it opens.
2. A level can be played from intro to outro; the intro shows objectives, the move count with the comfort
   adjustment spelled out, and the current's row when the level has one.
3. Clearing a level writes only my progress document, awards 1–3 stars by the fixed thresholds, and opens the
   next level on **both** phones within two seconds while both are online.
4. Clearing a level offline opens the next level on that phone immediately; after reconnecting, both phones
   agree and the ledger shows the right `furthest`.
5. Both partners' stars appear side by side on the node, the intro and the outro, mine always on the left.
6. When both partners have cleared a level it shows the gold paired pin on both phones; the day's first new
   pairing grants exactly one Pearl even if both phones settle at the same moment, and each partner's wallet gets
   the 5 Shells once: the settling phone at the settle, the other when it next shows the chart.
7. Replaying a cleared level never lowers stars or best score.
8. Comfort changes the move count (calm +5, rolling 0, choppy −3, never below 6) and hint timing only; star
   thresholds are identical at every comfort level; the partner's comfort icon is visible next to their stars.
9. Running out of moves shows "Tide's out" with a new board available within 300 ms of tapping "Dip again";
   nothing is stored about the attempt and no counter of attempts exists anywhere.
10. Leaving or backgrounding mid-level and returning (including a full reload) resumes the exact board.
11. Finishing an island shows the chapter card on both phones (once each), posts one feed moment and grants
    the milestone reward once.
12. `tide15`: a free run ends after exactly 15 counted moves and shows `<ResultsScreen>`; a `?daily` link and
    a `?challenge` link play the kit's seed, cannot be restarted, survive a reload, and submit once.
13. Take the wheel: the helper sees the requester's exact board, can make at most three counted moves and
    none after a clear; the returned board has the same `movesLeft` as when it was sent.
14. The requester sees a replay of exactly the helper's moves and continues from the returned board; a wheel
    can be requested only once per board.
15. Cancelling a wheel request, the request drifting after 72 hours, and a helper sending back after a cancel
    all end kindly with no orphaned inbox items.
16. Pass the level: the partner sees the flag and the inbox item; when anyone clears the level the pass
    closes and, if it was the partner, the author is told once.
17. With no partner joined, the whole campaign and Tide 15 are playable; rescue options show `PartnerGate`.
18. After the last bundled level, Open Sea levels are generated identically on both phones and the chart
    keeps extending.
19. Both themes look right at 360 px and 430 px; no horizontal scroll; no network requests other than `/api`;
    no writes outside `arcade-seaglass-voyage.*` except through kit and platform services.
20. **Two-phone scenario** (`e2e.play.mjs`, phones A and B, using the dev-only autoplay seam of 11.3):
    - A taps "Sail on", dips in, autoplays Level 1 to a clear (retrying with "Dip again" if needed). A's outro
      shows stars; B's chart shows Level 2 open and A's half-ring on Level 1.
    - B clears Level 1. Both charts show the gold paired pin and the wallet gains one Pearl.
    - A starts Level 2, makes one move, pauses, asks for a paw, sends the board with a preset note.
    - B sees "needs a paw" in the lobby panel, opens it, autoplays three moves, sends it back with a note.
    - A opens the return, the replay plays three moves, A takes it from here with the same moves left as
      before sending.
    - A opens `/tide`, autoplays 15 moves and reaches the results screen.
    - Screenshots: chart, intro, play, outro, helper view, replay view, both themes of the chart.

---

## 11. Build notes

### 11.1 Size and order

Size L, roughly 2,400–2,900 lines including tests and content. Build in this order; stop cleanly after any
step and list what is missing in `README.md`:

1. Pure logic with tests (`logic/*`).
2. Data hooks and `settle`.
3. Level screen (intro, play, out of moves, outro) on the campaign.
4. Chart and lobby.
5. Tide 15.
6. Rescue: pass, then take the wheel.
7. Open Sea, chapter card polish, the remaining juice.

### 11.2 Suggested files

```
src/features/arcade-seaglass-voyage/
  feature.ts            manifest: id, title 'Sea Glass Voyage', tagline 'One sea chart, sailed by two', one emoji icon
  App.tsx               routes, deep-link redirects, mounts useSettle()
  README.md, e2e.play.mjs
  logic/constants.ts
  logic/levels.ts       levelFor, chapterOf, slotOf, lastLevelOf, adjustMoves, levelElements, ELEMENT_INTRO
  logic/stars.ts        starsFor, mergeProgress
  logic/chart.ts        deriveChart, raiseLedger, node geometry (nodeXY)
  logic/rescue.ts       canAskWheel, canPass, helpMove, addHelpMove, replayRescue, isDrifted
  logic/attempt.ts      newAttempt, applyAttemptMove, pack/unpack of AttemptDoc, remainingText
  logic/tide.ts         tide run reducer, isTideOver, tideDetail
  logic/*.test.ts       next to each file
  data/store.ts         collection names and ids, useChart, useAttempt, useRescues, recordClear, settle, rescue writes
  content/chapters.ts, content/copy.ts
  screens/Lobby.tsx, ChartStrip.tsx, BoardsWaiting.tsx
  screens/MapScreen.tsx, map/Segment.tsx, map/LevelNode.tsx, map/Boat.tsx, map/Landmarks.tsx, ChapterCard.tsx
  screens/LevelScreen.tsx, level/Intro.tsx, level/Play.tsx, level/Outro.tsx, level/OutOfMoves.tsx, level/StarMeter.tsx
  screens/RescueSheet.tsx, RescueScreen.tsx, rescue/HelperView.tsx, rescue/ReplayView.tsx
  screens/TideScreen.tsx
```

Kit types are imported only from `@/kits/arcade-kit`, `@/kits/arcade-board-kit` and
`@/kits/arcade-seaglass-kit`. No other feature is imported.

### 11.3 Pure-logic units that need unit tests

- **Unlock rules** (`deriveChart`): empty Raft; my clear opens the next level; the partner's clear opens it
  for me; `map.furthest` ahead of progress (helper win) is honoured; Open Sea cap on and off; boat levels.
- **Pairing rules**: paired only when both documents exist; `pairedCount`; `chaptersDone` at the 12th level
  and with a short last island.
- **Progress merge when both clear the same level offline**: two members' documents coexist and pair;
  `mergeProgress` keeps maxima independently, keeps `firstAt`, makes no write when nothing improved.
- **Ledger** (`raiseLedger`): raise-only, returns `undefined` when nothing to raise, correct `diff`; two
  phones settling the same target produce effects exactly once (simulate two sequential calls).
- **Star thresholds** (`starsFor`): not won → 0; cleared below `stars[1]` → 1; boundaries inclusive;
  unsorted thresholds tolerated.
- **Comfort** (`adjustMoves`): +5, 0, −3, floor of 6.
- **Rescue move cap** (`helpMove`, `addHelpMove`): an invalid swap is not counted and leaves the state
  untouched; the fourth move is rejected; no move after a clear; `movesLeft` after 1, 2 and 3 helper moves
  equals the value sent; `replayRescue` reproduces `after` byte for byte and reports a mismatch.
- **Rescue lifecycle**: `canAskWheel` and `canPass` truth tables; `isDrifted` at the 72-hour boundary.
- **Tide 15**: ends after exactly 15 counted moves; invalid swaps do not count; `bestMove` and `longestChain`.
- **Levels**: `chapterOf`, `slotOf`, `lastLevelOf`; `levelFor` beyond the campaign is deterministic for a
  given `n`; `ELEMENT_INTRO` picks the first level containing each element.

Kit functions are used for real in these tests (they are pure). Until the kit lands, write the tests against
the kit's published types and re-run them when it does (PLATFORM working rule 10); do not stub kit files.

**Dev-only test seam** for `e2e.play.mjs`: when `import.meta.env.DEV`, the play, helper and tide screens
register `window.__sgv = { autoplay(maxMoves?: number): Promise<void>, peek(): { movesLeft, score, status } }`.
`autoplay` feeds `botMove(state, rng, 1)` through the same `onMove` path a finger uses and waits for the
steps to settle. It is not present in production builds.

### 11.4 Bindings to the kits and platform (checked)

1. **Campaign levels are not catalog variants**, so a campaign clear does not go through `submitRun` or
   `<ResultsScreen>`; the outro replaces them and rewards go through `rewardMoment`. Only `tide15` uses
   `submitRun`. This is the one deliberate departure from module contract rule 1.
2. `applyMove` on an illegal swap returns the unchanged state with a first step of type `invalid`.
3. The winning `applyMove` includes the leftover-moves finale and its points in `state.score`.
4. `withExtraMoves(state, 1)` lends the helper's move. Never spread `SgState` by hand.
5. `serializeState` output is self-contained (includes the level) and deterministic, so equal states produce
   equal strings.
6. `generateLevel(index, seed)` is deterministic. Generate the frontier and the next level in an idle callback and
   show a short "charting…" state on the intro if a level is asked for sooner.
7. `state.progress[i]` counts progress toward `level.objectives[i]` (used only by `remainingText`).
8. `rewardMoment('run.first-of-day')` de-duplicates per game per day inside the kit.
9. `notify.clear(key)` clears an inbox item for the Raft whichever partner calls it.
10. Launch parameters come from `useArcadeLaunch`; this module never touches `window.location`.

Requests for other owners (file under `docs/requests/` when building, per PLATFORM rule 1): the level-set
shape in 6.4 for the seaglass kit owner; the `tide15` catalog row (points, higher, daily and duel, no ghost,
about 90 seconds) for the arcade-kit owner, which the overview already lists.

### 11.5 Risks

- **Kit changes.** All rules contact with the kits goes through `logic/*` and `data/store.ts`; keep it that way.
- **Offline plus compare-and-set.** Unlock is derived from progress precisely so play never waits for the
  ledger; only once-only effects wait for a connection. Keep it that way.
- **Chart performance.** Up to about 130 buttons plus SVG is fine; mount only nearby segments so deep Open
  Sea charts stay light. No per-frame React state for bobbing: use CSS animation.
- **Replay fidelity.** Replays are recomputed from moves; any nondeterminism in the kit shows up here first.
  The byte comparison with a silent fallback keeps the feature safe.
- **Saved-board writes.** One debounced private write per couple of seconds is cheap; never write per
  animation step.

### 11.6 v1 versus later

**v1 — must have:** lobby, chart with boats and pins, level play with intro and outro, shared unlock,
per-partner stars, paired pins and the paired Pearl, island milestones, comfort levels, saved boards, Tide 15
for free play, the Daily Dip and challenges, all rewards, notifications, feed posts and stats listed for
these.

**v1 — next (specified above; build in the same session if time allows, in this order):** pass the level,
take the wheel with replay, Open Sea, `BoardsWaiting` polish, a small home-screen `Widget` ("Level 38 · one
board waiting").

**Later:**

- Island story snippets: a short illustrated note unlocked per island, co-signed by both otters.
- Weekend levels: a pair of special levels each weekend that only pair up, never gate.
- Two-hand co-op levels where each partner is the only one who can create a particular special.
- A tow after running out of moves: send the settled board for three free moves instead of starting again.
- Live cheering: when both are online, emoji cheers appear on the other's board.
- Gifted helpers (hint or shuffle in a bottle) and partner-authored levels.
- A voyage log: a scrollable keepsake of islands charted and the notes exchanged in rescues.

---

## 12. Changes

Corrections made after the kits landed; check these against code already written.

1. **Pairing pays both partners (4.4, 7, acceptance 6).** The settling phone alone was paid before. Add the keyed
   `coop.win` call where the chart compares `map.paired` with `seenPaired`; the keys already in use stay the same.
2. **Chapter effects repair themselves (4.4).** Each phone repeats the keyed feed post and milestone from `seenChapters`.
3. **Every `rewardMoment` here has a `key`** except `run.first-of-day`.
4. **Launches (3, 3.7, 4.7)** use `useArcadeLaunch` and `<LaunchNotice>`.
5. **`helpMove` (4.5)** uses the kit's `withExtraMoves`.
6. **Tide 15 (4.7, 5.4)** carries a `runId` from start to `submitRun`.
