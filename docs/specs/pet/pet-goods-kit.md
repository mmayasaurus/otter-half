# `pet-goods-kit` — Goods Kit

Kind: kit · Size: L · Priority 1 · Depends on: `pet-otter-kit` (plus `@/core/sdk`, `@/core/services`,
`@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/nav`) · Lives in `src/kits/pet-goods-kit/`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` (sections 3.2, 4.3, 5).
Platform call names follow PLATFORM.md. Numbers are starting values for tuning.

---

## 1. Summary and fantasy

Everything an otter can own passes through this kit: the catalog of things, the hand-drawn look of each thing,
who owns which one, how it is bought, and how it travels from one partner's paws to the other's pocket. It makes
the Cove feel like a place that two people furnished out of small finds and small kindnesses: a shelf of things
the otters brought home, a cushion one of you picked, a parcel that was tucked away months ago for a rough day.
Two rules give it its character: nothing ever leaves the catalog, so nothing has to be bought in a hurry, and a
gift is a gift, so the giver is never shown whether it has been opened.

## 2. Modes and two-player model

The kit has no screens of its own and no realtime traffic. All state is synced documents, so every flow is
async and works with the partner away.

| Flow | Model | What A sees and does | What B sees and does | Partner away or offline |
|---|---|---|---|---|
| Inventory | Shared state | A's things, B's things and Raft things are all readable on both phones. | Same. | Reads come from the local cache. Grants are plain optimistic writes and sync later. |
| Daily stall | Shared deterministic view | `dailyStall` gives the same 8 slots for the same day, Raft, reshuffle index and ownership snapshot. | Identical slots. | Computed on device. No network. |
| Purchase | Solo action on shared funds | A confirms in `BuySheet`; the wallet drops on both phones; the item appears in A's inventory. | Sees the wallet change. Sees the item only if it is not a stashed gift. | Needs A to be online (spend and claim are server-checked). B's presence is never needed, except in ask-first mode for Pearls. |
| Ask first (Pearls) | Async propose and confirm | A taps "Ask {partner}"; nothing is spent; the ask waits. | B gets one inbox item, answers "Yes, let's" or "Not this tide". On yes, B's phone performs the purchase. | The ask waits up to 14 days and then lapses silently. Every Pearl item is a want, never a need, so nobody is blocked. |
| Gift | Async, one-way | A wraps 1 to 3 things with a note and picks: now, at a time, or for a rainy day. A sees one confirmation and then nothing more, ever, unless B chooses to send thanks. | The parcel appears in B's pocket when due (at most three shown). B opens it when B likes. Rainy-day parcels surface on B's phone on B's next rough day. | A can send while B is offline; it is waiting when B syncs. B can open offline (the open is a private write). |
| Wishes | Shared list, async | A hearts up to three things. | B sees A's wishes and can secretly buy one as a gift. | Fully async. |
| Starter kit | Once per member and once per Raft | Granted on first use of the kit. | Same, on B's first use. | Offline-safe. |

No versus, no turns, no ledger: the kit never counts gifts given or received and never ranks partners.

## 3. Public API

Public entry: `src/kits/pet-goods-kit/index.ts`. Nothing else may be imported from outside the kit.
`MemberId` is `string` (a `Member.id`), `ServerTime` is epoch ms from `now()`, `LocalDay` is `'YYYY-MM-DD'`.

### 3.1 Catalog types and functions

```ts
import type { WearableId, WearSlot } from '@/kits/pet-otter-kit';

export type ItemId = string;                    // kebab-case [a-z0-9-], at most 36 chars
export type ItemKind = 'wearable' | 'decor' | 'keepsake' | 'postcard' | 'keepstone' | 'blanket' | 'wrap';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'treasure';
export type ItemSource = 'starter' | 'market' | 'pearl-shelf' | 'voyage' | 'tide-pool' | 'season' | 'wrack'
  | 'loom' | 'build' | 'keystone' | 'welcome';
export type DecorZone = 'floor' | 'wall' | 'hang' | 'water' | 'rug' | 'shelf';
export interface Price { shells?: number; pearls?: number }       // exactly one of the two, or the item is not sold
export interface Variant { id: string; name: string; tint: string }   // id at most 12 chars; tint = palette id (4.9)

export interface ItemDef {
  id: ItemId; kind: ItemKind; name: string; blurb: string; rarity: Rarity;
  set?: string; sources: ItemSource[];
  price?: Price;                       // absent = never sold (all treasures, keepsakes, postcards, keepstones)
  duo?: boolean;                       // two-otter item; sold on the Pearl shelf
  multi?: boolean;                     // every instance is distinct (loom blankets); grants need a key
  wearable?: { wearableId: WearableId; slot: WearSlot };
  decor?: { zone: DecorZone; w: number; h: number; animated?: boolean; sound?: 'chimes' | 'pebbles' | 'bell' };
  variants?: Variant[];
}
export interface SetDef { id: string; name: string; blurb: string; itemIds: ItemId[] }

export const CATALOG: Readonly<Record<ItemId, ItemDef>>;
export const SETS: readonly SetDef[];
export const STARTER_KIT: { member: ItemId[]; raft: ItemId[] };
export const STAPLES: readonly ItemId[];                              // cheap, always in the market; at least three at 30 Shells or less
export const DEFAULT_WRAP: ItemId;                                    // 'wrap-kelp-ribbon'
export const PRICE_BANDS: Record<Exclude<Rarity, 'treasure'>, [min: number, max: number]>;  // Shells

export function getItem(id: ItemId): ItemDef | undefined;
export function findItems(filter: Partial<Pick<ItemDef, 'kind' | 'rarity' | 'set' | 'duo'>>
  & { source?: ItemSource; zone?: DecorZone; forSale?: boolean }): ItemDef[];   // sorted by id
export function pearlShelf(): ItemDef[];                 // source 'pearl-shelf', cheapest first
export function itemName(id: ItemId, variant?: string): string;      // "Anemone Cushion (Storm)"
export function priceOf(id: ItemId): Price | undefined;  // a variant costs the same as its base
```

### 3.2 Inventory

```ts
export interface OwnedItem {
  id: string; itemId: ItemId; owner: MemberId | 'raft'; variant?: string;
  acquiredAt: ServerTime; via: ItemSource | 'gift'; giftedBy?: MemberId; note?: string;
  inUse?: string;                                  // set by the feature using this instance, e.g. 'holt'
  meta?: Record<string, string | number>;          // at most 8 keys, strings at most 140 chars (see 5.3)
}
export interface Granted extends OwnedItem { fresh: boolean }        // fresh = a document was created now

export function goodsReady(): Promise<void>;       // collections loaded, starter kit ensured, recovery done
export function useGoodsReady(): boolean;
export function useInventory(filter?: { kind?: ItemKind; owner?: MemberId | 'raft' | 'any'; set?: string }): OwnedItem[];
export function getOwned(ownedId: string): OwnedItem | undefined;    // direct lookup, ignores list visibility
export function owns(itemId: ItemId, who?: MemberId | 'raft' | 'either', variant?: string): boolean;  // sync, cache
export function useOwnership(itemId: ItemId, variant?: string):
  { mine: boolean; theirs: boolean; raft: boolean; copies: number };
export function groupByItem(items: OwnedItem[]): { itemId: ItemId; variant?: string; copies: OwnedItem[] }[];
export function useSetProgress(setId?: string): { set: SetDef; owned: number; total: number }[];

export function grantItem(itemId: ItemId, opts: {
  to: MemberId | 'raft'; via: ItemSource;
  key?: string;                     // idempotency key for the event, e.g. 'voyage:<id>:find'; required when multi
  variant?: string; meta?: OwnedItem['meta']; quiet?: boolean;       // quiet = no local "new thing" toast
}): Promise<Granted>;
export function pickUnowned(pool: ItemId[], seed: string,
  opts?: { for?: MemberId | 'raft' | 'either' }): ItemId | null;
export function setMeta(ownedId: string, patch: OwnedItem['meta']): Promise<void>;   // merge; null removes a key
export function markInUse(ownedId: string, tag: string | null): Promise<void>;       // Holt calls on place / store
export function ensureStarterKit(): Promise<void>;                   // idempotent; also runs inside goodsReady()
export function showItemToast(owned: OwnedItem): void;
```

### 3.3 Buying

```ts
export interface GoodsCtx { feature?: string; link?: string }        // for notifications and feed; default pet-cove
export type BuyFor = 'me' | 'raft' | 'gift';
export type BuyFail = 'funds' | 'owned' | 'needs-partner-ok' | 'offline' | 'not-for-sale' | 'unpaired';
export type BuyResult =
  | { ok: true; owned: OwnedItem[]; refundableUntil?: ServerTime }   // two docs for a duo wearable; no refunds in v1
  | { ok: false; reason: BuyFail; askId?: string };                  // askId when reason is 'needs-partner-ok'

export function purchase(itemId: ItemId, opts?: {
  variant?: string; for?: BuyFor;
  another?: boolean;                // the buyer chose a second copy of a decor piece they already have
} & GoodsCtx): Promise<BuyResult>;

export type PearlMode = 'open' | 'ask-first';
export function usePearlMode(): PearlMode;          // reads the couple's setting and primes purchase()

export interface Ask {
  id: string; by: MemberId; itemId: ItemId; variant?: string; for: 'me' | 'raft';
  pearls: number; at: ServerTime; state: 'open' | 'approved' | 'later' | 'withdrawn';
}
export function useAsks(): { incoming: Ask[]; outgoing: Ask[] };     // open asks, plus 'later' ones for 24 h
export function answerAsk(id: string, answer: 'yes' | 'not-now', ctx?: GoodsCtx): Promise<BuyResult>;  // 'not-now' → { ok: true, owned: [] }
export function withdrawAsk(id: string): Promise<void>;
```

### 3.4 Gifts and wishes

```ts
export type Deliver = 'now' | { at: ServerTime } | 'rainy-day';
export type ThanksKind = 'paw-squeeze' | 'nose-boop' | 'happy-spin' | 'shell-clink';
export interface Gift {
  id: string; from: MemberId; to: MemberId; ownedIds: string[]; note?: string; wrap: ItemId; deliver: Deliver;
  sentAt: ServerTime; ref?: string;                 // opaque, at most 80 chars, for the calling feature
  state: 'sent' | 'wrapped' | 'in-pocket' | 'opened';   // 'sent' is the only state the sender ever gets
  openedAt?: ServerTime;                            // receiver's device only
  thanked?: ThanksKind;
}
export interface GiftInput { to: MemberId; ownedIds: string[]; note?: string; wrap?: ItemId; deliver: Deliver; ref?: string }
export class GoodsError extends Error {
  code: 'unknown-item' | 'unpaired' | 'not-giftable' | 'too-many' | 'note-too-long' | 'bad-time' | 'daily-limit'
    | 'not-yours' | 'not-in-pocket' | 'key-required';
}

export function sendGift(input: GiftInput, ctx?: GoodsCtx): Promise<Gift>;      // throws GoodsError
export function useGiftable(): OwnedItem[];         // mine, not worn, not in use, not itself a gift, giftable kind
export function useStash(): OwnedItem[];            // things I bought to give and have not sent yet
export function unstash(ownedId: string): Promise<void>;   // keep it for myself after all
export function giftsLeftToday(): number;           // 0..3, sender side
export function usePocket(): Gift[];                // waiting for me, at most three
export function openGift(id: string): Promise<OwnedItem[]>;
export function thankGift(id: string, kind: ThanksKind, ctx?: GoodsCtx): Promise<void>;
export function useRainyDayRelease(active: boolean): Gift | null;   // see 4.7

export function useWishes(who: MemberId): ItemId[]; // oldest first; three at most (see 4.8 for the one exception)
export function toggleWish(itemId: ItemId): Promise<{ wished: boolean; full?: boolean }>;
```

### 3.5 Stall

```ts
export type Saturation = 0 | 1 | 2;                 // 0 nobody has it, 1 one partner has a wearable, 2 fully owned
export type OwnershipIndex = ReadonlyMap<string, Saturation>;       // key: itemId or `${itemId}#${variant}`
export interface StallSlot {
  slot: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; role: 'wearable' | 'decor' | 'recolour' | 'again';
  itemId: ItemId; variant?: string; price: Price;
}
export function dailyStall(day: LocalDay, raftSeed: string,
  opts?: { reshuffle?: number; owned?: OwnershipIndex }): StallSlot[];           // pure
export function useStallOwnership(cutoff?: ServerTime): OwnershipIndex;          // docs acquired before cutoff
export function stallCutoff(day: LocalDay): ServerTime;                          // UTC midnight of `day`
export function useDailyStall(opts?: { day?: LocalDay; reshuffle?: number; cutoff?: ServerTime }): StallSlot[];
```

### 3.6 Components

All components use UI-kit pieces and semantic tokens for chrome. Item illustrations use the art palettes in 4.9.

| Component | Props | Notes |
|---|---|---|
| `ItemArt` | `itemId`, `variant?`, `size?` (px, default 64), `meta?`, `animate?` (default false), `decorative?` | Inline SVG. Wearables delegate to `WEARABLES[id].render` on a neutral bust. Unknown id draws the "bundle" glyph. `aria-label` is `itemName` unless `decorative`. |
| `ItemCard` | `itemId`, `variant?`, `owned?`, `wished?`, `onPress?`, `footer?`, `layout?: 'tile' \| 'row'`, `badge?` | Tile: art, name, `RarityDot`, optional price in `footer`. Owned shows a small "Yours" ribbon. Whole card is one button when `onPress` is set. |
| `PriceTag` | `price`, `affordable?` | `Currency` chip. Not affordable: muted text plus "need 12 more" for screen readers; never red. |
| `RarityDot` | `rarity`, `label?` | Shape carries meaning: circle, diamond, star, four-point sparkle. |
| `WishButton` | `itemId`, `size?` | Heart toggle for my own wishes. When full, opens a small "swap one out" sheet. |
| `BuySheet` | `itemId`, `variant?`, `open`, `onClose()`, `onDone?(result)`, `allowFor?: BuyFor[]`, `ctx?` | The one confirm surface for purchases. States in 3.7. |
| `GiftSheet` | `open`, `onClose()`, `preset?: string[]` (owned ids), `onSent?(gift)`, `ref?`, `ctx?` | Compose a parcel: things, wrap, note, delivery. |
| `PocketTray` | `onOpen?(gift)`, `emptyHint?: boolean`, `compact?` | Up to three bobbing parcels. Renders nothing when empty unless `emptyHint`. |
| `GiftReveal` | `giftId`, `open`, `onClose()`, `onUse?(owned)` | Untie, reveal, read the note, optional one-tap thanks. |
| `AskCard` | `ask`, `ctx?` | Incoming: item, Pearl price, two buttons. Outgoing: "Waiting on the shelf", withdraw. |

### 3.7 Component states

`BuySheet` (bottom `Sheet`, primary button in the thumb zone):

- **Ready.** Large art, name, `RarityDot` with label, set name, blurb, price, "Leaves the purse at 34 Shells".
  A `SegmentedControl` "For" appears when more than one target applies: Me · The Raft · A gift for {partner}.
  Primary: "Bring it home" (or "Wrap it up" for a gift, which closes into `GiftSheet` with the new item preset).
- **Already have it.** Unique kinds: disabled primary "Already yours", secondary "Gift one to {partner}" when
  allowed. Decor: line "You have one." and primary "Get another".
- **Short of funds.** Disabled primary, line "12 more Shells and it's yours.", secondary `WishButton`.
- **Ask first.** For Pearl prices in ask-first mode the primary reads "Ask {partner}". After tapping:
  "Asked. It will wait on the shelf."
- **Not paired** (duo items or gifts): `PartnerGate`.
- **Offline.** Disabled primary, "The market needs a signal. Your Shells are safe."
- **Working.** Button `loading`; the sheet cannot be dismissed for at most 8 s, then shows the error state.
- **Done.** Art pops, coin or pearl sound, then `onDone`. **Error.** Toast "That didn't go through. Nothing was
  spent." and back to Ready.

`GiftSheet`: item chips (1 to 3, from `useGiftable()` plus `useStash()`; empty state "Nothing to wrap yet. The
market has ideas." with a link from `ctx`), six wrap swatches, a note `TextArea` with a 140 counter, delivery
`SegmentedControl` Now · Pick a time · A rainy day. Rainy-day explainer: "It waits quietly and turns up when
{partner} logs a rough day. You won't be told when. That's the point." Footer shows "2 parcels left today".
After sending: "Tucked into {partner}'s pocket." / "It will arrive on {date}." / "Tucked away for a rainy day."
Offline is fine: "It will set off when you're back in signal."

`GiftReveal`: wrapped parcel wobbling, "From {partner}". Tap (or press and hold 600 ms for the slow version)
unties it. Items fan out with names; the note shows on a card. Row of four optional thanks buttons, then
"Wear it" / "Find it a spot" (calls `onUse`) and "Done". A rainy-day parcel opens with the quieter card: "Tucked
away for a day like this. Open it now, or keep it for later."

### 3.8 Usage examples

```tsx
// pet-market: today's stall, identical on both phones
const { doc } = useDoc<{ openedAt: number; reshuffle: number }>('pet-market.days', day.today());
const slots = useDailyStall({ reshuffle: doc?.data.reshuffle ?? 0, cutoff: doc?.data.openedAt });
return slots.map(s => (
  <ItemCard key={s.slot} itemId={s.itemId} variant={s.variant} onPress={() => setBuying(s)}
            footer={<PriceTag price={s.price} affordable={(s.price.shells ?? 0) <= wallet.shells} />} />));
// …
<BuySheet itemId={buying.itemId} variant={buying.variant} open onClose={close}
          ctx={{ feature: 'pet-market', link: link('pet-market', '/') }} />

// pet-voyages: one find per voyage, no duplicates, safe when both phones process the return.
// Pick once, persist the pick in your own voyage doc with compare-and-set, then grant with a key.
// `story` is pet-world-kit's VoyageStory; both its item fields are optional or may be empty.
const pool = [story.keepsakeItemId, ...story.sideFinds].filter((id): id is ItemId => id !== undefined);
const pick = pickUnowned(pool, voyage.id);
if (pick) await grantItem(pick, { to: 'raft', via: 'voyage', key: `voyage:${voyage.id}:find`,
                                  meta: { from: destination.id, voyageId: voyage.id } });

// pet-loom: a finished blanket
await grantItem('blanket-loom', { to: 'raft', via: 'loom', key: `loom:${blanket.id}`,
  meta: { seed: blanket.id, day: day.today(), rows: blanket.rows } });

// pet-cove (the Float): pocket and rainy-day release
const { gentleDay } = useWarmth(); const sheltering = useSheltering(me.id)?.on ?? false;
const released = useRainyDayRelease(gentleDay || sheltering);
<PocketTray onOpen={g => setRevealing(g.id)} />
```

## 4. Rules and mechanics

### 4.1 Catalog rules

- Id prefixes: `decor-` and `duo-` (decor), `keep-` (keepsake), `postcard-`, `stone-` (keepstone; the id equals
  the otter kit's `KeepstoneId`), `blanket-`, `wrap-`. A wearable's `ItemId` equals its `WearableId`; no wearable
  id may start with one of those prefixes (unit test).
- Price bands in Shells: common 20 to 60, uncommon 80 to 150, rare 200 to 400, all multiples of 5. Treasures
  have no price. Pearl shelf: 3 to 20 Pearls, duo items only. Keepsakes, postcards and keepstones are never sold.
- An item is **for sale in the stall** when it has a Shell price and `'market'` is in `sources`.
- Nothing is retired or time-limited. `ItemDef` has no availability fields. Catalog ids are never removed or
  reused. Season items come from season tracks that wait for the couple.
- Wearable rows are an overlay: at load the kit walks `WEARABLES` from the otter kit and joins
  `WEARABLE_ROWS[wearableId]` (rarity, price, set, sources, duo, blurb). A wearable with no row gets a default
  row from a stable hash `h` of its id (FNV-1a, 32 bit): `h % 10` in 0..5 common, 6..8 uncommon, 9 rare; price
  common `20 + (h % 9) * 5`, uncommon `80 + (h % 8) * 10`, rare `200 + (h % 9) * 25`; sources `['market']`.
  A row whose wearable does not exist is dropped. So every wearable the otter kit ships is obtainable.
- Unknown item ids in documents (a newer app on the partner's phone) are kept, never deleted, and left out of
  lists.

### 4.2 Ownership and visibility

Owners: wearables, keepstones and keepsakes default to a member; postcards and blankets belong to the Raft;
decor belongs to whoever bought it or to the Raft; duo decor belongs to the Raft; a duo wearable creates one
instance per partner.

A document is **live** when it has no `hold` (4.5). List functions apply this filter for the viewer `me`:

```
visible(me, d, openedGiftIds) =
  !d.hold
  && (!d.stash || d.owner === me)                                   // bought-to-give: only its buyer sees it
  && !(d.wrappedIn && d.owner === me && !openedGiftIds.has(d.wrappedIn))   // my unopened parcels stay hidden
```

`useInventory` also leaves out my own stash (it is listed by `useStash`). Consequences:

- A gifted item belongs to the receiver in shared data from the moment it is sent. The sender always sees it as
  "theirs, from you". Opening changes nothing the sender's phone can read.
- The receiver sees nothing of it (no inventory row, no "Yours" ribbon in the market) until they open it.
- **Raw ownership** (all live documents, stash and wrapped included) is used wherever both phones need the same
  answer or a surprise needs protecting from duplicates: `pickUnowned`, `grantItem` and the stall's
  `OwnershipIndex`. **Visible ownership** is used for everything shown and for purchase pre-checks.

`owns(itemId, who = 'either', variant?)`: visible ownership by me, my partner or the Raft. With no `variant` it
is true for any variant.

### 4.3 Granting

`grantItem(itemId, { to, via, key, variant, meta, quiet })`:

1. `await goodsReady()`. Unknown item throws `GoodsError('unknown-item')`.
2. If `key` is given and a raw document with the same `key` and `itemId` exists, return it with `fresh: false`.
3. `multi` items: `key` is required (`'key-required'`). Document id `k.<itemId>.<slug(key)>` where `slug` keeps
   `[A-Za-z0-9-]`, maps everything else to `-`, and trims to 36 chars.
4. Other items: choose the variant. If `variant` is given use it. Else if `to` has no raw copy of the base, use
   the base. Else use the first catalog variant `to` has no raw copy of ("repeats become variants"). Else
   return the existing base document with `fresh: false` and write nothing.
5. Document id: `g.<to>.<itemId>` plus `.<variant>` when set. If that id exists but its owner is no longer `to`
   (it was gifted away), try the same id with `-2`, `-3`, … and take the first free one.
6. Plain `db.set` (optimistic, works offline). Two phones granting the same thing produce the same id and
   converge on one document. Unless `quiet`, show the local toast "New: Echo Shell". Return `fresh: true`.

`pickUnowned(pool, seed, { for = 'either' })`, pure given the cache:

1. `cand` = distinct ids in `pool` that exist in the catalog, sorted ascending.
2. `fresh` = `cand` with no raw copy for `for` (`'either'` means no copy by either partner or the Raft).
   If non-empty return `rng(seed).pick(fresh)`.
3. `tinted` = `cand` with at least one variant that has no raw copy for `for`. If non-empty return
   `rng(seed).pick(tinted)`; `grantItem` then resolves the variant by rule 4 above.
4. Otherwise `null`. The caller gives something else (the kit grants no consolation).

It never returns something already owned unless a new variant is available. Call it after `goodsReady()`.

### 4.4 Starter kit

`ensureStarterKit()` runs inside `goodsReady()` once per app session. If the flag document
`pet-goods-kit.flags/starter.<memberId>` is not in the cache, one `db.batch` (no `ifRev`, so it is optimistic)
sets the flag and grants each `STARTER_KIT.member` item to me with `via: 'starter'`. The same for
`starter.raft` and `STARTER_KIT.raft` with owner `'raft'`. Items whose document id already exists are skipped.
Starter grants are quiet. Contents:

- Each member: `scarf-kelp-frond` (skipped if the otter kit has no such wearable), `decor-reed-mat`,
  `decor-holdfast-stool`, `keep-smooth-pebble`.
- Raft: `decor-driftwood-shelf`, `decor-bulb-lantern`, `blanket-kelp-weave`.

### 4.5 Purchase

Money is one call (`rewards.spend`) and ownership is another (documents), so the kit uses
**claim, spend, confirm** with compare-and-set, plus a device-local phase marker for crash recovery.

Pre-checks, in order, first failure wins:

1. No price, or a treasure: `not-for-sale`. A Pearl price with `for: 'gift'`: `not-for-sale`.
2. Target. Default `for`: `'raft'` for duo items, else `'me'`. Duo items and gifts need a partner: `unpaired`.
3. Already owned (visible ownership):
   - wearable or blanket, `for: 'me'`: I have this item and variant → `owned`.
   - wearable, `for: 'gift'`: my partner has it → `owned`.
   - duo item: any copy exists → `owned`.
   - decor: the target owner has this item and variant and `another` is not true → `owned`.
4. `useConnection().online` is false → `offline`.
5. Pearl price and mode is `ask-first` (or unknown, see 4.6) and this call is not an approved ask → create an
   ask (4.6), return `needs-partner-ok` with `askId`. Nothing is spent.
6. `useWallet()` snapshot lower than the price → `funds`.

Then:

1. **Claim.** Build the document(s) with `hold: { by: me, at: now() }` and `paid: price`.
   Ids: unique purchases use the deterministic id from 4.3 rule 5; `another` copies and gifts use
   `p.<newId()>`. A duo wearable builds two documents (one per member, each with `pair` set to the other's id).
   Write with `db.batch` and `opts.ifRev: 0` on every document. `ConflictError` → `owned`. `OfflineError` →
   `offline`. Write the marker `localStorage['pet-goods-kit.pending'] = { ids, phase: 'intent', at }`.
2. **Spend.** `await rewards.spend({ feature: 'pet-goods-kit', reason: 'pet.goods.buy', shells, pearls })`.
   If it returns `false` or throws: delete the claimed documents, clear the marker, return `funds` (or
   `offline` for a network error). On success set the marker phase to `'spent'` synchronously.
3. **Confirm.** `db.batch` merging `{ hold: null }` on each document (gift purchases also carry `stash: true`
   from the claim). Clear the marker. Delete my wish for this item if `for` is `'me'` or `'raft'`.
   For Pearl purchases post one feed line (section 7). Return `{ ok: true, owned }`.

Recovery, run once inside `goodsReady()`:

- Marker phase `'spent'`: merge `{ hold: null }` on its ids (finish the purchase), clear the marker.
- Marker phase `'intent'`: delete its held documents, clear the marker.
- Any held document with `hold.by === me`, no marker on this device, and `hold.at` older than 10 minutes:
  delete it. Held documents by the partner are left alone.

A held document is invisible everywhere and blocks its id for at most 10 minutes. The remaining risk (a crash
in the instant between the spend resolving and the marker write) is accepted and listed in section 11.

Shell purchases never need the partner. Variants are separate instances and cost the same as the base.

### 4.6 Pearl spending mode and asks

The mode is the couple's shared setting `pet.pearlSpending` (`'open'` by default, or `'ask-first'`), read with
`useSpaceSetting('pet.pearlSpending', 'open')`. `pet-cove-kit`'s `useCoveSettings().pearlSpending` is the
editor: it keeps one vote per partner and mirrors the effective mode into this key (`ask-first` as soon as either
says so). This kit reads only the key, never the votes. `usePearlMode()` wraps the read and stores the value in a module variable that
`purchase()` consults; `BuySheet`, `PriceTag` (for Pearl prices) and `AskCard` call it. If `purchase()` runs
before any of them has mounted, the mode is unknown and treated as `ask-first`, so the safe thing happens.
While the Raft has one member the mode is treated as `open`.

Ask lifecycle (`pet-goods-kit.asks`, every transition by `db.update`, which is compare-and-set):

- **Create.** At most one open ask per item and three open asks per proposer; a repeat returns the existing
  `askId`. `notify.partner({ kind: 'info', title: '{name} spotted the Tandem Float', body: '8 Pearls. Shall we?',
  key: 'pet-goods-kit:ask:<askId>' })`.
- **Yes.** The answering phone moves `open → approving` (stamped with its member id), then runs the purchase
  steps of 4.5 as an approved ask with owner as the ask says. Success: `approved`, notify the proposer
  ("The Tandem Float is ours"), clear the ask notification. `funds`: back to `open`, and the answerer sees
  "Not enough Pearls yet. It will keep." An `approving` state older than 10 minutes counts as `open`.
  If a second "Yes" then finds the item already there (the first purchase was finished by recovery), the purchase
  returns `owned` and the ask moves to `approved`, never back to `open`.
- **Not now.** `open → later`. No notification. The proposer's card reads "Saving this one for later" for 24
  hours and then disappears. The item stays buyable and askable again.
- **Withdraw.** `open → withdrawn` by the proposer.
- **Lapse.** An open ask older than 14 days is ignored by `useAsks` (no write).

### 4.7 Gifts

Validation in `sendGift` (each failure throws `GoodsError`):

- `to` is my partner (`unpaired`). 1 to 3 owned ids (`too-many`).
- Each item: owner is me (`not-yours`); kind is wearable, decor, keepsake or blanket; not `duo`; `inUse` unset;
  not itself received as a gift (`giftedBy` unset); not an unopened parcel (`not-giftable`). Keepstones,
  postcards and Raft things are never giftable. `GiftSheet` takes a worn wearable off first with
  `equip(slot, null)` after the line "You're wearing this. It comes off when you wrap it."
- Note at most 140 characters after trimming (`note-too-long`). `wrap` is a wrap id; default `DEFAULT_WRAP`.
  All six wraps are free to use in v1.
- `deliver.at` is more than 1 minute and at most 366 days ahead (`bad-time`).
- At most 3 gifts per sender per local day, counted from my own gift documents with
  `day.key(sentAt) === day.today()` (`daily-limit`). The limit depends only on the sender's own actions.

Writes, one `db.batch` without `ifRev` (optimistic, offline-safe):

- set `gifts/<giftId>` (`giftId = newId()`),
- merge each owned document: `{ owner: to, via: 'gift', origVia: <old via>, giftedBy: me, note, wrappedIn: giftId,
  stash: null, acquiredAt: sentAt }`,
- if the receiver has a wish for one of the items: merge `{ grantedBy: giftId, grantedAt: sentAt }` on it.

Then, only for `deliver: 'now'`: `notify.partner({ kind: 'gift', title: "Something's in your pocket",
key: 'pet-goods-kit:gift:<giftId>', feature, link })`. Timed and rainy-day gifts send no notification at any
point; they are found in the pocket. Sent gifts are final: no recall, no outbox, no list of sent gifts.

State is derived, never stored on the shared document:

```
arrival(gift, pocketDoc, now) =
  pocketDoc?.arrivedAt
  ?? (gift.deliver === 'now' ? gift.sentAt
     : typeof gift.deliver === 'object' && gift.deliver.at <= now ? gift.deliver.at : null)
state(viewer) =
  viewer === gift.from          → 'sent'
  pocketDoc?.openedAt           → 'opened'
  arrival !== null              → 'in-pocket'
  otherwise                     → 'wrapped'      // not due: hidden from every screen on the receiver's phone
```

`pocketDoc` is the receiver's **private** document `pocket/<giftId>`. The sender's phone never receives it.

- `usePocket()`: gifts to me in state `in-pocket`, rainy-day arrivals first, then by arrival time ascending,
  first three only. Later ones take a place as earlier ones are opened; no count is shown. The hook sets a
  timer for the next timed arrival and re-evaluates when the page becomes visible.
- `openGift(id)`: must be `in-pocket` for me (`not-in-pocket`). Writes
  `pocket/<giftId> = { arrivedAt, openedAt: now(), trigger }` as a private document (plain write, works
  offline). Returns the gift's owned items that still exist, now visible to me. Deletes nothing shared. If I
  bought the same wearable myself in the meantime, both copies stay; lists use `groupByItem` and show the
  gifted copy with its note first.
- `thankGift(id, kind)`: only for an opened gift, once. Merges `thanks: { kind, at }` on the shared gift
  document and sends `notify.partner({ kind: 'info', title: '{name} sent a paw squeeze for the parcel' })`.
  This is the only signal a sender can ever get, and it is the receiver's choice.
- **Rainy day.** `useRainyDayRelease(active)`: when `active` is true and no rainy release has happened today
  on my side (no private pocket document with `trigger: 'rainy'` and `day.key(arrivedAt) === day.today()`), take
  the oldest rainy-day gift to me that has no pocket document, write
  `pocket/<giftId> = { arrivedAt: now(), trigger: 'rainy' }` privately and return the gift so the host can show
  the quiet card. At most one a day. The host passes its own signal; the intended one is
  `useWarmth().gentleDay || useSheltering(me.id)?.on` from `pet-cove-kit`, which is true after a choppy or
  foggy check-in. `pet-cove` and `pet-pockets` both call the hook. The kit never learns why the day is rough.
- **Nothing stays locked.** A rainy-day gift older than 30 days with no pocket document arrives anyway with
  `trigger: 'time'` and the line "Kept for a rainy day. The weather has been kind, so here it is." Evaluated on
  the receiver's phone inside `usePocket`.

### 4.8 Wishes

- A wish is the document `wishes/<memberId>.<itemId>`. Any catalog item with a price may be wished for.
- `toggleWish(itemId)`: if my wish exists, delete it → `{ wished: false }`. Else if I have 3 wishes without
  `grantedBy` → `{ wished: false, full: true }`. Else create → `{ wished: true }`. No notification is sent.
- The cap counts only wishes without `grantedBy`, on both phones.
- `useWishes(me)`: my ungranted wishes plus granted ones whose gift I have not opened (they still look like
  ordinary wishes to me, so a parcel on its way is not given away; this is the one case where the list can
  hold a fourth entry). `useWishes(partner)`: their ungranted wishes only (I know what I granted).
- Buying a wished item for myself or the Raft deletes my wish. Opening a gift hides its granted wish locally.
- Housekeeping inside `goodsReady()`: delete wishes with `grantedAt` older than 30 days, and my ungranted
  wishes beyond the oldest three (possible after edits on two of my devices).

### 4.9 Item art

`ItemArt` draws every non-wearable from a recipe: layers of primitives on a 100 by 100 viewBox, coloured from
one five-slot palette. Rules:

- **Palette** slots: `a` main, `b` secondary, `c` accent, `d` outline and dark detail, `e` highlight. Sixteen
  palettes ship (hex values in 6.7). A variant's `tint` is a palette id that replaces the recipe's palette.
- **Primitives** (each `v` is a shape variant; all take position, scale, rotation, flip, two colour slots and an
  optional pattern):

| Primitive | Shapes (`v`) |
|---|---|
| `plank` | 0 board · 1 weathered board with a knot · 2 short post · 3 forked branch · 4 root arch |
| `rope` | 0 length · 1 hanging swag · 2 coil · 3 knot · 4 net patch |
| `bulb` | 0 single kelp bulb on a stipe · 1 cluster of three · 2 garland of five · 3 dome lamp |
| `cushion` | 0 round · 1 square · 2 bolster · 3 frilled · 4 pouf |
| `rug` | 0 oval · 1 fringed rectangle · 2 five-arm star · 3 round woven mat · 4 runner |
| `shelf` | 0 ledge with brackets · 1 two tiers · 2 crate · 3 stool or table · 4 frame |
| `plant` | 0 kelp frond · 1 eelgrass tuft · 2 anemone · 3 coralline fan · 4 sprout in a barnacle pot · 5 moss |
| `shell` | 0 scallop · 1 whelk spiral · 2 limpet cone · 3 clam half · 4 pearly oval · 5 empty urchin test · 6 sand dollar |
| `stone` | 0 smooth pebble · 1 flat skipper · 2 speckled lump · 3 heart-ish · 4 striped · 5 cairn of three |
| `glass` | 0 sea-glass shard · 1 bottle · 2 netted float · 3 bead · 4 jar |
| `feather` | 0 quill · 1 down tuft · 2 barred feather · 3 crossed pair |
| `button` | 0 two-hole · 1 four-hole · 2 toggle · 3 cork disc · 4 plain token · 5 small bell |

- **Patterns**: `none`, `stripe`, `dots`, `wave`, `check`, `speckle`, `ring`, `weave`, as SVG `<pattern>` fills
  with ids from React `useId` so many arts can share a page.
- **Three special renderers** built from the same helpers: `card` (postcards), `parcel` (wraps), `weave`
  (blankets). Keepstones use `stone` at large scale with detail layers.
- **Recipe shape:**

```ts
interface ArtLayer { p: PrimitiveId; v?: number; x: number; y: number; s?: number; r?: number; flip?: boolean;
  c?: 'a' | 'b' | 'c' | 'd' | 'e'; c2?: 'a' | 'b' | 'c' | 'd' | 'e'; pat?: PatternId }
interface ArtRecipe { pal: PaletteId; layers: ArtLayer[]; anim?: 'sway' | 'glow' | 'bob' | 'twinkle' }
```

- Style: 2.5-unit outlines in slot `d`, rounded joins, one soft highlight in slot `e`, no gradients beyond one
  two-stop glow for lamps, at most 8 layers per item. Must read at 40 px.
- Animation only when `animate` is true and reduced motion is off: `sway` ±4° over 4 s, `glow` opacity 0.75 to
  1 over 3 s, `bob` ±2 units over 3.5 s, `twinkle` three dots fading in turn. CSS animations, no JS loop.
- **Postcards.** Card with rounded corners and a plain stamp square. Scene: sky band, water band, the place's
  motif, a sun or moon disc. Views: base `day`; variant `dusk` mixes the sky 50% toward `#F2A65A` and lowers
  the sun; variant `night` mixes sky 70% and water 40% toward `#141C33`, swaps the sun for a moon and adds six
  star dots. `mix(hexA, hexB, t)` is a pure helper. `meta.sky`, `meta.water`, `meta.accent` override the
  place's palette, so `pet-world-kit` can pass its own destination colours.
- **Blankets.** A folded rounded rectangle with fringed ends and horizontal rows. `blanket-loom` derives its
  rows from `rng(String(meta.seed))`: a palette chosen from the sixteen, then per row a colour slot `a`, `b`,
  `c` or `e` and a pattern from `none`, `stripe`, `dots`, `wave`. `meta.rows` (4 to 24) sets the row count;
  more than 12 are sampled evenly down to 12.
- **Keepstones.** `meta.wear` (0 to 5) draws that many small chips at positions from `rng(ownedId)`.
- **Sound decor.** `playItemSound(itemId)` (exported) plays through `sfx.tone` only: `chimes` five notes from
  1047, 1175, 1319, 1568, 1760 Hz in seeded order, 0.6 s each, 90 to 220 ms apart; `pebbles` 523, 659, 784,
  1047 Hz, 0.18 s each, 120 ms apart; `bell` 196 Hz for 1.6 s with 392 Hz at 40% volume.

### 4.10 Daily stall

`dailyStall(day, raftSeed, { reshuffle = 0, owned = empty })` is pure and returns up to 8 slots in this order:
three wearables, three decor, one recolour, one "coming round again".

Definitions:

- `dayNumber = floor(Date.UTC(y, m - 1, d) / 86_400_000)`.
- Pools, each sorted by id: `W` wearables for sale and not duo; `D` decor and blankets for sale and not duo;
  `V` every `(item, variant)` pair of items in `W ∪ D` that have variants.
- `sat(key)` from `owned` (absent = 0). Weight: sat 0 → 8, sat 1 → 4, sat 2 → 1.
- `weightedOrder(pool, r)`: walk the pool in id order; for each entry `u = max(r.next(), 1e-12)` and
  `k = ln(u) / weight`; sort by `k` descending, ties by id ascending.
- `base = rng(raftSeed + '|' + day + '|' + reshuffle)`; forks `'wear'`, `'decor'`, `'tint'`.

Steps:

1. **Slot 8, again.** `ROUND` = `rng(raftSeed + '|round').shuffle(W ∪ D)` (fixed per Raft). Start at
   `i0 = dayNumber mod ROUND.length` and take the first entry at or after `i0` (wrapping) with `sat < 2`; if
   every entry is fully owned take `ROUND[i0]`. It does not depend on `reshuffle`. With nothing owned, every
   for-sale item holds this slot once every `ROUND.length` days, so everything comes round.
2. Remove the slot-8 item from `W` and `D`.
3. **Slots 1 to 3, wearables.** Take from `weightedOrder(W, fork 'wear')`: pass 1 accepts an item if its wear
   slot is not used yet and it would not be the second `rare`; pass 2 drops the distinct-slot rule; pass 3
   drops the rare cap. Stop at three.
4. **Slots 4 to 6, decor.** Same with `weightedOrder(D, fork 'decor')` and distinct `zone` (a blanket counts
   as its own zone, `'blanket'`).
5. **Kind anchor.** If none of the six is `common`, replace slot 6 with the first `common` entry of the decor
   order that is not already chosen.
6. **Slot 7, recolour.** From `V` minus items already chosen, weights: base sat ≥ 1 and variant sat 0 → 8; base
   sat 0 → 3; variant sat 2 → 1. Take the first of `weightedOrder(V', fork 'tint')`. If `V'` is empty, take the
   next unused entry of the decor order with role `'decor'`.
7. If a pool runs short, fill from the other pool's order. Fewer than 8 slots are returned only when fewer than
   8 things are for sale.

No two slots hold the same `itemId`. Prices are catalog prices: no discounts, no surges, no countdowns.

**Same on both phones.** `owned` must be the same on both. `useStallOwnership(cutoff)` builds it from raw live
documents with `acquiredAt < cutoff`: wearables are 2 when both partners have a copy, 1 when one has; everything
else is 2 when any copy exists; variant keys likewise. `pet-market` should store `openedAt` in its day
document (first phone to open the stall, created with `ifRev: 0`) and pass it as `cutoff`, so things bought
today do not reshape today's stall. Without it, `stallCutoff(day)` is used. The reshuffle index also lives in
the market's day document.

## 5. Data model

All collections are namespaced `pet-goods-kit.*`. Only this kit writes them. Other modules read through the
kit's functions.

### 5.1 Collections

| Collection | Id | Shared or private | Written with |
|---|---|---|---|
| `pet-goods-kit.owned` | `g.<owner>.<itemId>[.<variant>][-n]`, `k.<itemId>.<keySlug>`, or `p.<newId>` | shared | grants: plain `set`; purchase claim: `batch` with `ifRev: 0`; everything else: `merge` |
| `pet-goods-kit.gifts` | `newId()` | shared | plain `set` in the send batch; `merge` for thanks only |
| `pet-goods-kit.pocket` | gift id | **private to the receiver** | plain `set` with `{ private: true }` |
| `pet-goods-kit.wishes` | `<memberId>.<itemId>` | shared | plain `set`, `del`, `merge` |
| `pet-goods-kit.asks` | `newId()` | shared | `db.update` (compare-and-set) for every state change |
| `pet-goods-kit.flags` | `starter.<memberId>`, `starter.raft` | shared | in the starter batch |

Device-local: `localStorage['pet-goods-kit.pending']` (purchase phase marker). No realtime channels are used.

### 5.2 Document shapes

```ts
interface OwnedDoc {
  itemId: ItemId; owner: MemberId | 'raft'; variant?: string;
  acquiredAt: ServerTime; via: ItemSource | 'gift'; origVia?: ItemSource;
  key?: string;                              // idempotency key of the granting event
  giftedBy?: MemberId; note?: string; wrappedIn?: string;     // gift id; kept for good
  stash?: true;                              // bought to give, not yet sent
  hold?: { by: MemberId; at: ServerTime };   // purchase in flight; invisible
  paid?: Price;                              // what was spent (for refunds later)
  pair?: string;                             // the twin instance of a duo wearable
  inUse?: string; meta?: Record<string, string | number>;
}
interface GiftDoc {
  from: MemberId; to: MemberId; ownedIds: string[]; note?: string; wrap: ItemId;
  deliver: 'now' | { at: ServerTime } | 'rainy-day'; sentAt: ServerTime; ref?: string;
  thanks?: { kind: ThanksKind; at: ServerTime };
}
interface PocketDoc { arrivedAt: ServerTime; openedAt?: ServerTime; trigger: 'now' | 'time' | 'rainy' }   // private
interface WishDoc { by: MemberId; itemId: ItemId; at: ServerTime; grantedBy?: string; grantedAt?: ServerTime }
interface AskDoc {
  by: MemberId; itemId: ItemId; variant?: string; for: 'me' | 'raft'; pearls: number; at: ServerTime;
  state: 'open' | 'approving' | 'approved' | 'later' | 'withdrawn';
  stateBy?: MemberId; stateAt?: ServerTime; ownedIds?: string[];
}
interface FlagDoc { at: ServerTime }
```

Timed and rainy-day gifts sit in shared documents before they are due, hidden by the UI. This is the courtesy
lock the research note recommends: the document has to be on the receiver's phone already, because the
sender's phone may be off when the moment comes and must not be told about a rainy day at all. Open state is
the one thing that is truly private.

### 5.3 `meta` conventions

| Kind | Keys |
|---|---|
| blanket | `seed` (string), `day` (LocalDay), `rows` (number), `name?` (at most 40 chars) |
| postcard | `voyageId`, `place` (display name), `line1?`, `line2?` (at most 140 chars each), `sky?`, `water?`, `accent?` (hex) |
| keepstone | `wear` (0 to 5) |
| keepsake | `from?` (destination id), `voyageId?`, `line?` (an inscription, at most 40 chars) |

### 5.4 Expected volume

About 150 to 300 owned documents after a year, a few gifts a week, at most a handful of wishes and asks. All
six collections are loaded whole.

## 6. Content needed

All names, blurbs and designs are original. Tone: an otter who is clever, not babyish. Names are 1 to 4 words.
Blurbs are one or two short sentences, at most 80 characters, dry and warm. No banned words from the domain
overview (streak, missed, failed, lapsed, forgot, overdue, lonely, come back, should, must, pet). No sharks,
orcas, oil, cages, leashes, national or religious symbols, brand names or currency marks. Urchin shells are
always empty ones.

### 6.1 Decor: 40 pieces plus 8 duo pieces

Structure: `id`, `name`, `blurb`, `rarity`, `set`, `sources`, `price`, `decor { zone, w, h, animated?, sound? }`,
optional `variants`, and an art recipe. Footprint is in Holt grid cells, `w` 1 to 4, `h` 1 to 3; `shelf` pieces
are 1 by 1. Spread: 18 common, 12 uncommon, 7 rare, 3 treasure; at least 5 pieces in every zone. Ten pieces
carry two tint variants each. Three pieces make sound. Sets: `kelp-craft`, `driftwood-wrack`, `shell-shimmer`,
`tidepool`, `river-cabin`, `old-pilings`, `first-things`.

| id | Name | Zone, size | Rarity, price | Set | Blurb |
|---|---|---|---|---|---|
| `decor-reed-mat` | Reed Mat | rug 2×1 | common, 30 (starter) | first-things | Woven tight. Smells faintly of summer. |
| `decor-holdfast-stool` | Holdfast Stool | floor 1×1 | common, 30 (starter) | kelp-craft | Grips the floor like it means it. |
| `decor-bulb-lantern` | Bulb Lantern | hang 1×1, glow | common, 40 (starter) | kelp-craft | A kelp float with a glow-worm's worth of light. |
| `decor-barnacle-planter` | Barnacle Planter | shelf 1×1 | common, 35 | tidepool | Something small is growing in it. It won't say what. |
| `decor-anemone-cushion` | Anemone Cushion | floor 1×1 | uncommon, 90; tints Storm, Seaglass | tidepool | Frilly outside. Excellent for sitting on. |
| `decor-sea-star-rug` | Sea-Star Rug | rug 2×2 | uncommon, 120 | tidepool | Five arms, zero complaints. |
| `decor-shell-chimes` | Shell Chimes | hang 1×1, sway, sound `chimes` | uncommon, 110 | shell-shimmer | Tap them. They have opinions about the wind. |
| `decor-well-chewed-stool` | Well-Chewed Stool | floor 1×1 | common, 40 | river-cabin | Somebody upriver takes furniture personally. |
| `decor-bottle-glass-window` | Bottle-Glass Window | wall 2×2 | rare, 260 | old-pilings | Turns the afternoon green. |
| `decor-pebble-xylophone` | Pebble Xylophone | floor 2×1, sound `pebbles` | rare, 280 | driftwood-wrack | Four notes. All of them correct. |

More names to complete the roster (the builder finalises): Driftwood Shelf, Net Hammock, Rope Swing, Cork-Float
Garland, Mossy Stones, Snow Lantern, Fog Bell (sound `bell`), Shimmer Mirror, Tiny Sled, Urchin-Shell Lamp,
Float Ring (water), Kelp Pennant (water), Braided Garland, Root Coat Rack, Tide Clock (no numbers on it).
Treasures (never sold): Tide-Pool Basin (`tide-pool`), Lantern Tree (`build`), Canopy Hammock (`season`).

Pearl shelf, all `duo: true`, owner Raft, source `pearl-shelf`:

| id | Name | Zone, size | Pearls | Blurb |
|---|---|---|---|---|
| `duo-two-cup-shelf` | Two-Cup Shelf | wall 2×1 | 3 | A cup each. No labels needed. |
| `duo-raft-knot` | The Raft Knot | wall 1×1 | 5 | Two ropes that agreed on something. |
| `duo-paw-and-paw-rug` | Paw-and-Paw Rug | rug 3×2 | 6 | Room for four paws. Or eight. |
| `duo-tandem-float` | Tandem Float | water 3×1, bob | 8 | Two seats, one drift. |
| `duo-side-by-side-couch` | Side-by-Side Couch | floor 3×1 | 10 | A reed bed built for leaning. |
| `duo-double-hammock` | Double Hammock | hang 3×1, sway | 12 | Sags exactly in the middle. On purpose. |
| `duo-twin-lantern-arch` | Twin Lantern Arch | floor 3×2, glow | 15 | One lantern each. They light at the same time. |
| `duo-moonwatch-window` | Moonwatch Window | wall 2×2, twinkle | 20 | Wide enough for two noses. |

Duo wearable pairs are added through `WEARABLE_ROWS` (price 4 to 9 Pearls) only for wearables the otter kit
ships. `scarf-twin-tide` and `charm-half-shell` are not among its sixteen v1 wearables: their rows are dropped at load
and no screen may promise them. The Pearl shelf in v1 is the eight duo pieces above.

Example recipes:

```ts
'decor-bulb-lantern': { pal: 'lantern', anim: 'glow', layers: [
  { p: 'rope', v: 0, x: 50, y: 14, s: 0.5, r: 90, c: 'd' },
  { p: 'bulb', v: 0, x: 50, y: 56, s: 1.1, c: 'a', c2: 'e' },
  { p: 'plant', v: 0, x: 62, y: 30, s: 0.35, r: 20, c: 'c' } ] },
'decor-anemone-cushion': { pal: 'coral', layers: [
  { p: 'cushion', v: 3, x: 50, y: 60, s: 1.2, c: 'a', c2: 'b', pat: 'dots' },
  { p: 'cushion', v: 0, x: 50, y: 54, s: 0.7, c: 'b', c2: 'e' } ] },
'decor-bottle-glass-window': { pal: 'seaglass', layers: [
  { p: 'shelf', v: 4, x: 50, y: 50, s: 1.4, c: 'd', c2: 'a' },
  { p: 'glass', v: 0, x: 38, y: 42, s: 0.5, c: 'a' }, { p: 'glass', v: 0, x: 60, y: 44, s: 0.45, r: 40, c: 'c' },
  { p: 'glass', v: 0, x: 44, y: 62, s: 0.5, r: 110, c: 'b' }, { p: 'glass', v: 0, x: 62, y: 64, s: 0.4, r: 200, c: 'e' } ] },
```

### 6.2 Keepsakes: 71

Small finds for the keepsake shelf. Never sold. Structure: `id`, `name`, `blurb`, `rarity`, `set`, `sources`,
recipe (1 to 3 layers). Six per v1 destination (48, set id = destination id, source `voyage`, spread per place:
3 common, 2 uncommon, 1 rare), the treasure `keep-jar-of-glimmer` (set `glimmer-bight`, `voyage`) and 22 others:
3 `starter`, 5 `wrack`, 4 `tide-pool`, 4 `season` (one per track) and 6 `keystone` (two for each of the world kit's
first three hidden coves). Four keepsakes are treasures. Twelve common keepsakes carry one tint variant so repeat finds have somewhere to go.
`pet-world-kit` links to these ids from its `goodsLinks.ts`. The place ids are its eight v1 destinations:
`cove-edge`, `tall-green`, `slowwater-slough`, `clam-shallows`, `mussel-steps`, `old-pilings`, `hush-grotto`,
`glimmer-bight`.

**Bristle Flats is a later destination.** Its six keepsakes and its postcard may stay in the source as data, but they
are left out of `CATALOG` and `SETS` until the world kit ships the place. Otherwise a couple could be handed "First
Green Sprig. You were there." from somewhere they cannot go, and the Postcards set could never be finished. The
rule for the whole catalog: every item in `CATALOG` can be obtained in v1.

`cove-edge` is the first place every couple visits, so its six matter most: `keep-sea-glass-bead`,
`keep-driftwood-spoon`, `keep-morning-limpet` (common), `keep-two-tone-stone`, `keep-tidy-kelp-knot` (uncommon),
`keep-horizon-glass` (rare).

| id | Name | Set | Rarity | Blurb |
|---|---|---|---|---|
| `keep-smooth-pebble` | Smooth Pebble | first-things | common | Fits a paw exactly. That's the whole review. |
| `keep-stipe-whistle` | Stipe Whistle | tall-green | common | A hollow kelp stem. One note, played with confidence. |
| `keep-canopy-bead` | Canopy Bead | tall-green | uncommon | Glass the colour of light through leaves. |
| `keep-tidy-kelp-knot` | Tidy Kelp Knot | cove-edge | uncommon | Dried exactly as it was found. |
| `keep-horizon-glass` | Horizon Glass | cove-edge | rare | Clear on one side. Sea on the other. |
| `keep-herons-loan` | Heron's Loan | slowwater-slough | uncommon | A feather. On loan, the heron says. |
| `keep-four-hole-button` | The Four-Hole Button | old-pilings | common | Fell off a coat long ago. Found by an expert. |
| `keep-echo-shell` | Echo Shell | hush-grotto | uncommon | Says what you said, but softer. |
| `keep-jar-of-glimmer` | Jar of Glimmer | glimmer-bight | treasure | Shake gently. Night water, kept for later. |
| `keep-knot-of-nothing` | A Knot of Nothing in Particular | wrack | common | Nobody tied it. It just happened. |
| `keep-note-folded-small` | Note, Folded Small | wrack | uncommon | Blank, so far. (`meta.line` holds an inscription.) |

### 6.3 Postcards: 8 places, 3 views each (24 designs)

One `ItemDef` per place, kind `postcard`, rarity `uncommon`, owner Raft, source `voyage`, variants `dusk`
("at dusk") and `night` ("by night"). First visit grants the day card; repeats grant the next view through
the "repeats become variants" rule. Blurbs are one line in the otters' voice.

| id | Place | Sky | Water | Accent | Motif | Blurb |
|---|---|---|---|---|---|---|
| `postcard-tall-green` | The Tall Green | `#BFE3C0` | `#2F6F5E` | `#F2D06B` | three kelp fronds rising | The light comes down in ribbons here. |
| `postcard-cove-edge` | Cove's Edge | `#F6DDB8` | `#5FA7A3` | `#E8825A` | last kelp stalks, open water behind | Not far. Far enough to wave at home. |
| `postcard-slowwater-slough` | Slowwater Slough | `#E6E0CF` | `#7FA39A` | `#F0B78A` | eelgrass tufts, one feather | Everything here takes its time. So did we. |
| `postcard-clam-shallows` | Clam Shallows | `#FBE3B5` | `#6DB7C4` | `#E98F6F` | clam halves in sand | Dug by feel. Found by luck. |
| `postcard-mussel-steps` | Mussel Steps | `#CFE4F2` | `#3E6C8F` | `#F4F1E6` | stone cairn and spray dots | Loud water. Brave little dives. |
| `postcard-old-pilings` | The Old Pilings | `#F3D2B3` | `#4F7D86` | `#C6533F` | three posts and a button | Somebody built this, then left us the buttons. |
| `postcard-hush-grotto` | Hush Grotto | `#2B2F4A` | `#1F4B57` | `#9FE8D2` | root arch and twinkle dots | We whispered. It whispered back. |
| `postcard-glimmer-bight` | Glimmer Bight | `#1C2440` | `#16324A` | `#7FF0E0` | bead sparkles on the water | Stir the water and it answers in light. |

### 6.4 Keepstones: 8

Kind `keepstone`, rarity `treasure`, never sold, owner a member, never giftable. Five are offered when an otter
reaches Pocketer (source `keystone`); three are finds (sources `voyage`, `wrack`). The otter kit draws the small
in-paw stone; this kit draws the detailed one.

| id | Name | Source | Blurb |
|---|---|---|---|
| `stone-speckled-granite` | Speckled Granite | keystone | Salt-and-pepper. Dependable. |
| `stone-tumbled-smooth` | Tumbled Smooth | keystone | The sea spent years on this one. |
| `stone-heart-ish` | Heart-ish | keystone | Not exactly a heart. Close enough to count. |
| `stone-tide-striped` | Tide-Striped | keystone | Every stripe was a different year. |
| `stone-drum` | Drum Stone | keystone | Flat, hollow-sounding, percussive. |
| `stone-fossil-print` | Fossil Print | voyage | Someone very old left a signature. |
| `stone-moon-quartz` | Moon-Pale Quartz | wrack | Glows a little, or seems to. |
| `stone-ring-basalt` | Ring Basalt | voyage | One white line, all the way round. |

### 6.5 Wraps: 6, and blankets: 4

Wraps (kind `wrap`, common, free to use in v1): `wrap-kelp-ribbon` Kelp Ribbon (default), `wrap-sailcloth-twine`
Sailcloth and Twine, `wrap-net-bundle` Net Bundle, `wrap-shell-lid-box` Shell-Lid Box, `wrap-lantern-paper`
Lantern Paper, `wrap-driftwood-box` Driftwood Box. Each is the `parcel` renderer with a palette, a pattern and
a tie (`rope` knot, `plant` frond, `button` cork or `shell` lid).

Blankets: `blanket-kelp-weave` Kelp-Weave Blanket (starter, Raft; "Heavy in the good way."), `blanket-fog-grey-throw`
Fog-Grey Throw (uncommon, 100), `blanket-patch-and-patch` Patch-and-Patch Blanket (rare, 220), and `blanket-loom`
Loom Blanket (`multi`, source `loom`, treasure, art from `meta`; shown as `meta.name` or "Blanket of {day}").

### 6.5b Welcome gifts: 7

One of the first six comes out of the welcome basket, and the charm comes on Raft key day. Granted by `meta-onboarding`
with `via: 'welcome'`, once per member. Never sold, all uncommon, and in no set: nobody receives all of them.

| id | Name | Kind | Line |
|---|---|---|---|
| `keep-driftwood-heart` | Driftwood Heart | keepsake | Found on the beach. It was already this shape. |
| `keep-lucky-striped-pebble` | Lucky Striped Pebble | keepsake | For the pocket. Otters keep their favourites. |
| `decor-lantern-jar` | Lantern Jar | decor, floor 1×1, glow | For reading under the blanket. |
| `decor-tin-kettle` | Tiny Tin Kettle | decor, shelf 1×1 | Holds exactly two cups. |
| `blanket-star-patch` | Star-Patch Blanket | blanket | Big enough for two, just about. |
| `bow-kelp-ribbon` | Kelp-Ribbon Bow | wearable, head | Goes with everything. |
| `charm-raft-key` | Raft Key Charm | wearable, neck | Opens one raft. The one you share. |

### 6.6 Wearable rows

`WEARABLE_ROWS`: one row per wearable in the otter kit (target: all of them; the default-row rule in 4.1 covers
any gap). Spread to aim for: half common, a third uncommon, the rest rare, plus 1 or 2 treasures from seasons.
Examples, using the ids the otter kit ships:

| wearableId | Rarity, price | Sources | Blurb |
|---|---|---|---|
| `scarf-kelp-frond` | common, 30 | starter, market | Damp, green, surprisingly warm. |
| `hat-limpet` | common, 45 | market | A hat that used to be a house. |
| `crown-seagrass` | uncommon, 90 | market | Royalty of a very small kingdom. |
| `monocle-seaglass` | uncommon, 110 | market | For inspecting snacks properly. |
| `mitts-snowflake` | uncommon, 100 | market, season | Paws up. Paws warm. |
| `cape-reed-rain` | rare, 220 | market | Rain goes round it. Mostly. |

### 6.7 Palettes (slots a, b, c, d, e)

`driftwood` B08968 DDB892 7F5539 4A3426 F1E3CF · `kelp` 4F7F5B 86A873 C9B458 24452F DDEBC8 ·
`sand` E6CFA3 F3E4C2 C89F6B 6E5636 FFF6E0 · `coral` EE7F6D F7B09C C9503F 6B2A22 FFE3D8 ·
`pearl` D9D0EC EFEAF8 A996D6 4B3F6B FBF8FF · `storm` 6E8094 A9B7C6 3F5266 24303D E3EAF1 ·
`lantern` F4B942 FBE08A E0872B 6A4312 FFF4CC · `seaglass` 7CC6B2 B8E3D6 3F9C8A 1F5148 E9F8F2 ·
`moss` 7A9A4E A9C27A 54702F 2F3F1B E6F0CF · `ember` C8553D E89B6C 8F2D1F 4A1710 FBE1CF ·
`midnight` 2F3E63 5A6C9A F2C14E 141C33 C9D4F0 · `reed` C2B280 E0D6AE 8D7B45 4C4222 F6F1DA ·
`shellpink` E9B7B0 F6D9D2 C9837B 6A3B37 FFF1EE · `slate` 7B8589 AEB6B8 51595C 2A2F31 E6EAEB ·
`foam` CFE6EA EAF5F6 8FC1CB 2F5560 F8FDFD · `sunwarm` F2A65A F8D08B D9772B 6B3A12 FFF0D6.

Variant display names are the palette's name in title case ("Storm", "Seaglass").

### 6.8 Strings

All copy lives in `strings.ts`. Examples beyond those quoted above: toast "New: {item}" · ribbon "Yours" ·
ribbon on the sender's phone "From you" · wish full "Three wishes on the shelf. Swap one out?" · daily limit
"Three parcels today already. More room on the next tide." · pocket hint "Pocket's empty. Room for something."
· thanks labels "Paw squeeze", "Nose boop", "Happy spin", "Shell clink".

## 7. Rewards, notifications, activity-feed moments, stats tracked

- **Rewards.** The kit grants nothing. It only spends, with `rewards.spend({ feature: 'pet-goods-kit', reason:
  'pet.goods.buy', … })`. Giving, receiving, opening and thanking earn no Shells, Pearls or Bond XP, by design:
  kindness has no ledger and no payout. The kit reads `useWallet()` for display and works unchanged whether
  the platform keeps one purse for the couple (PLATFORM.md) or one per partner (meta overview).
- **Notifications** (all `notify.partner`, all with keys):
  - gift delivered now: kind `gift`, "Something's in your pocket", key `pet-goods-kit:gift:<giftId>`; the
    receiver's phone calls `notify.clear` when `PocketTray` first shows that gift (not when it is opened);
  - an ask: kind `info`, key `pet-goods-kit:ask:<askId>`, cleared when answered or withdrawn;
  - ask approved: kind `info`, "{item} is ours";
  - thanks: kind `info`.
  Never: reminders to open, "still waiting" notices, wish notifications, anything about timed or rainy-day
  parcels.
- **Activity feed.** One moment only: a completed Pearl-shelf purchase posts
  `activity.post({ text: 'brought home the Tandem Float', icon: '🪢', together: true, key:
  'pet-goods-kit:own:<ownedId>' })`. Shell purchases, grants, gifts, opens and wishes never post. Features that
  grant items post their own moments.
- **Stats.** None recorded through `stats`. Collection progress is derived from inventory by
  `useSetProgress`. There are no counts of gifts sent or received anywhere.

## 8. Juice and delight

- **New thing.** Toast with the art popping in (scale 0.6 → 1.08 → 1, 280 ms), `sfx.play('pop')`,
  `haptics.light()`. Rare and treasure items add `celebrate('stars')` once.
- **Buying.** Shells: `sfx.play('coin')`, `floatText('-45', priceTagEl)`. Pearls: `sfx.play('pearl')`,
  `celebrate('pearls')`. The art hops off the sheet toward the top of the screen.
- **Wrapping.** The chosen things shrink into the parcel; the tie draws itself (stroke-dash, 400 ms);
  `sfx.play('whoosh')` as it leaves. The sender's otter (`Otter` pose `carry`, face `cheeky`) appears on the
  confirmation line.
- **Pocket.** Parcels bob out of phase. A newly arrived one gives a single wobble and `haptics.tap()`.
- **Opening.** Tie loosens, lid lifts, things fan out with `sfx.play('flip')` each, then `sfx.play('success')`.
  The giver's `OtterAvatar` sits beside the note. Rainy-day parcels skip confetti and fanfare: a slow fade,
  `playOtterCall('purr')` at low volume.
- **Thanks.** Each button plays an otter call: purr, squeak, chuckle, chirp.
- **Decor life.** Lamps glow, hanging things sway, floats bob. Sound decor plays when tapped.
- **Stall.** The "coming round again" slot carries a small looped-arrow glyph and the caption "Back again".

## 9. Accessibility and settings

- Every `ItemArt` has an accessible name (`itemName`), or is `aria-hidden` when `decorative`.
- Rarity is a shape plus a text label, never colour alone. Affordability is text ("need 12 more"), never colour
  alone. Owned state is a labelled ribbon.
- `ItemCard` with `onPress` is one real `<button>`; hit areas are at least 44 px; visible focus rings.
- Reduced motion (`useReducedMotion()`): no bob, sway, glow or untie animation; the reveal is a 150 ms fade;
  `animate` is ignored.
- Sound and haptics go only through `@/core/fx`, so device preferences apply. Sound decor never plays by itself.
- `PocketTray` announces arrivals in a polite live region: "Something new in your pocket."
- `GiftReveal` works with a single tap; the press-and-hold untie is optional. The note is real text.
- Text scales to 200% without clipping: cards grow in height; names wrap to two lines.
- Art sits on a `bg-surface-2` plate so the fixed illustration palettes read in both themes; no palette uses
  pure black or pure white.
- Settings: the kit owns none. It reads the couple's `pet.pearlSpending` (4.6).

## 10. Acceptance checklist

1. `node scripts/check.mjs pet-goods-kit` is clean; every pure unit in section 11 has tests.
2. Catalog integrity test passes: ids unique, kebab-case, at most 36 chars; prices inside their rarity band;
   treasures, keepsakes, postcards and keepstones unpriced; every Pearl item is `duo`; every non-wearable has a
   recipe using known primitives, palettes and patterns; every set member exists; no banned word in any name or
   blurb; counts are at least 40 decor, 8 duo, 71 keepsakes, 8 postcards with 2 variants, 8 keepstones, 6 wraps.
3. Every wearable in the otter kit's `WEARABLES` resolves to an `ItemDef`; rows for missing wearables are
   dropped without an error.
4. `ItemArt` renders every catalog item and variant at 40 px and 160 px with no console errors, in both themes
   (checked on a gallery screenshot), and draws the bundle glyph for an unknown id.
5. `dailyStall` returns the same slots for the same inputs on repeated calls, 8 slots with roles 3 / 3 / 1 / 1,
   no repeated item, no unpriced or duo item, at most one rare per trio, at least one common among the six.
6. Changing `reshuffle` changes slots 1 to 7 and leaves slot 8 alone. With nothing owned, across
   `ROUND.length` consecutive days slot 8 shows every for-sale item exactly once.
7. With half the catalog marked fully owned, unowned items fill at least 75% of slots 1 to 6 over 200 days.
8. `pickUnowned` never returns a fully owned item, returns the same id for the same seed and inventory, falls
   back to an item with a free variant, and returns `null` when nothing is left.
9. Calling `grantItem` twice with the same `key`, or from two simulated phones at once, yields one document.
   A repeat grant without a key yields the next variant, then `fresh: false`.
10. Purchase: success moves the wallet once and yields a live document; `rewards.spend` returning false leaves
    no document; a simulated conflict returns `owned` and spends nothing; offline returns `offline`; a second
    decor copy needs `another: true`; a duo wearable yields two documents or none.
11. Crash recovery: a marker in phase `spent` finishes the purchase on next start; phase `intent` removes the
    held document; a stale held document of mine with no marker is removed after 10 minutes.
12. Ask-first: buying a Pearl item creates an ask and spends nothing; the partner's "Yes" spends once and
    creates the item; "Not now" spends nothing and sends no notification; an unknown mode behaves as ask-first.
13. Starter kit: each member and the Raft receive their starter things exactly once across reloads and across
    two devices; a starter thing that was gifted away is not re-created.
14. Wishes: a fourth wish is refused with `full`; the partner sees my wishes within about a second; buying the
    thing for myself removes the wish.
15. Gift limits: a fourth gift in one local day throws `daily-limit`; a Raft-owned, duo, in-use or
    received-as-gift item throws `not-giftable`; a 141-character note throws `note-too-long`.
16. **Two phones, gift now.** A buys the Anemone Cushion "as a gift for B" and sends it with a note. B gets one
    inbox item and a parcel in `PocketTray`; B's market shows no "Yours" ribbon on the cushion before opening.
    B opens it: the cushion and note appear. On A's phone nothing changes at any point after the send
    confirmation: same ribbon ("From you"), no state, no timestamp. B taps "Paw squeeze"; A gets one
    notification.
17. **Two phones, rainy day.** A sends a rainy-day parcel. B's phone shows nothing. B's host passes
    `active = true`; the parcel surfaces on B's phone with the quiet card. A's local data contains no pocket
    document and no change to the gift document. A second rainy-day parcel does not surface the same day.
18. **Two phones, stall.** With the same day, reshuffle index and cutoff, both phones render the same 8 slots.
    A buys slot 2: the wallet updates on both phones and the slots do not change.
19. A timed gift becomes visible in B's pocket at its time without a reload (timer), and is absent before it.
20. With four gifts due, `usePocket` returns three; opening one brings in the fourth.
21. Every world-kit destination has a `postcard-<id>` in `CATALOG`; every `voyage` keepsake's set is a world-kit
    destination id; no id contains `bristle-flats`.

## 11. Build notes

**Size.** L: about 2,300 lines of code plus about 600 lines of catalog and recipe data.

**Suggested files** (`src/kits/pet-goods-kit/`):

| Path | Contents |
|---|---|
| `index.ts`, `types.ts`, `strings.ts`, `README.md` | Public exports only; all public types (lands first so features compile); copy; API docs with examples |
| `catalog/decor.ts`, `keepsakes.ts`, `postcards.ts`, `keepstones.ts`, `wraps.ts`, `blankets.ts`, `wearables.ts`, `sets.ts`, `index.ts` | Rows as data; `index.ts` assembles `CATALOG`, joins `WEARABLES`, exports `findItems`, `priceOf`, `itemName` |
| `art/palettes.ts`, `patterns.tsx`, `primitives.tsx`, `special.tsx`, `recipes.ts`, `ItemArt.tsx`, `sound.ts` | Twelve primitives, card / parcel / weave renderers, recipes keyed by item id |
| `logic/ids.ts`, `visibility.ts`, `pick.ts`, `stall.ts`, `giftState.ts`, `wishRules.ts`, `buyRules.ts`, `color.ts` | Pure functions, no imports from `@/core/sdk` or services |
| `store/deps.ts`, `boot.ts`, `inventory.ts`, `purchase.ts`, `asks.ts`, `gifts.ts`, `wishes.ts` | Side effects behind an injectable `deps` object (`db`, `rewards`, `notify`, `activity`, `now`, `newId`, `storage`) |
| `ui/ItemCard.tsx`, `PriceTag.tsx`, `RarityDot.tsx`, `WishButton.tsx`, `BuySheet.tsx`, `GiftSheet.tsx`, `PocketTray.tsx`, `GiftReveal.tsx`, `AskCard.tsx`, `ItemToast.tsx` | Components |
| `testkit.ts` | In-memory two-client document store with private documents, `ifRev` and a fake wallet, for tests |

**Pure units that need unit tests.** `dailyStall` (determinism, composition, slot-8 cycle, weighting, tiny
catalogs), `weightedOrder`, `pickUnowned`, variant resolution in `grantItem`, document id builder and slug,
`visible`, gift `arrival` and `state`, rainy-day once-a-day rule, wish cap rules, purchase pre-check table,
default wearable row hash, `mix`, blanket row generator, catalog integrity. Flow tests on `testkit`: purchase
edge cases and recovery, ask lifecycle, the three two-phone scenarios in section 10.

**Two-phone browser run.** A kit has no route. If `scripts/play.mjs` accepts kit ids when this is built, ship
`e2e.play.mjs`; otherwise the browser scenarios run in `pet-market` and `pet-cove`, and this kit's proof is the
`testkit` flow tests plus a gallery screenshot of every item.

**Requests to file** (`docs/requests/pet-goods-kit--<topic>.md`), each with a local workaround already in the
spec:

1. Services: an idempotency `key` on `rewards.spend`, so recovery can retry instead of guessing (4.5).
2. Services: a non-hook reader for space settings, to drop the module-variable priming in 4.6.
3. Services: an uncapped refund path (`rewards.refund` or a cap-exempt reason), needed before refunds can ship.
4. (Settled) `pet-cove-kit` mirrors the effective mode into the space setting `pet.pearlSpending`.
5. (Settled) Wearable ids follow `pet-otter-kit`; the duo pairs are later.
6. (Settled) Destination ids follow `pet-world-kit` (6.2).
7. `pet-holt`: call `markInUse` when placing and storing, and tolerate a placement whose item changed owner.

**Risks.**

- Money and ownership are two systems. The claim, spend, confirm sequence closes every window except a crash
  in the instant after the spend resolves. Request 1 removes it.
- Timed and rainy-day parcels are hidden by the UI, not by the server. This is deliberate (5.2). Only open
  state is private, and that is the part the rules care about.
- The other kits' ids are proposals until their owners confirm; the overlay and default-row rules keep this kit
  working whatever they ship.
- Art volume: about 140 recipes. Keep recipes to data and resist one-off SVG; quality comes from the primitives.
- The meta domain also uses the word "keepsake" for saved cards (`@/core/keepsakes`). The two are unrelated; this
  kit does not use that facade in v1.

**v1.**

- Catalog with all rows in section 6, overlay for wearables, sets, `findItems`.
- Twelve primitives, three special renderers, sixteen palettes, recipes for every non-wearable, sound decor.
- Inventory, visibility, `grantItem` with keys, `pickUnowned`, starter kit, `markInUse`, `setMeta`.
- Purchase with claim, spend, confirm, recovery, Pearl modes and asks.
- Gifts: now, timed and rainy-day delivery, pocket of three, private open, optional thanks, daily limit.
- Wishes with the cap of three. Stall with ownership weighting and reshuffle index.
- Components: `ItemArt`, `ItemCard`, `PriceTag`, `RarityDot`, `WishButton`, `BuySheet`, `GiftSheet`,
  `PocketTray`, `GiftReveal`, `AskCard`.
- Variants as data and rendering for the listed subset: 10 decor with two tints, 12 keepsakes with one tint,
  postcard views.

If time runs short, cut in this order and say so in the README: the timed-delivery picker in `GiftSheet`
(keep now and rainy day), `AskCard` polish, keepsake tints, sound decor.

**Later.**

- Refunds: `refund(ownedId)` within 24 hours of `acquiredAt` for a document that has `paid`, is still owned by
  its buyer, has no `inUse` and no `wrappedIn`; returns the price through the uncapped refund path and deletes
  the document; `purchase` then starts returning `refundableUntil`.
- Wraps as collectible, ownable items, and a small wrap price.
- Variants for every item, wearable tints (needs a tint convention with the otter kit), and recolouring a
  piece in place.
- A larger catalog: destinations 9 to 17, Bristle Flats first (54 keepsakes, 9 postcards), cousin souvenir sets, season sets.
- Registering sets with the app-wide Logbook, kelp cuttings and co-made objects from the deferred list.

---

## Changes

Corrections made in review, for anyone who has already built from this file.

- **To do in code.** 6.3: add `postcard-cove-edge` (`pet-voyages` grants a postcard after every trip, and Cove's Edge is everyone's first trip; without it there is nothing to grant). `catalog/postcards.ts` needs the row and a motif.
- **To do in code.** 6.2 and 6.3: leave the seven `bristle-flats` items and their set out of `CATALOG` and `SETS`. Nothing in the world kit links to them.
- **To do in code.** 6.2: `cove-edge` has six keepsakes; `keep-tidy-kelp-knot` and `keep-horizon-glass` are new and need recipes. The keepsake total is 71.
- 6.6: wearable ids now match the otter kit (`hat-limpet`, `monocle-seaglass`, `mitts-snowflake`); 6.1: the two duo wearables are later. Code already matches.
- 3.1: `STAPLES` is part of the public API (already exported).
- 4.6: this kit reads only the space setting `pet.pearlSpending`; an ask whose purchase returns `owned` becomes `approved` (already so in `store/asks.ts`).
- 3.8: the voyage example used fields that do not exist on `Destination`; it now uses `VoyageStory`.
