# Kelp Code (`word-kelp-code`)

Kind: feature · Size: M · Priority: 1 · Domain: Word Shore (`word-`)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `@/core/match`,
`@/core/services`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/nav`, `@/core/registry`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6, 8).

Platform alignment: every SDK and services call below uses the names in `docs/PLATFORM.md` sections 7 and 11.
The Match kit is used as documented in `docs/api/match.md` (`defineGame` with `turn → 'both'`, `useMatch`,
`matchActions`, `MatchShell`); section 11.3 lists the behaviour this module depends on. Kit calls (`word-*`)
follow each kit's `index.ts` and `README.md`. "Changes" at the end says what moved since the first version.

---

## 1. Summary and fantasy

Each of you ties a secret word in kelp and sinks it for the other to find. You crack your partner's word from
letter feedback, they crack yours, each whenever you have a minute, and nobody sees the other's board until
both are done. Then the kelp unwinds and both boards open side by side: fewer guesses wins, and matching
counts is the best result of all, "In sync", where the otters hold paws and the Raft earns a Pearl.

It is made for two because the word was chosen *by* your partner *for* you. Half the fun is cracking it; the
other half is finding out afterwards why on earth they picked "gravy".

---

## 2. Modes and two-player model

| Mode | Model | v1 | What it is |
|------|-------|----|------------|
| **Duel** | made for you (C) + sealed compare (B), fully async | yes | Each partner hides one word for the other, same length. Each cracks at their own pace, no alternation. Reveal when both boards are in. |
| **Solo practice** | solo | yes | The app picks common words, unlimited, same rules. Works offline. |
| Gift | made for you (C) | later | One-way word with a short note that opens on solve. |
| Same Word | sealed compare (B) | later | The app picks one common word; both crack it; sealed compare. |

No AI seat. The Match kit's "versus the otter AI" option is not offered; Solo practice is the away-from-partner
game (this is the "unless its spec says otherwise" case of PLATFORM section 12).

### 2.1 Duel, phone by phone

Terms: the **challenger** starts a duel, the **acceptor** answers it. A **board** is one partner's attempt at
the word the other hid. A partner's **plate** is the number of duels they still owe a move on (4.8).

1. **Challenger hides a word.** On *Hide a word* they pick a length (4, 5 or 6) and the hold-course rule, type
   a word and send it. Their phone writes a private plaintext document and an open **invite** holding only the
   sealed form of the word. The partner gets an inbox item.
2. **Acceptor hides one back.** The acceptor opens the invite, sees the length and rules (never the word), and
   types their own word of the same length. Their phone marks the invite accepted with compare-and-set and
   creates one Match kit match whose config holds both sealed words. From this moment the duel is live for
   both; the challenger gets "Robin's word is ready to crack".
3. **Both crack, in any order, at any time.** Each guess is written as its own small document with a plain
   optimistic write, so guessing works offline and never waits on the other phone or on a turn. Feedback is
   computed on the guesser's phone from the sealed word. While cracking, each partner sees of the other only a
   counter: "Robin · 3 guesses".
4. **A board closes** when the word is cracked, the tenth guess misses, or the player lets it go. The phone
   then plays one Match kit move (`close`, compare-and-set) with the final guess list. The kit keeps the first
   close sealed: the match state does not change until the second one arrives, and then both are applied in one
   step. "Is my board in?" is therefore answered by my guess documents, never by the match state alone.
   If the phone is offline the move is sent automatically when a connection returns; the board is already
   final locally.
5. **Reveal.** When both boards are closed the match is over. Whoever closes second sees the reveal at once;
   the first finisher gets "The reveal is ready". Both boards and both words are shown side by side with the
   verdict. Rematch keeps the settings and starts at step 1 with either partner as challenger.

### 2.2 When the partner is away

Nothing waits on the other phone except the two steps that are inherently theirs (hiding their word, finishing
their board). At every such point the screen is a "never a dead end" panel (`SealedWaiting`) with three
things to do:

- **Practise** at the same length (Solo practice).
- **The next word thing**: crack another live duel, answer another invite, or, if the plate has room, hide a
  new word (up to 3 duels on your plate, so there is nearly always one).
- **Today's Tide Table** (deep link to `word-tide-table`, hidden if that module is not registered).

A finished board never counts against your plate, so an absent partner can never stop you starting new duels.
One optional "Give a nudge" button exists per waiting duel (at most once per hour, at most twice per duel).

### 2.3 Not paired yet

`usePartner() === null`: the lobby and Solo practice work fully; "Hide a word" shows `PartnerGate`.

---

## 3. Screens and flows

Routes (all under `/f/word-kelp-code`, restorable from the URL):

| Route | Screen |
|-------|--------|
| `/` | Lobby |
| `/new?len=5&hc=0&re=<matchId>` | Hide a word (start a duel; `re` marks a rematch) |
| `/i/:inviteId` | Hide one back (answer an invite) |
| `/m/:matchId` | Crack (match active) or Reveal (match over) |
| `/practice?len=5` | Solo practice |

Shared states on every screen:
- **Dictionary loading** (`useDictionary` status `loading`): boards and stored guesses render immediately
  (feedback needs only the sealed word); the keyboard's Enter key is disabled and a slim shimmer reads
  "Fetching the dictionary…". Status `error`: inline card "The dictionary has not washed in yet. Connect once
  and it stays on this phone." with a Retry button.
- **Offline** (`useConnection().online === false`): a small "Offline" chip in the header. Guessing and
  practice keep working. Actions that need the server (accepting an invite, sending a rematch) show an inline
  message, never a blocking spinner.
- `<WordToastHost />` is mounted once in `App.tsx`.

### 3.1 Lobby (`/`)

Purpose: see what is waiting for you, start things, look back.

Top to bottom inside `<Screen title="Kelp Code" subtitle="Hide a word. Crack theirs." actions={how-to, settings}>`:

1. **Record card.** Both otters (`AvatarPair`), head-to-head from `useStats('word-kelp-code').h2h`:
   "You 7 · In sync 2 · Robin 5". Below it, one line per length that has history: "5 letters: you 4.2, Robin
   4.6 average" (computed from finished matches, cracked boards only, one decimal). Hidden until the first
   finished duel; before that the card shows the otters and "No duels yet."
2. **`<VouchInbox />`** (from `word-play-kit`), only when there are pending asks.
3. **For you** (rows that need my action, in this order):
   - Reveal ready (match over, I have not seen it): "The reveal is ready" → `/m/:id`. Accent badge.
   - Invite to me: "Robin hid a 5-letter word for you" · "Hide one back" → `/i/:id`.
   - Live duel with my board open: "Crack Robin's word · 5 letters" · my guess count and their counter →
     `/m/:id`.
4. **Waiting on Robin** (muted rows):
   - My unanswered invite: "Your 5-letter word is waiting for Robin" · overflow menu: Peek at my word,
     Give a nudge (if allowed), Withdraw.
   - My passed invite: "Robin passed on this one" · button Clear.
   - Live duel, my board in, theirs open: "Sealed until Robin finishes" · my `ResultGlyphs` thumbnail.
5. **Actions** (sticky footer): primary "Hide a word" → `/new`; secondary "Practise" → `/practice`. When my
   plate is full the primary is disabled with the helper line "Three duels on your plate. Finish one, or
   practise."
6. **History.** Newest first, 20 rows then "Show more" (20 at a time). `useMatches().finished` stops at 20, so
   the lobby reads `useCollection('word-kelp-code.matches')` (read only; the kit does every write). Each row: date (`formatDay`), both
   words in small caps with each finder's colour chip and otter initial, both `ResultGlyphs` thumbnails, and
   a result chip ("You by 2", "In sync", "Robin by 1", "Called off"). Tap → `/m/:id` (reveal without the
   opening animation).

Empty state (no invites, no matches): `EmptyState` icon 🌿, title "No words in the kelp yet", body "Hide a
word for Robin, then crack the one they hide for you.", action "Hide a word". Practise stays available.
Loading: `Skeleton` rows only until the first cache read (`loading` flags of the hooks); never a spinner for
sync.

### 3.2 Hide a word (`/new`) and Hide one back (`/i/:inviteId`)

One component, two entry points.

Elements, top to bottom:
- Header: "Hide a word for Robin" (new) or "Robin hid a 5-letter word. Hide one back." (answer).
- **Settings row:** `SegmentedControl` Length 4 / 5 / 6 (default: last used, else 5) and `Switch` "Hold
  course" with the helper "Anchored letters must stay put in later guesses." Editable when starting a duel
  (a rematch pre-fills both from `len` and `hc` but they stay editable); shown as read-only chips when
  answering an invite.
- **Word row:** `<WordRow length={n} letters={typed} active />`, letters visible while typing.
- **Commonness meter** (appears once the row is full, see 4.2): a three-step bar with icon and text, plus
  optional info chips ("Double letter. Sneaky.").
- **"Need an idea?"** chip: tapping cycles through inspiration prompts (section 6.2), one at a time, shown
  as a small speech bubble from my otter. Purely decorative; never fills the row.
- `<LetterKeyboard />` (no key marks here).
- Footer: primary button "Tie it in kelp" (new) or "Tie it in kelp and start" (answer). Answer screen also
  has a ghost button "Not now".

Interactions:
- Enter or the primary button with a valid word: if the meter tier is `deep` or `raft`, the button first turns
  into a confirm state ("That is a deep find. Sure?" with "Yes, hide it" / "Pick another"); a `common` word
  goes straight through.
- Invalid entries (4.2) shake the row and toast; nothing is written.
- On success (new): kelp-wrap animation (section 8), then `nav.go('/', { replace: true })` with the toast
  "Hidden. Robin will get a nudge."
- On success (answer): navigate with replace to `/m/:matchId`.
- "Not now": `confirmDialog` "Pass on this one? Robin's word goes back in their pocket." → invite status
  `passed`, back to the lobby.

States:
- Answering an invite that is gone or no longer `open`: `EmptyState` "This word drifted off" with body
  "Robin withdrew it, or it was already answered." and action "Back to the shore".
- Offline while answering: the typed word stays on screen; inline message "Starting the duel needs a
  connection. Your word is safe here." The primary button retries.
- Plate full (4.8) when arriving by deep link: the footer button is disabled with the plate message.
- Unpaired: `PartnerGate`.

### 3.3 Crack (`/m/:matchId`, match active)

Rendered inside `<MatchShell>` (both otters, resign). Layout at 360 × 640 minimum:

```
[ header: back · "Crack Robin's word" · how-to ]
[ partner chip: (otter) Robin · 3 guesses ]   [ my word: ●●●●●  (hold to peek) ]
[ optional banner: "Deep water: this one is off the common list." ]
[ board: past guess rows (scrolls) + the active row ]
[ pips: ●●●○○○○○○○  "7 left" ]   [ hold-course chip if on ]
[ LetterKeyboard with key marks ]
```

- **Board.** One `<WordRow>` per past guess with its marks, then the active row. The board area scrolls
  vertically on its own and auto-scrolls to the active row. Past rows use tile size `md` up to 5 guesses and
  `sm` from the 6th guess on, so ten rows plus keyboard fit without page scroll.
- **Pips.** Ten dots; filled = used. Text "7 left"; at the last guess, "Last one."
- **Partner chip.** Their otter, name and guess count only. It ticks (small bounce) when a new guess document
  of theirs arrives. No letters, no marks, no "done" label while my board is open.
- **My word.** Masked dots; press and hold (or tap to toggle for 3 seconds) shows the word I hid, read from my
  private document. This protects the secret when both are on the same sofa.
- **Keyboard.** `keyMarks` from my rows (anchored beats adrift beats gone). Enter submits (4.3).
- **Overflow menu:** "Let this one go" (4.5), "How to play", "Legend" (`<MarkLegend />` in a `Sheet`).
- **First visit:** the how-to sheet, which ends with the legend, opens once per member
  (`useHowTo('word-kelp-code')` from `word-play-kit`).

After my board closes, the same route shows the **waiting view** instead of the keyboard:
- My finished board (full rows) with a caption: "Cracked in 4." or "This one got away." (my result is mine
  to see; the *word* is shown only if I cracked it).
- `<SealedWaiting>` with the line "Sealed until Robin finishes. Meanwhile:" and the three actions of 2.2.
  The kit component wants a `round`; this module has no sealed round, so it passes a plain object with
  `phase: 'waiting'`, `myDone: true` and `theirDone: false`.
- If the close move has not reached the server yet: small note "Saving your board…" (offline: "Your board is
  safe here and will be sent when you are back online.").
- "Give a nudge" (ghost button) when allowed (7.2).

Errors: unknown match id → `EmptyState` "No duel here" + "Back to the shore".

### 3.4 Reveal (`/m/:matchId`, match over)

Rendered in a plain `<Screen>` (not `MatchShell`, so the kit's own rematch button never appears; see 11).
Uses `<SealedRevealCard title left right verdict onDone>` from `word-duo-kit`.

- **Left** = my board (my guesses at their word), **right** = their board (their guesses at my word). Each
  column: owner's otter and name, the hidden word in display type above the board ("Robin hid GRAVY"), the
  rows with letters and marks, and a footer "4 guesses" / "got away" / "unfinished".
- Tile size is computed so both columns fit side by side at 360 px:
  `tile = floor(((W − 44) / 2 − (n − 1) × 2) / n)` (about 24 px at 6 letters). Tapping a column opens that
  board full size in a `Sheet`.
- **First view** (no `flags.seenAt` for me): curtain and countdown from the card, both words flip in, then
  row k of both boards reveals together every 350 ms, then the verdict banner drops in with its sound and
  otter cameo. Later views and reduced motion: everything is shown at once.
- **Verdict banner** (4.7): one line from the verdict copy deck, plus chips where they apply: "Deep find"
  on a hidden word that is one, "Twin words" if both hid the same word.
- **Actions:** primary "Rematch" → `/new?len=<n>&hc=<0|1>&re=<matchId>` (settings pre-filled). If a rematch
  invite from the partner already exists for this match, the primary reads "Robin wants a rematch. Hide
  yours" → `/i/r-<matchId>`. Secondary "Back to the shore". Plate full: Rematch disabled with the plate line.
- If a hidden word cannot be resolved yet (4.6, practically never): the title shows "…" with the caption
  "Robin's word arrives when their phone is next online."

### 3.5 Solo practice (`/practice`)

- Header "Practise" with `SegmentedControl` 4 / 5 / 6 and a "Hold course" switch (both changeable only
  between words; mid-word they are disabled).
- Same board, pips and keyboard as Crack; no partner chip.
- Overflow: "Show me" (ends the word as a miss and shows the answer), "How to play".
- On finish: result card with the answer, `ResultGlyphs`, "Cracked in 3" or "It was MARSH.", my totals for
  this length ("Played 31 · cracked 29 · average 4.1") and a ten-bar distribution; primary "Next word".
- Works offline once the dictionary is cached. A run in progress is restored after reload (private document).

### 3.6 Sheets

- **How to play** (`<HowToSheet>`): five steps (section 6.4).
- **Settings** (`Sheet`): the kit's `<WordPrefsSection />` (keyboard layout, shared by all word games),
  default length, default hold course. Sound, haptics and reduced motion are device preferences owned by the
  platform and are not duplicated here.

### 3.7 Home widget (`Widget.tsx`)

One light card showing the first that applies: "The reveal is ready" · "Robin hid a word for you" ·
"2 words to crack" · "Hide a word for Robin". Tap opens the matching route. No dictionary load in the widget.

---

## 4. Rules and mechanics

Constants: `LENGTHS = [4, 5, 6]`, `MAX_GUESSES = 10`, `MISS_SCORE = 11`, `PLATE_MAX = 3`,
`NUDGE_GAP_MS = 3_600_000`, `NUDGE_MAX = 2`.

### 4.1 Settings (`DuelCfg`)

- `length`: 4, 5 or 6. Both words in a duel have this length.
- `style`: `'marks'` in v1 (three-mark feedback). `'count'` is reserved (section 11, later).
- `holdCourse`: boolean, default off.
Settings are chosen by the challenger and fixed for the duel. A rematch starts with the same settings.

### 4.2 Hiding a word

Validation of the typed secret uses `checkWord(dict, raw, { minLength: n, maxLength: n })` directly (not
`useWordEntry`, whose `submit()` records deep finds; a secret must not appear in the Pocket before the reveal; the hook with `recordFinds: false` is equally fine).

- Accepted: any word of exactly `n` letters in the base dictionary or the Raft lexicon. Rude or denied words
  are accepted (two adults, typed content); they are simply never *generated*.
- Rejected with shake and toast: wrong length ("Needs 5 letters."), not letters, unknown ("Not in our
  dictionary. Asking Robin to vouch would rather give it away."). No `VouchPrompt` on this screen.
- **Commonness meter** tiers, from `commonness(dict, word)`:

  | Tier | Condition | Meter | Text | Confirm tap |
  |------|-----------|-------|------|-------------|
  | `common` | in base and not a deep find (`!dict.isDeepFind(word)`: the common and familiar tiers) | 3 of 3, tick icon, `good` | "Fair game. A word most people know." | no |
  | `deep` | `dict.isDeepFind(word)` | 1 of 3, wave icon, `warn` | "That is a deep find. Sure?" + "Robin gets a heads-up that it is a deep one." | yes |
  | `raft` | only in the Raft lexicon | 1 of 3, raft icon, `warn` | "A Raft word. Only you two know this one. Sure?" | yes |

  Info chip, any tier: "Double letter. Sneaky." when a letter repeats. The meter never forbids a word.
- The stored `deep` flag is `tier !== 'common'`. The cracker sees it as the "Deep water" banner. This keeps
  mischief fair: an obscure word is allowed, an ambush is not.
- Seal: `sealed = sealWord(word, salt)` with `salt = newId()`. Only `sealed` and `deep` go into shared
  documents. The plaintext goes into the setter's private document (5.2).
- Both partners may hide the same word. A partner may reuse a word they hid before.

### 4.3 Guessing

On Enter with the active row `value`:

1. If `value.length < n`: toast `short` ("Needs 5 letters."), row shakes. Stop.
2. If `value` is already in my guesses: toast `repeat` ("Already in the net."). Stop.
3. If hold course is on and `holdCourseBreak(rows, value)` returns `{ pos, letter }`: toast `rule` ("Hold
   course: keep E in spot 4."), row shakes. Stop. (Checked before step 5 so a rejected word records nothing.)
4. If `matchesSealed(sealed, value)`: accept (the answer is always a legal guess, even if it is a Raft word
   that was later removed from the lexicon). Go to 6.
5. `useWordEntry.submit()` with rules `{ minLength: n, maxLength: n, seen }`. Not ok: the kit toasts
   (`unknown` offers `VouchPrompt`; a vouched word is usable from then on, in this same board). Stop.
   Ok: the kit has already handled toast, haptic and deep-find recording.
6. Write the guess document (5.3), clear the row, animate the feedback.

Rejected entries never cost a guess. There is no timer and no time tie-break anywhere.

### 4.4 Feedback

`marks = scoreSealed(sealed, guess)`, identical to `scoreGuess(answer, guess)`. Exact repeated-letter rule
(for tests and the how-to):

1. Pass one: every position where the guess letter equals the answer letter is `anchored`; those answer
   letters are consumed.
2. Pass two, left to right over the remaining guess letters: `adrift` if the answer still has an unconsumed
   copy of that letter (consume it), otherwise `gone`.

Examples with answer OTTER: guess TROUT → adrift, adrift, adrift, gone, adrift. Guess TATTY → adrift, gone,
anchored, gone, gone (the middle T is anchored, the first T takes the one remaining T, the third T finds
none left).

A board is **cracked** when all marks of a guess are `anchored`.

**Hold course** (optional): once a position has been anchored by any earlier guess, every later guess must
have that same letter in that position. Only anchored letters bind; adrift letters carry no obligation.
`holdCourseBreak` returns the lowest violating position.

**Keyboard marks:** per letter, the best mark seen in any row, precedence anchored > adrift > gone.

### 4.5 Closing a board

A board has one of these statuses: `open`, `cracked`, `washed` (ten guesses, none cracked), `let-go` (the
player chose to stop). "Let this one go" asks `confirmDialog` "Stop guessing this word? It counts as not
cracked, and you still get the reveal." It is allowed with zero guesses.

Local completion is derived from my guess documents: cracked, or 10 guesses, or a let-go marker document.
When my board is locally complete, the match is live and `useMatch().sealedMove` is `undefined` (I have not
closed yet), the settle effect (5.6) plays the move `{ t: 'close', guesses, letGo }`.

The pure reducer validates the move and throws `IllegalMove(reason)`:

| Reason | Condition |
|--------|-----------|
| `board-closed` | this seat's board is not `open` |
| `too-many` | more than 10 guesses |
| `bad-word` | a guess is not exactly `n` letters a–z |
| `repeat` | the same word twice |
| `early-crack` | a guess before the last one is all anchored |
| `hold-course` | `cfg.holdCourse` and some guess breaks the rule against the rows before it |
| `not-finished` | last guess not a crack, fewer than 10 guesses, and `letGo` is not true |

On success the seat's board becomes `{ status, guesses, closedAt: now }` with status `cracked` (last guess
cracks), else `washed` (10 guesses), else `let-go`. The reducer does **not** re-check dictionary membership
(it is pure, and the two phones may hold different dictionary builds); the guesser's phone did that in 4.3.

`turn(state)`: `'both'` while both boards are open, the seat index while only that seat is open, `null` when
both are closed. In practice a live match always reads `'both'`: the kit applies the two sealed closes together
(seat 0, then seat 1), so the one-seat value only exists for an instant inside that step.

**Resign** is the Match kit's own action in `MatchShell`: it ends the whole duel at once and the partner wins.
The reveal then shows any still-open board as "unfinished" with the guesses made so far.

### 4.6 Resolving the hidden words at the reveal

A hidden word is resolved by the first source that works, so the reveal never waits on the setter's phone:

1. The setter's secret document, once revealed (`db.reveal`, done automatically by the setter's phone the
   next time it is online with the match over).
2. The cracker's own solving guess (a cracked board's last guess *is* the word).
3. `findSealed(dict, sealed, lexiconWords)`: scan `dict.words(n)` and the vouched lexicon words of length `n`
   with `matchesSealed`; memoise by `sealed.salt`. Sealing is casual secrecy by design (overview 3.4), and
   every hidden word was in the dictionary or lexicon when it was set, so this finds it in a few
   milliseconds.

Only if all three fail (a lexicon word since removed, secret not yet revealed) does the "arrives when their
phone is next online" caption show.

### 4.7 Result and verdict

Per board: `score = guesses.length` if `cracked`, else `MISS_SCORE` (11). `result(state)` when both boards
are closed:

- lower score wins: `{ winner: seat, reason: 'fewer' }`
- equal scores: `{ winner: 'draw', reason: 'in-sync' }` if both cracked, `{ winner: 'draw', reason:
  'both-away' }` if neither did.

No `scores` are passed to the kit (ours are golf scores; the platform's best-score stat is higher-is-better).
A resigned match has the kit's own result with its resign reason.

Verdict kinds, from my point of view (`verdictFor(state, result, mySeat)`):

| Kind | When | Example line |
|------|------|--------------|
| `in-sync` | draw, both cracked | "In sync. 4 guesses each. Paws held." |
| `both-away` | draw, neither cracked | "Both words slipped the net. Well hidden, both of you." |
| `win` | both cracked, I used fewer | "You, by two guesses. Robin wants a word with you." |
| `loss` | both cracked, they used fewer | "Robin by one guess. Rematch?" |
| `only-me` | I cracked, they did not | "You cracked it. Yours stayed tied up." |
| `only-them` | they cracked, I did not | "Robin cracked yours. Theirs got away." |
| `called-off-me` / `called-off-them` | resigned | "You called this one off. Here is how it stood." |

`diff` wording: 1 → "one guess", 2 → "two guesses", otherwise "{n} guesses".

### 4.8 The plate (up to 3 duels at once)

`plate(member) = (open invites sent by member) + (live matches where member's board is not locally complete)`.
"Locally complete" comes from the guess documents (4.5), because the match shows both boards open until the end.

- Sending an invite and accepting an invite both require `plate(me) < PLATE_MAX`.
- A board I have closed leaves my plate even while the partner's is open; invites *to* me do not count until
  I accept. So each partner owes at most 3 moves, there are never more than 6 live duels, and an absent
  partner can never block me.
- The plate is a UI guard, not a server rule; a race that briefly exceeds it is harmless.

### 4.9 Invites

- States: `open` → `accepted` (match created, invite deleted) or `passed` (challenger clears it) or withdrawn
  (deleted by the challenger while `open`).
- **Withdraw** (challenger): delete the invite and the challenger's secret, clear the invite notification.
  No stats, no feed.
- **Pass** ("Not now", acceptor): status `passed`, clear the notification. No message is sent. The
  challenger's lobby shows "Robin passed on this one" with Clear (deletes invite and secret).
- **Accept**: see 5.5. Nothing is recorded in stats until a match exists, so only complete duels ever count.
- **Rematch**: the invite id is `r-<matchId>` and is created with compare-and-set "must not exist". If the
  partner got there first, my send turns into an accept of their invite with the word I just typed (toast
  "Robin got there first. Duel on!"). Exact branches in 5.5.

### 4.10 Solo practice

- Same guessing, feedback, hold-course and closing rules; `MAX_GUESSES = 10`; "Show me" is the let-go.
- Answer for word number `idx` at length `n`:
  `pickAnswer(dict, r, { length: n, avoid: new Set(recent[n]) })` where
  `r = () => g.next()` and `g = rng(hashSeed('word-kelp-code', 'practice', me.id, String(n), String(idx)))`.
  `pickAnswer` draws from the common list minus the deny list. `recent[n]` holds the last 40 answers.
- The answer is sealed immediately (`sealWord(answer, newId())`) and stored sealed in the run, so a run
  survives a dictionary update and uses the same code path as a duel. The plaintext shown at the end comes
  from the cracking guess or `findSealed`.
- Totals per length: `played`, `cracked`, `dist[k-1]` = words cracked in `k` guesses. Average shown =
  mean guesses over cracked words, one decimal.

### 4.11 Edge cases

- **Two devices of one partner** guess at once: guess documents are keyed by index, last write wins, both
  phones converge on one board. The reducer validates the final list.
- **Guess index gaps** (a lost write): a board is the contiguous run of guess documents from index 0; later
  orphans are ignored and overwritten by the next guess.
- **Both close in the same second:** the Match kit merges simultaneous moves by itself. `play` resolves `false`
  only when it could not deliver; the Settler waits 4 seconds and tries again while `sealedMove` is `undefined`.
- **Invite withdrawn while the acceptor is typing**: the accept compare-and-set fails; the acceptor's secret
  is deleted and the "drifted off" state shows.
- **Vouching mid-duel**: accepted from then on in the open board; never changes a closed board.
- **Dictionary not loaded when the reveal opens**: sources 1 and 2 of 4.6 need no dictionary; source 3 runs
  when it arrives.
- **Partner leaves the lobby mid-typing, reloads, switches phones**: all durable state is in documents and
  the route; only the letters in the active row are component state.

---

## 5. Data model

Collections (all prefixed `word-kelp-code.`). "Plain" = optimistic, offline-safe write. "CAS" = compare-and-set,
needs the server.

| Collection | Id | Visibility | Writer | Writes |
|------------|----|------------|--------|--------|
| `invites` | `newId()` or `r-<matchId>` | shared | challenger; acceptor for status | plain create (CAS `ifRev: 0` for rematch ids); CAS for accept; plain merge for pass and nudge fields; plain delete |
| `secrets` | `<inviteId>.a` (challenger) / `<inviteId>.b` (acceptor) | **private** until `db.reveal` | the setter only | plain private create; `db.reveal` after the match is over; plain delete on withdraw or failed accept |
| `matches` | Match kit | shared | Match kit | CAS (kit) |
| `guesses` | `<matchId>.<seat>.<nn>` (`nn` = `00`…`09`) and `<matchId>.<seat>.x` (let-go marker) | shared, casually sealed (the app shows the partner only the count) | the board's owner | plain set; plain delete once the finished match holds the board |
| `flags` | `<matchId>.<seat>` | shared | that seat's member | plain merge |
| `practice` | `<memberId>` | **private** | that member | plain merge |

No realtime channel traffic and no presence state: everything is documents, so nothing is lost when a phone
is offline. Ids stay under 80 characters of `[A-Za-z0-9._-]` (`newId()` values only, plus short suffixes).

```ts
import type { Word, Mark, SealedWord, MemberId } from '@/kits/word-kit';

export type Len = 4 | 5 | 6;
export interface DuelCfg { v: 1; length: Len; style: 'marks'; holdCourse: boolean }

// word-kelp-code.invites
export interface Invite {
  cfg: DuelCfg;
  from: MemberId; to: MemberId;
  sealed: SealedWord; deep: boolean;           // the challenger's word, sealed
  status: 'open' | 'accepted' | 'passed';
  reply?: { sealed: SealedWord; deep: boolean }; // the acceptor's word, set by the accept CAS
  rematchOf?: string;                          // match id
  sentAt: number;                              // now()
  nudgedAt?: number; nudges?: number;          // challenger's nudges about this invite
}

// word-kelp-code.secrets  (private: true)
export interface Secret { word: Word; deep: boolean; setAt: number }

// Match kit config and state (word-kelp-code.matches, stored by the kit)
export interface KelpConfig extends DuelCfg {
  inviteId: string;
  challenger: MemberId;                        // decides secret ids '.a' / '.b'
  hid: Record<MemberId, { sealed: SealedWord; deep: boolean }>;   // keyed by the member who HID the word
}
export type Board =
  | { status: 'open' }
  | { status: 'cracked' | 'washed' | 'let-go'; guesses: Word[]; closedAt: number };
export interface Seat {
  member: MemberId;
  hid: SealedWord; hidDeep: boolean;           // the word this seat hid (the OTHER seat cracks it)
  board: Board;                                // this seat's attempt at the other seat's word
}
export interface KelpState { v: 1; cfg: DuelCfg; inviteId: string; challenger: MemberId; seats: [Seat, Seat] }
export type KelpMove = { t: 'close'; guesses: Word[]; letGo?: boolean };

// word-kelp-code.guesses
export interface GuessDoc { w: Word }          // id <matchId>.<seat>.<nn>
export interface LetGoDoc { letGo: true }      // id <matchId>.<seat>.x

// word-kelp-code.flags
export interface Flags { seenAt?: number; nudgedAt?: number; nudges?: number }

// word-kelp-code.practice  (private: true), one per member
export interface PracticeRun { idx: number; sealed: SealedWord; guesses: Word[]; holdCourse: boolean /* fixed when the word starts */;
  letGo?: boolean; reported?: boolean }
export interface PracticeTotals { played: number; cracked: number; dist: number[] /* length 10 */ }
export interface PracticeDoc {
  v: 1; length: Len; holdCourse: boolean;
  idx: Record<string, number>;                 // next word number per length ('4' | '5' | '6')
  run: Record<string, PracticeRun | null>;     // word in progress per length
  totals: Record<string, PracticeTotals>;
  recent: Record<string, Word[]>;              // last 40 answers per length, newest last
}
```

### 5.1 What is hidden from whom

| Data | Partner can read it? | Notes |
|------|----------------------|-------|
| Plaintext secret | No (strict private document) until the setter's phone reveals it after the match | Overview 3.4 "strict privacy"; not on the reveal's critical path thanks to 4.6 |
| Sealed word | Yes | Casual secrecy; lets the cracker's phone compute feedback alone |
| `deep` flag | Yes, shown as the "Deep water" banner | Deliberate fairness signal |
| Partner's in-progress guesses | In the local cache, never rendered; only `count` is shown | They are guesses at *my* word, so they carry no spoiler for my board |
| Practice | No (private document) | Also keeps practice noise out of the partner's cache |

### 5.2 Secrets

Created with `db.set('word-kelp-code.secrets', id, secret, { private: true })` before the invite is written
(challenger) or before the accept CAS (acceptor). The owner's phone reads it for "peek at my word". After
the match is over, the owner's phone calls `db.reveal` once (effect in `App.tsx`, silent retry when offline)
and, if `dict.isDeepFind(word)`, `recordFind(word, 'word-kelp-code')`, so a hidden deep find reaches the
Pocket only after the reveal.

### 5.3 Guesses

`db.set('word-kelp-code.guesses', `${matchId}.${seat}.${pad2(i)}`, { w })` where `i` is the current length
of my contiguous board. The partner's count is the number of contiguous guess documents for their seat while
the match is live, and `board.guesses.length` once it is finished. Each phone deletes its own guess documents and
marker with one `db.batch` only when a *confirmed* finished match (`rev > 0`, not `pending`) holds my closed board:
deleting earlier would lose my rows, because a sealed close is not in the state yet. If the match was resigned,
guess documents are kept (the reveal shows the boards from them).

### 5.4 The game definition

```ts
export const game = defineGame<KelpState, KelpMove, KelpConfig>({
  id: 'word-kelp-code', name: 'Kelp Code',
  setup: ({ players, config }) => ({                 // players: [memberId, memberId]
    v: 1, cfg: pickCfg(config), inviteId: config.inviteId, challenger: config.challenger,
    seats: players.map((m) => ({ member: m, hid: config.hid[m].sealed, hidDeep: config.hid[m].deep,
                                 board: { status: 'open' } })) as [Seat, Seat],
  }),
  turn: (s) => whoIsOpen(s),                         // 'both' | 0 | 1 | null
  move: (s, m, seat, { now }) => closeBoard(s, m, seat, now),   // throws IllegalMove
  result: (s) => outcome(s),                         // null until both closed
  summary: (s) => `${s.cfg.length} letters · ${closedCount(s)} of 2 boards in`,
  minMoves: 0,            // the duel is one step, so calling it off is always a real resignation
  historyLimit: 2,
  staleDays: Infinity,    // an open duel never goes stale
  keepFinished: 300,      // history and averages want more than the default 40
});
```

Seat `i` cracks `seats[1 - i].hid`. Sealed words are keyed by member id in the config so the seat order the
kit chooses does not matter. No `ai`.

### 5.5 Invite, accept and rematch writes (exact order)

Send (challenger), normal invite:
1. `id = newId()`; private `db.set(secrets, id + '.a', …)`.
2. `db.set(invites, id, invite)` (plain; works offline and is delivered later).
3. `notify.partner` (7.2).

Send, rematch (`re` present): steps as above with `id = 'r-' + matchId` and `{ ifRev: 0 }` on step 2.
- `OfflineError`: fall back to a normal `newId()` invite with `rematchOf` set.
- `ConflictError`: read the existing invite. If it is `open`, from the partner and of the same length: delete
  my `.a` secret and run **Accept** with the typed word. If it is from me: toast "Already sent." Otherwise
  (passed, accepted): send as a normal `newId()` invite.

Accept (acceptor):
1. private `db.set(secrets, inviteId + '.b', …)`.
2. `db.merge(invites, inviteId, { status: 'accepted', reply: { sealed, deep } }, { ifRev: inviteDoc.rev })`.
   `ConflictError` → re-read; if no longer `open`, delete my `.b` secret and show "drifted off".
   `OfflineError` → inline message, keep the typed word.
3. Create the match: `matchActions(game).create({ vs: 'partner', first: 'me', config })` with the `KelpConfig`
   built from the invite; the result holds the match id.
4. `db.del(invites, inviteId)`; `notify.clear` the invite key; `notify.partner` "ready to crack" (7.2).

Recovery (runs on mount of `App.tsx`, acceptor's phone only): for each invite with `status === 'accepted'`
and `to === me.id`: if a match with `config.inviteId === invite.id` exists, delete the invite; otherwise run
steps 3 and 4. An in-memory set of invite ids in flight prevents a double create in one session.

### 5.6 Settle effect

One invisible `<Settler matchId>` per live match is mounted by `App.tsx` (so it runs from the lobby too). It
uses `useMatch(game, matchId)` and my guess documents and, while online:
- plays `close` when my board is locally complete and `sealedMove === undefined` (once at a time; when `play`
  resolves `false`, again after 4 seconds or when the connection returns). Never test "my seat is still open":
  it stays open until both closes are in, and the effect would send the move for ever;
- after a confirmed close that ends the match, sends the "reveal is ready" notification to the first
  finisher (7.2);
- deletes my guess documents once the finished match holds my board (5.3).

---

## 6. Content needed

Kelp Code needs no word lists of its own (answers and validation come from `word-kit`). It needs four small
copy decks, all in `copy.ts`. Placeholders: `{partner}` (partner's display name), `{n}`, `{diff}`, `{word}`.
Tone: warm, brief, a little dry; the app is on the couple's side; never guilt, never "you lost".

### 6.1 Verdict lines

Structure: `Record<VerdictKind, string[]>`, 3 lines per kind for the 8 kinds of 4.7 (24 lines). The line is
chosen by `hashSeed(matchId, kind) % 3` so both phones and every revisit show the same one. Examples:

- `in-sync`: "In sync. {n} guesses each. Paws held."
- `in-sync`: "Same number, different words. You two are tuned to one tide."
- `win`: "You, by {diff}. {partner} wants a word with you."
- `loss`: "{partner} by {diff}. Rematch?"
- `only-me`: "You cracked it. Yours stayed tied up."
- `only-them`: "{partner} cracked yours. Theirs got away."
- `both-away`: "Both words slipped the net. Well hidden, both of you."
- `called-off-them`: "{partner} called this one off. Here is how it stood."

### 6.2 Inspiration prompts ("Need an idea?")

Structure: `{ id: string; text: string }[]`, 40 prompts. They suggest where to look for a word, never a word
itself. They must not assume living together, marriage, children, religion, drinking or income. Examples:

1. "A word from the last trip you two took."
2. "How this morning felt, in one word."
3. "Something {partner} says a lot."
4. "Something within reach right now."
5. "A thing you would pack for a picnic."
6. "A word from the last thing you watched together."
7. "The weather where you are."
8. "A small thing that made you smile today."
9. "Something you two keep meaning to do."
10. "The first thing you would rescue from a sinking raft."

### 6.3 Waiting and board quips

- Waiting lines (12), shown above the `SealedWaiting` actions, chosen by `hashSeed(matchId, 'wait') % 12`:
  "Your board is in the bottle." · "Sealed until {partner} finishes. Meanwhile:" · "Tide is out. Plenty of
  shore to comb." · "No peeking. Not that you could."
- Row quips (10), a one-line caption under the board after certain guesses, at most one per guess:
  all gone → "Clean miss. Still useful." · all adrift → "Every letter right, every place wrong." ·
  one away from cracked (n − 1 anchored) → "So close the kelp is twitching." · cracked on the first guess →
  "First try. Are you two sharing a brain?" · last guess coming → "Last one. Make it count."

### 6.4 How-to steps (5, for `HowToSheet`)

1. "Hide a word for {partner}. They hide one for you." (art: a tile row wrapped in kelp)
2. "Guess their word. Each guess must be a real word." (art: one row being typed)
3. "After each guess every letter gets a mark." (art: `<MarkLegend />`: anchored = right letter, right
   place; adrift = in the word, wrong place; gone = not in the word)
4. "Ten guesses. Go at your own pace; nothing is timed." (art: the pips)
5. "When you have both finished, the boards open side by side. Fewer guesses wins. The same number is In
   sync, which is the best result of all." (art: two otters holding paws)

### 6.5 Fixed UI strings

About 60 short strings (titles, buttons, toasts, meter texts, empty and error states); every one that
matters is quoted in sections 3, 4 and 7 and must be used as written.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and stats

| Event | Who reports | Call |
|-------|-------------|------|
| Duel finished (win, loss, draw, resign) | **Match kit**, once per match | built in: stats, head-to-head, finish reward and win bonus, result post |
| Duel drawn (`in-sync` or `both-away`) | Kelp Code, from the reveal on either phone | `wordMoment('word-kelp-code', { type: 'together', ref: matchId, reason: 'draw:' + matchId })` → the Pearl request |
| Board cracked in a duel | Kelp Code, cracker's phone at the reveal | `wordMoment(…, { type: 'best', key: 'fewest-' + length, value: guesses, higherIsBetter: false })` |
| Practice word finished | Kelp Code, once per run (`run.reported`) | `wordMoment(…, { type: 'finished', ref: `p.${length}.${idx}`, mode: 'solo', outcome: cracked ? 'win' : 'miss' })` |
| Hidden deep find | setter's phone after the match | `recordFind(word, 'word-kelp-code')` |
| Guessed deep find | `useWordEntry.submit()` | automatic |

Do **not** call `wordMoment({ type: 'finished', mode: 'versus' })` for duels: the Match kit already records
and pays the result, and a second report would double it. Features request reward keys, never amounts; caps
are the platform's. `ref` (or `key` for a milestone) is what makes
a call pay once when both phones report. `best` is stored per member; the first value only sets a baseline. Losing pays the same finish reward as winning apart from
the platform's win bonus; nothing here ever costs Shells.

Stats shown in the app: head-to-head (platform), per-length average guesses per partner and the history
(computed from the finished documents in `word-kelp-code.matches`), practice totals (practice document).

### 7.2 Notifications (inbox now, push later)

| Trigger | To | `notify.partner` fields | Cleared |
|---------|----|-------------------------|---------|
| Invite sent | acceptor | `kind: 'turn'`, title "{me} hid a word for you", body "{n} letters. Hide one back to start.", link `link('word-kelp-code', '/i/' + id)`, key `word-kelp-code:inv:<inviteId>` | on accept, pass or withdraw |
| Match created | challenger | `kind: 'turn'`, title "{me}'s word is ready to crack", body "{n} letters, ten guesses, no rush.", link `/m/<matchId>`, key = the Match kit's own `turnKey(matchId)`, so it replaces the kit's generic "your turn" item | when the challenger opens the match |
| Second board closed | first finisher | `kind: 'info'`, title "The reveal is ready", body "Both boards are in.", link `/m/<matchId>`, key = the kit's `over:<matchId>`, so it replaces the kit's "game over" item | when they open the reveal (`flags.seenAt`) |
| "Give a nudge" tap | partner | `kind: 'nudge'`, title "{me} is waiting on a word", body "No rush. It is in Kelp Code when you are.", link to the invite or match, key `word-kelp-code:nudge:<id>` | when they open the link |

Nudge limits: the button shows only when the thing has been waiting at least 1 hour, at most once per
`NUDGE_GAP_MS` and `NUDGE_MAX` times per duel; counters live on the invite (`nudgedAt`, `nudges`) or my
`flags` document. The Match kit's own "your turn" notice (if it fires when `turn` narrows to one seat) is
accepted as is; Kelp Code adds no "your partner finished" notification of its own. Never sent: reminders to
play, guess counts, results before the reveal.

### 7.3 Activity-feed moments

All through `wordMoment(…, { type: 'milestone', key, feedText, link })`, each once per key:

| Key | When | `feedText` (a predicate) |
|-----|------|--------------------------|
| `in-sync:<matchId>` | draw with both cracked | "cracked each other's words in {n} guesses each. In sync!" |
| `flash:<matchId>:<seat>` | a duel board cracked in 1 or 2 guesses | "cracked {partner}'s word in {n}." (n = 1: "on the very first guess.") |
| `twin:<matchId>` | both hid the same word | "hid the same word for each other: {word}." |
| `duels:<k>` | k-th finished duel, k ∈ {10, 25, 50, 100, 250} | "finished Kelp Code duel number {k} together." |

Routine wins and losses are not posted by Kelp Code (the Match kit's single result post is enough).

---

## 8. Juice and delight

- **Typing:** each letter pops into its tile (`sfx 'tap'`, `haptics.tap()`); backspace is a soft `slide`.
- **Feedback:** tiles flip one after another, 90 ms apart, 250 ms each (`sfx 'flip'`); an anchored tile gets
  a small extra bounce and `sfx 'pop'` pitched up by position; the keyboard keys take their marks after the
  last tile lands. Rejected words shake the row (`sfx 'error'`, `haptics.error()`).
- **Cracked:** the row does a wave from left to right, `celebrate('stars')`, `sfx 'success'`,
  `haptics.success()`; the kelp strands drawn around the board (thin SVG fronds at both edges that sway
  slowly) fall away.
- **Washed or let go:** `sfx 'splash'`, the row sinks a few pixels and fades; my otter shrugs. No red, no
  "failed".
- **Hiding a word:** on send, kelp fronds wrap the tile row (SVG stroke animation, 600 ms), the bundle sinks
  with `sfx 'whoosh'` and my otter (`OtterAvatar`) tucks it under a rock.
- **Partner counter:** when a guess of theirs arrives while I am watching, the chip bounces once and a tiny
  bubble rises from it. No sound.
- **Reveal:** curtain and both otters peeking over the card (from `SealedRevealCard`); words flip in with
  `sfx 'flip'`; rows appear in step on both boards with `sfx 'tick'`; verdict: `win` → `sfx 'win'` and
  `celebrate('confetti')`; `loss` → a soft `sfx 'notify'` and the partner's otter takes a bow (never
  `'lose'` fanfare); `in-sync` → otters hold paws, `celebrate('pearls')`, `sfx 'pearl'`,
  `haptics.success()`; `twin` chip wiggles.
- **Deep water banner:** a slow wave line animates under the text once.
- All motion goes through `motion` and is replaced by plain fades under `useReducedMotion()`; all sound and
  haptics go through `@/core/fx` (and through the play kit's components where they own them).

---

## 9. Accessibility and settings

- Marks are always shape plus colour (`MarkGlyph`: anchor notch, wave, dot); colour is never the only signal.
  Finder attribution uses member colour plus otter initial.
- Screen readers: each finished row has a label such as "Guess 3: C gone, R adrift, A anchored, N gone, E
  anchored". New feedback, toasts and the partner counter are announced in a polite live region; the reveal
  verdict is announced once. The masked word control is a button labelled "Show the word you hid".
- Every control is a real button with a visible focus ring and a touch target of at least 44 px; the
  keyboard keys follow the play kit's sizing. No drag, swipe or long-press is required (peek also works by
  tap).
- Text scales to 200%: the board scrolls inside its area; the reveal columns switch to stacked (my board
  above theirs) when the computed tile size would fall below 22 px.
- Reduced motion: no flips, waves or curtain; states change with fades; the reveal shows everything at once.
- Nothing is timed, so there is no calm mode to offer; the how-to says so.
- Settings (3.6): keyboard layout, default length, default hold course. Per-device sound, haptics and motion
  come from platform preferences.
- Both themes through semantic tokens only; no horizontal scroll at 360 px.

---

## 10. Acceptance checklist

1. The lobby, Hide a word, Crack, Reveal and Practice screens are each reachable by URL and restore after a
   reload at any point (mid-word typing excepted).
2. Hiding accepts a valid word of the chosen length (4, 5 and 6 all work), rejects wrong-length and unknown
   words without writing anything, and shows the meter: `common` passes straight through; `deep` and `raft`
   need a second confirming tap but are never forbidden.
3. The partner's phone never renders the hidden plaintext before the match is over; the secret document is
   created with `private: true` and the invite and match hold only the sealed form plus the `deep` flag.
4. **Two-phone duel:** A hides CORAL (5 letters); B's lobby shows the invite within about a second; B hides
   BEACH; both land in a live match. A guesses REACH then BEACH; B's partner chip shows "1 guess" then
   "2 guesses" and never any letters. B guesses CORAL. Both phones then show the reveal with both words,
   both boards, and "B by one guess" phrased from each side; head-to-head shows one win for B on both phones.
5. Feedback is correct for repeated letters (unit tests include answer OTTER with TROUT and TATTY) and
   sealed feedback equals plain feedback for 200 random answer and guess pairs per length.
6. Guessing works with the network off: guesses appear, marks compute, the board closes locally; after
   reconnecting the close move is sent without any tap and the partner's phone updates.
7. Invalid guesses (short, repeat, unknown, hold-course break) do not use a guess; an unknown word offers
   "That's a word!" and, once vouched, is accepted in the same open board.
8. With hold course on, a guess that drops an anchored letter is rejected with the position named; with it
   off the same guess is accepted.
9. A board closes as cracked, washed (10 misses) or let-go; the reducer rejects every malformed `close` move
   listed in 4.5 (one unit test per reason).
10. Equal scores with both cracked shows "In sync", requests the together reward once per match and posts
    one feed moment even when both phones open the reveal; neither cracked shows "Both words slipped the
    net" and requests together without a feed post.
11. The reveal resolves a washed-out word with the setter's phone switched off (dictionary scan), and shows
    the hidden deep-find chip; the setter's phone later reveals its secret document and records the deep
    find.
12. The plate rule holds: with three duels on my plate "Hide a word" and "Hide one back" are disabled with
    the plate line; finishing one board re-enables them even though the partner has not finished.
13. Withdraw removes an open invite and its secret with no stats; "Not now" marks it passed and the
    challenger can clear it; accepting an invite that was withdrawn shows "This word drifted off".
14. Rematch pre-fills length and hold course. If both partners send a rematch for the same match, exactly
    one duel is created and the second sender's word is used as the answer to the first.
15. Resigning through the match frame ends the duel; the reveal shows unfinished boards as they stood.
16. Solo practice: unlimited app-picked words from the common list at all three lengths, no repeat within
    40 words, run restored after reload, totals and distribution update, works offline once the dictionary
    is cached, and one `finished` solo report per word.
17. Unpaired state: practice works; duel entry points show `PartnerGate`. Dictionary loading and error
    states behave as in section 3.
18. `node scripts/check.mjs word-kelp-code` is clean and `node scripts/play.mjs word-kelp-code` passes the
    scenario in item 4 plus a rematch; screenshots at 390 and 360 px width show no overflow in either theme.
19. No console errors, no network requests other than `/api` and the dictionary assets, no writes outside
    `word-kelp-code.*` (kit-owned lexicon and finds are written only through `word-kit`).

---

## 11. Build notes

**Size:** M, about 1,350 lines including tests.

### 11.1 Suggested files (`src/features/word-kelp-code/`)

| File | Lines | Contents |
|------|-------|----------|
| `feature.ts` | 15 | `defineFeature({ id: 'word-kelp-code', title: 'Kelp Code', tagline: 'Hide a word. Crack theirs.', icon: '🌿', load, widget, keywords: ['word', 'guess', 'duel', 'secret'], needsPartner: false })` |
| `rules.ts` | 190 | Types of section 5, constants, `boardFromGuesses`, `isCrack`, `holdCourseBreak`, `keyMarks`, `closeBoard` (reducer), `whoIsOpen`, `outcome`, `boardScore`, `verdictFor`, `commonness`, `findSealed`, `plate` |
| `rules.test.ts` | 200 | see below |
| `game.ts` | 30 | `defineGame` wrapper of 5.4 |
| `store.ts` | 230 | Hooks: `useInvites`, `useDuels` (wraps `useMatches`), `useBoard(matchId, seat)` (guess documents → rows), `addGuess`, `letGo`, `sendInvite`, `acceptInvite`, `passInvite`, `withdrawInvite`, `useSecret`, `resolveSecret`, `Settler`, recovery and reveal-own-secret effects, `useFlags`, nudge helper |
| `practice.ts` | 90 | Practice document reducer: `startRun`, `addPracticeGuess`, `finishRun`, `averageOf` |
| `practice.test.ts` | 60 | totals, distribution, recent ring of 40, deterministic pick with a stub dictionary |
| `copy.ts` | 120 | Decks of section 6, `pickLine(seedParts, deck)`, `diffWords(n)` |
| `App.tsx` | 60 | Routes via `useNav().match`, `WordToastHost`, settlers and effects |
| `Lobby.tsx` | 170 | 3.1 |
| `HideWord.tsx` | 150 | 3.2 (both entry points), meter, prompt chip |
| `Crack.tsx` | 170 | 3.3 including the waiting view |
| `Reveal.tsx` | 130 | 3.4 |
| `Practice.tsx` | 110 | 3.5 |
| `parts.tsx` | 110 | `Board`, `Pips`, `PartnerChip`, `MaskedWord`, `Meter`, kelp SVG |
| `Widget.tsx` | 35 | 3.7 |
| `e2e.play.mjs` | 70 | acceptance item 4 and a rematch |
| `README.md` | — | what is built, deviations, the later list |

### 11.2 Pure-logic units that need tests

- `closeBoard`: each `IllegalMove` reason; cracked, washed and let-go closings; second close rejected.
- `whoIsOpen` and `outcome`: both, one, none open; fewer wins; `in-sync`; `both-away`; cracked beats missed
  (4 vs 11).
- `holdCourseBreak`: single and multiple anchors, anchors from different rows, lowest position reported.
- `boardFromGuesses` and `keyMarks`: precedence anchored > adrift > gone; repeated-letter examples of 4.4.
- Sealed versus plain feedback equality (property test over random pairs, needs `word-kit`).
- `findSealed`: finds a base word and a lexicon word; returns null for a word in neither.
- `commonness`: three tiers with a stub dictionary.
- `verdictFor`: all eight kinds from both seats; `diffWords`.
- `plate`: open invites sent plus open boards; closed boards and incoming invites excluded.
- Practice reducer as listed above.

### 11.3 Match kit capabilities needed, and the fallback

| Behaviour (all confirmed in `docs/api/match.md`) | What it means here |
|---|---|
| `turn` may return `'both'`; the moves are then sealed until both are in, and applied seat 0 first | 2.1 step 4, 4.5, 4.8, 5.3, 5.6 |
| `matchActions(game).create({ vs, config, first })` makes a match in code | 5.5 step 3 |
| `useMatch(game, id)` gives state, `sealedMove`, `play(move)` → boolean | the Settler (5.6) |
| `useMatches(game).finished` holds the newest 20 only | the lobby reads the collection (3.1) |
| `MatchShell` has `showRematch={false}` | the live board sits in it without a rematch button |
| Result post and turn notices are built in | keep the wording; ours replace by key, never add |

Kelp Code composes its own lobby instead of using `createMatchFeature`, because the lobby also
lists invites, practice and the vouch inbox. It never shows the kit's rematch control: a kit rematch would
reuse the old config and therefore the old words.

### 11.4 Risks

- **Match kit:** `store.ts` and `game.ts` are the only files that touch it, by design.
- **Kit availability order:** build `rules.ts`, `practice.ts` and their tests first (they need only
  `word-kit` types and `scoreSealed`), then Practice (needs `word-play-kit`), then the duel.
- **`useDictionary('five')`** may be used for 5-letter boards for a faster start only if that scope also
  answers `isCommon` and the lexicon; otherwise always load `'core'`.
- **Seat order** chosen by the kit is not assumed anywhere; words are keyed by member id.
- **Casual secrecy** is deliberate: the sealed word can be scanned by code. Do not present it as secure, and
  do not "fix" it by moving feedback to the setter's phone, which would make every guess wait on the other
  phone.
- **Reveal layout at 6 letters** is tight at 360 px; look at the screenshot and use the stacked fallback of
  section 9 when needed.

### 11.5 v1 versus later

**v1:** Duel with invites, lengths 4, 5 and 6, three-mark feedback, optional hold course, commonness meter
and deep-water heads-up, offline-safe guessing, let-go, reveal with result glyphs and verdict, In sync
reward and feed moment, rematch with settings, plate of 3, head-to-head record and history, Solo practice,
nudge, how-to, settings, home widget.

**Later** (in rough order):
1. **Count-only style** (`style: 'count'`): feedback is one number per guess, equal to the count of marks that
   are not `gone` (so no new kit function is needed); guess limit stays 10; rows show the number in a single
   badge and a pencil-in letter tracker replaces key marks.
2. **Gift:** a one-way word through `usePuzzleMail` (duo kit) with a note of up to 140 characters. The note
   is stored enciphered with a key derived from the word and salt, so it opens on the solver's phone the
   instant the word is cracked, without waiting for the author's phone.
3. **Same Word:** the app picks with `pickAnswer`; in-progress guesses move to private documents and final
   boards go through `useSealedRound` with server sealing, because here the partner's guesses *are* spoilers.
4. **"Why this word"**: an optional line from the setter shown at the reveal.
5. **Best-of-three series** across lengths 4, 5, 6 with one series verdict.
6. **7-letter words.**
7. **Hint gifts:** the setter sends one letter position through `useHintGifts`; the result carries the otter
   badge.
8. A "words we have hidden" page in the Pocket (needs a shared contract with `word-pocket`).

---

## Changes (critic pass, after the kits were built)

- **Sealed closes:** with `turn: 'both'` the first `close` stays sealed and both boards read `open` until the second
  arrives. The partner's count, my plate, the Settler and the deletion of guess documents follow local completion or
  `sealedMove`, not the match state (2.1, 4.5, 4.8, 5.3, 5.6).
- **Game definition:** `minMoves: 0`, `historyLimit: 2`, `staleDays: Infinity`, `keepFinished: 300`; Plan B is gone.
- **Meter:** `deep` means `dict.isDeepFind(word)`; familiar words count as `common`.
- **Data:** `PracticeRun.holdCourse`. History reads the matches collection.
- **Moments and notices:** every `wordMoment` has a `ref`; the "ready" and "reveal" items reuse the Match kit's keys.
- **Settings:** keyboard and first-visit flags come from `word-play-kit`; `seenLegend` and `kb` are gone.
- `game.ts`, `rules.ts`, `practice.ts` and `store.ts` already work this way; nothing in them needs to change for this.
