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
