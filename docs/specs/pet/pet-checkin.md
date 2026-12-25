# Fluff-Up (`pet-checkin`)

Feature · size L · priority 1 · domain: the Cove · route `/f/pet-checkin`
Declared kits: `pet-otter-kit`, `pet-cove-kit`. Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit` (`rng` only), `@/core/services`, `@/core/nav`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Where a kit's own spec names a call differently from the overview sketch, the kit's spec wins; the rules here still hold.

Nothing in this module is medical or diagnostic. It records what a person chooses to note about their own day and shows it back to them plainly.

---

## 1. Summary and fantasy

Sea otters groom air into their fur to stay warm; a Fluff-Up is the same thing for a person. In about twenty seconds you drag a little float to where your water is right now (sparkling, still, choppy or foggy), maybe pick a word for it, maybe tap a tag or two, and your otter fluffs up and gets Warmth.

It is built for two without ever being about watching each other. Every entry is yours alone unless you turn a three-step dial: *Just me*, *Sky only* (your partner sees a weather icon over your otter and nothing else), or *Full* (they see the entry together with one thing you would like from them). Their reply options are built from what you asked for, so "some space" gets a quiet lantern and "cheer me on" gets confetti and curious questions. You can take any share back and it leaves no mark.

Hard days get quietly kinder: more Warmth, a shortcut to the calm shelf, and one optional tap to ask for a soft day.

---

## 2. Modes and two-player model

**Model: private solo ritual with consented, per-entry sharing and async reactions.** There are no turns, no realtime sessions and no shared targets in this module.

| Situation | What happens |
|---|---|
| I check in, dial at *Just me* | A private document only I can read. My partner's phone receives nothing from this module. |
| Dial at *Sky only* | My partner sees one of four weather icons over my otter for up to 12 hours. No word, tags, note, time of entry or count. |
| Dial at *Full* | My partner also gets a card with the sea state, my word, tags, optional note and one "what I'd like" chip, plus a reaction tray built from that chip. |
| I withdraw or lower a share | The partner-visible copy, its reactions and (if it was the source) the sky icon are deleted on both phones. Nothing says something was removed. |
| Partner reacts | Async. Reactions are small documents; I see them next time I open the app, or within about a second if I am looking. Reactions earn no Shells, Pearls, Warmth or XP for anyone. |
| Partner is offline or away | Nothing changes for me. Everything in the flow, calendar and insights works alone. Shares and reactions are queued by the SDK and arrive on reconnect. |
| Partner has not joined the Raft yet (`usePartner() === null`) | The sharing dial is replaced by one line ("Sharing switches on when your partner joins the Raft."). Every entry is saved at *Just me*. The partner sections never render. |
| I am offline | Saving works (optimistic writes). Warmth and rewards are granted when the care log call can reach the server; see 4.7. |

**Absence rules (hard requirements):**

- No screen, badge, count, timestamp or copy ever tells one partner that the other has not checked in, checked in privately, or how many entries the other has.
- "No sky icon" is the default state of every otter and is never labelled.
- The partner section of the home screen renders only when there is something to show. There is no partner empty state on the home screen.
- There are no read receipts in either direction: the sharer never learns whether a share was opened, and the reactor never learns whether a reaction was seen. The only optional signal is a one-tap "thanks" paw from the sharer.
- Presence: every screen calls `useCovePresence()`, so presence reads "in the Cove" and nothing finer.

---

## 3. Screens and flows

Routes are inside the feature (`useNav()`); every screen is restorable from its URL.

| Route | Screen | In v1 |
|---|---|---|
| `/` | Home | yes |
| `/new` (optional `?from=`, `?item=`; see below) | The Fluff-Up flow | yes |
| `/saved/:entryId` | Fluffed (after-save moment) | yes |
| `/entry/:entryId` | Entry detail: owner view or partner view, resolved from data | yes |
| `/calendar` (optional `?m=YYYY-MM`, `?d=YYYY-MM-DD`) | Sea-state calendar and day sheet | yes |
| `/shared` (optional `?tab=mine`) | Shared entries: "From {partner}" and "From me" | yes |
| `/settings` | Settings | yes |
| `/insights` | Insights | stage 2 |

Deep links other modules may use: `link('pet-checkin', '/new?from=<from>&item=<careItemId>')` (both optional) and `link('pet-checkin', '/shared')`.

- `from` is a module id **or** an encoded in-app path starting with `/f/` (the kit's `TodayList` and Forage send the path form). Parse it exactly as pet-calm 4.3 does; anything else is ignored. After save, "Done" opens it (module id → `nav.open(id)`; path → `nav.go(path)`); without it, Home.
- `item` is the id of the goal this check-in was launched from (4.7 step 5). `/?item=…` redirects to `/new` with the same query, because older goals were saved with the root as their launch path.
- The flow carries both on to `/saved/:entryId`.

### 3.1 Home (`/`)

Purpose: start a check-in in one tap, see today's own entries, and see anything the partner chose to show.

Top to bottom:

1. `Screen` title "Fluff-Up"; header actions: calendar (`IconButton`, label "Calendar") and settings.
2. **My otter**: `<Otter memberId={me.id} size={132} pose="float" sky={mySky} animate />`. Under it one line: the current sky if I have one ("Your sky shows Still until 8:10 pm", with a text button "Take it down"), otherwise nothing.
3. **Today** (`Section`): my entries for `day.today()`, newest first, as `ListRow`s: time (`formatClock`), `SeaGlyph`, word or state name, share badge (none for *Just me*, "Sky" or "Shared"). Tap opens `/entry/:id`. Empty state inside the section: "Nothing noted yet today. Twenty seconds is plenty."
4. **Gentle day card** (only when `useWarmth().gentleDay` is true; private to me): see 4.8.
5. **Back from {partner}** (only when there are reactions on my shares newer than my `seenReactAt`): one card per entry, "{partner} sent something back", opens the entry.
6. **From {partner}** (only when the partner has an unexpired sky or a full share from the last 48 hours): for each full share a compact card (glyph, word, wish chip label, "Open"); for a sky with no full share behind it, one line: "{Sea state} water over {partner}'s otter." A text link "Everything shared" opens `/shared`.
7. Links row: "Calendar", "Insights" (stage 2; before the threshold the Insights screen itself explains, see 3.8).
8. Sticky footer (thumb zone): primary `Button` "Fluff up" → `/new`. If I already have 12 entries today the button is replaced by the line "That's plenty of fluffing for one day. The water is well recorded."

Loading: cached data renders immediately; no spinner. Offline: a small "Saved on this phone, will sync" note appears only while `useConnection().pendingWrites > 0`.

### 3.2 The flow (`/new`)

One scrolling screen with four cards that reveal in order, and a sticky footer. Minimum path is one drag and one tap.

**Card 1: Sea-state pad** (always visible)

- A square pad, side `min(containerWidth - 32, 320)` px. Horizontal axis is pleasantness (left "rough", right "pleasant"); vertical axis is energy (bottom "low", top "high"). Axis words sit outside the pad in `text-ink-3`.
- The four quadrants are tinted with the state's soft token and carry the state name and glyph in the corner: top-right **Sparkling**, bottom-right **Still**, top-left **Choppy**, bottom-left **Foggy**.
- A round float (a little buoy ring, 44 px touch target) starts at the centre. Pointer down anywhere on the pad moves the float there; dragging follows the pointer; coordinates clamp to the pad.
- Above the pad a live label names the current reading: "Drag the float to where you are" in the dead zone, otherwise the depth phrase and state (4.1), for example "A touch choppy", "Still", "Very sparkling".
- The pad background animates with the reading: wave height follows energy, glints appear on the pleasant side, soft haze on the low unpleasant side. Reduced motion: static tints only.
- Accessibility: the four quadrant labels are real radio buttons in a `radiogroup` named "Sea state"; choosing one places the float at that state's preset point. Arrow keys move a focused float by 0.1. The setting "Pick from a list" (3.7) replaces the pad with four large radio rows.

**Card 2: A word for it** (appears once the pad has a state; optional)

- Heading "A word for it?" with "optional" in `text-ink-3`.
- 15 `Chip`s for the current state (section 6.2), single select, tap again to clear. Changing the pad to a different state swaps the chip set and clears a bank word (a custom word is kept).
- Last chip "+ my own word" opens `promptDialog` (max 24 characters, trimmed). My three most recent custom words for this state appear as chips before it.

**Card 3: What's around it** (optional)

- Collapsed row "Add tags or a line" that expands in place (it starts expanded if my previous entry used tags or a note).
- 24 tag toggles in four labelled groups of six (section 6.3), icon over a short label, at most 8 selected (a ninth tap shows the toast "Eight is the limit. Pick the ones that matter most.").
- One `TextField`, label "One line (optional)", max 140 characters with a counter from 120.
- Stage 2: if this is my first entry of the day, a row of 12 intention icons "One thing for today?" (4.11).

**Card 4: Who sees this**

- `ShareDial` from `pet-cove-kit` with `category="checkin"`; starting value per 4.4.
- At *Sky only*: helper text "{partner} sees a {state} icon over your otter for 12 hours. Nothing else."
- At *Full*: a `WishPicker` (heading "What I'd like", seven single-select chips, 6.4; preselected "Nothing needed"). Choosing "Help with one thing" reveals a `TextField` "The one thing (optional)", max 80 characters. Below, a preview card titled "What {partner} will see" rendered with the exact same component the partner gets, and a `Switch` "Leave my line out" (only when a note exists).
- Not paired: the card shows only "Sharing switches on when your partner joins the Raft."

**Footer**: primary `Button` "Save" (disabled until the pad has a state). Left of it a ghost "Cancel" (asks to confirm only if a word, tag or note was entered).

The draft (pad position, word, tags, note, dial, wish) is kept in `idb-keyval` under `pet-checkin.draft` on this device, restored on reload, cleared on save or cancel, and ignored if older than 2 hours.

Error states: a save cannot fail locally. If the SDK later rolls a write back the platform toast reports it; the entry simply is not there.

### 3.3 Fluffed (`/saved/:entryId`)

Purpose: the reward moment, and the hard-day offers.

- Large otter: pose `groom` for 1.6 s then `float`; face and call by state (section 8). A state line from the saved-lines bank (6.6).
- `CareToast` with the `CareResult` once the care log call resolves. If it has not resolved after 4 s, or it rejected: "Saved. Your Warmth will catch up when you're back online."
- If the entry is *Sky* or *Full*: one line confirming what the partner can see ("{partner} can see a Still sky until 8:10 pm." / "Shared with {partner}.").
- If the entry is *Just me* and I still have an unexpired sky from an earlier entry: "Your sky still shows Sparkling from 9:10 am." with buttons "Leave it" and "Take it down" (4.6).
- If the entry is choppy or foggy: the hard-day card (4.8) instead of any celebration effects.
- "Undo" text button while `now() < undoUntil` (10 minutes): deletes the entry and reverses the care log (4.9).
- Footer: "Done" (to `from` or Home) and a secondary "Add another".
- Reloaded without an in-memory `CareResult`: the screen shows everything except the toast.

### 3.4 Entry detail (`/entry/:entryId`)

The screen resolves its role from data: if the id is one of my entries → owner view; else if `pet-checkin.shared/{id}` exists and was written by my partner → partner view; else the neutral state: `EmptyState` with title "Nothing here right now" and body "Shared Fluff-Ups appear on this page when there are any." and a "Back" button. The neutral state is also what the partner view turns into, live, the moment a share is withdrawn.

**Owner view**

- Header: day and time. Body: `SeaGlyph` large, depth phrase and state, word, tags, note.
- "Edit" opens the same cards as the flow in a `Sheet`. Word, tags, note, dial and wish are editable at any time; the pad is editable only for 10 minutes after creation.
- `ShareDial` inline, live: changing it applies immediately through `setShare` (4.5). When the entry is *Full*: the "What {partner} sees" preview and a text button "Take it back" (same as turning the dial to *Just me*).
- "From {partner}" list of reactions on this entry (4.10): gestures replay their otter animation once; lines show as speech bubbles; asks show an answer field (max 140) and a chip "I'll tell you in person"; offers show "Yes please" and "Maybe later". Every reaction has a small paw button "Thanks".
- "Kept" list: reactions folded into the entry when a share ended (4.5), shown as plain text, visible only to me.
- Danger zone: "Delete this entry" (`confirmDialog`).

**Partner view**

- Header: "From {partner}", day and time.
- The shared card: glyph, state name, word, tags, note (if included), intention (stage 2).
- The wish header line for the chip (6.4), then the reaction tray (4.10). Sent reactions show as selected, each with "Take it back".
- Nothing else. No link to other entries, no history strip.

### 3.5 Calendar (`/calendar`)

Purpose: my own history. Owner only; there is no route that shows a partner's calendar.

- Month grid, week starting on the locale's first weekday. Header with month name and chevrons; swipe left and right also pages. The earliest reachable month is the month of `me.joinedAt`; the latest is the current month.
- Day cell: the date number; if the day has entries, the day's main glyph (4.12) in its state colour and one to three pips for the entry count (three pips means three or more). Days with no entries show only the date number. No markers, totals, percentages or "x of y days" anywhere.
- Tapping a day with entries opens a `Sheet` (`?d=`) listing them (time, glyph, word, tags, note, share badge); tapping one opens its detail. Tapping an empty past day does nothing; tapping today when empty offers "Fluff up".
- Paging to a month whose shard is not loaded calls `db.load` for it and shows `Skeleton` cells until the cache read finishes.
- Empty state (no entries at all): the grid still renders, with the line "Your waters will collect here, one day at a time."

### 3.6 Shared (`/shared`)

- `SegmentedControl`: "From {partner}" (default) and "From me".
- **From {partner}**: the partner's shared entries, newest first, as cards opening the partner view. Empty: "Nothing here right now. Shared Fluff-Ups appear on this page when there are any."
- **From me**: every entry of mine my partner can currently see, newest first, each with "Take it back". Header line: "This is everything {partner} can see. Shared entries stay on their side for 60 days, then drift back to being just yours." Empty: "Nothing shared right now."
- Stage 2: the couple card (4.14) sits above the list on both tabs when its conditions hold.

### 3.7 Settings (`/settings`)

| Setting | Storage | Default |
|---|---|---|
| "Start my dial at" (*Just me* / *Sky only* / *Full*) | `useShareDefault('checkin')` (kit) | kit default, expected *Just me* |
| "On choppy or foggy entries, start at Just me" (`Switch`) | `useMySetting('pet-checkin.roughStartsPrivate', true)` | on |
| "Pick sea state from a list instead of dragging" | `useMySetting('pet-checkin.listPad', false)` | off |
| "Delete all my Fluff-Ups" (danger, `confirmDialog` with typed-free confirm button "Delete everything") | action, see 4.9 | n/a |

A static footer line: "Fluff-Up is a notebook, not a diagnosis. If you are in danger, contact local emergency services or a crisis line."

### 3.8 Insights (`/insights`, stage 2)

Owner only. Before the threshold (4.13): otter in pose `sit` and "Patterns appear here after a couple of weeks of notes. No rush." with no counter. After it, three cards: "Your waters lately", "What often comes with brighter days", "Last week, gently". Details in 4.13.

### 3.9 Home widget (`Widget.tsx`)

A light card: my `OtterAvatar` with my sky if any, the line "Fluff up" (or my latest state and word for today) and, only if the partner has an unexpired sky, their `OtterAvatar` with it. Tap opens `/new` when I have no entry today, otherwise `/`. The widget reads only `pet-checkin.sky` and today's shard.

---

## 4. Rules and mechanics

### 4.1 Pad to state (`pad.ts`, pure)

Coordinates: `x` is pleasantness, `y` is energy, both in `[-1, 1]`, rounded to two decimals. From a pointer at `(px, py)` in a pad with centre `(cx, cy)` and half-side `h`: `x = clamp((px - cx) / h, -1, 1)`, `y = clamp((cy - py) / h, -1, 1)`.

```ts
export type SeaState = 'sparkling' | 'still' | 'choppy' | 'foggy';   // identical to pet-otter-kit SkyIcon
export const DEAD_ZONE = 0.15;
export function padToState(x: number, y: number): SeaState | null;   // null inside the dead zone
export function depth(x: number, y: number): 1 | 2 | 3;
export const PRESET: Record<SeaState, { x: number; y: number }>;      // list mode and radio buttons
```

- `Math.hypot(x, y) < 0.15` → `null` (Save is disabled).
- Otherwise: pleasant when `x >= 0`, high energy when `y >= 0`. `x >= 0 && y >= 0` → sparkling; `x >= 0 && y < 0` → still; `x < 0 && y >= 0` → choppy; `x < 0 && y < 0` → foggy.
- `depth`: `m = max(|x|, |y|)`; `m < 0.45` → 1 ("A touch {state}"), `m < 0.8` → 2 ("{State}"), else 3 ("Very {state}").
- `PRESET`: sparkling `(0.6, 0.6)`, still `(0.6, -0.6)`, choppy `(-0.6, 0.6)`, foggy `(-0.6, -0.6)`.
- "Rough" means choppy or foggy; "pleasant" means sparkling or still.
- A light haptic fires when a drag crosses from one state to another (not into or out of the dead zone).

### 4.2 Entry limits

- Word: a bank word id or a custom string of 1 to 24 characters. Tags: at most 8, stored sorted by tag id. Note: at most 140 characters. One-thing text: at most 80.
- At most 12 entries per local day per person. No minimum interval between entries.
- `day` is `day.today()` at the moment of saving; `at` is `now()`; the id is `newId()`. The entry's shard is `day.slice(0, 7)`.

### 4.3 What each dial level publishes

| Level | Private entry | `pet-checkin.sky/{me}` | `pet-checkin.shared/{entryId}` | Partner notification |
|---|---|---|---|---|
| *Just me* (`me`) | written | untouched | none | none |
| *Sky only* (`sky`) | written | set from this entry | none | none |
| *Full* (`full`) | written | set from this entry | written (whitelisted fields, 4.5) | one inbox item |

The care log entry for a check-in is **always** written with `share: 'me'`, whatever the dial says (4.7). All partner-visible state of this module lives in documents this module can delete, which is what makes withdrawal traceless and keeps check-ins out of the activity feed.

### 4.4 Starting value of the dial

1. Not paired → fixed at `me`, dial hidden.
2. The state is rough and `roughStartsPrivate` is on → `me`.
3. Otherwise → `useShareDefault('checkin')`.

The dial re-evaluates rule 2 when the pad moves between rough and pleasant, but only while the user has not touched the dial in this draft. Saving never changes the stored default; only Settings does.

### 4.5 Share, lower, withdraw (`share.ts`, pure planner plus a thin executor)

```ts
export function buildShared(e: Entry, by: MemberId): SharedEntry;      // strict whitelist
export function planSetShare(input: {
  entry: Entry; next: { share: ShareLevel; wish?: WishChip; oneThing?: string; includeNote?: boolean };
  myRecent: Entry[];                // all my entries with at > now - 12 h, including this one
  reactions: Reaction[];            // reactions on this entry
  now: number; me: MemberId;
}): { ops: BatchOp[]; notify?: 'share'; clear: string[] };             // notification keys to clear
```

`buildShared` copies exactly: `by`, `day`, `at`, `state`, `word`, `tags`, `wish`, `oneThing`, `intent`, and `note` only when `includeNote !== false`. It never copies `x`, `y`, `careId`, `kept`, `editedAt` or anything else. A unit test asserts the key set.

`planSetShare` rules:

- **To `full`** (from anything): merge the entry (`share`, `wish` defaulting to `'nothing'`, `oneThing`, `includeNote`); `set` the shared doc; recompute the sky (4.6); `notify: 'share'` only if the entry was not `full` before.
- **Edit while `full`** (word, tags, note, wish changed): merge the entry and `set` the shared doc again. No second notification.
- **To `sky`**: merge the entry (clearing `wish` and `oneThing`); if it was `full`, apply the withdrawal steps below; recompute the sky.
- **To `me`**: as `sky`, and the entry no longer counts towards the sky.
- **Withdrawal steps** (whenever a `full` entry stops being `full`, is deleted, or is pruned): fold each reaction into the private entry's `kept` array as `{ kind, gesture?, contentId?, text?, at }` (newest four kept); `del` the shared doc; `del` every reaction doc for the entry; add `pet-checkin:share:<id>` and `pet-checkin:react:<id>` to `clear`.
- All ops go in one `db.batch` with no `ifRev`, so they apply together and work offline.

On the partner's phone the shared card, its reactions and the sky simply stop existing. The partner view of that entry becomes the neutral state. Any reaction the partner was composing is discarded without a message. `notify.clear(key)` removes the item from both inboxes, so the sharer's call is enough; as a safety net the receiving client also clears, on module open, any of its own inbox items from this feature whose shared doc no longer exists. Notification text never contains entry content, so a briefly stale item reveals nothing.

**Retention**: a shared copy lives for `SHARE_KEEP_DAYS = 60`. On module open, the owner's client finds its shared docs with `day.diff(today, doc.day) > 60`, loads the entry's shard if needed, and for at most 20 of them per open applies the withdrawal steps and sets the entry's `share` to `'me'`.

**Reconciliation only ever removes visibility.** On module open, for my own data: a shared doc of mine whose entry is missing or not `full` is deleted with its reactions; an entry marked `full` (within the loaded shards) whose shared doc is missing is set to `'me'`; a reaction whose shared doc is missing is deleted. Nothing is ever re-published automatically.

### 4.6 The sky (`sky.ts`, pure)

```ts
export const SKY_TTL_MS = 12 * 60 * 60 * 1000;
export function skyFor(myEntries: Entry[], now: number): Sky | null;
```

- Candidates: my entries with `share !== 'me'` and `at > now - SKY_TTL_MS`. The newest by `at` wins: `{ state, at, until: at + SKY_TTL_MS }`. No candidates → `null`.
- Every share change, edit of a pad position, and entry deletion recomputes `skyFor` and writes the result: `set pet-checkin.sky/{me}` or `del` it, then `bridge.publishSky(state | null)`, which calls the cove kit's `setSky` so the Float draws the same icon (11.3).
- A newer *Just me* entry does not touch the sky. This is deliberate: a sky that vanished whenever a private entry was written would leak that a private entry exists.
- Readers (this module, and the kit or Float scene through the read contract in section 5) show a sky only while `now() < until`. An expired sky is not rendered and has no "expired" state. The owner's client deletes its expired sky doc on its next open and calls `bridge.publishSky(null)`.
- **"Take it down"**: lowers every candidate entry to `me` (which withdraws any that were `full`). If any candidate is `full` the confirm dialog says: "This also takes back {n} entry you shared with {partner}." Otherwise it applies without a dialog.
- A sky has no reaction tray. Tapping the partner's sky line on Home opens a small `Sheet`: "{State} water over {partner}'s otter. That's all they've shared, and that's plenty."

### 4.7 Saving and the care log

Order of operations in `saveEntry(draft)`:

1. Validate (4.2). Build the entry. `rough = state is choppy or foggy`.
2. `db.batch`: `set` the private entry (`opts.private: true`), plus the ops from `planSetShare` for the chosen level. This resolves locally at once.
3. If `rough`: `bridge.markGentleDay()` (section 11.3), awaited for at most 1.5 s and never blocking on failure.
4. Navigate to `/saved/:id` immediately (`replace: true`).
5. In the background: `logCare({ kind: 'checkin', source: 'pet-checkin', refId: entry.item ?? entry.id, label: 'Fluff-Up', share: 'me' })`. `entry.item` is the launching goal, so its row on Today ticks. If the kit rejects with `CoveError('done-for-today')` (that goal is already at its target), log once more with `refId: entry.id`: the check-in still counts. On success, `db.merge` the entry with `careId` and hand the `CareResult` to the Fluffed screen.
6. If the level is `full` and a partner exists: `notify.partner` (section 7).
7. Rainy-day parcels need no call here: the hard-day card mounts the kit's hook (4.8 item 4).

The kit decides Warmth (base 5, or 7 on a gentle day, full value for the first three check-ins of a day and 1 each after that), Shells, the Pearl half, Tide Pool drops, ripples and tide days. This module grants nothing itself and never calls `rewards.grant`.

**Care retry.** `logCare` is optimistic and resolves offline, so this is only a safety net. If step 5 rejects for any other reason, or the app closes first, the entry stays without `careId`. On module mount and whenever `useConnection().online` turns true, for each of my entries with `day === day.today()`, no `careId`, and `at` older than 15 s: `db.merge` `careTry: now()`, then call `logCare` once. Skip an entry whose `careTry` is less than 2 minutes old (another device or tab is on it). Entries from earlier days without `careId` get `careId: 'skipped'` and are never logged late.

### 4.8 Hard days

A rough entry does four things, all on the owner's phone only:

1. **Gentle day**: marked through the kit (11.3) before the care log call, so this very check-in earns the higher base. No document of this module records it, and no partner-facing surface reads it.
2. **In the Lee**: a row "Something steadying, from the In the Lee shelf" that opens `nav.open('pet-calm', '/?shelf=lee&from=pet-checkin')`. Hidden if `pet-calm` is not in the feature registry.
3. **Soft day**: one button, "Let {partner} know I'd like a soft day". One tap calls `setSheltering(true, { share: true })`. The button then becomes the status "Soft day is on. {partner} sees your otter sheltering, nothing else." with an optional row of the seven wish chips ("Anything you'd like?", calling `setSheltering(true, { share: true, wish })`) and a text button "Turn off" (`setSheltering(false)`). The button reflects `useSheltering(me.id)`. Hidden when not paired. It is never preselected and never auto-set.
4. **Rainy-day parcel**: `const parcel = useRainyDayRelease(useWarmth().gentleDay)` from `pet-goods-kit`, called in the hard-day card. The kit releases at most one parcel a day and tells the sender nothing. When `parcel` is not null, a row "A parcel was tucked away for a day like this." opens `nav.open('pet-pockets')` (hidden if that module is not registered). When it is null, no row is shown.

The hard-day card appears on the Fluffed screen for that entry and on Home (as the "Gentle day" card: "Gentle day. Everything counts a little extra, quietly.") for as long as `useWarmth().gentleDay` is true. The Fluffed screen for a rough entry uses no confetti and no upbeat sound.

### 4.9 Edit, undo, delete

- **Edit**: word, tags, note, dial, wish at any time (sets `editedAt`). Pad position and state within 10 minutes of `at`. Changing a state from rough to pleasant does not unmark the gentle day.
- **Undo** (within the kit's `undoUntil`, 10 minutes): `undoCare(careId)` then delete as below.
- **Delete** (any time): withdrawal steps if `full`, `del` the entry, recompute the sky. After the undo window the care log entry stays: the person still showed up.
- **Delete all**: for every month from `me.joinedAt` to now, `db.fetch` the shard and delete my entries in batches of at most 100; delete my shared docs, the reactions on them, my sky doc and the device draft. Reactions I sent to my partner's entries are not touched.

### 4.10 Reactions and the tray (`tray.ts`, pure)

A reaction is one small shared document. Kinds:

| Kind | What it is | Doc id | Limit per entry |
|---|---|---|---|
| `gesture` | A content-free otter moment (table below) | `<entryId>.g.<gestureId>` | one per gesture |
| `line` | A prewritten line (`contentId`) or own words (`text`, max 140) | `<entryId>.line` | one |
| `ask` | A tell-me-more prompt (`contentId`) | `<entryId>.ask` | one |
| `offer` | A prewritten offer (`contentId`) | `<entryId>.offer` | one |

Sending is `db.set` on the fixed id, so a double tap or a retry cannot duplicate. `line`, `ask` and `offer` can be replaced by sending another. "Take it back" is `db.del`. Reactions never grant rewards.

Gestures:

| `gestureId` | Label | Otter (`OtterReaction` on the reactor's otter) | Call |
|---|---|---|---|
| `paw` | "Seen, with love" | pose `wave`, face `tender` | `purr` |
| `lean-in` | "I'm listening" | pose `sit`, face `tender` | `coo` |
| `cheer` | "Hooray for you" | pose `cheer`, face `delighted`, `celebrate('stars')` | `whistle` |
| `proud` | "So proud" | pose `paws-up`, face `proud` | `twitter` |
| `silly` | "Silly otter incoming" | pose `juggle`, face `cheeky` | `chuckle` |
| `hug` | "Hug saved for later" | `OtterPair scene="hug"`, `celebrate('hearts')` | `hum` |
| `lantern` | "Lantern left on" | pose `float`, face `calm`, a small lit lantern drawn beside the otter | none |
| `on-it` | "On it" | pose `carry`, face `happy` | `chirp` |

```ts
export function trayFor(shared: SharedEntry): {
  header: string;                  // wish header line, 6.4
  gestures: GestureId[];
  lineBank?: 'listen' | 'cheer' | 'hug';
  ownWords: boolean;
  asks: string[];                  // three prompt ids, or empty
  offers: string[];                // offer ids, or empty
  notifies: boolean;
};
```

| Wish | Gestures | Line bank | Own words | Asks | Offers | Notifies sharer |
|---|---|---|---|---|---|---|
| `listen` | `lean-in`, `paw`, `hug` | listen | yes | no | none | yes |
| `cheer` | `cheer`, `proud`, `paw` | cheer | yes | yes | none | yes |
| `distract` | `silly`, `paw` | none | yes | no | the 8 distraction offers | yes |
| `space` | `lantern` | none | no | no | none | **no** |
| `hug-later` | `hug`, `paw` | hug | yes | no | none | yes |
| `one-thing` | `on-it`, `paw` | none | yes | no | the 4 help offers | yes |
| `nothing` | `paw` | none | no | no | none | yes |

**Shared wins.** When the shared state is pleasant and the wish is not `space`, the tray additionally gets the gestures `cheer` and `proud` (if not already there) and asks are enabled. Asks are three prompt ids chosen deterministically with `rng(entryId)`: one tag-specific prompt if any of the entry's tags has prompts (the first such tag in tag-id order), then one for the state, then one general; missing slots are filled from the general pool; no duplicates.

For a rough entry with `listen`, `space`, `hug-later` or `nothing`, the tray never shows asks, offers or anything that suggests fixing.

**Sharer's replies** (merged into the reaction doc's `reply` field): any reaction → `thanks`; an `ask` → `answer` with text (max 140) or `in-person`; an `offer` → `yes` or `later`. One reply per reaction; a new reply replaces the old one. The reactor sees a reply as a small paw or a quoted line under what they sent.

**New-ness** is tracked per person with `useMySetting('pet-checkin.seen', { shareId: '', reactAt: 0 })`: opening `/shared` or a partner view stores the newest shared id seen; opening an owner view stores the newest reaction `at` on it. These markers are never visible to the partner.

### 4.11 Intention icons (stage 2)

On the first entry of a local day, one optional intention from 12 (section 6.8), stored as `intent` on the entry and included in a full share. It is a private plan for the day, never checked or scored later.

### 4.12 Day glyph for the calendar (`calendar.ts`, pure)

`dayMain(entries)`: the state with the most entries that day; ties go to the state of the latest entry among the tied states. `pips = min(entries.length, 3)`.

### 4.13 Insights maths (`insights.ts`, pure; stage 2 screen, tested in v1)

**Window**: the 60 local days ending today, inclusive. **Ready** when the window holds at least 14 entries on at least 7 distinct days.

**Day tone**: for each day with entries, `m = mean of x over that day's entries`. `m >= 0.15` → `bright`; `m <= -0.15` → `rough`; otherwise `mixed`.

**Card 1, "Your waters lately"**: the last 28 days as a ribbon of day glyphs (days with entries only, in order, no blanks drawn), and the mix of entries by state in the window as a four-segment bar with glyph, name and count per segment. One sentence from the dominant state ("Mostly still water, with some sparkle."): dominant is the highest count; the "with some" state is the second highest if it has at least 20% of entries; a tie for first reads "A real mix lately."

**Card 2, "What often comes with brighter days"** (co-occurrence):

```ts
export interface FactorStat {
  id: string; kind: 'tag' | 'care'; withDays: number; brightWith: number;
  withoutDays: number; brightWithout: number; lift: number; strength: 'often' | 'a-bit';
}
export function brighterWith(days: DayRow[], opts?: Partial<typeof LIMITS>): FactorStat[];
export const LIMITS = { minDays: 10, minWith: 5, minWithout: 5, minBrightWith: 4, minLift: 0.20, strongLift: 0.35, max: 3 };
```

- A `DayRow` is `{ day, tone, tags: Set<string>, care: Set<CareKind> }` for each day in the window with at least one entry. `tags` is the union over the day's entries. `care` comes from `useCareRange(from, to)` filtered to `by === me.id`, with `'checkin'` removed (it is present on every row by construction).
- Factors are the 24 tags and the remaining care kinds.
- For a factor: `withDays` = rows containing it, `withoutDays` = the rest, `brightWith` and `brightWithout` = how many of each are `bright`. `lift = brightWith / withDays - brightWithout / withoutDays`.
- A factor is reported only if: total rows ≥ 10, `withDays` ≥ 5, `withoutDays` ≥ 5, `brightWith` ≥ 4, and `lift` ≥ 0.20.
- Sort by `lift` descending, then `withDays` descending, then `id` ascending. Return at most 3. `strength` is `'often'` when `lift ≥ 0.35`, else `'a-bit'`.
- Worked example for the tests: 23 rows; "outside" on 9 of them, 7 bright; the other 14 rows have 6 bright. `lift = 7/9 - 6/14 = 0.349` → reported, strength `'a-bit'`.
- Wording (hedged, counts shown, no percentages): `'often'` → "Days with **{label}** were brighter more often than not: {brightWith} of {withDays}, against {brightWithout} of {withoutDays} without." `'a-bit'` → "Days with **{label}** leaned a little brighter: …". Card footer, always: "A pattern in your own notes, nothing more. It can't say what causes what."
- Nothing to report: "No clear patterns yet, and that's fine. Tags help this page notice things."
- Only positive associations are shown. There is no "what comes with rougher days" list in this module.

**Card 3, "Last week, gently"** (`composeWeekly`, pure): about the previous `day.weekKey` week, shown when that week has at least 3 entries. Up to four sentences from templates (section 6.7), chosen with `rng(weekKey + ':' + me.id)`:

1. Opening by the state that was the day glyph on the most days; a tie → the "mixed" openings.
2. Word line: if one word was used at least twice, "'{word}' came up {n} times."; else if two or more different words were used, name the first two; else omit.
3. Companion line: a tag or care kind present on at least 2 bright days that week and on more bright days than rough days (highest count, ties by id); else omit.
4. Closing: from the soft closings when rough days outnumber bright days that week (and add the In the Lee row), otherwise from the plain closings.

The summary also appears once as a dismissible card on Home at the first open of a new week when Insights are ready; dismissal is stored in `useMySetting('pet-checkin.weeklySeen', '')` as the week key.

No scores, grades, averages presented as ratings, trends presented as progress, or any diagnostic language appear anywhere on the screen.

### 4.14 Couple card (stage 2)

Shown at the top of `/shared` to both partners when **each** of them has at least 3 documents in `pet-checkin.shared` with `day` within the last 28 days. It is computed only from `pet-checkin.shared`, so it contains only what both chose to share in full.

- "Waters you've shown each other": an unattributed ribbon of the up to 16 most recent shared glyphs from both partners, in time order.
- One sentence from the dominant shared state ("Between you, the shared water has been mostly still.").
- "Days you both shared": up to the 3 most recent days on which both have a shared entry, each drawn as two glyphs side by side.
- "A word you both reached for": if the same word appears in both partners' shared entries, name the most recent one.
- No per-person counts and no blanks; if the condition stops holding the card is simply absent.

---

## 5. Data model

All collections belong to `pet-checkin`. Nothing here uses compare-and-set, sealed documents or realtime channels: every document has one writer per field (the entry, shared copy and sky are written only by their owner; a reaction's body only by the reactor and its `reply` only by the sharer, as merge patches on different keys), and nothing is contested. Convergence relies on the SDK's ordinary sync.

```ts
import type { ShareLevel, WishChip } from '@/kits/pet-cove-kit';
type MemberId = string; type LocalDay = string;            // 'YYYY-MM-DD'
export type SeaState = 'sparkling' | 'still' | 'choppy' | 'foggy';

/** pet-checkin.entries.<YYYY-MM>   id = newId()   PRIVATE to its author (opts.private: true), never revealed */
export interface Entry {
  v: 1;
  day: LocalDay; at: number;               // server ms
  x: number; y: number;                    // pad position, -1..1, 2 decimals
  state: SeaState;
  word?: string; wordCustom?: boolean;     // bank id, or free text when wordCustom
  tags: string[];                          // tag ids, sorted, max 8
  note?: string;                           // max 140
  share: ShareLevel;                       // 'me' | 'sky' | 'full'
  wish?: WishChip; oneThing?: string;      // only meaningful when share === 'full'
  includeNote?: boolean;                   // default true
  intent?: string;                         // stage 2
  item?: string;                           // care item (goal) this was launched from; refId of the care log entry
  careId?: string;                         // care log entry id, or 'skipped'
  careTry?: number;                        // last care retry attempt, server ms
  kept?: KeptReaction[];                   // reactions folded in when a share ended, max 4
  editedAt?: number;
}
export interface KeptReaction { kind: Reaction['kind']; gesture?: string; contentId?: string; text?: string; at: number }

/** pet-checkin.shared   id = the entry's id   visible to both; written and deleted only by its author */
export interface SharedEntry {
  v: 1; by: MemberId; day: LocalDay; at: number;
  state: SeaState; word?: string; tags: string[]; note?: string;
  wish: WishChip; oneThing?: string; intent?: string;
}

/** pet-checkin.sky   id = memberId   visible to both; written and deleted only by that member */
export interface Sky { v: 1; state: SeaState; at: number; until: number }

/** pet-checkin.reactions   id = '<entryId>.g.<gestureId>' | '<entryId>.line' | '<entryId>.ask' | '<entryId>.offer' */
export interface Reaction {
  v: 1; entryId: string; from: MemberId;
  kind: 'gesture' | 'line' | 'ask' | 'offer';
  gesture?: string; contentId?: string; text?: string;     // text: own words on a line, max 140
  at: number;
  reply?: { kind: 'thanks' | 'answer' | 'in-person' | 'yes' | 'later'; text?: string; at: number };
}
```

Notes:

- **Sharding.** The overview lists `pet-checkin.entries`; following the platform's rule for append-only logs it is sharded by month as `pet-checkin.entries.<YYYY-MM>`. On module open load the current month and the two before it (always at least 60 days: enough for today, the sky window, retention and insights). Older shards load on demand from the calendar.
- **`pet-checkin.shared`** is not sharded: the 60-day retention bounds it to a few hundred small documents.
- **Shared read contract (declared here per PLATFORM section 5).** `pet-checkin.sky` may be *read* by other Cove modules. The Float and `CovePeek` do not need it: they use the kit's `useSky(memberId)`, which `bridge.publishSky` feeds. Rule for readers: render `state` only while `now() < until`; treat a missing or expired doc as "no icon"; never render `at`. Only `pet-checkin` writes it. No other collection of this module may be read by any other module.
- **Device-only state**: the draft (`idb-keyval`, key `pet-checkin.draft`).
- **Per-person settings** (`useMySetting`): `pet-checkin.roughStartsPrivate`, `pet-checkin.listPad`, `pet-checkin.seen`, `pet-checkin.weeklySeen`.
- Document sizes: an entry is under 600 bytes, a shared copy under 500, a reaction under 400.

---

## 6. Content needed

All content ships as typed data in `content/`. Voice: warm, short, lightly witty, second person, gender-neutral. Copy never uses: streak, missed, failed, lapsed, forgot, overdue, lonely, come back, should, must, pet. No clinical or diagnostic terms in any bank.

### 6.1 Sea states (4)

| State | Glyph (24 px box, 2 px rounded stroke; the shape is the cue, colour is secondary) | Token | Pad corner line |
|---|---|---|---|
| Sparkling | two short wave crests with a four-point star above | `shell` / `shell-soft` | "bright and lively" |
| Still | one long flat line with a small ring resting on it | `cove` / `cove-soft` | "calm and easy" |
| Choppy | a three-peak zigzag | `accent` / `accent-soft` | "stirred up" |
| Foggy | three stacked rounded bars, shortening upward, the top one dotted | `pearl` / `pearl-soft` | "low and hazy" |

`SeaGlyph` is drawn in this module (the otter kit draws its own sky icon over the otter; keep the same four silhouettes). Each glyph has an accessible name equal to the state name.

### 6.2 Feeling words (60: 15 per state)

Plain, everyday feeling words a person might actually reach for; lower case; one or two words; no jargon. Stored by id (the word itself, hyphenated). Starting bank, for the builder to adjust:

- **Sparkling**: excited, playful, proud, hopeful, curious, energised, delighted, giddy, inspired, confident, thankful, amused, eager, bold, fizzy.
- **Still**: calm, content, cosy, rested, peaceful, relieved, tender, safe, grateful, unhurried, mellow, settled, soft, at ease, quietly glad.
- **Choppy**: stressed, frazzled, irritated, worried, restless, overwhelmed, on edge, frustrated, angry, jittery, rushed, tangled, prickly, wound up, crowded.
- **Foggy**: tired, drained, flat, low, heavy, blue, weary, numb, stuck, discouraged, disconnected, unsure, hollow, sluggish, wistful.

### 6.3 Tags (24: four groups of six)

Neutral facts about a day, not judgments. `{ id, icon, label, group }`. Labels at most 16 characters.

| Group | Tags (id · icon · label) |
|---|---|
| Body | `slept-well` 🛌 Slept well · `short-night` 🌙 Short night · `moved` 🤸 Moved a bit · `ate-well` 🍲 Ate properly · `water` 💧 Drank water · `body-stuff` 🩹 Body stuff |
| People | `us-time` 💞 Time with us · `friends` 💬 Friends · `family` 🏡 Family · `people` 👥 Lots of people · `alone-time` 🫧 Time alone · `helped` 🤝 Helped someone |
| Doing | `work` 💼 Work · `learning` 📚 Learning · `chores` 🧺 Chores · `made` 🎨 Made something · `played` 🎲 Played · `rested` 🛋 Rested |
| Around me | `outside` 🌤 Got outside · `weather` ☔ The weather · `screens` 📱 Lots of screen · `on-the-move` 🚌 On the move · `money` 🪙 Money stuff · `news` 📰 The news |

### 6.4 "What I'd like" chips (7) and reactor headers (7)

| `WishChip` | Chip label (sharer) | Header line (partner) |
|---|---|---|
| `listen` | Just listen | "{name} would like you to just listen. No fixing needed." |
| `cheer` | Cheer me on | "{name} would love a cheer." |
| `distract` | Distract me | "{name} would like a distraction." |
| `space` | Some space | "{name} would like some space. A lantern says you're near without knocking." |
| `hug-later` | A hug later | "{name} would like a hug later." |
| `one-thing` | Help with one thing | "{name} would like a hand with one thing." (followed by the thing, if written) |
| `nothing` | Nothing needed | "{name} doesn't need anything. Just letting you in." |

### 6.5 Reaction content

- **Line banks**: listen (6), cheer (6), hug (4). One sentence each, at most 60 characters, no advice, no questions in the listen bank. Examples: listen: "I'm here. Take all the time you like." / "That sounds like a lot to carry." / "Thank you for telling me." / "No fixing from me. Just ears." cheer: "Look at you go." / "Proud doesn't cover it." / "Saving a celebration for you." hug: "One hug, held in reserve." / "Arms already open. Claim it whenever."
- **Tell-me-more prompts** (30): 8 general, 6 sparkling, 6 still, 10 tag-specific (two each for `work`, `made`, `moved`, `outside`, `us-time`). Open questions, specific, at most 60 characters, never "why". Examples: general: "What was the best minute of it?" / "How shall we mark it?" / "What do you want to remember about today?" sparkling: "What got the sparkle going?" / "What bit are you proudest of?" still: "What helped the water settle?" / "Where were you when it felt calmest?" tag: `made`: "Can I see what you made?" · `outside`: "What did you notice out there?" · `work`: "What clicked today?"
- **Distraction offers** (8): light, cheap, doable apart or together, no assumptions about living together, money or drinking. Examples: "Game tonight? I'll pick something daft." / "Walk and talk about anything else?" / "I'll send you the silliest thing I can find." / "Call later and I'll talk nonsense at you?" / "Blanket and a film, your pick?"
- **Help offers** (4): "On it. Today." / "Yes. Tell me when." / "I can take part of it." / "Let's do it together."

### 6.6 Saved-screen lines (16: four per state)

One sentence, at most 80 characters, mentions the otter about half the time, never tells the person how to feel. Rough-state lines validate and never cheerlead. Examples: sparkling: "Fur fluffed, whiskers up. Off you go." / "Sparkle noted. Your otter is doing a small spin." still: "Smooth water. Your otter is floating on its back about it." choppy: "Choppy water, noted. Naming it counts." / "Noted, without judgment. Your otter is right beside you." foggy: "Fog noted. Nothing to fix right now." / "Low and hazy is allowed. Blanket deployed."

### 6.7 Insight and summary templates (stage 2)

- Dominant-state sentences: 4 single-state, 12 "mostly X, with some Y" (or one template with slots), 1 mix.
- Weekly openings: 3 per state plus 3 mixed (15). Examples: still: "Last week the water was mostly still." choppy: "Last week had a lot of chop in it, and you kept noting it anyway." mixed: "Last week was a bit of everything."
- Word lines (3 variants), companion lines (3 variants: "{Label} kept turning up on the brighter days."), plain closings (6: "That's the whole report. No grades."), soft closings (4: "Rough water is still water you got through.").
- Care-kind labels for companion lines: a short phrase per `CareKind` ("a slow breath", "a page in Reed Notes", "ticking a goal", …), 14 entries.

### 6.8 Intention icons (12, stage 2)

`{ id, icon, label }`, label at most 18 characters, phrased as a direction, not a task. Examples: 🐚 Go gently · ✅ One thing done · 🤸 Move a bit · 💬 Reach out · 🛋 Rest properly · 🎲 Play · 🌤 Be outside · 👂 Listen well.

### 6.9 Fixed UI copy

Every string quoted in sections 3 and 4 is final copy unless the builder finds a banned word in it.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** Only through `logCare` (kit-owned numbers): Warmth 5 per check-in (7 on a gentle day; full value for the first three check-ins of a day, then 1 each), 2 Shells per care entry within the kit's daily limit, the Pearl half and Tide Pool drops as for any care. This module never calls `rewards.grant` or `rewards.spend`. Sharing, reacting, replying and thanking grant nothing.

**Notifications** (`notify.partner`, all `kind: 'info'`; titles never contain a state, word, tag or note):

| Moment | Title | Body | Link | Key |
|---|---|---|---|---|
| An entry becomes *Full* | "{me} shared a Fluff-Up" | `space`: "No reply needed." · others: none | `link('pet-checkin', '/entry/<id>')` | `pet-checkin:share:<entryId>` |
| First reaction on an entry (tray `notifies` true) | "{me} sent something back" | none | `link('pet-checkin', '/entry/<id>')` | `pet-checkin:react:<entryId>` |
| Sharer answers an ask | "{me} answered your question" | none | same | `pet-checkin:answer:<entryId>` |

- A sky-only share, a lantern on a `space` entry, a "thanks", "yes" or "later" reply, an edit and a withdrawal send nothing.
- At most 3 share notifications per sharer per local day; further full shares that day arrive silently.
- Withdrawal calls `notify.clear` for the share and react keys.
- This module schedules no reminders and never notifies anyone about the absence of a check-in.

**Activity feed.** Nothing, ever. Check-ins are logged to the care log at `me` level so the kit posts nothing either.

**Stats.** None recorded with `stats.record`; there are no head-to-head or per-person public numbers. Tide days and "tides together" come from the kit's care log.

---

## 8. Juice and delight

- **Pad**: an SVG water surface. Wave amplitude and speed follow `y`; on the pleasant side small glints twinkle, more of them as `x` rises; on the low rough side a soft haze layer fades in; on the high rough side the waves sharpen to peaks. The float bobs with the waves and leaves a brief ripple ring where it is dropped. `haptics.light()` on crossing between states; `sfx.play('splash', { volume: 0.4 })` on release.
- **Word chips** pop with a small squash; the chosen chip floats up to sit beside the live label.
- **Save**: the otter does `groom` for 1.6 s, its outline puffing slightly (the "fluff"), then settles. By state: sparkling → face `delighted`, call `chirp`, eight small fur-puff particles; still → face `calm`, call `purr`; choppy → face `thoughtful`, call `coo`, no particles; foggy → face `tender`, call `hum`, a blanket corner slides up. No full-screen celebration on save; `CareToast` carries the numbers.
- **Sky**: when my sky is set the icon drifts in over my otter; on the partner's phone it fades in over my otter without any banner.
- **Reactions**: each gesture plays its `OtterReaction` (table in 4.10) once on the sharer's phone when first seen, and immediately as a preview on the reactor's phone when sent. `cheer` and `hug` use `celebrate('stars')` and `celebrate('hearts')`. The lantern is silent: a warm glow that swells once.
- **Withdrawal** has no animation on the partner's side: the card is just not there on the next render.
- **Calendar**: glyphs in the current month draw in with a 12 ms stagger on first view.
- All sound, haptics and motion go through `@/core/fx` and the otter kit, so device preferences apply.

---

## 9. Accessibility and settings

- The sea state can be chosen without dragging: quadrant radio buttons are always in the accessibility tree, arrow keys move the float, and "Pick from a list" swaps the pad for four radio rows. The live label is an `aria-live="polite"` region announced only when the state or depth changes.
- State is never colour alone: each has a distinct glyph shape and its name in text wherever it appears, including calendar cells (`aria-label="Tuesday 3, Still, 2 entries"`).
- All tags, chips, gestures and dial steps are real buttons with text labels; icons are decorative (`aria-hidden`). Touch targets at least 44 px; tag toggles are 64 px wide tiles.
- Text scales to 200% without horizontal scroll; chip rows wrap; the pad shrinks no smaller than 240 px.
- Reduced motion: static pad tints, no wave or particle animation, otter poses change without tweening, reactions show a still pose with the label.
- Otter scenes have text descriptions through the kit's `label` prop ("{name}, fluffing up").
- Works in both themes using semantic tokens only.
- Settings are listed in 3.7. Sharing defaults lean private; the rough-seas rule is on by default so that privacy never requires a visible change.

---

## 10. Acceptance checklist

1. `padToState` returns `null` inside radius 0.15 and the documented state on every boundary: `(0, 0.5)` sparkling, `(-0.01, 0.5)` choppy, `(0.5, 0)` sparkling, `(0.5, -0.01)` still, `(-0.5, -0.5)` foggy; `depth` switches at 0.45 and 0.8.
2. A check-in can be saved with one pad placement and one tap; word, tags, note and intention are all optional.
3. Saving creates a private entry in `pet-checkin.entries.<YYYY-MM>` and calls `logCare` once with `kind: 'checkin'`, `refId` = the launching goal's id when there is one, else the entry id, and `share: 'me'`; `CareToast` shows the result; the otter plays the groom animation. Launched from a goal on Today, that goal's row is ticked afterwards; launched from a goal already done today, the check-in is still logged, and "Done" returns to where it came from.
4. Saving offline succeeds; the entry appears in Today at once; the care log call is retried on reconnect exactly once and `careId` is set.
5. Several entries in one day work, up to 12; the thirteenth is declined with the friendly line.
6. *Just me*: after sync, the partner's phone has no new document from this module and shows no change on any screen.
7. *Sky only*: the partner sees the correct icon over the sharer's otter on Home for 12 hours, and in the Cove scene until then or the sharer's local midnight, whichever is first; nothing else; after `until` it is not rendered.
8. *Full* requires exactly one wish chip (default "Nothing needed"); the partner's card shows state, word, tags, note (unless left out) and the wish header; `buildShared` output contains no `x`, `y`, `careId` or `kept`.
9. The reaction tray matches the table in 4.10 for all seven chips; a `space` share offers only the lantern and sends the sharer no notification.
10. A pleasant shared entry offers the cheer and proud gestures and three tell-me-more prompts chosen deterministically from the entry id; a rough `listen` share offers no asks and no offers.
11. Sending any reaction, reply or thanks changes no wallet value and no Warmth on either phone.
12. Withdrawing a full share (dial to *Just me*, "Take it back", delete, or "Take it down") removes the shared doc, its reactions and the sky on both phones; the partner's open detail screen turns into the neutral state; no copy anywhere mentions removal; the sharer's private entry remains with the reactions folded into `kept`.
13. A newer *Just me* entry leaves an existing sky unchanged, and the Fluffed screen offers "Take it down".
14. A choppy or foggy entry shows the hard-day card: the In the Lee link (when `pet-calm` is registered), the soft-day button that sets and unsets Sheltering, and no confetti; none of this is visible on the partner's phone except Sheltering when the button was tapped.
15. The calendar shows a glyph and pips on days with entries, nothing on other days, no counts or totals; paging loads older months; the day sheet lists entries; no route shows a partner's calendar.
16. "From me" on `/shared` lists exactly the documents the partner can read, and each can be taken back there.
17. Before a partner has joined, the flow saves at *Just me* with the single explanatory line and no partner section renders anywhere.
18. `brighterWith` reproduces the worked example (lift 0.349, strength `'a-bit'`) and returns nothing when any minimum is not met; `skyFor`, `planSetShare`, `buildShared`, `trayFor`, `dayMain` have passing tests.
19. **Two-phone scenario** (`e2e.play.mjs`): A picks Sparkling by radio, the word "proud", *Full* with "Cheer me on", saves. B sees the card on Home and the sky over A's otter, opens it, sends "Hooray for you" and a prompt. A sees both, answers the prompt; B sees the answer. A then saves a Choppy entry at *Just me*: B's screens are unchanged and still show the Sparkling sky. A takes back the first entry: B's card and sky disappear and B's open detail shows the neutral state.
20. No console errors; no network requests other than `/api`; nothing written outside `pet-checkin.*` collections except through kit and platform calls; both themes; no horizontal scroll at 360 px.

---

## 11. Build notes

### 11.1 Size and files

Size L. v1 is about 2,600 to 3,000 lines including content, tests and the e2e script.

```
src/features/pet-checkin/
  feature.ts            manifest: id 'pet-checkin', title 'Fluff-Up', tagline 'A 20-second check on your waters',
                        icon '🫧', order 30, needsPartner false, widget
  App.tsx               routes; useCovePresence(); open-time jobs (reconcile, prune, care retry, sky cleanup)
  types.ts              Entry, SharedEntry, Sky, Reaction, SeaState
  pad.ts                padToState, depth, PRESET                      + pad.test.ts
  sky.ts                skyFor                                         + sky.test.ts
  share.ts              buildShared, planSetShare, reconcile, dueForPrune   + share.test.ts
  tray.ts               trayFor, pickAsks                              + tray.test.ts
  calendar.ts           dayMain, monthGrid                             + calendar.test.ts
  insights.ts           dayTone, brighterWith, stateMix, composeWeekly + insights.test.ts
  store.ts              hooks over the SDK: useMyEntries(months), useShared(), useSky(memberId), useReactions(entryId),
                        saveEntry, setShare, deleteEntry, sendReaction, replyTo, takeDownSky, deleteAll
  bridge.ts             publishSky, markGentleDay (11.3); parseFrom.ts beside it
  content/              states.ts, words.ts, tags.ts, wishes.ts, reactions.ts, lines.ts, insightCopy.ts
  ui/                   SeaPad.tsx, SeaGlyph.tsx, WordChips.tsx, TagGrid.tsx, WishPicker.tsx, SharedCard.tsx,
                        ReactionTray.tsx, ReactionList.tsx, HardDayCard.tsx
  screens/              Home.tsx, Flow.tsx, Fluffed.tsx, EntryDetail.tsx, Calendar.tsx, Shared.tsx, Settings.tsx,
                        Insights.tsx (stage 2)
  Widget.tsx
  e2e.play.mjs
  README.md
```

### 11.2 Pure logic that needs unit tests

- `pad.ts`: every quadrant, every boundary, the dead zone, depth thresholds, presets map to their own state.
- `sky.ts`: newest shared candidate wins; private entries ignored; 12-hour expiry edge (`at + TTL` exactly is expired); empty → `null`.
- `share.ts`: `me → full` produces entry merge, shared set, sky set and one notify; `full → me` produces shared delete, all reaction deletes, `kept` fold (cap 4), sky recomputed from the remaining entries, both keys cleared; `full → sky`; edit while full sends no notify; `buildShared` key whitelist and `includeNote: false`; `reconcile` only ever emits deletes and downgrades; `dueForPrune` at 60 and 61 days.
- `tray.ts`: the matrix for all seven chips times pleasant and rough; asks deterministic per entry id, no duplicates, tag-specific first.
- `insights.ts`: `dayTone` thresholds; the worked example; each minimum individually failing; ordering and cap of 3; `'checkin'` excluded from care factors; `composeWeekly` deterministic for a seed and choosing soft closings on a rough week.
- `calendar.ts`: `dayMain` majority and tie rule; pips cap.

### 11.3 Seams with other modules (`bridge.ts`)

All three are settled; these exports exist today.

1. **Sky over the otter.** This module writes `pet-checkin.sky/{memberId}` and also calls the cove kit through `bridge.publishSky(state: SeaState | null)` = `setSky(state)`. Call it whenever the doc is set, deleted or found expired on open. The kit's icon ends at the sharer's local midnight while the doc lasts 12 hours, so an evening sky leaves the Float a little earlier than it leaves Fluff-Up; that is fine. Inside this module, always read the doc.
2. **Gentle day.** `bridge.markGentleDay()` = the cove kit's `markGentleDay(): Promise<void>`, awaited (at most 1.5 s) before `logCare`, so this very check-in earns the higher base. It is private to the member. Never emulate it with `setSheltering`; Sheltering is self-declared only.
3. **Rainy-day parcels.** `useRainyDayRelease(active): Gift | null` from `pet-goods-kit` is a hook, so it lives in the hard-day card (4.8), not in `bridge.ts`. No `releaseRainyDay()` function is needed.

Component props: `ShareDial { value, onChange, category, compact?, allow? }`, `CareToast { result, durationMs?, onDone?, onUndo? }`.

### 11.4 Risks

- **Privacy regressions are the main risk.** Keep every partner-visible write inside `share.ts` planners, keep `buildShared` a whitelist, and keep the e2e assertions that B's phone is unchanged after a private entry.
- **Care log double counting** from retries across two devices: the `careTry` stamp and the in-memory in-flight set cover it; if the kit dedupes on `refId`, simplify.
- **Sky staleness** when the sharer never reopens the app: readers enforce `until`, so a stale doc is never drawn.
- **Pad on small or tall screens**: the pad plus the first row of word chips must fit above the footer at 360 x 640; test with the keyboard closed and open (`useKeyboardInset`).
- **Month shard boundaries**: an entry saved just after midnight belongs to the shard of its own `day`; today's list, the sky window and retention all read across the three loaded shards.
- **Tone**: every rough-state string is reviewed against section 6; nothing cheerleads, advises or diagnoses.

### 11.5 v1 and later

**v1 (must ship):** the flow (pad, word with custom word, tags, note), share dial with wish chip and preview, sky doc and its read contract, save with care log, retry and undo, Fluffed screen with the hard-day card (gentle day, In the Lee link, soft day, parcel seam), entry detail in owner and partner views, reaction tray with gestures, lines, asks and offers, replies and thanks, withdraw, retention and reconcile, Home, calendar with day sheet, Shared with both tabs, settings including delete-all, notifications, widget, all unit tests in 11.2 (including `insights.ts`), the e2e scenario.

If time runs short, cut in this order and record it in `README.md`: widget, own-words lines, custom words, the "From me" tab (never cut "Take it back" on the entry itself).

**Stage 2 (same module, after v1 passes its checks):** the Insights screen (three cards, section 4.13), the weekly card on Home, the couple card (4.14), intention icons (4.11).

**Later:** day recap card assembled from the day's care and one check-in, shared side by side only when both choose; matching-intention moment for two; adding an entry to a past day (without Warmth); custom tags and hiding unused tags; search by word or tag; an opt-in "what comes with rougher water" view; year-in-waters view; photo on an entry; export.

**Never, by design:** mood scores or averages shown as ratings, self-assessment quizzes, anything inferred about a partner from what they did not share, read receipts, reminders that mention the partner's check-ins, rewards for reacting.

---

## Changes

Corrected against the kits and SDK as built. If you already coded one of these, please adjust it.

- `/new` accepts `item` and both forms of `from`; `/?item=` redirects to `/new`; new optional `Entry.item` (3 routes, 4.7, 5, checklist 3).
- `logCare` uses `refId: entry.item ?? entry.id`, with one fallback on `done-for-today` (4.7).
- `bridge.publishSky` calls the kit's `setSky` on every sky change (4.6, 11.3).
- Rainy-day parcels use the `useRainyDayRelease` hook; `bridge.releaseRainyDay` is gone (4.7, 4.8, 11.3).
