# Doodle Drift — `party-doodle`

Kind: feature · Size: L · Priority: 1 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`,
`party-canvas-kit`, platform (`@/core/*`, including the Match kit)
Route: `/f/party-doodle` · Folder: `src/features/party-doodle/` · Domain overview: `docs/specs/party/_overview.md`

This is the **reference consumer of `party-canvas-kit`** and the **reference for live pace** in the party
domain (two-player models T and L). Where this file and a kit's own spec disagree on a call name, the kit
wins; the rules, shapes and numbers here still hold. Section 11.4 lists every kit assumption with its
fallback, so nothing here blocks on a question.

Vocabulary used below: a **round** is one doodle from "pick a word" to "word shown". The **drawer** made it,
the **guesser** solves it. The shared count of consecutive solved rounds is called the **run** in every
user-facing string (the play kit's copy check rejects the word "streak" in feed and notification text, and
the domain bans it as a calendar notion; code may still say `run`/`bestRun`).

---

## 1. Summary and fantasy

One otter scratches a picture in the wet sand with a stick; the other squints at it and says "…is that a
horse?" **Doodle Drift** is draw-and-guess for a team of two. The drawer picks one of three secret words and
draws it; the guesser watches the ink appear, live or as a stroke-by-stroke replay, and has three guesses.
Every solved doodle adds to one shared run and one shared points total. There is no versus anywhere.

It is fun for two because bad drawings are the point: the wobbly giraffe is funnier than a good one, and a
doodle left for your partner is a thirty-second gift they open on the bus. Everything you draw is kept in a
gallery, and the ones either of you hearts go on the Sandbar shelf.

---

## 2. Modes and two-player model

| Mode (`config.pace`, entry `mode`) | Model | What it is | Length |
|---|---|---|---|
| `async` (entry mode `classic`) | **T**: turn match on the platform Match kit, one match per round | Draw now; the partner watches a time-faithful replay whenever they open it, guesses, and is invited to draw one back | one round, about a minute each side |
| `live` (entry mode `live`) | **L**: the same round document, plus live ink over a realtime channel and a small shared set document | Both present. The guesser watches the ink arrive and guesses while it happens. Rounds alternate drawer | a **live set** of 2, 4 or 6 rounds (default 4, "two doodles each") |

Always co-op. A round has exactly one mover in Match kit terms: the **guesser** (seat 0). The drawer's whole
contribution (word, drawing or clue) is fixed when the match is created, so the match is created by the
drawer at "Send" (async) or at "Start drawing" (live), and it is the guesser's turn from its first instant.

**Roles swap by invitation, not by lock.** After guessing, the main button is "Draw one back". Nothing stops
either partner drawing whenever they like, up to the floating limit. Inside a live set the drawer strictly
alternates.

**Floating limit.** Each partner may have at most `MAX_FLOATING` = 5 rounds they drew that the partner has
not finished guessing. At five, "Draw a doodle" is replaced by the away actions.

**When the partner is away** (offline, busy, or a different schedule) the lobby always offers:

1. **Bank doodles**: draw and send up to five. Each lands in the partner's stack as its own gift.
2. **Write bottles**: custom words that drift into the partner's (or your own) future three-word offers.
3. **Guess what is waiting**: any doodles the partner left earlier are playable in full; the replay and the
   guessing need nothing from the partner's phone.
4. **Gallery**: re-watch old doodles, heart them, send them to the shelf.

No screen says the partner "has not guessed". Floating doodles are described as "floating"; the copy talks
about what is ready for *you*.

**Not paired yet** (`usePartner() === null`): the easel works (pick a word, draw, the draft is kept), bottles
can be written, the gallery opens empty. "Send" and "Play live" are wrapped in `PartnerGate`.

**What each partner sees, async (the main path):**

| Moment | Partner A (drawer) | Partner B (guesser) |
|---|---|---|
| A taps "Draw a doodle" | Three words (easy 1, medium 2, hard 3). Picks one, draws on the pad with a 75 s soft timer, taps "Send" | nothing yet (the offer, the pick and the unfinished drawing are a **private** draft) |
| A sends | "Sent. It's floating." A's own doodle with its word; away actions | One turn notice from the Match kit; lobby and Sandbar show "1 doodle waiting for you" |
| B opens it (A may be offline) | unchanged | Letter blanks, "Worth 2", the replay plays at drawing speed; B types up to three guesses; may take a hint (value −1) or tap "I'm stumped" |
| B solves or runs out | Lobby shows "1 of yours came back"; opening it shows the same result card | Word flips in, run and points update, optional stamp and heart; main button "Draw one back" |
| A opens later | The same result card with B's guesses and stamp; A's reward is granted then | — |

**What each partner sees, live set:**

| Moment | Drawer of this round | Guesser of this round |
|---|---|---|
| Set opens, both joined | Three words; "Start drawing" | "Picking a word…" with the partner's otter thinking |
| Start | 3-2-1 on the server clock, then the pad; guesses pop up above the pad as they are made | 3-2-1, then `LiveCanvas`: ink arrives within about 50 ms plus network; blanks and a guess field from the first stroke |
| Round ends (solved, three misses, or stumped), or drawer taps "Pen down" | Pad locks; the drawing is saved as documents | Live canvas is replaced by the saved drawing (re-watchable) |
| Result | Result card on both phones at once; either taps "Next" | same |
| After the last round | Set summary: solved x of n, points, run, best | same |

If a phone drops during a live round, nothing is lost: the round is an ordinary match document. The drawer
finishes and taps "Pen down"; the round then sits in the guesser's stack as a normal replay round.

---

## 3. Screens and flows

All screens use `Screen` from the UI kit; `App.tsx` wraps everything once in play-kit's `PartyProviders`.
Round and set screens render inside stage-kit's `SessionShell`. Every route is restorable from its URL.

| Route (inside the feature) | Screen |
|---|---|
| `/` | Lobby |
| `/draw` | Easel: one route, view derived from my draft (`choose`, `pad`, `clue`, `packed`) |
| `/m/:id` | Round: view derived from the match (`guess`, `floating`, `result`); the Sandbar and turn notices link here |
| `/set/:id` | Live set: view derived from the set and its rounds (`gather`, `choose`, `picking`, `play`, `between`, `summary`) |
| `/gallery` | Gallery grid |
| `/d/:month/:id` | One gallery doodle (keepsake links land here) |
| `/bottles` | Bottle writer and my bottles |
| `/go/:blob` | Entry handler for quick starts and Moonpath launches (section 4.12); renders nothing but a skeleton |
| `/s/:id` | Alias for Sandbar links: redirects to `/set/:id` if a set has that id, else `/m/:id` |

Settings open as a `Sheet` from the lobby's header menu (section 9).

### 3.1 Lobby (`/`)

Purpose: the sixty-second door. Top to bottom:

1. **Host line**: `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Run strip**: a `Card` with "Run of {run}" in the display font, "Longest {best} · {points} points", and
   a row of up to ten small marks for the most recent results (filled shell = solved, open ring = not
   solved; shape differs, not only colour). Before the first round: "Your first doodle starts the run."
3. **For you** (only when rounds are waiting for my guess): one large card, "{n} doodle(s) waiting for you",
   with a `SealedBubble state="theirs" count={n}`. Tap opens the **oldest** waiting round. Never shows a
   thumbnail or a word.
4. **Came back** (only when rounds I drew are finished and I have not seen the result): "{n} of yours came
   back". Tap opens the oldest.
5. **Live row** (only when a live set is open): "Live doodles are on. Join in." → `/set/:id`.
6. **Main action**: `Button` primary, block. "Draw a doodle"; or "Keep drawing" when a draft exists; under it
   "{k} of 5 floating". At five floating it is replaced by `WaitingPanel` headline "Five doodles are
   floating. That's a full tide." with actions "Write a bottle", "Open the gallery".
7. **Play live**: secondary button, shown only while the partner's presence is online and `at` this module
   or `party-sandbar`. Opens a sheet: `SegmentedControl` "2 · 4 · 6 doodles" (default 4), "Start". Wrapped in
   `PartnerGate` when unpaired.
8. **My floating doodles**: a horizontal row of `DrawingThumb` (size 72) with the word under each; tap opens
   `/m/:id`.
9. **Links**: `ListRow`s "Gallery" ({total} doodles), "Bottles" ("{mine} of yours drifting" and, if
   `partnerWaiting > 0`, "some from {partner}"; never a text), "Settings".

States: cached data renders instantly (no spinner for sync). Offline: a slim note "Offline. You can draw;
sending and guessing wait for a connection." A packed draft (section 4.5) shows "1 doodle packed and ready.
It sends itself when you're back." Error loading the word deck: the main action still opens the easel, which
offers "Use your own word" (section 3.2).

### 3.2 Easel (`/draw`)

**View `choose`** (draft has an offer, no pick). Purpose: pick the secret word.

- Up to three large word cards in tier order, each with the word, a tier label and its worth: "Easy · 1",
  "Medium · 2", "Hard · 3". A bottle in the medium slot shows the eyebrow "A bottle washed up" (partner's)
  or "Your own bottle drifted back" (mine) and "· 2".
- Under the cards: `Button` ghost "Three new words" (once per offer; disabled after use with the label
  "That's the lot"), and a ghost link "Use your own word" which opens a `TextField` (label "Your word",
  max 30) and counts as medium (2).
- `SegmentedControl` "Draw · Describe" (default from my setting; section 9). If the partner has switched on
  "Send me word clues", a `Chip` reads "{partner} plays best with word clues" and Describe is preselected.
- Tapping a card selects it; the footer button becomes "Draw {word}" (or "Describe {word}"). In a live set it
  reads "Start drawing".
- Empty: the deck returned no words (fences too tight, or the deck failed to load): `EmptyState` icon 🖍️,
  title "The word jar is stuck", body "Use a word of your own for this one.", action opens the own-word field.
- Loading: three `Skeleton` cards while `deck.status === 'loading'`.

**View `pad`** (picked, mode ink). Purpose: draw.

- Header chip with the word (`data-testid="picked-word"`) and its worth. A small "No letters or numbers;
  that's what the blanks are for." line under it, shown until the first stroke.
- `DrawPad` square (`aspect={1}`), `toolbar="full"` (`"minimal"` when the viewport is under 700 px tall),
  `constraints={{ maxMs }}` from my timer setting (omitted when the timer is off). The kit's limits strip
  shows the time bar; the clock starts with the first line.
- Footer: "Send" (primary, disabled while `isBlank(drawing)`), and a menu with "Back to words" (only before
  the first stroke), "Put this one down" (discard the draft after `confirmDialog`).
- When the timer ends the pad locks (kit behaviour) and the footer shows "Time. Send it as it is." The
  drawing is never discarded by the timer.
- The drawing autosaves to device storage on every `onChange` (section 4.5); a reload returns to this view
  with the same drawing and the same clock.

**View `clue`** (picked, mode clue). Three `TextField`s "First word", "Second word", "Third word" (at least
one required), live validation under each (section 4.9), footer "Send clue".

**View `packed`** (send attempted offline): the doodle thumbnail, "Packed and ready. It sends itself when
you're back online.", buttons "Try now" and "Back to the Sandbar".

After a successful send: `toast("Sent. It's floating.")` and `nav.go('/m/' + id, { replace: true })`.

### 3.3 Round (`/m/:id`)

`SessionShell title="Doodle Drift"`, `partnerState` from section 5.5.

**View `guess`** (I am the guesser, round active).

- Top: the drawing. Async: `DrawingReplay` with `autoPlay`, `speed` from my setting, `scrub={false}`,
  `skippable`, and the `alt` from section 9. It starts after I tap a one-time "Watch the doodle" button
  (so the replay never plays to a pocket), then offers the kit's "Watch again" as often as I like. Live:
  `LiveCanvas` until the saved drawing is ready, then the saved drawing. Clue rounds: three word cards that
  flip in 0.8 s apart instead of a drawing.
- **Blanks row**: one box per letter, gaps between words, apostrophes and hyphens shown as themselves,
  hinted letters filled in. Beside it "Worth {value}".
- **Guess dots**: three dots; a used guess becomes a small bubble with its text and "warm" or "not that".
- Footer (lifts with the keyboard via `useKeyboardInset`): `TextField` label "Your guess" (max 40,
  `autoCapitalize="off"`, Enter submits) and "Guess"; under it chips "Hint (−1)" (hidden when no hints are
  left) and "I'm stumped" (asks `confirmDialog`: "Show the word? The run starts fresh.").
- Guessing may start during the replay. In a live round the field unlocks at the first stroke.
- Loading: `useStoredDrawingState` is `loading` or `arriving` → paper `Skeleton` with "The ink is still
  arriving." Guessing is disabled until it is `ready`.
- Lost ink: status `missing` while online and the round is older than `MISSING_INK_GRACE` (24 h) →
  `EmptyState` "This doodle got lost at sea." with "Let it go" (a `drop` move: no effect on the run).
- Offline: the replay still plays from cache; the footer is replaced by "Guessing needs a connection. The
  doodle will keep."
- Move errors: `conflict` (my other device moved) → the view re-derives silently; `illegal` → the message
  under the field ("You already tried that one.").

**View `floating`** (I am the drawer, round active): my drawing (`DrawingThumb` 280, tap to replay), the
word, "Floating. It lands in their stack." Any guesses already made appear as bubbles as they sync.
Actions: "Draw another" (or the full-tide panel), "Write a bottle", "Open the gallery"; menu "Take it back"
(only while no guess, hint or pass has been made; `confirmDialog`).

**View `result`** (round finished and settled, both roles): the **doodle card** (section 3.6) with first-view
celebration. Footer for the guesser: "Next doodle" when more are waiting, else "Draw one back"; secondary
"Back to the lobby". For the drawer: "Draw another", secondary "Back to the lobby".

**Called off or dropped** (`status === 'abandoned'`, or `outcome === 'dropped'`, either role): `EmptyState`
"This doodle has drifted away." with a lobby button; no word, no result, no celebration.

Missing match (deleted by housekeeping or never existed): look the id up in the gallery (this month and
last); if found redirect to `/d/:month/:id`, else `EmptyState` "This doodle has drifted away." with a lobby
button.

### 3.4 Live set (`/set/:id`)

`SessionShell` with `step = cursor + 1`, `steps = rounds`.

- **`gather`**: both otters; "Waiting room for two." Each phone writes its `joined` mark on mount. When both
  are in, the view advances by itself. After 20 s alone: `WaitingPanel` "No rush. Live works when you're
  both here." with actions "Send a regular doodle instead" (ends the set, opens `/draw`) and "Keep the room
  open".
- **`choose`** (I draw this round): the easel's `choose` view with the button "Start drawing".
- **`picking`** (partner draws this round): `PartnerOtter mood="curious"`, a line from the picking bank
  (section 6.3).
- **`play`**: drawer sees the pad with live ink (`toolbar` as in 3.2), guess bubbles above it, three dots
  and a "Pen down" button (enabled after the first stroke). Guesser sees the round's `guess` view with
  `LiveCanvas`.
- **`between`**: the doodle card for the round just finished; one button "Next" on both phones (either tap
  advances both). On the last round it reads "See how you did".
- **`summary`**: `SummaryCard` title "Live set done", lines "Solved {s} of {n}", "{points} points this set",
  "Run of {run} · longest {best}", a strip of the set's thumbnails; primary "Play another set" (or "Back to
  Moonpath" when launched), secondary "Back to the lobby".
- A menu item "End the set here" (either partner, `confirmDialog`) jumps to the summary with the rounds
  played so far.
- Partner drops mid-round (`here` heartbeat silent for 25 s): the drawer sees a quiet note "Live ink is
  resting. Pen down when you're done and it will keep for them." Nothing blocks.

### 3.5 Gallery (`/gallery`, `/d/:month/:id`)

- Grid, three columns, newest first, grouped by month heading. Each tile: `DrawingThumb` from the entry's
  `thumb` (or a text tile with the three clue words), the word under it, a small heart if hearted by anyone,
  and a solved or not-solved mark.
- `FilterChips` single-select: "All", "Hearted", "By me", "By {partner}".
- Loads the current and previous month; a "Show earlier" button loads one more month per tap and hides when
  two consecutive months are empty.
- Empty: `EmptyState` icon 🖼️, title "Nothing on the wall yet", body "Every doodle you two make lands here.",
  action "Draw a doodle".
- Detail opens the doodle card with `scrub` replay.

### 3.6 Doodle card (shared component for `result`, `between`, gallery detail)

Top to bottom: the word in the display font (first view: letters flip in one by one); the drawing
(`DrawingReplay scrub` once the ink is ready, the `thumb` meanwhile); "{drawer} drew · {date}" and, for
bottles, the signed line "From {author}"; for own words the tag "Their own word"; the verdict line (section
6.3) with "+{points}" and "Run of {runAfter}" when solved; the guesses as bubbles; the stamp if given.
Actions: heart toggle (both roles), `StampTray` (guesser only, until one stamp is given), menu "Remove from
gallery" (either partner, `confirmDialog` "Remove this doodle for both of you?"). Rewards from
`useFinishReceipt(roundId)` are shown with `Currency` on first view.

### 3.7 Bottles (`/bottles`)

`BottleEditor` for the slot `party-doodle.words` (label "A word to draw", limit 30), a hint card "Inside
jokes welcome. Whoever fishes it out has to draw it.", then "My bottles" (`useCustomCards(deckId).mine`):
each row shows the text and "drifting" or "washed up {date}", with edit and remove for undealt ones. A line
for the partner's bottles shows only a count: "Some are drifting your way."

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value | Meaning |
|---|---|---|
| `MAX_FLOATING` | 5 | active rounds per drawer |
| `OFFER_SIZE` / `REROLLS` | 3 / 1 | words per offer; "Three new words" uses per offer |
| `TIER_VALUE` | easy 1, medium 2, hard 3; bottle 2; own word 2 | points before hints |
| `MAX_GUESSES` | 3 | typed guesses per round |
| `GUESS_MAX_LEN` | 40 | code points |
| `maxHints(letters)` | ≤ 3 → 0 · 4–5 → 1 · ≥ 6 → 2 | hints per round |
| `TIMER_MS` | standard 75,000 · relaxed 150,000 · off none | `DrawConstraints.maxMs`, counted from the first touch |
| `LIVE_LEAD_MS` | 3,000 | synced countdown before live ink |
| `SET_SIZES` / default / launch range | 2, 4, 6 / 4 / 2–6, even | rounds in a live set |
| `SET_IDLE_MS` | 30 min | an open set untouched this long counts as done |
| `HERE_MS` / `HERE_TTL_MS` | 10,000 / 25,000 | heartbeat and "present" window |
| `DAILY_PAID` | 4 | solved rounds per member per local day that pay the quick tier |
| `BEST_MIN` | 3 | a run must reach this to count as a "new best" |
| `MILESTONES` | 5, 10, 15, 20, 30, 40, 50, 75, 100, then every 50 | bests that post to the feed |
| `THUMB_CHARS` | 900 | `previewOf` size stored in a gallery entry |
| `OWN_WORD_MAX` | 30 | same as the bottle slot |
| `CLUE_WORDS` / `CLUE_WORD_MAX` | 3 / 16 | describe-instead |
| `STALE_DAYS` | 30 | untouched active round is put away silently |
| `KEEP_MATCH_DAYS` | 7 | settled match documents are deleted after this (the gallery keeps the doodle) |
| `MISSING_INK_GRACE_MS` | 24 h | before "Let it go" is offered |

### 4.2 The word deck and an offer

One deck, id **`party-doodle.words`** (the id the deck kit's bottle registry expects), three `core` packs
`easy`, `medium`, `hard` of 200 cards each, `custom: { maxLen: 30, rate: 3, fromCustom }`,
`spacing: { noRepeatCategory: false, noConsecutiveDive: false }`, `ceremony: false`. `PackShelf` is not
rendered (the three packs are tiers, not toggles).

```ts
type DoodleWord = { text: string; tier: 1 | 2 | 3; alts?: string[] };
// fromCustom(c): { id: c.id, text: cleanWord(c.text), tier: 2, depth: 1, heat: 0, category: 'bottle',
//                  topics: c.tags?.topics }
```

`dealOffer(deck, categories?)`, run by the drawer's phone only, three sequential calls:

```ts
const base = { include: { wildcards: false }, categories };
const e = await deck.deal(1, { ...base, packs: ['easy'],   include: { wildcards: false, custom: false } });
const m = await deck.deal(1, { ...base, packs: ['medium'] });            // the only slot a bottle can take
const h = await deck.deal(1, { ...base, packs: ['hard'],   include: { wildcards: false, custom: false } });
```

- Each returned `Dealt` becomes an `OfferWord` snapshot (section 5.2). `source: 'custom'` marks a bottle; its
  `authorId` is kept. A missing slot (empty deal) is simply absent; an offer may hold 0–3 words.
- The deck kit applies fences, Tonight, the heat cap and never-repeat. `custom.rate` is the average
  number of cards per bottle, counted only over deals that allow bottles, and only the medium deal does. So
  `rate: 3` (the minimum) puts a waiting bottle in roughly one offer in three; the default of 8 would hide it
  for about eight offers.
- **Unpicked words go back**: when the pick is confirmed (first stroke, or clue sent), call
  `deck.skip(cardId)` for the other words of the offer. "Three new words" skips all three and deals again,
  once per offer. Discarding a draft skips every word of its offer. A rejected `skip` (for example on a
  custom card) is ignored.
- The offer is stored in my private draft the moment it is dealt, so reopening the easel never redeals.
- **Own word**: `wordProblems(text)` must be empty: after `cleanWord` (trim, collapse spaces, lower-case)
  2–30 code points, 1–4 words, only letters, spaces, apostrophes and hyphens, at least two letters. Own
  words carry no alternates and are worth 2.
- A bottle I wrote may be dealt to me (deck kit rule). It plays normally; the guesser is then guessing fresh.
  A bottle my partner wrote is the classic case: they wrote it, I draw it, they recognise it.

### 4.3 The secret word

- **While choosing and drawing** the offer, the pick and the unfinished drawing exist only in the drawer's
  **private** draft document and on the drawer's device. The partner's phone receives nothing.
- **From send on**, the guesser's phone has to be able to check guesses while the drawer is offline, and the
  platform has no per-feature server code. So the answer travels inside the match state **veiled**:
  `veil(text, key)` = `'v1.' + base64url(utf8(text) XOR keystream(key))`, where `keystream` is a xorshift32
  generator seeded with FNV-1a of `key`, and `key` is the round id `rid`. `unveil` reverses it. This is the
  platform's honour-system pattern, not encryption: it keeps the word out of plain sight in synced data,
  logs and developer tools. The rule that makes it a secret is in the code: **no component may call
  `unveil` for display while `state.outcome === null`, except `maskOf`** (blanks and hinted letters) on the
  guesser's phone and the drawer's own views.
- **When the round ends** the settling phone writes the word in plain text into the gallery entry
  (section 4.8); from then on it is shown everywhere.
- The word never appears in a notification, a feed line, presence, a lobby row for the guesser or the
  Match kit `summary`.

### 4.4 The round as a Match kit game (`logic/game.ts`)

```ts
export const GUESSER = 0, DRAWER = 1;
export const doodleGame = defineGame<RoundState, RoundMove, RoundConfig>({
  id: 'party-doodle', name: 'Doodle Drift', icon: '🖍️', coop: true,
  historyLimit: 8, staleDays: 30,
  rewards: false, feed: false, stats: false,   // finishPlay is the only payer, poster and counter
  keepFinished: Infinity,                      // this module deletes its own settled matches (4.13)
  setup: ({ config }) => initialState(config),
  turn: (s) => (s.outcome ? null : GUESSER),
  move: reduceRound,
  result: (s) => s.outcome === null ? null
    : s.outcome === 'solved' ? { winner: 'both', reason: 'solved', scores: [s.points, s.points] }
    : { winner: 'nobody', reason: s.outcome },
  summary: (s) => `${MAX_GUESSES - wrongCount(s)} guesses left`,
  moves: legalMoves,                       // seat 0: pass, drop, hint when allowed, one guess (the unveiled answer);
                                           // seat 1: []. Used by testGame only
});
```

- Matches are created with `{ vs: 'partner', first: 'partner', config }`, so the **partner is seat 0 (the
  guesser)** and the creator is seat 1 (the drawer). There is no AI seat.
- All payouts, stats and feed posts come from `finishPlay` (section 7); the three `false` options switch the
  Match kit's own off. `keepFinished: Infinity` means no kit clean-up can delete a finished round before it is
  settled (4.8).
- **Reading and writing.** `store/rounds.ts` reads `useCollection('party-doodle.matches')` and writes through
  `matchActions(doodleGame)` from `@/core/match` (`create`, `play`, `callOff`; each resolves `{ ok: true, … }`
  or `{ ok: false, reason, message }` and never rejects; `docs/api/match.md`). The kit's `useMatch`,
  `useMatches`, `MatchLobby` and `MatchShell` are not needed here.
- The Match kit sends the "your turn" notice (key `turn:<matchId>`) when the match is created, sends nothing
  while the guesser is still guessing, and at the end clears it and tells the drawer the round is over. This
  module sends no turn notices of its own.

`initialState(config)` → `{ v: 1, k: config.rid, a: config.a, alts: config.alts, tier: config.tier,
maxHints: maxHints(letterCount(unveil(config.a, config.rid))), guesses: [], hints: [], outcome: null,
points: 0 }`.

`reduceRound(state, move, seat, { rng, now })` (pure; throws `IllegalMove` with the quoted message). It first
refuses any move when `state.outcome !== null` ("This round is over.") and any move from a seat other than
`GUESSER` ("Only the guesser moves."): the Match kit's `testGame` calls the reducer directly and fails a game
that relies on the kit for this. Then, by move:

| Move | Checks | Effect |
|---|---|---|
| `{ t: 'guess', text }` | `text.trim()` is 1–40 code points ("Type a guess first."); `normalizeGuess(text)` is not empty and differs from every earlier guess's normal form ("You already tried that one."); fewer than 3 guesses so far | Verdict: `'hit'` if `closeEnough(text, answer, alts)`; else `'warm'` if `isWarm` (below); else `'miss'`. Append `{ text: trimmed, verdict, at: now }`. Hit → `outcome = 'solved'`, `points = max(0, tier − hints.length)`. Third non-hit → `outcome = 'missed'`, `points = 0`. |
| `{ t: 'hint' }` | `hints.length < maxHints` ("No hints left.") | First hint reveals the first letter position. Second reveals `rng.pick` of the letter positions not yet revealed. Append the position to `hints`. |
| `{ t: 'pass' }` | none | `outcome = 'passed'`, `points = 0` ("I'm stumped"). |
| `{ t: 'drop' }` | none | `outcome = 'dropped'`, `points = 0`. Used only by the lost-ink and resting-word guards; a dropped round touches nothing (no run, no gallery, no reward). |

A letter position is an index into the answer string whose character matches `/[\p{L}\p{N}]/u`.
`maskOf(answer, hints)` returns one cell per character: `{ ch, kind: 'shown' | 'blank' | 'gap' | 'mark' }`
(hinted letter, hidden letter, space, apostrophe or hyphen).

`closeEnough` and `normalizeGuess` come from `party-play-kit` (accents, articles, spacing, simple plurals,
small typos by length, first letter must match on short words). Alternates are the card's `alts`.

`isWarm(guess, answer, alts)`: with `g = normalizeGuess(guess)` and each candidate `c` from the answer and
alternates, `g'`/`c'` the same without spaces, warm when any holds: (1) `c` has two or more words and shares
a whole word of at least 3 letters with `g`; (2) one of `g'`, `c'` contains the other and the shorter has at
least 4 letters; (3) optimal-string-alignment distance between `g'` and `c'` is at most `allowed(c'.length)
+ 2` and less than half of `c'.length`, where `allowed` is 0 for 1–3, 1 for 4–6, 2 for 7–11, 3 for 12 or
more. A warm guess still uses a guess; it only changes the bubble's label.

Scoring summary:

| Result | Points | Run |
|---|---|---|
| Solved with h hints on a word worth t | `max(0, t − h)` | +1 (also when the points are 0) |
| Three guesses, none a hit (`missed`) | 0 | back to 0 |
| "I'm stumped" (`passed`) | 0 | back to 0 |
| Dropped, taken back, or stale | — | unchanged |

The longest run is a keep-max. A reset is announced with a shrug line and nothing else: no lost points, no
lost rewards, no mark against anyone.

### 4.5 Drawing, drafts and sending

- One draft per member per slot: slot `easel` (async) and slot `live` (inside a set). The synced, private
  draft document holds the offer and the pick; the drawing itself is autosaved to device storage with
  `idb-keyval` under `party-doodle.draft.<rid>` as `encodeDrawing(drawing)` on every `onChange` (a restored
  non-blank value resumes the kit's clock, so reloading neither resets nor burns the timer). Opening the
  easel on a second device shows the same word with a blank pad.
- `rid = newId()` is created when the pick is confirmed. It is the veil key, the drawing id and the live ink
  channel suffix.
- The word locks at the first stroke (or first clue character): "Back to words" disappears.
- **Send (async)**, in order:
  1. Count my active rounds as drawer; at `MAX_FLOATING` stop with "Five are already floating. This one
     waits on your easel."
  2. `ink = { coll: inkColl(now()), id: rid }` where `inkColl(at) = 'party-doodle.ink.' + utcDay(at)`
     (`YYYY-MM-DD`; a day shard keeps each ink collection to a handful of drawings).
     `await saveDrawing(ink.coll, ink.id, drawing)` (optimistic, offline-safe; the kit thins oversize
     drawings itself).
  3. Merge `{ ready: true, ink }` into the draft.
  4. `db.load` the matches; if a match with `config.rid === rid` exists, treat it as sent (a lost reply on
     an earlier try). Otherwise `createRound(config)`.
  5. Success: delete the draft document and the device copy; `deck.skip` the unpicked words if not done yet.
  6. `offline` → view `packed`. While this feature is open and `useConnection().online` turns true, steps
     4–5 retry automatically (once per reconnect). `unpaired` cannot happen (the button is gated).
- **Take it back** (drawer, only while `moveCount === 0`; `await db.load` the matches and re-check just
  before): `matchActions(doodleGame).callOff(matchId)`, which either seat may call and which ends the match as
  `status: 'abandoned'` (no stats, no rewards, no run effect). The kit tells the partner "{name} called off
  Doodle Drift". `callOff` retries over a move made at the same instant, so a first guess that crosses with it
  is called off too; if the round had already finished it returns `finished`, and the view shows the result.
  Only after an `ok` is the ink deleted with `deleteDrawing`.
- A blank drawing cannot be sent. Writing the word on the pad cannot be prevented; the pad says so once and
  leaves it to the honour system.

### 4.6 Guessing (both paces)

- The guesser's phone is the only one that writes moves; each move is a Match kit compare-and-set and so
  needs a connection. Local validation (empty, duplicate, length) runs before the call so the common
  mistakes never cost a round trip.
- Feedback after each guess: hit → result view; warm → bubble "warm" and a line from the warm bank; miss →
  bubble "not that" and "{n} left". Nothing is revealed except through hints.
- A hint lowers the round's value by one (floor 0) and is offered until `maxHints` is reached.
- The replay may be re-watched without limit and without cost. Watching is never timed.
- **Resting words** (a fence or "Not for us" added after the word was dealt). Both phones pass the `cardId` of
  every round, draft offer and gallery entry they are about to show through the deck kit's `useResolved`
  (own words have no `cardId` and are skipped). A card that comes back `resting` **without** `stale` is a free
  skip for both, as deck kit 4.9 requires:
  - an active round leaves the guesser's stack and the drawer's floating row, and no longer counts towards
    the five; the guesser's phone plays `drop` the next time it is online (4.13), whoever set the fence.
    Opening its link shows "That one drifted off. Plenty more in the sea." with a lobby button;
  - an offered word disappears from the choose view; if the word already being drawn rests, the easel shows
    the same line and "Three new words" (this does not use up the reroll);
  - a gallery entry is left out of the grid and its link shows the same line. The document stays, so it
    returns if the card stops resting. Totals never change.

  Never read `useComfort().myFences` for this and never name a reason: the answer is the same on both phones,
  so nobody can tell whose fence it was. `stale: true` (this phone's word list is older than the drawer's) is
  **not** resting here, because the round carries its own veiled answer; play on. While `useResolved` is
  `loading`, show the skeleton; on `error`, carry on with the round.

### 4.7 Live rounds and sets

A live set is one small shared document (section 5.3) that orders live rounds; each round is still an
ordinary match with `config.pace = 'live'` and `config.set = { id, index }`.

- **Create**: "Start" on the lobby sheet writes the set with `ifRev: 0`, `drawers` alternating from the
  creator (`drawers[0] = createdBy`), then one `notifyPartner(set, 'invite', 'Live doodles are starting.
  Come and draw.')` (skipped for Moonpath launches). If an open, non-idle set already exists, join it
  instead of creating another.
- **Join**: each phone merges `{ joined: { [me.id]: now() } }` on mount.
- **Start a round** (drawer taps "Start drawing"): create the match with `liveAt = now() + LIVE_LEAD_MS`
  and `ink = { coll: inkColl(now()), id: rid }`, then `db.update` the set: `roundIds[index] = matchId`.
  Both phones count down to `liveAt` on the server clock (`now()`), then the pad unlocks.
- **Ink**: the drawer's `DrawPad` takes `ink = useLiveInk('party-doodle.ink.' + rid, 'draw')`; the guesser's
  `LiveCanvas` takes the same channel with role `'watch'`. Live ink is never the record.
- **Guessing** unlocks on the guesser's phone when `ink.strokeCount > 0 || ink.active`, or when the saved
  drawing is ready. Moves and rules are exactly those of 4.4; the timer is the drawer's own setting and the
  guesser sees no clock.
- **Pen down**: the drawer taps "Pen down", or the kit's time limit fires, or the round ends. In every case
  the drawer's phone sets the pad `readOnly` and calls `saveDrawing(ink.coll, ink.id, drawing)`. A blank
  page cannot be put down by button; if the round somehow ends with a blank page nothing is saved.
- **Safety net**: if the round is over, the stored drawing has been `missing` for 6 s and the drawer's
  presence is offline, the guesser's phone saves `ink.snapshot()` under the same id (re-saving an id is
  safe; the drawer's phone saves its true copy over it on its next visit, from the device draft).
- **Advance**: "Next" runs `db.update(set, s => s.cursor === index ? { ...s, cursor: index + 1, status:
  index + 1 === s.rounds ? 'done' : 'open', updatedAt: now() } : s)`; a second tap from the other phone is a
  no-op.
- **End early**: either partner sets `status: 'done', endedEarly: true`. A round already created stays a
  normal round (it will sit in the guesser's stack).
- **Idle**: an `open` set with `now() − updatedAt > SET_IDLE_MS` is treated as done by every reader.

`setView(set, roundsById, meId, hereBoth)` (pure) returns `'summary'` if `status === 'done'` or `cursor >=
rounds`; else `'gather'` if either member has not joined; else with `r = roundIds[cursor]`: no `r` →
`'choose'` when `drawers[cursor] === meId`, otherwise `'picking'`; `r` whose match is still active →
`'play'`; `r` finished → `'between'`.

### 4.8 Settling a finished round (exactly once for the pair)

When a round has an outcome other than `dropped`, the shared totals and the gallery entry are written
together, by whichever phone gets there first. `settlePending()` runs on the guesser's phone right after
its final move, on every round or set screen mount, on lobby mount and on reconnect:

1. Collect my finished, not-dropped matches in ascending `finishedAt`.
2. For each: `month = utcMonth(finishedAt)`; `await db.load('party-doodle.gallery.' + month)`; skip if the
   entry `id = matchId` exists.
3. Read `party-doodle.tallies/raft` (or the zero value) and compute `applyResult` (below).
4. `thumb`: if the drawing is available on this phone (stored drawing ready, or the live snapshot),
   `previewOf(drawing, THUMB_CHARS)`; otherwise leave it out (any later viewer with the ink merges it in).
5. One `db.batch`: `set` the gallery entry with `ifRev: 0` and `set` the tallies with `ifRev: <rev read in
   step 3, or 0>`.
6. `ConflictError`: reload both; if the entry now exists, done; otherwise repeat from step 3 (at most five
   times). `OfflineError`: stop; a later run picks it up.

`applyResult(t, r)`: `rounds + 1`; when solved `solved + 1`, `points + r.points`, `run + 1`, `best =
max(best, run)`, `threes + 1` if the word was worth 3, `bottles + 1` if it was a bottle; otherwise `run =
0`. Returns `{ next, runAfter, newBest }` with `newBest = solved && runAfter > t.best && runAfter >=
BEST_MIN`. The run therefore counts rounds in the order they are settled, which is the order they finish
in all but freak cases.

### 4.9 Describe instead

A drawer may write a clue of one to three words instead of drawing. `clueProblems(words, answer, alts)`
returns a problem per word; sending is blocked until there are none:

- each word 2–16 letters, letters only (hyphen and apostrophe allowed), no spaces; no two equal;
- with `w` and each answer or alternate word `a` in normal form: `w !== a`; neither contains the other when
  the shorter has 3 or more letters; and, when `a` has 5 or more letters, their distance is more than 1.

Problem copy: "That one gives it away. Try a sideways word." / "One word per box." A clue round has `kind:
'clue'`, no ink, the same values, guesses, hints and run rules, and appears in the gallery as a text tile.

### 4.10 Finishing for me (rewards, once per member)

Runs on my phone the first time I see a settled round's result (`entry.seen?.[me.id]` unset):

1. `paidToday` = gallery entries of this and last month with `paid?.[me.id] === day.today()`.
2. `tier = entry.outcome === 'solved' && paidToday < DAILY_PAID ? 'quick' : 'none'`.
3. `finishPlay({ id: roundId, moduleId: 'party-doodle' }, { tier, mode: entry.pace === 'live' ? 'live' :
   'classic', outcome: { kind: 'coop', stars, best: entry.newBest }, participants: [entry.drawer,
   entry.guesser], stats: { rounds: 1, solved: solved ? 1 : 0 }, bests: { run: entry.runAfter }, feed,
   summaryLine })` with `stars` = 0 not solved, 1 solved with a hint, 2 solved without (never 3, so the
   Co-op Pearl comes only from a new best run); `feed` per section 7.3, otherwise `null`.
4. `db.merge` the entry: `{ seen: { [me.id]: now() } }` plus `{ paid: { [me.id]: day.today() } }` when the
   tier was `quick`.

`finishPlay` is idempotent per (round, member), so a crash between 3 and 4 only repeats a no-op. A live set
additionally calls `finishPlay({ id: setId, moduleId: 'party-doodle', launch }, { tier: 'none', outcome: {
kind: 'coop', stars: solved === 0 ? 0 : solved === played ? 2 : 1 }, participants, feed: null, summaryLine:
'Solved 3 of 4 in Doodle Drift' })` once on the summary view; that call exists for the Moonpath handoff.

### 4.11 Hearts, stamps, removal

- **Heart**: `db.merge(entry, { hearts: { [me.id]: true | null } })`. On a heart, also
  `saveKeepsake({ moduleId: 'party-doodle', kind: 'doodle', title: capitalised word (cut to 60), by:
  [entry.drawer], preview: ink round ? { drawing: previewOf(drawing) } : { text: clue.join(' · ') }, link:
  link('party-doodle', '/d/' + month + '/' + id) }, { id: 'kd.' + id })` (the fixed id makes it
  once-only across phones) and `heartKeepsake('kd.' + id, true)`. Un-hearting calls `heartKeepsake(…,
  false)` and leaves the keepsake on the shelf. If the ink is not loaded yet, the keepsake uses the entry's
  `thumb`.
- **Stamp** (guesser, one per round): `giveStamp(entry.drawer, stamp, { moduleId: 'party-doodle', label:
  entry.word, roundKey: id })`, then merge `{ stamp }` into the entry. Tapping the same stamp again calls
  `removeStamp(id)` and merges `{ stamp: null }`.
- **Remove from gallery**: delete the entry and `deleteDrawing(ink.coll, ink.id)`; totals are unchanged;
  the keepsake, if any, stays until removed on the shelf.

### 4.12 Entry links

`usePartyEntry()` is read on `/go/:blob`:

- **Moonpath launch** (`entry.launch` set): set id = `handoffSessionId(launch)`, rounds =
  `launchRounds(entry.rounds)` = `clamp(entry.rounds ?? 4, 1, 6)` rounded **up** to an even number, so both
  partners always draw equally often (the catalog's default is 4), `launch` stored on the
  set. The member whose id sorts first creates the
  set at once (`ifRev: 0`); the other waits up to 4 s for it to appear, then tries to create it too; a
  `ConflictError` means "join". `drawers[0]` is the member whose id sorts first. Then `nav.go('/set/' + id,
  { replace: true })`. Offline: `EmptyState` "Live doodles need a connection." with a "Back to Moonpath"
  button (`leaveTo(launch.returnTo)`). `entry.filter.categories`, if present, is passed to `dealOffer`;
  other filter fields are ignored.
- **Quick start, mode `classic`**: open my oldest waiting round if there is one, else `/draw`.
- **Quick start, mode `live`**: lobby with the live sheet open when the partner is present, else the lobby.
- Anything else: the lobby.

### 4.13 Housekeeping (lobby mount, online only, at most ten writes per mount, best effort)

1. `settlePending()`, then play `drop` on active rounds waiting for my guess whose word is resting (4.6).
2. Delete match documents that are: finished with a gallery entry and older than `KEEP_MATCH_DAYS`;
   `dropped` and older than a day (with their ink); abandoned and older than 7 days (with their ink); active
   and untouched for `STALE_DAYS` (with their ink; silent, as the overview requires). Deleting an active
   round also calls `notify.clear('turn:' + id)`; otherwise the Sandbar, which counts turn notices, would keep
   showing a turn that no longer exists.
3. Sets: delete those done (or idle) for more than 7 days. Drop my `live` draft if its set is done.

---

## 5. Data model

### 5.1 `party-doodle.matches` (Match kit; shared; moves are compare-and-set)

```ts
type Tier = 1 | 2 | 3;
interface RoundConfig {                 // written once by the drawer; never changes
  v: 1;
  rid: string;                          // round key: veil key, drawing id, live channel suffix
  kind: 'ink' | 'clue';
  pace: 'async' | 'live';
  tier: Tier;
  a: string;                            // veiled answer
  alts: string;                         // veiled alternates joined with '|', or veil('')
  source: 'pack' | 'custom' | 'own';
  cardId?: string;                      // deck card or bottle id; also what the resting check resolves (4.6)
  authorId?: MemberId;                  // bottles; rendered only after the round ends
  ink?: { coll: string; id: string };   // kind 'ink'
  clue?: string[];                      // kind 'clue', 1–3 words
  set?: { id: string; index: number };  // live rounds
  liveAt?: number;                      // server ms at which live ink starts
}
interface Guess { text: string; verdict: 'hit' | 'warm' | 'miss'; at: number }
interface RoundState {
  v: 1; k: string; a: string; alts: string; tier: Tier; maxHints: 0 | 1 | 2;
  guesses: Guess[]; hints: number[];
  outcome: null | 'solved' | 'missed' | 'passed' | 'dropped';
  points: number;
}
type RoundMove = { t: 'guess'; text: string } | { t: 'hint' } | { t: 'pass' } | { t: 'drop' };
```

A match document stays under 2 KB. Players: seat 0 guesser, seat 1 drawer.

### 5.2 `party-doodle.drafts` (**private** to its author; plain merges)

```ts
// id `${memberId}.easel` or `${memberId}.live`; created with { private: true }
interface OfferWord { cardId: string; tier: Tier; text: string; alts: string[]; category?: string;
  source: 'pack' | 'custom'; authorId?: MemberId }
interface DraftDoc {
  v: 1; offer: OfferWord[]; rerolled: boolean;
  pick?: number | 'own'; own?: string;          // index into offer, or the own word
  mode: 'ink' | 'clue'; rid?: string; locked?: boolean;   // locked = first stroke or clue character made
  clue?: string[];
  ready?: boolean; ink?: { coll: string; id: string };    // packed, waiting for a connection
  set?: { id: string; index: number };
  createdAt: number;
}
```

The partner's phone never receives this document. The unfinished drawing is device storage only.

### 5.3 `party-doodle.sets` (shared)

```ts
interface LiveSet {
  v: 1; createdBy: MemberId; createdAt: number; updatedAt: number;
  rounds: number;                       // 2, 4 or 6
  drawers: MemberId[];                  // length = rounds, alternating
  roundIds: (string | null)[];          // match id per index
  cursor: number;                       // round in play; = rounds when finished
  joined: Record<MemberId, number>;
  status: 'open' | 'done'; endedEarly?: boolean;
  launch?: PartyLaunch;
}
```

Create: `db.set(…, { ifRev: 0 })`. `joined`: plain `db.merge` (one key per member). `roundIds`, `cursor`,
`status`: `db.update` (compare-and-set with retry), because arrays are replaced whole.

### 5.4 Gallery, totals, ink (shared)

```ts
// party-doodle.gallery.<YYYY-MM> (UTC month of the round's finishedAt); id = match id
interface GalleryEntry {
  v: 1; kind: 'ink' | 'clue'; pace: 'async' | 'live';
  drawer: MemberId; guesser: MemberId;
  word: string;                         // plain text: the round is over
  tier: Tier; source: 'pack' | 'custom' | 'own'; authorId?: MemberId; cardId?: string;
  outcome: 'solved' | 'missed' | 'passed';
  points: number; hints: number; guesses: Guess[];
  runAfter: number; newBest: boolean;
  at: number;                           // = finishedAt
  ink?: { coll: string; id: string }; thumb?: string;     // thumb <= 900 chars
  clue?: string[];
  setId?: string;
  seen?: Record<MemberId, number>;      // result viewed and finishPlay done
  paid?: Record<MemberId, string>;      // local day on which that member's quick tier was claimed
  hearts?: Record<MemberId, true>;
  stamp?: 'funniest' | 'sweetest' | 'unhinged';
}

// party-doodle.tallies, id 'raft'
interface Tallies { v: 1; run: number; best: number; points: number; rounds: number; solved: number;
  threes: number; bottles: number; lastAt: number }

// party-doodle.ink.<YYYY-MM-DD>: Canvas Kit chunk documents `<rid>.c<i>` (kit-defined shape)
```

- **Compare-and-set**: the settle batch (gallery `ifRev: 0` + tallies `ifRev: rev`), set creation and set
  advancement, and every Match kit move. Everything else is a plain optimistic write.
- `seen`, `paid`, `hearts` are maps keyed by member, merged one key at a time, so the two phones never
  overwrite each other. `stamp` and `thumb` have a single natural writer.
- Size: an entry is about 0.4 KB plus the thumb; a month of heavy play (150 doodles) is under 200 KB. A
  drawing is one to five chunk documents (typically one, about 3–6 KB).

Settings: `useMySetting('party-doodle.timer', 'standard')` (`'standard' | 'relaxed' | 'off'`),
`useMySetting('party-doodle.input', 'ink')` (`'ink' | 'clue'`), `useMySetting('party-doodle.replaySpeed',
1)` (`1 | 2`), `useSpaceSetting('party-doodle.cluesFor.' + memberId, false)`. The drawing hand is the
canvas kit's own setting.

### 5.5 Ephemeral channel traffic (nothing stored, never needed for correctness)

- `party-doodle.ink.<rid>`: the canvas kit's live ink messages (drawer → watcher, snapshot on late join).
- `party-doodle.rt.<roundId>` and `party-doodle.rt.<setId>`:

```ts
type RtMsg =
  | { t: 'here'; role: 'draw' | 'guess' | 'room' }        // on mount and every 10 s
  | { t: 'typing' }                                         // guesser, at most one per 2 s
  | { t: 'guess'; text: string; verdict: 'hit' | 'warm' | 'miss' };   // echo after a successful move
```

`partnerState` for `SessionShell`: `'thinking'` when a `typing` arrived in the last 4 s; else `'here'` when a
`here` arrived within `HERE_TTL_MS`; else `'away'` (a sleeping otter, never text about the partner). The
`guess` echo only makes the drawer's bubble appear before the document syncs; the match state stays the
truth. Platform presence carries the feature id only; no word, round or role goes into presence.

---

## 6. Content needed

### 6.1 Words: 600 cards, 200 per tier (`content/easy.ts`, `medium.ts`, `hard.ts`)

Shape: `Card<DoodleWord>` with `depth: 1`, `heat: 0`, one `category`, optional `alts` (at most 4) and
`topics`. Ids `dde-0001…`, `ddm-0001…`, `ddh-0001…`, never renumbered. Author as compact rows
(`[id, text, category, alts?, topics?]`) expanded by a helper; each file is a lazy pack of about 8 KB.

| Tier | What belongs | Category quota (of 200) |
|---|---|---|
| Easy (1) | One concrete thing anyone can sketch in twenty seconds; one word, or a compound everyone says as one | things 60 · animals 40 · food 35 · nature 25 · places 20 · people 10 · actions 10 |
| Medium (2) | Compounds, scenes, actions and things that need context to read | actions 45 · things 40 · places 30 · people 25 · nature 20 · food 20 · animals 20 |
| Hard (3) | Hard to *draw*, never hard to *know*: idioms, feelings, abstract ideas, phrases of up to three words | sayings 80 · actions 40 · things 30 · people 25 · places 25 |

Categories: `things`, `animals`, `food`, `places`, `nature`, `people` (roles and jobs, never real persons),
`actions`, `sayings`.

Writing rules:

1. Drawable in under a minute with no letters or numbers.
2. One clear answer. A word with a near twin either lists it as an alternate (sofa / couch) or is cut.
3. No proper nouns, brands, characters, franchises, titles or celebrities.
4. Family-friendly: no gore, no weapons as violence, nothing about bodies as a joke, no drinking or drugs.
5. No assumptions: nothing that needs a particular country, religion, family shape or gender to recognise.
   A word that touches a fence topic carries the `topics` tag (for example a place of worship → `faith`,
   a piggy bank → `money`, crutches → `health`).
6. Lower case, at most 24 characters and three words, no digits.
7. Every hard answer is a phrase a ten-year-old has heard.
8. Alternates: regional spellings always; true synonyms and common short names; never a broader category
   ("animal" is not an alternate for "otter"). No alternate may equal another card's text.

Original examples (text → alternates):

| Easy | Medium | Hard |
|---|---|---|
| kite | sandcastle → sand castle | cold feet |
| snail | hiccups → hiccup | writer's block |
| ladder | bunk bed → bunk beds | second wind |
| mitten → mittens, glove | tug of war | poker face |
| cactus | leaf blower | white lie |
| anchor | sleepwalking → sleepwalk, sleepwalker | small talk |
| pretzel | paper jam | brain freeze → ice cream headache |
| sofa → couch, settee | goosebumps → goose bumps, goose pimples | last straw → final straw |
| doughnut → donut | jet lag | beginner's luck |
| wheelbarrow | wind chime → wind chimes | growing pains |

### 6.2 Deck and registry data

- `deck.ts`: `defineDeck` as in 4.2; pack titles "Easy", "Medium", "Hard"; blurbs "Quick sketches.", "Needs
  a second look.", "Good luck. Truly."
- Deck kit `BOTTLE_SLOTS` row (already registered): `party-doodle.words`, "A word to draw", hint "One thing,
  drawable in a minute.", placeholder "lighthouse keeper", `maxLen` 30.
- Play kit `PARTY_CATALOG` row (already registered): title "Doodle Drift", pitch "Draw it badly. Guess it
  anyway.", family `create`, paces `async` and `live`, quick start "One doodle" → mode `classic`, 1 round;
  embed mode `live`, 4 rounds ("two doodles each"). Nothing to request.

### 6.3 Small copy banks (`content/lines.ts`; picked with `barnacle.pick(roundId, bank)`)

| Bank | Count | Tone | Examples |
|---|---|---|---|
| Solved | 14 | pleased, a little dry | "Got it. The squiggle spoke." · "Of course it was. Look at it." · "Two guesses, zero doubt." |
| Not solved (shrug) | 14 | warm shrug, never blame | "It was {word}. Art is subjective." · "{word}. The sea keeps its secrets sometimes." · "Nobody could have known. It was {word}." |
| Stumped | 8 | light | "Fair. It was {word}." · "{word}. Honestly, same." |
| Warm | 8 | nudging | "Warm. Very warm." · "You're circling it." · "So close the paper's blushing." |
| Picking (live) | 8 | waiting without pressure | "Choosing between three bad ideas." · "A word is being weighed." |
| Floating | 8 | drawer's waiting view | "Floating. It lands in their stack." · "Out on the tide." |
| Run reset | 6 | one line, forward-looking | "The run starts fresh. Plenty more in the sea." |

Fixed strings elsewhere in this file are final copy. All copy must pass play-kit's `checkCopy`.

### 6.4 Content tests (`content/content.test.ts`)

`lintDeck` over all 600 with `textOf: c => c.text`, plus: 200 per tier; ids unique and correctly prefixed;
category quotas within ±5; text matches `/^[a-z][a-z' -]{1,23}$/` and has at most three words; no text or
alternate of one card equals a text or alternate of another card after `normalizeGuess`; at most 4 alternates; `closeEnough`
is true for every card against itself and each of its alternates; no two different cards are `closeEnough`
to each other; every line in 6.3 passes `checkCopy`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`; the Match kit's own payouts are zeroed)

| Moment | Tier / bonus | Notes |
|---|---|---|
| A solved round, for each of the two partners, on their first view of the result | `quick` (1 Shell) | at most `DAILY_PAID` = 4 per member per local day, which equals the Shells of one `standard` tier; later solves that day pass `none` |
| A round not solved, stumped | `none` | no payout, no penalty |
| New best run (`newBest`, run ≥ 3) | Co-op Pearl via `outcome.best` | play kit caps it at one per day for the domain |
| First round of the day both took part in | Pair Pearl | decided and capped by play kit (two participants, tier not `none`) |
| Live set summary | `none` | handoff only |

Never rewarded: drawing time, strokes, speed, hints not taken, hearts, stamps, bottles written.

### 7.2 Notifications

| When | Sender | Text |
|---|---|---|
| A round is created | Match kit turn notice (cleared when the round ends) | kit text: "Your turn in Doodle Drift" · "{name} set up a new game." |
| A round ends | Match kit, to the drawer | kit text: "You two finished Doodle Drift!" when solved, "Doodle Drift got away this time" otherwise (also for a drop) · "Fancy a rematch?" |
| A doodle is taken back | Match kit, to the guesser | kit text: "{name} called off Doodle Drift" |
| A live set is created from the lobby | `notifyPartner(set, 'invite', …)`, budgeted by play kit | "Live doodles are starting. Come and draw." |

The kit texts cannot be changed or muted from here, in live sets either; they are acceptable for v1 (request in
11.4). No reminders, nothing about inactivity, never the word.

### 7.3 Activity feed (`feed` passed to `finishPlay`; `null` otherwise)

| Moment | Text (a predicate; never contains a word) |
|---|---|
| `newBest` and `runAfter` is in `MILESTONES` | "reached a run of 10 in Doodle Drift" |

Link: `link('party-doodle')`. Play kit adds its own first-play line and, through `saveKeepsake`, at most one
"added … to the shelf" line per day.

### 7.4 Stats

Displayed numbers come only from `party-doodle.tallies`: run, longest run, points, rounds, solved, hard
words solved, bottles solved. Always shared, always "x of y", no per-partner split, no head-to-head.
`finishPlay` also receives `stats: { rounds, solved }` and `bests: { run }` for play kit's counters, and is the
only thing that adds to the platform play count (see the Match kit warning in 4.4).

---

## 8. Juice and delight

- **Choosing**: the three cards deal in with a small fan and `sfx.play('flip')`; the picked card lifts and
  the others slide away.
- **Drawing**: the canvas kit's pen feel; the drawer's otter in the shell header holds a crayon. At thirty
  and ten seconds the kit announces time; no alarm sound.
- **Send**: the page folds into a paper boat that drifts off the top of the screen; `sfx.play('whoosh')`,
  `haptics.light()`.
- **Replay**: the kit's pen-tip dot in the drawer's colour; the guesser's `PartnerOtter` is `curious`.
- **Guess**: a miss makes the bubble shake its head once (`sfx.play('tap', { pitch: 0.7 })`,
  `haptics.light()`); a warm guess glows and wobbles (`sfx.play('pop')`).
- **Solved**: the blanks flip to letters left to right with `sfx.play('flip')` per letter (at most 12
  sounds), then `partySfx.twin()`, `haptics.success()`, `celebrate('stars')`; "+{points}" rises with
  `floatText`; the run number ticks up; partner otter `delighted`.
- **Not solved**: the word fades in whole, Barnacle's shrug line appears in a `HostLine`, the run marks
  wash out with one small wave; `sfx.play('splash', { volume: 0.4 })`; no buzzer, no red.
- **New best**: the run strip gets a ribbon "Longest yet"; `celebrate('pearls')` when the receipt shows a
  Pearl, otherwise `celebrate('confetti')`.
- **Live**: the 3-2-1 uses the display font; the drawer sees each guess pop above the pad as a speech
  bubble from the partner's otter; a hit freezes the pad with a soft flash.
- **Bottle**: after the reveal the card rocks once and shows "From {name}".
- **Stamp**: `partySfx.stamp()` and the stamp thumps onto the corner of the doodle.
- Reduced motion: flips, folds and waves become cross-fades; the replay follows the canvas kit's
  reduced-motion rule (finished picture with "Play it back"). Sound and haptics follow device preferences.

---

## 9. Accessibility and settings

- **Text alternative for every drawing.** While guessing: `defaultAlt(drawing, drawer.name) + ' The answer
  has ' + shapeText + '.'` (for example "A doodle by Sam: 17 lines in 42 seconds, in Ink, Coral and Kelp.
  The answer has 2 words: 7 letters and 3 letters."). After the round: "{name} drew for {seconds} seconds;
  the word was {word}." Never the word before the round ends, never a comment on quality. `LiveCanvas` is
  labelled "{name}'s page, live"; a polite live region says "Ink started" and "Pen down".
- **Blanks** are exposed as one label ("Answer: 2 words, 7 letters and 3 letters; first letter T"), not as
  a row of unnamed boxes.
- **Guess results** are announced as text ("Not that. 2 guesses left." / "Warm. 1 guess left.").
- **Timer** (settings, per member, applies when I draw): "Standard (75 seconds)", "Relaxed (150 seconds)",
  "Off". The guesser never has a timer.
- **Describe instead** (per round on the choose view; default in settings): write a clue of up to three
  words instead of drawing. Same value and rules.
- **Send me word clues** (settings, per member, visible to the partner as a chip on their choose view):
  for a partner who cannot see or read drawings well. It preselects Describe for the other partner; it
  never forces it.
- **Replay speed** default (1× or 2×). The kit's "Watch again" is always available.
- **Drawing hand**: the canvas kit's `DrawSettings` row.
- Comfort (fences) is reachable through the deck kit's `ComfortPanel` from the settings sheet.
- Every control is a real button with a label; targets are at least 44 px; solved and not-solved marks
  differ in shape; text scales to 200% (word cards stack, the blanks row wraps between words).
- Typing is the only input for guesses; there is no drag anywhere outside the pad.
- Copy: second person, gender-neutral, none of the banned words in overview section 8.

---

## 10. Acceptance checklist

1. The lobby renders instantly from cache and "Draw a doodle" shows three words (easy, medium, hard) within
   one tap; reopening the easel shows the same three; "Three new words" works once per offer.
2. The offer, the pick and the unfinished drawing never reach the partner's phone before "Send" (verify:
   no document readable by the partner changes while A chooses and draws an async doodle).
3. The pad offers 8 colours, 3 widths, eraser, undo and clear; the timer starts at the first stroke, locks
   the pad at 75 s by default, can be set to 150 s or off, and never discards the drawing. A reload
   mid-drawing restores the drawing and the remaining time.
4. A blank page cannot be sent. With five rounds floating the draw button is replaced by the away actions,
   and frees up when one is guessed or taken back.
5. The guesser sees letter blanks with word gaps, the worth, and a replay whose stroke order and pacing
   match the drawing (idle gaps capped by the kit); "Watch again" works any number of times.
6. Guess matching: exact, case, accents, articles, spacing, simple plurals, small typos and listed
   alternates are hits; a duplicate guess is refused without using a guess; a warm guess is labelled warm
   and uses a guess.
7. A hint reveals the first letter, then one more letter, lowers the worth by one each time (never below
   0) and is refused beyond the limit for the word's length.
8. Three non-hits, or "I'm stumped", end the round, show the word and reset the run to 0 with a shrug
   line; no points or rewards are removed and no red or buzzer appears.
9. A solved round adds 1 to the run and `max(0, tier − hints)` to the points on both phones; the longest
   run never decreases. Two phones settling the same round count it once.
10. After a round both partners see the same doodle card: word, drawing, guesses, points, run; the guesser
    can give one stamp; either can heart it, which puts exactly one keepsake with a drawing preview on the
    Sandbar shelf.
11. The gallery lists every settled doodle with word, date and result, filters by hearted and by drawer,
    loads earlier months on request, and replays any doodle with a scrubber.
12. Bottles: a word written by A never shows on B's phone until it is dealt into an offer; a bottle round
    is signed "From {name}" only on the result; own bottles dealt back are playable.
13. Describe instead: a three-word clue that contains or nearly contains the answer is refused; a valid
    clue round plays, scores and is stored like a drawn one.
14. Live set: with both partners present, the guesser sees strokes while they are drawn (within a second),
    can guess from the first stroke, and both phones show the result at the same moment; the drawer
    alternates each round; the set summary shows the same numbers on both phones.
15. Live resilience: if the guesser leaves mid-round, the drawer can put the pen down and the round appears
    in the guesser's stack as a normal replay round; if the drawer's phone reloads, the pad restores and
    the watcher re-syncs.
16. **Two-phone scenario.** (a) B is offline. A draws and sends a doodle, then banks a second; A sees "2 of
    5 floating". (b) B comes online and finds two doodles waiting (lobby and turn notices). (c) B solves
    the first while A is offline and sees the word, points and run immediately; B misses the second and
    sees the shrug and a run of 0. (d) A opens later and sees the same two result cards and the same run.
    (e) Each partner's wallet rises once for the solved round; reloading or revisiting grants nothing more.
    (f) `tallies.rounds` rose by exactly 2. (g) With "money" fenced by either partner, no word tagged
    `money` appears in any offer on either phone, and a `money` doodle that was already floating leaves both
    lobbies without changing the run or saying whose fence it was.
17. Rewards: the fifth solved round of a member's local day pays nothing; a new longest run of 3 or more
    passes `best: true`; the feed gets a line only at a milestone and never contains a word. Each finished
    round adds exactly one play per member to the platform stats.
18. Launched from Moonpath (`mode=live`, `rounds` 3, 4 or missing), both phones land in the same set without the lobby,
    play two doodles each, and the summary's main button returns to Moonpath with a handoff result written.
19. Not paired yet: the easel, bottles and gallery open; "Send" and "Play live" show `PartnerGate`.
    Offline: drawing works, a sent doodle is "packed" and goes out on reconnect, guessing is disabled with
    a friendly line.
20. `node scripts/check.mjs party-doodle` is clean (unit tests of section 11.2) and
    `node scripts/play.mjs party-doodle` passes section 11.3; screenshots at 390 px in both themes show
    the pad, toolbar and send button without scrolling, and no horizontal scroll at 360 px. No user-facing
    string contains "streak", a percentage, or a banned word.

---

## 11. Build notes

**Size:** L, about 2,500 lines of code excluding content (600 words in three lazy files of about 8 KB each,
plus about 3 KB of lines).

### 11.1 File breakdown

```
src/features/party-doodle/
  feature.ts                 id 'party-doodle', title 'Doodle Drift', tagline 'Draw it badly. Guess it anyway.', icon '🖍️'
  App.tsx                    PartyProviders, routes, entry handling
  config.ts                  constants of 4.1
  deck.ts                    defineDeck, packs, fromCustom
  content/easy.ts  medium.ts  hard.ts  lines.ts  content.test.ts
  logic/types.ts             shapes of section 5
  logic/veil.ts              veil, unveil                               (+ veil.test.ts)
  logic/words.ts             cleanWord, wordProblems, letterCount, maskOf, shapeText, maxHints   (+ test)
  logic/match.ts             isWarm, osaDistance, clueProblems          (+ match.test.ts)
  logic/game.ts              doodleGame, initialState, reduceRound, legalMoves   (+ game.test.ts)
  logic/tallies.ts           applyResult, ZERO                          (+ tallies.test.ts)
  logic/set.ts               newSet, setView, advance, launchRounds     (+ set.test.ts)
  logic/views.ts             roundView, lobbyBuckets, tierFor, starsFor, utcDay, utcMonth   (+ views.test.ts)
  store/rounds.ts            the only file that touches the Match kit (matchActions): useRounds, useRound, createRound, takeBack
  store/draft.ts             private draft doc + idb drawing autosave
  store/settle.ts            settlePending, finishForMe, housekeeping
  store/gallery.ts           month collections, hearts, stamps, removal
  store/sets.ts              LiveSet create, join, start round, advance, end
  hooks/useOffer.ts          dealOffer, reroll, skip unpicked
  hooks/useRt.ts             'here' heartbeat, typing, guess echo, partnerState
  screens/Lobby.tsx  Easel.tsx  ChooseWords.tsx  PadView.tsx  ClueView.tsx  RoundScreen.tsx  GuessView.tsx
  screens/FloatingView.tsx  DoodleCard.tsx  SetScreen.tsx  Gallery.tsx  Bottles.tsx  SettingsSheet.tsx
  ui/Blanks.tsx  GuessBubbles.tsx  RunStrip.tsx
  e2e.play.mjs   README.md
```

`store/rounds.ts` contract (so screens never see kit types):

```ts
interface RoundView { id: string; config: RoundConfig; state: RoundState; drawerId: string; guesserId: string;
  iDraw: boolean; myTurn: boolean; status: 'active' | 'finished' | 'abandoned'; moveCount: number;
  startedAt: number; updatedAt: number; finishedAt: number | null; pending: boolean }
function useRounds(): { loading: boolean; rounds: RoundView[] };
function useRound(id: string): { status: 'loading' | 'ready' | 'missing'; round?: RoundView;
  play(move: RoundMove): Promise<{ ok: true } | { ok: false; reason: 'conflict' | 'offline' | 'illegal' | 'error'; message: string }>;
  takeBack(): Promise<boolean> };
function createRound(config: RoundConfig): Promise<{ ok: true; id: string } | { ok: false; reason: 'offline' | 'unpaired' | 'error' }>;
```

`matchActions` failure reasons `finished`, `not-your-turn`, `not-player` and `missing` all mean "this phone was
behind": map them to `conflict`. `iDraw` is `players[1] === me.id`; skip documents that `isMatchDoc` rejects.

### 11.2 Pure logic that needs unit tests

- `veil` / `unveil`: round trip for ASCII, accents, apostrophes and the empty string; different keys give
  different output; output is URL-safe.
- `reduceRound`: hit on first, second and third guess; third non-hit ends as `missed`; duplicate and empty
  guesses throw without changing state; hint order (first letter, then a seeded other letter) and the
  `maxHints` limit; points for every tier with 0, 1 and 2 hints; `pass` and `drop`; no move after an
  outcome or from the drawer's seat; alternates hit; `testGame(doodleGame, { config: [ink, clue] })` from
  `@/core/match/testing` passes (the game has no `defaultConfig`, so pass sample configs).
- `isWarm`: shared word, containment, near distance, and clear misses; a hit is never also reported warm.
- `maskOf`, `shapeText`, `letterCount`, `maxHints`: multi-word answers, apostrophes, hyphens, accents.
- `wordProblems`, `cleanWord`, `clueProblems`: each rule and each boundary.
- `applyResult`: run growth, reset on `missed` and `passed`, `best` keep-max, `newBest` only at or above
  `BEST_MIN`, counters for hard words and bottles.
- `setView`, `advance`, `newSet`: every branch of 4.7, end early, idle. `launchRounds`: missing, 0, 1, 3, 4, 9
  → 4, 2, 2, 4, 4, 6.
- `lobbyBuckets` with resting card ids: gone from both roles' lists and from the floating count.
- `roundView`, `lobbyBuckets`, `tierFor` (daily limit), `starsFor`, `utcDay`, `utcMonth`.
- Content tests of 6.4.

### 11.3 `e2e.play.mjs` scenario

1. A opens the easel, picks the easy word (the script reads it from `data-testid="picked-word"`), draws
   three strokes on the pad with pointer moves, sends. B's lobby shows one doodle waiting. Screenshot.
2. B opens it, watches the replay, types one made-up guess (bubble "not that"), takes a hint (first letter
   appears), then types the word. Both phones show the result card with the same points and "Run of 1".
   Screenshot both.
3. B draws one back with "Describe" and a valid clue; A is stumped; both see the word and "Run of 0";
   `tallies.rounds` is 2.
4. A hearts the first doodle; the gallery on B shows two entries, one hearted.
5. Both open a live set of 2 (the script creates it from A's lobby while B is on the lobby): A draws, B's
   canvas shows ink before A puts the pen down, B guesses the word; roles swap; summary on both.
6. Reload both phones on `/m/<id>` of the first round: same card, wallet unchanged.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

Checked in the Match kit's source and `docs/api/match.md`: `first: 'partner'` puts the partner in seat 0;
`config` is stored on the match; `rewards`, `feed` and `stats` may be `false`; `keepFinished` may be `Infinity`;
either seat may call a match off. The other rows rest on the kit specs.

| Assumption | If the kit differs |
|---|---|
| `matchActions(game)` is exported by `@/core/match` with `create`, `play` and `callOff` (true today) | Use `useMatches().create` and `useMatch()`; the `false` options keep them quiet too. Never write match documents by hand. |
| The kit's notice texts are acceptable | They cannot be changed today: the closing notice says "Fancy a rematch?". File `docs/requests/party-doodle--match-notices.md` asking for custom turn and closing texts. Ship without waiting. |
| The kit's turn notice per match is what the Sandbar counts | If the Sandbar reads a Match kit query instead, nothing changes here. |
| `useResolved(deck, ids)` returns `resting` as deck kit 4.9 says | Call `useDeck(deck).resolve(ids)` on mount and whenever comfort changes. |
| `deck.deal(1, { packs: [tier] })` returns a repeat rather than nothing when one tier runs out before the others | An absent slot is already handled (offers of two words). |
| `deck.skip` exists and accepts pack cards | Skip nothing; the tide simply turns sooner. |
| `saveKeepsake` accepts `opts.id` and is create-if-absent | Guard with `db.set('party-doodle.kept', id, {…}, { ifRev: 0 })` before calling it. |
| `useStoredDrawingState` reports `missing` / `arriving` / `ready` as specified | Use `useStoredDrawing` and treat `undefined` for more than 10 s online as missing. |
| `useLiveInk(...).strokeCount` and `.active` are reactive | Unlock live guessing on the first `onChange` callback instead. |
| `usePartyEntry` returns quick-start entries without a launch | The lobby's own buttons are the same doors. |
| `giveStamp` accepts `roundKey`; `removeStamp` exists | Give once and disable the tray. |

### 11.5 Risks

- **The secret is honour-system.** The veil must never be bypassed for display before the outcome; keep
  `unveil` calls inside `logic/` and the two view helpers, and cover it with a test that renders the guess
  view and asserts the word is absent from the DOM.
- **Exactly-once totals** depend only on the settle batch. Do not add a second path that changes
  `tallies`.
- **Canvas performance and layout**: the pad, toolbar and send button must fit 360 × 640 without scrolling;
  use the minimal toolbar on short screens and test on a throttled profile.
- **Match kit drift**: the kit is young. Everything kit-specific lives in `store/rounds.ts`; the reducer in
  `logic/game.ts` is plain and tested on its own.
- **Word quality** is the long-term fun: budget real time for 6.1's rules and the "no two cards close
  enough" lint; cut rather than pad.
- **Live is best-effort by design**: never block a round on channel traffic; every live state must have a
  document-only path (4.7).

### 11.6 v1 versus later

**v1 (must):** async rounds on the Match kit with private drafts and veiled answers; three-word offer with
one reroll and own word; pad with timer settings; replay guessing with three guesses, warm feedback, hints
and "I'm stumped"; shared run, longest run and points with exactly-once settling; doodle card, stamps,
hearts and keepsakes; gallery with months and filters; bottles; floating limit of five; live sets with
live ink, alternating drawers and summary; Moonpath launch and quick start; describe instead; all tests
of 11.2; the two-phone e2e.

**v1 (if time allows):** "Send me word clues" preference; "Take it back"; remove from gallery; guess echo
and typing indicator.

**Later:** constraint cards using the canvas kit's presets (eight lines, one line no lifting, ten seconds)
for bonus points; a telephone-style chain mode (write, draw, describe, draw); finish-my-drawing; a letter
rack as an alternative to typing; drawer reactions to guesses during live rounds; Barnacle's bundled
doodles as a solo guessing mode; alternates on bottles; sharing a doodle as a picture (`drawingToPng`);
themed word packs and a growth to 900 words; a home-screen widget showing what is waiting.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 4.4, 4.5, 11.1, 11.4: the Match kit does not export `engine`. Use `matchActions(doodleGame)`; "Take it back" is `callOff`, not `resign`.
- 4.4: game options are `rewards: false, feed: false, stats: false, keepFinished: Infinity`; the `minMoves: 50` workaround is gone.
- 4.2: the word deck sets `custom.rate: 3` (cards per bottle, not a fraction).
- 4.12, 6.2: the catalog's embed default is already 4 rounds; the request is dropped.
- 6.4: alternates only have to differ between different cards.
