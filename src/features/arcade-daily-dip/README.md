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
  `card:sealed`, `beach` and `rope`. Development builds only.

## Where things live

| Folder | What |
|---|---|
| `logic/` | Pure and unit-tested: day maths, dip state, ceremony facts, half scores, beach layout, log patches, lines, rope, catalog |
| `content/` | 78 reveal lines, shell per game, joint record labels, length notes |
| `hooks/` | Kit and SDK bindings. `useDip(day)` is the one view of a day that every screen uses |
| `art/`, `dip.css` | Inline SVG and its loops (never applied under reduced motion) |
| `sections/`, `screens/` | The UI |

Data: one private document per member, `arcade-daily-dip.log/<memberId>`, holding which reveals I opened and which days I
waved on, pruned to 14 days. Two synced settings: `arcade-daily-dip.revealStyle` and `arcade-daily-dip.openTogether`.
Everything else is read from `arcade-kit`.

## Deviations from the spec

- **Milestone post** reads "You two have dipped together on 25 days": `together: true` writes the subject itself.
  Only the newest milestone is handled on each visit.
- Shared lines name the couple in one fixed order, so both phones really read the same sentence.
- The games filter is a row of chips: the UI kit's segmented control is for two to four options.
- The Today card's shells stack when their columns get narrower than 7.5rem, so it follows text size as well as width.

## Known gaps

- The kit lists shoreline days of this calendar year and the last one, so from the third year the count and the oldest
  shells drop at New Year: `docs/requests/arcade-daily-dip--kit-daily-gaps.md`. Milestone rewards never pay twice.
- Joint record keys in `content/coopRecords.ts` come from the game specs. For games that are not built yet they are
  unproven; a key that turns out differently shows nothing rather than something wrong.
- The pair score is the kit's (`par` in its catalog). Bands are first estimates until the games have been played.

## Later (not built, by design)

Catch-up on yesterday's pool · winner picks tomorrow's game · weekend double dip · monthly shoreline postcards · captain's
call · self-calibrating par bands · pair score on each shell · last week's rope numbers · sharing a reveal in chat.
