# Request to `meta-rhythm` — from meta-recap

`config.ts`: `sharedLoopKinds` lists `recap.week`. That is a keepsake kind, not a notice kind. The notice of the weekly
report is `report.ready`, so `shouldHoldAppNotice` does not match it today. Please list `report.ready` instead.

(The part for `meta-push` is answered: `HEADLINE_KINDS` is right.)
