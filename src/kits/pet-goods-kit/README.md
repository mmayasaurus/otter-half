# Goods Kit (`pet-goods-kit`)

Every thing in the Cove: the catalog and its art, who owns what, buying, asking first, parcels, wishes and the daily
stall. Spec: `docs/specs/pet/pet-goods-kit.md`. Import from `@/kits/pet-goods-kit` only.

Demo: `http://127.0.0.1:5173/src/kits/pet-goods-kit/dev/demo.html` (`?view=cards|art|live`, `?only=decor&size=40`;
`live` needs a signed-in Raft). Two phones: `node scripts/play.mjs pet-goods-kit`.

## Quick start

```tsx
import { BuySheet, ItemCard, PriceTag, useDailyStall, useOwnership } from '@/kits/pet-goods-kit';

const slots = useDailyStall({ reshuffle, cutoff: openedAt });      // the same eight slots on both phones
<ItemCard itemId={s.itemId} variant={s.variant} owned={own.mine || own.raft} onPress={() => setBuying(s)}
          footer={<PriceTag price={s.price} affordable={(s.price.shells ?? 0) <= wallet.shells} />} />
{buying && <BuySheet itemId={buying.itemId} variant={buying.variant} open onClose={() => setBuying(null)}
                     ctx={{ feature: 'pet-market', link: link('pet-market') }} />}
```

```ts
// One find per voyage, no duplicates, safe when both phones process the return.
const pick = pickUnowned(pool, voyage.seed);            // store the pick in your own document first
if (pick) await grantItem(pick, { to: 'raft', via: 'voyage', key: `voyage:${voyage.id}:find`, meta: { from: placeId } });
```

## API

### Catalog (static, no session needed)

| | |
| --- | --- |
| `CATALOG`, `getItem(id)`, `findItems({ kind?, set?, source?, zone?, rarity?, forSale? })` | `findItems` returns a list sorted by id |
| `pearlShelf()` | Pearl things, cheapest first |
| `itemName(id, variant?, meta?)`, `priceOf(id)` | unknown id: "A wrapped something" / `undefined` |
| `SETS`, `STARTER_KIT`, `STAPLES`, `DEFAULT_WRAP`, `PRICE_BANDS` | |

### Things people own

| | |
| --- | --- |
| `goodsReady(): Promise<void>`, `useGoodsReady(): boolean` | collections loaded, interrupted purchase settled, starter kit handed out. Rejects while signed out |
| `useInventory({ kind?, owner?, set? }?)`, `groupByItem(items)`, `useSetProgress(setId?)` | |
| `useOwnership(id, variant?) → { mine, theirs, raft, copies }`, `owns(id, who?, variant?)`, `getOwned(ownedId)` | |
| `grantItem(id, { to, via, key?, variant?, meta?, quiet? }) → { …item, fresh }` | same `key` = same thing, once; a repeat without a key turns into the next tint, then `fresh: false`. Works offline (see Inside); waits four seconds for the server at most |
| `pickUnowned(pool, seed, { for? }?) → id \| null` | steady per seed; `null` when there is nothing new left |
| `setMeta(ownedId, patch)`, `markInUse(ownedId, tag \| null)` | reject with `not-yours` for an id that does not exist |
| `ensureStarterKit()`, `showItemToast(owned)` | both run by themselves; exported for special cases |

### Buying, asking, stall

| | |
| --- | --- |
| `purchase(id, { variant?, for?, another?, feature?, link? }?) → BuyResult` | never throws for the expected cases: `{ ok: false, reason: 'funds' \| 'owned' \| 'needs-partner-ok' \| 'offline' \| 'not-for-sale' \| 'unpaired', askId? }` |
| `usePearlMode()` (reads the couple's `pet.pearlSpending`, which `pet-cove-kit` writes), `useAsks() → { incoming, outgoing }`, `answerAsk(id, 'yes' \| 'not-now', ctx?)`, `withdrawAsk(id)` | `needs-partner-ok` without an `askId` means three asks are open already |
| `dailyStall(day, raftSeed, { reshuffle?, owned? }?)`, `useDailyStall({ day?, reshuffle?, cutoff? }?)`, `useStallOwnership(cutoff?)`, `stallCutoff(day)` | pass the same `cutoff` on both phones, so a purchase does not reshape today's stall |

### Parcels and wishes

| | |
| --- | --- |
| `sendGift({ to, ownedIds, note?, wrap?, deliver, ref? }, ctx?) → Gift` | throws `GoodsError` with `code`: `unpaired`, `too-many`, `not-yours`, `not-giftable`, `note-too-long`, `bad-time`, `daily-limit`, `unknown-item` |
| `useGiftable()`, `useStash()`, `unstash(ownedId)`, `giftsLeftToday()` | the stash holds things bought to give |
| `usePocket()`, `openGift(id)`, `thankGift(id, kind, ctx?)`, `useRainyDayRelease(active)` | |
| `useWishes(memberId)`, `toggleWish(id) → { wished, full? }` | |
| `useSwappableWishes()` | my wishes that make room when taken off; use this for a "swap one out" list, not `useWishes` |

### Components

`ItemArt`, `ItemCard`, `PriceTag`, `RarityDot`, `WishButton`, `BuySheet`, `GiftSheet`, `PocketTray`, `GiftReveal`,
`AskCard`; plus `playItemSound(id)` for decor that makes a sound. Props are typed in `types.ts`.

- `ItemArt` extras: `fit="cells"` crops decor to its `w : h` footprint at `size` px wide, with the edge that touches
  the room flush; `wearSeed={ownedId}` gives each keepstone its own marks.
- `BuySheet` calls `onDone(result)` and then `onClose()` once the thing is home. For a gift it first moves on to its own
  `GiftSheet`, so keep it mounted until `onClose`.
- `PocketTray` without `onOpen` opens its own `GiftReveal`, and clears the inbox item of every parcel it shows.
- `GiftSheet`: use `giftRef` for the caller's reference (`ref` works too).

## Data

| Collection | Id | Shape |
| --- | --- | --- |
| `pet-goods-kit.owned` | `g.<owner>.<item>…` granted or one of a kind · `p.<id>` bought copies · `k.…` keyed one-offs | `{ itemId, owner, acquiredAt, via, variant?, key?, meta?, inUse?, stash?, pair?, paid?, payKey?, hold?, giftedBy?, note?, wrappedIn?, origVia?, since? }` |
| `pet-goods-kit.gifts` | new id | `{ from, to, ownedIds, wrap, deliver, sentAt, note?, ref?, thanks? }` |
| `pet-goods-kit.pocket` | gift id, **private to the receiver** | `{ arrivedAt, openedAt?, trigger }` |
| `pet-goods-kit.wishes` | `<member>.<item>` | `{ by, itemId, at, grantedBy?, grantedAt? }` |
| `pet-goods-kit.asks` | new id | `{ by, itemId, variant?, for, pearls, at, state, stateBy?, stateAt?, ownedIds? }` |
| `pet-goods-kit.flags` | starter flags | `{ at }` |

Do not read these from a feature. A held document (`hold`) is a purchase in flight and an unopened parcel is a surprise;
the hooks hide both. `since` on a thing that was given is when it first came aboard.

On the device (`localStorage`): `pet-goods-kit.pending`, the purchase under way, and `pet-goods-kit.grants`, things handed
out here that the server has not confirmed yet.

## Do and don't

- Do give every event grant a `key`, and always for `multi` things (`blanket-loom`).
- Do call `markInUse` when a thing is placed or put away: things in use cannot be wrapped.
- Don't tell a sender anything after sending. `Gift.state` is `'sent'` for them, for good.
- Don't put a control inside `ItemCard`'s `footer` or `badge` when it has `onPress`: the card is one button.
- Don't check for a worn wearable through `sendGift`: it cannot know. `GiftSheet` takes it off first; if you build your
  own flow, call `equip(slot, null)` before sending.

## Inside

`logic/` is pure. `store/` runs the flows over one injected object (`store/deps.ts`); `store/live.ts` binds it to the
app, `testkit.ts` to an in-memory server with two phones, which is what `tests/flows.test.ts` and `tests/late.test.ts` drive.

A purchase claims the document first (held, invisible), then spends, then lifts the hold, with a marker in
`localStorage`. Every attempt pays under its own key (in the marker and on the document as `payKey`), so an attempt that
was cut short can be settled exactly: `goodsReady()` finishes one that was noted down as paid, and undoes any other,
asking the wallet for that key's money back before the claim goes. The same happens when the claim or the till gets no
answer. It needs a signal; until then the claim stays held, the kit tries again when the signal returns (and every five
seconds while there seems to be one), and the next purchase says `offline`. My own holds are swept the same way after ten
minutes, from any of my devices.

A claim that meets somebody else's: when that purchase finishes within three seconds the answer is `owned`; when it is
still under way, `offline`; when it is older than ten minutes it was left behind, so it is undone (its Pearls or Shells go
back to the purse) and the new one goes ahead.

A grant only ever creates: it is written as "this must not exist yet", because both phones hand out the same loot and a
late one must not take back a thing that was given away. Without an answer it waits in `pet-goods-kit.grants` and is laid
over the synced list, so it is visible and usable at once; `setMeta` and `markInUse` are kept with it. It cannot be wrapped
until it is confirmed. If the thing turns out to exist already, that one counts.

All words are in `strings.ts`: `STRINGS` is the flat table the copy lint reads, `S` fills in names and numbers. Lint it with
`./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts -t src/kits/pet-goods-kit/`.

## Deviations from the spec

- **Starter kit** is written with "the flag must not exist yet" rather than as a plain batch. Offline, a phone only knows
  its cache; a plain write could have taken back a starter thing that was given away. It is handed out as soon as
  there is a signal.
- **`owns()` and the "already have it" checks ignore my stash**, so buying a hat to give does not stop me from buying
  one for myself.
- **`BuySheet` after 8 seconds** can be closed and says it is still on its way. It does not show "Nothing was spent",
  because at that moment nobody knows.
- With three choices the `BuySheet` says "For {partner}" instead of "A gift for {partner}", which was cut off on a phone.
- An ask for something that is already being asked about returns the existing ask, whoever sent it. An ask for a
  one-of-a-kind thing that is here by now disappears, and buying the thing outright marks its asks as approved.
- The stall counts a thing that was given away today for the giver until tomorrow, so wrapping a present does not change
  what is for sale.
- The "swap one out" sheet lists only wishes that make room. (My own list can hold a fourth, on its way in a parcel.)
- Wording that the copy lint does not allow was changed: an ask is announced as "{name} picked out …", mine reads "A yes
  from {name} brings it home.", and a thank-you says "For the parcel." in its second line.
- Long grant keys are shortened with a hash, so two of them cannot collide in the document id.
- The seven welcome gifts have the source `welcome` and no set: a member receives one of the six from the basket and could
  never complete one. `meta-onboarding` grants them (`docs/requests/meta-onboarding--welcome-gifts.md`).
- More than the spec lists: the source `build`, two extra shapes in the art set, `fit`, `wearSeed`, `giftRef`.
- A held lantern and a hanging one are both called "Bulb Lantern": the first name is the otter kit's.

## Not in v1

Bristle Flats is written but not in the catalog (`later/bristleFlats.ts`): everything in `CATALOG` can be had today.

Later (spec): the two duo wearables, paid wraps, refunds, recall, trading.
