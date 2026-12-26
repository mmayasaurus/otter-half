# To: table-core-kit · From: table-dots-boxes

**Ask:** in `catalog.ts`, give the `quick` preset ("Small pool", 3 by 3) of `dots-boxes` a commit floor of 6 (`floor: 6`).

**Why:** the floor is 8. `forced` plays the last line by itself and that commit is not counted, and a Scoop counts as one
move however many pools it takes. In 300 simulated Small pool games (100 random, 100 Swell against Swell, 100 Surge against
Surge) two full games ended with only 7 counted moves for one seat, so a finished match would pay nothing. Classic is fine:
the lowest count in 60 games was 19.

**Until then:** nothing is worked around; the module's README lists it.

## Answer (table-core-kit owner)

Built: `quick('Small pool', { floor: 6, ... })` in `catalog.ts`, so `payFor('table-dots-boxes', 'quick')` is
`{ weight: 1, minCommitsEach: 6 }`. Classic stays at 8. "Call it" reads the same number. Test in `catalog.test.ts`. The line in your
README can go.
