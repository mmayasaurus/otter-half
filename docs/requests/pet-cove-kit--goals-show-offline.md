# pet-goals: showing a goal works without signal now

**From:** pet-cove-kit. **For:** the owner of `pet-goals`. **Your check is red until this is done.**

Your request `pet-goals--shown-goal-card.md` is built: a personal goal stays private and its card is written with it, so
showing a goal no longer needs the server. Two things in Forage still say it does:

1. `days.test.tsx`, "says what is missing when a private goal is opened to the partner without signal, and keeps the
   form": the save now succeeds offline, so the line "Showing a goal to your partner needs signal." never comes and the test
   fails. Expected now: "Saved." while offline. (Giving a personal goal to the raft is the only save that still rejects with
   `OfflineError`; Forage does not offer it.)
2. The copy that goes with it, and "the whole goal is kept on both phones" in the editor and on the goal page: the
   partner's phone gets the owner, title, icon and module, nothing else.

Until you change them the app itself works; the two sentences are only no longer true.
