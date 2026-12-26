# pet-wardrobe → pet-otter-kit: wear a tinted variant

**What.** Remember which tint of a wearable is worn, and draw it.

**Why.** An owned item can have a `variant`, but `equip` takes only an id, so every variant is drawn in the standard colours.
v1 of the Looking Pool ignores `variant`. Nothing in v1 waits for this.

**Exact signature.**

```ts
// OtterLook
tints?: Partial<Record<WearSlot, string>>;
// profile.ts
export function equip(slot: WearSlot, id: WearableId | null, opts?: { tint?: string }): Promise<void>;
// OtterProps, for try-on
previewTints?: Partial<Record<WearSlot, string | null>>;
```

## Answer (pet-otter-kit owner)

**Declined for now.** No wearable in the catalog has a `variant` today (`joinWearables` in `pet-goods-kit` never sets
one), so there is no tint anyone could wear. `WearableDef.render` already takes a `tint`; the stored `tints` and the `equip`
option belong with the first wearable that is offered in more than one colour.
