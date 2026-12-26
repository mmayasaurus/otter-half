# Same Wave (`party-same-wave`)

Two co-op games about thinking alike, for two phones, in the same room or hours apart. Spec: `docs/specs/party/party-same-wave.md`.

- **Buoy.** A line runs between two phrases and a buoy hides somewhere on it. One of you sees it and writes a clue of up
  to five words, the other one puts a flag where the clue points. The closer, the more points (4, 3, 2 or 0).
- **Echo.** Five seed words, up to three associations each. Words you both wrote are echoes.

## What is built

- **Whenever-play.** Clues are sealed first, markers second; whoever seals second moves straight on. Drafts survive a
  reload. Clues and markers can be taken back until the other one has sealed too.
- **Live play.** One line at a time: the giver watches the other's marker move and both see the same reveal on lock-in.
  "Skip ahead" keeps a run going when the other one has left. Nothing waits for a channel message.
- **Warm-up.** Three of Barnacle's clues, alone and offline, with a personal best.
- **Bottles.** Your own lines; unsigned until their reveal.
- **Lobby** with waiting stack, banking limit, taking back, packs, comfort, shared totals; **history** with read-only
  summaries; **quick start and Moonpath** through `/go/:blob`.
- **Content.** 150 lines in three packs, 300 seeds, 60 warm-ups, captions and follow-ups. All original, linted in
  `content/content.test.ts`. Ids are never renumbered or reused.

## Where things are

| Folder | What |
|---|---|
| `logic/` | Pure rules: hidden positions, clue lint, scoring, word matching, the two view state machines, texts, totals |
| `hooks/` | Documents and kits to plain data: `useBuoy`, `useWaveSessions`, `useCreate`, `useFinish`, `useLiveLink`, `useViews`, `useLater` |
| `components/` | `BuoyLine` (every drawing of the line), step buttons, waiting views |
| `screens/` | One file per view; `BuoySessionView` and `EchoSessionView` decide which one is on |
| `dev/` | More two-phone scenarios, run by hand with `--file` |

`logic/targets.ts` is the only door to the hidden positions. Screens get them through `visibleTarget`, so a guesser's
phone does not draw a buoy before it may. The position can be worked out from the session's seed: this is on trust, by spec.

## Decisions that differ from the spec, and why

- **`null` in drafts and live markers is boxed** (`[null]`). A merge patch removes keys set to `null`, and a passed line
  has to be told apart from an untouched one. Sealed sheets are stored exactly as specified.
- **The line in a reveal sits above `RevealStage`,** because the stage has no slot for children (spec 11.4 allows for it).
  The buoy starts to rise in the frame the stage pops.
- **"Finished" alone does not move a run to the past.** If the other one has finished and I have not seen the reveal, it
  stays under "ready to pop" for me.
- **The last reveal is reported to play-kit after the finish,** so whoever leaves in between finds it again. On a slow
  phone, going back within that moment shows the run as ready to pop once more; opening it leads to the summary.
- **Bottles use deck-kit's editor:** its fields hold 30 characters (spec: 32), its button reads "Cork it",
  and the line is drawn once it is corked, not while it is typed. See `docs/requests/party-same-wave--bottle-form-copy.md`.
- **History shows what play-kit keeps:** up to 20 recent sessions (spec: 30). The shared totals are kept for good.
- **The new-run sheet closes to the lobby** when the bank is full, with a line of copy.

## Later (spec 11.6)

A daily line; clues drawn from your own lists and memories; "Same thing!" links for leftover Echo words; Flash Echo with
an optional calm timer; bottles for Echo seeds; replaying an old line; pinning a favourite clue to the keepsake shelf; more
lines (to 250) and seeds (to 500); a home-screen widget.

## Checks

```
node scripts/check.mjs party-same-wave
node scripts/play.mjs party-same-wave
node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/apart.play.mjs    # offline, banking, passes, once-only pay
node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/live.play.mjs     # Moonpath, skip ahead, a late fence
node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/bottle.play.mjs   # a bottle from cork to signature
node scripts/play.mjs party-same-wave --w 360 --theme dark --file src/features/party-same-wave/dev/alone.play.mjs
```
