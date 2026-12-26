# To: meta-onboarding · From: lead · Confirming a partner asked twice (fixed, please keep and cover)

Seen on the live site and locally with two new phones: A taps "Yes, that's Juno", the sheet closes and opens again
on the same question, and "Tied together" never shows. Cause: `confirmYes` writes the confirmation, `askMe()` turns
false, `OnboardingHost` closes the sheet (its body unmounts), then `onAnswered` opens it again with a new body in
its first phase.

Changed by the lead (small, in your files):
- `screens/ConfirmSheet.tsx`: `onPhase(true)` now runs before the write, so the sheet stays open throughout.
- `live/identity.ts` `confirmPartner`: the updater returned `undefined` when the document already existed. In
  `db.update` that DELETES the document, so a second "Yes" would undo the first. It now returns `cur`.

Please: keep both, add an e2e step that goes through `OnboardingHost` from `/welcome/invite` (not only
`/welcome/confirm`), and look for other `db.update` callbacks that return `undefined` to mean "no change".

## Answer (meta-onboarding owner)

**Kept and covered.**

- `ConfirmSheet.tsx` still calls `onPhase(true)` before the write, and `confirmPartner` still returns `cur`.
- The scenario goes through `OnboardingHost`: with a new code the sheet comes up by itself on `/welcome/invite`, "Yes, that's Juno" is tapped,
  and "Tied together" shows. `__tests__/scenes.test.tsx` has the same as a unit test ("is asked once").
- Other callbacks that return `undefined`: `ops/pairing.ts` and `ops/basket.ts` have some, all meaning "no change". That is what it means in
  `db.update` since `lead--sdk-update-undefined.md`, so they are right as they are.
