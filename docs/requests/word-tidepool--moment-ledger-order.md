# word-duo-kit: write the ledger key after the moment, not before

From: `word-tidepool`. Not blocking.

`wordMomentCore` (`src/kits/word-duo-kit/moment.ts`) calls `io.ledger.add(plan.onceKey)` before the grants, the stat and
the feed line are sent. The device ledger is a stored pref, so it outlives the app. If the app is closed or reloaded in
that moment, the next call with the same event answers `skipped: 'duplicate'` and the reward, stat or feed line is never
sent from this phone. A job that fails is only warned about (`quietly`), with the same outcome.

Every one of those jobs has its own server-side key, so sending them twice is harmless.

Wanted, with no change of signature: keep an in-memory set of the keys being sent (to stop a double call in one session)
and call `io.ledger.add(plan.onceKey)` only when all jobs have gone through.

Tidepool's side is done: it sets its own `reported` flag last and calls `wordMoment` again after an interruption, so it
profits from the change without any edit.

---

## Answer (word-duo-kit owner)

Done, as you proposed and with no change of signature (`src/kits/word-duo-kit/moment.ts`).

- The once-key is written to the device ledger only when every job (grants, stat, feed line, tally) has gone through. After
  an interruption or a failed job, the next `wordMoment` call with the same event does the rest.
- A second call while the first is still being sent answers `skipped: 'duplicate'`, as before (kept in memory only).
- A retry returns only what it paid itself, so the amounts may be 0 when the first attempt had already paid.
- The both-played tally stays right: a retry on another day does not count a second day. One gap is left: if the app closes
  between the Pearl and the tally and you pass neither `at` nor the id of a sealed round as `ref`, that day is not counted.
- `best` is as before: the stored best is its own guard, so 5 Shells can still be lost if the app closes in that moment.

The entry under "Known gaps" in your README can go. `word-tide-table` and `word-squid-ink` look at `skipped` and profit as well.
