# `word-pocket` — The Pocket

Feature · size M · priority 2 · route `/f/word-pocket` · depends on `word-kit`, `word-play-kit`, `word-duo-kit`
Owns `word-pocket.notes` and `word-pocket.marks` · reads the lexicon and deep finds through `word-kit` hooks, and the
`*.tally` collections of the word modules (declared shared contract, `word-duo-kit` section 5)

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md`, the three kit specs. Where a kit's
built `index` differs from a name quoted here, the kit wins. Section 11.5 lists every assumption and its fallback.
Example partners: Sam (me, in the examples) and Robin.

Contents: 1 Summary · 2 Two-player model · 3 Screens · 4 Rules · 5 Data · 6 Content · 7 Rewards, notices, feed, stats ·
8 Juice · 9 Accessibility and settings · 10 Acceptance · 11 Build notes

---

## 1. Summary and fantasy

Sea otters keep a favourite stone in a pouch of loose skin under the arm. The Pocket is that pouch for words: every
odd word either of you has ever dug up in a word game, every word you two have agreed is a word whatever the
dictionary says, and what you have decided each of them means.

The app ships no definitions, on purpose. SPOSH is in the dictionary, and nobody on this Raft knows what it is, so one
of you writes "the noise a wet jumper makes when it gives up", and from then on that is what it means here. After a
few months the couple owns a small private dictionary that nobody else could have written.

It is a calm place. Nothing is timed, nothing can be lost, and nothing on any screen says who is better.

**First thirty seconds.** With words in the album: "Today's stone" is the first thing on screen, one strange word
in big pebble letters with a blank line under it and the question "What do you two reckon it means?". Writing the
answer takes ten seconds, and the partner's phone shows it within about a second. With an empty album: an otter turns
out an empty pocket, and one button puts a private word of your own ("snorfle") up for your partner's vote.

**After a month.** A different stone every day; partner lines that appeared since the last visit are dotted; the
alphabet shelf still has three gaps; the next count milestone is close; and old meanings are funny again because
nobody remembers writing them.

## 2. Modes and two-player model

One mode: a **shared collection, asynchronous, with an ask-and-approve handshake**. Everything is synced documents. No
turns, no live session, no channel, no private or sealed documents.

| Surface | Sam does | Robin sees | Robin offline or away |
|---|---|---|---|
| Vouch (word-kit's lexicon) | Asks for a word, in any game or here with **Put a word forward** | Row in Vouches with **Vouch** / **Not this time**; badge on the tab; one coalesced inbox item sent by the kit | The ask waits as a document, forever. Sam can take it back |
| Vouch decided | — | Taps Vouch. Sam's row moves to "Words on this Raft" within about a second, with the kit's toast | A decision made offline is applied when the phone reconnects |
| Deep finds | Nothing here: finds arrive from the games | The card appears live on both phones, credited to the finder | Finds made offline are queued by the kit and arrive later |
| Meaning | Writes a line. It becomes the current meaning | The card updates live; a dot marks it as new since Robin's last visit | Waits, dotted, until Robin next looks. No notification |
| Rewriting | Robin writes a different line for the same word | Robin's line is now the current one; Sam's stays underneath as "Before that, Sam said …" | Same |
| Star | Each partner has their own star on a word | Robin sees Sam's star; two stars become a **twin star** | Same |
| Today's stone, League, Today | Derived on each phone from shared data | The same stone and the same shared numbers | Same |

**Never overwritten.** Each partner owns one line per word, stored under their own member id. The one with the newer
timestamp is shown as the current meaning. So a rewrite never destroys what the other wrote, two phones editing the
same word at the same moment both keep their text, and everything works offline with plain merges.

**Partner away (the normal case).** Browse, write, rewrite, star, remove vouched words, put words forward, look at the
League, follow the Today links. Only Robin's verdicts need Robin.

**Offline.** Every write in this module is a plain optimistic write except the once-only milestone marks (4.8), which
are skipped offline and retried later. Nothing shows a spinner for sync.

**Not paired yet** (`usePartner() === null`). Album, meanings, my star, today's stone and Today work. Put a word forward
is wrapped in `PartnerGate`. League hides the versus section. "Ask your partner" copy is replaced by the unpaired
strings of section 6. Nothing throws.

**What it never does.** No total or ranking across games; no count of undecided asks shown to the asker as a reproach;
no "Robin has not looked at this"; no reminder to write; no notification of its own.

---

## 3. Screens and flows

Every screen renders its own `Screen` (`tone="play"`). Paths are inside the feature.

| Path | Screen |
|---|---|
| `/` | Finds tab, all words |
| `/starred` · `/blank` · `/letter/:ch` | Finds tab, filtered: starred · no meaning yet · first letter `ch` (one letter a-z) |
| `/vouches` | Vouches tab. `/vouches/new` is the same tab with the Put a word forward sheet open |
| `/league` | League tab |
| `/today` | Today tab |
| `/w/:word` | Word page. `/w/:word/edit` is the same page with the meaning editor open |
| anything else, including `/w`, `/letter` and a malformed `:ch` or `:word` | replaced by `/` |

`App.tsx` mounts once, above the route switch: `<WordToastHost placement="top" />` (which also runs the kit's "your
partner vouched" toast) and the effects of 4.7 and 4.8.

### 3.0 Frame shared by the four tabs

- `Screen title="The Pocket"`, `back`, `headerExtra` = `Tabs` with four entries: **Finds**, **Vouches**, **League**,
  **Today**. Vouches carries a `Badge` with `useVouchCount()` when it is above 0 (label "2 words waiting for you").
- Switching tabs or filters uses `nav.go(path, { replace: true })`, so Back always leaves the feature.
- `actions`: one `IconButton` "How the Pocket works", opening `HowToSheet` through `useHowTo('word-pocket')` with the
  four steps of section 6. It opens by itself on the first visit only if at least one word is in the album.

### 3.1 Finds (`/`) — the heart of the module

Top to bottom:

1. **Verdict strip**, only when `useVouchCount() > 0`: tappable `Card` with Robin's `OtterAvatar`, "Robin has 2 words
   for you to judge" → `/vouches`.
2. **Today's stone** (4.4), on the unfiltered view only: accent `Card`. Small heading "Today's stone"; the word as a
   `WordRow` (`size="md"`, no marks); under it either the current meaning in quotes with its writer's `OwnerBadge`, or
   the question line and a `Button` "Say what it means" → `/w/:word/edit`. Tapping anywhere else opens `/w/:word`.
3. **Count header.** `font-display`: "124 words in the Pocket". Under it, in `text-ink-2`, "You found 61 · Robin found
   63" (`useFindStats()`; the shared total is always first and larger). Then a `ProgressBar` towards the next count
   milestone with the label "126 to go until 250" (4.7). After 1,000 the bar is
   gone and the line reads "Well past a thousand. The otter needs a bigger pocket."
   When `queued > 0`: "2 more will wash in once you're back online."
4. **Filter chips** (single choice, one wrapping row): All · Starred · Needs a meaning. A letter filter appears as a
   fourth removable chip "Starts with Q ✕". Each shows its count in its label ("Needs a meaning · 40").
5. **Sort** `Select`, label "Sort": Newest · A to Z · Longest · By finder. Stored per member (9).
6. **The list**, grouped with sticky group headings (4.3). One card per word.

**Word card** (full-width, about 92 px, `rounded-card`):

- Line 1: the word in lowercase `font-display` 22 px; its kind in small italics if the current line has one
  ("thing"); a new-dot if 4.6 says so (label "new since your last visit").
- Line 2: the current meaning, clamped to two lines, or in `text-ink-3` "No meaning yet. Any ideas?".
- Line 3, `text-ink-3`: `OwnerBadge` (`xs`) of the finder, then "found in Tidepool · 3 Dec".
- Right edge: the **star button** (44 × 44), states in 4.5.
- Tap on the card → `/w/:word`. The card is a button and the star is a sibling button, never nested.

States:

| State | Shows |
|---|---|
| First cache read | Header and three `Skeleton` cards. `useFinds()` has no loading flag, so while the count is 0 keep the skeleton for 400 ms after mount before showing the empty state |
| Album empty | `EmptyState` with the pocket otter drawing, title "Nothing in the pocket yet", body "Play an odd word in any word game and it lands here with your name on it.", action **Find a word game** → `/today`; below, ghost button **Put a word forward** → `/vouches/new` |
| Filter empty | Starred: "No favourites yet. Tap a star on any word." · Needs a meaning: "Every word here means something. Impressive." · Letter: "Nothing under Q yet." Each has a button "Show all" |
| Offline | Nothing changes. Unsynced meanings show a small "saving" glyph with the label "waiting for a connection" (`doc.pending`) |

### 3.2 Word page (`/w/:word`)

Reached from cards, feed links, the Raft word list and today's stone. Works for a deep find, a vouched word, or both.

1. `Screen title` = the word, lowercase. `actions`: the star button; for a vouched word a `Menu` ("More for yeet") with
   **Remove from this Raft**.
2. The word as a `WordRow` (`size="lg"`, shrinks to fit up to 15 letters).
3. **What we say it means** — the section heading, always worded this way so nobody mistakes it for a dictionary:
   - A current line exists: large quoted text, kind in italics, "— Robin, 4 Dec". Buttons: **Rewrite it** when the
     line is Robin's, **Change my line** when it is mine.
   - No line: the word's prompt (6.2) as a faint placeholder and a primary button **Say what it means**.
   - The other partner's older line, when present: a quieter block "Before that, Sam said: '…'". If it is mine it has a
     ghost button **Put mine back on top**, which re-saves my text with a fresh time (4.2).
4. **Where it came from**: for a find, "Found by Sam in Tidepool on 3 December 2026"; for a vouched word, "Asked by Sam
   in Kelp Code · vouched for by Robin on 5 December 2026". Both lines when both apply.
5. Footer, only when at least one *other* find has no meaning: ghost button **Another nameless one** → replaces the
   route with the next word of the blank list in the member's current sort order, wrapping round, skipping this word.

**Meaning editor** (`/w/:word/edit`, a `Sheet`; closing it replaces the route with `/w/:word`):

- `TextArea` "What we say it means", 140 characters, live counter "42 of 140", autofocus. Prefilled with my own line if
  I have one, else with the partner's current line if I came through **Rewrite it**, else empty with the prompt as
  placeholder.
- "What kind of word?" optional single-choice chips: thing · doing · describing · noise. Tapping the chosen one clears it.
- **Save** (primary, disabled while the cleaned text is empty or neither text nor kind changed). If I already have a line:
  ghost **Remove my line**, no confirmation, with a toast "Your line is gone" and an **Undo** action that writes back
  the same text, kind and original time.
- If Robin saves a line for this word while the sheet is open: an inline note, polite live region, "Robin just wrote:
  '…'. If you save, yours goes on top and theirs stays underneath." My draft is never touched.
- Closing with unsaved text keeps the draft in memory for this word until the app is reloaded and says nothing.

After saving: the sheet closes, the new line settles in (8), and on a first-ever meaning for the word the reward chip
floats up (7.1).

States: word not in the finds and not vouched → if a note exists, show the meaning read-only with "No longer on this
Raft's list. We kept what you said about it."; if no note exists, `EmptyState` "That word isn't in the Pocket" with
"Back to the Pocket". Wait 400 ms before deciding, as in 3.1.

### 3.3 Vouches (`/vouches`)

1. **Waiting for you** — `<VouchInbox variant="list" showEmpty />` unchanged. The kit owns its buttons, its 4-second
   undo, its offline message and its celebration.
2. **Waiting for Robin** (hidden when empty): `pendingMine`, newest first. Row: word, "asked in Kelp Code · 2 h ago",
   ghost button **Take it back** → `remove(word)`, toast "Taken back." No confirmation; asking again is free.
3. **Words on this Raft** with the count: `vouched`, alphabetical. Row: word, current meaning (one line) or "No meaning
   yet", then "asked by Sam in Kelp Code · vouched for by Robin · 5 Dec" (wraps). Tap → `/w/:word`. A `Menu` on each row
   ("More for yeet") holds **Remove from this Raft**.
   Remove asks `confirmDialog({ title: 'Remove yeet from this Raft?', body: 'Word games will stop accepting it.
   Finished games stay as they are, and its meaning is kept in case it returns.' })`, then calls `remove('yeet')` and
   toasts "yeet is off the list." Either partner may remove any vouched word.
4. **Passed on for now** (collapsed row with a count; hidden when empty): `declined` entries, newest decision first. If I
   decided it: **Vouch after all** → `decide(word, 'vouched')`. Otherwise: **Ask again** → a sheet with
   `<VouchPrompt word moduleId="word-pocket" />`, which itself explains when it is still too soon. Never shows who
   passed; the asker already knows.
5. Footer: `Button block` **Put a word forward** (inside `PartnerGate`).

Empty (no entries at all): `EmptyState` "No house words yet", body "Got a word only you two use? Put it forward. If Robin
vouches, every word game will take it."

**Put a word forward** (`/vouches/new`, a `Sheet`): `TextField` "Your word" (no autocorrect, no autocapitalise, max 15
typed). A verdict line updates 250 ms after typing stops, from `planProposal` (4.9); when the plan is `ask` the sheet
shows `<VouchPrompt word moduleId="word-pocket" compact onDone={close} />`. The dictionary (`useDictionary('core')`) is
requested only when this sheet first opens, and nowhere else in the module. While it loads: "Fetching the dictionary …";
on error: "Could not fetch the dictionary." with **Try again**; the field stays usable.

### 3.4 League (`/league`)

Heading line under the tabs: "Friendly records. Nobody is keeping a total." Sections in this fixed order, each hidden
when it has nothing to show:

1. **Together** — up to three big numbers: "Days we've both played: 41" (4.10), "124 words in the Pocket", "9 words of
   our own" (vouched).
2. **Best together** — co-op bests from the table in 4.10, one row each: game icon and title, what it is, the value.
3. **Head to head** — one row per game where `h2h.plays > 0`, in the fixed game order of 4.10: title, then "You 4 ·
   Robin 6 · 1 level" (the last part only when draws > 0). Me first on each phone. No highlight on the higher number,
   no percentages, no sum across games anywhere. Tap opens that game.
4. **Longest word we've kept** — the word (→ `/w/:word`), its length and its `OwnerBadge`. **Most-played game** — title
   only.
5. **Odd facts** — three facts for the day (4.11).
6. **The alphabet shelf** (4.12) — 26 little niches, lit when at least one find starts with that letter. "23 of 26.
   Nothing under Q, X or Z yet." Tap a lit niche → `/letter/:ch`; an unlit one gives the toast "Nothing under X yet."

Empty (no word game recorded, no finds, no vouched words): `EmptyState` "The league starts with one game", action "Find a
word game" → `/today`. Head-to-head is omitted while unpaired.

### 3.5 Today (`/today`)

A strip of `ListRow`s that lead elsewhere. Order:

1. **For you**: my inbox items from word games (4.13), oldest first. Title and body are the item's own; the icon is the
   game's. Tap: `markRead(id)` then `go(item.link)`.
2. **Today's puzzles**: Tide Table, then Anemone, each only if installed. If the game's manifest has a `todayItem` hook,
   render its label and state ("done" shows a tick and the word "Done"); if the hook returns null or does not exist, show
   title and tagline. Tap opens the item's link or the feature root.
3. **Or pick a game**: up to four other installed word games as `Chip`s, in the order of 4.10.

"Installed" means: present in `useFeatures().features`, `status !== 'hidden'`, `listed`. Nothing is ever shown for a
module that is not installed. If all three groups are empty: "All quiet on the Word Shore."

### 3.6 Home widget (`Widget.tsx`)

One small card: "Today's stone", the word, and its meaning or "What do you two reckon it means?" → `/w/:word`. When
`pendingForMe` is not empty, a second line "2 words for you to judge" → `/vouches`. With an empty album and no asks it
renders `null`. No dictionary load, no rewards, no marks.

---

## 4. Rules and mechanics

Everything here is pure (`logic/*.ts`) and takes time and day keys as arguments.

### 4.1 The album model

```ts
export type Kind = 'thing' | 'doing' | 'describing' | 'noise';
export interface Line { by: MemberId; text: string; kind: Kind | null; at: number }
export interface PocketWord {
  word: Word;
  find: DeepFind | null;            // from useFinds()
  vouched: LexiconEntry | null;     // only status 'vouched'
  current: Line | null;             // newest valid line
  earlier: Line | null;             // the other member's line, when both have one
  stars: { mine: boolean; theirs: boolean };
  firstAt: number | null;
  pending: boolean;                 // the note has unsynced writes
}
export function buildPocket(finds: DeepFind[], vouched: LexiconEntry[], notes: Doc<PocketNote>[],
  meId: MemberId, partnerId: MemberId | null): Map<Word, PocketWord>;
```

The map holds every find and every vouched word. The **album** (Finds tab, counts, stone, facts, shelf) is the entries
with `find !== null`; vouched words that are not finds appear only under Vouches and on their word page. A word that is
both shows as one entry. Notes whose word is in neither set are ignored by the map and read directly by 3.2.

### 4.2 Lines

- **Clean** (`cleanLine(raw)`): replace every run of whitespace (including line breaks) with one space, trim, cut to 140
  characters by code point (`Array.from`), trim again. Empty means "no line". No other filtering: the text is theirs.
- **Read**: a stored line is valid when `t` is a non-empty string and `at` a finite number; `k` outside the four kinds
  reads as null; ids that are not current members are ignored.
- **Current** = the valid line with the larger `at`; on a tie, the larger member id as a string. The other is `earlier`.
- **Save** writes only my own entry (5.1) with `at = now()`. It is allowed when the cleaned text is non-empty and the text or
  kind differs from my stored line, **or** my line is not the current one ("Put mine back on top").
- **Remove my line** sets my entry to null. Robin's line, if any, becomes current.
- I can never edit or delete Robin's line; rewriting always means writing mine.

Worked example: Sam writes at 100, Robin at 200 → current Robin, earlier Sam. Sam taps "Put mine back on top" at 300 →
current Sam, earlier Robin. Sam removes that line → current Robin, earlier none.

### 4.3 Sorting, grouping, filtering

| Sort | Order | Group heading |
|---|---|---|
| Newest (default) | `foundAt` descending, then word A to Z | Local month of `foundAt`: "December 2026" |
| A to Z | word, by plain `<` | First letter, uppercase |
| Longest | length descending, then word | "8 letters" |
| By finder | my finds, then Robin's; inside each, Newest | "Found by you", "Found by Robin" |

Filters: *Starred* = either star; *Needs a meaning* = `current === null`; *letter* = `word[0] === ch`. Filter first, then
sort, then group. A finder id that is no longer a member is grouped last under "Found on this Raft".

**Long lists.** Render 40 cards, then 40 more whenever a sentinel is within 600 px of the viewport
(`IntersectionObserver` on the `Screen` body); cards use `content-visibility: auto`. Opening a word stores
`{ word, rendered }` in a module variable; on return the list renders at least that many and scrolls that card to the
centre without animation. Changing sort or filter resets to 40 and scrolls to the top.

### 4.4 Today's stone

The same word on both phones, all Raft day, whatever arrives or is written meanwhile. With `D = useRaftDay().dayKey` and
`S = raftDayStart(D)`:

1. `pool` = finds with `foundAt < S`. If empty: the stone is the earliest find ever (smallest `foundAt`, then word), or
   none if the album is empty.
2. `blank` = words of `pool` whose note has no `firstAt`, or `firstAt >= S`. (`firstAt` is set once, when a word first gets
   any meaning. A word given its first meaning today therefore stays in `blank` until tomorrow, so the stone does not
   change under anyone's thumb.)
3. `candidates` = `blank` if not empty, else `pool`.
4. The stone is the candidate with the largest `hashSeed('word-pocket', 'stone', D, word)`; ties go to the smaller word.

Golden test, all six words in `pool` with no notes (`sposh, quoll, fipple, oxter, zarf, umiak`): 2026-12-25 → `umiak`
(3117894312) · 2026-12-26 → `fipple` (2625254874) · 2026-12-27 → `zarf` (2992073300) · 2026-12-28 → `zarf` (3488497607).
The same word two days running is fine. A find made offline and synced late can change the stone once; accepted.
While `useRaftDay().ready` is false, show the stone for the provisional key.

### 4.5 Stars

One star per member per word, toggled by a plain merge.

| Mine | Theirs | Drawing | Accessible name of the button |
|---|---|---|---|
| no | no | outline star | "Star sposh" |
| yes | no | filled star | "Unstar sposh" |
| no | yes | outline star with Robin's `OwnerBadge` (`xs`) at its corner | "Star sposh. Robin starred it" |
| yes | yes | **twin star**: two overlapping filled stars | "Unstar sposh. You both starred it" |

`aria-pressed` reflects mine only. Nothing is counted per person.

### 4.6 New since your last visit

Per member setting `word-pocket.seenAt` (server ms, 0 = never). `App` reads it once at mount as `base` and keeps it fixed for
the visit. After the Finds tab has been visible for 2 seconds, write `now()`. A card gets the dot when `base > 0` and
Robin's line has `at > base`, or Robin found the word with `foundAt > base`. On a first visit nothing is dotted. The dot
is visible to me only; nothing tells Robin whether I looked.

### 4.7 Count milestones

Thresholds: `FIND_MILESTONES` from `word-kit` (25, 50, 100, 250, 500, 1000), against `useFindStats().count`. The kit pays the
reward and posts the feed line on the finder's phone. The Pocket adds only the **ceremony** and never pays or posts it.

- `next` = the smallest threshold above the count; the bar runs from the previous threshold (or 0) to `next`.
  Example: 124 → from 100 to 250, 16 % full, "126 to go until 250".
- Per member setting `word-pocket.milestoneSeen` (number, default 0). On the Finds tab, if the highest threshold reached is
  greater, show the ceremony (8) for that highest one only, once, and store it. Two or more passed at once give one ceremony.
- Each partner sees it once, on their own next visit.

### 4.8 Once-only shared moments

`claimOnce(id, pay, post)` runs when online; offline it does nothing and is tried again later:

1. If `word-pocket.marks/<id>` exists in the cache, stop.
2. `rewards.grant` with the key of 7.1 (idempotent on its own).
3. `db.set('word-pocket.marks', id, { at: now(), by: me.id }, { ifRev: 0 })`. `ConflictError`: the other phone did it, stop.
   `OfflineError`: stop, retry later.
4. Post the feed line (7.3).

The mark exists because the feed service remembers its keys for only two months, so the key alone would re-post an old
moment. Checks run after each saved meaning, when the album count changes, on `App` mount, and when
`useConnection().online` turns true; at most one check at a time.

| Mark id | Condition |
|---|---|
| `lines-<n>` for n in 10, 25, 50, 100, 250, 500 | At least n words in the map have a current line **and** each partner has a valid line on at least 3 words. If several are due, claim them in ascending order, but post only the highest one claimed in that run |
| `alphabet` | All 26 niches lit (4.12) **and** each partner has at least one find |

If the count is reached but one partner has written fewer than 3, nothing is said; the moment simply happens later.

### 4.9 Putting a word forward

`planProposal(raw, dict)`, in this order, using `checkWord(dict, raw, { minLength: 3, maxLength: 8 })`:

| Check result | Plan | Line shown |
|---|---|---|
| blank input | `empty` | "Three to eight letters. Something only you two say?" |
| `not-letters` | `letters` | "Letters only, a to z." |
| `too-short` / `too-long` | `short` / `long` | "Three letters or more." / "Eight letters at most, so every game can use it." |
| ok, tier `lexicon` | `vouched` | "Already a word on this Raft." with a link to its page |
| ok, any other tier | `base` | "The dictionary already knows this one. Play it any time." |
| `unknown` | `ask` | none; `VouchPrompt` takes over, including its "already asked", "too soon" and "queue full" states |

The 3 to 8 limit matches the `core` dictionary: outside it the kit could not tell whether the word is already valid. A real
dictionary word typed here is **never** recorded as a deep find: `recordFind` is not called anywhere in this module.

### 4.10 League numbers

`WORD_GAMES`, a constant list that fixes both order and hook count: `word-tide-table`, `word-anemone`, `word-tidepool`,
`word-raft-tiles`, `word-kelp-code`, `word-flotsam`, `word-stepping-stones`, `word-quick-catch`, `word-squid-ink`,
`word-sea-glass`, `word-cross-currents`, `word-paw-chain`. `useLeague()` calls `useStats(id)` and
`useCollection(id + '.tally')` for each, in this order, always all twelve, then drops games that are not installed.

- **Days we've both played** = the number of *distinct* dates across every game's tally: union of `<YYYY>-<MM-DD>` for each
  document whose id matches `/^y(\d{4})$/` and each key of its `d`. Two games on one day count once. Documents with other
  ids (such as `all` in Stepping Stones or `best.<member>`) are ignored here.
- **Best together**: documents `best.<memberId>` hold `{ b: { [key]: number } }`; the Raft's value is the maximum over both
  members. A key with no value gives no row.

| Game | Key | Row text | Value |
|---|---|---|---|
| Anemone | `day-pct` | Fullest ring | `{n}%` |
| Anemone | `day-words` | Most words in a day | `{n}` |
| Tidepool | `coop-pct-pool` / `coop-pct-lagoon` | Best clear, pool / lagoon | `{n}%` |
| Tidepool | `echo-joint-pool` / `echo-joint-lagoon` | Best Echo total, pool / lagoon | `{n} points` |
| Raft Tiles | `build` | Best Build | `{n} points` |
| Flotsam | `echo-joint` | Best Echo total | `{n} points` |
| Quick Catch | `net` | Most matching answers in a cast | `{n}` |

- **Head to head** = `useStats(id).h2h`, shown as is.
- **Most-played game** = largest `me.plays + partner.plays`; ties by later `lastPlayedAt`, then list order. Needs at least 5.
- **Longest word we've kept** = longest among finds and vouched words; ties by earliest `foundAt` / `decidedAt`, then word.
  The architect's "longest word ever played" is not recorded across games, so the label says exactly what this is.

### 4.11 Odd facts

A fact is eligible when its threshold is met. Show the three eligible facts with the largest
`hashSeed('word-pocket', 'fact', D, factId)`, so both phones show the same three each day; fewer if fewer qualify; the section
is hidden with none. "Finds" means the album.

| Id | Needs | Text |
|---|---|---|
| `first-letter` | 10 finds | "You two have a soft spot for {L}: {n} words start with it." (most common first letter; ties A first) |
| `spiky` | 3 finds containing j, q, x or z | "{n} of your words have a J, Q, X or Z in them. Show-offs." |
| `best-beach` | 5 finds from one game | "{Game} is your best beach for odd words: {n} so far." |
| `first-find` | 10 finds | "It all started with {word}, dug up by {name}." |
| `big-day` | 3 finds on one local day | "On {date} you pocketed {n} words in one day." (highest n; ties earliest) |
| `both-days` | 3 local days on which both found a word | "On {n} days you have both brought something home." |
| `no-vowels` | 1 find without a, e, i, o, u | "{word} has no vowels and no shame." (earliest found) |
| `doubles` | 5 finds with a doubled letter | "{n} of your words have double letters." |
| `both-lines` | 3 words with lines from both | "You have both had your say on {n} words." |
| `twin-stars` | 3 twin stars | "{n} words have both your stars." |
| `noises` | 3 current lines of kind `noise` | "{n} of your meanings are just noises. Correct." |
| `house-words` | 3 vouched words | "{n} words exist only on this Raft." |

"Local day" is `day.key(foundAt)` on the viewing phone. Partners in different zones may see a difference of one; accepted.

### 4.12 The alphabet shelf

`shelf(finds)`: for each letter a to z, the number of finds starting with it. Lit = above 0. Up to five missing letters are
named in the caption; more than five gives only "{n} of 26". Vouched words do not light a niche.

### 4.13 Which inbox items appear in Today

From `useInbox().items`: `feature` starts with `word-`, is not `word-pocket`, is installed, and `kind` is `turn` or `gift` (read or
not, because the owning game clears them when they are dealt with), or `kind` is `info` and unread. `nudge` items are left
out: vouch asks have their own tab. Items without a link go to the feature root. At most eight rows.

---

## 5. Data model

### 5.1 Owned collections

```ts
// word-pocket.notes/<word>      shared · plain optimistic merges · one per word that has a line or a star
interface PocketNote {
  word: string;                                                  // equals the document id
  lines?: Record<MemberId, { t: string; k?: Kind; at: number }>; // each member writes only their own key
  stars?: Record<MemberId, number>;                              // now() when starred; key absent = no star
  firstAt?: number;                                              // when the word first got any meaning; never cleared
}
// word-pocket.marks/<id>        shared · created once with { ifRev: 0 } · ids in 4.8
interface PocketMark { at: number; by: MemberId }
```

Writes to `word-pocket.notes` (always `db.merge`, never `set`, so the partner's keys survive):

| Action | Patch |
|---|---|
| Save my line | `{ word, lines: { [me]: { t, k: kind ?? null, at: now() } }, ...(note?.firstAt ? {} : { firstAt: now() }) }` |
| Remove my line | `{ lines: { [me]: null } }` |
| Undo remove | the save patch with the original `t`, `k` and `at`, without `firstAt` |
| Star / unstar | `{ word, stars: { [me]: now() } }` / `{ stars: { [me]: null } }` |

`k` must be sent as an explicit `null` when no kind is chosen; leaving it out would keep the old one under merge-patch rules.

| Question | Answer |
|---|---|
| Private or sealed documents | none |
| Compare-and-set | only the create of `word-pocket.marks/<id>` |
| Realtime channels, presence | none |
| Size | a note is at most about 700 bytes; a heavy couple reaches a few hundred to two thousand notes |

### 5.2 Read, never written, by this module

| Data | Through |
|---|---|
| `word-kit.lexicon`, `word-kit.finds` | `useLexicon`, `useFinds`, `useFindStats`; asks, decisions and removals only through `useLexicon` and the play kit's components |
| `<word module>.tally` | `useCollection`, League tab only |
| Stats, inbox, feature list | `useStats`, `useInbox`, `useFeatures` / `useFeature` |

### 5.3 Per-member settings (`useMySetting`)

`word-pocket.sort` (`'newest' | 'alpha' | 'length' | 'finder'`, default `'newest'`) · `word-pocket.seenAt` (number, 0) ·
`word-pocket.milestoneSeen` (number, 0). Nothing is stored on the device only.

---

## 6. Content needed

All copy lives in `content.ts`. Voice: warm, brief, dry; the app never claims to know what a word means. Words appear in
lowercase in sentences. No currency words as metaphors, none of the phrases banned by the duo kit's strings lint.

### 6.1 How it works (4 steps)

1. "Odd words you play land here, with the finder's name on them."
2. "We don't know what they mean either. Write what you two say they mean."
3. "Either of you can rewrite a meaning. The old one stays underneath."
4. "Made-up words count too, once your partner vouches."

### 6.2 Meaning prompts — 24 needed

Placeholder in the editor and the question on the word page, chosen by `hashSeed('word-pocket', 'prompt', word) % 24`, so both
partners see the same one for a word. At most 60 characters; an opening, never an answer; nothing about bodies, looks,
money or drinking. Examples:

- "The sound a sofa makes when …"
- "To leave a room while pretending to …"
- "A very small amount of …"
- "What you call it when the tea …"
- "The feeling of finding one sock and …"
- "Someone who always …"
- "A tool for getting the last bit out of …"
- "Weather that can't decide whether …"

### 6.3 Example finished meanings (for the how-to sheet art and tests; not shipped as data in anyone's album)

- sposh (noise): "The sigh of a wet jumper hitting the bathroom floor."
- fipple (thing): "The last crisp in the bag, too small to share."
- quop (doing): "To agree to a plan while already regretting it."
- oxter (thing): "Whichever elbow is in the wrong place in bed."

### 6.4 Other groups

| Group | Count | Examples |
|---|---|---|
| Question on today's stone | 6, by `hashSeed(D, 'ask') % 6` | "What do you two reckon it means?" · "Nobody here knows. Care to decide?" · "One of you must have a theory." |
| Milestone ceremony | 6, one per threshold | 25: "Twenty-five odd words. The pocket is starting to bulge." · 100: "A hundred words. You could write very strange letters." |
| Meaning-count feed lines | 6 | see 7.3 |
| Odd facts | 12 templates | 4.11, final text |
| Empty states, toasts, confirmations | about 25 | as quoted in section 3 |
| Unpaired variants | 5 | "Your partner can add their own line once they join." |
| Screen-reader templates | about 12 | "sposh, a noise, found by Sam in Tidepool, starred by both" |

Tests: 24 distinct prompts of at most 60 characters, each ending in "…"; every group has the stated count; no banned phrase.
Art, all inline SVG with semantic tokens: the pocket otter (empty state and ceremony), star, twin star, niche.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards

| Moment | Grant | Key |
|---|---|---|
| A word gets its first meaning ever | 2 Shells to the writer's phone, reason "Wrote a meaning" | `word-pocket:line:<word>` |
| Meaning milestones 10, 25, 50 | 1 Pearl, reason "Our own dictionary" | `word-pocket:lines-<n>` |
| Meaning milestones 100, 250, 500 | 3 Pearls | same |
| Alphabet shelf filled | 3 Pearls, reason "Filled the alphabet shelf" | `word-pocket:alphabet` |

Call `rewards.grant` for the first row only when the note had no `firstAt` before the save. Rewriting, starring, removing and
browsing pay nothing. The platform caps apply (60 Shells per feature per day). When the cap leaves nothing, say nothing.
Vouches, deep finds and find milestones are paid by `word-kit`; **never pay them again here.**

### 7.2 Notifications

None of its own. The vouch ask made from this module is sent, batched and cleared by the kits. No notice for a meaning, a
rewrite or a star: finding them on the next visit is the pleasure.

### 7.3 Activity feed

Through `wordMoment('word-pocket', { type: 'milestone', … })`, which posts once and pays nothing.

| Moment | `key` | `feedText` | Link |
|---|---|---|---|
| My first *first meaning* of a Raft day | `line-day:<memberId>:<dayKey>` | "decided what 'sposh' means" (the meaning itself is left for the partner to discover) | `/w/sposh` |
| Meaning milestone (4.8) | `lines-<n>` | "wrote {n} meanings for words nobody else uses" (`together: true`) | `/` |
| Alphabet shelf | `alphabet` | "found an odd word for every letter of the alphabet" (`together: true`) | `/league` |

A vouched word and a find milestone already have feed posts from `word-kit`; the brief's "newly vouched word posts a feed
moment" is met there. `icon` for all three rows: 📖.

### 7.4 Stats

None recorded: opening an album is not a play, and `stats.record` would put The Pocket in "jump back in" lists and in its own
most-played count. All numbers on screen are derived.

---

## 8. Juice and delight

- **A new line settles.** On save the text writes itself in over 350 ms (a clip reveal from the left), the `WordRow` pebbles
  hop once in a 40 ms stagger, `sfx.play('place')`, `haptics.light()`. A line arriving from Robin while I look at the word
  fades in with Robin's `OtterAvatar` peeking over the block for 1.5 s and `sfx.play('pop')`.
- **First meaning**: `floatText('+2', …)` from the Save position only if the receipt says Shells were granted.
- **Star**: pops 1 → 1.25 → 1, `sfx.play('pop')`, `haptics.tap()`. Completing a **twin star** adds
  `celebrate('stars')` (small, from the button) and `sfx.play('match')`. Unstarring is silent.
- **Milestone ceremony**: a `Dialog` with the pocket otter turning out its pouch; the last five finds tumble out as
  `LetterTile` initials in 900 ms, `sfx.play('levelup')`, `haptics.success()`, the threshold line, one button "Tuck them back
  in". No reward amount is mentioned, because the finder's phone may have been paid weeks ago.
- **Alphabet shelf**: niches light up left to right (20 ms each) the first time the tab opens in a visit.
- **Empty album**: the pocket otter pulls the pouch inside out, shrugs and blinks (one 2.4 s loop, paused off-screen).
- **Tone of surprise**: the feed names the word, never its meaning, so the partner has a reason to tap.
- Reduced motion: no hop, tumble, clip or loop; 150 ms fades; sounds and haptics still follow device preferences.

---

## 9. Accessibility and settings

- Every control is a real button of at least 44 × 44 px. Card and star are siblings, not nested. Group headings are `h3`s; the
  list is a `ul` per group.
- Card accessible name: "sposh, a noise. The sigh of a wet jumper … Found by Sam in Tidepool, 3 December. New since your last
  visit." The star follows with the names in 4.5.
- Attribution is always name or initial plus pattern (`OwnerBadge`), never colour alone. Twin star differs in shape.
- Shelf niches read "Q, no words yet" or "S, 14 words". Head-to-head rows read "Tidepool. You 4, Robin 6, 1 level."
- The editor's counter is announced only at 20 characters left and at the limit. Focus returns to the button that opened it.
- Text scales to 200 %: cards grow, chips wrap, the four tabs scroll horizontally inside their own bar, never the page. At 360 px
  nothing scrolls sideways, including a 15-letter word on its page and a long unbroken string in a meaning
  (`overflow-wrap: anywhere`).
- Meanings are rendered as plain text. No links, no markup.
- Settings: the sort order only, in place. No settings sheet. Sound, haptics and motion are device preferences.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-pocket` is clean and all unit tests of 11.3 pass.
2. With no finds, `/` shows a skeleton for 400 ms, then the empty state; "Put a word forward" opens its sheet.
3. **Two phones, vouch.** A opens `/vouches/new`, types `snorfle`, asks. B sees the Vouches badge and the row within 2 s, taps
   Vouch, and after the kit's 4-second undo window A's "Words on this Raft" lists it with both names. The feed holds exactly
   one post about it.
4. **Two phones, meaning.** A `quop` find exists. A writes a meaning; B, on the same word page, sees it within 2 s. B taps
   Rewrite it and saves; both phones show B's line as current and A's under "Before that". A taps "Put mine back on top";
   both phones swap.
5. Both partners save different lines for one word while both are offline; after reconnecting, both lines exist on both phones,
   the later one is current, and nothing was lost.
6. While B has the editor open with a draft, A saves: B sees the inline note and B's draft is unchanged.
7. Saving with no kind over a line that had one removes the kind on both phones.
8. A stars, B stars: both phones show the twin star; B unstars: both show A's star only. Filter Starred still lists it.
9. Sort and filter give the orders and headings of 4.3; `/blank`, `/starred` and `/letter/q` survive a reload; the sort choice
   appears on a second device of the same member.
10. Today's stone is identical on both phones, matches the golden table, and does not change when either partner writes its first
    meaning during the day.
11. The count header shows the shared total first; the ceremony appears once per member for the highest threshold reached and
    neither pays nor posts anything.
12. The first meaning of a word pays 2 Shells once per Raft; rewriting pays nothing; two phones writing the first meaning at the
    same moment pay once.
13. The `lines-10` mark is not claimed while one partner has fewer than 3 lines, is claimed once when they reach 3, pays 1 Pearl
    once, and posts one feed line.
14. Removing a vouched word asks first; afterwards a word game rejects it, and its meaning is still readable at `/w/:word`.
15. League lists co-op bests above head-to-head; hides games that are not installed and rows without data; shows no number that
    adds up results across games; "days we've both played" counts a date with two games once.
16. Today shows a pending turn and an unopened gift from the inbox, opens the right screen on tap, and shows nothing for modules
    that are not installed.
17. Offline from a cold start with a warm cache: all four tabs render, a meaning can be written and starred, and both reach the
    other phone after reconnecting. No error toast appears.
18. Unpaired (`--unpaired`): every route renders, versus rows are absent, asking is gated, nothing throws.
19. With 1,500 seeded finds the Finds tab shows its first cards within 300 ms on the dev machine, scrolls without blank gaps, and
    returning from a word restores the position.
20. Both themes, 360 px, 200 % text and reduced motion checked in screenshots; no console errors; the module writes only to
    `word-pocket.*`, and `recordFind` and `stats.record` appear nowhere in its source.

---

## 11. Build notes

### 11.1 Size and order

M: about 1,300 lines plus 450 of tests. Order: pure logic with tests → notes store → Finds, word page, editor → Vouches → today's
stone, dots, milestones → League → Today → widget. The first four steps are the must-have core and make a shippable module.

### 11.2 Files

| File | Contents | About |
|---|---|---|
| `feature.ts` | manifest (below) | 25 |
| `App.tsx` | routes, `WordToastHost`, moment checks | 80 |
| `Frame.tsx` | screen, tabs, how-to | 70 |
| `logic/pocket.ts` | `buildPocket`, `cleanLine`, current / earlier, star state | 130 |
| `logic/album.ts` | filter, sort, group, dots, next blank word, milestone progress | 130 |
| `logic/stone.ts`, `logic/facts.ts`, `logic/league.ts`, `logic/propose.ts`, `logic/today.ts` | 4.4 · 4.11 and 4.12 · 4.10 · 4.9 · 4.13 | 300 |
| `store.ts` | `usePocket()`, `saveLine`, `removeLine`, `toggleStar`, `claimOnce`, `runMoments` | 170 |
| `tabs/Finds.tsx`, `tabs/Vouches.tsx`, `tabs/League.tsx`, `tabs/Today.tsx` | screens | 430 |
| `WordPage.tsx`, `MeaningSheet.tsx`, `ProposeSheet.tsx`, `Ceremony.tsx` | 3.2, 3.3, 8 | 300 |
| `parts.tsx`, `art.tsx` | word card, star button, game name, shelf; SVG | 200 |
| `content.ts` | all copy | 120 |
| `Widget.tsx` | 3.6 | 40 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | | 450 |

```ts
export default defineFeature({
  id: 'word-pocket', title: 'The Pocket', tagline: 'Odd words you found, and what you say they mean', icon: '📖',
  load: () => import('./App'), widget: () => import('./Widget'),
  keywords: ['words', 'dictionary', 'definitions', 'vouch', 'records', 'league'], order: 60, shelf: 'word',
  models: ['coop', 'shared-state'], minutes: [1, 10], soloPlay: 'full', offlineSolo: true, featurable: false,
});
```

`GameName` resolves a module id with `useFeature(id)`; an unknown id reads "a word game", and `word-pocket` reads "the Pocket".
`TodayRow` is one component per feature, keyed by id, so calling that manifest's `todayItem` hook inside it keeps hook order stable;
split it in two components, with and without the hook.

### 11.3 Unit tests

`cleanLine` (line breaks, emoji at the cut, only spaces) · current and earlier (tie, invalid entries, unknown member, null kind) ·
`buildPocket` with find only, vouched only, both, orphan note · every star state · sort orders, headings, filters · next blank
word wraps and skips itself · stone goldens, first-day rule, stability after a same-day first meaning, all-defined fallback ·
dots (first visit, own changes ignored) · milestone progress at 0, 24, 25, 124, 1000 and 1500 · every fact at its threshold and
one below, daily pick deterministic · shelf caption with 0, 5 and 6 missing · tally union across games and years, foreign ids
ignored · co-op best is the maximum of both members · most-played ties · `planProposal` for each row (with
`makeTestDictionary`) · inbox filter · `claimOnce` with a fake `db`: success, conflict, offline, already marked · content lint.

### 11.4 Two-phone script

The album needs finds, which only games create. In `e2e.play.mjs`, after the route has mounted (so the kit knows who is signed in),
run in the page: `const k = await import('/src/kits/word-kit/index.ts'); await k.loadDictionary('core'); await k.recordFind('quop',
'word-tidepool')`. Use words the kit accepts as deep finds (`quop`, `fipple`, `zoaea`, `gowpen` are in the base list). Cover
checklist items 3, 4 and 8, screenshot all four tabs and the word page in both themes, then run once with `--unpaired`. Seed the
1,500-word case the same way with `dict.words(7).filter((w) => dict.isDeepFind(w)).slice(0, 1500)`, in a separate scenario file.

### 11.5 Assumptions and fallbacks

| Assumption | If it does not hold |
|---|---|
| Nested `null` in `db.merge` removes just that key (PLATFORM 7) | Use `db.update`, accept that it needs a connection, and say so in the README |
| `word-kit` pays and posts vouches and find milestones; `word-play-kit` shares its keys | Do not add them here; file a request to the kit |
| The two kits disagree on the re-ask wait (24 hours in `word-kit`, 7 days in `word-play-kit`) and on the asks-in-waiting limit (20 and 5) | Always ask through `VouchPrompt`, which applies the stricter rule and explains it |
| `<module>.tally` has the shapes of `word-duo-kit` section 5 | Skip any document that does not parse; the row or number is simply missing |
| `useFeatures()` lists installed modules | It is the only source; never hard-code availability |
| `VouchInbox` with `showEmpty` keeps its own heading | If it has none, add "Waiting for you" |

### 11.6 Risks

- **Double paying or double posting** is the easiest mistake: the lexicon and find moments belong to the kit.
- **"Longest word ever played"** from the brief is narrowed to words kept in the Pocket (4.10). A true record would need every game to
  report it; propose that to `word-duo-kit` as a `best` with a word attached, later.
- **Opening League loads twelve small collections.** Do it only on that tab. If it feels slow on a phone, load the tallies after first
  paint and let the numbers fill in.
- **Clock skew offline** can put a line in the wrong order until the next save. Both lines survive, and "Put mine back on top" fixes it.
- **Tone.** Check every League string for anything that reads as a verdict on one partner.

### 11.7 v1 and later

**v1 core:** Finds with sort, filters and stars; word page with meanings, earlier line and editor; Vouches with all lists, removal and
Put a word forward; today's stone; count header and milestone ceremony; first-meaning reward; both-lines milestones; two-phone script.
**v1 then, in this order:** new-dots; League (Together, Best together, Head to head, longest, most-played); Today; odd facts; alphabet
shelf with its moment; home widget.

**Later:** search; fair-play handicap settings (needs scoring hooks in `word-kit`); a yearly word recap; "Who said it?", a small quiz that
hides the writer of old meanings; reactions on a meaning; exporting the couple's dictionary as a printable page; a page of words hidden
in Kelp Code and named rafts (needs shared contracts); a cross-game longest-word record.
