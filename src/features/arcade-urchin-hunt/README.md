# Urchin Hunt (`arcade-urchin-hunt`)

A sweeper for two. Numbers on a tide-pool floor say how many sleepy urchins touch a cell. Spec:
`docs/specs/arcade/arcade-urchin-hunt.md`. `RULES_VERSION = 1`.

## What is built

- **Solo pool** (`/solo`, `/solo/:size`): three sizes, each saved as it is played, with personal bests.
- **Quick Dip** (`/run`): seeded 10×10 against the clock; free, daily and challenge launches through `arcade-kit`.
- **Shared Pool** (`/pools`, `/pool/new/:size`, `/pool/:id`): an append-only log of moves, replayed on both phones;
  works offline, merges on reconnect, settles once.
- **The Hunt** (`/hunt`, `/hunt/m/:id`): the Match kit around our board, with two free openings, one sonar ping each,
  private notes, a recap of the other's turn and an alternating starter. The otter plays at three levels.
- `/m/:id` redirects to `/hunt/m/:id`, because the match kit's notifications link there.

## Where things are

| Folder | Holds |
|---|---|
| `logic/` | Rules, generator, no-guess solver, log replay, bot. Pure, no platform imports beyond the match kit's game type |
| `content/` | All copy, how-to steps |
| `data/` | Documents and hooks: saves, shared pools, settlement, hunts |
| `ui/` | `PoolBoard` (one canvas for all modes), `PoolPlay` (line, board, toolbar), art |
| `screens/` | One file per route |

Rules worth knowing before a change:

- A layout is never stored; it follows from `(spec, seed, first, gen)`. Golden tests pin it. Changing it means a new
  `RULES_VERSION`.
- Replay is order-independent for opened and ouched cells. Do not add ordering rules.
- Only the phone that wins the compare-and-set on `done` runs the shared effects (`data/settlePool.ts`). Each member's
  own Shells and stats are claimed by their own phone, by key, on `/pool/:id` or `/pools`.
- `PoolBoard` finds out what to animate by comparing views. Pass memoized `view` and `people`.

## Differences from the spec

- **Shared pools have their own frame** instead of `ArcadeShell`. The shell's pause and its "your score won't be kept"
  question do not fit a pool that persists and has no pause.
- **`settled` documents are not written.** Section 12 of the spec makes them optional; the kit's keys do the job.
- **Lobby icon**: the kit catalog still shows 🔎 where the spec says 🌊 (`docs/requests/arcade-urchin-hunt--catalog.md`).
- **Leaving a solo pool or a free Quick Dip asks nothing**: both are saved, so the shell's "won't be kept" would be untrue.
- **A saved dip with an ouch in it goes on under three ouches**, even if comfort was switched to choppy meanwhile;
  otherwise it would end the moment it is opened.
- **On phones narrower than 380 px** the HUD leaves out the comfort badge at the default level (rolling).
- **On short phones the Hunt board shrinks** to the height that is left. The canvas takes every touch, so rows under the
  toolbar could not be scrolled into view.
- **The Hunt words its own inbox items** (`notice` in `logic/hunt.ts`): they say what the other hunter found and left.
- **Two of the six result lines are kept for close hunts** (four urchins apart or less); "a close tide" is odd at 15 to 1.
- **The recap's sentence stays 1.5 s** before the second splash replaces it, a little longer than the pulses alone.

## Known gaps

- The "while you were away" count uses the highest log id seen. Moves a partner made offline that carry an older id than
  one already seen are on the board, but not counted or tinted.
- If the app dies between the compare-and-set and the shared effects, that pool's feed post, joint best and rope knot are
  lost (accepted in the spec). Each member's own Shells are not affected.

- With both hunters' sonar spent on a very short phone (640 px), the sonar caption can sit under the toolbar. The number
  is on the board's ring as well.

## Checking it

- `node scripts/check.mjs arcade-urchin-hunt`
- `node scripts/play.mjs arcade-urchin-hunt` (two phones, about seven minutes); with `--unpaired --theme dark --w 360 --h 640`
  for the not-yet-paired state.
- The same with `--file src/features/arcade-urchin-hunt/edges.play.mjs --w 360 --h 640`: the Hunt on a short phone, a pool the
  tide takes, one daily dip for two.

## Next

- Live cursors in the shared pool (channel `arcade-urchin-hunt.cursor`), a one-shot paw wave, hint reasons in words.

## Later

- Hex pools; split-view co-op where each sees half the numbers; cell-by-cell screen-reader and switch navigation; a
  magnifier while sliding; hunt variants (first to 8 on 8×10, team hunt against the bot); custom sizes and densities; a
  time-lapse card of a finished shared pool.
