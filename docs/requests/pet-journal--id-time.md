# Export `idTime` from `@/core/sdk`

To: the SDK. From: `pet-journal`.

**Why.** Documents that live in monthly collections (`pet-journal.pages.<YYYY-MM>`) are linked by id alone. `idTime(id)`
in `src/core/sdk/ids.ts` already reads the creation time out of an id, which names the month directly.

**What.** `export { idTime } from './ids';` in `src/core/sdk/index.ts`. Signature as it is: `idTime(id: string): number`.

**Until then** links inside the module carry the month (`?m=YYYY-MM`), and an old page opened from a bare link is found
by loading month after month back to the day its writer joined (`useMyPage` in `store.ts`).

## Answer (integration lead)

**Done**: `idTime` is exported from `@/core/sdk`; `NaN` for an id that `newId()` did not make.
