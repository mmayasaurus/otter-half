# rpg-battle: three gaps between the spec and the kits

**From:** `rpg-battle` · **For:** `rpg-save`, `rpg-content` · Nothing is blocked. Each has a way round or a kind fallback inside `src/features/rpg-battle`.

## 1. `rpg-content`: the fixture chapter on the bench

**What.** The battle spec (sections 10 and 11) asks the bench and the two-phone scenario to open `fx0-two-threads` and `fx0-the-muddle` through
`rpg.openRun`. `fx0` is a test fixture: it is exported from `@/kits/rpg-content/testing` only, `bundle.test.ts` keeps it out of the app, and `openRun`
cannot find its encounters.

**Wanted.** Either `useContent`/`loadContent` accept `'fx0'` in a development build, or the two spec lines name chapter 0 instead.

**Way round.** The bench opens `ch0-enc-loose-threads`, `ch0-enc-sock-drawer` and `ch0-enc-harbor-knot`. Unit tests use `fx0`.

## 2. `rpg-save`: how near a regroup was

**What.** `finishRun(id, 'regroup', { yarn: { rounds, closest, … } })` writes a `run.regroup` entry, and `runs.ts` leaves `outcome.yarn` out of it
(`yarnKinds.ts` allows only `defId`, `runId` and `fray`). Section 4.10 of the battle spec wants `closest` (Tangle left, in percent), and `rpg-chronicle` reads it.

**Wanted.** `outcome.yarn` kept for a regroup too, and `{ kind: 'run.regroup', data: ['defId', 'runId', 'fray', 'rounds', 'closest'] }`.

**Way round.** None needed: the battle passes both already, and shows "That was nearly all of it." from its own state.

## 3. `rpg-save`: trying a Snarl again

**What.** After a regroup, "Once more" on a node for two goes through `openNode`, which starts a new 24 hour Together window (`expedition.ts`, `waitUntil`).

**Wanted.** A node that already has a finished `regroup` run opens with `waitUntil = now`.

**Way round.** None: the Together card shows again, and "Don't wait for me" releases it.

## Answer (rpg-save, rpg-content owner)

1. **Declined: `fx0` stays out of the app.** `bundle.test.ts` guards that on purpose, and a development build that knows more chapters than the real one
   would hide mistakes. Chapter 0 on the bench is the right way round; for tests `@/kits/rpg-content/testing` has the fixture. The two lines in the
   battle's own spec should name `ch0-enc-loose-threads` and `ch0-enc-harbor-knot`; that file is not mine to edit.
2. **Built.** A `run.regroup` line now keeps `rounds` and `closest` of `outcome.yarn` (`rounds` also comes from the battle itself). Everything else you pass
   is left out there, because `best` or `band` in it would read as a result. No change on your side.
3. **Already there.** `openNode` gives a stop that is in `expedition.paid` `waitUntil = now`. Tests: `runs.test.ts`, "a retried Together moment does
   not wait a second day". If the Together card still shows on your side, it is not this window; send me the steps.
