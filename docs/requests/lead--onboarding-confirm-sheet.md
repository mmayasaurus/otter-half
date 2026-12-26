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
