# Quick Catch (`word-quick-catch`)

Feature · size M (upper end) · priority 2 · route `/f/word-quick-catch`
Depends on: `word-kit`, `word-play-kit`, `word-duo-kit` (plus `@/core/*`). No dictionary is loaded.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6, 8),
`docs/specs/word/word-duo-kit.md`, `docs/specs/word/word-play-kit.md`.

Where this spec settles something differently from the overview's sketch:

| Overview | This spec | Why |
|----------|-----------|-----|
| Answers in strict private documents revealed by the author | Answers go through `useSealedRound(..., { sealing: 'strict' })`, which uses platform **sealed** documents: the server opens both nets the moment both exist | `word-duo-kit` 3.3 and PLATFORM 7. Neither phone has to come back online to reveal |
| Compare-and-set for "round create, verdicts" | Compare-and-set only for wrapping up and for dropping a cast | A cast is created by one partner on an explicit tap, and every judging document has a single writer, so judging works offline |
| Live option with a shared countdown | Deferred to "later" (section 11) | The architect's must-have list is async only |
| Document ids with `:` | ids use `.` | `:` is not a legal id character |

Vocabulary used throughout:

| Term | Meaning |
|------|---------|
| cast | One game: three rounds, one scoring style, one clock setting |
| round | One letter and six categories |
| net | One partner's six answers for one round |
| catch | An answer that scores at least one point |
| Clash / Same Net | The two scoring styles (4.10) |
| "Really?" | The playful challenge one partner gives the other's answer |
| appeal | The author's one-per-round overturn of a "Really?" |
| keeper | A starred answer, saved for good |
| sheet | One partner's own bookkeeping document for one cast (5) |

---

## 1. Summary and fantasy

One letter washes up with six categories and a 75-second clock. You each fill your net in secret, whenever
you have a minute: a terrible name for a boat, something at the bottom of a bag, a sound that means home, all
starting with B. Nothing is checked against a dictionary. The only judge is the person you live your life
with, who gets to tap **Accept** or raise an otter eyebrow and say **Really?**

The fun is the reveal: both answers side by side, category by category. In **Clash** you score for thinking
differently, so writing the obvious answer is a risk. In **Same Net** you score for thinking alike, so the
obvious answer is the brave one. Either way you find out how your partner's head works, and the best answers
go on the wall as keepers.

**The first thirty seconds.** One tap on **Cast**, one on **Start**: a letter flips over, "a terrible name for a
boat" appears, and you are already grinning at what your partner will make of your answer. There is no
board to learn and no wrong word to be told off for.

**After a month.** Clash and Same Net pull the same categories in opposite directions, so knowing your partner
better changes how you play both. Categories take about 15 casts to come round again, the pack fills with
ones only you two would understand, Keepers becomes a small museum of nonsense, and the "Really?" tally is a
running joke with numbers.

---

## 2. Modes and two-player model

Model G from the domain overview: **hidden, then reveal**. There are no turns. Each partner plays each round
alone, in order, whenever they are free. A round's reveal opens as soon as both nets for it exist.

| Mode | Kind | Score that matters |
|------|------|--------------------|
| **Clash** | versus | Each partner's total over three rounds. Highest wins; equal totals are a draw |
| **Same Net** | co-op | Matches out of 18 categories, plus a combined total. No winner |
| **Practice** | solo | One round, self-marked, nothing shared, no rewards |

What each partner does in a cast, in order (Sam casts, Robin joins later):

| Step | Sam's phone | Robin's phone |
|------|-------------|---------------|
| 1 | Setup: style, clock, packs. Taps **Cast**. The cast document is created with all three rounds | Inbox item: "Sam cast a Quick Catch" |
| 2 | Plays round 1: Start, 75 seconds, six answers. The net is sealed. May carry straight on with rounds 2 and 3 | Sees only "Sam has played round 1". No answers, no count, no time |
| 3 | Waiting panel with other things to do | Plays round 1 that evening. The server opens both nets |
| 4 | Inbox item: "A reveal is ready". Opens it, walks the six categories, taps Accept or Really? on Robin's answers, locks verdicts | Sees the reveal at once, judges Sam's six answers, locks verdicts |
| 5 | If Robin said Really? to any of Sam's answers: Sam appeals one or lets them go | Same for Robin |
| 6 | Round 1 is final. Rounds 2 and 3 follow the same path at each partner's own pace | |
| 7 | When all three rounds are final, either phone wraps the cast; each partner taps **Weigh the catch** to see the finale and collect rewards | |

Away, offline and unpaired behaviour:

| Situation | What happens |
|-----------|--------------|
| Partner has not played a round | I can play all three of my rounds now. Each seals. The waiting panel offers the next round, a practice round and "write a category". Nothing nags the partner beyond the single "cast" inbox item |
| Partner played first | The pre-start card says "Robin's net is already sealed". My reveal opens the moment I reel in |
| Partner has not judged | My round sheet shows provisional points ("assumes all of yours stand"). I can play later rounds |
| Partner has not answered my "Really?" | I see "Waiting for Robin's appeal" and can withdraw a challenge ("Fine, I'll allow it") |
| I am offline | Start, typing, drafts, reeling in, verdicts, marks, appeals and stars are plain optimistic writes and all work offline. A reveal that needs the partner's net waits for the server ("Unsealing needs a moment online"). Wrapping up and dropping need the server |
| My phone dies mid-round | The start time and my drafts are in a private run document. The clock keeps running. If I come back in time I carry on; if not, whatever was saved is submitted the next time I open Quick Catch |
| Not paired yet (`usePartner() === null`) | Practice, Categories and How-to work. **Cast** sits behind `PartnerGate` |
| Two casts created at once | Both exist. Up to three casts can be open (soft limit, 4.12) |

No realtime channel traffic in v1. Nothing in this module reports how long a partner took to respond, whether
they are part-way through a round, or whether the clock ran out on them.

---

## 3. Screens and flows

All screens use `Screen` from `@/core/ui`, semantic tokens only, and work at 360 px. Routes are relative to
`/f/word-quick-catch`. Every screen is restorable from its URL plus documents.

| Route | Screen |
|-------|--------|
| `/` | Lobby |
| `/new` | Setup sheet over the Lobby |
| `/g/:gameId` | Cast screen |
| `/g/:gameId/r/:n` | Round screen (`n` = 1, 2, 3). Content is chosen by the round phase (4.11) |
| `/g/:gameId/final` | Finale |
| `/cats` | Categories (packs and the couple's own) |
| `/keepers` | Keepers |
| `/practice` | Practice |
| — | `Widget.tsx` home card |

Shared states: collections load from the local cache in milliseconds, so screens show `Skeleton` rows only
while `loading` is true. An unknown `gameId` shows `EmptyState` ("This cast has drifted off", action "Back to
Quick Catch"). A cast whose `v` is higher than this build supports shows "This cast was made on a newer
version. Update to open it." A dropped cast shows "This cast was let go" with the same back action.

### 3.1 Lobby (`/`)

Purpose: see what needs me, start something, reach everything else.

Top to bottom:

1. `VouchInbox` banner from `word-play-kit` (renders nothing when empty).
2. **Your casts**: one `Card` per open cast, sorted by urgency of my next action (4.11), then newest. Each
   card: style chip (Clash or Same Net), three round pips showing each round's state for both partners (two
   half-pips with `OwnerBadge` initials: empty, sealed, revealed, final), one status line and one primary
   button with the next action:

   | My next action | Status line | Button |
   |----------------|-------------|--------|
   | reveal | "Round 2 is ready to reveal" | **Reveal round 2** |
   | appeal | "Robin said Really? to 2 of yours" | **Answer back** |
   | running | "Round 3: your clock is running" | **Back to round 3** |
   | play | "Round 1 is waiting for you" (plus "Robin's net is sealed" when true) | **Play round 1** |
   | weigh | "All three rounds are in" | **Weigh the catch** |
   | wait | "Waiting for Robin to play round 2" / "... to judge round 1" / "... to answer your Really?" | **Open** (secondary) |

3. Primary button **Cast a new game** (opens `/new`). With three open casts it is disabled with the hint
   "Three casts out. Finish or let one go first." Without a partner it is wrapped in `PartnerGate`.
4. Three `ListRow`s: **Practice round** ("Just you and the clock"), **Categories** ("310 built in · 4 of your
   own"), **Keepers** (count).
5. **Past catches**: the 10 most recent finished casts (`ListRow`: date, style, "Sam 31 · Robin 28" or
   "9 of 18 in the same net"), each opening its Finale. "Show all" expands the list.
6. **Tally** card, shown once one cast is finished: casts finished, Clash record from `useStats`
   (`h2h.me` – `h2h.partner`, draws), best Same Net, total matches, and "Really?" counts per partner
   (summed from `final` in cast documents). Under it the only-grows line from `useBothPlayedTally`:
   "Days you both played: 14".
7. Header action: a help `IconButton` opening the How-to sheet (also opened automatically on the first visit
   through `useHowTo`), and a settings `IconButton` (section 9).

Empty state (no casts ever): `EmptyState` with the title "Nothing in the net yet", body "One letter, six
categories, 75 seconds each. Play your half whenever you like." and the action **Cast a new game**.

On mount the Lobby runs the run sweep (4.4) and the wrap check (4.11) for every open cast.

### 3.2 Setup (`/new`)

A `Sheet` with:

- **Style**: `SegmentedControl` Clash | Same Net, each with a two-line explainer under it:
  "Clash: 2 points for an answer your partner didn't write. Same answer? Nothing for either of you." /
  "Same Net: 3 points each when you write the same thing. 1 point for anything else that stands."
- **Clock**: `SegmentedControl` 75 s | 2 min | No clock. Caption for No clock: "Take your time. Tap Reel in
  when you're done."
- **Packs**: one `Chip` per pack (toggle), plus a "Your own (4)" chip when custom categories exist. At least
  one built-in pack stays on (the last one cannot be switched off). A link "Edit categories" goes to `/cats`.
- Primary button **Cast** and the line "Three rounds. You each play when you're free."

Defaults: style and clock from `useMySetting('word-quick-catch.setup')` (first time: Clash, 75 s); packs from
the shared pack setting. **Cast** creates the cast (4.3), stores my setup choice, sends the inbox item (7.2)
and navigates to `/g/:gameId` with `replace`.

### 3.3 Cast screen (`/g/:gameId`)

Purpose: the map of one cast.

- Header: "Clash with Robin" or "Same Net with Robin", clock chip ("75 s"), overflow `Menu` with **Let this
  cast go** (4.12) and **How to play**.
- Scoreboard: both `OtterAvatar`s with running totals (Clash) or the match count and combined total (Same
  Net). A small "so far" label while any counted round is not final.
- Three round rows. Each shows "Round n", the letter tile (face down until I have started that round), each
  partner's state with `OwnerBadge`, and round points once revealed. Tapping a row opens `/g/:gameId/r/:n`
  when that round is reachable for me (my earlier rounds are played).
- One sticky primary button: the same next action as the Lobby card. For "wait" the footer instead shows the
  waiting line and two secondary buttons: **Practice round** and **Write a category**.
- When the cast is `done` and I have weighed it, the footer button is **See the finale**.

### 3.4 Round screen (`/g/:gameId/r/:n`)

One route, five faces, chosen by `roundPhase` (4.11).

**(a) Pre-start** (`ready`). A card with a face-down letter tile, "Round 2 of 3", the style reminder, the
clock ("75 seconds. The clock keeps running if you leave."), "Robin's net is already sealed" when true, and
the primary button **Start**. With No clock: "No clock this cast." In Clash, when my device calm mode is on:
"Clash keeps the clock for both of you. For no clock, pick it in setup." If an earlier round of mine is
unplayed (`locked`), the card says "Play round 1 first" with a button to it.

**(b) Playing** (`running`). Built for one thumb and a system keyboard:

- Top strip (sticky): `LetterTile` size `lg` showing the letter (flips up on Start), `RoundTimer` (`md`,
  `totalMs` set, `warnAt` 10) and six pips. A pip is hollow (empty), filled (answer starts with the letter) or
  hatched (typed but off-letter). Tapping a pip jumps to that category.
- Middle: the current category card: "3 of 6", the category text in `font-display` (up to three lines), and
  under it a quiet hint line: empty when fine, "Needs to start with B" when the field is non-empty and
  off-letter, "Both words start with B: +1" when the alliteration bonus applies.
- Bottom, docked above the keyboard with `useKeyboardInset`: one `TextField` (label = the category text,
  `maxLength` 40, `autoCapitalize="sentences"`, `autoComplete="off"`, `autoCorrect="off"`,
  `spellCheck={false}`, `enterKeyHint="next"`), **Back** and **Next** icon buttons, and **Reel in**.
- Enter or **Next** stores the field and moves to the next category; after the sixth it moves to the first
  empty category, or stays if none is empty. The field keeps focus so the keyboard never closes.
- **Reel in** submits early. With fewer than six answers it asks once: "Reel in with 4 of 6?" (`confirmDialog`).
- At zero: inputs lock, "Time!" shows for 600 ms, the net is submitted (4.4).
- No clock: the timer shows its calm face with a **Done** pill that behaves as **Reel in**.
- A `WordToastHost` sits above the dock for the one-off toasts ("Sealed." on submit).

**(c) Sealed** (`sealed`, my net is in, the partner's is not). `SealedWaiting` from `word-duo-kit` with
`mine` = my six answers as a compact list (category, answer, off-letter and bonus glyphs) and `actions`:
**Play round n+1 now** when I have an unplayed round (otherwise **Practice round**), then **Write a category
of your own**. The kit fills the third slot. While the phase is `opening` (both nets exist, server has not
answered) the screen shows the shut curtain of face (d).

**(d) Reveal** (`reveal`). First the kit's `SealedRevealCard`: title "Round 2 · letter B", `left` = "6 of 6
in 58 s" for me, `right` = the same for the partner, `ready={round.phase === 'ready'}`; skipped when the
phase is `seen`. `onDone` calls `markSeen()` and shows the stepper:

- Header: "Category 3 of 6" with six step dots; back arrow steps back.
- The category text, large.
- Two answer cards side by side, mine on the left, each with `OwnerBadge`, the answer text (wraps to three
  lines), a star toggle, and small glyphs: off-letter ("doesn't start with B", struck through), blank
  ("slipped away"), bonus ("+1 all B").
- A relation line between the cards (4.8): "Same answer!" (exact), "These look the same" plus the link **Not
  the same** (stem), or the chip **Count as the same** (different, both present). If the partner has already
  made a mark: "Robin counted these as the same" plus my one undo link.
- Footer: secondary **Really?** and primary **Accept · next**. They apply to the partner's answer. When the
  partner's answer needs no verdict (blank, off-letter, or counted as the same) the footer is a single
  **Next**. On the sixth step the primary reads **Accept · finish**; after it a confirmation row shows my six
  verdicts with **Lock in verdicts** (writes `judged`) and **Change something**.
- Reloading resumes at the first category that needs a verdict and has none.

**(e) Round sheet** (`awaiting-verdicts`, `appeal`, `awaiting-appeal`, `final`). A six-row table: category
(one line, ellipsis; tap to expand), my answer and points, the partner's answer and points, and glyphs for
verdict, appeal, same and bonus. Under it the round totals. A banner on top depends on the phase:

| Phase | Banner | Actions |
|-------|--------|---------|
| `awaiting-verdicts` | "Robin hasn't judged yours yet. Points so far assume they all stand." | — |
| `appeal` | "Robin said Really? to 2 of yours. You have one appeal this round." | Tap a challenged row → sheet "Appeal 'Biscuit crumbs'?" with an optional plea field (60 characters, placeholder "Your case, briefly") and **Spend my appeal**. Below the table: **Let them go** |
| `awaiting-appeal` | "Waiting for Robin to answer your Really?" | Each row I challenged that is not appealed shows **Fine, I'll allow it** (withdraw) |
| `final` | "Round 2 is final." | Primary: **Play round 3**, **Reveal round 3**, or **Weigh the catch**, whichever is next |

An appealed answer shows an "Appeal" flag and the plea in quotes for both partners. Star toggles work on the
sheet too.

### 3.5 Finale (`/g/:gameId/final`)

Reached from **Weigh the catch** (which records rewards and stats, 7.1) or, afterwards, directly. If I have
not weighed this cast yet the route redirects to the Cast screen.

- Clash: both otters, totals counting up over 1.2 s, the verdict line ("Robin by three." / "Dead level."),
  a three-bar breakdown by round, and highlight chips: "Appeals spent: Sam 1 · Robin 2", "Really? count: Sam 1
  · Robin 4", "Matches: 3".
- Same Net: the headline "9 of 18 in the same net", the tier name (4.10), the combined total, the same
  breakdown and chips.
- Reward chips from the `wordMoment` results (first view only).
- "Keepers from this cast" (starred answers) and a link to review any round sheet.
- Buttons: **Cast again** (creates a new cast with the same style, clock and packs) and **Back to Quick Catch**.

### 3.6 Categories (`/cats`)

- **Packs**: a `ListRow` with a `Switch` per pack, showing icon, title, blurb and count. Shared by both
  partners (`useSpaceSetting`). The last enabled pack's switch is disabled with "Keep at least one pack on."
- Under the Us pack: a `Switch` **Our place**: "Include categories about a home you share." Default off.
- **Your own**: a `Switch` "Use our own categories" (default on), an add row (`TextField` "Something only you
  two would get" plus **Add**), and the list, newest first: text, author `OwnerBadge`, an on/off `Switch`,
  and a `Menu` with Edit (`promptDialog`) and Delete (`confirmDialog`). Rules in 4.15.
- Empty state for the list: "No categories of your own yet. Try: something that lives in our glovebox."
  Four tappable starter suggestions sit under the add row and prefill the field (6.3).

### 3.7 Keepers (`/keepers`)

Starred answers, newest first. Each card: the answer in `font-display`, the category, a small letter tile,
the author's `OwnerBadge` and the date. Actions: **Post to feed** (once; then the label "On the feed") and
remove star. Empty state: "No keepers yet. Star an answer during a reveal and it stays here."

### 3.8 Practice (`/practice`)

A pre-start card (clock choice 75 s | 2 min; my device calm mode replaces the clock with **Done**), then the
same playing face as 3.4 (b) with a letter and six categories drawn on the device (4.13). At the end a
self-marking sheet: six rows with my answer and a **Keep** toggle (on by default for on-letter answers,
locked off for blank or off-letter ones), the total, "Best so far: 9", and **Another round**. Nothing is
shared.

### 3.9 Home widget (`Widget.tsx`)

One line and one tap target, in this order of preference: "Round 2 is ready to reveal" · "Robin said Really?
Answer back" · "Your round is waiting" · "All in. Weigh the catch" · "Waiting for Robin" · "Cast a Quick
Catch". It reads only `games` and `sheets` (no sealed hooks) and links to the cast or the Lobby.

### 3.10 How-to sheet

`HowToSheet` with five steps (copy in 6.3): the letter and six categories; the clock and secret nets; Accept
or Really?; the appeal; Clash versus Same Net.

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Constant | Value |
|----------|-------|
| `ROUNDS` / `CATS` | 3 / 6 |
| `CLOCKS` | 75 (default), 120, 0 (no clock) seconds |
| `ANSWER_MAX` | 40 characters |
| `CLASH_UNIQUE` / `CLASH_SAME` | 2 / 0 |
| `NET_SAME` / `NET_DIFFERENT` | 3 / 1 |
| `BONUS_ALL_LETTER` | 1 |
| `APPEALS_PER_ROUND` | 1 |
| `PLEA_MAX` | 60 characters |
| `OPEN_CASTS_MAX` | 3 |
| `CUSTOM_MIN` / `CUSTOM_MAX_LEN` / `CUSTOM_MAX` | 3 / 60 characters / 200 categories |
| `CUSTOM_PER_CAST` | 3 (at most one per round) |
| `PACK_PER_ROUND_MAX` | 2 categories from one pack in a round, when three or more packs are on |
| `NET_CLEAR_AT` | 6 matches |
| `DRAFT_SAVE_MS` | 5000 |
| `GAME_V` / `CONTENT_VERSION` | 1 / 1 |

Maximum points: Clash 18 a round, 54 a cast; Same Net 24 a round, 72 a cast each.

### 4.2 Letters

Our own set of 20, drawn by weight without replacement. No q, u, v, x, y, z.

| Letter | a | b | c | d | e | f | g | h | i | j | k | l | m | n | o | p | r | s | t | w |
|--------|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Weight | 5 | 7 | 7 | 5 | 3 | 5 | 5 | 5 | 3 | 2 | 3 | 5 | 7 | 4 | 3 | 7 | 5 | 8 | 7 | 4 |

Weights sum to 100. `drawLetters(rng, avoid)` returns three distinct letters; `avoid` holds the letters of
the couple's most recent cast (open or finished) and is excluded first. Weighted pick: `r = rng.int(1, total)`
over the remaining letters in alphabetical order; subtract weights until `r <= 0`.

### 4.3 Creating a cast and drawing categories

Done once, on the creator's phone, when **Cast** is tapped (overview 3.5: generate once, store, share):

1. `gameId = newId()`; `seed = raftSeed('word-quick-catch', 'cast', gameId)`; `r = rng(seed)`.
2. `letters = drawLetters(r.fork('letters'), lettersOfMostRecentCast)`.
3. `rounds = drawCategories(pool, { letters, recent, members }, r.fork('cats'))`.
4. `db.set('word-quick-catch.games', gameId, GameDoc)` (plain write; works offline).

The stored cast holds the **text** of every category, so later edits, deletions and different app builds
never change a cast in progress.

`pool` = every built-in category whose pack is switched on for this cast, minus categories tagged `home`
unless **Our place** is on, plus (when "Your own" is on) every custom category with `on: true`.

`recent` = category ids used by earlier casts, newest cast first. `drawCategories`:

1. Exclude recent ids, dropping the oldest casts from the exclusion list until at least 36 candidates remain.
   With all packs on this means a category returns only after about 15 casts.
2. Custom quota: pick up to `CUSTOM_PER_CAST` non-excluded custom categories at random and assign them to
   different rounds.
3. For each round in order, fill the remaining slots with random candidates that are not already used in
   this cast, do not list the round's letter in `skip`, and do not break `PACK_PER_ROUND_MAX`. If a slot
   cannot be filled, relax the pack limit, then the `skip` rule, in that order.
4. Shuffle each round's six categories.
5. Resolve the token `{one}` in a category text to the display name of one partner chosen with `rng.pick`
   (independently per category). The resolved text is what gets stored.

`drawCategories` is pure and returns exactly 3 × 6 categories with no id repeated.

### 4.4 The clock, the run and reeling in

- The letter and categories of a round are not shown to me before I tap **Start** (honour system: they are
  in the shared cast document; the UI does not render them).
- **Start** writes my private run document (5) with `startedAt = now()` and
  `endsAt = secs > 0 ? startedAt + secs * 1000 : 0`, then shows the playing face. The effective `secs` is the
  cast's clock, except that in Same Net my device calm mode (`useCalmMode`) forces 0 for me only.
- The clock never pauses: not in the background, not offline, not on reload. `RoundTimer` runs on `endsAt`.
- Drafts: the six fields live in component state and are merged into the run document when I move between
  categories, when the page becomes hidden, and every `DRAFT_SAVE_MS` while there are unsaved changes. Every
  run write, merges included, passes `{ private: true }`, and draft saving stops for good before step 2 below:
  `db.merge` creates a missing document, so a late save after the delete would otherwise recreate the run as a
  **shared** document and show the partner my answers.
- **Reeling in** (button, timer `onExpire`, or the sweep below) runs `reelIn(drafts)`:
  1. Lock the inputs. `a = drafts.map(tidy)` (4.5); `ms = secs > 0 ? min(now() - startedAt, secs * 1000) :
     now() - startedAt`; `n` = number of non-empty answers.
  2. `await submit({ a, ms, n })` on the round's sealed hook. `DuoError('already-submitted')` counts as
     success (another device or the sweep got there first).
  3. `db.merge` my sheet: `played.<round> = now()`.
  4. `db.del` the run document.
  5. Notifications per 7.2 (clear "cast", send "reveal is ready" when `completedPair`).
- **Sweep.** On Lobby and Cast screen mount, for each of my run documents with `endsAt > 0` and
  `now() > endsAt + ROUND_GRACE_MS` (3 s, from `word-play-kit`) whose round has no result from me, a headless
  `RunSweeper` component mounts that round's sealed hook and calls `reelIn(run.draft)` once the hook has
  loaded. The grace keeps the sweep from racing a playing screen that is submitting at zero.
- A run with `endsAt === 0` is never swept; its draft waits for me.
- Opening a round whose run exists and has not expired resumes the playing face with the saved draft.

### 4.5 Answer rules (pure, `logic/answers.ts`)

Nothing is dictionary-checked (overview 3.1, last bullet).

- `tidy(raw)`: trim, collapse runs of whitespace to one space, cut to `ANSWER_MAX` characters. This is what
  is stored and shown; case and accents are kept as typed.
- `clean(text)`: lowercase, Unicode NFD with combining marks removed, then the letters NFD leaves whole are
  mapped (`æ` ae, `œ` oe, `ø` o, `ł` l, `đ` d, `ß` ss), `&` replaced by ` and `.
- `stripArticle(clean)`: remove one leading `a `, `an ` or `the ` (the article must be followed by a space
  and at least one more letter or digit). Otherwise unchanged.
- `lead(text)`: the first character of `stripArticle(clean(text))` that is a–z or 0–9, or `''`.
- `onLetter(text, letter)`: `lead(text) === letter`.
- `present(text, letter)`: `text !== ''` and `onLetter`.
- `allLetter(text, letter)`: split `stripArticle(clean(text))` on whitespace and hyphens, keep the parts that
  contain a letter or digit; true when there are two or more parts and every part's first a–z or 0–9
  character is the letter.
- `squash(text)`: `stripArticle(clean(text))` with everything except a–z and 0–9 removed.
- `fold(key)`: for keys of four or more characters: a final `ies` becomes `y` (five or more characters);
  else a final `es` is dropped after `ss`, `sh`, `ch`, `x` or `z`; else a final `s` is dropped unless the key
  ends in `ss`, `us` or `is`.
- `relation(a, b, stem = sharesStem)`, for two present answers:
  `exact` when `squash(a) === squash(b)`; else `stem` when `fold(squash(a)) === fold(squash(b))`, or both
  squashed keys are a–z only, at least three letters long, and `stem(ka, kb)` is true (`sharesStem` from
  `word-kit`); else `different`.

Fixtures (letter in brackets):

| Input | Result |
|-------|--------|
| `"  the   Big bang "` [b] | tidy `"the Big bang"`, on-letter, all-letter bonus |
| `"The Hague"` [t] | off-letter (it is an H answer) |
| `"An"` [a] | on-letter (nothing follows the article, so it is not stripped) |
| `"Éclair"` [e] | on-letter |
| `"'Bob's'"` [b] | on-letter |
| `"7 seas"` [s] | off-letter |
| `"Ping-pong"` [p] | all-letter bonus (hyphen splits) |
| `"Bed and breakfast"` [b] | on-letter, no bonus |
| `"Ice cream"` / `"ice-creams"` | `stem` (squash differs, fold equal) |
| `"salt & pepper"` / `"Salt and Pepper"` | `exact` |
| `"Glass"` / `"Glasses"` | `stem` |
| `"Bus"` / `"Buses"` | `stem`, through `sharesStem` only (folding gives `bus` and `buse`); `different` with a stem function that returns false |
| `"Øresund"` [o] | on-letter |

### 4.6 Sealing and the reveal

- Each net is one result in `useSealedRound<NetResult>('word-quick-catch', gameId + '.' + n,
  { sealing: 'strict', notify: false })`. No `closesAt`: rounds never expire.
- Before both nets exist I know only that the partner's result exists (`theirDone`). Their answers, count
  and time are unreadable on my phone, by the server's rule.
- Once both exist the server unlocks both. `round.phase` goes `opening` → `ready` → (after `markSeen`) `seen`.
- A round is **revealed** when both results are readable on this phone.

### 4.7 Verdicts

- During the stepper I give each of the partner's answers that needs one a verdict: `ok` or `really`.
  An answer needs a verdict when it is present and the pair is not counted as the same (4.8).
- Verdicts are written to my sheet as I go (`verdicts.<round>.<cat>`), so the stepper survives a reload.
  I can change any verdict freely until I tap **Lock in verdicts**, which writes `judged.<round> = now()`.
- After locking: a missing verdict means `ok`. I may still change `really` to `ok` ("Fine, I'll allow it")
  for an answer that has not been appealed, until the round is final. I may never change `ok` to `really`.
- I cannot say Really? to an answer counted as the same as my own.

### 4.8 The same or not the same

For a category where both answers are present, `relation` gives `exact`, `stem` or `different`.

- `exact`: always the same. Nothing to tap.
- `stem`: the same by default. Either partner may tap **Not the same** (mark `split`).
- `different`: not the same by default. Either partner may tap **Count as the same** (mark `same`).
- A mark takes effect at once for both. The partner who did **not** make it may undo it, once ("Actually,
  they're different" / "Actually, they're the same"). An undone mark is spent: the default applies and no
  further mark can be made on that category. This bounds every disagreement to two taps and lets neither
  partner force a match.
- Marks can be made or undone from the reveal until the round is final.

`effectiveSame = mark && !mark.undoneBy ? mark.state === 'same' : relation !== 'different'`.

When a pair is the same, both answers are valid and any verdict on them is ignored.

### 4.9 Appeals

- After the partner has locked verdicts, my **standing challenges** in a round are my present answers that
  are not counted as the same and carry the partner's `really`.
- I have one appeal a round. Spending it on a standing challenge makes that answer valid. It needs nobody's
  agreement: that is the point. An optional plea of up to 60 characters is shown to both.
- **Let them go** records that I am not appealing (`cat: -1`; never `null`, because a merge patch removes keys
  set to `null`).
- An appeal choice is final. If the partner withdraws the challenge I appealed, the appeal stays spent.
- With no standing challenges there is nothing to do and nothing is written.

### 4.10 Scoring (pure, `logic/score.ts`)

For member `m`, partner `p`, category `c`, evaluated in this order:

1. `present_m` per 4.5. Not present: 0 points, stop.
2. `same` per 4.8 (requires both present).
3. If not `same`: `challenged_m` = the partner has locked verdicts and their verdict on `c` is `really`;
   `appealed_m` = my appeal for the round names `c`; `valid_m = !challenged_m || appealed_m`.
   If `same`: `valid_m = true`.
4. Base points:

   | | Same as partner's | Valid, not the same (or partner has no present answer) | Not valid |
   |---|---|---|---|
   | **Clash** | 0 | 2 | 0 |
   | **Same Net** | 3 | 1 | 0 |

5. Bonus: `+1` when base points are above 0 and `allLetter` is true. So in Clash a matching pair earns no
   bonus; in Same Net it can.
6. `matches` for the round = number of categories where `same` is true.

`scoreRound` also returns `provisional: true` while either partner has not locked verdicts or has an
unresolved standing challenge. Provisional points treat unjudged answers as valid.

Worked example, letter B:

| Category | Sam | Robin | What happens | Clash S / R | Same Net S / R |
|----------|-----|-------|--------------|-------------|----------------|
| something you'd put on toast | Butter | butter | exact | 0 / 0 | 3 / 3 |
| a terrible name for a boat | Bobbing Betty | Bathtub | different; Sam all-B | 3 / 2 | 2 / 1 |
| a sound that means home | Boiling kettle | (blank) | Sam alone | 2 / 0 | 1 / 0 |
| a verb for how something moves | Bounce | Bouncing | stem, left as the same | 0 / 0 | 3 / 3 |
| something at the bottom of a bag | Biscuit crumbs | Bus pass | Robin says Really? to Sam; Sam appeals | 2 / 2 | 1 / 1 |
| a made-up job title | Chief Biscuit Officer | Bubble inspector | Sam off-letter | 0 / 2 | 0 / 1 |
| **Round** | | | 2 matches | **7 / 6** | **10 / 9** |

Cast results:

- **Clash**: total = sum of round points. Higher total wins. Equal totals are a draw: there is no
  tie-break, a draw is a good ending here.
- **Same Net**: `matches` over the cast (0 to 18) names a tier; the combined total is shown beside it.

  | Matches | 0–2 | 3–5 | 6–9 | 10–13 | 14–18 |
  |---------|-----|-----|-----|-------|-------|
  | Tier | Different tides | Nibbles | Good haul | Same current | One brain |

  The cast counts as a co-op clear when `matches >= NET_CLEAR_AT`.
- A **sweep** is a round with six matches (either style).

### 4.11 Round phases, next action, and wrapping up

"Played" means the member's sealed result for the round exists (`myDone` / `theirDone`; a locked document
counts) **or** their sheet has `played.<round>`. If my result exists but my sheet lacks the stamp (the app died
between steps 2 and 3 of 4.4), the Lobby or Cast screen writes the stamp and deletes the leftover run document.

`roundPhase(me, n)` (pure, `logic/phase.ts`), first match wins:

| # | Condition | Phase |
|---|-----------|-------|
| 1 | I have not played round `n` and an earlier round of mine is unplayed | `locked` |
| 2 | I have not played and my run document exists | `running` |
| 3 | I have not played | `ready` |
| 4 | The partner has not played | `sealed` |
| 5 | Both played, the partner's net is not readable yet | `opening` |
| 6 | I have not locked verdicts | `reveal` |
| 7 | The partner has not locked verdicts | `awaiting-verdicts` |
| 8 | I have a standing challenge and no appeal choice | `appeal` |
| 9 | The partner has a standing challenge and no appeal choice | `awaiting-appeal` |
| 10 | otherwise | `final` |

Round `n` is **final** when its phase is `final` for both partners (the function is symmetric from row 5 on,
apart from the order of 6–9).

`nextAction(me, cast)` scans rounds 1 to 3 and returns the first of, in this priority: `reveal` (any round
in `reveal`), `appeal`, `running`, `play` (lowest round in `ready`), `weigh` (cast `done`, not weighed by me),
`wait` (with the reason taken from the lowest round that is not final), `none` (weighed).

**Wrapping up.** When a phone sees an open cast with all three rounds final, it computes `GameFinal` with
`scoreGame` and writes it with `db.update` (compare-and-set): only if `status === 'open'`, set
`status: 'done'`, `final`, `doneAt = now()`. The phone whose write wins sends the "catch is in" inbox item
(7.2). Offline: retried on the next Lobby or Cast screen mount; until then the cast shows "All in. Go online
to weigh the catch." From the moment all rounds are final on a phone, that phone offers no more verdict,
mark or appeal edits. Once `final` is stored it is the only source of truth for totals; edits that arrive
later from an offline phone are ignored.

**Weighing.** **Weigh the catch** is enabled only for a `done` cast. Its handler calls the `wordMoment`
sequence in 7.1, merges `weighed = now()` into my sheet, clears the "catch is in" inbox item and opens the
Finale.

### 4.12 Limits and letting a cast go

- At most `OPEN_CASTS_MAX` open casts, checked against the local cache when creating. Two phones may slip
  past it at the same moment; a fourth cast is harmless and is allowed to finish.
- Either partner may **Let this cast go** from the Cast screen menu after `confirmDialog` ("Let this cast
  go? Nobody scores and it leaves your list."). `db.update`: only if `status === 'open'`, set
  `status: 'dropped'`, `droppedBy`, `droppedAt`. Needs the server. Dropped casts are hidden everywhere except
  by direct URL. No reward, no stat, no notification, no feed post.
- There is no expiry and no forced finish in v1.

### 4.13 Practice

`seed = raftSeed('word-quick-catch', 'practice', newId())`, one letter from `drawLetters`, six categories
from `drawCategories` with one round, my current pack settings, no `recent` list. Nothing is stored except
my best: score = kept answers + all-letter bonuses on kept answers (0 to 12);
`useMySetting('word-quick-catch.practiceBest')` is raised when beaten. Leaving the screen mid-round discards
the round. Practice never calls `wordMoment`.

### 4.14 Keepers

Either partner may star any answer of a revealed round, their own or the partner's. One star document per
answer (5); a second tap by either partner removes it. **Post to feed** on a keeper posts once per answer
(7.3) and merges `posted = now()`. Stars are independent of scoring and remain after a cast is dropped.

### 4.15 Custom categories

- One document per category in `word-quick-catch.cats` (5). Either partner may add, edit, switch off or
  delete any of them.
- Text is `tidy`-ed with a 60-character limit; fewer than `CUSTOM_MIN` characters is rejected ("A little
  longer?"). A text whose `squash` equals an existing custom category's is rejected ("Already in your pack.").
- No moderation and no checks beyond length: it is the couple's own space.
- At `CUSTOM_MAX` the add row is replaced by "That's 200. Retire one to add another."
- Custom categories take part in draws when "Use our own categories" is on and their own switch is on.

### 4.16 Edge cases

| Case | Behaviour |
|------|-----------|
| Every answer blank | The net is still submitted; the round reveals and scores 0 for that partner |
| Both partners blank in a category | No verdict, no mark, 0 / 0, stepper shows a single **Next** |
| Non-Latin or emoji-only answer | Stored and shown; off-letter (0 points) because no leading a–z matches |
| Mark made on a challenged answer | The pair is the same, so the challenge is ignored while the mark stands |
| Challenge withdrawn while the author appeals it | Both writes land; the answer is valid; the appeal stays spent |
| Second device of the same partner | Run, sheet and results sync; a net can be submitted once (`already-submitted` is treated as done) |
| Category deleted or edited mid-cast | The cast keeps its stored text |
| Partner renames themselves | `{one}` texts keep the name stored at creation |
| Server clock differs from the phone | All times use `now()` |
| Cast created before the partner joined | Not possible: creating needs a partner |

---

## 5. Data model

All collections are prefixed `word-quick-catch.`. Times are server milliseconds from `now()`.

```ts
type MemberId = string;
type Style = 'clash' | 'net';
type Clock = 75 | 120 | 0;
type PackId = 'everyday' | 'food' | 'out' | 'cozy' | 'silly' | 'words' | 'us';
type RoundNo = '1' | '2' | '3';

// games / <gameId = newId()>          shared · created with a plain set by the creator ·
//                                     status changes only through db.update (compare-and-set)
interface GameDoc {
  v: 1; style: Style; secs: Clock;
  by: MemberId; at: number; players: [MemberId, MemberId];       // creator first
  seed: number; contentVersion: number;
  packs: PackId[]; custom: boolean; home: boolean;                // the setup, kept for "Cast again"
  rounds: RoundDef[];                                             // exactly 3
  status: 'open' | 'done' | 'dropped';
  final?: GameFinal; doneAt?: number;
  droppedBy?: MemberId; droppedAt?: number;
}
interface RoundDef { letter: string; cats: { id: string; text: string; pack: PackId | 'custom' }[] }  // 6
interface GameFinal {
  totals: Record<MemberId, number>;
  byRound: Record<MemberId, number>[];          // 3 entries
  matches: number;                              // 0..18
  sweeps: number[];                             // round numbers with six matches
  reallys: Record<MemberId, number>;            // challenges made by each member that stood at lock-in
  appeals: Record<MemberId, number>;            // appeals spent
  winner: MemberId | 'draw' | null;             // null for Same Net
  tier?: 0 | 1 | 2 | 3 | 4;                     // Same Net only
}

// sealed / r.<gameId>.<n>.<memberId>   owned and written by word-duo-kit (strict: platform-sealed with
//                                      seal key '<gameId>.<n>'); this module passes the payload only
interface NetResult { a: string[] /* 6, tidy text, '' = blank */; ms: number; n: number }

// runs / <gameId>.<n>.<memberId>       PRIVATE ({ private: true } on create) · plain writes ·
//                                      deleted after the net is submitted; every write passes private: true
interface RunDoc { v: 1; game: string; round: number; startedAt: number; endsAt: number /* 0 = no clock */;
  draft: string[] /* 6 */; at: number }

// sheets / <gameId>.<memberId>         shared · written only by that member · nested merge patches;
//                                      created by the first merge, so every patch carries v, game and by
interface SheetDoc {
  v: 1; game: string; by: MemberId;
  played?: Partial<Record<RoundNo, number>>;                                  // when I submitted
  verdicts?: Partial<Record<RoundNo, Record<string /* '0'..'5' */, 'ok' | 'really'>>>;  // MY verdicts on
                                                                              // my partner's answers
  judged?: Partial<Record<RoundNo, number>>;                                  // when I locked them
  appeals?: Partial<Record<RoundNo, { cat: number /* 0..5, or -1 = let them go */;
                                                  note?: string; at: number }>>;
  weighed?: number;
}

// marks / <gameId>                     shared · both partners write · one nested key per category
interface MarksDoc {
  v: 1;
  m: Record<string /* '<n>.<cat>' */, {
    state: 'same' | 'split'; by: MemberId; at: number; undoneBy?: MemberId; undoneAt?: number }>;
}

// stars / <gameId>.<n>.<cat>.<authorId>   shared · plain set and delete
interface StarDoc { v: 1; game: string; round: number; cat: number; catText: string; letter: string;
  answer: string; author: MemberId; by: MemberId; at: number; posted?: number }

// cats / <newId()>                     shared · plain writes (set, merge, delete)
interface CustomCatDoc { v: 1; text: string; by: MemberId; at: number; on: boolean; editedAt?: number }
```

Settings (platform services, not collections):

| Key | Scope | Shape | Default |
|-----|-------|-------|---------|
| `word-quick-catch.packs` | `useSpaceSetting` | `Record<PackId, boolean>` | all true |
| `word-quick-catch.home` | `useSpaceSetting` | `boolean` | false |
| `word-quick-catch.custom` | `useSpaceSetting` | `boolean` | true |
| `word-quick-catch.setup` | `useMySetting` | `{ style: Style; secs: Clock }` | Clash, 75 |
| `word-quick-catch.practiceBest` | `useMySetting` | `number` | 0 |

Access rules:

| Kind | Documents |
|------|-----------|
| Platform-sealed | `sealed/r.*` until both partners' nets for that round exist (through `word-duo-kit`) |
| Private to the author | `runs/*` (drafts and start time), for their whole short life |
| Compare-and-set (needs the server) | `games/*` status `open` → `done` (wrap) and `open` → `dropped` |
| Plain optimistic writes | Creating a cast, runs, sheets, marks, stars, custom categories, settings |
| Ephemeral channel traffic | None in v1 |

Why this is conflict-free: a sheet has one writer; `marks` uses one nested key per category and both
partners can only ever write the same flip of the default before an undo; `games` changes after creation
only through compare-and-set.

Answer text exists in exactly three places: the sealed result, my own private run draft, and star documents
(written only after the reveal). Sheets and marks never contain answer text, so nothing leaks before a
reveal.

Id budget: `newId()` is 18 characters, so the sealed round id `<gameId>.<n>` is 20 (kit limit 40), and with
12-character member ids every document id here is far below the platform's 80.

Growth: a finished cast leaves 1 cast document (about 1.6 KB), 2 sheets, 0 or 1 marks document and 6 sealed
results: about 10 small documents. Three casts a week for a year is about 1,500 documents. No sharding in v1.

---

## 6. Content needed

### 6.1 Category packs (`data/packs.ts`, lazy-imported)

At least **310 original categories** in seven packs. Every one is freshly written for this app.

| Pack id | Title | Count | Flavour |
|---------|-------|-------|---------|
| `everyday` | Everyday | 60 | Objects, habits, small annoyances, things around any home or bag |
| `food` | Food and Drink | 45 | Food, cooking, snacks, drinks in general. Nothing that assumes alcohol or a particular diet |
| `out` | Out and About | 45 | Travel, weather, streets, nature, shops, journeys |
| `cozy` | Cozy | 40 | Comfort, quiet evenings, small pleasures |
| `silly` | Silly | 45 | Absurd premises, otters, bad ideas, invented things |
| `words` | Words and Sounds | 35 | Kinds of word, sounds, phrases, things to say |
| `us` | Us | 40 | About the two of you. At most 12 tagged `home`; at least 8 using `{one}` |

```ts
export interface PackDef { id: PackId; title: string; blurb: string; icon: string /* lucide icon name */ }
export interface CatDef {
  id: string;        // pack prefix + three digits, e.g. 'ev012', 'fd003', 'us021'. Never reused or renumbered
  t: string;         // the category text; may contain '{one}' (Us pack only)
  skip?: string;     // letters of the 20 for which it is too hard, at most four, e.g. 'ejk'
  tag?: 'home';      // Us pack only: assumes a shared home
}
export const PACKS: readonly PackDef[];
export const CATS: Readonly<Record<PackId, readonly CatDef[]>>;
export const CONTENT_VERSION = 1;
```

Writing rules:

- A noun phrase that reads naturally under "Starting with B:". Lowercase first letter, no full stop, at most
  48 characters.
- **Open.** At least three reasonable answers for at least 16 of the 20 letters. List the exceptions in
  `skip` (at most four); if there are more, rewrite the category. No category with one correct answer, and
  none that needs a brand name, a specific show, book or song, or specialist knowledge.
- **Arguable on purpose.** The best categories invite a raised eyebrow: "a reason to be five minutes late".
- **Inclusive.** No assumptions about gender, marriage, children, religion, drinking, income, bodies, jobs or
  living together (the `home` tag is the one opt-in). Nothing about exes, money trouble, illness or death.
- **PG-13.** Playful, never crude. What the couple types is their own business.
- No currency words (shell, pearl) and no real people or trademarks.
- `{one}` becomes one partner's display name, so the text must work for anyone: "something {one} would pack
  first", never a phrase that needs a pronoun.

Examples (original; the builder writes the full set in this voice):

| Pack | Examples |
|------|----------|
| Everyday | something you'd find at the bottom of a bag · a reason to be five minutes late · something with a zip · a thing that only gets noticed when it stops working · a chore that is secretly satisfying · something kept "just in case" · a thing people lose and blame on someone else |
| Food and Drink | something you'd put on toast · a food that is better the next day · a snack for a long journey · something that should never go in a sandwich · a soup, real or wishful · a pizza topping worth arguing about |
| Out and About | something you'd see from a train window · a thing to pack for a weekend away · a place to shelter from the rain · something you'd spot on a beach walk · a reason to pull over · something at a fair or festival |
| Cozy | something that belongs on a sofa · a sound that means home · a good thing to do while it rains · something warm to hold · a film-night essential · a smell worth waking up for |
| Silly | a terrible name for a boat · something an otter should not be trusted with · a superpower that is barely useful · an excuse a cat would give · a made-up job title · a pet name for a houseplant · the wrong thing to shout in a library |
| Words and Sounds | a word that is fun to say · a verb for how something moves · a sound, spelled out · a word you'd find on a warning sign · an adjective for today's weather · a two-word phrase |
| Us | a place we have been together · something {one} would pack first · a thing we would both order · something we keep meaning to do · a word {one} says a lot · a good name for our imaginary boat · something in our kitchen (`home`) · something on our street (`home`) |

### 6.2 Custom starter suggestions

Eight short prompts shown four at a time under the add row, rotating by Raft day: "something that lives in
our glovebox" · "a snack only one of us likes" · "a place we argue about directions to" · "something we
quote at each other" · "a name we would give a pet" · "something we always forget to buy" · "a thing we
are weirdly competitive about" · "a holiday we still talk about".

### 6.3 Copy (`data/strings.ts`, about 70 strings)

Tone: warm, brief, a little dry; the app is on the couple's side, never the referee. `{p}` partner, `{me}`
me, `{L}` the letter in capitals. Never mention how long anyone took or whether a clock ran out.

| Group | Count | Examples |
|-------|-------|----------|
| Pre-start | 6 | "Round {n} of 3" · "75 seconds. The clock keeps running if you leave." · "{p}'s net is already sealed." |
| Playing hints | 5 | "Needs to start with {L}" · "Both words start with {L}: +1" · "Time!" · "Sealed." |
| Reveal relations | 8 | "Same answer!" · "These look the same" · "Count as the same" · "{p} counted these as the same" · "Actually, they're different" |
| Verdicts | 8 | "Accept" · "Really?" · "Fine, I'll allow it" · "Slipped away" (blank) · "Doesn't start with {L}" |
| Appeals | 8 | "{p} said Really? to {k} of yours. You have one appeal this round." · "Spend my appeal" · "Let them go" · "Appealed. It stands." |
| Clash verdict lines | 8 | "{w} by {d}." · "{w} by a whisker." (d = 1) · "Dead level. Paws held." · "A landslide for {w}." (d ≥ 15) |
| Same Net lines | 10 | Tier names (4.10) and one line each: "Different tides: you two contain multitudes." · "One brain: suspicious, honestly." |
| Sweep | 3 | "Six for six. Are you two sharing a notebook?" · (Clash) "Six identical answers. Nobody scores. Beautiful." |
| Waiting reasons | 6 | "Waiting for {p} to play round {n}" · "Waiting for {p} to judge round {n}" · "Waiting for {p} to answer your Really?" |
| Empty and error | 8 | "Nothing in the net yet" · "This cast has drifted off" · "Unsealing needs a moment online." · "All in. Go online to weigh the catch." |
| How-to steps | 5 | "One letter, six categories. Every answer starts with that letter. 'A', 'an' and 'the' at the front don't count." · "You each get 75 seconds, whenever you like. Your answers stay secret until you have both played." · "Then you judge each other: Accept, or a raised eyebrow and Really?" · "A Really? scores nothing, unless you spend your one appeal for the round. Appeals always win." · "Clash pays you for different answers. Same Net pays you for matching ones. Two or more words all on the letter earn a bonus." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and stats (all through `wordMoment`; this module never passes amounts)

Called once per partner per cast, from the **Weigh the catch** handler, in this order (`F` = `game.final`):

| # | Call | When |
|---|------|------|
| 1 | `{ type: 'finished', ref: gameId, mode: 'versus', outcome: 'win' \| 'loss' \| 'draw', score: F.totals[me] }` | Clash |
| 1 | `{ type: 'finished', ref: gameId, mode: 'coop', outcome: F.matches >= 6 ? 'clear' : 'miss', score: F.totals[me] + F.totals[partner] }` | Same Net |
| 2 | `{ type: 'together', ref: 'day.' + raftDayKey(game.doneAt), reason: 'cast' }` | Only when the outcome was `win`, `loss` or `miss` (a draw or a clear already includes the kit's together reward). At most one such Pearl per Raft day, by the ref |
| 3 | `{ type: 'best', key: 'clash', value: F.totals[me], higherIsBetter: true }` or `{ type: 'best', key: 'net', value: F.matches, higherIsBetter: true }` | Always |
| 4 | Milestones from 7.3 | When they apply |

Effect with the kit's table: every finished cast pays each partner the finish reward; a Clash win adds the
win bonus; a draw or a Same Net clear pays both the bonus and a Pearl; a loss pays the same finish reward as a
win minus the bonus. Practice, stars, custom categories and dropped casts pay nothing.

Stats recorded by the kit: plays, wins, losses and draws per member with head-to-head for Clash; `done` for Same
Net. The platform's `bestScore` mixes both styles (Clash totals and Same Net sums), so never show it: the best
Clash total is derived per style, like the rest. The Tally card derives everything else from `final` in cast documents (matches, best
Same Net, "Really?" counts, appeals spent).

### 7.2 Notifications (`notify.partner`, feature `word-quick-catch`; inbox now, push later)

`K` = `'word-quick-catch:' + gameId`; `<to>` = the recipient's member id. One key per kind per cast and
recipient, so each kind is a single inbox item. The recipient id must be in the key: `notify.clear(key)` removes
that key from **both** inboxes, and reveal and appeal items travel in both directions within one cast, so a
shared key would let one partner's clear delete the other's unread item. Every clearing condition below is
checked in the handler that satisfies it and again when the Lobby or Cast screen mounts.

| Trigger | To | `kind` | Key | Title / body | Link | Cleared by the recipient's phone when |
|---------|----|--------|-----|--------------|------|----------------------------------------|
| Cast created | partner | `turn` | `K:play:<to>` | "{me} cast a Quick Catch" / "Three rounds of {style}. Play your half whenever." | cast | they submit any net in that cast |
| A sealed pair completes (the second finisher's `reelIn`) | first finisher | `info` | `K:reveal:<to>` | "A reveal is ready" / "Round {n} with {me}" | round | no round of that cast is in `reveal` for them |
| I lock verdicts with at least one Really? | partner | `turn` | `K:appeal:<to>` | "{me} raised an eyebrow" / "{k} of your round {n} answers got a Really? You have one appeal." | round | they have no round in `appeal` in that cast |
| Cast wrapped | the partner whose phone did not write the wrap | `info` | `K:done:<to>` | "The catch is in" / "Your Quick Catch with {me} is ready to weigh." | cast | they weigh it |

Never sent: "your partner played a round", anything about time taken or a clock running out, reminders about
an unplayed cast, anything when a cast is let go. There is no nudge button.

### 7.3 Activity feed (each at most once; through `wordMoment` `milestone`)

| Moment | Key | Text (predicate, ≤ 90 characters) | Together |
|--------|-----|-----------------------------------|----------|
| A sweep in Same Net | `sweep.<gameId>.<n>` | "wrote the same six answers in a round of Quick Catch" | yes |
| A sweep in Clash | `sweep.<gameId>.<n>` | "wrote the same six answers in Clash and scored nothing at all" | yes |
| A Clash draw | (posted by the kit) | "finished dead level in Quick Catch" | yes |
| Casts finished: 10, 25, 50, 100 | `casts.<count>` | "finished Quick Catch number 25" | yes |
| A keeper posted by hand | `keeper.<starId>` | `keeperFeedText(star)`: "kept 'Bobbing Betty' as a terrible name for a boat" | no |

`keeperFeedText` (pure): `kept '<answer>' as <category text>`; if longer than 90 characters, shorten the
category with an ellipsis first, then the answer. Routine results are never posted.

Together posts are shown as "You two ...", so their texts must read naturally after both "You two" and a name (no
"their"). For the cast milestones, `count` is this cast's position among all `done` casts ordered by `doneAt`
then id, not the total at the moment of weighing, so both phones agree and no milestone is skipped when casts
are weighed out of order.

### 7.4 Tracked

Per member (platform stats): plays, Clash wins / losses / draws. Per Raft (derived from `final`): best Clash total
per partner, casts finished, total matches, best Same Net, sweeps, "Really?" made per partner, appeals spent per partner,
keepers count, days both played (kit tally).

---

## 8. Juice and delight

All sound and haptics through `@/core/fx` and `wordFx`; all motion honours `useReducedMotion()`.

- **Start**: the face-down tile flips to the letter (`sfx.play('flip')`, `haptics.medium()`), the six pips
  drop in one by one (40 ms apart).
- **Typing**: a pip fills with a small ripple when its answer first becomes on-letter (`wordFx.accept`);
  the bonus hint slides in with `sfx.play('pop')` the first time an answer earns it.
- **Clock**: `RoundTimer`'s tide line, ticks and haptics for the last 10 seconds. At zero the card dips under
  a wave wipe and "Time!" lands with `sfx.play('whoosh')`.
- **Sealed**: my six answers fold into a little net that an otter tucks under a rock (`SealedWaiting`'s own
  art), with `sfx.play('place')`.
- **Reveal step**: my answer slides in from the left, the partner's from the right 250 ms later
  (`sfx.play('slide')`).
  - Same answer in Same Net: the two cards bump together and glow, `sfx.play('match')`, a small
    `celebrate('hearts')` on a sweep only.
  - Same answer in Clash: the cards bonk and bounce apart with a wobble, `sfx.play('fail', { volume: 0.5 })`,
    both otters look sheepish.
  - **Really?**: my otter avatar raises one eyebrow and the partner's card tilts 4 degrees,
    `sfx.tone(330, 0.12)` then `sfx.tone(440, 0.18)` (a rising "hm?"), `haptics.light()`.
- **Appeal**: a small flag plants on the answer, the tilt straightens, `sfx.play('success')`.
- **Fine, I'll allow it**: the eyebrow drops, `sfx.play('pop')`.
- **Star**: the star pops and a tiny sparkle rises (`floatText('kept', el)`).
- **Finale**: totals count up with `sfx.play('tick')` every few points; Clash win → `celebrate('confetti')`
  and `sfx.play('win')` for the winner, a gentle `sfx.play('success')` for the other; draw → the two otters
  hold paws and `celebrate('hearts')`; Same Net → the tier name stamps in, `celebrate('stars')` from Good
  haul upwards.
- Otter cameos use `OtterAvatar` moods: `worried` for the sheepish bonk, `love` for a draw or sweep, `excited`
  for the Clash winner, `happy` for the finale otherwise, `calm` elsewhere. There is no eyebrow mood, so the
  raised eyebrow is a small SVG overlay drawn in this module.

---

## 9. Accessibility and settings

- The answer field is a real labelled `TextField`; its label is the category text and its description is
  the hint line. Pips are buttons labelled "Category 3: answered" / "empty" / "doesn't start with B".
- State is never colour alone: pips differ by fill pattern, verdicts carry an icon and a word, partners are
  identified by `OwnerBadge` (colour, initial and pattern).
- `RoundTimer` announces 1 minute, 30 seconds, 10 seconds and Time through its live region. "Time!" and
  "Sealed." are announced politely.
- Reveal cards are read as "Your answer: Bobbing Betty. Robin's answer: Bathtub. Different." Verdict buttons
  are labelled "Accept Robin's answer Bathtub" and "Say Really? to Robin's answer Bathtub".
- Slower typists and switch or voice-input users: the **2 min** and **No clock** options apply to both
  partners so a cast stays fair; calm mode covers Same Net and Practice per device.
- Text scales to 200%: the category card scrolls inside itself; the dock stays fixed; answer cards stack
  vertically instead of side by side when either would be narrower than 140 px.
- Reduced motion: slides, flips, tilts and count-ups become fades and instant values; no confetti.
- Targets are at least 44 px; everything in the reveal and round sheet is reachable in the lower two thirds.
- Both themes; semantic tokens only.

Settings sheet (Lobby header): default clock (`SegmentedControl`, my setting), `WordPrefsSection` (calm mode;
the keyboard-layout and trace rows are harmless here), `DuoSettings` (Raft day, skip reveal countdown), and
a link to Categories. Sound, haptics and reduced motion are device preferences owned by the platform.

---

## 10. Acceptance checklist

1. **Two phones, Clash, end to end.** A casts a Clash game with the 75 s clock; B gets one inbox item. A
   starts round 1, types six answers and reels in; B's phone shows "A has played round 1" and no answer
   text anywhere (cast screen, round screen, exported documents). B plays round 1; both phones open the
   reveal within about a second; A gets one "reveal is ready" item.
2. In that reveal B says Really? to one of A's answers and locks verdicts; A sees the `appeal` banner,
   appeals with a plea, and both phones show the answer as valid with the plea; the round becomes final on
   both.
   When both partners hold an unread reveal or appeal item for the same cast, one clearing theirs leaves the
   other's in place.
3. Both finish rounds 2 and 3; one phone wraps the cast (`status: 'done'` written exactly once under a
   simultaneous attempt); both tap **Weigh the catch**; totals on both phones equal `scoreGame` on the same
   documents; the winner gets the win bonus once, both get the finish reward once, and weighing again grants
   nothing.
4. **Same Net**: identical answers score 3 each, different valid answers 1, the finale shows matches out of
   18 and the tier; six or more matches records a co-op clear for both.
5. Scoring matches the worked example in 4.10 exactly for both styles (unit test).
6. Answer rules match every fixture row in 4.5 (unit test), including article stripping, accents, hyphens
   and the three relations.
7. **Count as the same** by one partner takes effect on both phones; the other partner can undo it once;
   after the undo no control for that category remains. **Not the same** behaves the same way on a stem
   match. An exact match offers no control.
8. One appeal a round: after spending it, other challenged rows offer nothing; **Let them go** settles the
   round, and is still settled after both phones reload; an appeal choice cannot be changed.
9. **Fine, I'll allow it** turns a Really? into an accept until the round is final and is never offered for
   an appealed answer; an accept can never become a Really? after lock-in.
10. The clock does not pause: start a round, background the app for 20 s, return, and the timer has lost 20
    s. Kill the app mid-round, reopen after the end time, and the saved draft is submitted automatically
    once; reopen before the end time and the round resumes with the draft. At no point does the partner's
    phone hold a `runs` document of mine, including after the net is submitted.
11. A No-clock cast shows no countdown for either partner and submits only on **Done**. In Same Net, a
    device with calm mode on has no clock while the partner's device keeps it.
12. I can play all three rounds before my partner plays any; each seals; the waiting panel always shows
    three actions; no screen is a dead end.
13. Offline: starting, typing, reeling in, judging, marking, appealing and starring all work and sync later;
    the reveal shows "Unsealing needs a moment online" until the server answers; wrap and **Let this cast
    go** report that they need a connection.
14. Letters: 1,000 seeded casts contain only the 20 letters, three distinct letters each, never a letter of
    the previous cast, with frequencies within tolerance of the weights (unit test).
15. Categories: a cast never repeats a category; a category is not reused while at least 36 unused
    candidates exist; `skip`, the per-round pack limit and the custom quota hold; `{one}` is resolved in the
    stored text; `home` categories appear only with **Our place** on (unit tests).
16. Content hygiene test passes: at least 310 categories, pack counts as in 6.1, unique ids and texts,
    length limits, `skip` letters within the 20, `{one}` and `home` only in the Us pack.
17. Custom categories: add, edit, switch off and delete from either phone appear on the other; duplicates
    and too-short texts are refused; an enabled custom category shows up in a new cast within the quota.
18. Starring an answer on one phone shows it in Keepers on both; **Post to feed** creates exactly one feed
    item with text of at most 90 characters.
19. Not paired: Practice and Categories work, **Cast** shows `PartnerGate`, no errors. Practice awards
    nothing and stores only my best.
20. `node scripts/check.mjs word-quick-catch` is clean and `node scripts/play.mjs word-quick-catch` passes;
    no horizontal scroll at 360 px in either theme; no network requests other than `/api`; nothing is
    written outside `word-quick-catch.*` except through kit and platform services.

---

## 11. Build notes

**Size.** M, at the upper end: about 1,500 lines of code plus about 400 lines of content and strings and
about 350 lines of tests. No dictionary, no canvas, no realtime.

**Suggested files** (`src/features/word-quick-catch/`):

```
feature.ts            id, title 'Quick Catch', tagline 'One letter, six categories, 75 seconds', icon '🎣',
                      keywords ['categories', 'letter', 'quick'], load, widget, shelf 'word',
                      models ['versus', 'coop'], minutes [2, 10], soloPlay 'full', offlineSolo true
App.tsx               route switch (nav.match), VouchInbox, WordToastHost                        ~60
config.ts  types.ts   constants (4.1), document and view types (5)                               ~110
logic/answers.ts      tidy, clean, stripArticle, lead, onLetter, allLetter, squash, fold, relation  ~90
logic/score.ts        scoreRound, scoreGame, netTier, keeperFeedText                              ~150
logic/draw.ts         LETTER_WEIGHTS, drawLetters, buildPool, drawCategories                      ~130
logic/phase.ts        roundPhase, nextAction, castSummary, standingChallenges, effectiveSame      ~120
store.ts              useCast (cast + sheets + marks + three sealed hooks), createCast, reelIn,
                      setVerdict, lockVerdicts, setMark, undoMark, appeal, wrapIfFinal, dropCast,
                      weigh, star helpers, custom category helpers, notification helpers          ~230
data/packs.ts         PACKS, CATS (lazy import)             data/strings.ts
screens/Lobby.tsx (~130)  Setup.tsx (~80)  Cast.tsx (~100)  Round.tsx (~50, phase switch + RunSweeper)
screens/Play.tsx (~160, shared by casts and practice)  Reveal.tsx (~170)  RoundSheet.tsx (~130)
screens/Finale.tsx (~100)  Categories.tsx (~110)  Keepers.tsx (~50)  Practice.tsx (~70)  Widget.tsx (~35)
e2e.play.mjs          README.md
```

**Pure logic that must have unit tests**

- `answers.test.ts`: every fixture in 4.5; `relation` with an injected `stem` function.
- `score.test.ts`: the worked example in both styles; blank and off-letter cells; challenge, appeal,
  withdrawn challenge, let-go (`cat: -1`); marks (`same`, `split`, undone); bonus only when base points are above 0; provisional
  flag; `scoreGame` winner, draw, tier boundaries (2/3, 5/6, 9/10, 13/14), sweeps; `keeperFeedText` length.
- `draw.test.ts`: golden seed for letters and categories; the properties in checklist items 14 and 15.
- `phase.test.ts`: every row of the `roundPhase` table from both partners' sides; `nextAction` priority;
  final only when both sides are final.
- `packs.test.ts`: the hygiene test in checklist item 16, plus a small banned-word scan (gendered partner
  words, alcohol words, currency words).

**`e2e.play.mjs` outline.** Expose `data-letter` on the playing screen's letter tile so the script can type
valid answers (`${L}oat ${L}ox`, `${L}ean`, …). Steps: A casts Clash → A plays round 1 with **Reel in** →
assert B sees "has played round 1" and none of A's text → B plays round 1 → both walk the reveal, B says
Really? once → A appeals → both play and accept rounds 2 and 3 using **Reel in** → both weigh → assert equal
totals on both phones and one feed-free finish. Screenshots: playing, sealed, reveal step, round sheet with
an appeal, finale. No step waits for a real 75 s clock.

**Assumptions about kits and platform, and what to do if they differ**

1. `sharesStem(a, b)` from `word-kit` is pure and needs no dictionary (`word-kit` 4.8). It takes a–z words only
   and returns false for equal words; `relation` guards both cases. If the kit is not built yet, inject a stem
   function that returns false and rely on `fold`.
2. `useSealedRound` with `sealing: 'strict'` accepts results up to 2,000 bytes (a net of six 40-character
   answers in a Latin script is under 600). Before submitting, measure the UTF-8 size of the JSON; if six
   answers of emoji or non-Latin text ever exceed 1,900 bytes, shorten the longest answer, by whole code
   points, until it fits.
3. The sealed hook's `submit` is the only way to write a result, which is why the sweep mounts a headless
   component instead of calling a function.
4. Private documents sync to the author's other devices. If they are per device, a second device simply
   cannot resume a run; nothing else changes.
5. `notify.partner` with an existing `key` replaces that recipient's earlier item and marks it unread again;
   `notify.clear(key)` acts on both inboxes (hence the recipient id in every key, 7.2).
6. `rng(seed)` offers `int`, `pick`, `shuffle` and `fork` as in PLATFORM 10; `raftSeed` is exported by
   `word-duo-kit`.
7. `SealedRevealCard` accepts small text slots; `SealedWaiting` fills the action list to three.
8. Merge patches on nested objects merge key by key (stated by PLATFORM 7 and relied on by the duo kit).

**Risks**

- **Keyboard layout on small phones.** The docked single-field design exists so nothing is ever hidden by
  the system keyboard. Check 360 × 640 with the keyboard open in the first screenshots.
- **Judging ping-pong.** A round can need up to three visits per partner (play, judge, appeal). Mitigations
  built in: accept is the primary one-tap path, no-challenge rounds finalise without a third visit, and all
  three rounds can be played and judged in one sitting once both nets exist.
- **Stonewalling.** One partner can say Really? to everything; the appeal rescues one answer a round. This
  is the brief's rule; the Tally's visible "Really?" count is the only social brake in v1.
- **Content quality.** 310 open, arguable, inclusive categories is the real work in this module. Write the
  packs first and run the hygiene test early.
- **Stuck casts.** With no expiry, a cast can sit unjudged. The three-cast limit and **Let this cast go**
  keep the list from clogging.

**v1 (must ship)**: async casts of three rounds; Clash and Same Net; strict sealed nets; reveal stepper with
Accept / Really?; one appeal a round with plea; count-as-the-same and not-the-same marks with one undo;
all-letter bonus; clock options and run recovery; seven packs with at least 310 categories; custom
categories, one document each; keepers with post to feed; practice with self-marking; finale, rewards,
notifications, tally; widget.

Cut order if time runs short (say so in the README): Widget → Keepers screen (keep starring; list them on
the Finale only) → Tally card → the 2 min clock option.

**Later**

- **Live mode.** When both partners are online, a `LiveLobby` ready check and `syncedCountdown` start the
  same round on both phones at once; nets still go through the sealed hook, so nothing else changes.
- **Lightning round.** A fourth, optional 30-second round with three categories and doubled points.
- **Answer memory.** Remember each partner's past scoring answers per letter and flag a repeat ("You caught
  that one in March") for a point less.
- Auto-wrap for casts untouched for a week (unjudged answers stand, open appeals waived), with both
  partners' consent setting.
- A double opt-in spicier pack through `useMutualOptIn`; seasonal packs; pack suggestions from keepers.
- Gifted categories: write a whole round for your partner through puzzle mail.
- Fair-play handicap (extra seconds for one partner), once `word-kit` settings exist.
