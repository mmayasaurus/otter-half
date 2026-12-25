# Anemone — `word-anemone`

Feature · size M · priority 1 · domain `word-` (the Word Shore)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `ui`, `fx`,
`gamekit` for `rng` only, `services`, `nav`). No Match kit, no Live kit, no canvas.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6).
The four kits are built; calls quoted here follow their real `index.ts` and `README.md`. "Changes" at the end says
what moved since the first version.

Manifest: `id: 'word-anemone'`, `title: 'Anemone'`, `tagline: 'Seven letters, one shared list, all day'`,
`icon: '🌺'`, `keywords: ['word', 'letters', 'ring', 'daily', 'co-op', 'together']`, `order: 40`,
`needsPartner: false` (every rank but the top one is reachable alone).

Decisions this spec makes where the architect's brief left room, so the builder does not have to:

1. **Only common answers move the tide.** The couple's score is the sum of `RING_SCORE` over found words that
   are in the ring's common-answer list. Every other valid word is a *deep find*: kept on its own shelf, sent
   to the Pocket, counted toward "words from each partner", worth no tide points. So 100 % always means "every
   everyday word found" and the hint grid is always exact.
2. **A gifted hint is a bud.** Because the found-list is shared, a word a partner "has found" and wants to
   hint is a word they know but have deliberately *not* added. They leave it as a **bud**: the partner sees
   its first two letters and its length, and gets the credit when they open it (4.9).
3. **King Tide counts any three words each**, deep finds included, so it can always still be reached after
   one partner has swept the common list.
4. **A day closes by the calendar, not by a write.** A ring is closed as soon as its Raft day is over; the
   summary document is written lazily by whichever phone looks first (4.11).

---

## 1. Summary and fantasy

Each morning a sea anemone opens in the shallows with seven letters on it: one round **heart** and six
**petals** swaying around it. All day, whenever either of you has a spare minute, you feed it words that use
the heart letter. There is one list for the two of you: your partner's finds drop in live, tagged with their
colour, and together you push the tide up through seven ranks toward **King Tide**.

The fun for two is the handover. You find the easy ones over coffee, your partner finds the seven-letter
**full bloom** on the bus, you leave a bud for the one you want them to have, and at night the day closes
into a card showing who found what and the words that got away from both of you. Nobody is ever racing and
nobody is ever waiting.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | Model (overview letters) | Tier | What it is |
|------|--------------------------|------|------------|
| **Today's ring** | E, co-op shared state | v1 core | One ring per Raft day, one shared found-list, ranks, Soundings, day card |
| **Buds** | gifted hints (overview 3.7) | then | Leave a word you know for your partner as first two letters plus length |
| **A ring made for you** | C, made for you | then | Type any word with seven different letters; it arrives by puzzle mail with that word as its secret full bloom |
| **Past rings** | solo, unscored | then | Any earlier day, replayed privately on this phone |

There is no versus mode, no clock anywhere, and nothing that requires both phones at once.

### 2.2 How sync works

- **The ring** for a day is created once (`usePuzzle`, compare-and-set create-if-absent) by whichever phone
  opens Anemone first that Raft day. The other phone reads the stored letters. Both phones compute the answer
  lists themselves; solutions are never stored.
- **Each found word is one document** whose id is the word, created with `ifRev: 0`. Two phones entering the
  same word at the same moment produce exactly one document; the loser sees "Robin got there a heartbeat
  before you." The partner's new documents arrive within about a second through normal document sync.
- **Everything else** (rank, score, Soundings counts, who contributed, bud states) is derived on each phone
  from the found documents plus the local solve. Nothing is turn-based and nothing uses a realtime channel in
  v1. Presence is used only for a "Robin is here" otter.
- **Private documents** are used only for the secret word and note of a made-for-you ring.

### 2.3 What each partner sees

| Moment | The partner who acts | The other partner |
|--------|----------------------|-------------------|
| Sam opens Anemone first today | The ring blooms open; empty list; "Low Water" | Nothing yet (no notification for opening) |
| Sam adds TABLE | Chip lands with Sam's badge, `+3`, gauge creeps up | If on the screen: Sam's chip drops in, a small fish in Sam's colour darts through the petals, ticker "Sam: TABLE +3". If away: nothing until they look |
| Both add TALENT in the same second | One sees it accepted | The other sees "Sam got there a heartbeat before you." and the chip under Sam's badge |
| Sam's word lifts the rank | Rank-up animation at once | If on the screen: the same animation. If away: one inbox item for the day, sent when Sam leaves the screen, always naming the highest rank reached |
| Robin finds the day's first full bloom | Full-bloom celebration | Inbox item at once: "Full bloom! Robin found today's seven-letter stunner." |
| Robin opens the ring in the evening | "While you were out: Sam added 9 words and took the ring to Half Tide." New chips carry a dot; the gauge replays the climb once | — |
| Sam leaves a bud | "Left as a bud for Robin: BL · 7" | Bud chip "BL · 7 from Sam" above the list; one inbox item per day for buds |
| The Raft day rolls over | Next open: yesterday's banner "Yesterday closed at High Tide" → day card; today's ring below | Same |

### 2.4 When the partner is away

Everything in Today's ring works alone: add words at any hour, open Soundings, leave buds, reach every rank
up to **Spring Tide** (rank 6 of 7). The top rank needs three words from each partner, so it is always joint;
when the common list is complete but the partner has fewer than three words, the gauge reads **Brimming** and
says exactly what is missing (4.5). No notification ever asks an absent partner to play.

The only blocked state is "today's ring has not reached this phone and it is offline" (3.1). That state and
the King Tide crown state both show a **More to do** strip with three actions: replay a past ring (works
offline), make a ring for your partner (hidden when unpaired), and today's Tide Table
(`link('word-tide-table', '/')`, hidden if the registry has no such feature), per overview 3.8.

Not paired yet (`usePartner() === null`): the daily ring is fully playable solo, the gauge tops out at
Brimming with the line "King Tide takes two otters.", and buds and made-for-you rings sit behind `PartnerGate`.

---

## 3. Screens and flows

Routes are inside `/f/word-anemone`. Every screen uses `Screen` from the UI kit; all controls sit in the
lower two thirds; nothing scrolls horizontally at 360 px.

| Route | Screen | Tier |
|-------|--------|------|
| `/` | Today (the play screen; there is no separate lobby) | core |
| `/words` | Today with the Words sheet open | core |
| `/soundings` | Today with the Soundings sheet open | core |
| `/day/:dayKey` | Day card (a closed day) | core |
| `/archive` | Past rings and made-for-you rings | then |
| `/replay/:dayKey` | Unscored replay of a past ring | then |
| `/make` | Make a ring for your partner | then |
| `/ring/:mailId` | Play (or, for its maker, watch) a made-for-you ring | then |

### 3.1 Today `/`

Purpose: play today's ring. Layout, top to bottom (portrait):

1. **Header.** `Screen title="Anemone"`, subtitle = weekday and date of the Raft day ("Thursday 25 December").
   Actions: **Soundings** icon button (opens `/soundings`) and a menu: How to play · Past rings · Make a ring
   for {partner} · Settings.
2. **Banner slot** (at most one, in this priority): a made-for-you ring waiting ("Sam made you a ring" →
   **Open**); yesterday's unseen day card ("Yesterday closed at High Tide · 7 words stayed under" → **See the
   card**, dismissible); `VouchInbox` (banner variant) when asks are pending for me.
3. **Tide gauge** (`TideGauge`): a horizontal water bar with seven small mooring posts at the rank
   thresholds; the water fills to the couple's percentage. Above it: the current rank name in `font-display`,
   and on the right "23 of 96". Under it, one status line (first match wins): the Brimming explanation
   (4.5) · "{n} to {next rank}" · the catch-up line (2.3). Both members' `Avatar`s sit at the right end with
   their word counts ("Sam 9 · Robin 4"); the partner's avatar shows presence when they are on this ring.
4. **Buds strip** (then-tier; rendered only when at least one bud is open): chips "BL · 7 from Sam" for
   incoming buds, "CO · 5 for Robin" (dashed) for mine. Tapping one of mine offers **Add it myself after all**.
5. **Found strip**: one row, a button. Left "14 words", then the three most recent chips (`OwnerBadge` plus
   word; newest first; new-since-last-visit chips carry a dot), then a chevron. Tap → `/words`. Empty state
   text: "Nothing in the net yet. Feed it a word."
6. **Entry line**: the typed letters, uppercase, `font-display`, centred, 44 px tall; the heart letter is
   drawn in `accent` with a small dot under it (shape plus colour). Empty: placeholder "tap letters" in
   `ink-3`. `WordToastHost` (inline) sits directly above it. Longer than 12 letters: the text shrinks to fit.
7. **The ring** (`AnemoneRing`, 4.1): heart in the middle, six petals around it. Each is a real `<button>`.
8. **Button row** (56 px tall): **Delete** (backspace icon; long-press 500 ms clears) · **Sway** (shuffle
   petals) · **Add** (primary, widest; disabled while the entry is empty). Then-tier: a fourth, small
   **Bud** button (bud icon, label "Leave for {partner}"), enabled when the entry has 4+ letters.
9. **More to do** strip (2.4), only in the King Tide state or when blocked; reached by scrolling.

Interactions: tap a letter → appended (max 15; a 16th bumps). Hardware keyboard: ring letters type, any
other letter bumps, Backspace deletes, Enter adds. **Add** runs 4.3. The partner's finds animate in live.

States:

- **Dictionary loading**: the ring is shown (from the stored document if it exists, otherwise a skeleton);
  **Add** shows a shimmer and reads "Unpacking the dictionary…". Letters can already be tapped.
- **Dictionary error**: `EmptyState` in place of the ring, "The dictionary didn't load", **Try again**
  (`useDictionary().retry`).
- **Ring not on this phone and offline**: `EmptyState` "Today's ring hasn't reached this phone yet. Reconnect
  to fetch it." plus the More to do strip (past rings work offline).
- **Offline with the ring cached**: a chip "Offline: words wait here and join the list when you're back".
  Accepted words appear as dashed chips (4.4).
- **Day rolled over while the screen is open**: see 4.11.
- **First visit**: `HowToSheet` opens by itself (`useHowTo('word-anemone')`).

### 3.2 Words sheet `/words`

A UI-kit `Sheet` over Today. `SegmentedControl`: **By finder** (default) · **A to Z**.

- By finder: `FoundWordList layout="columns"`: my column left, partner's right, each headed by avatar, word
  count and points. Words longest first; each row shows its points; full blooms carry a small open-flower
  glyph; words opened from a bud show "bud from Sam". Unpaired: one column.
- A to Z: `FoundWordList layout="chips" sort="alpha"` with `OwnerBadge`s.
- Below either view, a **Deep finds** shelf: non-common words as chips with finder badges and the kit's
  deep-find glyph; vouched Raft words carry the tag "ours". Header "Deep finds · 3". No points shown.
- Pending (offline) words are listed last under "Waiting for a connection", dashed.
- Empty: "Nothing in the net yet." Asked words waiting for a vouch are listed with their status.

### 3.3 Soundings sheet `/soundings`

The free computed hint (4.6). First time ever, a one-paragraph explainer with **Take soundings** and **Not
now** ("Soundings are free. A day where either of you peeks gets a small otter badge on its card. That's
all."), remembered in `useMySetting('word-anemone.soundingsOk', false)`. Then:

- Summary line: "18 everyday words still under · 61 points left · full blooms 0 of 1".
- A grid: one row per first letter that starts at least one common answer (alphabetical, at most 7 rows),
  columns for lengths 4, 5, 6, 7, 8+. Each cell shows the number still unfound; a tick when the cell is
  complete; a faint dash when there were never any. Row and column totals at the right and bottom.
- Then-tier: a second tab **Two-letter starts** ("BL 2 · TA 4 · TE 3 …", unfound counts by first two letters).
- Footer note in `ink-3`: "Deep finds aren't counted here. They're a bonus, not a debt."

Loading: needs the dictionary; shows a `Skeleton` grid until the solve is ready (milliseconds).

### 3.4 Day card `/day/:dayKey`

Purpose: the keepsake of a closed day. `dayKey` equal to today redirects to `/` (in DEV builds
`?preview=1` renders the card for the open day, for the end-to-end script).

Top to bottom:

1. Date, a small static ring (heart and petals), the final rank name, "71 % · 68 of 96", and a closing line
   (6.4). An otter badge with a plumb line and the caption "with soundings" when either partner opened
   Soundings that day.
2. **Who found what**: `FoundWordList layout="columns"` (finder colour plus initial), counts and points per
   partner, a two-colour contribution bar.
3. **Full blooms**: each common full bloom as a row of `LetterTile`s (`sm`); found ones show the finder's
   badge, unfound ones are revealed here with the caption "nobody opened this one".
4. **The ones that stayed under**: common answers nobody found, longest first then A to Z; first 12, then
   "Show all 19". Omitted when empty ("Nothing stayed under. Every everyday word found.").
5. **Deep finds** of the day with finders; **Buds that never opened** ("Sam left CO · 5 for Robin: COCOA").
6. Footer: **Play it fresh** (→ `/replay/:dayKey`, then-tier) · **Today's ring**.

States: a day nobody opened → `EmptyState` "This ring was left in peace." with **Play it fresh**. A day with
found words but no summary yet → the card is computed live from the found documents (same view) and the
summary is written in the background (4.11). Dictionary not ready → sections 3 and 4 show skeleton rows; the
rest renders from documents. Unknown or future `dayKey` → `EmptyState` "No ring for that day yet."

### 3.5 Archive `/archive` (then)

`Tabs`: **Days** · **Made for us**.

- Days: newest first, from yesterday back to the Raft's first day, 30 rows per page with **Earlier**. Row:
  date, mini ring, and either the final rank with "68 of 96" and both word counts, or "untouched" in `ink-3`
  (never "missed"). Tap → day card. A small "practice" dot marks days this phone has a replay in progress.
  Header strip: "Days we both played: 41" (`useBothPlayedTally`), King Tides, full blooms found.
- Made for us: `MailList` of rings received and sent, with status ("waiting", "12 words in", "bloom found",
  "shown"). Tap → `/ring/:mailId`. Empty: "No rings yet. Hide a word in one for Robin." with **Make a ring**.

### 3.6 Replay `/replay/:dayKey` (then)

The Today layout with a "Practice · just for you" chip in place of the avatars, no buds, no banners. Extra
menu items: **Start over** and **Show what's left** (ends the replay and lists the remaining answers).
Rules in 4.12. Works offline once the dictionary is cached.

### 3.7 Make a ring `/make` (then)

1. `TextField` "Your secret word" with a live helper line: "5 different letters so far. A ring needs
   exactly 7." / "7 different letters. Checking…" / "8 different letters: one too many."
2. On a valid shape: a preview ring (heart chosen by `ringFromWord`), "31 everyday words hide in this
   ring.", and, if the word is not in the dictionary, "Not in our dictionary, which is fine: it's your word."
3. Optional `TextField` title (40 characters, default "A ring for {partner}") and `TextArea` note (200
   characters, "Shown once they find your word").
4. **Send the ring** (primary). Disabled with a reason: failures from 4.10, offline ("Sending needs a
   connection."), three of my rings still unsolved ("Three of your rings are still waiting. Let Robin catch
   up."), unpaired (`PartnerGate`).

After sending: "Sent. Robin will find it on their Anemone." with **Make another** and **Back to today**.

### 3.8 Made-for-you ring `/ring/:mailId` (then)

- **Recipient**: the Today layout with a ribbon header "From Sam · secret bloom: 7 letters". No buds.
  Menu adds **A little help** (reveals the secret's first letter, then its second; 4.10) and **Show me the
  bloom** (give up, confirm). On finding the secret: the full-bloom celebration, "Sam's word was BRIDGET",
  and the note card (or "Sam's note surfaces when their phone next does."). The ring stays playable after.
- **Maker**: read-only. Same ring and found list, the entry line and buttons replaced by "Robin is 12 words
  in and hasn't found your bloom yet." or "Robin found it." with the note they wrote.
- Unknown id → `EmptyState` "That ring has drifted off." with a link to today.

### 3.9 Sheets shared by all play screens

- **How to play**: `HowToSheet` with the five steps in 6.3.
- **Settings** (`Sheet`): Sway animation on idle (default on) · Show partner ticker (default on) · Confirm
  before leaving a bud (default on) · reset "How to play". Sound, haptics and reduced motion follow the
  device preferences.

---

## 4. Rules and mechanics

### 4.1 The ring and its geometry (ours; not a honeycomb)

A ring is seven distinct letters: one **heart** and six **petals**. It is drawn as a sea anemone, top view:

```
            ( B )
     ( K )    |    ( L )
         \    |    /
          \ (   ) /
     -----(  T  )-----        heart: a round disc; petals: round bulbs on tapered,
          / (   ) \           slightly curved stalks, unevenly spaced so it reads as
         /    |    \          a living thing, never as a lattice of hexagons
     ( N )    |    ( A )
            ( E )
```

- Square SVG, side `S = clamp(248, min(viewportWidth − 48, 320, viewportHeight − 400), 320)` px.
- Heart: a circle, diameter `0.28 S` (90 px at 320), filled `accent-soft` with an `accent` rim.
- Petals: circles, diameter `0.215 S` (69 px at 320, 53 px at the 248 floor, always ≥ 44 px), filled
  `surface-2` with a `line` rim. Petal `k` (0..5) sits at angle `−90° + 60° × k + [4, −3, 5, −4, 3, −5][k]`
  degrees and at radius `0.36 S + [0, 6, −4, 5, −3, 4][k]` px from the centre. Each is joined to the heart by
  a tapered stalk (a filled quadratic curve, 10 px wide at the heart, 5 px at the bulb).
- No hexagons, no shared edges, no flat tiling. Letters are uppercase Fraunces; the heart letter is larger.
- Each letter is an absolutely positioned `<button>` over the SVG (label "T, heart letter" / "B, petal").

**Sway** permutes which letter sits on which petal slot (never the heart). The new order always differs from
the old one. It is local to the device and persisted per ring (`idb-keyval`). The initial order is a seeded
shuffle of the stored petals (`rng(hashSeed('word-anemone', ringKey, 'order'))`) so both phones start alike.

### 4.2 Which ring today

- The Raft day is `dayKey = raftDayKey()` from `word-duo-kit` (one day for the whole Raft; the kit owns the
  rollover hour, suggested 04:00). `ringKey = 'd.' + dayKey`.
- `dayNumber(dayKey)` = whole days from `2026-01-01` to `dayKey` (pure date arithmetic, may be negative).
- `P = RING_PACK.length`; `cycle = floor(dayNumber / P)`; `position = dayNumber mod P` (non-negative).
- `index = seededIndex(P, hashSeed('word-anemone', 'ring-cycle', space.id, String(cycle)), position)`.
  No ring repeats within a cycle of `P` days, and each Raft has its own order.
- `puzzle = ringFromPack(index)`. Guard against dictionary drift: run `solveRing(dict, puzzle)`; if it has
  fewer than 12 required answers or no full bloom, try `position + 1, + 2 …` (at most 5 tries, then accept).
- The payload (5.2) stores the letters plus `requiredCount`, `maxScore` and `bloomCount` from that solve, so
  both phones use the same thresholds even on different builds. Created with
  `usePuzzle('word-anemone', ringKey, generate, { genVersion, dictVersion, enabled })`, where `enabled` is
  `useRaftDay().ready` and (the ring is already stored, or the dictionary is ready). The hook's `offline` status is
  the "no ring yet and no connection" empty state.
- Pack contract (owned by `word-puzzle-kit`): every ring has at least one common full bloom, no letter `s`,
  20 to 45 required common answers, nothing denied.

### 4.3 Entering a word

Legal shape: at least 4 letters, only the ring's seven letters (each usable any number of times), and the
heart letter at least once. Maximum entry length 15.

On **Add**, in this order:

1. Empty entry → bump, nothing else. Dictionary not ready → the kit's "still washing in" toast.
2. Ring closed (4.11) → the rollover flow instead of a check.
3. (Then-tier) The entry matches a bud **I** left that is still open → confirm "You left this one for Robin.
   Add it yourself after all?" **Add it** continues; **Keep it for Robin** clears the entry.
4. `res = checkWord(dict, raw, { minLength: 4, maxLength: 15, mustInclude: heart, allowedLetters: letters,
   seen })`, through `useWordEntry(...).submit()` with `clearOn: 'ok'`, where `seen` is every word in the
   found collection plus my pending words.
5. Rejections (no penalty, entry kept, entry line wobbles):

   | Reason | Toast |
   |--------|-------|
   | `too-short` | "Anemone words need 4 letters." |
   | `rule` (the heart is missing; other letters cannot be typed) | "Every word needs the heart letter, T." |
   | `repeat`, found by me | "Already in the net." (the chip pulses) |
   | `repeat`, found by partner | "Robin already found that one." |
   | `unknown`, 8 letters or fewer | "Not in our dictionary." with the kit's **That's a word!** button |
   | `unknown`, 9+ letters, long dictionary not loaded | "Our dictionary stops at 8 letters. Ask Robin to vouch?" with the same button |

   Exception before the `unknown` toast (then-tier): if the word matches an incoming open bud or the sealed
   secret of a made-for-you ring (`matchesSealed`), it is accepted as in step 6 even though this phone's
   dictionary does not know it.
6. Accepted → classify and claim (4.4):
   - `req = solution.required` contains the word (this phone's `solveRing`).
   - `bloom = letterMask(word) === letterMask(letters)` (uses all seven letters).
   - `pts = RING_SCORE(word, bloom)`.
   - `deep = res.deepFind`; `raft = res.tier === 'lexicon'`.
   - `assist` = sender of the matching incoming bud, if any.

The play kit's `useWordEntry` already plays accept and reject effects, shows the deep-find toast and calls
`recordFind`; this module passes `messages` for the copy above and `praise: false` (it shows its own line,
6.2, together with the points).

Words of 9+ letters: v1 core validates against the `core` dictionary only (3 to 8 letters). Then-tier: after
the core dictionary is ready, try `loadDictionary('long')` in the background; if it resolves, wrap the two
with `withLong(core, long)` (an object that delegates to `core` and answers `has`, `inBase` and `isDeepFind`
from `long` for words of 9+ letters) and pass that to the entry hook. If it rejects, stay on `core`.

### 4.4 Claiming (one word, one finder)

Collection `word-anemone.found.<ringKey>`, document id = the word.

1. Add the word to my local **pending** set (persisted; chip shown at once, dashed until confirmed; its
   points count in my provisional gauge).
2. `db.set(coll, word, foundDoc, { ifRev: 0 })`.
3. Resolved → remove from pending; run the moment checks (4.8).
4. `ConflictError` → remove from pending; toast "Robin got there a heartbeat before you."; no points; the
   word shows under the partner's badge when their document syncs.
5. `OfflineError` → keep it pending with the offline chip; retry all pending words, oldest first, whenever
   `useConnection().online` turns true and on mount. A conflict at that point resolves as in step 4.

Pending words are never used for rewards, notifications, feed posts or the stored summary; only confirmed
documents are. The first finder keeps the word for good; found documents are never edited or deleted by play.

### 4.5 Scoring and the seven tide ranks

`RING_SCORE` comes from `word-kit` and must not be redefined: 4 letters = 1 point, +2 for each further letter
(`2 × length − 7`), and a full bloom adds 8.

| Letters | 4 | 5 | 6 | 7 | 8 | 9 | full bloom, 7 letters | full bloom, 8 letters |
|---------|---|---|---|---|---|---|----|----|
| Points | 1 | 3 | 5 | 7 | 9 | 11 | 15 | 17 |

- **Tide score** = sum of `pts` over confirmed found documents with `req: true` (plus my pending required
  words, in my own view only). Deep finds and Raft words add 0.
- **Maximum** `M = payload.maxScore` (sum of `RING_SCORE` over the common answers, full-bloom bonus included).
- **Percentage** shown = `min(100, floor(100 × score / M))`.
- **Thresholds**: for percentages `[0, 5, 15, 30, 50, 70, 100]`, `t[i] = ceil(p[i] × M / 100)` in integer
  arithmetic, then forced strictly increasing (`t[i] = max(t[i], t[i−1] + 1)`), with `t[6] = M`.
  Examples: `M = 96` → 0, 5, 15, 29, 48, 68, 96. `M = 34` → 0, 2, 6, 11, 17, 24, 34.

| # | Rank | From | Line shown on reaching it |
|---|------|------|---------------------------|
| 1 | Low Water | 0 % | "The ring is open. Wet a paw." |
| 2 | First Ripple | 5 % | "Something stirred." |
| 3 | Turning Tide | 15 % | "Here it comes." |
| 4 | Half Tide | 30 % | "Halfway up the rocks. The otters approve." |
| 5 | High Tide | 50 % | "Lapping at the good towel." |
| 6 | Spring Tide | 70 % | "Higher than anyone forecast." |
| 7 | King Tide | 100 %, and three words from each partner | "Every everyday word, and both of you in it." |

- Rank = the highest `i` with `score ≥ t[i]`, except that rank 7 also needs `count[me] ≥ 3` and
  `count[partner] ≥ 3`, where `count` is every confirmed word by that member on this ring: common words, deep
  finds, Raft words and opened buds all count.
- **Brimming**: `score ≥ M` without the joint condition. The rank stays Spring Tide, the gauge is full with a
  quivering surface, and the status line says who is short: to the partner who is short, "Sam filled the
  ring. Three words of yours crown it, and any word counts: deep finds too." (with "1 of 3" progress); to
  the other, "Brimming. King Tide needs three words from Robin (1 so far). Leave them a bud?"
- A gentle steer before that happens: when 3 or fewer common answers remain and the partner has fewer than
  3 words, my status line reads "Nearly full, and Robin has barely dipped a paw. Leave them a few?" It
  never blocks an entry.
- Ranks never go down during a day. Every rank from 1 to 6 is reachable by one partner alone.
- Made-for-you rings and replays use the same table without the joint condition (rank 7 at `score ≥ M`).

Worked example on the fixture ring (6.5), assuming `M = 96`: Sam adds TANK (1), TABLE (3), TABLET (5) = 9 →
First Ripple. Robin adds NETBALL (7) and BLANKET (full bloom, 15) → 31 → Half Tide (29). TENABLE is 7 letters
without K, so it scores 7 and is not a full bloom.

### 4.6 Soundings (the free computed hint)

`soundings(required, found)` is a pure function of this phone's required list and the confirmed found words:

```ts
interface Soundings {
  letters: string[];                         // first letters with at least one required answer, a → z
  lengths: [4, 5, 6, 7, 8];                  // 8 means 8 or more
  cells: Record<string, Record<number, { total: number; left: number }>>;
  rowLeft: Record<string, number>; colLeft: Record<number, number>;
  wordsLeft: number; pointsLeft: number; bloomsTotal: number; bloomsLeft: number;
}
```

- Free, unlimited, never costs Shells, never reduces rewards (overview 3.7).
- The first time a member opens the sheet for a ring, their phone merges `soundingsAt: now()` into their
  `MeDoc` for that ring. A day where either partner has `soundingsAt` carries the otter badge on its day card
  and in the archive row. Nothing else changes.
- Counts are about common answers only. They update live as either partner finds words.

### 4.7 Deep finds, Raft words and vouching

- A valid word outside the common list is accepted, claimed like any word with `req: false`, and shown on the
  Deep finds shelf. `recordFind(word, 'word-anemone')` runs immediately (co-op; nothing to spoil) and the
  kit's "Deep find! … goes in the Pocket." toast shows when it was the Raft's first.
- An unknown word can be sent for vouching from its toast (`VouchPrompt`); the play kit's limits apply (at
  most 5 pending asks). Once vouched it can simply be entered again the same day, and lands on the shelf
  with the tag "ours". Asks surface in `VouchInbox` on Today; they never pop up over the partner's ring.
- A full bloom that is not a common word is still celebrated as a full bloom and scores 0 tide points.

### 4.8 Moments (evaluated after each of my confirmed claims, and on mount)

All derived from confirmed documents; each guarded so it happens once (section 7 has the keys).

| Condition | What my phone does |
|-----------|--------------------|
| The rank after this claim is higher than before | Rank-up animation; remember that my visit raised the rank |
| My word is a full bloom and no earlier confirmed full bloom exists on this ring | Full-bloom celebration; notify partner; feed moment |
| Any full bloom of mine after the first | Full-bloom celebration only |
| The rank **is** 7, however it got there (my claim, my partner's claim, or found on opening) | King Tide celebration once per device (`seenRank`); the keyed `king:<dayKey>` milestone |
| Rank ≥ 4 and I have at least 1 word | Report my finish once (7.1) |
| Rank ≥ 5 and both partners have at least 1 word | Report together once (7.1); `markToday()` on the tally |
| Both partners have at least 1 word | `useBothPlayedTally('word-anemone').markToday()` |

A phone that observes a higher rank than it last showed (`seenRank`, local) plays the rank-up animation once,
whoever caused it. This is how the partner's phone celebrates, live or on the next open.

**Two last words at once.** If both partners claim the final missing words in the same moment, neither phone sees
rank 7 at the time of its own claim. So the King Tide post must never hang on "my claim completed it": every phone that
observes rank 7 on a daily ring sends the milestone, and its key makes the feed show it once.

**Rank notification on leaving.** When the Today screen unmounts or the page becomes hidden: if the current
rank is higher than `MeDoc.notifiedRank`, I confirmed at least one word during this visit, and I have a
partner, then merge `notifiedRank = rank`; and unless presence shows the partner on this ring right now, call
`notify.partner` with the day's rank key (7.2). One inbox item per day per recipient, always the highest rank.

### 4.9 Buds (then-tier)

A bud is a word I know and choose not to add, left for my partner. Built on `useHintGifts('word-anemone',
ringKey)` with `kind: 'bud'`.

- **Leaving one**: with 4+ letters typed, tap **Bud**. The entry is checked exactly as in 4.3; any rejection
  shows the same toast. If valid and unfound: (confirm, unless switched off) "Leave BLANKET for Robin? They'll
  see BL · 7." → `send('bud', { prefix: word.slice(0, 2), length: word.length, sealed: sealWord(word, salt) },
  { notify: false })` with `salt = newId()` (the one-per-day notice of 7.2 replaces the kit's own). The plaintext is kept only in this device's local map (`word-anemone:buds`) so my own
  strip can show it. Toast: "Left as a bud for Robin: BL · 7."
- **Limits**: the kit allows 5 buds from me per ring in total, opened or not (show "{n} left" on the button; at 0 it is
  disabled with "That's all five for today"); no bud for a word that is already found or already a bud.
- **State is derived, never written**: a bud is **open** while no confirmed found word satisfies
  `matchesSealed(bud.sealed, word)`; otherwise it is **opened** (finder = partner, the found document carries
  `assist`) or **taken back** (finder = me). At rollover an open bud is **unopened**.
- **Receiving**: incoming open buds show in the strip; the first view calls `open(id)`. When my accepted word
  matches one, the found document gets `assist: bud.from`, the bud chip unfurls into the word, and the line
  reads "A bud from Sam, opened. +7".
- **Taking back**: 4.3 step 3, or tapping my bud chip → **Add it myself after all**.
- A bud is the only way to gift a hint. There is no "ask for a hint" button (nothing to nag a partner with).

### 4.10 A ring made for you (then-tier)

Built on `usePuzzleMail<GiftPub, GiftSecret>('word-anemone')`, `kind: 'ring'`.

**Making.** The secret is *content*, so it skips dictionary validation (overview 3.1): any string that
normalises (`normalizeWord`) to 7 to 15 letters a–z with exactly 7 distinct letters. Then
`ringFromWord(dict, word)`:

| Result | Shown |
|--------|-------|
| fewer or more than 7 distinct letters (checked locally first), or `need-seven-distinct` | the live helper line in 3.7 |
| `too-few-answers` | "Hardly anything else grows from those letters. Try a word with friendlier ones." |
| `too-many-answers` | "Those letters make a jungle. Try another word (an S usually does it)." |
| `ok` | preview ring, "{requiredCount} everyday words hide in this ring." |

On send: `solveRing` once for `maxScore`, then `send({ kind: 'ring', title, pub, secret: { word, note } })`
where `pub` holds the letters, counts, `len` and `sealed = sealWord(word, salt)`. The plaintext word and the
note live only in the strict-private secret document. Limit: 3 of my rings unsolved at a time.

**Playing** (recipient only; the maker's screen is read-only). `ringKey = 'c.' + mailId`; found collection
`word-anemone.found.c.<mailId>`. Rules are 4.3 to 4.7 with these differences: no buds; ranks without the joint
condition; no daily rewards or rank notifications. `markOpened(id)` on first view.

- **Finding the secret**: an entry with `matchesSealed(pub.sealed, word)` is accepted (even if this phone's
  dictionary does not know it), claimed, celebrated as a full bloom, and `finish(id, 'solved', { words,
  pct, helps })` is called. The maker's phone reveals the secret when next online (`revealSecret`, automatic
  in the kit). The word itself is shown at once (the recipient just typed it); the note appears when
  `secretOf(id)` is non-null. This is the one place this module accepts a reveal that waits for the other
  phone, and only for the optional note.
- **A little help**: first tap reveals the secret's first letter, second tap its second letter (each after a
  confirm). The recipient's phone cannot read the plaintext, so it finds the letters by testing the 7 ring
  letters against the sealed slots (`sealedLetterAt(sealed, index, letter)` from `word-kit`); `helps` (0, 1
  or 2) is stored in my `MeDoc` for the ring and shown on the solved card.
- **Show me the bloom**: confirm, then `finish(id, 'gave-up')`. The screen says "Asked Sam's phone for the
  word. It surfaces when they do." and shows the word once the secret is revealed.
- After solving or giving up the ring stays open for more words; it never closes.

### 4.11 Rollover and the day card

- A daily ring is **open** while `raftDayKey(now()) === dayKey`, and **closed** afterwards. No write closes it.
- `useRaftDay()` from the duo kit re-renders at the rollover and on coming back to the app; no timer of our own. When
  `dayKey` has changed: a claim already in flight is honoured if `raftDayKey(now() − 3000) === dayKey` (3-second grace);
  otherwise the entry is cleared and a `Dialog` says "The tide went out on yesterday's ring." with **See
  yesterday's card** and **Today's ring**.
- Offline words found before rollover stay pending and are still claimed against the old ring when the
  phone reconnects (`at` = the time they were found). They are the only late writes.
- **Summary.** The first phone to open Anemone after a ring closes writes `final` into
  `word-anemone.days/<dayKey>` with `db.update` (compare-and-set; first writer wins) for each of the 7 most
  recent closed days that have found words and no `final`, or whose `final.n` differs from the number of
  found documents (late words). `final` holds the score, maximum, rank, the found words with finder index
  and flags, and the soundings badge (5.2). The answers nobody found are **not** stored; each phone
  recomputes them from its own solve when showing the card.
- A day with no found words gets no summary and shows as "untouched". Nothing anywhere mentions a missed day.
- Moments for a closed day (finish, together) are still reported by a phone that had not yet done so, on
  its next open (4.8 conditions, keys per day), so a partner who played in the morning and never came back is
  not short-changed.

### 4.12 Past rings (then-tier)

- Any day from the Raft's first day to yesterday. Letters come from the stored daily document if one exists,
  else from `ringForDay(space.id, dayKey)` (4.2) computed locally and not stored.
- A replay is private to the device: found words in `idb-keyval` (`word-anemone:replay:<dayKey>`), no shared
  documents, no rewards, stats, notifications or feed posts. Deep finds are still recorded and vouching
  still works (both are Raft-wide by design).
- Same acceptance and scoring rules; ranks without the joint condition; Soundings free. **Show what's
  left** ends the replay and lists the remaining common answers; **Start over** clears it.
- The day card of a played day is not hidden before a replay; replays are for fun, not for proof.

### 4.13 Edge cases

- Both phones open a new day at once → `usePuzzle` create-if-absent; one ring wins; both show it.
- Different cached builds → play is never blocked by `dictVersion` or `genVersion`. `req` and `pts` are
  whatever the finder's phone decided and are trusted as stored; thresholds come from the stored `maxScore`.
  The percentage is capped at 100. Missed-word lists on the day card may differ slightly between phones.
- A word the partner's phone would reject (vouched since, newer build) is shown as found.
- Zero words all day is a valid day. One-member Raft: counts and gauge show one member; no King Tide.
- The same member on two devices: pending words live on the device that found them; confirmed words sync.
- Typing while the partner's same word lands: my check sees it in `seen` and answers "Robin already found
  that one."
- The partner un-pairs: documents stay; attribution falls back to the play kit's neutral owner style.
- A found document whose word is not legal for this ring (should not happen) is ignored by all derivations.

---

## 5. Data model

### 5.1 Collections

| Collection / id | Written by | Write type | Shape |
|-----------------|-----------|------------|-------|
| `word-anemone.daily` / `d.<dayKey>` | `usePuzzle` | compare-and-set create-if-absent | `StoredPuzzle<RingPayload>` |
| `word-anemone.found.<ringKey>` / `<word>` | the finder | `db.set` with `ifRev: 0` | `FoundDoc` |
| `word-anemone.me` / `<ringKey>.<memberId>` | that member only | plain `merge`; `reported.*` flags by `db.update` | `MeDoc` |
| `word-anemone.days` / `<dayKey>` | first phone after close | `db.update` (compare-and-set) | `DayDoc` |
| `word-anemone.hints` / kit-defined | `useHintGifts` | plain | `HintGift` with `BudPayload` (then) |
| `word-anemone.mail` / kit-defined, plus its secret | `usePuzzleMail` | kit-defined; secret is **strict private** | `PuzzleMail<GiftPub>` / `GiftSecret` (then) |
| `word-anemone.tally` | `useBothPlayedTally` | kit-defined | only grows |
| `word-kit.lexicon`, `word-kit.finds` | `word-kit` only | via `useLexicon`, `recordFind` | shared domain contract |

`ringKey` is `d.<dayKey>` for dailies and `c.<mailId>` for made-for-you rings. All ids use `[A-Za-z0-9._-]`.
No realtime channel is used in v1. The only private documents are the made-for-you secrets.

### 5.2 Document shapes

```ts
interface RingPayload {
  letters: string;            // 7 chars, heart first, then the six petals as in the pack ('tabekln')
  packIndex: number;          // for debugging only; never used to rebuild the ring
  requiredCount: number;      // common answers, from the creator's solveRing
  maxScore: number;           // M
  bloomCount: number;         // common full blooms
}

interface FoundDoc {
  w: string;                  // equals the document id
  by: MemberId;
  at: number;                 // now() when found (for late offline words: when it was found)
  pts: number;                // RING_SCORE(w, bloom), stored even for deep finds
  req: boolean;               // true = common answer, counts toward the tide
  bloom?: true;               // uses all seven letters
  deep?: true;                // deep find (in the base dictionary, not common)
  raft?: true;                // accepted through the Raft lexicon
  assist?: MemberId;          // opened from this member's bud
}

interface MeDoc {
  ring: string; member: MemberId;
  soundingsAt?: number;       // first time I opened Soundings on this ring
  notifiedRank?: number;      // highest rank (1..7) I have told my partner about
  reported?: { finish?: true; together?: true };   // set by db.update; report only if this call set it
  helps?: 0 | 1 | 2;          // made-for-you rings: letters of the secret I asked for
}

interface DayDoc {
  swept?: true;                                   // its found documents were tidied away (then-tier housekeeping)
  v: 1; letters: string; max: number; requiredCount: number;
  final: {
    n: number;                                    // number of found documents summarised
    score: number; pct: number; rank: 1 | 2 | 3 | 4 | 5 | 6 | 7;
    members: MemberId[];                          // index order used below (1 or 2 entries)
    counts: number[]; points: number[];           // per member index
    words: [w: string, finder: 0 | 1, flags: number][];   // flags: 1 req · 2 bloom · 4 deep · 8 raft · 16 assisted
    soundings: boolean; closedAt: number; closedBy: MemberId;
  };
}

interface BudPayload { prefix: string; length: number; sealed: SealedWord }     // then-tier

interface GiftPub {                                                              // then-tier
  letters: string; requiredCount: number; maxScore: number;
  len: number;                // length of the secret word
  sealed: SealedWord;         // lets the solver's phone recognise the secret without holding it
  genVersion: number; dictVersion: string;
}
interface GiftSecret { word: string; note?: string }                             // strict private
```

Sizes: a found document is under 120 bytes; a day has 20 to 60 of them; `final` is under 4 KB.

### 5.3 Local-only state (never synced; `idb-keyval`)

- `word-anemone:pending:<ringKey>` → `{ w, at, pts, req, bloom?, deep?, raft?, assist? }[]` (4.4).
- `word-anemone:order:<ringKey>` → the current petal order (Sway).
- `word-anemone:seen:<ringKey>` → `{ rank: number; at: number }`: the last rank this device animated and when
  it last showed the list (drives "while you were out" and the new-chip dots). Keep the 14 most recent.
- `word-anemone:replay:<dayKey>` → `{ words: string[]; startedAt: number; shown: boolean }`.
- `word-anemone:buds` → `{ [giftId]: word }` for buds left from this device.

Settings: `useMySetting('word-anemone.soundingsOk', false)`, `…sway` (true), `…ticker` (true),
`…confirmBud` (true); first-visit flag through `useHowTo('word-anemone')`.

Presence: `setPresence({ anemone: ringKey })` while a play screen is mounted and visible; cleared on leave.
Used only for the partner's avatar dot and to skip a rank notification the partner just watched happen.

### 5.4 Derived, never stored

`solveRing` output, classification sets, score, percentage, thresholds, rank, Brimming, per-member counts,
Soundings, bud states, the catch-up line, the unfound answers on a day card, archive rows. Each is a pure
function of documents plus the dictionary (section 11.3).

---

## 6. Content needed

Anemone is pack-driven; its authored content is small and all of it is new writing in the domain voice (warm,
brief, a little dry; on the couple's side). No currency words anywhere (no shells, no pearls), nothing that
echoes another ring game's vocabulary: our words are heart, petal, sway, bud, full bloom, soundings, tide.

### 6.1 Ranks (7; complete in 4.5)

Names and lines are in the table in 4.5 and ship as `data/ranks.ts`. Two alternates per rank line are welcome.

### 6.2 Toasts and praise (about 30 strings)

Praise shown with the points when a word lands, one fixed line per length:

| Word | Line |
|------|------|
| 4 letters | "A nibble. +1" |
| 5 letters | "A proper mouthful. +3" |
| 6 letters | "The anemone's delighted. +5" |
| 7 letters | "A feast. +7" |
| 8 or more | "It can barely close its petals. +9" |
| Full bloom | "FULL BLOOM! Every letter open. +15" |
| Deep find | the kit's "Deep find! QUOLL goes in the Pocket." |

Other examples: "Every word needs the heart letter, T." · "Robin already found that one." · "Robin got there a
heartbeat before you." · "Left as a bud for Robin: BL · 7." · "A bud from Sam, opened. +7" · "Offline: words
wait here and join the list when you're back." · "The tide went out on yesterday's ring."

### 6.3 How-to steps (`HowToSheet`, 5 steps, each with a tiny SVG)

1. "Seven letters: one heart, six petals. Tap them to spell."
2. "Words need 4+ letters and must use the heart. Use any letter as often as you like."
3. "One list for the two of you. Your partner's finds drop in with their colour."
4. "Longer is better, and a word using all seven is a full bloom. Fill the tide together."
5. "Stuck? Soundings are free: how many words are left, by first letter and length."

### 6.4 Day-card closing lines (21: three per final rank)

Chosen by seeded pick from the day key. Placeholders `{a}`, `{b}` (names), `{n}` (words left), `{word}`
(longest found word). Low ranks are never scolded. Examples:

- Low Water: "The ring kept its own counsel that day."
- First Ripple: "A paw in the water. That counts."
- Turning Tide: "{word} was the catch of the day."
- Half Tide: "Halfway up the rocks, and nobody got wet socks."
- High Tide: "A good day's combing. {n} stayed under."
- Spring Tide: "So close you could hear the last {n} giggling."
- King Tide: "Every everyday word. {a} and {b}, take a bow."
- With soundings: (suffix) "A little plumb line never hurt anyone."

### 6.5 Fixture ring and example pack entries

Test fixture (in `logic/fixtures.ts`): heart `t`, petals `a b e k l n` (stored `tabekln`). Words the tests
may use after the builder has confirmed each one with `solveRing`: tank (1), talk (1), table (3), bleat (3),
tablet (5), talent (5), kettle (5), netball (7), tenable (7, not a full bloom: no K), blanket (full bloom, 15).
Not legal: bleak and ankle (no heart), tables (S is not in the ring), tab (too short).

`RING_PACK` is written and vetted by `word-puzzle-kit`, not here. For orientation only, entries look like
this (heart first; these eight are format examples from words with seven distinct letters and no `s`; their
answer counts are unchecked and the pack builder decides whether any of them qualify): `tabekln` (blanket) ·
`iaelmnr` (mineral) · `ndehrtu` (thunder) · `ladhioy` (holiday) · `tceipru` (picture) · `caeilnp` (pelican) ·
`odhilnp` (dolphin) · `adeinpt` (painted).

### 6.6 Otter commentary (about 20 one-liners)

Shown under the gauge now and then and on the day card, chosen by seeded pick; never about who did less.
Examples: "I had that one. In my head. Yesterday." · "It's always a seven-letter word hiding in plain
sight." · "The anemone says thank you. I think. It waved." · "Two paws on one list. Best kind of list." ·
"There's a word with a K in it. I can feel it in my whiskers." · "Left you a bud. Don't say I never."

### 6.7 Made-for-you copy (about 12 strings; then-tier)

Examples: "Hide a word in a ring for Robin." · "Sam made you a ring. There's a word in it with your name on
it. Possibly literally." · "Secret bloom: 7 letters." · "Sam's word was BRIDGET." · "Sam's note surfaces when
their phone next does." · "Robin is 12 words in and hasn't found your bloom yet."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Rewards and stats go through `wordMoment('word-anemone', event)`; the platform's caps decide amounts and this
module never names an amount. Each member's phone reports that member's own events, guarded by a `db.update`
on their own `MeDoc` that sets the `reported` flag: report only if this call made the change; if offline,
retry on the next visit. Every `finished` and `together` also carries a `ref` (the kit's idempotency key): `ringKey`
for a daily ring (`d.<dayKey>`), `c.<mailId>` for a made-for-you ring. `finished` is sent **without** an `outcome`:
in co-op the kit pays the pair a Pearl for `outcome: 'clear'`, and Half Tide can be reached alone.

### 7.1 Events

| When | Event sent by my phone |
|------|------------------------|
| The couple's rank is 4 (Half Tide) or higher and I have at least 1 word on that day's ring | `finished` · `ref: ringKey` · `mode: 'coop'`, no outcome (once per member per day) |
| The rank is 5 (High Tide) or higher and both partners have at least 1 word | `together` · `reason: 'anemone-high-tide'` with `ref: ringKey` (from both phones; the shared `ref` makes it one Pearl) |
| King Tide reached | `milestone` · `key: 'king:<dayKey>'` · feed text below (sent by every phone that sees rank 7; shown once) |
| First full bloom of the day | `milestone` · `key: 'bloom:<dayKey>'` (sent by the finder's phone) |
| A day's summary is written and its percentage beats every earlier `final.pct` | `best` · `key: 'day-pct'` · higher is better (the kit keeps bests per member, so each phone reports it for itself when it first sees the summary) |
| …and its word count beats every earlier day | `best` · `key: 'day-words'`, likewise |
| I find the secret of a made-for-you ring | `finished` · `mode: 'coop'`, no outcome, then `together` · `reason: 'gift-ring'` (both with `ref: 'c.<mailId>'`), then `milestone` · `key: 'gift:<mailId>'` |

Nothing is reported below Half Tide, for replays, for giving up on a made-for-you ring, or for opening
Soundings. Deep-find Shells and milestones are handled inside `word-play-kit` / `word-kit`.

### 7.2 Notifications (`notify.partner`, all keyed; nothing else is ever sent)

Every key below also ends in `:<recipient's member id>`: clearing a key clears it in both inboxes, and the partner's
own rank notice must survive my opening the ring. Sending a key again replaces the old item and marks it unread.

| Trigger | Kind | Title · body | Key | Cleared |
|---------|------|--------------|-----|---------|
| I leave the ring having raised the rank (4.8) | `info` | "High Tide in the Anemone" · "{me} took today's ring up to High Tide. 19 words in." | `word-anemone:rank:<dayKey>` (same key all day, so one item, always the highest rank) | when the partner opens that ring, or at rollover |
| First full bloom of the day | `info` | "Full bloom!" · "{me} found today's seven-letter stunner." (the word is not in the text) | `word-anemone:bloom:<dayKey>` | when the partner opens the ring |
| I leave a bud (then) | `gift` | "{me} left you a bud" · "First two letters and a length. The rest is yours." | `word-anemone:bud:<dayKey>` (one per day) | when the partner opens the ring |
| I send a made-for-you ring (then) | `gift` | "{me} made you a ring" · "{title}" | `word-anemone:mail:<mailId>` | on `markOpened` |
| Vouch asks | — | sent and batched by the word kits | — | — |

Links: `link('word-anemone', '/')`, `link('word-anemone', '/ring/<mailId>')`. Never: reminders, "the ring is
waiting", anything about a day nobody played, anything reporting how little a partner did.

### 7.3 Activity feed (each once, posted by the `milestone` moments of 7.1; no separate `activity.post`)

- King Tide: "reached King Tide in the Anemone together" (`together: true`, link to the day).
- First full bloom of the day: "found the full bloom in today's Anemone".
- Made-for-you ring solved: "found the word {maker} hid in a ring" (`together: true`).
- Nothing for ordinary words, lower ranks, Soundings, buds or replays.

### 7.4 Stats

Through the kit: plays and clears (from `finished`), bests (`day-pct`, `day-words`). "Days we both played"
through `useBothPlayedTally` (only ever grows; no streak). Derived from `word-anemone.days` for the archive
header: King Tides, full blooms found, total words per member, highest rank ever, and the day with most words.

---

## 8. Juice and delight

- **Idle**: the petals sway on slow, out-of-phase CSS transforms (±3°, 4 to 6 s periods); the heart breathes.
  Switchable in settings; off under reduced motion.
- **Tap a letter**: the bulb squashes and springs back, a small bubble carries the letter up to the entry
  line; `wordFx.key()`. Delete: `wordFx.backspace()`. Sway: the petals swirl a third of a turn and settle in
  their new slots; `wordFx.shuffle()`.
- **Accepted**: the petals curl inward for 250 ms as if the anemone swallowed the word, a ripple in my
  member colour runs outward, `floatText('+5')` rises from the heart, the chip drops into the found strip
  (the play kit's accept sound scales with length).
- **Rejected**: the entry line wobbles (`shakeKey`), the petals shiver once.
- **Partner's find, live**: a small plain fish in the partner's colour darts across the ring from the
  nearest edge and their chip lands; `sfx.play('pop', { volume: 0.4 })`; ticker "Robin: KELP +1" for 2 s.
- **Rank up**: the gauge water surges to the next mooring post with a wave crest, the rank name flips in
  Fraunces, `sfx.play('levelup')`, `haptics.success()`; Half Tide and above add `celebrate('stars')`, kept
  small.
- **Full bloom**: every petal flares to 1.2× and a colour wave runs once round the ring, the word is spelled
  out petal by petal with rising `sfx.tone` steps, then `celebrate('stars')` and `haptics.heavy()`.
- **King Tide**: water rises over the whole ring card, both otters float up holding paws, a small crown of
  kelp settles on the heart, `celebrate('confetti')`, `sfx.play('win')`.
- **Brimming**: the gauge surface quivers; the partner's avatar gets a gentle beckoning bob.
- **Buds**: leaving one, the letters fold into a closed bud that drifts to the strip; opening one, it unfurls
  into the word with `sfx.play('flip')`.
- **While you were out**: the gauge replays the climb from the last seen rank in under 2 s; new chips pulse.
- **Day card**: words deal in column by column; the answers that stayed under surface as slow bubbles.
- **Otter cameos**: the partner's otter peeks over the top of the ring while they are present; an otter
  tucks each deep find into its pocket (kit cameo); an otter with a plumb line marks a soundings day.
- Everything goes through `@/core/fx` and `wordFx`, so device sound, haptics and reduced-motion settings apply.

---

## 9. Accessibility and settings

- **Touch only, no gestures**: every action is a tap on a real `<button>` of at least 44 px (smallest petal
  53 px). A hardware keyboard also works (4.3).
- **Screen readers**: letters are labelled "T, heart letter" and "B, petal"; the entry line is a polite live
  region reading the current letters; accepted words announce "table, 3 points, High Tide, 52 percent";
  partner finds announce "Robin found kelp" (throttled to one per 3 s). The gauge is a `progressbar` with
  text "High Tide, 52 percent, 50 of 96 points". Soundings is a real `<table>` with header cells. The ring
  SVG itself is `aria-hidden`.
- **Colour is never the only signal**: finder = member colour plus initial plus solid/dashed pattern
  (`useOwnerStyle`); the heart letter has its dot; pending words are dashed and labelled; ranks are named.
- **Reduced motion**: no sway, no darting fish, no curl; rank-ups and full blooms become a 300 ms highlight
  plus the same text; the catch-up replay is skipped.
- **Text scaling to 200 %**: the gauge row wraps (avatars drop below), the found strip shows one chip, the
  ring keeps its size, the page scrolls vertically.
- **Calm by design**: there is no clock, so there is no calm-mode switch.
- **Both themes** through semantic tokens only (`accent` heart, `surface-2` petals, `primary-soft` water).
- **Settings sheet**: Sway animation · Partner ticker · Confirm before leaving a bud · How to play again.
- **Inclusive content**: nothing authored here assumes anything about the couple; pack answers obey the
  domain deny list.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-anemone` is clean and the unit tests in 11.3 pass.
2. Today shows one round heart and six petals on stalks (no hexagons); every letter is a button; Sway
   reorders only the petals and never repeats the previous order; Delete removes one letter, long-press clears.
3. On two phones of one Raft the same seven letters appear with the same heart, whichever opened first, and
   reloading either phone shows the same ring.
4. A word is accepted only with 4+ letters, only ring letters, the heart at least once, and a dictionary or
   Raft-lexicon match; each rejection shows its specified toast and costs nothing.
5. Points follow `RING_SCORE` exactly: 1, 3, 5, 7, 9 for 4 to 8 letters and +8 for a full bloom (15 for a
   7-letter one); deep finds add 0 to the tide and appear on their own shelf.
6. **Two-phone scenario:** A adds a word; within about a second B's found strip, gauge and counts update with
   A's colour and initial, without B touching anything. B then adds a different word and A sees it the same way.
7. Both phones adding the same word at the same moment yield exactly one found document; one phone shows
   "got there a heartbeat before you" and both lists agree.
8. Thresholds are `ceil(p × M / 100)` for 0, 5, 15, 30, 50, 70, 100 (for `M = 96`: 0, 5, 15, 29, 48, 68, 96);
   the rank name and gauge change at exactly those scores and never go down.
9. With one partner under three words, a complete common list shows Brimming at Spring Tide with the
   explanation; the third word from that partner (a deep find counts) produces King Tide on both phones.
10. The Words sheet groups words by finder with counts and points, offers A to Z, and lists deep finds apart.
11. Soundings counts unfound common answers by first letter and length, updates when either partner finds a
    word, and marks the day with the otter badge once opened.
12. With the network off (ring cached), accepted words show as dashed pending chips and are claimed when the
    connection returns; a word the partner claimed meanwhile resolves in the partner's favour.
13. After the Raft day changes, the old ring accepts nothing (beyond the 3-second grace), yesterday's banner
    appears, and the day card shows who found what, every full bloom (found or revealed), the answers nobody
    found, deep finds, and the soundings badge when it applies.
14. A day nobody played shows as "untouched" and no screen, notification or feed post mentions it.
15. The partner gets at most one rank inbox item per day (the highest rank, sent when the other leaves the
    screen, not while watching) and one item for the first full bloom; nothing else is sent in v1 core.
16. Finish is reported once per member per day at Half Tide, together once at High Tide when both
    contributed, the King Tide and first-bloom feed posts appear once; all survive reloads on both phones.
17. Not paired: the ring is playable alone up to Spring Tide; partner features show `PartnerGate`. Offline
    without a cached ring: the explained empty state with More to do; nothing spins forever.
18. Works at 360 px and 430 px wide in both themes with no horizontal scroll; reduced motion and the
    screen-reader labels behave as in section 9.
19. (Then-tier) A bud shows the partner only its first two letters and length, opens with `assist` credit
    when they enter the word, and can be taken back; a made-for-you ring built from a seven-distinct-letter
    word (dictionary word or not) arrives on the partner's phone, recognises the secret when entered, and
    reveals the note; a past ring replays without writing any shared document.
20. `node scripts/play.mjs word-anemone` passes and its screenshots (today, words sheet, soundings, rank-up,
    day card preview) have been looked at.

---

## 11. Build notes

### 11.1 Size and order

M. v1 core is about 1,200 lines including tests; the then-tier adds about 700 in separate files. Build in
this order; each step leaves something shippable:

1. Pure logic and tests (11.3). 2. Today solo: ring, entry, claim, found strip, gauge. 3. Two-phone polish:
live partner finds, conflicts, pending queue, catch-up line. 4. Words sheet and Soundings. 5. Rollover, day
summary and day card. 6. Moments: rewards, notifications, feed. 7. Then-tier: buds, archive and replay,
made-for-you rings, long dictionary.

### 11.2 Suggested files (`src/features/word-anemone/`)

```
feature.ts                 manifest
App.tsx                    route switch, dictionary gate
config.ts                  RANK_PCTS, limits (MAX_ENTRY 15, MAX_BUDS 5, MAX_OPEN_GIFTS 3), epoch day
logic/ring.ts              dayNumber, ringIndexForDay, ringForDay, makePayload, initialOrder, swayOrder
logic/score.ts             classify, tideScore, thresholds, rankFor, isBrimming, pct, counts
logic/soundings.ts         soundings()
logic/day.ts               isClosed, withinGrace, summarise (FoundDoc[] -> DayDoc.final), unfound, catchUp
logic/moments.ts           momentsFor(before, after, me, partner, meDoc) -> list of effects to run
logic/pending.ts           pending-queue reducer
logic/buds.ts              budState, canLeaveBud, matchBud                      (then)
logic/gift.ts              secretShape, giftPub, probeLetters                   (then)
logic/fixtures.ts  logic/*.test.ts
data/ranks.ts  data/copy.ts  data/lines.ts
hooks/useRing.ts           usePuzzle wiring, solve, order
hooks/useFound.ts          found collection, claim, pending retry, derived state
hooks/useMoments.ts        guards, wordMoment, notify, activity, leave-notification
hooks/useDayClose.ts       rollover watcher, summary writer
components/AnemoneRing.tsx  TideGauge.tsx  EntryLine.tsx  FoundStrip.tsx  BudStrip.tsx  PartnerFish.tsx
screens/Today.tsx  WordsSheet.tsx  SoundingsSheet.tsx  DayCard.tsx
screens/Archive.tsx  Replay.tsx  MakeRing.tsx  GiftRing.tsx                    (then)
e2e.play.mjs  README.md
```

`Today.tsx` takes a `source` prop (`daily` | `gift` | `replay`) so the three play screens share one layout;
the source decides where found words are stored and which rules of 4.5 apply.

### 11.3 Pure-logic units that need tests

- `dayNumber` (epoch day 0, a leap day, a negative day); `ringIndexForDay`: deterministic, differs by Raft id,
  no repeated index within one cycle, wraps into a new cycle with a new order.
- `makePayload`: counts and `maxScore` equal a fresh `solveRing` on the fixture; the drift guard skips a ring
  with no full bloom.
- `swayOrder`: a permutation of the six petals, never equal to the input, heart untouched.
- `classify`: required versus deep versus Raft word; full bloom by mask (blanket yes, tenable no); points
  table 1, 3, 5, 7, 9, 11 and 15, 17.
- `thresholds`: `M = 96` and `M = 34` examples; strictly increasing for every `M` from 10 to 300; `t[6] = M`.
- `rankFor`: each boundary; the joint gate (100 % with counts 12 and 2 is rank 6 and Brimming; 12 and 3 is
  rank 7); solo and gift mode without the gate; one-member Raft never reaches 7; percentage capped at 100.
- `soundings`: totals and remaining per cell on the fixture, 8+ bucket, blooms left, ignores deep finds.
- `summarise`: finder indices, flags, counts, `n`; `unfound` = required minus found, longest first.
- `momentsFor`: rank-up, first bloom only once, finish at rank 4 only for a contributor, together at rank 5
  only when both have a word, nothing from pending words.
- Pending reducer: add, confirm, conflict, offline retry order, de-duplication.
- `isClosed` / `withinGrace` around the rollover instant.
- (Then) `budState` open / opened / taken back / unopened; `canLeaveBud` limits; `secretShape` (distinct-letter
  counting, 7 to 15 letters, names allowed); `probeLetters` finds the first two letters of a sealed word.

### 11.4 End-to-end script

In DEV builds the play screen exposes `window.__anemone = { letters(), words(n), bloom(), deep() }` (the
first `n` unfound common answers shortest first, a common full bloom, one deep find). `e2e.play.mjs` enters
words by tapping letter buttons by label. Cover: same ring on both phones; A adds, B sees it live
(checklist 6); a simultaneous double claim (7); a rank-up screenshot; Words sheet and Soundings; the day card
through `/day/<today>?preview=1`. Rollover itself is covered by unit tests, not by waiting for a real day.

### 11.5 Risks

- **Answer-list quality decides fairness.** A word the couple considers everyday but the common list lacks
  scores nothing. The deep-find shelf and toast soften it; real relief is a good `common-*.txt`.
- **Pack size and drift.** `RING_PACK` is guaranteed 366 rings (`RING_PACK_MIN`), so a cycle lasts at least a year. The stored
  letters, not the index, are the truth, so pack changes between builds never split a Raft.
- **Compare-and-set needs the server.** Ring creation, every claim, the summary and the reporting guards
  fail offline; each has a stated fallback (explained empty state, pending queue, retry on next visit).
  Claims add a round trip per word, so the chip must appear optimistically (4.4).
- **Rollover.** All day logic goes through `raftDayKey()` and `now()`; never `Date.now()` or the device zone.
- **Dictionary reach.** Without `dict-long`, 9+ letter words can only be vouched; the toast says so honestly.
- **Document growth.** About 30 found documents a day. Then-tier housekeeping: for days older than 30 days
  that have a `final`, delete their found documents in batches of 100 (the summary keeps the list).

### 11.6 Scope split

**v1 core (must ship):** today's ring with stored create-if-absent; anemone ring, entry, Delete, Sway; claims
with conflict and offline pending; shared found strip and Words sheet grouped by finder; seven ranks with the
joint King Tide rule and Brimming; deep-find shelf and vouching; Soundings with the otter badge; live partner
finds and the catch-up line; rollover, day summary and day card; finish and together reports, rank and
full-bloom notifications, feed moments; how-to and settings sheets.

**v1 then (same module, in this order):** buds (gifted hints); archive list and unscored replays;
made-for-you rings; two-letter starts in Soundings; long-dictionary support; found-document housekeeping; a
home `Widget` ("Today's ring · High Tide · Robin +3 since you looked").

**Later (not in this build):** half-ring asymmetric mode (each partner sees the heart plus three petals and
must talk to combine them); a weekly giant ring (nine letters, open for a Raft week); rebus petals (a petal
holding an ordered letter pair); a "thinking" indicator for the partner over a realtime channel (dots, never
letters); choosing the heart yourself when making a ring; scheduling a made-for-you ring for a date;
fair-play options from the domain's deferred list.

---

## Changes (critic pass, after the kits were built)

- **Change in code needed:** the `king:<dayKey>` milestone is sent whenever a phone *observes* rank 7, not only right
  after its own claim (4.8). Otherwise two simultaneous last words lose the feed post.
- **Moments:** `ref` on every `finished` and `together`; co-op `finished` carries no `outcome`, so a ring finished by
  one partner alone pays no Pearl (7.1). `best` is per member.
- **Notices:** keys end with the recipient; buds pass `notify: false`. Five buds per ring in total.
- **Rollover** comes from `useRaftDay()`; the 30-second check is gone. `usePuzzle` options are spelled out.
- **Data:** `DayDoc.swept`. **Help letters** use `sealedLetterAt`.
