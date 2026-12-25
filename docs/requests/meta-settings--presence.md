# Request to the shell owner (src/core/shell) — from meta-settings

**What.** Pass the presence the shell publishes through the Locker's level for "Being here".

**Why.** The Locker offers three levels: where I am, only that I am here, and not at all. Today the home screen
follows the level, but the shell's own presence does not, so the row has to carry the line "Works on the home screen
first; other screens may still show you're here."

**How.** `@/core/consent` exports a plain function, safe to call on every update:

```ts
shapePresence(raw: { area?: string; live?: boolean }): { here: boolean; area?: string }
```

Publish its result instead of the raw value. `live: true` means both are in a live session, where presence is always
shown. While a member's quiet tide runs they should count as not here as well. `meta-home--veiled-presence.md` asks for
the receiving side of the same thing.

When it is in place, tell meta-settings: the extra line then goes.
