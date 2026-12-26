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
