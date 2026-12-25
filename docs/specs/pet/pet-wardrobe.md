# Looking Pool (`pet-wardrobe`)

Feature · size M (top of the band) · priority 2 · domain: the Cove · route `/f/pet-wardrobe`
Declared kits: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`. Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit` (`rng` only), `@/core/services`, `@/core/nav`, `@/core/registry`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`, `docs/specs/pet/pet-otter-kit.md`. Where a kit's own spec names a call differently from the overview sketch, the kit wins (its code first, then its spec); the rules here still hold. All three kits have specs and code; calls into `pet-goods-kit` and `pet-cove-kit` were checked against them and stay isolated in `bridge.ts` (section 11.3). Section 12 lists what changed since the first draft.

Every item in this spec is tagged **[v1]** or **[later]**. Later items are specified completely so they can be built as a second pass without a new spec.

---

## 1. Summary and fantasy

Above the Float there is a still, round pool that otters use as a mirror. This is your otter's own page: you try things on and see them reflected in the water, change coat and whiskers whenever you feel like it, keep favourite outfits as named looks, and read the slow story of who this otter is becoming: its stage, the dates it grew, its five traits in plain words, the rock it keeps, and the bib on its throat that nobody else has.

It is built for two without ever needing two. Each partner styles only their own otter and can visit the other's page to admire it. Things made in pairs sparkle when both otters wear them, a growing-up ceremony can be watched by both, and (later) you can lay out an outfit from your partner's own wardrobe and leave it by their pool as an invitation, never an instruction.

Dressing up is play, not progress: nothing here earns Warmth, nothing is locked behind a purchase, and coat, features, name and pronouns are free to change for ever.

---

## 2. Modes and two-player model

**Model: shared state with one writer per otter, plus private saved looks and (later) async invitations.** There are no turns, no realtime sessions and no compare-and-set in this module. Nothing needs the partner present.

| Thing | Who writes | Who sees | Sync |
|---|---|---|---|
| My otter's profile (name, pronouns, coat, worn items, keepstone, specialty) | Only me, through `pet-otter-kit` | Both | Optimistic merge; live on the partner's phone within about a second |
| A try-on in progress | Nobody (memory on my phone) | Only me | Never synced. The partner sees an outfit only after I tap "Wear this" |
| My saved looks | Only me | **Only me** (private documents) | Synced across my own devices |
| A lend-a-look invitation [later] | Sender creates; recipient accepts or deletes | Both | Plain optimistic writes; lapses silently after 7 days |
| Ceremony "seen" markers | Each person for themselves (private document, 5.3) | Only that person | Synced across their devices |

What each partner sees and does:

| Situation | Phone A (me) | Phone B (partner) |
|---|---|---|
| A tries items on | Preview and reflection change instantly; a footer offers "Wear this" | Nothing |
| A taps "Wear this" | Toast, proud face | If B has A's page or any otter scene open, A's otter cross-fades to the new outfit (0.4 s, kit behaviour). No notification, no feed post |
| A changes coat or name | Saved from the Coat tab | Same live cross-fade; the new name appears everywhere |
| A saves, renames or deletes a look | Looks grid updates | Nothing at all: the documents are private |
| Both wear matching duo items | Sparkle and a "Matching with {partner otter}" chip | The same sparkle and chip, mirrored |
| A's otter reaches a new stage | A small ceremony the next time A opens the pool; a button to invite B | A quiet card on A's page ("Watch the moment?"); an inbox item only if A tapped the invite button |
| A lends B a look [later] | "Left by {B otter}'s pool." No outbox, no status | An inbox item and a card on B's Dress tab: "Wear it" or "Not today" |

**Partner away or offline.** Everything personal works alone and offline: dressing, coat, looks, About, the ceremony. The partner's page renders from the local cache (last synced profile) with no spinner and no "last seen". Invitations queue in the SDK and arrive on reconnect.

**Not paired yet** (`usePartner() === null`). All four tabs work. The partner button in the header, the duo title, sparkle, dress alike and lend a look are simply not rendered. Opening `/partner` by URL shows `PartnerGate`.

**Absence rules (hard requirements).**

- The partner's page never shows tide-day counts, "days to next stage", Warmth, saved looks, or when anything was last changed. It shows what *is*: the otter, what it wears, its stage and the dates it grew.
- The sender of a look never learns whether it was opened, ignored, declined or lapsed. Only an accepted look is ever visible, because the otter is wearing it.
- Trait bars are never drawn side by side for the two otters.
- Presence: every screen calls `useCovePresence()`, so presence reads "in the Cove" and nothing finer.

---

## 3. Screens and flows

Routes are inside the feature (`useNav()`); every screen is restorable from its URL. Tab switches use `nav.go(path, { replace: true })` so one back press leaves the pool.

| Route | Screen | Tier |
|---|---|---|
| `/` (optional `?slot=<WearSlot>`, `?item=<ItemId>`, `?from=<module-id>`) | Dress-up tab | v1 |
| `/coat` (optional `?focus=name`) | Coat and features tab | v1 |
| `/looks` | Saved looks tab | v1 |
| `/about` (optional `?focus=keepstone\|specialty\|bib`) | About tab | v1 |
| `/partner` | Partner's otter page (read-only) | v1 |
| `/ceremony/:stage` (optional `?who=<memberId>`, default me) | Stage ceremony, first showing and replay | v1 |
| `/lend` | Compose a look for the partner | later |
| `/suggestion/:id` | A look the partner left for me | later |

`feature.ts`: `id: 'pet-wardrobe'`, `title: 'Looking Pool'`, `tagline: 'Coat, looks and the long story of your otter'`, `icon: '🪞'`, `order: 60`, `needsPartner: false`, no `widget`.

### 3.1 The pool frame (shared by the four tabs) [v1]

`Screen` with `title` = my otter's name, `subtitle` = "Looking Pool", `back`, and `actions`:

- Partner button: `<OtterAvatar memberId={partner.id} size={40} ring />`, label "Visit {partner otter}'s page", opens `/partner`. It carries a small ribbon badge (a shape, not just a colour) while an unseen ceremony or an open suggestion is waiting. Not rendered when unpaired.

Below the header, **`PoolScene`**: a rounded card about 236 px tall.

- Upper 62%: the bank, with `<Otter memberId={me.id} pose={pose} size={200} preview={draft} loft={0.5} />` standing on it.
- Lower 38%: the water (`bg-primary-soft` fading to `bg-surface-2`, rim stones in `surface-2` with `border-line`; semantic tokens only). In it, the **reflection**: the same `<Otter>` rendered a second time with `animate={false}`, wrapped in an `aria-hidden` box with `transform: scaleY(-1)`, opacity 0.28, clipped to 45% of the otter's height and faded out with a CSS mask gradient. Two thin ripple rings expand from the centre every 6 s.
- Corner controls, each an `IconButton` with a label: top left "Change pose" (cycles `sit` → `float` → `paws-up` → `cheer` → `sit`; default `sit`, remembered in prefs); top right "Surprise me"; bottom right "Save this as a look".
- Bottom left, only when applicable: the matching chip (section 4.6).
- Tapping the otter: the kit's squash plus a `proud` face for 1 s.

The scene is sticky on Dress and Looks, scrolls away on About, and is replaced by the creator's own preview on Coat. The scene height drops to 200 px on Looks and 180 px on About (otter 160 and 140).

Below the scene: `Tabs` with four entries: **Dress**, **Coat**, **Looks**, **About**.

States for the whole frame:

- *Loading* (first cache read, milliseconds): the otter draws at once from the kit's provisional fallback; text rows show `Skeleton`. Never a spinner in place of an otter.
- *Provisional profile* (`profile.provisional`): a card above the tabs, "This otter is still choosing a name." with the button "Meet your otter", which opens `/coat?focus=name`.
- *A kit write fails* (`OtterWriteError` or anything else): `toast("That didn't stick. Try once more?")`; the draft is kept.
- *Offline*: no banner of our own; every v1 action works and queues.

### 3.2 Dress-up (`/`) [v1]

Purpose: try owned wearables on, slot by slot, then wear the result.

Elements, top to bottom under the tabs:

1. **Slot row**: eight chips in kit order, horizontally scrollable, each with its own glyph and label: Head, Face, Neck, Body, Paws, Back, Tail, Held. A chip shows a filled dot when the preview has something in that slot and a ring when it is bare. `?slot=` selects a chip on arrival; default `head`.
2. **Piece grid** for the selected slot: three columns (two at text scale above 130%) of `ItemCard`s from the goods kit, first cell always **Nothing** (bare). Render `ItemCard` **without** `onPress` (it is then a plain box) inside this module's own `<button aria-pressed>`, with the 44 px info corner as a **sibling** button on top; never a button inside a button. The card's `footer` reads "Wearing" (saved and unchanged), "Trying" (in the draft) or is empty. Its `badge` slot carries "New" for 48 hours after the piece arrived, a small shell-heart glyph for a gifted piece, and a two-ring glyph for a duo piece whose match the partner's otter is wearing right now.
3. **Hidden-slot note**: when the previewed outfit has an item that `hides` the selected slot, one line above the grid: "Tucked under the {hiding item}. It will be back when that comes off."
4. **Sticky footer**, only while the draft differs from the saved outfit: `Button variant="primary"` "Wear this" and a ghost `IconButton` "Put it back".

Interactions:

- Tap a piece: it goes on in the preview (section 4.2). Tap the piece that is already on in the preview: it comes off. Tap **Nothing**: the slot goes bare. Nothing is written.
- Press and hold a piece, or tap its info corner: a `Sheet` with large `ItemArt`, name, blurb, `RarityDot`, and, for a gift, "From {partner name}" plus the gift note if there is one.
- "Wear this": section 4.3.
- "Put it back": clears the draft; the preview returns to the saved outfit.
- "Surprise me": section 4.5; the result lands in the draft.
- "Save this as a look": section 4.4; saves what the preview shows, worn or not.
- `?item=<ItemId>` on arrival: if I can wear that item, its slot is selected and the piece is put in the draft. Otherwise the parameter is ignored without comment.
- Leaving with an unworn draft asks nothing. The draft lives in a module-level store, so it is still there on return within the same app session; a reload clears it.

Empty states:

- *No pieces in this slot*: the **Nothing** card plus the slot's own line (section 6.4) and, when the market is installed, a ghost button "See today's stall".
- *No wearables at all*: `EmptyState` icon 🧣, title "Just fur, and it suits you", body "Things to wear turn up at the Tideline Market and come home from voyages. Coat and whiskers are yours to change any time.", actions "Change coat" and (if installed) "See today's stall".

Later additions to this tab: a "Dress alike" button in the slot row's trailing position (section 4.14) and a card for each open suggestion above the slot row (section 4.13).

### 3.3 Coat and features (`/coat`) [v1]

Purpose: change name, pronouns, coat, muzzle, eyes, whiskers, cheeks and the baby-coat switch. Always free, no limit, no cooldown.

- Body: `<OtterCreator mode="edit" compact value={draft} onChange={setDraft} />`. The kit component brings its own 120 px preview, the name field, pronoun presets and custom fields, eight coat swatches, the feature chips, "Surprise me", the bib line and the twinning chip.
- The draft starts as `{ name, pronouns, look: { coat, muzzle, eyes, whiskers, cheeks }, keepBabyCoat }` from my profile. It is held in the module-level store until saved or discarded.
- Sticky footer while the draft differs from the profile: "Keep these changes" (primary) and "Never mind" (ghost).
- "Keep these changes": run `validateDraft(draft)`; on `{ ok: false }` show its `message` under the footer and stop. Otherwise call `saveOtter({ name, pronouns, keepBabyCoat })` with only the fields that changed and `saveLook({ coat, muzzle, eyes, whiskers, cheeks })` with only the fields that changed. Then toast one line from section 6.3 and stay on the tab.
- `?focus=name` scrolls to and focuses the name field.
- No activity post, no reward, no notification.

### 3.4 Saved looks (`/looks`) [v1]

Purpose: keep outfits by name and swap to one in a tap.

- Top row: `Button variant="secondary"` "Save what's on" and a ghost button "Surprise me".
- Grid, two columns, newest use first: each card shows a 96 px static thumbnail (`<Otter look={…} stage={…} pose="sit" animate={false} />`, rendered only once scrolled into view), the name, a count line ("4 pieces"; "Just fur" for none; "and the coat" appended when the look stores a coat), a "Wearing" `Badge` when it equals the current saved outfit, and a `Menu`: **Rename**, **Update to what's on**, **Delete**.
- Tap a card: wear the look at once (section 4.4) with a 6 s Undo toast.
- A card whose look includes pieces I cannot currently wear adds a quiet caption: "1 piece is elsewhere" / "{n} pieces are elsewhere".
- Empty: `EmptyState` icon 🪞, title "No saved looks yet", body "Put something on, then keep it here for one-tap changes.", action "Go to dress-up".
- Unlimited looks. No sharing: the partner never sees this list.

### 3.5 About (`/about`) [v1 unless marked]

Purpose: who this otter is and how it has grown. All growth and trait values are read from the otter kit and never edited here. Sections, in order (`?focus=` scrolls to one):

1. **Name card.** Name in `font-display`; pronouns line (section 4.9); "Afloat since {date of bornAt}"; a pencil `IconButton` "Edit name and pronouns" → `/coat?focus=name`.
2. **Stage card.** `<StageBadge stage showName />`, the stage blurb through `pronounFill`, then one of: "{n} tide days to {next stage name}" (singular "1 tide day"), or at Keystone "Keystone. As grown as an otter gets." Sub-line: "Tide days so far: {tideDays}". An info button opens a popover: "A tide day is any day you did one kind thing for yourself. They only ever add up." Under it, a row of six small `StageBadge`s: reached stages drawn solid with their names, later ones as faint outlines with names, so the path is visible without a percentage.
3. **Growth timeline.** One `ListRow` per reached stage, earliest first: emblem, stage name, date ("11 March"; with the year when it is not the current year). Fluff uses `bornAt`. A reached stage with no recorded date shows "somewhere along the way". Tapping a row replays its ceremony. Stages not yet reached are not listed.
4. **Baby coat.** Only from Paddler on: `Switch` "Keep the baby coat", sub-line "Stay fluffy. Everything else still grows." Writes `saveOtter({ keepBabyCoat })` immediately.
5. **Traits.** `<TraitBars traits={profile.traits} />`, then one plain sentence per trait (section 4.9, content 6.1). Footer line: "No trait is better than another. They drift with what you do."
6. **Duo title.** Only when paired and the partner's profile is not provisional: `<OtterPair scene="side-by-side" size={220} />`, the title in `font-display`, the blurb. From `useDuoTitle()`.
7. **Keepstone.** Only from Pocketer on (section 4.10). With none chosen: a card "Every otter keeps one good rock." and the button "Choose a keepstone". With one: `ItemArt` at 96 px, its name and blurb, a ghost button "Swap stone". [later] wear marks drawn on the stone and counted in a line beneath it (section 4.11).
8. **Specialty.** [later] Only from Forager on (section 4.12).
9. **Bib.** The bib drawn 200 px wide from `bibPath(me.id)` in my coat's `belly` colour on a chip of its `base` colour (both from the kit's `COATS`, passed as SVG `fill`), with the line "This bib is yours alone. Nobody else has this one." [later] the bib-match easter egg (section 4.15).

### 3.6 Partner's otter page (`/partner`) [v1]

Purpose: admire, never audit. Read-only; there is no control on this page that changes the partner's otter.

- `Screen` title = partner otter's name, subtitle "{partner name}'s otter", `back`.
- `PoolScene` with `memberId={partner.id}`, no corner controls. Tapping the otter plays `<OtterReaction call="chirp" />` in that otter's voice, locally only (silent when `useCoveSettings().quietCalls` is on).
- **Ceremony card**, only while one is unseen (section 4.8): "{Name} grew into a {Stage}." with "Watch the moment" and a close button.
- **Name card**: name, pronouns, "Afloat since {date}".
- **Stage**: badge, stage name, blurb. No tide-day numbers and no "days to next".
- **Growth timeline**: as 3.5.3, read-only, rows replay the ceremony.
- **Wearing now**: one `ListRow` per worn slot in kit order with `ItemArt`, the piece's name and the slot label; a piece I gave them adds "From you". Nothing worn: the single line "Just fur today."
- **Traits**: their `TraitBars` and sentences. **Duo title** card as on my page.
- **Keepstone** (name and art, if chosen), **Specialty** [later], **Bib**.
- [later] buttons "Lend a look" (→ `/lend`) and "Dress alike" (→ `/` with the dress-alike draft applied).
- [later] **Wish row**: up to three `ItemCard`s from `useWishes(partner.id)` under "On {their} wish list", each opening the market at that item. Renders nothing when the list is empty.
- Unpaired: `PartnerGate`. Partner present but with a provisional profile: the page renders whatever the kit returns, with no special copy.

### 3.7 Stage ceremony (`/ceremony/:stage`) [v1]

A full-screen overlay route on a dusk-toned pool (tokens only). Four beats, each advanced by a tap anywhere or the "Next" button; beats 1 and 2 also advance on their own after 4 s unless reduced motion or a screen reader is active. A "Skip" ghost button is always present.

| Beat | Picture | Text |
|---|---|---|
| 1 | The otter at the pool drawn at the **previous** stage (`<Otter stage={prev} pose="sit" face="curious" />`) | `before` line |
| 2 | One ripple crosses the pool; cross-fade to the new stage, `pose="cheer"`, `face="delighted"`; `celebrate('stars')`; the call `twitter` in that otter's voice | `turn` line |
| 3 | A card: `StageBadge` drawing itself in, `newTitle`, `newBody`, and one optional control (table below) | |
| 4 | `<Otter pose="float" face="proud" />` | `close` line, then buttons |

Beat 3 control, shown only on my own otter's ceremony:

| Stage | Control |
|---|---|
| Paddler | `Switch` "Keep the baby coat" |
| Pocketer | button "Choose a keepstone" → `/about?focus=keepstone` after the ceremony closes |
| Forager | [later] button "Pick a specialty" → `/about?focus=specialty` |
| others | none |

Beat 4 buttons: "Lovely" (closes; returns to where I was). On my own ceremony, when paired and the invite for this stage has not been sent: also "Invite {partner name} to see" (section 4.8). On the partner's ceremony: the closing line is the partner variant.

For Fluff (replay only) beat 1 is skipped. A `:stage` later than the otter's current stage, or an unknown `who`, redirects to `/`.

### 3.8 Lend a look (`/lend`, `/suggestion/:id`) [later]

**Compose (`/lend`).** `PoolScene` showing the partner's otter with `preview={draft}`; the same slot row and piece grid as Dress, listing the pieces the **partner** can wear. A `SegmentedControl` "Start from: bare / what {they}'re wearing". A `TextField` "A line to go with it" (optional, 140 characters). Footer: "Leave it by {their} pool" (disabled until at least one piece is chosen). After sending: toast "Left by {partner otter}'s pool.", then back to `/partner`. There is no list of sent looks anywhere.

**Receive.** Each open suggestion (at most three shown, newest first) appears as a card at the top of my Dress tab: a 72 px thumbnail of my otter in the suggested outfit, "{Partner name} laid out a look for {my otter}", the note if any, and "Have a look". That opens `/suggestion/:id`: `PoolScene` previewing the outfit on my otter, the note, and "Wear it" / "Not today". An id that no longer exists redirects to `/` without comment.

---

## 4. Rules and mechanics

Shared constants: `SLOT_ORDER = ['head','face','neck','body','paws','back','tail','held']`. `Worn = Partial<Record<WearSlot, WearableId>>`. All time comes from `now()`; all "today" from `day.today()`; all randomness from `rng(seed)` in `@/core/gamekit`. Pure functions take time, seeds and data as arguments.

### 4.1 What I can wear (`own.ts`, pure) [v1]

```ts
export interface Piece {
  wearableId: WearableId; itemId: ItemId; slot: WearSlot; name: string;
  acquiredAt: ServerTime; duo: boolean; set?: string;
  shared: boolean;                 // true when the instance belongs to the Raft
  giftedBy?: MemberId; note?: string;
  hides: WearSlot[];
}
export function piecesFor(member: MemberId, inventory: OwnedItem[],
  catalog: Record<ItemId, ItemDef>, wearables: Record<WearableId, WearableDef>): Record<WearSlot, Piece[]>;
export function canWear(pieces: Record<WearSlot, Piece[]>, slot: WearSlot, id: WearableId): boolean;
export function itemIndex(catalog: Record<ItemId, ItemDef>): Record<WearableId, ItemDef>;   // reverse lookup
```

- Source: one call `useInventory({ kind: 'wearable', owner: 'any' })` (it already leaves out anything still wrapped or in the gift stash), filtered locally, so the same data serves my grid, the partner's "wearing now" list and the later two-otter features.
- An owned instance counts for `member` when `owner === member` or `owner === 'raft'`. A Raft-owned wearable can be worn by both otters at the same time; there is no exclusivity.
- Skip an instance when its `itemId` is not in the catalog, the item has no `wearable` block, the `wearableId` is not in `WEARABLES`, or the two disagree about the slot (dev warning for the last two).
- Several instances of one wearable collapse into one `Piece`: prefer an instance with `giftedBy`, then the earliest `acquiredAt`. `variant` is ignored in v1 (section 11.3).
- Each slot's list is sorted by `acquiredAt` descending, then `wearableId` ascending. Every slot key is present, possibly with an empty list.
- A piece is "New" when `now - acquiredAt < 48 h`.

### 4.2 Try-on draft (`draft.ts`, pure, plus a tiny module store) [v1]

```ts
export type DraftWorn = Partial<Record<WearSlot, WearableId | null>>;   // only slots that differ from saved; null = bare
export function tryOn(saved: Worn, draft: DraftWorn, slot: WearSlot, id: WearableId | null): DraftWorn;
export function effective(saved: Worn, draft: DraftWorn): Worn;
export function isDirty(draft: DraftWorn): boolean;
```

- `tryOn`: let `cur = effective(saved, draft)[slot]`. If `id !== null && id === cur`, the new value is `null` (tapping what is on takes it off); otherwise the new value is `id`. Then normalise: if the new value equals the saved value for that slot (both absent counts as equal), remove the key from the draft; otherwise set it.
- The draft is passed straight to `<Otter preview={draft}>`, which is exactly the kit's try-on contract.
- When my saved outfit changes underneath the draft (my other device, an accepted look), re-normalise the draft against the new saved outfit.
- A worn id that I do not own (given away after it was put on) stays on until I change that slot; this module never undresses an otter on its own. The grid shows it as an extra "Wearing" card so it can be taken off.

### 4.3 Wearing an outfit (`outfit.ts`, pure planner; executor in `actions.ts`) [v1]

```ts
export function planOutfit(target: Worn, current: Worn, mine: Record<WearSlot, Piece[]>,
  names: Record<WearableId, string>): {
    equips: [WearSlot, WearableId | null][];
    away: { slot: WearSlot; wearableId: WearableId; name?: string }[];
  };
```

For each slot in `SLOT_ORDER`:

1. `want = target[slot]`.
2. If `want` is set, differs from `current[slot]`, and `canWear` is false: record it in `away` (with its name if `names` knows it) and treat `want` as unset.
3. If `(want ?? null) !== (current[slot] ?? null)`, add `[slot, want ?? null]` to `equips`.

A target is always a whole outfit: a slot the target does not mention goes bare. An item already worn is never reported as away.

Executor `wearOutfit(target)`: recompute `mine` from the live inventory, run `planOutfit`, then `await equip(slot, id)` for each entry in order. Each call is a per-slot optimistic merge that resolves once applied locally, so it works offline and my two devices never overwrite each other's other slots. `equip` checks the slot and the id but not ownership; `planOutfit` is the only ownership check. If `equip` rejects with `unknown-item` or `bad-slot`, skip that slot and add it to `away`; on any other error stop, toast, and leave the remaining slots in the draft. On success clear the draft, play the save moment (section 8) and show:

- nothing away: one rotating line from section 6.3;
- one away: "{Line}. The {name} is elsewhere, so that spot is bare.";
- several: "{Line}. {n} pieces are elsewhere, so those spots are bare."

"Wear this" on the Dress tab is `wearOutfit(effective(saved, draft))`.

### 4.4 Saved looks (`looks.ts` for data, `outfit.ts` for pure parts) [v1]

- **Save.** Takes what the preview shows: `worn = effective(saved, draft)`. Ask for a name with `promptDialog`, pre-filled with `suggestLookName(seed)` where `seed = me.id + ':' + lookCount + ':' + day.today()`; the dialog has a `Checkbox` "Remember the coat too" (off by default) that stores the five coat and feature fields. `cleanLookName(raw)`: strip control characters, trim, collapse whitespace, cut to 24 code points; an empty result falls back to the suggestion. Names need not be unique.
- **No twins.** If `sameLook(new, existing)` is true for any saved look (identical `worn` maps and identical `coat` blocks, both absent counting as identical), nothing is written and the toast reads "Already in your looks as '{name}'."
- **Write.** `db.add('pet-wardrobe.looks', doc, { private: true })`. Optimistic, works offline.
- **Wear (one tap).** `wearOutfit(look.worn)`, and when the look has a `coat` block, `saveLook(coatPatch(look.coat, profile.look))` with only the differing fields. Then `db.merge` the look with `{ wornAt: now() }`. Missing pieces follow 4.3: the slot goes bare, the toast says so, and **the look document is not changed**, so the look is whole again if the piece returns.
- **Undo.** The toast "Wearing '{name}'. Undo" lasts 6 s. Undo runs `wearOutfit(previousWorn)` and restores the previous coat fields; it does not revert `wornAt`.
- **Rename**: `promptDialog`, same cleaning. **Update to what's on**: replaces `worn` (and `coat`, if the look had one) with the current preview. **Delete**: `db.del` at once, with a 6 s Undo that re-creates the same id and data with `{ private: true }`.
- **Order**: `wornAt ?? doc.createdAt`, newest first. No manual ordering in v1.
- **"Wearing" badge**: `sameLook(look, { worn: saved, coat: look.coat ? currentCoat : undefined })`.
- `suggestLookName(seed)`: `r = rng(seed)`; `FIRST[r.int(0, 15)] + ' ' + SECOND[r.int(0, 15)]` (section 6.2).
- Reward: the first look a member ever saves grants 3 Shells once (section 7).

### 4.5 Surprise me (`surprise.ts`, pure) [v1]

```ts
export function surpriseLook(mine: Record<WearSlot, Piece[]>, current: Worn, seed: string,
  partnerWorn?: Worn, index?: Record<WearableId, ItemDef>): Worn;
```

1. `r = rng(seed)`. For each slot in `SLOT_ORDER` with at least one piece: with probability `P[slot]` pick one piece uniformly (`r.pick`), otherwise leave the slot bare. `P = { head: 0.7, face: 0.35, neck: 0.7, body: 0.5, paws: 0.4, back: 0.4, tail: 0.4, held: 0.6 }`.
2. If any chosen piece `hides` a slot, clear that slot (do not spend a hat under a hood).
3. Minimum: if fewer than two slots are filled and more slots have pieces available, fill empty slots in `SLOT_ORDER` (skipping hidden ones) until two are filled or none remain.
4. A wink to the partner: when `partnerWorn` is given and `r.chance(0.25)`, for the first slot in `SLOT_ORDER` where the partner wears a duo item I can wear (the same wearable, or a duo piece of the same `set`), put that piece in its slot.
5. If the result equals `current` and I own at least two pieces in total, repeat from step 1 with `r.fork('again' + n)` for `n = 1..8` and return the first result that differs.

The caller's seed is `me.id + ':' + day.today() + ':' + tapCount`, where `tapCount` is an in-memory counter, so each tap gives a new look and a test can pin any of them. The result becomes the Dress draft (`draft = diff of result against saved`) and the app switches to the Dress tab with the toast "How about this?". Nothing is worn until "Wear this".

### 4.6 Matching sparkle (`duo.ts`, pure) [v1]

```ts
export function duoMatches(a: Worn, b: Worn, index: Record<WearableId, ItemDef>):
  { slotA: WearSlot; slotB: WearSlot; itemA: ItemId; itemB: ItemId }[];
```

- Two worn items match when both catalog rows have `duo: true` and they are the same item or share a non-empty `set`. Slots need not be equal.
- Walk `a`'s slots in `SLOT_ORDER`; for each duo item take the first unused matching slot of `b` in `SLOT_ORDER`. Each slot of `b` is used once. `duoMatches(b, a)` returns the mirrored pairs.
- Computed from the two **saved** outfits (never from a draft), so both phones show the same thing.
- When there is at least one match, on my scene, the partner's scene and both `/partner` pages: five small four-point glints drift around the otter (positions from `rng(me.id + partner.id sorted)`), and the chip reads "Matching with {other otter}: {item name}" (first match; "+{n}" when more). The chip is text, so the state never depends on the animation.
- In the Dress grid, a duo piece that would match what the partner is wearing shows the two-ring glyph and the accessible suffix "matches what {partner otter} is wearing".
- No reward, no feed post, no notification. It is simply nice.

### 4.7 Coat and features [v1]

- The editor is the kit's `OtterCreator`; validation is the kit's `validateDraft`. This module adds only the draft store and the diff-and-save in 3.3.
- Free and unlimited. The kit refreshes the identity mirror itself.
- The bib cannot be changed; `bibSeed` is never sent.

### 4.8 Stage ceremony and the partner's invitation (`about.ts` pure parts) [v1]

Growth is written elsewhere (`pet-cove-kit` calls the otter kit's `setGrowth`); the otter kit posts the feed line "{otter} grew into a {Stage}". This module only notices and celebrates.

```ts
export interface SeenMarks { mine?: number; theirs?: number }          // stage indexes, 0..5
export function pendingCeremony(stageIdx: number, stageAtMs: number | undefined, seen: number | undefined,
  nowMs: number): { show: OtterStage | null; mark: number | null };
```

- `seen === undefined` (first time this person opens the pool): if `stageIdx > 0` and `stageAtMs` is within the last 7 days, `show` that stage; otherwise `show: null`. Either way `mark: stageIdx`.
- `seen < stageIdx`: `show` the current stage only (skipped stages are not queued; they stay replayable from the timeline). `mark` is set when the ceremony closes or is skipped.
- `seen >= stageIdx`: `{ show: null, mark: null }`.
- Marks live in my private document `pet-wardrobe.me/{me.id}` (5.3), not in `useMySetting`: a setting hook returns its fallback while it is still loading, which here would look like "never opened" and replay a ceremony. `await db.load('pet-wardrobe.me')` before the first `pendingCeremony`; until it resolves nothing is shown and nothing is written.
- The two marks are written with `db.merge('pet-wardrobe.me', me.id, { mine })` or `{ theirs }`, one field at a time, so one never overwrites the other. Pass `{ private: true }` on every write (it counts only when the write creates the document).
- A mark never goes down: skip the write when the stored value is already the same or higher.

**My otter.** When any route of this feature mounts, `pendingCeremony` runs for my otter with `seen.mine`. If it returns a stage and the pref `autoCeremony` is on, `nav.go('/ceremony/' + stage)` once per mount. With the pref off, the Stage card on About shows a small "Watch the moment" button instead.

**The partner's otter.** `pendingCeremony` runs with `seen.theirs`. A result never opens anything by itself: it shows the ribbon on the partner button and the ceremony card on `/partner`. "Watch the moment" opens `/ceremony/:stage?who=<partner id>`; the card's close button, or finishing the ceremony, sets the mark.

**The explicit invite.** On beat 4 of my own ceremony, "Invite {partner name} to see" calls

```ts
notify.partner({ feature: 'pet-wardrobe', kind: 'info',
  title: `${otter.name} grew into a ${stageName}`,
  body: 'There is a small ceremony at the Looking Pool, whenever you like.',
  link: link('pet-wardrobe', `/ceremony/${stage}?who=${me.id}`),
  key: `pet-wardrobe:stage:${me.id}:${stage}` });
```

once (the key makes it idempotent), then the button becomes the text "Invited." The partner's phone clears it with `notify.clear(key)` when they watch or dismiss. Nothing tells me whether they have.

**Previous stage for beat 1**: `STAGES[stageIndex(stage) - 1].id`.

**Replay**: any reached stage, any time, either otter, from the timeline. Replays never send invites and never change marks.

### 4.9 About derivations (`about.ts`, pure) [v1]

- `timelineRows(profile)`: for each stage from `fluff` up to `profile.stage`, `{ stage, at: stage === 'fluff' ? profile.bornAt : profile.stageAt?.[stage] }`, in stage order.
- `pronounLine(p)`: `nameOnly` → "just {name}"; otherwise `subject + ' / ' + object` ("they / them").
- `traitBand(value)`: 0–39 → 0, 40–59 → 1, 60–79 → 2, 80–100 → 3 (the same cut points as the kit's bar words). Non-finite values → band 1.
- `traitLine(trait, value, otter)`: `pronounFill(TRAIT_LINES[trait][traitBand(value)], otter)`.
- Trait rows appear in the kit's `TRAITS` order. If the otter kit later exports its own sentence function, use it and delete `TRAIT_LINES`.

### 4.10 Keepstone choice [v1]

- Offered from Pocketer on. A `KeepstoneId` is the goods-kit `ItemId` (`stone-…`) of an item with `kind: 'keepstone'`.
- Choosable stones: the five catalog keepstones whose `sources` include `'starter'` (`findItems({ kind: 'keepstone', source: 'starter' })`; the marker means "free to choose here", nothing is granted), plus any other keepstone the member or the Raft owns, from a second call `useInventory({ kind: 'keepstone', owner: 'any' })` (stones that came home from a voyage or the wrack line). Keepstones are never sold here.
- The picker is a `Sheet` titled "Pick a rock. Any rock. Well, one of these." with a two-column grid of `ItemCard`s. Tapping one calls `saveLook({ keepstone: id })`, closes the sheet and toasts `pronounFill("{Name} tucked the {stone} under {their} arm.", otter)` (with `{stone}` replaced first). The kit then draws the stone in the pouch.
- The sheet's last row is "Put it away for now", which calls `saveLook({ keepstone: undefined })`; the empty card returns.
- **Changing is free and loses nothing**: "Swap stone" opens the same sheet with the current stone marked. Wear marks (4.11) belong to the otter, not to the rock, so they move to the new stone.

### 4.11 Keepstone wear marks (`marks.ts`, pure) [later]

Marks are **derived, never stored**, so they are retroactive and cannot be lost.

- `nicks = max(0, bondLevel - 1)` with `bondLevel = useWallet().level`: one for every Bond level the couple has reached. Both otters' stones therefore carry the same number of nicks.
- `polishes` = the number of Long Voyages that otter has come home from (source: section 11.3). Until that count is available, polishes are 0 and the polish sentence is left out.

```ts
export function wearMarks(seed: string, nicks: number, polishes: number): {
  tallies: { x: number; y: number; rot: number; strokes: 1 | 2 | 3 | 4 | 5 }[];   // unit square, 0..1
  glints: { x: number; y: number; r: number }[];
  extraNicks: number; extraPolishes: number;
};
```

- `seed` is the **member id**, so a swapped stone shows the same pattern.
- Nicks are drawn as tally groups (four strokes and a cross-stroke) so they can be counted: up to 8 groups (40 nicks) placed around the rim at angles `i * 45° + jitter(±8°)`, radius 0.36..0.42 from the centre. Beyond 40, `extraNicks` holds the rest.
- Polishes are soft glint ellipses on the face: up to 12, at seeded points within radius 0.28, `r` 0.03..0.06, rejected and re-drawn (up to 10 tries) if closer than 0.08 to an earlier glint. Beyond 12, `extraPolishes`.
- Drawn as an SVG overlay sized to the `ItemArt` on About and on the partner page; strokes use `ink-3`, glints use `surface` at 70% opacity.
- Text under the stone, always present so nothing depends on the drawing: "{n} nicks: one for every Bond level the two of you have reached." and, when above zero, "{m} polishes: one for every Long Voyage {name} came home from."

### 4.12 Foraging specialty [later]

- Offered from Forager on: three cards (Deep Diver, Clam Digger, Shallows Picker; content 6.6). Tapping one calls `saveOtter({ specialty })`. The chosen card shows a check and the line "Change it whenever. Nothing is lost."
- No cooldown, no cost, no confirmation.
- When both otters have a specialty: a pair line from the six unordered combinations (6.6).
- What a specialty does on a voyage belongs to `pet-voyages`; this module only records and displays the choice.

### 4.13 Lend a look (`lend.ts`, pure parts) [later]

```ts
export const LAPSE_MS = 7 * 86_400_000;
export const KEEP_ACCEPTED_MS = 7 * 86_400_000;
export type SuggestionStatus = 'open' | 'accepted' | 'lapsed' | 'spent';
export function suggestionStatus(s: SuggestionDoc, nowMs: number): SuggestionStatus;
export function sweep(docs: { id: string; data: SuggestionDoc | null }[], nowMs: number): string[];   // ids to delete
export function canSend(sentToday: number): boolean;                                                    // sentToday < 3
```

- `suggestionStatus`: for `state: 'sent'`, `nowMs - s.at >= LAPSE_MS` → `'lapsed'`, else `'open'`. For `state: 'accepted'`, `nowMs - (s.acceptedAt ?? s.at) >= KEEP_ACCEPTED_MS` → `'spent'`, else `'accepted'`. A negative age (clock skew) counts as age 0.
- `sweep` returns every lapsed, spent or malformed document (no `from`, no `to`, `worn` not an object, or `data` null). **Either phone** runs it whenever the pool frame mounts and deletes those ids with plain `db.del`, calling `notify.clear('pet-wardrobe:lend:' + id)` for each. Lapsing is silent on both phones: no toast, no badge, no feed line.
- **Compose.** The grid lists `piecesFor(partner.id, …)`. The outfit holds only pieces the partner can wear at that moment. At least one piece. Note: optional, cleaned like a look name but up to 140 code points.
- **Send.** `db.add('pet-wardrobe.suggestions', { v: 1, from, to, worn, note, at: now(), state: 'sent' })` (optimistic, works offline), then `notify.partner({ feature: 'pet-wardrobe', kind: 'gift', title: '{my name} laid out a look for {their otter}', link: link('pet-wardrobe', '/suggestion/' + id), key: 'pet-wardrobe:lend:' + id })`.
- **Limits.** Three sends per sender per local day (`canSend`; the fourth attempt toasts "That's plenty of fashion for one day. More tomorrow."). At most three open suggestions per direction: sending while three are open first deletes the oldest open one from me. The sender is shown no count.
- **Receive.** Open suggestions addressed to me, newest first, at most three.
- **Wear it.** `wearOutfit(s.worn)` (so pieces that have since gone follow the "elsewhere" rule), `db.merge` the doc with `{ state: 'accepted', acceptedAt: now() }` (plain merge: only the recipient writes it, and repeating it is harmless), `notify.clear`, 3 Shells (section 7), and a toast with the action "Keep it in Looks", which saves it as a look named "From {partner name}".
- **Not today.** `db.del` and `notify.clear`. Nothing else.
- **What the sender sees afterwards.** Nothing unless it was accepted. For an accepted suggestion of mine that I have not acknowledged (ids kept in `useMySetting('pet-wardrobe.thanks', [])`), the next time I open the pool one toast reads "{Their otter} is wearing the look you laid out." and the id is recorded.

### 4.14 Dress alike (`alike.ts`, pure) [later]

```ts
export function planDressAlike(myWorn: Worn, theirWorn: Worn, mine: Record<WearSlot, Piece[]>,
  theirs: Record<WearSlot, Piece[]>, index: Record<WearableId, ItemDef>, seed: string):
  { target: Worn; matched: WearSlot[]; mode: 'follow' | 'twin-of-the-day' | 'none' };
```

It only ever proposes changes to **my** otter, as a Dress draft that I confirm with "Wear this".

1. **Follow.** For each slot in `SLOT_ORDER` where the partner wears `X`: if I can wear `X`, `target[slot] = X`; else if `X` is a duo item and I can wear a duo piece of the same `set` in any slot, put that piece in its own slot. Every other slot keeps what I wear now. If at least one slot matched: `mode: 'follow'`.
2. **Twin of the day.** If nothing matched: for each slot, `common = ids wearable by both, sorted ascending`. Take the first three slots, in the order neck, head, held, body, paws, tail, back, face, whose `common` is not empty, and for each choose `common[rng(seed + ':' + slot).int(0, common.length - 1)]`. The seed is `space.id + ':' + day.today()`, so whichever partner taps first, and whenever the other taps, both phones arrive at the same outfit. `mode: 'twin-of-the-day'`.
3. Nothing in common at all: `mode: 'none'`, toast "Nothing in common in the wardrobe yet. Things made in twos turn up on the Pearl shelf."

After I wear the result, if the two saved outfits now agree in at least two slots (the same wearable in the same slot, or a duo match), post one feed line for the day (section 7).

### 4.15 Bib match easter egg [later]

- Available only when paired and the kit's `bibMatch` is real: `bibMatch(a, b) !== bibPath(a)` (the v1 kit returns `bibPath(a)` as a documented stand-in).
- Trigger: press and hold the bib on About for 800 ms. A button that is visible on keyboard focus and exposed to screen readers, "Hold the two bibs together", does the same.
- Play: my bib and the partner's slide together over 600 ms, the hidden shape from `bibMatch` (ids sorted, so both phones agree) draws its outline in 900 ms, and a caption appears: "Put together, your two bibs make {shape name}. Nobody else's do." The shape name is `BIB_SHAPES[rng(idA + ':' + idB).int(0, 15)]` with the two member ids sorted ascending (content 6.7), so both phones name it alike.
- First discovery per Raft: 10 Shells and one feed line (section 7). After that it can be replayed for ever.

---

## 5. Data model

### 5.1 `pet-wardrobe.looks/{newId()}`: **private** to the author [v1]

```ts
interface LookDoc {
  v: 1;
  name: string;                                   // 1..24 code points
  worn: Partial<Record<WearSlot, WearableId>>;    // absent slot = bare
  coat?: { coat: CoatId; muzzle: 'cream' | 'pale' | 'silver'; eyes: 'round' | 'sleepy' | 'bright';
           whiskers: 'short' | 'long' | 'curly'; cheeks: 'none' | 'blush' | 'freckles' };
  wornAt?: ServerTime;                            // last time I switched to it
}
```

- Created with `db.add(coll, data, { private: true })`; the partner's phone receives nothing. Owner and creation time come from `Doc.createdBy` and `Doc.createdAt`.
- All writes are plain and optimistic: `add`, `merge` (rename, update, `wornAt`), `del`. About 200 bytes each; unlimited.
- Unknown wearable ids inside `worn` are kept as stored (a newer catalog may know them).

### 5.2 `pet-wardrobe.suggestions/{newId()}`: shared [later]

```ts
interface SuggestionDoc {
  v: 1;
  from: MemberId; to: MemberId;
  worn: Partial<Record<WearSlot, WearableId>>;
  note?: string;                                  // up to 140 code points
  at: ServerTime;
  state: 'sent' | 'accepted';
  acceptedAt?: ServerTime;
}
```

- Sender: `db.add`. Recipient: `db.merge` to accept, `db.del` to decline. Either phone: `db.del` for lapsed or spent docs. No compare-and-set: every one of these is idempotent or single-writer.
- Not private: the recipient has to read it. The sender's UI never lists these documents.

### 5.3 `pet-wardrobe.me/{memberId}`: **private** to that member [v1]

```ts
interface MeDoc { mine?: number; theirs?: number }   // ceremony marks, stage indexes 0..5 (SeenMarks in 4.8)
```

- Created by the first `db.merge(…, { private: true })`. Read only after `db.load('pet-wardrobe.me')` has resolved.

### 5.4 Settings (through `@/core/services`)

| Key | Hook | Shape | Tier |
|---|---|---|---|
| `pet-wardrobe.prefs` | `useMySetting` | `{ autoCeremony: boolean /* true */; pose: 'sit' \| 'float' \| 'paws-up' \| 'cheer' /* 'sit' */ }` | v1 |
| `pet-wardrobe.thanks` | `useMySetting` | `string[]` (acknowledged accepted suggestion ids, last 20) | later |

### 5.5 Everything else

- **Written through kits, never directly:** `pet-otter-kit.otters/{me}` via `saveOtter`, `saveLook`, `equip`. This module writes no other module's collection.
- **Read through kits:** both otter profiles, the wearable inventory (`useInventory`), the catalog, `WEARABLES`, later `useWishes`.
- **Compare-and-set writes:** none. **Sealed documents:** none. **Realtime channel traffic:** none. **Presence:** only `useCovePresence()`.
- **Memory only:** the Dress draft, the Coat draft, the surprise tap counter, the per-day send counter cache.

---

## 6. Content needed

All text is original, warm, a little dry, second person, gender-neutral, and free of the banned words in the overview (section 7 there). Lines about an otter are `pronounFill` templates. Everything lives in `content.ts`.

### 6.1 Trait sentences (20: five traits × four bands) [v1]

Structure: `TRAIT_LINES: Record<TraitId, [string, string, string, string]>`, one sentence each, at most 110 characters, bands as in 4.9. **Both ends are compliments.** When the name is the subject the verb is written singular; verb tokens are used only after a pronoun token. The low band describes what the otter does *instead*, never what it lacks; no sentence uses "not very", "lacks", "only" or a comparison with the other otter.

| Trait | Band | Example |
|---|---|---|
| pluck | 0–39 | {Name} lets the first wave go by and catches the second. Good waves, second waves. |
| pluck | 80–100 | {Name} is in the water before the question is finished. |
| wonder | 0–39 | {Name} takes things as they come. A shell is a shell, and a fine one. |
| wonder | 80–100 | {Name} has questions about the questions. Then {they} {ask\|asks} them. |
| tenderness | 0–39 | {Name} shows care sideways: a good pebble, left where you will find it. |
| tenderness | 80–100 | {Name} notices cold paws from across the cove. |
| mischief | 0–39 | {Name} plays it straight. You always know where the splash is coming from. |
| mischief | 80–100 | {Name} has a plan. It is a wet plan. |
| stillness | 0–39 | {Name} is happiest mid-something. Floating is for between things. |
| stillness | 80–100 | {Name} can float through a whole afternoon and call it well spent. It was. |

### 6.2 Look-name words (two lists of 16) [v1]

`FIRST` and `SECOND`, combined as "{first} {second}". Tone: a wardrobe with a sense of humour about itself. No real brands, places or holidays.

Examples of `FIRST`: Fog, Low-Tide, Market-Day, Drizzle, Second-Breakfast, Storm-Proof, Borrowed, Moonlit, Slack-Water, Going-Out.
Examples of `SECOND`: Formal, Casual, Classic, Getup, Finery, Usual, Ensemble, Uniform, Number, Mood.
Sample results: "Fog Formal", "Second-Breakfast Finery", "Storm-Proof Classic", "Borrowed Mood", "Low-Tide Casual".

### 6.3 Save lines (12 rotating) [v1]

One short line after "Wear this", after a coat change and after wearing a look; pick with `rng(now())`; never the same one twice running. Examples: "Looking sharp." · "Very you." · "The pool approves." · "That works. That really works." · "Fresh off the tideline." · "Ten out of ten whiskers." · "Even the gulls looked twice." · "Noted, admired, reflected."

### 6.4 Slot labels and empty-slot lines (8 + 8) [v1]

Labels: Head, Face, Neck, Body, Paws, Back, Tail, Held. One empty line per slot, at most 70 characters, never implying something is owed. Examples: face, "Nothing on your face but your face." · neck, "A bare neck. Bold choice in this wind." · held, "Empty paws, ready for anything." · tail, "For now the tail is just a tail. A good one." · back, "Nothing on your back. Travelling light." · head, "The top of your head, exactly as it comes."

### 6.5 Stage ceremony lines (6 stages × 5 fields, plus 6 partner closers) [v1]

Structure: `CEREMONY: Record<OtterStage, { before: string; turn: string; newTitle: string; newBody: string; close: string; closePartner: string }>`. Each at most 110 characters; `newTitle` at most 36. Third person about the otter, so one set serves both viewers; only the closer differs. Small and specific beats grand; no "congratulations", no "level up", no "finally". Fluff's set is used only for replay.

| Stage | Field | Example |
|---|---|---|
| fluff | turn | {Name} arrived. Mostly fluff, entirely here. |
| fluff | close | Day one. The Cove kept the date. |
| paddler | before | The baby coat has been getting ideas. |
| paddler | turn | {Name} put {their} face in the water. On purpose. |
| paddler | newBody | Shorter fluff, longer swims. The baby coat can stay, if you like it. |
| pocketer | before | There has been a lot of patting under one arm lately. |
| pocketer | turn | {Name} found the pocket. It was there the whole time. |
| pocketer | newTitle | A pocket, and room for one good rock |
| pocketer | close | Pocketer. Check your belongings. |
| forager | turn | {Name} went straight to the good clams. No map. No asking. |
| raftmate | before | Somebody has been practising knots on the kelp. |
| raftmate | turn | {Name} tied one that held. Then held a paw, to be sure. |
| keystone | before | The kelp has been standing a little taller around here. |
| keystone | turn | That is {name}'s doing. A little silver at the muzzle, and the whole Float steadier for it. |
| keystone | close | Keystone. As grown as an otter gets, and still up for a splash. |
| any | closePartner | That is {partner name}'s otter. You were here for it. |

### 6.6 Specialty cards and pair lines (3 + 6) [later]

Cards (title, one line): Deep Diver, "Goes down where the light gives up. Comes back with something and a look." · Clam Digger, "Finds things by feel. Paws first, questions later." · Shallows Picker, "Works the bright water. Quick, thorough, back in time for a float."

Pair lines, keyed by the two ids sorted and joined with `+`. Examples: `clam-digger+deep-diver`, "One goes down, one digs in. Between you the seabed keeps no secrets." · `deep-diver+shallows-picker`, "Top of the water and bottom of it, covered. The middle can mind itself." · `shallows-picker+shallows-picker`, "The bright water is yours. Every pool, twice."

### 6.7 Bib shape names (16) [later]

Noun phrases, lower case, gently absurd, at most 28 characters. Examples: "a lopsided heart" · "a sleeping whelk" · "a cloud with plans" · "a very small island" · "a mitten" · "a wave that changed its mind" · "a pebble mid-skip".

### 6.8 Lend-a-look placeholders (6) [later]

Rotating placeholder text for the note field. Examples: "Trust me on the hat." · "For the market, perhaps?" · "Saw this and thought of your whiskers."

### 6.9 Fixed UI copy

The strings quoted in section 3 and 4 are final. Remaining ones: tab names (Dress, Coat, Looks, About); look count lines ("1 piece", "{n} pieces", "Just fur", "and the coat"); look menu (Rename, Update to what's on, Delete); undo toasts ("Wearing '{name}'. Undo", "'{name}' removed. Undo"); pref labels ("Show growing-up moments when I open the pool"); wear-mark and specialty helper lines as quoted in 4.11 and 4.12.

Item names, blurbs, keepstone names, coat blurbs, stage blurbs, trait names, bar words and the 25 duo titles with their blurbs all come from the kits and are not duplicated here.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Dressing up is deliberately outside the care loop: this module never calls `logCare` and grants no Warmth, no Pearls and no Bond XP. Shell amounts are small one-time thank-yous, all with idempotency keys and subject to platform caps.

**Rewards** (`rewards.grant({ feature: 'pet-wardrobe', … })`)

| Moment | Amount | Reason | Key | Tier |
|---|---|---|---|---|
| A member's first saved look | 3 Shells | `pet.wardrobe.first-look` | `pet-wardrobe:first-look:{memberId}` | v1 |
| Wearing a look the partner laid out | 3 Shells | `pet.wardrobe.lend-accepted` | `pet-wardrobe:lend:{suggestionId}` | later |
| First bib match | 10 Shells | `pet.wardrobe.bib-match` | `pet-wardrobe:bibmatch` | later |

Grants are fire-and-forget: a failure or an offline phone never blocks the screen.

**Notifications** (`notify.partner`). Both are partner-originated and deliberate; the system never notifies anyone about what a partner has *not* done.

| Moment | Kind | Title | Link | Key | Cleared | Tier |
|---|---|---|---|---|---|---|
| I tap "Invite … to see" after my ceremony | `info` | "{Otter} grew into a {Stage}" | `/ceremony/{stage}?who={me}` | `pet-wardrobe:stage:{me}:{stage}` | when the partner watches or dismisses | v1 |
| I lend a look | `gift` | "{Name} laid out a look for {their otter}" | `/suggestion/{id}` | `pet-wardrobe:lend:{id}` | on wear, decline or lapse | later |

**Activity feed** (`activity.post({ feature: 'pet-wardrobe', … })`)

| Moment | Text (predicate) | together | Key | Tier |
|---|---|---|---|---|
| Two otters dressed alike in two or more slots after "Dress alike" | "dressed {otter A} and {otter B} alike" | true | `pet-wardrobe:alike:{LocalDay}` | later |
| First bib match | "found out what their two bibs make together" | true | `pet-wardrobe:bibmatch` | later |
| A lent look is worn | "is wearing a look {sender name} laid out" | true | `pet-wardrobe:lend:{id}` | later |

Never posted: outfit changes, coat changes, saved looks, keepstone or specialty choices, trait movement. The stage line itself is posted by `pet-otter-kit`.

**Stats.** None recorded. There is nothing here to win, and the Cove keeps no head-to-head records.

---

## 8. Juice and delight

- **Try-on**: the piece drops in from above with a small overshoot (the kit's 220 ms equip motion), one ripple ring spreads across the pool, `sfx.play('place', { volume: 0.5 })`, `haptics.light()`. Taking a piece off: `sfx.play('pop')`.
- **Reflection**: redraws with the otter; the ripple makes it shiver for 400 ms after every change.
- **Wear this**: face `proud` for 1.2 s, `sfx.play('success')`, `haptics.success()`, the footer slides away.
- **Coat change in the creator**: the kit's quick `groom` rub.
- **Surprise me**: the otter does a `cheer` hop while pieces land one after another, 90 ms apart, in `SLOT_ORDER`; `sfx.play('whoosh')`.
- **Wearing a look**: the thumbnail card pulses once and the scene cross-fades.
- **Matching sparkle**: five glints with staggered 2.4 s twinkles; the chip slides in the first time a match appears in a session, with `sfx.play('match', { volume: 0.4 })`.
- **Ceremony**: the previous-stage otter leans toward the water; one wide ripple; the cross-fade to the new stage; `celebrate('stars')`; the otter's own `twitter` call (a Fluff squeaks higher, thanks to the kit's voices); the `StageBadge` draws its outline in; `haptics.success()` on beat 2. Calls are skipped when `quietCalls` is on.
- **Timeline**: emblems draw in one after another, 80 ms apart, the first time About is opened in a session.
- **Partner page**: tapping their otter plays a `chirp` in their voice; their outfit changes cross-fade live if they are dressing while I watch.
- **Keepstone pick**: the stone tumbles into the pouch with `sfx.play('place')` and a `proud` face. [later] a new nick appears with a single `tick`.
- **Bib match** [later]: the two bibs slide together with `sfx.play('slide')`, the outline draws, then `celebrate('hearts')`.

All sound and haptics go through `@/core/fx` and the device preferences.

---

## 9. Accessibility and settings

- **Scene description.** The live otter is the kit's `role="img"` with `label = describeOtter(…) + '. Wearing: ' + names` ("Wearing: nothing" when bare). The reflection and ripples are `aria-hidden`.
- **Try-on announcements.** A polite live region says "Trying the {name}. Not saved yet.", "{Slot} is bare. Not saved yet." and, after saving, the save line.
- **Controls.** The slot row is a labelled tab list; each piece is a real `<button aria-pressed>` named "{name}, {slot}" plus its state ("wearing", "trying") and, where it applies, "new", "a gift from {partner name}", "matches what {partner otter} is wearing". Press-and-hold always has a tap alternative (the info corner; the bib button).
- **Nothing by colour alone.** Wearing and trying use words and a check or outline; slot dots are filled versus ring; the ribbon badge and the two-ring glyph are shapes; the matching state is a text chip.
- **Reduced motion** (`useReducedMotion()`): no ripples, no drop-in, no glint twinkle (glints are drawn still), no staggered landing; the ceremony becomes four still cards advanced only by tap, with no auto-advance and no particle burst.
- **Screen readers and the ceremony.** No auto-advance; each beat's text is the accessible name of the scene; "Skip" is first in focus order.
- **Text scale to 200%.** The piece grid drops to two columns above 130%; look cards go to one column above 160%; the footer buttons wrap; nothing is baked into SVG as text.
- **Targets** at least 44 px, including corner controls, card menus and the info corner. No horizontal page scroll at 360 px; only the slot row scrolls sideways and it has visible edge fades plus arrow-key support.
- **Themes.** Semantic tokens throughout; the pool is drawn with `primary-soft`, `surface-2`, `line` and `cove`. The only raw colours are the kit's coat values passed through for the bib chip.
- **Settings** (a `Sheet` from a gear `IconButton` on About): "Show growing-up moments when I open the pool" (`autoCeremony`, on by default). The pose choice is remembered silently. Sound, haptics and motion follow the device preferences; quiet calls follow the Cove setting.

---

## 10. Acceptance checklist

v1:

1. `node scripts/check.mjs pet-wardrobe` is clean and every unit test in 11.2 passes.
2. `/f/pet-wardrobe` paints the otter and its reflection from cache with no spinner; with the network off after one earlier load, all four tabs still work and every change is kept and synced later.
3. The slot row lists eight slots; the grid for each shows exactly the wearables I can wear (mine and Raft-owned), each once, newest first, with **Nothing** first.
4. Tapping a piece changes the preview and the reflection and writes nothing (the profile document's `rev` is unchanged); tapping it again takes it off; "Put it back" restores the saved outfit.
5. "Wear this" writes one `equip` per changed slot and nothing else; a slot hidden by another item is restored when the hiding item comes off; no wearable ever covers the face.
6. An unworn draft survives switching tabs and leaving and re-entering the feature in the same session, and is gone after a reload.
7. The Coat tab changes name, pronouns, coat, muzzle, eyes, whiskers, cheeks and the baby-coat switch at no cost; an empty name is refused with the kit's message; the bib is unchanged by anything.
8. Saving a look stores a private document; the same outfit cannot be saved twice; rename, update and delete work, and delete can be undone for 6 s.
9. Tapping a look wears it in one tap and can be undone. With one of its pieces no longer owned, the other pieces go on, that slot is bare, the toast names the piece, and the look document is unchanged.
10. "Surprise me" proposes only pieces I can wear, differs from the current outfit whenever I own two or more pieces, lands as a draft, and gives the same result for the same seed.
11. About shows name, pronouns, "Afloat since", the stage with tide days to the next (or the Keystone line), a dated timeline of reached stages only, the baby-coat switch from Paddler on, `TraitBars` with one sentence per trait, the duo title when paired, the keepstone picker from Pocketer on, and the bib.
12. Trait sentences exist for all five traits in all four bands, and a content test proves none contains a banned word or a negative construction ("not very", "lacks", "only").
13. After my otter's stage rises, the next visit to the pool plays the ceremony once; it can be skipped; it never auto-plays again for that stage, also not on my second phone or on a cold start with a slow connection; any reached stage can be replayed from the timeline. With `autoCeremony` off it does not open by itself.
14. **Two phones, outfit:** A tries on a hat: B, on `/partner`, sees no change. A taps "Wear this": within 2 s and with no reload B sees the hat and it appears in "Wearing now". A saves the outfit as a look: `db.list('pet-wardrobe.looks')` on B is empty.
15. **Two phones, sparkle:** A and B each wear the same duo item: both phones show the glints and the "Matching with …" chip on both otters' pages. B takes the item off: the chip disappears on both phones.
16. **Two phones, ceremony:** A's stage rises (set through the kit in the test). A watches and taps "Invite … to see": B gets exactly one inbox item, and tapping it opens A's ceremony. Without the invite, B still sees the ribbon and the card on A's page. Watching or dismissing clears both. A's phone shows nothing about what B did.
17. The partner's page offers no control that changes the partner's otter, and shows no tide-day count, no "days to next", no saved looks and no timestamps of changes.
18. Not paired: all four tabs work; no partner button, duo title, sparkle or gate text appears on them; `/partner` shows `PartnerGate`.
19. With reduced motion on, nothing moves except the kit's slow blink, and the ceremony is four tap-through cards. At 360 px wide there is no horizontal page scroll in either theme.
20. The module makes no network request other than `/api`, writes only to `pet-wardrobe.*` and (through the kit) its own otter profile, and grants at most the 3-Shell first-look reward.

Later (checked when built):

21. A stone swap keeps the same nick and polish pattern; nick count equals Bond level minus one on both otters' stones.
22. A specialty can be chosen at Forager, changed freely, and a pair line appears when both have one.
23. **Two phones, lend:** A lays out a look from B's own pieces and sends it; B sees a card and an inbox item; "Wear it" dresses B's otter, gives A one thank-you toast and clears the item; "Not today" removes it with no trace on A's phone. A suggestion left alone disappears from both phones after 7 days with no message, and the fourth send in a day is declined kindly.
24. "Dress alike" follows what the partner wears where I own the same piece; when nothing can be followed, both phones propose the identical twin-of-the-day outfit.
25. The bib match plays only when paired and the kit's `bibMatch` is real, shows the same shape and name on both phones, and pays its reward once.

---

## 11. Build notes

### 11.1 Size and files

M, at the top of the band: about 1,480 lines for v1, excluding tests and the content strings. The later items add roughly 700 lines and take the module into L; build them as a second pass.

Suggested files (`src/features/pet-wardrobe/`):

| File | Contents | Approx. lines |
|---|---|---|
| `feature.ts` | Manifest | 15 |
| `App.tsx` | Routes, pool frame, tabs, ceremony check on mount, suggestion sweep (later) | 120 |
| `PoolScene.tsx`, `pool.css` | Otter, reflection, ripples, corner controls, glints, matching chip | 130 |
| `DressTab.tsx` | Slot row, piece grid, info sheet, footer, empty states | 210 |
| `CoatTab.tsx` | Hosts `OtterCreator`, diff and save | 80 |
| `LooksTab.tsx` | Grid, lazy thumbnails, menu, undo | 170 |
| `OtterPage.tsx` | The About sections, with a `readOnly` mode reused by the partner page | 230 |
| `PartnerPage.tsx` | Frame, ceremony card, "Wearing now" | 80 |
| `Ceremony.tsx` | Four beats, controls, invite | 120 |
| `store.ts` | Module-level drafts and counters with `useSyncExternalStore` | 45 |
| `actions.ts` | `wearOutfit`, look writes, rewards, notify | 110 |
| `own.ts`, `draft.ts`, `outfit.ts`, `surprise.ts`, `duo.ts`, `about.ts` | Pure logic (section 4) | 330 |
| `bridge.ts`, `links.ts` | Kit and registry seams | 60 |
| `content.ts` | Section 6 | 160 |
| `e2e.play.mjs`, `README.md` | Two-phone script; what is built, cuts, later list | n/a |
| later: `lend.ts`, `LendScreens.tsx`, `alike.ts`, `marks.ts`, `WearMarks.tsx`, `Specialty.tsx`, `BibMatch.tsx` | Sections 4.11 to 4.15 | about 700 |

### 11.2 Pure logic that needs unit tests

- `piecesFor`: mine plus Raft-owned, partner's excluded; unknown item, missing wearable block, unknown wearable and slot disagreement all skipped; duplicates collapsed with the gift instance preferred; sort order; every slot key present.
- `tryOn`, `effective`, `isDirty`: toggle on and off, bare, normalising back to clean, re-normalising after the saved outfit changes.
- `planOutfit` and look restore **with missing items**: all present; one piece gone (slot bare, reported with its name, other slots still planned); an unknown wearable id (reported without a name); a piece filed under the wrong slot; an empty look clears everything; an identical outfit plans no writes; a worn-but-not-owned piece that the target keeps is not reported.
- `sameLook`, `coatPatch`, `cleanLookName` (control characters, whitespace, 24-code-point cut, emoji counted as one), `suggestLookName` determinism.
- `surpriseLook`: determinism per seed; only owned pieces; the hides rule; the two-piece minimum; differs from current when two or more pieces exist; the partner wink only ever uses a piece I can wear; no owned pieces returns an empty outfit.
- `duoMatches`: same item, same set, different slots, non-duo ignored, each slot used once, mirror symmetry.
- `pendingCeremony`: first open with a recent stage, first open with an old stage, a rise, several rises at once, nothing pending.
- `timelineRows`, `traitBand` (every boundary: 39, 40, 59, 60, 79, 80, `NaN`), `pronounLine`.
- Content tests: `TRAIT_LINES` is 5 × 4 and every `CEREMONY` field is present; every template survives `pronounFill` for the she, they and name-only presets with no brace left over; banned-word and negative-construction scan.
- Later: **suggestion lapse** (`suggestionStatus` at 6 d 23 h 59 min open, at exactly 7 d lapsed, negative age open, accepted kept then spent; `sweep` returns lapsed, spent and malformed ids only), `canSend`, `planDressAlike` (follow, duo set-mate, twin of the day identical for both callers, none), `wearMarks` (determinism, tally grouping at 4, 5, 6 and 41 nicks, glint spacing, same pattern for a different stone).

### 11.3 Seams with other modules (`bridge.ts`, `links.ts`)

| Need | Source | If it is not there at build time |
|---|---|---|
| Profiles, writes, art, creator, `STAGES`, `TRAITS`, `WEARABLES`, `COATS`, `bibPath`, `useDuoTitle`, `validateDraft` | `@/kits/pet-otter-kit` | Exported today |
| `CATALOG`, `findItems`, `useInventory`, `ItemArt`, `ItemCard`, `RarityDot`; later `useWishes` | `@/kits/pet-goods-kit` | Exported today, with `ItemDef.wearable.{wearableId, slot}`, `duo`, `set` and `OwnedItem.{giftedBy, note, acquiredAt}` as used here |
| `useCovePresence`, `useCoveSettings().quietCalls` | `@/kits/pet-cove-kit` | Exported today |
| "Is the market installed?" and its link | `@/core/registry`, `nav.open('pet-market', '/?from=pet-wardrobe')` | `links.ts` returns `null` and the button is not rendered |
| Bond level (later, nicks) | `useWallet().level` | n/a |
| Long Voyage count per otter (later, polishes) | Not exposed today | File `docs/requests/pet-wardrobe--long-voyage-count.md` asking `pet-cove-kit` for `useVoyageTally(memberId): { long: number }`; until then polishes are 0 and their sentence is omitted |
| Worn variant tints | Not stored today (`equip` takes no tint) | v1 ignores `variant`; file `docs/requests/pet-wardrobe--worn-tint.md` proposing `look.tints?: Partial<Record<WearSlot, string>>` and `equip(slot, id, { tint })` |
| A real `bibMatch` (later) | Otter kit "later" list | The easter egg stays hidden while `bibMatch(a, b) === bibPath(a)` |

Inbound links other modules may use: `link('pet-wardrobe', '/')`, `'/?slot=neck'`, `'/?item=<ItemId>'` (the market's "wear it now"), `'/about'`, `'/partner'`, `'/ceremony/<stage>?who=<memberId>'`.

Unlock ladder (`docs/specs/meta/meta-economy.md`, 4.8): this module gates nothing. If meta wants link targets for its unlock moments, `pet.wardrobe` points at `/f/pet-wardrobe` and `pet.outfits.pairs` at the market's Pearl shelf; coat, features and every owned piece are usable from the first minute.

Test seeding for `e2e.play.mjs`: a brand-new Raft owns only the goods kit's starter kit (one scarf each, the same scarf). In the dev server a page can import the goods kit by its source URL and get the same module instance the app uses, so the script grants pieces with `page.evaluate(() => import('/src/kits/pet-goods-kit/index.ts').then(k => k.grantItem(id, { to, via: 'starter', quiet: true })))`, choosing ids from `CATALOG` at run time (two wearables in different slots for each partner, plus one duo wearable for both). The same trick calls the otter kit's `setGrowth` for the ceremony step.

### 11.4 Risks

- *Two otters per scene.* The reflection doubles the SVG. It is static, re-rendered only when the outfit changes, and dropped when the otter is drawn smaller than 140 px. Check the frame time on the Dress tab with the kit's harness before adding any more motion.
- *Look thumbnails.* Forty static otters are fine; hundreds are not. Render a thumbnail only once its card has scrolled into view and keep it mounted afterwards.
- *Kit contract drift.* The kits are still moving. Keep every call to them inside `bridge.ts` so a renamed field is a one-file fix.
- *Leaking gaps on the partner page.* It is easy to add a "helpful" number. The checklist (item 17) and a test that renders `OtterPage` in `readOnly` mode and asserts the absence of tide-day text guard this.
- *Draft confusion.* A draft that survives navigation can surprise someone who expects taps to be final. The footer is always visible while a draft exists, and the "Trying" label is on every drafted card.
- *Scope.* The About page attracts features. Keep to the sections listed; everything else is on the later list.

### 11.5 v1 and later

**v1 (must-have first, in this order):** pool frame and scene with reflection · Dress tab with try-on and "Wear this" · Coat tab · saved looks with one-tap wear, undo and missing-piece handling · "Surprise me" · About with name, pronouns, stage, tide days to next, dated timeline, baby-coat switch, trait bars and sentences, duo title, bib · keepstone choice · partner's page · matching sparkle · stage ceremony with the partner's invitation · first-look reward · tests, two-phone script, README.

If time runs short, cut in this order and say so in the README: pose cycling · the piece info sheet · "Remember the coat too" on looks · ceremony replay from the timeline (keep the first showing) · the matching glints (keep the chip).

**Later:** keepstone wear marks · foraging specialty and pair lines · lend a look · dress alike · bib match · wish row on the partner's page · worn variant tints · manual look ordering and pinning · a "paw print" the partner can leave on a ceremony they watched, shown on the timeline · a home widget with today's look.

---

## 12. Changes

For anyone who started from an earlier version of this file:

1. Ceremony marks moved from `useMySetting('pet-wardrobe.seen')` to the private document `pet-wardrobe.me/{memberId}`, read after `db.load`. The setting hook cannot tell "not loaded yet" from "never set", so ceremonies could replay (4.8, 5.3).
2. Piece cards: own `<button aria-pressed>` around a non-pressable `ItemCard`, info corner as a sibling (3.2).
3. Keepstones: a second inventory call for owned stones, a "Put it away for now" row, and the meaning of the `'starter'` marker (4.10).
4. All kit calls checked against the kits' code; the "not specified yet" fallbacks are gone (11.3).
