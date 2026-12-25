# Reed Notes (`pet-journal`)

Feature · size L · priority 2 · domain: the Cove · route `/f/pet-journal`
Declared kits: `pet-otter-kit`, `pet-cove-kit`. Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit` (`rng` only), `@/core/services`, `@/core/nav`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Where a kit's own spec or code names a call differently, the kit wins; the rules here still hold.

Scope labels used throughout: **[v1]** must ship; **[S2]** is stage 2 of the same module, specified here and built only after v1 passes its checks. Section 11.5 has the full split.

Nothing in this module is medical, therapeutic or diagnostic. It is a notebook with good questions in it.

---

## 1. Summary and fantasy

Above the tideline there is a sun-warmed bed of reeds where your otter likes to sit and think. Reed Notes is a small private notebook kept there. You pick a question, answer it in one to three short lines, press the page, and a new reed grows in your bed. There is never a blank page unless you ask for one.

It is made for two in a way a normal journal is not. Your pages are yours, and any single one can be handed to your partner, who can answer it with a gesture, a line or a "tell me more". Once a week each of you writes **Three Good Tides**: three good things and why, one of them about the other person. The two sets are sealed and open together, so for a minute a week you both find out what the other one noticed about you.

**First thirty seconds.** Your otter is on the Couch among the reeds with three questions beside it, chosen for this time of day. Tap one, type a single line, press the page: it folds, slides between the reeds, a reed springs up where it landed, and Warmth arrives. **After a month.** The reed bed is thick with your own pages, there are four opened Good Tides to dip a paw into, and the questions still do not repeat.

---

## 2. Modes and two-player model

**Model: a private solo notebook, consented per-page sharing, and one weekly sealed pair.** Everything is asynchronous. There are no live sessions, channels or turns.

| Situation | What I see | What my partner sees |
|---|---|---|
| I write a page | My page in my reed bed, `CareToast` | Nothing. No document of mine reaches their phone, and presence reads "in the Cove". |
| I turn a page's dial to *Shown* | The page marked "Shown to {partner}", with their replies under it | The page in "Left for you", with a reply tray. One inbox item. |
| I take a shown page back | The page, private again, their replies kept privately under it | The page is gone. If it is open, the screen turns into the neutral state (3.6). Nothing says anything was removed. |
| I seal my Three Good Tides first | "Tucked in the reeds until both sets are in, or until {time tomorrow}." | "{me} has set out three good tides. Yours open both." The content is locked by the server. |
| My partner writes theirs too | Both sets open at once, on both phones, with the reveal. One Pearl for the two of us. | Same |
| 24 hours pass and only mine is in | Mine open by themselves; my week is complete | They can read mine now, and still add theirs, which joins straight away and still brings the Pearl |
| Pebble Flip [S2] | All private. I may ask my partner for one card only. | Only the wording I chose to send, and one field to answer it |

**Partner offline or away.** Nothing in my own flow depends on them. Shares, replies and sealed sets queue in the SDK and arrive on reconnect. A sealed set never waits longer than a day.

**Partner has not joined** (`usePartner() === null`). Everything works solo. The dial is replaced by "Sharing switches on when your partner joins the Raft." Good Tides are saved as *just for me* and are never opened retroactively.

**I am offline.** Writing, editing, deleting, sealing, sharing and replying are optimistic writes and all work. Only opening my own set by timeout needs the server (`db.reveal`); it is retried when the connection returns.

**Absence rules (hard requirements):**

- No screen, count, badge or line says or implies that a partner has not written, has written privately, or has not read something.
- No read receipts in either direction. The author of a shown page learns only about a reply.
- A set kept *just for me* looks to the partner exactly like no set.
- `useCovePresence()` is called once at the root. The module publishes no other presence.
- The module never analyses what is written: no keyword scan, no sentiment, no word counts, no totals of pages.

**Deliberate narrowing of the sharing dial.** The dial here offers two stops, *Just me* and *Shown* (`allow={['me', 'full']}`). The middle stop, *Sky*, would tell a partner that a private page was written, which is precisely what the Cove's presence rule hides. For the same reason every `logCare` call of this module uses `share: 'me'`, whatever the page's own dial says.

**Pages are shown one at a time, on purpose.** A new page always saves at *Just me*. Sharing is a second, separate act on the saved page. The stored category default (`useShareDefault('journal')`) is ignored, following the journal row of the privacy table in `docs/specs/meta/meta-settings.md`: text is never shared automatically.

---

## 3. Screens and flows

Routes are inside the feature (`useNav()`); each is restorable by reload. An unknown path renders Home with `nav.go('/', { replace: true })`.

| Route | Screen | Scope |
|---|---|---|
| `/` | Home: the Couch | v1 |
| `/shelves/:shelf` | One prompt shelf | v1 |
| `/write/:promptId` | Answer a prompt | v1 |
| `/free` | Free page | v1 |
| `/one` | One good tide (a single line, any day) | v1 |
| `/page/:pageId` (optional `?saved=1`) | A page: owner, partner or neutral view | v1 |
| `/page/:pageId/edit` | Edit a page | v1 |
| `/bed` (optional `?m=YYYY-MM`, `?d=YYYY-MM-DD`, `?tag=`, `?view=list`) | The reed bed: calendar and list of my pages | v1 |
| `/tides` | Three Good Tides: this week and past weeks | v1 |
| `/tides/write` | Write this week's set | v1 |
| `/tides/:round` | One week, opened or sealed | v1 |
| `/left` (optional `?tab=mine`) | Shown pages: "From {partner}" and "From me" | v1 |
| `/settings` | Settings | v1 |
| `/rinse` | Rinse, the evening three lines | S2 |
| `/pebble/new`, `/pebble/:id` | Pebble Flip | S2 |
| `/ask/:id` | Answer my partner's friend's-eye card | S2 |

Match `/tides/write` before `/tides/:round`.

### 3.0 Deep links

Entry links target `/` with query parameters; Home redirects with `replace: true`.

| Parameter | Effect |
|---|---|
| `new=1` | → `/free` |
| `tool=prompt` + optional `shelf=<id>` or `id=<promptId>` | `id` valid → `/write/:id`; `shelf` valid → `/shelves/:shelf`; else Home |
| `tool=gratitude` | A set is open to me (`pickRound`, 4.4) → `/tides/write`; otherwise → `/one`, so a gratitude goal can always be completed |
| `tool=one` | → `/one` |
| `tool=rinse`, `tool=pebble` | [S2] → `/rinse`, `/pebble/new`. Before stage 2: Home |
| `item=<careItemId>` | Passed to `logCare` as `refId`, so a Forage goal counts as done |
| `from=<module id>` or `from=<encoded /f/… path>` | Where "Done" returns |

`from` and `item` are **carried** in the query of every composer route and of `/page/:id?saved=1` by one helper, `carry`. `parseFrom` accepts a module id or a path beginning `/f/<module-id>`; anything else is dropped silently. Without `from`, "Done" goes Home. (`pet-goals` already links to `/?new=1` and `/?tool=gratitude`.)

### 3.1 Home: the Couch (`/`)

Purpose: be writing within one tap; see what my partner chose to leave. Top to bottom:

1. `Screen` title "Reed Notes". Header actions: "The reed bed" (`/bed`) and "Settings".
2. **The Couch**: an SVG reed bank with `<Otter memberId={me.id} pose="write" face="thoughtful" size={132} />` (the kit falls back to `sit` until `write` is drawn). Behind it stand this month's reeds (`ReedBed`, 4.8). Tapping the otter plays one `playOtterCall('hum')`.
3. **Three questions**: heading by part of day ("A question for the morning" / "…the afternoon" / "…the evening"), then three prompt cards (4.2). Each card: shelf glyph, question in `font-display`, and a length hint "one line", "two short lines" or "three short lines". Tap → `/write/:id`. Under them a ghost button "Three others".
4. **Left for you** (only when something exists): shown pages newer than `seenLeftAt`, up to three, as folded-leaf cards "A page from {partner}" with its day; a waiting friend's-eye ask [S2]; a passed question [S2]. Below: text link "Everything shared" → `/left`. This is the module's own tray; the Float's tray holds gifts only.
5. **Three Good Tides card**, by round state (4.5):

| State | Card |
|---|---|
| never set up | "Once a week: three good things, one of them about {partner}." Button "Start" |
| a set is open to me, nothing from partner | "Your three good tides are open." Button "Write them" |
| partner's set is sealed | "{partner} has set out three good tides. Yours open both." Button "Write mine" |
| partner's set is open, none of mine | "{partner}'s three good tides are open." Buttons "Read" and "Add mine" |
| mine sealed, or `settling` (4.5) | "Yours are tucked in the reeds until {formatClock} tomorrow, or sooner." Tap opens the round |
| both open, reveal not seen by me | Accent card "Both sets are open." Button "Look" |
| nothing due | One quiet row: "Next one opens {weekday}." |

6. **Shelves**: seven tiles in two columns (glyph, name, one-line blurb), then the row "A free page" and the row "One good tide". [S2] adds "Rinse" and "Pebble Flip".

**Quiet days.** When `useLowTide().on` or `useWarmth().gentleDay` is true, the three questions are one-liners from the settle and night shelves and the heading reads "Something small, if you like." No reason is given and nothing about it is stored or shared.

Loading: cached data renders at once, no spinner. The first ever visit is not a tutorial; the only addition is one line under the otter: "Your pages stay on your side unless you hand one over." It disappears once I have any page.

### 3.2 Shelf (`/shelves/:shelf`)

Title is the shelf name, subtitle its blurb. A list of its questions as `ListRow`s, unanswered first in a stable shuffled order seeded by my id and the current month, then answered ones with "last answered {formatDay}". Header action "Pick one for me" opens a random unanswered question. The settle shelf ends with one static row: "For rough moments, Still Water keeps a shelf called In the Lee." → `nav.open('pet-calm', '/?shelf=lee&from=pet-journal')`, hidden when `pet-calm` is not registered. No empty state is possible (content is bundled).

### 3.3 Answer a prompt (`/write/:promptId`)

- The question in large `font-display`; under it one to three single-paragraph `TextArea`s that grow (one per `lines`), each with its lead as placeholder. Limit 280 characters per line, counter from 240. Return moves to the next line; on the last line it inserts nothing and closes the keyboard.
- Text button "There's more" adds one free field under the lines (4,000 characters).
- Row "Tags" (collapsed) with the tag picker (4.3).
- Text button "A different question" swaps to another from the same shelf; what I typed is kept when the line count allows (line *i* moves to line *i*, extra text goes to the free field).
- Sticky footer: primary "Press the page", disabled until any field has a non-space character. One filled line is a finished page.
- Unknown `promptId`: `EmptyState` "That question has drifted off." with a button to Home.

### 3.4 Free page (`/free`) and One good tide (`/one`)

**Free page.** Optional title (60 characters), body (8,000 characters, counter from 7,500), tags. Placeholder rotates daily from six openers ("Start anywhere. The middle is fine."). Footer "Press the page".

**One good tide.** One field, 140 characters: "One good thing from today." Second optional field, 140: "Because…". Footer "Keep it". It is available any day and never prompted. On my Good Tides day these lines are offered as ready-made starting points (3.7).

**All composers.** The draft is saved 400 ms after the last keystroke with `idb-keyval` under `pet-journal.draft.<memberId>.<composer>` (`composer` = `free`, `one`, `tides`, `rinse` or the prompt id), restored on return, removed on save. Leaving with text shows no warning; Home shows a row "A page you started" for the newest draft with "Carry on" and "Let it go". Drafts older than 30 days are deleted on open. Drafts stay on this device.

### 3.5 The save moment

1. The page is written locally and the route is replaced by `/page/:id?saved=1`.
2. The page folds in half, slides down between the reeds, and one reed grows (900 ms). Reduced motion: the reed is simply there.
3. `logCare` runs (4.1); `CareToast` appears through `useCareToast()`.
4. A closing line from the bank (6.4), and the footer: primary "Done", secondary "Another".

The toast's Undo reverses the care entry only. It never deletes writing.

### 3.6 A page (`/page/:pageId`)

Role is resolved from data: found among my pages → owner view; else `pet-journal.shown/{pageId}` exists → partner view; else **neutral**: `EmptyState` "Nothing here right now", body "Pages that are shown to you turn up in Left for you.", button "Back". My page's month comes from `idTime(pageId)`; also check the neighbouring month (local midnight versus server time).

**Owner view.** Day, shelf glyph, question, answers, tags. Actions in a `Menu`: Edit, Delete. Below, the card **Who can read this**:

- `ShareDial category="journal" allow={['me','full']} value={…}`.
- Turning to *Shown* opens a `Sheet` "What {partner} will see" rendering the exact partner component, with "Tags and the time of day stay with you." Buttons "Show it" and "Keep it to myself" (the dial returns). There is no confirm in the other direction.
- When shown: partner's replies, each with an answer field for asks (280 characters), a chip "I'll tell you in person", and a small "Thanks" paw.
- "Kept from {partner}": replies folded in when a page was taken back. Only I see these.

**Partner view.** "From {partner}", the day, question and answers, then the **reply tray** (4.7). Nothing links to other pages of theirs. If the shown document disappears while open, the view becomes neutral on the next render and any reply being typed is dropped.

**Edit** uses the same composer, prefilled, at any time. A shown page updates for the partner in the same batch, with no new notification. **Delete** asks once: "Let this page go? It can't be fished back out."

### 3.7 Three Good Tides

**Setup** (first visit; also in Settings): "Which day suits you?" seven weekday chips, preselected Sunday. If my partner has chosen, a first chip reads "Same as {partner}: {weekday}" and is preselected, with the helper "Same day makes the reveal quicker. Any day works." Writing can start at once.

**Write (`/tides/write`).** Three cards on one scrolling screen:

1. "Something good" + "Because…"
2. "Something else, any size" + "Because…"
3. "Something about {partner}" + "Because…" (pale coral, a small paw mark)

Each thing up to 200 characters, each "because" up to 200 and optional. A row **From your week** lists my *One good tide* lines from the last seven days as chips; tapping one fills the first empty of cards 1 and 2. Under card 3, "Need a nudge?" cycles 12 starters (6.5).

Footer: primary **"Tuck them in"**, enabled when card 3 and at least one other card have text. Helper above it: "They open when both sets are in, or a day from now. {partner} can read them then." Secondary text button **"Keep this one just for me"**, enabled when any card has text. Not paired: only the second, as the primary, and card 3 reads "Someone who was good to you".

**A round (`/tides/:round`).**

- *Sealed, mine*: my own set readable and editable, the line "Tucked in until {time}", and buttons "Edit", "Take them out" (deletes; I may write again).
- *Partner's sealed, none of mine*: a closed reed basket, "Yours open both.", button "Write mine".
- *Open, first view*: the reveal (section 8). Afterwards: two columns of cards stacked on narrow screens in the order 1, 2, 3 for me and partner alternating, the two "about you" cards last and side by side.
- Under my partner's set: the reply tray. Under mine: their replies, and "Take mine back".
- *Just for me*: my set with "Only on your side". If my partner's set is open it appears too.
- Unknown round, or nothing visible to me: neutral state "Nothing in the reeds for that week."

**Hub (`/tides`).** This week's card (as Home), then **Dip a paw** once at least one visible set is 28 days old: a button that shows one random past good thing with who wrote it and the month. Then past weeks, newest first, titled by date range ("21 to 27 December"), only weeks where something is visible to me. Weeks without anything are not listed. Empty: "Your first set will sit here. Small things count, soup included."

### 3.8 The reed bed (`/bed`)

- `SegmentedControl` "Calendar" / "List". Paging by chevrons or swipe from the month of `me.joinedAt` to the current one.
- **Calendar**: the month's `ReedBed` drawing on top, then a month grid starting on the locale's first weekday. A day with pages shows a reed glyph under the number (two reeds for two or more). Other days show only the number. No totals, no percentages. Tapping a day with pages opens a `Sheet` listing them; tapping an empty day does nothing.
- **List**: pages newest first, grouped by month, 30 at a time with "Earlier". Row: glyph by kind, question or title or first words (one line), day, "Shown" badge if shown. Tag chips I have used filter the list.
- [S2] a search field in `headerExtra` (4.9). Pebbles appear in the list as stones.
- Empty: otter `paws-up`, "A bare patch of mud with excellent potential.", button "Pick a question".

### 3.9 Shown pages (`/left`)

- **From {partner}**: every page my partner currently shows me, newest first. Empty: "Nothing here right now." Opening this tab or Home's tray updates `seenLeftAt`.
- **From me**: everything my partner can currently read, pages and opened Good Tides sets, each with "Take it back". Header line: "This is everything {partner} can read here." Empty: "Nothing shown right now."

### 3.10 Settings (`/settings`)

| Setting | Storage | Default |
|---|---|---|
| Good Tides day: a weekday, or "No day for now" | `pet-journal.prefs/{me}.tideDay` (shared document) | not set |
| [S2] "Bring back old pages now and then" | `useMySetting('pet-journal.resurface', true)` | on |
| "Delete all my pages" | action (4.6), `confirmDialog` "Delete everything" | |

Then two static notes. "Pages travel through your Raft's own storage so they reach your other devices. {partner}'s phone never receives a page you haven't shown. They are not end-to-end encrypted, so whoever runs the app's server could technically read them." And: "Reed Notes is a notebook, not a diagnosis. If you are in danger, contact local emergency services or a crisis line."

"No day for now" hides the *write* card. A partner's set still appears and can still be joined.

### 3.11 Widget (`Widget.tsx`) and today item

- Widget: small otter `sit`, and the first match of: "Both sets are open" → round; "{partner} has set out three good tides" → `/tides/write`; "A page from {partner}" → that page; otherwise today's first question → `/write/:id`. It never renders any page text, mine or theirs. On mount it runs `settleRounds()` (4.5).
- `todayItem`: only on my Good Tides day, while a set is open to me or was written that day: `{ id: 'tides', label: 'Three Good Tides', icon: '🌾', state: 'open' | 'done', link: link('pet-journal', '/tides'), order: 60 }`; otherwise `null`.

---

## 4. Rules and mechanics

### 4.1 Saving and the care log

`savePage(draft)`: validate (trim every field, drop empty ones, at least one non-empty) → `day = day.today()`, `at = now()`, `id = newId()` → `db.set` with `private: true` → navigate → `logCare` in the background → on success `db.merge` the page with `careId`.

| Finished piece | `kind` | `label` |
|---|---|---|
| Prompt page, free page, Rinse | `reflection` | "A page in Reed Notes" |
| One good tide | `gratitude` | "A good tide" |
| Three Good Tides (sealed or just for me) | `gratitude` | "Three Good Tides" |
| Pebble flipped or shelved [S2] | `reframe` | "A pebble turned over" |

- Always `source: 'pet-journal'`, `share: 'me'`, no `minutes` (writing is never timed). `refId` is `item` when carried, else the piece's own id. With `item`, omit `label`: the kit then uses the goal's title and the goal's own share level.
- If the call rejects with `CoveError` code `done-for-today` (the goal is already complete), call once more with the piece's own id as `refId`.
- One care entry per piece, ever. Editing, sharing, opening and re-reading log nothing.
- `logCare` is optimistic and works offline, so there is no retry queue. If it rejects for another reason the page stays and no toast shows.
- Undo from the toast: `undoCare(careId)`, then `db.merge(…, { careId: null })`.
- Deleting a page within the undo window also calls `undoCare`; later the care entry stays, because the person still showed up.

### 4.2 Choosing questions (`logic/pick.ts`, pure)

```ts
export type Part = 'morning' | 'afternoon' | 'evening';           // 05–11, 12–16, 17–04 local hour
export function todaysThree(i: {
  prompts: Prompt[]; seed: string; part: Part; quiet: boolean;
  answered: Record<string /* promptId */, LocalDay>; today: LocalDay; reroll: number; paired: boolean;
}): [Prompt, Prompt, Prompt];
```

- Slots by part: morning → `morning, lift, big`; afternoon → `lift, inward, us`; evening → `night, settle, us`. `quiet` → `settle, settle, night`, one-line prompts only.
- `us` slots become `inward` when not paired.
- Pool for a slot: prompts whose `shelf` or `also` matches, not answered in the last 60 days (`diff(last, today) < 60` excludes), not already picked. If empty, drop the 60-day rule and take the one answered longest ago.
- `rng(`${seed}:${reroll}`)` with `seed = me.id + ':' + day + ':' + part`. So my three are stable for that part of the day and differ from my partner's. `reroll` is component state and starts at 0.
- `answered` comes from the page shards loaded so far (current month and the two before).

### 4.3 Pages, limits, tags

- No daily limit on pages. The kit already makes repeats taper (full value for three entries of a kind per day, then 1 Warmth each).
- Tags: stored as strings, lower case, inner spaces collapsed, 1 to 20 characters, at most 5 per page, unique. The picker shows my 8 most recently used, then the 12 suggestions (6.6), then "+ my own". Tags are never sent to the partner.
- The question's text is copied into the page (`ask`), so a later content edit never changes an old page.

### 4.4 The weekly window (`logic/weeks.ts`, `logic/rounds.ts`, pure)

A **round** is an ISO week key, `'2026-W52'` (Monday start, the same key as `day.weekKey`). Keys sort as strings. Each person has a tide day `T` (0 = Sunday … 6 = Saturday); unset or "no day" counts as 0 for the arithmetic below.

```ts
export type Round = string;
export function windowOf(round: Round, T: number): { from: LocalDay; to: LocalDay };   // from = day T inside that ISO week, to = from + 6
export function currentRound(today: LocalDay, T: number): Round;
export function pickRound(i: { today: LocalDay; T: number; off: boolean; mine: Round[]; theirs: Round[] }):
  { round: Round; why: 'mine' | 'join' } | null;
export function nextOpening(i: { today: LocalDay; T: number; mine: Round[] }): LocalDay;
```

- `currentRound`: if `today >=` day `T` of today's ISO week, that week; otherwise the previous week. Every day therefore belongs to exactly one of my windows, and each window is seven days long.
- `pickRound`, first match wins:
  1. the newest round `R` in `theirs` with `R > current`, `R <= weekOf(today + 1)`, and no round `>= R` in `mine` → `join`;
  2. `current` when no round `>= current` is in `mine` → `join` if it is in `theirs`, else `mine` (skipped when `off`);
  3. `null`.
- `mine` includes sets kept just for me. `theirs` holds only what the SDK shows me: locked stubs and open documents.
- `nextOpening`: `windowOf(R, T).from` for the first `R > max(mine)` whose `from` is after `today`.
- One set per person per round. A round I did not write is never mentioned anywhere.

Worked example (Friday 25 December 2026, ISO week `2026-W52`, Monday the 21st to Sunday the 27th). A's day is Sunday: day 0 of this week is the 27th, still ahead, so A's current round is W51 (window 20 to 26 December). B's day is Wednesday: B's current round is W52 (window 23 to 29 December). B sealed W52 on the 23rd. On the 25th `pickRound` for A gives `{ round: '2026-W52', why: 'join' }`. A writes, W52 opens, and A's `nextOpening` is Sunday 3 January 2027 (W53). A is not offered W51 afterwards.

Changing the tide day takes effect at once through the same functions; at worst one round is skipped.

### 4.5 Sealing, opening and the 24-hour rule

**Writing.** Document id `<round>.<memberId>` in `pet-journal.rounds`.

| At the moment I tap "Tuck them in" | Write |
|---|---|
| Partner's set for this round is absent or locked | `db.set(…, { sealed: 'r.' + round })`, `mode: 'sealed'` |
| Partner's set for this round is already open | plain `db.set` (shared at once), `mode: 'sealed'` |
| "Just for me", or not paired | id `<round>.<memberId>.own`, `{ private: true }`, `mode: 'own'` |

The server opens both sealed documents in the same transaction as the second write. A sealed document stays sealed through edits (`db.merge`), so editing before opening is safe. Do not use `db.update` on a partner's document.

**State** (pure):

```ts
export type RoundState = 'none' | 'theirs-sealed' | 'theirs-open' | 'mine-sealed' | 'mine-open' | 'both-open' | 'settling' | 'own';
export const SEAL_MS = 24 * 60 * 60 * 1000;
export function roundState(mine?: RoundDocView, theirs?: RoundDocView): RoundState;
export function revealsDue(mine: RoundDocView[], theirs: RoundDocView[], now: number): string[];   // ids to reveal
```

`RoundDocView = { id, round, mode, at, open, locked }`, where `open = !doc.private`. My set in mode `own` gives `own`, whatever the partner's is; the screen then renders the partner's open or sealed set separately. `settling` means both exist but one of them is still closed.

`revealsDue` returns each of my documents with `mode === 'sealed'`, not open and not `pending`, when either `now >= at + SEAL_MS` or the partner's document for the round is already open. The second condition repairs the one race the seal cannot: my sealed write was queued offline while my partner's set opened by timeout, or my partner joined with a plain write. Documents in mode `own` are never returned.

**`settleRounds({ now, paidRound, setPaidRound })`** (idempotent, serialised; a plain function, so the App and the Widget read `useMySetting('pet-journal.paidRound', '')` and pass it in) runs on module open, on Widget mount, when `useConnection().online` turns true, and once a minute while a `/tides` screen or Home is visible:

1. For each id in `revealsDue`, `db.reveal`. `OfflineError` and "not found" are ignored and retried next time. After a timeout reveal, send the notification in section 7.
2. For the two newest rounds in state `both-open` that are newer than `paidRound`: grant the Pearl and post the feed line (section 7), then store the round. Both phones may do this; the keys make it happen once.

Only the author's phone can open the author's sealed set, so an author who is away opens theirs on their next visit to the app's home screen or this module. The partner is not held up: writing their own set opens both immediately. The sealed view therefore promises only "Yours open both" and never a time for the *other* person's set.

**Editing and taking back.**

- Sealed: edit freely, or "Take them out": `db.del`, `notify.clear(key)`, `undoCare` if within the window. The round is open to me again.
- If the set opens while I am editing (the document is no longer private at save): discard the edit with the toast "They opened while you were writing. The first version is the one out there."
- Open: no edits. "Take mine back" is one batch: delete `<round>.<me>`, create `<round>.<me>.own` privately with the same content plus the partner's replies in `kept`, delete those replies. The partner's phone simply shows their own set. A Pearl already granted stays.
- A set taken back counts as written for `pickRound`.

### 4.6 Showing and taking back a page (`logic/show.ts`, a pure planner plus a thin executor)

```ts
export function buildShown(p: Page, id: string, by: MemberId, now: number): ShownPage;      // strict whitelist
export function planShow(p: Page, id: string, by: MemberId, now: number): BatchOp[];
export function planTakeBack(p: Page, id: string, replies: Reply[]): BatchOp[];
export function planDelete(p: Page, id: string, replies: Reply[]): BatchOp[];
```

- The private page is never revealed. *Shown* writes a **copy** to `pet-journal.shown/<pageId>`, because `db.reveal` is one-way and a copy can vanish.
- `buildShown` copies exactly `by`, `kind`, `day`, `promptId`, `ask`, `lines`, `title`, `body`, `shownAt`. Never `tags`, `at`, `careId`, `kept`, `editedAt`. A unit test asserts the key set.
- Take back: fold replies into `page.kept` (newest six), clear `shownAt`, delete the copy and its replies, all in one plain `db.batch`; then `notify.clear` for the page and reply keys.
- Delete all: for each month from `me.joinedAt` to now, `db.fetch` the shard and apply `planDelete` in batches of at most 100 operations; also my `.own` sets, my opened sets with their replies, my pebbles and asks, and all drafts on this device. My replies on my partner's pages are left alone.
- **Reconcile on open, only ever removing visibility**: a shown copy of mine whose page is missing or not marked shown is deleted; a page marked shown whose copy is missing is set back to private; a reply whose target no longer exists is deleted. Load the page's shard before judging it missing.

### 4.7 Replies

One target (a shown page, or one member's opened set) has at most one of each kind from the partner. Ids are fixed, so a retry cannot duplicate and sending again replaces.

| Kind | What it is | Id |
|---|---|---|
| `paw` | One of five gestures | `<targetId>.paw` |
| `line` | Own words, at most 140 characters | `<targetId>.line` |
| `ask` | One of three offered tell-me-more questions | `<targetId>.ask` |

`targetId` is the page id, or `<round>.<authorId>` for a set. Gestures, played through `OtterReaction` with the replier's otter:

| id | Label | Call |
|---|---|---|
| `held` | "Read with love" | `coo` |
| `beside` | "Sitting beside you" | `hum` |
| `hooray` | "Hooray for this" | `twitter` |
| `grin` | "This made me grin" | `chuckle` |
| `same` | "Same here" | `chirp` |

- Tell-me-more: three questions chosen by `rng(targetId)` from the bank, one from the group for the page's shelf (or `tides`) and two general. Free pages and one-line tides use general only. Prompts on the settle shelf offer no ask, only gestures and a line.
- "Take it back" deletes a reply. The author may add `reply: { kind: 'thanks' | 'answer' | 'in-person', text? }` by `db.merge`.
- Replies earn nothing for anyone.

### 4.8 Reed bed drawing (`logic/reeds.ts`, pure)

`reedFor(pageId, kind)` uses `rng(pageId)`: height 40 to 72, lean −6 to 6 degrees, x jitter ±6, head by kind (`prompt` cattail, `free` feathery plume, `one` small flower, `rinse` curled leaf). Reeds stand in id order across the width; beyond 40 in a month only the newest 40 are drawn. An empty month draws low grass. There is no withered, cut or short state for any reason. The bed is visible only to its owner.

### 4.9 Stage 2 mechanics

**Rinse** (`/rinse`). Three fixed lines, 280 characters each, all optional but one: "What's still clinging from today?" · "What can the water have?" · "What stays?" The otter grooms under a small fall of fresh water; on save, line 2 blurs and washes off the screen (the saved page keeps it). Offered on Home from 17:00. Page kind `rinse`.

**Search.** Loads every month shard on first use (progress line "Wading through older pages…"), then filters in memory: lower case, diacritics stripped (NFKD), all words must appear in question, title, lines, body or tags. Results newest first, 80-character excerpt around the first hit. Queries are not stored.

**On this day.** `resurface(pages, today)` returns at most one page: same month and day in an earlier year (newest year first), else the same day number six, three or one months ago. Shown on Home as "From this shore, {when}". Never brings back pages from the settle shelf, Rinse pages, pebbles, pages flagged `quiet`, or anything while the day is a quiet day (3.1). Actions: "Read it", "Not today" (hidden until tomorrow, `useMySetting`), "Leave this one be" (sets `quiet: true`).

**Pass a question.** On a prompt or my own saved prompt page: "Pass this question to {partner}". Writes `pet-journal.passes/<my id>` (one waiting at a time, a new one replaces it). My partner's tray shows "{me} passed you a question" with "Write" and "Not this one"; both delete the document. I am told nothing about which.

**Pebble Flip.** One private document per pebble, state `open → flipped | shelf`, `shelf → open`.

1. *Front*: "Write it the way it sounds in your head." 1 to 200 characters. Slider 0 to 10, "How true does it feel right now?", ends labelled "barely" and "completely".
2. *Three check cards*, face down, turned in any order, each optional: **What's the evidence** (two fields, "Points towards it" and "Points away from it", 280 each); **A friend's-eye view** (280); **Another explanation** (280). Card wording comes from the nine texts (6.7), chosen by `rng(pebbleId)`.
3. *Back*, available after one card has text: "Write a kinder version, or just a more neutral one." 1 to 200 characters, then the same slider.
4. "Flip it" turns the stone over. The closing line depends only on direction: lower "It weighs a little less."; equal "Same weight. You still turned it over."; higher "Some thoughts dig in when looked at. The shelf is right there." with the In the Lee link. The two numbers show as small notches on the stone and appear nowhere else: no history, average or chart.

"Set it on the shelf for now" is visible from the end of step 1 and is a complete ending: "Not every thought needs fixing." Care is logged once per pebble, when it is first flipped or first shelved.

*Asking my partner.* On the friend's-eye card: "Ask {partner} for this one". A sheet shows "What {partner} will see", an editable copy of the front text (200 characters), then "Ask". This writes `pet-journal.asks/<pebbleId>`. My card reads "Asked. You can fill it in yourself any time." and the flow continues without waiting. My partner sees the sent wording, "What would you say to a friend who thought this?", one field of 280 characters, "Send it back", and "Not one for me today" (hides it on their phone only; I am told nothing). Their answer is a second document, `<pebbleId>.a`. When my phone next sees it, one batch copies the text into `pebble.friend` with `by: 'partner'` and deletes both documents. "Take the question back" deletes both. My partner never learns whether the pebble was flipped.

### 4.10 Edge cases

| Case | Behaviour |
|---|---|
| Page saved just after midnight | `day` and shard are the local day at save |
| Two of my devices write the same round offline | Same id; the last write wins; one care entry each, which the kit tapers |
| My partner takes their set back before I look | I see only mine; no line explains it |
| Partner's stub vanishes while I am writing | My save still works and seals alone |
| A reply arrives for a page already taken back | Deleted by reconcile on either phone |
| Clock skew puts a partner's round in the future | Ignored beyond `weekOf(today + 1)` |
| Shared copy larger than expected | Impossible under the limits: 8,000 characters stay well below 64 KB |

---

## 5. Data model

No channels. No `ifRev` or `db.update`: every document has one author per field, and the only contested moment, the reveal, is done by the server's seal. `db.reveal` is used only for the timeout.

```ts
type MemberId = string; type LocalDay = string; type Round = string;     // '2026-W52'
type ShelfId = 'morning' | 'night' | 'settle' | 'lift' | 'inward' | 'big' | 'us';

/** pet-journal.pages.<YYYY-MM>   id = newId()   PRIVATE, never revealed */
export interface Page {
  v: 1; kind: 'prompt' | 'free' | 'one' | 'rinse';
  day: LocalDay; at: number;
  promptId?: string; shelf?: ShelfId; ask?: string;   // ask: the question as it was worded
  lines?: string[];                                   // prompt 1..3, rinse 3 ('' allowed), one: [thing, because?]
  title?: string; body?: string;
  tags: string[];
  shownAt?: number;                                   // present while a shown copy exists
  careId?: string; editedAt?: number; quiet?: true;
  kept?: KeptReply[];                                 // at most 6
}
export interface KeptReply { kind: Reply['kind']; paw?: string; askId?: string; text?: string; at: number }

/** pet-journal.shown   id = the page's id   shared; written and deleted only by its author */
export interface ShownPage {
  v: 1; by: MemberId; kind: Page['kind']; day: LocalDay;
  promptId?: string; ask?: string; lines?: string[]; title?: string; body?: string; shownAt: number;
}

/** pet-journal.rounds   id = '<round>.<memberId>' SEALED ('r.<round>') or shared · '<round>.<memberId>.own' PRIVATE */
export interface TideSet {
  v: 1; by: MemberId; round: Round; day: LocalDay; at: number; mode: 'sealed' | 'own';
  things: [Tide, Tide, Tide];                         // index 2 is about the partner; empty text allowed at 0 or 1
  careId?: string; kept?: KeptReply[];
}
export interface Tide { text: string; why?: string }

/** pet-journal.replies   id = '<targetId>.<kind>'   shared */
export interface Reply {
  v: 1; target: string; from: MemberId; kind: 'paw' | 'line' | 'ask';
  paw?: string; text?: string; askId?: string; at: number;
  reply?: { kind: 'thanks' | 'answer' | 'in-person'; text?: string; at: number };
}

/** pet-journal.prefs   id = memberId   shared, so a partner's setup can offer "same day" */
export interface TidePrefs { v: 1; tideDay: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null }     // null = no day for now

/** [S2] pet-journal.pebbles   id = newId()   PRIVATE */
export interface Pebble {
  v: 1; day: LocalDay; at: number; state: 'open' | 'shelf' | 'flipped';
  front: string; before: number;
  evidence?: { for?: string; against?: string }; friend?: { text: string; by: 'me' | 'partner' }; other?: string;
  back?: string; after?: number; careId?: string;
}
/** [S2] pet-journal.asks   id = '<pebbleId>' (question) and '<pebbleId>.a' (answer)   shared */
export interface FriendAsk { v: 1; by: MemberId; text: string; at: number }
/** [S2] pet-journal.passes   id = the sender's memberId   shared */
export interface PassedPrompt { v: 1; by: MemberId; promptId: string; at: number }
```

- **Additions to the overview's list.** The overview names `pages`, `rounds`, `pebbles` and `asks`. `shown`, `replies`, `prefs` and `passes` are added here: a separate shown copy is what makes taking a page back complete. Pages are sharded by month, per the platform rule for journals.
- **Loading.** On open: the current page shard and the two before it, plus `shown`, `rounds`, `replies`, `prefs`. Older shards load from the reed bed. Rounds stay unsharded: about 104 documents of under 1.5 KB a year.
- **Private is known by collection and flag, never by filtering.** A partner's private pages never reach the phone, so no code path has to hide them. Always guard `doc.locked || doc.data === null` in `rounds`.
- **Per-person settings** (`useMySetting`): `pet-journal.seenLeftAt`, `pet-journal.seenRound`, `pet-journal.paidRound`; [S2] `pet-journal.resurface`, `pet-journal.notToday`, `pet-journal.hiddenAsks`.
- **Device only**: drafts.
- No other module reads these collections.

---

## 6. Content needed

All content is freshly written typed data in `content/`. Voice: warm, brief, curious, a little dry, second person. No assumptions about work, home, family, faith, bodies, money or living together. Never uses: streak, missed, failed, lapsed, forgot, overdue, lonely, come back, should, must, pet. No clinical words. Questions never ask "why" about a feeling, never presume a good or a bad day, and never need a partner's cooperation to answer.

### 6.1 Prompt shelves: 150 questions

```ts
export interface Prompt { id: string; shelf: ShelfId; also?: ShelfId[]; text: string; lines: 1 | 2 | 3; leads: string[] }
```

`id` = `<shelf>-<two or three word slug>`, permanent. `text` at most 90 characters. `leads` has exactly `lines` entries of at most 40 characters: sentence openers, not instructions.

| Shelf | Name | Blurb | Count | At least this many one-liners |
|---|---|---|---|---|
| `morning` | First Light | "Before the day gets its hands on you." | 20 | 8 |
| `night` | Low Lamp | "Putting the day down." | 20 | 10 |
| `settle` | Slack Water | "For when things are loud." | 22 | 12 |
| `lift` | Sun on the Water | "Small good things, looked at properly." | 22 | 8 |
| `inward` | Looking Down | "What's under the surface." | 24 | 4 |
| `big` | Open Sea | "The long view." | 20 | 4 |
| `us` | The Two of Us | "Thoughts about you two, kept by you." | 22 | 6 |

Examples (the builder writes the rest):

| id | Text | Leads |
|---|---|---|
| `morning-one-window` | "If today had one good window in it, when would it be?" | "Probably around…" |
| `morning-carry-leave` | "What are you taking into today, and what can stay on the shore?" | "Coming with me…" / "Staying here…" |
| `night-oddly-specific` | "What's one oddly specific thing you want to remember about today?" | "The way…" |
| `night-unfinished` | "What can stay unfinished until tomorrow?" | "It can wait:" |
| `settle-true-now` | "What are three things that are true right now, however boring?" | "I'm sitting…" / "It's…" / "I can hear…" |
| `settle-smallest` | "What's the smallest thing that would make the next hour easier?" | "Maybe just…" |
| `lift-worked` | "What worked today that nobody will ever thank you for?" | "I quietly…" |
| `inward-changed-mind` | "What have you changed your mind about in the last few years?" | "I used to think…" / "Now I think…" |
| `big-old-you` | "What would you at twelve find excellent about your life?" | "They'd love that…" / "They'd be baffled by…" |
| `us-small-habit` | "Which tiny habit of theirs would you recognise anywhere?" | "The thing where…" |

The `us` shelf is private reflection *about* the couple. Questions meant for both to answer belong to Together's Tide Question; do not reuse its bank.

### 6.2 Tell-me-more bank: 28

8 general, 6 `lift`, 6 for the other four shelves that allow asks (`morning`, `night`, `inward`, `big` as one group), 4 `us`, 4 `tides`. Open, specific, at most 60 characters. Examples: "What was the best minute of it?" · "What did you do right after?" · "Is there a longer version of this?" · `us`: "When did you first notice that?" · `tides`: "What made that one stick?"

### 6.3 Shelf glyphs

Seven 24 px line glyphs drawn in the module: sunrise over a line, lantern, two level waves, sparkle on a wave, a stone seen through water, a horizon with a far sail, two reeds leaning together.

### 6.4 Short line banks

| Bank | Count | Examples |
|---|---|---|
| Page pressed | 12 | "Pressed and planted." · "That's a page. Three words would have been, too." · "The reeds have it now." |
| Free page openers | 6 | "Start anywhere. The middle is fine." · "No one is marking this." |
| Set tucked in | 5 | "Tucked in. The reeds are good at secrets." |
| Set kept just for me | 4 | "Kept on your side of the water." |
| Reveal openers | 6 | "Two sets, one tide." · "Here's what you each noticed." |
| Dip a paw openers | 6 | "Look what floated up." |

### 6.5 Starters for the "about them" card: 12

Openers of at most 40 characters that lead to something specific: "The way they…" · "They made it easier when…" · "I laughed because they…" · "They remembered…" · "Without being asked, they…" With `{partner}` available but not required. None assume living together.

### 6.6 Suggested tags: 12

`work`, `rest`, `friends`, `family`, `us`, `body`, `making things`, `outside`, `worries`, `plans`, `funny`, `learning`.

### 6.7 Pebble Flip check cards [S2]: 9 texts, three per card

Each a question of at most 110 characters, phrased as curiosity, never as correction. Evidence: "If this thought were a rumour, what would back it up, and what wouldn't?" Friend: "Someone you like tells you this about themselves. What do you say?" Another explanation: "What else could be going on here, including the dull version?"

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.**

| Moment | Who grants | Amount |
|---|---|---|
| Any finished piece (4.1) | `pet-cove-kit` through `logCare` | Kit rules: 5 Warmth (7 on a gentle day), 2 Shells within its daily limit, Pearl half, Tide Pool drop |
| Both sets of a round are open | this module: `rewards.grant({ feature: 'pet-journal', reason: 'Three Good Tides', pearls: 1, key: 'pet-journal:tides:<round>' })` | 1 Pearl, once per round for the Raft |
| Showing, replying, answering, passing, re-reading | nobody | nothing |

A late set earns the same Pearl. A set kept just for me earns care but no Pearl, and nothing on either phone mentions that.

**Notifications** (`notify.partner`). Titles and bodies never contain anything that was written.

| Moment | Kind | Title / body | Link | Key |
|---|---|---|---|---|
| I seal a set first | `gift` | "{me} set out three good tides" / "Yours open both." | `/tides/<round>` | `pet-journal:tides:<round>` |
| My set completes the pair | `gift` | "Three Good Tides are open" / "Both sets, side by side." | same | same (replaces) |
| Mine open by timeout | `gift` | "{me}'s three good tides are ready to read" | same | same (replaces) |
| A page is shown | `gift` | "{me} left you a page" | `/page/<id>` | `pet-journal:page:<id>` |
| First reply on a target | `info` | "{me} wrote back in Reed Notes" | the page or round | `pet-journal:reply:<targetId>` |
| Author answers an ask | `info` | "{me} told you more" | same | `pet-journal:answer:<targetId>` |
| [S2] Friend's-eye ask / its answer | `info` | "{me} would like your eyes on something" / "{me} sent back a friend's-eye view" | `/ask/<id>` / `/pebble/<id>` | `pet-journal:ask:<id>` |

- At most three "left you a page" items per sender per local day; further pages arrive silently. Counted before the write from my own documents in `pet-journal.shown`: notify only when fewer than three others have `day.key(shownAt)` equal to today. No extra counter is stored; a page taken back frees its place, and its item was cleared anyway.
- Opening a target calls `notify.clear(key)`. Taking back or deleting clears its keys. On open, the receiver also clears its own items of this feature whose target no longer exists.
- No reminders of any kind, to anyone. The Good Tides day is a card and a `todayItem`, not a notification.

**Activity feed.** One line only: when both sets are open, `activity.post({ feature: 'pet-journal', text: 'opened Three Good Tides', icon: '🌾', together: true, link: link('pet-journal', '/tides/<round>'), key: 'pet-journal:tides:<round>' })`. Pages, shares, replies and pebbles never post. Since care is logged at `me`, the kit posts nothing either.

**Stats.** None. `stats.record` is never called and no count of pages exists in any screen.

---

## 8. Juice and delight

- **The Couch.** Reeds sway on slow, slightly offset sine loops (4 to 6 s). Every so often (30 to 60 s) a dragonfly crosses. The otter's pen twitches while a composer is open.
- **Pressing a page.** Fold at the middle (250 ms), slide into the reeds (350 ms), reed grows with a small overshoot (300 ms). `sfx.play('flip')`, then `sfx.play('place', { volume: 0.5 })`, `haptics.light()`. Otter face `proud` for 1.5 s. No confetti: writing gets a nod, not a parade. Pages from the settle shelf skip the sounds and use face `tender`.
- **Tucking in a set.** Three leaves curl shut one after another, 120 ms apart, and a reed is tied round them. `playOtterCall('hum')`.
- **The reveal** (once per person per round, tracked by `seenRound`; replayable from "See it open again"): `OtterPair scene="side-by-side"` above two tied bundles. Tap once: both ties fall, `sfx.play('whoosh')`. Cards then turn one per tap or every 1.8 s, alternating partner and me: 1, 1, 2, 2 (empty cards are skipped). A half-second hush, then the two "about you" cards turn together, the otters go to scene `hug`, `celebrate('hearts')`, and if the Pearl was granted on this phone, `celebrate('pearls')`. "Skip" shows everything at once. If only one set is open there is no staged reveal, just the cards unfurling.
- **Dip a paw.** The otter reaches into the water, a ripple, and the card floats up. `sfx.play('splash', { volume: 0.4 })`.
- **Gestures** play the partner's `OtterReaction` once on my phone the first time I see them.
- **Pebble Flip** [S2]: the stone turns in 3D with a soft weight to it, `haptics.medium()`; on the shelf it joins a row of other stones.
- All of it goes through `@/core/fx` and the otter kit, so device preferences apply.

---

## 9. Accessibility and settings

- Every composer field has a visible label or is labelled by its question; leads are placeholders, never the only label. Counters use `aria-live="polite"` and speak only at the limit.
- The primary button stays above the keyboard (`Screen footer`, `useKeyboardInset`). Drafts mean an interrupted writer loses nothing.
- Reduced motion: no sway, folds or turns; the reveal becomes a plain list with the "about you" cards last. The staged reveal never advances by itself when a screen reader user moves focus; each tap is also a button "Next card".
- The reed bed drawing has one text description ("Your reed bed, December. Reeds for the days you wrote."); the calendar carries the information as buttons ("Tuesday 3, two pages").
- Sealed, open, shown and private are words with a glyph, never colour alone.
- Text scales to 200%; the two "about you" cards stack below 400 px or at large text. Touch targets at least 44 px. Both themes. No horizontal scroll at 360 px.
- Autocapitalisation and spellcheck are left on; `autocomplete="off"` on all fields.
- Settings are in 3.10.

---

## 10. Acceptance checklist

1. From a cold open of `/f/pet-journal`, a one-line page can be saved with two taps and one line of typing, and `CareToast` appears.
2. Saving creates one private document in `pet-journal.pages.<YYYY-MM>` and calls `logCare` once with `kind: 'reflection'`, `share: 'me'` and `refId` equal to the page id, or to `item` when the link carried one.
3. After a private page, the partner's phone holds no new `pet-journal.*` document and no screen of this module changes there.
4. `/?new=1` opens the free page; `/?tool=gratitude` opens the set composer when a round is open to me and `/one` otherwise; "Done" returns to `from`; a malformed `from` goes Home.
5. The content test counts exactly 150 prompts in the shelf quantities of 6.1, unique ids, `leads.length === lines`, length limits, the one-liner minimums, and no banned word in any bank.
6. `todaysThree` is stable for the same person, day and part, changes on reroll, skips prompts answered in the last 60 days, and gives only one-liners on a quiet day.
7. Turning the dial to *Shown* previews exactly what the partner gets; `buildShown` contains no `tags`, `at`, `careId`, `kept` or `editedAt`.
8. Taking a page back removes the copy and its replies from both phones, an open partner view becomes neutral without explanation, and the owner keeps the replies privately.
9. `currentRound`, `pickRound` and `nextOpening` reproduce the worked example in 4.4, every weekday gives seven-day windows with no gaps or overlaps across a year boundary, and one round is never offered twice.
10. With A's set sealed, B sees that it exists and none of its content (`locked: true`, `data: null`); A can still edit it.
11. When B's set lands, both open on both phones, the reveal plays once on each, and the wallet gains exactly one Pearl.
12. `revealsDue` returns my sealed set at exactly `at + 24 h` and not a millisecond before; returns it early when the partner's is already open; never returns an `own` or pending document.
13. After a timeout opening, B can read A's set, add theirs as a plain shared document, reach `both-open` at once, and the single Pearl is granted.
14. A set kept just for me produces nothing on the partner's phone, in the inbox or in the feed.
15. The reed bed shows glyphs only on days with pages, no counts anywhere, and pages back to the month I joined.
16. Not paired: no dial, no partner lines, Good Tides save as just for me, and nothing throws.
17. Offline: writing, editing, sealing, showing and replying work and sync later; a draft survives a reload.
18. The Widget and every notification and feed line contain no written content.
19. **Two-phone scenario** (`e2e.play.mjs`): A answers a prompt with one line; B's screens are unchanged. A shows the page; B finds it under Left for you, sends "Hooray for this" and a tell-me-more; A sees both and answers; B sees the answer. A takes the page back; B's open page turns neutral. A tucks in a set; B sees "Yours open both", writes theirs; both see both sets, the "about you" cards last, and one Pearl in the wallet.
20. No console errors; no network requests other than `/api`; nothing written outside `pet-journal.*` except through kit and platform calls; screenshots checked in both themes at 360 px.

---

## 11. Build notes

### 11.1 Size and files

Size L. v1 is about 2,400 to 2,900 lines including content and tests; stage 2 adds about 900.

```
src/features/pet-journal/
  feature.ts            id 'pet-journal', title 'Reed Notes', tagline 'A page that is only yours unless you say so',
                        icon '📓', order 60, shelf 'care', models ['async-turns','shared-state'], minutes [1, 10],
                        soloPlay 'full', offlineSolo true, featurable false, widget, todayItem
  App.tsx               routes, useCovePresence(), open-time jobs (reconcile, settleRounds, notice clean-up)
  types.ts
  query.ts              the one place that reads the query string (11.3)
  logic/params.ts       resolveEntry, parseFrom, carry                    + params.test.ts
  logic/pick.ts         partOf, todaysThree, shelfOrder, pickAsks         + pick.test.ts
  logic/weeks.ts        weekOf, dayInWeek, addDays                        + weeks.test.ts
  logic/rounds.ts       windowOf, currentRound, pickRound, nextOpening, roundState, revealsDue, planTakeBackSet   + rounds.test.ts
  logic/show.ts         buildShown, planShow, planTakeBack, planDelete, reconcile   + show.test.ts
  logic/reeds.ts        reedFor, monthGrid                                + reeds.test.ts
  store.ts              hooks and writes over the SDK
  settle.ts             settleRounds({ now, paidRound, setPaidRound })
  content/              prompts.ts (lazy import), asks.ts, lines.ts, starters.ts, tags.ts, content.test.ts
  ui/                   Couch.tsx, ReedBed.tsx, PromptCard.tsx, LineFields.tsx, TagPicker.tsx, PageBody.tsx,
                        ReplyTray.tsx, ReplyList.tsx, TideCard.tsx, Reveal.tsx, ShelfGlyph.tsx
  screens/              Home, Shelf, Write, Free, One, PageView, Bed, Tides, TidesWrite, RoundView, Left, Settings
  Widget.tsx · e2e.play.mjs · README.md
```

`PageBody` renders both the owner's page and the partner's view, and the preview sheet uses the partner variant. That is what keeps the preview honest.

### 11.2 Pure logic that needs unit tests

- **Reveal and timeout** (`rounds.ts`): every row of `RoundState`; `revealsDue` at `SEAL_MS − 1`, `SEAL_MS`, partner already open, partner locked, `pending`, `own`; take-back plan produces one delete, one private create and the reply deletes.
- **Weekly window**: all seven tide days against every day of a two-week span; the 2026-W53 to 2027-W01 boundary; joining ahead; not offering the older round after joining; `off`; changing the day mid-week; partners in different time zones around midnight on Sunday.
- **Share and withdraw** (`show.ts`): the whitelist; edit while shown updates the copy; take back folds at most six replies; `reconcile` emits only deletes and downgrades.
- `pick.ts`: slots per part, quiet, unpaired, exhausted pool, determinism. `params.ts`: every row of 3.0. `reeds.ts`: determinism and bounds.
- Stage 2: pebble transitions and single care entry; `resurface` exclusions, 29 February and short months; search normalisation.

### 11.3 Seams and what to do if one is missing

| Seam | Relied on | If it differs |
|---|---|---|
| Query string | `useNav()` exposes no query. `query.ts` wraps wouter's `useSearch` and is the only file touching it. | File `docs/requests/pet-journal--nav-query.md` proposing `nav.query`; switch that one file when it lands. |
| `ShareDial` | Accepts `allow`. It also offers "Make this my usual for journal", which this module does not honour. | Request `hideUsual?: boolean` in `docs/requests/pet-journal--share-dial.md`. Until then, if the button shows, use a two-option `SegmentedControl` labelled "Just me" / "Shown" with the kit's helper wording. |
| `useCareToast`, `logCare`, `undoCare`, `CoveError` | As in `pet-cove-kit` 3.1 and 4.1 | The kit wins; adapt in `store.ts` only. |
| Presence | The shell may publish the route as `/f/pet-journal`, finer than "in the Cove". The cove kit has asked for coarse Cove presence. | List it under known gaps in `README.md`. Never render a partner's `at` here. |
| Meta facades | `rewards`, `notify`, `activity` of `@/core/services` are used directly | A later pass may switch the calls; keys stay the same. |

Seal behaviour to respect (verified in the current Worker): `sealed` applies only when a document is **created**; a pair opens only when both documents still carry the seal; `db.reveal` clears it and works only for the author. That is why a set joining an already open one is written plain, and why `revealsDue` has its second condition.

### 11.4 Risks

- **Privacy regressions** are the main risk. Keep every partner-visible write in `show.ts`, `rounds.ts` and the reply writer, and keep the end-to-end assertion that B's cache is unchanged after a private page.
- **The timeout cannot be waited for in the browser test.** Pass `now` into `revealsDue` and `settleRounds` and cover it in unit tests with a mocked `db`; the play script covers the both-in opening.
- **Keyboard and footer** on 360 x 640: the question, one field and the button must be visible together.
- **Prompt quality** is most of the value. Write each shelf in one sitting, read it aloud, and replace anything that sounds like a worksheet.
- **Overlap with Together.** Thank-yous addressed to a partner live in the Sea-Glass Jar and shared daily questions in Tide Question. Good Tides is a weekly look back at one's own week with one line about the other person; do not add sending features to it.

### 11.5 v1 and later

**v1 (must ship):** Home with three questions and quiet days; seven shelves with 150 prompts; prompt, free and one-tide composers with tags and drafts; care logging with undo; page view, edit, delete; dial, preview, shown copies, Left for you, take back; replies with asks and answers; Three Good Tides complete (tide day, seal, 24-hour opening, late joining, just for me, reveal, Pearl, past weeks, Dip a paw); reed bed calendar and list; Settings; Widget and today item; deep links; all unit tests above except stage 2; the two-phone scenario.

If time runs short, cut in this order and record it in `README.md`: Dip a paw, From your week, the dragonfly, tag filtering, the staged part of the reveal (keep the order). Never cut take back, the preview, the 24-hour rule or the just-for-me option.

**Stage 2 (specified in 4.9):** Pebble Flip, then its partner card; Rinse; search; On this day; Pass a question.

**Later:** photos on a page; a cover that hides the page when the app is in the background or behind a device lock; exporting pages; a year of Good Tides as a keepsake booklet with the Almanac; my own questions on a personal shelf; answering the same question side by side; voice dictation helpers.

**Never, by design:** page counts or streaks, mood or language analysis, automatic sharing, prompts that mention what a partner has or has not written, a before-and-after chart of pebbles, read receipts.

---

## Changes

- `settleRounds` takes `{ now, paidRound, setPaidRound }`, because it is not a hook and cannot read a setting itself (4.5).
- How the limit of three "left you a page" items a day is counted (7).
