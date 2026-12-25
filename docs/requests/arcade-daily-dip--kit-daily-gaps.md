# arcade-kit: four small gaps between the kit's daily dip and the Daily Dip hub

From: `arcade-daily-dip` · To: `arcade-kit` · Blocking: nothing (the hub works without any of these)

1. **Yesterday's catch-up.** The hub's spec (sections 2, 3.1 C, 4.2) keeps yesterday's pool open for one more Raft
   day, for Shells. In the kit a phone voids its own side after midnight once the partner has dipped, and
   `useArcadeLaunch` answers `?daily=<yesterday>` with `past`. The hub therefore offers no catch-up row and shows
   yesterday as closed (`src/features/arcade-daily-dip/hooks/useDip.ts`, one line). If the kit ever accepts a dip
   for yesterday, tell the hub's owner: the state machine and the late reveal are already there.
2. **The feed card shows the pair score.** `feed.daily` posts the number and the tide band as soon as both dips are in,
   so a partner who has not opened the shells can read the result in the feed. The hub spec (section 7) asks for
   "and {partner} both dipped in {game}. The shells are open." with no score.
3. **`useShoreline` covers this year and last.** The beach is meant to only ever grow; a couple in their third year
   loses their first year's shells, and the count and milestones with them.
4. **`daily.both` pays the Pearl for any pair**, also when one entry has `onDay: false`. The hub's caption for such a day
   is "Late dips earn Shells, and the shell still lands on your beach." Either pay only when both are on-day, or say
   that late pairs earn it too and the caption will change.
