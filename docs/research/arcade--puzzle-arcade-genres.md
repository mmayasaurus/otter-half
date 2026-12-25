# Research: Casual puzzle and arcade genres, and how to make them two-player

Domain: Original puzzle and arcade games for two (`arcade-` modules)
Angle: genre mechanics, juice and flow, difficulty, session length, two-player adaptations, originality boundary.

How to read this file

- **[S]** = backed by a source found in this session (see section 9). **[K]** = general genre knowledge of the
  researcher, not re-verified in this session. **[P]** = a proposal or suggested starting number for Otter Half,
  untested; tune in playtests.
- Product names appear only to identify where a mechanic was observed. Nothing here is a spec to reproduce a
  product. All Otter Half names are working titles and have **not** been checked for collisions with existing
  products; check before shipping.
- Legal notes are design guidance from secondary sources, not legal advice.

---

## 1. Headline findings

1. **Rules are free, presentation is not.** Courts treat abstract rules and mechanics as unprotected, but a game
   that copies another's specific look, piece presentation, board dimensions and display choices can infringe
   even when it only claims to copy "rules" [S: Tetris v. Xio summaries]. A matching game's *idea* (hierarchical
   merging) was unprotected while its characters, setting and object hierarchy were protectable [S: Spry Fox v.
   Lolapps summaries]. Every Otter Half game therefore needs its own board size, piece set, object ladder, theme,
   names and levels, not just new art.
2. **Async same-seed duels are the cheapest two-player adaptation and fit every score-attack genre.** A seeded
   random generator gives both phones the identical puzzle; state diverges once players choose differently, and
   a rule change alters what a seed means, so seeds must be stored with a ruleset version [S].
3. **The genres couples actually keep playing are turn-sized.** Reviewers of chat-embedded two-player game packs
   praise taking a turn "when you have time" and avoid games that are slow to finish or decided by who moves
   first [S]. Long-distance guides call out that easy-to-pick-up remote co-op is rare and that couples differ on
   wanting competition or cooperation [S]. Offer both modes for each game where feasible.
4. **The biggest complaints about commercial casual games are all monetization artifacts**: lives and energy
   timers, levels tuned to end one move short, piece offers rigged against the player, interruptive ads [S].
   Otter Half has no monetization, so it can simply delete these and be visibly fair (published piece bag,
   unlimited retries, generous undo).
5. **Juice is a small, reusable toolbox**: short screen shake (0.1–0.3 s), hit-stop of 3–5 frames, squash and
   stretch with ease-out, particles, hit flashes, trails, sound; the main warning is restraint and matching the
   effect to the core action [S]. Instant restart matters: a roughly one-second delay before the retry button was
   singled out as an irritant in a one-button game [S].
6. **Skill gaps need explicit handicaps.** Versus puzzle games handle them with per-player item toggles and
   garbage cancellation (offset) rules [S]. A couple is a fixed pairing, so a persistent, friendly handicap
   setting is more important than in matchmaking games.

---

## 2. Cross-genre toolbox

### 2.1 Juice and flow checklist (applies to every arcade module)

| Technique | Concrete guidance | Basis |
|---|---|---|
| Screen shake | 0.1–0.3 s, small amplitude, decays; scale with event size; offer a "reduce motion" switch | [S] duration; [P] setting |
| Hit-stop | Freeze 3–5 frames on big clears / impacts | [S] |
| Squash and stretch | Stretch on launch, squash on landing, ease-out scale back to 1 | [S] |
| Particles | Burst on clear, coloured by the cleared object; cap count for 60 fps on mid phones | [S] technique; [P] cap ~150 live |
| Hit flash / trails / slow-mo | Flash cleared cells white for 2–3 frames; trail on fast movers; brief slow-mo on a near miss or final clear | [S] list; [P] numbers |
| Pitch ladder | Each step of a combo / cascade plays the same synth blip a scale step higher; reset on combo end | [K] |
| Cascade pacing | Stagger chain reactions 60–120 ms apart so the player can read them | [K][P] |
| Number pops | Floating score numbers that grow with combo size | [K] |
| Anticipation | 150–250 ms "about to clear" wobble before removal | [K][P] |
| Instant retry | Retry available in under 300 ms after a fail; one large button; no forced menu trip | [S] complaint; [P] number |
| Restraint | Effects must echo the core action; too much shake overwhelms | [S] |
| Haptics | Short tick on place, double on clear, long on fail. Treat as optional: vibration support differs by phone browser, so never make feedback haptic-only | [K] verify on target devices |
| Audio unlock | WebAudio generally needs a user gesture before first sound; unlock on the first tap of the lobby | [K] |

### 2.2 Session-length and pacing targets

These are design targets drawn from general genre knowledge [K][P], not measurements.

| Genre | Solo unit | Target length | Natural "turn" for async |
|---|---|---|---|
| Falling-block stacker | sprint / timed run | 2–3 min timed; endless 3–10 min | one whole run on a shared seed |
| Match-3 level | one level | 2–4 min, 15–30 moves | one level, or 2–3 moves on a shared board |
| Block-fitting | endless run | 3–8 min | one tray (3 pieces) |
| Slide-merge | endless run | 3–10 min | one run, or N slides |
| Drop-merge (physics) | endless run | 4–10 min | one drop |
| Bubble shooter | level | 2–4 min | one shot or one level |
| Sweeper | board | 1–5 min | 1 reveal or a streak |
| Sudoku | grid | 5–20 min | one placement, or free co-op |
| Picture logic | grid | 5×5 1 min; 10×10 3–8 min | free co-op |
| Sort puzzle | level | 1–3 min | one pour, or one level |
| Tile pair / triple match | layout | 3–6 min | one pair |
| Jigsaw | picture | 24 pcs 3–5 min; 96 pcs 20+ min, spread over days | free co-op, persistent |
| Runner / tap-to-fly | run | 20–90 s | one run |
| Snake | run | 1–3 min | one run, or planned moves |
| Brick breaker | level | 2–4 min | one launch (aim-and-release variant) |
| Paddle duel | match | 1–2 min, first to 5 or 7 | live only |
| Stack / timing | run | 30–90 s | one drop |
| Micro-games | gauntlet | 60–120 s (each micro-game ~4 s) | one gauntlet |

### 2.3 Difficulty-curve patterns

- **Speed ramp** (stackers, runners, micro-games): tempo rises with progress. Micro-game collections express the
  time limit in beats, a standard game being 8 beats, about 4 s at base tempo, with explicit "speed up" moments [S].
- **Move-limit tuning** (match-3, sort, breaker): difficulty is usually defined as completion probability, and
  the move limit is the main lever [S]. Studios quote very different targets, for example "30–40% for easy and
  80–85% for hard" versus "50–60% easy and 90–95% hard" (figures as reported; the metric is the share of attempts
  that fail) and recommend testing [S]. One studio describes designers aiming a level at a specified projected
  difficulty by adjusting move count and spawn rates [S].
- **Fewer special pieces early**: a 2024 study of match-3 difficulty recommends fewer special pieces in early
  levels to keep difficulty balanced [S]. New elements are introduced fast and varied at the start of a game [S].
- **Interest spikes**: arrange levels so objective progress surges at moments, giving a visible burst [S].
- **Size ramp** (sudoku, picture logic, sweeper, jigsaw, sort): bigger grid, more colours, fewer givens.
- **[P] Otter Half stance**: no monetization means no reason for failure walls. Target first-try pass rates of
  roughly 70–85% on normal levels and 40–55% on marked "choppy water" levels, calibrated by a bot that plays each
  generated level a few hundred times at build time.

### 2.4 Two-player adaptation patterns

| Pattern | How it works | Works live / async | Platform fit | Watch out for |
|---|---|---|---|---|
| **Same-seed duel** | Both play the identical seeded challenge; compare score / time / moves | async (also live) | one duel doc + two private result docs | store ruleset version with the seed [S]; decide blind vs chase |
| **Blind duel** | Results hidden until both finish | async | private docs revealed on completion | partner never plays → expire kindly after N days, award solo result |
| **Chase / ghost** | Partner's best run replays alongside mine | async | seed + input log (a few KB) | requires deterministic simulation |
| **Garbage versus** | My clears add junk to your board; your clears cancel incoming junk | live | each phone simulates its own board; exchange attack events | skill gap; latency is tolerable because boards are separate |
| **Offset / counter** | Incoming attack can be reduced by my own clear; excess goes back [S] | live | same as above | adds comeback and tension |
| **Shared board, alternating moves** | One board; partners alternate a move (or 2–3) toward a joint goal or opposing scores | async or live | Match kit, compare-and-set | first-mover advantage [S]; keep turns tiny |
| **Shared board, simultaneous co-op** | Both act on one board at once with visible cursors | live | channel for cursors, small docs for committed state | conflicts → last-writer rules or cell locks |
| **Split information** | Each partner sees only part of the clues and may act only on part of the board [S] | live or async with chat | private docs per partner | needs an in-game ping / emoji language |
| **Relay** | Each contributes a leg; combined total | async | atomic increment | absent partner → solo leg still counts |
| **Tug-of-war** | Each success moves a shared marker toward my side | live (taps) or weekly async | one small doc, atomic increments | no shaming of the trailing partner |
| **Gifting** | Send boosters, extra moves, undo tokens with a note | async | small docs + inbox | must never become a requirement to progress |
| **Rescue / hand-off** | Stuck partner sends exact board state; other plays a few moves on it | async | snapshot doc | serialization of full board |
| **Spectate-and-assist** | Partner watches my live run and can drop helpers | live | channel + presence | cap helper rate |
| **Same-phone duel** | Split screen, one thumb each, when together | local | no network | portrait: top half rotated 180 degrees |
| **Handicap** | Per-player settings: slower speed, softer garbage, helper items on for one side only [S] | all | per-player prefs doc | present as "comfort level", chosen by the player themself |

---

## 3. Genre inventory

For each genre: mechanics, what creates juice and flow, difficulty, proven two-player forms, and the
originality boundary with a suggested direction.

### 3.1 Falling-block stackers

- **Mechanics [S][K]**: pieces fall one at a time into a well; complete rows clear. Modern conventions: "bag"
  randomizer in which each piece type appears exactly once per bag [S]; next-piece queue; a hold slot; a landing
  preview; rotation with wall kicks [S]; lock delay, the window after landing during which the piece can still
  move, which may reset on move/rotate or only on downward steps, sometimes with a hard cap [S]; soft and hard drop.
- **Versus [S]**: clears send junk rows to the bottom of the opponent's well with one random gap column;
  queued junk shown as a side meter; a player's own clears cancel queued junk before the rest lands; some games
  delay insertion until a combo ends [S]. A commonly cited table: 1 row sends 0, 2 rows send 1, 3 rows send 2,
  4 rows send 4, repeat-difficult-clear bonus +1, consecutive-clear combos add 0 rising to about +4, with a large
  bonus for emptying the well; exact values vary by game [S]. Hole-column behaviour is a tuning knob: how often the
  gap changes between rows [S]. One arcade lineage uses deterministic junk so the sender controls what is sent [S].
- **Juice**: hard-drop thud with 2–3 px shake, row flash then collapse, pitch ladder on combos, junk-meter warning
  pulse, "danger" music filter when the stack is high [K].
- **Difficulty**: gravity ramp by level; in versus the opponent is the difficulty [K].
- **Touch controls [K]**: the hard part on phones. Options: drag to move + tap to rotate + flick down to drop;
  or on-screen buttons in the thumb zone. Offer both; default to gestures with generous lock delay.
- **Originality boundary**: summaries of the Xio ruling list, among the copied protectable elements, the piece
  look, the specific well dimensions, and display choices such as junk rows, landing shadow and next-piece
  presentation [S, via secondary summaries]. **Direction [P]**: a narrower well (8 wide × 14 visible), our own
  piece bag mixing 3-cell and 4-cell shapes plus one rare single "pearl" cell, a tide-line mechanic (see
  Tidestack), our own colours and block style (rounded driftwood planks), our own names for everything.

### 3.2 Match-3 with map and objectives

- **Mechanics [K][S]**: swap two adjacent items to make a line of 3+; matches clear, items fall, new ones spawn,
  cascades chain. Matching 4, 5, or L/T shapes creates special pieces (line clear, area blast, colour clear);
  combining two specials gives bigger effects. Levels have a move limit and objectives (collect N of a colour,
  clear coverings, bring items to the bottom, free trapped things) and blockers (multi-hit crates, spreading
  growth, locked cells). Progress is a linear map of levels with 1–3 stars.
- **Alternative free mechanics [K]**: tap a connected group to pop it (collapse style); draw a path through
  adjacent same items (chain-link style); slide a whole row or column.
- **Juice**: cascade staggering, special-piece creation flourish, end-of-level "leftover moves convert to
  specials and detonate" finale, map avatar hopping forward [K].
- **Difficulty**: see 2.3; move limit and spawn rates are the levers [S].
- **Two-player forms [K]**: alternating-move versus on one board (each match charges an attack or scores);
  parallel same-level race; team maps with pooled progress; life gifting between friends (the classic social hook,
  and also a source of nagging).
- **Originality boundary**: the swap-match rule is generic; item art (sweets, jewels), specific special-piece
  looks, level layouts and map art are not ours to take. **Direction [P]**: sea-glass, shells and kelp items;
  hex-offset or 7×8 board; a "current" twist where the board drifts one column each N moves; levels generated
  and bot-calibrated rather than hand-copied; one shared map for the couple.

### 3.3 Merge puzzles

- **Lineage [S]**: grid merge games descend from a 2010 triple-merge town builder and two 2014 sliding-number
  games. **Slide-merge**: all tiles slide in a swipe direction; equal tiles combine; one new tile spawns per
  move; deterministic for a given spawn sequence [S]. **Drop-merge (physics)**: drop round objects into a
  container; two equal objects touching fuse into the next size; physics makes outcomes probabilistic and adds
  timing, since waiting lets objects settle [S]. **Merge-board** (drag-merge with orders and generators) is a
  long-form meta genre, usually energy-gated; out of scope for arcade, relevant to the Cove.
- **Why it holds people [S]**: the pull to see "the next thing" in the ladder; simple to learn, hard to master.
- **Juice**: fuse pop with squash, ladder-reveal fanfare the first time a tier appears, chain-fusion pitch ladder [K].
- **Two-player forms [K][P]**: same-seed duel (identical spawn / drop queue); alternate drops into one container
  (each drop is a perfect async turn); live versus where big fusions send pebbles to the other jar.
- **Originality boundary**: the ladder itself (which objects, in which order, with which look) is expression [S:
  object hierarchy was treated as protectable in the triple-merge case]. **Direction [P]**: our own 11-step
  sea ladder (for example: sand grain → pebble → periwinkle → cockle → scallop → starfish → urchin → crab →
  turtle → otter → moon), our own container shape (a tide pool with a sloped floor), our own sizes.

### 3.4 Bubble shooters

- **Mechanics [S][K]**: aim and fire coloured bubbles upward into a hex-packed cluster; 3+ connected same colour
  pop; anything no longer connected to the ceiling falls. Bank shots off side walls reach hidden pockets and are
  the main skill step; detaching a large hanging branch scores more than a plain match; the ceiling descends
  after a number of non-clearing shots or on a schedule [S]. A swap-with-next bubble is standard [K].
- **Juice**: aim line with one bounce preview, pop cascade with rising pitch, falling clusters with gravity and
  wobble, ceiling "creak" warning [K].
- **Difficulty**: colour count (3 → 6), ceiling speed, puzzle layouts with locked or stone bubbles [K].
- **Two-player forms [K]**: classic versus sends extra bubbles to the opponent when clusters drop; co-op with two
  launchers on one field; same-seed fewest-shots duel.
- **Direction [P]**: bubbles become air pockets holding sea creatures; launcher is the player's otter on its back;
  two-otter co-op with launchers bottom-left and bottom-right.

### 3.5 Sweeper (hidden-hazard logic)

- **Mechanics [K]**: grid with hidden hazards; revealing a safe cell shows the count of adjacent hazards; zero
  cells flood-open; flag suspected hazards; reveal all safe cells to win. Quality rules: first tap is always safe
  and opens an area; "no-guess" generation verified by a solver; chording (tap a satisfied number to open its
  neighbours). Touch needs a clear reveal/flag toggle or long-press.
- **Two-player forms [S]**: synchronized co-op where every reveal, flag and mistake is shared and the team can
  recover from errors; team penalty for wrong flags; same-board 1v1 duels; a split-information co-op where each
  partner sees numbers the other cannot and may only tap regions the other cannot, forcing communication.
  **[K]** A well-known turn-based variant inverts the goal: players alternate reveals, *finding* a hazard scores a
  point and grants another turn, majority wins.
- **Sync warning [S]**: a tutorial that modelled every tile as synced attributes reported a 20×20 board producing
  2,000+ attributes in one object. Encode the board compactly instead (see section 7).
- **Direction [P]**: hazards are sleepy sea urchins (nobody explodes; the otter says "ouch"), hex or square
  tide-pool grids, the find-to-score variant as the headline async mode.

### 3.6 Sudoku

- **Mechanics [K]**: 9×9 Latin square with 3×3 boxes; unique solution; pencil marks; difficulty graded by the
  hardest technique required rather than the count of givens. Mini variants: 4×4 and 6×6 (2×3 boxes).
- **Flow**: digit-first input (pick a digit, tap cells), highlight of same digits and peers, optional instant
  error check, auto-clear pencil marks [K].
- **Two-player forms**: nothing proven surfaced in search [S]; designs must be first-principles. **[P]** co-op
  shared grid with per-partner ink colour; claim race (each correct cell scores for whoever fills it first, a
  wrong entry locks you out for a few seconds); blind same-puzzle time duel; split-givens co-op.
- **Direction [P]**: sea-symbol skin option (nine shells) alongside digits; 6×6 "quick dip" as the default
  couple size, 9×9 as the long sit-down.

### 3.7 Picture logic (nonogram)

- **Mechanics [S]**: row and column clues list the lengths of consecutive filled runs; every filled cell is
  implied by both its row and column clue. Published puzzles are expected to have exactly one solution; a puzzle
  can be uniquely solvable yet not solvable by line-by-line logic alone; checking uniqueness is computationally
  hard in general, so generators validate with a solver [S]. Common sizes on puzzle sites are 10, 15, 20, 25 [S].
- **Phone fit [P]**: at 360 px width, 10×10 gives about 26 px cells after the clue gutter; 15×15 needs drag-paint
  plus zoom. Ship 5×5, 8×8, 10×10, 12×12 first.
- **Flow [K]**: drag to paint runs, auto-grey completed clues, optional mistake check, satisfying colour reveal of
  the finished picture.
- **Two-player forms [P]** (none surfaced in search): shared-grid co-op; split clues (one partner holds rows,
  the other columns); partner-authored puzzles.
- **Direction [P]**: all pictures are our own pixel art of Cove life; solved pictures become stickers.

### 3.8 Block-fitting on a grid

- **Mechanics [S]**: usually an 8×8 board; a tray of three pieces; drag each anywhere it fits; full rows or
  columns clear; pieces do not fall and there is no timer; the run ends when no tray piece fits. A sibling
  variant uses 9×9 with 3×3 boxes that also clear [K]. Combos for clearing on consecutive placements [K].
- **Why popular [S]**: stripped-down mechanic, constant small rewards, relaxed pace, works offline. **Complaint
  [S, secondhand]**: at least one commercial title was reported to manipulate piece offers to drive ad views.
- **Two-player forms [P]**: same-seed duel with identical tray sequence; shared board with alternating trays;
  co-op where each partner holds half the tray.
- **Direction [P]**: we are building a raft: pieces are plank bundles; published fair generator ("the tray is
  drawn from a visible bag of 15; at least one piece always fits if any single piece could").

### 3.9 Colour and liquid sort

- **Mechanics [S]**: several containers of capacity 4 hold stacked colour units; pour the top run onto a matching
  top or into an empty container if there is room; win when every container is empty or single-coloured. Empty
  containers are the key strategic resource; many versions allow unlimited undo, shifting difficulty from
  execution to experimentation; levels are typically procedurally generated after a short tutorial; difficulty
  scales with colour count and hidden layers [S]. Generating by scrambling backward from a solved state is the
  usual way to guarantee solvability [K].
- **Two-player forms [P]**: same-seed duel on fewest pours; alternating-pour co-op with a shared move budget;
  "scramble one for your partner" gifts.
- **Direction [P]**: sorting sea glass into jars or sorting shells onto driftwood pegs; hidden layers are "sandy"
  units revealed when exposed.

### 3.10 Tile matching (pair and triple)

- **Pair matching [S]**: remove pairs of identical "free" tiles from a stacked layout until none remain. About 3%
  of random deals in the classic layout are unsolvable; good implementations generate solvable deals, typically
  by building backward from a solved state; a solvable deal can still be lost by taking the wrong pair [S].
- **Path-connect variant [S][K]**: flat grid; a pair may be removed if joined by a path with at most two turns.
- **Triple-tray variant [S]**: tap tiles from overlapping layers into a holding tray; three identical tiles in
  the tray clear; the level is lost if the tray (commonly 7 slots) fills. Boosters seen: hint, undo, shuffle [S].
- **Two-player forms [P]**: alternating picks on one layout scoring by tile family; live "grab" race on a shared
  layout; shared tray co-op in the triple variant where each partner fills the same 7 slots.
- **Direction [P]**: our own tile families (tides, knots, shells, weather, constellations), our own layouts
  drawn as islands and rafts rather than the traditional shapes.

### 3.11 Jigsaw

- **Mechanics [S][K]**: cut a picture into interlocking pieces; drag pieces; pieces snap to neighbours or to the
  correct board position within a tolerance. Assist features seen: sort by edge or colour, optional rotation [S].
  Counts in a licensed-art title: 63 / 130 / 300 [S]; phone-appropriate counts are far lower [P]: 12 / 24 / 48 / 96.
- **Two-player forms [S]**: shared board with live cursors; co-op and versus modes; a user thread shows the split
  between timed separate copies and a collegial shared board.
- **Direction [P]**: puzzles cut from the couple's own photos. Content is theirs, so originality is automatic.

### 3.12 Endless runners and tap-to-fly

- **Mechanics [S][K]**: one input changes vertical velocity, gravity undoes it, obstacles turn motion into timing
  decisions, a single collision ends the run [S]. Runners add lanes, jump/slide, pickups and speed ramp [K].
- **Stickiness [S]**: the pull is problem-solving, not presentation; the surface simplicity hides a steep
  learning curve. One button, one choice after a fail: go again. Delay before retry is felt as friction [S].
- **Two-player forms [K][P]**: async best-distance duels; ghost of the partner's run; relay totals; live tethered
  co-op.
- **Direction [P]**: an otter porpoising through kelp arches, or floating downstream; our own obstacle shapes
  and pacing; no pipes, no birds.

### 3.13 Snake

- **Mechanics [K]**: a growing line moves continuously on a grid; steer to eat; crash into wall or self ends it;
  speed rises. Variants: wrap-around edges, obstacles, free-angle movement.
- **Two-player forms [K]**: live arena versus (trap the other), which is latency-sensitive; co-op length goal;
  simultaneous-turn planning versions that suit async.
- **Direction [P]**: a conga line of otter pups collecting friends; or an eel in a reef.

### 3.14 Brick breakers

- **Mechanics [K]**: paddle bounces a ball into a wall of bricks; bounce angle depends on where the ball hits the
  paddle; power-ups drop (wide paddle, multi-ball, slow). A modern turn-based variant: aim once, launch a stream
  of balls, bricks have hit counts and descend one row per launch; lose when bricks reach the bottom.
- **Two-player forms [P]**: the aim-and-launch variant is naturally turn-based: alternate launches on one shared
  wall; live co-op with a paddle at each end and a brick band in the middle.
- **Direction [P]**: pearls bouncing off clams and barnacles; "bricks" are clam shells that open when cleared.

### 3.15 Paddle duels

- **Mechanics [K]**: two paddles, one ball, score when the opponent misses; speed rises per rally; spin from paddle
  motion. Air-hockey variant uses free 2D mallets.
- **Networking [K]**: without a server simulation, use authority hand-off: the phone whose side the ball is
  approaching owns the ball; ownership flips at the midline. Hide latency with a short ease when ownership changes.
- **Direction [P]**: otters batting a pearl across a tide pool; currents bend the path.

### 3.16 Stacking and timing

- **Mechanics [K]**: a slab slides back and forth; tap to drop; the overhang is trimmed, so the tower narrows;
  perfect drops keep width and build a streak. Other one-tap timing games: stop the needle in the zone, jump on
  the beat.
- **Two-player forms [P]**: alternate drops on one tower (each drop is a 5-second async turn); best-height duels.
- **Direction [P]**: stacking flat stones into a cairn on the otter's belly.

### 3.17 Micro-game collections

- **Mechanics [S]**: a rapid sequence of tiny games, each about 4 s (8 beats at base tempo) with a one- or
  two-word instruction; failing costs one of 4 lives; tempo increases with explicit "speed up" beats; a longer,
  more complex "boss" game caps a set; stages run roughly 9–25 micro-games [S]. Much of the fun is working out
  the control in the first second [S].
- **Two-player forms [K][P]**: simultaneous same-sequence duel with a split-screen result after each game;
  shared-lives co-op; async "beat my gauntlet".
- **Direction [P]**: all micro-games are our own otter chores and beach moments; our own framing device (a tide
  clock instead of a bomb fuse).

---

## 4. What people love

- **Turn-when-you-can play**: responding when you have time, no real-time pressure, busy schedules do not break a
  game [S].
- **One small shared thing per day**: a single daily puzzle gives people something to talk about; a spoiler-free
  result grid lets you share success without the messy details; the habit becomes a ritual because it is
  communal; comparison is of attempts, not a ranked ladder, which keeps pressure low [S].
- **"Next thing" curiosity** in merge ladders [S]; **big detach / cascade moments** in bubble and match games [S][K].
- **Low-stakes, relaxed puzzles**: no gravity, no timer, playable offline [S].
- **Unlimited undo** in sort puzzles, which invites experimenting [S].
- **Simple restart**: one button, straight back in [S].
- **Co-op that is easy to pick up** is valued precisely because it is scarce for remote couples [S].
- **Having both competitive and cooperative options**, since couples differ [S].
- **Readable chain reactions and strong audio-visual feedback** [S][K].
- **Collecting finished pictures / completed sets** as a by-product of puzzles [K].

## 5. What people complain about

- **Lives and energy systems**: waiting or paying after a handful of attempts; long cooldowns on requesting lives [S].
- **Engineered difficulty**: levels that end one move short; levels that feel impossible without boosters;
  suspicion that difficulty changes overnight [S, anecdotal].
- **Rigged randomness**: reports that piece offers are manipulated to push ads [S, secondhand].
- **Ads**: interruptive frequency, and ads that show gameplay the game does not contain [S].
- **Restart friction**: animations that delay the retry button [S].
- **First-mover advantage and slow games** in turn-based two-player packs: players avoid games decided by who
  starts and games that take too long to finish [S].
- **Unfair two-player seeds**: players notice when two players get different random sequences, and ask for seed
  sharing to compete on the same puzzle [S].
- **Mobile co-op that is unreliable or bolted on** [S].
- **Unsolvable or guess-forcing deals** in sweeper and tile matching [S][K].
- **Skill gaps** making versus modes one-sided; handicap options are the remedy that reviewers found workable [S].
- **Fiddly touch controls** in stackers and large picture-logic grids [K].
- **Nagging social requests** (ask friends for lives) [K].

---

## 6. Ideas for Otter Half

### 6.1 Cross-arcade features (build once, every game benefits)

1. **Tide Pool Daily (same-seed daily challenge).** One seeded challenge per local day, rotating across arcade
   games. Both partners get the identical seed. Results are a spoiler-free emoji card auto-posted to chat. Both
   finishing on the same day earns a Pearl; a solo finish earns Shells. No streak counter shown as a threat;
   show "days we both dipped in" as a growing shoreline instead.
2. **Blind duel and chase duel wrapper.** Any score-attack game can issue a duel: seed + ruleset version +
   mode. *Blind*: both results are private docs revealed together. *Chase*: the first result is visible as a
   target. If the partner has not played in 3 days the duel closes gently and the solo score still counts.
3. **Otter ghosts.** Store seed + compressed input log for a best run; replay the partner's otter as a
   translucent ghost in runners, stackers and the cairn game. Needs deterministic fixed-step simulation.
4. **Message-in-a-bottle helpers instead of lives.** There are no lives or energy anywhere. Helpers (undo, extra
   three moves, hint, shuffle) are earned only from co-op play or sent by the partner with a short note. A helper
   is never required to pass anything.
5. **Rescue hand-off.** "I'm stuck, take the wheel": sends the exact board snapshot; the partner plays up to
   three moves on it and sends it back, with a replay of what they did.
6. **Comfort levels (self-chosen handicap).** Each partner sets their own comfort level per game: fall speed,
   incoming junk multiplier (0.5× / 1× / 1.5×), helper items on for one side only, aim-line length. Displayed
   neutrally as a wave icon, never as "easy mode".
7. **Kelp Tug (weekly meta tug-of-war).** Every duel won moves a marker one knot toward the winner's side of a
   kelp rope; co-op wins move a second marker up a shared "together" meter. The week's rope winner picks
   something small from the Together pillar (next date idea, playlist, who chooses dinner). Resets weekly.
8. **Same-phone mode.** For the sofa: split-screen portrait with the top half rotated 180 degrees, one thumb
   each, for the paddle duel, tug taps, reaction micro-games and the cairn game.
9. **Backseat otter (spectate-and-assist).** When both are online, the partner can watch a live run and tap to
   send a limited helper (one bubble of slow-motion per 20 s) or just emoji cheers that appear in the playfield.

### 6.2 Original game concepts (working titles; sizes per brief section 6)

Legend for modes: **V** versus, **C** co-op, **A** async, **L** live, **S** solo fallback.

| # | Working title (module id) | Genre root | Core twist that makes it ours | Two-player model | Size |
|---|---|---|---|---|---|
| 1 | **Tidestack** (`arcade-tidestack`) | falling-block stacker | 8×14 well; driftwood bag of 3- and 4-cell pieces plus a rare single "pearl"; a tide line rises every 20 s and row clears push it back down; cells under water lock slower | **V/L** "barnacle rows" with cancel-before-landing and a visible incoming meter; **V/A** 2-minute same-seed sprint with ghost; **C/A** "one well, two paws": alternate pieces in a persistent well; **S** endless | L |
| 2 | **Sea Glass Swap** (`arcade-seaglass`) | match-3 with map | 7×8 board; every 5 moves the "current" shifts the bottom row one cell sideways; our own specials (wave = row, whirlpool = 3×3, moonstone = colour) | **C/A** one shared voyage map, either partner can clear the next level, stars pooled, a level cleared by both gives a Pearl; **V/A** "pass the board": alternate 2 moves each on one board, filling opposing tide meters; **S** always playable | L (kit-worthy: board engine + levels) |
| 3 | **Raftwright** (`arcade-raftwright`) | block-fitting | 8×8 raft deck; plank-bundle pieces from a visible fair bag; completing a row *and* column together launches the raft section for bonus | **C/A** shared deck, each partner holds 2 pieces of a 4-piece tray and they alternate placements; **V/A** same-seed duel; **S** endless | M |
| 4 | **Tidepool Drop** (`arcade-tidepool-drop`) | physics drop-merge | 11-step sea ladder ending in a moon; pool with a sloped sandy floor; gentle periodic "swell" nudges everything | **C/A** alternate drops into one shared pool (each drop is a turn; state stored after settling); **V/A** same drop queue duel; **V/L** big fusions send pebbles | M–L |
| 5 | **Pearl Slide** (`arcade-pearl-slide`) | slide-merge | 4×4 or 5×5; tiles are the same sea ladder as icons rather than numbers; one "rock" cell that never moves changes the puzzle | **V/A** same spawn-sequence duel; **C/A** alternating swipes toward a shared tier goal; **S** | S |
| 6 | **Bubble Reef** (`arcade-bubble-reef`) | bubble shooter | two otter launchers at bottom-left and bottom-right; creatures inside bubbles swim away when freed | **C/L or A** alternate shots on one reef; **V/A** fewest-shots same-seed puzzle; **V/L** dropped clusters send bubbles across | M–L |
| 7 | **Urchin Hunt** (`arcade-urchin-hunt`) | sweeper | sleepy urchins; "find to score": finding an urchin scores and grants another reveal; one-use "sonar ping" reveals a 3×3 count | **V/A** alternating turns on a 12×12 board with 31 urchins, first to 16; **C/L** shared classic board with cursors and no-guess generation; **C** split-view variant where each sees only their half's numbers | M |
| 8 | **Tide Tables** (`arcade-tide-tables`) | sudoku | 6×6 "quick dip" default and 9×9; optional shell symbols; per-partner ink colours | **C/A+L** shared grid, both pencil and ink, live cursor; **V/L** claim race with 4 s lockout on a wrong entry; **V/A** blind time duel; **C** split-givens | M |
| 9 | **Sand Sketches** (`arcade-sand-sketches`) | picture logic | finished pictures become Cove stickers; partner-authored puzzles | **C/A** shared grid; **C/L** "half the clues": one holds row clues, the other column clues; **gift**: draw a 10×10 picture, the app verifies it is line-solvable and unique, partner solves it to reveal a note | M |
| 10 | **Glass Jars** (`arcade-glass-jars`) | colour sort | jars of sea glass; sandy units hide their colour until exposed; unlimited undo | **V/A** fewest-pours duel on a shared seed; **C/A** alternating pours with a joint move budget; **gift** scramble-for-you levels | S–M |
| 11 | **Driftwood Pairs** (`arcade-driftwood-pairs`) | tile pair matching | our tile families and island-shaped layouts; always-solvable deals built backward | **V/A** alternate picks, score by family with a bonus for same-family runs; **V/L** grab race; **C** clear the island together | M |
| 12 | **Triple Net** (`arcade-triple-net`) | triple-tray matching | a fishing net of 7 knots is the tray; layered beach finds | **C/A** shared net, alternating taps: your pick can set up or rescue your partner's; **V/A** same-layout fewest-taps | S–M |
| 13 | **Memory Mosaic** (`arcade-memory-mosaic`) | jigsaw | cut from the couple's own photos; 12–96 pieces; persistent across days | **C/A+L** shared board with live cursors when both are on; **surprise**: one partner secretly prepares a photo with a note that is revealed on completion | M–L |
| 14 | **Hold Paws** (`arcade-hold-paws`) | runner / tap-to-fly | two otters floating downstream holding paws; each player steers one; drift too far apart and the hold breaks, reunite to restore it | **C/L** signature live co-op; **C/A** the absent partner's otter is driven by their last ghost run; **S** AI partner otter | M |
| 15 | **Kelp Dash** (`arcade-kelp-dash`) | one-tap flyer | porpoising arc instead of flap physics: hold to dive, release to leap; seeded daily course | **V/A** ghost chase on the daily course; **C/A** relay: combined distance fills a weekly voyage map | S |
| 16 | **Pup Parade** (`arcade-pup-parade`) | snake | a conga line of otter pups; **planning duel**: each partner secretly programs 3 moves, both resolve together | **V/A** simultaneous hidden moves (private docs, revealed together), no first-mover advantage; **C/L** two lines must not cross; **S** classic | M |
| 17 | **Clam Clatter** (`arcade-clam-clatter`) | aim-and-launch breaker | pearls ricochet through clams with hit counts; the wall advances one row per launch | **C/A** alternate launches on one persistent wall: how many rows can we survive; **V/A** same-seed duel | M |
| 18 | **Pearl Volley** (`arcade-pearl-volley`) | paddle duel | currents curve the pearl; first to 7; authority hand-off networking | **V/L**; **same-phone** split screen; **S** AI otter with three comfort levels | S–M |
| 19 | **Cairn** (`arcade-cairn`) | stack / timing | flat stones on the otter's belly; breathing sway makes the target move | **C/A** alternate drops on one cairn, each a 5-second turn, joint height record; **V/A** whoever topples it; **same-phone** | S |
| 20 | **Splash Party** (`arcade-splash-party`) | micro-game collection | 4-second otter chores to a tide-clock beat; 3 lives; speed-ups; a longer finale game | **V/L** same sequence simultaneously with split result after each; **C/L** shared lives; **V/A** beat my gauntlet | L, ideal for parallel build: a tiny micro-game interface plus 20–30 files of ~80 lines each |
| 21 | **Kelp Tug** (`arcade-kelp-tug`) | tug-of-war | rhythm taps on the swell rather than mashing, so speed does not beat timing | **V/L** and **same-phone**; also hosts the weekly meta rope (6.1 #7) | S |
| 22 | **Lantern Paths** (`arcade-lantern-paths`) | path-connect logic | connect matching lanterns without crossing; each partner may only draw their own colours | **C/L or A** split-ownership puzzle that needs both | S–M |

### 6.3 Suggested v1 shortlist for the planner

Ranked by couple value × async fit ÷ build cost [P]:

1. Tide Pool Daily + duel wrapper (cross-arcade glue; small)
2. Urchin Hunt (turn-based, Match kit, tiny turns, no first-mover problem if the starter alternates)
3. Raftwright (simple, relaxing, strong same-seed duel, good shared-board co-op)
4. Cairn (smallest possible async turn)
5. Tidestack (the marquee versus game; largest input and feel risk)
6. Sand Sketches with partner-authored puzzles (most "coupley" puzzle)
7. Tidepool Drop (shared pool alternate drops)
8. Splash Party (parallelizable content)
9. Memory Mosaic (uses the couple's own photos)
10. Hold Paws (signature live co-op; needs good realtime)

---

## 7. Platform implications for arcade modules

- **Determinism**: seeded PRNG from the Game kit; fixed timestep (for example 60 Hz logic decoupled from
  render); integer or fixed-point game logic; separate RNG streams for gameplay and cosmetics so particles never
  shift the sequence. Persist `{seed, rulesetVersion}` with every duel, daily and ghost [S for versioning need].
- **Live versus without a server simulation**: each phone simulates only its own board; the channel carries
  attack events (`{type, amount, seq}`) and a compact board snapshot a few times per second for the opponent
  mini-view. A stacker well of 8×14 is 112 cells, about 60 bytes at 4 bits per cell.
- **Paddle / shared-ball games**: authority hand-off at the midline [K]; if the channel drops, pause with a
  friendly "lost the current" overlay and resume or settle as a draw.
- **Shared boards**: do not store each cell as its own field or document; a tutorial doing so hit 2,000+ synced
  attributes for a 20×20 board [S]. Use one small document with a packed string or bitfield and compare-and-set
  for turn moves, or an append-only move log replayed locally.
- **Physics co-op (Tidepool Drop)**: do not sync physics frames. For alternating drops, the acting phone
  simulates to rest and commits the settled body list (id, tier, x, y, rotation: a few hundred bytes).
- **Hidden simultaneous moves** (Pup Parade planning duel, blind duels): author-private documents revealed when
  both exist.
- **Generators need solvers**: sweeper no-guess check; sudoku uniqueness and technique grading; picture-logic
  line-solver for uniqueness; sort and tile deals built backward from solved; match levels calibrated by bot
  playouts. All are pure functions and good unit-test targets.
- **Trust**: a two-person private space needs no anti-cheat; accept client-reported results.
- **Shared arcade kit candidates [P]**: `arcade-kit` with duel wrapper, daily seed service, run recorder and
  ghost player, comfort-level prefs, result-card renderer, grid-board helpers (packed encode/decode, flood fill,
  line clear), same-phone split-screen shell.

---

## 8. Originality boundary: quick reference

| Generally free to use | Do not take |
|---|---|
| Abstract rules: falling pieces clear full rows; swap to match three; merge equals into the next tier; reveal counts of adjacent hazards; Latin-square constraints; run-length clues | Product and mode names, and coined terms for pieces or moves |
| Generic interface conventions that are functional: a preview of the next piece, an undo button, a move counter | A specific product's piece colours and styling, board dimensions combined with its look, signature animations and screen layout |
| Traditional public-domain puzzles and their generic names: sudoku, nonogram / picture logic, jigsaw, snake, mahjong-style tile matching | Characters, settings, object ladders and item hierarchies |
| Mathematical shapes (polyominoes), hex and square grids | Hand-made level layouts, map art, music, sound effects, tutorial and flavour text |

Practical rules for every arcade spec:

1. Own title, own nouns for every piece, power and mode.
2. Change at least two structural parameters versus the best-known product in the genre (board size, piece set,
   ladder length, tray size) and add one signature twist that alters decisions (tide line, drifting current,
   shared tray, hidden simultaneous moves).
3. All levels and layouts generated or hand-made by us; all art drawn in code in the Cove style.
4. Generic names for genres in UI copy: "stacker", "paddle duel", "brick breaker", "picture logic", "sweeper".
5. Run a name-collision search on each working title before release.

Case notes: in the stacker case the court rejected the defence that only rules and functionality were copied and
found several audiovisual elements protectable [S]. In the triple-merge case the court, at the pleading stage,
treated the hierarchical matching idea as free but the specific characters, setting and object hierarchy as
protectable expression [S]. The final outcome of that second case was not confirmed in this session.

---

## 9. Sources

Legal boundary
- https://en.wikipedia.org/wiki/Tetris_Holding,_LLC_v._Xio_Interactive,_Inc.
- https://docs.justia.com/cases/federal/district-courts/new-jersey/njdce/3:2009cv06115/235418/61
- https://www.pcgamer.com/court-declares-tetris-clone-a-breach-of-copyright-big-implications-for-derivative-games/
- https://en.wikipedia.org/wiki/Spry_Fox,_LLC_v._Lolapps,_Inc.
- https://www.gamedeveloper.com/business/spry-fox-attacks-the-clones
- https://fkks.com/news/how-courts-view-copyright-protection-for-video-games

Stackers and versus systems
- https://tetris.wiki/Garbage
- https://tetris.wiki/Line_clear
- https://tetris.wiki/TGM%20Versus%20Mode%20Guide
- https://harddrop.com/wiki/Guideline_compliant_game_differences
- https://tetris.fandom.com/wiki/Guideline
- https://tetrowars.com/wiki/garbage
- https://gamertagmythras.com/blog/tetris/tetris-scoring-and-attack-guide
- https://gamertagmythras.com/blog/tetris/tetris-randomizers-explained
- https://dev.to/sendotltd/tetris-in-vanilla-js-srs-rotation-7-bag-randomizer-and-why-you-should-separate-game-logic-from-4d25
- https://github.com/mingli1/tetris
- https://puyonexus.com/wiki/Sousai
- https://sirlin.net/articles/designing-puzzle-strike
- https://kotaku.com/leveling-the-playing-field-5530520

Match-3 and level difficulty
- https://downloads.hci.informatik.uni-wuerzburg.de/2024-CoG-RoyalCrush.pdf
- https://arxiv.org/html/2107.03305v2
- https://gameworldobserver.com/2019/09/27/playrix-levels-elements-match-3
- https://devtodev.com/education/articles/en/381/game-level-progression
- https://gamedeveloper.com/design/the-player-s-progress-designing-levels-for-mobile-puzzle-games
- https://en.wikipedia.org/wiki/Tile-matching_video_game

Merge, block-fitting, sort
- https://jboger.substack.com/p/lessons-from-a-smart-watermelon
- https://www.arkadium.com/blog/games-like-2048
- https://thehuronemery.com/12426/culture-and-entertainment/the-rise-of-block-blast/
- https://www.lilachbullock.com/what-makes-block-blast-style-puzzle-games-popular/
- https://courses.cs.ut.ee/2023/cg/fall/Main/Project-GlitteryWaterPuzzle
- https://beytullahkalay1.itch.io/water-sort

Bubble shooters
- https://dinogame.gg/blog/mastering-bubble-shooter/
- https://support.arkadium.com/en/support/solutions/articles/44002637349--bubble-town-how-to-play-tips-scoring
- https://phaser.io/news/2025/09/bubble-shooter-in-phaser-part-2

Logic puzzles
- https://en.wikipedia.org/wiki/Nonogram
- https://www.puzzles.wiki/wiki/Nonogram
- https://buttondown.com/jaffray/archive/nonograms/
- https://liacs.leidenuniv.nl/home/kosters/nvti2012.pdf
- https://dev.to/andrewmorgan/building-a-collaborative-ios-minesweeper-game-with-realm-1hi4
- https://studio-shimazu.itch.io/blindmine
- https://minotalen.itch.io/meansweeper
- https://store.steampowered.com/app/5121640/

Tile matching and jigsaw
- https://en.wikipedia.org/wiki/Mahjong_solitaire
- https://dev.to/dev_nash/most-free-mahjong-games-can-deal-you-a-board-you-cant-finish-i-built-mine-backwards-1cia
- https://mahjong-pro.com/mahjong-solitaire-strategy-guide/
- https://ar5iv.labs.arxiv.org/html/2010.09014
- https://apps.apple.com/us/app/id1673641825
- https://apps.apple.com/app/id1572661625
- https://github.com/calvincheng/jigly
- https://store.steampowered.com/app/1478220/Puzzle_Together
- https://logankemper.itch.io/puzzle-playoff

Arcade, micro-games, game feel
- https://gamedeveloper.com/business/a-flappy-case-of-a-flappy-bird
- https://gamedeveloper.com/business/press-copy-a-competitive-evaluation-of-flappy-bird-and-ironpants
- https://www.seeles.ai/resources/blogs/flappy-bird-game-mechanics
- https://techradar.com/computing/websites-apps/flappy-bird-reboot-will-never-match-the-awfulness-of-the-original-and-thats-a-problem
- https://www.mariowiki.com/Microgame
- https://en.wikipedia.org/wiki/WarioWare
- https://gamestudies.org/0501/gingold
- https://www.gamesradar.com/warioware-inc-minigame-mania-rnailed-generations
- https://www.gameanalytics.com/blog/squeezing-more-juice-out-of-your-game-design
- https://gamedeveloper.com/design/6-mistakes-that-ll-drain-the-juice-out-of-your-game
- https://itch.io/blog/1059831/making-a-game-feel-juicy-with-simple-effects
- https://slicker.me/python/game_feel_pygame.htm

Two-player, async and couples
- https://www.gamedeveloper.com/game-platforms/analysis-asynchronicity-in-game-design
- https://dev.to/gowtham_r_2002/one-seed-same-puzzle-for-everyone-seeded-rng-for-a-fair-daily-challenge-1h7d
- https://tilnote.io/pages/6ab61e590d78002f3fc96c8f.md
- https://apps.apple.com/app/gamepigeon/id1124197642
- https://www.macobserver.com/tips/round-ups/best-imessage-games/
- https://www.pocketgamer.com/sky-children-of-the-light/coop-couples-games
- https://www.gameinformer.com/2019/04/01/eight-games-to-enrich-your-long-distance-relationship
- https://plarium.com/en/blog/best-games-for-couples-online-in-2026-play-together-anywhere/
- https://www.jackboxgames.com/two-player-games-long-distance-date
- https://techradar.com/opinion/wordle-is-now-more-ritual-than-game-and-im-fine-with-that
- https://news.ufl.edu/2022/01/why-we-wordle/
- https://www.tomsguide.com/opinion/wordle-helps-me-and-my-dad-keep-in-touch-heres-how

Player complaints
- https://techradar.com/pro/the-dark-side-of-free-mobile-games-how-developers-reverse-engineer-your-patience-to-milk-ad-revenue
- https://unstar.app/blog/candy-crush-royal-match-gardenscapes-homescapes-toon-blast-puzzle-games-ranked-2026
- https://www.androidcentral.com/phones/abusive-ad-practices-have-killed-mobile-gaming-for-me
- https://www.appgamer.com/lilys-garden/reviews/
- https://www.phonearena.com/news/5-things-wrong-with-mobile-gaming_id125837

Research limits: 22 searches, results read as search summaries rather than full pages. Sudoku and picture-logic
two-player modes, session-length figures, touch-control conventions and several mechanics marked [K] were not
found in sources and rest on general knowledge. Complaint data is editorial and app-review based, not a survey.
