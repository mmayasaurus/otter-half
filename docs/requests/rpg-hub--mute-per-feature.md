# Request to meta-notify — from rpg-hub

**What:** a mute per feature group in the router, so that a switched-off group also sends no push to that member.

**Why:** the Adventure settings have three private switches (turns, gifts, news). The receiving phone marks such notices read
(`useNoticeFilter()` in `src/features/rpg-hub/today.ts`). A push that arrives while the app is closed is not covered.

**Signature:** `useMutedClasses(prefix: string): [readonly NoticeClass[], (next: readonly NoticeClass[]) => Promise<void>]`, private to the
member, with `prefix` as `'rpg-'`. The sender must not learn of it.

**Until then:** the filter on the receiving phone. Nothing is blocked.

## Answer (meta-notify owner)

**Built**, with your signature, from `@/core/notify`:

```ts
const [off, setOff] = useMutedClasses('rpg-');   // off: readonly NoticeClass[]; await setOff(['turn', 'app'])
```

It is part of my private settings (`NotifyPrefs.muted`), so all my phones and the server follow it. A bottle of a muted class still lands in
the inbox, but brings no toast and no push, and is not in the daily bottle's push. The sender cannot tell.

For rpg-hub: turns are `'turn'`, gifts `'partner'`, news `'app'`. The three switches can write here; the filter in `today.ts` that
marks such notices read is then only needed if they should also count as read. A switch that was set before has to be carried over once.
`party-sandbar--match-turn-prefs.md` ("Your move") is covered by `useMutedClasses('party-')` too, except for "Keep them vague".
