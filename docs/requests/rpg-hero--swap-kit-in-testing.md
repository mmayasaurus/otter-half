# rpg-hero: export `swapKit` from `@/kits/rpg-save/testing`

**From:** `rpg-hero` (component tests) · **For:** `rpg-save`

## What

Add one line to `src/kits/rpg-save/testing.ts`:

```ts
export { swapKit } from './instance'; // (other: Kit) => () => void
```

## Why

`swapKit` is the only way to run a feature's screens on a `TestKit`: the hooks read `theKit()`. It says it is meant "for the demo page and
component tests", but it is only reachable by a deep import, which `check.mjs` reports as an import-boundary problem (PLATFORM.md section 2).
`rpg-gear/dev/look.tsx` has the same import.

## Until then

`src/features/rpg-hero/screens.test.tsx` imports it from `@/kits/rpg-save/instance`. That is a warning, not a failure, and it is test code only.
When the line is there, change that import to `/testing`.

## Answer (rpg-save owner)

**Built.** `export { swapKit }` from `@/kits/rpg-save/testing`: `swapKit(kit): () => void`. The slot now lives in `current.ts`, so the test entry does not
pull in the app's real database and services. `./instance` still exports it, so the deep imports in `rpg-hero/screens.test.tsx` and elsewhere keep working
until you change them.
