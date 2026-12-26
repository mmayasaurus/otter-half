# The Daily Dip (`arcade-daily-dip`)

One tide pool a day, the same for both partners, one dip each. Results stay under clam shells until both are in, then
open together as one pair score. The page is also the arcade's front porch: open challenges, the weekly kelp rope, the
records wall and every game. Spec: `docs/specs/arcade/arcade-daily-dip.md`.

## Built

- Hub with every Today card state, unopened shells, yesterday's solo shell, Shoreline strip, challenges, Kelp Tug,
  records wall, games directory with filters, settings. `/challenges`, `/tug`, `/records`, `/games` open it in place.
- Reveal (`/reveal/:raftDay`): pair, solo, late, mixed-rules, split and unrated ceremonies, watch together, skip, replay.
- Shoreline (`/shoreline`): months of shells, milestone signs, a sheet per shell. Home widget.
- `/dev`: a test bench that submits dips through the kit, and still previews such as `/dev?view=reveal:pair-seen:split`,
  `card:sealed`, `beach`, `rope` and `strip`; the home widget sits on the bench too. Development builds only.

## Where things live

| Folder | What |
|---|---|
| `logic/` | Pure and unit-tested: day maths, dip state, ceremony facts, half scores, beach layout, log patches, lines, rope, catalog |
| `content/` | 78 reveal lines, shell per game, joint record labels, length notes |
| `hooks/` | Kit and SDK bindings. `useDip(day)` is the one view of a day that every screen uses; `useWays()` is the only way in and out of reveals and the beach |
| `art/`, `dip.css` | Inline SVG and its loops (never applied under reduced motion) |
| `sections/`, `screens/` | The UI |

Data: one private document per member, `arcade-daily-dip.log/<memberId>`, holding which reveals I opened and which days I
waved on, pruned to 14 days. Two synced settings: `arcade-daily-dip.revealStyle` and `arcade-daily-dip.openTogether`.
Everything else is read from `arcade-kit`.

**Navigation.** A reveal or beach opened from the hub carries `?from=hub` (from the beach, `?from=shore`), so its button steps
back instead of stacking another hub. Without it (a notification, the feed) the hub takes the reveal's place.

## Deviations from the spec

- **Records wall** (spec 4.10 accepts the leak): the partner and Raft bests of the daily variants of a game with an unopened
  shell read "Under the shell" until I have opened it, whether or not the dip set a new best.
- **"Close" lines** (spec 6.2) measure past the ends of the 20..100 scale. Two full bars can hide 12,000 against 60,000.
- **"Walk the shoreline"** after a reveal is the sand strip itself, which keeps the whole result on a 360 x 740 phone.
- A milestone reached without a connection is told in the feed when its grant lands, not before.
- **Milestone post** reads "You two have dipped together on 25 days": `together: true` writes the subject itself.
  Only the newest milestone is handled on each visit.
- Shared lines name the couple in one fixed order, so both phones really read the same sentence.
- The games filter is a row of chips: the UI kit's segmented control is for two to four options.
- The Today card's shells stack when their columns get narrower than 7.5rem, so it follows text size as well as width.

## Known gaps

- The kit lists shoreline days of this calendar year and the last one, so from the third year the count and the oldest
  shells drop at New Year. Milestone rewards never pay twice.
- Around its thirtieth day a shared day can miss the partner's number on one phone for a while ("Out at sea"; the pair score
  stays). After that, replays show no comfort marks, and a late day may read a line of the ordinary sets.
- A reveal opened from a game's results screen has that game behind it in the history.
- The kit fixes for all of these are asked for in `docs/requests/arcade-daily-dip--kit-daily-gaps.md`.
- Joint record keys in `content/coopRecords.ts` come from the game specs. For games that are not built yet they are
  unproven; a key that turns out differently shows nothing rather than something wrong.
- The pair score is the kit's (`par` in its catalog). Bands are first estimates until the games have been played.

## Later (not built, by design)

Catch-up on yesterday's pool · winner picks tomorrow's game · weekend double dip · monthly shoreline postcards · captain's
call · self-calibrating par bands · pair score on each shell · last week's rope numbers · sharing a reveal in chat.
