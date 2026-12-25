# Twenty Bubbles — `party-twenty`

Kind: feature · Size: S in the lineup, plan it as M (about 1,500 lines) · Priority: 3 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`,
platform (`@/core/*`, including the Match kit)
Route: `/f/party-twenty` · Folder: `src/features/party-twenty/` · Domain overview: `docs/specs/party/_overview.md`

Where this file and a kit's own spec disagree on a call name, the kit wins; the rules, shapes and numbers here
still hold. Section 11.4 lists every kit assumption with its fallback, so nothing here blocks on a question.

Vocabulary: a **game** is one secret, from "float it" to "opened". The **keeper** holds the secret, the
**asker** finds it out. A **batch** is what the asker sends in one turn (one to three items). An **item** is a
**question** or a **guess**. A **spark** is a bundled idea for a secret. The **pocket** holds secrets the
keeper has written and not floated yet.

---

## 1. Summary and fantasy

Barnacle surfaces with something clamped behind their back and twenty bubbles rising off their nose. "Ask me
anything. Yes or no only. I'm very mysterious." **Twenty Bubbles** is a twist on twenty questions for two: one
partner keeps a secret, the other pops bubbles with yes-or-no questions until they can name it.

It plays like texting. Send up to three questions at breakfast, get three answers at lunch, laugh at "sort of"
on the bus. A game can take five minutes on the sofa or a whole day apart, and nothing is lost in between.

What makes it theirs is the second row of categories: *a place we've been, something in our home, someone we
both know, a meal we've shared, a memory.* "Did it rain?" "Yes." "Were we lost?" "Sort of." The game becomes a
slow walk back into a day only two people remember.

**First thirty seconds.** The keeper taps a category, types "that awful campsite", and twenty bubbles float up
the screen carrying it away. The asker opens a sea of twenty bubbles, taps "Did we pay for it?", and hears the
first one pop.

**After a month.** Personal secrets never run out, because the couple keeps making them. Alongside: a shared
"fewest bubbles" best to chase, a shelf of past secrets that reads like a diary, a new way of asking (each
partner learns how the other thinks), and fresh sparks when nobody has an idea.

---

## 2. Modes and two-player model

One mode, `classic`. Model **T** (alternating turns, compare-and-set, on the platform Match kit). It is
co-operative: both want the secret found with bubbles to spare. There is no separate live mode; when both
phones are open the same game simply runs fast, with a typing signal and synced pops.

| Fact | Value |
|---|---|
| Seats | seat 0 = asker (moves first), seat 1 = keeper (creates the match) |
| Turn order | asker sends a batch → keeper answers all of it → asker … until the game is over |
| Games at once | up to 3 active for the pair, in any mix of roles |
| Length | 5–15 minutes live, or 4–10 exchanges across a day or several |
| Role swap | by invitation: after a game the last asker's main button is "Your turn to keep one" |

**What each partner sees**

| Moment | Keeper | Asker |
|---|---|---|
| Setup | category, spark ideas, secret field, "Float it" | nothing (the secret and any pocketed secrets are private documents) |
| Game starts | "It's afloat", the secret under a hold-to-peek cover, away actions | one turn notice from the Match kit; the game sits at the top of the lobby |
| Asker's turn | bubbles, log, "Questions are on their way when they're ready", away actions; "thinking" otter while the asker types | bubbles, log, composer with starters, guess button |
| Keeper's turn | the batch, answer buttons per item, optional hint, "Send answers" | their batch shown as sent; line up the next questions, jot theories, away actions |
| Answers land (both online) | their own answers settle into the log | answers flip in one by one, a bubble pops with each |
| Over | the opened secret, summary, stamps, role swap | the same card at the same moment (or whenever they open it) |

**When the partner is away.** Every waiting view offers at least two real things to do: line up the next
questions (asker), prepare another secret for the pocket (either), float another game if fewer than three are
active (either), browse past secrets. Everything typed while waiting is kept in a private draft document.

**Offline.** Reading, drafting, lining up questions and pocketing secrets all work offline. Sending a batch,
answering and floating a secret need the server (Match kit moves are compare-and-set); the send button then
reads "Needs a connection" and the draft stays exactly as typed.

**Not paired yet.** The lobby opens, sparks and the pocket work. "Float it" is wrapped in `PartnerGate`.

**No one-phone mode and no solo mode in v1** (both are in section 11.6).

---

## 3. Screens and flows

`App.tsx` wraps everything in `PartyProviders moduleId="party-twenty"`. All screens use `Screen`; the play
screen uses stage-kit's `SessionShell`. Every route restores from its URL.

| Route | Screen |
|---|---|
| `/` | Lobby |
| `/new` | Choose a category |
| `/new/:category` | Write the secret |
| `/pocket/:secretId` | The same editor, loaded from a pocketed secret |
| `/m/:id` | Play. View derived from the match (`ask`, `answer`, `wait`, `open`, `over`). Turn notices and the Sandbar link here |
| `/past` | Past secrets |
| `/past/:id` | One past secret (keepsake links land here) |
| `/go/:blob` | Quick start and Moonpath entry (4.10) |

### 3.1 Lobby (`/`)

Purpose: get to my move in one tap. Top to bottom:

1. `HostLine` with `barnacle.line('welcome', day.today())`.
2. **Your move**: one large `Card` per game where it is my turn, oldest first. Title "{partner} asked you 3
   things" (keeper), "Your questions came back" (asker, after at least one answer), "{partner} is keeping a
   secret" (asker, first turn) or "Time to open the secret" (keeper, after a give-up). Under it the category
   chip and a mini bubble row with "14 bubbles left". Tap opens `/m/:id`.
3. **Opened while you were away**: finished games I have not viewed. "A secret was opened: 7 bubbles to
   spare." The secret itself is not shown here; the ritual is on the game screen.
4. **Afloat**: `ListRow` per active game that is not my move: category, role ("you're keeping" or "you're
   asking"), bubbles left. Tap opens the waiting view.
5. **Main button**: "Keep a secret" (primary, block) → `/new`. With three active games it is replaced by a
   `WaitingPanel`, headline "Three secrets afloat. That's a full tide.", actions "Tuck one in your pocket"
   (→ `/new`, save only) and "Past secrets".
6. **In your pocket** (only when not empty): "2 secrets tucked away", rows showing the category and a covered
   label "Hold to peek"; tap opens the editor. Only the owner ever sees this section.
7. **Best and tally** `Card`: "Fewest bubbles: 6" and "Solved: you 4 · {partner} 5". Before the first solve:
   "Your first solve sets the mark."
8. `ListRow` "Past secrets" with the count, and a header menu with "How it works" and "Settings" (`Sheet`s).

Empty (no games, nothing past): `EmptyState` icon 🫧, title "Twenty bubbles, one secret", body "Think of
something. {partner} gets twenty yes-or-no questions.", action "Keep a secret".
Loading: nothing but cached data; a first-ever load shows two `Skeleton` cards.
Offline: a slim note "Offline. Drafts and pocket secrets are safe; sending waits for a connection."

**How it works** sheet, five lines: "A twist on twenty questions, for two." · "The keeper picks a secret. The
asker sends up to three questions at a time." · "Yes, no, sort of, or doesn't apply. Every question pops a
bubble; so does a guess." · "The last bubble is for a guess." · "Stuck? The keeper can trade two bubbles for a
hint."

### 3.2 Choose a category (`/new`)

- Title "What kind of secret?". Two groups of large tiles (two columns, glyph plus label):
  **Anything** (7 general categories) and **Ours** (5 personal ones). See 6.1.
- **Ours gating.** The four `shared-history` tiles show when `facts.history` is set or the Raft is at least
  180 days old; "Something in our home" also needs `facts.home`. When the group would be incomplete, a quiet
  row reads "More of ours" and opens a sheet with two switches, "We've got some history together" and "We
  share a home", bound to `useRaftFacts()`. The sheet says "Shared by both of you. Change it whenever."
- "Surprise me": `Button` ghost. Picks a visible category with `Math.random` on this phone and opens it.

### 3.3 Write the secret (`/new/:category`, `/pocket/:secretId`)

- Category chip on top (tap to change; the text stays).
- `TextField` "Your secret", max 60, autofocus, `autoCapitalize="off"`. Counter from 45 on.
- **Spark ideas**: `Button` ghost "Ideas". Deals three sparks for this category (4.8). For general categories
  each is a ready secret; tapping fills the field. For personal ones each is a prompt ("Think of somewhere we
  arrived too late"); tapping pins it above the field as a private reminder and leaves the field to the
  keeper. "Three more" deals again. When no ideas can be dealt the Ideas button is simply absent.
- Tip under the field, one per category (6.4), for example "Pick something {partner} would know when they hear
  it."
- **Kept before**: when `sameSecret` finds the text in Past, a neutral line: "This one was afloat before, in
  March. Again is fine."
- Footer: primary "Float it" (disabled while empty), secondary "Tuck it away" (saves to the pocket). With
  three active games only "Tuck it away" shows. Offline: "Float it" becomes "Tuck it away for now".
- A pocketed secret's header menu has "Throw it back" (delete, `confirmDialog`).
- After floating: bubbles rise over the text for 900 ms, then `nav.go('/m/' + id, { replace: true })`.
- Errors: create failed → the secret stays in the pocket, `toast` with the Match kit's message.

### 3.4 Play: shared frame (`/m/:id`)

`SessionShell title="Twenty Bubbles"`, no step dots, `partnerState` from 4.9, menu "How it works" and "Call it
off".

1. **Bubble field**, 96 px tall, pinned: 20 bubbles in two rows of ten. Popped ones become faint rings. A
   label states the number: "14 left". The last bubble is drawn larger with a small star, because it is kept
   for a guess.
2. **Category line**: glyph, label, and for the keeper the **secret card**: covered by default, "Hold to
   peek" (press and hold, or tap to toggle for keyboard and switch users), so a shared sofa stays safe.
3. **Log**: newest at the bottom, scrolls under the pinned field. Each row: number, item text, answer pill
   (icon plus word), optional note in italics under it. Guesses carry a 🎯 marker. Hints are full-width rows
   with a lantern icon. A changed answer shows "changed from No".
4. **Footer** by view.

Missing match: look up `/past/:id`; redirect when it exists, otherwise `EmptyState` "This one has drifted
off.", action "Back to the lobby". Called-off match: "This game was called off." with "Keep a secret".

### 3.5 Play: `ask` (asker, my turn)

- **Batch tray**: up to three slots shown as pending rows, each removable and reorderable by "Move up"; a
  guess always sits last.
- **Composer**: `TextField` "Ask a yes-or-no question", max 80, Enter adds it to the tray and keeps focus.
- **Starters**: a horizontal chip row of the category's six starters minus those already asked in this game;
  a tap adds one. Hidden after the first six answered items, or by setting.
- **Guess**: `Button` secondary "Guess it" switches the composer to guess mode: field "Is it…", max 60, adds a
  guess item. Only one guess per batch.
- **Soft duplicate note**: when a question matches an earlier one by `normalizeGuess`, "You asked that one.
  The answer was No." with "Ask anyway".
- **Hint wish**: a small toggle chip "A hint would be welcome", sent with the batch.
- Footer primary "Send 2" (count of items). The tray autosaves; leaving and returning restores it.
- With one bubble left, questions are off: the composer opens in guess mode with "Last bubble. Make it a
  guess." and an "Open the secret" link (give up).
- Menu adds "Open the secret" (give up): `confirmDialog` "Ask {partner} to open it? The rest of the bubbles
  float away."
- Send failure: conflict → the view re-derives and shows the Match kit's message; offline → button "Needs a
  connection", tray untouched.

### 3.6 Play: `answer` (keeper, my turn)

- The batch as a stack of `PromptCard size="md"`, one per item, with eyebrow "Question 7" or "A guess".
- Under a **question**: `ChoiceRow layout="four"` with "Yes", "No", "Sort of", "Doesn't apply", and a text
  link "They've got it!" for the times a question is really the answer.
- Under a **guess**: `ChoiceRow layout="stack"` with "That's it!", "Close", "Not that". When
  `closeEnough(guess, secret)` is true, a line reads "Looks right to me." with Barnacle's face. It is only a
  suggestion; the keeper decides.
- "Add a note" (optional, any answer, max 60) opens inline. For "Sort of" it is open by default with the
  placeholder "How so?"; it may stay empty.
- **Hint**: `Button` ghost "Give a hint (2 bubbles)" opens a field, max 80. Hidden when not allowed (4.4). If
  the asker wished for one: "{partner} would welcome a hint."
- **Change an earlier answer**: a pencil on each earlier question row during my turn; opens a small sheet with
  the four answers. Free, and marked in the log.
- Footer: "Send answers", enabled when every item before a "That's it!" has an answer. When the send ends the
  game the button reads "Open the secret" and a line explains: "That was the last bubble." or "They found it."
- Choices autosave to the private draft.
- **Lost secret**: if my secret document is missing (4.3), a field "Remind me: what was the secret?" appears
  above the footer when the send would end the game.

### 3.7 Play: `wait`

`PartnerOtter`, a `HostLine` from `barnacle.line('waiting', matchId)`, then `WaitingPanel`:

| I am | Headline | Actions |
|---|---|---|
| asker | "Questions sent. Line up the next ones?" | "Line up questions" (opens the composer on the draft tray), "Jot a theory" (private notes, max 400), "Keep a secret of your own" or "Past secrets" |
| keeper, asker's turn | "Your secret is afloat." | "Prepare the next one" (→ `/new`), "Past secrets" |
| asker, after giving up | "{partner} gets to open it." | "Keep a secret of your own", "Past secrets" |

Lined-up questions become the tray when the answers land, so the asker can drop the ones that no longer make
sense. Nothing is sent automatically. The keeper never sees theories or lined-up questions.
Keeper before any batch has been sent: menu "Take it back" (same as call off, softer words).

### 3.8 Play: `open` (keeper, after a give-up)

The log, then a covered secret with one primary button "Open the secret". A `TextField` appears first if the
secret document is missing.

### 3.9 Play: `over` (both)

First view runs the ritual of section 8, then:

- `SummaryCard`: title is the secret; lines: "Solved with 7 bubbles to spare" · "13 bubbles used. Best is 9."
  (or "New best: 9 bubbles."); unsolved: a shrug line (6.4) and "It was {secret}."
- Rewards from `useFinishReceipt(matchId)`.
- `StampTray`: the asker stamps the secret, the keeper stamps the questions. One each per game.
- Personal categories only: `FollowUp` with one line (6.4), "Tell me later" adds to the story queue.
- "Keep this one": saves a keepsake (4.7).
- The full log, collapsed under "All 13 questions".
- Primary: for the last asker "Your turn to keep one" (→ `/new`); for the last keeper "Keep another". With
  three games active: "Back to the lobby". Launched from Moonpath: "Back to Moonpath".
- Secondary "Back to the lobby".

### 3.10 Past secrets (`/past`, `/past/:id`)

Newest first, grouped by month. Row: category glyph, the secret, "{keeper} kept it · solved with 7 left" or
"{keeper} kept it · stayed secret". `FilterChips` single: "All", "Ours", "Kept by me", "Kept by {partner}". Use
`VirtualList` above 60 rows. Detail: the summary card without ritual, and the log while the Match kit still
holds the match (the newest 40 games). Menu "Remove" (either partner, `confirmDialog` "Remove it for both of
you?"). Empty: "Nothing opened yet", body "Every secret you two crack lands here.", action "Keep a secret".

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value |
|---|---|
| `BUBBLES` | 20 |
| `MAX_BATCH` | 3 items per turn |
| `QUESTION_MAX` / `SECRET_MAX` / `GUESS_MAX` | 80 / 60 / 60 code points |
| `NOTE_MAX` / `HINT_MAX` / `THEORY_MAX` | 60 / 80 / 400 |
| `HINT_COST` / `MAX_HINTS` | 2 / 2 per game |
| `MAX_ACTIVE` / `MAX_POCKET` | 3 / 5 |
| `STAR_CUTS` | 3 stars ≥ 10 left, 2 stars 5–9, 1 star 0–4 (solved) |
| `MIN_FOR_REWARD` | 3 answered items before a give-up pays |
| `STALE_DAYS` | 30 |
| `TYPING_THROTTLE_MS` / `TYPING_TTL_MS` | 2,000 / 4,000 |
| `HISTORY_DAYS` | 180 (same as deck-kit's rule for `shared-history`) |

### 4.2 The match (`logic/game.ts`)

```ts
export const ASKER = 0, KEEPER = 1;
export const twentyGame = defineGame<TwentyState, TwentyMove, TwentyConfig>({
  id: 'party-twenty', name: 'Twenty Bubbles', icon: '🫧', coop: true,
  staleDays: 30, historyLimit: 4, keepFinished: 40,
  rewards: false, feed: false, stats: false,   // finishPlay does all of it
  minMoves: 1_000_000,                         // "call it off" is always neutral, never a result
  setup: () => ({ v: 1, phase: 'ask', bubbles: 20, log: [], pending: [], hints: [], wish: false, outcome: null }),
  turn: (s) => s.phase === 'over' ? null : s.phase === 'ask' ? ASKER : KEEPER,
  move: reduceTwenty,
  result: (s) => !s.outcome ? null
    : s.outcome.solved ? { winner: 'both', reason: 'solved' } : { winner: 'nobody', reason: s.outcome.how },
  summary: summaryOf,
  moves: sampleMoves,                          // canned moves per phase for testGame
});
```

Created by the keeper with `{ vs: 'partner', first: 'partner', config }`, which seats the partner as asker. No
AI seat. The Match kit's rematch is never offered: a new game needs a new secret.

`summaryOf` feeds the kit's notices, so it never contains the secret, a question or a hint: `ask` → "14
bubbles left"; `answer` → "3 questions to answer" (singular handled); `open` → "time to open the secret";
`over` → "solved with 7 left" or "the secret is out".

### 4.3 The secret

- `secretId = newId()`. The text lives in `party-twenty.secrets/<secretId>`, written with `{ private: true }`,
  so the partner's phone never receives it. This is a real secret, not an honour-system veil.
- The match cannot know the text. Its config carries only `secretId` and the category.
- **Every move that ends a game is made on the keeper's phone and carries the secret in plain text.** The
  reveal and the end are therefore one atomic write, and no phone can show "over" without the secret.
- **Float** (`store/rounds.ts`):
  1. Write or update the secret document (optimistic, works offline).
  2. Load the matches. If one has `config.secretId === secretId`, use it (a lost reply on an earlier try).
  3. If three games are active, stop: "Three are already afloat. This one is safe in your pocket."
  4. `create(...)`. On success merge `{ floatedAt: now() }` into the secret (again with `{ private: true }`).
     On failure the document is simply a pocketed secret.
- A **pocketed** secret is one of my secret documents with no `floatedAt` and no match naming its id.
- **Clean-up**, on lobby mount and after an ending move: delete my secret documents whose match is finished or
  abandoned, and those with `floatedAt` older than 1 day whose match no longer exists. Run it only while
  `useConnection()` is online and not syncing: a cold or offline cache can miss a running match, and deleting its
  secret would be the one unforgivable bug here.
- Lost secret (cleared by a bug or on an odd device): the keeper retypes it when needed (3.6, 3.8). The game
  never gets stuck.
- Both partners may float at the same instant and briefly have four active games. Tolerated; nothing trims it.

### 4.4 Moves and the reducer

`reduceTwenty(state, move, seat, { now })` is pure and throws `IllegalMove` with the quoted text. `clean(s)`
trims and collapses whitespace; lengths are in code points. The reducer applies `clean` itself.

**`{ t: 'ask', items, wish? }`** — asker, phase `ask`.
- `items.length` is 1 to `min(3, bubbles)` ("Send at least one." / "Three at a time.").
- Each text is non-empty and within its limit. A question without closing punctuation gets "?".
- At most one guess, and it is the last item ("A guess goes last.").
- If `items.length === bubbles`, the last item is a guess ("The last bubble is for a guess.").
- Effect: `pending = items`, `wish`, phase `answer`. No bubble pops yet.

**`{ t: 'giveUp' }`** — asker, phase `ask`. Effect: phase `open`, `pending = []`.

**`{ t: 'answer', answers, hint?, amends?, secret? }`** — keeper, phase `answer`. In this order:
1. `amends`: each names a log index that is a question and gives a new answer and optional note. The entry
   keeps its first answer in `was`. An amend never ends the game and costs nothing.
2. Walk `pending` with `answers`. For each item append a log entry and set `bubbles -= 1`. Stop after the first
   answer with `got: true`; later items are dropped unanswered and pop nothing. Otherwise
   `answers.length === pending.length` is required ("One answer each.").
   - Questions accept `yes`, `no`, `sort`, `na`; guesses accept `yes`, `sort`, `no`.
   - `got: true` requires `a: 'yes'`. A guess answered `yes` always has `got: true`.
3. Solved (`got`) → `outcome = { solved: true, how: 'guess', left: bubbles, secret, at: now }`, phase `over`.
4. Not solved and `bubbles === 0` → `outcome = { solved: false, how: 'dry', left: 0, secret, at: now }`, phase
   `over`.
5. Otherwise apply `hint`: allowed when `hints.length < 2` and `bubbles - 2 >= 1` ("Not enough bubbles for a
   hint."). Append to `hints` with its place in the log (`after = log.length`), `bubbles -= 2`. Phase `ask`.
6. `secret` is present if and only if step 3 or 4 applied ("The secret opens at the end." / "Tell us the
   secret."). A `hint` in an ending move is illegal; the UI removes it before sending.
7. Clear `pending` and `wish`.

**`{ t: 'open', secret }`** — keeper, phase `open`. `outcome = { solved: false, how: 'gaveUp', left: bubbles,
secret, at: now }`, phase `over`.

Worked example. 20 bubbles. The asker sends two questions and a guess; none is it → 17. The keeper adds a hint
→ 15. The asker sends "Is it blue?" and guesses "a kingfisher"; both are answered, the guess is it → 13 left,
7 used, 3 stars.

### 4.5 Scoring

- **Used** = `20 − left`. Hints count, because they spend bubbles.
- **Fewest bubbles** is a pair best over solved games, stored as keep-max `left` and shown as `20 − left`.
- **Tally**: solved games per member as asker, and games kept per member. Shown side by side, no ranking, no
  winner line. An unsolved game changes no tally except games played.
- Stars per `STAR_CUTS`; unsolved is 0. Stars are shown on the summary with `Meter`, never in the lobby.

### 4.6 Settling and finishing

`settle(matchId)` runs on the keeper's phone right after an ending move and on either phone when it sees a
finished match without a past entry: `db.set('party-twenty.past', matchId, entry, { ifRev: 0 })`.
`ConflictError` means it is done. `OfflineError`: retried on the next lobby mount.

`finishForMe(matchId)` runs the first time I view `over` (`past.seen[me]` unset):

```ts
const prev = stats.best.left;                        // read before the call; undefined before any solve
const newBest = o.solved && prev !== undefined && o.left > prev;
await finishPlay({ id: matchId, moduleId: 'party-twenty', launch }, {
  tier: o.how === 'gaveUp' && log.length < 3 ? 'none' : 'standard',
  outcome: { kind: 'coop', stars, best: newBest },
  participants: [asker, keeper], mode: 'classic',
  stats: { games: 1, ...(iAmAsker ? (o.solved ? { solved: 1 } : {}) : { kept: 1 }) },
  bests: o.solved ? { left: o.left } : {},
  feed: o.solved ? undefined : null,                 // automatic moments only
  summaryLine: o.solved ? `Solved with ${o.left} bubbles to spare` : 'A secret stayed secret till the end',
});
await db.merge('party-twenty.past', matchId, { seen: { [me.id]: now() } });
```

`finishPlay` is idempotent per game and member, so a crash between the two calls only repeats a no-op. When my
partner has already recorded this very game, `prev` equals `left` and `newBest` is false on my phone; the
summary therefore decides its "New best" line from the past entry's `best` flag (set by the settling phone).

### 4.7 Stamps, stories, keepsakes

- Stamp: `giveStamp(partner.id, stamp, { moduleId, label, roundKey: matchId })`; label is the secret for the
  asker (cut to 60) and "the questions" for the keeper.
- "Tell me later": `add('Tell the story of “' + secret + '”', { moduleId, owedBy: keeper })`.
- "Keep this one": `saveKeepsake({ moduleId, kind: 'discovery', title: secret, by: [asker, keeper], preview: {
  text: summaryLine, glyph: category.glyph }, link: link('party-twenty', '/past/' + matchId) }, { id: 'tw.' +
  matchId })`. The fixed id keeps it single across phones.

### 4.8 Sparks and comfort

- Deck `party-twenty.sparks`, two packs: `anything` (140 cards, the seven general categories) and `ours` (100
  cards, the five personal ones). `ceremony: false`, `spacing: { noRepeatCategory: false }`, no bottles.
- Dealing: `deck.deal(3, { categories: [category], include: { custom: false, wildcards: false } })`, only on
  the keeper's phone and only when "Ideas" is tapped. Deck-kit applies fences, needs, Tonight and
  never-repeat. Render nothing for `source: 'wildcard'` or `'resting'` (they cannot occur with this filter).
- The Ideas button shows when `deck.status === 'ready' && deck.available({ categories: [category] }) > 0`. No
  copy explains its absence, and no count is ever shown.
- Unused ideas of a hand go back with `deck.skip(id)` when the keeper floats, pockets or deals again.
- Starters are not deck cards. They are written to touch none of the fenceable topics (6.3), so they need no
  filter.
- Text the partners type to each other is never filtered.

### 4.9 Live signals

Channel `party-twenty.live`, message `{ t: 'typing', m: matchId }`, sent on composer or answer input at most
every 2 s and only while the partner is online. A received signal for this match lasts 4 s.
`derivePartnerState({ online, inThisGame, typing, sealed: false })`: online from presence; `inThisGame` when
presence is on this module. Nothing is stored. Turned off by the setting "Show when I'm typing". Losing the
channel changes nothing but the otter's pose.

### 4.10 Entry and Moonpath

`usePartyEntry()` is read in `App.tsx` before routing.

- **Quick start** (no launch): if a game awaits my move, open the oldest; otherwise `/new`.
- **Moonpath launch**: one game.
  1. If a match exists with the same `config.launch.playlistId` and `stepIndex`, both phones go to it (the
     earliest `startedAt` wins, then the smaller id). The phone that created the later one calls it off and saves
     its secret under a **new** `secretId` as a pocketed secret, so nothing typed is lost.
  2. Otherwise the keeper is member `[stepIndex % 2]` of the two ids sorted ascending. That phone gets the
     category chooser and editor in place, with the launch attached to the config.
  3. The other phone shows `PartnerOtter mood="curious"`, "{partner} is thinking of something.", and the
     actions "I'll keep one instead" (opens the editor with the same launch) and "Skip this stage"
     (`leaveTo(returnTo)`).
  4. `filter.categories`, when given, narrows the tiles to ids this module knows.
  5. `launch.rounds` is ignored: a stage is one secret. A launched game ignores `MAX_ACTIVE`. At the end `finishPlay` gets the launch; the primary button calls
     `leaveTo(returnTo)`.
- Offline launch: "This stage needs a connection." with "Skip this stage".

### 4.11 Calling it off, stale games, edge cases

- Either partner may call a game off at any time (`resign()`, which with this `minMoves` always abandons):
  `confirmDialog` "Call this one off? The secret stays with its keeper." No rewards, no past entry. The other
  phone shows "This game was called off." The keeper's secret document is deleted, never shown.
- Untouched for 30 days: the Match kit puts it away as abandoned, silently.
- Two devices of one member, or a double tap: the second move loses the compare-and-set, the view re-derives,
  and the draft survives.
- Drafts are bound to `moveCount`. Answer choices saved for an older `moveCount` are ignored; lined-up
  questions are not bound and always survive.
- Both phones on `over` at once: each runs its own ritual and its own `finishForMe`.
- The asker reads the secret aloud across the sofa: the keeper taps "They've got it!" on any pending item.
- A keeper who changes their mind about the secret mid-game can only call it off. The retype field appears
  only when the document is missing.

---

## 5. Data model

| Collection | Doc id | Visibility | Writer | Notes |
|---|---|---|---|---|
| `party-twenty.matches` | Match kit | shared | Match kit, compare-and-set | plus the kit's `match-marks` |
| `party-twenty.secrets` | `secretId` | **private** | keeper | deleted after the game |
| `party-twenty.drafts` | `<matchId>.<memberId>` | **private** | that member | deleted when the game is over |
| `party-twenty.past` | `matchId` | shared | settling phone (`ifRev: 0`), then merges of own `seen` key | permanent, about 300 bytes |
| `party-twenty.prefs` | `<memberId>` | private | that member | settings of section 9 |

```ts
type CategoryId = 'creature' | 'food' | 'thing' | 'place' | 'job' | 'outdoors' | 'makebelieve'
                | 'ourplace' | 'ourhome' | 'ourperson' | 'ourmeal' | 'ourmemory';
type Answer = 'yes' | 'no' | 'sort' | 'na';
interface Item { k: 'q' | 'g'; text: string }                       // question or guess
interface AnswerIn { a: Answer; got?: true; note?: string }

interface TwentyConfig {
  secretId: string; category: CategoryId;
  launch?: { playlistId: string; stepIndex: number; returnTo: string };
}
interface LogEntry extends Item { a: Answer; got?: true; note?: string; was?: Answer; at: number }
interface Hint { text: string; after: number; at: number }          // shown after log entry `after`
interface TwentyState {
  v: 1; phase: 'ask' | 'answer' | 'open' | 'over';
  bubbles: number;                                                  // 0..20
  log: LogEntry[]; pending: Item[]; hints: Hint[];
  wish: boolean;                                                    // the asker would welcome a hint
  outcome: null | { solved: boolean; how: 'guess' | 'dry' | 'gaveUp'; left: number; secret: string; at: number };
}
type TwentyMove =
  | { t: 'ask'; items: Item[]; wish?: boolean }
  | { t: 'giveUp' }
  | { t: 'answer'; answers: AnswerIn[]; hint?: string;
      amends?: { n: number; a: Answer; note?: string }[]; secret?: string }
  | { t: 'open'; secret: string };

interface SecretDoc { text: string; category: CategoryId; spark?: string; floatedAt?: number }  // spark: pinned prompt
interface DraftDoc {
  next?: Item[]; wish?: boolean; theories?: string;                 // asker
  ans?: { moveCount: number; answers: (AnswerIn | null)[]; hint?: string };   // keeper
}
interface PastDoc {
  v: 1; category: CategoryId; secret: string; solved: boolean; how: 'guess' | 'dry' | 'gaveUp';
  left: number; items: number; hints: number; asker: string; keeper: string; at: number;
  best?: true;                                                      // a new pair best when it was opened
  seen?: Record<string, number>;
}
interface PrefsDoc { starters: boolean; typing: boolean }           // both default true
```

- **Private means private at creation.** Any call that may create the document (`set`, `merge`) passes
  `{ private: true }`. Put these writes behind three helpers and use nothing else.
- **Compare-and-set**: game moves (Match kit) and the past entry (`ifRev: 0`). `best` in the past entry is
  computed by the settling phone from the other past entries in cache; if both phones differ, the first write
  stands.
- **Ephemeral**: the typing signal only.
- Draft writes are debounced 600 ms and flushed on `visibilitychange` and unmount.
- A full match document stays under 8 KB (20 items of at most 80 + 60 characters, 2 hints, 4 history moves).

---

## 6. Content needed

All original, warm, PG-13, inclusive, and free of assumptions about gender, family shape, money, bodies or
where the couple lives. No brands, no real people, no titles of real works.

### 6.1 Categories (12) — `content/categories.ts`

`{ id, label, glyph, group: 'anything' | 'ours', tip, starters: string[6] }`

| Id | Label | Glyph | Group | Needs on its sparks |
|---|---|---|---|---|
| `creature` | A creature | 🦔 | anything | |
| `food` | Something to eat or drink | 🍐 | anything | |
| `thing` | A thing | 🪣 | anything | |
| `place` | A kind of place | 🗼 | anything | |
| `job` | A job people do | 🧰 | anything | |
| `outdoors` | Weather and wild things | 🌦️ | anything | |
| `makebelieve` | Make-believe | 🐉 | anything | |
| `ourplace` | A place we've been | 🗺️ | ours | `shared-history` |
| `ourhome` | Something in our home | 🛋️ | ours | `shared-history`, `cohabiting` |
| `ourperson` | Someone we both know | 👋 | ours | `shared-history` |
| `ourmeal` | A meal we've shared | 🍲 | ours | `shared-history` |
| `ourmemory` | A memory | 📷 | ours | `shared-history` |

### 6.2 Sparks (240 cards, 20 per category) — `content/sparks-anything.ts`, `content/sparks-ours.ts`

`Card<{ text: string; kind: 'secret' | 'prompt' }>`, ids `tw-0001` to `tw-0240`, tags `depth: 1` (personal
memory prompts may be 2), `heat: 0`, `category`, `mood`, `topics` and `needs` where they apply.

- General sparks are ready secrets: 2–60 characters, lower case, with an article where natural, guessable by
  any adult, with a mix per category of about 8 easy, 8 medium and 4 sly.
- Personal sparks are prompts of 20–90 characters pointing at a feeling or detail, never at a sore spot. Vary
  the openings: deck-kit's lint allows a shared three-word opening on at most `max(3, 4%)` of the deck, so
  "Think of somewhere" cannot carry the pack.
- Tag honestly: a family prompt carries `family`, a pub prompt carries `alcohol`, a colleague carries `work`.

Examples to set the tone:

| Category | Spark |
|---|---|
| creature | "a hermit crab between shells" |
| food | "the last slice nobody will claim" |
| thing | "an umbrella that turned inside out" |
| place | "a ferry waiting room" |
| job | "a lighthouse keeper" |
| outdoors | "fog that hasn't made up its mind" |
| makebelieve | "a dragon who is allergic to gold" |
| ourplace | "Somewhere we got properly lost and didn't mind" |
| ourhome | "The object we've moved ten times and never found a spot for" |
| ourmemory | "A plan that went sideways and turned out better" |

### 6.3 Starters (72, 6 per category)

Yes-or-no, at most 80 characters, ending in "?", useful as an opening move. The six in a category cover
different angles (size, feel, use, time, who, where), and at least one is playful. They must not touch any of
the twelve fence topics, must not repeat across categories, and must read well about any secret in the
category. Examples:

- creature: "Could it hide in a coat pocket?" · "Would it enjoy our sofa?"
- thing: "Would it survive a drop down the stairs?" · "Is there one within ten steps of you?"
- place: "Would we whisper there?"
- ourplace: "Did we mean to go there?" · "Would we go back tomorrow?"
- ourmeal: "Did either of us cook it?"
- ourmemory: "Is there a photo of it?" · "Was it funny at the time?"

### 6.4 Lines — `content/lines.ts`

- **Solved lines** (24): one line for the summary, by star band (8 each). "Thirteen to spare. Barnacle would
  like to know how." · "One bubble left. That was theatre."
- **Shrug lines** (16) for unsolved games. Never blame, never "lost". "Even the tide didn't know that one." ·
  "A very good secret. It can come out now."
- **Tips** (12, one per category). "Pick something small and specific. 'Our kettle' beats 'the kitchen'."
- **Follow-ups** (10) for personal categories, one per game by `barnacle.pick(matchId, …)`. "What's the bit
  you remember that the other one doesn't?" · "Whose version of this story is the official one?"

Every line is at most 100 characters and passes `checkCopy`.

### 6.5 Content tests

`lintDeck(all sparks, { maxHeat: 1, categories, require: ['category', 'mood'] })` has no errors; exactly 20
sparks and 6 starters per category; ids unique and in range; every `ours` spark carries `shared-history`, and
every `ourhome` spark also `cohabiting`; starters end in "?", fit 80, are unique; lines pass `checkCopy`.

---

## 7. Rewards, notifications, activity feed, stats

**Rewards**, all through `finishPlay`, once per member per game:

| Result | Tier |
|---|---|
| Solved, or bubbles ran out | `standard` (4 Shells, 2 Bond XP each) |
| Opened early after 3 or more answered items | `standard` |
| Opened early before that | `none` |
| Called off or stale | nothing, no call |

Both partners receive the same. Play-kit decides the daily Pearls (first shared finish of the day; three stars
or a new best). The platform's daily caps apply; there is no extra limit here.

**Notifications.** The Match kit sends and clears them; this module calls neither `notify` nor `notifyPartner`.

| When | Recipient sees |
|---|---|
| Secret floated | "Your turn in Twenty Bubbles" · "{me} set up a new game." |
| Batch sent | "Your turn in Twenty Bubbles" · "{me} moved · 3 questions to answer" |
| Answers sent | "Your turn in Twenty Bubbles" · "{me} moved · 14 bubbles left" |
| Give-up | "Your turn in Twenty Bubbles" · "{me} moved · time to open the secret" |
| Over | the kit's game-over note |

One key per game, so notices collapse instead of piling up. No reminders and no nudge button. No question,
hint, category or secret ever appears in a notice.

**Activity feed.** Only play-kit's automatic moments (first ever game, three stars, new best). Nothing for
unsolved or called-off games. No feed text contains the secret.

**Stats** (play-kit keys): `games`, `solved` (as asker), `kept` (as keeper), best `left`. Shown: fewest
bubbles, and solved for each partner. Never a percentage.

---

## 8. Juice and delight

- **Floating a secret.** On "Float it" the typed letters scatter into twenty bubbles that rise into the field
  (900 ms), with a soft gulp and a light haptic.
- **The field breathes.** Bubbles bob a few pixels at different phases (CSS transform only, paused when
  hidden). Tapping an unpopped bubble makes it wobble with a tiny squeak. No function; a fidget toy for
  waiting.
- **Answers land in sequence**, 450 ms apart: the pill flips in, one bubble pops (`partySfx.pop`, pitch rising
  slightly through a batch), light haptic. "Sort of" makes its bubble wobble twice before it goes. A tap
  anywhere skips to the end. The sequence plays once per answer turn: the last animated log length is kept in
  the draft.
- **Tension.** At five bubbles the water tint deepens a step; at one, the starred bubble pulses slowly.
- **A hint** lights a small lantern in the log, and two bubbles drift into it.
- **The opening ritual** (first view of `over`): 600 ms hush, the covered card tips over and the secret shows
  in the display font. Solved: every remaining bubble pops in a quick run, counted aloud on screen ("7 to
  spare"), `celebrate()` scaled by stars, both otters `delighted`. Unsolved: the last bubble carries the
  secret up, Barnacle shrugs, both otters `curious`; the sound is `partySfx.discovery`, never a failure sound.
- **New best**: the "Fewest bubbles" number rolls down to its new value.
- **Barnacle at the keeper's side**: a one-word aside when the keeper answers "Sort of" ("Slippery.") from a
  bank of 6.

Reduced motion: no bobbing, scattering or staggering. Answers appear together, popped bubbles crossfade to
rings, the secret crossfades in. Sound and haptics follow the platform's switches.

---

## 9. Accessibility and settings

- The bubble field is one element with `role="img"` and the label "14 of 20 bubbles left"; the fidget taps are
  hidden from assistive technology.
- Each log row reads as a sentence: "Question 7: Is it bigger than a boat? No. Note: only just."
- Answers are never colour-only: each pill has a word and a distinct icon (tick, cross, wave, dash).
- New answers are announced once in a polite live region as a single message: "3 answers. Yes. No. Sort of. 14
  bubbles left."
- The secret card is a toggle button ("Show my secret", `aria-pressed`) as well as press-and-hold.
- All targets are at least 44 px; "Move up" replaces drag; focus moves to the first new answer (asker) or the
  first unanswered item (keeper).
- The composer stays above the keyboard (`useKeyboardInset`); the bubble field shrinks to one 40 px line with
  the number when the keyboard is open. Everything works at 360 × 640 with no horizontal scroll and at 200%
  text size.
- No timers anywhere.

**Settings** (sheet, private to me): "Show starter questions" (on) · "Show when I'm typing" (on). Fences and
comfort live in the Sandbar; the sheet links there.

---

## 10. Acceptance checklist

1. A picks "A creature", types a secret and floats it. B's lobby shows "{A} is keeping a secret" without a
   reload, and B has exactly one turn notice.
2. Before the end, the secret appears nowhere on B's phone: not in the DOM, not in any document B's SDK can
   list, not in a notice, the feed or the match document.
3. B sends three items in one turn while A is offline. A comes back, answers all three in one turn, and B sees
   three answers, three popped bubbles and "17 left".
4. A fourth item, a guess that is not last, and a question on the last bubble are all refused, in the UI and by
   the reducer.
5. "Yes", "No", "Sort of" (with a note) and "Doesn't apply" all show in the log on both phones with word and
   icon.
6. A hint costs two bubbles, appears in the log on both phones, and is not offered with fewer than three
   bubbles left after the answers, or a third time.
7. "That's it!" ends the game on both phones with the same secret and bubble count. Items after it in the batch
   pop nothing.
8. Running out of bubbles opens the secret with a shrug line. Giving up hands one last move to the keeper, whose
   tap opens it.
9. Each partner receives 4 Shells and 2 Bond XP once per finished game. Reloading, or opening the game on a
   second device, pays nothing more. A game opened early before three answers pays nothing.
10. After a solve, the "Fewest bubbles" best and the per-partner solved counts are identical on both phones, and
    a worse result does not change the best.
11. The last asker's main button is "Your turn to keep one", and the game it creates has the roles swapped.
12. Three games can run at once. With three active, a new secret can only be pocketed. The pocket is invisible to
    the partner.
13. A pocketed or half-written secret, a question tray, lined-up questions and answer choices all survive a
    reload. Offline, nothing typed is lost and the send button explains itself.
14. Calling a game off at any point leaves no rewards, no past entry and no revealed secret on either phone.
15. With both phones open, B typing shows A's partner otter as thinking within a second, and it stops within five
    seconds of the last key.
16. Sparks tagged with a fenced topic are never offered to either partner, and nothing on screen says so.
    Personal categories follow the shared facts.
17. A Moonpath launch puts both phones in one game with no lobby, and finishing returns both to Moonpath with a
    summary line.
18. Every waiting view offers at least two actions. No copy says the partner has not answered.
19. Keyboard and screen-reader play works from floating a secret to the summary; reduced motion removes all
    staggering and floating; both themes pass at 360 px.
20. `node scripts/check.mjs party-twenty` and `node scripts/play.mjs party-twenty` pass.

---

## 11. Build notes

**Size:** S. About 1,500 lines of code plus 240 sparks, 72 starters and about 60 lines of copy.

### 11.1 File breakdown

```
src/features/party-twenty/
  feature.ts                 id, title 'Twenty Bubbles', tagline 'One secret. Twenty bubbles.', icon '🫧',
                             shelf 'party', models ['coop', 'async-turns'], minutes [2, 15], soloPlay 'prepare',
                             needsPartner false (the pocket works alone),
                             quickActions 'Keep a secret' → '/new'
  App.tsx                    PartyProviders, entry handling, routes
  config.ts                  constants of 4.1, collection names
  deck.ts                    defineDeck with the two lazy packs
  content/categories.ts  sparks-anything.ts  sparks-ours.ts  lines.ts  content.test.ts
  logic/types.ts             shapes of section 5
  logic/game.ts              twentyGame, reduceTwenty, summaryOf, sampleMoves   (+ game.test.ts)
  logic/score.ts             starsFor, tierFor, pastEntry, isNewBest            (+ score.test.ts)
  logic/views.ts             playView, lobbyBuckets, batchProblems, canHint, endsGame, pocketOf,
                             visibleCategories, launchKeeper, sameSecret        (+ views.test.ts)
  store/rounds.ts            the only file that touches the Match kit: useRounds, useRound, floatSecret, callOff
  store/private.ts           secrets, drafts, prefs (always { private: true }), clean-up
  store/finish.ts            settle, finishForMe
  hooks/useTyping.ts         channel, throttle, derivePartnerState
  screens/Lobby.tsx  ChooseCategory.tsx  WriteSecret.tsx  Play.tsx  AskView.tsx  AnswerView.tsx
  screens/WaitView.tsx  OverView.tsx  Past.tsx  LaunchGate.tsx  Sheets.tsx (how-to, settings, our facts)
  ui/BubbleField.tsx  Log.tsx  SecretCard.tsx
  e2e.play.mjs  README.md
```

Test ids for the scenario: `secret-field`, `float-it`, `composer`, `add-item`, `send-batch`, `guess-toggle`,
`answer-<index>-<yes|no|sort|na|got>`, `send-answers`, `bubbles-left` (text is the number), `log-row`,
`opened-secret`.

Build order: `logic/` with tests → `store/rounds.ts` and `private.ts` → ask, answer and over views end to end
with plain styling → lobby → content → juice → Past, Moonpath, settings.

### 11.2 Pure logic that needs unit tests

- `reduceTwenty`: each move in each phase and seat; batch sizes at 20, 3, 2 and 1 bubbles; guess position; the
  last bubble rule; `got` in the middle of a batch; `got` on a question; ending dry exactly at zero; a hint at 3,
  2 and 1 bubbles after the answers; the third hint; secret missing on an ending move and present on a
  non-ending one; amends keeping `was`; over-long and whitespace-only text; input state never mutated.
  `testGame` from the Match kit passes.
- An invariant test over random legal games: `bubbles + log.length + 2 × hints.length === 20` at every step,
  and the game always ends.
- `summaryOf`: never contains any text from the state.
- `starsFor` at 0, 4, 5, 9, 10, 19; `tierFor`; `isNewBest` with no earlier solve, equal, better.
- `playView` for every phase and seat; `lobbyBuckets`; `pocketOf` with floated, orphaned and finished secrets;
  `visibleCategories` for each combination of facts and Raft age; `launchKeeper` agrees on both phones.
- Content tests of 6.5.

### 11.3 `e2e.play.mjs` scenario

1. A floats "a lighthouse". B's lobby shows the game; assert B's page text and B's `party-twenty.secrets` list do
   not contain it. Screenshot B's lobby.
2. A goes offline. B taps a starter, types one question and adds the guess "a windmill", then sends. A comes back
   online, answers Yes, Sort of (with a note), Not that, adds a hint and sends. B sees 15 left. Screenshot both.
3. B guesses "a light house". A sees "Looks right to me." and taps "That's it!". Both phones show "a lighthouse"
   and 14 left. Screenshot both. Each wallet moved once; reload both, unchanged.
4. B taps "Your turn to keep one" and floats a secret. A gives up after one answered question; B opens it; both
   see it, and no rewards are paid.
5. A sets a fence through the comfort panel, then opens Ideas in the affected category ten times; no spark with
   that topic appears.

### 11.4 Kit assumptions and fallbacks (decided here so nobody has to ask)

| Assumption | If the kit differs |
|---|---|
| `defineGame` accepts `rewards: false`, `feed: false`, `stats: false` (as in `src/core/match/game.ts`) | Zero every reward field; the large `minMoves` already silences rewards and the feed |
| `@/core/match` exports `defineGame`, `useMatch`, `useMatches` for custom screens | Build `store/rounds.ts` on the engine's create, play and resign plus `useCollection`. Never write match documents by hand |
| `first: 'partner'` seats the partner at 0 | Derive roles from `startedBy` (the keeper) and swap the seats in `turn` and `reduceTwenty` |
| The seat that is not on turn may resign | Show "Call it off" only on my turn |
| Match link is `/m/<id>` | Add an alias route |
| `finishPlay` accepts a match id as target | It does by its spec (non-session targets) |
| `giveStamp` takes a `roundKey` | Give once and disable the tray |
| `deck.deal` filters by `categories` | Make each category its own pack and filter by `packs` |
| The Sandbar lists games of this module through turn notices | Nothing to do here |
| The play-kit catalog gives this game the same glyph as Rather Otter (🫧) | Keep 🫧 here; the play-kit owner decides which row changes |

### 11.5 Risks

- **A leaked secret ruins the game.** Private writes only through `store/private.ts`; the asker's views never
  import it; tests 10.2 and 11.3 step 1 guard it.
- **The keeper's phone is needed for every ending.** That is the price of a real secret. The copy never makes the
  asker feel stuck, and the waiting view always has something to do.
- **Honour system.** Answers can be mistaken. Amends, notes and "sort of" exist so nobody has to argue.
- **Crowded keeper screen.** Three questions with four buttons, notes and a hint at 360 × 640: collapse answered
  items to one line and scroll the next one into view.
- **Merge without the private flag** can create a shared document. The helpers are the only write path.

### 11.6 v1 versus later

**v1 (must):** 12 categories, sparks and starters; float, pocket and private secret; batches of three; four
answers with notes; guesses; hints; give up and call off; full log; three games at once; role swap; best and
tally; past secrets; stamps, stories, keepsake; typing signal; Moonpath entry; the ritual. The reducer supports
amends from the start, so their screen can come later without a data change.

**If time allows** (in this order): the amend pencil, theories, month grouping in Past, the fidget wobble.

**Later:** solo play against Barnacle with bundled secrets and attribute tables; a ten-bubble speed variant; a
one-phone version for car trips; photo secrets (the picture develops as bubbles pop); a yearly "secrets we
kept" book; bottles as custom sparks, once deck-kit gives this module a slot.

---

## Changes

Review pass; look here if you had already started.

- 4.3: secret clean-up runs only when online and synced.
- 4.10: two games created for one Moonpath stage are resolved, and `rounds` is ignored.
- 11.1: manifest fields given. 11.6: theories, the amend pencil, month grouping and the wobble moved out of the
  must-have list.
