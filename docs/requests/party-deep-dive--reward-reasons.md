# party-deep-dive → party-play-kit: a readable reason for rewards

**What.** `finishPlay` passes ids as the reward's `reason` (`src/kits/party-play-kit/finish.ts`, about lines 133 to
136). The shell shows that text to people, so finishing a dive toasts "+4 Shells. party.finish.standard" and
"+1 Pearl. party.pair".

**Why.** `reason` is a sentence for people elsewhere in the app ("Solved the daily", "Tucked an answer in"). Every
Sandbar game is affected. `us-tide-question--reward-reason.md` was the same finding for `us-common-kit`.

**Exact change.** Words instead of ids; the idempotency keys stay as they are:

```ts
'party.pair'           → 'First game together today'
'party.coop'           → 'Brilliant teamwork'
`party.finish.${tier}` → gameTitle(moduleId)          // "+4 Shells. Deep Dive"
```

`actions.test.ts` line 50 asserts the old text.

**Workaround in place.** None: this module never calls `rewards` itself.
