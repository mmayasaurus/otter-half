# `party-date-night` — Moonpath

Feature · size L · priority 2 · depends on `party-deck-kit`, `party-play-kit`, `party-stage-kit`, `party-canvas-kit`
Route `/f/party-date-night` · collections `party-date-night.nights`, `.current`, `.plans`, `.prefs`, `.mine`,
`.sketches`

`docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/party/_overview.md` are binding. Where a kit's `index.ts`
differs from a signature quoted here, the kit wins; section 11.4 lists every kit behaviour this spec relies on.

---

## 1. Summary and fantasy

Moonpath is a whole evening handed to you. Pick 20, 45 or 90 minutes, say whether you are together or apart, and
a silver path of stepping stones appears across dark water. Your two otters carry one lantern along it, stone by
stone: something light to warm up, a game, something to make or do with your hands, something worth talking about,
and a quiet close where each of you writes one kind sentence that opens for both of you at the same moment.

It is fun for two because it removes the "so, what shall we do?" tax, it mixes screens with real life (half the
stones ask you to put the phone down), and it ends with something kept: a **night** on the shelf with what you
played, what you drew and what you said to each other.

Moonpath owns the evening, not the games. It launches the other party games as stages and collects one line back
from each. Every stage also has a version that needs no other module, so Moonpath works on its own.

**The first 30 seconds.** Open it, tap the big button "Surprise us", and a path draws itself across the water
with five named stones on it. One more tap invites your partner.

**After a month.** Twelve paths, three lengths and two settings, each resolved differently every time (games
rotate, cards never repeat until the deck runs dry), paths you build yourselves, and a shelf of past nights.

---

## 2. Modes and two-player model

| Mode | Model | What it is |
|---|---|---|
| **Live night** (`pace: 'live'`) | Shared night document moved by compare-and-set; both online | Both phones walk the same path in step |
| **Slow Path** (`pace: 'slow'`) | Sealed pairs per stage; any schedule | The same path across a day or more. A stone opens when both have done the one before |
| **Plan** | Shared documents, one author at a time | Browse, build and save paths; send an invitation for now or later |

**Source of truth.** The night lives in one durable shared document, `party-date-night.nights/<nightId>`, changed
only through pure reducers inside `db.update` (compare-and-set with retry). Do **not** use `useLiveSession`:
launched stages navigate to another feature, which would tear a live session down. From `@/core/live` use only
`countdownStart`, `useSyncedCountdown`, `CountdownOverlay`, `useSyncedClock`, `playElapsed` and `secondsLeft`.
`CountdownOverlay` wants a session-like object: pass `{ phase: 'countdown', startAt, countdownMs: 3000, paused:
Boolean(night.pausedAt) }` until `now() >= startAt`, then `phase: 'playing'` for the "Go!" flash. There is no channel
traffic; which night a phone is showing travels as the presence key `party-date-night.at` (4.12). A reload, a locked phone or a flat battery resumes exactly where the pair was.

### 2.1 What each partner sees (live)

| Moment | A (proposed) | B |
|---|---|---|
| Invitation | "Your path is laid out", ready button, things to do meanwhile | An `invite` notice; opening Moonpath shows the invitation first |
| Ready check | Own lantern lights on tap; B's lights when B taps | Same, mirrored |
| Cast off | Synced 3-2-1, then the landing before stone 1 | Same moment, same numbers |
| Launched stage | Both phones open the same game session | Same |
| Back from a game | Whoever returns first sees the result line and the next stone | Lands on the same screen when they return |
| Inline stage | Same card, same timer; either can move on | Same |
| Close | Own sentence only, then "sealed" | Same. Both sentences open together |
| End | Same night card, own reward line | Same |

Either partner can pause, swap or skip. None of these name who did it.

### 2.2 Partner away

Every waiting screen offers at least three of: **Build a path**, **Browse paths**, **Send it for later**,
**Turn it into a Slow Path**, **Look back at a night**. Nothing ever says a partner has not answered.

- *Not paired:* browsing and building work; proposing shows `PartnerGate`.
- *Invitation untouched:* it drifts off by itself (4.3). No reminder, no message, no trace.
- *Partner drops mid-night:* the night holds its place for 48 hours (4.8). The one still here can carry on with
  inline stones, or finish early.
- *I am offline:* saved paths and past nights are readable; moving a night needs the server and says so.

---

## 3. Screens and flows

Routes (all inside `PartyProviders moduleId="party-date-night"`):

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/paths`, `/paths/:pathId` | Browse; path detail and set-up |
| `/build`, `/build/:planId` | Path builder |
| `/n/:nightId` | Night: renders the view for the night's phase (gather, landing, stage, close, end, look back) |
| `/s/:sessionId` | Redirect only: play-kit and the Sandbar link Moonpath's own sealed sessions here (4.12). Goes to `/n/<nightId>` |
| `/nights` | Past nights |
| `/go/:blob` | Quick start (`mode: 'path'`): opens the set-up sheet with 20 minutes and "Surprise us" chosen |

### 3.1 Lobby

Purpose: get into an evening in two taps, and never hide an invitation.

From top to bottom, only what applies:

1. **Invitation card** (from my partner): path name, length, when ("whenever you like" / "8:00 pm"), five small
   stone icons. Primary **Take a look** (opens `/n/:id`). It is first because the notice links only to the lobby.
2. **Night in progress**: "Pick up at stone 3: Something to Make". Primary **Back to the path**.
3. **Slow Path**: "Stone 2 is open" or "Your side of stone 2 is done". Primary **Open**.
4. **My invitation out**: "You laid out Slow Boat Home." Actions **Open**, **Take it back**.
5. **Hero**: moonlit water scene (CSS and SVG, no image files), the couple's `OtterAvatar`s in a small boat, a
   length `SegmentedControl` (20 · 45 · 90, default 45, remembered per member), a Together/Apart control bound to
   Tonight, and the primary **Surprise us**.
6. **Paths** row: three suggestions (4.2) as cards, then **See all twelve**.
7. **Your own paths**: saved plans, then **Build one**.
8. **Nights walked**: the latest two tiles, then **See all**.

Empty state for 7: "Nothing saved yet. Build one in a minute." For 8 the section is hidden until one exists.
Loading: `Skeleton` for cards only. Cache read failure: the hero still works, because paths are bundled.

### 3.2 Browse and path detail

Browse: a vertical list of twelve cards (glyph, title, tagline, mood chip), filter chips by mood and "Good
apart". A heart toggles a favourite; both partners' hearts show as two small dots.

Detail: title, blurb, the trail with each stage's title and minutes for the chosen length, a plain "You might
want" line (union of props, for example "something to write with"), length and setting controls. Stage cards name
the *kind* of stone ("A game: Rather Otter"), never card text. Each stage has a **Swap** button that cycles its
options (4.2.4). Footer: primary **Invite {partner}**, secondary **Save for later**. If the partner's presence
is online the primary reads **Ask {partner} now**.

### 3.3 When sheet

Opens from the primary button. Options: **Now**, **Later today** (chips every half hour from the next half hour
to 23:30 on my local clock, preselecting 20:00 when still ahead), **Slow Path, over the day**. One optional line
"Add a note" (0–80 characters, shown on the invitation). Confirm button: **Send it**. After 23:00 local, "Later
today" is replaced by "Tomorrow" with chips 09:00–23:30.

### 3.4 Builder

A list of 3–5 blocks. The last is always **The close** and cannot be moved or removed. **Add a stone** opens a
sheet with the block palette (4.6). Rows reorder with up/down buttons (drag is not required), each shows its
minutes, and a footer total reads "About 35 minutes" and turns to a hint above 95 ("A long one. Lovely, if you
have the night."). Title field (1–40 characters, default "Our path"). Actions **Save**, **Invite {partner}**.
Errors are inline: "Pick at least two stones before the close."

### 3.5 Night: gather

Both lanterns, the path, the note, and one large button **I'm ready** (toggles to "Ready. Tap to wait"). Partner
state in words: "{Name} is here", "{Name} is ready", or nothing at all when away. Below: the four "meanwhile"
actions of 2.2 and, for the proposer, **Take it back**. The invited partner also gets **Another time**, which
closes it and gives the proposer the neutral lobby state "Slow Boat Home is back on the shelf" (never "declined").
Both ready: `CountdownOverlay` (3 s), then the landing for stone 1.

### 3.6 Night: landing (between stones)

The trail fills the top half. The lantern glides to the next stone (900 ms). Card: stage title, one intro line,
minutes, "You might want" props, and the previous stage's result line in small type above. Buttons: primary
**Begin**, then **Swap** and **Skip this stone**. If the previous stone was skipped, a quiet **Step back to it**.
If the partner is online but not on this night's screen: "{Name} is on the way over." and Begin stays disabled for
at most 15 seconds, then works normally. Header menu: **Pause**, **Finish early**, **Comfort** (deck-kit comfort
sheet), **Leave for now**.

### 3.7 Night: launched stage

Begin → 3 s countdown on both phones ("Rather Otter in 3") → each phone navigates to the game. The game knows
nothing about Moonpath beyond the launch contract. Returning shows the landing with the result. If I come back
without a result (back button, reload, game closed), I see the **Rejoin** panel: "Rather Otter is still open."
**Go back in**, **We're done there**, **Swap it**. Auto-navigation happens once per attempt per device, so
coming back never bounces me out again.

### 3.8 Night: inline stages

All use `SessionShell` with `step`/`steps` = stone index.

| Kind | Screen |
|---|---|
| **Talk** | One `PromptCard` at a time from the surfacing deck, "1 of 3" dots, `FollowUp` nudge if the card has one. **Next** (either), `CardMenu`, "Tell me later" |
| **Spark** | Same layout from the wildcard deck. `act: 'timer'` shows a `CountdownRing` with **Start**; `draw` cards say "on any scrap of paper" |
| **Challenge** | Two cards side by side (stacked under 380 px): "This one" / "That one". The first tap picks for both. The chosen card then shows its text, an always-visible "Easier version" line, props, a calm timer and **We did it** |
| **Sketch** | A prompt ("Your partner as a weather forecast") and a `DrawPad` with one constraint. **Seal it**. Both appear side by side with `DrawingReplay`. "Type it instead" (0–80 characters) is always there |
| **Breather** | One line ("Refill something. Stretch something.") and a calm timer. **Carry on** at any time |

A finished timer chimes softly once and reads "Take as long as you like." It never moves anything on. **+2 min**
is beside every timer.

**Moving on.** The last action of a stage is **Walk on**. The first tap marks me and shows the other phone
"{Name} is ready to walk on"; the second tap advances. When Tonight is *together*, one tap advances both. When
apart and the partner is offline or 20 seconds pass, my button becomes **Walk on for both**.

### 3.9 Night: close

Lights dim one step. One shared sentence starter ("Tonight I liked...") above a text area (1–200 characters,
free to ignore the starter), `SealButton`, and **No words tonight** (a skip). When both are sealed, `RevealStage`
(`layout: 'stack'`, no verdict) opens both sentences at once. While waiting: `WaitingPanel` with **Look back at
tonight's stones**, **Save the night now**. Offline seals queue.

### 3.10 Night: end and look back

`SummaryCard`: path title, date, one line per stone that has one, both sentences, any sketches as `DrawingThumb`
(tap for replay), rewards from `useFinishReceipt`. Primary **Goodnight** (lobby), secondary **Save this path**
(for swapped or surprise paths). The same screen, without rewards, is the look-back view for `/n/:id` once done.
If one closing sentence is missing, that partner sees **Add your line** for 30 days (play-kit then archives
the session and refuses a seal); the other sees nothing about
it. Either partner may remove the night (confirm dialog; removes the document, sketches and keepsake).

### 3.11 Slow Path view

The trail with each stone as open, "your side is done", done, or closed. Open stone → its written version (4.7).
Copy when I am ahead: "Your side is in. Stone 3 opens when both sides are." plus two of the 2.2 actions.

### 3.12 Errors

| Case | Copy and action |
|---|---|
| Offline on a live night | Banner "You're offline. The path is holding your place." Buttons that need the server are disabled |
| `ConflictError` after retries | Silent re-render from the latest document; the tap is dropped |
| Night missing or removed | `EmptyState` "That night has drifted off." with **Back to Moonpath** |
| A deck fails to load | The stage becomes a Breather; **Try again** in the header menu |

---

## 4. Rules and mechanics

Constants live in `config.ts`.

| Name | Value |
|---|---|
| `LENGTHS` | 20, 45, 90 |
| `MAX_STAGES` | 5 |
| `MAX_ATTEMPTS` | 10 per stage (0–9) |
| `READY_TTL_MS` | 10 min |
| `COUNTDOWN_MS` | 3 000 |
| `INVITE_NOW_TTL_MS` / `INVITE_AT_TTL_MS` | 6 h after sending / 12 h after the time |
| `RESUME_MS` (live) / `SLOW_RESUME_MS` | 48 h / 7 days since last change |
| `DEALER_WAIT_MS` | 4 000 |
| `BEGIN_WAIT_MS` / `WALK_WAIT_MS` | 15 000 / 20 000 |
| `CLOSE_MAX` / `NOTE_MAX` / `SLOW_MAX` | 200 / 80 / 160 characters |
| `PLANS_MAX` | 12 |
| `LONG_MS` / `STANDARD_MS` | 8 min / 3 min of walking time |

### 4.1 Path scripts

```ts
type Slot = 'warm' | 'play' | 'make' | 'connect' | 'close';
type Setting = 'together' | 'apart';
type PerLen<T> = { 20: T; 45: T; 90: T };

type InlineOpt =
  | { kind: 'talk'; category?: 'thanks' | 'ahead' | 'silly' | 'tiny-plan'; in: Setting[] }
  | { kind: 'spark'; moods?: Mood[]; in: Setting[] }
  | { kind: 'challenge'; family: 'cook' | 'move' | 'make'; in: Setting[] }
  | { kind: 'sketch'; group: 'portrait' | 'place' | 'nonsense'; in: Setting[] }
  | { kind: 'breather'; in: Setting[] }
  | { kind: 'close'; in: Setting[] };
type GameOpt = { kind: 'game'; game: GameKey; in: Setting[] };   // GameKey indexes GAMES (4.4)
type StageOpt = InlineOpt | GameOpt;

interface StageDef { slot: Slot; title: string; intro: string; options: StageOpt[] }
interface PathScript {
  id: string;                         // 'slow-boat', stored in documents, never renamed
  title: string; tagline: string; blurb: string; glyph: string; mood: Mood;
  stages: StageDef[];                 // exactly five, in slot order
  minutes: PerLen<[number, number, number, number, number]>;   // 0 = not in this length
}
```

Default minutes (a path may override):

| Shape | 20 | 45 | 90 |
|---|---|---|---|
| Play-first (default) | 4 · 7 · 0 · 5 · 3 = 19 | 5 · 12 · 12 · 11 · 4 = 44 | 10 · 20 · 30 · 22 · 6 = 88 |
| Hands-first (cook, move, make paths) | 3 · 0 · 9 · 4 · 3 = 19 | 4 · 9 · 17 · 10 · 4 = 44 | 8 · 16 · 38 · 20 · 6 = 88 |

**Validator** (`validateScript`, unit-tested and run over every path): exactly five stages in slot order; the
last has only `close`; for **each** setting every stage lists its games first and then exactly one inline option
(a second inline option could never be reached, so it is an error); every `play` stage has at least two game options per setting;
every `GameKey` exists and is allowed in that setting; each length has 4 or 5 non-zero stages including warm,
connect and close; totals are 16–20, 38–45 and 75–90; ids and titles unique; title ≤ 40, tagline ≤ 60, intro ≤ 90
characters; `checkCopy` passes on every string.

### 4.2 Choosing and resolving

1. **Suggestions** (three cards): score every path = 1, ×3 if its mood equals Tonight's mood, ×1.5 per heart,
   ×0 if among the last four walked. Take the top three; ties broken by `seeded(raftId + day)`.
2. **Surprise us**: weighted random with the same scores, seeded with a fresh `newId()`. "Shuffle" rerolls and
   never returns the same path twice running. With custom plans saved, they join the pool at weight 1.
3. **Resolve** `resolvePath(script, length, setting, ctx)` → `ResolvedStage[]`. For each non-zero stage take the
   options allowed in the setting, drop games that are not available, have no `rounds` for this length (4.4), already used in this night, or in `ctx.avoid`
   (games launched in the last two nights, ignored when it would leave no game). Rotate the remaining **game**
   options by `hash(seed + slot)`, keep the inline option after them, take the first. Pure and
   deterministic for a seed.
4. **Swap** takes the next option in that same order, wrapping. With one option left, Swap redeals the cards.
5. Resolution happens once, on the proposer's phone, and is stored. At **Begin** the stage is checked again:
   if its game is no longer available on this phone, or `attempt` is exhausted, it silently becomes the stage's
   first inline option.

### 4.3 Invitations

- One live and one slow night can be open at a time. `current/live` and `current/slow` each hold a night id.
  Proposing is one `db.batch`: create the night with `ifRev: 0`, set the pointer with `ifRev` of what I saw.
- **Both propose at once:** the loser gets `ConflictError`, re-reads, and sees the partner's path with "You two
  had the same idea." Actions **Go with this one**, **Save mine for later**.
- The proposer then calls `notifyPartner({ id: nightId, moduleId }, 'invite', text)` with "A path for tonight:
  Slow Boat Home, about 45 minutes." For a later time the text ends "for later today", never a clock time, because
  the partner may be in another time zone. Custom titles are not used: "A path made just for you two, about 35
  minutes." The kit's budget may drop the notice; the lobby card is what matters.
- `at` is stored as epoch ms and always shown in the reader's local time, with the weekday if it is not today.
  Reaching the time does nothing except make `todayItem` read "Your path is ready when you are".
- **Take it back / Another time** (either side): phase `folded`, pointer cleared.
- **Expiry** is derived: past its TTL an invitation is not rendered; whichever phone next opens the lobby folds
  it. No notice, no copy.

### 4.4 Games as stages

`GAMES` in `config.ts`. `rounds` is per length. `live` games need both phones online.

| Key | Module · mode | Rounds 20/45/90 | Settings | Display name |
|---|---|---|---|---|
| `rather` | `party-rather` · `dilemmas` | 3 / 5 / 7 | both | Rather Otter |
| `split` | `party-rather` · `split-second` | 1 / 1 / 1 | both | Split Second |
| `know` | `party-know-you` · `both-ways` | 2 / 4 / 7 | both | Know Your Otter |
| `about-us` | `party-know-you` · `about-us` | 3 / 5 / 7 | both | Know Your Otter |
| `dive` | `party-deep-dive` · `connect` | 2 / 4 / 6 | both | Deep Dive |
| `dare` | `party-dare-share` · `classic` | 4 / 6 / 12 | both | Dare or Share |
| `climb` | `party-trivia` · `climb` | 5 / 5 / 7 | both | Trivia Tides |
| `doodle` | `party-doodle` · `live` | 2 / 4 / 6 | both, `live` | Doodle Drift |
| `which` | `party-confessions` · `which` | 5 / 8 / 10 | both | Which Otter? |
| `never` | `party-confessions` · `never` | 4 / 6 / 8 | both | Never Have I Otter |
| `buoy` | `party-same-wave` · `buoy` | 1 / 2 / 3 | both | Same Wave |
| `echo` | `party-same-wave` · `echo` | 3 / 4 / 5 | both | Same Wave |
| `fishy` | `party-fishy` · `facts` | 1 / 3 / 5 | both | Something Fishy |
| `yarn` | `party-yarn` · `classic` | 4 / 6 / 8 | both | Sea Yarn |
| `glyph` | `party-emoji` · `classic` | 2 / 3 / 4 | both | Otterglyphs |
| `float` | `party-how-we-float` · `quiz` | 1 / 1 / 1 | both | How We Float |
| `shells` | `party-silly-shells` · `classic` | 1 / 1 / 1 | both | Silly Shells |
| `tale` | `party-tales` · `read` | – / 1 / 1 | together | Driftwood Tales |

Two keys may share a module; "already used in this night" compares modules. `gameTitle` supplies names where a
key has no nickname. `rounds` must match what the target's own spec accepts; if a game ships different modes,
only this table changes.

**Launch key.** `playlistId = nightId`, `stepIndex = stageIndex * 10 + attempt`, so 0–49 covers five stages of
ten attempts and a swap or replay never meets an old session or result.
`returnTo = link('party-date-night', '/n/' + nightId)`.

**Flow.**

1. **Begin** runs `begin(night, stage)`: view → `stage`, `startAt = countdownStart(now(), 3000)`, attempt as is.
2. Each phone showing the night, once `now() >= startAt` and if it has not already launched this
   `(nightId, stepIndex)` on this device (module-level `Set`, plus my `mine` document for reloads), calls
   `go(partyLink(module, { mode, rounds, playlistId, stepIndex, returnTo }))`.
3. The game runs, pays its own reward and writes its handoff.
4. Any phone showing the night while `useHandoffResult(nightId, stepIndex)` is defined runs
   `complete(night, stage, line)`: copies the line, sets the stage `out: 'done'`, moves to the next landing.
   Compare-and-set makes the second phone's call a no-op. The line is copied because handoffs are pruned after 14
   days.
5. **We're done there** completes with the line "Played {name}".

### 4.5 Inline stages

Card counts per length: talk 2/3/5, spark 2/3/5, breather none. Challenge and sketch run one round, or two at 90
minutes: finishing round one resets `chosen` or raises `round`, and deals again. Walk on is available after round
one.

**Dealing.** Cards are dealt at Begin, never earlier, so tonight's fences and avoidances apply. The member whose
id sorts first deals and writes ids with `db.update` only if `cards` is still absent; the other waits
`DEALER_WAIT_MS` and then does the same. If the sorting-first partner is offline the other deals at once. Dealing
goes through `useDeck(...).deal(n, filter)`; ids are turned back into cards with `useResolved`. A `resting` card
is dropped without comment; if fewer than one remains, redeal once, then fall back to Breather.

**Challenge filter.** `{ categories: [family], minutesMax: length === 20 ? 3 : 10, include: { custom: true } }`,
deal 2. If only one is available, show one. The card not picked goes back with the deck's `skip(cardId)`.

**Next card.** `nextCard(night, stage, from)` advances only if the index still equals `from`, so two taps at once
move one card.

**Timers.** `{ startAt, lengthMs, pausedAt, pausedMs }`, read with `playElapsed`. Lengths: challenge = the card's
`mins`; breather 2/3/5 minutes; spark = the card's `seconds`.

**Sketch.** Seal key and drawing id prefix `${nightId}.s${stage}a${attempt}r${round}`; drawing id adds `.${memberId}`;
collection `party-date-night.sketches`, `saveDrawing(..., { sealed: key })`. Constraint from the canvas kit's
presets by `hash(key)`, never `one-breath` or `ten-seconds` for a first sketch. Every
side seals two things: a drawing under that key, and one entry in a one-step play-kit session `sk.<key>` (4.12) saying what
it is (`{ k: 'ink' }`, `{ k: 'text', t }` or `null` for a skip). **Type it instead** and **Skip** save
`emptyDrawing()` as the drawing, because a sealed drawing opens only when both sides have saved one. My side is done
when both writes exist; the pair is shown when both entries are revealed. A skipped side shows as an empty frame
with "Imagine it."

### 4.6 Builder rules

3–5 blocks; the last is `close`. Palette: Warm-up cards (spark), Talk cards, Cook, Move, Make something, Sketch
each other, Breather, and any available game from `GAMES` (by display name). No module twice, no challenge family
twice, at most two breathers, and no two breathers in a row. Block minutes: games and challenges use the 45-minute
column of the default budget for their slot; talk 8, spark 5, sketch 8, breather 3, close 4. Every game block
stores `{ kind: 'spark' }` as its fallback. A plan has no length choice; it is as long as its blocks.

### 4.7 Slow Path

- Every stage resolves to its **first inline option** for the setting *apart*; breathers are dropped. Launched
  games are not used in a Slow Path in v1.
- A slow night has no invitation phase and no ready check: proposing writes `phase: 'walking'` with `startAt = now()`
  and sends the slow invitation notice. A partner who never joins changes nothing; the night folds after 7 days.
- Stone 0 is open at once. Stone *k* opens when both members have done stone *k − 1*.
- Each stone is a sealed pair, so either partner can go first at any hour:
  - *Talk / Spark:* two cards, one short written answer each (1–160 characters) through a play-kit session with id
    `sw.<nightId>.<stage>`, `reveal: 'per-step'`, `steps` = the two card ids (4.12). Cards with `act: 'timer'` or needs are filtered
    out.
  - *Challenge:* one card; do it in your own place, then one line on how it went, same session shape.
  - *Sketch:* as in 4.5.
  - *Close:* as in 4.9.
- Whoever opens a stone first deals its cards (4.5) and creates its session, which needs a connection: "This stone
  needs a signal the first time." After that, answers queue offline. Tonight is often unset on the second day, and
  deck-kit then deals only `anywhere` cards; that is expected.
- A stone is done for me when all my halves are sealed (then I write `done[me]`). When both are in, either phone sets
  `out: 'done'`, or `'passed'` if both passed, and the answers open side by side.
- "Pass" is allowed on any stone, seals `null` for every open step and counts as done.
- When my action opens the next stone, call `notifyPartner(..., 'turn', 'The next stone is open on your slow
  path.')`. The kit's budget is one notice per module per day, so on the day of the invitation this one is
  usually dropped; the lobby card and `todayItem` carry the news.
- Either partner can **Walk it live from here**: allowed when no live night is open; sets `pace: 'live'`, keeps
  finished stones, re-resolves the rest and moves the pointer.

### 4.8 Pause, skip, leaving, resuming

- **Pause** (either): sets `pausedAt`; both phones show a calm overlay "Paused. The lantern is still lit." with
  **Carry on** for either. Timers and walking time stop. A pause inside a launched game is that game's business.
- **Skip this stone** (either, from landing or stage): `out: 'passed'`, next landing. No confirmation, no name, no
  count anywhere. **Step back to it** is offered on the next landing only: cursor back one, `attempt + 1`.
- **Swap** on a landing keeps `attempt`; after a stage has begun it adds 1.
- **Finish early** (either): jumps to the close; untouched stones are `passed`.
- **Leave for now**: only my phone leaves. Partner sees "{Name} stepped away. Your place is kept." with **Carry on
  here** (inline stones only: game stones resolve to their inline option), **Pause**, **Finish early**.
- A live night with no change for 48 hours, or a slow one for 7 days, is `folded` by the next phone to open the
  lobby. If its close was already sealed by anyone it is finished instead (4.9), so nobody's words are lost.

### 4.9 The close

1. A shared starter is picked by `hash(nightId)` from the closers bank.
2. Both phones call `createSession({ id: 'cl.' + nightId, moduleId, mode: 'close', pace: 'live',
   reveal: 'per-step', config: {}, steps: [{ starter }] })`; the fixed id joins them (4.12).
3. Each seals `{ t: text }` or `null` through `useSealedStep`. `unseal` is offered while the kit allows it.
4. On reveal each phone merges **its own** text into `night.close[me.id]`. Never write it before the reveal: the
   night document is shared and readable.
5. The night becomes `done` when both are sealed, or when either taps **Save the night now** after sealing. In the
   second case a later seal still reveals, and both texts are then copied in; no second reward or feed line.

### 4.10 Finishing

`walkMs` = time from cast-off to done, minus pauses, capped at 6 hours. Tier: `long` when `walkMs >= LONG_MS`,
`standard` when `>= STANDARD_MS`, otherwise `quick`. Skipped stones never change the tier of a live night. A Slow
Path ignores `walkMs`: `long` when at least two stones before the close are `out: 'done'`, otherwise `standard`. Each phone calls once,
on the end screen (idempotent per member):

```ts
finishPlay({ id: night.id, moduleId: 'party-date-night' }, {
  tier, outcome: { kind: 'shared' }, participants: membersSeen(night), mode: night.pace,
  stats: { nights: 1, stones: doneCount(night) },
  feed: { text: `walked the Moonpath: ${feedTitle(night)}`, link: nightLink },
  keepsake: { moduleId: 'party-date-night', kind: 'night', title, by: membersSeen(night),
              preview: { text: previewText(night), drawing: firstSketchPreview }, link: nightLink },
});
```

`membersSeen` = members who tapped ready, began a stage or sealed anything. `feedTitle` is the path title, or
"a path of our own" for custom plans. `previewText` is up to two result lines joined with " · ", at most 140
characters; it never contains closing sentences.

### 4.11 Edge cases

| Case | Behaviour |
|---|---|
| Both tap Begin, Swap or Skip together | First write wins; reducers check `stage` and `rev` of the view they came from; the other tap is a no-op |
| One phone is much slower to load a game | It joins the same session by launch key |
| A returns from the game while B is still on its summary | A sees the landing and "{Name} is on the way over"; Begin waits up to 15 s |
| Result arrives after "We're done there" | The line is replaced only while the default line is still there |
| Swap after launch while B is still in the game | B finishes or leaves; on return B sees the current stone. The old result is ignored (old `stepIndex`) |
| A fence is added mid-night | Later deals respect it; a dealt card now fenced comes back `resting` and vanishes |
| Tonight changes mid-night | The night keeps its stored setting. Casting off writes Tonight's setting (mood untouched) |
| Same member on two devices | Both devices show the same view; only device-level launch memory differs, so both may enter the game |
| Clock skew | Only `now()` is used |
| Unknown path id or option kind from a newer version | Rendered as Breather with the stored title |

### 4.12 Moonpath's own play-kit sessions, and presence

Three kinds of session exist, all with fixed ids so both phones join: `cl.<nightId>` (close), `sk.<key>` (sketch
entry), `sw.<nightId>.<stage>` (slow answers). The night id is the part between the first and second dot.

- **Always `pace: 'live'`**, in a Slow Path too (`'slow'` is not a play-kit pace). Live sessions do not count towards
  the kit's limit of three banked sessions, which old folded nights could otherwise use up, and they send no
  automatic notices; Moonpath sends its own (7).
- **Watch them.** Call `markWatched()` once a revealed pair has been on screen. Until then the Sandbar lists it as
  something to open.
- **Tidy them.** When a stage has `out` set, or the night is `folded`, and I never sealed my half of its `sk.` or `sw.`
  session, my phone seals `null` for my open steps (and saves `emptyDrawing()` for a sketch) and marks it watched the
  next time Moonpath opens. A folded night's `cl.` session is treated the same way. The `cl.` session of a `done`
  night is left open for **Add your line**.
- **Where is my partner?** `usePresence().at` names only the feature, never a path inside it. While `/n/:nightId` is
  mounted, call `setPresence({ 'party-date-night.at': nightId })`, and `null` on unmount. "On this night's screen" means
  `partner.online && partner.state['party-date-night.at'] === nightId`.

---

## 5. Data model

All shared unless marked. Ids are ≤ 80 characters; `newId()` ids are short enough for every derived id here
(assert ≤ 40 for `playlistId`, ≤ 72 for drawing ids).

```ts
// party-date-night.nights/<nightId>
interface NightDoc {
  v: 1;
  pace: 'live' | 'slow';
  phase: 'invite' | 'walking' | 'done' | 'folded';
  by: MemberId;
  path: { kind: 'script' | 'plan'; id: string };
  title: string;                                   // snapshot
  length: 20 | 45 | 90 | null;                     // null for plans
  setting: 'together' | 'apart';
  seed: string;
  note?: string;
  at?: number;                                     // absent = now
  ready: Record<MemberId, number | null>;          // tap time; valid for READY_TTL_MS
  startAt?: number;                                // cast-off, server clock
  view: { stage: number; on: 'landing' | 'stage' | 'close'; startAt?: number };   // live only
  stages: Record<string, StageState>;              // keys '0'..'4': merges never collide
  pausedAt?: number | null; pausedMs: number;
  close: Record<MemberId, string>;                 // written only after the reveal
  doneAt?: number;
  seen: Record<MemberId, true>;
}
interface StageState {
  slot: Slot; title: string; intro: string; minutes: number;
  options: StageOpt[];                             // resolved order for Swap
  pick: number; attempt: number;
  begunAt?: number;
  cards?: string[]; i?: number;                    // dealt ids, current index
  chosen?: 0 | 1;                                  // challenge
  round?: number;                                  // challenge and sketch, 0 or 1
  timer?: { startAt: number; lengthMs: number; pausedAt?: number | null; pausedMs: number };
  walk?: Record<MemberId, true>;                   // walk-on marks (live)
  done?: Record<MemberId, number>;                 // per-member completion (slow)
  out?: 'done' | 'passed';
  line?: string;                                   // ≤ 80, from the handoff or a fixed template
}

// party-date-night.current/live and /slow
interface CurrentDoc { nightId: string | null }

// party-date-night.plans/<planId>   (either partner may edit or delete)
interface PlanDoc { v: 1; title: string; by: MemberId; blocks: PlanBlock[]; fromPath?: string; usedAt?: number }
interface PlanBlock { slot: Slot; title: string; opt: StageOpt; minutes: number }

// party-date-night.prefs/<pathId>
interface PrefDoc { hearts: Record<MemberId, true | null>; walkedAt?: number }

// party-date-night.mine/<memberId>   PRIVATE ({ private: true })
interface MineDoc { length: 20 | 45 | 90; draft?: { nightId: string; text: string }; launched?: string[] /* last 10 */ }

// party-date-night.sketches          written only by the canvas kit, sealed in pairs
```

| Write | How |
|---|---|
| Propose | `db.batch` with `ifRev` on both documents (server) |
| Ready, walk-on marks, `seen`, hearts, `close[me]`, `done[me]` | `db.merge` of my own key (offline-safe) |
| Cast off, begin, complete, next card, swap, skip, step back, pause, chosen, cards, phase changes | `db.update` with a pure reducer (server) |
| Plans | `db.set`; last write wins; deleting the 13th-oldest is never automatic, saving is refused with "Twelve is a full shelf. Remove one first." |

After my own merge of a mark, whichever phone sees both marks runs the matching reducer; duplicates are no-ops.

**Housekeeping** (once per day per device, from the lobby): fold expired nights; delete `folded` nights older than
30 days with their sketches. `done` nights are kept until removed; at about 4 KB each that is not a concern.

---

## 6. Content needed

Tone: warm, a little wry, specific, never instructing. Nothing assumes alcohol, a shared kitchen or home, money
to spend, mobility, a partner's gender or how long the couple has been together. No text names a real product.

| Bank | v1 | Later | File |
|---|---|---|---|
| Paths | 12 | 20 | `content/paths.ts` |
| Challenge cards | 120 (40 per family) | 200 | `content/cook.ts`, `move.ts`, `make.ts` |
| Sketch prompts | 45 (15 per group) | 90 | `content/sketch.ts` |
| Closers (sentence starters) | 24 | 40 | `content/closers.ts` |
| Breather lines | 20 | 30 | `content/lines.ts` |
| Landing lines (Barnacle, one per landing) | 30 | 60 | `content/lines.ts` |

### 6.1 The twelve paths

Options are listed in order; games first, then the inline option that always works. `T` = together only,
`A` = apart only. Close is the same everywhere.

| Title (`id`) | Mood · shape | Warm | Play | Make | Connect |
|---|---|---|---|---|---|
| Slow Boat Home (`slow-boat`) | cozy · play | rather, spark | about-us, echo, spark | cook | dive, talk thanks |
| The Silly Current (`silly-current`) | silly · play | shells, spark | fishy, which, doodle, spark | sketch nonsense | dare, talk silly |
| Kitchen Lighthouse (`kitchen-light`) | cozy · hands | split, spark | glyph, rather, spark | cook | about-us, talk ahead |
| Two Left Flippers (`left-flippers`) | playful · hands | which, spark | dare, buoy, spark | move | know, talk silly |
| Paper Harbour (`paper-harbour`) | dreamy · hands | shells, spark | doodle, yarn, sketch place | make | dive, talk ahead |
| Postcards From Here (`postcards`) | dreamy · play | glyph, spark | yarn, buoy, sketch place | make | float, talk thanks |
| The Long Way Round (`long-way`) | reflective · play | about-us, talk silly | know, buoy, spark | cook | dive, talk ahead |
| The Attic Tide (`attic-tide`) | nostalgic · play | never, spark | about-us, yarn, talk thanks | sketch portrait | dive, talk thanks |
| Friendly Rivals (`friendly-rivals`) | competitive · play | split, spark | climb, fishy, buoy, spark | move | know, talk silly |
| Map With No Names (`no-names`) | adventurous · play | rather, spark | tale T, dare, yarn, spark | make | float, talk tiny-plan |
| Thank-You Tide (`thank-tide`) | grateful · play | which, talk thanks | know, echo, talk thanks | make | dive, talk thanks |
| Fog and Foghorns (`foghorns`) | playful · play | never, spark | fishy, tale T, echo, spark | sketch nonsense | rather, talk tiny-plan |

Each cell ends with its one inline option (`cook`, `move` and `make` are challenge families). `talk` and `spark`
may appear in two stages of one path; they deal different cards. Breathers appear only in built paths and as the
error fallback.

Example script, complete:

```ts
{ id: 'slow-boat', title: 'Slow Boat Home', tagline: 'For a tired evening that deserves better.',
  blurb: 'Nothing here needs energy. Get comfortable, bring something warm, let the water do the work.',
  glyph: '🛶', mood: 'cozy',
  stages: [
    { slot: 'warm', title: 'Loosen the Ropes', intro: 'Two easy questions with no right side to pick.',
      options: [game('rather'), spark(['cozy', 'playful'])] },
    { slot: 'play', title: 'Easy Water', intro: 'A small game you can play lying down.',
      options: [game('about-us'), game('echo'), spark(['cozy'])] },
    { slot: 'make', title: 'Something Warm', intro: 'Ten minutes of making something small and nice.',
      options: [challenge('cook')] },
    { slot: 'connect', title: 'Lamp Down Low', intro: 'The part you will remember.',
      options: [game('dive'), talk('thanks')] },
    { slot: 'close', title: 'Tie Up', intro: 'One sentence each.', options: [close()] },
  ],
  minutes: PLAY_FIRST }
```

Further taglines for tone: "Bad ideas, warmly received." (The Silly Current) · "Put the phone down and stir
something." (Kitchen Lighthouse) · "Nobody is watching except me." (Two Left Flippers) · "Two windows, one moon."
(Postcards From Here) · "For the kind of talk that needs a detour." (The Long Way Round).

### 6.2 Challenge cards

```ts
type Challenge = { text: string; easy: string; mins: number; props: string[] };
```

Deck `defineDeck<Challenge>({ id: 'party-date-night.challenges', title: 'Tiny challenges', packs: [cook, move,
make], custom: { maxLen: 120, fromCustom } })`. The deck id is a fixed contract with deck-kit's bottle slot.
`fromCustom` returns `{ text, easy: 'Do the smallest version that still counts.', mins: 10, props: [], category:
'make', depth: 1, heat: 0 }`; bottles therefore turn up in *make* stages.

Rules: `text` and `easy` ≤ 120 characters; `easy` is a real alternative that is seated **and** needs no props;
category = family; tag `minutes` is 3 when `mins <= 3`, else 10; `mins` 2–25; props are common things only;
nothing hot, sharp or athletic is ever essential; cook cards work without a stove unless tagged `cohabiting`.
`setting: 'together'` cards may carry `needs: ['movement']` or `['props']`. Cards for `apart` or `anywhere` never
carry those needs (deck-kit would hide them), so their main text must already be doable sitting down with nothing
special.

| Family | Prefix | Together | Anywhere | Apart | Eligible apart |
|---|---|---|---|---|---|
| Cook | `dnco-` | 20 | 12 | 8 | 20 |
| Move | `dnmo-` | 18 | 14 | 8 | 22 |
| Make | `dnma-` | 14 | 18 | 8 | 26 |

At least 12 cards per family have `mins <= 3`; at least 6 of those must be eligible apart. At most 8 cards are
`cohabiting`.

Cook examples:

1. (together, 10) "Make each other a snack from three things. The other person may not watch." · easy: "Describe
   the snack you would make them, in the voice of a proud chef."
2. (anywhere, 10) "Build the best-looking plate you can from whatever is nearest. Give it a menu name." · easy:
   "Invent the menu name and the price for the last thing you ate."
3. (apart, 10) "Both fetch something to eat at the same moment. Review each other's choice like a very kind
   critic." · easy: "Review the last meal you each had like a very kind critic."
4. (together, 3) "Eyes closed, one bite each. Guess what it is, then guess how it feels about you." · easy: "Name
   a food the other loves without saying what colour it is."
5. (anywhere, 3) "Agree on the official drink of tonight. Water with a good story counts." · easy: "Write the
   good story."
6. (together, 25, cohabiting) "Cook one thing with swapped roles: whoever usually leads takes orders." · easy:
   "Talk through the dish you would open a tiny restaurant with."

Move examples:

1. (together, 3, movement) "One song, slow, no steps allowed. Swaying is the whole assignment." · easy: "Hold
   hands for one song and move only your thumbs."
2. (together, 10, movement) "Invent a four-move handshake. It must include one sound." · easy: "Invent the
   handshake with fingers only."
3. (anywhere, 3) "Mirror each other's faces for a minute. First to laugh picks the next song." · easy: "Take
   turns doing three expressions; name each one."
4. (apart, 10) "Give a guided tour of the room you are in, as if it were a museum." · easy: "Describe one object
   near you as a museum label."
5. (anywhere, 10) "Teach each other one stretch you made up. Name them." · easy: "Just the names."
6. (together, 10, movement) "Walk to the nearest window and find three things neither of you has noticed." · easy:
   "Name three things in this room neither of you chose."

Make examples:

1. (anywhere, 10) "Write a two-line poem together, one line each, about the last thing that made you laugh." ·
   easy: "One line, half each."
2. (together, 10, props) "Build the tallest thing you can with objects from one table. Give it an opening
   ceremony." · easy: "Plan the ceremony for a tower that already exists."
3. (apart, 10) "Each make a tiny flag for the place you are in. Show them on three." · easy: "Describe the flag:
   two colours and one animal."
4. (anywhere, 3) "Write the headline for this week in your lives." · easy: "Five words or fewer."
5. (anywhere, 10) "Design a holiday that only you two celebrate. It needs a date, a food and one odd rule." ·
   easy: "Just the odd rule."
6. (together, 10, props) "Fold any piece of paper into a boat, a hat or an argument. Explain your work." · easy:
   "Name the boat you would fold."

### 6.3 Smaller banks

- **Sketch prompts.** Portrait: "Your partner as a weather forecast" · "Your partner's face when the food
  arrives" · "Both of you, drawn as furniture". Place: "Somewhere you two should be right now" · "The view from
  your window, improved" · "A house with one ridiculous room". Nonsense: "A fish who has just had good news" ·
  "The sound of a door" · "A very important sandwich".
- **Closers.** "Tonight I liked..." · "Something you did that I want to remember..." · "You looked happiest
  when..." · "Next time, let's keep..." · "I am glad that we..." · "The best thirty seconds were..."
- **Breathers.** "Refill something. Stretch something." · "Find a better cushion." · "Three slow breaths, then the
  next stone." · "Look out of the nearest window until something moves."
- **Landing lines.** "Mind the gap. It is mostly moon." · "I walked ahead and checked. It is nice there." ·
  "Bring the snack. I am not asking." · "This stone wobbles. That is a feature." · "No hurry. The tide owes me a
  favour."

---

## 7. Rewards, notifications, feed, stats

| What | Rule |
|---|---|
| Night finished | `finishPlay` tier from 4.10. `long` = 8 Shells and 5 Bond XP each. Pair Pearl through the kit when both took part |
| Launched games | Pay their own finish; Moonpath adds nothing for them |
| Inline stages, saving, hearting, inviting | Nothing |
| Bottle dealt | Deck-kit's own handling |

| Notice | Kind | When | Text |
|---|---|---|---|
| Invitation | `invite` | Proposing | "A path for tonight: Slow Boat Home, about 45 minutes." |
| Slow invitation | `invite` | Proposing a Slow Path | "A slow path to share over the day: Postcards From Here." |
| Next stone | `turn` | My action opened it | "The next stone is open on your slow path." |

Nothing is sent for stages of a live night, for pausing, skipping, declining, expiry or as a reminder.

**Feed:** "walked the Moonpath: Slow Boat Home". Nothing else.

**Stats** (`usePartyStats('party-date-night')`): `nights` (read `max`), `stones` (read `max`). The nights list
shows "{n} nights walked". No stat for skips, length or time taken.

**Home screen:** `todayItem` returns, in priority order, an invitation for me ("A path is waiting"), a night in
progress ("Back to the path"), an open slow stone ("Stone 2 is open"), else `null`. No widget in v1.

**Manifest:** title Moonpath, tagline "A whole evening, planned for you.", icon 🌙, shelf `party`, models
`['coop', 'realtime', 'same-room', 'async-turns']`, minutes `[20, 90]`, soloPlay `prepare`, needsPartner `false`
(browsing and building work alone), tags `['evening', 'together', 'apart', 'guided']`, quickAction "Surprise us".

---

## 8. Juice and delight

- **The trail** is the signature: an SVG curve across dark water, a stone per stage with its glyph, moonlight
  shimmer as a slow CSS gradient. Finished stones glow; skipped stones look exactly like finished ones.
- **Lantern glide** 900 ms, `sfx.play('whoosh')` at low gain, `haptics.light` on arrival. Each finished stone adds
  one warm note through `sfx.tone`, so five stones play a short rising phrase that completes at the end screen.
- **Ready check:** my lantern lights with a pop; when both are lit the flames lean together.
- **The sky moves.** Dusk at stone 1 to stars at the close, using theme tokens mixed with the feature's own scene
  colours; both themes are night scenes, the light theme an early violet dusk.
- **Path drawing.** On "Surprise us" the stones pop in one by one (80 ms apart) and the title is written last.
- **Close:** sound drops out for a second before the bubbles open, then `celebrate('stars')`, once.
- **Small things.** Occasionally (1 landing in 6, seeded) a tiny fish carries the result line across. Barnacle
  says exactly one line per landing. After ten nights the boat gains a pennant, after twenty-five a string of
  lights; no announcement.
- `useReducedMotion`: lantern cross-fades, no shimmer, no fish, stones appear together.

---

## 9. Accessibility and settings

- Every challenge has a visible easier version that is seated and prop-free; nothing is timed in a way that
  matters; every timer can be paused, extended or ignored.
- Deck-kit avoidances (movement, voice, camera, drawing) and fences apply to every deal. Avoiding *drawing* also
  removes sketch stages at resolve time on the proposer's phone, and at Begin for either partner: the stage
  resolves to spark, with no explanation shown.
- The trail is decorative; an ordered list with the same information is what screen readers get ("Stone 2 of 5,
  Easy Water, about 12 minutes, next"). Landing changes are announced politely; focus moves to the stage title.
- Stone states use shape and text as well as colour. Targets ≥ 44 px. No horizontal scroll at 360 px; at 200 %
  text the two challenge cards stack.
- `DrawingReplay` always gets `alt`. All sound has a visual twin; all copy is readable aloud without emoji.
- Settings (in the lobby menu): default length; "One tap walks us both on" (defaults to on when together, off when
  apart); Comfort.

---

## 10. Acceptance checklist

1. With no other party game installed, all twelve paths resolve, cast off and finish in both settings at all three
   lengths using inline stages only.
2. A taps Surprise us and invites B for now. B, already in the app, sees the invitation at the top of the Moonpath
   lobby and one `invite` notice linking there.
3. Both tap ready: both phones show the same 3-2-1 and land on the same first landing within one second.
4. A launched stage opens the same game session on both phones with no lobby, and its summary returns to the
   night, where the game's own line appears on both phones.
5. Swapping or stepping back to a launched stage starts a fresh game: no earlier result is picked up.
6. A comes back early from a game with the browser back button: A sees Rejoin, is not thrown back in, and can go
   back in, finish it or swap.
7. Both tap Begin, Next, Skip or Walk on at the same instant: exactly one step is taken.
8. Reloading either phone at gather, landing, inline stage, launched stage, close and end returns to the same
   place with the same cards, timer value and marks.
9. Pause on one phone pauses both timers; Carry on resumes them with the same remaining time on both.
10. A challenge stage offers two cards; the first pick shows the same card on both phones with its easier version.
    Partners apart are never shown a card tagged together, movement or props.
11. A sketch is not visible to the partner until both sides are in; typing instead and skipping both work.
12. B's closing sentence is not readable on A's device (UI or stored documents) before both have sealed; both then
    open together, and later appear in the look-back view.
13. The end screen shows the same lines on both phones; each partner is paid once, one keepsake of kind `night`
    and one feed line exist, also after reloading the end screen on both phones.
14. Both propose at the same moment: one night exists, and the second proposer is offered the other path or to
    save theirs.
15. B goes offline during stone 2. A can carry on with inline stones, seal the close and save the night. B returns,
    adds a line, and both sentences appear without a second reward or feed line.
16. Slow Path: A finishes their side of stone 1 while B is offline; B does theirs later without A online; stone 2
    then opens for both. No screen or notice says anyone has not answered.
17. An invitation past its time disappears by itself with no message; Another time returns the path to the shelf
    with neutral copy.
18. A topic fenced by either partner never appears in any inline stage, including a fence added mid-night.
19. The builder refuses fewer than two stones before the close, the same game twice and a thirteenth saved path,
    with inline copy; a saved path is visible and usable on both phones.
20. Opening a Moonpath row from the Sandbar lands on the right night, and no row is left there after a night has been
    finished by both or folded and both have opened Moonpath again.
21. Unpaired, the lobby, browse and builder work and proposing shows the pairing gate. Both themes, 360 px width,
    reduced motion and screen-reader order are checked in screenshots.

**Two-phone script (`e2e.play.mjs`).** A opens Moonpath, picks 20 minutes, Together, *Slow Boat Home*, invites for
now → B sees the invitation and opens it → both ready → countdown → landing. Force inline with the dev switch
(11.3). Stage 1: A taps Next, B sees card 2. A pauses, B resumes. B skips stage 2, both land on stage 3. A reloads
and is still there. Close: A seals; assert B's page does not contain A's sentence; B seals; both sentences show on
both phones. Both reach the end; assert the keepsake and reward line. Then A builds a three-block path, saves it
and B sees it. If `party-rather` is present, a second short run launches it and checks the returned line.

---

## 11. Build notes

Size **L**, about 2,300 lines of code plus content. Order: logic and tests → propose, gather, landing → talk,
spark, breather → close and end → challenge → launched stages → sketch → builder → Slow Path → content → polish.
If time runs short cut from the end of this list: fish and pennants, Step back, Walk it live from here, builder
reordering. Never cut: inline fallbacks, the close, the night keepsake, resume after reload.

### 11.1 Files

| File | Holds | ~Lines |
|---|---|---|
| `feature.ts`, `App.tsx` | manifest; providers, routes, quick start | 110 |
| `config.ts` | constants, `GAMES`, budgets | 110 |
| `types.ts` | section 5 and script types | 110 |
| `logic/script.ts` | `validateScript`, helpers `game()`, `spark()`... | 120 |
| `logic/resolve.ts` | suggestions, surprise, `resolvePath`, swap order, plan → stages | 170 |
| `logic/night.ts` | every reducer: `castOff`, `begin`, `complete`, `nextCard`, `swap`, `skip`, `stepBack`, `pause`, `resume`, `finishEarly`, `finish`, `fold`; `walkMs`, `tierFor`, `membersSeen` | 280 |
| `logic/slow.ts` | open stones, per-member completion | 70 |
| `logic/when.ts` | half-hour slots, expiry, labels | 70 |
| `deck.ts` | challenge deck, `fromCustom` | 50 |
| `store.ts` | `useNight`, `useCurrent`, `usePlans`, propose, housekeeping | 210 |
| `screens/Lobby.tsx`, `Browse.tsx`, `PathDetail.tsx`, `Builder.tsx`, `Nights.tsx` | 3.1–3.4, list | 480 |
| `screens/Night.tsx` | phase switch, launch effect, handoff watcher | 150 |
| `screens/night/*.tsx` | Gather, Landing, Rejoin, Talk, Challenge, Sketch, Breather, Close, End, Slow | 560 |
| `ui/Trail.tsx`, `ui/Water.tsx`, `night.css` | trail, scene | 190 |
| `content/*.ts` | section 6 | data |

Split `content/*` behind dynamic imports except path titles, which the lobby needs at once.

### 11.2 Unit tests

- `validateScript`: all twelve paths pass; one failing fixture per rule.
- `resolvePath`: every path × length × setting with no games, all games, and each single game; determinism by
  seed; no module twice; recent games avoided unless nothing else is left; swap cycles and wraps.
- Launch keys: unique over five stages × ten attempts, all within 0–49; exhausted attempts fall back inline.
- Reducers: idempotence (applying the same action twice from the same view equals once), stale-view no-ops, pause
  arithmetic, finish early, fold rules including a sealed close.
- `slow`: opening order, passes, one side only. `when`: next slots, 23:00 rollover, daylight-saving days, expiry.
- `tierFor` thresholds; skipping changes nothing. Preview and feed text limits; no closing text in either.
- `lintDeck` on the challenge deck, plus: `easy` present, family quotas, short-card quotas, no movement or props
  need on apart/anywhere cards.

### 11.3 Dev switches

In `import.meta.env.DEV` only, a small panel in the lobby menu: "Inline stones only" (ignores available games) and
"Quick clock" (timers and waits ÷ 20). The e2e uses both. They are per device, in `localStorage` under
`party-date-night.dev`.

### 11.4 Assumptions about the platform and kits

| Relied on | If it is missing |
|---|---|
| `partyLink`, `useHandoffResult`, `stepIndex` 0–49 (play-kit) | Without them ship inline-only; the resolver already supports it |
| `createSession` with a fixed id joins, and `pace: 'live'` skips the bank limit (play-kit) | Use `useSealedRound` from `@/core/live` with key `cl.<nightId>` |
| Launch modes in 4.4 match each game's own spec and the built play-kit catalog (checked) | Follow the shipped game; edit only `GAMES` |
| `useTonight().set` can change the setting and leave the mood | Pass the current mood back in |
| The presence key of 4.12 tells whether they are on this night's screen | Fall back to `online` only; the 15 s wait then never triggers |
| Sealed drawings work, and an empty drawing can be saved sealed (canvas kit) | Save a single dot instead of an empty drawing; without sealed drawings, sketch stages use typed lines only |
| `useAvailableGames()` is `[]` while loading | Wait for the registry before resolving; treat empty after load as "no games" |

### 11.5 Risks

- **Two phones drifting apart around launched games.** Mitigated by one document, unique launch keys and the
  Rejoin panel. Build and test this with a stub game before anything decorative.
- **A game that never writes its handoff.** "We're done there" always works.
- **Content quality.** The challenge deck carries the charm; read every card aloud and cut the ones that sound
  like a team-building day.
- **Overlap with Together's Date Deck.** That module plans outings and keeps a stamped record; Moonpath only fills
  an evening at hand. It never reads or writes `us-*` data.

### 11.6 v1 and later

**v1:** twelve paths, three lengths, both settings, surprise us, swap, skip, pause, launched and inline stages
with fallbacks, ready check, resume, Slow Path with inline stages, builder and saved paths, invitations for now
and later, closing pair, night keepsake, full content banks above.

**Later:** launched games inside a Slow Path, stones timed to parts of the day, scheduling on the shared calendar,
seasonal paths (by weather and season, never public holidays), a one-phone version for a shared screen, more
challenge families (listen, wander, tidy together), photo stones through Shore Snaps' Quick Hunt.

---

## Changes

Review pass; look here if you had already started.

- New 4.12: Moonpath's own sessions always use `pace: 'live'` (4.9 passed `'slow'`, which play-kit rejects as a pace),
  are marked watched, and are tidied when a stage ends without one half. New redirect route `/s/:sessionId`.
- 2, 4.12: partner location uses the presence key `party-date-night.at`; the shell never publishes a sub-path.
  `CountdownOverlay` is fed a session-like object.
- 4.7, 4.10: a Slow Path starts in `walking`, its completion rule is spelled out, and its tier no longer depends on
  elapsed days.
- 3.10: **Add your line** lasts 30 days, the kit's limit, not 45.
- 4.2: games without `rounds` for the chosen length are dropped (`tale` at 20 minutes).
- 7: the automatic closing-sentence notice is gone.
