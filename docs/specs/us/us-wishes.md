# `us-wishes` — Wishes

Feature · size L · priority 2 · depends on `us-common-kit`, `us-seal-kit`, `us-plan-kit`
Path `src/features/us-wishes/` · route `/f/us-wishes` · collections `us-wishes.someday`, `.wishlist`, `.gifts`,
`.stash` (private), `.onit` (private), `.drafts` (private); phase 2 adds `.cheatsheet` and `.steps`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the domain rules and kits.
Where a kit's own spec or `index.ts` differs from a signature quoted here, the kit wins; section 11.4 lists every
kit behaviour this spec relies on and the fallback if it is missing.

Two collections are added to the architect's list, each for a stated reason:

- `.gifts`: the shared card a giver chooses to show after a gift is given. The private stash item is **never** made
  shared, because it holds a budget and working notes the giver did not choose to show.
- `.drafts`: half-written forms. The Seal Kit allows one mechanism per collection, so drafts need their own.

Terms used below: **dream** = one entry on the shared Someday list. **Wish** = one entry on a personal wishlist.
**Stash item** = one private gift idea. **Gift card** = the shared story of a gift, after it was given.

---

## 1. Summary and fantasy

*Dreams you share, hints you leave, and secrets you keep until the day.*

Wishes has three rooms. **Someday** is a night sky over the cove: every dream the two of you have is a star, and
when you make one happen it joins your constellation. **Wishlists** is where each of you leaves things you would
love, with up to three marked "hint hint". **Stash** is a chest only you can open, where gift ideas wait next to the
dates they are for.

It is meaningful because it catches what couples usually lose: the "we should do that one day" said on a walk, and
the "oh, I love those" said in a shop window. The best moment comes at the end, when a gift has been given and you
can hand over the note you wrote about it months ago.

**First thirty seconds.** You type "See the northern lights", press Add, and it shoots up into the sky and starts to
twinkle. Your partner opens the app, sees a new star, taps "Me too", and it becomes a bright double star on both
phones.

**After a month.** The sky has dozens of stars, "What about this one?" brings back something you both forgot, the
constellation of things you really did is growing, and the chest quietly says a birthday is 31 days away and you
already have two ideas.

---

## 2. Modes and two-player model

There are no turns, scores or streaks, and nothing ever waits on the other person. Everything is asynchronous over
synced documents. **There is no compare-and-set, no sealed document, no channel traffic and no presence key in this
module.**

| Piece | Model | What I see and do | What my partner sees and does | Partner away or offline |
|---|---|---|---|---|
| Someday list | Shared, either edits | Add, edit, reorder, "Me too", react, talk, mark done | The same list, the same order | Everything works offline and syncs later |
| "Me too" | One mark per person | My own mark only | Their own mark only | Their star turns double when they next sync |
| A dream done | Two independent stamps | Stamp it, one line, one photo | "Were you there too?", their own stamp, line, photo | My stamp and the keepsake land at once. The Pearl waits for the second stamp, without any reminder |
| Wishlists | Each person owns one | Edit mine; read theirs | Edit theirs; read mine | Read from cache |
| "I'm on it" | Strictly private to the person who tapped it | A small mark on their wish | **Nothing at all** | Solo by nature |
| Stash | Strictly private | My ideas, dates, budgets, notes | **Nothing at all, ever** | Solo by nature |
| Gift card | One deliberate share | I choose what it says, after giving | An unwrapping, then the story; can react and add their side | It waits for them as one gift notification |

**Boundaries with neighbours.** An evening you could do this month belongs in Dates. A plan that only lacks a date
belongs in Calendar's Someday tray. Things to buy for the house belong in Lists. A dream is bigger or vaguer than any
of those, and can be sent to Calendar when it becomes a plan.

**Conflict rules.** Plain field merges, later write wins per field. When both edited the same dream's title or "why"
within the kit's window, `patchKeepingPrev` and `useLosingEdit` show the losing person "{name} changed this too" with
their text and "Use mine". Marks and lines are keyed by member id, so two phones never overwrite each other's.

**Different local days.** Each phone uses its own `day.today()` for day pickers, the 45-day window and the "dream of
the day". A one-day difference for a few hours is accepted.

**Not paired yet** (`usePartner() === null`): Someday, my wishlist and the Stash all work. "Their" wishlist shows
the platform's `WaitingForPartner`. "Me too", digests and gift cards are not offered: a given stash item keeps "Show
them the story" hidden until a partner exists, and then offers it.

---

## 3. Screens and flows

### 3.0 Routes

| Path | Screen |
|---|---|
| `/` | Someday (tab 1) |
| `/new` | Someday with the Add sheet open (quick action) |
| `/dream/:id` | Dream detail (ref route for kind `dream`) |
| `/dream/:id/done` | "We did it" form |
| `/made` | Made real: the constellation |
| `/lists` | Redirects (replace) to `/lists/mine` |
| `/lists/mine`, `/lists/theirs` | Wishlists (tab 2) |
| `/stash` | Stash (tab 3) |
| `/stash/new`, `/stash/:id` | Stash item editor |
| `/stash/:id/give` | "Given" flow |
| `/stash/removed` | Recently removed stash items |
| `/gifts` | All gift cards |
| `/gift/:id` | One gift card (ref route for kind `gift`) |
| `/removed` | Recently removed dreams, my wishes and my gift cards. Never mentions the stash |

Literal paths are matched before `:id` paths. Unknown paths redirect to `/`. Every screen restores from its URL.

`App.tsx` calls `useUs()` once, mounts the two runners from 4.8 and 4.9, and wraps the three tab roots in
`Screen title="Wishes" back` with `Tabs` **Someday · Wishlists · Stash**. The app always opens on Someday and never
remembers that the Stash was last open. The Stash tab never carries a badge, dot or count.

**All screens.** Cached content renders immediately; a `Skeleton` of the final height appears only while `loading` is
true. Offline shows the platform's one quiet banner, and no input is ever disabled for being offline (photo pickers
are the only exception, 4.7). `SyncWave` sits on any row whose doc is `pending`. An `:id` that is unknown, removed or
unreadable shows `EmptyState` "This one drifted off" with a button to the tab it belongs to.

### 3.1 Someday (`/`)

Purpose: see your dreams together and add one in under five seconds.

Top to bottom:

1. **The sky** (180 px tall, full bleed; 5.6 and 8.1). One star per open dream (newest 60). Tapping it opens
   `/made`. Overlaid bottom left: "{n} dreams up there", bottom right: "✨ {m} made real" when m > 0.
2. **Add field**: a `TextField` with a rotating placeholder (6.2) and an **Add** button. Enter or Add creates the
   dream with only a title, in the current filter's category if one is selected, otherwise `adventures`. The field
   stays focused so several can be added in a row. A pasted text with line breaks creates one dream per line
   through `splitQuickAdd(text, { commas: false })`, at most 20. Beside it, an `IconButton` ("More options") opens
   the **Add sheet** with whatever was typed.
3. **"What about this one?"** button, shown when at least 3 dreams are open. Opens the spotlight sheet (3.2).
4. **Filter chips**: All, then the six categories that have at least one open dream, then **Both of us** when at
   least one dream has two "Me too" marks. The filter is screen state, not stored.
5. **The list**, ordered by `pos`. A row shows the category emoji, title (two lines at most), a second line with
   "why" (one line, muted) when present, and marks at the right: a filled star tinted with the member colour for one
   mark, a double star for two. Tapping opens the detail. In the All view a drag handle reorders; the row menu holds
   Move up, Move down, Move to top, Edit, Remove. While a filter is on, reordering is hidden.
6. **"Need a spark?"** text button at the end of the list, opening the spark sheet (3.3).
7. Footer links: **Made real** (→ `/made`), **Gifts** (→ `/gifts`, only when at least one gift card exists),
   **Recently removed** (→ `/removed`).

The screen's overflow menu holds **Choose between a few…** (3.2) and **Settings** (9).

**Add / edit sheet.** Title (required, max 80), Category (six chips), "Why this one?" (optional, max 240). Phase 2
adds "When?" here. Save is disabled only when the trimmed title is empty. Adding a title whose `normalizeName` equals
an open dream's shows "Already up there" with **Open it** and **Add anyway**.

**Second card at the top.** When one or more dreams carry a done stamp from my partner and not mine, within the last
14 days, a single `Card` sits under the sky: "{name} says you two did this: {title}" with **I was there too**
(→ `/dream/:id/done`) and **Not me** (hides it on my phone only). Newest first, one card at a time.

**Empty state.** The sky with two faint stars and both otters lying on their backs looking up. "Nothing up there yet.
What's one thing you'd love to do together, someday?" The add field, then three sparks inline.

### 3.2 Spotlight and choosing

**Spotlight sheet** ("What about this one?"). The sky dims, one star swells and drifts down into a card: title,
category, why, "Up there since {month year}", who wants it. Buttons: **Let's do it** (menu: Plan it in Calendar, Talk
about it, We already did it), **Another one**, **Leave it up there** (closes). Selection is in 4.3. If only one dream
is eligible, "Another one" is hidden.

**Choose between a few.** Rows gain checkboxes and a bottom bar "Pick 2 to 6". The button **Let Fair Pick decide**
calls `handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'Which dream next?', options: titles } })`.
The menu entry is hidden when `canHandoff('us-picks', 'new-pick')` is false or fewer than 2 dreams are open.

### 3.3 Spark sheet

"Need a spark?" shows three ideas from the bank (6.1), dealt so that their categories differ. Each has **Add**; after
adding, it flies up and is replaced. **Three more** deals again. Ideas whose normalized title matches any live dream,
open or done, are skipped. When fewer than three remain, it shows what is left and "That's the whole bank. The rest
is up to you two." Nothing is ever added without a tap.

### 3.4 Dream detail (`/dream/:id`)

- Header: big star art, title, category chip, "Added by {name} · {month year}".
- **Why** text, or "Add a why" when empty.
- **Who's dreaming of it**: both avatars. Mine is a toggle button: "Me too" / "I'm in ✓". My partner's is read-only
  and simply absent when unmarked (never "{name} hasn't said yet").
- `ReactionRow target={dreamRef}` with palette `['✨','❤️','😂','🙌','🥹','🌊']`, and `ThreadButton`.
- **We did it!** (primary) → `/dream/:id/done`.
- **Plan it** → Calendar `new-event` handoff `{ title, kind, from: dreamRef }` with no day; `kind` is `'trip'` for
  category `places`, otherwise omitted. Hidden when `canHandoff('us-calendar', 'new-event')` is false. Pressing it
  also merges `sentAt: now()`. While set and the dream is open, the detail shows "Taken to Calendar · {day}" with a
  small clear button. This states only that it was taken there, because this module cannot know whether an event was
  saved.
- **Share in Chat** → `compose` with `share: dreamRef`, hidden when unavailable.
- Menu: Edit, Remove. Removing asks nothing and offers **Undo** in the toast for 6 seconds; it stays in
  `/removed` for 30 days.

A done dream shows its done card instead of the plan buttons: day, photos, each person's line with their `WhoDot`,
**I was there too** when only my partner stamped it, **Add my line** or **Edit my line** and **Add a photo** when I
stamped it, and the menu entry **Not done after all** (4.4).

### 3.5 "We did it" (`/dream/:id/done`)

One screen, no required fields:

1. "You did it." with the title.
2. **When?** Day field, default today, never later than today. Hidden if my partner's stamp already set a day; it then
   reads "{day}, says {name}" with **Change**.
3. **One line to remember it by** (max 140) with a rotating prompt from 6.3.
4. **A photo** (optional, one per person).
5. **Put it in the stars** (primary).

The draft (day and line, never the photo) is kept with `usePrivateDraft('us-wishes.drafts', 'done-' + dreamId)`, and
cleared on save. Saving runs 4.4, plays the constellation moment (8.2), then replaces the route with `/dream/:id`.
If I already stamped it, the screen opens with my values as an edit and the button reads **Save**.

### 3.6 Made real (`/made`)

The constellation, large: done dreams joined in date order. Below it, cards grouped by year, newest first: day, title,
first photo, both lines. Header: "{m} dreams made real" (a Raft total). Tapping a star scrolls to its card. Empty
state: "Your first line gets drawn when you do your first one. No hurry, stars keep."

### 3.7 Wishlists (`/lists/mine`, `/lists/theirs`)

A `SegmentedControl`: **Mine** · **{partner name}'s**.

**Mine.** Header line, always present: "{name} can read this list." (unpaired: "Your partner will be able to read this
list."). Add field and list like Someday, newest at the top, reorderable. A row shows title, note (one line), chips for
price band and "where", and a hint toggle (eyes icon, name "Hint hint"). Open wishes come first; below, a collapsed
**Came true ({n})** section.

- **Editor sheet**: Title (required, max 80), Note such as size, colour or which one (max 300), Price band (four
  chips, none selected by default), Where to find it (max 120, plain text, never turned into a link and never
  fetched), Hint hint switch.
- **Hints** are limited to three open wishes at a time. Turning on a fourth opens a small sheet "Three hints at a
  time keeps them juicy. Swap one?" listing the current three.
- **Row menu**: Edit, Move up, Move down, **Got it myself**, Remove. "Got it myself" always shows the same dialog,
  whatever is true on the other phone: "Mark it as yours? {name} can't tell you if they had plans for it." with **Yes,
  I have it** and **Leave it on**. "Remove" uses the undo toast.

**Theirs.** Read-only. Hinted wishes float to the top with a gentle wobble once per visit; the rest keep the owner's
order. Each row has one button: **I'm on it**. Tapping it makes the private mark, the button becomes "On it · only you
can see this", and the first time ever an explanatory sheet appears (6.5). Tapping again takes the mark back. A mark
offers **Make a plan** which opens `/stash/new` prefilled from the wish. Below: collapsed **Came true**.

Empty, mine: "What would make you grin? Big, small or silly. {name} can peek whenever they like." with three example
placeholders. Empty, theirs: "{name}'s list is empty for now." and nothing else: no nudge button and no suggestion
that they should fill it in.

### 3.8 Stash (`/stash`)

Purpose: a private place to collect gift ideas and be ready for the days that matter.

**The lid.** With the cover setting on (default), the tab opens on a closed sea chest: "Your stash" and **Lift the
lid**. While closed, no item title, count or date is in the DOM, on any `/stash…` route. The lid closes when the page
becomes hidden (`visibilitychange`), when I leave the `/stash…` routes, and after 2 minutes without a touch or key
press. An open editor saves its draft first (3.9). The lid is component state and is never stored. Under the
button: "This keeps it off your screen when someone's nearby. It isn't a lock, so keep your phone's own lock on."

**Open chest**, top to bottom:

1. **Coming up**: one card per occasion in the next 45 days (4.6), soonest first: emoji, title, "in {n} days" (or
   "today", "tomorrow"), and either "{k} ideas tucked away" with their titles and status chips, or "Ideas for this?"
   with **Add one**. The card menu has "Not this time", which hides that occurrence for me only.
2. **On it**: wishes of my partner's that I marked, not yet turned into a plan. Each row shows the wish and **Make a
   plan**. State lines: "{name} has got this one already" when the owner marked it, "{name} took this off the list"
   when removed, both with **Clear**. If its title now differs from my snapshot: "Used to say: {old title}".
3. **Ideas**: remaining open items, grouped by occasion in date order, then "Just because".
4. **Given**: collapsed. Items not shown to my partner read "Between you and the chest" with **Show {name} the
   story**. Shown ones read "{name} has the story" with a link to the gift card.

A `Fab` **Add an idea** opens `/stash/new`. Footer: **Recently removed** (→ `/stash/removed`).

Empty: the open chest with one bubble rising. "Heard them say 'oh, I love those'? Drop it in here. {name} will never
see this chest, not even that you've used it."

### 3.9 Stash item editor (`/stash/new`, `/stash/:id`)

Fields: **Idea** (required, max 80); **For** (occasion picker: every key date with a next occurrence in the next 400
days whose `who` is my partner or both, plus "Just because"); **Budget** (optional; `parseMoney` with
`profile.currency`, "Couldn't read that amount" on failure); **Notes** (max 500); **Why this one?** (max 300, helper
"If you like, {name} can read this after the day. Only if you say so."); **Status** `SegmentedControl`: Idea · Got it ·
Wrapped · Given.

Saving is explicit for a new item. Changes to an existing item save when a field loses focus or a choice is made.
Unsaved text goes to `usePrivateDraft('us-wishes.drafts', 'stash-' + (id ?? 'new'))` at most once a second and when the
page is hidden, so the closing lid never loses anything.

Choosing **Given** goes to `/stash/:id/give`; it does not change the status by itself. Menu: Remove (undo toast).

There is deliberately no photo, no thread, no reaction, no share, no "add to Calendar" and no "add to Lists" here:
each of those would write something the partner could see.

### 3.10 Given flow (`/stash/:id/give`)

Step 1: "You gave it." **When?** Day field, default the occasion's day if it is today or in the past 14 days,
otherwise today; never later than today.

Step 2: "Want {name} to have the story behind it?" A live preview of the gift card, with everything editable: title,
**the thought behind it** (prefilled from Why this one?, max 500), occasion name (toggle), and one optional photo.
Below, in plain words: "They'll see only this card. Never your notes or your budget." Buttons:

- **Show {name} the story**: opens a dialog "Has {name} unwrapped it?" with **Yes, show them** and **Not yet**. "Not
  yet" saves the item as Given and unshown.
- **Keep it between me and the chest**: saves it as Given and unshown.

Either way the story can be shown later from the Given section, with step 2 opening directly. When unpaired, step 2 is
replaced by "Saved. When {partner} joins, you can show them the story." using the platform's generic partner word.

### 3.11 Gift card (`/gift/:id`) and `/gifts`

**Receiver, first open:** a wrapped parcel with the giver's name on the tag. Tap (or press **Unwrap the story**) and
the paper folds back to the card: title, occasion, day, "The thought behind it" as handwriting-style text in the
display face, the photo. Afterwards it opens unwrapped. The giver is never told whether or when it was opened.

Both see `ReactionRow` (palette `['❤️','🥹','😂','🙌','🎁','🦦']`) and `ThreadButton`. The receiver also has
**Add my side** (one line, max 140, `setMySide(giftRef, line)`) and **Say thanks** (`new-thanks` handoff to `us-jar`
with `{ to: giver, about: giftRef }`, hidden when unavailable). The giver has Edit, and **Take this card back**
(confirm: "This removes the card and its keepsake for both of you. The gift stays in your chest.").

`/gifts` lists all gift cards newest first, both directions mixed, with the giver's avatar. No totals per person.
Empty: "Stories behind your gifts end up here, once you decide to tell them."

### 3.12 Recently removed (`/removed`, `/stash/removed`)

Rows with "{n} days left" and **Restore**. `/removed` has sections Dreams (removed by either), My wishes, and My gift
cards. My partner's removed wishes are never listed. `/stash/removed` is behind the lid.

---

## 4. Rules and mechanics

### 4.0 Constants (`constants.ts`)

```ts
TITLE_MAX = 80; WHY_MAX = 240; WISH_NOTE_MAX = 300; WHERE_MAX = 120; STASH_NOTE_MAX = 500;
THOUGHT_DRAFT_MAX = 300; THOUGHT_MAX = 500; LINE_MAX = 140;
PASTE_MAX = 20; HINTS_MAX = 3; SKY_STARS_MAX = 60;
OCCASION_WINDOW_DAYS = 45; OCCASION_PICK_DAYS = 400; OCCASION_GRACE_DAYS = 14;
DONE_CARD_DAYS = 14; CREDIT_WINDOW_DAYS = 14; QUIET_AFTER_DAYS = 30;
SPOTLIGHT_MIN = 3; SPOTLIGHT_RECENT = 5; SPOTLIGHT_REST_DAYS = 30;
DIGEST_WAIT_MS = 90_000; DIGEST_GAP_MS = 3 * 3_600_000;
LID_IDLE_MS = 120_000; PHOTO_EDGE = 1600; UNWRAPPED_KEEP = 100;
```

All text is trimmed, inner runs of spaces collapse to one, titles lose line breaks, and everything is cut to its limit
at save. Lengths count Unicode code points. A text that is empty after trimming is stored as absent (`null` in merges).

### 4.1 Adding and ordering

- Dream and wish ids are `newId()`. New entries go to the top: `keyAt(sorted, 0, count)` gives the keys and any
  `fixes`, which go in the same `db.batch`. Pasted lines keep their order.
- Order is `sortByPos` (the kit breaks ties by id), so two phones adding at the top at the same moment agree.
- The author's own mark is set at creation: `wants: { [me.id]: now() }`. Either person toggles only their own key.
- Each creation calls `moment('wish.added', {})` once per item (the kit pays at most three times a day). Dreams and
  wishes both count. **Stash items and "I'm on it" never call it.**
- Position is per collection. My wishlist is sorted among my wishes only.

### 4.2 Editing and removing

- Dreams: either person, through `patchKeepingPrev` for `title` and `why`; category is a plain merge.
- Wishes: only the owner's phone offers edits. Gift cards: only the giver's.
- Removal of dreams, wishes and gift cards: kit `softDelete`; restore: kit `restore`. Restored items keep their
  position. Removing a done dream also calls `unkeep(dreamRef)`; restoring it re-keeps it from its `done` data.
- On first open each local day, `purgeRemoved` runs for `.someday`, `.wishlist` and `.gifts`; the private purge for
  `.stash` is in 4.5. Blobs of a purged dream or gift are removed only if its keepsake is not kept.

### 4.3 "What about this one?" (`pickSpotlight`, pure)

Input: open dreams, `today`, a seed, and my last five spotlight ids (`useMySetting('us-wishes.spotlight', [])`).

1. Candidates: open dreams, excluding those with `sentAt` in the last 30 days. If that leaves none, use all open.
2. Drop my recent ids, as long as at least one candidate remains.
3. Sort by `lastTouched = max(createdAt, editedAt, ...wants values)`, oldest first, ties by id.
4. Keep the first `max(3, ceil(n / 2))`, then pick one uniformly with `rng(seed)`, where the seed is
   `` `${today}.${me.id}.${tap}` `` and `tap` counts openings and "Another one" presses in this session.
5. Prepend the id to the recent list, keep five.

The widget's **dream of the day** uses the same function with the seed `dailySeed('us-wishes')` and an empty recent
list, so both phones show the same dream whenever their data matches.

### 4.4 Doing a dream

A dream is **done** when `done` exists with at least one mark. **Made together** means marks from both members.

**Stamping** (`stampDream(id, { day, line, photo })`):

1. If a photo was chosen, upload it first (4.7).
2. Build the merge: `done: { marks: { [me.id]: now() }, sides: { [me.id]: { line, photo } } }`, plus `done.day` when no
   day exists yet or I changed it. Merge it with a plain write, so it works offline.
3. `keep({ kind: 'dream', day, title, by, source: dreamRef, sides, photos })`, where `sides` holds each non-empty line,
   `photos` holds the members' photos (first stamp's first), and `by` is `'both'` when both marks exist, otherwise the
   stamping member. The kit derives the id from the source, so repeating this is safe.
4. When the celebration closes, `markDone(dreamRef)`, which opens any "after this" letters written for it.

**Second stamp.** Same function on the other phone. If both stamped while offline, both days are valid; the later
write wins, and the settle step below repairs the keepsake.

**Settle step** (part of the runner, 4.8): for each dream with both marks, if its keepsake is kept but its `by` is not
`'both'`, or its day differs from `done.day`, re-keep it from the dream document. If the keepsake was removed by
someone (`isKept` is false), it is left alone and never recreated.

**Editing** my line, photo or the day re-runs steps 1 to 3 without step 4. A replaced photo's blob is removed after
the new document is saved.

**Not done after all.** Removes my mark and side. If no mark is left, set `done: null`, call `unkeep(dreamRef)`, and
the dream returns to the open list at its old position. If my partner's mark remains, the dream stays done as theirs
and the keepsake is re-kept with their part only. Only my own stamp can be removed. Rewards are not taken back, and
since the key is the dream id, doing it again never pays twice.

**"Not me"** on the second-stamp card is stored in `useMySetting('us-wishes.notMe', {})` as `{ [dreamId]: now() }`,
pruned after 14 days. The detail screen still offers "I was there too".

### 4.5 The privacy contract (the most important rule in this module)

**Nothing about a stash item or an "I'm on it" mark reaches the other phone, unless the giver shows a gift card.** That
includes the fact that one exists.

1. `private/store.ts` is the only file that names `us-wishes.stash` or `us-wishes.onit`, and the only file that writes
   to them. Its write helpers take no visibility argument and always pass `{ private: true }`, on `set` and on
   `merge`. This matters because a merge onto a document that no longer exists **creates** it, and without the flag it
   would be created shared.
2. `patchPrivate(coll, id, patch)` first checks `db.get(coll, id)?.data`; if there is nothing, it does nothing and
   returns `'gone'`.
3. The Plan Kit's `softDelete`, `restore` and `patchKeepingPrev` are **not** used on these collections, since they
   merge without the private flag. The store has its own `removePrivate`, `restorePrivate` and `purgePrivate` (sets
   `deletedAt`; clears it; `db.del` after 90 days). `useRecentlyRemoved` may be used because it only reads.
4. `db.reveal` is never called in this module.
5. No `moment`, `notify`, `keep`, `react`, thread, handoff, `RefChip`, `setPresence`, channel message, shared setting
   or console output is triggered by stash or mark activity. The wallet, feed, counters and keepsakes are all shared,
   so even a Shell would be a clue.
6. No photos in the stash. Blobs are not private documents: the data export lists every blob of the Raft to both
   members. A gift photo is uploaded only when the story is shown.
7. The shell already publishes presence as the feature id only, so a partner sees "in Wishes" and never "in Stash".
   This module never calls `setPresenceRoute`.
8. Stash contents never appear in the widget, quick actions, `keywords`, tab badges or `/removed`.
9. UI on the other person's side never hints at the possibility. Dialogs that touch it ("Got it myself") show the
   same words in every case.

### 4.6 Occasions (`occasions.ts`, pure)

A stash item may hold `occ: { dateId, day, title, emoji }`, a snapshot of one occurrence of a key date.

- **Eligible key dates**: `who` is my partner's id or `'both'`, and `kind` is `anniversary`, `birthday`, `visit` or
  `custom`. Countdowns are excluded, since they usually mark a trip and not a gift. My own birthday is never
  offered. While unpaired, only `who: 'both'` qualifies.
- **Card window**: `nextKeyDate(d, today).inDays` from 0 to 45 inclusive.
- **Which occurrence an item belongs to** (`resolveOcc(item, dates, today)`), first match:
  1. The key date is gone: keep the snapshot (title and day as stored).
  2. The snapshot day is still an occurrence, meaning `nextKeyDate(d, occ.day).inDays === 0`: keep the snapshot, so an
     item for this year's birthday does not silently roll to next year.
  3. The date was moved: use `nextKeyDate(d, today)`, and store the new day the next time the item is saved.
- **After the day.** For 14 days, an item that is Got it or Wrapped shows "Did {title} go well?" with **I gave it**
  (→ give flow). After that, or for one that is still an Idea, the item simply moves to "Just because", showing its
  snapshot as "was for {title}", with **Use for next time** when the key date recurs. Nothing is ever labelled late.
- "Not this time" is stored in `useMySetting('us-wishes.occHide', {})` as `{ [dateId]: day }` and applies only while
  that day is the next occurrence. Hidden cards' items still appear under Ideas.
- Several key dates on the same day each get their own card, ordered by title.

### 4.7 Photos

One photo per person per dream and one per gift card, images only, through `blobs.upload(file, { maxEdge: PHOTO_EDGE })`.
Uploading needs a connection. Offline, the picker is replaced by "Photos need a connection. Save now and add it
later.", and saving works without it. If an upload fails, keep the form open with everything typed, show "The photo
didn't make it. Try again, or save without it." and offer both. Nothing else is written until the upload succeeds or
is skipped. Taking back a gift card, or removing a photo, removes its blob after the document write.

### 4.8 Reward watcher (one effect in `App.tsx`, both phones)

For each dream with both marks, where the newer mark is within the last 14 days and `credited[dreamId]` is unset
(`useMySetting('us-wishes.credited', {})`, entries pruned after 60 days):

1. Run the settle step (4.4).
2. `moment('dream.done', { key: dreamId, about: dreamRef, quiet: diff(done.day, today) > 30 })`.
3. Set `credited[dreamId]`.

Each phone credits its own member; the kit pays the Raft part once per key. A person who never opens Wishes within
14 days still gets the shared Pearl through their partner's phone, and only misses their three Shells.

### 4.9 Digests (`digest.ts`, pure decision; one runner in `App.tsx`)

Adding five dreams must be one notification, not five. The runner uses private settings `told.dreams` and `told.hints`
(each `{ upTo, sentAt }`) under `us-wishes.told`.

- **Pending dreams**: live, open dreams I created after `told.dreams.upTo`. **Pending hints**: my open wishes whose
  `hintAt` is after `told.hints.upTo` and whose hint is still on.
- The runner evaluates when Wishes opens, 90 seconds after the last relevant change, and when the page becomes hidden
  or I leave the feature. It sends a kind only if something is pending and at least 3 hours have passed since that
  kind was last sent. Otherwise the items stay pending until the next evaluation.
- After sending, set `upTo` to the newest pending time and `sentAt` to now. If `notify.partner` returns `null` because
  there is no partner, leave the setting untouched; when a partner joins, set both `upTo` values to now without
  sending, so nobody is greeted by a backlog.
- Opening `/` clears the dream digest on the reader's phone; opening `/lists/theirs` clears the hint digest.

### 4.10 "I'm on it"

- The mark's id is the wish id, so there is at most one. It stores a title snapshot.
- Only wishes with `by === partner.id` can be marked, and `private/store.ts` refuses any other (it does nothing and
  returns `'not-yours'`). The owner's screens never read `.onit`.
- **The owner's phone never writes or deletes at a mark's id either.** The id is guessable, and a write to a partner's
  private document is refused as `forbidden`, which would give the mark away. So "Got it myself", removing, restoring
  and purging a wish touch only `us-wishes.wishlist`.
- **Make a plan** opens the editor prefilled with title, `wishId`, and notes made of the wish's note, price band and
  "where". Saving creates the stash item and sets `stashId` on the mark in one batch; the row leaves "On it".
- Removing a stash item with a `wishId` keeps the mark but clears `stashId`, so it returns to "On it".
- If the owner removes the wish or marks it "Got it myself", the mark stays and shows its state line (3.8). An item
  already planned shows the same line in its editor.
- Clearing a mark is `db.del`; a private document's removal is not visible to the partner either.

### 4.11 Showing a gift (`showGift`, giver only)

Runs only from the "Yes, show them" button. In order:

1. Upload the optional photo (4.7).
2. One `db.batch`:
   - `set us-wishes.gifts/{stashId}` with exactly the fields in section 5.3 and nothing else. Build the object field by
     field; never spread the stash item.
   - private `merge us-wishes.stash/{stashId}`: `{ status: 'given', givenDay, shownAt: now() }`.
   - if the item has a `wishId` and that wish exists, is live and has no `got`:
     `merge us-wishes.wishlist/{wishId}`: `{ got: { at, how: 'gift', giftId }, hintAt: null }`.
   - if a mark exists: `del us-wishes.onit/{wishId}`.
3. `keep({ kind: 'gift', day: givenDay, title, body: thought, photos, by: me.id, source: giftRef })`.
4. `moment('gift.given', { key: giftId, about: giftRef, quiet: diff(givenDay, today) > 30 })`.
5. `notify.partner` (section 7).

The gift id equals the stash id, so a double tap or a retry writes the same card once, and it reveals nothing, since
the stash document itself remains unreadable. Every step is an ordinary write and works offline without a photo.

**Editing** a shown card merges the card and re-keeps it, with no new notification. **Taking it back** soft-deletes the
card, calls `unkeep(giftRef)`, calls `notify.clear` for its key and clears `shownAt`; a wish that came true stays so.
Showing it again re-creates it under the same id and pays nothing new.

**Given without a card** writes only the private merge `{ status: 'given', givenDay }`. No counter goes up. This is
intentional: `giftsGiven` counts stories told, and a counter that moved by itself on a birthday morning would give the
game away.

---

## 5. Data model

All documents carry `v: 1`. Readers go through a validator per type (`parseDream`, `parseWish`, …) that returns
`null` for a document missing its title or author, so a stray partial document is skipped and never crashes a list.

### 5.1 `us-wishes.someday` — shared, id `newId()`

```ts
type DreamCategory = 'places' | 'food' | 'skills' | 'home' | 'adventures' | 'tiny-joys';

interface Dream {
  v: 1;
  title: string;                              // ≤ 80
  why?: string;                               // ≤ 240
  cat: DreamCategory;
  pos: string;                                // plan-kit position key
  by: MemberId; createdAt: number; editedAt?: number;
  wants: Record<MemberId, number>;            // "Me too": when. Removed with null
  sentAt?: number;                            // last taken to Calendar
  done?: {
    day: LocalDay;
    marks: Record<MemberId, number>;
    sides?: Record<MemberId, { line?: string; photo?: BlobId }>;
  };
  horizon?: { kind: 'month' | 'year'; key: string };   // phase 2: '2026-06' or '2026'; absent = one day
  deletedAt?: number; deletedBy?: MemberId;
  // plus the previous-value fields that plan-kit's patchKeepingPrev maintains
}
```

### 5.2 `us-wishes.wishlist` — shared, id `newId()`, written by its owner (plus `got` in 4.11)

```ts
type PriceBand = 'small' | 'treat' | 'splurge' | 'dreamy';

interface Wish {
  v: 1;
  by: MemberId;                               // the owner
  title: string; note?: string; band?: PriceBand; where?: string;
  pos: string; createdAt: number; editedAt?: number;
  hintAt?: number;                            // present = "hint hint" is on
  got?: { at: number; how: 'self' | 'gift'; giftId?: string };
  deletedAt?: number; deletedBy?: MemberId;
}
```

### 5.3 `us-wishes.gifts` — shared, id = stash item id, written by the giver

```ts
interface GiftCard {
  v: 1;
  by: MemberId; day: LocalDay; title: string;
  thought?: string;                           // ≤ 500, as edited in the preview
  occasion?: { title: string; emoji?: string };
  photo?: BlobId;
  shownAt: number; editedAt?: number;
  deletedAt?: number; deletedBy?: MemberId;
}
```

It must never contain budget, notes, status history, wish id or creation time of the idea.

### 5.4 `us-wishes.stash` — **strict private**, id `newId()`

```ts
interface StashItem {
  v: 1;
  by: MemberId;
  title: string; notes?: string; thought?: string;
  status: 'idea' | 'got' | 'wrapped' | 'given';
  occ?: { dateId: string; day: LocalDay; title: string; emoji?: string };
  budget?: { minor: number; cur: string };    // currency kept with the amount
  wishId?: string;
  givenDay?: LocalDay;
  shownAt?: number;                           // a gift card exists
  createdAt: number; editedAt?: number; deletedAt?: number;
}
```

### 5.5 `us-wishes.onit` — **strict private**, id = wish id

```ts
interface OnIt { v: 1; by: MemberId; title: string; at: number; stashId?: string }
```

### 5.6 Drafts, settings and derived data

| What | Where | Visible to partner |
|---|---|---|
| Form drafts | `usePrivateDraft('us-wishes.drafts', key)`; key `done-{id}`, `stash-{id}`, `stash-new`. If a key would pass the kit's 40 characters, use the prefix plus the last 30 characters of the id | No |
| `us-wishes.cover` (boolean, default true), `.spotlight`, `.notMe`, `.occHide`, `.credited`, `.told`, `.unwrapped` (`{ [giftId]: at }`, newest 100), `.onitIntro` | `useMySetting` | No |
| Star positions | Derived: `rng('star.' + id)` gives x, y, size and twinkle phase | Same on both phones |

A gift card older than the newest 100 unwrapped entries counts as unwrapped.

**Privacy and write summary**

| Collection | Visibility | Writes | Compare-and-set |
|---|---|---|---|
| `.someday`, `.wishlist`, `.gifts` | Shared | plain set, merge, batch | None |
| `.stash`, `.onit` | Private always | through `private/store.ts` only | None |
| `.drafts` | Private (kit) | through the kit only | None |
| Channels, presence keys | None | None | — |

**Refs**: `dreamRef = { module: 'us-wishes', kind: 'dream', id, title, emoji: '🌠' }` → `/dream/:id`;
`giftRef = { module: 'us-wishes', kind: 'gift', id, title, emoji: '🎁' }` → `/gift/:id`. There is no wish ref and **no
stash ref**. Links in notifications use `link('us-wishes', path)`.

**Volume**: a few hundred small documents after years. No virtualised list is needed.

### 5.7 Phase 2 collections

```ts
// us-wishes.cheatsheet — shared, id = member id, written by that member with per-field merges
interface CheatSheet { v: 1; by: MemberId; fields: Record<CheatField, { text: string; at: number }> }  // text ≤ 200
type CheatField = 'tops' | 'bottoms' | 'shoes' | 'rings' | 'plants' | 'snacks' | 'drinks' | 'colours'
  | 'avoid' | 'never-buy' | 'comfort' | 'surprises';

// us-wishes.steps — shared, id newId()
interface DreamStep { v: 1; dreamId: string; title: string; pos: string; doneAt?: number; by: MemberId;
  createdAt: number; deletedAt?: number; deletedBy?: MemberId }                                      // title ≤ 80
```

---

## 6. Content needed

Tone: warm, a little playful, specific, never pushy. No assumptions about gender, money, bodies, children, religion or
living together. No brands, titles or real venues. Every line below is an example to match, not to copy around.

### 6.1 Spark bank (`content/sparks.ts`) — 72 ideas, 12 per category

`{ id: string; cat: DreamCategory; title: string }`, title at most 60 characters, starting with a verb. At least 8 per
category must cost little or nothing, and at least 4 must work for partners living apart.

| Category | Examples |
|---|---|
| `places` 🧭 | "Sleep somewhere you can hear the sea" · "Get off the train at a stop we've never used" |
| `food` 🍜 | "Learn one soup so well it becomes ours" · "Eat breakfast for dinner somewhere fancy" |
| `skills` 🪡 | "Learn to say something nice in a language neither of us speaks" |
| `home` 🪴 | "Grow one thing we can actually eat" |
| `adventures` ⛰️ | "Stay up for a meteor shower" · "Swim somewhere freezing and brag forever" |
| `tiny-joys` 🫧 | "Spend a whole day saying yes to small things" |

### 6.2 Placeholders (`content/placeholders.ts`)

- Dream titles, 16: "See the northern lights", "A picnic in the rain, on purpose", "Finally learn that dance".
- Why, 8: "Because you talked about it on our second date…", "Because I want to see your face when…".
- Wishes, 12: "Really good socks", "The mug from that market", "An afternoon where nobody needs me".

One is picked per screen visit with `rng`; it does not change while typing.

### 6.3 One-line prompts for a done dream (`content/prompts.ts`) — 16

"What will we still laugh about?", "What surprised you?", "What did the photo miss?", "The best ten seconds were…",
"What would you tell the you who first added this?"

### 6.4 "The thought behind it" prompts — 12

"Where were you when you got the idea?", "What did they say that gave it away?", "What were you hoping their face would
do?", "What nearly went wrong?"

### 6.5 Fixed copy (`copy.ts`)

All strings live here, with `{name}` for the partner's display name. The ones that carry a promise are exact:

- First "I'm on it": title "Your secret's safe", body "{name} won't see this mark, now or later. If they get it
  themselves or take it off the list, you'll see that in your stash." Button "Good".
- Give preview: "They'll see only this card. Never your notes or your budget."
- Price bands: `small` "Small change", `treat` "A nice treat", `splurge` "A proper splurge", `dreamy` "Just dreaming".
- Lid: see 3.8.

Words never used here: "haven't", "waiting on", "overdue", "late", "forgot" about a person, "bucket list".
"Shells" and "Pearl" appear only for the currencies.

### 6.6 Phase 2: cheat sheet labels — 12

`tops` "Top size, and how I like it to fit" · `bottoms` "Bottoms size" · `shoes` "Shoe size" · `rings` "Ring size, and
which hand" · `plants` "Flowers or plants I love (or 'neither')" · `snacks` "Snacks I'd fight for" · `drinks` "My usual"
· `colours` "Colours I actually wear" · `avoid` "Allergies and hard no's" · `never-buy` "Please never buy me" ·
`comfort` "When I'm having a day" · `surprises` "A good surprise, for me, is…"

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** come only from the Common Kit's `moment()`; this module never calls wallet, feed or stats services.

| Moment | When | Pays (kit table) | Feed | Number |
|---|---|---|---|---|
| `wish.added` | I add a dream or a wish | 1 Shell, up to 3 times a day | None | None |
| `dream.done` | Both stamps exist (4.8) | 3 Shells each, 1 Pearl and 10 XP for the Raft, once per dream | "made a Someday happen: {title}" | `dreamsDone` |
| `gift.given` | A gift card is shown (4.11) | 2 Shells and 5 XP to the giver, once per gift | None | `giftsGiven` |

Deliberately unpaid: everything in the stash, "I'm on it", giving without a card, hints, "Me too", edits. The feed
wording above is the kit's and replaces the architect's draft wording.

**Notifications** (to the partner, never to me; platform quiet hours apply):

| Trigger | `kind` | Title | Body | Link | `key` |
|---|---|---|---|---|---|
| Dream digest, one | `gift` | "{me} put a new dream up" | "{title}" | `/dream/:id` | `us-wishes:dreams:{me.id}` |
| Dream digest, more | `gift` | "{me} put {n} new dreams up" | first two titles, "and {n−2} more" | `/` | same |
| Hint digest | `gift` | "{me} left a hint" / "{me} left {n} hints" | "Something on their wishlist says hint hint." | `/lists/theirs` | `us-wishes:hints:{me.id}` |
| First done stamp | `gift` | "{me} says you two did it" | "{title}. Were you there too?" | `/dream/:id` | `us-wishes:done:{dreamId}` |
| Gift card shown | `gift` | "{me} has a story for you" | "It's about something you unwrapped." | `/gift/:id` | `us-wishes:gift:{giftId}` |

The hint body leaves out the title because it can appear on a lock screen in front of others. The done notification is
skipped when `quiet` applies or my partner has already stamped; it is cleared when they open the dream. The second
stamp sends nothing, because the feed line covers it. Threads notify through the kit; reactions never do.

**Never notified**: "Me too", edits, removals, reorders, anything about the stash or marks, an occasion approaching.
There is no reminder for the stash at all, even to its owner, because a reminder appears on a screen others may see.

**Stats**: `dreamsDone` and `giftsGiven` through the kit, both Raft-wide and only going up. No per-person counts.

**Keepsakes**: kinds `dream` and `gift`.

**Widget** (`Widget.tsx`), first match: (1) "{name} says you two did this: {title}" → the dream; (2) an unopened gift
card "🎁 {name} has a story for you"; (3) "New from {name}: {title}" for a dream added in the last 3 days that I have
not marked; (4) the dream of the day "What about: {title}?"; (5) "What's one thing you'd love to do someday?" → `/new`.
It never shows a wish or anything from the stash. No `todayItem` in v1.

---

## 8. Juice and delight

1. **The sky.** A soft night gradient from semantic tokens in both themes (dusk lilac in light, Night Cove in dark),
   calm water in the bottom 24 px with reflected stars. Stars drift by 1 to 2 px and twinkle out of phase with CSS
   only. A star is bigger when both want it, and appears as two small stars orbiting slowly. Stars from my partner that
   arrived since my last visit fall in one after another on opening (at most 5, 150 ms apart, `sfx.play('tick')`).
2. **Adding.** The typed title compresses into a point of light, arcs up along a curve in 600 ms and lands with a
   ring; `sfx.play('whoosh')` then `sfx.play('pop')`, `haptics.light()`. In the list the new row slides in from the top.
3. **Me too.** The second star swings in beside the first and they start orbiting; `sfx.play('match')`,
   `haptics.medium()`. The first time a dream turns double, both otters in the header clap once.
4. **Spotlight.** The sky dims, a star slides down a thread of light into the card; `sfx.play('flip')`. "Another one" lets
   it float back before the next comes down.
5. **Made real.** The star glows, a line draws from the previous done star to this one (900 ms), then the title is
   written beneath; `sfx.play('success')`, `celebrate('stars')`, `haptics.success()`. When the second stamp completes the
   pair: `celebrate('pearls')` and both otters bump foreheads. Their lines appear side by side.
6. **Otters.** Both float on their backs in the water under the sky, holding paws. My partner's otter looks up when
   `usePresence().online` is true and dozes otherwise. Nothing states where they are.
7. **Hint hint.** The eyes icon looks left and right once when switched on; on the reader's side hinted rows wobble once.
8. **The chest.** The lid creaks open with two bubbles and a warm glow from inside; `sfx.play('place', { volume: 0.4 })`. The
   lid closing is silent and instant (no animation), since it may be urgent. Status changes use small props: a
   ribbon appears for Wrapped, and the ribbon unties for Given. No sound plays on any other stash action.
9. **Unwrapping a story.** Two paper flaps fold back in 500 ms, `sfx.play('flip')`, then the thought appears line by line.
   `celebrate('hearts')` once.
10. **Rare touches.** The 5th, 10th, 25th and 50th done dream name the constellation with a title from a bank of 12
    original names ("The Long Way Round", "The Two Paddles"), chosen by `rng('constellation.' + count)`, identical on
    both phones.

With reduced motion: no drift, twinkle, arc or orbit; everything fades in 150 ms and the constellation line appears
complete.

---

## 9. Accessibility and settings

- The sky and constellation are decorative (`aria-hidden`), with a visible text count and the list as the full
  equivalent. Stars in `/made` are not the only way to reach a card.
- Reorder works by handle and by Move up, Move down and Move to top; moves are announced ("Moved to 3 of 12").
- "Me too" and "Hint hint" are toggle buttons with `aria-pressed`. Marks are never shown by colour alone: one star or
  two, plus names in the accessible label ("You and {name} both want this").
- The closed lid is a heading and a button. Closing it moves focus to that button and announces "Stash covered".
- Targets at least 44 px, text up to 200 % without clipping, 360 px without horizontal scroll, both themes.
- All celebrations respect the platform's sound, haptics and motion settings.

**Settings** (a sheet from the overflow menu, exported as `Settings.tsx` too):

| Setting | Default | Scope |
|---|---|---|
| Cover my stash until I lift the lid | On | Me, private |
| Money symbol and dates we celebrate | Link to the kit's `ProfileSheet` and key dates in `us-almanac` | Shared |

The settings screen says "Cover my stash" for everyone, so it says nothing about whether the stash is used.

---

## 10. Acceptance checklist

1. Typing a title and pressing Add creates a dream at the top in one step; it appears on the second phone within about
   a second, in the same position. Adding five offline and reconnecting keeps their order on both phones.
2. A two-line paste creates two dreams; a comma in a title does not split it.
3. A taps "Me too" on B's dream: both phones show a double star. A can never change B's mark.
4. Reordering by drag and by menu gives the same order on both phones, also after both added at the top while offline.
5. "What about this one?" never repeats one of my last five while another candidate exists; the widget shows the same
   dream of the day on both phones.
6. **Two-phone dream scenario.** A stamps "Stay up for a meteor shower" with a line: a keepsake by A exists, no Pearl
   is paid, B gets one notification. B opens it, taps "I was there too" and adds a line. Both see both lines, the
   keepsake is by both, the wallet shows exactly 3 Shells each and 1 Pearl, the feed has one line, and `dreamsDone`
   rose by 1. Reloading either phone or undoing and redoing a stamp pays nothing more.
7. Both phones stamping the same dream while offline ends in one keepsake by both and one Pearl after syncing.
8. Turning on a fourth hint asks to swap; at no time are four hints on. Three hints added within a minute produce one
   notification.
9. **Two-phone secret scenario.** B adds a wish. A marks "I'm on it", makes a plan, sets a budget, a note and an
   occasion, moves it to Got it and Wrapped, removes it and restores it. On B's phone during all of that:
   `db.list('us-wishes.stash')` and `db.list('us-wishes.onit')` are empty after a fresh load, the inbox, feed, wallet,
   keepsakes and presence place are unchanged apart from "in Wishes", and B's wishlist looks the same as before.
10. A then gives it and chooses "Keep it between me and the chest": still nothing changes on B's phone, and
    `giftsGiven` does not move.
11. A then shows the story: B gets one notification and unwraps a card with only the title, thought, occasion, day and
    photo. The `us-wishes.gifts` document has no budget, notes or wish id. The wish moves to Came true, one gift
    keepsake exists, `giftsGiven` rose by 1. Pressing the button twice creates one card.
12. A unit test asserts that every operation produced by `private/store.ts` that can create a document carries
    `private: true`, that patching a missing document writes nothing, and that no other source file contains the two
    private collection names. Marking my own wish is refused, and every owner action on a wish (edit, "Got it myself",
    remove, restore, purge) produces operations on `us-wishes.wishlist` only.
13. "Got it myself" shows the same dialog whether or not the partner marked the wish; the marker then sees "{name} has
    got this one already" in the stash.
14. With the lid closed, no stash title is in the DOM on `/stash` or `/stash/:id`. Hiding the page closes the lid and
    the half-typed idea is still there after lifting it.
15. A birthday of my partner's 45 days away shows a "Coming up" card, 46 days away does not, my own birthday never does.
    An item for this year's date stays with this year after the day has passed.
16. Offline: adding, editing, marking, stamping without a photo, stash work and showing a gift without a photo all
    succeed and sync later. A failed photo upload loses no typed text.
17. Unpaired: Someday, my wishlist and the stash work; `/lists/theirs` shows the waiting state; no action throws. A
    partner joining later receives no backlog of digests.
18. Removed dreams, wishes and gift cards can be restored for 30 days from `/removed`, stash items only from
    `/stash/removed`, and `/removed` never mentions the stash.
19. Deep links `/dream/:id`, `/gift/:id` and `/stash/:id` work after a cold start; unknown ids show the friendly empty
    state; unknown paths go to `/`.
20. 360 px, 200 % text, both themes, reduced motion and a screen reader pass on all three tabs;
    `node scripts/check.mjs us-wishes` and `node scripts/play.mjs us-wishes` succeed.

---

## 11. Build notes

### 11.1 Manifest

`defineFeature({ id: 'us-wishes', title: 'Wishes', tagline: 'Dreams you share, hints you leave, secrets you keep',
icon: '🌠', order: 65, needsPartner: false, load, widget, settings, keywords: ['dreams', 'someday', 'wishlist',
'gift', 'ideas', 'birthday'], quickActions: [{ id: 'new', label: 'Add a dream', icon: '🌠', link: link('us-wishes',
'/new') }] })`. Registry links are full in-app paths, so build them with `link()`.

### 11.2 Files (about 2,600 lines in v1)

| File | Purpose | Lines |
|---|---|---|
| `feature.ts`, `App.tsx` | Manifest; routes, tabs, runners | 170 |
| `types.ts`, `constants.ts`, `refs.ts`, `copy.ts` | Types and validators, 4.0, ref builders, strings | 260 |
| `logic/dreams.ts` | `parseDream`, open and done lists, `lastTouched`, `pickSpotlight`, `keepInputOf(dream)`, stamp and unstamp patches | 200 |
| `logic/wishes.ts` | `parseWish`, order, hint limit, `markState(mark, wish)` | 110 |
| `logic/occasions.ts` | Eligibility, window, `resolveOcc`, grouping | 140 |
| `logic/digest.ts` | `decideDigest`, notification text | 90 |
| `logic/gift.ts` | `giftCardFrom(preview)`, batch builder | 80 |
| `logic/sky.ts` | Star layout, constellation path and names | 90 |
| `store.ts` | Shared reads and writes, `stampDream`, `showGift` | 220 |
| `private/store.ts` | The only access to `.stash` and `.onit` (4.5) | 130 |
| `runners.ts` | Reward watcher with settle step, digest runner, daily purge | 130 |
| `screens/` Someday, DreamDetail, DoneForm, Made, Wishlists, GiftCard, Gifts, Removed | | 700 |
| `screens/` Stash, StashEditor, GiveFlow, `components/Lid.tsx` | | 380 |
| `components/` Sky, Spotlight, SparkSheet, DreamSheet, WishSheet, Chest, Parcel | | 480 |
| `Widget.tsx`, `Settings.tsx` | | 90 |
| `content/*.ts` | Section 6 | 170 |
| `README.md`, `*.test.ts`, `e2e.play.mjs` | | — |

Build order: types, pure logic and `private/store.ts` with their tests; Someday to keepsake; wishlists and hints;
stash with lid and occasions; give flow and gift card; digests and widget; art and juice last.

### 11.3 Pure units that need tests

`pickSpotlight` (fallbacks, no repeats, determinism); stamp and unstamp patches and `keepInputOf` (one mark, two marks,
removal of either); hint limit; `resolveOcc` (unchanged, passed, moved, deleted, 29 February); the 0, 45 and 46 day
edges; `decideDigest` (wait, gap, hint switched off again, joining partner); `giftCardFrom` (exact key set, given an
item with every field filled); `markState`; validators; everything in `private/store.ts` against a fake `db`.

`e2e.play.mjs` runs checklist items 6, 9, 10 and 11 in that order with two phones. In step 9 it must reload phone B
before asserting, so that it checks the server's answer and not only B's cache.

### 11.4 Kit and platform behaviour relied on

| Source | Behaviour | If missing |
|---|---|---|
| sdk | A private document, its edits and its deletion are invisible to the partner; `private` counts only when a document is created | None: stop and report. The stash must not ship without it |
| sdk | `db.batch` accepts `opts.private` per operation | Do the private writes first, then the shared ones, as separate calls |
| shell | Presence publishes the feature id, not the sub-path | Call `setPresenceRoute('/f/us-wishes')` while mounted, and report it |
| common | `keep` with an existing source updates that keepsake; `isKept`, `unkeep` | Skip the settle step; the keepsake stays "by" the first person |
| common | `nextKeyDate(d, from)` returns `{ day, inDays }`, where 0 means `from` is an occurrence | Compute it in `occasions.ts` |
| common | `moment` ignores repeated keys, pays each member and the Raft separately | Guard with `credited` and `hasMoment` only |
| common | `canHandoff`, `handoff`, `ReactionRow`, `ThreadButton`, `setMySide`, `SyncWave`, `ProfileSheet` | Hide the control |
| plan | `keyAt`, `sortByPos`, `softDelete`, `restore`, `useRecentlyRemoved`, `purgeRemoved`, `patchKeepingPrev`, `useLosingEdit`, `normalizeName`, `splitQuickAdd`, `parseMoney`, `formatMoney` | These exist today; no fallback needed |
| seal | `usePrivateDraft`, `markDone` | Drafts: keep them in component state. `markDone`: skip |

### 11.5 Risks

- **A leak is the one unforgivable bug.** Review every import in `screens/Stash*` and `GiveFlow` against 4.5, and treat
  a change to `private/store.ts` as needing its tests re-read.
- **Duplicate memories.** A dream taken to Calendar can produce an event keepsake as well as a dream keepsake. They
  have different sources and are both allowed in v1; linking them is listed under later.
- **Hidden-page work.** Browsers may stop a page as soon as it is hidden. Digests are therefore recomputed from
  documents at the next opening, and the lid closes synchronously in the event handler.
- **Scope pressure.** Cut in this order: constellation names, falling stars on open, `/gifts` list, spark sheet, digest
  runner (send a single notification per 3 hours without counts). Never cut the lid, the undo toasts or the two-phone
  secret test.

### 11.6 v1 versus later

**v1**: Someday with categories, order, "Me too", spotlight, sparks, Calendar, Chat and Fair Pick handoffs; done stamps
to keepsake; Made real; both wishlists with hints and "I'm on it"; the stash with lid, occasions and give flow; gift
cards; digests; widget; removed drawers.

**Phase 2** (specified here, purely additive, build only when v1 passes section 10):

- **Cheat sheet**: a card on top of each wishlist opening `/lists/mine/cheatsheet` or `/lists/theirs/cheatsheet`. Fields
  from 6.6 are all optional, edited in place by their owner, read-only for the partner, each with its "updated {month}".
  Empty fields are visible only to the owner. "Allergies and hard no's" is shown first on the reader's side. No
  notification, no reward, no completeness meter. The header says "{name} can read this".
- **Steps**: up to 12 small steps on an open dream, position ordered, ticked by either person, without names on ticks.
  The row shows "2 of 5 steps". Finishing all steps only offers "We did it!". No reward for steps.
- **Horizons**: "This month", "This year" or "One day" on a dream, stored with the month or year it means. When that
  period ends the dream reads "One day" again by itself, with no message. A filter chip appears for each in use.
- **Still want this?**: on my own list, one wish untouched for 180 days shows "Still want this?" with Yes and
  "Not any more".

**Later**: a favour coupon as a gift type (a card the receiver can redeem, never expiring and never counted); a
"add to wishlist" or "add to Someday" handoff from other modules, which needs a Common Kit change; linking a dream to
the event made from it; budget totals per occasion; private photos in the stash, once the platform supports private
blobs; a printable page of a year's constellation.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **8:** sounds are `sfx.play('name')`; `sfx` itself cannot be called.
- **11.1:** the quick action link is `link('us-wishes', '/new')`.
- **4.10 and checklist 12:** the owner's phone must never write or delete at a mark's id, because the refusal would reveal the mark. The store refuses to mark my own wish.
- **11.4:** removed the outdated note about the Common Kit's `_pending` file.
