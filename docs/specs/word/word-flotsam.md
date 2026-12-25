# Flotsam — `word-flotsam`

Feature · size M · priority 2 · domain `word-` (the Word Shore)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `ui`, `fx`,
`gamekit`, `services`, `live`, `nav`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6).
The kits and the Live kit are built; calls quoted here follow their real `index.ts`, `README.md` and
`docs/api/live.md`. "Common word" always means a word in `solveRack(...).common`: an expected everyday word (common
or familiar tier) of 4 or more letters. "Changes" at the end says what moved since the first version. Flotsam imports no other feature; it shares only kits, the lexicon and deep finds.

Manifest: `id: 'word-flotsam'`, `title: 'Flotsam'`, `tagline: 'Seven letters wash ashore. Ninety seconds to
comb them.'`, `icon: '🪣'`, `keywords: ['anagram', 'letters', 'rack', 'race', 'ghost', 'untangle']`,
`needsPartner: false` (Solo run works unpaired and offline).

Contents: 1 Summary · 2 Modes · 3 Screens · 4 Rules · 5 Data · 6 Content · 7 Rewards and notices ·
8 Juice · 9 Accessibility · 10 Acceptance · 11 Build notes

---

## 1. Summary and fantasy

The tide leaves seven letters on the sand. Somewhere in them is one whole seven-letter word, **the catch**,
and a few dozen smaller words tangled around it. You have ninety seconds to comb the pile: tap letters into
words, shuffle the heap when your eyes glaze over, and try to haul in the catch before the water comes back.

For two, the fun is the comparison. Your partner combs the same seven letters, either beside you on one
countdown or hours later against the trail you left. Then both hauls are tipped out side by side: the words
you both grabbed (which cancel out or ring twice, depending on the style you chose), the one only your partner
saw, and the catch that one of you had on the tip of a paw.

The couple twist: the catch is the only thing in the game that pays better shared than won. If both partners
find it on the same rack, the otters carry it home together and the Raft's together reward is requested,
whoever took the round.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | Model (overview letters) | Tier | In one line |
|------|--------------------------|------|-------------|
| **Ghost race** (default) | F, ghost race, with sealed lists | v1 core | Play the rack now; your partner races your recorded run later on the same letters and clock |
| **Solo run** | solo | v1 core | Endless racks; find the catch to earn the next one; three catches that get away end the run |
| **Live race** | D, realtime race | v1 then | Ready check, one countdown, partner's score visible, words hidden |
| **Untangle** | B, sealed compare | v1 then | Ten single scrambled words, total time, both partners on the same ten |

Ghost and Live rounds take a **style** chosen at setup: **Clash** (words you both find cancel out) or
**Echo** (words you both find count double for both). Solo and Untangle have no style.

### 2.2 One rack engine underneath

Every versus rack round is the same thing: *each partner plays the same stored seven letters for 90 seconds,
their word list is sealed until both have played, and their run is recorded as a ghost.* Ghost and Live
differ only in when the two clocks start.

- **Ghost:** each partner taps Start whenever they like. Whoever plays first "sets the pace" and sees no
  ghost. Whoever plays second sees a ghost bar with the first player's raw score at the same elapsed time,
  plus a small flag from the moment the ghost found the catch.
- **Live:** both online; the Live kit's ready check and one server-clock countdown start both clocks at the
  same instant. During the round each partner sees the other's raw score, word count and catch flag, never
  their words.
- A Live round one partner misses (dropped connection, closed app before the letters appeared)
  automatically becomes a Ghost round for that partner. Nothing is converted and nothing is lost.

### 2.3 What each partner sees

| Moment | Partner who acts | The other partner |
|--------|------------------|-------------------|
| A starts a Ghost round and plays | 90 s of play, then their own list and raw score, "Sealed until Robin plays", and a **Send as a challenge** panel | Lobby card "Sam left a ghost on the tideline" and one inbox item |
| A sends it as a challenge | Picks a preset tease, taps Send | A feed card and the inbox item now carry the tease and a deep link to the rack |
| B races the ghost | Sees the ghost bar creep; at time the full reveal plays at once | Inbox item "The haul is in"; the reveal plays when they open it |
| Live round | Identical on both phones: countdown, rack, own found list, partner chip (score, count, catch flag) | Same |
| Untangle | Plays their ten whenever they like; sees only their own time afterwards | Same, later; the side-by-side opens for whoever finishes second, and for the first on next open |
| Solo run | Entirely their own; the finished run's summary becomes visible in the partner's Records strip | Nothing during the run |

### 2.4 When the partner is away (never a dead end)

With the partner offline or busy, the lobby always offers at least:

1. **Race a waiting ghost** (any rack the partner has already played).
2. **Leave a ghost** (start a Ghost round and play it now).
3. **Solo run** (also fully offline once the dictionary is cached).
4. Play my half of an open **Untangle**.

Every sealed state shows `SealedWaiting` with three actions: **Solo run** here, the next pending Flotsam item
if there is one (otherwise the next pending word turn from the inbox), and today's Tide Table
(`link('word-tide-table', '/')`, hidden when the registry has no such feature). A round that stays sealed for
72 hours can be banked as a solo result (4.11), so rewards never depend on the partner.

Not paired yet (`usePartner() === null`): Solo run is enabled; every shared option sits behind `PartnerGate`.

---

## 3. Screens and flows

Routes are inside `/f/word-flotsam`. Every screen renders `Screen` from the UI kit; all controls sit in the
lower two thirds; nothing scrolls horizontally at 360 px.

| Route | Screen |
|-------|--------|
| `/` | Lobby |
| `/new` | Setup (also opened as a sheet from the lobby) |
| `/r/:roundId` | Rack play (Ghost, or the playing phase of Live) |
| `/r/:roundId/result` | Rack result (sealed view, then the reveal) |
| `/live/:roundId` | Live room (ready check) |
| `/solo` | Solo run (start card, play, breather between racks) |
| `/solo/run/:runId` | Solo run summary |
| `/u/:roundId` | Untangle play |
| `/u/:roundId/result` | Untangle result |

### 3.1 Lobby `/`

Purpose: show what is waiting, start something new, never leave the player with nothing to do.

Top to bottom:

1. **Live banner** (only while the partner sits in a Live room, from presence): "Robin is waiting on the
   tideline" with **Join** → `/live/:roundId`.
2. **For you** cards, most urgent first:
   - a ghost to race: "Robin left a ghost · Knotted Buoy · Clash" plus the tease in quotes when the round
     was sent as a challenge → **Race it**;
   - a reveal to watch: "The haul is in · Knotted Buoy" → **See**;
   - an Untangle to play: "Robin untangled ten. Your turn at the knots." → **Untangle**;
   - an unfinished Solo run on this device: "Solo run · rack 4 · two floats left" → **Carry on**.
3. **Sealed** (rounds I have played and the partner has not): "Sealed until Robin plays", each row opening my
   own result; rows older than 72 hours show **Bank it** (4.11).
4. **Start**: primary **New rack** (opens Setup), secondary **Solo run**.
5. `VouchInbox` from `word-play-kit` (renders nothing when empty).
6. **Records** strip: head-to-head rack rounds (`useStats('word-flotsam').h2h`), my best raw score on one
   rack, catches found (lifetime, each partner), best Solo run for each partner ("7 racks"), fastest
   Untangle each.
7. **History**: the 10 most recent finished rounds and Solo runs (name, mode, score line); a tap opens the
   result.
8. Header action "?" opens `HowToSheet` (6.5) through `useHowTo('word-flotsam')`, which also opens it on the
   first visit.

States:

- Dictionary loading (`useDictionary().status === 'loading'`): the Start buttons show a shimmer and
  "Unpacking the dictionary…". Dictionary error: `EmptyState` "The dictionary didn't wash in" with **Try
  again** (`retry`).
- Empty lobby: `EmptyState` with a drawn driftwood plank, "Nothing on the tideline yet. Go and comb it." and
  the two Start buttons.
- Offline (`useConnection().online === false`): a chip "Offline: Solo run and racks you've already opened
  still work".
- Not paired: `PartnerGate` wraps **New rack**; **Solo run** stays enabled.

### 3.2 Setup `/new`

Two segmented controls, each with a one-line explainer, then one button.

- **Game**: `Rack race` (default) · `Untangle` (then-tier). Rack race: "Seven letters, ninety seconds, every
  word you can find." Untangle: "Ten scrambled words. Fastest total wins."
- **Style** (Rack race only): `Clash` · `Echo`. Clash: "Words you both find cancel out. Think sideways."
  Echo: "Words you both find count double for both of you. Think alike."
- **Way to play** (Rack race only, appears with the then-tier Live mode): `Ghost` (default) · `Live`.
  Ghost: "Play now; Robin races your trail later." Live: "Both here now, one countdown." (with "Robin isn't
  around right now" underneath when presence says offline; still selectable).

Primary button **Wash them ashore**. It creates the round (5.2) and navigates to `/r/:roundId` (Ghost),
`/live/:roundId` (Live) or `/u/:roundId` (Untangle) with `replace: true`. The last choices are remembered in
`useMySetting('word-flotsam.lastSetup', …)`.

Disabled with a reason line: five shared rounds already open ("Five racks are already waiting on the
tideline. Race one first."), offline ("Shared racks need a connection to start. Solo run works offline."),
not paired (`PartnerGate`), dictionary not ready.

### 3.3 Rack play `/r/:roundId`

Layout, top to bottom (fits 360 × 640 without scrolling):

1. **HUD row** (44 px): `RoundTimer` with `totalMs={90_000}` on the left; my raw score in `font-display` in
   the centre; the **opponent chip** on the right:
   - Ghost with a ghost: `GhostBar run={ghost} elapsedMs={…} label="Robin's ghost"`, plus a small flag glyph
     and the label "has the catch" from the moment `ghostAt(run, elapsed).events` contains a `'c'` event;
   - Ghost without one: "You set the pace";
   - Live: partner `Avatar`, raw score, word count, catch flag; the chip bumps on each update.
2. **Tide chart** (28 px): one bucket per word length that has common answers, each "length · found/total",
   for example `4 · 3/11   5 · 1/6   6 · 0/3   7 · 0/1`. The 7 bucket carries a flag glyph that fills when I
   find a catch. Three-letter words and deep finds are not in the chart (4.4).
3. **Found list**: `FoundWordList layout="chips" sort="recent" freshWord={last}`, two rows high, scrolling
   inside itself.
4. **Toast anchor**: `WordToastHost` positioned above the rack.
5. **Rack**: `LetterRack` driven by `useRack(payload.letters)`: entry line, seven tiles (4 + 3 under 400 px
   wide), then Shuffle, Backspace and **Catch**. `minLength={3}`.
6. Header overflow menu: **I'm done** (end early, with a confirm) and **Settings**.

Phases:

- **Curtain** (before Start): the rack shows seven face-down tiles (`LetterTile letter=""`), the round's
  name, style, "90 seconds", "Robin's ghost is waiting" or "You set the pace", the line "The clock doesn't
  pause once you start.", and the primary button **Start**. Start is disabled until the dictionary is ready
  and the rack document is in the local cache. Tapping it runs a 3-2-1 and turns the tiles over at
  `startedAt`. In Live there is no button; this phase is the shared countdown.
- **Playing**: as laid out above. Hardware keys also work (4.3).
- **Time**: input locks, a wave washes the rack away, the entry is sealed and submitted, and the screen
  replaces itself with the result route.

Entering this route in other situations:

| Situation | Behaviour |
|-----------|-----------|
| My clock is running (run document exists, `now() < endsAt`) | Resume with the words in my local draft and the true remaining time |
| My clock ran out and a draft exists | Finalise from the draft (`endedBy: 'recovered'`), go to the result |
| I have already submitted | Redirect to the result |
| Rack document not in the cache and offline | "This rack hasn't reached your phone yet. Reconnect to fetch it." with **Solo run instead** |
| Unknown `roundId` | `EmptyState` "The tide took that one back." with a link to the lobby |
| Round is `banked` and I have not played | "Sam kept this one as a solo run." with a link to the lobby |

### 3.4 Rack result `/r/:roundId/result`

**While sealed** (the partner has not played): my list as columns with points and deep-find marks, my raw
score, my catch line ("You hauled in LANTERN at 0:23" or "The catch stayed out there"), and the note "Sealed
until Robin plays. The ones that got away surface then." No missed words are shown yet (they would spoil
nothing for me, but showing them on the reveal is the reward). Below it:

- **Send as a challenge** panel (only when I set the pace and have not sent yet): a horizontal row of
  preset teases (6.3) with "No message" selected by default, and the button **Send to Robin**. After
  sending: "Challenge sent" with the chosen tease.
- `SealedWaiting` with the three actions from 2.4.
- **Bank it as a solo run** once the round has been sealed for 72 hours.

**When both entries are revealed**, the haul plays once per device (later visits show the static page; a
**Replay** button repeats it; **Skip** jumps to the static page; reduced motion shows the static page):

1. **Pairs** (up to 5 s): each word both found slides in from both sides and meets in the middle. Clash:
   the two chips burst, "±0". Echo: they fuse into one glowing chip, "×2". The first 8 pairs animate one by
   one (300 ms each); the rest arrive together. Counter: "6 words clashed" or "6 echoes".
2. **Lists** (about 3 s): `FoundWordList layout="columns"`, mine left, partner's right, sorted longest
   first; shared words carry the `shared` badge and, in Clash, a struck-through score; both style scores
   count up; verdict line (6.4).
3. **The catch card**: the full-length word in large tiles with one of four states: both found it ("Both
   of you. Sam at 0:23, Robin at 1:02."), only me, only the partner, or neither ("It got away from both of
   you."). A rack with several full-length words lists each with its finder.
4. **The ones that got away**: every word neither partner found. Common words first, longest first then
   A to Z, the first 12 shown with "Show all 23". Then a collapsed group **Small fry and deep water (41)**
   holding the remaining dictionary words (three-letter words and non-common words), same order. Denied
   words are never listed.
5. **Deep finds**: non-common words of 4+ letters either partner found, each with its finder and a "first
   on the Raft" tag where `recordFind` returned `first: true`.
6. Words I asked my partner to vouch for during the round, with their status, and `VouchInbox` for asks
   addressed to me.

Footer: **Rematch** (same settings, new round; in a Live round this is **Another rack**, 4.8), **Solo run**,
**Back to the shore**. In Echo the headline is the echo tier and the joint total; the winner line sits below
in smaller type.

### 3.5 Live room `/live/:roundId` (then-tier)

`LiveLobby session={live}` from the Live kit: both otters at the tideline, Ready toggles, the kit's invite
nudge, and an always-visible fallback **Play it now and leave a ghost** (goes to `/r/:roundId` as a Ghost
round). The lobby is mounted only once the dictionary is ready and the rack document is cached (a shimmer until
then), so nobody can be ready without letters. At `session.startAt` both phones move to `/r/:roundId` with the clock
running (4.8).

### 3.6 Solo run `/solo` and `/solo/run/:runId`

`/solo` is one route with three phases held in a local document (5.4), so a reload restores it.

- **Start card**: my best run ("Best: 7 racks · 212 points"), my partner's best if they have one, three
  floats drawn on a line, the rules in two sentences, and **Push off**. With calm mode on (section 9) the
  button reads **Push off, no clock**.
- **Play**: the rack-play layout with a solo HUD: three floats (lost ones sunk and marked with a cross),
  "Rack 4", the run's total score, and `RoundTimer` for this rack's clock. No opponent chip. Once I find a
  catch, a wide secondary button **Next rack** appears above the rack and stays until the clock ends.
- **Breather** (between racks, untimed): what happened on that rack: "Hauled in LANTERN" or "The one that
  got away: LANTERN" (with a float sinking), points for the rack, words found, up to 6 missed common words
  ("Show all" expands), deep finds. Buttons: **Next rack** (primary) and **End the run here**. When the
  third float is lost the only button is **See the run**.

`/solo/run/:runId` is the summary: racks cleared, total score, "New best!" when it is one, a row per rack
(name, caught or got away, points, best word), the longest word of the run, deep finds, and **Push off
again**. Then-tier: each timed rack row has **Send to Robin** (4.9). An unknown or foreign `runId` shows the
summary read-only if its document exists (my partner's run), otherwise the "tide took that one back" state.

### 3.7 Untangle `/u/:roundId` and `/u/:roundId/result` (then-tier)

Play layout:

1. HUD: a count-up stopwatch (`m:ss.s`, from `now() − startedAt`), ten pips (solved filled, skipped
   hollow with a dash, current pulsing), and "+20 s" chips that appear for skips.
2. The current scramble on a `LetterRack` (`minLength` = the word's length, `submitLabel="Untangle"`).
   Picking the last letter submits automatically.
3. **Skip (+20 s)**, enabled 5 seconds after the word appears.

Curtain before Start: "Ten knots. The clock starts when you do and doesn't pause." After the tenth word (or
the 5-minute ceiling) the entry is sealed and the result route opens.

Result while sealed: my total and my ten rows (scramble, my answer, my time or "skipped"), with
`SealedWaiting`. Revealed: a two-column table with one row per word (the intended answer, my time, my
partner's time, a small mark beside the faster one), both totals, the verdict line, and **Rematch**.

---

## 4. Rules and mechanics

Constants live in `config.ts` and are named here in `CODE_STYLE`.

### 4.1 The rack

- `RACK_LENGTH = 7`, `MIN_WORD = 3`, `RACK_SECONDS = 90`.
- Generation: `generateRack(dict, next, { length: 7 })` from `word-puzzle-kit`, which guarantees at least
  one **common** seven-letter word and 15 to 40 common sub-words, and never plants a denied word. Then
  `solveRack(dict, rack, 3)` gives `{ all, common, fullLength }`.
- **Catch words** are every entry of `fullLength` (any dictionary word using all seven letters). The
  **named catch** shown in results is the alphabetically first full-length word that is also in `common`.
- Defensive check: if `fullLength` contains no common word (kit bug or mismatched dictionary), re-roll with
  `hashSeed(String(seed), 'retry', String(n))` for `n = 1..5`; if all fail, the route shows "That rack
  wouldn't wash ashore" with **Try again**.
- **Starting order.** The stored `letters` are `[...scramble(dict, namedCatch, next)]`, so the rack never
  opens spelling a word and both phones start from the same arrangement.
- The feature stores counts with the puzzle so both phones draw the same tide chart on different builds:
  `byLength` (number of common words per length), `commonCount`, `maxCommonScore` (sum of `TRACE_SCORE` over
  `common`) and `catchCount` (`fullLength.length`). Solution lists are never stored (overview 3.5).
- Each rack gets a display name from `rackName(seed)` (6.6).
- Shared racks are created once with `ensurePuzzle('word-flotsam', 'r.' + roundId, generate, {
  kind: 'round', genVersion, dictVersion })` when the round is set up, and read with `usePuzzle(…, { enabled })`, where
  `enabled` waits for the dictionary (either call creates the rack if it is missing; one wins). The `generate`
  callback receives the kit's seed and builds `const r = rng(seed); const next = () => r.next();`. Solo racks
  are generated locally and never stored in shared documents (4.9).

`common` holds words of 4 to 7 letters by design of the kit. Three-letter words are playable and score, but are never "common": they are **small fry**. The spec
never hard-codes this; everything derives from `solveRack(...).common`.

### 4.2 Building and submitting a word

Input is `LetterRack` + `useRack(payload.letters)`; each tile can be used once per word because a picked tile
leaves the rack. **Shuffle** is available at any time, permutes only unpicked tiles, and is display-only
(never synced, never part of game state).

On **Catch** (or Enter), in this order:

1. If the round is not in its playing phase, or `now() > endsAt + SUBMIT_GRACE_MS` (250), ignore.
2. `const r = entry.submitWord(rack.word)`, where
   `entry = useWordEntry(dict, { minLength: 3, maxLength: 7, multiset: letters.join(''), seen }, opts)` and
   `seen` is the set of my accepted words this round.
3. `r.ok` → **accept**: append the word to my words, add `TRACE_SCORE(word.length)` to my raw
   score, `recorder.mark('w', points, rawScore)` (the third argument is the running total the ghost bar draws), persist the draft, send a Live tick when in a Live round, call
   `rack.clear()`, play the juice (section 8). If `word.length === 7`, run the catch step (4.5).
4. `repeat` → the kit's toast ("Already in the net."), the existing chip pulses, `rack.clear()`.
5. `unknown` → the kit's toast, with its **That's a word!** button when the word is askable. The picked
   letters **stay** in the entry line so the player can fix the word. No penalty.
6. `too-short` cannot happen through the rack (Catch is disabled under three letters); from hardware keys
   it shows the kit's short toast and keeps the letters.

`useWordEntry` options: `moduleId: 'word-flotsam'`, `clearOn: 'never'` (the feature clears the rack),
`praise: true` with the lines in 6.1, and `recordFinds: false` in versus rounds, `true` in Solo run (4.10).

There is no penalty for any rejection and no limit on submissions.

### 4.3 Typing

While the play screen is in its playing phase a `keydown` listener (ignored when a sheet or dialog is open)
maps physical keys:

| Key | Action |
|-----|--------|
| a to z | `pickIndexForLetter(rack.order, rack.picked, ch)` → `rack.pick(i)`; the first unpicked tile showing that letter, left to right; no such tile → `wordFx.reject('bump')` |
| Backspace | `rack.backspace()`; with nothing picked, nothing |
| Enter | submit (4.2) |
| Space | shuffle |
| Escape | `rack.clear()` |

`pickIndexForLetter` is a pure function and is the "or type" half of the input rule. On a phone without a
keyboard nothing changes; the rack is the keyboard.

### 4.4 Scoring

`TRACE_SCORE` from `word-kit` (do not redefine it):

| Letters | 3 | 4 | 5 | 6 | 7 |
|---------|---|---|---|---|---|
| Points | 1 | 2 | 4 | 6 | 9 |

- **Raw score** = sum of `TRACE_SCORE` over my accepted words. Shown during play, in the partner chip and in
  the ghost bar. The catch carries no extra points; its reward is the moment, the flag, and in Solo run the
  next rack.
- **Clash score** = sum over my words that my partner did **not** find. Shared words score 0 for both,
  including the catch.
- **Echo score** = sum over my words, with words my partner **also** found counted double.
- "Shared" means the identical lowercase string in both lists.
- **Round outcome:** the higher style score wins; equal scores are a **draw** (no tie-break; a draw is
  celebrated as "In sync").

Worked example on fixture A (letters of LANTERN, 6.7). Sam: lantern, antler, learn, rent, tan
(9 + 6 + 4 + 2 + 1 = raw 22). Robin: lantern, rental, learn, neat, late, ant (9 + 6 + 4 + 2 + 2 + 1 = raw 24).
Shared: lantern, learn (13 points). Clash: Sam 9, Robin 11. Echo: Sam 35, Robin 37. Both found the catch, so
the together reward is requested even though it cancelled in Clash.

Intentional, as in Tidepool: the *margin* is the same under both styles, because shared words move both
scores by the same amount. The styles differ in what the round feels like and what is celebrated. Clash
headlines the winner. Echo headlines the pair:

- **Echo tier** by number of shared words: 0 to 3 "Two tidelines" · 4 to 7 "Same stretch of sand" ·
  8 to 12 "In step" · 13 or more "One haul".
- **Joint total** = both Echo scores added; the Raft's best joint total is a record.

**Tide chart.** `tideChart(byLength, foundWords, isCommonAnswer)` returns, for each length in `byLength`,
`{ length, total, found }` where `found` counts my accepted words of that length for which
`isExpected(dict, word)` (from `word-puzzle-kit`) is true, clamped to `total`. It is shown to both partners in every rack mode, so it is
part of the game and not a hint (no badge). Do **not** use `dict.isCommon`: it knows only the narrower common tier, so
familiar words would never count and a clean sweep could not be reached. A **clean sweep** is `found === total` in every bucket.

### 4.5 The catch

- Any accepted word of seven letters is a catch (so a vouched seven-letter word counts too).
- First catch of a rack for me: set `catchAt = elapsedMs`, `recorder.mark('c', undefined, rawScore)`, send the Live tick with
  `caught: true`, fill the flag on the tide chart, play the big moment (section 8). The moment is an overlay
  with `pointer-events: none`; it never blocks input and the clock keeps running.
- Further catches on a rack with several full-length words are ordinary 9-point words with the smaller
  line "Another one, whole!".
- **Both caught.** When a versus round is revealed and both entries have `catchAt !== null`, the round is a
  *shared catch*: the together reward is requested once (7.1) and the catch card says so. This holds in
  Ghost and Live, Clash and Echo.

### 4.6 The clock

- All times come from `now()`. Never `Date.now()`.
- Ghost and Solo: tapping **Start** sets `startedAt = now() + COUNTDOWN_MS` (3000) and
  `endsAt = startedAt + seconds × 1000`, and immediately writes my run document (versus) or local run
  (solo). Letters turn over at `startedAt`.
- Live: `startedAt = session.startAt` (the Live kit's shared start instant), same formula for `endsAt`.
- The clock never pauses in a versus round: not when backgrounded, not on reload. A rack cannot be
  restarted or replayed by the same member.
- The last submit is accepted up to 250 ms after `endsAt`. `RoundTimer` warns from 10 seconds.
- **I'm done** ends my round early after a confirm ("End with 0:42 left?"; can be switched off in
  settings).
- **Finalising** (clock end, early end or recovery), in this order: build the entry → `submit(entry)` on
  the sealed round → `saveGhost` → merge `submittedAt` into my run document → merge
  `played.<me> = submittedAt` into the round document → send the notification (7.2) → delete the draft.
  Every step is idempotent; finalising twice is a no-op because the sealed entry already exists.
- **Recovery:** opening the app after `endsAt` with a draft present finalises from the draft with
  `endedBy: 'recovered'`. If my run document exists but this device has no draft (another device, cleared
  storage): with time left, continue with an empty list; with time up, ask "Your clock on this rack has run
  out. Seal it with what was saved (0 words)?" and submit an empty entry on confirm.

### 4.7 Ghost rules

- Every versus run is recorded with `useGhostRecorder()`: `start()` at `startedAt`,
  `mark('w', points, rawScore)` per accepted word, `mark('c', undefined, rawScore)` at the first catch,
  `finish(rawScore)`; then `saveGhost('word-flotsam', roundId, run, { keep: true, notify: false })` (`keep`: an open
  round may outlive the kit's 14-day clean-up; no kit notice, because 7.2 sends its own). Times and points only, never words, so the run is safe to read
  before the reveal. The kit caps a run at 300 events and 3,800 bytes, far above what 90 seconds
  can produce; no cap of our own.
- When I tap Start, my partner's ghost (`useGhost`) is snapshotted if it exists. If it does not exist yet I
  set the pace, even if my partner finishes while I am still playing.
- The ghost bar shows raw points. The curtain says once: "The ghost shows raw points. Clashes are settled
  at the end." (or "Echoes are counted at the end.").
- A ghost that ended early shows its final score with a "packed up early" tag.

### 4.8 Live rules (then-tier)

The Live kit does the meeting and the countdown, nothing else: it pauses its own round when a phone drops or goes to
the background, and this clock never pauses. Tidepool works the same way.

1. The Live room mounts `useLiveSession({ feature: 'word-flotsam', sessionId: roundId, init: {}, onDrop: 'end' })` and
   `<LiveLobby soloLabel="Play it now and leave a ghost" onSolo={…}>`. One session per round, so nothing has to be
   reset for **Another rack**. The lobby's Live banner links to the round the partner is waiting in.
2. Both tap Ready; the kit counts down to `session.startAt`, the same server instant on both phones. At that instant
   each phone writes its own run document and replaces the route with the play screen. A countdown called off more
   than 1.5 s before zero returns to the lobby; closer than that, the start stands.
3. Each accepted word sends `{ k: 'tick', raw, count, caught }` on `useChannel('word-flotsam.ticks.<roundId>')`.
   Best-effort: the last tick is repeated every 4 s. Never words.
4. **I'm done** ends my own round. Each phone finalises its own (4.6). The reveal appears on both phones as soon as
   both sealed entries exist.
5. No pausing, and no `ReconnectOverlay`. If my partner's phone drops (presence), mine continues and the chip reads
   "Robin drifted out of sight. The clock keeps going." Their phone resumes from its draft if it returns in time, or
   finalises from the draft afterwards. If they never saw the tiles turn over they have no run document and simply
   race my ghost later.
6. **Another rack** on a Live result creates a new round with the same style and `way: 'live'`, merges
   `next: newRoundId` into the finished round document and goes to `/live/<newRoundId>`. The other phone's
   result footer then shows **Join Robin for another**.

### 4.9 Solo run

- `FLOATS = 3`. A run is a sequence of racks numbered from 1.
- Rack `i` is generated on the device from `hashSeed('word-flotsam', 'solo', me.id, runId, String(i))`
  using the rules of 4.1. Nothing is written to shared documents during the run.
- Clock for rack `i`, `soloSeconds(i)`: racks 1 to 3 → 90 s · 4 to 6 → 80 s · 7 to 9 → 70 s · 10 and
  later → 60 s.
- A rack is **cleared** when I find a catch before its clock ends. After the catch I may keep combing for
  points until time, or tap **Next rack** at once.
- A rack whose clock ends without a catch **gets away**: one float sinks. The breather names the catch.
- The run ends when the third float sinks, or when I tap **End the run here** on a breather (no float is
  lost for stopping).
- Breathers are untimed. The clock of a rack never pauses once started; reopening after its `endsAt`
  resolves the rack from the saved words (cleared if a catch is among them, otherwise got away).
- **Run result:** `cleared` (racks cleared), `played`, `score` (sum of raw scores over all racks). One run
  is better than another when it has more `cleared`; on equal `cleared`, the higher `score`
  (`isBetterRun`). The personal best shown everywhere is **racks cleared**.
- **Calm mode** (per device, then-tier): no clock (`RoundTimer calm`). A rack ends when I find a catch and
  tap **Next rack**, or tap **Let this one go** (the catch is named, a float sinks). Calm runs carry a small
  otter badge and never set a best or post to the feed.
- Deep finds are recorded as they are found; vouch asks work as in versus.
- Then-tier, **Send to Robin** on a timed rack in the run summary: after a two-button style prompt (Clash
  or Echo), one `db.batch` creates a Ghost round from that exact rack: the round document, the stored
  puzzle (`ifRev: 0`), my sealed entry, my ghost and my run document, using that rack's clock length
  (`payload.seconds`). The result is an ordinary sealed Ghost round. Needs a connection.

### 4.10 Vouching and deep finds

- An unknown word built from the rack can be sent for vouching through the kit's toast button
  (`useLexicon().ask` inside `VouchPrompt`). The kit's own queue cap (five pending asks) is the only limit.
  An asked word does **not** score. Asks never appear on the partner's play screen; they surface in
  `VouchInbox` on results and lobbies.
- The result page lists the words I asked during this round: lexicon entries with `askedBy === me`,
  `askedIn === 'word-flotsam'` and `startedAt ≤ askedAt ≤ endedAt + 5000`. A vouched word is accepted in
  every later round; a finished round is never re-scored ("Vouched. Worth 4 next time.").
- **Deep finds in versus rounds** are held back so the shared finds collection cannot leak a word while
  the round is sealed: `recordFinds: false` during play, the feature shows its own
  `say('deep-find', 'Deep find! {WORD}.')` toast, and each phone calls `recordFind(word, 'word-flotsam')`
  for its own deep words when the round is revealed (or banked). Solo run records immediately.

### 4.11 Limits, banking and housekeeping

- At most `MAX_OPEN = 5` shared rounds (rack or Untangle) in which at least one partner has not played.
- **Banking:** when a round I have played has stayed sealed for `BANK_AFTER_MS` (72 hours), I can bank it.
  Confirming merges `status: 'banked', bankedBy: me.id` into the round document, reports it as a solo
  finish (7.1), records my deep finds, and clears the partner's inbox item. The partner's lobby card
  disappears.
- Do not call `forceReveal()` when banking: a partner who was mid-run still submits, and the round then reveals as
  usual. `RunDoc.reported` keeps each member to one finish.
- Then-tier housekeeping on lobby open: for rounds beyond the 30 most recent finished ones, delete their
  run documents; keep at most 20 Solo run summaries per member. Round documents keep their summaries.

### 4.12 Untangle (then-tier)

- **The ten:** `UNTANGLE_LENGTHS = [5, 5, 5, 5, 6, 6, 6, 7, 7, 7]`, played in that order. Each word is
  `pickAnswer(dict, next, { length, avoid })` (common, not denied; `avoid` holds the words already picked);
  re-pick, up to 20 times, while `sharesStem(word, earlier)` is true for any earlier word. Each scramble is
  `scramble(dict, word, next)`.
- Only the ten scrambles are stored (`usePuzzle('word-flotsam', 'u.' + roundId, …)`), never the answers.
- **Accepting:** any dictionary word that uses all the letters is correct (a scramble of "tired" accepts
  "tried"): `checkWord(dict, raw, { minLength: n, maxLength: n, multiset: scramble })`, with
  `recordFinds: false` and no vouch button (`toasts: false`; the feature shows its own shake). A wrong
  arrangement shakes, keeps the letters and costs only time. The answer named in results is
  `dict.anagrams(scramble, 'common')[0]`.
- **Clock:** Start sets `startedAt = now() + 3000`. It counts up and never pauses. Each word's time runs
  from the moment it appears to the moment it is solved or skipped; the next word appears immediately.
- **Skip** is enabled `SKIP_AFTER_MS` (5000) after a word appears and adds `SKIP_PENALTY_MS` (20 000).
- **Ceiling:** at `UNTANGLE_CEILING_MS` (300 000) of elapsed time every unsolved word is skipped
  automatically and the entry is finalised.
- **Total** = `min(elapsed, 300 000) + 20 000 × skips`, in milliseconds. Lower wins. Totals are compared
  after rounding to tenths of a second; equal → draw.
- Sealed compare through `useSealedRound('word-flotsam', roundId)`; no ghost. Finalising, recovery, limits
  and banking follow 4.6 and 4.11 (draft holds the per-word times; reopening after the ceiling finalises).

### 4.13 Edge cases

- Both partners open the same new rack at the same instant → `usePuzzle` create-if-absent; one rack wins.
- Both tap Start within the same few seconds on a Ghost round → neither has a ghost to race; both "set the
  pace"; the reveal is unaffected.
- Zero words is a valid entry. Two zero entries draw.
- Different cached builds never block play. Scores depend only on word strings; missed-word lists come
  from each phone's own solve and may differ slightly. Lists are trusted as submitted (a word my
  partner's dictionary would reject still counts as found).
- A rack with several full-length words: any of them is a catch for clearing, flags and the shared catch.
- Same member on two devices: the run document carries the clock; words live in the draft of the device
  that found them; whichever device submits first defines the entry.
- The partner leaves the Raft → shared cards show `PartnerGate`; Solo run is unaffected.
- A challenge can be sent once per round; the panel disappears once `challenge` is set or the partner has
  played.

---

## 5. Data model

No strict-private documents. Sealing is `useSealedRound`'s default, `casual`: the entry is scrambled in a shared
document and the app never shows it early, but the server does not lock it. Honour system throughout: the rack also
sits in the local cache before Start and is simply not shown.

### 5.1 Collections

| Collection / id | Written by | Write type | Shape |
|-----------------|-----------|------------|-------|
| `word-flotsam.daily` / `r.<roundId>`, `u.<roundId>` | `usePuzzle` (first opener) | compare-and-set create-if-absent | `StoredPuzzle<RackPayload>` / `StoredPuzzle<UntanglePayload>` |
| `word-flotsam.rounds` / `<roundId>` | both phones | create: plain `set`; later: plain `merge` of member-keyed or deterministic fields; `pairReported` by compare-and-set | `RoundDoc` |
| `word-flotsam.runs` / `<roundId>.<memberId>` | its member | plain `set` / `merge`; `reported` by compare-and-set | `RunDoc` |
| `word-flotsam.sealed` / kit-defined | `useSealedRound` | create, once; casually sealed; at most 2,000 bytes | `FlotsamEntry` / `UntangleEntry` |
| `word-flotsam.ghosts` / kit-defined | `saveGhost` | plain | `GhostRun`, under 4 KB |
| `word-flotsam.solo` / `<runId>` | its member, at run end | plain `set` | `SoloRunDoc` |
| `word-flotsam.records` / `<memberId>` | its member | plain `merge`, `db.inc` for counters | `RecordsDoc` |
| `word-kit.lexicon`, `word-kit.finds` | `word-kit` only | through `useLexicon`, `recordFind` | shared domain contract |

`roundId` and `runId` come from `newId()`. All ids use only `[A-Za-z0-9._-]`.

### 5.2 Document shapes

```ts
type Style = 'clash' | 'echo';
type Way = 'ghost' | 'live';
type RoundKind = 'rack' | 'untangle';

interface RackPayload {
  letters: string[];                       // 7 lowercase letters in starting (scrambled) order
  seconds: number;                         // 90, or the solo clock when sent from a Solo run
  byLength: Record<string, number>;        // common words per length, e.g. { '4': 11, '5': 6, '6': 3, '7': 1 }
  commonCount: number; maxCommonScore: number; catchCount: number;   // from solveRack at creation
  name: string;                            // e.g. 'Knotted Buoy'
}
interface UntanglePayload { scrambles: string[]; name: string }      // 10 scrambles, lengths 5,5,5,5,6,6,6,7,7,7

interface RoundDoc {
  v: 1; kind: RoundKind; name: string;
  style: Style | null;                     // null for untangle
  way: Way;                                // 'ghost' for untangle
  createdBy: MemberId; createdAt: number;
  status: 'open' | 'done' | 'banked';      // 'done' is merged by whichever phone first sees both entries revealed
  played?: Record<MemberId, number>;       // submittedAt per member (merged by that member)
  challenge?: { by: MemberId; tease: string | null; at: number };
  summary?: RackSummary | UntangleSummary; // merged on reveal; a pure function of the two entries
  pairReported?: MemberId;                 // set once by compare-and-set; that phone sends pair-level events
  bankedBy?: MemberId;
  next?: string;                           // Live "Another rack": the follow-up round id
}
interface RackSummary {
  score: Record<MemberId, number>; raw: Record<MemberId, number>; count: Record<MemberId, number>;
  shared: number; winner: MemberId | 'draw';
  caught: Record<MemberId, boolean>; best: Record<MemberId, string>;   // longest word, ties A to Z; '' if none
}
interface UntangleSummary {
  totalMs: Record<MemberId, number>; skips: Record<MemberId, number>; winner: MemberId | 'draw';
}

interface RunDoc {
  round: string; member: MemberId; way: Way;
  startedAt: number; endsAt: number;       // server ms; untangle: endsAt = startedAt + ceiling
  submittedAt?: number; reported?: boolean;
}

interface FlotsamEntry {                    // sealed result R for a rack round
  v: 1;
  words: string[];                         // accepted words in the order found (no times: nothing shows them)
  raw: number;
  catchAt: number | null;                  // ms from start to my first seven-letter word
  startedAt: number; endedAt: number;
  endedBy: 'clock' | 'early' | 'recovered';
  dictVersion: string;
}
interface UntangleEntry {                   // sealed result R for an untangle round
  v: 1;
  times: (number | null)[];                // ms spent on each of the ten; null = skipped
  answers: (string | null)[];              // what I entered
  skips: number; elapsedMs: number; totalMs: number;
  startedAt: number; endedAt: number;
  endedBy: 'done' | 'ceiling' | 'recovered';
}

interface SoloRunDoc {
  by: MemberId; at: number; calm: boolean;
  cleared: number; played: number; score: number;
  racks: { name: string; letters: string; caught: string | null; got: string | null;   // got = named catch when missed
           points: number; best: string }[];                                            // at most 40 rows; later racks only counted
  longest: string;
}
interface RecordsDoc {
  bestRaw?: number;                        // best raw score on one 90-second rack (versus or solo)
  bestSolo?: { cleared: number; score: number; runId: string; at: number };
  bestUntangleMs?: number;
  catches?: number; words?: number;        // lifetime counters (db.inc)
  longest?: { w: string; at: number };
  bestJointEcho?: number;                  // each phone merges it into its own record at the reveal
}
```

### 5.3 Ghost events

`{ t, k: 'w', v: points, s: rawScore }` per accepted word and `{ t, k: 'c', s: rawScore }` at the first catch. `finalScore` is the raw
score. Nothing else is recorded.

### 5.4 Local-only state (`idb-keyval`, never synced)

- `word-flotsam:draft:<roundId>` → `{ words, raw, catchAt, ghostEvents }` (rack) or `{ times, answers,
  index, wordStartedAt }` (untangle); rewritten on every accepted word, solve or skip.
- `word-flotsam:solo` → the active Solo run: `{ runId, calm, floats, index, phase: 'play' | 'breather' |
  'over', rack: RackPayload, startedAt, endsAt, words, raw, caught, done: SoloRunDoc['racks'], score }`.
- `word-flotsam:seenHauls` → round ids whose reveal this device has already animated (keep the last 50).

Settings: `useMySetting('word-flotsam.lastSetup', …)`, `…confirmEndEarly` (true), plus the kit's
`useCalmMode()` and `useHowTo('word-flotsam')`.

### 5.5 Ephemeral traffic (Live, then-tier)

```ts
// useChannel('word-flotsam.ticks.<roundId>')
interface Tick { k: 'tick'; raw: number; count: number; caught: boolean }
```

Presence: `setPresence({ flotsam: { at: 'live', id: roundId } })` while in the Live room (cleared on
leaving), used only for the lobby's Live banner. Nothing durable depends on channel messages.

### 5.6 Derived, never stored

Solutions (`solveRack`), the tide chart, missed words, the per-round comparison (`compareLists`), my state
for each round (`roundRowState`: `fresh` · `ghost-waiting` · `playing` · `sealed` · `reveal-ready` ·
`revealed` · `banked`) and the lobby cards. Each is a pure function of documents plus the dictionary.

---

## 6. Content needed

Flotsam is generator-driven; authored content is short strings. Everything is new writing in the domain
voice: warm, brief, a little dry, never a referee. No currency words (no shells, no pearls) in any name.
All strings live in `data/copy.ts` and `data/names.ts`.

### 6.1 Praise by length (one fixed line per length, plus 2 alternates each: 12 strings)

| Letters | Line |
|---------|------|
| 3 | "Small fry." |
| 4 | "On the line." |
| 5 | "Good haul." |
| 6 | "That's a heavy one!" |

Other in-round strings (about 10): "Deep find! {WORD}." · "Ten seconds. The tide's turning." · "Robin
drifted out of sight. The clock keeps going." · "The ghost shows raw points. Clashes are settled at the end."

### 6.2 Catch lines (8, chosen by seeded pick)

- "The catch! {WORD}, hauled in whole."
- "All seven. The net's full."
- "There it is. {WORD}."
- "{WORD}! It was right there the whole time."
- Further catches on the same rack: "Another one, whole!"
- When it got away (breather and catch card): "The one that got away: {WORD}." · "It got away from both of
  you." · "{WORD} was in there. Next tide."

### 6.3 Challenge teases (12 presets; the player picks one or "No message")

Short, playful, never needling, no assumptions about the couple. Examples:

- "Bet you can't find the catch."
- "Seven letters. One of us saw it."
- "I left you the easy ones. Kidding."
- "No pressure. Some pressure."
- "This one's sneaky. Good luck."
- "Race you to the tideline."
- "My paws were quick today."
- "Found something good in here."

### 6.4 Verdict lines (about 40: 4 to 6 per situation)

Situations: clash win, clash loss, the four echo tiers, draw, zero-word round, shared catch, catch missed by
both, untangle win, untangle loss. Placeholders `{me}`, `{partner}`, `{n}`, `{word}`. Losing lines are light
and credit something the loser did. Examples:

- Clash win: "You went left, {partner} went right. {n} points clear."
- Clash loss: "{partner} by {n}. {word} was a lovely pull, though."
- Echo "One haul": "{n} echoes. Were you two reading the same wave?"
- Echo "Two tidelines": "Hardly an echo. Same letters, different oceans."
- Draw: "Dead level. The otters are holding paws."
- Shared catch: "You both hauled in {word}. That one goes home with the two of you."
- Zero words: "The sand kept its secrets this time."
- Untangle win: "Ten knots, {n} seconds faster. Nimble paws."
- Sealed: "Sealed until {partner} plays. Meanwhile:"

### 6.5 How-to steps (`HowToSheet`, 5 steps, each with a tiny SVG)

1. "Seven letters wash ashore. Tap them into words of three letters or more."
2. "Each letter once per word. Shuffle whenever your eyes glaze over."
3. "Longer is better: 3 letters is 1 point, 7 is 9. All seven at once is the catch."
4. "Clash: words you both find cancel out. Echo: they count double for both."
5. "Play now and leave a ghost, or race side by side. Find the catch together and the otters celebrate."

### 6.6 Rack names (20 adjectives × 20 nouns, `rackName(seed)`)

Things that wash up, a little weathered. Examples: Knotted Buoy · Salted Crate · Sun-bleached Oar ·
Barnacled Bottle · Wandering Cork · Mossy Plank · Lost Lantern · Tangled Net. Avoid "Cove" (the otters'
home), currency words, and anything grim (no wrecks, no bones).

### 6.7 Otter commentary and test fixtures

About 16 otter one-liners for result pages, chosen by seeded pick. Examples: "I had it. I had it and I
shuffled." · "Seven letters and I found 'tan'." · "We make a good net, you and I."

Fixtures in `logic/fixtures.ts`, used by unit tests and the DEV test hook. The builder verifies every claim
with `solveRack` against the real dictionary before asserting on it, and adjusts the word lists (not the
rules) if the dictionary disagrees.

- **Fixture A**, letters of LANTERN (`l a n t e r n`, two n's). Expected catch: lantern. Sub-words used in
  tests: antler, rental, learn, rent, neat, late, tan, ant. Used for the scoring example in 4.4 and for
  `pickIndexForLetter` with a repeated letter.
- **Fixture B**, letters of PAINTER: expected to have three full-length words (painter, pertain, repaint),
  for the several-catches rules.
- **Untangle fixture**, ten scrambles with their intended answers, for example `nlogao` → lagoon ·
  `bbleep` → pebble · `rpeipl` → ripple · `rrcunet` → current · `lhtsiwe` → whistle · `nkbtale` → blanket ·
  `drite` → tired (also accepts tried) · `lhsoa` → shoal (also accepts halos).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All rewards and stats go through `wordMoment('word-flotsam', event)`; the platform's caps decide amounts
and Flotsam never names an amount. Two once-only guards:

- **Member-level events** (my finish, my bests): before reporting, `db.merge('word-flotsam.runs', id,
  { reported: true }, { ifRev: doc.rev })`; report only if that write succeeds. `ConflictError` → re-read
  and skip if already reported. `OfflineError` → retry on the next visit to the result.
- **Pair-level events** (`together`, feed posts about both partners): the same pattern on the round
  document with `{ pairReported: me.id }`. Only the phone whose write succeeds sends them.

Every `finished` and `together` also carries a `ref`, the kit's idempotency key: the round id for a shared round (also
when banked), the run id for a Solo run, and `day.<raftDayKey()>` for `together`. So catches, echoes and clean
Untangles earn **one Pearl per Raft day** between them (Pearls have no platform cap); the moment itself plays every
time. `best` values are kept per member by the kit, and the first value is a silent baseline: take "new best" from
`RecordsDoc`.

### 7.1 Events

| When | Event(s) |
|------|----------|
| A versus rack round is revealed (member-level) | `finished` · `mode: 'versus'` · `outcome: 'win' | 'loss' | 'draw'` |
| A revealed rack round is a shared catch (pair-level) | `together` · `reason: 'catch'` |
| Echo round revealed in the top tier, 13+ echoes (pair-level) | `together` · `reason: 'echo'` |
| My raw score on a 90-second rack beats `bestRaw` (versus or timed solo) | `best` · `key: 'raw'` · higher is better |
| Echo joint total beats my `bestJointEcho` (member-level: each phone for itself) | `best` · `key: 'echo-joint'` · higher is better |
| A Solo run ends having played at least one rack | `finished` · `mode: 'solo'` |
| A timed Solo run beats `bestSolo` (`isBetterRun`) | `best` · `key: 'solo-racks'` · `value: cleared` · higher is better |
| An Untangle is revealed (member-level) | `finished` · `mode: 'versus'` · `outcome` |
| An Untangle is revealed and both finished with no skips (pair-level) | `together` · `reason: 'untangle'` |
| My Untangle total beats `bestUntangleMs` | `best` · `key: 'untangle'` · lower is better |
| A round is banked | `finished` · `mode: 'solo'` |

A loss pays the same finish reward as a win apart from the platform's small win bonus (overview 3.8). A draw
maps to `together` inside the kit (its own `ref`, the round id). Calm Solo runs send only `finished`. Pearls are requested only through
`together`.

### 7.2 Notifications (all keyed; nothing else is ever sent)

Our own keys also end in `:<recipient's member id>`, because clearing a key clears it in both inboxes.

| Trigger | Kind | Title · body | Key | Cleared |
|---------|------|--------------|-----|---------|
| I finish a round my partner has not played | `turn` | "{me} left a ghost on the tideline" · "{name} · {style}. Race it whenever." (Untangle: "{me} untangled ten" · "Same ten are waiting for you.") | `word-flotsam:ghost:<roundId>` | when they submit, or on banking |
| I send it as a challenge | `turn` | "{me} sent you a Flotsam challenge" · the tease, or "{name} · {style}" | same key (the newer item replaces the older) | same |
| I finish a round my partner played first | `info` | "The haul is in" · "{name}: come and see who found what." | the kit's: pass this text as `useSealedRound`'s `notify: { title, body, link }`; never send a second one | `markSeen()` when they open the result |
| Live invite | — | the Live kit's own nudge (at most hourly) | — | — |
| Vouch asks | — | sent and batched by the word kits | — | — |

Links: `link('word-flotsam', '/r/<roundId>')` or `'/u/<roundId>'` for ghosts and challenges, the result
route for reveals. No reminders, no "you haven't played", no report of the partner's activity.

### 7.3 Activity feed (`activity.post`, each keyed, none for routine rounds)

| Moment | Text (a predicate) | Key | Notes |
|--------|--------------------|-----|-------|
| Challenge sent | "left a Flotsam challenge: “{tease}”" (no tease: "left a Flotsam challenge on the tideline") | `word-flotsam:challenge:<roundId>` | link to the rack; icon 🪣 |
| Shared catch | "both hauled in {WORD}" | `word-flotsam:catch:<raftDayKey>` | `together: true`; at most one per Raft day |
| Echo top tier | "echoed {n} words in Flotsam" | `word-flotsam:echo:<roundId>` | `together: true` |
| Clean sweep (every common word, alone, in a versus round or a timed solo rack) | "swept a whole rack clean in Flotsam" | `word-flotsam:sweep:<roundId or runId.index>` | rare |
| New Solo best of 5+ racks | "cleared {n} racks in a Flotsam solo run" | `word-flotsam:solo:<memberId>:<n>` | link to the run summary |

A drawn round is covered by the kit's "In sync" moment.

### 7.4 Stats

Through the kit and `stats`: plays, wins, draws, head-to-head (rack rounds and Untangles together). Kept by
the feature in `RecordsDoc`: best raw score, best Solo run, fastest Untangle, lifetime catches and words
(`db.inc` when a round is finalised), longest word, best joint Echo total. Derived from round documents:
shared catches (count of summaries with both `caught` true).

---

## 8. Juice and delight

All sound, haptics and bursts go through `@/core/fx` and `wordFx`, so device preferences apply.

- **Curtain:** seven face-down driftwood tiles bob on a drawn waterline; on Start they flip left to right,
  40 ms apart (`sfx.play('flip')`). In Live both otters peek over a dune during 3-2-1.
- **Picking:** tiles hop from the rack to the entry line (`wordFx.pick()`); Shuffle slides tiles to new
  slots in 180 ms (`wordFx.shuffle()`).
- **Accepted:** `wordFx.accept(length)`, `floatText('+4')` over the entry line, the chip drops into the
  found list, the matching tide-chart bucket ticks up with a small bounce. Six letters: a splash of
  particles.
- **The catch:** the seven entry tiles lift together and glow, a banner swings in with the word and a
  catch line (6.2), `sfx.play('levelup')`, `haptics.success()`, `celebrate('stars')` (small), my otter pops
  up holding the banner for 1200 ms, and the flag on the chart fills. Non-blocking. In Solo run the **Next
  rack** button slides in.
- **Rejected:** entry line wobbles (`shake={entry.shakeKey}`); the kit plays the sound.
- **Clock:** `RoundTimer`'s tide bar drains; during the last 10 s a waterline creeps up behind the rack.
  At time: `sfx.play('splash')` and the tiles wash out left to right.
- **Opponent:** the partner chip bumps on each tick; the ghost's marker is a small translucent otter that
  raises a flag when the ghost finds the catch (`sfx.play('notify', { volume: 0.3 })`).
- **Haul reveal:** Clash pairs burst as two bubbles (`pop`, pitch rising per pair); Echo pairs ring two
  tones a fifth apart and fuse with a glow. Scores count up with soft `coin` ticks. The winner's otter does
  a slow barrel roll; on a draw the otters hold paws with `celebrate('hearts')`.
- **Shared catch:** on the catch card the two otters carry the seven tiles off between them;
  `sfx.play('pearl')` only if the together reward was actually granted.
- **Got away:** the missed catch assembles letter by letter from the scrambled tiles with a rising tone,
  then an otter line (6.7).
- **Solo floats:** a lost float sinks with a single bubble; a cleared rack makes the remaining floats bob.
- **Deep find:** the otter tucks the chip into its pocket (domain cameo).
- **Untangle:** a solved word snaps straight like a pulled knot; pips fill with a tick; a skip leaves a
  small tangle glyph.

---

## 9. Accessibility and settings

- **No gesture required.** Everything is taps on real `<button>`s of at least 44 px (rack tiles 56 px at
  360 px wide, from `LetterRack`). Hardware keys work for the whole round (4.3).
- **Screen readers:** tiles are labelled by the kit ("letter A"); a polite live region announces "learn,
  4 points, total 15", rejections (from `WordToastHost`), the catch ("The catch! Lantern."), and time at
  60, 30 and 10 seconds (from `RoundTimer`). The tide chart has a text label: "Four letters: 3 of 11. Five
  letters: 1 of 6…". The haul reveal has a text summary ("6 words clashed. You 18, Robin 14. Both found the
  catch.").
- **Colour is never the only signal:** finder attribution is member colour plus initial plus solid or
  dashed pattern (kit); the catch flag is a shape; sunk floats carry a cross; faster-time marks in Untangle
  are a glyph.
- **Reduced motion** (`useReducedMotion()`): no flips, washes or reveal reel (static result page); the
  catch moment becomes a 300 ms highlight plus the banner; the waterline is a static bar.
- **Calm mode** (the kit's per-member preference): honoured in Solo run only (4.9). Versus racks and
  Untangle are always timed for fairness; the setup sheet says so and points to Solo run.
- **Text scaling to 200 %:** the HUD wraps to two rows, the tide chart wraps, lists scroll, the rack keeps
  its tile size.
- **Both themes** through semantic tokens only.
- **Settings sheet** (header menu on the lobby and the curtain): Confirm before ending early · the kit's
  `WordPrefsSection` (calm mode among them) · How to play. Sound and haptics follow the device preferences.
- **Left to later:** longer clocks or other handicaps for one partner; an untimed practice mode with hints.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-flotsam` is clean and every unit test in 11.3 passes.
2. A rack shows seven letters that do not spell a word, contains at least one common seven-letter word, and
   both phones show the same letters in the same starting order.
3. Words need 3+ letters and use each tile at most once; repeats and unknown words are rejected without
   penalty; an unknown word keeps its letters in the entry line; Shuffle works at any time and never
   changes the score or the other phone.
4. With a hardware keyboard, letter keys pick tiles (a repeated letter picks each copy in turn), Backspace
   unpicks, Enter submits and Space shuffles.
5. Raw scores follow `TRACE_SCORE` exactly (1 / 2 / 4 / 6 / 9). The tide chart counts only common words
   and matches `byLength` totals on both phones.
6. Finding any seven-letter word plays the catch moment once, fills the flag, and does not block input.
7. Clash zeroes shared words for both, Echo doubles them for both, equal scores draw. The fixture example
   gives 9–11 in Clash and 35–37 in Echo.
8. **Two-phone Ghost scenario:** A creates a Clash rack and plays it (ending early); B's lobby shows the
   ghost card and an inbox item within about a second; B's letters equal A's; B sees the ghost bar move
   and, if A found the catch, the ghost's flag at the right moment; when B finishes, the haul plays on B
   and A's phone shows "The haul is in" with identical scores; shared words appear as clashed on both.
9. Before both have played, A sees only their own list and no missed words, and B sees only the ghost's points.
10. **Send as a challenge** posts exactly one feed card and updates the single inbox item with the chosen
    tease; both link to the rack; the panel cannot be used twice.
11. When both partners found the catch on the same rack, the catch card says so on both phones and the
    together reward is requested exactly once across both phones and reloads (one Pearl per Raft day, 7.1).
12. The result lists every word neither partner found: common words first (longest first, then A to Z),
    then the collapsed remainder; no denied word appears; deep finds show their finder.
13. Reloading mid-round restores my words and the true remaining time; opening after time is up submits
    the draft and shows the result; the clock does not pause when the app is backgrounded.
14. Solo run: finding the catch enables **Next rack**; a rack without it sinks one float and names the
    catch; the third sunk float ends the run; clocks are 90 / 80 / 70 / 60 s by rack number; the best is
    racks cleared with score as tie-break; a reload at any point restores the run; it works with the
    network off after one online load and writes no shared document until the run ends.
15. A round sealed for 72 hours can be banked; banking pays a solo finish once and removes the partner's
    card and inbox item.
16. (Then) **Two-phone Live scenario:** both ready up, tiles turn over at the same server instant, each
    partner chip follows the other's raw score, count and catch flag without showing words, and both
    reveals appear without further input. Closing one phone mid-round does not stop the other; the absent
    partner can race the recorded ghost later.
17. (Then) Untangle: both phones get the same ten scrambles in length order 5,5,5,5,6,6,6,7,7,7; any valid
    anagram is accepted; Skip unlocks after 5 s and adds 20 s; the ceiling is 5 minutes; totals compare to
    a tenth of a second; nothing of the partner's result is visible before both have played.
18. Rewards, stats, notifications and feed posts fire once per event across reloads and both phones (guard
    flags and keys); nothing is posted for routine rounds.
19. Not paired: only Solo run is enabled. Offline: shared setup explains itself; nothing spins forever.
    Dictionary loading and failure states behave as in 3.1.
20. Works at 360 px and 430 px wide in both themes with no horizontal scroll; reduced motion and
    screen-reader paths behave as in section 9; `node scripts/play.mjs word-flotsam` passes and its
    screenshots (lobby, curtain, play with catch, sealed result, haul, solo breather) have been looked at.

---

## 11. Build notes

### 11.1 Size and order

M. v1 core is about 1,100 lines including tests; the then-tier adds about 600. Build in this order; each
step leaves something shippable:

1. Pure logic and tests (11.3).
2. Solo run (proves the rack, entry, clock, catch moment, breather and summary with no partner data).
3. Ghost race with Clash and Echo, sealed lists, the haul reveal with missed words, lobby cards,
   notifications, rewards, challenge sending.
4. Then: Live race. 5. Then: Untangle. 6. Then: banking, calm Solo run, Send to Robin, housekeeping.

### 11.2 Suggested files (`src/features/word-flotsam/`)

```
feature.ts                manifest
App.tsx                   route switch, dictionary gate
config.ts                 constants named in section 4
logic/rack.ts             makeRackPayload, namedCatch, isCatch, pickIndexForLetter, tideChart, rackName
logic/score.ts            rawScore, compareLists, roundOutcome, echoTier, missedWords, isCleanSweep
logic/round.ts            round reducer (accept, repeat, finalise), entry builder, draft (de)serialise
logic/solo.ts             soloSeconds, solo reducer (start, accept, timeout, next, end), isBetterRun, toRunDoc
logic/untangle.ts         makeUntangle, untangle reducer, untangleTotal, compareUntangle        (then)
logic/views.ts            roundRowState, lobbyCards (pure, from documents)
logic/fixtures.ts         fixtures A, B and the untangle ten
logic/*.test.ts
data/copy.ts  data/names.ts
hooks/useRackRound.ts     clock, draft, ghost recorder, finalise, recovery
hooks/useRoundDocs.ts     round + run documents, summary merge, reporting guards, notifications
hooks/useSoloRun.ts       local run document, per-rack clock, run end
hooks/useLiveRack.ts      Live kit wiring                                                       (then)
screens/Lobby.tsx  Setup.tsx  RackPlay.tsx  RackResult.tsx  Solo.tsx  SoloSummary.tsx
screens/LiveRoom.tsx  UntanglePlay.tsx  UntangleResult.tsx                                      (then)
components/Hud.tsx  OpponentChip.tsx  TideChart.tsx  Curtain.tsx  CatchMoment.tsx  Haul.tsx
components/CatchCard.tsx  Floats.tsx  ChallengePanel.tsx  Stopwatch.tsx
e2e.play.mjs  README.md
```

### 11.3 Pure-logic units that need tests

- `makeRackPayload`: golden seed → exact letters; starting order is not a dictionary word; `byLength`,
  `commonCount`, `maxCommonScore`, `catchCount` equal a fresh `solveRack`; the retry path when a stub
  generator returns a rack with no common full-length word.
- `pickIndexForLetter`: first unpicked copy, repeated letters (fixture A's two n's), absent letter → `-1`.
- `compareLists` / `roundOutcome`: Clash and Echo totals, shared detection, empty lists, the 4.4 example,
  equal margin under both styles (property test over random lists), draw.
- `echoTier` boundaries (3 / 4, 7 / 8, 12 / 13).
- `tideChart`: counts only common words (a familiar-tier word counts; `dict.isCommon` would miss it), clamps to totals, ignores three-letter and deep words;
  `isCleanSweep`.
- `missedWords`: common first, longest then A to Z, remainder second, denied words removed, words found by
  either partner removed.
- Round reducer: acceptance order of 4.2, the 250 ms grace, catch detection and `catchAt` set once,
  several catches on fixture B, ghost marks carrying the running score, early end, recovery from a draft.
- Solo: `soloSeconds` at 1, 3, 4, 6, 7, 9, 10, 25; float loss on timeout without a catch; no loss with
  one; run ends on the third loss; **End the run here** loses nothing; reopen after `endsAt` resolves the
  rack from saved words; `isBetterRun` ordering; `toRunDoc` caps rows at 40.
- Untangle: lengths and order; no repeated or same-stem words; scrambles are never words;
  `untangleTotal` with skips and the ceiling; `compareUntangle` rounding to tenths and draws; skip not
  allowed before 5 s.
- `roundRowState` and `lobbyCards` from document fixtures (fresh, ghost waiting, playing, sealed, reveal
  ready, revealed, banked, challenge with tease).
- `rackName`: deterministic; never contains a currency word.

### 11.4 End-to-end script

`e2e.play.mjs` needs real words on a generated rack. In DEV builds only, the play screens expose
`window.__flotsam = { words(n), catchWord() }`: the first `n` common words of the current rack and its named
catch. The script enters them by tapping rack tiles found by label (or with `page.keyboard`, which also
exercises 4.3) and uses **I'm done** to end rounds quickly. Cover: the Ghost scenario with a shared catch
and a challenge (checklist 8 to 11), and a Solo run of two racks, one cleared and one let go by ending the
clock (use a DEV-only query `?clock=3` that shortens solo clocks; it is ignored in production builds). Live
and Untangle are covered when built; report anything unverified.

### 11.5 Risks

- **Rack quality** depends on the authored common lists. If golden tests show racks with too few or too
  many answers, tune the kit's band, never a per-feature list.
- **Live is a meeting place only** (4.8). Anything that waits on the session after the tiles turn over would inherit
  the kit's pause.
- **Compare-and-set needs the server.** Rack creation and the reporting guards fail offline; each has a
  stated fallback (explain, retry on next visit). Solo run needs none of them until its end-of-run write,
  which is a plain offline-safe `set`.
- **Clock fairness.** Only `now()`; tiles stay face down until `startedAt`. The letters sit in the local
  cache before Start (honour system, accepted for a couple).
- **Clash and Echo share a margin** (4.4). This is arithmetic, is intended, and must not be "fixed" with a
  different table.
- **Document growth.** Two sealed entries, two ghosts, two run documents and one round document per round;
  the housekeeping in 4.11 keeps it bounded.

### 11.6 Scope split

**v1 core (must ship):** Ghost race with Clash and Echo; stored racks; sealed lists and recorded ghosts with
the catch flag; the haul reveal with both lists, cancelled or echoed words, the catch card and every missed
word (common first); Solo run (timed, offline, floats, breathers, summary, personal best); the catch moment
and the shared-catch together request; Send as a challenge; lobby cards, notifications, rewards, stats;
hardware typing; vouch asks; how-to sheet.

**v1 then (same module, in this order):** Live race; Untangle; banking after 72 hours; calm Solo run; Send
to Robin from a Solo run; housekeeping deletes.

**Later (not in this build):** **Jetsam**, a live mode where letters arrive one at a time into a shared
pile and a word can be taken from the partner by adding a letter and rearranging it (needs a bot to be fair
when one partner is away); six- and eight-letter racks (`generateRack` already takes the length); an untimed
calm practice mode with computed hints (first letter, length reveal) and the otter badge; three-rack sets
with a set result; a daily rack keyed on `raftDayKey()`; fair-play handicaps (extra seconds or a raised
minimum length for one partner); a home-screen widget showing a waiting ghost; a race replay chart drawn
from both ghost runs; free-text challenge messages (belongs with Together's chat).

---

## Changes (critic pass, after the kits were built)

- **Icon** is 🪣 (🪵 is Raft Tiles).
- **Common words:** the tide chart uses `isExpected`, not `dict.isCommon`; with the latter a clean sweep was impossible.
- **Entry:** `FlotsamEntry.words` is `string[]`, which stays well under the kit's 2,000-byte limit.
- **Ghosts:** marks carry the running score; ghosts are kept and silent; the 80-event cap is gone.
- **Live:** the session does the ready check and countdown only; ticks go over `word-flotsam.ticks.<roundId>`.
- **Moments:** `ref` everywhere; at most one `together` Pearl per Raft day besides draws.
- **Notices:** "The haul is in" is the kit's own reveal notice. Sealing is casual. Banking never forces a reveal.
- **Fixture:** `rpeipl` → ripple (the old scramble was not an anagram).
