# Stepping Stones (`word-stepping-stones`)

Kind: feature · Size: M (top of the band) · Priority: 2 · Domain: Word Shore (`word-`)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `@/core/match`,
`@/core/services`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/nav`, `@/core/registry`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6, 8).

Platform alignment: SDK and services calls use the names in `docs/PLATFORM.md` sections 7 and 11. The Match
kit (`docs/api/match.md`) and the four word kits are built; every call below was checked against their code.
Section 11.3 lists the facts this module relies on. Corrections made after the first draft are listed in
section 12.

Build tiers used throughout this spec:

- **v1 core** (must ship): Relay, Versus, Solo practice, par display, the otter's ears (warmer / colder).
- **v1 second wave** (fully specified here; build in this order if the session allows): Made for You,
  Meet in the Middle, gifted stones.
- **Later**: section 11.5.

A mode that is not built is not shown anywhere (no placeholder tiles).

---

## 1. Summary and fantasy

A stream runs across the Word Shore. One word sits on the near bank, another on the far bank, and the only
way over is to lay stepping stones: each stone is a real word that differs from the last by exactly one
letter. It is the traditional word ladder (public domain since the 1870s), played here as a crossing.

It is made for two because every way of playing it is a way of crossing *with* someone: taking turns laying
stones on one shared path, starting from opposite banks and meeting paw to paw in the middle, racing the same
stream in secret and comparing routes afterwards, or building a crossing whose two banks are words you
chose for your partner, with a note waiting under the last stone.

Vocabulary used in the app and in this spec:

| Term | Meaning |
|------|---------|
| **Crossing** | One ladder: near-bank word, far-bank word, par |
| **Near bank / far bank** | The start word and the target word |
| **Stone** | A word laid on the path |
| **Step** | One move: laying a stone or stepping back. Steps are the score; fewer is better |
| **Par** | The fewest steps possible using any word in the dictionary |
| **The otter's crossing** | A shortest route that uses everyday words only, shown after every crossing |
| **Ears** | The free warmer / colder helper |

---

## 2. Modes and two-player model

| Mode | Tier | Model (overview letters) | What it is |
|------|------|--------------------------|------------|
| **Relay** | core | co-op, async turns (A) through the Match kit | One shared path. Partners alternate steps. Graded together against par |
| **Versus** | core | sealed compare (B) | Same crossing, each alone and unseen. Fewest steps wins, time breaks ties, a tie is "In step" |
| **Solo practice** | core | solo | Endless crossings at three distances and two lengths. Works offline |
| **Made for You** | second wave | made for you (C), puzzle mail | You type both banks; the app checks it can be crossed and shows par; optional note opens at the end |
| **Meet in the Middle** | second wave | co-op, shared state, free order (E) | One partner walks from the near bank, the other from the far bank; done when their latest stones are one letter apart |

No AI seat anywhere (the Match kit's "versus the otter" option is not offered; Solo practice is the
alone-game, the "unless its spec says otherwise" case of PLATFORM section 12).

### 2.1 Relay, phone by phone

1. **Sam starts.** Sam picks Relay, a length (4 or 5 letters) and a distance (Short, Middle, Long), and who
   lays first (default: Sam). Sam's phone generates the crossing, creates one Match kit match with the
   crossing in its config, and (if Sam is first) opens the board ready for the first stone.
2. **Robin gets "Your stone"** (the Match kit's turn notice). Robin's board shows the shared path so far with
   each stone tagged by who laid it, the far bank, and par.
3. **Each turn is exactly one of:** lay a stone, step back (lift the last stone, whoever laid it), or toss it
   back (hand the turn over without a step; once per partner per crossing). Laying and stepping back each
   count one step. Every move is a Match kit move (compare-and-set), so it needs a connection.
4. **It ends** when a stone equal to the far-bank word is laid (crossed), when the step cap is reached (the
   tide comes in and the otters swim the rest), or when either partner chooses "Swim for it" (the Match kit's
   resign). Both phones then show the same finish card: the pair's grade against par, the shared path, and
   the otter's crossing beside it.
5. **At par** the Raft earns the together reward. "Another relay" starts step 1 again with the same settings.

While it is the partner's turn the board is read-only and shows the "never a dead end" panel (2.6). Up to
three relays can be in progress at once.

### 2.2 Versus, phone by phone

1. **Either partner sets a round**: length, distance, and whether the clock counts. Their phone generates
   the crossing and writes the round. The other partner gets "A Versus crossing is waiting".
2. **Each plays alone, in any order, at any time.** Before "Start" only the length and par are visible; the
   two bank words appear when Start is tapped, and the stopwatch starts then. In-progress steps are kept in
   a private document (the partner's phone never receives them), so nothing can spoil the other's attempt.
   Crossing works offline.
3. **When a partner finishes** (crossed, swam for it, or capped), their result goes into a sealed round.
   They immediately see their own grade and the otter's crossing; the partner's side shows "Sealed until
   Robin crosses" with the dead-end panel.
4. **Reveal.** When both results are in, both routes open side by side with the verdict. The second
   finisher sees it at once; the first finisher gets "The reveal is ready".

Up to three unrevealed rounds at once. A round that has waited 24 hours for the other partner can be put
away by whoever has finished (it then counts as a solo crossing for them).

### 2.3 Meet in the Middle, phone by phone (second wave)

1. **Sam starts** and picks a bank (default: near). Robin gets the other bank and "Sam is waiting on the
   far bank" (or near).
2. **No turns.** Each walker lays stones from their own bank whenever they like, including both at once
   and including offline. Each sees both trails live, converging: theirs growing down from the top bank,
   the partner's growing up from the bottom.
3. **They meet** when each has at least one stone standing and their latest stones are the same word or
   one letter apart. The otters link paws across the gap. The pair's step total is both walkers' steps plus
   one for the paw link (plus nothing if they landed on the same word), graded against par.
4. Either walker can step back on their own trail (one step). Either can "Swim for it" to end the crossing
   unsolved for both, with a confirm.

### 2.4 Made for You (second wave)

1. **Sam writes a crossing**: types a near-bank word and a far-bank word of the same length. The app checks
   it live: "Crossable. Par 4." or "No way across between these two." Sam may add a note of up to 140
   characters, then sends it.
2. **Robin receives it** in the lobby and inbox: "Sam wrote you a crossing: 4 letters, par 4." Robin crosses
   at their own pace with the normal board. Progress is private to Robin until the end.
3. **At the far bank** Robin sees the grade, their route beside the otter's, and Sam's note. Sam gets
   "Robin crossed your ladder in 5 (par 4)" and can open Robin's route.
4. While Robin is crossing, Sam may toss up to two **gifted stones** (2.5).

### 2.5 Help: ears and gifted stones

- **The otter's ears** (core, every mode). A toggle on the board. When on, after every step the otter
  reports whether the path's end is now nearer to the far bank: ears up "Warmer", ears flat "Colder", ears
  level "About the same". It is computed on the phone from the distance map, is free, never changes rewards,
  and adds a small ears badge to that result so comparisons stay honest (overview 3.7).
- **Gifted stones** (second wave). A partner who already knows a way across (the author of a Made for You
  crossing, or a Versus partner who has finished) can toss a stone. When the receiver opens the gift, their
  phone lays the next stone on a shortest route from wherever they are standing at that moment. It counts as
  a step and adds a "stone from Robin" badge. At most two per crossing. The receiver can ask for one.

There are no purchased hints, no boosters, and nothing here ever costs Shells.

### 2.6 When the partner is away

| Mode | Waits on the partner? | What you can do meanwhile |
|------|-----------------------|---------------------------|
| Relay | Yes, on their turn only | Everything below; up to 3 relays so another may be on your turn |
| Versus | Never to play; only the reveal waits | Play your side now; your own grade and the otter's crossing show immediately |
| Meet in the Middle | Never to walk; meeting needs one stone from each | Walk your trail as far as one letter from their bank |
| Made for You | Never | Write crossings for later; cross the ones waiting for you |
| Solo practice | Never | Endless, offline |

Every waiting state renders `SealedWaiting` (or the same layout for Relay) with three actions, in this
order, skipping any that do not apply:

1. **The next stepping-stone thing**: a relay on my turn, an unplayed Versus round, an unopened crossing
   written for me, or my side of a Meet (first match in that order).
2. **Practise a crossing** (Solo, same length).
3. **Today's Tide Table** (`nav.open('word-tide-table')`, hidden if that module is not registered).

The lobby always has at least Solo practice playable, with no connection and no partner.

One optional "Give a nudge" per waiting thing: shown only after it has waited 1 hour, at most once per hour,
at most twice per thing.

### 2.7 Not paired yet

`usePartner() === null`: the lobby and Solo practice work fully. Relay, Versus, Meet and Made for You tiles
show `PartnerGate`.

---

## 3. Screens and flows

Routes (all under `/f/word-stepping-stones`, each restorable from its URL):

| Route | Screen | Tier |
|-------|--------|------|
| `/` | Lobby | core |
| `/new?mode=relay\|versus\|meet&len=4\|5&dist=short\|middle\|long` | New crossing | core (`meet`: second wave) |
| `/m/:matchId` | Relay board, or its finish card when the match is over | core |
| `/v/:roundId` | Versus: ready, crossing, waiting, or reveal | core |
| `/solo?len=4&dist=short` | Solo practice | core |
| `/x/:meetId` | Meet in the Middle | second wave |
| `/write` | Write a crossing | second wave |
| `/mail/:mailId` | Cross a written crossing (recipient) or view it (author) | second wave |

Shared states on every screen:

- **Dictionary loading** (`useDictionary('core')` status `loading`): stored paths, banks and results render
  at once. The keyboard's Enter key is disabled and a slim shimmer reads "Fetching the dictionary…". Status
  `error`: inline card "The dictionary has not washed in yet. Connect once and it stays on this phone." with
  Retry.
- **Offline** (`useConnection().online === false`): an "Offline" chip in the header. Solo, Versus crossing,
  Meet stones and Made for You crossing keep working. Relay moves, creating a relay and confirming a meet
  need the server: their buttons stay enabled and answer with the inline line "This one needs a connection.
  Your stone is safe here until then." (the draft is kept).
- **Unknown or removed id** (match, round, meet or mail not found after the collection has loaded):
  `EmptyState` icon 🌊, title "This crossing has washed away", action "Back to the stream" → `/`.
- `<WordToastHost />` is mounted once in `App.tsx`.

### 3.1 Lobby (`/`)

`<Screen title="Stepping Stones" subtitle="One letter at a time, all the way across." actions={how-to, settings}>`
top to bottom:

1. **Our crossings card.** `AvatarPair`, then three numbers from the tally document: crossings finished, at
   par, and Versus record "You 4 · In step 2 · Robin 3" (computed from revealed rounds, 4.7). Before the
   first finished crossing: the otters and "No crossings yet. The stream is waiting."
2. **`<VouchInbox />`** when there are pending asks.
3. **For you** (rows needing my action, in this order; each row shows the banks as `FISH → POND` in small
   caps once they are known to me):
   - Reveal ready (Versus revealed and not seen; Meet done and not seen; my written crossing solved and not
     seen): "The reveal is ready" · accent badge.
   - Relay on my turn: "Your stone · WAVE → SAND · step 3, par 3".
   - Versus I have not finished: "Versus · 4 letters · par 4" (banks hidden until I have started it).
   - Crossing written for me, unsolved: "Robin wrote you a crossing · 4 letters · par 4".
   - Meet in progress: "Meet Robin · you 2 stones, Robin 1".
   - Unopened gifted stone: "Robin tossed you a stone" → the crossing it belongs to.
4. **Waiting on Robin** (muted rows): relay on their turn; Versus where only I have finished ("Sealed until
   Robin crosses", overflow: Give a nudge, Put away after 24 h); my written crossings not yet solved
   (overflow: Toss a stone, Give a nudge, Take it back).
5. **Start a crossing**: a 2×2 grid of mode cards (only built modes): Relay "Take turns on one path",
   Versus "Same stream, secret routes", Meet in the Middle "Start from opposite banks", Write one "Pick both
   banks for Robin". Each opens `/new?mode=…` (or `/write`). A card whose limit is reached (4.9) is disabled
   with a helper line, for example "Three relays on the go. Finish one first."
6. **Practise**: three chips "Short hop", "Middle", "Long way" and a 4 / 5 letters `SegmentedControl`
   (remembered in `useMySetting('word-stepping-stones.len', 4)`). A chip with a crossing in progress shows a
   dot and resumes it.
7. **History**: newest first, 20 rows then "Show more". Row: date (`formatDay`), mode icon, `START → TARGET`,
   grade badge, "5 steps · par 4", ears / gifted-stone badges, and for Versus a result chip ("You by 1",
   "In step", "Robin by a whisker"). Tap opens the finish card or reveal without its opening animation.

Empty state (nothing in sections 3, 4 and 7): the cards and practice chips are the content, under the line
"Pick a way across." Loading: `Skeleton` rows until the first cache read; never a spinner for sync.

### 3.2 New crossing (`/new`)

A short form inside `<Screen title="New crossing" back>`:

- **Mode** (`SegmentedControl`, preselected from the URL).
- **Letters**: 4 · 5. **Distance**: Short hop (par about 3) · Middle (about 4 to 5) · Long way (about 6 to 7).
- Relay only: **First stone** "Me" · "Robin" (default Me).
- Versus only: **Count the clock** switch, helper "Off: same steps is always a tie." Default on, or off if my
  calm-mode preference is on; the last choice is remembered in `useMySetting('word-stepping-stones.clock')`.
- Meet only: **My bank** "Near" · "Far" (default Near).
- Footer button: "Find a stream" (primary). While generating (normally under 100 ms; needs the dictionary):
  `loading`. On success it creates the match / round / meet and replaces the route with the board.
- Errors: dictionary not ready → the shared loading state; create failed offline (Relay) → inline message,
  form kept. Generation can always produce a crossing (fallbacks, 4.2), so there is no "nothing found" state.

Dev-only test seam: `&pair=wave-sand` (honoured only when `import.meta.env.DEV`) skips generation and builds
the crossing from those two words with `checkLadder`, so `e2e.play.mjs` can type a known route.

### 3.3 The board (shared by every mode)

One component, `Board`, laid out for one thumb. Top to bottom:

1. **Header strip**: mode label, "Step 3 · par 4" (Fraunces numerals), the **ears toggle** (an otter-head
   icon button, `aria-pressed`, label "Otter's ears: warmer or colder"), and the help button.
2. **Near bank**: the start word as a `WordRow` (`size="sm"`, `locked` all slots), on a strip of sand.
3. **The chain**: every stone standing, oldest first, each a `WordRow size="sm"` on a pebble shape. The
   letter that changed from the stone above is bold with a small underline tick. In co-op modes each stone
   carries an `OwnerBadge`. The area scrolls and auto-scrolls to the newest stone. With more than 7 stones,
   stones 2 to n−4 collapse into a "… 3 more" pill that expands on tap.
4. **Ears line** (only when ears are on): the otter head with its ear position and one line of text
   (section 6.2), `aria-live="polite"`.
5. **Entry row**: a copy of the path's end word (the last stone, or the near-bank word) as pressable
   `LetterTile`s, size `lg`. Slots whose letter already matches the far bank in place have a thin underline
   (a display aid only; can be switched off in settings).
6. **Water gap and far bank**: a band of animated water, then the target word (`WordRow size="sm"`, locked)
   with "Par 4" beside it, pinned directly above the keyboard.
7. **Action row**: "Step back" (secondary; disabled when no stone is standing), mode extras ("Toss it back"
   in Relay, "Use Robin's stone" when a gift is waiting), and an overflow menu with "Swim for it".
8. **`LetterKeyboard`** with `enterLabel="Lay stone"`, `enterDisabled` until a letter is changed.

Entry interaction (state: `sel: number | null`, `draft: { i: number; ch: string } | null`):

- Tap a slot: it lifts and gets a cursor ring (`sel = i`); any draft is cleared, so the row is the end word
  again. Tapping the slot that holds the draft clears the draft.
- Type a letter with a slot selected: if it equals the end word's letter there, the draft clears; otherwise
  `draft = { i: sel, ch }` and the tile shows the new letter in the "picked" state. Only one slot can differ
  at a time, so the "change exactly one letter" rule cannot be broken from the UI.
- Type with no slot selected: the tiles pulse once and a toast says "Tap the letter you want to change."
- Backspace clears the draft. Hardware keyboard: left / right arrows move `sel`, letters and Enter work.
- "Lay stone" submits the candidate word. On acceptance `sel` and `draft` reset.

Rejections are toasts through `useWordToast` (text in 6.6): unknown word (with `VouchPrompt`), already a
stone, the other walker's bank (Meet), not my turn (Relay). The row wobbles (`shakeKey`).

When the cap is three steps away or closer, the step counter turns `warn` and reads "3 steps before the tide
comes in."

"Swim for it" asks `confirmDialog({ title: 'Swim the rest?', body: 'You will see a way across. This crossing
ends here.', confirm: 'Swim for it', cancel: 'Keep going' })`.

Read-only board (Relay on the partner's turn, a finished crossing): no entry row and no keyboard; the chain
takes the space.

### 3.4 Relay (`/m/:matchId`)

The board inside `MatchShell` (both otters, whose turn, resign shown as "Swim for it"). Additions:

- Turn banner above the entry row: "Your stone." or "Robin's stone. They'll get to it." with the dead-end
  panel (2.6) in place of the entry row and keyboard.
- "Toss it back" (ghost button): enabled on my turn if I have not used mine and the previous move was not a
  toss. Confirm-free; toast "Tossed to Robin. No step counted."
- The last move is announced once per visit: "Robin laid SANE." or "Robin stepped back from LAME."
- `play(move)` never rejects: it resolves `false` when the move did not land (illegal, conflict or offline) and
  the reason is in the hook's `error`. Clear the draft only on `true`.
- `MatchShell` brings its own wave / nudge for the partner's turn, so Relay has no "Give a nudge" of ours.
- When the match is over the route shows the **finish card** (3.7) with "Another relay" (→ `/new` with the
  same mode, length and distance) and "Back to the stream". The kit's own rematch control is never shown
  (`showRematch={false}`: it would reuse the config, which holds the same crossing).
- **"Swim for it" before the second move** makes the kit put the match away: status `'abandoned'`, no result,
  nothing paid or recorded. Show the finish card with grade "Swam for it" and no reward line; leave it out of
  History.

### 3.5 Versus (`/v/:roundId`)

Four views chosen from data, never from local React state alone:

1. **Ready** (I have no run yet): a card with the length, par, "Clock counts" or "No clock", and the line
   "The banks appear when you start." Primary "Start crossing". Tapping it writes my private run with
   `startedAt = now()` and shows the board.
2. **Crossing** (my run exists and has not ended): the board. With the clock on, a small stopwatch
   (`mm:ss`, updates each second from `now() − startedAt`) sits beside the step counter; it does not pause
   when the app is backgrounded.
3. **Waiting** (my result is submitted, round not revealed): my own finish card (grade, my route, the
   otter's crossing), then `SealedWaiting` "Sealed until Robin crosses. Meanwhile:" with the three actions,
   "Toss Robin a stone" (second wave; shown when Robin has started is not knowable, so always while unrevealed,
   up to two), and after 24 h "Put this one away".
4. **Reveal** (round revealed): `SealedRevealCard` titled `WAVE → SAND`, left = my route, right = Robin's
   route (each: chain with tiles at size `fill`, "4 steps · 1 back · 1:12", badges), `verdict` = line from
   6.3. Below the card: the otter's crossing (and the shortcut, 4.5). Buttons "Another Versus" (same
   settings) and "Back to the stream". Opening the reveal writes `flags.seenAt` and clears the reveal
   notification.

A round that was put away shows my finish card only, with the note "Put away before Robin crossed."

### 3.6 Solo practice (`/solo`)

The board with a slim header "Short hop · 4 letters · crossing 12". No clock. Finish card buttons: "Next
crossing" (primary) and "Change distance" (opens the chips in a `Sheet`). Leaving mid-crossing keeps it; the
lobby chip resumes it. Fully offline once the dictionary is cached.

### 3.7 Finish card (every mode)

Shown in place of the board when a crossing ends.

- **Grade badge** and name (4.6) with one line from 6.1, and "5 steps · par 4".
- Badges: ears (if any step was read by the ears), "stone from Robin ×1" (gifts).
- **Two columns**: "Your crossing" (or "Our crossing") and "The otter's crossing". Each is a chain from the
  near bank to the far bank; tiles use size `fill` inside equal columns so five-letter words fit at 360 px.
  If the crossing ended unsolved, the left column shows the stones standing, then a dashed gap.
- If par is shorter than the otter's everyday route, a collapsed row: "A shortcut through deep water (3
  steps)" which expands to that route (4.5). Words shown here are not recorded as deep finds.
- Under-par finish (possible only through a vouched Raft word, 4.11): extra line "Under par! You know a
  word the otter doesn't."
- Second wave, Made for You: the note card "Robin tucked a note under the last stone:" followed by the
  note, or, if the author's phone has not released it yet, "Robin's note floats over as soon as their phone
  is next awake."
- Mode buttons as listed per mode.

### 3.8 Meet in the Middle (`/x/:meetId`, second wave)

The board with two changes. The chain area shows **both trails**: mine from my bank at the top growing
down, the partner's from their bank at the bottom growing up, with the water gap between the two latest
stones. (If I hold the far bank, my bank is still drawn at the top: each walker sees their own trail from
the top. Bank labels "Your bank" and "Robin's bank" make this explicit.) The entry row edits my trail's end
word. The far-bank strip is replaced by the partner's trail, so the pinned word above the keyboard is the
partner's latest stone, labelled "Robin is at".

- Counter: "You 2 · Robin 1 · par 4". Presence pill "Robin is here" when `usePresence().at` is this route.
- Ears read the distance from my end word to the partner's end word.
- When I run out of stones (16 moves): the entry row is replaced by "You're out of stones. Robin can still
  reach you."
- Met: both trails slide together, the otters link paws, then the finish card with "Our crossing" drawn as
  one chain with the paw link marked.
- Offline while my stone would complete the meet: banner "That should do it. Confirming when you're back
  online."

### 3.9 Write a crossing (`/write`) and the mail screen (`/mail/:mailId`, second wave)

`/write`: `<Screen title="Write a crossing" back>` with two word inputs built from `WordRow` + the shared
`LetterKeyboard` (a "Near bank" row and a "Far bank" row; tap a row to focus it), a letters toggle 4 · 5,
a "Need an idea?" chip that fills both rows from the idea list (6.4, cycling), a live **check line**, an
optional `TextArea` "A note for the far bank (optional)" with a 140-character counter, and the footer button
"Send to Robin".

Check line states (debounced 150 ms, needs the dictionary):

| State | Line | Send |
|-------|------|------|
| Either row incomplete | "Two words, same length." | off |
| A word not in the dictionary or Raft lexicon | "PLORK isn't in our dictionary." (+ `VouchPrompt`) | off |
| Same word twice | "Those are the same bank." | off |
| `checkLadder` not solvable | "No way across between these two. Try another far bank?" | off |
| Par 1 | "One hop. Too easy to be a crossing." | off |
| Par 2 to 7 | "Crossable. Par 4." | on |
| Par 8 to 10 | "Crossable, and a long swim: par 9." | on |
| Par above 10 | "Par 12 is further than any otter should paddle. Pick a nearer bank." | off |

After sending: toast "Sent. Robin crosses when they're ready." and back to the lobby.

`/mail/:mailId` for the recipient is the board (first open calls `markOpened`), then the finish card with
the note. For the author it is a read-only card: banks, par, status ("Not opened yet", "Robin is crossing",
"Robin crossed in 5", "Robin swam for it"), Robin's route once finished, the note, and "Toss a stone".

### 3.10 Sheets

- **How to play** (`HowToSheet`, opens on first visit via `useHowTo('word-stepping-stones')`): 5 steps (6.5).
- **Settings** (`Sheet`): `<WordPrefsSection />`; "Otter's ears on by default" switch
  (`useMySetting('word-stepping-stones.ears', false)`); "Underline letters that match the far bank" switch
  (`useMySetting('word-stepping-stones.match', true)`).
- **Help** (from the board's help button): the ears explanation, "Ask Robin for a stone" when a gift is
  possible (4.10), and a link to How to play.

### 3.11 Home widget (`Widget.tsx`)

One light card, first match wins: "Your stone: WAVE → SAND" (relay on my turn) → `/m/:id`; "A crossing is
waiting" (Versus unplayed or mail unsolved) → its route; otherwise "Practise a crossing" → `/solo`. Reads
only `useMatches` and the two small collections; no dictionary load. Once Made for You is built it also calls
`sweepMail('word-stepping-stones')` on mount, so a waiting note is released without opening the module.

---

## 4. Rules and mechanics

### 4.1 Constants

| Name | Value | Meaning |
|------|-------|---------|
| `LENGTHS` | 4, 5 | Word lengths offered |
| `TIER_DISTANCE` | short → 3 · middle → 4 or 5 · long → 6 or 7 | Requested everyday-route length |
| `GEN_ATTEMPTS` | 12 per distance | Generator tries before stepping the distance down |
| `capFor(par)` | `min(2 × par + 8, 28)` | Step cap (par 3 → 14, par 5 → 18, par 7 → 22) |
| `DRAW_WINDOW_MS` | 15,000 | Versus: equal steps within this time gap is a tie |
| `TOSS_MAX` | 1 per partner per relay | "Toss it back" |
| `MEET_SIDE_MAX` | 16 | Moves per walker in Meet |
| `GIFTS_MAX` | 2 per crossing | Gifted stones |
| `NOTE_MAX` | 140 | Characters in a Made for You note |
| `AUTHOR_PAR` | 2 to 10 | Allowed par of a written crossing |
| `OPEN_MAX` | relay 3 · versus 3 · meet 2 · mail 5 | Things in progress at once (4.9) |
| `PUT_AWAY_MS` | 24 h | Versus round may be put away by its lone finisher |
| `NUDGE_GAP_MS`, `NUDGE_MAX` | 1 h, 2 | Nudges and stone requests per thing |
| `RECENT` | 30 | Solo: recent bank words avoided |

### 4.2 Generating a crossing

`makeCrossing(dict, seed, { len, tier }): Crossing` in `generate.ts`, pure given `dict`:

1. `r = rng(seed)` from the Game kit; `next = () => r.next()` adapts it to the puzzle kit's `Rng`.
2. `want` = 3 for short; `4 + floor(next() × 2)` for middle; `6 + floor(next() × 2)` for long.
3. For `d` from `want` down to 3: up to `GEN_ATTEMPTS` times call
   `generateLadder(dict, next, { length: len, distance: d })` (a thrown error counts as a rejected try).
   Accept the first result where all hold:
   - `par ≥ max(2, d − 1)` (the deep-water shortcut does not undercut the tier by more than one),
   - `sharesStem(start, target)` is false,
   - neither bank is in `avoid` (Solo only: my last `RECENT` bank words),
   - the normalised everyday route has exactly `d` words.
4. If nothing is accepted: take `FALLBACKS[len][floor(next() × FALLBACKS[len].length)]` (section 6.7) and
   compute `par = checkLadder(dict, start, target).par`.
5. Normalise the everyday route: drop a leading start word if present, make sure the target is last.

The puzzle kit already guarantees that generated banks and route words are `isFamiliar` (the wider everyday
list, not only `isCommon`; do not test generated routes for `isCommon`), not denied, that the
banks share at most `len − 2` letters in place and that each bank has at least 3 common neighbours.

Seeds: Solo uses `dailySeed('word-stepping-stones', 'solo', `${len}.${tier}.${n}`)` with `n` the member's
counter for that length and tier (so a crossing is stable across reloads and differs per Raft). Relay,
Versus and Meet use `hashSeed(newId())` on the creating phone.

**Generate once, store, share** (overview 3.5): the creating phone generates and writes the crossing inside
the new match config, round or meet document, whose id is fresh, so there is no create race and
`usePuzzle` is not needed. The other phone only reads it. The stored crossing includes par and the everyday
route (at most 8 short words); this is a deliberate exception to "never store solutions", because both
phones must show the same route and par even on different dictionary builds. It is kept by the honour
system (PLATFORM section 7): stored plainly, never rendered before the crossing ends.

### 4.3 Steps (single-walker modes: Solo, Versus, Made for You)

A **run** is `{ path, steps, backs, ears, gifts, startedAt, endedAt, end }`. `path` holds the stones
standing, oldest first, never including the start word. `tip` = last stone, or the start word.

**Lay** a word `N`. Accepted when all hold:

1. `N` has the crossing's length and `isLadderStep(tip, N)` (exactly one position differs).
2. `N` is not the start word and not already in `path`.
3. `checkWord(dict, N, { minLength: len, maxLength: len })` is `ok` (base dictionary or vouched Raft word).

Effect: append to `path`; `steps += 1`. If `N` is the target → `end = 'across'`. Otherwise if
`steps ≥ capFor(par)` → `end = 'cap'`.

**Step back.** Allowed when `path` is not empty. Effect: remove the last stone; `steps += 1`; `backs += 1`;
then the cap check. Stepping back is simply walking to the previous word, which is one letter away, so it
costs a step like any other. (Tide Table's bite-size ladder counts differently; that is its own rule.)

**Swim for it.** `end = 'swam'`.

Reaching the target is checked before the cap, so the last allowed step can still win. A finished run
never changes. `endedAt = now()` at the ending step.

Deep finds laid as stones are recorded by `useWordEntry` automatically (`recordFind`), in every mode.

### 4.4 The otter's ears

`D = ladderDistances(dict, target)` is computed once per crossing after the dictionary is ready (memoised by
target and `dict.version`; the toggle shows a shimmer until then). After each accepted lay or step back,
with `prev` the old tip and `cur` the new tip:

| Condition | Reading |
|-----------|---------|
| `D.get(cur)` is undefined (no known route from here, or a vouched word outside the graph) | `lost` |
| `D.get(prev)` is undefined and `D.get(cur)` is defined | `warmer` |
| `D.get(cur) < D.get(prev)` | `warmer` |
| `D.get(cur) > D.get(prev)` | `colder` |
| equal | `same` |

When the reading is `warmer` and `D.get(cur) === 1`, the line is "So close. One hop to go." A reading is
shown only if the ears were on when the step was made; that step also sets `run.ears = true` (Relay: the
move carries `ears: true`; Meet: the trail document carries `e: 1`). The badge appears on a result when
`ears` is true. Turning the ears on never reveals anything about steps already taken.

### 4.5 Routes shown at the end

- **The otter's crossing** = the stored everyday route. For a written crossing (no stored route) and for any
  crossing whose stored route is empty: `shortestPath(dict, D, start)`.
- **The shortcut** = `shortestPath(dict, D, start)`, shown only when it is shorter than the otter's crossing.
- `nextStone(dict, D, tip, exclude)`: among `dict.neighbours(tip, 'all')` with `D.get(n) === D.get(tip) − 1`
  and not in `exclude`, the alphabetically first that `isCommon`, else the alphabetically first; `null` if
  `tip` is not in `D` or there is no candidate.
- `shortestPath(dict, D, from)`: repeat `nextStone` with an empty `exclude` until the target; returns the
  words after `from`, ending with the target; `null` if `from` is not in `D`.

### 4.6 Grades

`over = steps − par`.

| Grade id | Name | Condition |
|----------|------|-----------|
| `dry` | Dry paws | crossed, `over ≤ 0` |
| `damp` | Damp toes | crossed, `over` 1 or 2 |
| `splashy` | Splashy | crossed, `over` 3 to 5 |
| `soggy` | Soggy, but across | crossed, `over ≥ 6` |
| `swam` | Swam for it | not crossed (`swam`, `cap`, resigned relay) |

Grades are descriptions, not punishments: every grade pays the same finish reward.

### 4.7 Versus result

`versusOutcome(mine, theirs, clock)` (pure, symmetric):

1. One crossed, the other did not → the one who crossed wins (`how: 'crossed'`).
2. Neither crossed → `both-swam` (no winner; reported as a miss for both, no together reward).
3. Both crossed, different steps → fewer steps wins (`how: 'steps'`, `margin` = difference).
4. Both crossed, same steps:
   - `clock` off → tie (`in-step`).
   - `clock` on and `|msA − msB| ≤ DRAW_WINDOW_MS` → tie (`in-step`).
   - otherwise the faster wins (`how: 'time'`).

`ms = endedAt − startedAt`, both from `now()` (server-synchronised). The timer starts at the explicit Start
tap and never pauses. Ears and gifted stones do not affect the outcome; their badges are shown beside the
result. The lobby's Versus record counts revealed rounds: my wins, ties (`in-step` only), partner's wins.

### 4.8 Relay rules (Match kit game)

State and moves are in section 5.3. `game.move` is pure and has no dictionary, so it checks structure only;
the board checks the dictionary (rule 3 of 4.3) before calling `play`.

- `lay { w }`: `w` matches `/^[a-z]+$/` with the crossing's length, `isLadderStep(tip, w)`, `w` is not the
  start word and not on the path; else `IllegalMove` ("Change exactly one letter." / "Already a stone.").
  Push `{ w, by: seat }`; `steps += 1`; `lastToss = false`; target → `end = 'across'`; else cap check.
- `back`: path not empty, else `IllegalMove("Nothing to step back from.")`. Pop (whoever laid it);
  `steps += 1`; `backs += 1`; `lastToss = false`; cap check.
- `toss`: `tosses[seat] < TOSS_MAX` and `lastToss` is false, else `IllegalMove("You've already tossed one
  back.")` / `IllegalMove("Robin just tossed it to you. Your stone.")`. `tosses[seat] += 1`;
  `lastToss = true`; steps unchanged.
- Any move with `ears: true` sets `state.ears = true`.
- After every move while `end` is null: `next = 1 − seat`.
- `turn(s)` = `s.end ? null : s.next`. Seat 0 lays first (the creator's "First stone" choice maps to the
  kit's `first: 'me' | 'partner'`).
- `result(s)`: `across` → `{ winner: 'both', reason: s.steps ≤ par ? 'par' : 'across', scores: [s.steps, par] }`;
  `cap` → `{ winner: 'nobody', reason: 'cap', scores: [s.steps, par] }`; otherwise `null`. A kit resign
  ends it as the kit defines (`reason: 'resign'`, or no result at all before `minMoves`, see 3.4); the finish
  card treats both as `swam`.
- Because a turn can always be used (lay any neighbour, step back, or toss), a relay can never be stuck.

### 4.9 Limits in progress

| Thing | Counted as open | Limit | When full |
|-------|-----------------|-------|-----------|
| Relay | active matches | 3 | Relay card disabled: "Three relays on the go. Finish one first." |
| Versus | rounds not revealed and not put away | 3 | "Three sealed rounds waiting. Cross one first." |
| Meet | meets without `done` | 2 | "Two meets under way." |
| Written crossings | my sent mail not finished | 5 | "Robin has five of yours to cross already." |

Limits are checked on the creating phone from its cache; a rare over-limit create from two phones at once
is harmless and is simply shown.

### 4.10 Meet in the Middle rules (second wave)

Each walker's trail is the fold of their own move documents in index order (lay appends, back pops, each
counts one step). `tip` = last stone standing, or the walker's bank word.

A walker may lay `N` when: one-letter step from their tip; not their own bank; not on their own trail; not
the partner's **bank** word ("That's Robin's bank. Meet them on the stones."); `checkWord` ok; they have
made fewer than `MEET_SIDE_MAX` moves. Laying a word that is on the partner's trail is allowed.

**Met** when both trails have at least one stone standing and the two tips are equal or
`isLadderStep(nearTip, farTip)`. `total = nearSteps + farSteps + (tips equal ? 0 : 1)`.

Confirming the end (so late, offline-written stones cannot change it): any phone that is online and sees a
met position, or sees both walkers at `MEET_SIDE_MAX` without meeting (`spent`), runs
`db.update('word-stepping-stones.meets', id, (cur) => cur.done ? cur : { ...cur, done })` with
`done = { kind, n, f, total, nearPath, farPath, at: now(), by }` where `n` and `f` are the numbers of move
documents of each side that were counted. Move documents with a higher index that arrive later are ignored
and never shown. "Swim for it" writes `done` with `kind: 'swam'` the same way. After `done` is confirmed
each phone deletes its own trail documents in one `db.batch` (the final paths live in `done`).

Grade: `gradeOf(total, par, kind === 'met')`. The ears set `meet.ears` through the trail documents.

### 4.11 Gifted stones (second wave)

- **Who may toss:** the author of a written crossing while its mail status is `sent` or `opened`; a Versus
  partner whose own result is submitted while the round is unrevealed. Never in Relay, Meet or Solo.
- **Tossing:** `useHintGifts('word-stepping-stones', key).send('stone', {})` with `key = 'm.' + mailId` or
  `'v.' + roundId`, passing our wording as the third argument, `{ notify: { title, link } }` (7.2): the kit
  sends the notice. Disabled after `GIFTS_MAX` sent for that key.
- **Using:** an unopened gift shows "Use Robin's stone" on the receiver's board. Tapping it computes
  `nextStone(dict, D, tip, path ∪ {start})`. If there is one: `open(giftId)`, lay it as a normal step
  (`steps += 1`, `gifts += 1`), toast "Robin's stone: SANE." If there is none (the tip has no known route):
  toast "Even a gift can't land here. Step back first." and the gift stays unopened.
- **Asking:** "Ask Robin for a stone" in the help sheet, when the partner may toss and fewer than
  `GIFTS_MAX` have been sent: sends the request notification (7.2), limited by `NUDGE_GAP_MS` and
  `NUDGE_MAX` through `flags`.
- A gift that arrives after the crossing ended is ignored and shown nowhere.

### 4.12 Written crossings (second wave)

Both words are normalised with `normalizeWord`, must be 4 or 5 letters and equal in length, must satisfy
`dict.has`, and must differ. `checkLadder(dict, start, target)` must be solvable with par in `AUTHOR_PAR`.
The banks may be deep finds or vouched words; the far bank is not checked against the deny list (what
partners write for each other is theirs, overview section 8). The recipient's rules are 4.3 with
`tier: 'custom'`, the stored par, and an empty stored route.

### 4.13 Edge cases

- **Under par.** A word vouched after the crossing was created can shorten the route. `over` may then be
  negative: grade `dry`, plus the "Under par!" line. Par itself is never recomputed.
- **Two dictionary builds.** Each phone validates only the words typed on it. Stored par and route are
  shown as stored. If `dict.version !== crossing.dictVersion`, nothing is shown to the player.
- **A vouched word as a stone** may be missing from `D`: ears read `lost` until the path returns to a base
  word; gifts cannot land from it.
- **Vouch arrives mid-crossing.** The word can be laid from then on; nothing already played changes.
- **Relay conflict** (both phones move at once, only possible across two devices of one member): `play`
  resolves `false` and the kit's message shows; the board re-renders from the stored state and keeps the draft if still legal.
- **Versus on two devices of one member:** the private run document is last-write-wins; the first submitted
  result stands (`useSealedRound.submit` is called only when `round.mine` is null).
- **Round put away while the partner is mid-crossing:** their board shows "Robin put this one away before
  you got across." with the otter's crossing and a "Start a fresh one" button; their run is deleted and
  nothing is reported.
- **Partner leaves the Raft / not yet joined:** two-player rows show `PartnerGate`; existing data is kept.
- **App closed mid-crossing:** every step is already stored (private run, practice document, match or
  trail documents); reopening the route restores the board exactly.
- **Cap reached on the same step as the target:** it is a crossing (target checked first).
- **Step back at the near bank:** button disabled; in Relay the turn must be used another way.

---

## 5. Data model

Collections (all prefixed `word-stepping-stones.`). "Plain" = optimistic, offline-safe. "CAS" =
compare-and-set, needs the server.

| Collection | Id | Visibility | Writer | Writes | Tier |
|------------|----|------------|--------|--------|------|
| `matches` (+ kit's `match-marks`) | Match kit | shared | Match kit | CAS per move | core |
| `rounds` | `newId()` | shared | creator; either for `closedAt` | plain create; plain merge | core |
| `runs` | `v.<roundId>.<a\|b>` · `m.<mailId>` | **private** | that member | plain set / merge; plain delete after submit | core (`m.`: wave 2) |
| `sealed` | defined by `useSealedRound` | sealed | each member, once | through the duo kit | core |
| `practice` | `<a\|b>` | **private** | that member | plain merge | core |
| `flags` | `<thingId>.<a\|b>` | shared | that member | plain merge | core |
| `tally` | `all` | shared | either | `db.inc` | core |
| `meets` | `newId()` | shared | creator; either for `done` | plain create; CAS (`db.update`) for `done` | wave 2 |
| `trail` | `<meetId>.<n\|f>.<nn>` (`nn` = `00`…`15`) | shared | that side's walker | plain set; batch delete after `done` | wave 2 |
| `mail` (+ private secret) | defined by `usePuzzleMail` | shared / strict private | duo kit | through the duo kit | wave 2 |
| `hints` | defined by `useHintGifts` | shared | duo kit | through the duo kit | wave 2 |

`<a|b>` is the member's **letter**: `a` for the member with the earlier `joinedAt` (ties broken by id), `b`
for the other (`memberLetter(members, memberId)` in `rules.ts`). It keeps ids short and inside
`[A-Za-z0-9._-]`. There is no realtime channel traffic; the only presence read is the "Robin is here" pill
in Meet (`usePresence().at`).

### 5.1 Shared types (`rules.ts`)

```ts
import type { Word, MemberId } from '@/kits/word-kit';

export type Len = 4 | 5;
export type DistTier = 'short' | 'middle' | 'long' | 'custom';
export type Mode = 'relay' | 'versus' | 'solo' | 'meet' | 'mail';
export type Grade = 'dry' | 'damp' | 'splashy' | 'soggy' | 'swam';
export type EarsRead = 'warmer' | 'colder' | 'same' | 'lost';

export interface Crossing {
  v: 1; len: Len; tier: DistTier;
  start: Word; target: Word; par: number;
  route: Word[];                 // the otter's everyday crossing: excludes start, ends with target; [] if custom
  dictVersion: string; genVersion: number;
}

export interface Run {
  path: Word[];                  // stones standing, oldest first; never includes start
  steps: number; backs: number;
  ears: boolean; gifts: number;
  startedAt: number | null; endedAt: number | null;
  end: null | 'across' | 'swam' | 'cap';
}
export type RunAction =
  | { t: 'start'; at: number }
  | { t: 'lay'; w: Word; at: number; ears?: boolean; gift?: boolean }
  | { t: 'back'; at: number; ears?: boolean }
  | { t: 'swim'; at: number };

export function newRun(): Run;
export function stepRun(run: Run, a: RunAction, x: Crossing): Run;      // pure; throws RangeError on an illegal action
export function capFor(par: number): number;
export function gradeOf(steps: number, par: number, crossed: boolean): Grade;
export function earsRead(D: ReadonlyMap<Word, number>, prev: Word, cur: Word): EarsRead;
export function nextStone(dict: Dictionary, D: ReadonlyMap<Word, number>, tip: Word, exclude: ReadonlySet<Word>): Word | null;
export function shortestPath(dict: Dictionary, D: ReadonlyMap<Word, number>, from: Word): Word[] | null;
export function memberLetter(members: { id: string; joinedAt: number }[], id: MemberId): 'a' | 'b';
```

### 5.2 Versus, Solo, flags, tally

```ts
// word-stepping-stones.rounds
export interface VersusRound {
  v: 1; x: Crossing; clock: boolean;
  by: MemberId; createdAt: number;
  closedAt?: number; closedBy?: MemberId;      // put away by the lone finisher
}

// word-stepping-stones.runs  (private: true)
export interface RunDoc { v: 1; run: Run; submitted?: boolean }

// The sealed result, R of useSealedRound<VersusResult>('word-stepping-stones', roundId)
export interface VersusResult {
  crossed: boolean; steps: number; backs: number; ms: number;
  path: Word[]; ears: boolean; gifts: number; endedAt: number;
}
export type VersusOutcome =
  | { kind: 'win'; winner: 'me' | 'them'; how: 'crossed' | 'steps' | 'time'; margin: number }
  | { kind: 'in-step' } | { kind: 'both-swam' };
export function versusOutcome(mine: VersusResult, theirs: VersusResult, clock: boolean): VersusOutcome;

// word-stepping-stones.practice  (private: true), one per member
export interface SoloRun { x: Crossing; run: Run; reported?: boolean }
export interface SoloTotals { played: number; crossed: number; atPar: number; steps: number; par: number }
export interface PracticeDoc {
  v: 1;
  n: Record<string, number>;                   // next crossing number per key '<len>.<tier>', e.g. '4.short'
  cur: Record<string, SoloRun | null>;         // crossing in progress per key
  totals: Record<string, SoloTotals>;
  recent: Record<string, Word[]>;              // per length ('4' | '5'): last 30 bank words, newest last
}

// word-stepping-stones.flags  (id <thingId>.<a|b>)
export interface Flags { seenAt?: number; reported?: boolean; nudgedAt?: number; nudges?: number;
  askedAt?: number; asks?: number }

// word-stepping-stones.tally  (id 'all')
export interface Tally { crossings: number; atPar: number }
```

Versus write order on my phone:

1. Start: `db.set(runs, 'v.' + roundId + '.' + letter, { v: 1, run: stepRun(newRun(), start) }, { private: true })`.
2. Each step: `db.merge(runs, id, { run }, { private: true })` (plain; offline-safe). **Pass
   `{ private: true }` on every write to `runs` and `practice`**, the `m.<mailId>` runs included: a merge
   creates a missing document, and without the flag it would be created shared.
3. When `run.end` is set: an effect (`VersusSettler`, mounted by `App.tsx` so it also runs from the lobby)
   calls `round.submit(result)` once while `round.mine` is null, then merges `submitted: true`; once
   `round.mine` is non-null it deletes the run document. Nothing may write the run after that delete. The
   kit's `submit` sends the "reveal is ready" notice itself when I finish second (7.2).
4. At the reveal each phone reports once (`flags.reported`) as in 7.1.

### 5.3 Relay (Match kit)

```ts
export interface RelayConfig { v: 1; x: Crossing }
export interface RelayState {
  v: 1; x: Crossing;
  path: { w: Word; by: 0 | 1 }[];              // stones standing with the seat that laid each
  steps: number; backs: number;
  tosses: [number, number]; lastToss: boolean;
  next: 0 | 1; ears: boolean;
  end: null | 'across' | 'cap';
}
export type RelayMove =
  | { t: 'lay'; w: Word; ears?: boolean }
  | { t: 'back'; ears?: boolean }
  | { t: 'toss' };

export const game = defineGame<RelayState, RelayMove, RelayConfig>({
  id: 'word-stepping-stones', name: 'Stepping Stones', icon: '🪨', coop: true,
  setup: ({ config }) => ({ v: 1, x: config.x, path: [], steps: 0, backs: 0, tosses: [0, 0],
                            lastToss: false, next: 0, ears: false, end: null }),
  turn: (s) => (s.end ? null : s.next),
  move: (s, m, seat) => relayMove(s, m, seat),           // 4.8; throws IllegalMove
  result: (s) => relayResult(s),
  summary: (s) => `${s.x.start.toUpperCase()} → ${s.x.target.toUpperCase()} · step ${s.steps}`,
  minMoves: 2, staleDays: 21,
  rewards: { coopWinPearls: 0 },                         // the Pearl is asked for only at par (7.1)
});
```

No `ai`, no `moves` (legal words cannot be enumerated without the dictionary). The lobby is composed from
`useMatches`, not from `createMatchFeature`, because it also lists rounds, mail and practice. A relay is
created with the kit's create call: `{ vs: 'partner', config: { v: 1, x }, first }`.

### 5.4 Meet and mail (second wave)

```ts
// word-stepping-stones.meets
export interface Meet {
  v: 1; x: Crossing;
  near: MemberId; far: MemberId;               // who walks from which bank
  by: MemberId; createdAt: number;
  done?: { kind: 'met' | 'spent' | 'swam'; n: number; f: number; total: number;
           nearPath: Word[]; farPath: Word[]; ears: boolean; at: number; by: MemberId };
}
// word-stepping-stones.trail  (id <meetId>.<n|f>.<nn>)
export interface TrailDoc { w?: Word; b?: 1; e?: 1 }     // lay, step back, ears were on
export function foldTrail(docs: TrailDoc[]): { path: Word[]; steps: number; backs: number; ears: boolean };
export function meetState(x: Crossing, near: TrailDoc[], far: TrailDoc[]):
  { nearTip: Word; farTip: Word; met: boolean; spent: boolean; total: number };

// usePuzzleMail<LadderPub, LadderSecret>('word-stepping-stones')
export interface LadderPub { len: Len; start: Word; target: Word; par: number; hasNote: boolean; dictVersion: string }
export interface LadderSecret { note: string }             // strict private until the author's phone reveals it
export interface MailResult { crossed: boolean; steps: number; backs: number; path: Word[]; ears: boolean; gifts: number }
```

Mail flow: `send({ kind: 'ladder', title: 'WAVE → SAND', pub, secret: hasNote ? { note } : undefined })`;
recipient `markOpened(id)` on first open, run stored in `runs/m.<mailId>` (private), then
`finish(id, crossed ? 'solved' : 'gave-up', result)`. The duo kit reveals the secret from the author's
phone once the mail is finished (default `revealOn: 'finished'`, so swimming opens it too); the recipient reads it with `secretOf(id)`. This is the one place in the
module where a reveal waits on the other phone, accepted explicitly (overview 3.4): the note is the part
that would hurt to leak, and the crossing itself never waits.

### 5.5 What is hidden from whom

| Data | Partner can read it? | Notes |
|------|----------------------|-------|
| Stored crossing (banks, par, everyday route) | In the cache; banks are rendered only after Start (Versus), the route only after the crossing ends | Honour system, PLATFORM section 7 |
| Versus and mail runs in progress | No (private documents) | They would spoil the same crossing |
| Versus results | Sealed until both exist | `useSealedRound`, whatever sealing the duo kit provides |
| Relay path, Meet trails | Yes, live | Co-op |
| Made for You note | No, until the author's phone reveals it after the finish | Strict private |
| Solo practice | No (private document) | Keeps practice noise out of the partner's cache |

---

## 6. Content needed

No word lists of its own: banks, routes and validation come from the kits. The module needs the small
authored sets below, all in `copy.ts` or `data/`. Tone: warm, brief, a little dry, never scolding; the otter
is on your side. Lines are picked deterministically with `hashSeed(thingId, …)` so both phones show the same
one. Examples are original; the builder writes the full sets.

**6.1 Grade lines** — 5 grades × 4 lines (20).

- dry: "Not a single wet whisker." · "Par. The otter is taking notes."
- damp: "One wobbly stone, nothing serious."
- splashy: "You took the scenic route. The view was nice."
- soggy: "Across is across. Towels are on the far bank."
- swam: "Sometimes the stream wins. The otter swam it too."

**6.2 Ears lines** — 4 readings × 4 lines, plus the one-hop line (17).

- warmer: "Ears up. That's closer." · "Warmer."
- colder: "Ears flat. Further off." · "Colder. No harm done."
- same: "About the same."
- lost: "No trail the otter knows from here. Step back, or trust yourself."
- one hop: "So close. One hop to go."

**6.3 Versus verdicts** — 6 kinds × 3 lines (18), with `{name}`, `{n}`, `{gap}` slots.

- win by steps: "You by {n}. Light on your paws." · "{name} by {n}. Rematch?"
- win by time: "Same steps. {name} by a whisker ({gap})."
- crossed vs swam: "{name} made it across. You got a swim out of it."
- in-step: "In step! Same stones, same pace. The otters are holding paws."
- both-swam: "Two swimmers, no stones. The stream takes this one."

**6.4 Idea pairs for "Need an idea?"** — 40 pairs, about 28 four-letter and 12 five-letter, everyday words
with a small story between them, each verified crossable with par 2 to 7 by a unit test against the real
dictionary. The words must be known (`dict.has`), not common: HUGS and TIDES are not. The pairs below were checked against the installed word list while writing this spec:

| Near → far | Par | Near → far | Par |
|------------|-----|------------|-----|
| SEED → TREE | 4 | DAWN → DUSK | 4 |
| WAVE → SAND | 3 | NEST → HOME | 4 |
| SALT → LIME | 4 | BOOK → READ | 4 |
| KISS → HUGS | 3 | RAFT → COVE | 5 |
| LOST → FIND | 4 | FLOUR → BREAD | 6 |
| HIKE → CAMP | 4 | SLEEP → DREAM | 6 |
| WAKE → DOZE | 4 | SHARK → WHALE | 3 |
| SOUP → BOWL | 3 | TIDES → WAVES | 3 |

Avoid the famous textbook pairs; write our own. Nothing that assumes marriage, kids, religion or drinking.

**6.5 How-to steps** (5, for `HowToSheet`):

1. "Change one letter to make a new word. That's a stone."
2. "Keep laying stones until you reach the word on the far bank."
3. "Every stone is a step. So is stepping back. Fewer steps is better; par is the fewest possible."
4. "Stuck? Turn on the otter's ears: up means warmer, flat means colder."
5. "Cross together in a Relay, race in secret in Versus, or practise alone."

**6.6 Fixed strings** — about 45 (toasts, banners, buttons, notification and feed texts). Toasts:

- one letter (only reachable by hardware edge cases): "Change exactly one letter."
- repeat: "Already a stone. Step back instead."
- unknown: the play kit's default with `VouchPrompt`.
- no slot: "Tap the letter you want to change."
- cap warning: "{n} steps before the tide comes in."
- cap reached: "The tide's in. Everyone swims the rest."

**6.7 Fallback crossings** — `FALLBACKS: Record<4 | 5, { start: Word; target: Word; route: Word[] }[]>`,
12 four-letter and 6 five-letter entries, used only when generation fails. Every word must be on the common
list, every link a one-letter change (unit-tested); par is computed at use with `checkLadder`. The entries
(route excludes the start):

- wave → save, sane, sand
- wool → cool, coal, coat
- cake → care, cart, tart
- wind → wild, will, wall, call, calm
- corn → cork, fork, form, farm
- game → tame, time, dime, dice
- hike → like, lime, limp, lamp, camp
- milk → mink, mine, mane, cane, cake
- book → boot, boat, beat, bead, read
- lake → lane, land, band, bond, pond
- sand → land, lane, line, dine, dune
- pack → pick, pink, pint, tint, tent
- shark → share, shale, whale
- share → stare, store, stone
- crane → crank, prank, plank, plane
- store → stare, state, slate, plate
- plate → place, peace, peach, beach
- blank → blink, brink, brine, bride, pride, prime

This is the full set: 12 and 6. All were run against the built dictionary: every word `isCommon`, every link
legal. If the common list changes and a test fails, replace the entry rather than the list.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and stats

The module names events, never amounts; caps are the platform's. Nothing ever costs Shells.

| Event | Who reports | Call |
|-------|-------------|------|
| Relay finished (crossed, capped or resigned) | **Match kit**, once per match | built in: finish Shells and XP for both, stats, the single co-op feed post on a crossing |
| Relay crossed at par (`result.reason === 'par'`) | either phone, at the finish card | `wordMoment(M, { type: 'together', ref: 'relay-par.' + matchId, reason: 'relay-par' })` |
| Versus revealed | each phone once (`flags.reported`) | `wordMoment(M, { type: 'finished', ref: roundId, mode: 'versus', outcome })` with `win` / `loss` / `draw` (`in-step`) / `miss` (`both-swam`, both phones) |
| Versus round put away | the finisher's phone | `wordMoment(M, { type: 'finished', ref: roundId, mode: 'solo', outcome: crossed ? 'win' : 'miss' })` |
| Solo crossing finished | once per crossing (`reported`) | `wordMoment(M, { type: 'finished', ref: 'solo.<len>.<tier>.<n>', mode: 'solo', outcome: crossed ? 'win' : 'miss' })` |
| Meet done | each phone once (`flags.reported`) | `wordMoment(M, { type: 'finished', ref: meetId, mode: 'coop', outcome: met ? 'clear' : 'miss' })` |
| Written crossing finished | recipient's phone | `wordMoment(M, { type: 'finished', ref: 'mail.' + mailId, mode: 'solo', outcome: crossed ? 'win' : 'miss' })` |
| Deep find laid as a stone | `useWordEntry` | automatic |

`M` is `'word-stepping-stones'`. `ref` is required and is what makes a moment pay once, so it must be the same
on both phones. The kit already pays the together Pearl for a Versus `draw` and for a co-op `clear`: never
add a separate `together` call for an in-step round or a Meet, it would pay twice.

Do not call `wordMoment({ type: 'finished' })` for relays: the Match kit already records and pays them.
Losing a Versus round pays the same finish reward as winning apart from the platform's win bonus.

**Tally** (`word-stepping-stones.tally/all`): `db.inc(…, 'crossings', 1)` by the phone that ends a crossing
that was **crossed** (the phone that plays the final relay move, each walker's own Versus or Solo or mail
crossing, the phone that confirms a met Meet); `db.inc(…, 'atPar', 1)` likewise when `over ≤ 0`. Shown on
the lobby card. Per-length Solo totals come from the practice document.

### 7.2 Notifications (inbox now, push later)

| Trigger | To | `notify.partner` fields | Cleared |
|---------|----|-------------------------|---------|
| Relay turn | player to move | Match kit (its own wording and key) | Match kit |
| Versus round created | partner | `kind: 'turn'`, title "A Versus crossing is waiting", body "{n} letters, par {p}. Cross whenever.", link `/v/<id>`, key `word-stepping-stones:v:<id>` | when they finish or the round is put away |
| Versus second result in | first finisher | **kit**, through `useSealedRound(…, { notify: { title: 'The reveal is ready', body: 'Both routes are in.', link } })`, link `/v/<id>` | kit, by `markSeen()` |
| Meet created | partner | `kind: 'turn'`, title "{me} is waiting on the other bank", body "Meet in the middle: {n} letters, par {p}.", link `/x/<id>`, key `word-stepping-stones:x:<id>` | when they lay their first stone or the meet ends |
| Meet confirmed while the other is away | the walker who did not confirm | `kind: 'info'`, title "You met in the middle!", link `/x/<id>`, key `word-stepping-stones:met:<id>` | on opening |
| Written crossing sent | recipient | **kit**, through the `notify` option of `send`: title "{me} wrote you a crossing", body "{n} letters, par {p}.", link `/mail/<id>` | kit |
| Written crossing finished, **with a note** | author | **kit**, its own wording ("{me} finished your puzzle"); send nothing of ours | kit |
| Written crossing finished, **no note** (the kit stays silent) | author | `kind: 'info'`, title "{me} crossed your ladder in {s} (par {p})" or "{me} swam for it", link `/mail/<id>`, key `word-stepping-stones:done:<id>` | on opening |
| Stone tossed | receiver | **kit**, through `send(…, { notify })`: title "{me} tossed you a stone", link to the crossing | kit, by `open(giftId)` |
| "Ask for a stone" | partner | `kind: 'nudge'`, title "{me} could use a stone", body "Toss one from the far bank?", link to the waiting view, key `word-stepping-stones:ask:<key>:<recipientId>` | when a stone is tossed |
| "Give a nudge" (not Relay) | partner | `kind: 'nudge'`, title "{me} is on the bank", body "No rush. It's in Stepping Stones when you are.", link, key `word-stepping-stones:nudge:<thingId>:<recipientId>` | when they open the link |

`notify.clear(key)` clears that key in **both** inboxes, so a key that either partner may send ends with the
recipient's member id.

Never sent: reminders to play, step counts or grades before a reveal, anything about Solo practice.

### 7.3 Activity-feed moments

Through `wordMoment(M, { type: 'milestone', key, feedText, link })`, each once per key. Texts are predicates of
at most 90 characters without a final full stop. The kit posts a Versus tie by itself ("finished dead level in
Stepping Stones"), so there is no row for it here.

| Key | When | `feedText` (a predicate) |
|-----|------|--------------------------|
| `meet-par:<meetId>` | Meet at par | "met {partner} in the middle of {START} → {TARGET}, right on par" |
| `mail:<mailId>` | written crossing crossed | "crossed the ladder {author} wrote: {START} → {TARGET}" |
| `under-par:<thingId>` | any crossing finished under par | "found a shortcut the otter didn't know, {START} → {TARGET} in {n}" |
| `crossings:<k>` | tally passes k ∈ {10, 25, 50, 100, 250} | "have laid stones across {k} streams together" |

Relay crossings use the Match kit's single co-op post; this module adds none for them. Routine Versus wins
and Solo crossings are never posted. Feed texts for Versus never appear before the reveal.

### 7.4 Stats tracked

Platform stats through the Match kit (relay plays and co-op wins) and `wordMoment` (plays, wins, losses,
draws, head-to-head for Versus). Module-local: the tally (crossings, at par), Versus record from revealed
rounds, Solo totals per length and distance (played, crossed, at par, average over par).

---

## 8. Juice and delight

- **Laying a stone:** the candidate tile row drops into the chain with a squash (`sfx 'place'`, then a quiet
  `'splash'`, `haptics.light()`); two ripple rings spread on the water band. The changed letter flips
  (`'flip'`).
- **Stepping back:** the last stone sinks with three bubbles (`sfx 'slide'`).
- **Ears:** the otter head's ears rotate up (warmer, rising two-note `sfx.tone` 660 → 880 Hz, 0.08 s each),
  flat (colder, 440 → 330 Hz), or level (single soft 520 Hz). `lost`: the otter tilts its head.
- **Rejected word:** row wobble, `haptics.error()`, through `wordFx.reject`.
- **Crossing:** each stone in the chain lights in order (80 ms apart) as the otter hops across it; at the
  far bank `sfx 'win'`, `haptics.success()`, `celebrate('stars')`. At par: `celebrate('pearls')` and both
  otters shake off without a drop of water. Relay and Meet show both otters hopping; Versus and Solo one.
- **Meet:** when the tips meet, the two trails slide together and the otters link paws across the gap
  (`celebrate('hearts')`); the paw link is drawn as a small clasp between the two middle stones.
- **Swam / cap:** the water band rises over the stones, the otters paddle across with only their heads
  showing and climb out grinning (`sfx 'splash'`). No fail sound.
- **Versus reveal:** `SealedRevealCard` curtain; then the two routes are laid stone by stone in parallel so
  you can see where they parted; identical stones pulse together.
- **Gifted stone:** a pebble arcs in from the partner's side of the screen and lands in the chain.
- **Toss it back (Relay):** the turn banner flips over with a small pebble toss.
- **Written crossing note:** the last stone tips up and the note slides out from under it.
- All sound and haptics go through `@/core/fx` and `wordFx`; all art is SVG drawn in code (pebble outlines,
  water band, otter head with two ear paths).

---

## 9. Accessibility and settings

- Every control is a real button with a label. Entry tiles announce "Letter 2 of 4, A, selected" and
  "changed to O". The chain is an ordered list; each stone reads "Stone 3, SANE, laid by Robin, changed
  letter 3".
- The changed letter is bold **and** underlined; the far-bank match is an underline; owners are shown by
  `OwnerBadge` (colour, initial and pattern). Colour is never the only signal.
- Ears readings are text plus ear shape, announced through `aria-live="polite"`. Grades are named.
- Reduced motion (`useReducedMotion()`): no hopping sequence, no ripples, no sliding trails; stones and
  cards fade in; the reveal shows both routes at once.
- Text at 200%: chain rows shrink before they wrap; the far-bank strip and keyboard stay pinned; the
  finish-card columns stack vertically below 340 px of content width.
- No drag gestures anywhere. Everything is taps; hardware keys work (arrows, letters, Enter, Backspace).
- No time pressure except the optional Versus clock, which can be switched off per round and defaults off
  for members with calm mode on; the stopwatch is small and never flashes.
- Settings (3.10): keyboard layout and calm mode (`WordPrefsSection`), ears on by default, far-bank
  underline. Sound, haptics and motion follow the device preferences in `@/core/prefs`.
- Both themes through semantic tokens only; water uses `primary-soft`, sand `surface-2`, stones `surface`.

---

## 10. Acceptance checklist

Core:

1. **Lobby:** with a fresh Raft the lobby shows the mode cards (built modes only) and practice chips; with
   no partner, two-player cards show `PartnerGate` and Solo works.
2. **Solo:** starting "Short hop · 4 letters" shows a crossing with par; laying the stored route's words
   reaches the far bank and the finish card shows grade "Dry paws", "n steps · par n", and both columns.
   Reloading mid-crossing restores the exact path. Works with the network off once the dictionary is cached.
3. **Entry:** only one slot can differ from the end word; "Lay stone" is disabled until a letter changes; a
   non-word shows the unknown toast with a vouch prompt; a word already on the path shows "Already a stone."
4. **Step back** removes the last stone and adds one step; it is disabled at the near bank.
5. **Cap:** on a par-3 crossing the 14th step without the target ends it as "Swam for it"; reaching the
   target on the 14th step counts as crossed.
6. **Ears:** with ears on, a step toward the target reads "Warmer", away reads "Colder"; the finish card
   carries the ears badge; with ears never on there is no badge.
7. **Two-phone Relay:** A creates a relay with `pair=wave-sand` and lays SAVE; B receives a turn notice,
   sees SAVE tagged with A's badge, lays SANE; A lays SAND. Both phones show the finish card "3 steps · par
   3", the together reward is requested once, and the match appears in both histories.
8. **Relay turn rules:** the player not on turn has no keyboard and sees the three-action panel; "Toss it
   back" works once per partner and never right after the partner's toss; stepping back lifts the partner's
   stone and counts a step.
9. **Relay offline:** laying a stone offline shows the inline "needs a connection" line and keeps the draft.
10. **Two-phone Versus:** A sets a round; B is notified. Before Start neither sees the banks. A crosses
    first and sees their own grade, the otter's crossing and "Sealed until B crosses" with three actions;
    B's phone never shows A's route. When B finishes, B sees the reveal at once and A gets "The reveal is
    ready"; both see both routes and the same verdict.
11. **Versus outcomes:** unit-tested and visible: fewer steps wins; equal steps within 15 s is "In step"
    (reported as a `draw`: one Pearl for the pair and one kit feed post, no extra call); equal steps further apart goes to the faster
    when the clock counts, and is a tie when it does not; crossed beats swam; both swam is no result.
12. **Finish card** always shows the otter's crossing; when par is shorter than it, the shortcut row
    appears and expands.
13. **Never a dead end:** every waiting view offers at least Solo practice; the lobby has something
    playable with the partner offline for a week.
14. **Limits:** a fourth relay or fourth unrevealed Versus round cannot be started; the card explains why.
15. **Rewards and reports** fire once per crossing per phone (reload the finish card and the reveal: no
    second grant, post or notification).
16. **States:** dictionary loading, dictionary error with Retry, offline chip, unknown id, and not-yet-paired
    are all reachable and friendly; no horizontal scroll at 360 px in either theme; five-letter chains fit.
17. `node scripts/check.mjs word-stepping-stones` is clean and `node scripts/play.mjs word-stepping-stones`
    passes items 7 and 10 with screenshots looked at.

Second wave (each only if that part is built):

18. **Made for You:** the check line shows par for a crossable pair and blocks an uncrossable one; the
    recipient crosses it; the note appears on the finish card once the author's phone has been online; the
    author is told the result and can see the route.
19. **Two-phone Meet:** A walks from the near bank and B from the far bank at the same time; both see both
    trails live; when the tips are one letter apart both phones show the paw link and the same total
    (A's steps + B's steps + 1); a stone written offline after the meet was confirmed is ignored.
20. **Gifted stone:** after finishing a Versus round, A tosses a stone; B sees "Use Robin's stone", using it
    lays a word one step nearer the far bank, counts a step and adds the badge; a third toss is refused.

---

## 11. Build notes

**Size:** M at the top of the band. Core: about 1,450 lines of source plus about 260 of tests and e2e. The
second wave adds about 550.

### 11.1 Suggested files (`src/features/word-stepping-stones/`)

| File | Lines | Contents | Tier |
|------|-------|----------|------|
| `feature.ts` | 15 | `defineFeature({ id: 'word-stepping-stones', title: 'Stepping Stones', tagline: 'One letter at a time, all the way across', icon: '🪨', load, widget, keywords: ['word', 'ladder', 'relay', 'co-op'], needsPartner: false })` | core |
| `rules.ts` | 180 | Types of section 5, constants, `newRun`, `stepRun`, `capFor`, `gradeOf`, `earsRead`, `nextStone`, `shortestPath`, `versusOutcome`, `relayMove`, `relayResult`, `memberLetter`, `formatMs` | core |
| `rules.test.ts` | 150 | see 11.2 | core |
| `generate.ts` | 60 | `makeCrossing`, `crossingFromPair`, route normalising, fallback use | core |
| `generate.test.ts` | 40 | acceptance rules with a stub puzzle kit; fallback path; fallback data hygiene | core |
| `data/fallbacks.ts` | 30 | 6.7 | core |
| `game.ts` | 25 | `defineGame` of 5.3 | core |
| `store.ts` | 180 | Hooks: `useRelays` (wraps `useMatches`), `createRelay`, `useRounds`, `createRound`, `useVersusRun`, `VersusSettler`, `usePractice`, `useFlags`, `useTally`, `useDistances(target)`, nudge helper, report-once helpers | core |
| `copy.ts` | 90 | Decks of section 6, `pickLine` | core |
| `App.tsx` | 45 | Routes via `useNav().match`, `WordToastHost`, settlers | core |
| `Lobby.tsx` | 140 | 3.1 | core |
| `NewCrossing.tsx` | 70 | 3.2 | core |
| `Board.tsx` | 180 | 3.3: chain, entry row, banks, ears line, action row, keyboard; props `{ x, path, steps, mode, canAct, owners?, onLay, onBack, extras }` | core |
| `Relay.tsx` | 70 | 3.4 | core |
| `Versus.tsx` | 120 | 3.5 | core |
| `Solo.tsx` | 60 | 3.6 | core |
| `Finish.tsx` | 80 | 3.7 | core |
| `parts.tsx` | 90 | `StoneChain`, `BankStrip`, `EarsOtter` (SVG), `WaterBand`, `GradeBadge`, `ParChip` | core |
| `Widget.tsx` | 30 | 3.11 | core |
| `e2e.play.mjs` | 70 | acceptance items 7 and 10 | core |
| `README.md` | — | what is built, deviations, the later list | core |
| `meet.ts` + `meet.test.ts` | 70 + 60 | `foldTrail`, `meetState`, done builder | wave 2 |
| `Meet.tsx` | 150 | 3.8 | wave 2 |
| `Write.tsx`, `Mail.tsx` | 130 + 90 | 3.9 | wave 2 |
| `gifts.ts` | 50 | 4.11 helpers around `useHintGifts` | wave 2 |

`Board` knows nothing about storage: each mode screen owns its data and passes callbacks, which is what
lets five modes share one board.

### 11.2 Pure-logic units that need tests

- `stepRun`: lay appends and counts; back pops and counts; repeat and start word refused; target ends
  `across`; cap ends `cap`; target on the cap step is `across`; nothing changes after an end; `ears` and
  `gifts` flags accumulate.
- `capFor` (3 → 14, 5 → 18, 7 → 22, 12 → 28) and `gradeOf` at every boundary, including negative `over`.
- `earsRead`: all five rows of 4.4 with a hand-made distance map.
- `nextStone` and `shortestPath` with a stub dictionary: prefers common, then alphabetical; respects
  `exclude`; returns `null` off the map; the path length equals `D.get(from)`.
- `versusOutcome`: every branch of 4.7, symmetric for swapped arguments, the 15,000 ms boundary both sides.
- `relayMove`: each `IllegalMove` reason; turn alternation; toss limit and no toss after a toss; stepping
  back the partner's stone; `ears` latch; `relayResult` for par, over par and cap.
- `memberLetter`: order by `joinedAt`, tie by id, single member is `a`.
- `makeCrossing`: accepts and rejects per 4.2 with a stubbed `generateLadder`; steps the distance down;
  falls back; survives a throwing generator; route normalising.
- Fallback and idea data: every link is a one-letter change; against the real dictionary every word is
  known and (fallbacks) common; idea pairs are crossable with par 2 to 7.
- Wave 2: `foldTrail`, `meetState` (adjacent tips, equal tips, one side empty, both spent), mail check-line
  state function.

### 11.3 Facts about the kits (checked in code)

| Kit | Fact |
|-----|------|
| Match | `useMatches(game).create({ vs, config, first })`; `play()` resolves a boolean and never rejects; `rewards: { coopWinPearls: 0 }` is honoured; resigning before `minMoves` abandons the match without a result |
| Ladders | `generateLadder` may throw (wrapped in try / catch, 4.2). `commonPath` runs from the start to the target, **both included**; 4.2 step 5 drops the start |
| Ladders | `ladderWarmth(dict, distances, from, to)` gives the same four readings, but answers `lost` when stepping back onto the map; 4.4 calls that `warmer`, so keep `earsRead` |
| Sealed round | `submit` returns `{ completedPair }` and sends the reveal notice itself. Submit once, guarded on `round.mine` |
| Moments | `finished` with `draw` or a co-op `clear` pays the Pearl; repeats of one `ref` answer `skipped: 'duplicate'`. `together` before pairing answers `skipped: 'no-partner'` |
| Mail | `finish` on finished mail throws `DuoError('forbidden')`; `recall` works only while the mail is unopened and needs the server |
| Hint gifts | `send` notifies by itself; at most 5 per sender and puzzle (we stop at `GIFTS_MAX`) |
| `SealedWaiting` | `actions: { label, hint?, icon?, href?, onPress? }[]` |

### 11.4 Risks

- **Thin common graph at five letters.** Long five-letter crossings may rarely generate; the step-down and
  fallbacks keep the feature working, and the crossing shows its real par whatever tier was asked for. In a
  check with the built kit, 200 of 200 tries succeeded at every distance from 3 to 7 for both lengths.
- **Distance map cost.** One breadth-first pass per crossing measured about 11 ms on a server; expect 50 to
  150 ms on a phone. Compute it in an effect after first paint, memoise by target, and never in render.
  Meet recomputes when the partner's tip changes; debounce by 200 ms.
- **Step-back cost differs from Tide Table's bite.** Deliberate (4.3); the how-to states it.
- **Stored route is readable in the cache.** Honour system by design; do not move it into a private
  document (the partner's phone must render it after the crossing without waiting on mine).
- **Versus privacy depends on private run documents.** Never write in-progress Versus steps to a shared
  collection, and never post step counts before the reveal.
- **Build order:** `rules.ts`, `generate.ts` and their tests, then Solo, Versus, Relay, then the second wave.
- **Layout at 360 px:** board with a 5-letter `lg` entry row, pinned far bank and keyboard is tight on short
  screens; let the chain area shrink to two visible stones before anything else moves.

### 11.5 v1 versus later

**v1 core:** lobby with tally, history and vouch inbox; new-crossing form; shared board with one-letter
entry, step back, cap, par display, far-bank underline; otter's ears with badge; Relay through the Match kit
with toss-back, limit of three, finish card and par reward; Versus with private runs, sealed results,
optional clock, reveal, verdicts, tie reward, put-away, nudge; Solo at three distances and two lengths,
offline; finish card with the otter's crossing and shortcut; how-to, settings, widget; rewards,
notifications, feed moments and stats of section 7.

**v1 second wave (in this order):** Made for You (write, check, send, cross, note, author view); Meet in
the Middle; gifted stones with asking.

**Later:**

1. **Add-or-drop variant:** steps may also add or remove one letter (needs deletion-keyed neighbours from
   `word-puzzle-kit`; lengths 3 to 6; its own par).
2. **Six-letter crossings** (needs a connectivity check of the six-letter common graph first).
3. **The weekly long ladder:** one shared 9-to-11-step relay per Raft week with a place on the lobby card
   and a larger together moment.
4. **Live Meet polish:** partner cursor and "typing" shimmer over a realtime channel.
5. **Crossing of the day** inside the lobby, keyed on `raftDayKey()` (kept out of v1 so it does not compete
   with Tide Table's ladder bite).
6. **A hint in Solo** ("the otter's stone"), once per crossing, with the badge.
7. **Themed written crossings:** a title line and an emoji for the mail row; saving favourites to the
   Pocket (needs a shared contract with `word-pocket`).
8. **Relay with three stones each** (lay up to three per turn) for faster async play.

---

## 12. Changes after the first draft

- 7.1: every `wordMoment` call now has its required `ref`; the extra `together` calls for an in-step Versus
  round and a Meet at par are gone (the kit pays those). 7.3: the `in-step` milestone is gone (the kit posts it).
- 7.2, 4.11, 5.2: the reveal, mail and gifted-stone notices are sent by the kits with our wording; two-way keys
  end with the recipient's id.
- 5.2: every write to `runs` and `practice` passes `{ private: true }`.
- 3.4: `play` resolves `false` instead of throwing; an early "Swim for it" abandons the match with no result.
- 6.7: new fallback list. Seven of the ten old examples used words that are not on the common list.
- 11.3: assumptions replaced by checked facts; Plan B for Relay removed.
