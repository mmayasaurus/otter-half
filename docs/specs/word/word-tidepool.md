# Tidepool — `word-tidepool`

Feature · size L · priority 1 · domain `word-` (the Word Shore)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `ui`, `fx`,
`gamekit`, `services`, `live`, `nav`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6).
The kits and the Live kit are built; calls quoted here follow their real `index.ts`, `README.md` and
`docs/api/live.md`. "Changes" at the end says what moved since the first version.

"Common word" in this spec means a word in `solveGrid(...).common`: an expected everyday word (the kit's common and
familiar tiers) of **4 or more letters**. Three-letter words are legal in the Pool board and score, but they never
count toward stars, "Still out there", dimming or a full clear.

Manifest: `id: 'word-tidepool'`, `title: 'Tidepool'`, `tagline: 'Trace words in a pool of letters: race, echo
or clear it together'`, `icon: '🌊'`, `keywords: ['word hunt', 'letters', 'trace', 'race', 'co-op']`,
`needsPartner: false` (practice works unpaired).

---

## 1. Summary and fantasy

The tide has gone out and left a rock pool full of letters. Both otters lean over the edge and trace words
through neighbouring letters with a paw before the water comes back. You can race each other on the same
pool (words you both spot either cancel out or ring twice), race the trail your partner left earlier, or
empty the pool together over a day. The fun for two is in the reveal: seeing which words you both reached
for, which one only your partner saw, and the nine-letter monster that swam past you both.

The couple twist: the same finds mean opposite things depending on the style you picked. In **Clash** you
are rewarded for thinking differently; in **Echo** for thinking alike; in **Clear the Pool** you stop
competing and share one net.

---

## 2. Modes and two-player model

### 2.1 The three choices made at setup

| Choice | Options | Notes |
|--------|---------|-------|
| Board | **Pool** 4×4 · **Lagoon** 5×5 | Section 4.1 |
| Style | **Clash** · **Echo** · **Clear the Pool** | Clash and Echo are versus; Clear the Pool is co-op |
| Way to play (Clash and Echo only) | **Live** · **Ghost** | Plus **Solo practice**, which sits outside sets |
| Length (Clash and Echo only) | **Single pool** · **Best of three** | A "set" is 1 or 3 boards |

### 2.2 One round engine underneath

Every versus board is the same thing: *each partner plays the same stored grid on a clock of the same
length, their found list is sealed until both have played, and their run is recorded as a ghost.* The ways
to play differ only in when the two clocks start:

- **Live** (overview model D, realtime race): both online; a ready check and one synced countdown start both
  clocks at the same server instant. During the round you see your partner's raw score and word count tick
  up, never their words.
- **Ghost** (model F, ghost race): each partner taps Start whenever they like. Whoever plays second races
  the first player's recorded run on the same-length clock; a ghost bar shows the ghost's raw score at the
  same elapsed time. Whoever plays first "sets the pace" and sees no ghost.
- A Live board that one partner misses (dropped connection, closed app) automatically becomes a Ghost board
  for that partner. Nothing is lost and nothing has to be converted.

**Clear the Pool** (model E, co-op shared state) is a persistent pool with one shared found-list. Each word
can be claimed once (compare-and-set). Both partners may be in it at the same time or hours apart.

**Solo practice** is a fresh private board, timed or calm, with no partner data involved. It works offline.

### 2.3 What each partner sees

| Moment | Partner who acts | The other partner |
|--------|------------------|-------------------|
| A starts a Ghost set and plays pool 1 | Plays 120 s, then sees their own list and raw score, "Sealed until Robin plays", and can go straight on to pool 2 | Inbox item "Sam left a ghost in the Tidepool"; lobby card "Race it" |
| B races the ghost | Sees the ghost bar creep along; at the end the full reveal plays at once | Inbox item "Results are in"; the reveal plays when they open it |
| Live round | Identical on both phones: countdown, grid, own found list, partner's score chip | Same |
| Co-op pool, both present | Words claimed by the partner appear in the shared list within about a second and their path flashes on the grid in the partner's colour | Same |
| Co-op pool, one present | Finds words, spends their dive time, leaves; pool stays open | Lobby card "Dip in" with the stars so far |

### 2.4 When the partner is away (never a dead end)

From the lobby, with the partner offline, a player can always do at least one of:

1. **Leave a ghost**: start a Ghost set and play any or all of its boards now.
2. **Race a waiting ghost**: play a board the partner has already played.
3. **Add to the open co-op pool** (untimed in calm mode, otherwise a 5-minute personal budget).
4. **Practise** on a fresh seed (also offline).

Every waiting state (`SealedWaiting`) lists three actions: Practise here, the next pending Tidepool item if
any (otherwise the next pending word turn), and today's Tide Table (`link('word-tide-table', '/')`, hidden if
the registry has no such feature). A set that stays sealed for 72 hours can be banked as a solo result
(4.12), so rewards never depend on the partner.

Not paired yet (`usePartner() === null`): only Practise is enabled; the other setup options sit behind
`PartnerGate`.

---

## 3. Screens and flows

Routes are inside `/f/word-tidepool`. All screens use `Screen` from the UI kit; all controls sit in the
lower two thirds; nothing scrolls horizontally at 360 px.

| Route | Screen |
|-------|--------|
| `/` | Lobby |
| `/new` | Setup (also openable as a sheet from the lobby) |
| `/set/:setId` | Set hub |
| `/set/:setId/b/:n` | Play (versus board `n` = 1..3) |
| `/set/:setId/b/:n/result` | Board result (the reveal) |
| `/live/:setId` | Live room (ready check for the next unplayed board) |
| `/coop/:poolId` | Clear the Pool (play) |
| `/coop/:poolId/result` | Clear the Pool (result) |
| `/practice` | Practice (setup, play and result in one route; `?board=pool|lagoon`) |

### 3.1 Lobby `/`

Purpose: show what is waiting, start something new, never leave the player with nothing to do.

Elements, top to bottom:

1. **Live banner** (only when the partner is sitting in a Live room): "Robin is waiting at the pool" with a
   **Join** button → `/live/:setId`.
2. **For you** (cards, most urgent first): a ghost to race ("Robin left a ghost · Mossy Hollow · Pool ·
   Clash · pool 1 of 3" → **Race it**); a reveal to watch ("Results are in · Mossy Hollow" → **See**); the
   open co-op pool ("Clear the Pool · ★☆☆ · 3:10 of your dive left" → **Dip in**).
3. **Sealed** (sets where I have played and the partner has not): "Sealed until Robin plays", with a quiet
   **Play the next pool** button when the set has more boards for me.
4. **Start**: primary button **New pool** (opens Setup), secondary **Practise**.
5. `VouchInbox` (from `word-play-kit`), only when there are asks for me.
6. **Records** strip: head-to-head sets (from `useStats`), my best raw score per board kind, most echoes on
   one board, best co-op clear percentage, longest word each.
7. **History**: the 10 most recent finished sets and pools (name, style, score line); tap opens the result.
8. Header action "?" opens `HowToSheet` (6.4). It opens by itself on the very first visit
   (`useHowTo('word-tidepool')`).

States: dictionary loading → the Start buttons show a shimmer and the label "Unpacking the dictionary…";
dictionary error → `EmptyState` "The dictionary didn't load" with **Try again** (`useDictionary().retry`).
Empty lobby → `EmptyState` with the pool illustration, "The pool is still. Stir it up." and the two Start
buttons. Offline → a small chip "Offline: practice and pools you've already opened still work".

### 3.2 Setup `/new`

Four segmented controls with a one-line explainer under each, in this order: Board, Style, Way to play,
Length. Way and Length collapse away when the style is Clear the Pool. Explainers:

- Pool: "4×4 · words of 3+ letters · 2 minutes". Lagoon: "5×5 · words of 4+ letters · 2½ minutes".
- Clash: "Words you both find cancel out. Think sideways." Echo: "Words you both find count double for both
  of you. Think alike." Clear the Pool: "One shared net. Empty the pool together."
- Live: "Both here now, one countdown." (shows "Robin isn't around right now" under it when presence says
  offline; still selectable). Ghost: "Play now; Robin races your trail later."

Primary button: **Fill the pool**. It creates the set (or the co-op pool) and navigates to the Live room,
the play screen for board 1, or the co-op screen. The last choices are remembered
(`useMySetting('word-tidepool.lastSetup', …)`). Disabled states with a reason line: more than 3 open versus
sets ("Three pools are already waiting. Finish one first."), an open co-op pool already exists ("There's
already a pool to clear" with a **Go to it** link), offline ("Shared pools need a connection to start.
Practice works offline."), not paired (`PartnerGate`).

### 3.3 Set hub `/set/:setId`

Purpose: the home of one set. Header: pool name, style and board chips, both otters with board wins between
them. Body: one row per board (1 or 3) showing my state for it:

| My state | Row shows | Button |
|----------|-----------|--------|
| `locked` (I have not finished the previous board) | padlock, "After pool n−1" | — |
| `ready`, partner has not played it | "Fresh water. You set the pace." | **Play** (Ghost) or **Ready up** (Live, partner online) |
| `ready`, partner has played it | "Robin's ghost is waiting" | **Race it** |
| `playing` (my clock is running) | live countdown | **Back to the pool** |
| `sealed` (I played, partner has not) | my raw score, "Sealed until Robin plays" | **My words** (own list only) |
| `revealed` | both scores, winner mark | **Watch** / **See again** |
| `bonus` (set already decided) | "Just for fun" | as above |

Footer: set verdict when decided; `SealedWaiting` actions when I am waiting; **Bank it as a solo run** when
the 72-hour rule applies (4.12). In a Live set with the partner offline the row button becomes **Play now
and leave a ghost**. Unknown `setId` → `EmptyState` "That pool has drained away" with a link to the lobby.

### 3.4 Play `/set/:setId/b/:n`

Layout (portrait, top to bottom):

1. **HUD row**: `RoundTimer` (left), my raw score in `font-display` (centre), opponent chip (right): Live →
   partner avatar, raw score and word count with a small bump on each tick; Ghost with a ghost → `GhostBar`
   labelled "Robin's ghost"; Ghost without one → "You set the pace". Board pips (● ○ ○) for a set of three.
2. **Trace preview**: the letters under the finger in uppercase, neutral colour (no validity colouring
   while tracing: that would be a free hint).
3. **Found list**: `FoundWordList layout="chips"`, newest first, two rows high, vertical scroll inside.
4. **Grid**: `TraceGrid mode="adjacent"`, square, width `min(viewport − 32 px, 360 px)`, round cells
   (Pool about 76 px, Lagoon about 60 px at 360 px wide). `qu` cell shows "Qu".
5. **Bottom bar**: **Swirl** (rotate the view a quarter turn, 4.2), **I'm done** (end early, confirm), and
   in tap mode the kit's confirm control.

Phases of this screen:

- **Curtain** (before Start): the grid is covered by kelp; shows board kind, style, clock length, "Robin's
  ghost is waiting" or "You set the pace", and the primary button **Start**. Text: "The clock doesn't pause
  once you start." Tapping Start runs a 3-second 3-2-1 and then lifts the curtain. In Live this phase is
  the shared countdown and has no button.
- **Playing**: as laid out above.
- **Time**: input locks, the tide covers the grid, the entry is submitted, then the screen replaces itself
  with the result route (`nav.go(..., { replace: true })`).

Reload or return while my clock is running → the screen resumes with my words so far (local draft) and the
true remaining time. Return after my clock ran out → the draft is submitted automatically and the result
route opens. Board already played by me → redirect to the result. Board `locked` → redirect to the hub.
Board document not in the cache and offline → "This pool hasn't reached your phone yet. Reconnect to
fetch it." with **Practise instead**.

### 3.5 Board result `/set/:setId/b/:n/result`

If the partner has not played: my own list (columns, with points and deep-find marks), my raw score, the
line "Sealed until Robin plays. The ones that got away surface then.", **Next pool** when the set has one,
and `SealedWaiting`. The partner's entry shows only as "not yet played" or "played" (`round.theirDone`).

When both entries are revealed, **the reel** plays once per device (then the static page is shown on
revisits; a **Replay** button repeats it):

1. **Pairs** (up to 6 s): each word both found slides in from both sides as two chips and meets in the
   middle. Clash: the two chips burst like bubbles, "±0". Echo: they ring and fuse into one glowing chip,
   "×2". The first 8 pairs animate one by one (350 ms each), the rest arrive together. Counter: "5 words
   clashed" or "5 echoes".
2. **Lists** (about 3 s): two columns, mine left and the partner's right (finder colour plus otter
   initial), unique words longest first with their points; both scores count up; verdict line (6.2).
3. **The ones that got away**: missed common words, longest first then A to Z; the longest one is drawn as
   an animated path on a mini grid (`TraceGrid disabled` with `highlights`). The first 12 are listed, with
   "Show all 31". Tapping any word anywhere on this page draws its path on the mini grid.
4. **Deep finds**: non-common words either partner found, each with its finder and a "first on the Raft"
   tag where `recordFind` returned `first: true`.
5. Asked words (4.10) with their vouch status, and `VouchInbox` for asks addressed to me.

**Skip** jumps to the static page. Reduced motion shows the static page directly. Footer buttons: **Next
pool** / **Ready for pool 2** (Live) / **Set result** / **Rematch** (same settings, new set) / **Back to
the shore**. In Echo the headline is the echo tier and joint total (4.3); the winner line is secondary.

### 3.6 Live room `/live/:setId`

`LiveLobby` from the Live kit: both otters at the pool edge, Ready toggles, the kit's "invite partner"
nudge, and a fallback button **Play it now and leave a ghost** (always visible; goes to the play screen in
Ghost fashion). The lobby is mounted only once the dictionary is ready and the board document for the next
board is in the local cache (a shimmer until then), so nobody can be ready without letters. When both are ready the
kit counts down by itself; when it reaches zero both phones move to the play screen with the clock running. After a board's result, **Ready for pool n+1** returns both here.

### 3.7 Clear the Pool `/coop/:poolId` and `/coop/:poolId/result`

Play layout matches 3.4 with these differences:

- HUD: star meter (three stars on a progress bar with ticks at 40 / 60 / 80 %), shared score, my dive
  clock ("3:10 left", hidden in calm mode), partner presence dot ("Robin is in the pool").
- A **Still out there** row: counts of unfound common words by length ("4 · 7   5 · 2   6 · 1"). Under it, in `ink-3`:
  "Three-letter words score too. They're just not on the list." (Pool board only).
- Found list is the shared list with finder attribution (`FoundWordList` with `by`).
- Cells that no unfound common word can pass through are dimmed (`TraceGrid dimmed`); they stay traceable.
- Before the first dip: a curtain with **Dive in** (or **Wade in** in calm mode, no clock).
- Buttons: **Swirl**, **Surface** (leave; the dive clock stops; come back any time), **I'm done**.

Result: stars, percentage, shared score, who netted how many words and points, the longest word, the ones
that got away, deep finds, and the pool's closing reason. While the pool is still open and I am done, the
same page shows provisional stars, "Robin still has 5:00", and **Close the pool** (4.8).

### 3.8 Practice `/practice`

Board picker (Pool / Lagoon), **Start** (timed) or **Wade in** (calm mode on this device). Play layout as
3.4 without an opponent chip. Result: my list, score, personal best mark, the ones that got away, deep
finds, **Another pool**, and (then-tier) **Send this pool to Robin** (4.9). The current practice run and
the last practice result are kept in local storage so a reload restores them.

---

## 4. Rules and mechanics

### 4.1 Boards

| | Pool | Lagoon |
|---|------|--------|
| Grid | 4×4 (16 cells) | 5×5 (25 cells) |
| Minimum word length | 3 letters | 4 letters |
| Clock (versus, timed practice) | 120 s | 150 s |
| Common-word band (words of 4+ letters, passed to the generator) | 35 to 90 (the kit's default) | 50 to 130 (wider than the kit's default of 80 to 180) |
| `plantLongWord` | false | true (a 7 or 8 letter common word) |
| Co-op personal dive budget | 300 s | 300 s |

Generation: `generateGrid(dict, rng, { size, minLength, band, plantLongWord })` from `word-puzzle-kit`,
which also guarantees at least one common word of 6+ letters and no denied word of 4+ letters. `q` only
ever appears as the single cell `qu`. Immediately after generating, the feature runs `solveGrid` once and
stores `commonCount` and `maxCommonScore` in the payload, so both phones use the same star thresholds even
on different builds. Solution lists are never stored. The Lagoon band is a starting value: if the puzzle
kit's golden tests show fewer than 1 in 4 candidate boards landing in it, widen the band rather than
raising the retry cap.

Each board gets a display name from `poolName(seed)` (6.3). Shared boards are created once with
`usePuzzle` / `ensurePuzzle('word-tidepool', key, generate, { kind, genVersion, dictVersion })` (create-if-absent,
only when the dictionary is ready); keys are `s.<setId>.<n>` and
`c.<poolId>`. Practice boards are generated locally from
`hashSeed('word-tidepool', 'practice', me.id, String(now()))` and never stored in shared documents.

### 4.2 Tracing and accepting a word

A trace is a path of cells in which each step moves to one of the up to 8 neighbours and no cell repeats.
`TraceGrid` produces paths by swipe (lift to commit) or tap-by-tap (tap neighbours in turn; tap the last
cell again or the confirm control to commit; tap the previous cell to step back; tap a non-neighbour to
start over). Both inputs are always active; there is no mode switch.

On `onCommit(path)`, in this order:

1. If the round is not in its playing phase, or `now() > endsAt + 250`, ignore.
2. `raw = wordFromPath(grid, path)`. If `null`, ignore silently. If the path has one cell, ignore silently.
3. `res = checkWord(dict, raw, { minLength, seen })` where `seen` is my accepted words this round (in
   co-op: every word in the shared list).
4. `too-short` → toast "Pool words need 3 letters." / "Lagoon words need 4 letters."
   `repeat` → toast "Already in the net." and the existing chip pulses.
   `unknown` → toast "Not in our dictionary." with `VouchPrompt` when `res.canVouch` and I have asked fewer
   than 3 words this round (4.10). No penalty for any rejection.
5. `ok` → accept: append `[word, elapsedMs]`, add `TRACE_SCORE(word.length)` to my raw score, mark the
   ghost recorder (`mark('w', points, rawScore)`: the third argument is the running total that `GhostBar` draws), persist the draft, send a Live tick if in a Live round, show a
   deep-find toast when `res.deepFind`, play the juice (section 8).

Word length is the number of letters, so a `qu` cell counts as two. Words longer than the loaded dictionary
covers (9+ letters with the default `core` scope) come back `unknown` and can be vouched like any other
word; if `word-kit` ships `dict-long`, load it for Lagoon rounds only.

**Swirl** rotates the *view* a quarter turn clockwise per tap. It changes nothing in the data: the feature
passes a rotated `cells` array to `TraceGrid` and maps committed paths back with
`unrotateIndex(size, i, quarterTurns)`. Paths stored or highlighted anywhere are always in original indices.

### 4.3 Scoring

`TRACE_SCORE` from `word-kit` (do not redefine it):

| Letters | 3 | 4 | 5 | 6 | 7 | 8 or more |
|---------|---|---|---|---|---|-----------|
| Points | 1 | 2 | 4 | 6 | 9 | 13 |

- **Raw score** = sum of `TRACE_SCORE` over my accepted words. This is the number shown during a round, in
  the partner chip and in the ghost bar.
- **Clash score** = sum over my words that the partner did **not** find. Shared words score 0 for both.
- **Echo score** = sum over my words, with words the partner **also** found counted double.
- "Shared" means the identical lowercase string in both lists, whatever paths were used.

Worked example on test fixture A (6.6). Sam: tide, sand, rock, road, soar, dine (raw 12). Robin:
tide, sand, pool, loop, poor, and (raw 11). Shared: tide, sand. Clash: Sam 8, Robin 7. Echo: Sam 16,
Robin 15.

Design note, intentional: the *margin* on a board is the same under both styles, because shared words add
the same amount to both sides. The styles differ in what the round feels like and what is celebrated.
Clash headlines the winner. Echo headlines the pair:

- **Echo tier** by number of shared words: 0 to 2 "Different currents" · 3 to 5 "Same tide" · 6 to 9
  "In tune" · 10 or more "One mind".
- **Joint total** = both Echo scores added; the Raft's best joint total per board kind is a record.
- The Echo result still names a "top finder" for the board (it is needed for sets), in smaller type.

**Board outcome:** the higher style score wins the board; equal scores are a **draw** (no further
tie-break; a draw is a good thing here and is celebrated as "In sync").

### 4.4 The clock

- All times come from `now()` (server-synchronised). Never `Date.now()`.
- Ghost and timed practice: tapping **Start** sets `startedAt = now() + 3000` (the 3-2-1) and
  `endsAt = startedAt + seconds × 1000`. Letters appear at `startedAt`.
- Live: `startedAt` is the Live kit's shared `startAt` (4.7); same formula for `endsAt`.
- The clock never pauses in versus play: not when the app is backgrounded, not on a call, not on reload.
  Coming back within the time simply continues. There is no restart and a board cannot be replayed.
- The last commit is accepted up to 250 ms after `endsAt` (a finger already lifting).
- `RoundTimer` warns from 10 s left (`warnAt` is in seconds; 10 is the kit's default).
- **I'm done** ends my round early after a confirm ("End with 0:42 left?"). The confirm can be switched
  off in settings.
- When my clock ends (or I end early) the round finalises: build the entry, `submit` it (sealed), save
  the ghost run, merge `submittedAt` into my run document and `played` into the set document, clear the
  draft. Order matters: entry first, ghost second.
- Recovery: if the app is opened after `endsAt` with a draft present, finalise from the draft with
  `endedBy: 'recovered'`. If my run document exists but there is no draft on this device (another device,
  cleared storage) and time is up, submit an empty entry with `endedBy: 'recovered'` only after the player
  confirms "Your clock on this pool has run out. Seal it with what was saved (0 words)?"; if time remains,
  continue with an empty list. First entry to be submitted wins; a second submit is a no-op.

### 4.5 Sets

A set has 1 or 3 boards, played in order per player: board `n + 1` unlocks for me when I have submitted
board `n`. I never need the partner to move on.

Standing, computed by the pure function `setStanding(length, boardOutcomes)` over boards in order:

1. Count board wins per partner over the completed prefix of boards (boards `1..k` all revealed).
2. The set is **decided** as soon as `leaderWins > otherWins + (length − k)`, or when `k = length`.
3. With all boards complete and equal wins: the higher total style score over all boards wins; still
   equal → the set is a draw.
4. Boards after the deciding one are **bonus** boards: playable, revealed, shown as "just for fun", never
   change the result. In Live, once the set is decided the result screen offers **One more for fun** when
   a bonus board remains.

A single-pool set is decided by its only board.

### 4.6 Ghost rules

- Every versus run is recorded, with `useGhostRecorder()` (`start()` at `startedAt`, `mark('w', points, rawScore)`
  per accepted word, `finish(rawScore)` at the end) or by building the same `GhostRun` from the draft when the round
  is sealed, which also covers recovery. Then `saveGhost('word-tidepool', roundId, run, { keep: true, notify:
  false })`: `keep` because an open set may outlive the kit's 14-day clean-up, no kit notice because 7.2 sends one
  per set. The run holds times and points only, never words, so it can be read before the reveal. Cap: 150 events (later
  words still score; they are folded into the last event) to stay under 4 KB.
- When I tap Start, the partner's ghost for that round (`useGhost`) is snapshotted if it exists. If it does
  not exist yet I set the pace, even if the partner finishes while I am playing.
- During play `GhostBar run={ghost} elapsedMs={now() − startedAt}` shows the ghost's raw score at my
  elapsed time. If the ghost ended early it shows its final score with a "surfaced early" tag.
- The ghost bar shows raw scores; the board is decided by style scores at the reveal. The curtain says so
  once: "The ghost shows raw points. Clashes are settled at the end."

### 4.7 Live rules

The Live kit does the meeting and the countdown, nothing else. The kit pauses its own round when a phone drops or
goes to the background; this clock never pauses, so from the moment the curtain lifts the round runs on each phone's
own run document and the session is left behind.

1. The Live room for board `n` mounts `useLiveSession({ feature: 'word-tidepool', sessionId: roundId, init: {},
   countdownMs: 4000, onDrop: 'end' })` and `<LiveLobby soloLabel="Play it now and leave a ghost" onSolo={…}>`. One
   session per board, so nothing has to be reset between boards. Both phones ensure the board document (`usePuzzle`);
   the first to write wins.
2. Both tap Ready; the kit runs the countdown to `session.startAt`, the same server instant on both phones (which
   phone is host is the kit's business). At `startAt` each phone writes its own run document (`startedAt = startAt`)
   and replaces the route with the play screen. If the countdown is called off more than 1.5 s before zero, stay in
   the lobby; closer than that, the start stands.
3. During play each accepted word sends `{ k: 'tick', raw, count }` on `useChannel('word-tidepool.ticks.<roundId>')`.
   The chip shows the partner's `raw` and `count`. Best-effort: repeat the last tick every 4 s, so a missed one is
   corrected. Never words.
4. **I'm done** ends my own round. Each phone finalises its own (4.4). The reveal appears on both phones as soon as
   both sealed entries exist.
5. No pausing, and no `ReconnectOverlay`. If the partner's phone drops mid-round (presence), mine continues and the
   chip reads "Robin slipped out of sight. The clock keeps going." Their phone resumes from its draft if it returns
   in time, or submits the draft afterwards (4.4). If they never saw the curtain lift they have no run document and
   simply play this board later as a Ghost board against my recorded run.

### 4.8 Clear the Pool rules

- One open co-op pool per Raft at a time. Created at setup: pool document, board `c.<poolId>`.
- **Claiming:** an accepted word is written with
  `db.set('word-tidepool.found.<poolId>', word, { w, by, at, pts }, { ifRev: 0 })`. `ConflictError` → toast
  "Robin netted that one first." and the word joins the list under the partner's name when it syncs.
  `OfflineError` → the word is kept in a local pending list (dashed chip, "will be netted when you're back
  online"), counted in my local view, and retried when `useConnection().online` turns true; a conflict at
  that point resolves in the partner's favour with the same toast.
- **Shared score** = sum of `pts` over all found documents (deep finds and vouched words count).
- **Stars:** with `M = payload.maxCommonScore`, one star at `ceil(0.40 × M)`, two at `ceil(0.60 × M)`,
  three at `ceil(0.80 × M)`. Example: `M = 120` → 48 / 72 / 96. Percentage shown = `floor(100 × score / M)`
  and may pass 100.
- **Full clear:** every word in my phone's `solution.common` (4+ letters) is in the shared list. Rare; celebrated.
- **Dimmed cells:** a cell is live while at least one unfound common word has *some* legal trace through
  it. `wordCellMask(grid, word)` (feature logic) returns the union of cells over all legal paths of that
  word (`solution.paths` holds only one); `dimmedCells` = cells outside the union of masks of unfound common words. Recomputed when the list
  changes. Dimmed cells remain traceable (deep finds may still run through them).
- **Still out there:** counts of unfound common words by length. Free, always shown (overview 3.7).
- **Dive budget:** each partner has 300 000 ms of dive time per pool. It runs only while the co-op play
  screen is visible, the curtain is lifted and I am not done. `spentMs` is written to my dip document
  every 5 s and on leaving or hiding the screen; on entering, the larger of the local and stored values
  wins. At zero my input locks and I am **done**. In calm mode (per player, section 9) there is no budget
  and no clock; I am done only when I tap **I'm done**.
- **Closing.** The pool closes (one compare-and-set on the pool document, first writer wins) when:
  `cleared` (full clear, at once) · `both-done` (both dip documents say done) · `closed-by` (a partner who
  is done taps **Close the pool**; if the other has not finished, confirm "Robin still has dive time left.
  Close anyway?") · `expired` (7 days after creation; closed by whichever phone next opens the lobby).
- A partner who never dips in is fine: the other closes the pool and gets their result.
- On close the closing phone writes `final` (score, percentage, stars, per-member counts and points, word
  list as `[word, finderIndex]` pairs) into the pool document. Then-tier: it also deletes the found
  documents in batches of 100.
- Partner's finds while I am on the screen: the chip drops into the list and the word's path (from my
  `solution.paths`, or `findPath` for words not in it) flashes for 600 ms in their colour.

### 4.9 Practice rules

Fresh local board, same acceptance and scoring rules, timed (4.1 clock) or calm (no clock, **I'm done**
ends it). Nothing is shared and nothing is sealed. Deep finds are recorded immediately. Personal bests per
board kind are tracked for timed practice only; calm results carry a small otter badge and never set a
best. Fully offline once the dictionary is cached.

Then-tier, **Send this pool to Robin**: after a *timed* practice round, one tap creates a single-pool Ghost
set (style picked in a two-button prompt, Clash or Echo) from this exact grid, with my practice run as my
sealed entry and ghost, in one `db.batch`. Needs a connection.

### 4.10 Vouching ("That's a word!")

- An `unknown` word with a legal trace can be asked for: `useLexicon().ask(word, 'word-tidepool')`, at most
  3 asks per round per player. The word is added to `asked` in my entry and does **not** score.
- Asks never interrupt a round: nothing pops up on the partner's play screen. They surface in `VouchInbox`
  on the result screen and the lobby (the kit batches the notification).
- Resolution after the round: the result page lists each asked word as "waiting", "vouched" or "not this
  time". A vouched word is accepted in every later round. A finished versus round is never re-scored
  (overview 3.1); the row reads "Vouched. Worth +4 next time."
- In an open co-op pool a vouched word can simply be traced again and claimed, because the pool is not
  finished.

### 4.11 Deep finds

`res.deepFind` words show the toast "Deep find! SPOSH goes in the Pocket." as they are found. To avoid
leaking a word to the partner through the shared finds collection mid-round, versus rounds pass `recordFinds: false` to `useWordEntry` (or call `checkWord` directly) and `recordFind(word,
'word-tidepool')` is called for versus rounds only when the board is revealed (each phone records its own
words). Practice and co-op record immediately.

### 4.12 Limits and expiry

- At most 3 open versus sets and 1 open co-op pool.
- **Banking:** when a board I have played has stayed sealed for 72 hours, the set hub offers **Bank it as
  a solo run**. Confirming sets the set's `status` to `'banked'`; my played boards are reported as solo
  finishes (section 7); the partner's lobby card disappears and their inbox item is cleared. Boards
  already revealed keep their results. Do not call `forceReveal()`: a partner who was mid-round still gets to
  submit, and the board then reveals as usual (each member is still paid only once, by `RunDoc.reported`).
- Housekeeping (then-tier): on lobby open, for sets beyond the 20 most recent finished ones, delete their
  run documents. Set documents keep the compact summaries forever.

### 4.13 Edge cases

- Both partners open the same new board at the same instant → `usePuzzle` create-if-absent; one grid wins.
- Both partners create a set at the same time → two sets; fine.
- Different cached builds: play is never blocked by `dictVersion` or `genVersion` differences. Scores
  depend only on word strings. Missed-word lists come from each phone's own solve and may differ slightly.
- Zero words is a valid entry. Two zero entries draw.
- A word in my list that the partner's dictionary would reject (vouched later, newer build) is taken as
  found; lists are trusted as submitted.
- The partner un-pairs or the Raft has one member → versus and co-op cards show `PartnerGate`.
- The partner never plays → banking (4.12).
- Same member on two devices: the run document carries the clock; words live in the local draft of the
  device that found them. Whichever device submits first defines the entry.

---

## 5. Data model

No strict-private documents. Sealing is `useSealedRound`'s default, `casual`: the entry is scrambled in a shared
document and the app never shows it early, but the server does not lock it. Honour system, as in the overview.

### 5.1 Collections

| Collection / id | Written by | Write type | Notes |
|-----------------|-----------|------------|-------|
| `word-tidepool.daily` / `s.<setId>.<n>`, `c.<poolId>` | `usePuzzle` | compare-and-set create-if-absent | `StoredPuzzle<BoardPayload>` |
| `word-tidepool.sets` / `<setId>` | both phones | plain `merge` (all merged content is deterministic or keyed by member) | `SetDoc` |
| `word-tidepool.runs` / `<roundId>.<memberId>` | its member | plain `set`/`merge`; `reported` flag by `db.update` | `RunDoc` |
| `word-tidepool.sealed` / kit-defined | `useSealedRound` | create, once; casually sealed | `TidepoolEntry`, at most 2,000 bytes |
| `word-tidepool.ghosts` / kit-defined | `saveGhost` | plain | `GhostRun`, under 4 KB |
| `word-tidepool.pools` / `<poolId>` | both phones | create plain; close by `db.update` (compare-and-set) | `PoolDoc` |
| `word-tidepool.found.<poolId>` / `<word>` | finder | `set` with `ifRev: 0` | `FoundDoc`, one per word |
| `word-tidepool.dips` / `<poolId>.<memberId>` | its member | plain `merge` | `DipDoc` |
| `word-tidepool.records` / `<memberId>` | its member | plain `merge` | `RecordsDoc` |
| `word-kit.lexicon`, `word-kit.finds` | `word-kit` only | via `useLexicon`, `recordFind` | shared domain contract |

`roundId = '<setId>.<n>'`. Ids use only `[A-Za-z0-9._-]`.

### 5.2 Document shapes

```ts
type BoardKind = 'pool' | 'lagoon';
type Style = 'clash' | 'echo';
type Way = 'live' | 'ghost';

interface BoardPayload {
  kind: BoardKind; size: 4 | 5; cells: string[];       // row-major; 'qu' is one cell
  minLength: 3 | 4; seconds: number;                    // 120 | 150
  commonCount: number; maxCommonScore: number;          // from solveGrid at creation
  name: string;                                         // e.g. 'Mossy Hollow'
}

interface SetDoc {
  v: 1; style: Style; board: BoardKind; way: Way; length: 1 | 3; name: string;   // name of board 1
  createdBy: MemberId; createdAt: number;
  status: 'open' | 'done' | 'banked';
  played?: Record<MemberId, Record<string /* n */, number /* submittedAt */>>;   // merged per member
  boards?: Record<string /* n */, BoardSummary>;        // merged when a board is revealed; deterministic
  result?: { winner: MemberId | 'draw'; wins: Record<MemberId, number>; points: Record<MemberId, number>;
             decidedAfter: 1 | 2 | 3; at: number };
  bankedBy?: MemberId;
}
interface BoardSummary {
  score: Record<MemberId, number>; raw: Record<MemberId, number>; count: Record<MemberId, number>;
  shared: number; winner: MemberId | 'draw'; best: Record<MemberId, string /* longest word, ties A–Z */>;
}

interface RunDoc {
  round: string; member: MemberId; way: Way;
  startedAt: number; endsAt: number;                    // server ms
  submittedAt?: number; reported?: boolean;             // reported = rewards/stats already sent for this board
  seenAt?: number;                                      // I have opened the revealed result
}

interface TidepoolEntry {                               // the sealed result R of useSealedRound<R>
  v: 1;
  words: [word: string, tMs: number][];                 // accepted words in order found; see the size rule below
  asked: string[];                                      // at most 3
  raw: number;
  startedAt: number; endedAt: number;
  endedBy: 'clock' | 'early' | 'recovered';
  dictVersion: string;
}

interface PoolDoc {
  v: 1; board: BoardKind; name: string; createdBy: MemberId; createdAt: number;
  max: number;                                          // maxCommonScore, so the lobby needs no board
  status: 'open' | 'closed';
  closedAt?: number; closedBy?: MemberId; reason?: 'cleared' | 'both-done' | 'closed-by' | 'expired';
  final?: { score: number; pct: number; stars: 0 | 1 | 2 | 3; cleared: boolean;
            by: Record<MemberId, { count: number; pts: number }>;
            words: [word: string, finder: 0 | 1][]; members: MemberId[]; longest: string };   // finder indexes members
}
interface FoundDoc { w: string; by: MemberId; at: number; pts: number }
interface DipDoc { pool: string; member: MemberId; spentMs: number; done: boolean; calm: boolean; lastAt: number;
                   reported?: boolean }
interface RecordsDoc {
  bestRaw?: Partial<Record<BoardKind, number>>;         // versus and timed practice
  longest?: { w: string; at: number };
  words?: number;                                       // lifetime accepted words (db.inc)
  echoDay?: string;                                     // last Raft day an echo 'together' was sent
  echoJoint?: Partial<Record<BoardKind, number>>; mostEchoes?: number; coopPct?: Partial<Record<BoardKind, number>>;
}
```

**Entry size.** The kit refuses a result over 2,000 bytes and a strong Lagoon round comes close. Before submitting,
if the JSON is over 1,900 bytes: round the times to seconds, then set them to 0, and only then drop the shortest
words. Times in the entry are decoration; the ghost keeps the real ones.

### 5.3 Local-only state (never synced)

- Draft of a running round: `idb-keyval` key `word-tidepool:draft:<roundId>` →
  `{ words, asked, ghostEvents, quarterTurns }`, rewritten on every accepted word.
- Current practice run and last practice result: `word-tidepool:practice`.
- Co-op pending claims: `word-tidepool:pending:<poolId>` → `string[]`.
- Which reveals this device has already animated: `word-tidepool:seenReels` → round ids (keep last 50).

Settings: `useMySetting('word-tidepool.lastSetup', …)`, `…confirmEndEarly` (true), `…showPreview` (true). Calm mode
is the kit's shared `useCalmMode()`; the first-visit how-to is `useHowTo('word-tidepool')`.

### 5.4 Ephemeral traffic

```ts
// useChannel('word-tidepool.ticks.<roundId>')
interface Tick { k: 'tick'; raw: number; count: number }
```

Presence: `setPresence({ tidepool: { at: 'live' | 'coop' | 'play', id: string } })` while on those screens
(cleared on leaving). Used only for the Live banner and "Robin is in the pool". Nothing durable depends on
channel messages.

### 5.5 Derived, never stored

Solutions (`solveGrid`), missed words, word cell masks, dimmed cells, per-board comparison
(`compareLists`), my state for each board row (`boardRowState`), lobby cards. Each is a pure function of
documents plus the dictionary.

---

## 6. Content needed

Tidepool is generator-driven; authored content is small. Everything below is new writing in the domain
voice (warm, brief, a little dry; never a referee). No currency words in names (no shells, no pearls).

### 6.1 Toasts and praise (about 30 strings)

Praise by word length, shown with the points as the chip lands (one fixed line per length keeps the round
calm; 2 alternates each are welcome):

| Letters | Line |
|---------|------|
| 3 | "In the net." |
| 4 | "Nice catch." |
| 5 | "That's a keeper." |
| 6 | "Big fish!" |
| 7 | "From the deep end!" |
| 8+ | "A whole whale of a word!" |

Other examples: "Already in the net." · "Not in our dictionary." · "Lagoon words need 4 letters." ·
"Robin netted that one first." · "Deep find! QUOLL goes in the Pocket." · "Ten seconds. The tide's turning."

### 6.2 Verdict lines (about 40: 6 to 8 per situation)

Situations: clash win, clash loss, echo tiers (4), draw, set won, set lost, set drawn, zero-word board.
Placeholders `{me}`, `{partner}`, `{n}`, `{word}`. Losing lines are light and never needle. Examples:

- Clash win: "You zigged where {partner} zagged. {n} points clear."
- Clash loss: "{partner} by {n}. {word} was a lovely find, though."
- Echo "One mind": "{n} echoes. Are you two sharing a brain?"
- Echo "Different currents": "Barely an echo. You contain multitudes."
- Draw: "Dead level. The otters are holding paws."
- Set won 2–1: "Took it in the last pool. Rematch?"
- Zero words: "The pool kept its secrets this time."
- Sealed: "Sealed until {partner} plays. Meanwhile:"

### 6.3 Pool names (24 adjectives × 24 nouns)

`poolName(seed)` picks one of each. Tone: small, coastal, cosy. Examples: Mossy Hollow · Drowsy Basin ·
Amber Shallows · Lantern Nook · Barnacle Bowl · Sleepy Eddy · Copper Inlet · Whistling Gully. Avoid "Cove"
(the otters' home), currency words, and anything grim.

### 6.4 How-to steps (`HowToSheet`, 6 steps, each with a tiny SVG)

1. "Slide a paw through letters that touch. Any direction, corners count."
2. "Each letter once per word. Lift to net it. Or tap letters one by one."
3. "Longer words are worth far more: 3 letters is 1 point, 8 is 13."
4. "Clash: words you both find cancel out. Echo: they count double for both."
5. "Race live, or play now and let your partner race your ghost later."
6. "Clear the Pool: one shared net. Letters dim when nothing common is left through them."

### 6.5 Otter commentary (about 20 one-liners)

Shown under the otters on result pages, chosen by seeded pick. Examples: "My paws are pruney." · "I saw
that one. I just couldn't spell it." · "We left a seven-letter word in there. I can feel it."

### 6.6 Test fixtures (in `logic/fixtures.ts`, used by unit tests and the DEV test hook)

Fixture A (4×4), rows: `t i d e` / `s a n d` / `r o c k` / `p o o l`.
Traceable: tide, side, dine, sand, said, raid, road, soar, rock, cook, pool, loop, poor, and, end, den.
Not traceable although the letters are present: tides (e and s do not touch), look (no legal path).
Fixture B (4×4) contains a `qu` cell: rows `qu i e t` / `s a n d` / `r o c k` / `p o o l`; "quiet" is a
4-cell path, 5 letters, 4 points. Fixture C (5×5): any hand-made grid with one planted 7-letter word, for
the Lagoon minimum-length tests. The builder verifies each claim with the solver before asserting on it.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All rewards and stats go through `wordMoment('word-tidepool', event)`; the platform's caps decide amounts.
Each member's phone reports that member's own events. Once-only guard: before reporting a versus board,
run `db.update` on my run document setting `reported: true` and report only if this call made the change
(same guard on my dip document for co-op). If offline, retry on the next visit to the result page. Every
`finished` and `together` also carries a `ref`, the kit's idempotency key: the round id for a versus board, the pool
id for co-op, a fresh `newId()` for practice, `echo.<raftDayKey>` for the daily echo moment. `best` values are stored
per member by the kit, so a joint score is reported by both phones, each for itself.

### 7.1 Events

| When | Event(s) sent by my phone |
|------|---------------------------|
| A versus board is revealed | `finished` · `mode: 'versus'` · `outcome: 'win' | 'loss' | 'draw'` |
| My raw score beats my best for that board kind (versus or timed practice) | `best` · `key: 'raw-pool' | 'raw-lagoon'` · higher is better |
| Echo board revealed with 6+ echoes, first time this Raft day (`RecordsDoc.echoDay`) | `together` · `reason: 'echo'` |
| Echo joint total beats my stored best for it | `best` · `key: 'echo-joint-pool' | 'echo-joint-lagoon'` |
| Set decided (length 3 only) | `milestone` · `key: 'set:<setId>'` · feed text below |
| Set banked | for each board I played and that is still sealed: `finished` · `mode: 'solo'` |
| Co-op pool closes and I netted at least 1 word | `finished` · `mode: 'coop'` · `outcome: 'clear'` (1+ stars **and** both partners netted a word), `'miss'` (no star), or no outcome at all (stars earned by one partner alone) |
| Co-op pool closes with 1+ stars and both partners netted at least 1 word | nothing more to send: `clear` already pays the pair once and marks the day. (A second `together` with the same `ref` is harmless.) |
| Co-op percentage beats my stored best for it | `best` · `key: 'coop-pct-pool' | 'coop-pct-lagoon'` |
| Timed practice finished | `finished` · `mode: 'solo'` |

Calm practice sends nothing but the `finished` event. A loss pays the same finish reward as a win apart
from the platform's small win bonus (overview 3.8). Pearls are only ever requested through `together`
or through what the kit maps to it: a versus draw, and a co-op `clear`. That is why a pool cleared by one partner
alone must not report `clear`: Pearls are for things done together.

### 7.2 Notifications (`notify.partner`, all with keys; never anything else)

These are per set, while the duo kit's own notices are per round, so pass `notify: false` to `useSealedRound` and
`saveGhost`. Every key below also ends in `:<recipient's member id>`, because clearing a key clears it in both inboxes.

| Trigger | Kind | Text | Key | Cleared |
|---------|------|------|-----|---------|
| I finish a board the partner has not played (Ghost, or a Live board they missed) | `turn` | "{me} left a ghost in the Tidepool" · "{name} · {board} · {style}. Race it whenever." | `word-tidepool:ghost:<setId>` (one per set) | when they have played every board I have, or on banking |
| I finish a board the partner played first | `info` | "Results are in" · "{name}: come and see who netted what." | `word-tidepool:reveal:<setId>` (one per set, re-sent per board) | when they open the result |
| I open a co-op pool | `info` | "There's a pool to clear" · "{name} is open. Dip in when you like." | `word-tidepool:coop:<poolId>` | when they first dip in, or on close |
| A co-op pool closes while the partner is elsewhere | `info` | "Pool closed: ★★☆" | `word-tidepool:coopdone:<poolId>` | on open |
| Live invite | — | the Live kit's own nudge (at most once per hour) | — | — |
| Vouch asks | — | sent and batched by `word-kit` | — | — |

Links use `link('word-tidepool', '/set/<id>')` etc. No reminders, no "you haven't played" messages.

### 7.3 Activity feed (each once, keyed)

- Best-of-three set decided: "won a Tidepool set 2–1 · best word ANCHORS" (posted by the winner's phone;
  a drawn set: "drew a Tidepool set · in sync", `together: true`).
- A drawn board: handled by the kit's "In sync" moment.
- Clear the Pool with 3 stars or a full clear: "cleared Mossy Hollow together ★★★" (`together: true`).
- Echo "One mind" (10+ echoes): "echoed 11 words in the Tidepool" (`together: true`).
- Nothing for routine boards, single-pool results, or practice.

### 7.4 Stats

Through the kit: plays, wins, draws, head-to-head (boards). Kept by the feature in `RecordsDoc` and set
documents: best raw score per board kind, longest word, lifetime words, sets won (derived from set
documents), most echoes on a board, best joint Echo total, best co-op percentage and star count.

---

## 8. Juice and delight

- **Tracing:** each cell added plays `sfx.tone` one step higher on a five-note scale (resets per word) and
  `haptics.light()`. The path is a soft rope in my member colour; cells under it swell slightly.
- **Accepted:** `sfx.play('pop')`, ripple rings from each cell in the word, `floatText('+4')` at the last
  cell, the chip drops into the found list. 6+ letters: `sfx.play('combo')` and a small splash of
  particles; 8+: `celebrate('stars')` once, kept small.
- **Rejected:** the path wobbles and fades, `sfx.play('error', { volume: 0.4 })`, `haptics.error()`.
  Repeat: the existing chip pulses, `sfx.play('tap')`.
- **Clock:** a water line sits at the bottom of the grid card and rises during the last 10 s, with
  `sfx.play('tick')` each second. At time: `sfx.play('splash')`, the letters wash out left to right.
- **Curtain:** kelp fronds part on Start; in Live both otters peek over the rock edge during 3-2-1 and
  duck when the letters appear.
- **Opponent:** the partner chip bumps on each tick; the ghost bar's marker is a small translucent otter.
- **Reel:** Clash pairs burst as two bubbles (`pop`, pitch rising with each pair). Echo pairs play two
  tones a fifth apart and fuse with a glow. Scores count up with `sfx.play('coin', { volume: 0.3 })` ticks.
  The winner's otter does a slow barrel roll; on a draw the otters hold paws and `celebrate('hearts')`.
- **Got away:** the longest missed word draws itself letter by letter on the mini grid with a rising tone,
  then the otter line "We left that in there?!".
- **Deep find:** the otter tucks the chip into its pocket (overview cameo).
- **Co-op:** a dimming cell settles like sand (300 ms fade, slight sink). A star lights with
  `celebrate('stars')` and `haptics.success()`. A full clear drains the pool to reveal a drawn sea star at
  the bottom, with `celebrate('confetti')`.
- All of it goes through `@/core/fx`, so device sound, haptics and reduced-motion preferences apply.

---

## 9. Accessibility and settings

- **No swipe required.** Tap-by-tap entry is always available (4.2). All buttons are real `<button>`s with
  labels; targets are at least 44 px (smallest cell about 60 px).
- **Calm mode** (the kit's shared `useCalmMode()`): removes the clock from practice and the dive budget from Clear the
  Pool. Versus boards are always timed for fairness; the setup sheet points calm-mode players to Clear the
  Pool and practice. Calm results carry a small otter badge and never set records.
- **Screen readers:** cells are labelled "row 2, column 3, T" (via `TraceGrid`); a polite live region
  announces "tide, 2 points, total 14", rejections, and the clock at 60, 30 and 10 seconds; the reel has a
  text summary ("5 words clashed. You 18, Robin 14."). Dimmed cells are announced as "quiet".
- **Colour is never the only signal:** finder attribution is member colour plus otter initial; dimmed
  cells also lose their rim; stars are shapes; win marks are text.
- **Reduced motion:** no ripples, washes or rotation animation; the water line becomes a static bar; the
  reel is replaced by the static result page; Swirl snaps.
- **Text scaling to 200 %:** the HUD wraps to two rows; the found list scrolls; the grid keeps its size.
- **Both themes** through semantic tokens only; letters use `text-ink` on `bg-surface-2` cells.
- **Settings sheet** (header action on lobby and play curtain): Calm mode · Confirm before ending early ·
  Show letters while tracing · How to play. Sound and haptics follow the global device preferences.
- **Left to later:** longer clocks and other handicaps (section 11).

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-tidepool` is clean and the unit tests listed in 11.3 pass.
2. A Pool board is 4×4, accepts words of 3+ letters and runs 120 s; a Lagoon board is 5×5, 4+ letters,
   150 s; a `qu` cell renders as one cell and counts as two letters.
3. Tracing works by swipe and by tap-by-tap; a path cannot reuse a cell or jump to a non-neighbour;
   repeats and unknown words are rejected without penalty, with the specified toasts.
4. Raw scores follow `TRACE_SCORE` exactly (1 / 2 / 4 / 6 / 9 / 13).
5. Clash zeroes shared words for both; Echo doubles them for both; equal scores produce a draw. The
   fixture example gives 8–7 in Clash and 16–15 in Echo.
6. **Two-phone Ghost scenario:** A creates a single Pool Clash Ghost set and plays it (ending early); B's
   lobby shows the ghost card and an inbox item within about a second; B's letters are identical to A's;
   B sees the ghost bar move, finishes, and the reel plays on B; A's phone shows "Results are in" and the
   same scores; shared words appear as clashed on both phones.
7. Before both have played, no screen shows the other's words: the finisher sees only their own list, and the
   second player sees only the ghost's points.
8. Reloading mid-round restores my words and the true remaining time; opening after time is up submits
   the draft and shows the result. The clock does not pause when the app is backgrounded.
9. A best-of-three set unlocks boards in order per player, is decided by `setStanding` (2–0 decides early,
   wins then points then draw), and marks later boards as bonus.
10. **Two-phone Live scenario:** both ready up, the countdown ends at the same server instant, each
    phone's partner chip follows the other's raw score without showing words, and both reveals appear
    without either player doing anything after time.
11. Closing one phone during a Live round does not stop the other; the absent partner can later play that
    board as a Ghost board against the recorded run.
12. Clear the Pool: the same word traced on both phones at once is credited to exactly one partner and
    the other sees "netted that one first"; stars light at 40 / 60 / 80 % of `maxCommonScore`; cells dim
    exactly when no unfound common word can pass through them; the dive clock runs only while the play
    screen is visible and stops input at 5:00; calm mode removes it.
13. A co-op pool can be closed by a done partner without the other ever joining, and closes by itself on a
    full clear.
14. Practice works with the network off (after one online load) and never writes shared documents.
15. The result page lists missed common words longest first, draws the longest as a path, and lists deep
    finds with finders; tapping any word shows its path.
16. An unknown word can be sent for vouching (max 3 per round); the partner sees it in `VouchInbox` only
    outside a round; vouching does not change a finished round's score.
17. Rewards, stats, notifications and feed posts fire once per event across reloads and both phones
    (guard flags and keys), and nothing is sent for routine practice beyond `finished`.
18. Not paired: only practice is enabled. Offline: shared setup explains itself; nothing spins forever.
19. Works at 360 px and 430 px wide in both themes with no horizontal scroll; reduced motion and screen
    reader paths behave as in section 9.
20. `node scripts/play.mjs word-tidepool` passes and its screenshots (lobby, curtain, play, reel, co-op)
    have been looked at.

---

## 11. Build notes

### 11.1 Size and order

L, about 2,600 lines including tests. Build in this order; each step leaves something shippable:

1. Pure logic and tests (11.3). 2. Practice on Pool (proves the grid, entry, timer, result page).
3. Ghost versus, single pool, Clash and Echo, full reveal. 4. Sets of three and the set hub.
5. Live. 6. Lagoon (configuration plus layout check). 7. Clear the Pool.

### 11.2 Suggested files (`src/features/word-tidepool/`)

```
feature.ts                 manifest
App.tsx                    route switch, dictionary gate
config.ts                  BOARDS table, limits, timings
logic/boards.ts            makeBoard(dict, seed, kind) -> BoardPayload; poolName; rng adapter
logic/trace.ts             findPath, wordCellMask, dimmedCells, rotateIndex / unrotateIndex
logic/score.ts             rawScore, compareLists, boardOutcome, echoTier, setStanding
logic/round.ts             round reducer (accept, reject, finalise), entry builder, draft (de)serialise
logic/coop.ts              coopScore, starThresholds, stars, remainingByLength, isCleared, budget maths
logic/views.ts             boardRowState, lobbyCards (pure, from documents)
logic/fixtures.ts          fixture grids A, B, C
logic/*.test.ts
data/copy.ts  data/names.ts
hooks/useRound.ts          clock, draft, ghost recorder, finalise, recovery
hooks/useSetDocs.ts        set + run documents, summaries, reporting guard
hooks/useLiveRound.ts      Live kit session wiring
hooks/useCoopPool.ts       found list, claims, pending queue, dip budget, close
screens/Lobby.tsx  Setup.tsx  SetHub.tsx  Play.tsx  BoardResult.tsx  LiveRoom.tsx
screens/CoopPlay.tsx  CoopResult.tsx  Practice.tsx
components/Hud.tsx  OpponentChip.tsx  Curtain.tsx  Reel.tsx  MiniTrace.tsx  StarMeter.tsx  WordColumns.tsx
e2e.play.mjs  README.md
```

`Rng` adapter: `const r = rng(seed); const next = () => r.next();` and pass `next` to the puzzle kit.

### 11.3 Pure-logic units that need tests

- `compareLists`: Clash and Echo totals, shared detection, empty lists, the fixture example, same margin
  under both styles (property test over random lists).
- `boardOutcome` and `setStanding`: 2–0 early decision, 1–1 plus draw, wins tie broken by points, full
  draw, bonus-board marking, single-pool sets, incomplete prefixes.
- `findPath` / `wordCellMask` on the fixtures: traceable and non-traceable words, `qu`, union over
  multiple paths. `dimmedCells`: all dim when nothing is left; none dim at the start of fixture A.
- `rotateIndex` / `unrotateIndex`: four turns are the identity; round-trip for sizes 4 and 5.
- `starThresholds` and `stars` (including `M = 120` → 48 / 72 / 96 and percentages above 100).
- Round reducer: acceptance order of 4.2, the 250 ms grace, the 3-ask cap, the 150-event ghost cap, early
  end, recovery from a draft.
- `boardRowState` and `lobbyCards` from document fixtures (locked, ready, ghost waiting, sealed,
  revealed, bonus, banked).
- `makeBoard`: golden seed → exact grid; payload numbers equal a fresh `solveGrid`.
- `poolName`: deterministic; never contains a currency word.

### 11.4 End-to-end script

`e2e.play.mjs` needs real words on a random grid. In DEV builds only, the play screens expose
`window.__tidepool = { words(n) }`, returning the first `n` common words of the current board with their
paths, and the script enters them with tap-by-tap taps on cells found by label. Use **I'm done** to end
rounds quickly. Cover: the Ghost scenario (checklist 6 and 7), a co-op double claim (12), and practice.
The Live scenario is covered when the Live kit is available; otherwise report it as unverified.

### 11.5 Risks

- **Live is a meeting place only** (4.7). Anything that waits on the session after the curtain has lifted would
  inherit the kit's pause and break the "never pauses" rule.
- **Clock fairness.** Only `now()`; the board is covered until `startedAt`. The grid sits in the local
  cache before Start (honour system, accepted for a couple).
- **Compare-and-set needs the server.** Board creation, co-op claims, pool closing and the reporting
  guard all fail offline; each has a stated fallback (explain, pending queue, retry later).
- **Lagoon band** with a 4-letter minimum is untested; see 4.1.
- **Document growth.** One found document per word per pool and two sealed entries per board; the
  housekeeping in 4.8 and 4.12 keeps it bounded.
- **Echo and Clash share a margin** (4.3). This is by arithmetic, is intended, and must not be "fixed" by
  inventing a different table.

### 11.6 Scope split

**v1 core (must ship):** Pool board; Clash and Echo; Ghost play with recorded runs and sealed lists; solo
practice (timed and calm, offline); board result with the reel, missed words with the traced longest,
deep finds; single-pool sets; lobby cards, notifications, rewards and stats; vouch asks; how-to sheet.

**v1 then (same module, in this order):** best-of-three sets and the set hub; Live play; Lagoon; Clear
the Pool; Swirl; banking after 72 hours; "Send this pool to Robin"; housekeeping deletes.

**Later (not in this build):** bonus cells (one "ripple" cell that doubles a word passing through it); a
daily Lagoon keyed on `raftDayKey()` with sealed compare; fair-play handicaps (longer clock, raised
minimum length for one partner); a home-screen widget showing a waiting ghost; a race replay chart from
both ghost runs; themed planted words; `dict-long` support for 9+ letter words; spectating a live co-op
cursor.

---

## Changes (critic pass, after the kits were built)

- **Change in code needed:** report a co-op pool as `outcome: 'clear'` only when both partners netted a word (7.1).
  `reportPool` in `hooks/usePool.ts` sends `clear` for a pool one partner cleared alone, and the kit then pays a Pearl.
- **Live:** the session does the ready check and countdown only; ticks go over `word-tidepool.ticks.<roundId>`;
  `LiveState`, `LiveInput`, the host rules and the hand-made fallback protocol are gone (3.6, 4.7, 5.4).
- **Common words** are 4+ letters: "Still out there" starts at 4, and stars, dimming and full clear ignore
  three-letter words.
- **Ghost marks** pass the running score; ghosts are kept and silent. **Entry** size rule (5.2). Sealing is casual.
- **Notices:** keys end with the recipient; the kit's own notices are off.
- **Shapes:** `RunDoc.seenAt`, `PoolDoc.max`, `final.members`, three more `RecordsDoc` fields (as coded).
- **Settings:** calm mode and the how-to flag come from `word-play-kit`. Banking never forces a reveal.
