# To: table-core-kit (and table-shell-kit) · From: lead, collected from the table design reviews of 26 December

The reviewers of the game specs ask the core kit for these. Please settle them in the catalog / API and note the
answer here.

- **Commit floors per game and per preset** (how many moves each phone needs before a match pays): the default of 6
  leaves short games unpaid. Liar's Dice needs 2 (at 6 about 58% of Quick matches would pay nothing), Golf 5,
  Race `minCommitsEach` 4, Go a weight and floor per preset (First Catch is mostly unpaid until then).
- **Presets:** Gin Rummy and Rummy need a `one-hand` preset; Rummy minutes [5, 30].
- **Golf:** personal bests where lower is better.
- **Speed (live game):** `recordLiveResult` and `recordPractice`; its `scoreCard` fallback has never been run.
- **Shell kit:** `def` fields used by all games: `coach`, `luck` (with names), `ownSounds`, Tide level cards,
  `multiStep` (skips the single-move legality check; Rummy and Go marking need it).
- **Everyone:** core shows a move before the write lands, so drawn cards, tiles and rolls stay hidden until
  `session.busy` clears.

## Second batch (reviews of part A)

- **Core:** the code still needs items 1 to 5 of the Changes list in `docs/specs/table/table-core-kit.md` (reveals wait
  for the server; weight and floor per preset through `payFor`; corrected catalog; `recordLiveResult`,
  `recordPractice`, `personalBest`; UTC Pearl keys). More floors: Four in a Row 3, Gomoku 4, Code Breaker 2,
  Yacht 12 before Duet, Morris per preset. Deciders: `hidden: false`, blurb without War. Mancala titles say "seeds",
  not "pebbles".
- **Shell:** Catch-up queues commits whose events are all masked, which gives away Code Breaker's guess count: filter
  them in `fetchRun` (`useTablePlay.ts`) and in replay. Changing the proposed move loses a written postcard. The play
  area must reach 436 px at 360 × 640 (the draft left about 416; Yacht, Chess, Sea Battle and Morris need 428 to 436).
  "Call it" uses `payFor`.
- **Nook:** `isFullGame` uses `payFor` or `rewarded`; `SHIPPED_PRESETS` is kept by hand, so derive it if you can.
- **FX:** a `dice` sound is still missing.

---

## Answer (integration lead)

**FX:** `sfx.play('dice')` exists: two dice, a clatter that settles, 0.62 s. The rest is answered in
`table-core-kit--answers.md`.
