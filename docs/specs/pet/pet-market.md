# Tideline Market (`pet-market`)

Kind: feature · Size: M · Priority 2 · Wave 2
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` (plus the platform, `@/core/*`)
Route: `/f/pet-market` · Collections owned: `pet-market.days`, `pet-market.proposals`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Where this spec and the
`pet-goods-kit` spec disagree about a kit call, the kit spec wins. Section 11.4 lists every kit behaviour this
module relies on and section 11.5 lists the requests to other owners, so the builder can check them in one place.

Numbers here are starting values for tuning. Prices are never set in this module: they come from the goods
kit's catalog, and funds come from the platform wallet, which is **one shared wallet for the couple**
(`useWallet()`).

---

## 1. Summary and fantasy

Where the kelp thins out at the tide line, two neighbours keep a small stall. **Quill**, a decorator crab who
wears whatever it finds, lays out things for otters to put on. **Marigold**, a very orange and very house-proud
garibaldi, lays out things for the Holt. Every day there are eight things on the tables, and they are the same
eight things on both your phones, so "did you see the lantern?" is a sentence that works.

It is a shop with the pressure taken out. Nothing is ever retired, nothing is on sale, nothing counts down.
What you saw before comes round again. Heart a thing and the shopkeepers keep it behind the counter for you,
where your partner can see it and quietly buy it. For two people the best part of the market is that second
half: a wish list each, three hearts at most, and a wrapped parcel that lands in a pocket with a note.

---

## 2. Modes and two-player model

The market is **shared state plus asynchronous gifting**. There are no turns and no realtime channel traffic.
Everything is synced documents, kit calls and the route.

### 2.1 What is shared and what is secret

| Thing | Who sees it | How |
|---|---|---|
| Today's tables (stock) | Both, identical | Computed on each phone by `dailyStall(day, raftSeed, { reshuffle })`. Nothing is stored. |
| How many tables are out today | Both | `pet-market.days/{day}.fresh` |
| The shopkeepers' daily lines | Both, identical | Seeded pick from the day and the Raft id |
| Wish lists (three hearts each) | Both | `useWishes(memberId)` from the goods kit |
| What each of you owns | Both | Goods kit inventory |
| A gift between purchase and arrival | Giver only | The kit keeps a gift-bound item hidden until it is in the receiver's pocket |
| "You wrapped this one" on a partner's wish | Giver only | `useMySetting('pet-market.wrapped')`, never synced to the partner |
| Whether a gift has been opened | Nobody but the receiver | The kit shows the sender no state at all |
| Pearl proposals (ask-first mode) | Both | `pet-market.proposals/{itemId}` |
| The wallet | Both | One shared wallet. A gift lowers it by the price; the wallet does not say what for (section 4.9). |

### 2.2 What each partner does

- **Either partner, alone:** browse the tables, try things on their own otter or on their partner's, heart up
  to three things, buy for themselves or for the Raft with Shells, ask for one fresh table a day.
- **The giver:** opens the partner's wishes (or any giftable item), writes a note of at most 140 characters,
  picks a wrap and a delivery (now, at a time, rainy day), and pays. The parcel goes to the partner's pocket.
  The giver gets a private "wrapped" mark and nothing else, ever.
- **The receiver:** sees nothing until the parcel is in their pocket. Then a pocket strip appears on the market
  home (and wherever else the Cove shows the pocket). They open it when they like.
- **Pearl things (two-otter items):** follow the couple's `pearlSpending` mode from `useCoveSettings()`.
  - `open`: either partner spends Pearls directly. Either partner can send a Pearl purchase back for 24 hours.
  - `ask-first`: one partner asks; the other says yes or "not just now" whenever they next visit. A Shell
    route (section 4.7) is always on the same sheet, so the asker never has to wait.

### 2.3 When the partner is away, offline, or not paired yet

Nothing in the market waits for a partner.

- **Partner offline or busy:** no difference to browsing, hearts, buying, or gifting. A gift waits in the kit
  until the partner's phone next syncs. A proposal waits with no expiry. The Shell route is open meanwhile.
- **Not paired yet** (`usePartner() === null`): every screen works. Gift buttons and the partner's wish tab
  are replaced by the UI kit's `PartnerGate` with the line "Gifts open up once your partner joins the Raft."
  `pearlSpending` is treated as `open`. Only two tables can exist in a day (one fresh table).
- **I am offline** (`useConnection().online === false`): browsing, try-on, hearts and asking for a fresh table
  all work from the cache and queue optimistically. Anything that spends (buy, gift, Pearl yes) needs the
  server because it is compare-and-set in the kit; those buttons are disabled with the line "Buying needs a
  connection. Browsing, hearts and try-ons work anywhere."
- **Two devices, same person:** all state is in documents, settings synced across my devices, and the route.
- **Different time zones:** the stall follows each phone's local day (`day.today()`). For the hours where the
  two dates differ the tables differ. The header always shows the stall's date so the couple can tell.

### 2.4 Presence

Every market screen calls `useCovePresence()`. The partner's presence reads "in the Cove" and nothing finer.
The market never shows that the partner is, or was, shopping.

---

## 3. Screens and flows

Route map (all inside `/f/pet-market`):

| Path | Screen | In v1 |
|---|---|---|
| `/` | Today's stall (accepts `?table=1..3`) | yes |
| `/staples` | Staples | yes |
| `/wishes` | Wishes (accepts `?who=me` or `?who=partner`) | yes |
| `/item/:itemId` | Item sheet (accepts `?variant=`, `?try=me` or `?try=partner`, `?from=<moduleId>`) | yes |
| `/gift/:itemId` | Gift composer (accepts `?variant=`) | yes |
| `/pearls` | Pearl shelf and proposals | v1.1 |
| `/sets`, `/set/:setId` | Sets | v1.1 |
| `/round` | Coming round again | v1.1 |
| `/recent` | Recent buys (send back) | v1.1 |
| `/how` | How we spend Pearls | v1.1 |

Every screen renders the UI kit's `Screen` and is restorable from its URL. Unknown `:itemId` or `:setId`
renders `EmptyState` ("That one isn't on any shelf we know. Back to the stall?") with a button to `/`.

Header on every screen: title, back, and one action: a wallet pill showing `Currency kind="shells"` and
`Currency kind="pearls"` from `useWallet()`. The pill is not a button.

### 3.1 Today's stall (`/`)

Purpose: see today's eight things, the same on both phones, and get to everything else.

Layout, top to bottom:

1. **Header.** `Screen title="Tideline Market"`, subtitle "Thursday 14 January" (the stall's local day,
   `formatDay`). The subtitle is how two people in different time zones can tell their stalls apart.
2. **Pocket strip** (only when `usePocket().length > 0`). One card: a wrapped parcel drawn with the gift's
   wrap `ItemArt`, text "Something's in your pocket." Tap: if `getFeature('pet-pockets')` exists,
   `nav.open('pet-pockets', '/')`; otherwise a `Sheet` with the wrap, "From {partnerName}", the note if any,
   and one button "Open it" that calls `openGift(id)` and then shows the item with `ItemArt` and a
   "Lovely" button. With several gifts the sheet handles the oldest; the strip says "2 things are in your
   pocket."
3. **Proposal cards** (v1.1, only in ask-first mode or while any proposal is `open` or `agreed`). See 3.6.
4. **Table pager** (only when more than one table is out). The UI kit's `Tabs` with labels "First table",
   "Fresh table", "Freshest table". Default selection is the newest table, or `?table=`. Selecting a tab
   replaces the route with `?table=n`.
5. **Quill's side.** A panel with Quill's portrait (72 px, section 8), a speech bubble with today's line, and a
   two-column grid of the wearables on the selected table.
6. **Marigold's side.** The same with Marigold and everything on the table that is not a wearable.
   If one side has no items today, that panel shows only the portrait and the fixed line from section 6.3
   ("out combing the wrack").
7. **Fresh table button.** Secondary `Button block`, label "Ask for a fresh table". Under it in `text-ink-3`:
   "One each per day. The earlier tables stay out." After I have used mine the button is replaced by the text
   "You've asked for today's fresh table." When three tables are out (or two while unpaired) it is replaced by
   "Every table is out today."
8. **More of the market.** `ListRow`s with a chevron: "Staples" (always here), "Wishes" (with a small accent
   dot when the partner's wish list has changed since I last opened it, section 4.5), and in v1.1 "Pearl
   shelf", "Sets", "Coming round again", "Recent buys".
9. **Footer line** in `text-ink-3`, always: "Nothing here is ever the last one. Everything comes round again."

Each item is the goods kit's `ItemCard` with:

- `owned` true when I own it or the Raft owns it. The card then carries a text ribbon: "Yours" when
  `owns(itemId, me.id)`, otherwise "In the Raft". An item only my partner owns is not marked as owned (I can
  still get one); its footer adds the small text "{partnerName} has one", which helps avoid doubled gifts.
- `wished` true when it is on my wish list.
- `footer`: `PriceTag` with `affordable` from the wallet, and, when the item is on the partner's wish list, a
  small heart with the partner's `OtterAvatar size={24}` and the accessible text "On {partnerName}'s wishes".
- `onPress`: `nav.go('/item/' + itemId + '?variant=' + variant)`.

Interactions: tap a card to open the item sheet. Long-press a card (500 ms, cancelled by a 10 px move) toggles
my heart directly, with the same rules as the heart button in 3.3.

When the partner asks for a fresh table while I am on this screen, nothing moves under my thumb. The pager
gains a tab and a dismissible pill appears above it: "Quill and Marigold laid out a fresh table." Tap goes to
it.

States:

- **Loading:** eight `Skeleton` cards until the kit's inventory and wishes have read the cache (milliseconds).
  The tables themselves are computed and never load.
- **Empty:** if `dailyStall` returns no slots (a catalog with nothing sold at the market), both panels show
  the "out combing the wrack" line and the Staples row remains.
- **A slot whose item id is not in `CATALOG`, or has no `price`:** skipped silently.
- **Offline:** a one-line banner under the header: "Offline. Looking is free; buying waits for a connection."
- **Day rollover:** `day.today()` is re-read on `visibilitychange`, on window focus and once a minute. When it
  changes, the screen switches to the new day, drops `?table=`, and shows `toast('A new day at the market.')`.
- **First visit:** the welcome basket (section 4.11) is granted and Marigold's bubble shows the welcome line
  once instead of the daily line.

### 3.2 Staples (`/staples`)

Purpose: basics that are always in stock, so there is always something affordable and nobody depends on the
rotation.

- `Screen title="Staples" subtitle="Always here"`.
- A `SegmentedControl`: "To wear", "For the Holt", "Wraps". The choice is kept in the route as `?kind=`.
- A two-column grid of `ItemCard`s as in 3.1, sorted by Shell price ascending, then name.
- Empty segment: `EmptyState` with Marigold's portrait and "Nothing plain on this shelf yet. The tables
  have more."

### 3.3 Item sheet (`/item/:itemId`)

Purpose: look closely, try it on, decide, heart, buy, or wrap. It is a full route styled as a tall sheet
(`Screen tone` set to the raised surface, rounded top, back closes it).

Layout:

1. **Stage** (top third, `bg-surface-2`, 220 px tall).
   - Wearable: `<Otter memberId={who} preview={{ [slot]: wearableId }} pose="float" face="curious"
     size={180} animate />`. A `SegmentedControl` under it: "On {myOtterName}" and "On {partnerOtterName}"
     (the second only when paired); the choice is `?try=`. Tapping the otter toggles the preview off and on
     so the user can compare ("Tap to compare" in `text-ink-3`). When the preview is on, the otter's face
     becomes `delighted` for one second.
   - Duo wearable: two `Otter`s side by side (size 130, facing each other), both with the preview.
   - Decor: `ItemArt size={200}`. If `getFeature('pet-holt')` exists, a ghost button "See it in the Holt"
     that calls `nav.open('pet-holt', '/?preview=' + itemId + '&variant=' + variant + '&from=pet-market')`.
   - Anything else: `ItemArt size={200}`.
2. **Name** in `font-display`, then a row: `RarityDot` plus the rarity word, the kind word ("To wear", "For
   the Holt", "Keepsake", "Wrap"), and, when `def.set` exists, a `Chip` with the set name that opens
   `/set/:setId` (v1.1; plain text in v1).
3. **Blurb** (`def.blurb`).
4. **Variant chips** when `def.variants` exists: one `Chip` per variant with a tint swatch and its name. The
   selection is `?variant=` and drives the stage and the purchase. Default: the variant of the slot it was
   opened from, else the first.
5. **Where it stands**, one line chosen by availability (section 4.3):
   - on a table: "On today's {tableLabel}."
   - staple: "A staple. Always here."
   - Pearl shelf: "From the Pearl shelf: for the two of you."
   - held: "Kept behind the counter while it's on a wish list. No rush."
   - away: "Not on the tables today." plus the round-again phrase from section 4.10.
   - not sold here: the source hint from section 4.10 ("Found on voyages.").
6. **Owned line** when relevant: "In your wardrobe." / "You have one of these." / "The Raft has this."
   / "{partnerName} has one of these."
7. **Heart button** (only for heartable items, section 4.4): an `IconButton` toggle with `aria-pressed`,
   label "Wish for this" or "On your wishes. Remove?".
8. **Sticky footer** with the actions from the matrix in 4.4. The primary action sits lowest. Each button
   shows the price inside it: "Get it for me · 60" followed by the Shell glyph from `Currency`.
   When the raft cannot afford it, the button is disabled and a line above reads "The raft is 34 Shells short
   for this one. It'll keep." When offline, the line from 2.3.

Flows from this screen:

- **Buy with Shells** (for me or for the Raft): one tap, no confirmation dialog, button shows `loading` until
  `purchase` resolves. Success opens the **Bought sheet**: `ItemArt` hopping into a kelp basket, title "It's
  yours." (or "It's yours, both of you." for the Raft), and buttons by kind: wearable for me: "Put it on"
  (calls the otter kit's `equip(slot, wearableId)`, then closes); decor: "Place it in the Holt"
  (`nav.open('pet-holt', '/?place=' + owned.id)`, hidden if `pet-holt` is absent); always "Later"; and a ghost
  "Undo" that calls `refund(owned.id)` and, on `true`, closes with `toast('Back on the shelf. Shells
  returned.')`. Undo is offered for as long as the sheet is open.
- **Wrap it:** `nav.go('/gift/' + itemId + '?variant=' + variant)`.
- **Heart:** section 4.5.
- **Pearl actions:** section 3.6.

States: failure results from `purchase` are mapped in section 4.6. A `ConflictError` or `OfflineError` thrown
by the kit shows `toast("That didn't go through, and nothing was spent. Try again in a moment.")`.

### 3.4 Wishes (`/wishes`)

Purpose: see both wish lists; give from your partner's.

- `Screen title="Wishes"`, `Tabs`: "Mine" and "{partnerName}'s". `?who=` selects the tab.
- **Mine:** three slots. A filled slot is a row with `ItemArt size={64}`, name, `PriceTag`, a "Get it" ghost
  button (opens the item sheet) and a remove `IconButton` (label "Take {itemName} off my wishes"). An unfilled
  slot is a dashed shell outline. Under the slots: "Heart up to three things. They're kept behind the counter
  for you both, and {partnerName} can see them." With no partner: "…kept behind the counter for you."
  With zero hearts the first slot carries the hint "Heart something on the tables."
- **Partner's:** up to three rows with `ItemArt`, name, `PriceTag` and an accent button "Wrap it" (opens the
  gift composer). A row I have a private wrapped mark for (section 4.8) shows "You wrapped this on 12 January."
  in place of the button. If the partner visibly owns the item already, the row is not shown (4.5).
  Under the rows: "They won't know until it's in their pocket."
  Empty: `EmptyState` with the partner's otter (`<Otter memberId={partner.id} pose="float" />`), title "No
  wishes on {partnerName}'s shelf right now.", body "The tables are the same on both your phones, so you can
  always ask what caught their eye.", action "Browse the stall".
- Opening the partner's tab stores the current fingerprint of their list (4.5), clearing the dot on the home
  row.
- Not paired: the partner tab shows `PartnerGate`.

### 3.5 Gift composer (`/gift/:itemId`)

Purpose: turn an item into a parcel for the partner in under a minute.

Guards on entry: not paired → `PartnerGate`. Item not giftable or not purchasable today (4.3, 4.4) → redirect
to the item sheet with `replace: true`.

Layout:

1. **Preview.** The chosen wrap's `ItemArt size={120}` with the item's `ItemArt size={56}` peeking out of the
   corner, and "For {partnerName}" with their `OtterAvatar size={32}`.
2. **Variant chips** if the item has variants.
3. **Note.** `TextArea label="A line to go with it (optional)"`, at most 140 characters, with a live counter
   "0 / 140". Input beyond 140 is not accepted. Line breaks are turned into spaces on save.
4. **Wrap.** A horizontal row of the wraps available to me (4.8), each a 56 px `ItemArt` toggle with its name.
5. **Delivery.** `SegmentedControl`: "Now", "At a time", "Rainy day".
   - Now: no extra field. Helper: "Straight to {partnerName}'s pocket."
   - At a time: a native `datetime-local` input styled with tokens, label "Arrives". Minimum now plus 10
     minutes, maximum now plus 60 days, default tomorrow at 08:00 local. Helper: "It waits here until then."
   - Rainy day: no field. Helper: "Tucked away for a rough day. It finds its own way to their pocket, or
     arrives in a month, whichever is first. You won't be told when."
6. **If the partner visibly owns this item** (`owns(itemId, partner.id)`): a `warn-soft` notice "{partnerName}
   already has one of these. A second one with your note is still a nice thing."
7. **Sticky footer.** A line "Paid from the raft's Shells. The wallet won't say what for." and the primary
   button "Wrap it · 60" with the Shell glyph. Disabled when unaffordable, offline, the "at a time" value is
   out of range, or today's wrapping limit is reached (4.8).

On success: the wrap animation (section 8), then a full-screen confirmation "On its way." (or "Tucked away
for later.") with one button "Back to the stall" (`nav.go('/', { replace: true })`). Nothing is posted to the
activity feed and no stat is recorded.

States: the two-step write and its recovery are in 4.8.

### 3.6 Pearl shelf (`/pearls`), v1.1

Purpose: the things made for two otters, bought with the currency you earn together.

- `Screen title="Pearl shelf" subtitle="For the two of you"`.
- **Proposals** (top, only when any exist that are not `bought`, `withdrawn` or `closed`):
  - "{partnerName} has a Pearl idea" cards (their `open` proposals): `ItemArt`, item name, "6 Pearls", their
    optional line in quotes, buttons "Yes, let's" (primary) and "Not just now" (ghost), and the card opens
    the item sheet on tap.
  - "Waiting on a yes" rows (my `open` proposals): item, "Asked on 12 January. {partnerName} can say yes
    whenever.", ghost "Take it back".
  - "Said yes" rows (`agreed`, not yet funded): "A yes from you both. It arrives by itself once the raft has
    6 Pearls."
  - "Parked" rows (`parked`): to the asker, "Parked for now. The Shell route is still open."; to the one who
    parked it, the same row with a ghost "Changed my mind: yes".
- **The shelf:** a two-column grid of every item with source `pearl-shelf`, as `ItemCard`s whose footer shows
  the Pearl price and under it in `text-ink-3` "or 720 Shells". Owned ones show "In the Raft".
- **Mode line** at the bottom: "Pearl spending: Open" or "Pearl spending: Ask first", with a ghost "Change"
  that opens `/how`.
- The same proposal cards for the partner's `open` proposals also appear on the stall home (3.1, position 3),
  at most two, newest first.

Item sheet actions for a Pearl item (replacing the footer of 3.3):

| Situation | Primary | Secondary |
|---|---|---|
| Mode `open`, or not paired | "Get it for the Raft · 6 Pearls" (asks `confirmDialog`: "Spend 6 of the raft's Pearls on the Double Hammock? Either of you can send it back for a day.") | "Use Shells instead · 720" |
| Mode `ask-first`, no live proposal | "Ask {partnerName} · 6 Pearls" (opens a small `Sheet` with an optional line of at most 80 characters and "Ask") | "Use Shells instead · 720" |
| `ask-first`, my proposal is `open` | none; text "Asked on 12 January." | "Take it back", "Use Shells instead · 720" |
| `ask-first`, partner's proposal is `open` | "Yes, let's · 6 Pearls" | "Not just now", "Use Shells instead · 720" |
| Proposal `agreed` | none; text as in "Said yes" above | "Use Shells instead · 720" |
| I asked, it was parked less than 7 days ago | disabled "Asked recently" | "Use Shells instead · 720" |
| The Raft owns it | none; "The Raft has this." | none |

The Shell route always asks `confirmDialog`: "Use 720 of the raft's Shells for the Double Hammock?"

Empty: a catalog with no Pearl shelf items shows `EmptyState` "The Pearl shelf is being dusted." and the mode
line.

### 3.7 Sets (`/sets`, `/set/:setId`), v1.1

- `/sets`: one `Card` per set that has at least one member sold at the market: set name, three overlapping
  `ItemArt` thumbnails, and progress as filled and unfilled shell glyphs with the text "3 of 5 gathered".
  Completed sets carry a ribbon "Complete" and sort last.
- `/set/:setId`: set name and blurb, then every member as a row: `ItemArt`, name, and one status: "Yours" /
  "In the Raft" / a `PriceTag` with the availability phrase (4.10) / the source hint for members not sold here.
  Rows open the item sheet.
- Empty (`/sets` with no sets): `EmptyState` "No sets on the shelves yet."

### 3.8 Coming round again (`/round`), v1.1

- `Screen title="Coming round again" subtitle="Seen before, back before long"`.
- A list of at most 24 items the Raft has seen on past tables that are not out today, not owned by me or the
  Raft, and not on a wish list (4.10), each with `ItemArt`, name, `PriceTag` and its round-again phrase. Rows
  open the item sheet (which shows no buy button for an item that is away).
- Empty: `EmptyState` with Quill, "Everything you've seen is either out today or already yours."

### 3.9 Recent buys (`/recent`), v1.1

- Lists owned instances acquired through the market in the last 24 hours that I may send back (4.12): `ItemArt`,
  name, "Bought today at 14:10", who it is for ("For you", "For the Raft"), and a ghost button "Send back".
- `refund` returning `true`: the row leaves with `toast('Back on the shelf. 60 Shells returned.')`.
  Returning `false`: `toast("This one has settled in, so it stays.")` and the button disappears from the row.
- Empty: `EmptyState` "Nothing bought in the last day."

### 3.10 How we spend Pearls (`/how`), v1.1

- Title "How we spend Pearls", body "Pearls are earned together. How would you two like to spend them?"
- Two large radio cards:
  - "Open": "Either of you can spend. Anything bought with Pearls can be sent back for a day."
  - "Ask first": "One of you asks, the other says yes when they're ready. There's always a Shell route, so
    nobody waits."
- Selecting one calls the cove kit's settings setter with `{ pearlSpending }` and sends the partner one
  inbox line (section 7). Open proposals are kept (4.7).

### 3.11 Deep links other modules may use

| Link | Use |
|---|---|
| `link('pet-market', '/')` | Cove map tile, home card |
| `link('pet-market', '/item/<itemId>?from=<moduleId>')` | Looking Pool or the Holt pointing at an item; back returns to the caller |
| `link('pet-market', '/wishes?who=partner')` | Pockets and Chirps "see their wishes" |
| `link('pet-market', '/gift/<itemId>')` | Start a gift directly |
| `link('pet-market', '/pearls')` | Proposal notifications |

When `from` is present, `nav.back()` from a cold open goes to that module (`nav.open(from, '/')`).

---

## 4. Rules and mechanics

### 4.1 Constants (`logic/constants.ts`)

| Name | Value | Meaning |
|---|---|---|
| `MAX_TABLES` | 3 | First table plus one fresh table per partner |
| `MAX_WISHES` | 3 | Hearts per partner (the kit enforces it too) |
| `NOTE_MAX` | 140 | Gift note length in characters |
| `ASK_LINE_MAX` | 80 | Optional line on a Pearl proposal |
| `MAX_OPEN_ASKS` | 3 | Open proposals per asker |
| `REASK_DAYS` | 7 | Cool-off before the same asker may re-ask a parked item |
| `SHELLS_PER_PEARL` | 120 | Shell route rate (use the kit's value if it exports one) |
| `GIFTS_PER_DAY` | 3 | Parcels one partner may wrap per local day |
| `GIFT_AT_MIN_MIN` / `GIFT_AT_MAX_DAYS` | 10 / 60 | Bounds for "at a time" delivery |
| `WELCOME_SHELLS` | 30 | One-time welcome basket per member |
| `SET_BONUS` | 20 Shells, 5 Bond XP | One-time, per set, per Raft |
| `SEEN_LOOKBACK_DAYS` | 60 | Day documents read for "coming round again" |
| `ROUND_HORIZON_DAYS` | 28 | Days scanned ahead for the next appearance |
| `ROUND_LIST_MAX` | 24 | Rows on `/round` |
| `CLAIM_STALE_MS` | 60 000 | Age after which a stuck purchase claim may be retaken |
| `POINT_OUT_COOLDOWN_MS` | 3 600 000 | "Show {partner}" per item (later) |

### 4.2 Stock, tables and the fresh table

- `raftSeed` is `useSpace().id`. `today` is `day.today()`.
- Table `p` (0, 1, 2) for a day is `dailyStall(day, raftSeed, { reshuffle: p })`. The market never changes,
  filters, reorders or stores this list. Bought and owned items stay on the table, marked, so both phones keep
  showing the same eight things.
- The number of tables out is `stallPages(dayDoc, memberIds)`:
  `1 + (number of keys in dayDoc.fresh that are current member ids)`, clamped to `MAX_TABLES`. A missing
  document means 1.
- `canAskFresh(dayDoc, myId, memberIds)` is true when `dayDoc.fresh?.[myId]` is absent and
  `stallPages(...) < MAX_TABLES`.
- Asking writes `db.merge('pet-market.days', today, { day: today, fresh: { [myId]: now() } })`. It is a plain
  optimistic write: it works offline, and because each partner writes only their own key, two simultaneous
  asks both count. There is no undo and no paid ask. A second ask by the same member (two devices, a race) is
  the same key and still counts once.
- A fresh table never replaces anything. Earlier tables stay reachable through the pager all day.
- The side split is `splitStall(slots, CATALOG)`: wearables to Quill, everything else to Marigold, order kept.
- If five or more of the eight things on the first table are already owned (`owns(id, 'either')`) and I can
  still ask, the fresh table button is promoted to `variant="primary"` with the helper "Mostly familiar
  today." Nothing else changes.

### 4.3 Availability (`availability()`, pure)

For an item and today's context the function returns exactly one of the following, tested in this order:

| Order | Result | Condition | Purchasable today |
|---|---|---|---|
| 1 | `unsold` | no `price`, or `sources` has neither `market` nor `pearl-shelf`, or kind is `keepstone`, `postcard` or `blanket` | no |
| 2 | `pearl` | `sources` includes `pearl-shelf` | yes |
| 3 | `staple` | in the staple list (4.10) | yes |
| 4 | `table` (with page) | on a table that is out today | yes |
| 5 | `held` (by me, by partner, or both) | on either wish list | yes |
| 6 | `away` | none of the above | no |

"Purchasable today" gates every buy and gift button. An item that is `away` can be looked at and tried on but
not bought or hearted. An item stays purchasable for as long as it is on either wish list, on any day: that is
what "kept behind the counter" means.

### 4.4 Who can do what with an item (`actionsFor()`, pure)

| Item | Get it for me | For the Raft | Wrap it for partner | Heart |
|---|---|---|---|---|
| Wearable, not duo, Shell price | yes, unless I own it | no | yes | yes |
| Decor or keepsake, Shell price | yes | yes | yes | yes |
| Wrap | no | yes, unless either of us owns it | no | no |
| Any duo item or any item with a Pearl price | no | yes, unless the Raft owns it (rules in 4.7) | no | no |
| `unsold` | no | no | no | no |

Further rules:

- All buy and wrap actions also require: purchasable today, online, affordable from the shared wallet.
- "Yes, unless I own it" for wearables: a second copy of a wearable for the same otter does nothing, so the
  button is replaced by the owned line.
- Decor and keepsakes I already own: the button reads "Get another" and passes `another: true` to `purchase`
  (request 2 in 11.5). Until the kit accepts that option, the button is hidden and only the owned line shows.
- Wrap needs a partner. Hearts work without one.
- Primary action order in the footer (lowest first): the first available of "Get it for me", "For the Raft";
  then the other as secondary; "Wrap it for {partnerName}" as `variant="accent"`. If the item is on the
  partner's wish list, "Wrap it" becomes the primary.

### 4.5 Wishes

- Lists come from `useWishes(memberId)`; hearts toggle with `toggleWish(itemId)`. Both are optimistic and
  offline-safe in the kit.
- A heart can be **added** only on a heartable item (4.4) whose availability is `table`, `staple` or `held`.
  It can be removed anywhere.
- Display filter: unknown item ids and items the list's owner already owns are not shown. If one of my own
  wishes is filtered because I own the item, the market calls `toggleWish(itemId)` once to clear it (the kit
  is expected to do this itself; this is the fallback).
- Adding a fourth heart opens a `Sheet`: "Your three wishes are full. Swap one out?" with my three as rows;
  tapping one calls `toggleWish(old)` then `toggleWish(new)`. "Keep these three" closes it.
- No notification is ever sent about hearts. The home row "Wishes" shows a dot when
  `fingerprint(partnerWishes)` (the ids sorted and joined with commas) differs from
  `useMySetting('pet-market.wishPeek', '')`; opening the partner's tab stores the new fingerprint. An empty
  list never raises the dot.
- A wish is only ever removed by its owner's own acts: un-hearting, buying the item for themselves, or opening
  a gift of it. The market never removes a partner's wish when a gift is bought, wrapped or delivered, because
  a wish vanishing early would spoil the surprise.
- If the wisher buys a wished item for themselves while a secret gift of it is wrapped, the purchase goes
  through as normal. The market gives no hint. They end up with two, one of which has a note.

### 4.6 Buying

1. Guards: purchasable today, online, wallet covers the price, no purchase in flight on this screen.
2. Call `purchase(itemId, { variant, for })` with `for` set to `'me'` or `'raft'`.
3. Result mapping:

| Result | What the user sees |
|---|---|
| `{ ok: true }` | Bought sheet (3.3). `sfx.play('coin')`, `haptics.success()`. |
| `reason: 'funds'` | Inline line "The raft is {n} Shells short for this one. It'll keep." (the partner may have just spent). |
| `reason: 'owned'` | `toast('Already yours.')`; the sheet re-renders with the owned line. |
| `reason: 'needs-partner-ok'` | Only for Pearl items when the mode changed underneath: the footer switches to the ask-first row of 3.6. |
| thrown `ConflictError` / `OfflineError` | The toast in 3.3. Nothing was spent. |

4. Shell purchases post nothing to the activity feed and send no notification.
5. If the bought item is on my wish list it leaves the list (kit, or the fallback in 4.5).

### 4.7 Pearl things: open mode, ask-first mode, and the Shell route

Scope: every item with a Pearl price. Such items are always bought for the Raft (`for: 'raft'`), one per Raft.

**The Shell route.** `shellRoute(price) = (price.shells ?? 0) + (price.pearls ?? 0) * SHELLS_PER_PEARL`.
It is offered on every Pearl item, in both modes, to either partner, with a `confirmDialog`. It calls
`purchase(itemId, { variant, for: 'raft', payWith: 'shells' })` (request 3 in 11.5; fallback there). A Shell
route purchase never needs the partner's yes, because it does not touch Pearls.

**Open mode.** Either partner taps "Get it for the Raft", confirms, and `purchase(itemId, { variant, for:
'raft' })` runs. On success: the Bought sheet, a feed post and an inbox line to the partner (section 7). Either
partner can send it back from `/recent` for 24 hours (4.12).

**Ask-first mode.** One document per item, id = item id, in `pet-market.proposals`.

States: `open`, `agreed`, `bought`, `parked`, `withdrawn`, `closed`.

`proposalReduce(current, event, ctx)` is a pure function returning either `{ next }` or `{ error }`.
`ctx` carries `me`, `partner`, `mode`, `now`, `today`, `raftOwns`, `myOpenAsks`.

| Current | Event (by whom) | Guard | Next |
|---|---|---|---|
| none, `withdrawn`, `closed` | `ask` (anyone) | not `raftOwns`; `myOpenAsks < MAX_OPEN_ASKS` | `open`, `by` = asker, `round` + 1 |
| `parked` | `ask` (the earlier asker) | as above, and `day.diff(today, parkedDay) >= REASK_DAYS` | `open`, `round` + 1 |
| `parked` | `ask` or `yes` (the one who parked it) | not `raftOwns` | `agreed` |
| `open` | `ask` or `yes` (not the asker) | none | `agreed`, `answeredBy` set |
| `open` | `yes` (the asker) | `mode === 'open'` (the couple switched modes) | `agreed` |
| `open` | `park` (not the asker) | none | `parked`, `answeredBy`, `parkedDay` set |
| `open`, `agreed` | `withdraw` (either partner) | none | `withdrawn` |
| `agreed` | `bought` (system, with `ownedId`) | none | `bought` |
| `open`, `agreed`, `parked` | `owned-elsewhere` (system) | `raftOwns` | `closed` |
| `bought` | `sent-back` (system, after a refund) | none | `withdrawn` |
| `bought` | anything else | | error `done` |
| any | any other pairing | | error `not-allowed` |

Guard failures return `{ error: 'owned' | 'too-many' | 'cooling' | 'not-allowed' | 'done' }`.

Writes:

- `ask` from "none", `withdrawn`, `closed` or `parked` (cool-off passed) is a plain `db.set` of the whole document. It
  works offline. If both partners ask for the same item while apart, the later write wins and stays `open`
  with that partner as asker; the other partner then sees it as their partner's idea and one tap agrees.
- Every other event is `db.update('pet-market.proposals', itemId, fn)` where `fn` applies `proposalReduce`
  and returns `undefined` (no write) on an error. It needs the server. Offline: `toast("Saying yes needs a
  connection. It'll keep.")`.

Completing an `agreed` proposal (`logic/settle.ts`, run by an effect on `/`, `/pearls` and the item sheet):

1. Preconditions: online; proposal is `agreed`; `wallet.pearls >= current catalog Pearl price`; no `buying`
   claim younger than `CLAIM_STALE_MS`.
2. Claim with compare-and-set: `db.merge(coll, id, { buying: { by: me.id, at: now() } }, { ifRev: doc.rev })`.
   `ConflictError` means the other phone is doing it: stop.
3. `purchase(itemId, { variant, for: 'raft', partnerOk: { by: proposal.by, proposalId: itemId + ':' + round } })`
   (request 4 in 11.5).
4. `ok` → `db.merge(coll, id, { state: 'bought', ownedId, buying: null })`, then the feed post and inbox line
   (section 7), then `notify.clear(askKey)`.
   `reason: 'owned'` → `{ state: 'closed', closedReason: 'owned', buying: null }` (the single-per-Raft rule
   makes a doubled attempt harmless).
   `reason: 'funds'` → `{ buying: null }`; it stays `agreed` and is retried on later visits.
   A thrown error → leave the claim; it goes stale and is retried.
5. The partner who taps "Yes, let's" runs steps 1 to 4 immediately after the `agreed` write, so in the usual
   case the item arrives the moment they say yes. If the raft is short, they see: "A yes from you both. It
   arrives by itself once the raft has 6 Pearls."

Other rules:

- The price charged is the catalog price at purchase time; `pearls` in the document is for display.
- `owned-elsewhere` is applied by any phone that observes a live proposal whose item the Raft now owns (for
  example after a Shell route purchase).
- Switching mode to `open` leaves proposals in place; the asker gains "Get it now" (the `yes` by the asker
  row). Switching to `ask-first` affects nothing already bought.
- A parked proposal is never announced. The asker sees the "Parked" row next time they look.
- Not paired: no proposals can be created; the mode is treated as `open`.

### 4.8 Gifting

- Giftable: 4.4. Purchasable today: 4.3. Price: the item's Shell price, no fee.
- Wraps available to me: every `wrap` item whose `sources` include `starter`, plus every wrap either of us
  owns. Wraps are reusable designs, not consumed. Default selection: the first starter wrap by id. If no wrap
  exists at all, the gift is sent with `wrap: undefined` and the picker is hidden.
- Note: `cleanNote(text)` trims, replaces runs of whitespace (including line breaks) with one space, and
  truncates to `NOTE_MAX` by Unicode code points (`Array.from`). An empty result is sent as `undefined`.
- Daily limit: at most `GIFTS_PER_DAY` parcels per giver per local day, counted from the private wrapped
  marks. At the limit the button is disabled with "The wrapping table is out of ribbon for today."
- The write is two kit calls, made safe against a crash in between:
  1. Store `useMySetting('pet-market.pendingWrap')` = `{ itemId, variant, note, wrap, deliver, startedAt }`.
  2. `purchase(itemId, { variant, for: 'gift' })`. A failure clears the pending record and maps as in 4.6.
  3. On `ok`, merge `ownedId` into the pending record, then
     `sendGift({ to: partner.id, ownedIds: [owned.id], note, wrap, deliver })`.
  4. On success: clear the pending record; set `wrapped[itemId] = today` in
     `useMySetting('pet-market.wrapped')`; play the wrap animation.
  5. Recovery: on every market mount, a pending record that has an `ownedId` re-runs step 3 (up to three
     attempts per mount). A pending record without `ownedId` older than two minutes is cleared (the purchase
     never completed). A pending record whose `deliver.at` is now in the past is sent as `deliver: 'now'`.
- `deliver` values passed to the kit: `'now'`, `{ at: <epoch ms from the picker> }`, or `'rainy-day'`.
  Delivery, the receiver's inbox line and the rainy-day trigger are the kit's job and are evaluated on the
  receiver's phone. The market never shows the giver a delivery or opened state.
- The private wrapped marks are pruned when the item leaves the partner's wish list or after 60 days.
- A parcel cannot be un-sent or refunded from the market.
- Gift purchases never post to the activity feed, never record a stat, never appear in `/recent`, and never
  mark the item on the tables on the receiver's phone.

### 4.9 The shared wallet and secrecy

The wallet is shared, so a gift lowers a number both partners can see. The market does three things about it:
the composer says so in one line; the kit is asked to use one generic spend reason for every purchase
(request 5 in 11.5) so no wallet history can name the item; and the market itself shows no spend history other
than `/recent`, which excludes gifts.

### 4.10 Staples, sets, "coming round again"

- **Staples.** If the goods kit exports `STAPLES: ItemId[]`, use it. Otherwise
  `stapleIds(CATALOG)` = items with source `market`, a Shell-only price, rarity `common` and no `set`, plus
  every `wrap` with a price; sorted by price then id; the first 16 non-wrap items and all wraps.
- **Sets.** A set is every catalog item sharing `def.set`. Set name and blurb come from the kit's `SETS` if
  exported; otherwise the id in title case and no blurb. `setProgress(setId, CATALOG, inventory)` returns
  `{ total, have, members[] }` where a member counts as had when `owns(id, 'either')`.
  `setSettled(...)` is true when every member is had **and** every market-bought instance among them is older
  than 24 hours (so a refund cannot farm the bonus). When `setSettled` first becomes true on any phone the
  bonus in section 7 is granted with an idempotency key.
- **Seen.** Whenever the stall screen renders a day, it makes sure `pet-market.days/{day}.seen` contains the
  item ids of every table that is out: if any id is missing, `db.merge(coll, day, { day, seen: union })`
  (arrays are replaced whole; the union is deterministic for a given table count, so two phones writing at
  once agree). `seenIds(dayDocs)` is the union over the latest `SEEN_LOOKBACK_DAYS` documents by id.
- **Round again list.** `roundAgain(seen, ctx)` = seen ids that are in `CATALOG`, whose availability today is
  `away`, and that neither I nor the Raft own; ordered by most recently seen day, then id; first
  `ROUND_LIST_MAX`.
- **Round-again phrase.** `nextAppearance(itemId, today, raftSeed)` scans first tables for `today + 1 …
  today + ROUND_HORIZON_DAYS` and returns the day offset `d` or `null`. The phrase is bucketed, never a date
  and never a timer:

| `d` | Phrase |
|---|---|
| 1 to 3 | "Back on the tables within a few days." |
| 4 to 10 | "Back on the tables within a couple of weeks." |
| 11 to 28 | "Back on the tables before the moon's gone round." |
| `null` | "It comes round again. Everything here does." |

  Results are memoised per `(day, raftSeed)` for the session.
- **Source hints** for items not sold here: `voyage` "Found on voyages." · `tide-pool` "A Tide Pool find." ·
  `season` "From a season's track, which waits for you." · `wrack` "Washes up on the wrack line." · `loom`
  "Woven on the Kelp Loom." · `build` "Built in the Holt." · `keystone` "Comes with a Keystone." · `starter`
  "Yours from the start."

### 4.11 Welcome basket

The first time each member opens `/`, the market calls
`rewards.grant({ feature: 'pet-market', reason: 'pet.market.welcome', shells: WELCOME_SHELLS, key:
'pet-market:welcome:' + me.id })`. If the returned amount is above zero, Marigold's bubble shows the welcome
line and `floatText('+30', walletPill)` plays. The key makes it once per member, ever. Thirty each keeps both
partners' baskets inside the platform's per-feature daily Shell cap of 60 even when they arrive on the same day.

### 4.12 Sending back (refunds)

- The kit decides: `refund(ownedId)` succeeds within 24 hours for an instance that is unplaced and ungifted,
  and returns the price to the wallet in the currency that was spent.
- v1: the "Undo" on the Bought sheet only.
- v1.1 `/recent` lists instances from `useInventory({ owner: 'any' })` with `via` of `market` or
  `pearl-shelf`, `acquiredAt` within the last 24 hours, and owner me or `raft`. My partner's own "for me"
  purchases are not listed on my phone.
- When a partner sends back a Raft purchase the other made, the other gets one inbox line (section 7). No feed
  post.
- `ask` from `bought` is not allowed. So when an item that has a `bought` proposal is sent back, the phone
  that performs the refund also applies the `sent-back` event (`db.update`), which sets the proposal to
  `withdrawn` and lets the item be asked for again.

### 4.13 Offline and sync summary

| Action | Write | Works offline |
|---|---|---|
| Browse, try on, pager, round-again phrases | none | yes |
| Heart, un-heart | kit, optimistic | yes |
| Ask for a fresh table | `db.merge`, optimistic | yes |
| Record seen ids | `db.merge`, optimistic | yes |
| Ask (Pearl proposal) | `db.set`, optimistic | yes |
| Yes, park, withdraw | `db.update`, compare-and-set | no |
| Buy, wrap, Shell route, send back | kit, compare-and-set on the wallet | no |

---

## 5. Data model

### 5.1 `pet-market.days` — shared, one document per local day, id = `YYYY-MM-DD`

```ts
interface MarketDay {
  day: LocalDay;
  fresh?: Record<MemberId, ServerTime>;   // who asked for a fresh table; one key per member, written once
  seen?: ItemId[];                        // ids on every table that was out this day (at most 24)
}
```

Written with plain `db.merge` only. No per-member visit time is stored: the document says that a table was
out, not who looked at it. Documents are tiny and kept; only the latest 60 are read.

### 5.2 `pet-market.proposals` — shared, one document per item, id = item id

```ts
type ProposalState = 'open' | 'agreed' | 'bought' | 'parked' | 'withdrawn' | 'closed';
interface Proposal {
  itemId: ItemId;
  variant?: string;
  round: number;                 // starts at 1, +1 on each new ask
  by: MemberId;                  // the asker of this round
  line?: string;                 // optional, at most 80 characters
  pearls: number;                // price when asked, for display
  askedAt: ServerTime;
  state: ProposalState;
  answeredBy?: MemberId; answeredAt?: ServerTime;
  parkedDay?: LocalDay;
  buying?: { by: MemberId; at: ServerTime } | null;   // purchase claim, compare-and-set
  ownedId?: string;
  closedReason?: 'owned';
}
```

### 5.3 Settings (platform `useMySetting`, synced across my devices only, never to the partner)

| Key | Shape | Use |
|---|---|---|
| `pet-market.wrapped` | `Record<ItemId, LocalDay>` | Private "you wrapped this" marks and the daily parcel count |
| `pet-market.pendingWrap` | `{ itemId, variant?, note?, wrap?, deliver, startedAt, ownedId? }` or `null` | Crash-safe gift write (4.8) |
| `pet-market.wishPeek` | `string` | Fingerprint of the partner's wishes when I last looked |

The couple's `pearlSpending` mode lives in the cove kit's settings, not here.

### 5.4 Private, compare-and-set, channels

- **Private documents:** none owned by this module. Gift secrecy is the goods kit's (a gift-bound instance is
  hidden from the partner until it is in their pocket).
- **Compare-and-set:** proposal `yes`, `park`, `withdraw` (`db.update`); the purchase claim (`ifRev`);
  everything that spends, inside the kit.
- **Plain optimistic writes:** day documents, a new ask.
- **Channels:** none. **Presence:** `useCovePresence()` only.
- Kit collections (`pet-goods-kit.owned`, `.gifts`, `.wishes`) are read and written only through kit calls.

### 5.5 View types (`logic/types.ts`)

```ts
type Availability =
  | { kind: 'unsold' } | { kind: 'pearl' } | { kind: 'staple' }
  | { kind: 'table'; page: 0 | 1 | 2 }
  | { kind: 'held'; by: ('me' | 'partner')[] }
  | { kind: 'away' };

interface MarketCtx {
  today: LocalDay; raftSeed: string; pages: number;         // tables out today
  tables: { itemId: ItemId; variant?: string }[][];
  staples: ItemId[]; myWishes: ItemId[]; partnerWishes: ItemId[];
  me: MemberId; partner: MemberId | null; online: boolean;
  wallet: { shells: number; pearls: number };
  mode: 'open' | 'ask-first';
  owns(itemId: ItemId, who: MemberId | 'raft' | 'either'): boolean;
}

interface ItemActions {
  forMe: 'buy' | 'another' | 'owned' | 'no';
  forRaft: 'buy' | 'owned' | 'no';
  gift: 'yes' | 'no';
  heart: 'add' | 'remove' | 'no';
  blocked?: 'offline' | 'funds' | 'away';   // why an otherwise valid buy is disabled
  short?: number;                            // Shells or Pearls short when blocked === 'funds'
}

type KeeperId = 'quill' | 'marigold';
```

---

## 6. Content needed

All content is freshly written, bundled in `content/`, and uses no banned words from the overview (section 7
there). Nothing in any pool may suggest scarcity, urgency, a bargain, or that something might not return.

### 6.1 Daily shopkeeper lines: 30 (15 per keeper)

Structure: `{ id: string; keeper: KeeperId; text: string }`. One or two sentences, at most 140 characters, no
tokens, no questions that need an answer, no mention of days, time or price.

- **Quill** is a fashion-mad decorator crab: theatrical, self-mocking, generous. It wears the stock.
- **Marigold** is a house-proud garibaldi: fussy about arrangement, warm underneath, proud of being orange.

Selection: `pickLine(keeper, day, raftSeed)` = `rng(raftSeed + ':' + day + ':' + keeper).int(0, n - 1)`; if
that equals yesterday's index, add one modulo `n`. Both phones therefore show the same line and no line
repeats on consecutive days.

Examples (final quality; the builder writes the rest in the same voice):

1. Quill: "I found this on a rock this morning and it has changed my whole silhouette."
2. Quill: "Everything on this table has been personally worn by me. Briefly. For quality."
3. Quill: "A scarf is a hug you can tie. I don't make the rules, I only accessorise them."
4. Quill: "Try it on, twirl, take it off. Nobody's counting. I have ten legs and still lose count."
5. Quill: "Nothing here is going anywhere. I glue things to my back for a living; I understand commitment."
6. Marigold: "I rearranged the table three times before you got here. Don't touch the lantern. All right, touch the lantern."
7. Marigold: "A den is finished when it feels like an exhale. Until then, there are cushions."
8. Marigold: "If it doesn't suit the Holt today, it'll be round again. Good things circle, like me round my garden."
9. Marigold: "I am very orange and I have opinions about rugs. Both of these are gifts."
10. Marigold: "Take your time. The tide's in no hurry and neither is this shelf."

### 6.2 Reaction lines: 10 (5 per keeper)

Structure: `{ keeper, when: 'fresh' | 'bought' | 'wrapped', text }` with the tokens `{item}` and
`{partnerName}` allowed. Shown for four seconds in the keeper's bubble after the event, then the daily line
returns. Quill speaks for wearables, Marigold for everything else; `fresh` alternates by day parity.
Split: 2 `fresh`, 2 `bought`, 1 `wrapped` per keeper.

Examples:

1. Quill, bought: "Oh, it's you. I mean the {item}. The {item} is you."
2. Quill, wrapped: "Wrapped and ribboned. I only kept one tiny bit of ribbon, for my shell."
3. Quill, fresh: "A fresh table! I've been itching to show you these. The others can stay; I'm not a monster."
4. Marigold, fresh: "Fresh table. Same care, new things, slightly straighter this time."
5. Marigold, bought: "The {item} will be happy with you. I can always tell."
6. Marigold, wrapped: "Off it goes to {partnerName}. I tucked the corners in twice."

### 6.3 Fixed lines (final text)

| Key | Text |
|---|---|
| Welcome (Marigold, first visit) | "New neighbours! Here are a few Shells to start you off. Look as long as you like." |
| Quill has no stock today | "Quill is out combing the wrack for stock. Marigold has the whole table today." |
| Marigold has no stock today | "Marigold is off trimming her garden. Quill has the whole table today." |
| Footer | "Nothing here is ever the last one. Everything comes round again." |
| Wishes helper | "Heart up to three things. They're kept behind the counter for you both, and {partnerName} can see them." |
| Partner wishes helper | "They won't know until it's in their pocket." |
| Composer wallet line | "Paid from the raft's Shells. The wallet won't say what for." |
| Rainy day helper | "Tucked away for a rough day. It finds its own way to their pocket, or arrives in a month, whichever is first. You won't be told when." |
| Offline banner | "Offline. Looking is free; buying waits for a connection." |
| Short of funds | "The raft is {n} {currency} short for this one. It'll keep." |
| Gift sent now | "On its way." |
| Gift scheduled or rainy day | "Tucked away for later." |

### 6.4 Kind and rarity words

Kind: wearable "To wear" · decor "For the Holt" · keepsake "Keepsake" · wrap "Wrap".
Rarity: common "Everyday" · uncommon "Nice find" · rare "Rare" · treasure "Treasure".

### 6.5 What comes from the kit, not from here

Item names, blurbs, prices, art, set names and wraps are the goods kit's catalog. The market must lay out
correctly with prices from one to four digits, names up to 28 characters and blurbs up to 120. For the Pearl
shelf the kit's brief suggests duo items such as matching scarves, a double hammock and a tandem float; the
market needs at least three for the shelf to be worth a screen and at least three staples priced at 30 Shells
or less so the welcome basket can buy something (request 7 in 11.5).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### Rewards

The market is a place to spend. It grants only:

| Moment | Grant | Key |
|---|---|---|
| First visit, per member | 30 Shells | `pet-market:welcome:<memberId>` |
| A set settled (v1.1) | 20 Shells, 5 Bond XP | `pet-market:set:<setId>` |

Feature `pet-market`, reasons `pet.market.welcome` and `pet.market.set`. No Pearls are ever granted here. No
Warmth: shopping is not self-care and never calls `logCare`.

### Notifications (all `notify.partner`, feature `pet-market`)

| Moment | Kind | Title / body | Link | Key |
|---|---|---|---|---|
| Pearl ask (ask-first) | `info` | "A Pearl idea from {myName}" / "{itemName}, for the two of you. Say yes whenever." | `/pearls` | `pet-market:ask:<itemId>:<round>` |
| Asked item bought (to whoever's phone did not run the purchase) | `info` | "The {itemName} is yours, both of you." | `/item/<itemId>` | `pet-market:bought:<itemId>:<round>` |
| Pearl purchase in open mode | `info` | "{myName} picked up the {itemName} for you both." / "Either of you can send it back for a day." | `/recent` | `pet-market:pearl:<ownedId>` |
| A Raft purchase I made was sent back by my partner | `info` | "The {itemName} went back to the shelf." / "{n} {currency} returned." | `/pearls` or `/` | `pet-market:back:<ownedId>` |
| Mode changed | `info` | "Pearl spending is now {Open or Ask first}." | `/how` | `pet-market:mode:<day>` |

`notify.clear('pet-market:ask:…')` runs on every exit from `open`. A parked proposal sends nothing. Hearts
send nothing. Shell purchases send nothing. The gift's arrival line is sent by the goods kit when the parcel
reaches the pocket; if the kit does not do so, the market sends, for `deliver: 'now'` only,
`{ kind: 'gift', title: "Something's in your pocket", link: link('pet-market', '/'), key: 'pet-market:gift:' +
gift.id }` and nothing for scheduled or rainy-day parcels.

### Activity feed

| Moment | Text (predicate) | Flags | Key |
|---|---|---|---|
| A Pearl shelf item bought (either mode, either currency) | "picked up the {itemName} for the two of you" | `together: true`, link to the item | `pet-market:feed:<ownedId>` |
| A set settled (v1.1) | "completed the {setName} set" | link to the set | `pet-market:set:<setId>` |

Never posted: gift purchases, Shell purchases for me or the Raft, hearts, fresh tables, proposals, refunds.

### Stats

None. In particular there are no counts of gifts sent or received, no spend totals per partner, and no
head-to-head anything. Kindness has no ledger.

---

## 8. Juice and delight

- **The keepers.** Two original SVG portraits drawn in this module (`components/Keeper.tsx`, about 120 lines
  for both): Quill is a small crab whose shell carries three 18 px `ItemArt` thumbnails of today's wearables,
  so it is visibly wearing the stock and changes every day. Marigold is a round orange fish with a leaf of
  kelp held like a duster. Idle: Quill's eyestalks blink out of sync; Marigold's tail flicks every few
  seconds. Tapping a keeper plays `playOtterCall('chuckle')` at low volume and re-shows the daily line.
- **My otter at the stall.** `<Otter memberId={me.id} pose="peek" face="curious" size={64} />` peeks over the
  bottom-left corner of Quill's panel. On a purchase it switches to `cheer` for 1.2 seconds.
- **Try-on.** The item fades onto the otter over 180 ms with a small squash; face goes `delighted`;
  `sfx.play('pop')`. Toggling to the partner's otter slides one otter out and the other in.
- **Heart.** The heart fills with a puff of four tiny shells, `sfx.play('pop', { pitch: 1.2 })`,
  `haptics.light()`. On the Wishes screen a new heart drops onto one of three pegs behind a little counter.
- **Fresh table.** A cloth sweeps left to right across both panels, then the eight cards flip in one at a time
  at 60 ms intervals with `sfx.play('flip')`. `haptics.tap()`. The matching keeper says a `fresh` line.
- **Bought.** The card's art hops into a kelp basket; `sfx.play('coin')`; the wallet pill ticks down with
  `floatText('-60', walletPill)`; `haptics.success()`. No full-screen burst for ordinary Shell purchases.
  Pearl shelf purchases get `celebrate('pearls')` and `sfx.play('pearl')`.
- **Wrap.** The wrap's pattern folds over the item in three steps (scale and rotate), a ribbon draws itself,
  the parcel tilts and slides off toward the partner's avatar at the top edge. `sfx.play('whoosh')`,
  `playOtterCall('coo')`. About 1.4 seconds in total, skippable by tap.
- **Pocket strip.** The parcel wobbles once every eight seconds. Opening it in the inline sheet: the ribbon
  unties, `celebrate('hearts')`, `sfx.play('success')`.
- **A yes.** When a proposal turns `bought` while I am watching, both otters appear side by side (two
  `Otter`s, `cheer` and `hug`) over the item for two seconds.
- All sound and haptics go through `@/core/fx` and the cove setting `quietCalls` silences otter calls.

---

## 9. Accessibility and settings

- Every `ItemCard` has one accessible name composed in order: name, kind word, rarity word, price ("80
  Shells"), then any of "yours", "in the Raft", "on your wishes", "on {partnerName}'s wishes".
- Hearts are real toggle buttons with `aria-pressed` and a label that names the item. The long-press shortcut
  is an extra, never the only way.
- The table pager is the UI kit's `Tabs` (roles and arrow keys included). The pill announcing a fresh table
  is `role="status"`.
- Try-on stages have a text description under them for screen readers: "{otterName} wearing the {itemName}"
  or "{otterName} as they are now".
- Prices and affordability are text, not colour: an unaffordable `PriceTag` is accompanied by the "short"
  line; ownership and wish marks are icons with text equivalents. The partner's heart uses their avatar, so it
  does not rely on colour.
- Reduced motion (`useReducedMotion()`): the cloth sweep, card flips, basket hop, wrap fold and wobble become
  150 ms cross-fades; keepers do not idle-animate.
- Touch targets are at least 44 px. The two-column grid becomes one column when a card would be narrower than
  140 px (large text sizes). Nothing scrolls horizontally except the wrap picker row, which also wraps to two
  lines at large text sizes.
- The gift note counter is announced politely at 120 and 140 characters.
- All copy is gender-neutral and uses the partner's display name or the otters' names; no assumptions about
  who earns, who spends, or what a home looks like.
- Settings: the only setting surfaced here is the couple's Pearl spending mode (`/how`, v1.1). There is no
  market notification toggle because the market sends no reminders of its own.

---

## 10. Acceptance checklist

1. Two phones of the same Raft on the same local day show the same eight items in the same order under the
   same two keepers with the same two daily lines; a reload does not change them.
2. Each partner can ask for exactly one fresh table per local day. After both have asked there are three
   tables, neither phone shows the ask button, and all three tables stay reachable by the pager on both phones.
3. Asking for a fresh table while offline shows the new table at once and reaches the partner after
   reconnecting; two partners asking at the same moment end with three tables, not two.
4. There is no way to pay for a fresh table, no timer, no countdown, no "last chance" or sale wording on any
   screen (checked against the copy in `content/` by a unit test that matches these as whole words or
   phrases, ignoring case: "last chance", "hurry", "only today", "sale", "% off", "ends").
5. Opening an item shows `ItemArt`, name, blurb, rarity and price; a wearable is shown on my otter through the
   kit's `preview` prop without changing what the otter wears, and can be switched to the partner's otter.
6. Buying a Shell item for me lowers the shared wallet by its price on both phones, adds the instance to my
   inventory, and the Bought sheet's "Undo" restores both.
7. Decor offers "For the Raft"; a non-duo wearable does not. A wearable I own offers no second purchase.
8. Buy and wrap buttons are disabled with the stated lines when offline and when the raft is short, and the
   short line names the correct shortfall.
9. Hearting puts the item on my wishes on both phones; a fourth heart opens the swap sheet; hearts cannot be
   added to an item that is away, to wraps, or to Pearl shelf items.
10. An item on either wish list can be bought or wrapped on a later day when it is not on any table.
11. **Two-phone gift scenario.** A hearts an item. B opens Wishes, sees it under A's name, taps "Wrap it",
    writes a note, chooses "Now", pays. On B: the row reads "You wrapped this on {date}", the wallet is lower,
    and there is no opened or delivered state anywhere. On A: the pocket strip appears on the market home, the
    activity feed has no new entry, and A's wish stays listed until A opens the parcel; after opening, the item
    is in A's inventory with B's note and the wish is gone.
12. A gift note cannot exceed 140 characters; "At a time" rejects values less than 10 minutes or more than 60
    days ahead; the fourth parcel in one local day is refused with the ribbon line.
13. If the app is closed between the gift's purchase and its `sendGift`, the next market visit completes the
    gift without charging twice.
14. Not paired: every screen opens, gift actions show `PartnerGate`, and at most two tables exist.
15. The first visit grants 30 Shells once per member; a second visit, a reload or a second device grants
    nothing more.
16. (v1.1) Ask-first: A asks for a Pearl item; B sees the card on the stall home and on the Pearl shelf; B's
    "Yes, let's" buys it for the Raft exactly once even if both phones are open, and both phones show it as
    owned. "Not just now" parks it without any notification to A, and A cannot re-ask for seven days but can
    use the Shell route at once.
17. (v1.1) Open mode: either partner buys a Pearl item directly; the other gets one inbox line and can send it
    back from Recent buys within 24 hours, which returns the Pearls.
18. (v1.1) "Coming round again" lists only items seen on past visited days that are away today and not owned,
    with a bucketed phrase and no date; Sets shows progress and grants each set's bonus once.
19. `node scripts/check.mjs pet-market` is clean; `node scripts/play.mjs pet-market` passes; screens work in
    both themes at 360 px with no horizontal page scroll; no console errors; nothing is written outside
    `pet-market.*` except through kit and service calls.

---

## 11. Build notes

### 11.1 Size

M. v1 is about 1,150 lines including about 110 lines of content. v1.1 adds about 650 (Pearl shelf and
proposals 300, sets 120, round again 90, recent buys 70, mode screen 70).

### 11.2 Suggested files

```
src/features/pet-market/
  feature.ts                 id 'pet-market', title 'Tideline Market', tagline 'A small daily stall, the same on
                             both your phones', icon '🦀', order 60, needsPartner false,
                             keywords ['shop', 'market', 'gift', 'wish', 'store', 'buy']
  App.tsx                    route switch on nav.match; useCovePresence(); pendingWrap recovery; welcome basket
  screens/Stall.tsx  Staples.tsx  ItemSheet.tsx  Wishes.tsx  GiftComposer.tsx
  screens/PearlShelf.tsx  Sets.tsx  RoundAgain.tsx  RecentBuys.tsx  HowWeSpend.tsx          (v1.1)
  components/Keeper.tsx      Quill and Marigold SVG, bubble
  components/StallGrid.tsx   MarketCard (wraps the kit's ItemCard with footer and long-press heart)
  components/TryOnStage.tsx  BoughtSheet.tsx  PocketStrip.tsx  SwapWishSheet.tsx  WrapAnimation.tsx
  components/ProposalCard.tsx                                                              (v1.1)
  hooks/useMarket.ts         builds MarketCtx from kits, wallet, connection, today's day doc
  logic/constants.ts  types.ts
  logic/stall.ts             stallPages, canAskFresh, splitStall, unionSeen
  logic/availability.ts      availability, actionsFor, stapleIds
  logic/gift.ts              cleanNote, validateDeliverAt, giftsToday, nextPendingStep
  logic/lines.ts             pickLine, pickReaction
  logic/proposal.ts          proposalReduce, shellRoute, canSettle                         (v1.1)
  logic/settle.ts            the claim-purchase-mark executor (thin, uses db and the kit)  (v1.1)
  logic/round.ts             seenIds, roundAgain, nextAppearance, roundPhrase              (v1.1)
  logic/sets.ts              setProgress, setSettled                                       (v1.1)
  content/lines.ts  copy.ts
  *.test.ts next to each logic file
  e2e.play.mjs  README.md
```

### 11.3 Pure logic that needs unit tests

| Unit | Cases to cover |
|---|---|
| `stallPages`, `canAskFresh` | no document; one ask; both asked; a key for an unknown member id ignored; clamp at 3; unpaired clamps at 2; I already asked; partner asked and I have not; third ask impossible |
| `splitStall`, `unionSeen` | 4 and 4; all wearables; empty; unknown ids skipped; union is order-stable and deduplicated across tables |
| `availability` | each of the six results; order of precedence (a staple that is also on a table is `staple`; a Pearl item on a wish list is `pearl`); held by me, by partner, by both |
| `actionsFor` | every row of the matrix in 4.4; owned wearable; decor owned with and without `another` support; offline; short by exact amount; unpaired removes gift |
| `proposalReduce` | every row of the table in 4.7; all five error codes; ask during cool-off on day 6 and day 7; the one who parked changes their mind; asker's `yes` only in open mode; `owned-elsewhere` from each live state; `bought` rejects everything except `sent-back`; re-ask from `closed`; `round` increments |
| `canSettle`, `shellRoute` | funds short; stale and fresh claims at 59 s and 61 s; mixed Shell and Pearl price |
| `cleanNote`, `validateDeliverAt`, `giftsToday`, `nextPendingStep` | 140 and 141 code points with emoji; whitespace runs; 9 and 10 minutes; 60 and 61 days; marks from yesterday do not count; pending without `ownedId` at 1 and 3 minutes; pending with a past `deliver.at` |
| `pickLine`, `pickReaction` | deterministic for the same inputs; differs across keepers; never equals yesterday's index; pool of one |
| `nextAppearance`, `roundPhrase`, `roundAgain` (v1.1) | bucket edges 3, 4, 10, 11, 28 and `null`; owned and wished items excluded; cap of 24; ordering |
| `setProgress`, `setSettled` (v1.1) | partial, complete, complete with a market instance 23 and 25 hours old, members from non-market sources |
| copy lint | no banned word from the overview and none of the urgency phrases in checklist item 4 appear in `content/` |

`e2e.play.mjs` covers checklist items 1, 2, 6, 9, 11 and 15, in that order of setup: both phones collect the
welcome basket (60 Shells in the raft), A hearts the cheapest staple, B wraps it for A with a note, A opens it,
A asks for a fresh table, A buys the next cheapest staple and undoes it. One `shot` each of the stall, the item
sheet with try-on, Wishes (partner tab) and the gift composer.

### 11.4 What the market relies on from the kits

If a kit spec lands differently, adapt the market side and note it in the module `README.md`.

| Kit behaviour relied on | Used in |
|---|---|
| `dailyStall(day, seed, { reshuffle })` is pure and deterministic, returns up to 8 slots, ignores inventory, accepts `reshuffle` 0 to 2, and gives non-overlapping tables for the same day where the catalog allows | 4.2 |
| Every market-sourced item appears on a first table at least once every 28 days | 4.10 |
| `purchase` checks the shared wallet with compare-and-set, needs the server, charges the catalog price, and returns the three failure reasons | 4.6 |
| `purchase(…, { for: 'gift' })` creates an instance hidden from the partner and does not fail with `owned` | 4.8 |
| `purchase` of a duo or wrap item the Raft already owns returns `reason: 'owned'` | 4.7 |
| `purchase` of a Pearl-priced item returns `needs-partner-ok` in ask-first mode unless `partnerOk` is passed | 4.7 |
| `sendGift` handles delivery timing (`now`, `at`, `rainy-day`), the receiver's inbox line, and queuing beyond three waiting parcels; it shows the sender no state | 4.8 |
| `openGift` transfers the instance to the receiver, keeps `note` and `giftedBy`, and removes the matching wish | 3.1, 4.5 |
| `useWishes` / `toggleWish` are optimistic, cap at three, and a member can only toggle their own | 4.5 |
| `refund` enforces 24 hours, unplaced, ungifted, and returns the currency spent | 4.12 |
| `owns(id, who)` reflects only instances visible to this phone (never a wrapped gift on its way to me) | 3.1, 4.4 |
| `ItemCard` accepts `footer` and exposes one tappable surface; `ItemArt` renders wraps | 3.1, 3.5 |
| `Otter`'s `preview` prop overrides worn items for one render without saving | 3.3 |
| `useCoveSettings()` exposes `pearlSpending` (treated as `open` when unset) and `quietCalls` | 4.7, 8 |

### 11.5 Requests to other owners (work around locally until answered)

1. **`pet-goods-kit`:** export `STAPLES: ItemId[]` and `SETS: Record<string, { name: string; blurb: string }>`.
   Fallbacks: `stapleIds()` and title-cased ids (4.10).
2. **`pet-goods-kit`:** `purchase` option `another?: boolean` to allow a deliberate duplicate of decor or a
   keepsake. Fallback: "Get another" is hidden.
3. **`pet-goods-kit`:** `purchase` option `payWith?: 'listed' | 'shells'` and an exported
   `SHELLS_PER_PEARL` so the Shell route is charged and refunded by the kit. Fallback, v1.1 only:
   `rewards.spend({ feature: 'pet-market', reason: 'pet.market.shell-route', shells })` followed by
   `grantItem(itemId, { to: 'raft', via: 'pearl-shelf' })`; such purchases cannot be sent back, and the
   confirm dialog says "This one can't be sent back."
4. **`pet-goods-kit`:** `purchase` option `partnerOk?: { by: MemberId; proposalId: string }`, accepted as the
   second partner's consent in ask-first mode. Fallback: none; without it the ask-first flow cannot complete,
   so the Pearl shelf ships with the Shell route only while the mode is ask-first.
5. **`pet-goods-kit`:** use one generic wallet reason (`pet.goods.purchase`) for every spend, with no item id
   in any text the partner can read.
6. **`pet-goods-kit`:** rainy-day parcels deliver after 30 days at the latest, and the kit exports a small
   `GiftUnwrap` component so the Float, Pockets and the market share one opening moment. Fallback: the inline
   sheet in 3.1.
7. **`pet-goods-kit` catalog:** at least three staples at 30 Shells or less, at least three Pearl shelf duo
   items, and at least one `starter` wrap.
8. **`pet-holt`:** accept `/?preview=<itemId>&variant=<id>&from=pet-market` (show the item ghosted in the room,
   nothing saved) and `/?place=<ownedId>`. Fallback: the buttons are hidden when `pet-holt` is absent; if it
   is present but ignores the parameters, it simply opens.
9. **`pet-cove-kit`:** make switching `pearlSpending` from `ask-first` to `open` need both partners
   (`useMutualOptIn`-style). Fallback: either partner can switch and the other gets the inbox line.
10. **`pet-world-kit`:** keep the names Quill (decorator crab) and Marigold (garibaldi) for these two
    neighbours so the market's portraits and the world's neighbours are the same characters. The market draws
    its own portraits because it does not depend on the world kit.

### 11.6 Risks

- **Kit not finished when the market is built.** Build `logic/`, `content/`, the keepers and the screens
  against the type sketch first; the kit lands its types and stubs in wave 0. The whole of v1 uses only calls
  already in the overview's sketch.
- **The shared wallet can hint at a gift.** Accepted and stated in the composer. Do not add a "hide balance"
  feature; it would be the suspicious thing.
- **Rainy-day inference.** If a rainy-day parcel is opened at once, the giver may later notice the item on the
  partner's otter and guess at a hard day. The 30-day fallback (request 6) and the receiver's freedom to open
  whenever they like blur this; the market itself reveals nothing. If the kit cannot deliver rainy-day parcels
  in wave 2, hide that segment with a constant and say so in the `README.md`.
- **Catalog changes between app versions** change what `dailyStall` returns for the same day. Two phones on
  different bundles could briefly disagree. The stored `seen` list keeps "coming round again" truthful
  regardless; the stall itself converges once both phones update.
- **Time zones.** Stalls follow the local day by design; the dated subtitle is the mitigation. Do not switch to
  a server day: midnight would then land mid-afternoon for some couples.
- **Shopping pressure.** The research notes list it as a complaint about the genre. Keep the market one tap
  away from the Float, never badged for "new stock", never promoted by notification, and never the reward
  screen after self-care.
- **Double purchase of an agreed proposal.** Guarded by the compare-and-set claim and by the kit's
  one-per-Raft rule for duo items; test both phones open at once.

### 11.7 v1 versus later

**v1 (ships first):** today's stall with both keepers, daily lines, the fresh table (one each, earlier tables
kept), day rollover; Staples; the item sheet with try-on on either otter, variants, availability and owned
lines; buying with Shells for me or for the Raft with Undo; hearts with the three-wish limit, swap sheet and
"kept behind the counter"; the Wishes screen for both partners; the gift composer with note, wrap and all three
deliveries, the crash-safe two-step write, the private wrapped mark and the daily parcel limit; the pocket strip
with its inline opening; the welcome basket; `seen` recording (so v1.1 has history); deep links; all empty,
offline and unpaired states.

**v1.1 (specified above, build next):** the Pearl shelf with open mode, ask-first proposals, the Shell route
and the mode screen; Sets with the settle bonus; Coming round again; Recent buys with "Send back".

**Later:** "Show {partnerName}" on the item sheet (one inbox line pointing at an item, at most once an hour per
item); a home-screen widget with today's first two items; un-sending a scheduled parcel before it is delivered;
gifting from things I already own (belongs to Pockets and Chirps); a keeper line that reacts to the in-world
season once the world kit is a declared dependency; filtering Staples by wear slot when opened from the Looking
Pool.
