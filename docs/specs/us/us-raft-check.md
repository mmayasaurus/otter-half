# `us-raft-check` — Raft Check

Kind: feature · Size: L · Priority 2 · Depends on: `us-common-kit`, `us-seal-kit`, `us-prompt-kit`
Path: `src/features/us-raft-check/` · Route `/f/us-raft-check`
Collections: `us-raft-check.sessions`, `.halves`, `.topics`, `.prep`, `.drafts` (v1) · `.feels`, `.refresh` (later)

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. Kit behaviour quoted here comes from
`docs/specs/us/us-common-kit.md`, `us-seal-kit.md` and `us-prompt-kit.md`; where a kit's `index.ts` differs, the kit
wins and the difference goes in this module's README.

Everything marked **(later)** is designed so the v1 data model does not need to change. Do not build it in v1.

---

## 1. Summary and fantasy

Once a week or so, you two pull the raft in, sit down on it, and pass a paddle back and forth: a thank-you first,
then what's coming up, then one small thing each of you would love. It takes five minutes, or twenty if you feel
like it. Whoever holds the paddle talks; the other one listens.

It is meaningful because it gives small things a place to be said before they grow, and it always starts and ends
warm. It is a light ritual, never a worksheet and never a grade: no scores, no streaks, no history charts, nobody
told they are behind.

**The first thirty seconds.** You open it and see both otters on a raft with a plain wooden paddle. The button says
"Five minutes?". The first thing you do is write one thank-you, and it leaves *immediately*: your partner's phone
gets a piece of sea glass before you have finished the rest. You have already done something nice.

**After a month.** Every check the two of you finish carves one more notch into the shared paddle, each a different
little pattern, so the object slowly becomes yours. The angle of each question rotates (40 check-in prompts with a
400-day memory plus this module's own nudges), who goes first alternates, and what you asked for ("I'd love it
if…") sits quietly on your partner's Raft Check page for the week, which is what makes the ritual useful between
Sundays.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | Label in the app | Status | How it works |
|---|---|---|---|
| `room` | **Side by side** | v1 | One phone. The app shows whose turn it is with the paddle; you talk out loud; short notes are optional |
| `own` | **In our own time** | v1 | Each partner fills in their half whenever they like. Halves are a sealed pair; they open together |
| `live` | **Two phones, same moment** | later | The `room` flow on two phones after a Live kit ready check (4.12) |

The paddle is this module's turn token. (The architect's brief calls it a "talking shell"; the domain reserves
"shells" for the currency, so copy never says it here.)

### 2.2 Lengths

| Length | Label | Steps, always in this order | Status |
|---|---|---|---|
| `quick` | "Quick · about 5 minutes" | thanks → week → ask | v1 |
| `standard` | "Standard · 15 to 20 minutes" | thanks → well → week → topic → ask → plan | v1 |
| `long` | "Long · about 45 minutes" | thanks → well → week → topic → deeper → refresh → ask → plan | later |

Order is part of the design: warmth first, logistics second, anything tender in the middle, a wish and something to
look forward to last. Quick keeps the same order with fewer steps, so its logistics come before its wish.

In `own` mode **the two halves do not need the same length**. One partner's Quick and the other's Standard assemble
into one page.

### 2.3 What each partner sees

**In our own time.** A starts, B answers.

| Moment | A's phone | B's phone |
|---|---|---|
| A writes the thank-you and taps "Drop it in the jar" | The step ticks over. The draft remembers it was given | At once: the common kit's "A dropped sea glass in the jar". Nothing about a Raft Check |
| A works on the rest | Private draft, saved as they type, on all A's devices | Nothing at all. No "A has started" |
| A taps "Tuck in my half" | A's clam closes. "Saved. It opens when both are in." Edit, Take it back, Send mine now, Send a wave | Inbox gift "A left their half of the Raft Check". Home shows A's closed clam and "Add yours and both open" |
| B tucks theirs in | Inbox gift "Both halves are in" | Both clams glow; "Open together" |
| Each opens | The assembled page (3.5). The paddle gains a notch. 2 Pearls, once | Same |
| B does nothing for 72 hours | "Yours has drifted over as a letter." | A's clam is ajar. B can read it any time, with or without adding theirs |

**Side by side.** A's phone is the raft.

| Moment | A's phone (being passed around) | B's own phone, if B looks at it |
|---|---|---|
| Session running | Full player (3.4). Whoever has the paddle has the phone | Home card "Side by side on A's phone", plus B's own private notes for the check and a small "Continue here" |
| Need a breather | "Breather. Back at 20:40." | The same line and the same time |
| Both hold to finish | Closing screen, notch, 2 Pearls | On next open: the entry is in the log; B's 3 Shells land |

### 2.4 When the partner is away

- `own` mode is built for it. A half is worth doing alone, and nothing ever locks: at 72 hours it becomes a letter,
  and "Send mine now" makes it one immediately.
- Adding to **prep** (private notes for next time) works any time, in five seconds.
- The current week's wishes and the log can be read whenever.

### 2.5 Offline

Writing a half, drafts, prep, tucking in, sending mine now, opening something already synced, and a complete
`room` session all work offline (plain optimistic writes). Four things need a connection and say so kindly:
editing or taking back a sealed half (the seal kit's compare-and-set), "Continue here" (4.6), and the *first*
opening of a partner's half (kit rule: it must be in sync). A quiet inline line, "You're out of range. This will
sail when you're back", appears once per screen; nothing is disabled except those.

### 2.6 Not paired yet

`usePartner() === null`: Home shows the raft with one otter, the prep list works fully, and "Start" is wrapped in
`PartnerGate` with "This one takes two. Your notes will keep until they're aboard."

### 2.7 Boundaries

- The Sea-Glass Jar owns thank-yous; this module only calls `giveThanks` and reads `useThanks`.
- Calendar and Lists own plans; this module only links and hands off.
- Repair tools (a private soft-opener rewriter, long cooling-off flows) belong to a possible later `us-repair`. The
  three-line scaffold and the breather here are deliberately small.

---

## 3. Screens and flows

`App.tsx` calls `useUs()` once and mounts `<Collector />` (4.9). Every screen renders its own `<Screen>`.

| Path | Screen | v1 |
|---|---|---|
| `/` | Home | yes |
| `/start` | Choose how and how long | yes |
| `/half/:step` | My half, one step per screen. `?for=<checkId>` targets a specific check, `?edit=<checkId>` edits a sealed one | yes |
| `/room/:checkId` | Side-by-side player; redirects to `/check/:checkId` once ended | yes |
| `/check/:checkId` | One check: sealed, letter, assembled, or its log card | yes |
| `/topic/:topicId` | Read one topic (`topicId = <checkId>.<memberId>`) | yes |
| `/prep` | Notes for next time | yes |
| `/log` | The Raft log | yes |
| `/settings` | Settings | yes |
| `/feels`, `/live/:checkId` | Monthly sliders, two-phone session | later |

**Reading the query.** `useNav().path` has no query string, and a change of query alone does not re-render through
it. Read `?for=`, `?edit=` and `?mode=` with wouter's `useSearch()` and `URLSearchParams`; ignore unknown values.

`UsRef`s minted here: kind `check` (id = check id, title **"Raft Check"**, emoji 🛶) and kind `topic` (id = topic id,
same neutral title). The title never contains content, because the common kit quotes it in notifications.
Unknown or deleted ids: `EmptyState` icon 🛶, "That one has drifted off", button "Back to the raft".

### 3.1 Home `/`

Purpose: one obvious next thing, plus this week's wishes.

Top to bottom:

1. `Screen title="Raft Check"`; `actions`: prep `IconButton` (label "Notes for next time"), settings `IconButton`.
2. **Hero**: the raft with both `OtterAvatar`s and the paddle lying across it with its notches (4.8, 8). Under it,
   only when notches > 0, "{n} notches on the paddle" (singular "One notch on the paddle").
3. **Now card**: exactly one, chosen by `homeState` (4.2):

| State | Card text | Actions |
|---|---|---|
| `fresh` | "Five minutes?" · "A thank-you, a look at the week, one small wish." | Primary **Start** → `/start` |
| `resume` | "You've got a half on the go." | Primary **Carry on** → `/half/<draft.step>` · ghost **Start side by side** |
| `answer` | Partner's closed `Clam`. "{name} left their half. Add yours and both open." If it can be read as a letter: "{name}'s half is here to read. Add yours too, if you like." | Primary **Add mine** → `/half/thanks` · when readable, secondary **Read it** → `/check/:id` |
| `waiting` | My closed `Clam`. "Yours is tucked in. It opens when both are in." After the lapse: "Yours has drifted over as a letter." | Secondary **See mine** → `/check/:id` · ghost **Do one side by side** → `/start?mode=room` |
| `ready` | Both clams glowing. "Both halves are in." | Primary **Open** → `/check/:id` |
| `room-here` | "You two are part way through." | Primary **Pick it back up** → `/room/:id` · ghost **Set it aside** |
| `room-there` | "Side by side on {name}'s phone." | Secondary **My notes** → `/prep` · ghost **Continue here** (4.6) |
| `breather` | "Taking a breather. Back at {clock}." After that time: "It's past {clock}. Whenever you're both ready." | Primary **We're back** (only on the phone running it) · ghost **Leave it there for tonight** |
| `done` | "This week's is done. Nice to float with you two." | Secondary **See it** · ghost **Do another** → `/start` |

4. **This week's wishes** (4.7), hidden when there are none: up to two cards. The partner's: "{name} would love:"
   with the current chips and their line. Mine: "You asked for:" with a ghost button **Something landed? Say
   thanks** (hidden unless `canHandoff('us-jar', 'new-thanks')`). There is no tick box, no status and no reminder.
5. **Notes for next time**: one-line `TextField` "Tuck something away for the next one", send button; saves to prep.
   Below it "{n} notes, only you can see them" → `/prep`.
6. **Raft log** row → `/log`, only when the log is non-empty.
7. Footer text link: "Bigger than an app" (4.11).

States: cached data renders at once; `Skeleton` in the Now card only while collections are `loading`. First visit
ever: the hero caption reads "A small ritual for two. Warm first, warm last." and a "How it goes" disclosure lists
the steps in one line each.

### 3.2 Start `/start`

Purpose: two choices, then go.

- **How?** two large radio cards: **Side by side** "One phone between you. Pass it like a paddle." and **In our own
  time** "Each fill in your half. They open together." Default: my last choice (`prefs.mode`), In our own time the first
  time; `?mode=` overrides.
- **How long?** `SegmentedControl` Quick / Standard with a line listing the steps in words. In `own` mode add:
  "Yours and theirs don't have to match."
- For `room`: a line "{name} takes the paddle first" with a small swap `IconButton` (4.5).
- For `room`, if an open `own` check holds someone's half: "There's a half tucked in already. It'll keep."
- **Pick a time instead**, a ghost button shown when `canHandoff('us-calendar', 'new-event')`: hands off
  `{ title: 'Raft Check', minutes: 5 | 20, from }`. `from` is omitted (there is no check yet).
- Footer primary: **Push off**. `own` → `/half/thanks`. `room` → creates the session (4.5) → `/room/:id`.

### 3.3 My half `/half/:step`

One step per screen. Header: "Step 2 of 6" as dots with an accessible label; back goes to the previous step; close
returns Home (the draft is already saved; toast the first time: "Saved. Only you can see it."). Footer: ghost
**Skip** and primary **Next**; on the last step **Tuck in my half**. Every step can be skipped.

Every step has the same anatomy: a **fixed title** (what the step is), a **nudge** (a rotating angle, 4.4), the
input, and where relevant **From your notes**: chips of my prep notes (tap inserts the text at the cursor and links
the note, 4.3).

| Step | Title | Input |
|---|---|---|
| `thanks` | "One thank-you" | **The tray**: thank-yous waiting for me (4.3), each a face-down piece; tap to turn it over. Then `TextArea` "Thank you for…" (max 500), optional `CurrentChips`. Primary button reads **Drop it in the jar** and gives it at once. After giving: the text shows read-only with "In the jar. {name} can find it now." and Next. Link: "Said one this week already? That counts." (= Skip) |
| `well` | "What went well for us this week" | `TextArea` (max 500), placeholder "Big or tiny. Tiny is good." |
| `week` | "The week ahead" | `TextArea` (max 500), placeholder "Late Tuesday, parcel on Thursday, someone needs to buy bin bags". Link buttons **Look at the Calendar**, **Look at Lists** (each hidden when its module is unavailable) |
| `topic` | "Anything to talk through?" | See below |
| `ask` | "One thing that would help me feel cared for this week" (Quick: "One thing I'd love this week") | `CurrentPicker`: the ten `CARE_CURRENTS` as toggle chips, at most two; a third tap shakes gently and says "Two's plenty for one week". `TextField` "In your own words" (max 200), placeholder "I'd love it if…". Either part alone is enough |
| `plan` | "Something to look forward to" | `TextField` (max 120), placeholder "Pancakes on Saturday". Chips with three small ideas from 6.5; tap fills the field |

**The topic step** (calm tone, 8). First three choices, as large plain buttons:

1. **Nothing this week** → Next. (Preselected look; no comment on it.)
2. **I'd rather say it out loud** → a one-line `TextField` "What shall we call it?" (max 80, helper: "{name} will see
   this title, nothing else") → `saveForLater(ref, title, 'raft-check')`. `ref` is the target check. The half
   records nothing about it.
3. **Write it here** → the scaffold: "I feel…" (feeling-word chips from 6.3, up to three, plus free text, max 120),
   "about…" (`TextArea`, max 500), "I would love…" (`TextArea`, max 300). `about` or `I would love` is enough to
   continue. Under a field that trips `softCheck` (4.4): one dismissible hint line. It never blocks. A line at the
   bottom: "This opens with the rest of your half and fades after 30 days. It never goes in the log."

If the shared talk-later list has open `raft-check` items, they are listed above the choices as "Parked for this":
tapping one copies its text into `about`.

**Tuck in my half** is enabled when at least one step has content (a given thank-you counts). It runs the sequence
in 4.3, then goes to `/check/:id` with `{ replace: true }`.

States: with `?edit=`, the footer reads **Save changes**, the `thanks` step is read-only ("Already in the jar"),
and errors from the kit are toasted with `sealErrorMessage`; the words always stay in the draft. Unknown step →
redirect to `thanks`.

### 3.4 Side by side `/room/:checkId`

The player walks through **beats** (4.5). Layout for ordinary beats:

- Header: close (leaves it running), step dots, overflow `Menu`: Need a breather · Back a step · Skip this step ·
  Stop here for tonight.
- **Holder band**: the holder's `OtterAvatar` holding the paddle, in their colour, "{name} has the paddle", and a
  thin tide ring that fills over the turn's time (4.5). When full: "Take what you need." No sound, no red, no number.
- **Step title** and nudge, in large type readable at arm's length (`PromptCard size="table"` for kit prompts).
- **Jot it down** (collapsed; optional): the same inputs as 3.3 for `well`, `ask`, `week`, `plan`, saved under the
  holder's name. Helper: "Only if you want it in the log."
- Footer primary: **Pass the paddle to {name}**; on the last turn of a step **Next**. `week` and `plan` are shared
  beats: no holder, both otters hold the paddle, footer **Next**.

Beat specifics:

| Beat | Shows |
|---|---|
| `thanks.*` | On the phone owner's turn: their tray of thank-yous to turn over and read aloud, then "Now one out loud", with an optional **Drop it in the jar** composer. On the other partner's turn: "Now one out loud." and, once, "Want to keep it? Drop it in the jar from your own phone." (A thank-you is always signed by the phone's owner, so the app never writes one in the other's name.) |
| `week` | Three glance cards from 6.4 to talk over; one shared note (max 280); **Put it in the Calendar** and **Add to a list** open handoffs prefilled with that note |
| `gate` | "Anything either of you wants to talk through? One each, at most." Two toggles, "{A} has one", "{B} has one". Open `raft-check` talk-later items listed with "Talked about it" check boxes (`markTalked`). Footer **Nothing tonight** when both are off, else **Go on** |
| `topic.*.speak` | **Facing layout** (default): the screen splits. The lower half faces the speaker: "I feel… · about… · I would love…" as three large lines, with a **Feeling words** disclosure. The upper half is rotated 180° for the person opposite: "Your job: listen. Then say back what you heard." A "We're on the same side" button turns the upper half upright and is remembered. A permanent plain button **Need a breather**. Caption: "Nothing on this screen is saved." Footer **That's it from me** |
| `topic.*.echo` | Listener's side: "What I'm hearing is…" and "Is there more?" as spoken openers. Speaker's side, two buttons: **Yes, that's it** and **Not quite, let me try again** (returns to `speak`). After the second try a third appears: **Close enough for tonight** |
| `topic.*.after` | "Some things don't get solved, just understood a bit better. That counts." Buttons **Go on** and **Come back to this another week** (asks for a neutral title, `saveForLater(ref, title, 'raft-check')`) |
| `ask.*` | The holder says it, or picks up to two currents and adds a line |
| `plan` | One shared line (max 120) with **Put it in the Calendar** and **Draw from the Date Deck** (4.10) |
| `close` | "Paddle down." Two hold-to-confirm buttons with the two names, 1.0 s each, either order, within 30 s of each other. Text button **Finish quietly** |

**Breather.** A `Sheet`: "How long?" chips 20 min (default) · 30 min · 1 hour · Tomorrow, same time; button **Take a
breather**. The screen becomes a plain page: "Breather. Back at 20:40." with a slow fading circle (still under
reduced motion), "Get some water. Look out of a window.", a link to calm exercises (`pet-calm`, if registered), and
**We're back**. When the time has passed, the line changes to "It's past 20:40. Whenever you're both ready." No
alarm. For "Tomorrow", also offer **Put it in the Calendar**. It never says who asked. Two further choices:
**Skip to the last bit** (goes to `ask`) and **Stop here for tonight**.

Leaving the route, reloading or locking the phone resumes at the same beat. If this phone is not the runner, the
route shows the `room-there` card full screen.

### 3.5 One check `/check/:checkId`

Rendered from the pair state (own) or the session document (room).

| Situation | Screen |
|---|---|
| `mine-only` | `SealedPairView quiet` with my clam; actions **Edit** (→ `/half/thanks?edit=`), **Take it back**, **Send mine now**, **Send a wave**; my own half readable below under "What you tucked in" |
| `theirs-only`, not readable | Their closed clam, "Add yours and both open.", primary **Add mine** |
| `theirs-only`, readable | "A letter from {name}'s half", their sections, footer **Add mine, if you like** (calls `markSeen` on mount) |
| `both`, not opened by me | `SealedPairView quiet`, "Both halves are in.", **Open** |
| opened, or a finished room session | The **assembled page** |

**Assembled page.** Sections in step order, only those with content: One thank-you · What went well · The week
ahead · To talk through · This week, I'd love · To look forward to. Each section shows the nudge once in small type
when both answered the same one, then each partner's words beside their avatar. Sections with one voice show one
voice, with no empty slot for the other.

- **To talk through** is always folded: "{name} has something to talk through. Read it when you have a quiet
  minute." → `/topic/:id`. My own reads "You wrote something to talk through." This section shows no reactions.
- Week and plan lines have a small **Calendar** action, week lines also **List** (handoffs, `from` = the check ref).
- Below the sections: `ReactionRow` and `ThreadButton` for the check ref.
- The first time I open a complete check, the notch ceremony (8) plays above the sections.
- Overflow: **Take my words out** (own: `removeMine()`; room: clears my side) · **Remove this check** (both confirmed
  with `confirmDialog`).

From 7 days after it finished, the same route shows the shorter **log card** (3.8) first with "Show everything".

### 3.6 Reading a topic `/topic/:topicId`

Calm tone. No reward, no sound, no otter.

- "I feel {words}" / "about" / "I would love", in body type, exactly as written.
- For the reader: "Your job: take it in, then say back what you heard." `TextArea` "What I'm hearing is…" →
  **Send** posts to the topic's thread (`postComment`). Then `<ResponseTray quiet target={topicRef} by={author} />`.
- **Let's talk about it out loud** → `saveForLater(topicRef, 'Something from our Raft Check', 'in-person')` and posts
  "I've read this. I'd like to talk about it in person."
- **Need a breather** → chips Tonight · Tomorrow · This weekend → posts "I've read this and I want to give it proper
  thought. Can we come back to it {tonight | tomorrow | this weekend}?" So the pause always comes with a time.
- `ThreadButton` for the topic. Footnote: "This fades on {day}. Replies stay in the thread until you remove them."
- The author sees their words, the thread and **Take this back** (deletes the topic document).
- Missing document: "This one has faded." and a back button. A topic whose half I may not read yet is never
  rendered: "This opens with the rest."

### 3.7 Notes for next time `/prep`

Subtitle "Only you can see these." Add field with optional tag chips (Good thing · Logistics · To talk through · A
wish). Rows: text, tag, overflow Edit / Delete. A second group, **Saved from around the app**, lists
`useTalkLater('raft-check')` with "You can both see these", each with its `RefChip`, "Talked about it" and remove.
Empty: "Nothing tucked away. When something crosses your mind midweek, leave it here."

### 3.8 Raft log `/log`

Title "Raft log", subtitle "{n} Raft Checks" (total, cumulative). Rows newest first: date, a mode word ("Side by
side" / "In our own time"), and the first available of plan, well or ask as a one-line preview. Tap →
`/check/:id`. The **log card** holds only: what went well, the week note, each person's wish, the plan. **It never
contains a topic, nor says that there was one.** A check with one half shows "{name}'s half". Checks set aside with
no notes are not listed. The page has a fixed line: "For you two to look back on if you want. The app never brings
these up by itself." Page by 20.

### 3.9 Settings `/settings`

Ritual day (opens the common kit's `ProfileSheet focus="week"`; it is the jar day) · Invitation switch · Tide ring
switch · Keep the screen awake · Facing layout · "Bigger than an app". Details in 9.

---

## 4. Rules and mechanics

All logic below is pure, takes `now`, `me` and `partner` as arguments, and lives in `logic/`.

### 4.1 Check ids

```ts
type Week = string;                       // day.weekKey(): '2026-W52' (ISO, Monday start)
ownId(week, n)  = `${week}-${n}`          // '2026-W52-1'
roomId(week, n) = `${week}-r${n}`         // '2026-W52-r1'
```

`n` starts at 1 and counts separately per mode. Both forms satisfy the seal kit's `pairId` rule. A check's `week`
is read from its id and never recomputed from a clock, so two phones in different zones agree. Two partners who
both start this week's first `own` check offline create the same id, and their halves pair up.

`mondayOf(week): LocalDay` returns the Monday of an ISO week (needed for `DealRef.day`).

### 4.2 Which check are we on?

`WEEK_MS = 7 × 86 400 000`, `ROOM_IDLE_MS = 12 × 3 600 000`.

**Target for a new half** (`targetOwnId`), first match wins, newest id first, deleted checks ignored:

1. An `own` check with `at[partner]` set, `at[me]` unset, and `now − at[partner] ≤ WEEK_MS`. (B answers on Monday
   what A tucked in on Sunday, in the same check.)
2. An `own` check of the current week with neither half in (it was taken back).
3. `ownId(currentWeek, highest n this week + 1)`, counting deleted checks.

`?for=` overrides this with an existing check in which I have no half, however old.

**`homeState`**, first match wins:

| # | State | Condition |
|---|---|---|
| 1 | `breather` | An active room session with `breather` set |
| 2 | `room-here` / `room-there` | An active room session; `host === me` / otherwise |
| 3 | `ready` | An `own` pair with status `both` that I may open |
| 4 | `answer` | Rule 1 of `targetOwnId` matches |
| 5 | `resume` | My draft has content |
| 6 | `waiting` | An `own` check with my half in, the partner's not, `now − at[me] ≤ WEEK_MS` |
| 7 | `done` | A completed check whose `week` is the current week |
| 8 | `fresh` | Otherwise |

A room session is **active** when `endedAt` is unset and `now < max(lastAt, breather?.backAt ?? 0) + ROOM_IDLE_MS`.
After that it is treated everywhere as set aside; nothing is written and nobody is told.

**Completed** (`isComplete`): room: `endedHow === 'finished' && together`. Own: pair status is `both` or `revealed`
with `waiting !== 'sync'`.
**Same week** (`countsForPearls`): room: completed and `endedAt − startedAt ≥ 120 000`. Own: completed and
`|at[a] − at[b]| ≤ WEEK_MS`.

### 4.3 Writing and sealing a half

**The draft is not attached to a check.** It is one private document per person
(`usePrivateDraft<Draft>('us-raft-check.drafts', 'half')`), so it survives week changes and is only given a check id
when it is tucked in. It is saved on every change (the kit debounces 600 ms).

**The thank-you leaves at once.** "Drop it in the jar" calls
`giveThanks({ to: partner.id, kind: 'note', text, current })` and stores the returned id and the text in the draft.
A draft that already holds a `thanks.id` never gives again, including after Take it back and after a reload. The
kit sends its own notification and moment; do not repeat either.

**The tray** (thank-yous to turn over): `useThanks({ to: me.id, kind: 'note' })` filtered to `!sealed && !openedAt`,
oldest first, at most 6, then "The rest are in the jar" (link when `us-jar` exists). Turning one over calls
`openThanks(id)`. Notes held for a later jar day are not mentioned.

**Tuck in my half**, in this order:

1. `id = targetOwnId(...)` (or `?for=`).
2. If a topic was written: `db.set('us-raft-check.topics', id + '.' + me.id, topicDoc)`.
3. `pair.seal(body)` on `useSealedPair<HalfBody>('us-raft-check.halves', id)` with the kit's defaults (both-in, 72 h).
   No teaser is offered.
4. `db.merge('us-raft-check.sessions', id, { v: 1, week, n, mode: 'own', at: { [me.id]: now() } })`.
5. Mark used prep notes `usedIn: id`; clear the draft; fire moments and the notification (7).

All are plain writes, so the whole sequence works offline. If the app dies between 3 and 4, the Collector repairs
step 4 on next open from `pair.state.mine.sealedAt`.

**Edit** loads the sealed body and topic into the draft with `editing: id`. Save calls `editBeforeReveal(body)`; on
success the topic document is set or deleted to match. On `already-open` the words stay in the draft and the kit's
message is shown. The thank-you cannot be edited.

**Take it back** calls `unsend()`; on success: put the body and topic back in the draft, delete the topic document,
merge `at: { [me.id]: null }`, `notify.clear` the gift. If `unsend` fails, change nothing.

**When may I see the partner's topic?** Only when their half's body is readable to me (`state.theirs.body` present)
and has `hasTopic`. Topic documents are courtesy-sealed by this rule, like everything in the pair; read them only
through `useTopic(checkId, memberId)`.

**Fading.** On app open, each phone deletes topic documents whose `at` is more than 30 days old, whoever wrote them.
Prep notes with `usedIn` set are deleted by their author's phone 30 days after use.

### 4.4 Nudges and gentle checks

Each step has a fixed title, so it works with no nudge at all. The nudge comes from:

| Step | Source | Cap |
|---|---|---|
| `thanks` | prompt kit pack `checkin-warmth` | 2 |
| `week` | `checkin-week` | 2 |
| `ask` | `checkin-ask` | 3 |
| `plan` | `checkin-close` | 1 |
| `well` | this module's `WELL_NUDGES` (6.2), `rng(checkId + '/well').pick(...)` | — |

```ts
const ref: DealRef = { scope: 'us-raft-check', day: mondayOf(week), n: `${mode === 'own' ? 'o' : 'r'}${n}${short}` };
const deal = useDeal(ref, { seed: `${checkId}/${short}`, packs: [packId], maxDepth: cap,
  forms: ['text', 'finish'], setting: mode === 'room' ? 'same-room' : profile.apartMode ? 'apart' : 'any' });
```

`short` is `warm`, `week`, `ask` or `plan`. Both phones therefore get the same angle without coordinating. "Another
angle" is `deal.swap(0)`, shown while `swapsLeft > 0`; "Not for us" is `deal.retire(0)`. The answer stores the
rendered nudge text (`q`), so no `hold` is needed and later swaps cannot orphan an answer. If the deal is `empty`,
`loading` for more than 400 ms, or the card is veiled, show no nudge. Call `prepare('check-in')` in `App.tsx`.

**`softCheck(text): 'always-never' | 'why-you' | null`** (English copy only; never blocks, never logged):

- `always-never`: `/\byou(?:'re| are)?\s+(?:always|never)\b/i` → "'Always' and 'never' tend to start a debate. Is
  there one time that comes to mind?"
- `why-you`: `/\bwhy\s+(?:do|don't|can't|won't|are|aren't)\s+you\b/i` → "Could this be a wish instead of a question?"

A dismissed hint does not return for that field in this draft.

### 4.5 Side-by-side beats

A session stores a beat key; the list of beats is derived, so nothing shifts when a toggle changes.

```ts
beatsFor(length, topics: Record<MemberId, boolean>, order: [MemberId, MemberId]): Beat[]
// quick:    thanks.0 thanks.1 week ask.0 ask.1 close
// standard: thanks.0 thanks.1 well.0 well.1 week gate (topic.i.speak topic.i.echo topic.i.after)* ask.0 ask.1 plan close
```

**Who goes first.** `firstUp` for a new session is the member who did *not* start the last completed or set-aside
room session; for the very first, `rng(checkId).pick([memberIds sorted])`. `/start` allows a swap. Within a session
the first speaker alternates by turn step: `thanks` firstUp, `well` the other, `topic` firstUp, `ask` the other. In
Quick, `thanks` firstUp and `ask` the other. `holderOf(beat, firstUp)` is the single source of truth. Topic turns
exist only for members whose toggle is on; if only one has a topic, there is one turn.

**Time per turn** (seconds; equal for both partners, always):

| Beat | Quick | Standard | Long (later) |
|---|---|---|---|
| `thanks`, each | 45 | 75 | 120 |
| `well`, each | — | 75 | 120 |
| `week`, shared | 90 | 180 | 300 |
| `topic` speak / echo, each | — | 150 / 60 | 300 / 90 |
| `ask`, each | 60 | 75 | 120 |
| `plan`, shared | — | 120 | 180 |

Quick totals 5:00. Standard is 12:30 with no topics, 16:00 with one, 19:30 with two. The ring's fill is
`clamp((now − beatAt) / limit)`. It never advances anything, makes no sound, and overruns are neither shown as a
number nor stored. "Not quite, let me try again" restarts `speak` with a full ring. With the ring switched off the
band shows only the holder.

**Actions** (`roomReduce(state, action, now)`, pure): `next`, `back`, `skipStep` (to the first beat of the next
step), `setTopic(member, on)`, `again`, `breather(backAt)`, `resume`, `toAsk`, `finish(together)`, `setAside`. Every
action sets `lastAt`; every beat change sets `beatAt`. `back` from `thanks.0` does nothing. `resume` clears
`breather` and resets `beatAt`. `backAt` for "Tomorrow, same time" is the same local clock time on the next local
day. While `breather` is set only `resume`, `toAsk`, `setAside` and a new `breather` are accepted.

**Notes** are saved under `sides[holder]` or `shared`. Topic beats have no input and write nothing except the beat
key. The log cannot reveal that a topic happened: when the session ends, `topics` is removed and `beat` is set to
`'close'` in the same write that sets `endedAt`.

**Finish.** Both names held → `finish(true)`. "Finish quietly" → `finish(false)`: saved to the log, no notch, no
Pearls. "Stop here for tonight" → `setAside`: notes are kept. Toast: "Set aside. Nothing owed."

### 4.6 One runner at a time

Only the phone named in `room.host` shows controls and writes the session (plain `db.merge`, offline-safe).
**Continue here** on the other phone does
`db.update('us-raft-check.sessions', id, (c) => ({ ...c, room: { ...c.room, host: me.id } }))` (compare-and-set). On
`OfflineError`: toast "You need a connection to move it across." The old runner's screen changes to `room-there` as
soon as it syncs. If the old runner was offline and kept going, its later merges still land; the last beat wins and
notes merge per member. This is rare and harmless.

After a takeover, thank-you composing follows the new phone's owner (3.4).

### 4.7 This week's wishes

`wishes(checks, pairs, me, now)`: from the newest check that finished or opened for me within `WEEK_MS`, take each
member's `ask` that has content. Own mode: my own from `mine.body`; the partner's only once I have opened it
(`seenAt`). Room mode: from `sides`. A newer check replaces the card; after 7 days it simply disappears into the
log. The partner is never told whether anything was done, and nothing here can be ticked.

"Something landed? Say thanks" → `handoff({ to: 'us-jar', action: 'new-thanks', draft: { to: partner.id, about:
checkRef, current: ask.currents[0] } })`. That thank-you is in the tray at the next check: the loop closes itself.

### 4.8 Notches

`notches = checks.filter(isComplete)`, **including** deleted ones, so the number only goes up. (For deleted `own`
checks the pair may be emptied; a check with both `at` values and `deletedAt` still counts.) Each notch pattern is
`rng('notch:' + id)` choosing one of 8 shapes and one of 5 depths. The newest 24 are drawn; every full 12 older ones
become one brass ring.

### 4.9 The Collector

A headless component in `App.tsx` that runs when the collections are loaded and on changes:

1. For each check completed in the last 14 days with `countsForPearls`: `moment('raft-check.together', { key: week,
   about: checkRef })` if `!hasMoment(...)`.
2. For each such room session: `moment('raft-check.half', { key: id })` once per phone (remember ids in
   `useMySetting('us-raft-check.paid', [])`, last 20), so the partner whose phone stayed in a pocket gets theirs.
3. Repairs `at` (4.3) and does the fading.
4. For a check with `deletedAt` where my half still has a body: `removeMine()`.
5. Mirrors `profile.jarDay` to `useSpaceSetting('us-raft-check.day', 0)` when it differs, for the `todayItem` hook.

### 4.10 Handoffs

| Button | Call | Shown when |
|---|---|---|
| Put it in the Calendar | `handoff({ to: 'us-calendar', action: 'new-event', draft: { title, from: checkRef } })`, title = the line cut to 120 | `canHandoff('us-calendar', 'new-event')` |
| Add to a list | `handoff({ to: 'us-lists', action: 'add-items', draft: { listKind: 'todo', items, from: checkRef } })`, items = the note split on newlines, commas and semicolons, trimmed, blanks dropped, at most 20 | `canHandoff('us-lists', 'add-items')` |
| Look at the Calendar / Lists | `nav.open('us-calendar', '/')` · `nav.open('us-lists', '/')` | `canHandoff(module)` |
| Draw from the Date Deck | `nav.open('us-dates', '/pile')` | `canHandoff('us-dates')` |

Drafts and sessions are already saved, so coming back lands on the same step or beat.

### 4.11 Bigger than an app

`nav.open('us-almanac', '/bigger-than-an-app')`. While `canHandoff('us-almanac')` is false, open a local `Sheet`
instead with: "If conversations here, or anywhere, leave either of you feeling unsafe, controlled or afraid, that is
bigger than an app. A qualified professional or a local support service is the right next step." It is linked from
Home, Settings, the topic step, the topic reader and the breather page, always as plain text.

### 4.12 Designed for later

- **Two phones (`live`).** `LiveLobby` for the ready check and countdown (feature `us-raft-check`), then the same
  session document with `mode: 'live'` and the same beats. The holder's phone has the controls; the other shows the
  listener side. No facing layout. Each writes only their own `sides` and thank-yous. If a phone drops, the other
  shows "Holding your place" and offers "Finish in our own time". Id `<week>-l<n>`.
- **Long length.** `deeper`: one card from `dealOne({ kind: 'deck', maxDepth: 3 })` that both answer aloud, 180 s
  each. `refresh`: each rates the ten care currents for right now on three steps ("plenty", "a bit more, please",
  "hungry for this"), as a sealed pair in `.refresh` keyed by check id; only "hungry for this" picks are listed after
  the reveal, and they prefill `ask`.
- **How does it feel? (monthly).** Behind `useMutualOptIn('us-raft-check.feels')`; neither is told the other's switch.
  From the first check of a month, three sliders (chores, money, planning; "feels light" ↔ "feels heavy for me"; 0-4)
  in a sealed pair in `.feels`, id = month key, `lapseHours: null`. Side by side after the reveal with one line,
  "Which one would you like to talk about, if any?" Shown for that month only; on the first open of a new month each
  phone calls `removeMine()` on its older parts. No graph, no comparison with last month, no reward.

### 4.13 Edge cases

| Case | Result |
|---|---|
| Both tuck in at the same moment | Kit handles it; both see "Both halves are in" |
| Partners straddle the week boundary, one offline | Two single halves in two checks. Each shows as `answer` on the other phone; either can add to it with `?for=`. No merging |
| Partner answers after 7 days | It opens and is in the log with a notch. No Pearls for it |
| A room session finishes while an `own` half is open | Both stand. Pearls are paid once for the week (same key) |
| A half with only a thank-you | Valid. The assembled page shows the thank-you |
| Thank-you given, draft then abandoned | The thank-you stands; the draft shows "In the jar" when resumed. A draft untouched for 21 days is cleared on open |
| Both toggles on, then one switched off after going back | That member's topic beats disappear from the list; if the current beat no longer exists, go to `ask.0` |
| Partner takes their words out | Their sections vanish from the page and the log; mine stay. "{name} took theirs back" (kit line) on the page only |
| Unknown `v` or `mode` | Row shows "Update the app on this phone to read this one." |

---

## 5. Data model

```ts
type Step = 'thanks' | 'well' | 'week' | 'topic' | 'deeper' | 'refresh' | 'ask' | 'plan';
type Length = 'quick' | 'standard' | 'long';
interface Answer { q?: string; text: string }                    // q = the nudge as rendered when I answered
interface Ask { currents: CareCurrent[]; line?: string; q?: string }                 // 0-2 currents
interface Side { well?: Answer; week?: Answer; ask?: Ask; plan?: string }

// us-raft-check.sessions — id = check id. Shared.
interface CheckDoc {
  v: 1; week: string; n: number; mode: 'own' | 'room' | 'live';
  at?: Partial<Record<MemberId, number>>;                         // own: when each half was tucked in
  room?: RoomState;                                               // room and live
  sides?: Partial<Record<MemberId, Side>>;                        // room: optional notes, per speaker
  shared?: { week?: string; plan?: string };                      // room: shared beats
  deletedAt?: number;
}
interface RoomState {
  host: MemberId; length: Length; firstUp: MemberId;
  beat: string; beatAt: number; startedAt: number; lastAt: number;
  tries?: number;                                                 // echo attempts in the current topic turn
  topics?: Partial<Record<MemberId, boolean>>;                    // removed when the session ends
  breather?: { backAt: number };                                  // never who asked
  endedAt?: number; endedHow?: 'finished' | 'set-aside'; together?: boolean;
}

// us-raft-check.halves — written ONLY through us-seal-kit's useSealedPair (pairId = own check id)
interface HalfBody extends Side {
  v: 1; length: Length;
  thanks?: { id: string; text: string; current?: CareCurrent };   // id of the note in us-common-kit.thanks
  hasTopic?: true;
}

// us-raft-check.topics — id = `${checkId}.${memberId}`. Shared, courtesy-sealed by rule 4.3. Deleted after 30 days.
interface TopicDoc { v: 1; by: MemberId; checkId: string; feel?: { words: string[]; text?: string };
  about?: string; love?: string; at: number }

// us-raft-check.prep — id = newId(). STRICT PRIVATE: every write passes { private: true }. Never revealed.
interface PrepDoc { v: 1; text: string; tag?: 'well' | 'week' | 'topic' | 'ask'; at: number; usedIn?: string }

// us-raft-check.drafts — written ONLY through usePrivateDraft(…, 'half'). STRICT PRIVATE.
interface Draft { v: 1; length: Length; step: Step; at: number; editing?: string; body: Partial<HalfBody>;
  topic?: Pick<TopicDoc, 'feel' | 'about' | 'love'>; usedPrep: string[]; hintsDismissed: string[] }
```

The architect's `.log` collection is intentionally **not** stored: the log is a pure view (`logEntries(checks,
pairs, me)`) over the documents above, so taking words back really removes them and there is no second copy.

| Question | Answer |
|---|---|
| Private to the author | `.prep`, `.drafts` |
| Sealed (courtesy, via the kit) | `.halves`; `.topics` follow the half they belong to |
| Compare-and-set | "Continue here" (`db.update`); edit and take back of a half (inside the seal kit). Everything else is plain |
| Channels and presence | None in v1 |
| Limits | Prep: 50 unused notes, 280 characters each ("That's a full pocket. Let one go first."). Text limits as in 3.3 |
| Growth | About 3 to 5 small documents a week |

Settings: `useMySetting('us-raft-check.prefs', { mode: null, length: 'quick', invite: true, ring: true, awake: true,
facing: true, introSeen: false })`, `useMySetting('us-raft-check.opened', null)` (last check id I opened, for
`todayItem`), `useMySetting('us-raft-check.paid', [])`, `useSpaceSetting('us-raft-check.day', 0)`.

---

## 6. Content needed

All in `content.ts`, freshly written, following the domain's voice rules and the prompt kit's writing rules (6.3
there): specific over general, bounded in time, wishes over complaints, nothing assumed about work, money, living
together, family or ability. Topic, breather and reader copy has no jokes and no exclamation marks.

### 6.1 Step lines
Titles are fixed (3.3). One helper line per step (6), for example: thanks "Small and specific beats grand."; week
"Just the bits the other one should know."; ask "Small asks are the easiest to say yes to."

### 6.2 `WELL_NUDGES` — 24
"A moment you'd replay." · "Something that was easier because there were two of you." · "A thing you laughed at." ·
"Something ordinary that was actually nice." · "A time one of you had the other's back." · "Something you didn't have
to ask for." · "A small mess you handled well."

### 6.3 Feeling words — 24, complete
Tender: hurt, lonely, left out, sad, unsure, homesick · Heavy: tired, stretched, overwhelmed, worried, stuck, tense ·
Spiky: frustrated, annoyed, let down, rushed, unheard, impatient · Hopeful: ready, curious, relieved, grateful,
excited, protective

### 6.4 Week glance cards — 12 (three per session, seeded by check id)
"Which day is the fullest?" · "Anything one of you is dreading a little?" · "What needs buying, booking or posting?" ·
"Who's out, and when?" · "Is there an evening worth protecting?" · "What can wait a week?"

### 6.5 Small plans — 36 (three per half, seeded by check id and member; filter by `apart` when `apartMode` is on)
Shape `{ text, apart: 'ok' | 'no' }`. Cheap, short, no assumptions. "Breakfast for dinner" · "Swap playlists and
listen at the same time" (apart ok) · "Walk a street you've never walked" · "One episode, phones in another room" ·
"Cook the same thing in two kitchens" (apart ok) · "Find the best bench nearby" · "Teach each other one thing in ten
minutes" (apart ok)

### 6.6 Closing lines — 12 (seeded by check id)
"Paddle down. Good float." · "That's the week, seen from both sides." · "Said, heard, done." · "Raft's still
together." · "Same time next tide, or whenever." When the session had a topic, use only the four marked `calm`, such
as "Thank you both for that."

### 6.7 Listener lines — 8, plain
"Your job: listen, then say back what you heard." · "No need to fix it." · "You can agree later. Understand first." ·
"If you're planning your reply, come back to their words."

### 6.8 Fixed copy
The strings in sections 2, 3 and 4 are final unless a line overflows at 360 px. Words never used: "waiting on",
"haven't", "overdue", "streak", "score", "missed", "resolved", "issue", "conflict".

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (only through `moment()`; amounts live in the common kit's table):

| Event | Call | Pays |
|---|---|---|
| I tucked in my half | `moment('raft-check.half', { key: checkId })` | 3 Shells, 2 XP, once per person per check |
| Room session finished together | the same, from each phone (4.9) | same |
| Completed by both within 7 days | `moment('raft-check.together', { key: week, about: checkRef })` from each phone | 2 Pearls, 10 XP, once a week; raises `raftChecks` |
| The thank-you | nothing here: `giveThanks` fires `jar.note` itself | 1 Shell |

Nothing is tied to topics, breathers, the length chosen, or how much was written. Topic code must not import
`moment`, `rewards`, `sfx` or `celebrate`.

**Notifications** (`notify.partner`, feature `us-raft-check`, `kind: 'gift'`, link `/check/:id`):

| Event | Title · body | Key |
|---|---|---|
| Half tucked in, partner's not in | "{me} left their half of the Raft Check" · "Add yours whenever you like and both open." | `us-raft-check:half:<id>` |
| Second half tucked in | "Both halves are in" · "Open your Raft Check together, or in your own time." | `us-raft-check:ready:<id>` (also clears the half key) |
| Send mine now | "{me} sent their half ahead" · "Read it any time. No need to match it." | `us-raft-check:half:<id>` (replaces) |
| Thread reply, wave | sent by the common kit | kit keys |

Take it back clears the half key. Opening `/check/:id` clears both. Never notified: starting, drafts, prep, parked
topics, a topic being present, breathers, finishing a room session, the lapse, the ritual day.

**The one invitation.** On the ritual day, `todayItem` offers "Fancy a Raft Check?" to a person whose invitation
switch is on, only when nothing was completed this week. It is a line on Home, not a notification, and disappears at
midnight. `todayItem` (in `today.ts`; imports `@/core/*` only), first match wins, `order: 60`:

| Condition | Label | `state` |
|---|---|---|
| Both `at` set within 7 days and not my last opened | "Your Raft Check is ready to open" | `open` |
| Partner's `at` set within 7 days, mine not | "{name} left their half of the Raft Check" | `open` |
| I tucked in today, partner's not in | "Your half is tucked in" | `saved-for-partner` |
| Completed today | "Raft Check, done together" | `done` |
| Ritual day, invitation on, none completed this week | "Fancy a Raft Check?" | `open` |

**Activity feed.** At most the common kit's line "held a Raft Check", from the together moment. `meta-notify` may
silence it; do not work around that. **Keepsakes:** never call `keep()` (the kit refuses this module anyway).
**Stats:** `raftChecks` through the moment, and notches (4.8). No `stats.record`, no `streaks`, nothing per person.

---

## 8. Juice and delight

| Moment | Animation | Sound | Haptics |
|---|---|---|---|
| Home idle | The raft bobs 3 px over 4 s; the otters drift out of phase | — | — |
| Push off | The raft slides right, a wake line draws itself, the first step fades in (450 ms) | `splash` 0.5 | `light` |
| Thank-you given | The text folds into a piece of sea glass and arcs off the top edge (500 ms) | `place` | `light` |
| Turning a piece over (tray) | 3D flip, 260 ms | `flip` | `tap` |
| Pass the paddle | The paddle slides from one otter's paws to the other's; the band's colour washes across (380 ms) | `whoosh` 0.4 | `medium` |
| Tide ring fills | A slow water line; on full, one ripple | — | — |
| Tuck in, open | `SealedPairView` with `quiet` | — | — |
| Both names held | The paddle is laid down across the raft and one otter pats it | `place` | `success` |
| Notch ceremony | Three small shavings fall, the new notch appears, the camera eases back to show the whole paddle (900 ms) | `tick` ×3, then `pearl` 0.5 | `light` |
| Something landed | A small heart rises from the wish card | `pop` | `tap` |

**The calm zone.** `gate`, all `topic.*` beats, the topic step, the topic reader and the breather page use a plain
`Screen` with the neutral tone: no otters, no sound, no haptics, no ring ripple, no celebration, cross-fades only.
Render them inside `<Calm>`, which provides a `calm` context that this module's own components obey. In a session or
page that included a topic, the notch ceremony plays without sound.

Never use `celebrate('confetti')` anywhere in this module.

**Art** (SVG, in `art/`): `Raft` (four lashed logs, kelp rope), `Paddle` (driftwood, `notches: string[]`, horizontal
or in-paws), 8 notch shapes. The otters are `OtterAvatar` from `@/core/ui`.

---

## 9. Accessibility and settings

- **Whose turn** is shown by name and avatar as well as colour, and announced in an `aria-live="polite"` region:
  "{name} has the paddle. One thank-you."
- **Tide ring** is `aria-hidden`; the band has a text alternative, "About a minute each". It is never announced.
- **Hold-to-confirm** buttons also accept Space or Enter held, and a "Tap instead" link replaces both with two plain
  taps.
- **Facing layout**: the rotated half is ordinary DOM, read second by screen readers and labelled "For the
  listener". When text scale is over 130% or height is under 620 px, both halves scroll independently.
- Focus moves to the step title on each step or beat. Dots have the label "Step 2 of 6, What went well". Current
  chips and feeling words are toggle buttons with `aria-pressed`.
- Reduced motion: no bobbing, slides or arcs; the notch appears with a fade.
- Everything works at 200% text and 360 px width in both themes, with the keyboard open (`useKeyboardInset`).
- **Shoulder safety.** During a room session, "From your notes" is collapsed behind "Peek at my notes" and shows only
  while pressed (or toggled, for keyboard users), because the phone is about to change hands. Only the phone owner's
  notes are ever offered.

| Setting | Scope | Default |
|---|---|---|
| Ritual day | Raft (common kit's `jarDay`) | kit default |
| Invite me on the ritual day | me | on |
| Tide ring | me (applies on the phone running the session) | on |
| Keep the screen awake while side by side | me | on; Screen Wake Lock where available, silently ignored elsewhere |
| Facing layout for topics | me | on |

---

## 10. Acceptance checklist

1. Quick and Standard run the steps of 2.2 in that order, in both modes; every step can be skipped.
2. Dropping the thank-you creates exactly one note in the Sea-Glass Jar at that moment, and none again after reload,
   edit, take back and re-tuck.
3. While A drafts, B's phone shows no sign of it (no card, notification, or shared document under `sessions` or
   `halves`).
4. Tucking in works offline and syncs later; the draft is empty afterwards; used prep notes disappear from the list.
5. B sees A's half exists but none of its content or the presence of a topic until B's is in, A sends it ahead, or 72
   hours pass.
6. With one Quick and one Standard half, the assembled page shows every section that has content and no empty slots.
7. A half tucked in on Sunday night and answered on Monday lands in one check, pays 2 Pearls once and raises
   `raftChecks` by one, even if the couple also does a side-by-side session that week.
8. Edit and Take it back work before B's half is in, and fail kindly with the words kept afterwards.
9. A topic is folded on the assembled page, opens on its own calm screen, and appears nowhere in the log,
   notifications, feed or `todayItem`. A topic document older than 30 days is deleted on open.
10. "I'd rather say it out loud" puts only the title the author typed into the shared talk-later list.
11. Side by side: the holder alternates as in 4.5, both partners' rings use equal time, and nothing advances by itself.
12. "Not quite, let me try again" returns to the speaker; the facing layout's upper half is rotated and the toggle is
    remembered.
13. Topic beats have no text input, and after the session ends its document contains neither `topics` nor a topic beat.
14. A breather shows the same return time on both phones, never says who asked, survives a reload, and offers a way to
    the last step.
15. Reloading `/room/:id` resumes at the same beat; "Continue here" moves control and the first phone becomes
    read-only.
16. The partner's wish shows on Home for 7 days, has no tick box, and "Something landed? Say thanks" opens the jar
    composer prefilled.
17. Handoff and link buttons are hidden when their module is unavailable; "Bigger than an app" always opens something.
18. No sound, haptics, confetti or otters on any calm-zone screen. No streak, per-person count or score anywhere.
19. Unpaired: prep works, Start shows the gate, nothing throws.
20. **Two-phone scenario** (`e2e.play.mjs`): A saves a prep note; starts In our own time, Standard; drops a thank-you
    (B sees it in the inbox); fills in well, week, a written topic, an ask with two currents, and a plan; tucks in. B
    opens from the notification, sees a closed clam and no content, does a Quick half, taps Open; sees both sides and a
    folded topic; opens it and replies. A opens; both Homes show the other's wish; both paddles have one notch; the
    wallet rose by 2 Pearls once. Then A starts a side-by-side Quick, passes the paddle through to the end while B's
    Home shows "Side by side on A's phone", both names are held, and the log on both phones has two entries.
21. `node scripts/check.mjs us-raft-check` is clean, and screenshots at 360 px in both themes look right for Home,
    a half step, the facing layout, the assembled page and the breather.

---

## 11. Build notes

### 11.1 Size and files (about 2,400 lines plus tests)

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | id, title "Raft Check", tagline "Five minutes on the raft, just you two", icon 🛶, `order: 60`, `shelf: 'talk'`, `models: ['same-room', 'shared-state']`, `minutes: [5, 20]`, `soloPlay: 'prepare'`, `needsPartner: false`, `todayItem`, `quickActions`: "Save a note for the check" → `/prep` | 25 |
| `today.ts` | `useRaftCheckToday()` and pure `todayLine(...)` | 70 |
| `types.ts` · `content.ts` | Section 5 · section 6 | 90 · 220 |
| `logic/ids.ts` | `ownId`, `roomId`, `parseId`, `mondayOf`, `targetOwnId`, `nextRoomId` | 100 |
| `logic/state.ts` | `homeState`, `isComplete`, `countsForPearls`, `isActiveRoom`, `wishes`, `notchesOf`, `logEntries` | 190 |
| `logic/room.ts` | `beatsFor`, `holderOf`, `limitOf`, `roomReduce`, `nextFirstUp` | 200 |
| `logic/text.ts` | `softCheck`, `splitItems`, `cut`, `preview` | 50 |
| `data.ts` | Hooks and actions: `useChecks`, `useHalf`, `useTopic`, `usePrep`, `useRoomSession`, `Collector` | 290 |
| `App.tsx` | Routes, `useUs`, `prepare('check-in')`, `Collector` | 60 |
| `screens/Home.tsx` · `Start.tsx` · `Half.tsx` | | 190 · 100 · 280 |
| `screens/Room.tsx` · `TopicBeats.tsx` · `Breather.tsx` | | 240 · 130 · 80 |
| `screens/Check.tsx` · `Topic.tsx` · `Prep.tsx` · `Log.tsx` · `Settings.tsx` | | 180 · 110 · 90 · 70 · 60 |
| `ui/` | `Calm`, `Nudge`, `CurrentPicker`, `HoldPair`, `TideRing`, `useWakeLock` | 190 |
| `art/` | `Raft`, `Paddle` | 140 |
| `e2e.play.mjs`, `README.md` | | |

Lists are not virtualised (a year is about 60 rows, paged by 20).

### 11.2 Unit tests

- `ids`: `mondayOf` around New Year and in 53-week years (2026-W53, 2027-W01); every branch of `targetOwnId`
  including Sunday to Monday, exactly 7 days, a taken-back check, deleted checks.
- `state`: each `homeState` row and its precedence; `countsForPearls` at 7 days ±1 ms and at 119 / 120 s; `wishes`
  hides an unopened partner's ask; notches never fall after a delete; `logEntries` contains no topic data (assert on
  the serialised output).
- `room`: the full beat list for both lengths × four topic combinations; alternation; equal `limitOf` for both
  members; `again`; breather gating and "Tomorrow" across a daylight-saving change; ending strips `topics`.
- `text`: `softCheck` positives ("you never", "You're always") and negatives ("I never", "you and I always").
- `today`: each row and its precedence.
- `content`: counts, length limits, the banned words of 6.8, no exclamation marks in calm copy.

### 11.3 Build order

Types, logic and tests → `data.ts` → Half and Check (own mode end to end) → Room → Home → Prep, Log, Settings,
`todayItem` → art and motion → play script.

### 11.4 Assumptions and risks

| # | Assumption | If it does not hold |
|---|---|---|
| 1 | `useSealedPairs('us-raft-check.halves')` lists every pair, including `mine-only` and `theirs-only` | Mount one `useSealedPair` for each of the ten newest `own` checks |
| 2 | `giveThanks` resolves with the note's id, also offline | Store `id: 'given'`; the read-only state depends only on its presence |
| 3 | `moment` with a `key` on `raft-check.half` pays once per person per key | Rely on its per-day cap |
| 4 | `useDeal` accepts a past Monday as `DealRef.day` | Show no nudge from the kit; titles stand alone |
| 5 | `markSeen` through `SealedPairView` records that I opened the pair | Call `actions.markSeen()` in `onRevealed` |

- **Tone is the main risk.** Read every screen aloud. If a line sounds like a form or a therapist, cut it.
- **Honour system.** In a room session the phone's owner can type for the other. That is fine: either can take their
  own words out later, and nothing is signed that was not said in the room.
- **Courtesy, not security.** Halves and topics are shared documents hidden by the app until they open. Prep notes
  and drafts are truly private. Say this in the README.
- **Scope.** If time runs short, cut in this order: the facing layout (use upright cards), art detail on notches,
  "Another angle". Never cut the breather, take back, or the calm zone.

### 11.5 v1 versus later

**v1:** Quick and Standard; side by side and in our own time; private prep with the shared talk-later list; the
thank-you handover; topics with scaffold, say-back and breather; wishes for the week; assembled page, letters, log;
the paddle and its notches; `todayItem`; settings; all tests and the two-phone scenario.

**Later, in this order:** two phones live (4.12) · Long length with the deeper card and the care refresh · the
monthly "How does it feel?" sliders · a home widget with the partner's wish · Calendar events for the coming week
shown inside the `week` step, once the domain has an agenda contract · couple-written nudges · thank-yous signed by
either partner on one phone.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **3:** how to read `?for=`, `?edit=` and `?mode=` (`useNav().path` does not include them).
- **11.4:** removed the outdated remark that kit exports are stubs.
