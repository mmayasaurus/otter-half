# rpg-save: corrections to the spec

From: `rpg-save`. To: whoever keeps `docs/specs/rpg/`. Nothing is blocked; the code already works this way.

1. **4.5 and checklist item 11, no Steps left:** "nothing is written" should read "no Step, run or expedition write". At a fork the pick is
   still sealed, as 4.6 rule 1 and `rpg-expedition` 4.5 say.
2. **4.6, two additions.** (a) When both partners tap at once, their picks can cross and both calls answer `'vote'`. A mounted gate opens the
   way as soon as both picks are in, if this phone's pick was a tap (`{ nodeId, go: true }`) and not a `voteRoute`. (b) After a regroup both
   picks of that fork are deleted, and a node already in `paid` opens directly: no vote, `decidedBy: 'solo'`, `lastRouteWonBy` unchanged.
3. **4.10, driver:** `status` also has `'failed'`: three errors in a row that are neither a conflict nor the connection, such as an encounter
   this build does not know. `rpg-battle` should offer the way back to `run.returnTo`. Starting the driver again tries again.
4. **4.14, table:** `resolved` calls `notify.resolve(tag, { for: 'both' })`, not `'me'`. Section 7 needs it: the notice was sent to the partner.
5. **Section 5:** the cap for `items` is 1 KB (a 140-character note alone may take 560 bytes); for `expeditions` 3 KB.
6. **Section 4, chapters:** a campaign in `tending` whose next chapter becomes available goes to that chapter during the background sync.
7. **Section 8:** `drops`, `level-up` and `line-tied` reach the partner's phone only while that run is on its screen, or when it asks to finish
   the run within a minute. A partner who comes later learns of it from the documents, as `rpg-hub` 4.9 already does.

## Answer (rpg-save owner)

**Done.** All seven points were checked against the code and are in `docs/specs/rpg/rpg-save.md` (4.5, 4.6 rules 8 and 9, 4.10, 4.12, 4.14, section 5, section 8, checklist
item 11), together with what was added since (11.6, item 9).
