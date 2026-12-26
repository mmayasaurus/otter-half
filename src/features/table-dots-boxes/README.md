# Dots and Boxes (`table-dots-boxes`)

Draw a line between two pebbles on the sand. Close the fourth side and the square fills: it is your tide pool, and you go
again. Built from `docs/specs/table/table-dots-boxes.md` on the four table kits.

## What is built

- **Match for two**, apart and together, and **practice against the Tide** at Ripple, Swell and Surge, also offline.
- Presets **Classic** (5 by 5) and **Small pool** (3 by 3); "Board size" in Our Rules.
- Compulsory extra move, double closure, and **Scoop**: one tap that takes every pool that can be had right now. It is one
  commit, one Undo and one step in Catch-up, and equals drawing the same lines one by one.
- **Residents**: eight common and four rare creatures that live in some pools. They depend on the match's seed only, show
  once the pool is claimed, and are worth nothing.
- Four rules pages with small boards that play once, coach lines for learners, the Tide's hint on the board, three feats.

| File | Contents |
|---|---|
| `rules.ts` | The engine: topology, moves, Scoop plan, residents, feats, `applyEvent`. No React. |
| `bot.ts`, `bot.worker.ts` | The Tide. Exact for the last twelve lines at Surge, before that chains and loops. |
| `content.ts`, `coach.ts` | Every sentence, presets, rules pages with their demo scripts; which coach line applies. |
| `View.tsx`, `useRuns.ts`, `pools.css` | The board: playback, previews, overlay, Scoop row. |
| `Residents.tsx`, `Demo.tsx` | The twelve drawings; the boards on the rules pages. |
| `def.tsx`, `App.tsx`, `feature.ts` | Wiring. `def.tsx` holds the only `new Worker`. |
| `testing.ts` | Golden games and random positions, for tests only. |

The module writes nothing itself. Saving, notices, rewards, the feed and the head-to-head are the table kits' work.

## Different from the spec, and why

- The `line` event also carries the board size (`n`), without which an outer line cannot be named, and `final` on the last
  line, so that the log does not say "and goes again" when nothing is left.
- The long-run feat reads "13 pools claimed in one go." without a name: the shell gives `feats` no names.
- The lobby shows the shell's own empty state. There is no slot in the def for "Smooth sand, no lines yet."
- Where the kit names a square for screen readers it says "box"; everything we write says "pool" (spec, section 9).
- The spec names "the learner's dots" without saying what they are. We draw a small dot on each line that would close a pool
  now, on your own go, while the shell still counts you as a learner.
- The rules demos play through once and then rest. `EdgeGrid` makes its own sounds, and a loop would never be quiet.
- The first "Yours! Go again." is once per match **per visit**; a reload may say it once more.
- A line held while the phone is offline stays put, but tapping another line is a change of mind: the new one becomes the
  preview and wants its own Play. That is the shell's rule; there is never more than one line waiting.
- Residents use fixed colours, like the boards they sit on, which look the same in both app themes.
- `coach.ts`, `Demo.tsx` and `useRuns.ts` are files of their own; `def` is a `.tsx` because the demos are components.

## Known gaps

- **The reward floor.** A match pays when each side made 8 moves. The kit plays a forced last line by itself and does not
  count it, and a Scoop counts as one, so a full Small pool game can end with 7 for one side: 2 of 300 simulated games.
  Request: `docs/requests/table-dots-boxes--commit-floor.md`.
- At 360 by 640 the shell's two offline bars together cover the lower edge of the Scoop row while a move is held.
- `pools.css` hides the app's focus outline on the grid's hit buttons, which draw their own ring. It can go once the board
  kit does that: `docs/requests/table-dots-boxes--edge-focus.md`.
- Not tried on a real phone: thumbs on the 43 px diamonds, the sound of a long Scoop, Surge's thinking time (84 ms at most
  per move in simulation on the build machine).

## Later, in this order

1. The border-drawn preset (`border` works in the engine and is tested; nothing offers it).
2. Big pool, 6 by 6 (engine tested; needs a `cellPx` per match so that it always previews, and words for a draw).
3. The two of you against the Tide.
4. A coach that counts long runs.
5. A notebook of residents you have both met, and a replay of finished matches.
