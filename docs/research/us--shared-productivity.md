# Research: Shared lists, calendars, chores and money for two

Domain: **Together** (`us-`) · Angle: best-in-class shared-life tools used by couples
Researched 2026-12-25 · 24 web searches + researcher background knowledge.

**Evidence legend.** `[S]` = confirmed in a source found this session (see Sources). `[K]` = researcher's prior
knowledge of the product category, not re-verified this session — treat as a strong hint, not a citation.
Prices and tier limits conflicted between sources and are recorded only to show *what gets paywalled*; Otter Half
has no monetization, so they matter only as a map of user pain.

Originality note: everything below describes mechanics and patterns. All names in "Ideas for Otter Half" are ours;
no catalog, copy or layout from any product is reproduced.

---

## 1. Inventory

### 1.1 Shared grocery and general lists

| Product | Core model | Smart touches | Notes |
|---|---|---|---|
| AnyList | Many lists, shared per list (some private, some shared) `[S]` | Type-ahead suggestions of common items; auto-categorization; categories reorderable to match the local store, switchable per list; Favorites and Recent items re-added by one tap; recipe ingredients added to a list in one tap; optional push on list change `[S]` | Praised by couples for instant two-phone sync `[S]`. Criticized as clunky / hard to learn by some, slow email-only support `[S]`. Meal-plan calendar, store filters, item photos and prices are paid-tier `[K]` |
| Bring! | Lists per store or occasion; tile view (icon grid) or list view `[S]` | Each item gets an icon and category automatically; categories sortable by supermarket aisle order; list templates; search that autocompletes and recommends personal items `[S]`. Four canned pings to list members: "going shopping", "list changed", "shopping done", and an "urgent" ping that must name one item `[S]` | The pre-shop ping exists so others can top up the list before you leave `[S]`. Tap a tile to add, tap again to remove; recently-used row under the list `[K]` |
| Apple Reminders (shared) | Generic to-do list with a "groceries" list type `[S]` | Automatic grouping into category sections; user-renamable categories; assignment of shared reminders `[S]` | Forum complaints: duplicate category sections when two people add items ("Meat" twice), one-directional or stalled sync, tags not visible to the other member, shared lists that cannot be grouped `[S]` |
| Shared Notes / checklists | Free text with checkboxes `[K]` | Zero learning curve; "move checked items to bottom" option `[K]` | Whole-note sync means concurrent edits clobber or duplicate lines `[K]` |
| Todoist | Projects → tasks, shared project with assignee `[S]` | Natural-language quick add that highlights the recognized date as you type; symbols to set project and assignee inline `[S]`; two repeat semantics (below) `[S]` | Power-user tool; heavy for a couple's shopping list `[K]` |
| Cozi | Family hub: color-coded calendar + lists + recipe box `[S]` | One account for the household; shopping list repeatedly praised `[S]` | Complaints: ads, upsell pressure, reported free-tier cap on viewing the calendar beyond 30 days, sync reliability, aging UI, missing repeating chores and grocery sorting `[S]` |

**Essential list features (table stakes)**

- Add in one tap from anywhere; the input stays focused so you can add five things in a row.
- Type-ahead from (a) your own history first, (b) a bundled starter vocabulary second.
- Automatic grouping into sections; sections reorderable; order remembered per list (and ideally per store).
- Quantity and a short note per item ("the big one", "2%").
- Check-off that is forgiving: large hit target, instant undo, checked items leave the active area.
- Re-adding is as easy as adding: favorites / staples / recently bought.
- Live sync with a visible "who added this" marker.
- Several lists, each either shared or private.

**Checked-item behavior is contentious — users have strong, split preferences** `[S]`

- Pattern A: checked items drop to a "done" block at the bottom; unchecking returns them to their original position.
- Pattern B: checked items stay in place, struck through.
- A real complaint: the view auto-scrolls to follow the item you just checked, so you lose your place in the store.
- Another: checked items are hidden by default and there is no good way to re-add them.
- Takeaway: never move the viewport on check; keep a collapsed "In the basket" block; make uncheck restore position;
  offer "keep in place" as a setting.

**Quick-add grammar seen in the category** `[S]`/`[K]`

- Date phrases parsed and highlighted inline ("tomorrow", "every Monday") `[S]`.
- Inline tokens for assignee and target list `[S]`.
- Leading or trailing quantity ("2 lemons", "lemons x2"); comma or newline splits into several items `[K]`.
- Paste a block of text → one item per line `[K]`.

### 1.2 Recurrence rules (shared by to-dos, chores, bills, calendar)

Two semantics, and good tools expose both `[S]`:

| Semantics | Meaning | Good for |
|---|---|---|
| Schedule-based | Next date computed from the *scheduled* date ("every 2 weeks on Thursday") | bin day, rent, anniversaries |
| Completion-based | Next date computed from *when it was last done* ("14 days after done") | watering plants, changing sheets, haircut |

Other documented behaviors `[S]`:

- A late completion never produces a second overdue occurrence; the task jumps to the next *future* date.
- Completion-based repeats default to starting today; a start date can push the first occurrence out.
- One recurring task carries one pattern and one time of day; multi-pattern tasks are not supported.
- A visual repeat builder exists alongside typed phrases (not everyone wants to type a grammar).

Edge cases every implementation must decide `[K]`: "monthly on the 31st" in short months (clamp to last day);
daylight-saving shifts (store local date + local time, not a UTC instant); skip-this-once versus snooze;
completing early (schedule-based keeps its grid, completion-based shifts).

### 1.3 Shared calendars

| Product | What it does well | Pain |
|---|---|---|
| TimeTree | Multiple shared calendars; comment thread inside each event; reminders for new events and messages; event priority and labels; a shared memo area for undated things `[S]` | Free tier shows ads, recently auto-playing with sound; photo and file attachments on events are paid; limited colors; reports of unreliable memo saving, recurring to-do handling, and an unpopular redesign; "I don't know how to use all the features — needs a tutorial" `[S]` |
| Cozi | One color per person; calendar + lists in one place `[S]` | Ads, upsell, 30-day horizon report, US-centric holidays that cannot be edited `[S]` |
| Shared OS calendars | Free, already installed `[K]` | No conversation attached to an event; no "undated ideas" space; clumsy across platforms `[K]` |

**Essential calendar features for two**

- Month grid with dots + agenda list; tap a day to add.
- Three ownership colors: mine, yours, ours.
- All-day and timed events; multi-day spans; repeats; reminders.
- A comment thread and reactions on each event (logistics live with the event, not lost in chat) `[S]`.
- An "undated / someday" tray that can be dragged onto a date `[S]` (memo pattern).
- Countdowns to big days; anniversaries and birthdays repeat yearly automatically `[K]`.
- Editable regional holidays, never hard-coded to one country `[S]` (complaint-driven).

### 1.4 Chores

| Product | Core mechanic | Fairness mechanic | Notes |
|---|---|---|---|
| Sweepy | Rooms → tasks, each with a frequency and a current state; a per-room cleanliness meter decides what to do next `[S]` | Tasks worth 1–3 effort points; household leaderboard; a daily checklist auto-built from how much effort each person wants to give on each weekday (paid) `[S]` | Praised as arguments-reducer and as friendly to people who struggle with executive function `[S]`. A user reported holiday mode corrupting the last-done date on return `[S]` |
| Tody | Need-based rather than date-based: each task has an interval and a color bar that drifts green → red as it becomes due; rooms have their own aggregate bar `[S]` | Optional effort tiers per task; sharing between accounts is paid `[S]` | "No deadlines, alarms optional" framing; pause button for seasonal tasks; vacation pause (paid) `[S]` |
| Nipto | Weekly points race: every chore has a point value, a winner is declared Sunday evening, counters reset `[S]` | Weekly score comparison; optional real-world reward for the winner; rotation by who did it last `[S]` | Works for people who enjoy competition `[S]`; free tier caps the number of tasks `[S]` |

**Structural ideas worth keeping**

- **Freshness over deadlines.** A task is never "late"; it is just getting less fresh. This removes the red-badge guilt.
- **Rooms as the grouping unit.** A room-level meter gives a 2-second answer to "what should I do with 10 minutes?".
- **Effort weighting.** Not all chores are equal; three tiers (quick / medium / big) is enough resolution.
- **Capacity planning.** "How much do I have in me today?" produces a short, achievable checklist.
- **Pause.** Per-task (seasonal) and whole-household (away) pauses that shift every due date forward on resume.
- **Ownership, not just execution.** The well-known household-labor card method splits each responsibility into
  noticing it, planning it, and doing it, and says one person should hold all three; handing over only the
  "doing" leaves the invisible load where it was. It also asks couples to agree on a shared "good enough"
  standard per task `[S]`.

**The scorekeeping hazard** `[S]` (sources are blogs, several from competing vendors — directional only)

- Point tallies can turn a fairness tool into an evidence log; therapists describe partners bringing app history to
  sessions as exhibits.
- The real resentment is usually the invisible planning load, which task counters do not see.
- A split both partners *chose* (even 70/30) feels fairer than an imposed 50/50.
- Shared lists fail when one partner becomes the app's administrator and the other forgets it exists.

### 1.5 Money for two

| Product | Model | Loved | Hated |
|---|---|---|---|
| Splitwise | Ledger of expenses → running balance; split equally, by exact amounts, by percentages, or by shares; recurring bills (weekly / fortnightly / monthly / yearly); settle-up recorded as a payment; debt simplification across a group; default non-equal ratio for a group (paid) `[S]` | Best long-running balance tracking; the single "who owes whom" number `[S]` | Free tier limited to roughly 3–4 new expenses per day with a ~10-second interstitial before each save; receipt scanning and recurring items gated `[S]` |
| Tricount | Same ledger idea, lighter `[S]` | Free with no entry cap; works offline `[S]` | Too simple for some: no recurring expenses, no personal tracking `[S]` |
| Honeydue | Bank-linked view of both partners' accounts with per-account visibility controls; bill reminders; comments and emoji on individual transactions; in-app chat `[S]` | Free; couple-specific; talking about a transaction where it lives `[S]` | Basic, weak forward planning, slow balance refresh, thin support, perceived as under-maintained `[S]` |

**Settle-up math for exactly two people** (derived; no "simplify debts" graph problem exists with two members)

- Store money as integer minor units. Never floats.
- Each expense: `amount`, `paidBy`, and each partner's `share` (the two shares sum to `amount`).
- An expense moves the balance by the non-payer's share, in the payer's favor.
- Split modes reduce to computing the two shares:
  - equal → `floor(amount / 2)` for the non-payer, remainder absorbed by the payer (payer eats the odd cent);
  - ratio (e.g. 60/40) → `round(amount × ratio)`, other share is the remainder;
  - exact → user types one share, the other is derived;
  - all-mine / all-yours → 0 or `amount` (covers "I paid for your thing" and "my treat").
- Balance is **always derived** by summing the ledger, never stored — so concurrent edits cannot desync it.
- Settle-up is just another ledger entry of kind `payment`; "all square" is `balance === 0`.
- Editing or deleting an old expense changes the balance retroactively; show that plainly in the entry's history.

**How couples actually split** `[S]`: equal; proportional to income (same percentage of each income, e.g. 60/40);
"equal leftover" (each keeps the same amount after shared costs); hybrid (big fixed costs proportional, groceries
equal); or fully pooled. Proportional splits need occasional re-tuning when costs or incomes move. One cited
viewpoint holds that couples who pool report less friction than couples who itemize — a reminder that a ledger
must be optional and light, never the default lens on the relationship.

### 1.6 Meal planning

Recurring feature set across couple-oriented planners `[S]`:

- A weekly board with one slot per dinner (optionally lunch / breakfast); drag to rearrange.
- Both partners edit the same week live.
- Planned meals push their ingredients to the shared grocery list, merging duplicates and summing amounts.
- "Already have it" pass before shopping (pantry check).
- Leftovers as a first-class entry that points at an earlier night; freezer tracking.
- Complaints: editing the plan resets the grocery list; stale ingredients from last week leak in; leftover rules
  ignored.

Design consequence: ingredient → list links must be **traceable** (each list item remembers which planned meal
added it) so that un-planning a meal can offer to remove exactly its still-unchecked items and nothing else.

### 1.7 Templates (packing lists and friends)

- Generators build a list from trip length, destination weather and chosen activities `[S]`; we cannot use weather
  (no third-party APIs), but **length × activity tags** is fully offline-computable.
- One app learns from past trips and adjusts defaults `[S]` — i.e. "start from last time's list" beats a generic
  template.
- Complaints: generated lists stuffed with irrelevant items that take longer to delete than to type; app always
  dropping you into "create new" `[S]`.
- Sharing is whole-list; per-person assignment ("who brings what") was not found in sources and is an opening.

### 1.8 Offline behavior and concurrent edits (engineering patterns)

| Problem | Robust pattern | Why |
|---|---|---|
| Two people add items at once | One small document per item, client-generated id | Inserts never collide `[S]` + matches brief §4 |
| Two people edit different fields of the same item | Field-level merge (patch), last writer wins per field with a deterministic tiebreak | Whole-object overwrite silently loses the other edit `[S]` |
| Ordering | Each item carries its own sortable position key between its neighbors (fractional index); occasional rebalance | Array indexes break under concurrent insert / move `[S]` |
| Delete vs. edit race | Soft delete (`deletedAt`) kept for a retention window; purge only after both devices have synced | Purging early lets a long-offline phone resurrect deleted rows `[S]` |
| Counters (quantity, tallies) | Atomic increment, not read-modify-write | Two "+1" taps both count |
| Exclusive actions (claim a task, take a turn) | Compare-and-set on the document revision | Exactly one winner; the loser gets a friendly "already taken" |
| Both add the same thing ("milk" twice) | Deterministic id derived from list id + normalized name, so both writes land on one document | The classic two-phone duplicate disappears |
| Long free-text notes | Per-field last-writer-wins is lossy; keep the overwritten text in a small per-item history | A real forum example: a shopping list that lost items after two offline devices merged `[S]` |

Fractional keys are fine for list rows but unsuitable for character-level text (interleaving) `[S]` — do not
attempt collaborative paragraph editing in v1.

---

## 2. What people love

- **It is just there on both phones.** Instant two-way sync is the single most praised property of shared lists `[S]`.
- **Zero-effort organization.** Items sorting themselves into aisle sections, with the section order matching
  *my* store `[S]`.
- **Re-adding regulars in one tap** — favorites, recents, staples `[S]`.
- **The pre-shop heads-up.** "I'm going shopping, anything to add?" and "shopping done" as one-tap pings `[S]`.
- **One number for money.** A single running balance instead of a spreadsheet `[S]`.
- **Talking where the thing is.** Comments on a calendar event; emoji on a transaction `[S]`.
- **Need-based chores.** Color drifting toward "due" instead of dated deadlines; fewer arguments `[S]`.
- **Effort-aware fairness.** Mopping counts more than wiping a counter `[S]`.
- **Pausing life.** Seasonal and vacation pauses `[S]`.
- **Typing a sentence and getting a scheduled task** `[S]`.
- **Offline entry.** Being able to log an expense or tick an item with no signal (supermarkets, travel) `[S]`.
- **Per-thing privacy.** Choosing what the partner sees, list by list or account by account `[S]`.

## 3. What people complain about

- **Paywalls on basics**: daily entry caps and forced waits, calendar horizon limits, photos on events, the number
  of chores, sharing itself `[S]`. (Otter Half's no-monetization rule is a genuine competitive advantage here.)
- **Ads**, especially ones with sound in a planning tool `[S]`.
- **Sync that silently fails** or goes one-directional; duplicated sections created by two people adding `[S]`.
- **Losing your place**: lists that jump or auto-scroll when you check something `[S]`.
- **No way back** for checked-off items `[S]`.
- **Feature sprawl without onboarding**; clunky power-user UI `[S]`.
- **Bloated templates** you have to prune `[S]`.
- **Meal plan ↔ grocery list coupling bugs**: resets and stale ingredients `[S]`.
- **Vacation / pause bugs** that corrupt due dates on return `[S]`.
- **Region lock-in** (uneditable holidays) `[S]`.
- **Scorekeeping and surveillance drift** in chore and money tools; one partner becoming the admin `[S]`.
- **Notification spam** — a push per added item trains people to mute the app `[K]`.
- **Bank linking** — setup friction, staleness, trust concerns `[S]`; irrelevant for us (no third-party APIs).

---

## 4. Recommended tight feature set for Otter Half

Guiding cuts: no bank links, no receipt scanning, no recipe import from the web, no external calendar sync, no
weather — all need third-party services. No leaderboards between partners by default. Everything works with one
partner offline.

### 4.1 Suggested module split

| Module id | Size | What |
|---|---|---|
| `us-plan-kit` (kit) | M | Quick-add parser, repeat-rule engine (schedule- and completion-based), next-occurrence math, local-day helpers, position-key generator, normalized-name ids, money split math. Pure logic, heavily unit-tested; every module below depends on it |
| `us-lists` | L | Groceries, to-dos, free checklists, templates (packing etc.), staples, shopping mode |
| `us-calendar` | L | Month / agenda, events with threads, countdowns, someday tray, surprise events |
| `us-chores` | M | Freshness-based routines by area, effort tiers, pause, gratitude |
| `us-tab` | M | Two-person ledger, split modes, settle-up, recurring bills |
| `us-meals` | M | Weekly dinner board, dish library, ingredients → list with traceable links |

### 4.2 Lists — v1

- List kinds: **Groceries** (sections, quantities, staples), **To-dos** (assignee, due date, repeat), **Checklist**
  (plain), each shared or private-to-author.
- Sticky add bar at the bottom (thumb zone); stays open after each add; suggestions ranked: your history → bundled
  starter words. Comma / newline / paste splits into several items.
- Auto-section from a bundled, freshly written word → section map (about 400–600 common items, 12–14 sections);
  unknown items go to "Other" and the list remembers where you drag them (a per-Raft override document).
- Section order per list, drag to rearrange; later, per-store orders.
- Check-off: no viewport movement; item fades into a collapsed "In the basket" block; snackbar undo; uncheck
  restores its position key. "Clear basket" sweeps checked items into history (which powers Recents).
- Staples: star an item; "Staples" sheet shows starred + frequent items as a tap-to-add grid with an "on the list"
  state so nothing is added twice.
- Who-added dot in the partner's color; long-press for note, quantity, section, assignee.

### 4.3 Calendar — v1

- Month grid + agenda; mine / yours / ours colors (taken from partner identity colors).
- Events: title, all-day or timed, multi-day, place (free text), repeat, reminder offsets, notes, thread.
- Kinds with tiny behaviors: plain, date night, trip (spawns a packing checklist), bill (links to the tab),
  anniversary / birthday (yearly, feeds countdowns).
- Someday tray: undated ideas, drag onto a day.
- Time-zone line for couples apart ("7 pm for you · 1 am for them") — computed locally, no API.

### 4.4 Chores — v1

- Areas (user-defined; not assumed to be rooms of a shared home — works for two separate flats via an area's
  "whose place" tag: mine / yours / ours).
- Routine: name, interval, completion-based by default, effort tier 1–3, optional owner (none = whoever).
- Freshness bar per routine and per area; "What needs love?" view sorted by staleness × effort you have today.
- Done → who + when recorded; routine resets; Shells scaled by effort tier (within platform daily caps).
- Pause per routine and "we're away" for everything; resume shifts `lastDoneAt` forward by the paused duration
  (never rewrites it to a date inside the pause — the reported bug).
- No versus score. A shared weekly "we did N things" total only.

### 4.5 The tab (money) — v1

- Add expense in three taps: amount → who paid → split chip (even / our usual / all mine / all yours / custom).
- "Our usual" ratio set once in settings (default 50/50, no income questions asked).
- One headline: "All square" or "A is up by X". Derived from the ledger.
- Settle up = payment entry (full or partial). History is an append-and-edit ledger with per-entry thread.
- Recurring bills: repeat rule + reminder; each occurrence must be confirmed (amounts vary).
- Single currency per Raft in v1; a second currency with manual rate is "later".
- The whole module is opt-in from the Together menu; nothing else in the app references the balance.

### 4.6 Offline and conflict behavior (applies to all five)

1. **Every row is its own document**; ids are client-generated time-sortable ids, except grocery items which use a
   deterministic id (`listId + ":" + normalize(name)`) so simultaneous duplicates converge.
2. **All edits are field patches** (`merge`), never whole-document `set` after creation.
3. **Quantities and tallies use atomic increment.**
4. **Order is a position key string** per item; moving an item writes one field on one document.
5. **Deletes are soft** (`deletedAt`), filtered in queries, shown in a "Recently removed" drawer for 30 days, purged
   after that only when both members' devices have acknowledged a later revision.
6. **Exclusive actions use compare-and-set**: claiming an item ("I'll get it"), marking a one-off to-do done (so a
   reward is granted once), confirming a recurring bill occurrence.
7. **Idempotent completion of repeating things**: completing a routine writes a completion document whose id is
   `routineId + ":" + dueCycleKey`; two phones completing the same cycle offline produce one completion (first
   writer's name wins; the second sees "already done by …, nice timing").
8. **Offline UI**: writes apply instantly; a small "will sync" wave icon appears on rows not yet acknowledged; a
   single banner (not a blocking modal) when offline. Never disable input offline.
9. **Text conflicts**: when a patch overwrites a note or title changed by the other partner within the last few
   minutes, keep the losing value in `prev` on the document and show a one-tap "restore theirs" chip for a day.
10. **Notification hygiene**: list changes are batched into one inbox line per burst ("added 4 things to
    Groceries"); only explicit pings (heading out, urgent item, your turn) are immediate.

---

## 5. Ideas for Otter Half (original, two-player)

1. **Tide Run (shopping mode).** Whoever is shopping taps "Heading out". The partner gets a "last call" inbox ping
   and a 3-minute window where anything they add lands at the top with a splash. During the run the shopper's phone
   keeps the screen awake, shows big tiles in store order, and the partner at home sees a live "3 of 14 in the
   basket" otter paddling across a progress bar (presence + realtime channel). Ends with "Landed" and a Shell.
2. **One-item flare.** A single-tap urgent ping that must carry exactly one item ("We're out of coffee"). Rate
   limited to a few per day so it stays meaningful; the receiving otter holds up a little flag.
3. **Dibs.** Any list item, to-do or routine can be claimed with compare-and-set: "I've got this". The partner's
   row shows the claimer's otter holding it. Prevents the classic both-bought-milk; claims expire quietly at local
   midnight — no blame trail.
4. **Route memory.** The order in which items get checked during a Tide Run teaches the list that store's aisle
   order (store = a named layout chosen at start). After two or three runs the list sorts itself for that store.
   Both partners' runs train the same layout, so the less frequent shopper benefits from the regular's knowledge.
5. **Pantry tides (staple rhythm).** From the purchase history the app learns each staple's typical gap. When a
   staple is "probably running low" it appears in a gentle "Might be low?" row with add / not yet. Entirely local
   arithmetic (median gap of the last few buys); no nagging, the row is dismissible for the cycle.
6. **Twin-add merge.** Because grocery ids are name-derived, when both partners add the same thing the row shows
   both otters' paw prints and a tiny "great minds" animation instead of a duplicate. Quantities add via atomic
   increment only if both typed explicit quantities; otherwise it stays 1.
7. **Freshness in the Cove.** Each chore area maps to a small visual in the otters' home: a fresh area sparkles, a
   stale one gathers drifting seaweed. Doing a routine clears it on both phones. The meter is a world state, not a
   judgment on a person — no name is attached to staleness.
8. **Thanks, not tallies.** Completing a routine or errand posts a quiet feed line; the partner can answer with a
   one-tap "thank-you shell" sticker (a handful of freshly drawn ones). The weekly summary shows thanks exchanged
   and "things we took care of together", never a per-person comparison. A versus tally exists only as an opt-in
   both partners must switch on, and can be switched off by either.
9. **Whole-job ownership cards.** A routine can be marked "mine, start to finish" (noticing, planning, doing) versus
   "whoever gets to it". Owned routines never notify the other partner. A "Reshuffle" screen lets the couple deal
   the routines as cards between two piles together (Live kit ready-check, drag cards across), with a running
   effort-weight total per pile shown only during the reshuffle.
10. **How does it feel? (blind fairness check-in).** Once a month, each partner privately answers three sliders
    (chores, money, planning: "feels light ↔ feels heavy for me") using private documents. Answers reveal only when
    both have submitted, side by side, with a prompt to talk — plus a Pearl for doing it together. Not a score; no
    history graph by default.
11. **Call it even.** On the tab, when the balance is under a couple-chosen threshold, either partner can offer
    "call it even"; the other accepts and the otters bump paws. Recorded as a zeroing entry labelled as a gift.
    Likewise **My treat**: a split chip that logs the expense for memory's sake with no balance change and posts
    "treated you to …" to the feed.
12. **Split dial.** Instead of a percent text field, a thumb-draggable arc between the two otters; snaps at even,
    "our usual", and thirds; the amounts under each otter update live in whole minor units with the odd cent
    always resting with the payer. Category defaults ("groceries: even", "rent: our usual") are remembered.
13. **Sunday Reset (co-op ritual).** A 10-minute guided session for two (Live kit, or async: one prepares, the other
    finishes): glance at the week's calendar, pick dinners for the board, claim routines, confirm upcoming bills,
    clear the basket. Each step is one screen with a shared "both ready" button. Completing it together in the same
    local week grants Pearls; skipping has no penalty and no streak.
14. **Dinner board with Chef's Secret.** Seven slots; each has a dish, a cook (me / you / together / out), and
    optional tags. A cook can set a slot to "secret" — a private document revealed to the partner at a chosen time
    ("Tonight: it's a surprise · 7 pm"). Planning a dish offers its saved ingredients to the grocery list, each
    tagged with the source slot so un-planning removes only its unchecked items.
15. **Leftover links and "nobody cooks" nights.** A slot can point at an earlier slot ("Tuesday's curry again") or
    be marked as snacks / takeaway. When a slot is empty at a set hour, the board offers a 30-second two-phone pick:
    each partner privately vetoes one of three dishes from their own library and the survivor wins.
16. **Trip kit: mine / yours / ours.** A trip event spawns a packing checklist in three columns. Shared items ("the
    adapter", "tickets") must be claimed by one otter (Dibs). The template starts from the couple's *last* trip
    with matching tags (beach, cold, city, camping, overnight) rather than a bloated generic list, and scales
    countable items by number of nights. Items tagged "morning of" resurface on departure day.
17. **Surprise events.** An event can be private with a public shell: the partner sees only "Something's planned ·
    keep 7–10 pm free · dress: cozy". The planner's notes, list and budget stay private until reveal. Built on
    private documents plus one small public placeholder document.
18. **List → plan → memory pipeline.** Any item on an ideas list (date ideas, films, places) can be dragged to the
    calendar; when the day passes, the event asks both partners "did it happen?" and, if yes, offers to file it in
    Memories with a photo. One object travels through three features instead of being retyped.
19. **Otter-speak quick add.** One input everywhere with a small, learnable grammar and live highlighted chips:
    quantity (`2 lemons`), repeat (`bins every thu`, `sheets every 2 weeks after done`), date (`fri 7pm dinner`),
    person (`@me`, `@them`, `@us`), target (`#groceries`). Chips are tappable to correct, so nobody has to learn the
    grammar — typing just gets faster for those who do.
20. **Leave-behind notes.** Any list item or event can carry a tiny private-until-opened note for the partner
    ("get the fancy chocolate, you earned it"). It shows as a sealed shell on the row and opens with a tap when the
    partner reaches it in the store or on the day.
21. **Gentle catch-up card.** When a partner opens the app after being away, one card summarizes the shared-life
    delta since their last visit ("3 added to Groceries · Saturday changed to 6 pm · bins done · you're all
    square") with deep links — replacing a stack of notifications.

---

## 6. Risks and open questions for the planners

- **Scope.** Six modules is a lot; if capacity is tight, ship `us-plan-kit` + `us-lists` + `us-calendar` first, then
  `us-chores`, then `us-tab`, then `us-meals`.
- **Money tone.** A ledger can read as transactional in a romantic app. Keep it opt-in, quiet, and out of the
  activity feed except for gifts.
- **No assumptions.** Chore areas and the tab must work for couples who do not live together; the dinner board for
  couples who cook apart ("cook-along" nights across two kitchens is a natural later feature).
- **Starter vocabulary** for auto-sections must be freshly written and locale-neutral (no brand names); regional
  words (courgette / zucchini) both map to the same section.
- **Tombstone purge** needs a platform answer: does the SDK expose "both members have synced past revision N"?
- **Deterministic ids** assume the platform lets a module choose document ids; if not, de-duplicate on read by
  normalized name and merge the younger document into the older.
- **Unverified items** marked `[K]` (Bring! tile toggling, AnyList paid-tier specifics) should be re-checked before
  any spec leans on them as precedent. Nothing in the recommendations depends on them.

---

## 7. Sources

Official pages and help centers
- https://anylist.com/features
- https://anylist.com/lists
- https://help.anylist.com/articles/getting-started
- https://getbring.com/en/features/collaborative
- https://getbring.com/blog-posts/your-activities-at-a-glance
- https://www.home-assistant.io/actions/bring.send_message/ (documents the four Bring! ping types)
- https://www.todoist.com/help/articles/introduction-to-recurring-dates
- https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO
- https://support.apple.com/guide/reminders/remn175e6897
- https://support.apple.com/en-bw/guide/reminders/remnbb50db03/mac
- https://sweepy.com/
- https://tricount.com/splitwise-vs-tricount (vendor comparison — biased)

Store listings (feature lists and user reviews)
- https://apps.apple.com/app/anylist/id522167641
- https://apps.apple.com/us/app/-/id580669177 (Bring!)
- https://apps.apple.com/us/app/timetree-shared-calendar/id952578473?see-all=reviews
- https://play.google.com/store/apps/details?id=works.jubilee.timetree
- https://apps.apple.com/app/id407108860 (Cozi)
- https://apps.apple.com/us/app/id1498897320 (Sweepy)
- https://apps.apple.com/app/id595339588 (Tody)
- https://apps.apple.com/us/app/id1504877473 (Nipto)
- https://apps.apple.com/app/splitwise/id458023433
- https://apps.apple.com/us/app/id1157633945 (Honeydue)
- https://apps.apple.com/us/app/plan-to-eat/id1215348056
- https://apps.apple.com/app/id1079999103 (Mealime)
- https://play.google.com/store/apps/details?id=com.YRH.PackPoint
- https://apps.apple.com/us/app/id1208312901 (Packr)

Reviews and comparisons
- https://thesweetsetup.com/apps/anylist-favorite-grocery-shopping-app/
- https://thesweetsetup.com/using-natural-language-with-todoist/
- https://www.macworld.com/article/3048803/anylist-review-grocery-app-crosses-off-nearly-everything-on-our-shopping-list.html
- https://www.trustpilot.com/review/anylist.com
- https://www.morgen.so/fr/blog-posts/shared-calendar-app-for-couple
- https://clickup.com/blog/shared-calendar-apps-for-couples/
- https://remindher.app/timetree-review/
- https://www.capterra.com/p/246790/TimeTree/reviews/
- https://ca.trustpilot.com/review/cozi.com
- https://www.pcworld.com/article/460077/online_tool_cozi_keeps_your_family_organized.html
- https://www.commonsensemedia.org/app-reviews/sweepy-home-cleaning-schedule
- https://www.aol.com/m-no-longer-having-arguments-203000840.html
- https://alternativeto.net/software/sweepy/about
- https://www.itechguides.com/products/sweepy/
- https://www.itechguides.com/products/nipto/
- https://www.apartmenttherapy.com/tody-cleaning-app-review-37282867
- https://heynori.com/article/family-operations-system/best-family-chore-apps
- https://heynori.com/article/family-operations-system/how-to-use-fair-play-cards
- https://www.moneycrashers.com/splitwise-review/
- https://pt.trustpilot.com/review/splitwise.com
- https://www.producthunt.com/posts/plates/reviews
- https://joingerald.com/learn/cash-advance/splitwise-app-review
- https://www.ionos.com/digitalguide/online-marketing/web-analytics/best-bill-splitting-apps/
- https://www.nerdwallet.com/finance/learn/honeydue-app-review
- https://www.experian.com/blogs/ask-experian/honeydue-app-review/
- https://www.cnbc.com/select/honeydue-budgeting-app-review/
- https://www.techradar.com/computing/websites-apps/packpoint

Community threads (anecdotal)
- https://discussions.apple.com/thread/255576178 (duplicate grocery sections)
- https://discussions.apple.com/thread/255514220 (shared list sync)
- https://discussions.apple.com/thread/253490583 (tags not shared)
- https://www.github.com/TandoorRecipes/recipes/issues/3029 (re-adding checked items)
- https://club.useclear.com/t/list-option-to-keep-completed-items-in-same-position/1053
- https://help.zoho.com/portal/en/community/topic/to-do-lists-screwed-up-by-update
- https://community.home-assistant.io/t/local-todo-list-stop-scrolling-to-follow-the-item-i-just-checked-or-unchecked/686079

Couple dynamics and money practice
- https://servanda.ai/resources/real-reason-couples-fight-about-chores (vendor blog)
- https://alphamothers.com/resources/household-chore-apps-create-marital-friction
- https://decode-mag.com/chore-apps-household-fairness.html
- https://uploads-ssl.webflow.com/61bbbd264d65f8787eccf1df/62c6fd22437f8366d5118992_FairPlayDocumentary_DiscussionGuide.pdf
- https://www.ellevest.com/magazine/split-expenses
- https://www.theknot.com/content/how-to-split-expenses
- https://www.nbc.ca/personal/advice/budget/sharing-expenses-as-a-couple-what-approach-to-take.html
- https://chase.com/personal/credit-cards/education/basics/split-rent-couple

Sync and conflict engineering
- https://liveblocks.io/blog/how-crdts-and-sync-engines-keep-realtime-lists-ordered-with-fractional-indexing
- https://madebyevan.com/algos/crdt-fractional-indexing/
- https://dzone.com/articles/offline-first-sync-conflict-resolution
- https://evilmartians.com/chronicles/cool-front-end-arts-of-local-first-storage-sync-and-conflicts
- https://turso.tech/blog/building-local-first-apps-the-complete-guide-to-offline-first-database-sync
