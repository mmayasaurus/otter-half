# table-code-breaker — Code Breaker

Hide four sea things under four limpets for your partner; crack theirs from "snug" and "adrift" marks, whenever you like. Plus the
Tide's daily code, the same four for both. Spec: `docs/specs/table/table-code-breaker.md`.

## What is built (all of v1)

- **Rules** (`rules.ts`): Classic (best of three) and Single round, both people at once (`toMove: 'both'`), marks with twins, Head Start
  (free guesses), scoring and early end, log lines, move codes, why-not sentences. What a partner may see is decided in `viewFor` and
  `eventFor`: until I have finished a round I learn neither their guesses, nor how many, nor how it went.
- **The match** (`View.tsx`): hide (surprise, note), crack (copy a row, legend, limpets that shiver, the setter's otter), waiting
  (watch them guess live, or press and hold to peek at my own code), round card, both lanes at the end.
- **The Tide's daily code** (`Daily.tsx`, `/f/table-code-breaker/daily`): works alone and offline, resumes after a reload, sealed with
  the day until both are done, the Tide's own count, this week. Its door is in the lobby and on the waiting pane.
- Three feats, five rules pages, coach lines, letters on the sea things as a setting.

## Files

| File | What it holds |
|---|---|
| `feature.ts`, `App.tsx`, `def.ts` | manifest; route switch; wiring for the shell, coach, score lines |
| `rules.ts`, `solve.ts`, `tray.ts`, `daily.ts` | pure: engine; what still fits, sharpest guess, feats; the tray; the daily code and its documents |
| `useTray.ts` | keeps the tray in step with the shell's proposal (Undo, refused, held offline) |
| `usePlayback.ts` | plays one commit; what is said after a guess |
| `useDaily.ts` | the only file that calls platform services: results, draft, Shells, Pearl, feed, notification, tidying |
| `Crack.tsx`, `symbols.tsx` | plank, stack, marks, tray, keys, round card; the drawings |
| `View.tsx`, `Daily.tsx`, `Demo.tsx`, `settings.tsx` | the panes; the daily screen and door; rules-sheet boards; the letters switch |
| `content.ts` | every word, as data |
| `dev/demo.html` | every pane without the shell: `?only=crack,over`, `?letters=1`, `?both=1` (day and night, 720 px wide) |
| `*.test.ts(x)`, `e2e.play.mjs` | vectors, golden matches, leak tests, fuzz runs, the panes; two phones. `--unpaired`: the daily code offline |

## Things to know

- The tray belongs to a number of moves (`movesOf`). When that number changes the tray is empty by definition; a partner's move
  never changes it. So nothing has to be cleared after a commit.
- The round card opens because the view has one more complete round, not because of a `round` event: with both people at it the shell
  takes the partner's commits in without playing them.
- Playback must stay below the shell's watchdog (1.5 s + 0.35 s an event). A cracking guess takes about 1.7 s of its 2.2 s.
- Closed limpets carry nothing in the DOM. `data-sym` exists only on things the viewer may see.

## Where it differs from the spec

- **A moment for the code.** When I finish and my partner has not, the code stays face up with one line and **Carry on** before the next
  pane. The spec went straight on, which left no time to look, and a code that held could not have been shown at all.
- **At the very end** there is no separate round card before the result: the shell lays its result over the last round, which is there
  with chips after "Look at the board".
- `round` events also carry `held`, and `match` events carry `points`, because the log lines need them.
- **Extra files**: `useTray`, `usePlayback`, `useDaily`, `Demo`, `settings` keep the View readable.
- **A3 of the spec needs no request**: the shell already leaves out commits whose events are all hidden.
- The daily screen ends with "A new one washes in tomorrow."

## Known gaps

- Codes of a match sit in the shared document on the honour system, like in every hidden table game.
- A daily result finished offline shows at once; Shells and the sealed exchange follow when the phone is back.

## Later (not built)

No repeats and Five of eight (the engine has both and tests cover their basics; no preset, no drawings for turtle and urchin, no
two-row palette) · the Tide race · a notebook on the keys · one-phone mode · a home-screen item · couple habits.
