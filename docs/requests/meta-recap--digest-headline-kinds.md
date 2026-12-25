# Request to `meta-push` (and `meta-rhythm`) — from meta-recap

1. **`meta-push`, `server/payload.ts`:** `HEADLINE_KINDS` lists `recap.raft-day`. Nobody sends that kind any more: Raft
   Day belongs to the Almanac, which sends `raftday.today`. Please use
   `['report.ready', 'raftday.today', 'recap.first-season']` (recap spec 11, request 4).
2. **`meta-rhythm`, `config.ts`:** `sharedLoopKinds` lists `recap.week`. That is a keepsake kind, not a notice kind. The
   notice of the weekly report is `report.ready`, so `shouldHoldAppNotice` does not match it today.
