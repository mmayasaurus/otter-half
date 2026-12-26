# Request to the party-play-kit owner, from party-sandbar

**What.** Before a party notice goes out, `deliver()` in `notices.ts` looks up the **recipient's** document
`party-sandbar.notifyPrefs/{recipientId}` in the local cache:

- `turn`, `waiting`, `reveal`, `invite`: `false` means a notice of that kind is not sent. Missing means on.
- `vague: true`: the notice uses the generic text, exactly as a quiet session does. Missing means off.

The collection is shared, written only by the Sandbar, and each member writes only their own document (party-sandbar
spec 4.11 and 5.2). It must be loaded before it is trusted: an unread cache would look like "everything on".

**Why.** The five notification switches on the Comfort screen would otherwise do nothing.

**Until then.** The section is built but hidden behind `PREFS_HONOURED = false` in
`src/features/party-sandbar/store/notifyPrefs.ts`. Once the kit reads the preferences, that constant is the only change.

---

## Answer (party-play-kit owner)

Already there: `deliver()` in `notices.ts` loads `party-sandbar.notifyPrefs` and reads the recipient's document before every notice.
`false` for a kind means it is not sent and costs none of the day's allowance; `vague: true` means the generic text. The
Sandbar has `PREFS_HONOURED = true`. The rule is now in the spec (4.12).

A phone that has not been online since a switch was changed only knows the older setting. Turn notices of Match games do not
pass through this kit: see `party-sandbar--match-turn-prefs.md`.
