# `us-tide-question` — Tide Question

Feature · size L · priority 1 · depends on `us-common-kit`, `us-seal-kit`, `us-prompt-kit`
Route `/f/us-tide-question` · collections `us-tide-question.days`, `.answers`, `.drafts`, `.guesses`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the kits this module
calls. Where a kit's own spec or `index.ts` differs from the signatures quoted here, the kit wins; section 11.2
lists every kit behaviour this spec relies on and what to do if one is missing.

---

## 1. Summary and fantasy

Once a day a question washes up on the Raft. Each partner answers it alone, in their own time, and tucks the
answer into a clamshell. When both clamshells are full they open together and the two answers sit side by side,
with easy ways to ask more and to show "I get it".

It is the routine anchor of Together: thirty seconds on a busy day, a real conversation on a slow one. It is
never a debt. Nothing expires, the first to answer can always send theirs ahead, and the only number the couple
ever sees is how many questions they have answered together, which only goes up.

---

## 2. Modes and two-player model

**Model: sealed pair, asynchronous.** One question per local day per Raft. Each partner writes alone; the two
answers are hidden from each other until both exist, then both become readable at the same moment. There is no
realtime mode and no ephemeral channel traffic in v1; live updates arrive through document sync (about a second
when both are online).

| Situation | What I see and can do |
|---|---|
| Nobody has answered | The question, a swap button, the answer input. |
| I answered first | My answer (editable, can be taken back), a closed clamshell for my partner with the line "Saved for when {name} surfaces", and **Send mine now**. |
| My partner answered first | Their closed clamshell with their one-word teaser if they left one, and my input. Sealing mine opens both. |
| Both answered, I have not looked | Two glowing clamshells and one button: **Open together**. |
| Opened | Both answers, a response tray under my partner's answer, one shared thread, star, save for later. |

**Partner away (the normal case).**

- I answer now; it waits, sealed, for as long as it takes. No timer, no expiry, no reminder to them from the app.
- **Send mine now** releases my answer immediately; my partner can read it before writing theirs.
- I can save a question for in person instead of typing, let a question drift quietly, or swap it.
- Yesterday's and older questions stay answerable in the washed-ashore tray and then in the driftwood pile.
- Solo value at any time: browse and search past pairs, star favourites, write in the thread, answer older
  questions, and (phase 2) write questions for my partner in the Ask Jar.

**Offline.** Reading cached days, writing, drafting and sealing all work offline and sync later. These
need the server and say so kindly when offline: creating the day's shared deal, swapping, editing or taking back
a sealed answer before it opens, and actually seeing the partner's answer. Send-mine-now is offered only while
online too, by choice: "sent" should mean sent.

**Not paired yet** (`usePartner() === null`). The feature opens and deals normally. Answers can be written and
sealed; the partner's clamshell reads "Waiting on the dock until your partner joins the Raft". Send-mine-now and
Wave are wrapped in `PartnerGate`.

**Two time zones.** A day is a calendar label (`'YYYY-MM-DD'`), not an instant. The partner whose calendar
reaches a date first deals that date's question. The other partner sees it as "today" when their own calendar
gets there, possibly with an answer already waiting. See 4.2.

---

## 3. Screens and flows

All screens render their own `Screen` from `@/core/ui`. Paths are inside the feature.

| Path | Screen |
|---|---|
| `/` | Home: today's question, lifetime count, washed-ashore tray, links |
| `/day/:dayId` | One day's question in whatever phase it is in |
| `/shore` | Full washed-ashore tray and the driftwood pile |
| `/history` | Opened pairs: search, filters, star |
| `/answer/:id`, `/milestone/:id` | Ref routes (the common kit links every ref as `/<kind>/<id>`): `/answer/<dayId>.<member>` → replace with `/day/:dayId` (`dayId` = the first 10 characters); `/milestone/…` → `/history`. Unknown paths → `/` |
| `/settings` | My delivery time, invitation, depth dial, topics |
| `/jar` | Ask Jar (phase 2) |

### 3.1 Home `/`

Purpose: answer today's question in one visit, and see what else is here without any sense of backlog.

Elements, top to bottom:

1. `Screen title="Tide Question"`, `actions`: History (`IconButton` label "Past questions"), Settings
   (`IconButton` label "Tide Question settings").
2. **Today panel**: the `DayView` component (3.2) for `day.today()`, embedded without its own header.
3. **Lifetime line**: the number in `font-display`, then "questions answered together". Hidden while the count
   is 0. Tapping opens `/history`.
4. **Early tide row** (only when a day doc with id later than my today exists and my partner has answered it):
   "{name} is already on tomorrow's question" with a chevron to `/day/:dayId`.
5. **Ready to open** (only when older days are in phase `ready`): one accent `Card` per day, newest first, max 3,
   "Two clamshells ready to open · {formatDay}".
6. **Washed ashore** `Section` (only when non-empty): up to 3 compact rows, newest first: date, first 60
   characters of the question, a state pill ("New for you", "Yours is tucked in", "Sent ahead", "{name} left
   one"). "See all" opens `/shore` when there are more than 3 or the driftwood pile is non-empty.
7. Footer link row: "Driftwood pile" (only if non-empty) and, in phase 2, "Ask Jar".

Flow on mount: `ensureDay(today)` (4.2). `today` comes from `useToday()`, which re-renders at midnight and when
the app returns to the foreground; when it changes, re-run `ensureDay`.

States:

- Loading (`useCollection(...).loading`, a few milliseconds): three `Skeleton` blocks shaped like the prompt
  card. Never a spinner for sync.
- First ever visit, zero day docs: the today panel plus a one-time intro `Card` above it: "One question a day.
  Answer whenever. They open together." with a "Got it" button (`useMySetting('us-tide-question.introSeen',
  false)`).
- Offline with no cached deal for today: the provisional deal (4.2) with `SyncWave pending` and the line "This
  one settles when you're back online. You can still write."
- Prompt content failed to load (the kit's lazy import rejected): `EmptyState icon="🌊" title="The tide's taking
  its time" body="We couldn't fetch today's question just now."` with a "Try again" action.

### 3.2 Day view `/day/:dayId` (also the today panel)

Purpose: everything about one question. It is one component, `DayView`, driven by a pure `phaseOf()` (4.4).

**Names in prompts.** `promptText` may hold the kit's `{partner}` and `{me}` tokens. On screen always run it
through `renderText(text, { me, partner })` for the person holding the phone. Anything written to a **shared**
place (ref titles, keepsake titles, talk-later text) uses the neutral form `renderText(text, { me: 'me',
partner: 'your partner' })`, because both partners will read it.

Common header area: the date (`formatDay`), a depth chip (Splash / Wade / Swim), and the kit's
`PromptCard prompt showWhy onSwap={swappable ? doSwap : undefined}`.

**Phase `fresh`** (nobody answered)

- `AnswerInput prompt value onChange` from the prompt kit, autosaving a private draft (600 ms debounce).
- The "say a bit more" line on choice forms is part of `AnswerInput` and lives inside its `AnswerValue`; this
  module adds no field of its own.
- Sticky footer: primary `Button` **Tuck it in** (disabled only while the value is empty, 4.5).
- Overflow `Menu` ("More"): **Save for in person**, **Let it drift**.
- Tapping Tuck it in opens the seal `Sheet`: a read-back of my answer, and, because I am first, an optional
  one-word teaser field ("Leave a one-word hint?", placeholder rotates, 4.6). Buttons: "Tuck it in" and "Keep
  writing".

**Phase `theirs-only`** (partner sealed, not sent ahead)

- A closed clamshell with the partner's `Avatar`, their teaser in quotes if present, and a rotating line such as
  "{name} left something in here for you."
- My input as in `fresh`, without the teaser step. Footer button: **Tuck it in and open**.
- No swap. Overflow menu: Save for in person, Let it drift.

**Phase `mine-only`** (I sealed, not sent ahead)

- My answer in a `Card` (rendered with `AnswerView`) with "Edit" and "Take it back" ghost buttons.
- The partner's empty clamshell and one rotating waiting line (4.6).
- Footer: **Send mine now** (secondary). Tapping opens a confirm sheet: "Send yours ahead? {name} can read it
  straight away, before adding theirs. It can't be re-sealed afterwards." Buttons "Send it" / "Keep it sealed".
- A ghost **Wave** button (once per question, 4.9).
- "Edit" and "Take it back" need a connection. If my partner's answer lands first, the kit refuses with
  `already-open`: toast "Too late to change, it's just opened." and show the day as it now is.
- Phase 2: the guess card (4.11).

**Phase `mine-sent`** (I sent ahead, partner has not answered)

- My answer, labelled "Sent ahead". "Take it back" stays; "Edit" is gone.
- Line: "{name} can read yours whenever they surface."
- `ThreadButton target={dayRef}` (my partner may reply before answering).

**Phase `theirs-sent`** (partner sent ahead, I have not answered)

- Their answer open (`AnswerView`), `ResponseTray` under it, `ThreadButton`.
- Below: my input with the heading "Add yours whenever you like" and the footer button **Tuck it in**.

**Phase `ready`** (both in, I have not opened)

- `SealedPairView` in its closed state and the footer button **Open together**.
- If the partner's body has not reached this phone yet (I sealed offline): the button is replaced by
  `SyncWave pending` and "The tide is bringing their answer in". This is the only place input waits on the
  network.
- Tapping Open together runs the reveal (4.8), then the view becomes `open`.

**Phase `open`**

Order on screen:

1. Reveal caption (one rotating line, 4.6) and, if `day.pearlDay` is set, a small `Currency kind="pearls"` chip
   with "Same-day answers".
2. Partner's answer `Card`: avatar, name, `AnswerView`. Directly under it
   `ResponseTray target={dayRef} by={partner.id} askMore={prompt.askMore} quiet={depth >= 3}`.
3. My answer `Card`: avatar, "You", `AnswerView`.
4. `ThreadButton target={dayRef}` showing the reply count; opens `ThreadSheet`.
5. Action row: Star (toggle, label "Keep this one"), `SaveForLaterButton target={dayRef} text={promptText}`,
   and an overflow `Menu` with "Take my answer back" (4.10).
6. If either side is an in-person answer: a "Saved for in person" card in that slot, and a "We talked about it"
   button that marks the talk-later item done.
7. Phase 2: guess results and the echo card.

A side whose answer was taken back shows a dashed empty card: for me "You took this one back. Fancy another
go?" with an "Answer again" button; for my partner's side simply "This side is empty now."

**Displaced answer note** (4.3): a dismissible `Card` above the prompt: "The tide settled on a different
question while you were away. What you wrote before is kept below." with an expandable "Set aside" block showing
the old question, my old answer and a "Copy" button.

**Stale draft note**: if my private draft belongs to a prompt that has since been swapped and contains text, a
chip row under the input: "The question changed. Keep what you wrote?" with "Use it" and "Clear".

**Not found**: `/day/:dayId` with no doc and `dayId !== today` shows `EmptyState icon="🐚" title="Nothing washed
up that day" action="Today's question"`.

### 3.3 Shore `/shore`

Two sections.

- **Washed ashore**: every day from the last 7 that still needs something from me or is waiting on my partner
  (4.4 shelf `ashore`), newest first. Row tap opens the day.
- **Driftwood pile**: older or drifted days, in two collapsed groups: "Still answerable" (I have not answered)
  and "Tucked away" (I answered; no count shown in the heading). 30 rows at a time with "Show more".

Row actions (swipe is not required; a trailing `IconButton` opens a `Menu`): "Let it drift" on ashore rows I
have not answered, "Bring it back" on rows I drifted.

Empty state: `EmptyState icon="🌊" title="The shore's clear" body="Anything you don't get to waits here. Nothing
ever expires."`

### 3.4 History `/history`

Purpose: reread, search, keep.

- `TextField` search (label "Search questions"), filter `Chip`s: All, Kept, In person.
- Rows, newest first, 30 per page with "Show more": date, question text (2 lines max), a star if kept, and a
  `PairSnippet` (one truncated line per partner, rendered by a row-level `useSealedPair`).
- Row tap opens `/day/:dayId`.

Search rules: trim; at least 2 characters; lower-case and strip diacritics on both sides; split the query on
whitespace; a day matches when every term is a substring of its haystack. The haystack is the question text,
`formatDay` of the date and the month name, plus both answers' text and labels, read
through the seal kit's `useSealedPairs(ANSWERS)`.

Empty states: no pairs yet: `EmptyState icon="🐚" title="Your first pair will land here" body="Answer today's
question and it opens as soon as you've both tucked one in."`; no search hits: "Nothing matches that. Try a
word from the question."

### 3.5 Settings `/settings`

- **My delivery time** (`Select`): "Whenever I open the app" (default) or a time in 30-minute steps. Help text:
  "This is when Home tells you a new question washed up. You can always open it earlier."
- **Daily invitation** (`Switch`, default on): "Show 'A new question washed up' on Home".
- **Depth**: the prompt kit's `DepthDial`, with the line "Daily questions stay at the gentler of your two
  settings."
- **Topics**: the prompt kit's `TopicSwitches`, with the line "Switch a subject off and it won't come up. Nobody
  sees which."
- A link to the "Bigger than an app" page (owned by the domain), plain text, no styling emphasis.

### 3.6 Home-screen widget (`Widget.tsx`)

A light card. It only reads; it never creates the day doc. State by priority:

| Condition | Text |
|---|---|
| Any day in phase `ready` | "Two clamshells ready to open" (accent) |
| Today `theirs-only` / `theirs-sent` | "{name} left an answer in today's clamshell" |
| Today `mine-only` / `mine-sent` | "Yours is tucked in" |
| Today `open` | "Opened today" and the lifetime count |
| Today not answered by me, invitation on, local time ≥ my delivery time | "A new question washed up" and the first 60 characters if the day doc exists |
| Otherwise | "Tide Question" and the lifetime count; before my delivery time, "Next one around {HH:mm}" |

Tap opens `/` (or `/day/:dayId` for the `ready` state).

### 3.7 Ask Jar `/jar` (phase 2) — see 4.13.

---

## 4. Rules and mechanics

Numbers in one place:

| Constant | Value |
|---|---|
| Swaps per day doc | 3 |
| Washed-ashore window | 7 days |
| Text answer length | 1 to 1000 characters; finish-the-sentence 1 to 200; optional note up to 280 |
| Teaser | one word, 1 to 16 characters |
| Draft autosave debounce | 600 ms |
| Same-day window for the Pearl | same local-day key, or sealed within 12 hours of each other |
| Swim spacing | no Swim prompt if any of the previous 3 day docs was Swim |
| History and driftwood page size | 30 |
| Day rollover | `useToday()` |
| Lifetime milestones | 10, 25, 50, 100, 200, 365, 500, 750, 1000 |

### 4.1 Vocabulary

- `dayId`: a `LocalDay` key from `day.today()` / `day.key(ts)`.
- **Mark**: a small public record in the day doc saying "this member has an answer in for prompt P" (5.1). Marks
  let every list, the widget and the reward rules work without reading sealed bodies.
- **Effective prompt**: the prompt a day is really about, from `resolveDay()` (4.3).
- **Pair id**: `pairIdOf(dayId, promptId) = dayId + '_' + part`, where `part` is the prompt id with every
  character outside `[A-Za-z0-9_-]` replaced by `-`. The seal kit accepts 1 to 40 characters and **no dots**, so a
  part over 26 characters keeps its head and gains a short hash. Including the prompt means answers to two
  different prompts can never unseal each other.
- **Attempt**: after a take-back of an opened or sent-ahead answer the kit closes that pair for its author, so a
  new answer goes to `attemptPairId(dayId, promptId, gen)` = the pair id plus `-r`, `-r2`, … (up to 35), and is
  sent ahead at once. `sidesOf()` reads both sides across attempts; a member's live side is their newest
  attempt that has not been taken back.
- Every `useSealedPair` call passes **`{ lapseHours: null }`**. The kit's default opens a lone answer by itself
  after 72 hours, which would break "nothing expires" and publish an answer nobody chose to send.

### 4.2 Dealing the day

`ensureDay(dayId)` runs on Home mount, on day rollover, and when `/day/:today` is opened directly, once the
prompt kit is ready (`useReady('daily')` / `prepare`) and the `.days` collection has loaded. `dealOne` already
respects the depth dial, topic switches, mutes and retired cards, and returns `null` when nothing fits: then write
nothing and show the "tide's taking its time" state with a link to the topic switches.

1. If the cached day doc exists and has a `promptId`: done.
2. If offline (`useConnection().online === false`): compute the deal locally with `chooseDeal` and show it as
   **provisional** (not written). Writing and sealing are allowed (4.3 reconciles later).
3. Online: `deal = chooseDeal(ctx)`; write `db.set(DAYS, dayId, newDay(deal), { ifRev: 0 })`.
   - Success: this phone dealt the day.
   - `ConflictError`: the other phone dealt first. Use theirs.
   - `OfflineError`: fall back to step 2.
4. If the doc exists without a `promptId` (created by an offline mark merge) fill it with
   `db.update(DAYS, dayId, fill)` where `fill` sets the deal fields from `resolveDay` if a mark exists, else from
   `chooseDeal`.
5. After 3 or 4, if `allowedForMe(prompt)` is false and the day is swappable (4.7), swap silently. If it is not
   swappable, show the question normally; the member can let it drift.

`chooseDeal(ctx)` is pure given its inputs (the dealer is passed in):

```ts
interface DealCtx {
  spaceId: string; dayId: LocalDay;
  days: TideDay[];                 // every cached day doc
  effectiveDepth: Depth;           // useDepthDial().effective
  apart: boolean;                  // TogetherProfile.apartMode
  dealOne(o: DealOptions): Prompt | null; allowedForMe(p: Prompt): boolean;
  // phase 2: customs: CustomPrompt[]; pickEcho
}
```

- `used` = every `promptId` in `days`, plus every id in any `passed` list.
- `maxDepth` = `min(effectiveDepth, 3)`. If any of the 3 day docs immediately before `dayId` has `depth === 3`,
  `maxDepth = min(maxDepth, 2)`. Dive (4) is never dealt here.
- For `salt` in `0..7`: `p = dealOne({ kind: 'daily', maxDepth, apart, forms: V1_FORMS, exclude: [...used],
  seed: spaceId + ':' + dayId + ':' + salt })`. Take the first `p` with `!used.has(p.id) && allowedForMe(p)`.
  If none of the 8 qualifies, take the last `p` that passed `allowedForMe`, else the last `p`.
- `V1_FORMS = ['text', 'pick-one', 'this-or-that', 'slider', 'emoji', 'finish']`. `pick-many` and `photo` are
  not dealt in v1.

Because the seed is the Raft and the day, two phones with the same history usually compute the same prompt, but
agreement is guaranteed only by the compare-and-set in step 3.

**Days nobody opens are never dealt.** No doc, no tray row, no debt.

**Future days.** A day doc whose id is later than my `day.today()` (my partner's calendar is ahead) is not listed
on my Home except through the "Early tide" row when it holds my partner's answer. It is fully usable from that
row or a notification link.

### 4.3 Which prompt a day is about

Swaps need the server; answers do not. An offline answer can therefore collide with a swap. One rule settles
every case: **the earliest answer pins the prompt.**

```ts
function resolveDay(d: TideDay): { promptId: string | undefined; displaced: MemberId[] } {
  const marks = Object.entries(d.answered ?? {}).filter(([, m]) => m != null)
    .sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : 1));
  if (marks.length === 0) return { promptId: d.promptId, displaced: [] };
  const pinned = marks[0][1].p;
  return { promptId: pinned, displaced: marks.filter(([, m]) => m.p !== pinned).map(([id]) => id) };
}
```

- If `resolveDay(d).promptId !== d.promptId`, any online phone repairs the doc with `db.update`, setting
  `promptId`, `promptText`, `form`, `depth` from the pinned prompt.
- If I am in `displaced`, my phone (only the author can do this) sets my old answer aside: copy
  `{ promptId, promptText, label, text, at }` of my old answer into my private draft doc as `setAside`, call
  `unsend()` on the old pair, and merge `answered[me]: null`. Then I see the pinned question with the displaced
  note (3.2). My partner never sees the displaced answer: it was sealed under a different pair id.
- Until that happens my partner's phone simply shows `mine-only` for the pinned prompt.

### 4.4 Phase and shelf (pure functions)

```ts
type Phase = 'fresh' | 'theirs-only' | 'theirs-sent' | 'mine-only' | 'mine-sent' | 'ready' | 'open';

function phaseOf(d: TideDay, me: MemberId, partner: MemberId | null): Phase {
  if (d.pairedAt) return d.seen?.[me] ? 'open' : 'ready';
  const p = resolveDay(d).promptId;
  const mine = d.answered?.[me]; const theirs = partner ? d.answered?.[partner] : null;
  const m = mine && mine.p === p ? mine : null; const t = theirs && theirs.p === p ? theirs : null;
  if (m && t) return 'ready';
  if (m) return m.early ? 'mine-sent' : 'mine-only';
  if (t) return t.early ? 'theirs-sent' : 'theirs-only';
  return 'fresh';
}
```

Once `pairedAt` is set the day stays `ready` / `open` for good, even if an answer is later taken back.

```ts
type Shelf = 'today' | 'early' | 'hidden' | 'ready' | 'ashore' | 'driftwood' | 'history';

function shelfOf(d: TideDay, me, partner, today: LocalDay, drifted: boolean): Shelf
```

Evaluate in this order:

1. `phase === 'open'` → `history`.
2. `phase === 'ready'` → `ready` (any age; if `d.day === today` it shows in the today panel instead).
3. `d.day > today` → `early` if phase is `theirs-only` or `theirs-sent`, else `hidden`.
4. `d.day === today` → `today`.
5. `drifted` and I have no mark → `driftwood`.
6. `age = day.diff(d.day, today)` (days since; `day.diff(a, b)` is b − a); `age <= 7` → `ashore`, else `driftwood`.

`drifted` comes from my private draft doc (5.3). Letting a question drift is silent and reversible, and my
partner's phone never learns of it.

Badging: the feature tile is badged only by real inbox items (4.9). Tray sizes are never shown as a red count,
and no surface counts how many questions my partner has not answered.

### 4.5 Answering

Answer body (the `T` of `useSealedPair<TideAnswer>`):

```ts
interface TideAnswer {
  v: 1; promptId: string;
  form: AnswerForm | 'in-person';
  value: AnswerValue | null;     // the prompt kit's AnswerInput value, its note included; null for in-person
  label: string;                 // human-readable copy at answer time, so history survives a reworded prompt
}
```

`AnswerValue` is the kit's tagged object, `{ form, … }`; import the type and never re-declare its fields. The
kit's input accepts longer text than this module does, so when a draft is over the limit say so under the input
("That's a little long: 1000 characters is the most.") instead of only disabling the button.

`labelOf(prompt, value)`: `pick-one` / `this-or-that` → the option text; `slider` → `"{value} / 100, toward
'{nearer side label}'"` (exactly 50 → `"right in the middle"`); `emoji` → the emoji; text forms → `''`. The
label lets history render even if a bundled prompt is later reworded.

`validateAnswer(prompt, value, note)`: text forms need at least one non-whitespace character and at most the
maximum; choice forms need an in-range index; slider needs an integer 0 to 100 (an untouched slider is not an
answer: the button stays disabled until the thumb moves or a stepper is tapped); emoji needs 1 to 3. There is
no minimum length beyond "not empty". Text is trimmed; inner line breaks are kept.

**Seal**, in this order (all plain writes, so it works offline):

1. `await pair.seal(body, teaser ? { teaser } : undefined)`.
2. `db.merge(DAYS, dayId, { answered: { [me]: { p: promptId, at: now(), on: day.today() } } })`.
3. Clear the draft's `value` and `teaser`.
4. `markSeen(promptId, 'us-tide-question')` (prompt kit).
5. Unless the day is already paired: `moment('question.answered', { about: answerRef(dayId, me), quiet: depth >=
   3 })`, with **no `key`** (section 7).
6. Notifications (4.9).
7. FX (section 8).

**Edit** (phase `mine-only` only, online): reopen the input prefilled, then `pair.editBeforeReveal(body)`. The
mark is unchanged.

**Take it back** before pairing: in `mine-only`, `pair.unsend()` (online); in `mine-sent`, `pair.removeMine()`,
because a sent answer is already open. Then merge `answered[me]: null`;
copy the body back into my draft so nothing is lost; `notify.clear` the gift I sent. Shells already granted
stay.

**Save for in person** (any phase where I have no answer): seals `{ form: 'in-person', value: null, label: '' }`
and adds `inPerson: true` to my mark, then `saveForLater(dayRef, promptText, 'in-person')`. It is a full answer
for pairing: my partner's answer opens, and my slot shows "Saved for in person". If both chose it the caption
reads "You both saved this one for in person."

**Let it drift** (I have no answer): set `drifted: true` in my private draft. Toast: "Set adrift. It's in the
driftwood pile if you want it back." No write touches any shared document.

### 4.6 Teaser and rotating lines

Teaser: offered only to the first answerer, only on a non-in-person answer. `cleanTeaser(s)`: trim; reject if it
contains whitespace or is longer than 16 characters; allowed characters are letters, digits, emoji, `'`, `-`,
`!`, `?`. Rejected input shows "One word, up to 16 characters". Empty is fine (no teaser).

Rotating lines are chosen with `rng(dayId + ':' + slot).pick(lines)` so both phones and every re-render agree.

### 4.7 Swap

A day is **swappable** when all hold: online; no non-null mark exists; `passed.length < 3`;
`source === 'pack'`; the day is today or on the `ashore` shelf.

`doSwap()`:

1. Deal `next` like 4.2 with `maxDepth = min(current maxDepth, day.depth)` (a swap never goes deeper), seed
   `spaceId + ':' + dayId + ':s' + (passed.length + 1) + ':' + salt`, and `used` including `passed` and the
   current id.
2. `db.update(DAYS, dayId, cur => (!cur || cur.promptId !== expectedOldId || hasMark(cur) ||
   cur.passed.length >= 3) ? undefined : { ...cur, ...dealFields(next), passed: [...cur.passed, cur.promptId] })`.
3. If the function aborted, do nothing; the screen already shows whatever is current.

Nothing records who swapped. The UI never reads `updatedBy` on a day doc. When the prompt changes under a
partner who has the screen open they get a toast: "The tide swapped in a different question."

When not swappable the button is hidden, except: offline shows it disabled-looking and tapping toasts "Swapping
needs a connection. This one will keep."; at 3 swaps it is replaced by the caption "That's today's last swap.
You can still save it for in person."

### 4.8 Pairing and the reveal

**Pairing** is the once-only bookkeeping when both answers are in. Any `DayView` that sees the kit's pair status
as `both` or `revealed` (or, for a phase-2 solo ask, the single needed answer) while `day.pairedAt` is unset
runs:

```ts
db.update(DAYS, dayId, cur => {
  if (!cur || cur.pairedAt) return undefined;
  const [a, b] = marksFor(cur);                       // the two effective marks, earlier first
  const candidate = earnsPearl(a, b) ? b.on : null;   // b is the later mark
  const taken = candidate && allDays.some(d => d.pearlDay === candidate);
  const quiet = cur.depth >= 3;                       // Swim pays nothing, so it must not use up the day's Pearl
  return { ...cur, pairedAt: now(), pearlDay: candidate && !taken && !quiet ? candidate : null };
});
```

- `earnsPearl(a, b) = a.on === b.on || Math.abs(a.at - b.at) <= 12 * 3600_000`. The 12-hour clause covers
  midnight straddles and partners in different time zones.
- At most one day doc carries a given `pearlDay`, so clearing a backlog in one sitting earns one Pearl.
- After the update succeeds (or on any later mount where `pairedAt` is under 48 hours old) call
  `moment('question.together', { about: dayRef, quiet: true })` for every pairing (stats only, section 7), and,
  when `pearlDay` is set, `moment('question.pair', { about: dayRef })`. The two share one mark in the kit, so
  a day counts once however many calls arrive. Guard repeats with a
  module-level `Set`.
- On `OfflineError`, retry when `useConnection().online` turns true.
- Lifetime count = number of day docs with `pairedAt`. It is derived, so it can never double count. If the count
  after pairing is in the milestone list, merge `milestone: n` into the day doc and call
  `moment('milestone.reached', { about: milestoneRef(n), text: n + ' questions answered together' })`.

**Reveal** (per phone, when that member taps Open together): `SealedPairView` plays the opening; in
`onRevealed`: `pair.markSeen()`, merge `seen: { [me]: now() }`, `notify.clear` my "ready" item, phase-2 reveal of
my guess, then FX. Each partner opens on their own phone in their own time; both answers open together on that
phone. If I am the second to answer and online, sealing goes straight to `ready` and auto-starts the opening
after 400 ms (I just pressed "Tuck it in and open").

### 4.9 Send mine now, Wave, notifications

**Send mine now**: only while online; offline, toast "That needs a connection. Your answer is still safely tucked
in." and write nothing (the kit would queue the write, but then "sent" would be untrue). Otherwise
`await pair.sendMineNow()`, merge `answered[me].early: true`, clear my earlier gift notification and send the
"sent ahead" one. It cannot be undone except by taking the answer back.

**Wave**: `sendWave('left-you-something', dayRef)` from the common kit (domain cap: 3 a day). Allowed once per
question per member; merge `answered[me].waved: true` after `sent` or `held-for-quiet-hours` only. Toasts: `sent` → "Waved."; `cap-reached` → "You're out of
waves for today."; `held-for-quiet-hours` → "It'll arrive when quiet hours end."; `too-soon` → "You waved about this a little while
ago."; `no-partner` cannot happen (the button is in `PartnerGate`) and is ignored.

**Notifications** (all `notify.partner`, class Gift, `feature: 'us-tide-question'`, `link: link('us-tide-question',
'/day/' + dayId)`):

| When | Title | Body | Key |
|---|---|---|---|
| I seal and my partner has no mark | "{me} tucked an answer into the clamshell" | teaser → `One-word hint: "{teaser}"`; none → "Add yours whenever. They open together." | `us-tide-question:in:{dayId}:{me}` |
| I seal and my partner already has a mark | "Both answers are in" | "Two clamshells ready to open." | `us-tide-question:ready:{dayId}` |
| I send mine now | "{me} sent their answer ahead" | "Read it any time." | `us-tide-question:ahead:{dayId}:{me}` |

Clearing: when I seal, clear the `in` item my partner sent me; when I open, clear `ready`; when I take an answer
back, clear my `in` / `ahead` item. In-person answers use the same rows.

The app itself never reminds anyone to answer. The **daily invitation** is addressed to oneself, and the
platform's `notify` only addresses the partner, so in v1 it is the Home widget state "A new question washed up"
from my delivery time onward (3.6), at most one a day, switchable off. See 11.4 for the push follow-up.

### 4.10 Star, keepsake, delete

- **Star**: merge `starred: { [me]: true }` or `{ [me]: null }`. A day is "kept" when any star is present.
- When a day becomes kept and `depth <= 2` and neither side is in-person and both bodies are present, the
  toggling phone calls `keep({ day: dayId, kind: 'answer', depth, title: neutral prompt text cut to 80, by: 'both', source: dayRef,
  sides: { [a]: sideLine(a), [b]: sideLine(b) } })`, where `sideLine` is the text or label truncated to 140
  characters. When the last star is removed it calls `unkeep(dayRef)`.
- Swim questions can be starred (they appear under "Kept" here) but are never sent to `keep()`, never echoed,
  and never quoted in a widget, notification or feed line.
- **Take my answer back** after opening: `confirmDialog({ title: 'Take your answer back?', body: "It disappears
  from both phones. {name}'s answer stays.", confirmLabel: 'Take it back', danger: true })`, then `pair.removeMine()` on the attempt
  that holds my answer (never `unsend()`, which refuses once a pair is open), merge
  `answered[me]: null`, and, if the day was kept, clear both stars and `unkeep(dayRef)`. The thread and any
  talk-later item stay. `pairedAt`, the count and rewards are unchanged. "Answer again" seals into
  the next attempt pair (4.1), calls `sendMineNow()` straight after so it is readable at once, and marks it
  `{ early: true, redo: true }`. It pays nothing and pairs nothing a second time.

### 4.11 Guess-first (phase 2)

Eligible when `prompt.guessable`, `form` is `pick-one`, `this-or-that` or `slider` (the kit's `compareGuess`
covers all three), a partner exists, I have a mark, I have
not opened, and my partner did not send ahead.

- The guess card appears in `mine-only` and in `ready` (above Open together): "Fancy a guess? What did {name}
  pick?" with one `Chip` per option and "Skip". One tap stores it; it can be changed until I open.
- Stored as a **private** doc `us-tide-question.guesses/{dayId}.{me}`; my phone calls `db.reveal` on it inside
  the reveal handler (retried on reconnect).
- In `open`: under my partner's answer, "You guessed {option}" plus the result; under mine, their guess once
  they have opened.
- Match → badge "In sync" and one rotating line. Miss → "A discovery" and one rotating line naming both options.
- No score, tally, percentage or history of guesses is stored or shown anywhere.

### 4.12 Echoes (phase 2)

- At deal time, the phone that wins the compare-and-set may attach `echoOf: oldDayId`. It does so only when no
  day doc in the previous 6 days has `echoOf`, choosing with
  `pickEcho(candidates, dayId, spaceId + ':' + dayId)` (candidates are `{ promptId, day }`).
- Candidate: `pairedAt` set; `depth <= 2`; `getPrompt(promptId)?.echoable`; both marks still present and neither
  in-person; at least 180 days old (the kit's own minimum); `echoedOn` unset or over 365 days ago. The dealing phone also merges
  `echoedOn: dayId` into the old day.
- The echo card shows on today's day view once I have a mark (or immediately in `open`): "A while back you two
  answered…", the old question, both old answers, and two buttons: "Still true" and "It's shifted".
  Votes merge into today's doc: `echoVotes: { [me]: 'still' | 'shifted' }`. Any vote shows a `ThreadButton` for
  the old day. No reward.

### 4.13 Ask Jar (phase 2)

- `/jar`: "Write a question" (`TextArea`, max 180), `WhoChips` limited to "for {name}" and "for us both", depth
  `Chip`s Splash / Wade (Swim only if the effective depth is 3 or more), six starter stems as tappable chips.
  Saved through `useCustomPrompts().add`.
- My unused questions are listed and removable. My partner's unused questions are not shown; if any exist I see
  only "There's something in the jar for you".
- Rotation: at deal time, if an unused custom prompt exists and neither of the previous 2 day docs has
  `source: 'custom'`, the oldest unused one is dealt (`source: 'custom'`, `custom: { by, for }`, form `text`,
  generic ask-more chips "Tell me more", "What's the story there?", "Since when?"), and `markSeen` records its
  use. Custom questions cannot be swapped.
- `for: 'both'` behaves like any sealed pair, with the caption "{name} wrote today's question".
- `for: <one member>` is a **solo ask**: only the recipient answers; the answer is sent ahead automatically;
  pairing happens on that one answer; it counts in the lifetime total; no Pearl. The asker's view shows the
  question, "Waiting in {name}'s tide" and, once answered, the answer with the `ResponseTray`.

---

## 5. Data model

No channels. All four collections are small and loaded whole. `.days` is the index every list reads.

### 5.1 `us-tide-question.days` — shared, id = `dayId`

```ts
interface TideDay {
  v: 1;
  day: LocalDay;                                   // = doc id
  promptId: string;                                // written ONLY with compare-and-set (create, swap, repair)
  promptText: string;                              // snapshot at deal time
  form: AnswerForm; depth: Depth;
  source: 'pack' | 'custom';
  custom?: { by: MemberId; for: Who };             // phase 2
  passed: string[];                                // prompt ids swapped away, max 3, never who
  answered: Partial<Record<MemberId, Mark | null>>;
  seen: Partial<Record<MemberId, number>>;         // when each member opened the reveal
  pairedAt?: number;                               // set once, compare-and-set
  pearlDay?: LocalDay | null;                      // set with pairedAt; unique across docs when non-null
  milestone?: number;
  starred: Partial<Record<MemberId, true | null>>;
  talkedAt?: number;                               // "We talked about it" for in-person answers
  echoOf?: string; echoedOn?: LocalDay;            // phase 2
  echoVotes?: Partial<Record<MemberId, 'still' | 'shifted'>>;
}
interface Mark {
  p: string; at: number; on: LocalDay; early?: true; inPerson?: true; waved?: true;
  redo?: true;                                     // written again after a take-back; lives in an attempt pair
}
```

Writes:

| Write | Operation |
|---|---|
| Create the day | `db.set(..., { ifRev: 0 })` |
| Swap, repair after displacement, fill a doc created by an offline merge | `db.update` (compare-and-set, retried) |
| Set `pairedAt` and `pearlDay` | `db.update` (compare-and-set, aborts if already set) |
| Marks, `seen`, `starred`, `milestone`, `talkedAt`, `echoVotes`, `echoedOn` | `db.merge` (nested keys per member, so partners never overwrite each other) |

A mark is removed by merging `null` (JSON merge patch). Roughly 0.5 KB per day; about 180 KB a year.

### 5.2 `us-tide-question.answers` — shared, sealed, written only through `us-seal-kit`

`useSealedPair<TideAnswer>('us-tide-question.answers', attemptPairId(dayId, promptId, gen), { lapseHours: null })`;
`useSealedPairs` for lists and search. The kit owns document ids
and the seal key inside this collection. Per the overview this is a courtesy seal; the platform now offers
server-side sealing (`WriteOpts.sealed`), and the kit decides which it uses. This module never reads or writes
these documents directly.

### 5.3 `us-tide-question.drafts` — **private** to its author, id = `{dayId}.{memberId}`

```ts
interface TideDraft {
  v: 1; day: LocalDay; promptId: string;
  value?: AnswerValue | null; teaser?: string | null;
  drifted?: true | null;
  setAside?: { promptId: string; promptText: string; label: string; text: string; at: number } | null;
}
```

Always create with `db.set(DRAFTS, id, data, { private: true })`; patch afterwards with `db.merge`. The helper
`writeDraft(dayId, patch)` checks `db.get` first so a merge can never create a non-private draft. Never
revealed. This module does not use the kit's `saveDraft`.

### 5.4 `us-tide-question.guesses` (phase 2) — **private** until its author opens the reveal, id = `{dayId}.{memberId}`

```ts
interface TideGuess { v: 1; day: LocalDay; promptId: string; guess: number; at: number }
```

Created private; `db.reveal` by the author in the reveal handler.

### 5.5 Settings and refs

- `useMySetting<string | null>('us-tide-question.deliverAt', null)` (`'HH:mm'`),
  `useMySetting<boolean>('us-tide-question.invite', true)`,
  `useMySetting<boolean>('us-tide-question.introSeen', false)`.
- Refs: `dayRef(dayId) = { module: 'us-tide-question', kind: 'day', id: dayId, title: promptText, emoji: '🐚' }`
  → `/day/:dayId`. `answerRef(dayId, member)` has `kind: 'answer'`, `id: dayId + '.' + member`, same route.
  `milestoneRef(n)` has `kind: 'milestone'`, `id: 'together-' + n` → `/history`.
- Kit data this module causes to be written: thread comments on `dayRef` (common kit), talk-later rows (seal
  kit), the seen log (prompt kit), keepsakes (common kit).

---

## 6. Content needed

### 6.1 Daily prompts (owned and shipped by `us-prompt-kit`)

This module consumes the kit's `daily` packs (420 prompts in v1; about 55% Splash, 35% Wade, 10% Swim). What
Tide Question needs from them:

- Form mix: about 40% `text`, 15% `finish`, 15% `pick-one`, 12% `this-or-that`, 10% `slider`, 8% `emoji`.
- Every prompt has 2 or 3 `askMore` chips written as things the reader would say.
- `guessable: true` on every `this-or-that` and most `pick-one` prompts; never on Swim.
- `echoable: true` on about a third, only at depth 1 or 2, only for tastes, hopes and memories (never for
  passing states such as today's mood).
- `pick-one` has 3 or 4 options; one option may be playful.
- Prompt ids are permanent: a reworded prompt keeps its id, a removed prompt stays resolvable by `getPrompt`.

Original examples in the expected shape (also used as this module's test fixtures in `fixtures.ts`):

| Depth | Form | Text | Options / slider ends | Ask-more chips |
|---|---|---|---|---|
| Splash | this-or-that | Tonight's ideal plan: blanket fort or night walk? | Blanket fort / Night walk | "What goes in the fort?" · "Where would we walk?" |
| Splash | pick-one | Which snack would you defend in court? | Something salty / Something sweet / Something crunchy / Whatever you're having | "Opening statement, please" · "Since when?" |
| Splash | emoji | Your day so far, in up to three emoji. | — | "Tell me about the middle one" · "What happened?" |
| Splash | text | If this week were a film, what would it be called? | — | "Who plays us?" · "How does it end?" |
| Wade | finish | A small thing you did lately that I noticed and never mentioned: ___ | — | "When was that?" · "Why did it stick?" |
| Wade | text | What smell takes you straight back somewhere, and where does it take you? | — | "Who was there?" · "When did you last smell it?" |
| Wade | slider | Right now, how full is your social battery? | Running on fumes / Fully charged | "What would top it up?" · "Quiet night, then?" |
| Wade | pick-one | Which would make this weekend feel most like a treat? | A slow morning / A little adventure / Good food, no dishes / Nothing planned at all | "What does that look like?" · "Shall we?" |
| Wade | finish | A place I'd love us to see someday is ___, because ___ | — | "What would we do first?" · "When did that idea start?" |
| Swim | text | Something you've been carrying lately that you'd like me to know about, even if nothing needs fixing. | — | "Would company or space help more?" · "Is there one small thing I can take off your plate?" |

### 6.2 This module's own copy (`copy.ts`, all freshly written)

`{name}` is the partner's display name. Tone: warm host, light otter humour, never a debt.

| Set | Quantity | Examples |
|---|---|---|
| Waiting lines (`mine-only`) | 12 | "Saved for when {name} surfaces." · "Tucked in. The tide will do the rest." · "Sealed with a paw print." · "Yours is snug. No rush on the other half." |
| Left-for-you lines (`theirs-only`) | 8 | "{name} left something in here for you." · "There's a clamshell with your name on it." · "{name} got here first. Yours opens them both." |
| Reveal captions | 10 | "Two clamshells, one tide." · "There you both are." · "Opened together." |
| Teaser placeholders | 12 | "pancakes" · "obviously" · "hmm" · "trains" · "yes!" |
| Milestone lines | 9 (one per milestone) | 10: "Ten questions deep." · 100: "One hundred questions answered together. The clams are impressed." · 365: "A year's worth of answers, whatever the calendar says." |
| Empty and error states | as listed in section 3 | — |
| In-sync lines (phase 2) | 8 | "In sync. Same wave." · "You called it." |
| Discovery lines (phase 2) | 8 | "A discovery: you guessed {guess}, {name} went with {pick}." · "Plot twist: {pick}." |
| Ask Jar starter stems (phase 2) | 16 | "What's a tiny thing that…" · "When did you last…" · "If we had a free Saturday…" · "What do you remember about the first time we…" |
| Echo framings (phase 2) | 6 | "A while back you two answered this. Still true?" · "Past-you had thoughts. Do they hold?" |

Copy rules: never "waiting on", "hasn't", "missed", "streak" or a count of unanswered questions; "clamshell" for
the sealed pair, never "shell" (that word is the currency); Swim screens use the plain captions only, no jokes.

---

## 7. Rewards, notifications, activity-feed moments, stats

All rewards, feed lines and stats go through `moment()` from `us-common-kit`; this module never calls `rewards`
or `activity` directly and never shows a reward amount of its own (the economy's toast does).

| Event | Call | Table value (tunable in the kit) | Idempotency |
|---|---|---|---|
| I seal an answer to a question for the first time | `moment('question.answered', { about: answerRef, quiet })` | 3 Shells to me, 2 Bond XP, no feed line | the first answer each local day, per member (the kit's `perDay: 1`). A `key` would skip that cap, so pass none |
| Any pair completes | `moment('question.together', { about: dayRef, quiet: true })` | no reward, no feed line; adds 1 to the Raft counter `questionsTogether` | one per day doc |
| A pair completes and `pearlDay` is set | `moment('question.pair', { about: dayRef })` | 1 Pearl, 5 Bond XP, feed "Answered today's Tide Question together" | one per day doc; one `pearlDay` per calendar day |
| Lifetime milestone | `moment('milestone.reached', { about: milestoneRef, text })` | per the moments table | one per milestone |

- `quiet` is true for Swim answers. In the kit that means nothing is paid and nothing is posted: deep answers
  are never bought. A Swim pair never gets a `pearlDay`, so another question that day can still earn the Pearl.
  `question.together` still counts it. This module shows no reward UI on Swim.
- Taking back and re-answering never pays twice. In-person answers pay like any other.
- Feed lines never contain question or answer text.
- Notifications: the three Gift rows in 4.9, plus waves through the common kit. No nudges, no reminders.
- Stats: inside this module the lifetime count is derived from `.days`. For the Almanac, `question.together` is a
  stats-only moment kind in the common kit's table (counter `questionsTogether`). As a
  declared shared read contract, other `us-` modules may instead count `us-tide-question.days` docs that have
  `pairedAt`. Nothing is tracked or shown per person. Streak helpers are not used.

---

## 8. Juice and delight

- **Tuck in**: the answer card shrinks and slides into my clamshell, which closes with a soft clack:
  `sfx.play('place')`, `haptics.light()`, 350 ms.
- **Swap**: the prompt card washes out to the left under a foam line and the new one washes in:
  `sfx.play('splash', { volume: 0.5 })`, 300 ms.
- **Partner seals while I watch**: their clamshell wobbles shut and glows; `sfx.play('notify')`.
- **Reveal**: owned by `SealedPairView` (both clamshells open together, sound and haptics). This module adds, in
  `onRevealed`: `celebrate('pearls')` when `pearlDay` is set and depth is under 3; `celebrate('stars')` and the
  milestone line when `milestone` is set; the lifetime number ticks up by one with a small squash.
- **Otter cameos**: each clamshell has its owner's `OtterAvatar` peeking over the rim (`mood` sleepy on an empty
  partner clamshell, happy once open). While I type, my otter holds a pencil stub (an SVG overlay in this
  module). On a milestone both otters hold paws under the number.
- **In sync** (phase 2): a single ripple ring passes through both answers; `sfx.play('match')`.
- **Swim**: no confetti, no ripple, no cameo props; the kit reveal at reduced volume (`labels` unchanged).
- Everything goes through `@/core/fx`, so device sound, haptics and reduced-motion preferences apply.

---

## 9. Accessibility and settings

- Every clamshell is a real `<button>` or has a real button beside it, with labels such as "Your answer, sealed"
  and "{name}'s answer, sealed, hint: pancakes".
- After the reveal, focus moves to the heading of the partner's answer, and an `aria-live="polite"` region
  announces "Both answers are open."
- Reduced motion (`useReducedMotion()`): tuck-in, swap and reveal become 150 ms cross-fades; no particles.
- The slider form has stepper buttons (from the kit's `AnswerInput`); choice forms are radio groups.
- Colour is never the only signal: phases carry text pills and icons; partner colours are paired with names.
- Text scales to 200% without clipping; prompt text wraps and never truncates on the day view.
- The sticky footer respects `useKeyboardInset()` so the primary button stays above the keyboard.
- Touch targets are at least 44 px; no gesture is required anywhere (every swipe has a menu equivalent).
- Settings (3.5): my delivery time, daily invitation on or off, depth dial. Sound and haptics follow device
  preferences; there is no separate toggle here.

---

## 10. Acceptance checklist

1. Opening the feature on a new local day creates exactly one day doc with `ifRev: 0`; when both phones open at
   the same moment both end up showing the same question.
2. The dealt prompt is never deeper than the effective depth dial, never Dive, never Swim within 3 day docs of
   another Swim, and never one already present in any day doc.
3. All six v1 answer forms can be answered, sealed, revealed and reread from History; a one-word or one-emoji
   answer is accepted; an empty answer keeps the button disabled.
4. A draft survives reload and device change and is never visible on the partner's phone.
5. **Two-phone scenario**: A answers with the teaser "pancakes". B sees a closed clamshell with that hint and
   cannot see A's answer. B answers; B's phone opens both answers. A's phone shows "Two clamshells ready to
   open", A taps Open together and sees both. Both phones then show the lifetime count at 1.
6. A taps a response chip under B's answer; it appears in the thread on B's phone, and B can reply.
7. Send mine now: with only A answered, A sends ahead; B can read A's answer and respond before answering; B's
   later answer is visible to A at once and the day pairs.
8. Swap: with no answers, swapping changes the question on both phones, nothing shows who swapped, the fourth
   swap is refused with the friendly caption, and swap is unavailable once anyone has answered.
9. Simultaneous swap taps from both phones result in exactly one swap.
10. A answers offline while B swaps and answers the new question: after A reconnects, the earlier answer pins the
    prompt, the later one is set aside privately for its author, and neither partner ever sees an answer to a
    question they did not answer.
11. Yesterday's unanswered question appears under Washed ashore; an 8-day-old one appears in the driftwood pile;
    both can still be answered and paired. A day on which nobody opened the app has no entry anywhere.
12. Let it drift moves a question to my driftwood pile without any change on the partner's phone; Bring it back
    restores it.
13. Save for in person seals an in-person answer, adds a talk-later item, lets the partner's answer open, and
    "We talked about it" marks the item done.
14. Rewards: a first seal calls `moment('question.answered')` and pays at most once per member per day; a
    same-day pair calls `moment('question.pair')` once; pairing three backlog questions in one day yields one
    `pearlDay`; Swim pairs pay nothing, show no celebration and leave `pearlDay` null.
15. Starring a Splash or Wade pair creates a keepsake and unstarring removes it; starring a Swim pair never
    calls `keep()`.
16. Taking an answer back removes it from both phones, leaves the partner's answer and the lifetime count
    intact, and removes any keepsake. "Answer again" works, more than once, and is readable at once.
    A sealed answer left alone for a week is still sealed.
17. History lists opened pairs newest first, search finds a pair by a word in its question, and the Kept filter
    works.
18. The widget shows the right line for each state in 3.6, respects the delivery time and the invitation
    switch, and never writes.
19. Unpaired Raft: the feature works solo, and send-mine-now and Wave are gated.
20. No copy anywhere says who swapped, counts a partner's unanswered questions, or uses "streak"; both themes
    render correctly at 360 px with no horizontal scroll; `node scripts/check.mjs us-tide-question` and
    `node scripts/play.mjs us-tide-question` pass.

---

## 11. Build notes

### 11.1 Size and files

L: about 2,300 lines for v1.

| File | Contents | Lines (approx.) |
|---|---|---|
| `feature.ts` | Manifest: id `us-tide-question`, title "Tide Question", tagline "One question a day, opened together", icon 🐚, `order: 30`, `needsPartner: false`, `widget` | 20 |
| `App.tsx` | Router over `useNav().match`, rollover watcher | 90 |
| `model.ts` | Types, collection names, `pairIdOf`, refs, constants | 120 |
| `logic.ts` | `resolveDay`, `phaseOf`, `shelfOf`, `earnsPearl`, `marksFor`, `cleanTeaser`, `validateAnswer`, `labelOf`, `togetherCount`, `milestoneFor`, `searchDays`, `widgetState` (all pure) | 320 |
| `deal.ts` | `chooseDeal`, `nextSwap` (pure, dealer injected) | 140 |
| `store.ts` | `ensureDay`, `doSwap`, `sealAnswer`, `takeBack`, `sendNow`, `pairUp`, `repairDay`, `setAside`, `writeDraft`, star and keepsake, notifications | 420 |
| `useDay.ts` | Hook joining the day doc, my draft, `useSealedPair`, the prompt and the phase | 150 |
| `DayView.tsx` and `phases/*.tsx` | One small component per phase, seal sheet, notes | 520 |
| `Home.tsx`, `Shore.tsx`, `History.tsx`, `Settings.tsx` | Screens | 380 |
| `Widget.tsx` | Home card | 60 |
| `copy.ts`, `fixtures.ts` | Line sets, test prompts | 140 |
| `logic.test.ts`, `deal.test.ts`, `store.test.ts` | Unit tests | (not counted) |
| `e2e.play.mjs`, `README.md` | Two-phone run, notes | — |

### 11.2 Kit behaviour this spec relies on

Check each against the kit's `index.ts` before building. If one is missing, write
`docs/requests/us-tide-question--<topic>.md` and use the stated fallback inside this module's folder.

All of these are confirmed in the kits' code.

| Kit | Behaviour |
|---|---|
| seal | Pair ids are 1 to 40 characters of `[A-Za-z0-9_-]`. `seal`, `sendMineNow` and `removeMine` are plain writes that queue offline; `editBeforeReveal` and `unsend` need the server and throw `SealError` (`offline`, `already-open`, …) |
| seal | `theirs.teaser` is readable while sealed. The kit's `TeaserField` allows 24 characters; this module keeps its own 16 through `cleanTeaser` |
| seal | `useSealedPairs(collection)` returns every pair, for lists and search. `markTalked(id)` finishes a talk-later item |
| prompt | `dealOne` is deterministic for a seed and state and may return `null`; `getPrompt` resolves every id ever shipped. If it returns `undefined`, render from `promptText` and `label` |
| common | Rows exist for all four moments used here. `keep()` is idempotent per source and refuses `answer` without `depth` 1 or 2 |

### 11.3 Pure logic that must have unit tests

- `resolveDay`: no marks; one mark; two marks same prompt; two marks different prompts (earlier pins); equal
  timestamps (member id tie-break); pin flips when the earlier mark is removed.
- `phaseOf`: all seven phases; `pairedAt` with a removed mark stays `ready` / `open`; unpaired Raft.
- `shelfOf`: today, age 1, 7, 8; drifted; future with and without a partner mark; ready at any age.
- `pairIdOf` and `attemptPairId`: at most 40 legal characters for every bundled prompt id; no collisions.
- `earnsPearl` and the `pearlDay` rules (unique per day, never on Swim): same key, 11 h 59 min apart across midnight, 12 h 1 min
  apart, different time zones.
- `chooseDeal`: skips used ids, respects `maxDepth`, applies the Swim spacing rule, falls back after 8 salts,
  identical output for identical input.
- `nextSwap`: never deeper, never a passed id, refuses at 3.
- `cleanTeaser`, `validateAnswer`, `labelOf` (slider at 0, 50, 100).
- `searchDays`, `togetherCount`, `milestoneFor`, `widgetState` (every row of 3.6, delivery time before and
  after).

`e2e.play.mjs` covers checklist items 5, 6, 7 and 8 with screenshots of `theirs-only`, `ready` and `open`.

### 11.4 Risks and notes

- **Kits land in parallel.** Build `model.ts`, `logic.ts`, `deal.ts` and their tests first; they need no kit.
- **Privacy of drafts** depends on always creating with `private: true` (5.3). Test it in the two-phone run.
- **Clock skew** affects only the order of two offline marks; the tie-break keeps both phones consistent.
- **Two pairings on different docs at the same instant** could both claim one `pearlDay`. Accepted; the
  platform's daily cap bounds it.
- **Self-addressed invitation.** `notify` only addresses the partner. File a request for a scheduled
  self-notification so the invitation can become a push later; until then the widget is the invitation.
- **Presence.** If the platform allows a coarser location, ask it to report "in Together" while this feature is
  open; no presence is shown inside the feature.
- **Growth.** `.days` and `.answers` are loaded whole (about 1,100 small docs a year). Shard by year if a Raft
  passes five years.

### 11.5 v1 versus later

**v1 (must ship):** daily deal with compare-and-set; the six forms; drafts; seal, teaser and reveal; send mine
now; swap; the pin and set-aside rule; save for in person; let it drift; washed-ashore tray and driftwood pile;
response tray and thread; star and keepsake; take back; History with search; settings; widget; rewards,
notifications and the lifetime count with milestones.

**Phase 2 (same module, after v1 is green, in this order):** guess-first (4.11), Ask Jar (4.13), echoes (4.12).

**Later:** photo and pick-many answers; answer-text search if the kit reader is missing; a synced reveal when
both phones are on the day view at once; push delivery of the daily invitation; sharding by year; exporting a
year of answers as a keepsake page.

### Changes (critic pass, for anyone already building)

- **Rewards:** drop `key` from `moment('question.answered')`: a key skips the kit's cap of one paid answer a day (7).
- **`pearlDay` is null on Swim** (`pearlDayFor` needs a depth check), so a Swim pair does not use up the Pearl (4.8).
- Pair ids, attempt pairs, `redo` and `lapseHours: null` are written down as built (4.1, 4.10, 5.1).
- New ref routes `/answer/:id` and `/milestone/:id` (3). `TopicSwitches` in settings (3.5).
- The answer note lives in the kit's `AnswerValue`, not in a field of ours (3.2, 4.5, 5.3).
- `too-soon` waves have a toast (4.9). Phase 2: guesses include sliders; echoes start at 180 days (4.11, 4.12).
