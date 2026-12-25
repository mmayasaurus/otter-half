# Deep Dive — `party-deep-dive`

Kind: feature · Size: M · Priority: 1 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-deep-dive` · Domain: The Sandbar (`docs/specs/party/_overview.md`)

Everything here (names, rules, arc tables, sample cards, copy) is original to Otter Half. Nothing in this
module is advice, therapy or an assessment of the relationship. Where a kit call name below differs from the
final kit spec or `docs/PLATFORM.md`, the kit or platform wins; shapes, ownership and numbers here still hold.
Section 11 lists every kit touchpoint that needs a quick check, each with a fallback.

---

## 1. Summary and fantasy

Deep Dive is the Sandbar's conversation deck: a short stack of cards that starts in the shallows, goes deeper
only as far as **both** of you privately said you were up for, and always comes back up on something light.
You open it on purpose (there is no daily cadence; the daily question belongs to Together), you both answer
every card, and nothing is scored, ranked or announced. The fantasy is two otters slipping under the surface
together and coming back up holding hands: the app deals the card, pops the two bubbles at the same moment,
offers one small nudge to keep talking, and then gets out of the way.

---

## 2. Modes and two-player model

| Mode (`session.mode`) | Model | What it is |
|---|---|---|
| `dive` | **S** sealed pair, per-step reveal | The main session: 3, 5 or 8 cards from the Deep Dive deck. |
| `ours` | **S** | The same session shape, dealt from the Ours pile (cards both hearted), topped up from the deck. |
| `connect` | **S**, launched | A two-card stage started by Moonpath (`party-date-night`) through the play-kit handoff. |
| Ponder | solo | Browse the deck alone; heart, save, retire or flag cards. Not a session; consumes nothing. |
| One phone | **H** | Later (first candidate after v1): out-loud play on a single device. Section 11. |

There is one code path for "async" and "live". A session is always created with `pace: 'async'`
(`'live'` only for `connect`), reveal is always `'per-step'`, and "live" is simply what it feels like when both
phones are in the same session at once: bubbles pop within a second, the partner's state shows in the shell,
and "we're talking" dims both screens.

**Answering.** Every card offers both ways to answer, on every card, to each partner independently:

- **Type and seal**: up to 600 characters, sealed until the partner has answered the same card.
- **Said it out loud**: one tap, no text. For when you are in the same room or on a call.

Tonight's setting (deck-kit `useTonight`) only changes which is emphasised: *together* makes "Said it out loud"
the primary button with the text field folded away ("or type it"); *apart* opens the text field and makes
"Said it out loud" the secondary action.

**Double-blind depth.** Each partner privately picks how deep they are up for (Wade, Swim or Dive). The session
goes as far as the lower pick. No screen ever shows either pick, announces the resulting limit, or says who set
it (section 4.2).

**When the partner is away** (all four are available; the app never says the partner "has not answered"):

1. **Answer ahead.** In any open session you may be at most **three cards ahead** of your partner
   (`AHEAD_MAX = 3`). A brand-new session can be started and its opening cards answered fully offline. Cards that
   depend on the partner's depth pick are not dealt until that pick exists (section 4.3), so the first visit to a
   new session is 1 card (3-card dive) or 2 cards (5 or 8).
2. **Bank another dive.** Up to `MAX_BANKED = 3` open sessions in which you are the one who has sealed more
   (play-kit `canBank`).
3. **Write a bottle.** A card of your own for the deck, sealed until it is dealt.
4. **Ponder.** Browse, heart and save cards alone. Hearts you both give build the Ours pile.

A returning partner finds bubbles to pop: they pick their depth (one tap), answer the first waiting card, and its
reveal plays immediately even if the first partner is offline, because the server unlocks both sealed documents
the moment the second one arrives.

**Not paired yet** (`usePartner() === null`): Ponder, bottles and comfort settings work; "Start a dive" sits
inside `PartnerGate`.

---

## 3. Screens and flows

Routes are inside the feature (`useNav`). Every screen is a `Screen` from the UI kit. All state that matters is
in documents or the route, so a reload or a notification deep link restores the exact place.

| Route | Screen |
|---|---|
| `/` | Home |
| `/new`, `/new/:preset` | Setup (rendered as a `Sheet` over Home; the route makes it restorable). `:preset` is `3`, `5`, `8` or `ours`; anything else is ignored |
| `/go/:blob` | Quick-start and Moonpath links from play-kit's `partyLink` (below) |
| `/s/:sid` | Session (pick → cards → reveals → summary, all derived from documents) |
| `/ponder` | Ponder |
| `/ours` | Ours pile |
| `/soundings` | Soundings (shared history) |
| `/bottles` | Bottles |
| `/packs` | Packs (deck-kit `PackShelf` + `DeckProgress`) |

`/go/:blob` is read with `usePartyEntry()` and always left with `replace: true`: with `entry.launch` Home is skipped
entirely (section 4.11); without it (the catalog's quick start, `mode: 'dive'`, `rounds: 3`) go to `/new/3`, that is
`/new/:preset` with the nearest length; a damaged link (`null`) goes Home. Features have no query strings.

### 3.1 Home `/`

Purpose: what is waiting for you, one obvious way to start, and the four side doors.

Top to bottom:

1. Header "Deep Dive", subtitle "Go deeper only together. Always come up light." Header action: a comfort
   `IconButton` (label "Comfort settings") that opens deck-kit `ComfortPanel` in a `Sheet`.
2. **Waiting stack** (hidden when empty), from `useModuleSessions('party-deep-dive')`, in this order, one row
   each, tapping opens `/s/:sid`:
   - `toReveal`: `SealedBubble state="both"`, "Answers have surfaced. {n} to open."
   - `forMe`: `SealedBubble state="theirs" count={n}`, "{n} bubbles waiting in a {len}-card dive."
   - `mineWaiting`: `SealedBubble state="mine" count={n}`, "Your {n} bubbles are sealed." If more can be done
     in that session the row adds "More cards are ready for you."
3. **Start a dive**: block primary button. Disabled with the hint "Three dives are already floating. Open one
   to keep going." when `canBank` is false. Inside `PartnerGate` when unpaired.
4. A two-by-two grid of tiles:
   - **Ponder**: "Browse alone. Heart the good ones."
   - **Ours**: "{n} cards you both hearted." Under 3 cards: muted, "Hearts you both give gather here."
   - **Soundings**: "What you've said down here."
   - **Bottles**: "Write a card for them." plus "{n} of yours adrift" and, when `partnerWaiting > 0`,
     "{n} from {partner} out there somewhere." (a count only).
5. `DeckProgress compact` and a "Packs" link.
6. `HostLine` with `barnacle.line('welcome', day.today())`.

States: loading shows cached data at once (no spinner); a `Skeleton` row only while the session collection has
never loaded. Deck `status === 'error'`: `EmptyState` "The deck got tangled in kelp. Try again." with a retry
that calls `deck.retry()`. Offline: everything renders; starting a dive still works (section 4.3).

When `deck.justCompletedCycle` is true, Home renders `DeckCompleteCeremony` once.

### 3.2 Setup sheet `/new`

Purpose: three choices, then go.

- **Length**: `SegmentedControl` 3 · 5 · 8 with hints "about 10 min", "about 20 min", "about 35 min".
  Default 5.
- **Deck**: `SegmentedControl` "The deck" · "Ours", shown only when the Ours pile has at least 3 eligible cards.
- **Tonight**: `FilterChips single` "Together" · "Apart", bound to `useTonight()` (neither chip is on while
  `isSet` is false).
- **How deep are you up for?** Three large radio cards, each with a `DepthBadge` and one line:
  Wade "Stories and small memories." · Swim "Feelings, hopes, what matters." · Dive "The deep end."
  Under them: "Only you see this. You'll go as far as the gentler of your two answers, and the app never says
  whose it was." With length 3 selected the Dive card adds "Three cards reach Swim at most."
  Nothing is preselected the first time; afterwards the member's last pick is preselected
  (`useMySetting('party-deep-dive.lastPick', null)`).
- **Dive in**: primary, disabled until a depth is chosen. Creates the session (section 4.3) and goes to
  `/s/:sid` with `replace`.

Error: if creation throws, toast "That didn't take. Try once more." and stay on the sheet.

### 3.3 Session `/s/:sid`

Wrapped in stage-kit `SessionShell` (`title="Deep Dive"`, `step`, `steps`, `partnerState`, `onExit`, `menu`).
The body is chosen by the pure function `viewOf` (section 4.4). `partnerState` is `'away'` unless a `here`
beat was heard in the last 25 s, then `'thinking'` after a `typing` message in the last 4 s, `'sealed'` when
the partner has sealed the slot I am looking at, else `'here'`.

Shell menu: "Surface now" (jump to the closing card, section 4.8), "Call it off" (creator only, while
`useSession().withdraw` is allowed), "Comfort settings". Exit never ends anything; the session waits.

Sub-views:

**a. Pick** (I have not picked a depth in this session). The joining partner sees the depth radio cards from
3.2 with the length stated read-only ("A {len}-card dive") and a "Dive in" button. One tap plus confirm.

**b. Card** (answer view).
- `PromptCard size="lg"` with `depth`, `eyebrow` ("Card 2 of 5", or "A bottle washed up" for a custom card),
  `note` for Dive cards (section 6.4), and `actions={<CardMenu deck cardId />}`.
- The card area's background tint deepens with depth (section 8).
- Answer pad (sticky footer, above the keyboard using `useKeyboardInset`):
  - `TextArea` (label "Your answer", placeholder "Type as much or as little as you like", max 600, a counter
    appears from 500). Draft is saved privately (section 5).
  - `SealButton ready={text.trim().length > 0}` labelled "Seal it".
  - `Button` "Said it out loud".
  - `Button variant="ghost"` "Skip". No count, no confirmation. After a skip, a toast:
    "Skip. Plenty more in the sea."
- After sealing while the partner has not: the card stays visible, the pad is replaced by
  `SealedBubble state="mine"` with "Sealed. It pops when you've both answered." and two buttons:
  "Next card" (if allowed) and "Take it back" (unseal, section 4.5).

**c. Interlude** (a wildcard action card before a card, section 4.9). `PromptCard` with eyebrow "Wildcard",
the action text, a `CountdownRing calm` only when the wildcard has `seconds` (it never auto-advances), and two
buttons "Done" and "Skip".

**d. Reveal.** For a slot both have answered:
- Both typed: `RevealStage` with my answer left, the partner's right, `verdict="none"`,
  `caption={card.text}`. The screen reader announcement is "{card}. You said: … {partner} said: …".
- One typed, one said it out loud: `RevealStage` with the typed answer on its side and a "Said it out loud"
  chip on the other.
- Both said it out loud: no `RevealStage`; the card stays with the line "You both said this one out loud."
- Bottles: the card gains `from={author}` now ("from Sam").
- Below: `FollowUp` with exactly one nudge line (section 6.3), `onTellMeLater`, `onTalking`.
- Depth 1–2, heat ≤ 1, partner typed: `StampTray` (at most one stamp per card per giver). Never on Swim, Dive
  or Warm cards.
- Dive or Warm cards: a **Keep this** toggle chip, off by default, with the line "Saved to Soundings only if
  you both keep it." (section 4.7).
- When this slot is the tide-offer slot: the **tide row** (section 4.6).
- Primary button: "Next card"; on the last slot "Come up for air" (to Summary).

**e. Drifted note.** Shown only to a partner who had typed or said an answer on a card that was then let go:
a small card "That one drifted by. Plenty more in the sea." and "Next card". The partner who never saw the
card sees nothing at all.

**f. Waiting panels** (`WaitingPanel`; never a dead end). Headlines by reason:
- `needs-pick`: "Sealed and floating. The next cards are chosen once you're both in."
- `ahead`: "Three bubbles ahead. The rest opens up once a few have popped."
- `all-sealed`: "Every bubble sealed. They'll pop as they're answered."
- `offline-deal`: "The next card needs a signal. Your sealed answers are safe."
Actions on every panel: "Ponder a few cards" → `/ponder`, "Write a bottle" → `/bottles`,
"Start another dive" → `/new` (hidden when `canBank` is false), "Back to the Sandbar" → `nav.open('party-sandbar')`.

**g. Summary.** `SummaryCard title="Back at the surface"`; lines: "{n} cards answered together" (omitted when
0), "{h} hearted" (when > 0), "{q} stories saved for later" (when > 0); `rewards` from `finishPlay`;
children: the Keep toggles for any Dive or Warm exchanges of this session; primary "Done" (→ Home), secondary
"Another dive" (→ `/new` with the same length). The summary never states a depth reached, a limit, or a skip
count.

Missing session (`useSession().status === 'missing'`, for example withdrawn): `EmptyState` "This dive has
drifted off." with "Back to Deep Dive".

### 3.4 Ponder `/ponder`

Purpose: a quiet solo browse that never spends the deck.

- One `PromptCard` at a time with `DepthBadge`; "Next" and "Back" buttons and horizontal swipe; a counter is
  deliberately absent.
- `FilterChips` for depth: Splash · Wade · Swim · Dive (multi-select; default Splash, Wade, Swim; the Dive chip
  remembers its state per member in `useMySetting('party-deep-dive.ponder', …)`).
- Actions under the card: heart (toggle), "Save for later" (toggle), and `CardMenu` for "Not for us" and flag.
- Tabs: "Browse" · "Hearted" · "Saved". Hearted shows my hearts with a small "ours" mark on cards the partner
  has also hearted (it never lists the partner's one-sided hearts). Saved lists my saved cards with "Unsave".
- Empty states: Browse with no eligible cards: "Nothing matches those depths right now."; Hearted: "Heart a
  card and it waits here. When you both heart one, it joins Ours."; Saved: "Cards you save for later land here."
- Works offline (bundled content, optimistic marks).

Ponder shows eligible cards only (fences, heat cap, pack toggles, needs), in an order that is a seeded shuffle
per member (`rng(me.id + ':' + shuffleN)`), with the position stored in the same `useMySetting` value so the
browse resumes where it stopped; reaching the end increments `shuffleN`.

### 3.5 Ours `/ours`

A scrolling list of the cards both partners hearted (`deck.hearts.ours`), grouped by depth, each row showing
the card text and, when Soundings has it, "answered {relative date}". Header button "Dive into Ours" →
`/new/ours`. Under 3 eligible cards the button is disabled with "Three shared hearts and this becomes a
deck." Un-hearting here removes only my heart.

### 3.6 Soundings `/soundings`

The shared history of exchanges (section 4.7), newest session first, a date header per session
(`formatDay`). Each row: card text, `DepthBadge`, then both answers in each partner's colour with their name,
or the chip "Said out loud". Kept Dive and Warm exchanges are collapsed behind "Tap to open". Row menu:
"Tell me later" (adds to the story queue), heart, and "Forget this" (`confirmDialog`: "Forget this exchange for
both of you?", then deletes both answer documents). `FilterChips`: All · Hearted · Splash · Wade · Swim · Dive.
Empty: "Nothing down here yet. Typed answers from your dives collect here." The list is virtualised past 60
rows.

### 3.7 Bottles `/bottles`

deck-kit `BottleEditor slot={bottleSlot('party-deep-dive.cards')!}` on top (depth, setting and topics are its
optional tags; untouched it writes a Wade card); below it "Yours, adrift" from
`useCustomCards('party-deep-dive.cards').mine` (edit and remove while undealt; dealt ones are shown as "washed
up {date}"), and the single line "{n} from {partner} out there somewhere." Empty: "Write the question you've
been meaning to ask. It turns up in a dive when it's ready."

---

## 4. Rules and mechanics

### 4.1 Constants

| Constant | Value |
|---|---|
| `LENGTHS` | 3, 5, 8 (and 2 for `connect`) |
| `AHEAD_MAX` | 3 sealed cards that the partner has not yet sealed, per member per session |
| `MAX_BANKED` | 3 (play-kit) |
| `ANSWER_MAX` | 600 characters; counter visible from 500 |
| `SWAPS_PER_SLOT` | 1 |
| `DEALER_WAIT_MS` | 2500 |
| `HERE_BEAT_MS` / `HERE_TTL_MS` | 10 000 / 25 000 |
| `TYPING_THROTTLE_MS` | 2000 |
| `DRAFT_DEBOUNCE_MS` | 2000 |
| `WILD_DUE` | a seeded integer from 6 to 8 prompt cards; at most one interlude per session |
| `KEEP_WINDOW_MS` | 24 hours, counted only once **both** partners have seen the reveal (4.7) |
| `ORPHAN_TTL_DAYS` | 45 |
| `OURS_MIN` | 3 eligible cards to offer an Ours dive |

### 4.2 Depth picks and the limit

- Pick values: `2` Wade, `3` Swim, `4` Dive. Splash and Wade cards never need agreement.
- Each partner writes one **sealed** pick document per session (section 5). The server unlocks both when both
  exist. `cap = min(pickA, pickB)`.
- Whichever client first sees both picks unlocked while `plan.cap === null` writes the cap with
  `db.update(PLANS, sid, p => p.cap == null ? { ...p, cap } : undefined)`. Both clients compute the same value,
  so the race is harmless.
- A pick is final for the session. Upward change is the tide offer (4.6); holding back is Skip (4.5) or
  Surface now (4.8).
- **Never rendered:** either pick, the cap as a statement ("tonight goes to Swim"), or any hint of whose pick
  was lower. The app simply deals. The partner who picked higher can infer the limit from the cards they get;
  that is inherent to "the lower value" and the copy never confirms it.

### 4.3 The arc

A session has `N` slots (0-based). Slot depths come from fixed tables; `S` is the surfacing slot, dealt from
deck-kit `surfacingDeck`.

| Length | cap 2 | cap 3 | cap 4 |
|---|---|---|---|
| 3 | 2, 2, S | 2, 3, S | 2, 3, S |
| 5 | 1, 2, 1, 2, S | 1, 2, 3, 3, S | 1, 2, 3, 4, S |
| 8 | 1, 2, 1, 2, 2, 1, 2, S | 1, 2, 3, 2, 3, 2, 3, S | 1, 2, 3, 4, 2, 3, 4, S |
| 2 (`connect`) | 2, 2 | 2, 3 | 2, 3 |

Properties the tables guarantee (and the unit tests assert): the first card is Splash or Wade; depth never
rises by more than one from the previous card; never two Dive cards in a row; Dive appears only at cap 4; the
last slot of a standard session is surfacing; a three-card session never reaches Dive.

**Cap-independent prefix.** `prefixLen(length)` is the number of leading slots whose value is the same in all
three columns: 1 for length 3, 2 for lengths 5 and 8, 1 for `connect`. These slots can be dealt before the
partner has picked.

**Depth of slot `i` at deal time** (pure, `depthForSlot(plan, i)`):

```ts
if (plan.cap == null && i >= prefixLen(plan.length)) return 'needs-cap';
const t = ARC[plan.length][plan.cap ?? 2][i];
if (t === 'S') return 'S';
const prev = depth of the nearest earlier dealt prompt slot, or 0 when there is none;
let d = prev === 0 ? t : Math.min(t, prev + 1);
if (prev === 4 && d === 4) d = 3;
return d;
```

The clamp matters only after the cap changes mid-session (4.6) or after a fallback deal came out shallower
than planned.

**Dealing is just in time**, one slot at a time, by whichever phone needs the slot:

1. `d = depthForSlot(plan, i)`. `'needs-cap'` means wait (view `needs-pick`).
2. Prompt slot: `deck.deal(1, { depth: [d, d], include: { custom: true, wildcards: false } })` (a bottle has the
   depth its author tagged, Wade by default, so it only lands in a slot of that depth). If it returns
   nothing, retry at `d - 1`, down to 1. If still nothing, the slot is written as drifted (4.5).
   Surfacing slot: `surfacing.deal(1)`; if nothing, the slot is drifted.
   In `ours` mode see 4.10.
3. Decide the interlude for this slot (4.9).
4. Write with compare-and-set:
   `db.update(PLANS, sid, p => p.slots[i] ? undefined : withSlot(p, i, slot))`. If another phone got there
   first, use its slot and discard mine (that card stays marked seen for this cycle; an accepted cost).
5. On a win, `db.inc(STATE, 'wild', 'since', 1)` for a prompt slot.

When both phones are present in the session (a `here` beat within 25 s) and both need the same slot, the
session's creator deals at once and the other phone waits `DEALER_WAIT_MS` for the slot to appear before
dealing itself. Compare-and-set needs the server: when offline and the next slot is not dealt, show the
`offline-deal` panel.

**Creation** (works offline). Setup's "Dive in":

1. `createSession({ moduleId: 'party-deep-dive', mode: 'dive' | 'ours', pace: 'async', reveal: 'per-step',
   config: { length, source }, steps: Array.from({ length }, (_, i) => ({ i })), autoNotify: false })`.
   `autoNotify: false` because this module sends its own notices (section 7). Setup is unreachable while
   `canBank` is false; if `createSession` still rejects with `PartyError('bank-full')`, go Home.
2. Deal the prefix slots sequentially (step 2 above) on this phone.
3. `db.set(PLANS, sid, { v: 1, sessionId, length, source, arc: 'standard', cap: null, slots: {…prefix} })`
   (plain write; only this phone knows the id).
4. `db.set(PICKS, sid + '.' + me.id, { d }, { sealed: sid })` and remember `lastPick`.

**Quiet.** `isQuiet(plan)` is true as soon as any dealt slot has `depth === 4` or `heat >= 2`. It is computed
from shared state only, never from a single partner's pick, so notification wording cannot leak a pick. Every
call to `notifyPartner` and `finishPlay` passes `{ id, moduleId, launch, quiet: isQuiet(plan) }`.

### 4.4 Order of play: `viewOf`

Pure function; inputs are the plan, the play-kit session (`sealed` map), my own entries, my seen set and
whether my pick exists.

```
1. no pick of mine                                   → pick
2. r = lowest slot both have sealed that I have not marked seen
     → reveal(r)            (the screen shows Reveal or Drifted note per 4.5; a drifted slot on which my own
                             entry is null is marked seen silently and the function runs again)
3. j = lowest slot I have not sealed
     none, and every slot seen                       → summary
     none                                            → waiting('all-sealed')
     slot j counts as drifted (4.5)                  → effect: seal(null) on j, then run again
     ahead >= AHEAD_MAX                              → waiting('ahead')
     slot j not dealt: 'needs-cap'                   → waiting('needs-pick')
                       offline                       → waiting('offline-deal')
                       otherwise                     → dealing(j)   (card skeleton; triggers 4.3)
     slot j has an interlude I have not done         → interlude(j)
     otherwise                                       → answer(j)
```

`ahead` = number of slots I have sealed that the partner has not. Reveals always come before new cards, so a
returning partner pops bubbles first. Each phone moves at its own pace; nothing forces the two onto the same
slot. Leaving a Reveal or Drifted note ("Next card") merges `plan.seen[me.id][slot] = true` and calls the
play-kit step's `markWatched()` so the Sandbar's waiting stack stays correct.

### 4.5 Answering, skipping, swapping and drifting

**Seal (typed)** on slot `i` showing card `c`:

1. `db.set(ANSWERS, `${sid}.${i}.${me.id}`, { sessionId, slot: i, cardId: c, depth, heat, kind: 'typed',
   text }, { sealed: `${sid}.${i}.${c}` })`.
2. `useSealedStep(sid, i).seal({ k: 'typed', c })`.
3. Delete my draft.

**Said it out loud**: the same two writes with `kind: 'aloud'` and no `text`. The marker document is what lets
the server unlock a partner's typed answer.

Both writes are optimistic and queued durably, so sealing works offline. Text is trimmed; an all-whitespace
answer cannot be sealed. No edits after a reveal.

**Take it back**: allowed until the partner seals that slot. `await unseal()`; on success delete my answer
document and restore its text to the draft; if `unseal` rejects, the partner got there first, so show the
reveal.

**Skip** on slot `i` (free, unlimited, never counted, never attributed):

- **Swap** when all hold: I have not sealed `i`, the partner has not sealed `i` (per my local view), the slot
  has not been swapped before, and I am online. Deal a replacement at the same depth (same fallback chain) and
  `db.update` the plan: only if `slots[i].cardId` is still the card I skipped, set the new `cardId`, `depth`,
  `heat`, `src`, `authorId` and `swapped: true`. A partner who was looking at the old card sees the new one
  slide in with a toast "That card drifted by. Here's another." and their draft for that slot is cleared.
- **Drift** otherwise: `db.merge(PLANS, sid, { slots: { [i]: { drifted: true } } })` and `seal(null)`.
- Either way call the deck-kit skip hook for the old card so it returns once at the back of the cycle.

**A slot counts as drifted** when any of these is true: `slots[i].drifted`; `plan.surfaceNow` and the slot is a
prompt slot that is not already revealed; both entries exist and either `answer` is `null`; both entries exist
and their `c` values differ from each other or from `slots[i].cardId` (the swap race). A client that notices the
last case, or that its own sealed `c` no longer matches the slot's card, merges `drifted: true`.

On a drifted slot: nothing is revealed; a client that has not sealed it seals `null` without showing the card;
answer documents written for it never pair (a skip writes no answer document, and the seal key includes the
card id), so the other partner's words stay locked to them forever; the author's phone deletes its own orphan
the next time it opens the session. A drifted slot does not appear in the summary or in Soundings.

**Auto-drift.** When a phone is about to show a dealt, unrevealed card and `deck.resolve` answers
`source: 'resting'` (retired by either partner, fenced since, a removed bottle, or a Warm switch turned off), it
merges `drifted: true`. The kit deliberately does not say which of these it was, so neither does the copy: the
next card simply slides in. If a card turns `resting` after its reveal, the Reveal is left out on that phone and the
slot is marked seen, `markWatched()` included.

**"Not for us" from the card menu during a session** = `deck.retire(cardId)` followed by Skip.

### 4.6 The tide offer ("go deeper")

At most **one offer per session**.

- `tideOfferSlot(length, cap)`: the first slot whose table value equals `cap`, provided `cap < 4` and a later
  prompt slot exists; otherwise none. Values: length 3 → slot 0 at cap 2, none at cap 3; length 5 → slot 1 at
  cap 2, slot 2 at cap 3; length 8 → slot 1 at cap 2, slot 2 at cap 3; `connect` → none.
- The tide row appears on that slot's Reveal (or Drifted note), on each phone whenever that partner gets there,
  while `plan.tide` is unset **and** at least one later prompt slot is still undealt. Otherwise it is not shown.
- The row: "The water's fine here." with two buttons, "Go deeper" (sub-label "Next stop: Swim" or "Next stop:
  Dive") and "Stay here".
- **Go deeper** writes `db.set(TIDES, sid + '.' + me.id, { v: 'deeper' }, { sealed: sid })`. The row becomes
  "Noted. If you're both in, the next cards go deeper."
- **Stay here** writes `db.merge(PLANS, sid, { tide: 'stay' })`. Tapping "Next card" on a screen where the tide
  row is showing, without having tapped "Go deeper", writes the same thing (moving on is staying). A partner
  who was never shown the row (for example one who answered ahead past the offer slot) writes nothing.
- When both `deeper` documents are unlocked and `plan.tide` is unset, either phone runs
  `db.update(PLANS, sid, p => p.tide ? undefined : { ...p, tide: 'deeper', cap: p.cap + 1 })`.
- Result line, identical on both phones, shown once where the row was: `deeper` → "Going a little deeper.";
  `stay` → "Staying in the Wade tonight." (cap 2) or "Staying at a Swim tonight." (cap 3).
- Any slot dealt while the offer is unresolved is dealt at the current cap (a partner who tapped "Go deeper"
  and moves on, or a partner answering ahead); the offer stays open and can still lift later undealt slots.
- The tide never waits for anyone and never names anyone. A rise takes effect only on slots dealt afterwards,
  through `depthForSlot`.

### 4.7 What is kept: Soundings

An **exchange** is a slot for which both answer documents exist, are unlocked and carry the same `cardId`.

- `needsKeep(card) = card.depth === 4 || card.heat >= 2`.
- Exchanges that do not need keeping are in Soundings as soon as they are revealed. Out-loud exchanges are
  listed as the card with a "Said out loud" chip.
- Exchanges that need keeping appear in Soundings only when **both** answer documents have `keep: true`. The
  toggle merges `keep` on my own document only. The app never says who has or has not tapped it.
- **Purge** (`sweep()`, run on feature mount and when a Summary closes; all deletes are idempotent):
  1. For an exchange that needs keeping and lacks both keeps: delete both documents once both partners have
     closed the Summary (`plan.closed`), **or** once both have `plan.seen` for that slot and `KEEP_WINDOW_MS` has
     passed since the later document's `createdAt`. While either partner has not seen the reveal it is never
     deleted, however long they are away: the person who answered yesterday must still get to read the reply
     tomorrow. The one backstop is `ORPHAN_TTL_DAYS` after the later document (play-kit's session is gone by
     then), or a missing plan.
  2. My own unpaired answer documents: delete when their slot is drifted, the session is missing or archived,
     or they are older than `ORPHAN_TTL_DAYS`.
  3. My drafts for sessions that are missing or finished, and plans, picks and tide votes whose session is missing
     and which are older than `ORPHAN_TTL_DAYS`.
  "Missing" is only decided after `db.load` of the sessions collection has succeeded while online; an empty cache
  is not a missing session.
- "Forget this" in Soundings deletes both documents of any exchange at once.

### 4.8 Surface now, finishing, withdrawing

- **Surface now** (either partner, any time, unattributed): `db.merge(PLANS, sid, { surfaceNow: true })`. Every
  prompt slot not already revealed counts as drifted; play moves straight to the surfacing slot. The other
  phone shows the line "Coming up for air." before the closing card.
- **Finish.** When every slot is sealed by me and seen by me, the Summary mounts and calls, once per member:

  ```ts
  finishPlay({ id: sid, moduleId, launch, quiet: isQuiet(plan) }, {
    tier: exchanges === 0 ? 'none' : mode === 'connect' ? 'quick' : 'standard',
    outcome: { kind: 'shared' },
    participants: [a.id, b.id],
    stats: { sessions: 1, cards: exchanges },
    summary: { cards: exchanges, hearts, stories },
    summaryLine: exchanges === 1 ? 'One card, talked through.' : `${exchanges} cards, talked through.`,
  })
  ```

  `exchanges` counts revealed slots where both answered (typed or out loud), including surfacing. Depth is
  not an input. `finishPlay` is idempotent per member. Closing the Summary merges `plan.closed[me.id] = true`
  and calls `sweep()`.
- **Call it off** (creator, while the partner has sealed nothing): `withdraw()`, then delete the plan, my pick
  and my answer documents for the session in one `db.batch`.
- Sessions untouched for 30 days are archived by play-kit silently; `sweep()` cleans up after them.

### 4.9 Wildcard interludes

An interlude is a wildcard action card shown *before* a slot's card. It is not a step: nothing is sealed or
revealed, and it does not count toward the session length.

- Raft counter document `STATE/wild`: `{ since, due }` (`since` counts prompt slots dealt in Deep Dive since
  the last interlude; missing document means `{ since: 0, due: 7 }`).
- When dealing prompt slot `i`, attach an interlude if all hold: `since >= due`; `i > 0`; the slot is not the
  surfacing slot; this slot's depth and the previous prompt slot's depth are both ≤ 3; the session has no
  interlude yet; the mode is not `connect`; and `useDeck(wildcardDeck).deal(1)` returns a card (deck-kit applies
  Tonight and needs; if it returns nothing, no interlude and the counter is left alone).
- On attaching: the slot gets `inter: { cardId }`, and `db.set(STATE, 'wild', { since: 0,
  due: rng(sid + ':' + i).int(6, 8) })`.
- "Done" and "Skip" behave the same. When the session's setting is *together*, one tap marks it done for both
  (`inter.done = { [a]: true, [b]: true }`); when *apart*, each partner dismisses their own.

### 4.10 Ours dives

Slots are dealt just in time as in 4.3, with a different source for prompt slots:

1. Pool = `await deck.resolve([...deck.hearts.ours])` without the `resting` ones (that applies both partners'
   fences, the heat cap and "Not for us" without showing whose they are), minus cards already in this plan and
   cards whose `setting` does not fit Tonight.
2. Prefer depth exactly `d`; else the deepest available below `d`; order within a depth by least recently
   answered (latest `createdAt` among Soundings exchanges for that card; never answered first), ties broken by
   `rng(sid).shuffle`.
3. If the pool has nothing at or below `d`, fall back to the normal deck deal at `d` (`src: 'pack'`).

Ours cards are not marked seen and may repeat across sessions; that is the point of the pile. The surfacing
slot still comes from `surfacingDeck`.

### 4.11 Launch from Moonpath (`connect`)

When `usePartyEntry()?.launch` is set (`launch` below):

1. `rounds` maps to a length: ≤ 2 → `connect` (2), 3–4 → 3, 5–6 → 5, else 8.
   `mode` is `launch.mode ?? 'connect'`.
2. Both phones call `ensureHandoffSession(launch, async () => ({ moduleId, mode, pace: 'live', reveal:
   'per-step', config, steps, autoNotify: false }))`; the kit creates it once and both join it. `sid` is its id.
3. `db.set(PLANS, sid, { …, arc: 'connect' | 'standard', cap: null, slots: {} }, { ifRev: 0 })`; ignore
   `ConflictError`. No prefix is dealt at creation (both phones are creating at once); slots are dealt by the
   normal rule (creator first).
4. `nav.go('/s/' + sid, { replace: true })`. The pick view is the compact one; in `connect` only Wade and Swim
   are offered.
5. `connect` has no surfacing slot, no tide offer, no interlude and no Summary screen. After the last reveal the
   primary button reads "Back to your evening": call `finishPlay` (tier `quick`) and navigate to the returned
   `returnTo`.

### 4.12 Edge cases

| Case | Behaviour |
|---|---|
| Both phones offline at different times | Seals queue and deliver; reveals appear on reconnect; no data loss. |
| Deck cannot fill a depth | Fallback chain down to Splash; then the slot drifts. |
| Cycle completes mid-session | Dealing continues into the second tide; the ceremony shows on Home or Summary afterwards. |
| A fence is added mid-session | A dealt card it covers turns `resting` and drifts (4.5); every later deal respects it. |
| Warm switched off mid-session | Undealt slots stop drawing Warm cards at once; dealt, unanswered Warm cards auto-drift. |
| Session where every card drifted | Summary shows no counts; reward tier `none`. |
| Two sessions dealing at once | Independent plans; the wildcard counter may place one extra interlude; harmless. |
| Partner joins on a second device | All state is in documents; drafts are private documents and follow the member. |
| A bottle is dealt | It carries the depth, setting and topics its author chose in `BottleEditor` (Wade, anywhere, none by default); fences apply to the topics. The author answers it too. |
| Long ids | Document ids and seal keys stay under 80 characters; this assumes play-kit session ids ≤ 40 characters. |

---

## 5. Data model

Collections (all owned and written only by this module; play-kit and deck-kit collections are touched only
through their APIs).

```ts
const PLANS   = 'party-deep-dive.plans';     // shared · id = sessionId
const PICKS   = 'party-deep-dive.picks';     // sealed · id = `${sid}.${memberId}` · seal key = sid
const TIDES   = 'party-deep-dive.tides';     // sealed · id = `${sid}.${memberId}` · seal key = sid
const ANSWERS = 'party-deep-dive.answers';   // sealed · id = `${sid}.${slot}.${memberId}` · seal key = `${sid}.${slot}.${cardId}`
const DRAFTS  = 'party-deep-dive.drafts';    // private · id = `${sid}.${slot}.${memberId}`
const STATE   = 'party-deep-dive.state';     // shared · id = 'wild'

interface Plan {
  v: 1;
  sessionId: string;
  length: 2 | 3 | 5 | 8;
  source: 'deck' | 'ours';
  arc: 'standard' | 'connect';
  cap: 2 | 3 | 4 | null;                   // null until both picks are unlocked
  tide?: 'deeper' | 'stay';                // outcome of the single offer
  surfaceNow?: true;
  slots: Record<string, Slot>;             // key = String(index); absent = not dealt yet
  seen?: Record<MemberId, Record<string, true>>;   // reveals (or drift notes) each member has moved past
  closed?: Record<MemberId, true>;         // Summary dismissed
}
interface Slot {
  kind: 'prompt' | 'surfacing';
  cardId: string;
  depth: 1 | 2 | 3 | 4;
  heat: 0 | 1 | 2 | 3;
  src: 'pack' | 'custom' | 'ours';
  authorId?: MemberId;                     // bottles; rendered only after the reveal
  swapped?: true;
  drifted?: true;
  inter?: { cardId: string; done?: Record<MemberId, true> };
}
interface Pick   { d: 2 | 3 | 4 }
interface Tide   { v: 'deeper' }
interface Answer {
  sessionId: string; slot: number; cardId: string;
  depth: 1 | 2 | 3 | 4; heat: 0 | 1 | 2 | 3;
  kind: 'typed' | 'aloud';
  text?: string;                           // typed only, ≤ 600 chars
  keep?: true;                             // only meaningful when needsKeep
}
interface Draft  { text: string }
interface WildState { since: number; due: number }

// play-kit generics used by this module
type Cfg   = { length: 2 | 3 | 5 | 8; source: 'deck' | 'ours' };
type Step  = { i: number };                              // a stub: the cards live in the plan
type Entry = { k: 'typed' | 'aloud'; c: string } | null; // Sealed<Entry>['answer']; null = skip or drift
type Sum   = { cards: number; hearts: number; stories: number };
```

`plan.slots` is a keyed object, not an array, so one slot can be patched without replacing the others.

| Write | How |
|---|---|
| Create plan (standard) | plain `db.set` by the creator |
| Create plan (launch) | `db.set(…, { ifRev: 0 })`, `ConflictError` ignored |
| Deal a slot, swap a slot, set `cap`, set `tide: 'deeper'` (with `cap + 1`) | `db.update` (compare-and-set, needs the server) |
| `drifted`, `tide: 'stay'`, `surfaceNow`, `seen`, `closed`, `inter.done` | plain `db.merge` (monotonic flags; idempotent; offline-safe) |
| Pick, tide vote, answer | plain `db.set` with `sealed` |
| `keep` | `db.merge` on my own answer document |
| Draft | `db.set(…, { private: true })`, debounced 2 s; deleted on seal or skip |
| Wildcard counter | `db.inc` per prompt slot dealt; `db.set` when an interlude is placed |
| Forget an exchange, purge, call it off | `db.batch` of deletes |

**Privacy by construction.** Picks and tide votes are sealed pairs: one alone is a locked document the partner
cannot read. An answer unlocks only when the partner has answered the same card in the same slot; a skip writes
nothing, so a skipped card's answer is never readable by the other phone. After a pair unlocks, both phones do
hold both picks; the promise the copy makes is that no screen renders them, which is the same standard the
overview sets for the heat switches.

**Ephemeral channel** `party-deep-dive.live` (best effort, nothing stored):

```ts
type LiveMsg =
  | { sid: string; t: 'here'; slot: number }      // on mount and every 10 s while the session is visible
  | { sid: string; t: 'typing'; slot: number }    // throttled to one per 2 s
  | { sid: string; t: 'talking'; on: boolean };   // "we're talking" dims both phones; either can resume
```

Presence: nothing beyond the platform's own "where in the app". No card, slot text or depth is ever put in
presence or in a channel message.

**Per-member settings** (`useMySetting`): `party-deep-dive.lastPick` (`2 | 3 | 4 | null`),
`party-deep-dive.ponder` (`{ shuffleN: number; index: number; depths: number[] }`),
`party-deep-dive.prefs` (`{ dimOnTalk: boolean }`, default `true`).

**Size.** Two small answer documents per exchange: a couple diving twice a week adds roughly 1,000 documents a
year. One plan document per session, under 2 KB.

---

## 6. Content needed

All content is freshly written for Otter Half and bundled. Files export typed arrays; every file has a test
that runs `lintDeck`.

### 6.1 Deck definition

```ts
type DiveCard = { text: string; lens: Lens };
type Lens = 'past' | 'present' | 'future' | 'hypothetical' | 'you' | 'me' | 'us';

export const deepDeck = defineDeck<DiveCard>({
  id: 'party-deep-dive.cards',
  title: 'Deep Dive',
  packs: [
    { id: 'core', title: 'The Deck', blurb: 'Four depths, 360 cards.', kind: 'core', maxHeat: 1, count: 360,
      load: () => import('./content/core').then(m => m.CORE) },   // core.ts re-exports splash, wade, swim, dive
    { id: 'warm', title: 'Warm Water', blurb: 'Closeness and wanting, in plain words.', kind: 'warm',
      maxHeat: 2, count: 40, load: () => import('./content/warm.warm').then(m => m.WARM) },
  ],
  custom: { maxLen: 140, rate: 8,
    fromCustom: c => ({ id: c.id, text: c.text, lens: 'us', heat: 0, depth: c.tags?.depth ?? 2 }) },
    // the kit sets a bottle's id, depth, setting, topics, heat 0 and category 'bottle' itself
  spacing: { noRepeatCategory: true, noConsecutiveDive: true },   // no wildcardEvery: interludes are ours (4.9)
});
// The bottle slot ships in deck-kit: bottleSlot('party-deep-dive.cards'). This module defines none.
```

The Warm pack is a separate lazily imported file and is loaded only when the heat cap is 2 or more (both
partners' Warm switches on); deck-kit enforces this from `maxHeat`. With Warm active its cards mix into the
pool by depth (about one card in ten); there is no Warm-only session in v1 and heat never rises on its own.

Ids: `dd-1001…dd-1090` Splash, `dd-2001…` Wade, `dd-3001…` Swim, `dd-4001…` Dive, `dd-9001…dd-9040` Warm.
Never renumbered or reused; a wording fix bumps `rev`.

### 6.2 The 360 core cards

Ninety per depth, written across a **topic by lens** matrix so no stem or theme dominates.

Lenses (the card speaks in the partner's voice, so "me" is the person asking and "you" the person answering):
`past` a memory · `present` how things are now · `future` what is ahead · `hypothetical` what if ·
`you` your own tastes and inner life · `me` how you see your partner · `us` the two of you.
Each lens has between 40 and 65 cards across the deck; `hypothetical` sits mostly in Splash and Wade, `me` and
`us` mostly in Swim and Dive.

Categories (the card's `category`) and the quota per depth:

| category | Splash | Wade | Swim | Dive |
|---|---|---|---|---|
| `food` | 12 | 8 | 3 | 0 |
| `home` | 10 | 8 | 6 | 4 |
| `away` (places and travel) | 10 | 9 | 5 | 2 |
| `growing-up` | 6 | 10 | 10 | 9 |
| `work-and-craft` | 6 | 7 | 8 | 7 |
| `people` | 6 | 8 | 9 | 9 |
| `rest-and-body` | 8 | 7 | 7 | 7 |
| `making` (creativity and play) | 10 | 8 | 5 | 2 |
| `money-and-stuff` | 6 | 6 | 6 | 6 |
| `someday` | 6 | 8 | 10 | 12 |
| `us` | 6 | 7 | 11 | 18 |
| `inner-weather` (feelings and self) | 4 | 4 | 10 | 14 |
| **total** | **90** | **90** | **90** | **90** |

Tagging rules:

- `depth` as filed; `heat` 0, or 1 for at most 15% of core cards (romance, compliments, mild flirting).
- `minutes`: Splash 1 · Wade 3 · Swim 3 or 10 · Dive 10. `mood`: one or two.
- `topics`: every card touching a fence topic is tagged (`family`, `loss`, `money`, `body`, `kids`, `faith`,
  `exes`, `health`, `alcohol`, `work`, `conflict`, `intimacy`). All `money-and-stuff` cards carry `money`; all
  `work-and-craft` cards that assume a job carry `work`. No fence topic tags more than 12 cards in one depth,
  and with any three topics fenced at least 60 cards remain per depth (asserted in the content test).
- `needs`: `shared-history` for cards that assume a past together; `cohabiting` where relevant.
- `setting`: `together` only for cards that need the partner physically there.
- `followUps`: optional, at most one per card, ≤ 60 characters, a question or a small invitation, never advice.

Writing standards (overview 6.1 applies in full): one idea, at most 120 characters, open-ended, answerable by
any adult couple, gender-neutral, specific over general, "what / when / how" over "why", wishes and
appreciations rather than faults, no ranking or comparing the partner, no exes outside the `exes` tag. Dive
cards ask about needs, fears and the relationship in a way that can be answered in one sentence or in ten.
No opening three-word stem above 4% of the deck.

Original examples (tone-setters; the builder writes the full set):

| Depth | Card | category · lens · tags |
|---|---|---|
| Splash | Which kitchen smell would you bottle and wear? | food · hypothetical |
| Splash | If this week were a weather report, what's the forecast? | us · present |
| Splash | What tiny luxury would you keep even if it made no sense? | money-and-stuff · you · `money` |
| Wade | What's a place you went once and still think about more than it deserves? | away · past |
| Wade | Who taught you something small that you use every day? | people · past |
| Wade | What did you believe at ten that you half-miss believing? | growing-up · past |
| Swim | When did you last feel properly rested, and what made it possible? | rest-and-body · past |
| Swim | Which of your worries would you most like a day off from? | inner-weather · you · `health` |
| Swim | What's a way you've changed since we met that you like? | us · you · needs `shared-history` |
| Dive | When you go quiet, what are you usually hoping I'll do? | us · me · `conflict` |
| Dive | What are you carrying right now that I could hold one corner of? | inner-weather · present |
| Dive | What did you need more of when you were small, and how does it show up now? | growing-up · past · `family` |
| Dive | What would you like us to be braver about? | us · future |

### 6.3 Follow-up nudges

`content/followups.ts`: two pools of 8 lines, `light` (depth 1–2) and `deep` (depth 3–4). A card's own
`followUps[0]` wins; otherwise pick with `rng(sid + ':' + slot).pick(pool)` so both phones show the same line.
Each is at most 60 characters and is an invitation, never an instruction about the relationship.

Examples: light: "Ask them: what's the story there?" · "Ask them for the long version." · "Tell them which bit
surprised you." Deep: "Ask them: what was that like?" · "Tell them one thing you heard." · "A thank-you for
telling me can be the whole reply."

### 6.4 Dive content notes

`content/notes.ts`: three one-line notes, chosen by `rng(cardId).pick`, shown in `PromptCard note` on every
depth-4 card:

- "This one goes deep. Skip it or save it for later, any time."
- "Deep water. Take your time, or let it drift by."
- "A big one. Say as much or as little as you like."

### 6.5 Warm pack (40 cards, heat 2)

Conversation prompts about attraction, closeness and wanting, in plain, non-graphic words. Depth spread: 8
Splash, 12 Wade, 12 Swim, 8 Dive. Every card is tagged `topics: ['intimacy']`; cards that mention the body also
carry `body`. Same standards as the core deck: wishes and appreciations, nothing that rates or compares.

Examples: "What's a small moment between us that stayed with you longer than I'd guess?" (Wade) ·
"When do you feel most wanted by me?" (Swim) · "What helps you switch from a busy day into being close?"
(Wade) · "What kind of closeness have you been missing lately?" (Dive).

### 6.6 Shared packs and catalog entry (owned elsewhere, stated here so the kit builders include them)

- Surfacing and wildcard cards come from deck-kit (`surfacingDeck`, 60; `wildcardDeck`, 120). This module
  writes none.
- deck-kit's `BOTTLE_SLOTS` already has the row for `party-deep-dive.cards` (text only, no extra fields).
- play-kit's `PARTY_CATALOG` ships this entry (the shipped row wins): `{ id: 'party-deep-dive', title: 'Deep Dive', pitch: 'A conversation deck
  with a built-in arc: warm up, go deeper only together, always surface light.', glyph: '🤿', family: 'talk',
  minutes: [10, 35], paces: ['async', 'live'], best: 'both', quick: { label: 'Three cards', mode: 'dive',
  rounds: 3 }, embed: { modes: ['connect'], defaultRounds: 2 }, solo: true, priority: 1 }`.
- Feature manifest: `defineFeature({ id: 'party-deep-dive', title: 'Deep Dive', tagline: 'Go deeper only
  together. Always come up light.', icon: '🤿', load: () => import('./App'), keywords: ['questions',
  'conversation', 'talk', 'cards', 'deck'] })`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** (only through `finishPlay`; this module never calls the rewards service):

| Moment | Tier |
|---|---|
| A `dive` or `ours` session finished with at least one exchange | `standard`, once per member per session |
| A `connect` stage finished with at least one exchange | `quick` |
| A session with no exchange | `none` |
| Deck cycle completed | 10 Bond XP once per cycle, paid by the deck kit itself; this module only shows the ceremony and never calls `rewardDeckComplete` |

Flat regardless of depth, length, heat, words typed, talk time, skips, hearts or "keep this". The Pair Pearl
(first party session of the local day that both took part in) is play-kit's and applies as for any game.
Ponder, bottles and hearts earn nothing.

**Notifications** (only through `notifyPartner`, which enforces the domain budget, batching and the generic
text for quiet sessions). At most one call per session visit, made when the session screen is hidden or
unmounted, and only if I sealed at least one card during the visit and no `here` beat from the partner was
heard in the last 25 s:

| Condition | Kind | Text (non-quiet) |
|---|---|---|
| One of my seals completed a pair | `reveal` | "Answers have surfaced in Deep Dive." |
| Otherwise | `waiting` | "A bubble is waiting for you in Deep Dive." |

Quiet sessions get the play-kit generic line ("Something is waiting on the Sandbar."). No reminders, no
re-nudges, nothing about a partner's pace. Launched stages send none. `notifyPartner` takes no key: play-kit itself
allows one notice per game and day, drops the rest, and stays silent while the partner is in the game.

**Activity feed.** This module passes no `feed`. Two lines can still appear, both written by the kits and
neither with card or answer text: "tried Deep Dive for the first time" (once ever, from `finishPlay`, and not for
a quiet session) and "finished the Deep Dive deck" (once per tide, from the deck kit).

**Stats** (per member, increments): `sessions` and `cards` in `usePartyStats('party-deep-dive')`. Domain totals
(`party.sessions`, `party.decksCompleted`) are play-kit's and deck-kit's. Never tracked: depth picked or
reached, skips, swaps, tide choices, keep choices, characters typed, time spent.

**Story queue.** "Tell me later" calls `useStoryQueue().add(text, { moduleId, owedBy })` where `owedBy` is the
partner and `text` is the card text for depth ≤ 3 and heat ≤ 1, otherwise the neutral "A Deep Dive card to come
back to".

**Stamps.** `giveStamp(partner.id, stamp, { moduleId, label: card.text, roundKey: `${sid}.${slot}` })` (the kit
keeps one per `roundKey` and giver and clips the label to 60 characters), Splash and Wade typed answers only.

---

## 8. Juice and delight

- **Sinking light.** The card area's tint follows the card's depth using semantic tokens only: Splash
  `bg-surface`, Wade `bg-primary-soft`, Swim `bg-play-soft`, Dive `bg-primary text-primary-ink`. Moving between
  cards cross-fades the tint over 600 ms, with a slow drift of four or five small bubbles rising behind the
  card (CSS only; none under reduced motion).
- **Sealing.** `partySfx.seal()`, `haptics.light()`, the answer shrinks into a bubble that floats up to the
  shell's bubble slot beside my otter.
- **Reveal.** Both bubbles drift to the centre and pop together: `partySfx.pop()`, `haptics.medium()` on
  Splash and Wade. On Swim, Dive and Warm cards the pop is the soft variant (pitch −3 semitones, 60% volume,
  `haptics.light()`), with no burst and no bounce.
- **Otters.** `PartnerOtter` mood: `curious` while the partner is typing; `delighted` on Splash and Wade
  reveals; `idle` (calm, slow blink) on Swim and Dive. Otters never react to an answer's content.
- **Tide.** "Going a little deeper." comes with the tint sliding down one step and a low `sfx.tone`. "Staying
  in the Wade tonight." is plain text with no sound.
- **Surfacing.** The closing card rises from the bottom while the tint returns to `bg-surface`, with
  `sfx.play('splash')` and a few light rays across the top. Summary: `celebrate('shells')` scaled small when
  rewards were granted; never confetti.
- **We're talking.** `TalkingOverlay` dims to about 15% brightness with the two otters floating hand in hand;
  no timer, no text other than "Tap when you're back". It mirrors on the partner's phone when they are present.
- **Bottles.** A custom card arrives with a cork-pop (`sfx.play('pop', { pitch: 0.8 })`) and a small bottle
  glyph in the eyebrow; the signature "from Sam" writes itself in after the reveal.
- **Barnacle** appears only on Home, Ponder and the deck ceremony (`barnacle.line('welcome' | 'skip' |
  'deck-done', seed)`). Barnacle is never present during Swim or Dive cards and never comments on answers.

---

## 9. Accessibility and settings

- "Said it out loud" is available on every card in every mode: typing is never required.
- No timers anywhere. A wildcard's `CountdownRing` is `calm`, optional, and never advances the screen.
- Reveals pass `reducedMotion` from `useReducedMotion()`: bubbles are replaced by a cross-fade; the sinking
  tint changes without animation; the drifting bubbles are removed.
- Screen readers: card announced as "{depth name} card. {text}" plus the content note on Dive cards; the reveal
  announces both answers in text; the sealed state is announced ("Sealed. It pops when you've both answered.");
  `TalkingOverlay` is a focus trap with one labelled button.
- Depth is never signalled by colour alone: `DepthBadge` carries the name and a wave count.
- Touch targets ≥ 44 px; the answer pad stays above the keyboard; card text scales to 200% without clipping
  (the card scrolls inside itself past six lines).
- Kept Dive and Warm exchanges in Soundings are collapsed by default so a glance at the screen shows nothing
  sensitive.
- Settings reachable from the Home comfort sheet: deck-kit `ComfortPanel` (my fences, my Warm and Hot switches)
  and one local preference, "Dim the screen for 'we're talking'" (default on; off shows the overlay without
  dimming). Sound, haptics and reduced motion come from platform preferences.
- Copy follows the overview's tone table. Banned words in this module's strings: compatibility, score, fail,
  lose, wrong, streak, refused, overdue, still waiting on, should, must.

---

## 10. Acceptance checklist

1. Home shows the waiting stack in the order reveal, for-me, mine; "Start a dive" is disabled only when three
   of my sessions are already floating; unpaired members can open Ponder and Bottles.
2. Setup requires a depth choice, offers lengths 3, 5 and 8, shows the Ours option only with three or more
   eligible shared hearts, and creates a session while offline.
3. `ARC` unit tests prove for every length and cap: first card Splash or Wade, no rise greater than one, no two
   Dive cards in a row, Dive only at cap 4, last slot surfacing, three-card sessions peak at Swim.
4. With picks Dive and Wade, no Swim or Dive card is ever dealt in that session, and no screen on either phone
   shows a pick, the limit, or who set it.
5. Before the partner has picked, the creator can answer exactly the prefix cards (1 for length 3, 2 for 5 and
   8) and then sees the `needs-pick` panel with working Ponder, bottle and new-dive actions.
6. A partner can never have more than three sealed cards the other has not sealed; the `ahead` panel appears at
   the limit.
7. Typed answers seal offline and are unreadable on the partner's phone until the partner answers the same
   card; the reveal then shows both within about a second, including when the first partner is offline.
8. "Said it out loud" by both skips the reveal stage and goes straight to the follow-up; a typed answer paired
   with an out-loud answer is revealed.
9. Skip swaps the card once when nobody has sealed the slot, and otherwise drifts it; a drifted card shows
   nothing to a partner who never saw it, a short note to a partner who had answered it, and never appears in
   the Summary or Soundings. The answerer's text never unlocks.
10. The tide row appears at most once per session on the correct slot; two "Go deeper" taps raise the depth of
    later undealt cards by exactly one; one "Stay here" (or moving on without choosing) shows "Staying in the
    Wade tonight." identically on both phones.
11. Dive cards show a one-line content note; Dive and Warm exchanges show "Keep this" and are in Soundings only
    after both keep them; un-kept ones are deleted once both Summaries are closed, or 24 hours after the answers
    once both have seen the reveal. A partner who returns three days later still sees the reveal first.
12. No `StampTray` on Swim, Dive or Warm cards; no feed post from any session beyond the kit's one first-play
    line; sessions with a Dive or Warm
    card dealt use the generic notification text.
13. Every standard session that reaches its last slot ends on a card from the surfacing pack; "Surface now"
    jumps straight to it.
14. Ponder never marks cards seen, respects fences and the heat cap, and hearts given by both partners appear
    in Ours; an Ours dive deals shared hearts first and tops up from the deck.
15. The Warm pack file is not requested from the network or bundle chunk until both Warm switches are on;
    switching one off stops Warm cards at once and auto-drifts any that were dealt but unanswered.
16. `finishPlay` grants the `standard` tier once per member per session regardless of depth, and `none` when no
    card was answered by both.
17. A Moonpath launch creates or joins the same two-card session on both phones, skips Home, offers only Wade
    and Swim, and returns to `returnTo` after the second card.
18. Reduced motion, screen-reader reveal text, 200% text and both themes work; no horizontal scroll at 360 px;
    no console errors; nothing is written outside `party-deep-dive.*` except through kit APIs.
19. `node scripts/check.mjs party-deep-dive` is clean, including content lint and quota tests.
20. **Two-phone scenario** (`e2e.play.mjs`): B fences `money` in the comfort sheet. B goes offline. A starts a
    five-card dive (picks Swim), types and seals cards 1 and 2, sees the `needs-pick` panel, then starts a
    second three-card dive and seals its first card. B comes back online: Home shows both dives waiting; B
    opens the first, picks Wade, answers card 1 and sees the reveal with A's answer at once, answers card 2,
    reveal again (the tide row shows; B taps "Next card", and both phones later read "Staying in the Wade
    tonight."), then continues to cards 3, 4 and the surfacing card (three ahead) and reaches the `all-sealed`
    panel. A returns: sees the reveals of cards 1 and 2 first, then answers cards 3 to 5, each revealing at
    once, and sees the Summary; B then opens the same three reveals and the Summary. Both wallets show the
    reward once each. No card on either phone carried the `money` topic
    and no card deeper than Wade was dealt. Screenshots: Setup, Card, sealed state, Reveal, tide row, Summary,
    Ponder, Soundings.

---

## 11. Build notes

**Size.** M, about 1,400 lines of code excluding content data. Content: about 400 cards, roughly 45 KB,
lazily imported.

**Suggested files** (`src/features/party-deep-dive/`):

| File | Contents | ~Lines |
|---|---|---|
| `feature.ts` | manifest | 12 |
| `App.tsx` | routes, launch handling, `PartyProviders` | 70 |
| `deck.ts` | `deepDeck`, card types | 35 |
| `logic/arc.ts` | `ARC`, `prefixLen`, `depthForSlot`, `tideOfferSlot`, launch length mapping | 90 |
| `logic/plan.ts` | types, `withSlot`, `isDrifted`, `isQuiet`, `needsKeep`, `wildcardDue`, `pickOurs` | 130 |
| `logic/view.ts` | `viewOf`, `aheadCount` | 90 |
| `logic/history.ts` | `exchangesOf`, `purgeTargets` | 80 |
| `data.ts` | collection names, id helpers, hooks (`usePlan`, `usePicks`, `useTide`, `useAnswers`, `useLive`), actions (`startDive`, `pick`, `dealSlot`, `answer`, `skip`, `takeBack`, `voteDeeper`, `stay`, `surfaceNow`, `finish`, `sweep`) | 300 |
| `screens/Home.tsx`, `Setup.tsx` | | 170 |
| `screens/Session.tsx` + `parts/` (`PickView`, `AnswerPad`, `RevealView`, `TideRow`, `Interlude`, `Summary`) | | 380 |
| `screens/Ponder.tsx`, `Ours.tsx`, `Soundings.tsx`, `Bottles.tsx`, `Packs.tsx` | | 260 |
| `content/splash.ts`, `wade.ts`, `swim.ts`, `dive.ts`, `core.ts`, `warm.warm.ts`, `followups.ts`, `notes.ts` | data | n/a |
| `logic/*.test.ts`, `content/content.test.ts`, `e2e.play.mjs`, `README.md` | | n/a |

**Pure logic that needs unit tests.**

- `ARC` invariants (acceptance 3) and `prefixLen` for every length.
- `depthForSlot`: `'needs-cap'` boundaries; the clamp after a tide rise (5 at cap 2→3 gives 3, 3; 8 at cap 3→4
  gives 4, 2, 3, 4; a late rise on 8 from cap 2 with slots 2 and 3 already dealt gives 3, 2, 3); the Dive-after-
  Dive guard; a shallower fallback deal.
- `tideOfferSlot` for every length and cap.
- `viewOf`: each branch, including reveal-before-new-card, the ahead limit, silent passing of drifted slots,
  `surfaceNow`, summary only when everything is seen.
- `isDrifted`: explicit flag, skip entry, `surfaceNow`, the mismatched-card race.
- `isQuiet`, `needsKeep`, `exchangesOf` (unpaired and mismatched documents excluded; keep rule),
  `purgeTargets` (both closed; both seen plus 24 hours; **one partner has not seen it after 3 days: kept**; the
  45-day backstop; orphans; never a kept exchange).
- `wildcardDue` (all seven conditions) and `pickOurs` (depth preference, least-recently-answered ordering,
  fallback signal).
- Content: `lintDeck` on each file; per-depth category quotas; lens bounds; heat-1 share ≤ 15%; fence coverage
  (any three topics fenced leaves ≥ 60 per depth); Warm file contains only heat 2 with `intimacy` tagged; id
  ranges and uniqueness.

**Kit touchpoints** (1 to 6 checked against the shipped kits; 7 is still yours to test):

1. *Exact-depth deal*: `deck.deal(1, { depth: [d, d] })` works as used here.
2. *Non-consuming read* for Ponder and Ours: there is no `peek`. Take the ids from the packs of `deepDeck.def.packs`
   that are on (`usePackToggles`; the Warm pack only when `useComfort().heatCap >= 2`, and only then import its
   file), filter by depth and Tonight's `setting`, then `await deck.resolve(ids)` in pages of 30 and drop every
   `resting` card. `resolve` consumes nothing and applies both partners' fences without naming them.
3. *Skip hook*: `deck.skip(cardId)`.
4. *Per-call `quiet`* on the `Finishable` is honoured by `notifyPartner` and `finishPlay`.
5. *Create-or-join*: `ensureHandoffSession`.
6. *Deck completion* is paid and posted by the deck kit.
7. *Platform sealing*: an author may delete their own still-locked sealed document, and either member may
   delete an unlocked one. Fallback if a locked document cannot be deleted: after "Take it back", leave the
   document and overwrite it (same id) on the next seal; leave orphans in place, since they never unlock and
   `exchangesOf` ignores them. The Reveal is gated on the play-kit step as well as the pair, so a stale
   document is never rendered.

**Risks.**

- *Reveal reliability* is the domain's top risk. The text is in platform sealed documents, so the server
  unlocks both sides at once; the screen must not show the Reveal until both the play-kit step is revealed and
  the answer pair is unlocked (show the sealed bubble with a shimmer for the gap, normally under a second).
- *Two sources of truth per step* (play-kit entry and answer document). Always write the answer document first,
  then `seal`; treat the play-kit entry as the turn structure and the answer documents as the content.
- *Just-in-time dealing needs the server.* Mitigated by dealing the prefix at creation and by the
  `offline-deal` panel.
- *Inference is unavoidable for two people*: a higher picker can deduce the limit and a non-skipper can deduce
  a skip. The spec's promise is that the app never states either, never records either, and never rewards
  either. Do not add copy that "softens" by explaining.
- *Content quality* decides whether this module is loved. Budget most of the content time on Swim and Dive and
  read every card aloud once.

**v1** (everything above): sessions with the arc and just-in-time dealing; typed and out-loud answering;
double-blind depth picks; answer-ahead limit; skip with one swap; the single tide offer; interludes; Surface
now; Summary and flat reward; Soundings with keep-this for Dive and Warm; Ponder; Ours pile and Ours dives;
bottles; Warm pack gating; Moonpath `connect` launch; quiet notifications.

**If time runs short, cut in this order** (each is isolated): interludes (4.9) → "Take it back" → the swap
(set `SWAPS_PER_SLOT = 0`, every skip drifts) → Ours dives (keep the Ours list) → the `typing` indicator.

**Later.**

- **One phone** (model H, when play-kit ships `pace: 'one-phone'`): picks taken one after the other with
  `PassThePhone` between them and held in memory; cards shown on one device with a single "We've talked"
  button, Skip, and the follow-up line under the card; no text, no Soundings entries; `finishPlay` with both
  as participants.
- Re-ask a year on ("has this changed?") with old and new answers side by side, using Soundings.
- Themed packs and Bond-level packs; a Hot pack (the switch and tier plumbing already exist in deck-kit).
- "Ask this next": queue a saved or Ours card into the next dive at its depth.
- A Warm-only session and a single-card "one before bed" quick start.
- Sharding `party-deep-dive.answers` by year once a Raft passes about 3,000 documents.
- Offering a kept exchange to Together's memories as a keepsake (`kind: 'card'`).

---

## Changes (critic pass, after the kits shipped)

1. **Purge rule fixed (4.7):** the 24-hour window used to start at the later answer, so a Dive or Warm exchange could
   be deleted before the partner who answered first ever saw it. It now also needs both partners to have seen it.
2. No query strings: `/new/:preset` and `/go/:blob` with `usePartyEntry()`; launches use `ensureHandoffSession`.
3. No local bottle slot; bottle depth comes from `c.tags.depth` (default Wade), and bottle topics obey fences.
4. `resting` cards drift, whatever the reason; the "That deck is resting" toast is gone because the kit does not say why.
5. `autoNotify: false`; stats keys `sessions` and `cards`; `giveStamp` with `roundKey`; no notification key.
6. Ponder and Ours filter through `deck.resolve`. Deck completion is paid by the deck kit.
