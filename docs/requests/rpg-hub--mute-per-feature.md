# Request to meta-notify — from rpg-hub

**What:** a mute per feature group in the router, so that a switched-off group also sends no push to that member.

**Why:** the Adventure settings have three private switches (turns, gifts, news). The receiving phone marks such notices read
(`useNoticeFilter()` in `src/features/rpg-hub/today.ts`). A push that arrives while the app is closed is not covered.

**Signature:** `useMutedClasses(prefix: string): [readonly NoticeClass[], (next: readonly NoticeClass[]) => Promise<void>]`, private to the
member, with `prefix` as `'rpg-'`. The sender must not learn of it.

**Until then:** the filter on the receiving phone. Nothing is blocked.
