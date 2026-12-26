# rpg-battle: Untanglings

Co-op battles of the Adventure. Two Tenders plan in secret, seal, and both plans open together. Spec: `docs/specs/rpg/rpg-battle.md`.

| Path | Screen |
|---|---|
| `/f/rpg-battle/r/{runId}` | the fight, every phase on one route |
| `/f/rpg-battle` | goes to the open fight of the expedition, else "No untangling open" |
| `/f/rpg-battle/bench` | development builds only: sign two Tenders on, open real fights, an expedition with three Tether; `/bench/regroup` shows the regroup scene |

Not a hub tile. Other modules open it with `rpgLinks.run(run)`; it goes back to `run.returnTo`.

## How it is put together

- `App.tsx` routes. `Fight.tsx` asks the kits and hands plain values down.
- `logic/` is pure and tested: `phase` (what is on), `plan` (the draft), `preview` and `order` (what a move will do), `splice`, `knots`, `rewind` (the
  board before an exchange, from the board after it), `reveal`, `notable`, `director` (events to a timetable), `beat` (timetable to a picture), `finish`
  (tallies, Yarn, bundle), `hints`, `lessons`.
- `hooks/` hold state: `useDraft`, `usePlanView`, `useSignals`, `useLive`, `useExchange`, `useShow` (playback and its sound), `usePlayer` (one clock),
  `useFights`, `useFinish`, `useLessons`, `useOnceMore`.
- `stage/`, `phases/`, `parts/` draw. `strings.ts` has every sentence; `strings.test.ts` lints all of them.
- The rules, the numbers and the sealed plans belong to `rpg-engine` and `rpg-save`. Nothing here computes an outcome.

## Data

| Collection | Id | What |
|---|---|---|
| `rpg-battle.signals` | `{runId}.{memberId}` | the Signals, and which half of a Splice in which round. Never a move, never a target |
| `rpg-battle.fights` | `{runId}` | one tally per exchange, and the first completion of a Splice |
| `rpg-battle.seen` | member | lesson cards read |

On this phone only: `rpg-battle.speed`, `rpg-battle.introSeen` (last 20 runs), `rpg-battle.lastPlan`.

## Tests

`logic/*.test.ts` play whole fights against the `fx0` fixture and the real content. `App.test.tsx` runs the real screens and kits over one store in memory
(`testing/raft.ts`): with Fray, sealed on two phones in turn, offline, a Splice, a regroup and a Snarl for two. `e2e.play.mjs` is the two-phone scenario.

## Different from the spec, and why

- The bench and the scenario open chapter 0 (`ch0-enc-loose-threads`, `ch0-enc-sock-drawer`, `ch0-enc-harbor-knot`) and not `fx0`: the fixture chapter does
  not ship and `openRun` cannot find it. See `docs/requests/rpg-battle--spec-corrections.md`.
- `closest` is passed to `finishRun` on a regroup, and `rpg-save` drops it (same request).
- When both halves of a Splice are the same, the line is "Both of you held out the same half. Very polite. Nobody finished." The events do not say which
  half it was.
- The weather and the day sit at the top left of the stage: the heroes stand at the bottom left.

- A lesson card stands under the moves, not over them: on a small phone it pushed the moves off the screen.
- The stage grows while a round is played and shrinks on the summary, so that each phase has the room it needs.

## Known gaps

- Three of the small delights of section 8 are not there: the hum of an idle Snarl (the kits have no sound that loops), a settled Limpet that stays
  on its hero until the summary closes, and Loose Ends that look unsure when the one they are after Guards.
- "Once more" on a Snarl for two shows the Together card again with a new wait (same request, point 3). "Don't wait for me" releases it.
- `/bench/regroup` is the regroup scene with made-up words, for looking at. The real way there is covered by `App.test.tsx`.

## Later (out of scope in version 1)

Quick emotes on the stage, more playback speeds and going on by itself, a finished fight as a replay, a "what if" button, a Splice card to share,
withdrawing as a choice of its own, a photo pose after a Snarl, a spoken log. Nothing on screen mentions them.
