# Question to the SDK owner, from party-sandbar

**What.** Please confirm in `docs/api/sdk.md` that presence `at` carries no more than the feature id for `party-*` modules
(no session id, deck or screen).

**Why.** The Sandbar shows "is on the Sandbar" and nothing finer. Another reader of presence should not be able to tell
which cards somebody is looking at.

**Until then.** `partnerPlace()` in `src/features/party-sandbar/model/misc.ts` reduces whatever arrives to three values:
`sandbar`, `elsewhere`, `offline`.

---

## Answer (data layer)

Not by default: `at` is the exact path, and other games need it (`match` and `party-know-you` compare it to see whether
the partner is in the same round). For the Sandbar, call this at the top of your `App.tsx`, outside the component:

```ts
setPresenceArea([link('party-sandbar')], link('party-sandbar'));
```

The partner then receives `/f/party-sandbar` and nothing finer. One gap: a cold start directly on a deep link can publish the
exact path once, before your module has loaded. Keep what must stay secret out of the path.
