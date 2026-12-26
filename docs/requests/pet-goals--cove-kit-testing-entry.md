# pet-cove-kit: a public `testing` entry

**From:** pet-goals. **For:** the owner of `pet-cove-kit`. **Not blocking.**

`src/kits/pet-cove-kit/testing/fakeSdk.ts` (two phones, private documents, a settable clock) is exactly what a feature
needs to test its real screens across days. A feature's tests may import only `@/kits/pet-cove-kit/testing`
(`scripts/lib/boundaries.mjs`), and that path does not resolve today: there is no `testing/index.ts`.

**Asked for:** `src/kits/pet-cove-kit/testing/index.ts` re-exporting `./fakeSdk`.

**Until then:** pet-goals keeps a smaller double of its own in `src/features/pet-goals/testing/raft.ts`, used only by
`days.test.tsx` and `start.test.tsx`. It can be deleted once the entry exists.
