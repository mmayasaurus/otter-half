# Tideline Market (`pet-market`)

Kind: feature · Size: M · Priority 2 · Wave 2
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` (plus the platform, `@/core/*`)
Route: `/f/pet-market` · Collections owned: `pet-market.days`

> Checked against the real `src/kits/pet-goods-kit` code. If you started from an earlier copy, read section 12
> ("Changes") first.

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
| Wish lists (three hearts each) | Both | `useWishes(memberId)` from the goods kit. A wish I have already wrapped a gift for disappears from **my** view of my partner's list; they still see it |
| What each of you owns | Both | Goods kit inventory |
| A gift between purchase and arrival | Giver only | The kit keeps a gift-bound item hidden until it is in the receiver's pocket |
| "You wrapped this one" on a partner's wish | Giver only | `useMySetting('pet-market.wrapped')`, never synced to the partner |
| Whether a gift has been opened | Nobody but the receiver | The kit shows the sender no state at all |
| Pearl asks (ask-first mode) | Both | The goods kit's asks: `useAsks()`, `AskCard`. The market stores nothing. |
| The wallet | Both | One shared wallet. A gift lowers it by the price; the wallet does not say what for (section 4.9). |

### 2.2 What each partner does

- **Either partner, alone:** browse the tables, try things on their own otter or on their partner's, heart up
  to three things, buy for themselves or for the Raft with Shells, ask for one fresh table a day.
- **The giver:** opens the partner's wishes (or any giftable item), writes a note of at most 140 characters,
  picks a wrap and a delivery (now, at a time, rainy day), and pays. The parcel goes to the partner's pocket.
  The giver gets a private "wrapped" mark and nothing else, ever.
- **The receiver:** sees nothing until the parcel is in their pocket. Then a pocket strip appears on the market
  home (and wherever else the Cove shows the pocket). They open it when they like.
- **Pearl things (two-otter items):** follow the couple's effective mode, `usePearlMode()` from the goods kit.
  - `open`: either partner spends Pearls directly, after one clear confirm step.
  - `ask-first`: one partner asks; the other says yes or "not now" whenever they next visit, and their yes buys
    it. A Shell route (section 4.7) is always on the same sheet, so the asker never has to wait.

### 2.3 When the partner is away, offline, or not paired yet

Nothing in the market waits for a partner.

- **Partner offline or busy:** no difference to browsing, hearts, buying, or gifting. A gift waits in the kit
  until the partner's phone next syncs. A Pearl ask waits quietly for two weeks, then folds itself away (kit
  rule); it can be asked again. The Shell route is open meanwhile.
- **Not paired yet** (`usePartner() === null`): every screen works. Gift buttons and the partner's wish tab
  are replaced by the UI kit's `PartnerGate` with the line "Gifts open up once your partner joins the Raft."
  Two-otter items need both of you: the kit answers `unpaired`, so their sheet shows `PartnerGate` with "This
  one is made for two otters." instead of buttons. Only two tables can exist in a day (one fresh table).
- **I am offline** (`useConnection().online === false`): browsing, try-on, hearts and asking for a fresh table
  all work from the cache and queue optimistically. Anything that spends (buy, gift, Pearl ask or yes) needs the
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
| `/pearls` | Pearl shelf and asks | v1.1 |
| `/sets`, `/set/:setId` | Sets | v1.1 |
| `/round` | Coming round again | v1.1 |
| `/recent` | Recent buys (send back) | later, needs the kit's `refund` |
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
2. **Pocket strip** (only when `usePocket().length > 0`). One card with the text "Something's in your pocket."
   and the goods kit's `<PocketTray />` under it. The tray shows up to three wrapped parcels, clears the inbox
   line, and opens a tapped parcel in the kit's own `GiftReveal` (unwrapping, note, thank-you) without leaving
   the market. Do not build a second opening sheet, and show no count.
3. **Ask cards** (v1.1): for each of `useAsks().incoming`, at most two, the kit's `<AskCard ask={ask}
   ctx={MARKET_CTX} />`. `MARKET_CTX = { feature: 'pet-market', link: link('pet-market', '/pearls') }`.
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
   shelf", "Sets" and "Coming round again".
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
- Source: the kit's `STAPLES` (4.10). A `SegmentedControl`: "To wear", "For the Holt". The choice is kept in the
  route as `?kind=wear|holt`. There is no "Wraps" segment: all six wraps are free and need no buying.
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
   - Decor: `ItemArt size={200} animate`; if `def.decor.sound` is set, tapping it calls `playItemSound(itemId)`.
     Seeing an unbought piece inside the Holt comes later, when the Holt accepts `?preview=` (11.5).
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

- **Buy with Shells** (for me or for the Raft): the footer button opens the goods kit's
  `<BuySheet itemId variant allowFor={[target]} ctx={MARKET_CTX} open onClose onDone />` with `target` `'me'` or
  `'raft'`. That sheet is the confirm step: it shows the price and what the wallet will hold afterwards, runs
  `purchase`, plays the coin sound and words every failure. Because there is no way to send a thing back in v1,
  this second tap matters; do not call `purchase` straight from the footer.
  `onDone(result)` with `result.ok` opens the **Bought sheet**: `ItemArt` hopping into a kelp basket, title
  "It's yours." (or "It's yours, both of you." for the Raft), and buttons by kind, using `owned =
  result.owned[0]` (`owned` is an array: a two-otter wearable gives one instance each). Wearable for me: "Put it
  on" (the otter kit's `equip(slot, wearableId)`, then closes); decor: "Place it in the Holt"
  (`nav.open('pet-holt', '/?place=' + owned.id)`, hidden if `getFeature('pet-holt')` is absent); always "Later".
- **Wrap it:** `nav.go('/gift/' + itemId + '?variant=' + variant)`.
- **Heart:** section 4.5.
- **Pearl actions:** section 3.6.

States: failure results are mapped in section 4.6. In the gift composer, which calls `purchase` itself, an
unexpected thrown error shows `toast("That didn't go through, and nothing was spent. Try again in a moment.")`.

### 3.4 Wishes (`/wishes`)

Purpose: see both wish lists; give from your partner's.

- `Screen title="Wishes"`, `Tabs`: "Mine" and "{partnerName}'s". `?who=` selects the tab.
- **Mine:** three slots. A filled slot is a row with `ItemArt size={64}`, name, `PriceTag`, a "Get it" ghost
  button (opens the item sheet) and a remove `IconButton` (label "Take {itemName} off my wishes"). An unfilled
  slot is a dashed shell outline. Under the slots: "Heart up to three things. They're kept behind the counter
  for you both, and {partnerName} can see them." With no partner: "…kept behind the counter for you."
  With zero hearts the first slot carries the hint "Heart something on the tables."
- **Partner's:** up to three rows with `ItemArt`, name, `PriceTag` and an accent button "Wrap it" (opens the
  gift composer). As soon as I have wrapped a gift for one of these wishes the kit drops it from my view, so
  the rows are `partnerRows(useWishes(partner.id), wrappedMarks)`: first the live wishes, then my private marks
  with `wish: true` from the last 14 days (section 4.8), drawn without a button and with "You wrapped this on
  12 January." If the partner visibly owns a wished wearable already, the row is not shown (4.5).
  Under them, only when `useStash()` is not empty (a gift was bought and its wrapping was interrupted): a row
  "Bought to give, not wrapped yet" with the item and "Wrap it", opening the kit's `<GiftSheet preset={[id]}
  ctx={MARKET_CTX} />`, which also offers to keep it instead.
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
to the item sheet with `replace: true`. The guard runs once on entry, never again while a parcel is being sent
(the item may stop being "held" the moment it is wrapped).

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
     arrives in a month, whichever is first. You won't be told when." (The kit's 30-day fallback makes this true.)
6. **If the partner visibly owns this** (`owns(itemId, partner.id, variant)`): for decor, a `warn-soft` notice
   "{partnerName} already has one of these. A second one with your note is still a nice thing." For a wearable the
   kit refuses a second copy of the same variant, so the button is disabled with "{partnerName} already has this
   one." and, when the item has other variants, "Another colour would be new."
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
- **Asks** (top, only when any exist): the kit's `AskCard` for every `useAsks().incoming`, then every
  `useAsks().outgoing`. The card carries the whole flow: "Yes, let us" and "Not now" for the one who was asked,
  "Never mind" for the asker, "Saving this one for later" for 24 hours after a "not now". The market adds nothing.
- **The shelf:** a two-column grid of every item with source `pearl-shelf`, as `ItemCard`s whose footer shows
  the Pearl price and under it in `text-ink-3` "or 720 Shells" (`shellRoute`, 4.7). Source: the kit's
  `pearlShelf()`. Owned ones show "In the Raft".
- **Mode line** at the bottom: "Pearl spending: Open" or "Pearl spending: Ask first", with a ghost "Change"
  that opens `/how`.

Item sheet actions for a Pearl item (replacing the footer of 3.3):

| Situation | Primary | Secondary |
|---|---|---|
| Not paired | `PartnerGate` (2.3) | none |
| Mode `open` | "Get it for the Raft · 6 Pearls" (opens `BuySheet`) | "Use Shells instead · 720" |
| Mode `ask-first` | "Ask {partnerName} · 6 Pearls" (opens the same `BuySheet`, which asks, shows "Asked. It will wait on the shelf.", or offers the yes when the partner asked first) | "Use Shells instead · 720" |
| We have it (`owns(itemId, 'either')`) | none; "The Raft has this." | none |

The market never branches on the ask itself: `BuySheet` reads the mode and the asks.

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

### 3.9 Recent buys (`/recent`), later

Blocked: the goods kit has no `refund` yet (it is waiting for an uncapped refund path in the platform rewards).
Do not add the route, its row or any "send it back" wording until the kit exports `refund(ownedId)`. The design
then: my own and the Raft's market purchases of the last 24 hours, each with "Send back"; gifts never listed;
one inbox line to the partner when a Raft thing goes back; no feed post.

### 3.10 How we spend Pearls (`/how`), v1.1

- Title "How we spend Pearls", body "Pearls are earned together. How would you two like to spend them?"
- Two large radio cards:
  - "Open": "Either of you can spend, whenever something takes your fancy."
  - "Ask first": "One of you asks, the other says yes when they're ready. There's always a Shell route, so
    nobody waits."
- Selecting one calls the cove kit's settings setter with `{ pearlSpending }`. That casts **my** vote: the
  effective mode is "Ask first" as soon as either of you wants it, and "Open" once you both do. When I choose
  "Open" and the effective mode stays "Ask first", show "Set for you. It opens up once you've both picked Open."
  (no name, no nudge). The partner gets an inbox line only when the effective mode changed (section 7). Open
  asks are untouched.

### 3.11 Deep links other modules may use

| Link | Use |
|---|---|
| `link('pet-market', '/')` | Cove map tile, home card |
| `link('pet-market', '/item/<itemId>?from=<moduleId>')` | Looking Pool or the Holt pointing at an item; back returns to the caller |
| `link('pet-market', '/wishes?who=partner')` | Pockets and Chirps "see their wishes" |
| `link('pet-market', '/gift/<itemId>')` | Start a gift directly |
| `link('pet-market', '/pearls')` | Pearl ask notifications |

When `from` is present, `nav.back()` from a cold open goes to that module (`nav.open(from, '/')`).

---

## 4. Rules and mechanics

### 4.1 Constants (`logic/constants.ts`)

| Name | Value | Meaning |
|---|---|---|
| `MAX_TABLES` | 3 | First table plus one fresh table per partner |
| `MAX_WISHES` | 3 | Hearts per partner (the kit enforces it too) |
| `NOTE_MAX` | 140 | Gift note length in characters |
| `SHELLS_PER_PEARL` | 120 | Shell route rate (v1.1) |
| `GIFTS_PER_DAY` | 3 | For copy only; the limit itself is the kit's `giftsLeftToday()` |
| `STAPLE_MAX` | 16 | Staples shown at most |
| `PENDING_STALE_MS` | 120 000 | A gift draft whose purchase never completed is dropped after this |
| `WRAPPED_KEEP_DAYS` | 60 | Private "you wrapped this" marks are kept this long |
| `WRAPPED_SHOW_DAYS` | 14 | How long a mark shows on the partner's wish tab |
| `FAMILIAR_AT` | 5 | First-table things already owned before the fresh-table button is promoted |
| `GIFT_AT_MIN_MIN` / `GIFT_AT_MAX_DAYS` | 10 / 60 | Bounds for "at a time" delivery |
| `WELCOME_SHELLS` | 30 | One-time welcome basket per member |
| `SET_BONUS` | 20 Shells, 5 Bond XP | One-time, per set, per Raft |
| `SEEN_LOOKBACK_DAYS` | 60 | Day documents read for "coming round again" |
| `ROUND_HORIZON_DAYS` | 28 | Days scanned ahead for the next appearance |
| `ROUND_LIST_MAX` | 24 | Rows on `/round` |
| `POINT_OUT_COOLDOWN_MS` | 3 600 000 | "Show {partner}" per item (later) |

### 4.2 Stock, tables and the fresh table

- `raftSeed` is `useSpace().id`. `today` is `day.today()`.
- Table 0 is `dailyStall(day, raftSeed)`: eight slots. Later tables come from `stallTables(day, raftSeed, count)`
  in `logic/stall.ts`, because raw reshuffles overlap (slot 8, "coming round again", is the same in all of them).
  Table `p` (1, 2) takes the slots of `dailyStall(day, raftSeed, { reshuffle: p })`, then of reshuffles `p + 3`,
  `p + 6` and `p + 9`, keeps the first eight whose `itemId` is on no earlier table and not already on this one,
  and stops. A tiny catalog may give fewer than eight; that is fine. Slots without a catalog entry are dropped.
- Never pass `owned` and never use `useDailyStall` here. An ownership snapshot can shift during the day (a gift
  changes an instance's owner), which would swap things on one phone before the other. Without it both phones
  compute the same tables from the day and the Raft id alone. Bought and owned items stay on the table, marked.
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
| 1 | `unsold` | no `price`, or `sources` has neither `market` nor `pearl-shelf`, or kind is `keepstone` or `postcard` | no |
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
| Decor, Shell price | yes | yes | yes | yes |
| Blanket, Shell price | no | yes, unless the Raft owns it | yes | yes |
| Any duo item or any item with a Pearl price | no | yes, unless either of us or the Raft owns it (4.7) | no | no |
| `unsold` | no | no | no | no |

Further rules:

- All buy and wrap actions also require: purchasable today, online, affordable from the shared wallet.
- "Yes, unless I own it" for wearables: a second copy of a wearable for the same otter does nothing, so the
  button is replaced by the owned line.
- Decor I already own: the button reads "Get another"; `BuySheet` passes `another: true` by itself.
- Wearables are owned **per variant**: every ownership test here is `owns(itemId, who, variant)` with the
  selected variant, so a second colour can be bought. A partner who already has that exact variant cannot be
  given it (the kit answers `owned`); then "Wrap it" is disabled with the line in 3.5, item 6.
- An item I own cannot be newly hearted (the heart is hidden), otherwise the clean-up in 4.5 would undo it at once.
- Keepsakes and wraps have no price in v1, so they are `unsold`; do not write special cases for them.
- Wrap needs a partner. Hearts work without one.
- Primary action order in the footer (lowest first): the first available of "Get it for me", "For the Raft";
  then the other as secondary; "Wrap it for {partnerName}" as `variant="accent"`. If the item is on the
  partner's wish list, "Wrap it" becomes the primary.

### 4.5 Wishes

- Lists come from `useWishes(memberId)`; hearts toggle with `toggleWish(itemId)`. Both are optimistic and
  offline-safe in the kit.
- A heart can be **added** only on a heartable item (4.4) whose availability is `table`, `staple` or `held`.
  It can be removed anywhere.
- Display filter: unknown item ids are not shown, nor are wearables the list's owner already owns. The kit
  removes my own wish when I buy the item for myself or the Raft. If I came to own a wished wearable another way
  (a voyage, a crate), the market calls `toggleWish(itemId)` once to clear it.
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

1. Guards for enabling a button: purchasable today, online, wallet covers the price, no purchase in flight.
2. For me and for the Raft: `BuySheet` (3.3). For a gift: `purchase(itemId, { variant, for: 'gift',
   ...MARKET_CTX })` from the composer (4.8).
3. Results. `BuySheet` words these itself and calls `onDone` for a finished purchase or a sent ask; the composer
   maps them:

| Result | In the gift composer |
|---|---|
| `{ ok: true, owned }` | `owned[0]` is the new instance, hidden from the partner ("stash"). Carry on with 4.8. |
| `reason: 'funds'` | Inline line "The raft is {n} Shells short for this one. It'll keep." |
| `reason: 'owned'` | The wearable line of 3.5, item 6. |
| `reason: 'offline'` | The line from 2.3. Nothing was spent. |
| `reason: 'unpaired'` / `'not-for-sale'` | Back to the item sheet with `replace: true`. |
| `reason: 'needs-partner-ok'` | Cannot happen for a gift; treat like `'not-for-sale'`. |
| thrown error | The toast in 3.3. |

4. Shell purchases post nothing to the activity feed and send no notification.
5. If the bought item is on my wish list, the kit takes it off.

### 4.7 Pearl things: open mode, ask-first mode, and the Shell route (v1.1)

Scope: every item with a Pearl price. They are bought for the Raft, one per Raft (a two-otter wearable becomes
one instance for each of you).

**Asking belongs to the goods kit.** It owns the ask documents (`pet-goods-kit.asks`), the state machine (`open`,
`approved`, `later`, `withdrawn`; three open asks per person; an ask folds away after 14 days), the race
protection, the notifications and the feed line. Saying yes buys the thing on the phone that said yes. The market
only places `AskCard` and `BuySheet`. If the raft is short of Pearls the yes button is disabled with "Not enough
Pearls yet. It will keep.", and the ask simply stays.

**The Shell route.** `shellRoute(price) = (price.shells ?? 0) + (price.pearls ?? 0) * SHELLS_PER_PEARL`. Offered on
every Pearl item in both modes, to either partner, after a `confirmDialog`. It never needs a yes, because it does
not touch Pearls. The kit has no option for it, so the market does it in `logic/shellRoute.ts`:

1. Guards: online, paired, `!owns(itemId, 'either')`, no other Shell-route purchase in flight on this phone.
2. Store `useMySetting('pet-market.pendingShell')` = `{ id: newId(), itemId, variant?, phase: 'intent', at }`.
3. `rewards.spend({ feature: 'pet-market', reason: 'pet.goods.buy', shells })`. `false` → clear the record, show
   the "short" line. `OfflineError` or `ConflictError` → clear the record, show the toast in 3.3.
4. Set `phase: 'spent'`, then grant with `via: 'pearl-shelf'` and `quiet: true`: decor once to `'raft'`; a duo
   wearable twice, to me and to my partner. The key is `pet-market:shell:<id>:<receiver>`; the receiver must be
   part of it, because the kit returns the first instance found for a key.
5. Clear the record, open the Bought sheet, post the feed line of section 7.
6. Recovery on every market mount: phase `spent` → repeat step 4 (the keys make it harmless). Phase `intent` older
   than two minutes → clear it.

If both partners take the Shell route for the same item in the same second, the Raft pays twice and gets one
thing. Step 1 makes that very unlikely and v1.1 accepts it. An open ask for an item we now own is withdrawn by
its asker's phone (`withdrawAsk(id)` when `owns(itemId, 'either')`).

### 4.8 Gifting

- Giftable: 4.4. Purchasable today: 4.3. Price: the item's Shell price, no fee.
- Wraps available to me: all of `findItems({ kind: 'wrap' })` (six). They are free, reusable designs. Default
  selection: `DEFAULT_WRAP`.
- Note: `cleanNote(text)` trims, replaces runs of whitespace (including line breaks) with one space, and
  truncates to `NOTE_MAX` by Unicode code points (`Array.from`). An empty result is sent as `undefined`.
- Daily limit: three parcels per giver per local day, wherever they were sent from. The kit counts them:
  `giftsLeftToday()`, read when the composer opens **and again before `purchase`**, so nothing is bought that
  cannot be sent. At the limit the button is disabled with "The wrapping table is out of ribbon for today."
- The write is two kit calls, made safe against a crash in between:
  1. Store `useMySetting('pet-market.pendingWrap')` = `{ itemId, variant, note, wrap, deliver, startedAt }`.
  2. `purchase(itemId, { variant, for: 'gift', ...MARKET_CTX })`. A failure clears the pending record and maps as
     in 4.6.
  3. On `ok`, store `ownedId = owned[0].id` in the pending record, then
     `sendGift({ to: partner.id, ownedIds: [ownedId], note, wrap, deliver }, MARKET_CTX)`.
  4. On success: clear the pending record; set `wrapped[itemId] = { day: today, wish: <was on their list> }` in
     `useMySetting('pet-market.wrapped')`; play the wrap animation.
  5. Recovery, `nextPendingStep(record, stash, now)`, on every market mount after `goodsReady()`:
     - it has an `ownedId` that is still in `useStash()` → repeat step 3. A `deliver.at` less than ten minutes
       ahead or already past becomes `'now'`.
     - it has an `ownedId` that is **not** in `useStash()` → the parcel did go out: do step 4 without the
       animation. Never call `sendGift` again, or a gift could go twice.
     - it has no `ownedId`, and the stash holds that `itemId` and variant with `acquiredAt >= startedAt` → the app
       died in between: adopt that id and go to the first case.
     - it has no `ownedId` and is older than `PENDING_STALE_MS` → clear it; nothing was bought.
  6. `sendGift` throwing a `GoodsError` (`daily-limit`, `bad-time`, `not-giftable`, …): clear the record. The item
     stays in the stash and shows up as "Bought to give, not wrapped yet" on the Wishes screen (3.4), with
     `toast("The wrapping came undone. It's waiting on your wishes page.")`.
- `deliver` values passed to the kit: `'now'`, `{ at: <epoch ms from the picker> }`, or `'rainy-day'`.
  Delivery, the receiver's inbox line and the rainy-day trigger are the kit's job and are evaluated on the
  receiver's phone. The market never shows the giver a delivery or opened state.
- The private wrapped marks are pruned after `WRAPPED_KEEP_DAYS`. If the partner hearts the same item again
  later, the live wish wins and the row has its button back.
- A parcel cannot be un-sent or refunded from the market.
- Gift purchases never post to the activity feed, never record a stat, and never
  mark the item on the tables on the receiver's phone.

### 4.9 The shared wallet and secrecy

The wallet is shared, so a gift lowers a number both partners can see. The market does three things about it:
the composer says so in one line; the kit uses one generic wallet reason (`pet.goods.buy`) for every purchase, so
no wallet history can name the item; and the market itself shows no spend history.

### 4.10 Staples, sets, "coming round again"

- **Staples.** The kit's `STAPLES`, in its order, filtered to items in the catalog with a price; at most
  `STAPLE_MAX`. Four of them are also in everybody's starter kit; they simply show as owned.
- **Sets.** `useSetProgress()` from the kit returns `{ set, owned, total }[]` (a member counts when either of us or
  the Raft has it); `SETS` is an array of `{ id, name, blurb, itemIds }`. Show only sets with at least one member
  sold at the market. A set is settled when `owned === total && total > 0`; the first phone to see that grants the
  bonus in section 7 (idempotent key).
- **Seen.** Whenever the stall screen renders a day, it makes sure `pet-market.days/{day}.seen` contains the
  item ids of every table that is out: if any id is missing, `db.merge(coll, day, { day, seen: union })`
  (arrays are replaced whole; the union is deterministic for a given table count, so two phones writing at
  once agree). `seenIds(dayDocs)` is the union over the latest `SEEN_LOOKBACK_DAYS` documents by id.
- **Round again list.** `roundAgain(seen, ctx)` = seen ids that are in `CATALOG`, whose availability today is
  `away`, and that neither I nor the Raft own; ordered by most recently seen day, then id; first
  `ROUND_LIST_MAX`.
- **Round-again phrase.** `nextAppearance(itemId, today, raftSeed)` scans first tables for `today + 1 …
  today + ROUND_HORIZON_DAYS` and returns the day offset `d` or `null`. `null` does happen: the kit's guaranteed
  cycle is as long as the whole market catalog (about 60 days), so the fourth phrase is a normal case. The phrase is bucketed, never a date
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

### 4.12 Sending back (refunds), later

Not in v1 or v1.1; see 3.9. No screen may promise that something can be sent back until the kit exports `refund`.

### 4.13 Offline and sync summary

| Action | Write | Works offline |
|---|---|---|
| Browse, try on, pager, round-again phrases | none | yes |
| Heart, un-heart | kit, optimistic | yes |
| Ask for a fresh table | `db.merge`, optimistic | yes |
| Record seen ids | `db.merge`, optimistic | yes |
| Pearl ask, yes, not now, never mind | kit, compare-and-set | no |
| Buy, Shell route | kit or `rewards.spend`, compare-and-set on the wallet | no |
| Wrap (`purchase`, then `sendGift`) | kit; the purchase needs the server | no |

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

### 5.2 Pearl asks

Not ours: `pet-goods-kit.asks`, reached only through `useAsks`, `AskCard`, `BuySheet` and `withdrawAsk`.

### 5.3 Settings (platform `useMySetting`, synced across my devices only, never to the partner)

| Key | Shape | Use |
|---|---|---|
| `pet-market.wrapped` | `Record<ItemId, { day: LocalDay; wish: boolean }>` | Private "you wrapped this" marks (4.8) |
| `pet-market.pendingWrap` | `{ itemId, variant?, note?, wrap?, deliver, startedAt, ownedId? }` or `null` | Crash-safe gift write (4.8) |
| `pet-market.pendingShell` | `{ id, itemId, variant?, phase: 'intent' \| 'spent', at }` or `null` | Crash-safe Shell route (4.7, v1.1) |
| `pet-market.wishPeek` | `string` | Fingerprint of the partner's wishes when I last looked |

The couple's `pearlSpending` mode lives in the cove kit's settings, not here; read it with `usePearlMode()`.
Settings are last-write-wins as whole values: read the current value right before changing one entry.

### 5.4 Private, compare-and-set, channels

- **Private documents:** none owned by this module. Gift secrecy is the goods kit's (a gift-bound instance is
  hidden from the partner until it is in their pocket).
- **Compare-and-set:** everything that spends or answers an ask, inside the kit and `rewards.spend`.
- **Plain optimistic writes:** day documents.
- **Channels:** none. **Presence:** `useCovePresence()` only.
- Kit collections (`pet-goods-kit.*`) are read and written only through kit calls.

### 5.5 View types (`logic/types.ts`, as already in the code)

```ts
type Availability =
  | { kind: 'unsold' } | { kind: 'pearl' } | { kind: 'staple' }
  | { kind: 'table'; page: number }        // 0 = first table
  | { kind: 'held'; by: ('me' | 'partner')[] }
  | { kind: 'away' };

interface MarketCtx {
  today: LocalDay;
  tables: { itemId: ItemId; variant?: string }[][];         // tables out today, first table first
  staples: ItemId[]; myWishes: ItemId[]; partnerWishes: ItemId[];
  me: MemberId; partner: MemberId | null; online: boolean;
  wallet: { shells: number; pearls: number };
  owns(itemId: ItemId, who: MemberId | 'raft' | 'either', variant?: string): boolean;
}

interface ItemActions {
  forMe: 'buy' | 'another' | 'owned' | 'no';
  forRaft: 'buy' | 'owned' | 'no';
  gift: 'yes' | 'no';
  heart: 'add' | 'remove' | 'no';
  blocked?: 'offline' | 'funds' | 'away';   // why an otherwise valid buy is disabled
  short?: number;                            // Shells or Pearls short when blocked === 'funds'
  currency: 'shells' | 'pearls';
  price: number;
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
shelf the catalog has eight pieces of decor and two pairs of wearables; four staples outside the starter kit cost
20 to 25 Shells, so the welcome basket can buy something new on the first visit.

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
| A Pearl thing bought in `open` mode (sent by the buyer's phone from `onDone`) | `info` | "{myName} picked up the {itemName} for you both." | `/item/<itemId>` | `pet-market:pearl:<ownedId>` |
| Shell route purchase (v1.1) | `info` | same as above | `/item/<itemId>` | `pet-market:pearl:<ownedId>` |
| Effective Pearl mode changed | `info` | "Pearl spending is now {Open or Ask first}." | `/how` | `pet-market:mode:<day>` |

The goods kit sends these itself, so the market must **not**: a new ask, a yes, and the arrival of a gift
delivered now ("Something's in your pocket"). They open the market when `MARKET_CTX` was passed. A "not now",
hearts, Shell purchases, and timed or rainy-day parcels are never announced by anybody.

### Activity feed

| Moment | Text (predicate) | Flags | Key |
|---|---|---|---|
| A Pearl thing bought with Pearls | posted by the goods kit ("brought home the …"); do not post again | | |
| A Pearl thing bought by the Shell route (v1.1) | "brought home the {itemName}" | `together: true`, link to the item | `pet-market:feed:<ownedId>` |
| A set settled (v1.1) | "completed the {setName} set" | link to the set | `pet-market:set:<setId>` |

Never posted: gift purchases, Shell purchases for me or the Raft, hearts, fresh tables, asks.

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
- **Bought.** `BuySheet` already plays the coin or Pearl sound, the haptic, the floating price and, for Pearls,
  the burst. The Bought sheet only adds the basket hop and the keeper's `bought` line. The gift composer plays
  `sfx.play('coin')` itself.
- **Wrap.** The wrap's pattern folds over the item in three steps (scale and rotate), a ribbon draws itself,
  the parcel tilts and slides off toward the partner's avatar at the top edge. `sfx.play('whoosh')`,
  `playOtterCall('coo')`. About 1.4 seconds in total, skippable by tap.
- **Pocket strip.** The parcel wobbles once every eight seconds. Opening it is
  the kit's `GiftReveal`, with its own sound and motion.
- **A yes** (v1.1). When one of my outgoing asks leaves the list while I am watching and we now own the item, both
  otters appear over it for two seconds (`<OtterPair scene="hug" />`).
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
6. Buying a Shell item for me takes a confirm step (the kit's `BuySheet`), lowers the shared wallet by its price
   on both phones and adds the instance to my inventory. No screen offers or mentions sending things back.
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
    gift without charging twice and without sending two parcels; if it cannot be sent, the item is offered on
    the Wishes screen as bought and not wrapped yet.
14. Not paired: every screen opens, gift actions show `PartnerGate`, and at most two tables exist.
15. The first visit grants 30 Shells once per member; a second visit, a reload or a second device grants
    nothing more.
16. (v1.1) Ask-first: A asks for a Pearl item; B sees the kit's ask card on the stall home and on the Pearl
    shelf; B's yes buys it exactly once and both phones show it as owned. "Not now" sends A nothing, and the
    Shell route stays available to both throughout.
17. (v1.1) Open mode: either partner buys a Pearl item directly; the other gets one inbox line and the feed gets
    exactly one entry. One partner alone choosing "Ask first" switches the mode for both; "Open" needs both.
18. (v1.1) "Coming round again" lists only items seen on past visited days that are away today and not owned,
    with a bucketed phrase and no date; Sets shows progress and grants each set's bonus once.
19. `node scripts/check.mjs pet-market` is clean; `node scripts/play.mjs pet-market` passes; screens work in
    both themes at 360 px with no horizontal page scroll; no console errors; nothing is written outside
    `pet-market.*` except through kit and service calls.

---

## 11. Build notes

### 11.1 Size

M. v1 is about 1,150 lines including about 110 lines of content. v1.1 adds about 450 (Pearl shelf and Shell route
200, sets 100, round again 90, mode screen 60).

### 11.2 Suggested files

```
src/features/pet-market/
  feature.ts                 id 'pet-market', title 'Tideline Market', tagline 'A small daily stall, the same on
                             both your phones', icon '🦀', order 60, needsPartner false,
                             keywords ['shop', 'market', 'gift', 'wish', 'store', 'buy']
  App.tsx                    route switch on nav.match; useCovePresence(); pendingWrap recovery; welcome basket
  screens/Stall.tsx  Staples.tsx  ItemSheet.tsx  Wishes.tsx  GiftComposer.tsx
  screens/PearlShelf.tsx  Sets.tsx  RoundAgain.tsx  HowWeSpend.tsx                          (v1.1)
  components/Keeper.tsx      Quill and Marigold SVG, bubble
  components/StallGrid.tsx   MarketCard (wraps the kit's ItemCard with footer and long-press heart)
  components/TryOnStage.tsx  BoughtSheet.tsx  PocketStrip.tsx  SwapWishSheet.tsx  WrapAnimation.tsx
  hooks/useMarket.ts         builds MarketCtx from kits, wallet, connection, today's day doc
  logic/constants.ts  types.ts  days.ts
  logic/stall.ts             stallPages, stallTables, canAskFresh, splitStall, unionSeen
  logic/availability.ts      availability, actionsFor
  logic/gift.ts              cleanNote, validateDeliverAt, nextPendingStep, partnerRows, pruneMarks
  logic/lines.ts             pickLine, pickReaction
  logic/shellRoute.ts        shellRoute, nextShellStep, the spend-then-grant executor      (v1.1)
  logic/round.ts             seenIds, roundAgain, nextAppearance, roundPhrase              (v1.1)
  content/lines.ts  copy.ts
  *.test.ts next to each logic file
  e2e.play.mjs  README.md
```

### 11.3 Pure logic that needs unit tests

| Unit | Cases to cover |
|---|---|
| `stallPages`, `canAskFresh` | no document; one ask; both asked; a key for an unknown member id ignored; clamp at 3; unpaired clamps at 2; I already asked; partner asked and I have not; third ask impossible |
| `stallTables` | table 0 equals `dailyStall(day, seed)`; no item on two tables; same result for `count` 2 and the first two of `count` 3; a catalog of 10 items gives short tables without looping |
| `splitStall`, `unionSeen` | 4 and 4; all wearables; empty; unknown ids skipped; union is order-stable and deduplicated across tables |
| `availability` | each of the six results; order of precedence (a staple that is also on a table is `staple`; a Pearl item on a wish list is `pearl`); held by me, by partner, by both |
| `actionsFor` | every row of the matrix in 4.4; owned wearable; second variant of an owned wearable; partner has the same variant (no gift) or another one (gift); blanket; decor owned (`another`); offline; short by exact amount; unpaired removes gift |
| `shellRoute`, `nextShellStep` (v1.1) | mixed Shell and Pearl price; `intent` at 1 and 3 minutes; `spent` always grants; two receivers for a duo wearable get different keys |
| `cleanNote`, `validateDeliverAt`, `nextPendingStep`, `partnerRows` | 140 and 141 code points with emoji; whitespace runs; 9 and 10 minutes; 60 and 61 days; every recovery case of 4.8 step 5; a past `deliver.at`; a mark hidden after 14 days or when the wish is live again |
| `pickLine`, `pickReaction` | deterministic for the same inputs; differs across keepers; never equals yesterday's index; pool of one |
| `nextAppearance`, `roundPhrase`, `roundAgain` (v1.1) | bucket edges 3, 4, 10, 11, 28 and `null`; owned and wished items excluded; cap of 24; ordering |
| copy lint | no banned word from the overview and none of the urgency phrases in checklist item 4 appear in `content/` |

`e2e.play.mjs` covers checklist items 1, 2, 6, 9, 11 and 15, in that order of setup: both phones collect the
welcome basket (compare with the wallet before it, never with a fixed number), A hearts the cheapest staple, B wraps it for A with a note, A opens it,
A asks for a fresh table, A buys the next cheapest staple (use `decor-scallop-dish` at 20 and `ring-rope` at 25:
neither is in the starter kit) and both wallets read the same. One `shot` each of the stall, the item
sheet with try-on, Wishes (partner tab) and the gift composer.

### 11.4 What the market relies on from the kits

If a kit spec lands differently, adapt the market side and note it in the module `README.md`.

| Kit behaviour relied on | Used in |
|---|---|
| `dailyStall(day, seed, { reshuffle })` is pure and deterministic, returns up to 8 slots with the item of slot 8 fixed per day, and accepts any `reshuffle` number | 4.2 |
| `purchase` checks the wallet with compare-and-set, returns `{ ok: true, owned: OwnedItem[] }` or one of six reasons, and resumes or undoes an interrupted purchase by itself | 4.6 |
| `purchase(…, { for: 'gift' })` puts the instance in my stash, invisible to the partner; `useStash()` lists it | 4.8 |
| `BuySheet`, `AskCard`, `PocketTray`, `GiftReveal`, `GiftSheet` are complete flows, not just looks | 3.1, 3.3, 3.4, 3.6 |
| `sendGift` handles delivery timing, the receiver's inbox line and the three-a-day limit, marks the matching wish as granted, and shows the sender no state | 4.8 |
| `openGift` keeps `note` and `giftedBy` and lets the granted wish leave the receiver's own list | 3.1, 4.5 |
| `useWishes` / `toggleWish` are optimistic, cap at three (`full: true`), and a member can only toggle their own | 4.5 |
| `owns(id, who, variant?)` reflects only instances visible to this phone (never a wrapped gift on its way to me) | 3.1, 4.4 |
| `ItemCard` accepts `owned` as a ribbon text, `wished`, `footer`, `badge` and `onPress` | 3.1 |
| `Otter`'s `preview` prop overrides worn items for one render without saving | 3.3 |
| `usePearlMode()` gives the effective mode; `useCoveSettings()` exposes `quietCalls` | 4.7, 8 |

### 11.5 Requests to other owners (work around locally until answered)

Already answered by the kits, nothing to ask: `STAPLES`, `SETS`, the `another` option, the generic wallet reason,
the shared unwrapping (`GiftReveal`), the 30-day rainy-day fallback, cheap staples, two-otter items and free wraps
in the catalog, "Open" needing both partners, and Quill and Marigold in the world kit.

Still open, none of them blocks v1:

1. **`pet-goods-kit` with the platform services:** `refund(ownedId)`. Until then nothing can be sent back (3.9).
2. **`pet-goods-kit`:** a `payWith: 'shells'` option on `purchase`, to replace the Shell route executor in 4.7.
3. **`pet-holt`:** `/?preview=<itemId>&variant=<id>` to show an unbought piece in the room. `/?place=<ownedId>`
   works in the Holt's v1.

### 11.6 Risks

- **Kit not finished when the market is built.** Build `logic/`, `content/`, the keepers and the screens
  against `src/kits/pet-goods-kit/types.ts` first; every name used here is exported today.
- **The shared wallet can hint at a gift.** Accepted and stated in the composer. Do not add a "hide balance"
  feature; it would be the suspicious thing.
- **Rainy-day inference.** If a rainy-day parcel is opened at once, the giver may later notice the item on the
  partner's otter and guess at a hard day. The 30-day fallback (request 6) and the receiver's freedom to open
  whenever they like blur this; the market itself reveals nothing.
- **Catalog changes between app versions** change what `dailyStall` returns for the same day. Two phones on
  different bundles could briefly disagree. The stored `seen` list keeps "coming round again" truthful
  regardless; the stall itself converges once both phones update.
- **Time zones.** Stalls follow the local day by design; the dated subtitle is the mitigation. Do not switch to
  a server day: midnight would then land mid-afternoon for some couples.
- **Shopping pressure.** The research notes list it as a complaint about the genre. Keep the market one tap
  away from the Float, never badged for "new stock", never promoted by notification, and never the reward
  screen after self-care.
- **No undo in v1.** The confirm step in `BuySheet` is the protection against a mistaken tap; keep it.

### 11.7 v1 versus later

**v1 (ships first):** today's stall with both keepers, daily lines, the fresh table (one each, earlier tables
kept), day rollover; Staples; the item sheet with try-on on either otter, variants, availability and owned
lines; buying with Shells for me or for the Raft through the kit's `BuySheet`; hearts with the three-wish limit, swap sheet and
"kept behind the counter"; the Wishes screen for both partners; the gift composer with note, wrap and all three
deliveries, the crash-safe two-step write, the private wrapped mark and the daily parcel limit; the pocket strip
with the kit's tray and reveal; the welcome basket; `seen` recording (so v1.1 has history); deep links; all empty,
offline and unpaired states.

**v1.1 (specified above, build next):** the Pearl shelf with the kit's asks, the Shell route and the mode screen;
Sets with the settle bonus; Coming round again. Until then a link to `/pearls` (from an ask notification) shows the
incoming and outgoing `AskCard`s alone; that is a dozen lines and belongs in v1.

**Later:** Recent buys with "Send back" (needs `refund`); "See it in the Holt"; "Show {partnerName}" on the item sheet (one inbox line pointing at an item, at most once an hour per
item); a home-screen widget with today's first two items; un-sending a scheduled parcel before it is delivered;
gifting from things I already own (belongs to Pockets and Chirps); a keeper line that reacts to the in-world
season once the world kit is a declared dependency; filtering Staples by wear slot when opened from the Looking
Pool.

---

## 12. Changes (review against the real goods kit)

For an engineer who started from an earlier copy. `logic/constants.ts`, `logic/types.ts` and `logic/days.ts` as
they stand stay valid; add `variant?` to `MarketCtx.owns`, and `WRAPPED_SHOW_DAYS`.

1. `pet-market.proposals`, `proposalReduce` and `settle.ts` are gone. The goods kit owns asks. The brief named this
   collection before the kit took the job over.
2. Undo, Recent buys and every "send it back" line moved to later: the kit has no `refund`.
3. Buying for me or the Raft goes through the kit's `BuySheet`; `purchase` returns `owned` as an **array**.
4. Fresh tables are built by `stallTables` so that no item repeats; `dailyStall` is called without `owned`.
5. The gift recovery checks `useStash()` before sending again; the daily limit is `giftsLeftToday()`.
6. The partner's wish tab merges live wishes with private marks, because the kit hides granted wishes from the
   giver. The mark's shape is now `{ day, wish }`.
7. A wearable the partner already has in that colour cannot be gifted; ownership is per variant. Blankets are sold
   for the Raft. Keepsakes and wraps are not sold; the "Wraps" segment is gone.
8. The pocket strip uses `PocketTray` and `GiftReveal`; "See it in the Holt" waits for the Holt.
9. Notifications and feed lines the kit already sends were removed here.
