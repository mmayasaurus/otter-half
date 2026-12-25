# The Daily Dip (`arcade-daily-dip`)

One tide pool a day, the same for both partners, one dip each. Results stay under clam shells until both are in, then
open together as one pair score. The page is also the arcade's front porch: open challenges, the weekly kelp rope, the
records wall and every game. Spec: `docs/specs/arcade/arcade-daily-dip.md`.

## Built

- Hub with every Today card state, unopened shells, yesterday's solo shell, Shoreline strip, challenges, Kelp Tug,
  records wall, games directory with filters, settings. `/challenges`, `/tug`, `/records`, `/games` open it in place.
- Reveal (`/reveal/:raftDay`): pair, solo, late, mixed-rules and unrated ceremonies, watch together, skip, replay.
- Shoreline (`/shoreline`): months of shells, milestone signs, a sheet per shell. Home widget.
- `/dev`: a test bench that submits dips through the kit. Development builds only.

## Where things live

| Folder | What |
|---|---|
| `logic/` | Pure and unit-tested: day maths, dip state, ceremony facts, pair score, beach layout, log patches, lines, rope, catalog |
| `content/` | Par bands, 78 reveal lines, shell per game, joint record labels, length notes |
| `hooks/` | Kit and SDK bindings. `useDip(day)` is the one view of a day that every screen uses |
| `art/`, `dip.css` | Inline SVG and its loops (never applied under reduced motion) |
| `sections/`, `screens/` | The UI |

Data: one private document per member, `arcade-daily-dip.log/<memberId>`, holding which reveals I opened and which days I
waved on, pruned to 14 days. Two synced settings: `arcade-daily-dip.revealStyle` and `arcade-daily-dip.openTogether`.
Everything else is read from `arcade-kit`.

## Deviations from the spec

- **No catch-up on yesterday's pool.** The kit closes a day at midnight, so the hub never offers one (spec section 11
  allows this). Late pairs still happen (time zones, dips made offline) and get the late reveal.
- **No weekly rope post from here.** The kit already posts a week wrap-up to the feed once; a second would repeat it.
- **Milestone post** reads "You two have dipped together on 25 days": `together: true` writes the subject itself.
  Only the newest milestone is handled on each visit.
- **"Today" is `useToday()`**, the same clock the kit reads; it re-renders at midnight and on return to the app.
- The pair score is the kit's when it supplies one, with the kit's band, so the reveal and the feed agree.
- Results from two different pools (`view.split`) read "Dipped" rather than putting unlike numbers side by side.
- Shared lines name the couple in one fixed order, so both phones really read the same sentence.
- The games filter is a row of chips: the UI kit's segmented control is for two to four options.
- The Today card's shells stack when their columns get narrower than 7.5rem, so it follows text size as well as width.

## Known gaps

- The kit's feed card shows the pair score before both have opened it, the Pearl is paid for late pairs too, and the
  kit's shoreline reaches back to last year only: `docs/requests/arcade-daily-dip--kit-daily-gaps.md`.
- Joint records are listed for the games whose specs exist. Hold Paws, Tidepool Drop, Bubble Reef, Glass Jars, Pup
  Parade and Cairn need their keys added to `content/coopRecords.ts`.
- Par bands are estimates taken from the spec; adjust `content/parBands.ts` when a game's scoring is final.

## Later (not built, by design)

Winner picks tomorrow's game · weekend double dip · monthly shoreline postcards · captain's call · self-calibrating par
bands · pair score on each shell · last week's rope numbers · sharing a reveal in chat.
