# arcade-tidestack — Tidestack

Kind: feature · Size: L · Priority: 1 · Depends on: `arcade-kit`, `arcade-board-kit` (plus `@/core/*`)
Route: `/f/arcade-tidestack` · Genre word in UI: **stacker** · Catalog variants: `sprint`, `endless` (both points, higher is better)

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (module contract in
section 3, kit sketches in section 4, tone in section 8). Tidestack is an original stacker: its own well size,
piece set, names, art, scoring and its signature tide rule. Do not import rules, tables, names or looks from any
existing product while building it; everything needed is defined here.

---

## 1. Summary and fantasy

You and your otter are building a raft out of driftwood that drifts down into a narrow well, while the sea keeps
trying to take it back. Full rows wash away, and every row you clear pushes the water down again, so the game
is a slow tug-of-war with the tide rather than a test of reflexes: pieces fall gently, and the danger is running
out of room.

For two, the tide becomes a shared language. You race the same two-minute seed and watch your partner's echo
stack beside you, you send each other swells in a live duel (nobody gets junk dumped on them, the water just
rises), or you take turns of three pieces in one persistent well that sails a ten-stage voyage over days.

---

## 2. Modes and two-player model

| # | Mode (id) | Model | Variant | What it is |
|---|---|---|---|---|
| 1 | **Rising Tide** (`endless`) | solo | `endless` | Endless run. The tide rises on a timer that tightens; the run ends when you are washed over. |
| 2 | **Sprint** (`sprint`) | async same-seed duel | `sprint` | Exactly two minutes on one seed. Used by the Daily Dip, blind and chase challenges, and echo races. A wash-over costs points and time but does not end the dip. |
| 3 | **Swell Duel** (`duel`) | live versus, parallel wells | — | Both play their own well from the same bag at the same time. Clears send swells that raise the partner's tide. Best of three. |
| 4 | **One Well, Two Paws** (`well`) | async co-op turns | — | One persistent shared well. A turn is three pieces with no fall timer. A ten-stage voyage, each stage needing a number of rows. |

Exactly what each partner sees and does:

- **Rising Tide.** One phone, one player. Nothing is shared until the run ends; then the result goes through
  `submitRun` (bests, rivalry line, a feed card on a new raft best). The partner sees only the result card.
- **Sprint, free dip.** A fresh seed, two minutes, result submitted. From the results screen either partner can
  turn that seed into a challenge (`ChallengeButton`, blind or chase).
- **Sprint, blind challenge.** A creates it and plays once; A's score is sealed. B gets a "challenge received"
  notification, plays the same seed once, without seeing A's score or echo. When both are in, both phones show
  `ChallengeReveal` (side-by-side count-up; same Shells for both).
- **Sprint, chase challenge.** A plays first; B sees A's score as a target in `ChallengeBanner` and A's **echo**
  (a small live well replaying A's run step for step) beside their own well. B has up to three attempts
  (`attemptsLeft`); the reveal fires when B stops or beats it, as the kit defines.
- **Sprint, echo race.** No challenge document: "Race Sam's best" starts a sprint on the seed of the partner's
  best recorded sprint with their echo alongside. It is a free run (context `free`) and can set a personal best.
- **Sprint, Daily Dip.** Opened by `?daily=<raftDay>`; seed and sealing come from the kit; one scored attempt.
- **Swell Duel.** Both phones online. `LiveLobby` ready check (each sees the other's comfort level), synced
  3-2-1, then each phone simulates only its own well. Each sees their own well full size and the partner's well
  as a mini-view updated about three times a second. Swells travel as reliable events.
- **One Well, Two Paws.** One synced well document. The partner whose turn it is places three pieces at their
  own pace (minutes or days later), then passes the well with one compare-and-set write. The other partner gets
  a "your turn" notification and, on opening, watches a short replay of what was just placed.

When the partner is away (never blocked):

| Situation | What I can do right now |
|---|---|
| Partner offline, any time | Rising Tide; a free Sprint; race their echo; play today's dip (my half seals); answer or send a challenge |
| I sent a challenge, no answer yet | Nothing waits on screen. The challenge sits in the open list and drifts kindly after 3 days (kit) |
| Swell Duel, partner not online | The mode card shows "Needs you both here" with two buttons: "Race their echo instead" and "Send a sprint challenge" |
| Swell Duel, partner drops mid-round | Both wells freeze, `HoldingYourSpot` appears: keep waiting / continue solo / save for later. No result is recorded for an unfinished round |
| Co-op well, their turn | The well is shown read-only with the last-turn replay; buttons lead to Rising Tide and Sprint. No nudge button |
| Co-op well, my turn, I am offline | I can place all three pieces; the turn is kept as a private draft and is passed automatically when the phone is back online |
| Not paired yet (`usePartner() === null`) | Rising Tide and free Sprint work. Challenge buttons, Swell Duel and the co-op well render `PartnerGate` |

---

## 3. Screens and flows

All paths are inside the feature (`useNav`). Play screens sit inside `<ArcadeShell gameId="arcade-tidestack">`.

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/play/endless` · `/play/sprint` | Solo play (free run, fresh seed) |
| `/play/sprint/echo/:whose` | Sprint on the seed of an echo; `whose` is `partner` or `mine` |
| `/play/sprint/daily/:raftDay` | Daily Dip sprint |
| `/play/:variant/challenge/:challengeId` | Challenge run (`variant` is `sprint` or `endless`) |
| `/duel` | Swell Duel (lobby, rounds, series result) |
| `/well` | One Well, Two Paws |
| `/controls` | Controls settings with a try-out well |

Entry parameters on `/` (module contract rule 2) are translated once, with `nav.go(path, { replace: true })`:
`?mode=endless|sprint|duel|well` → the matching path; `?daily=<raftDay>` → `/play/sprint/daily/<raftDay>`;
`?challenge=<id>` → `/play/<its variantId>/challenge/<id>`; `?match=<id>` → `/well`. Read them with
`useArcadeLaunch('arcade-tidestack', RULES_VERSION)`: only a launch whose `state` is `play` is redirected; every
other state (`done`, `past`, `other-game`, `waiting-for-pace`, `closed`, `update-needed`, `not-found`, `loading`)
renders the kit's `<LaunchNotice launch onBack={launch.clear} onFreeRun />`, so this feature writes no copy for them.

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-tidestack" modes hero extras howTo describeComfort />`. The kit renders bests, the rivalry line, open
challenges, today's dip entry, the comfort picker and how-to-play.

- **Hero:** a 96 px tall code-drawn strip: a tiny well with three plank cells bobbing on animated water
  (`drawWater`), both otters floating beside it (`drawArcadeOtter`, pose `float`, each member's colour).
- **Mode cards** (in this order; a card for a mode that is not built is omitted, never shown disabled):
  1. *Rising Tide* — "Endless. The water climbs; your clears push it back." (`model: 'solo'`)
  2. *Sprint* — "Two minutes on one seed. Send it over, or race an echo." (`model: 'async-duel'`). Selecting it
     opens a `Sheet` with: **Dip now** (fresh seed) · **Race {partner}'s echo — {score}** (only when
     `useGhost(gameId, 'sprint', 'partner-best')` exists) · **Race my own echo — {score}** (when `'my-best'`
     exists) · `<ChallengeButton gameId variantId="sprint" rulesVersion={RULES_VERSION} />`.
  3. *Swell Duel* — "Live, best of three. Your clears raise their tide." (`model: 'live-versus'`,
     `needsPartnerOnline: true`, badge "Live").
  4. *One Well, Two Paws* — "One shared well, three pieces a turn, a ten-stage voyage." (`model: 'async-turns'`).
     Badge: "Your turn" (accent) · "Ready to pass" (a complete draft exists) · "Stage 4 of 10" · none.
- **Extras:** a `ListRow` "Controls — Drag, right-handed" opening `/controls`; when a voyage is sailing, a small
  card with `<PackedBoardPreview>` of the shared well, the stage name and a progress bar.
- **Comfort picker:** `describeComfort` on `ArcadeLobby` with the exact lines in section 4.12.
- **Empty state:** first visit shows no bests; the kit's empty copy applies. Add one line under the hero:
  "New here? Start with Rising Tide on calm."
- **Loading:** cached data renders at once; no spinner.

### 3.2 Play screen (endless and sprint)

Layout, portrait, top to bottom: shell HUD · playfield (well plus one side column) · thumb pads (pads scheme only).

```
┌ HUD: score · best/target · timer (sprint) ─────────── ⏸ ┐
│ ┌──────────────── well ───────────────┐ ┌ side column ┐ │
│ │  (1 buffer row, dimmed)             │ │ NEXT ×1-3   │ │
│ │ ─ ─ ─ ─ top line (rope + buoys) ─ ─ │ │ POCKET      │ │
│ │  14 visible rows × 8 columns        │ │ bag tray    │ │
│ │  falling piece, ripple outline      │ │ swell gauge │ │
│ │  stack                              │ │ echo well   │ │
│ │ ≈≈≈≈≈ water (tide rows) ≈≈≈≈≈≈≈≈≈≈≈ │ │ (sprint)    │ │
│ │ ≈ water bed row, otter floats ≈≈≈≈≈ │ └─────────────┘ │
│ └─────────────────────────────────────┘                 │
│ [◀][▶][▼]                 [⟲][⟳][⤓][pocket]   (pads)     │
└─────────────────────────────────────────────────────────┘
```

- **Sizing.** The well is laid out with `fitBoard({ cols: 8, rows: 16 }, area, { maxCell: 40 })`: 16 layout rows
  = 1 buffer row + 14 visible rows + 1 water-bed row. The side column is at least 64 px wide and sits on the
  right (left when the left-handed mirror is on). Cell size at 360×640 is about 27 px with pads and 35 px
  without; never below 24 px (if it would be, the bag tray hides first, then the echo well).
- **HUD** (`<Hud>`): score; `best` = my best for the variant (endless, free sprint) or the chase target; sprint
  shows `timerMs` counting down from 2:00.0. `objective` slot: "Tide 3" with a small wave icon; during a
  challenge the kit's `<ChallengeBanner>`; during an echo race `<GhostBadge who score />`.
- **Side column:** NEXT previews (count from comfort), POCKET box (tap target, at least 56×56 px; dimmed with a
  small lock icon when the pocket has been used for this piece), **bag tray** (the nine shapes as 10 px
  silhouettes, plus the pearl in a pearl bag; shapes already dealt from the current bag are dimmed),
  **swell gauge** (a vertical tube that fills as the tide timer runs; a number badge appears when rises are
  waiting to land), and in an echo or chase run the **echo well** (8×14 mini well, about 7 px cells, the
  partner's colour as a frame, their echo score ticking under it).
- **Well rendering** is described in section 8. The landing preview is a ripple outline (wavy dashed stroke, no
  fill) where the piece would land.
- **Start:** a "Ready… Go" count of 90 steps (1.5 s) before step 1. **Pause** (shell button, backgrounding,
  incoming call): the simulation stops, and the well, NEXT and pocket are covered by the pause sheet so a pause
  cannot be used to study the board. Resuming uses the shell's own three-beat count (`resumeCountdown`); do not
  add a second one.
- **End of run:** the well dims, a one-line message from the content pool (section 6) shows for 600 ms, then
  `submitRun` and `<ResultsScreen result outcome onRetry onExit canChallenge extra />`. `extra` shows rows
  cleared, best chain, highest tide and (sprint) bail-outs. Retry is tappable within 300 ms of the run ending.
  - Retry in a free run: new seed. Echo race: same seed and echo. Challenge: same seed while
    `attemptsLeft > 0`; otherwise the button reads "Dip again (free)" and starts a free run of that variant.
    Daily: "Dip again for fun" starts a free sprint.
- **Entry guards:** the daily and challenge paths re-check through `useDaily` / `useChallenge`; anything that
  cannot be played (already dipped, closed, no attempts left, `rulesVersion !== RULES_VERSION`) goes back to
  `/?daily=…` or `/?challenge=…` with `replace`, where `<LaunchNotice>` explains it.
  Echo missing (`useGhost` undefined on an echo path) → start a normal free sprint and toast "No echo to race
  yet — setting one now."
- **Errors:** `submitRun` rejecting (offline writes are optimistic, so this is rare) → the results screen still
  shows the score with "Saved on this phone; it will sync when you're back online."
- A reload mid-run returns to the lobby; action runs are not resumable.

### 3.3 Swell Duel (`/duel`)

1. `const link = useVersusLink<DuelEvent, DuelView>({ gameId, variantId: 'endless', bestOf: 3,
   rulesVersion: RULES_VERSION })`, and pass `link` to `<ArcadeShell>`: the shell then draws the synced count, the
   away pause and `HoldingYourSpot` itself. Do not render those a second time.
2. `link.status` `idle`/`waiting` → `<LiveLobby link />` (ready check, both comfort levels shown openly). If the
   partner is not online (`usePresence().online === false`) the screen instead shows an `EmptyState`:
   "Swell Duel needs you both here." with "Race their echo instead" and "Send a sprint challenge".
3. `countdown` → the shell's synced 3-2-1. `link.seed` is already the seed of the **current round**: each phone
   creates its round simulation from it whenever it changes, and starts stepping at `link.startAt`. A `countdown`
   with an **unchanged** seed is a round going on after an absence: keep the wells and continue at the new
   `startAt`.
4. `playing` → the play layout from 3.2 with these changes: the side column starts with
   `<PartnerPane status={link.status}>` holding the partner's mini well (from `link.partnerView`: stack, tide,
   their falling piece, their score), then NEXT and POCKET; the bag tray is hidden. The **incoming swell rail**
   runs up the outer edge of my well from the water line: one chevron per queued row; rows that will land at my
   next lock are solid coral and pulse, rows that arrived during the current piece are outlined. The HUD shows
   `<SeriesScore rounds me partner />` and my score.
5. Round end → a card over the well: "{Name} takes the round" or "Both washed over — {name} had more points"
   or "Dead heat", and both scores. There is no Next round button: the kit starts the next round by itself about
   five seconds after both results are in, so the card is a breather and closes when `link.status` returns to
   `countdown`.
6. `ended` → series card: knot awarded by the kit, "Same Shells for you both", buttons **Rematch** and **Done**.
7. `partner-away` → both wells freeze and the shell shows `HoldingYourSpot`. **Continue solo** keeps my well:
   `link.solo` becomes true, swells stop (clear `swellQueue`; ignore `outbox`), and when the well washes over
   `link.finishRound({ score, survived: false })` saves it as a free endless run. Never call `submitRun` for it.
   **Save for later** returns to the lobby and the series score is kept. Neither counts as a loss.
8. Pausing in a duel: when the player's own tap pauses (`paused` true while `link.status === 'playing'`), send
   `{ k: 'pause', on: true }`; both wells freeze and the partner sees "{Name} paused" over their well. Resuming
   sends `on: false` and both continue at once. If both paused, both must resume. A pause flag from the partner is
   dropped at every new `startAt`, so a phone that vanished while paused cannot hold the round. The partner can
   always leave through their own pause sheet.

### 3.4 One Well, Two Paws (`/well`)

- **No voyage yet:** `EmptyState` with both otters on a raft: "One well, two paws. Take turns of three pieces
  and sail ten stages together." Button **Set sail** creates the well (section 5) with me to move first.
- **My turn:** the well full size; no fall timer and no lock delay. Header strip: stage name, "4 / 8 rows"
  progress bar, "Tide rises in 2 pieces" counter, and three small paw markers for the pieces of this turn
  (filled as I place). The side column shows the **queue of six**: my remaining pieces with my colour dot, then
  the partner's next three with theirs, and the shared POCKET. Controls are the same two schemes, plus two
  buttons under the well: **Lift** (returns the piece to its spawn position) and **Undo** (takes back the last
  action of this turn; disabled when the draft is empty). After the third piece the controls are replaced by
  **Pass the well to {partner}** (primary) and **Undo**.
- **Their turn:** the well read-only, "It's {partner}'s turn." If `last` exists, the last-turn replay plays once
  automatically on first view of that turn (pieces drop into place one by one, about 500 ms each, rows clear,
  tide moves) and a **Watch again** button remains. Two secondary buttons: "Play Rising Tide" and "Dip a
  Sprint". No timestamps of when the partner played are shown.
- **Stage complete:** a full-width banner with the stage's arrival line (section 6), `celebrate('shells')`, and
  the voyage map strip (ten dots, completed ones filled) for 2 s.
- **Voyage arrived:** celebration screen with both otters, totals (pieces placed, rows, bail-outs), the joint
  record line if `submitCoopRecord` reports a record, and **Set sail again**.
- **Passing offline:** the button shows "Saved on this phone — it will sail when you're back online" and the
  pass is retried when `useConnection().online` becomes true.
- **Conflict on pass** (`ConflictError`, only possible if I also played on another device): discard the draft,
  show the latest well, toast "The well changed while you were away. Here's the latest."

### 3.5 Controls (`/controls`)

`Screen` with: `SegmentedControl` **Drag** / **Thumb pads**; `Switch` **Left-handed layout**; for Drag: `Select`
**Drag distance per column** (Relaxed 1.0 cell / Standard 0.8 / Quick 0.6) and `Switch` **Tap left side to
rotate the other way**; for pads: `Slider` **Repeat delay** (100–250 ms) and `Slider` **Repeat speed**
(17–100 ms). Below: a **try-out well** (simulation mode `sandbox`: no tide timer, no score, a wash-over just
empties the well) so every change can be felt immediately. The same rows appear in the pause sheet through the
shell's `settings` prop (without the try-out well).

---

## 4. Rules and mechanics

All game logic is pure TypeScript, integer-only, stepped at a fixed 60 Hz. One step = 1/60 s. All durations
below are in steps. `RULES_VERSION = 1`.

### 4.1 The well and coordinates

- 8 columns (`col` 0–7, left to right). Cells are stored in **stack coordinates**: `row` 0 is the bottom row of
  the stack, which floats on the water; rows count upward. The grid holds 16 rows (0–15): 128 cells.
- `tide` is an integer 0–13: how many rows of water lie under the stack. **Screen row** = `row + tide`; screen
  rows 0–13 are the 14 visible rows; screen rows 14 and above are over the **top line**.
- The tide never moves cells in the data. A rise is `tide += n` (capped at 13; any excess is dropped), a
  recede is `tide -= n` (floored at 0). On screen the whole stack moves.
- A cell value is 0 (empty) or a tone index 1–7 (section 4.2). Only tone 7 (pearl) has a rule attached.
- A position is **free** when `0 <= col <= 7`, `0 <= row <= 15` and the cell is empty.

### 4.2 Pieces

Nine driftwood shapes of three and four cells, plus the pearl. Each piece lives in an N×N box; `(x, y)` are box
coordinates with `y` up. State 0 is the spawn orientation.

| Kind | Cells | N | State 0 cells `(x, y)` | Tone (index) | Distinct states |
|---|---|---|---|---|---|
| `twig` | 3 | 3 | (0,1) (1,1) (2,1) | pale (1) | 2 |
| `elbow` | 3 | 2 | (0,0) (0,1) (1,0) | pale (1) | 4 |
| `plank` | 4 | 4 | (0,2) (1,2) (2,2) (3,2) | honey (2) | 2 (4 box states) |
| `crate` | 4 | 2 | (0,0) (1,0) (0,1) (1,1) | drift (3) | 1 |
| `cleat` | 4 | 3 | (0,1) (1,1) (2,1) (1,2) | moss (4) | 4 |
| `hook` | 4 | 3 | (0,2) (0,1) (1,1) (2,1) | russet (5) | 4 |
| `boot` | 4 | 3 | (2,2) (0,1) (1,1) (2,1) | russet (5) | 4 |
| `swash` | 4 | 3 | (1,2) (2,2) (0,1) (1,1) | tar (6) | 2 (4 box states) |
| `backwash` | 4 | 3 | (0,2) (1,2) (1,1) (2,1) | tar (6) | 2 (4 box states) |
| `pearl` | 1 | 1 | (0,0) | pearl (7) | 1 |

- Canonical order (used by the bag): `twig, elbow, plank, crate, cleat, hook, boot, swash, backwash`.
- Tone is decoration; shape carries identity (mirror pairs share a tone on purpose). Tones are the board kit's
  `PlankTone` names.
- This table is rules data and lives in the feature (`pieces.ts`). A unit test checks that every row matches a
  shape in the board kit's `DRIFTWOOD_SHAPES` after normalising both to their bounding box, so art and naming
  stay in step with the kit. If the kit uses different ids, map by geometry; never change the cells here
  without bumping `RULES_VERSION`.
- **Rotation states.** State `k` is state 0 turned `k` quarter-turns clockwise inside the box:
  one clockwise turn maps `(x, y)` to `(y, N - 1 - x)`. Precompute all four states per kind.
- A piece on the board is `{ kind, rot, x, y }` where `(x, y)` is the stack coordinate of the box's bottom-left
  corner (it may be negative or exceed the grid as long as every *cell* is free).

### 4.3 Movement, rotation and wall nudges

- **Shift** left or right: `x ∓ 1` if every cell is free there; otherwise nothing happens.
- **Rotate** clockwise (`rot + 1`) or counter-clockwise (`rot - 1`), modulo 4. Let `s = -1` for clockwise and
  `s = +1` for counter-clockwise. Try these offsets `(dx, dy)` in order and take the first where every cell is
  free; if none fits, the rotation does not happen:
  1. `(0, 0)` 2. `(s, 0)` 3. `(-s, 0)` 4. `(0, +1)` 5. `(s, +1)` 6. `(-s, +1)`
  - `plank` only: insert `(2s, 0)` and `(-2s, 0)` between entries 3 and 4.
  - `crate` and `pearl` never rotate (the input is accepted and ignored; no lock reset).
  - An offset with `dy = +1` (a **floor nudge**) is allowed only while the piece has lock resets left, and
    always spends one (section 4.5).
- **Step down** (soft drop): `y - 1` if free; scores 1 point; resets the gravity timer. On a grounded piece it
  does nothing (it never locks the piece).
- **Drop** (hard drop): move down until grounded, score 1 point per row moved, lock in the same step.
- A piece is **grounded** when it cannot move down one row.

### 4.4 The bag, the queue and the pocket

- Random numbers come from the platform generator: `const r = rng(seed).fork('pieces')`. Nothing else in the
  simulation draws random numbers. (Cosmetic randomness uses a separate `fork('cosmetic')` in the renderer.)
- **Bag** number `b` (from 0): start from the nine kinds in canonical order; if `b % 3 === 2` append `pearl`
  (so every third bag has ten pieces). Shuffle with Fisher–Yates: for `i` from `length - 1` down to 1,
  `j = r.int(0, i)` (both ends inclusive), swap items `i` and `j`. Deal the bag from index 0 upward, then make
  the next bag. Each shape therefore appears exactly once per bag, and at most 17 other pieces fall
  between two of the same shape.
- The **queue** always holds at least six upcoming pieces. The NEXT display shows the first 1–3 (comfort).
- **Pocket:** holds at most one kind. The pocket input is accepted when a piece is falling and the pocket has
  not been used since the last lock. Empty pocket: the falling kind goes in and the next piece spawns from the
  queue. Full pocket: the kinds swap and the pocketed kind spawns. Either way the spawned piece starts at the
  spawn position in state 0 with fresh timers and a full reset allowance.

### 4.5 Spawn, gravity and lock delay

- **Spawn position:** `rot = 0`, box `x = floor((8 - N) / 2)` (N = 1 or 2 → 3; N = 3 or 4 → 2). Box `y` is
  chosen so the piece's highest cell is on screen row 13: `y = 13 - maxCellY - tide`. If any cell is not free,
  try `y + 1`, then `y + 2`. If all three fail, that is a wash-over (section 4.8).
- **Gravity:** while not grounded, a gravity timer counts steps; when it reaches `gravity` (comfort table) the
  piece moves down one row and the timer restarts.
- **Lock delay:** while grounded, a lock timer counts steps; at `lockDelay` the piece locks. The timer is 0
  whenever the piece is not grounded.
- **Lock resets:** each piece has `lockResets` resets. A successful shift or rotation made while the piece is
  grounded *before or after* the move spends one reset and sets the lock timer to 0. With no resets left, moves
  and rotations still work (except floor nudges) but no longer reset the timer.
- Timing constants: after a lock without a clear, the next piece spawns after 4 steps (**entry**). After a lock
  with a clear, after 18 steps (**clearing**; rows are removed from the data at once, the delay is for the
  flash). After a bail-out, after the bail freeze (section 4.8). Inputs during these phases are ignored, not
  buffered.

### 4.6 One simulation step

`stepSim(state, inputs)` where `inputs` is the ordered list of input codes for this step:

1. If the phase is `over`, return.
2. `state.step += 1`.
3. **Tide clock** (modes with a tide timer, not during a bail freeze): `tideClock -= 1`; at 0:
   `pendingRises += riseAmount(tideRises)`, `tideRises += 1`, `tideClock = riseInterval(tideRises)`.
4. Phase `entry`, `clearing` or `bailing`: decrement the phase timer; at 0 spawn the next piece (phase
   `falling`). Skip to 6.
5. Phase `falling`: apply each input in order (4.3, 4.4). If a piece is still falling afterwards, run gravity
   or the lock timer (4.5); if the lock timer expires, lock (4.7).
6. **Time limit** (sprint): if `state.step >= 7200`, the phase becomes `over` with reason `time`; a piece still
   falling is discarded.

Each call returns the list of `SimEvent`s it produced (section 5.4) for rendering and sound.

### 4.7 Locking, clears and the tide

When a piece locks, do the following in order:

1. Write its cells (tone index) into the grid. `piecesLocked += 1`.
2. Find full rows (all eight cells filled). Let `k` be their count (0–4) and `p` the number of those rows that
   contain a pearl cell.
3. If `k > 0`: remove the rows and compact everything above them down. `chain += 1` (and track `bestChain`).
   Add the row score. Recede: `r = k + p`; `unused = max(0, r - tide)`; `tide = max(0, tide - r)`; add the
   low-tide bonus for `unused`. If the grid is now empty, add the clean-raft bonus. If `k === 0`: `chain = 0`.
4. **Top-line check:** for each cell of the locked piece that still exists (cells in cleared rows are gone;
   the others moved down by the number of cleared rows below them): if `row + tide >= 14`, this is a
   wash-over (4.8). Stop here in that case.
5. **Swells** (Swell Duel only): send, cancel, land and arm as in section 4.10.
6. **Pending rises land:** `tide = min(13, tide + pendingRises)`; `pendingRises = 0`; update `tideMax`.
7. The pocket becomes usable again. Phase → `clearing` (18 steps) if `k > 0`, else `entry` (4 steps).

Consequences worth knowing (and testing):

- **The tide only moves between pieces.** Timer rises and swells wait in `pendingRises` and land at the next
  lock, after the top-line check. A rise can therefore never retroactively sink the piece you just placed; it
  raises the stack for the next one. Hovering does not help: the clock keeps running and rises accumulate.
- **A clear can save you.** The top-line check runs after the clear and the recede, so a piece that locks
  across the line survives if its clear pulls its remaining cells back under it.
- With the tide above 0, one cleared row gives two rows of headroom above it (the row itself and the recede).
- Stack cells lifted above the top line by the tide do not end the run by themselves; they stay in the data
  (rows up to 15) and are clipped on screen above the buffer row. The run ends when a piece locks up there or
  cannot spawn.

### 4.8 The tide timer, wash-over and bail-outs

- **Rise interval** before rise number `n` (0-based): `riseInterval(n) = max(480, 1200 - 60 * floor(n / 2))`
  steps: 20 s, 20 s, 19 s, 19 s … reaching 8 s at `n = 24` (5:48 into a run), then 8 s for ever.
- **Rise amount:** `riseAmount(n) = 1 + max(0, floor((n - 24) / 12))`: one row per rise up to `n = 35`, two
  rows from `n = 36` (7:24), three from `n = 48` (9:00), and so on. These late **spring tides** guarantee that
  every endless run ends without ever speeding the pieces up.
- In a two-minute sprint the timer produces exactly six rises, at steps 1200, 2400, 3540, 4680, 5760 and 6840.
- `tideClock` starts at `riseInterval(0)`.
- **Wash-over** happens when (a) the top-line check fails or (b) a piece cannot spawn (including a pocket
  swap). What it does depends on the mode:

| Mode | On wash-over |
|---|---|
| `endless`, `duel` | Phase `over`, reason `washed`. |
| `sprint` | **Bail-out:** the grid is emptied, `tide = 0`, `pendingRises = 0`, `chain = 0`, `score = max(0, score - 500)`, `bails += 1`, phase `bailing` for 180 steps, then the next piece spawns. The sprint clock keeps running during the freeze; the tide clock is paused for those 180 steps and then continues from where it was (one bail-out still leaves six timer rises, with two the sixth falls on the very last step, and three or more leave five or fewer). The pocket is kept. |
| `sandbox` | As sprint with no penalty and a 60-step freeze. |

### 4.9 Scoring

| Event | Points |
|---|---|
| Rows cleared by one lock: 1 / 2 / 3 / 4 | 100 / 300 / 600 / 1000 |
| Chain: this is the `c`-th consecutive lock that cleared (`c >= 2`) | `+50 × (min(c, 11) - 1)` |
| Pearl row (each cleared row containing a pearl cell) | +200 |
| Low-tide bonus (each row of recede the tide could not use because it was already at 0) | +150 |
| Clean raft (grid empty after the clear) | +800 |
| Step down or drop | +1 per row moved |
| Sprint bail-out | −500, never below 0 |

Score is an integer. Ties in challenges are ties (the kit celebrates them). `RunResult.detail` =
`{ rows, bestChain, tideMax, bails }` (`bails` only for sprint). `durationMs = round(step × 1000 / 60)`.

### 4.10 Swell Duel rules

- Both wells use the same round seed, so both get the same bag. Each phone runs mode `duel` (endless rules:
  tide timer on, wash-over ends the round) at its own comfort level.
- **Sending.** At a lock that clears `k` rows: `out = SEND[k] + (chain >= 2 ? 1 : 0) + (cleanRaft ? 2 : 0)`
  with `SEND = [0, 0, 1, 2, 3]`. (A single row sends nothing unless it continues a chain.)
- **Incoming queue.** Each arriving swell is an entry `{ rows, armed: false }` appended to `swellQueue`.
- **At every lock** (step 5 of section 4.7), in this order:
  1. **Cancel:** subtract `out` from the queue, oldest entry first, row for row; entries reaching 0 are removed.
  2. **Send:** whatever is left of `out` is added to `outbox`; the screen drains `outbox` after the step and
     sends one `{ k: 'swell', rows }` event.
  3. **Land:** every entry still `armed` lands: `half = swellCarry + armedRows × M` where `M` is the receiver's
     comfort multiplier in half-rows (calm 1, rolling 2, choppy 3, i.e. 0.5×, 1×, 1.5×);
     `pendingRises += half >> 1`; `swellCarry = half & 1`. Landed entries are removed.
  4. **Arm:** every remaining entry becomes `armed`.
- So a swell that arrives while I am placing piece A is visible (outlined) for the rest of A, becomes armed at
  A's lock, and lands at the lock of the next piece B unless B's clears cancel it. I always get one whole piece
  to answer.
- My own clears also recede my tide as usual (section 4.7); cancelling is in addition.
- Worked examples (rolling unless stated): queue `[2 armed]`, I clear 3 rows with chain 1 → `out = 2`, queue
  empty, nothing sent, nothing lands. · Queue `[1 armed, 2 new]`, I clear 2 rows as chain 2 → `out = 2`,
  cancels the armed 1 and 1 of the new → `[1 new]` → nothing lands → it becomes `[1 armed]`. · Calm, queue
  `[3 armed]`, no clear → `half = 3`, tide rises 1, `swellCarry = 1`; later `[1 armed]` lands → `half = 2`,
  tide rises 1, carry 0. · Choppy, `[1 armed]` lands → `half = 3`, rise 1, carry 1.
- **Round end.** When my well is washed over: send `{ k: 'washed', score }` and call
  `link.finishRound({ score, survived: false })`. When I receive `washed` while still playing: freeze my well
  and call `link.finishRound({ score, survived: true })`. If I receive `washed` after my own wash-over (the two
  crossed), I have already reported `survived: false`; the kit then decides by score, and equal scores are a
  tie. Round and series bookkeeping (`link.rounds`, best of three, the knot, rewards) belongs to the kit.
- Swells received after my round has ended are ignored. Swell events are idempotent by the kit's de-duplication.

### 4.11 One Well, Two Paws rules

The shared well is a pure reducer (`coop.ts`) over a compact state; there is no step clock.

- **Stream:** the same bag rule (4.4) on the well's `seed`; `drawn` counts pieces taken from the stream.
- **A turn** is three placements by the partner named in `turn`. Between placements the player may shift,
  rotate (with nudges; no reset limits), step down, drop, lift back to spawn, and use the shared pocket (once
  per piece). Only `place` and `pocket` actions are recorded.
- `place { kind, rot, x, y }` is legal when `kind` is the current piece, every cell is free and the piece is
  grounded. Then, in order:
  1. Write cells; `placed += 1`.
  2. Clear full rows (`k`, pearl rows `p`); `tide = max(0, tide - k - p)`; `stageRows += k`; `totalRows += k`.
  3. Top-line check as in 4.7. On failure → **bail-out**: grid emptied, `tide = 0`, `stageRows = 0`,
     `bails += 1` (the stage restarts; the voyage continues). Skip step 4.
  4. If `stageRows >= NEED[stage]`: `stageRows -= NEED[stage]` (extra rows carry over), `tide = max(0, tide - 2)`
     (slack water); if `stage === 10` the voyage has **arrived** (status `arrived`; the turn ends at once),
     otherwise `stage += 1`.
  5. If `placed % 6 === 0`: `tide = min(13, tide + RISE[stage])` using the stage after step 4.
  6. Draw the next piece (`current = stream[drawn]`, `drawn += 1`). If it cannot spawn → bail-out as in step 3.
- `NEED` (rows per stage 1–10) = `[5, 6, 7, 8, 9, 10, 11, 12, 14, 16]` (98 rows in all).
  `RISE` (rows per six pieces) = 1 for stages 1–3, 2 for stages 4–7, 3 for stages 8–10.
- **Pocket action:** as 4.4, on the shared `pocket`. The piece count of the turn is unaffected.
- There are no points. Comfort levels do not apply to this mode.
- After the third placement the turn is complete; passing writes the new state with `turn` set to the partner
  and `turnNo + 1` (section 5.2).

### 4.12 Comfort levels

| Lever | calm | rolling | choppy |
|---|---|---|---|
| `gravity` (steps per row) | 60 | 40 | 24 |
| `lockDelay` (steps) | 45 (750 ms) | 30 (500 ms) | 21 (350 ms) |
| `lockResets` per piece | 15 | 12 | 8 |
| NEXT previews | 3 | 2 | 1 |
| Incoming swell multiplier (duel) | 0.5× | 1× | 1.5× |

The tide timer, scoring and bag are identical at every level. `describeComfort(level)` for `<ArcadeLobby>`:

- calm: "Pieces drift down slowly, one row a second" · "Extra time to settle each piece" · "See the next three
  pieces" · "Swells from your partner arrive at half size"
- rolling: "A steady fall" · "Half a second to settle each piece" · "See the next two pieces" · "Swells
  arrive at full size"
- choppy: "A brisk fall" · "A short settle time" · "See only the next piece" · "Swells arrive one and a half
  times as big"

### 4.13 Controls

Both schemes produce the same seven input codes: `1` left, `2` right, `3` rotate clockwise, `4` rotate
counter-clockwise, `5` step down, `6` drop, `7` pocket. Repeats are generated by the input layer, so the
simulation and the recording only ever see discrete codes. Settings are stored per device (section 5.3).

**Drag-anywhere (default).** The whole playfield below the HUD is the touch surface (full-width, pointer
events, pointer capture, `pointercancel` ends a gesture without output). `cell` is the on-screen cell size.

| Gesture | Recognised when | Output |
|---|---|---|
| Drag sideways | horizontal travel from the anchor reaches `cell × D` (D = 1.0 / 0.8 / 0.6, default 0.8) | one left or right per crossing; the anchor advances |
| Tap | released within 250 ms having moved less than 10 px | rotate clockwise; with "tap left side" on, taps on the left half rotate counter-clockwise |
| Second-finger tap | a second pointer taps while the first is down | rotate clockwise |
| Slow drag down | downward travel from the vertical anchor reaches `cell × 0.6` and the segment is mostly vertical (`|dy| >= 1.5 |dx|`) | one step down per crossing; sideways output is suspended until 200 ms after the last step down |
| Flick down | downward speed over the last 80 ms ≥ 1.0 px/ms, at least 40 px travelled in the last 150 ms, mostly vertical | drop, emitted as soon as it is recognised (not on release); the gesture is then spent until the finger lifts |
| Swipe up | upward travel ≥ 48 px, mostly vertical | pocket; gesture spent |
| Tap the POCKET box | pointer down on it | pocket |

**Thumb pads.** A bar above the bottom safe area (plus 12 px). Left cluster: ◀ ▶ and ▼ below them. Right
cluster: rotate clockwise (largest), rotate counter-clockwise, drop, pocket. Every button is a real `<button>`
with a hit area of at least 56×56 px, fires on pointer down, shows its pressed state within one frame, and
supports sliding between ◀ and ▶. Holding ◀, ▶ or ▼ repeats: first repeat after `repeatDelay` (default 10
steps, range 6–15), then every `repeatEvery` steps (default 3, range 1–6); ▼ repeats every 3 steps with no
delay. Accessible names: "Move left", "Move right", "Step down", "Rotate clockwise", "Rotate
counter-clockwise", "Drop", "Pocket".

**Both schemes.** *Left-handed layout* mirrors the side column and swaps the pad clusters. *Drop guard:* the
input layer swallows drop inputs during the first 6 steps after a spawn so a late flick cannot fling the next
piece. At most 8 inputs are passed to one step; extras carry to the next step.

### 4.14 Recording, echoes and determinism

- A run is fully determined by `{ seed, RULES_VERSION, mode, comfort, inputs }`. The recorder stores every
  input passed to `stepSim` as `{ step, code }`.
- **Echo blob** (sprint only): `GhostBlob { v: 1, seed, rulesVersion, score, inputs }` with
  `inputs = encodeInputs(events)`. The first event is a header `{ step: 0, code: 16 + comfortIndex }`
  (calm 0, rolling 1, choppy 2) so the echo replays at the comfort level it was recorded on. If the encoded
  string exceeds 8 KB the run is submitted without an echo.
- **Playback:** a second simulation with the echo's seed and comfort runs in lock-step with mine (same step
  counter, same pauses) and is fed the decoded inputs at their steps. Its stack, tide and falling piece are
  drawn in the echo well. When my run ends first the echo stops with it.
- **Integrity:** when the echo reaches step 7200 its score must equal `blob.score`. On a mismatch (or a blob
  whose `rulesVersion` differs) the echo is hidden without comment and a development-only warning is logged.
- No floats, `Math.random`, `Date.now` or `performance.now` in simulation code. The loop accumulates real time
  and calls `stepSim` in whole steps (at most 5 per frame; extra debt is dropped, which simply slows the game
  on a struggling phone).

### 4.15 Edge cases

- Pocket swap when the swapped-in piece cannot spawn → wash-over (as any blocked spawn).
- A rotation input on a grounded piece with no resets left and only a floor nudge available → no rotation.
- The pearl locks like any piece; a pearl cell keeps tone 7 for as long as it exists, so its bonus applies
  whenever its row is eventually cleared.
- Tide at 13: further rises are dropped. Recede below 0 converts to low-tide bonus.
- Sprint: a lock on step 7200 is resolved before the time check (the points count).
- Duel: a `washed` event arriving during my clearing phase ends my round immediately with my current score.
- Co-op: the voyage arriving on the first or second piece of a turn ends the turn there.
- Backgrounding mid-run pauses (shell); in a duel it also counts as leaving (`partner-away` on the other phone).

---

## 5. Data model

### 5.1 Owned by the kits (this feature only calls the API)

Bests, challenges, sealed pairs, the daily, ghosts, comfort, Kelp Tug weeks and joint records live in
`arcade-kit.*` collections and are written only through `submitRun`, `createChallenge` (via `ChallengeButton`),
`rewardMoment`, `recordOutcome`, `submitCoopRecord` and `useVersusLink`.

### 5.2 `arcade-tidestack.wells` — the shared co-op well (compare-and-set)

One document per voyage, id `voyage-<n>` (`n` = 1, 2, 3 …). At most one has status `sailing`.

```ts
type PieceKind = 'twig' | 'elbow' | 'plank' | 'crate' | 'cleat' | 'hook' | 'boot' | 'swash' | 'backwash' | 'pearl';

type CoopAction =
  | { t: 'place'; kind: PieceKind; rot: 0 | 1 | 2 | 3; x: number; y: number }
  | { t: 'pocket' };

interface WellDoc {
  v: 1;
  rulesVersion: number;
  seed: number;                 // uint32
  status: 'sailing' | 'arrived';
  cells: string;                // packCells(128 cells, 4 bits) — about 86 characters
  tide: number;                 // 0–13
  stage: number;                // 1–10
  stageRows: number;
  totalRows: number;
  placed: number;               // pieces placed this voyage
  drawn: number;                // pieces taken from the stream
  current: PieceKind;           // the piece waiting to be placed
  pocket: PieceKind | null;
  bails: number;
  turn: string;                 // member id whose turn it is
  turnNo: number;               // starts at 1
  last?: {                      // the previous turn, for the replay
    by: string;
    cells: string; tide: number; // the well before that turn
    actions: CoopAction[];
    rows: number; stageBefore: number;
  };
  startedBy: string;
}
```

- **Create** ("Set sail"): `db.set(coll, 'voyage-' + n, initial, { ifRev: 0 })` where `n` is one more than the
  number of existing voyage documents, `seed = newSeed()`, `turn = me.id`, empty grid, `tide 0`, `stage 1`,
  `current = stream[0]`, `drawn = 1`. A `ConflictError` means the partner created it at the same moment: open
  the existing document instead.
- **Pass the well:** `db.set(coll, id, next, { ifRev: doc.rev })` where `next` is the reducer result of the
  draft's actions on the document, with `turn` = partner id, `turnNo + 1` and `last` filled in. This is the only
  write during a voyage. `ConflictError` and `OfflineError` are handled as in section 3.4.
- A document whose `rulesVersion` differs from `RULES_VERSION` is shown read-only with "This voyage was sailed
  on an older tide table" and a **Set sail again** button (it is left as it is, not migrated).
- Once-only effects (rewards, feed posts, records, the turn notification) are fired by the phone that made the
  pass, immediately after the compare-and-set succeeds, so they happen exactly once.

### 5.3 `arcade-tidestack.drafts` — my turn in progress (private)

One document per member, id `draft.<memberId>`, written with `{ private: true }` (plain optimistic writes, so
it works offline and follows me across my devices).

```ts
interface DraftDoc { wellId: string; baseRev: number; actions: CoopAction[]; }
```

Written after every action and every undo; deleted after a successful pass. On opening `/well` on my turn: if
`draft.wellId === well.id && draft.baseRev === well.rev`, replay its actions through the reducer to restore
the turn; otherwise delete it. The partner never sees it (no live spectating in v1).

Device-local control settings use `usePref('arcade-tidestack.controls', defaults)` from `@/core/prefs`:

```ts
interface ControlPrefs {
  scheme: 'drag' | 'pads';      // default 'drag'
  leftHanded: boolean;          // default false
  dragPerColumn: 1.0 | 0.8 | 0.6;   // default 0.8
  tapSides: boolean;            // default true
  repeatDelay: number;          // steps, 6–15, default 10
  repeatEvery: number;          // steps, 1–6, default 3
}
```

### 5.4 In-memory simulation types (not stored)

```ts
type Mode = 'endless' | 'sprint' | 'duel' | 'sandbox';
type Phase = 'entry' | 'falling' | 'clearing' | 'bailing' | 'over';
interface Piece { kind: PieceKind; rot: 0 | 1 | 2 | 3; x: number; y: number; }

interface SimState {
  mode: Mode; comfort: ComfortLevel; seed: number;
  step: number; phase: Phase; phaseTimer: number; overReason?: 'washed' | 'time';
  cells: Uint8Array;            // 128, stack coordinates
  tide: number; tideClock: number; tideRises: number; pendingRises: number; tideMax: number;
  piece: Piece | null; gravTimer: number; lockTimer: number; resetsLeft: number;
  queue: PieceKind[]; bagNo: number; bagLeft: PieceKind[];   // bagLeft feeds the bag tray
  pocket: PieceKind | null; pocketUsed: boolean;
  score: number; rows: number; chain: number; bestChain: number; bails: number; piecesLocked: number;
  swellQueue: Array<{ rows: number; armed: boolean }>; swellCarry: 0 | 1; outbox: number;
}

type SimEvent =
  | { t: 'spawn'; kind: PieceKind } | { t: 'move' } | { t: 'rotate'; nudged: boolean } | { t: 'pocket' }
  | { t: 'lock'; cells: number[]; dropped: number }
  | { t: 'clear'; rows: number[]; chain: number; points: number; pearlRows: number; lowTide: number; cleanRaft: boolean }
  | { t: 'tide'; from: number; to: number; cause: 'timer' | 'swell' | 'clear' | 'bail' }
  | { t: 'swell-out'; rows: number } | { t: 'swell-cancel'; rows: number } | { t: 'swell-in'; rows: number }
  | { t: 'bail' } | { t: 'over'; reason: 'washed' | 'time' };

function createSim(opts: { mode: Mode; seed: number; comfort: ComfortLevel }): SimState;
function stepSim(state: SimState, inputs: readonly number[]): SimEvent[];   // mutates state
function receiveSwell(state: SimState, rows: number): void;                 // duel; call between steps
function landingY(state: SimState): number;                                 // for the ripple outline
function hashState(state: SimState): string;                                // tests and echo integrity
```

### 5.5 Ephemeral channel traffic (Swell Duel, through `useVersusLink`; nothing is stored)

```ts
type DuelEvent =                       // link.send — reliable, de-duplicated by the kit
  | { k: 'swell'; rows: number }       // 1–8
  | { k: 'washed'; score: number }
  | { k: 'pause'; on: boolean };

interface DuelView {                   // link.publishView — throttled by the kit to about 3 Hz
  c: string;                           // packCells of the 128 cells, 4 bits
  t: number;                           // tide
  s: number;                           // score
  q: number;                           // rows waiting in their incoming queue
  p: [kindIndex: number, rot: number, x: number, y: number] | null;   // their falling piece
}
```

`publishView` is called after every lock, every tide change, and at most every 20 steps while a piece moves.
The feature opens no channel of its own and stores no private documents other than the draft.

---

## 6. Content needed

Tone: warm, a little witty, sea and otter vocabulary, never "game over", "lose" or "fail" (overview section 8).
Everything lives in `content.ts`. Names are interpolated; copy is gender-neutral.

1. **Piece display names** (10, final): Twig, Elbow, Plank, Crate, Cleat, Hook, Boot, Swash, Backwash, Pearl.
2. **How-to steps** (5, final copy; each with a small code-drawn illustration):
   - "Stack the driftwood" — "Slide pieces sideways, tap to turn them, flick down to drop. Fill a whole row
     and it washes away."
   - "Mind the tide" — "Water rises under your stack and lifts everything. It only moves between pieces, and
     the gauge shows when the next rise is due."
   - "Clear rows to push it back" — "Every row you clear sends the tide down a row. A row with a pearl in it
     sends it down two."
   - "Stay under the rope" — "If a piece settles above the top line you're washed over. A clear that pulls it
     back under saves you."
   - "Use your pocket" — "Tuck one piece away for later. Swipe up, or tap the pocket."
3. **Clear callouts** (final): 2 rows "Two-plank" · 3 rows "Three-plank" · 4 rows "Deck clear!" · pearl row
   "Pearl row" · low tide "Low tide +150" · clean raft "Clean raft!" · chain 2 "Rolling" · chain 3 "On a
   swell" · chain 4 "Tide turner" · chain 5 and above "Unsinkable ×{c}".
4. **Wash-over lines, Rising Tide** — a pool of 12, picked with the cosmetic stream. Examples:
   - "Washed over. The sea borrowed your stack; it does that."
   - "Tide's in. Your otter is already fishing the planks back out."
   - "That swell had opinions."
   - "Up and over. Even otters get splashed."
   - "A fine raft while it lasted."
   - "High water wins this round. The driftwood will drift back."
5. **Sprint finish lines** — a pool of 8. Examples: "Time! Two tidy minutes." · "And that's the tide table
   for today." · "Paws up. Let's count the planks." · "Two minutes, well stacked."
6. **Bail-out toasts** (sprint) — a pool of 6. Examples: "Bailing out! Back in three." · "Whoops, soggy.
   Fresh well coming up." · "Your otter grabs the bucket."
7. **Voyage stages** (10 names, final; one arrival line each, builder writes all ten in this tone):
   1 Harbour Mouth · 2 Sandbar Shallows · 3 Kelp Forest · 4 Gull Rocks · 5 Lantern Reef · 6 Foggy Narrows ·
   7 Whale Road · 8 Storm Shelf · 9 Moonlit Deep · 10 Home Cove. Example arrival lines:
   - Harbour Mouth: "Past the harbour wall. The open water says hello."
   - Kelp Forest: "Through the kelp, and only a little tangled."
   - Gull Rocks: "The gulls had notes. You ignored them beautifully."
   - Foggy Narrows: "You couldn't see a thing and stacked it anyway."
   - Storm Shelf: "The shelf threw everything it had. You two threw it back."
   - Home Cove: "Home Cove. Ten stages, one well, two paws."
8. **Co-op waiting lines** (their turn; pool of 6). Examples: "It's {partner}'s turn. The well will keep." ·
   "Three pieces are waiting for {partner}. No rush on a raft." · "Your otter is minding the well."
9. **Duel round lines** (pool of 6 per outcome). Examples: "{winner} takes the round. The water was rude to
   {other}." · "Both washed over; {winner} was drier on points." · "Dead heat. The rope stays put."
10. **Notification and feed strings** — section 7.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Runs: `submitRun` does everything for endless and sprint (bests, stats, `run.first-of-day`,
`run.personal-best`, daily and challenge moments, result cards). The feature adds nothing on top for runs.

| Moment | Call | Who triggers it |
|---|---|---|
| Swell Duel series finished | kit (`versus.played`, knot on the Kelp Tug) at link settle | kit |
| Co-op stage `s` completed | `rewardMoment('coop.win', { gameId, key: '<wellId>:stage<s>' })` and `recordOutcome({ gameId, kind: 'coop', key: '<wellId>:stage<s>' })` | **both** phones: the passer after its pass succeeds, the partner when it first loads the passed well (see below) |
| Voyage arrived | `rewardMoment('coop.milestone', { gameId, key: '<wellId>:arrived' })`, `submitCoopRecord(gameId, 'voyage-pieces', placed, 'lower')`, `submitCoopRecord(gameId, 'voyage-bails', bails, 'lower')`, `stats.record('arcade-tidestack', { result: 'done', mode: 'well' })` | the phone that passed the well |
| Furthest stage (any pass) | `submitCoopRecord(gameId, 'well-stage', stage, 'higher')` | the phone that passed the well |

`coop.win` pays 5 Shells to **the phone that calls it**, so the partner's phone must call it too or only the passer
is paid. Every call is keyed and safe to repeat: whenever the lobby or `/well` loads, take the newest two voyages and,
for each one's `last`, claim every stage from `last.stageBefore` up to the stage before the current one (including
stage 10 when `arrived`). One turn can finish two stages; claim both.

Notifications (event-driven only):

- **Your turn (co-op):** after a successful pass (not when the voyage arrived), first await
  `notify.clear('arcade-tidestack:well-turn')` (my own item), then `notify.partner({ feature: 'arcade-tidestack', kind: 'turn', key: 'arcade-tidestack:well-turn',
  title: 'Your paws on the well', body: '{name} placed three and cleared {rows} rows.',
  link: link('arcade-tidestack', '/well') })` (body when `rows === 0`: "{name} placed three. Your move.").
  Opening `/well` on my turn also clears it.
- **Voyage arrived:** `notify.partner({ kind: 'info', key: 'arcade-tidestack:arrived:<wellId>',
  title: 'Home Cove!', body: 'The voyage is complete. Come and see.' })`.
- Challenge received and revealed, daily revealed and "beat your best" pings are the kit's. Swell Duel invites
  are the `LiveLobby`'s. No reminders, no "waiting for you" escalation.

Activity feed (`activity.post`, each with a key so it posts once):

- Stage 5 reached: text "reached Lantern Reef in the shared well", `together: true`,
  key `arcade-tidestack:<wellId>:stage5`.
- Voyage arrived: text "sailed the well all the way to Home Cove", `together: true`, icon 🪵,
  key `arcade-tidestack:<wellId>:arrived`.
- New raft bests, challenge reveals and the daily are posted by the kit. Nothing else posts.

Stats tracked: by the kit — plays, personal bests per variant, head-to-head from challenges and duels, co-op
wins. By this feature through joint records — `voyage-pieces`, `voyage-bails`, `well-stage`. No time-of-day or
time-spent data is stored or shown.

---

## 8. Juice and delight

- **Driftwood cells:** `drawPlankCell` in the piece's tone, pre-rendered once per tone and cell size into
  sprite canvases. Rounded corners, visible grain; cells of the bottom stack row use `{ wet: true }`. The
  falling piece gets a soft highlight; the ripple outline is a wavy dashed stroke that shimmers.
- **Water:** `drawWater` fills the water-bed row and the tide rows. A rise animates over 300 ms (render-only
  interpolation; the simulation changes at once): the surface bulges, the stack lifts with a slight overshoot
  and settle. A recede drains with a quick downward swirl and a `whoosh`.
- **Swell gauge:** fills smoothly; in its last 180 steps it wobbles and a ripple runs along the water line.
  Rises waiting to land show as a number badge that pops.
- **Lock and clear:** drop = 2 px `shakeSpec('small')` and a dust puff; lock = `sfx.play('place')`; a clear
  flashes the rows white for 6 steps, then planks split into 6–10 splinter particles that fall into the water
  with small splashes. Chains use `playChainPop(chain)` for a rising pitch. Callouts (section 6) use
  `<ScorePop>` at the cleared rows.
- **Top line:** a rope with two buoys. When any stack cell is on screen row 11 or higher the rope sways and
  tints coral and the otter looks worried; no alarm sound.
- **Otter cameos:** my otter floats in the water-bed row (`float`), `cheer` on 3- and 4-row clears and clean
  rafts, `ouch` when a swell lands, `dive` during a bail-out and comes back up with a bucket, `sleep` on the
  pause sheet. In the duel the partner's otter floats in their mini well. In the co-op well both otters float
  side by side and the one whose turn it is holds the next piece.
- **Swell Duel:** sending a swell rolls a wave from my well across to the partner pane; an arriving swell
  rolls in from their pane and stacks onto the rail with a low `sfx.tone`. Cancelling pops chevrons off the
  rail one by one with a chain pop.
- **Sprint:** the last ten seconds tick (`sfx.play('tick')`) with the timer pulsing; finish = `success` and a
  short "Time!" banner.
- **Echo:** the echo well has a faint translucent frame in the partner's colour; passing the echo's score
  mid-run makes my score do one small hop.
- **Haptics:** `haptics.light()` on drop, `medium()` on a 3–4 row clear and when a swell lands, `success()` on
  a stage completion. Haptics never carry information on their own.
- **Sound map:** shift `tick` (quiet), rotate `flip`, pocket `slide`, lock `place`, clear `match`, tide rise
  `splash`, recede `whoosh`, wash-over `lose`, bail-out `splash` then `pop`. Every sound has the visual twin
  listed above.

---

## 9. Accessibility and settings

- **No colour dependence.** Shape carries all information; tones are decoration. The swell rail distinguishes
  armed from new rows by solid versus outline as well as by colour.
- **Reduced motion / calm effects** (`useCalmEffects()`): no shake, no water bulge or wobble (the tide moves
  with a plain 150 ms slide), splinter particles replaced by a fade, callouts fade without bouncing.
- **Two complete control schemes**; the thumb pads are real buttons with accessible names, need no dragging or
  flicking, and their repeat timing is adjustable. Left-handed layout. All targets are at least 44 px, pads
  56 px.
- **Timing comfort.** Calm slows the fall and lengthens the settle time; the co-op well has no clock at all.
  The pause button is always available outside duels.
- **Screen readers.** The canvas has `role="img"` and a label "Tidestack well". A visually hidden
  `role="status"` element (`data-testid="ts-status"`, with `data-phase`, `data-score`, `data-tide`,
  `data-rows` attributes) announces: row clears with the new tide ("Two rows cleared. Tide 3."), tide rises,
  incoming swells, wash-over, time up, and whose turn it is in the well. Announcements are throttled to one
  per second.
- **Text scaling:** HUD and side-column labels scale to 200%; at large sizes the bag tray hides before the
  well shrinks below 24 px cells.
- **Settings** (pause sheet and `/controls`): control scheme, left-handed, drag distance, tap sides, repeat
  delay and speed (all per device). Sound, haptics and reduced motion come from device preferences; comfort
  level from the lobby and the pause sheet (a change applies from the next run, never mid-run).
- **Themes:** all chrome uses semantic tokens. Canvas colours come from the board kit and read well on both
  the day theme and Night Cove; the top line and ripple outline use the `ink` and `accent` tokens resolved
  from CSS variables.

---

## 10. Acceptance checklist

1. The well is 8 columns by 14 visible rows; the bag deals the nine shapes once each per bag with a pearl in
   every third bag; the same seed gives the same piece order on both phones (golden test: first 28 pieces of
   seed 12345 are fixed in a unit test).
2. Pieces shift, rotate both ways with the nudge order of section 4.3, step down, drop and pocket; the pocket
   can be used once per piece; the ripple outline always matches where a drop lands.
3. Lock delay and reset caps match the comfort table; a piece cannot be stalled past its reset allowance.
4. In Rising Tide the tide lands only at locks, on the schedule 20 s tightening to 8 s, then spring tides; each
   cleared row recedes the tide by one, a pearl row by two, and a recede below zero pays the low-tide bonus.
5. A piece locked across the top line ends the run unless its own clear pulls it back under; a blocked spawn
   ends the run; the result goes through `submitRun` and the results screen offers retry within 300 ms.
6. Sprint lasts exactly 7200 steps, produces six timer rises (a bail-out freeze delays the later ones), turns a
   wash-over into a bail-out (−500, 3 s), and records an echo under 8 KB.
7. Replaying a recorded sprint from `{ seed, comfort, inputs }` reproduces the identical final state hash and
   score (unit test over at least three scripted runs, including one with a bail-out).
8. Both control schemes work on a touch screen at 360×640 and 390×844; the left-handed layout mirrors; changes
   on `/controls` are felt at once in the try-out well and persist on the device.
9. The three comfort levels change fall speed, settle time, preview count and swell size exactly as in 4.12
   and are described in the picker.
10. Deep links work: `?mode=sprint`, `?daily=<raftDay>` and `?challenge=<id>` each land in the right run; a
    played daily, a closed challenge and a rules-version mismatch each show `<LaunchNotice>`.
11. **Two phones, async:** A plays a Sprint and sends a chase challenge; B receives the notification, opens
    it, sees A's target score and A's echo stacking beside their own well, finishes, and both phones show the
    reveal with the same Shells for both.
12. **Two phones, blind:** A sends a blind challenge; B never sees A's score or echo before finishing; the
    reveal appears on both once both are in.
13. **Two phones, live:** both ready up in Swell Duel, start on the same countdown and get the same pieces; a
    3-row clear by A shows a 2-row swell on B's rail that lands at the lock after B's next lock unless B
    cancels it; B's mini well on A's phone follows within about a second; a wash-over ends the round on both
    phones; best of three completes and the kit awards the knot.
14. Swell maths matches the four worked examples in 4.10 (unit tests), including the calm half-row carry.
15. A duel disconnect freezes both wells, shows `HoldingYourSpot`, and records no result unless the round
    finishes.
16. **Two phones, co-op:** A sets sail, places three pieces (with an undo along the way) and passes; B gets
    "Your paws on the well", sees the replay of A's turn, places three and passes back; the tide rises after
    the sixth piece; a stage completion celebrates on the passing phone and shows on the other; **each** wallet gets
    its 5 Shells exactly once however often either phone reopens the well.
17. A co-op turn played offline survives a reload as a draft and passes by itself when the phone reconnects;
    a top-line failure in the well bails out and restarts the stage without ending the voyage.
18. With no partner joined, Rising Tide and free Sprint are fully playable and the other entries show
    `PartnerGate`.
19. 60 fps on a mid-range phone with the echo well running; no allocations per frame in the render loop; no
    console errors; no network requests other than `/api`.
20. `node scripts/check.mjs arcade-tidestack` is clean and `node scripts/play.mjs arcade-tidestack` passes
    (scenario in section 11).

---

## 11. Build notes

**Size:** L, about 2,700 lines without tests (v1 scope about 1,900).

**Suggested files** (`src/features/arcade-tidestack/`):

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest: id, title "Tidestack", tagline "Stack driftwood, hold back the tide", icon 🪵, keywords `stacker`, `blocks`, `tide` | 15 |
| `rules.ts` | `RULES_VERSION`, comfort table, scoring and tide tables, `SEND`, `NEED`, `RISE`, mode table | 90 |
| `pieces.ts` | piece table, precomputed rotation states, `cellsOf`, `fits`, `tryShift`, `tryRotate`, spawn position | 140 |
| `bag.ts` | bag generator and queue | 50 |
| `sim.ts` | `createSim`, `stepSim`, lock sequence, wash-over and bail-out, `landingY`, `hashState` | 420 |
| `swell.ts` | queue, cancel, land, arm (pure functions used by `sim.ts`) | 70 |
| `coop.ts` | co-op reducer, turn assembly, document encode and decode | 220 |
| `record.ts` | recorder, echo blob build and playback driver | 90 |
| `input/drag.ts`, `input/pads.ts`, `input/repeat.ts` | gesture recogniser, pad buttons, hold-repeat; both emit input codes per step | 320 |
| `render/well.ts`, `render/side.ts`, `render/mini.ts` | canvas drawing: well, side column, mini well (echo, partner, replay) | 460 |
| `screens/Lobby.tsx`, `Play.tsx`, `Duel.tsx`, `Well.tsx`, `Controls.tsx` | screens | 700 |
| `App.tsx` | routing, deep-link translation with `useArcadeLaunch` | 80 |
| `content.ts` | all copy and pools from section 6 | 120 |
| `README.md`, `e2e.play.mjs` | notes and the two-phone scenario | — |

**Pure-logic units that need unit tests:**

- `pieces.test.ts` — four rotations return to the start for every kind; state tables match the kit shapes;
  each nudge entry is reachable (wall on the left, wall on the right, floor nudge, plank double nudge);
  clockwise and counter-clockwise try mirrored sides; crate and pearl ignore rotation; a floor nudge is
  refused with no resets left.
- `bag.test.ts` — each of the nine once per bag; pearl only in bags 2, 5, 8 …; golden sequence for one seed;
  two generators on one seed agree for 500 pieces.
- `sim.test.ts` — gravity and lock timing per comfort; reset cap; drop and step-down points; the lock sequence
  order; **tide lift and top-out** (rise lands after the top-line check; a blocked spawn after a rise washes
  over; cells above row 13 are tolerated); **clear plus recede** (1–4 rows, pearl row, low-tide bonus, clean
  raft, a clear that rescues a piece across the line); `riseInterval` and `riseAmount` tables; six rises in a
  sprint; bail-out effects; time-up on step 7200.
- `swell.test.ts` — the four worked examples; cancel order oldest first; one-piece warning; carry never above 1.
- `coop.test.ts` — legal and illegal placements; stage completion with carry-over and slack water; rise every
  six pieces using the new stage; bail-out restarts the stage; arrival mid-turn; draft replay equals direct
  play; encode and decode round trip.
- `record.test.ts` — **replay determinism** (three scripted runs hash-equal); header carries the comfort
  level; a blob over 8 KB is dropped.
- `input/repeat.test.ts` — repeat delay and speed in steps; the drop guard.

**`e2e.play.mjs` scenario** (uses the thumb pads, which are real buttons): both phones open `/controls` and
switch to pads → A starts Rising Tide and presses "Drop" until `ts-status` reports phase `over` → results
appear, A sends a chase challenge on that seed → B opens the challenge from the open list, drops until washed
over → both see the reveal → A opens the co-op well, sets sail, drops three pieces, passes → B sees "your
turn", drops three, passes → screenshots of lobby, play, results, reveal and the well on both phones. Add
Swell Duel steps (ready up on both, a few drops each, one side washes over) once that mode is built.

**Bindings (checked against the kits):**

- `rng(seed).fork(label)` exists and `.int(min, max)` is inclusive. The golden bag test catches any later change,
  which then requires a `RULES_VERSION` bump.
- Piece names are this module's own; the board kit's shape ids differ. By geometry: cleat = kit `tee`, hook = kit
  `crook`, boot = kit `hook`, swash = kit `zig`, backwash = kit `zag`; twig, elbow, plank, crate and pearl match.
  Never pass a Tidestack name to a kit function that takes a shape id.
- The exact props of `GameCanvas`, `createLoop` and `createInput` (the drag recogniser may need raw pointer
  events; attach them to the full playfield element).
- When both sides report `survived: false` the kit decides the round by score; equal scores are a tie.
- The co-op well deliberately uses one compare-and-set document rather than the platform Match kit: the Match
  kit models seat-versus-seat games with a winner and head-to-head records, which a shared-board co-op voyage
  is not (overview section 5.1 allows this fallback).
- Kit catalog entry reads: Tidestack · `sprint` (points, higher, daily, duel, ghost, about 120 s) ·
  `endless` (points, higher, duel) · models `solo`, `async-duel`, `live-versus`, `async-turns`.

**Risks:**

- *Touch feel* is the main risk. Build `/controls` with the try-out well first and tune the drag numbers on a
  real phone before anything else. Keep every threshold in one constants block.
- *Mis-drops* in the drag scheme: the drop guard, the vertical-dominance test and the spent-gesture rule are
  the protections; do not remove them to simplify.
- *Determinism:* any float or time source in `sim.ts` breaks echoes. Keep rendering interpolation entirely
  outside the simulation.
- *Layout* at 360×640 with pads: the well gets small (about 27 px cells). Hide the bag tray and echo well
  before shrinking further.
- *Scope:* the four modes share one simulation, but the duel and the co-op well each add a screen and a
  second device path. Follow the order below.

**Build order and scope split:**

- **v1 (must ship):** pure logic with tests → `/controls` try-out → Rising Tide → Sprint with echo recording
  and playback, daily and challenge entry, results → lobby, comfort picker, how-to, both control schemes,
  left-handed layout, accessibility status element.
- **Next (fully specified above; build in the same session if time allows, otherwise omit their mode cards
  and list them in the README):** Swell Duel; One Well, Two Paws.
- **Later:** same-phone versus (`SplitScreen`); extra piece bags (five-cell shapes, a "storm bag"); a calm
  no-clock solo practice mode; side-by-side replay of both sprint runs after a blind reveal; live spectating
  of the partner's co-op turn; a "keep the well moving" option after a long wait; resumable endless runs;
  tide charts on the results screen; choppier voyages after the first arrival.

---

## 12. Changes

Corrections made after the kits landed. Engineers who already coded against the earlier text should check these.

1. **Rewards (7):** `rewardMoment` and `recordOutcome` need a `key`; both phones claim `coop.win` for a stage.
2. **Swell Duel (3.3):** `link.seed` is per round, so no extra derivation; no Next round button; `ArcadeShell` gets
   `link` and draws the count and `HoldingYourSpot`; Continue solo keeps the well and ends through `finishRound`.
3. **Launches (3, 3.2):** `useArcadeLaunch` and `<LaunchNotice>` replace the hand-written guards and cards.
4. **Resume count (3.2):** the shell's own count replaces the 60-step one.
5. **Sprint rises (4.8, 10.6):** corrected arithmetic for bail-outs. No rule changed; `RULES_VERSION` stays.
6. **Tuning note, no rule changed:** a scripted player at 1 to 2.5 seconds a piece scored 8,900 to 64,000 in endless
   (4 to 11 minutes) and 4,500 to 12,750 in a sprint, which fits the kit's pars, but the tide stood at zero for about
   two thirds of the time. If real play feels like the water never matters, try `riseAmount(n) = 1 + floor(n / 4)`
   (runs become 2.5 to 4.5 minutes) and bump `RULES_VERSION`.
