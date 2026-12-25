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
