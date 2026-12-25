# Request to `meta-notify` — from meta-recap

**Please persist `gated: true` on a Wake item whose post carried `share`, and expose it on `FeedItem`.**

A recap must never quote or count an item about one partner's personal topic. `FeedItem` drops `share`, so the recap
cannot tell. Since a share level can be lowered after posting, the flag has to describe the post, not today's level.

**Workaround in place:** `deriveGated` in `src/kits/meta-recap/logic/privacy.ts` treats an item by one member whose
kind starts with `care.`, `goal.`, `habit.`, `play.solo` or `solo.` as gated. A gated post of any other kind is missed.

**When it lands:** `normaliseFeedItem` in `src/kits/meta-recap/sources.ts` becomes `gated: item.gated || deriveGated(...)`.
