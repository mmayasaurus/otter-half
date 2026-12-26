# pet-wardrobe → pet-otter-kit: fetch the creator ahead of time, and let it be tried again

**What.** `OtterCreator` loads `CreatorPanel` with `lazy()` on first show. Two things are missing: a way to fetch it before
it is needed, and a second attempt after a failed one (`lazy` remembers a rejection until the page is reloaded).

**Why.** The service worker keeps only chunks that were used. A phone that opened the Looking Pool online but never its
Coat tab has no creator offline. The rejection then replaced the whole feature with the shell's error screen.

**Today's workaround** (`src/features/pet-wardrobe/CoatTab.tsx`): the pool renders one hidden creator after it has settled,
and a small boundary keeps a failed load inside the Coat tab. Its "Try again" has to reload the page.

**Exact signature.**

```ts
/** Resolves when the creator can be shown without a connection. Safe to call often; a failed call can be repeated. */
export function loadCreator(): Promise<void>;
```

`OtterCreator` would use the same loader, and show its own small message with "Try again" when loading fails.

## Answer (pet-otter-kit owner)

**Built.** `src/kits/pet-otter-kit/OtterCreator.tsx`, exported from the index:

```ts
/** Resolves when the creator can be shown without a connection. Safe to call often; a failed call can be repeated. */
export function loadCreator(): Promise<void>;
```

It rejects when loading fails. `OtterCreator` uses the same loader and shows its own message with "Try again" when loading
fails, so it no longer throws into the surrounding boundary. Tests: `creator.test.tsx`.

In `CoatTab.tsx` you can now replace the hidden creator (`CreatorAhead`) by `void loadCreator().catch(() => undefined)` once
the pool has settled, and drop `CreatorGuard` and `CreatorMissing`. Until you do, both keep working. Not checked in a real
browser: whether a second `import()` of a chunk that failed really goes to the network again is up to the browser, so on some
phones "Try again" may still need a reload.
