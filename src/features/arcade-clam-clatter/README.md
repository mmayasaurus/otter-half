# Clam Clatter (`arcade-clam-clatter`)

Aim once, let go, and a cupful of pearls bounces through a wall of dozing clams. The wall steps one row closer after
every launch. No clock anywhere. Spec: `docs/specs/arcade/arcade-clam-clatter.md`.

## What is built

All of the spec's v1: Fifteen Launches (free, Daily Dip and challenge), Endless, the Shared Wall (one launch each, replay
of the partner's launch, chalk lines, mutual "Cover for me", finds, high-tide marks, coming ashore), the Windowsill with
the list of past walls, the three ways to aim, three comfort levels, both themes, calm effects.

| Where | What |
|---|---|
| `logic/` | Pure rules, no React: `sim` (one launch, fixed steps), `rows` (the wall generator), `run` (a launch applied to a state, solo runs), `turns` (the Shared Wall), `aim` (finger to aim, the aim line) |
| `data/store.ts` | Every document read and write, and the once-only effects around them. `data/clock.ts` is "now", movable in development |
| `view/stage.ts` | The playfield as a state machine: idle, windup, flying, advance, handover, shore. It plays launches, it never decides one |
| `view/Field.tsx` | Canvas, fingers, keys and the controls lying on top. `view/AimBar.tsx` is button mode |
| `view/draw.ts`, `view/art.tsx`, `view/effects.ts` | Brushes, still pictures, sound and haptics |
| `screens/` | `Lobby`, `Solo`, `Wall`, `Sill` |
| `content.ts` | Every word, the 24 finds, the caption lines |

The simulation, the wall generator and the packing of a wall are a wire contract: both phones and every stored replay
depend on them. Any change needs a `RULES_VERSION` bump. `sim.test.ts`, `rows.test.ts` and `run.test.ts` freeze the
vectors of spec 4.11, the golden game included.

## Worth knowing

- **Written down first, shown second.** `onLaunch` stores the launch and returns a plan; only then do pearls fly. Closing
  the app in mid-flight gives no second try. Numbers in the HUD wait for the pearls, so the score does not spoil them.
- **The stage holds its own picture.** A changed document never swaps the wall under flying pearls: `Field` takes a new
  `core` only while the stage is idle. The Wall screen shows the state *before* a partner's launch until it has been played.
- **`.seen`** is `{ wallNo, moveNo, ended? }`. `ended` was added to the spec's shape: bringing a wall ashore by hand does
  not raise `moveNo`, so the lobby could not tell a read end card from an unread one.
- **End of a wall.** The phone whose write ended it posts to the feed and sends the notice. Each phone, on its first look at
  the end card, submits the joint records, the rope, its Shells and its statistics (`settleWall`; everything is keyed). If
  the partner has already begun the next wall, the missed one still enters my statistics (`countWall`).
- **`window.__clamClatter`** exists in development builds only: state, a launch by number, and the movable clock.

## Differences from the spec

- Endless is in the arcade catalog, so it goes through `submitRun` and `ResultsScreen`. `ShoreCard` remains as the fallback
  that `endlessIsCatalogued()` chooses.
- `ArcadeShell` gets `saved`: a run is stored at every launch, so leaving asks nothing.
- No `CalmEffectsRow` and no `extra` on the results: the shell's pause sheet has the switch and the results already show
  `RunResult.detail`.
- The Shared Wall keeps a 44 px caption strip above the field and one 56 px row below it, so nothing jumps when the turn
  changes. Between them the field runs a little under scale 1 on a 360 x 640 phone.

## Later (spec 11.6)

- Special clams: splitters that release two pearls, armoured lids that open from one side only.
- A boss row every 25 rows.
- Live co-op with both otters aiming from opposite banks, and the partner's aim line shown live.
- A once-per-wall sandbag that holds the bottom row for one launch.
- Themed tides.
- A home-screen widget showing whose launch it is.
- Replaying the best clatter from the wall list.
