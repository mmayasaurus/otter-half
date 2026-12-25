# Splash Duels — `arcade-splash-duels`

Kind: feature · Size: L · Priority: 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/services`, `@/core/nav`
Genre word in UI: **micro-duels**. `RULES_VERSION = 1`.

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`. Where a kit or core
API named here differs from the owner's reference in `docs/api/*.md` or a kit `README.md`, the reference wins;
the behaviour described here does not change.

Vocabulary (ours; keep it in UI and in code): **splash** (one micro-game, 8 to 25 seconds), **series** (a live
best of five), **gauntlet** (three seeded splashes scored as points), **tide clock** (the draining time bar
every splash shares), **slip** (any mistake: false start, wrong tap, wrong key), **washed out** (a splash
interrupted part-way: it starts over with fresh prompts and costs nothing), **Pebble** (the practice otter bot), **clap** (one High Five attempt).
Never use lives, game over, lose, loser, fail, streak, easy mode.

**Naming change against the architect's brief.** The rhythm tug-of-war splash is called **Heave Ho**
(`heave-ho`), not "Kelp Tug": `arcade-kit` already owns Kelp Tug as the name of the weekly rope, and two
different things with one name in the same arcade would confuse both players and code. Everything else about
that splash is as briefed.

---

## 1. Summary and fantasy

Two otters at the splash pool, daring each other: who spots the leaping fish first, who keeps the beat on the
rope, who can count shells in a blink. A series is five tiny duels in about three minutes, each one a
different skill, so nobody is "the one who always wins". Both phones play the same seeded prompts on their own
screen with zero lag, and only the scores cross the wire, so a slow connection can never decide a splash.
When the partner is away the same splashes become a sealed three-splash gauntlet to send, or a practice round
against Pebble, the pool's unbothered resident otter.

---

## 2. Modes and two-player model

| Mode (id) | Model | What it is | Where state lives | v1 |
|---|---|---|---|---|
| **Best of five** (`live`) | live versus, parallel | Ready check, synced 3-2-1, five different splashes, split result card after each; the series winner takes a knot | `useVersusLink` events (ephemeral) + one small series document per member | must |
| **Gauntlet** (`gauntlet`, variant `gauntlet3`) | solo, async duel, Daily Dip | Three seeded splashes, 0 to 3,000 points | Local + private resume save + `submitRun` | must |
| **Practice with Pebble** (`practice`) | solo versus bot | Any single splash, or a bot best of five | Local only + per-splash records | must |
| **Same phone** (`same`) | same-phone | Split screen, top half rotated; Quick Paws, Heave Ho, High Five | Local only | next |
| **High Five** (`high-five`) | live co-op | Both tap as close together as possible on the shared clock; closeness is the score | Channel (ephemeral) + joint record | next |

Exactly what each partner sees and does:

- **Best of five, both online.** Each phone shows the same splash title and instruction under the same synced
  3-2-1, then its own copy of the splash. During play a slim partner strip shows the partner's otter and a
  progress bar (and, in Heave Ho, the shared rope). Points are hidden until both have finished; then both
  phones show the same split result card, and about five seconds later the next splash starts by itself.
  Nothing either player does can change what the other sees mid-splash.
- **Gauntlet.** One partner plays three splashes alone, any time, online or offline. Sent as a challenge it
  is sealed (blind) or shown as a target (chase) by `arcade-kit`; the other partner plays the same seed later.
  As the Daily Dip, both play the same seed on the same Raft day and the kit reveals the pair.
- **Practice.** Entirely local. Pebble's score is computed from the same prompt and shown beside yours.
- **Same phone.** One phone lies between two people. The signed-in member plays the bottom half; the top half
  is rotated 180 degrees for the other player. Results stay on that phone.
- **High Five.** Both phones show a ring closing on two raised paws. Each taps when they feel the ring close;
  the score is how close together the two taps were, not how close either was to the ring.

When the partner is away, offline or busy:

| Situation | What happens |
|---|---|
| Partner not online (`usePresence().online === false`) | The Best of five card shows "Needs you both here" with two actions: **Practice with Pebble** and **Send a gauntlet**. High Five shows the same. Gauntlet, practice and same-phone work |
| Partner is online but elsewhere in the app | Best of five opens the kit's `LiveLobby` (which carries the invite nudge). No repeated pings |
| Not paired yet (`usePartner() === null`) | Gauntlet (free play), practice and same-phone (top seat labelled "Guest otter") work. Best of five, High Five and the challenge button render inside `PartnerGate` |
| No connection | Free gauntlets and practice work fully offline; `submitRun` is optimistic and syncs later. Live modes need both phones online |
| Partner leaves mid-series | The finished splashes are kept and the kit's live lobby offers to pick the series up for 12 hours. Not picked up, it stays **unfinished**: no knot, no result, no head-to-head entry (section 4.5) |

Comfort levels are per member and shown openly on the lobby, every live intro card and every result card. In
versus they change only that player's own generosity windows, never the prompts (section 4.2).

---

## 3. Screens and flows

Routes are inside `/f/arcade-splash-duels`. `App.tsx` translates the contract's deep-link parameters on entry:
`?daily=<raftDay>` → `/gauntlet?daily=<raftDay>`; `?challenge=<id>` → `/gauntlet?challenge=<id>`;
`?mode=live|gauntlet|practice|same|high-five` → that route; `?match=` is not used by this module and opens
the lobby.

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-splash-duels" modes hero extras />`. The kit renders bests for `gauntlet3`, the
rivalry line, open challenges, today's dip entry, the comfort picker and how-to-play.

- **Hero:** two otters facing each other across a ring of ripples, tinted with the members' colours; a sprat
  mid-leap between them. With no partner, one otter and Pebble.
- **Mode cards**, in this order: *Best of five* ("Five tiny duels, about three minutes", `live-versus`,
  `needsPartnerOnline`), *Gauntlet* ("Three splashes, one score. Send it sealed.", `async-duel`), *Practice
  with Pebble* ("Any splash, no audience", `solo`), and when built *Same phone* ("One phone between you",
  `same-phone`) and *High Five* ("Tap together. That's the whole game.", `live-coop`, `needsPartnerOnline`).
  Unbuilt modes are not listed.
- **Extras panel "Recent series"**: up to five rows from the series documents (section 5), newest first:
  "Tue · Mara 3, Sam 1" or "Mon · unfinished at 2–1 · no knot, no worries", or for one that can still be picked up "2–1 so far · pick it up". Empty state: "No series yet.
  Best of five takes about three minutes."
- **Extras row "Splashes we sit out"** opens a sheet (section 9).
- `<ComfortPicker describe>` lists the levers from section 4.2 in plain words.
- Loading: cached documents render immediately; no spinner. Error: the kit lobby's own states.

### 3.2 The splash runner (`SplashRunner`, used by every mode)

One component runs one splash from intro to score. Layout inside `<ArcadeShell wakeLock>`:

```
┌──────────────────────────────┐
│ HUD: mode strip · tide clock │  mode strip = series pips, gauntlet "2 of 3 · 1,515", or "You vs Pebble"
├──────────────────────────────┤
│ partner strip (live / bot)   │  28 px: avatar, progress bar, "done" tick
├──────────────────────────────┤
│                              │
│   splash playfield           │  at least 328 × 440 CSS px on a 360 × 640 phone; `touch-action: none`
│   (inputs in the lower 60 %) │
│                              │
└──────────────────────────────┘
```

Phases:

1. **Intro** (2,200 ms in solo modes; in live it lasts exactly as long as the link's countdown): a card with
   the splash icon, title in display type, the **verb line** (two to five words, such as "Tap when the fish
   jumps") and a 1-second looping miniature of the gesture. In solo modes a tap after 600 ms skips to "Go".
   The player's comfort chip sits on the card.
2. **Play**: the splash's `Play` component, the tide clock draining over this player's window. The last
   3 seconds pulse the clock and tick (the tick has the pulse as its visual twin).
3. **Outro** (700 ms): input freezes, the playfield dims, the points count up from 0 with the splash's own
   one-line stat ("avg 312 ms · 1 false start").
4. The runner returns a `SplashScore` to the mode screen.

A splash is never paused. If the page becomes hidden or the pause sheet is opened during the play phase, the
splash is **washed out** on this phone and starts over with fresh prompts (sections 4.5 and 4.6). In solo modes the
pause button during play shows a confirm: "Step out? This splash will start over with new prompts." with **Stay** /
**Step out**. In live play the kit's shell owns pausing and leaving.

### 3.3 Best of five (`/live`)

1. `const link = useVersusLink<SplashEvent, SplashView>({ gameId, variantId: 'gauntlet3', bestOf: 5,
   rulesVersion: RULES_VERSION })`.
2. `idle` / `waiting` → `<LiveLobby link onSolo />`, a whole screen of the kit's: ready check, invite nudge when the
   partner is away, the refresh notice when the two apps differ, and "pick up 2–1" for an open series. `onSolo` opens
   `/practice`. It has no room for panels of ours.
3. `countdown` → the board in `<ArcadeShell link>`, which draws the synced 3-2-1. Under it, the runner's intro card
   for this round with `<SeriesScore>`, "Splash 2 of 5" and
   both players' comfort chips (`usePartnerComfort` for theirs).
4. `playing` → play phase starting at `link.startAt`. The partner strip shows `link.partnerView.p`.
5. My splash ends → outro, then a waiting card over the dimmed playfield: my points, "{Partner} is still
   splashing…" and their progress bar. There is no time limit on this wait while the link is `playing`.
6. Both results in (`link.rounds` grows) → **split result card**: left half mine, right half theirs, each filling
   like water to its points (count-up 900 ms), the stat line under each, each player's comfort chip, and a ribbon:
   "{Name} takes the splash" or "Dead heat". `<SeriesScore>` updates. **The kit starts the next round by itself
   5 seconds after both results**, and there is no ready step between rounds. So the card stays until
   `link.startAt − 3000` (about 2 seconds), then the next intro card takes over under the 3-2-1. There is no button.
   The series card keeps every splash's numbers, so nothing is missed by a slow reader.
7. `ended` → the split card for 2,500 ms, then the **series card**: both otters, final pips, "{Name} takes the
   knot, 3 to 1. Same Shells for you both." or "Dead heat. The rope stays put."; a per-splash table (icon, both
   points); buttons **Rematch** (`link.rematch()`, then `<LiveLobby>` while the link waits), **High five?** (when
   that mode is built and the partner is still connected) and **Done**.
8. `partner-away` → `ArcadeShell` shows the kit's "Holding your spot" by itself. Pass `onContinueSolo`: call
   `link.leave()` first (otherwise the kit would submit the splash as a solo run of `gauntlet3`), then open
   `/practice/series`. Pass `onSaveForLater`: go to the lobby. If the partner comes back in time, the kit gives the
   same round a new start time and it carries on (4.5, step 6).

### 3.4 Gauntlet (`/gauntlet`)

- **Entry.** Use `useArcadeLaunch(gameId, RULES_VERSION)`; for any launch whose `state` is not `play` render the kit's
  `<LaunchNotice>`, which has the words for the cases below. Context from the query: daily (`useDaily(raftDay)`), challenge (`useChallenge(id)`) or free
  (`newSeed()`). Guards before play: daily already played by me → show the kit's daily view with "Dip again
  for fun" (starts a *free* gauntlet with a fresh seed); challenge not `open` or `attemptsLeft === 0` →
  `<ChallengeReveal>` or the sealed banner; challenge `rulesVersion !== RULES_VERSION` → the drifted card
  "This challenge was made on an older tide table, so it has drifted. No winner, no worries." with a button
  to send a new one. A private resume save for this context (section 5) → a card "Picking up at splash 2 of
  3" with **Carry on**.
- **Lineup card** (1,500 ms, tap to continue): the three splash icons and titles for this seed, the
  `<ChallengeBanner>` when in a challenge.
- **Three splashes** through the runner. Between splashes a strip shows the running total for 1,800 ms (tap
  to continue). HUD: three pips, running total.
- **Results**: `submitRun` then `<ResultsScreen result outcome onRetry onExit canChallenge extra />`.
  `extra` is the per-splash table (icon, title, points, stat line) with a "new splash best" tag where a
  per-splash record fell. Retry starts a free gauntlet with a new seed. `canChallenge` is true for free runs
  when a partner exists.
- Errors: a rejected `submitRun` still shows the score with "Saved on this phone; it will sync when you're
  back online."

### 3.5 Practice (`/practice`, `/practice/:splashId`, `/practice/series`)

- **Picker** (`/practice`): a two-column grid of splash tiles (icon, title, one-line blurb, "You 880 ·
  Sam 910" from the records collection, or "Not tried yet"), and a wide card **Best of five with Pebble**.
  Pebble's level follows my comfort level and the header says so: "Pebble is on rolling, same as you."
- **Single splash**: runner with the bot strip (Pebble's progress bar animates linearly to completion over
  Pebble's finishing time), then a split result card (me and Pebble) with **Again** (new seed), **Another
  splash** (back to the picker) and **Done**.
- **Bot series**: the live flow without the link: lineup from the same picker as a live series, local
  countdown, split cards, series card with **Again** and **Done**. Reloading mid-series returns to the picker.

### 3.6 Same phone (`/same`) — next

Setup screen with two comfort selectors (the top one rotated to face its player; defaults: my comfort and the
partner's stored comfort), then a "Sofa series": Quick Paws, Heave Ho, Quick Paws again with a new seed, best
of three, inside `<SplitScreen top bottom />`. Each half is an independent `Play` instance with `seat` set and
its own tape. Result cards are drawn twice, one facing each player. Finishes with a same-phone High Five.

### 3.7 High Five (`/high-five`, and from the series card) — next

Both otters face each other with a paw raised. **Paw up** readies each player (the partner's paw visibly
lifts). Three claps, then a result card: the best gap in display type ("about 38 ms apart"), three shell
stars, the joint record line, **Again** and **Done**. If the partner disconnects: "Paw left hanging. Try
again when you're both here." Nothing is recorded.

### 3.8 How to play

Kit how-to sheet, five steps (section 6), plus one card per splash generated from each `SplashDef.howTo`.

---

## 4. Rules and mechanics

All shared logic is integer arithmetic with `Math.floor`; no trigonometry or floating-point accumulation in
anything both phones must agree on. Random numbers come from `rng(seed).fork(<stream>)`: `lineup` (which
splashes), `prompt` (what a splash asks), `bot` (Pebble), `cosmetic` (copy and decoration; never affects state).

### 4.1 The splash interface

```ts
export type SplashId = 'quick-paws' | 'heave-ho' | 'number-nibbles' | 'thumb-type' | 'shell-count'
  | 'tide-order' | 'echo-shells' | 'pearl-catch';
export type SplashFamily = 'reflex' | 'mind' | 'fingers';

/** One input or display event: ms since "go" on this phone, a code, up to two small integers. */
export type TapeEvent = readonly [t: number, code: number, a?: number, b?: number];
export type Tape = readonly TapeEvent[];
export const TICK = 0;                 // reserved code: "time has reached t"; never stored in a tape

export interface Ease {                // one player's generosity, from their comfort level (section 4.2)
  level: ComfortLevel;
  extraMs: number; freeSlips: number; slipMs: number;
  perfectMs: number; goodMs: number; showPct: number; reach: number; hints: boolean;
}

export interface SplashScore {
  points: number;                      // integer 0..1000; the only number that decides anything
  raw: number;                         // the splash's natural stat (avg ms, pull, correct count ...)
  line: string;                        // 'avg 312 ms · 1 false start'
  slips: number;
}

export interface SplashPlayProps<P, S> {
  prompt: P; ease: Ease;
  state: S;                            // live state, already advanced to the current frame by the runner
  windowMs: number;                    // this player's play window
  clock: { now(): number; at(eventTimeStamp: number): number };   // ms since go; the only clock a splash reads
  seat: 'full' | 'top' | 'bottom';
  tint: { body: string; accent: string };
  record(code: number, a?: number, b?: number, eventTimeStamp?: number): void;
  finish(): void;                      // everything answered before the window closed
  partner?: { p: number; x?: number }; // live strip values; x is splash-specific (Heave Ho: pull)
  calm: boolean;                       // useCalmEffects()
}

export interface SplashDef<P = unknown, S = unknown> {
  id: SplashId; title: string; verb: string; icon: string; blurb: string; howTo: string[];
  family: SplashFamily;
  windowMs: number;                    // base play window, 8,000..25,000
  usesExtra: boolean;                  // true: ease.extraMs is added to the window
  samePhone: boolean;
  generate(seed: Seed): P;                                        // pure; never reads comfort
  init(prompt: P): S;
  step(prompt: P, state: S, ev: TapeEvent, ease: Ease): S;        // pure reducer
  settle(prompt: P, state: S, ease: Ease, windowMs: number): SplashScore;   // pure
  progress(prompt: P, state: S): { p: number; x?: number };       // p: 0..100
  bot(prompt: P, level: ComfortLevel, rng: Rng): Tape;            // Pebble's inputs, judged like a player's
  Play: ComponentType<SplashPlayProps<P, S>>;
}

export function judge<P, S>(def: SplashDef<P, S>, prompt: P, tape: Tape, ease: Ease, endMs: number): SplashScore;
export const SPLASHES: readonly SplashDef[];   // registry, splashes/index.ts
```

Contract every splash file obeys:

1. **The runner owns the tape and the clock.** `Play` calls `record(...)`; the runner stamps the event
   (`clock.at(eventTimeStamp)` when given, so a tap is timed at the pointer event, not at the next frame),
   appends it, and feeds it through `step`. Each animation frame the runner also feeds `[now, TICK]` into the
   live state so timeouts show on screen. Ticks are not stored.
2. **Time passes only through events.** `step` first applies every timeout up to `ev[0]`, then the event.
   Folding a tape with or without ticks interleaved must give the same score (property-tested).
3. **The score is a pure function of the tape.** At the end the runner computes
   `judge(def, prompt, tape, ease, endMs)` = fold `step` over the tape, apply `[endMs, TICK]`, `settle`.
   `endMs` is `min(windowMs, time finish() was called)`. Events at or after `endMs` are discarded.
4. `Play` renders from `state` and its own purely visual state. It fires input on `pointerdown`, uses pointer
   capture, ignores pointers that start outside its own root (so two seats work on one phone), and reads no
   clock other than `clock`.
5. `generate` uses only the `prompt` stream. The same seed gives the same prompt on every phone and in every
   comfort level.
6. One file per splash, 100 to 200 lines, exporting the `SplashDef` as default plus its named `generate`,
   `step` and `settle` for tests. Shared widgets (`ChoiceRow`, `SeaKeys`, `TideClock`) live in `ui/`.

Event codes: `0` is `TICK`; each splash defines its own from `1` up (listed per splash below).

### 4.2 Comfort levels and Pebble

`EASE[level]` (per player; shown in `<ComfortPicker>`):

| Lever | calm | rolling | choppy | Used by |
|---|---|---|---|---|
| `extraMs` extra seconds on timed splashes | 5,000 | 2,000 | 0 | Number Nibbles, Thumb Type, Tide Order |
| `freeSlips` forgiven slips per splash | 2 | 1 | 0 | all |
| `slipMs` cost of each further slip | 150 | 250 | 400 | Quick Paws (added time), Thumb Type and Tide Order (input lock) |
| `perfectMs` / `goodMs` rhythm window | 90 / 180 | 70 / 140 | 50 / 110 | Heave Ho |
| `showPct` how long things are shown | 140 | 100 | 75 | Shell Count flash, Echo Shells playback |
| `reach` catch half-width (per mille) | 140 | 110 | 90 | Pearl Catch |
| `hints` next-target glow | on | off | off | Thumb Type next key, Tide Order next bubble |

`describe(level)` strings: calm "5 extra seconds · two slips forgiven · wider beat window · longer looks ·
next target glows"; rolling "2 extra seconds · one slip forgiven · standard windows"; choppy "no extras ·
every slip counts · tight windows".

Pebble's level equals my comfort level. Pebble's tape comes from `def.bot(prompt, level, rng)` and is judged
with `EASE.rolling` at every level (Pebble's skill, not Pebble's generosity, is what scales).

### 4.3 Lineups, seeds and the series state machine

- **Families.** reflex: Quick Paws, Heave Ho · mind: Number Nibbles, Shell Count (later Echo Shells) ·
  fingers: Thumb Type, Tide Order (later Pearl Catch).
- **Gauntlet lineup.** `pickGauntlet(seed)`: with the `lineup` stream, pick one splash from each family out
  of `GAUNTLET_POOL = ['quick-paws','heave-ho','number-nibbles','shell-count','thumb-type','tide-order']`,
  then shuffle the three. The pool is frozen for `RULES_VERSION = 1`. Adding Echo Shells and Pearl Catch to
  it later is a rules change (bump to 2). Splash `i` (0..2) uses prompt seed `seedFrom(seed, 'splash', i)`;
  a restart after a wash-out uses `seedFrom(seed, 'splash', i, 'again', n)` with `n = 1, 2, …`.
- **Series lineup.** `pickSeries(seed, pool)`: sort `pool` by id, shuffle with the `lineup` stream, take the
  first five; if the pool has fewer than five, repeat the shuffled order (a pool always has at least two, so
  no splash runs twice in a row). Round `i` plays `order[i % order.length]` (a voided round uses up an index).
  Bot series: prompt seed `seedFrom(seriesSeed, 'round', i)`. Live: see 4.5.
- **Round winner.** Higher points takes the splash; equal points is a tie, and a tie counts as one of the five.
- **Series state machine** (`series.ts`, pure):

```ts
export type RoundOutcome = 'a' | 'b' | 'tie';
export interface SeriesTally { a: number; b: number; played: number; over: boolean; winner?: 'a' | 'b' | 'tie'; }
export function tally(rounds: readonly RoundOutcome[]): SeriesTally;
// over  = a === 3 || b === 3 || played === 5
// winner (only when over) = a > b ? 'a' : b > a ? 'b' : 'tie'
```

  Bot and same-phone series follow `tally`. The kit's live link uses the same rule (first to three, or five played
  with ties counted), and is the referee: in live play the pips come from `link.rounds`, the result from
  `link.series`, and `tally` is not used.

### 4.4 The splashes

Field coordinates are per mille of the playfield (0..1000 across, top to bottom as stated), so prompts are
resolution-independent. "Slip number `n`" means the n-th slip in this splash; slips `1..freeSlips` are free.

#### Quick Paws (`quick-paws`) — reflex · window 22,000 ms · same-phone yes · v1

Tap when the fish jumps. Five jumps on a fixed seeded schedule, so both phones see the fish at the same
moments of their own clock.

- **Prompt.** `jumpAt[0] = int(1500, 3000)`; `jumpAt[i] = jumpAt[i-1] + int(2400, 4400)` for `i = 1..4`.
  Two decoys on two distinct jumps drawn from indices 1..4: `decoyAt = jumpAt[i] - int(800, 1400)`. A decoy
  is a kelp leaf flicking above the water for 350 ms; it is not the fish.
- **Display moment.** The fish becomes visible inside a `requestAnimationFrame` callback (direct style
  change, not React state); in that callback `Play` records `SHOWN = [frameTimestamp, 1, i]`. The fish stays
  for 1,000 ms after `SHOWN`, then dives.
- **Events.** `1` SHOWN(jump index) · `2` TAP.
- **Judging a tap at `t`.** (a) A jump `i` is open (`shown_i ≤ t < shown_i + 1000`, not yet caught): with
  `d = t - shown_i`, `d < 100` is a slip on jump `i` (nobody is that fast; the jump stays open), otherwise
  the jump is caught with reaction `d`. (b) No jump is open: if `t` is within 400 ms after the last catch,
  ignore it; otherwise it is a slip charged to the next uncaught jump (ignored if none remain).
- **Time per jump.** `time_i = min(1000, reaction_i + slipMs × (paid slips charged to i))`; an uncaught jump
  is 1,000. `avg = floor(sum / 5)`.
- **Points.** `clamp(floor((1000 - avg) × 5 / 4), 0, 1000)` (200 ms average or better is 1,000; 600 ms is
  500). `raw = avg`. Line: "avg 312 ms" plus " · 1 false start" when slips > 0.
- **End.** `finish()` 300 ms after the fifth jump is caught or dives.
- **Pebble.** Per jump: no tap with chance 6 / 3 / 1 % (calm / rolling / choppy); otherwise reaction
  `int(480, 640)` / `int(360, 480)` / `int(270, 360)`; before that, with chance 8 / 4 / 2 %, an early tap
  `int(300, 900)` ms before the jump.
- **Look.** A round tide pool seen from above; ripples idle; the sprat leaps from the centre. The tap zone
  is the whole playfield. After each catch the reaction floats up ("248 ms").

#### Heave Ho (`heave-ho`) — reflex · window 20,500 ms · same-phone yes · v1

Tap on the swell beat; accuracy pulls a shared rope.

- **Prompt.** `bpm = pick([84, 96, 108])`, `beatMs = floor(60000 / bpm)` (714, 625, 555). Four count-in
  beats, then 24 beats; beat `k` (0..23) lands at `(4 + k) × beatMs`. Four of the 24 are **lulls** at seeded
  indices from 4..23 with no two adjacent. The other 20 are pull beats.
- **Events.** `1` TAP.
- **Judging a tap at `t`.** `k = floor((t - 4 × beatMs + floor(beatMs / 2)) / beatMs)` (the nearest beat).
  `k < 0` or `k > 23`: ignored. Beat `k` already tapped: slip. Otherwise mark beat `k` tapped and with
  `d = |t - beatTime_k|`: on a pull beat `d ≤ perfectMs` is a **perfect** (+3 pull), `d ≤ goodMs` is a
  **good** (+1), anything wider is a slip; on a lull any tap is a slip. Each paid slip is −1 pull.
- **Points.** `pull = max(0, 3 × perfects + goods - paidSlips)`, maximum 60. `points = floor(pull × 1000 /
  60)`. `raw = pull`. Line: "14 perfect · 4 good · 1 slip". Mashing loses: the first tap in every beat's
  half-interval is usually far from the beat, and every further tap is a slip.
- **The rope.** `progress().x` is my running pull. Live, the rope's knot sits at
  `clamp(myPull - partner.x, -12, 12) / 12` of the way toward me. The rope is a picture of the race, a
  moment behind for the partner's side; only points decide the splash. In practice the far end is Pebble.
- **End.** `finish()` at the last beat plus `goodMs`.
- **Pebble.** Per pull beat: perfect with chance 30 / 50 / 72 %, else good with chance 40 / 35 / 22 % (of
  all beats), else no tap; perfect offsets `int(-40, 40)` ms, good offsets `±int(perfectMs + 10, 130)`. Per
  lull: a mistaken tap with chance 10 / 5 / 2 %.
- **Look and sound.** Swells roll down a lane toward a grip line where my otter holds the rope; a pull beat
  is a full crest, a lull is a flat dashed foam line. The count-in shows four numbered bubbles. A soft tone
  plays on each beat (through `sfx.tone`, triggered by the frame in which the beat arrives); the crest
  crossing the line is the authority and the visual twin. Tap zone: the whole playfield.

#### Number Nibbles (`number-nibbles`) — mind · window 20,000 ms + extra · v1

Ten sums, three answer choices each.

- **Prompt.** Sums 0–3: `a + b`, `a, b ∈ 2..9`. Sums 4–6: with equal chance `a + b` (`a ∈ 12..39`,
  `b ∈ 3..9`) or `a − b` (`a ∈ 11..20`, `b ∈ 2..9`). Sums 7–9: `a × b`, `a ∈ 3..9`, `b ∈ 2..6`. Distractors:
  shuffle `[ans+1, ans−1, ans+2, ans−2, ans+10, ans−10]`, drop values below 1, take the first two. The three
  choices are shown in ascending order.
- **Events.** `1` PICK(choice index 0..2).
- **Rules.** A pick while input is locked, or on a crossed-out choice, is ignored. Right pick: next sum at
  once. Wrong pick: a slip. A free slip crosses that choice out and the sum stays (pick again). A paid slip
  marks the sum wrong, shows the right answer, locks input for 500 ms, then moves on.
- **Points.** `c` = correct sums. If all ten were answered at time `T`:
  `bonus = floor(clamp(floor((20000 - T) / 50), 0, 200) × c / 10)`, else 0. The bonus counts from the **base** window, so
  comfort's extra seconds help you finish but never add bonus. `points = 80 × c + bonus`.
  `raw = c`. Line: "9 of 10 · 14.2 s" (or "7 of 10 · tide's out").
- **Pebble.** Per sum: thinks for `2500 / 1900 / 1300` ms ±25 %, right with chance 75 / 85 / 96 %.
- **Look.** Each sum is written on a wet-sand slate; the three answers are clam shells in a row in the
  thumb zone (each at least 96 × 64 px). A row of ten small fish fills as sums are nibbled.

#### Thumb Type (`thumb-type`) — fingers · window 20,000 ms + extra · v1

Type five short sea words on our own keyboard. There is no input element and the system keyboard never opens.

- **Prompt.** Five different words from the bundled list (section 6), lengths in order: 3 or 4 (equal
  chance), 4, 5, 5, 6. `L` = total letters (23 or 24).
- **Keyboard (`ui/SeaKeys`).** Letters only, three rows `QWERTYUIOP / ASDFGHJKL / ZXCVBNM`, full playfield
  width, keys 52 px tall with 6 px row gaps, rows two and three centred. A touch anywhere in the keyboard
  rectangle resolves to the nearest key centre (no dead gaps). Fires on `pointerdown`; every pointer counts
  (two-thumb rollover). A pressed key pops up a bubble with its letter above the finger.
- **Events.** `1` KEY(letter 0..25).
- **Rules.** A key while input is locked is ignored. The right next letter advances; a finished word slides
  away and the next is ready at once. A wrong letter is a slip; a paid slip locks input for `slipMs`.
- **Points.** `floor(typed × 500 / L)` plus, when all five words were finished at time `T`,
  `clamp(floor((20000 - T) × 500 / 14000), 0, 500)` (full marks at 6 s; from the base window, as in Number Nibbles). `raw = typed`. Line: "5 words · 11.8 s · 2 slips".
- **Pebble.** Letter interval `760 / 560 / 400` ms ±25 %; before a letter, with chance 6 / 4 / 2 %, a wrong
  neighbouring key 150 ms earlier.
- **Look.** The current word in large display capitals on a driftwood sign, typed letters turning teal, the
  next two words small beneath it. With `hints`, the next key glows softly.

#### Shell Count (`shell-count`) — mind · window 24,500 ms · v1

Shells flash briefly; pick how many there were. Five peeks.

- **Prompt.** Peek `i` (0..4) has `n = int(4 + i, 7 + i)` shells. Peeks 2–4 also carry `int(2, 4)` pebbles,
  which do not count. Positions: a 6 × 5 grid of cells; shuffle the 30 cells and take as many as needed;
  each item sits at its cell centre plus a jitter of up to ±12 % of the cell size on each axis. Choices: `n`
  plus two values drawn from `{n−2, n−1, n+1, n+2}`, in ascending order.
- **Timeline per peek** (derived from the tape, so a fast player moves on fast): 500 ms of ripples →
  shells visible for `flashMs = floor(1000 × showPct / 100)` → a wave covers them and the three choices
  enable → a pick, or a timeout 2,500 ms after the cover → 500 ms reveal (shells shown again with the
  count) → next peek.
- **Events.** `1` PICK(choice index). Picks before the choices enable are ignored.
- **Rules.** Wrong pick: a slip. A free slip crosses the choice out and the answer clock keeps running; a
  paid slip ends the peek with 0.
- **Points.** A right pick `answerMs` after the cover scores `160 + floor((2500 - answerMs) × 40 / 2500)`;
  five peeks sum to at most 1,000. `raw` = right picks. Line: "4 of 5".
- **Pebble.** Answers after `1500 / 1100 / 750` ms ±25 %, right with chance 55 / 70 / 90 %.
- **Look.** Shells are `pearl`-toned fans from the board kit's sea tokens; pebbles are `slate` rounds with a
  different outline, so the difference never rests on colour. The cover is a wave sliding in, not a flash
  of brightness.

#### Tide Order (`tide-order`) — fingers · window 20,000 ms + extra · v1

Tap the numbered bubbles in order. Two boards of twelve.

- **Prompt.** Per board: a 4 × 5 grid of cells (250 × 240 per mille on a 1000 × 1200 field); shuffle the 20
  cells, take 12; each bubble's centre is its cell centre plus `int(-25, 25)` on each axis; radius 90;
  labels 1..12 assigned in shuffled order. Board 0, **flood**: tap 1 up to 12. Board 1, **ebb**: tap 12
  down to 1. Board 1 appears 400 ms after board 0 clears; taps in that gap are ignored.
- **Events.** `1` POP(label). `Play` hit-tests the nearest bubble centre within 1.15 × radius; a touch on
  open water records nothing.
- **Rules.** A pop while locked is ignored. The right label pops the bubble. A wrong label is a slip; a
  paid slip locks input for `slipMs` while the bubble wobbles.
- **Points.** `floor(popped × 500 / 24)` plus, when both boards were cleared at time `T`,
  `clamp(floor((20000 - T) × 500 / 12000), 0, 500)` (full marks at 8 s; from the base window). `raw = popped`. Line: "24 bubbles · 13.1 s".
- **Pebble.** Interval `760 / 580 / 430` ms ±25 %; before a pop, with chance 5 / 3 / 1 %, a wrong label.
- **Look.** Glassy bubbles drifting a few pixels in place (cosmetic only; the hit centre does not move).
  A small arrow chip says "1 → 12" or "12 → 1". With `hints`, the next bubble wears a faint ring.

#### Echo Shells (`echo-shells`) — mind · window 25,000 ms · next

Repeat a growing sequence on four shells.

- **Prompt.** A sequence of six pads (0..3), never the same pad three times running. Levels of length 3, 4,
  5, 6 play its prefixes.
- **Timeline per level** (derived): 500 ms "listen" → playback, one note per
  `noteMs = floor(420 × showPct / 100)` (lit for 70 % of the slot) → input → 400 ms chime → next level.
- **Events.** `1` PAD(0..3). Pads pressed during playback are ignored.
- **Rules.** Each press must match the sequence. A wrong pad is a slip: a free slip replays the same level
  from "listen"; a paid slip ends the splash ("the echo fades"). More than 3,000 ms without a press during
  input also ends it.
- **Points.** Completed levels score 200, 250, 250, 200 (lengths 3..6). An unfinished level adds 15 per
  right press. Completing all four at time `T` adds `min(100, floor((25000 - T) / 50))`. `raw` = longest
  completed length (0, 3..6). Line: "echo of 5".
- **Pebble.** Completes levels 3..6 with chance 90, 70, 45, 25 % (calm) · 97, 88, 70, 50 % (rolling) ·
  100, 97, 90, 80 % (choppy), 450 ms per press; on a miss it stops halfway through that level.
- **Look and sound.** Four big shells in a 2 × 2 block (sea tokens amber, teal, coral, violet with their
  glyphs), tones 392, 440, 523 and 587 Hz. Position and glyph carry the pattern; sound is optional.

#### Pearl Catch (`pearl-catch`) — fingers · window 17,000 ms · next

Drag your otter along the waterline to catch falling pearls.

- **Prompt.** 22 drops. `spawn[0] = 800`, `spawn[i] = spawn[i-1] + int(420, 680)`; each lands 1,500 ms
  after it spawns. `x ∈ 80..920`, with `|x_i - x_{i-1}| ≤ 520`. Kinds: 2 golden pearls (indices 8..21),
  4 urchins (not among the first three drops, never two in a row), 16 pearls.
- **Control.** A finger anywhere on the playfield sets the otter's `x` to the finger's `x`, clamped 60..940.
- **Events.** `1` LAND(drop index, otter x): `Play` records one for each drop in the first frame at or after
  its landing time, stamped with the landing time.
- **Rules.** A drop is caught when `|otterX - x| ≤ reach`. Pearl +40, golden pearl +100. A caught urchin is
  a slip; a paid slip is −60.
- **Points.** `clamp(floor(sum × 1000 / 840), 0, 1000)`. `raw` = pearls caught. Line: "15 pearls · 1 ouch".
- **Pebble.** Catches each pearl with chance 70 / 85 / 95 %, each urchin with chance 25 / 12 / 4 %.
- **Look.** Drawn on a `GameCanvas`: `drawArcadeOtter` in pose `float` holding out its paws (`ouch` on an
  urchin), pearls as `pearl` tokens, urchins with a spiky outline.

### 4.5 Live series protocol

Channel traffic goes through the link. `link.send` is reliable and in order, but only inside a round: anything sent in
the lobby is dropped, and each new round starts with an empty queue. `publishView` is throttled. Round 0's countdown is
3.5 seconds; later ones start 5 seconds after both results.

```ts
type SplashEvent = { k: 'lineup'; sid: string; order: SplashId[] };
type SplashView = { round: number; p: number; x?: number };
```

1. **Sit-outs.** Each member keeps `arcade-splash-duels.prefs/<memberId>` (section 5) up to date: their sit-outs and the
   splashes their build has. The pool is what both builds have minus both sit-out lists; if that leaves fewer than
   two, ignore the sit-outs. A missing document counts as no sit-outs and the v1 six.
2. **Lineup.** The **caller** is the member whose id sorts first. In the countdown of **every** round the caller sends
   `lineup`. With `link.rounds` empty that is a new series: `order = pickSeries(link.seed, pool)`, `sid = newId()`.
   Otherwise it repeats the same `sid` and `order`, taken after a reload from the caller's newest unfinished half
   document (or a new one if there is none). Both phones use only the sent or received lineup, and create their
   half document (section 5) when they first see its `sid`.
3. **Round** `r = link.rounds.length`, splash `order[r % order.length]`. `link.seed` is new for every round. The prompt
   seed is `seedFrom(link.seed, 'splash', link.startAt)`. The runner's clock zero is
   `performance.now() + (link.startAt - link.sharedNow())`. If the lineup has not arrived by then, show "Getting the
   lineup…" and start 1,500 ms after it does; the splashes run in parallel, so a late start costs nothing. Publish
   `{ round, p, x }` whenever `progress` changes, and ignore a `partnerView` with another `round`.
4. **Finish.** When my outro ends: write my round into my half document, then call
   `link.finishRound({ score: points, survived: true })` once. The kit retries it by itself.
5. **Resolve.** The round is over when `link.rounds` has an entry for `r`; its `winner` is the ribbon. The kit does not
   pass on the partner's score to whoever finished first, so the card reads their points and stat line from their
   half document, with a soft placeholder until it syncs. Until the round is over no screen shows anything from the
   partner's entry for it.
6. **Interruptions.** A phone that already has its result keeps it and waits. Otherwise the splash starts over there:
   - my page was hidden or the pause sheet opened while the round went on: after Resume, a local 3-2-1 and the seed
     `seedFrom(link.seed, 'splash', link.startAt, 'again', n)`, `n = 1, 2, …`;
   - the kit held the round and moved `link.startAt`: its synced 3-2-1, and step 3's seed is new by itself.
   My half document counts these in `again`, and the split card shows "started over" beside those points, so both
   see it.
7. **Leaving mid-round** voids the round in the kit (a `void` entry; nobody takes it). The series stays open and can be
   picked up from the live lobby for 12 hours.
8. **End.** `ended` → series card. The kit has already settled the knot, `versus.played` and the head-to-head entry.
   Each phone closes its own half document as `finished` and posts the feed moment (section 7).

### 4.6 Wash-outs outside live play

- **Gauntlet and practice.** If the page is hidden or the player steps out during a play phase, that splash
  is discarded. On return the same splash restarts from its intro with a fresh prompt seed (the "again"
  seed in 4.3), so nothing seen before the interruption helps. The interruption count is stored in the
  resume save. Intros, strips and result cards simply wait.
- **Same phone.** A hidden page restarts the current splash with a new seed for both seats.

### 4.7 High Five (next)

- **Transport.** Its own channel `arcade-splash-duels.hf` and the SDK's `now()` as the shared clock, so it
  does not depend on the versus link's lifetime.

```ts
type HfMsg = { k: 'paw'; up: boolean } | { k: 'go'; n: number; at: number }
           | { k: 'tap'; n: number; at: number } | { k: 'bye' };
```

- **Flow.** Both send `paw` up. The caller (member id sorts first) sends `go` for clap `n = 0` with
  `at = now() + 3500`, and for claps 1 and 2 with `at = now() + 3500` sent 2,000 ms after the previous clap
  resolved. A ring appears at `at - 3000` and closes onto the paws at `at`.
- **Tap.** The first `pointerdown` in `[at - 2500, at + 1500]` counts; its shared time is
  `tapAt = now() - (performance.now() - event.timeStamp)`. The phone sends `tap` and locks.
- **Judging** (`judgeClap(a, b)`, pure): both taps known → `delta = |a - b|`; a tap still missing at
  `at + 2500` → a wave (no delta). Stars: `delta ≤ 40` → 3 "Perfect clap" · `≤ 100` → 2 "Clap" · `≤ 220` →
  1 "Brush" · otherwise or missing → 0 "A wave instead". The card also says who was ahead when
  `delta > 15` ("Sam was a touch ahead"), without blame.
- **Result.** The best (smallest) delta of three claps and its stars. Stars ≥ 1 →
  `submitCoopRecord(gameId, 'high-five', bestDelta, 'lower')`. Stars ≥ 2 is a co-op win, rewarded at most
  once per Raft day (section 7).
- **Honesty.** Two phones' clocks agree to roughly ±20 ms, so copy says "about 38 ms apart" and the bands
  are wide. The same-phone version measures the two `pointerdown` timestamps directly.
- **Edge cases.** Partner's presence lost, or `bye` → "Paw left hanging", nothing recorded. A `go` whose
  `at` is already in the past on arrival → that clap is skipped and the caller sends a new one.

### 4.8 Edge cases

- Taps are timed from `PointerEvent.timeStamp`; rendering rate (60 or 120 Hz) does not change a score.
- Only the first active pointer counts in every splash except Thumb Type (all pointers) and same-phone
  seats (one pointer per seat).
- Touch hardware and display latency differ between phones and cannot be measured. This is accepted and
  stated in how-to-play ("Phones differ a little. Comfort levels are there to even things out.").
- Equal series tallies after five rounds are a dead heat: no knot moves.
- Challenge or daily opened in a browser tab that already finished it → the reveal or sealed view, never a
  second scored run.
- Reload during a live series → that round is void; both can pick the series up from the live lobby for 12 hours.

---

## 5. Data model

| Collection | Visibility | Document id | Writes |
|---|---|---|---|
| `arcade-splash-duels.series` | shared | `<sid>.<memberId>` | plain `db.set` on create, `db.merge` per round and on close; **owner only**, so partners never overwrite each other |
| `arcade-splash-duels.records` | shared | `<memberId>.<splashId>` | plain `db.set` by its owner when a splash best improves |
| `arcade-splash-duels.saves` | **private** | `<memberId>.<slot>` | plain `db.set` after each gauntlet splash, `db.del` on submit |
| `arcade-splash-duels.prefs` | shared | `<memberId>` | plain `db.set`, **owner only**: on a sit-out change, and on opening the lobby when `splashes` differs from this build |

```ts
interface SeriesHalfDoc {
  v: 1; rulesVersion: number; sid: string; startedAt: number; updatedAt: number;   // now()
  order: SplashId[]; comfort: ComfortLevel;
  rounds: Record<string, {                       // key: round index; mine only
    splash: SplashId; points: number; raw: number; line: string; again?: number;
  }>;
  closed?: 'finished';
}
interface PrefsDoc { v: 1; sitOut: SplashId[]; splashes: SplashId[]; }   // sitOut: at most two
interface SplashRecordDoc { points: number; raw: number; comfort: ComfortLevel; at: number; }
interface GauntletSave {
  v: 1; rulesVersion: number;
  runId: string;                                                            // newId() at the start
  slot: 'free' | `daily-${string}` | `ch-${string}`;
  seed: number; lineup: SplashId[];
  done: Array<{ points: number; raw: number; line: string; ms: number }>;   // finished splashes, in order
  again: number;                                                            // wash-outs of the current splash
  savedAt: number;
}
```

- `seriesView(mine, theirs, nowMs, newest)` (pure) merges the two halves: per-round outcome where both sides have a
  result, running score, and status `finished` (either half closed), `open` (the newest series, updated less than
  12 hours ago) or `unfinished` (anything else).
- Housekeeping: on opening the lobby each member deletes their own halves beyond the newest 20 (at most ten
  deletes per visit) and a `free` save older than a day.
- Kit-owned data reached only through `arcade-kit`: gauntlet bests, challenge and daily entries
  (`submitRun`), the High Five joint record (`submitCoopRecord`, key `high-five`, better `lower`), comfort,
  the weekly rope.
- Member setting (`useMySetting`): `arcade-splash-duels.beatTone` (boolean, default true). Sit-outs live in `prefs`,
  because the partner's phone has to read them.
- **Ephemeral traffic** (nothing stored): `SplashEvent` and `SplashView` through `useVersusLink`; `HfMsg` on
  channel `arcade-splash-duels.hf`. No private or sealed documents are needed beyond the resume save:
  sealing of gauntlet results is done by the kit's challenges and daily.

`RunResult` for a gauntlet: `{ gameId, variantId: 'gauntlet3', seed, rulesVersion: RULES_VERSION, score:
sum of the three points, durationMs: sum of the three play phases, comfort, context, runId, detail: { 'Quick Paws':
875, 'Number Nibbles': 640, 'Tide Order': 910 } }`. No ghost.

---

## 6. Content needed

All copy and content is freshly written, warm, short, gender-neutral and PG. Random lines use the `cosmetic`
stream. The builder writes the full sets in `content/`.

**Thumb Type word list** (`content/words.ts`, about 2 KB): `WORDS: Record<3 | 4 | 5 | 6, readonly string[]>`
with 60 three-letter, 90 four-letter, 90 five-letter and 60 six-letter words, 300 in total.

- Lowercase `a–z` only; common, concrete, pleasant words a ten-year-old knows. Sea, shore, weather, cosy
  home and small-joy vocabulary first; everyday friendly words to fill.
- Excluded: proper nouns, brand names, slang, words with different British and American spellings, anything
  sad, rude, violent, medical, alcoholic, romantic-explicit or body-related, and any word used elsewhere in
  the app as a mechanic to avoid ("lose", "fail").
- No word is a plural or tense variant of another in the list. No repeated letters three times in a row.
  A unit test checks counts, lengths, the character set and uniqueness.
- Examples: `sea`, `bay`, `fin`, `oar`, `dew` · `kelp`, `tide`, `reef`, `foam`, `gull`, `wave` · `otter`,
  `shell`, `pearl`, `coral`, `shore`, `float` · `lagoon`, `splash`, `breeze`, `pebble`, `anchor`, `puddle`.

Other sets:

| Set | Quantity | Structure | Examples |
|---|---|---|---|
| Splash cards | one per splash | title, verb line (2–5 words), blurb (≤ 50 chars), two how-to sentences | Quick Paws · "Tap when the fish jumps" · "Leaf? Not a fish. Wait for the sprat." — Heave Ho · "Tap on every swell" · "Flat water means rest your paws." — Shell Count · "How many shells?" · "Pebbles don't count." — Tide Order · "Pop them in order" · "Up to twelve, then back down." |
| Splash result ribbons | 8 | ≤ 40 chars, credit the winner without teasing | "{name} takes the splash", "{name} by a whisker", "Dead heat", "Nothing in it. Share the towel.", "{name} had the quicker paws" |
| Series lines | 8 | one sentence, both named or both credited, same-Shells line | "{winner} takes the knot, {a} to {b}. Same Shells for you both.", "Dead heat. The rope stays put.", "{a} to {b}. Closer than it looks." |
| Unfinished lines | 4 | kind, no blame | "The tide went out at {a}–{b}. No knot, no worries.", "Paused by real life. It happens." |
| Pebble lines | 12 (6 when Pebble is ahead, 6 behind) | ≤ 36 chars, dry and friendly | "Pebble yawns. Politely.", "Pebble demands a recount.", "Pebble was distracted by a crab.", "Pebble nods, impressed." |
| Slip lines | 8 | ≤ 24 chars, in a small bubble | "Too keen!", "That was a leaf.", "Rest on the flat ones.", "Nearly." |
| High Five lines | 4 per star band | ≤ 30 chars | 3: "One clap, two paws." · 2: "A proper clap." · 1: "Fingertips. Counts." · 0: "A wave instead. Still friendly." |
| How to play | 5 steps | title + ≤ 2 sentences | "Five splashes, five skills. Most splashes takes the knot.", "You each play on your own screen. Only scores travel.", "Comfort levels widen your own windows. They're shown openly.", "Step away mid-splash and yours starts over with new prompts.", "Phones differ a little. Comfort levels are there to even things out." |

Notification and feed templates are in section 7.

---

## 7. Rewards, notifications, activity-feed moments, stats

Amounts and daily caps belong to the platform; grants go through `arcade-kit`.

| Event | Call | Who |
|---|---|---|
| Gauntlet finished | `submitRun` (covers `run.first-of-day`, `run.personal-best`, `daily.done` / `daily.both`, `challenge.both-played`) | the player |
| Live series reaches `ended` | settled by the kit's live link: one knot for the winner (none on a dead heat) and `versus.played`, same Shells for both | both |
| Bot series finished | `rewardMoment('run.first-of-day', { gameId })` | the player |
| High Five with 2 or 3 stars | **each** phone, when its result card opens: `rewardMoment('coop.win', { gameId, key })` and `recordOutcome({ gameId, kind: 'coop', key })` with `key = 'arcade-splash-duels:hf:' + raftDay`. The key makes it once per Raft day; the personal Shells go only to the phone that calls | both |
| Single practice splash, same-phone play, unfinished series | nothing | — |

**Notifications.** None of our own. Challenge received and revealed, daily revealed and the live invite
nudge all belong to the kit. No reminders, no "waiting for you".

**Activity feed.**

- First finished series of the Raft day: `activity.post({ feature, text: 'played a best of five in Splash
  Duels. {Winner} takes the knot, 3 to 1.', icon, link: link(feature, '/'), together: true,
  key: 'arcade-splash-duels:series:<raftDay>' })` (dead heat: "…A dead heat, 2 all."). Both phones may
  call it; the key makes it one post.
- New joint High Five record: "set a new High Five record: about 31 ms apart", `together: true`,
  key `arcade-splash-duels:hf:<bestDelta>:<raftDay>`.
- Challenge and daily reveals are posted by the kit. Feed posts never mention attempts, wash-outs or time
  spent.

**Stats.** Gauntlet plays and bests, and live head-to-head, are recorded by the kit. This module records:
`stats.record(feature, { result, vs: 'ai', mode: 'bot-series' })` for finished bot series; per-splash bests
in `records` from gauntlet, practice and live plays at seat `full` (never same-phone plays).

---

## 8. Juice and delight

- **Tide clock.** A glassy bar that drains like water with a small wave on its surface; the last three
  seconds it shivers and ticks (pitch rising a semitone per tick).
- **Intro stamp.** The splash title lands with a squash and a `splash` sound; the verb line types on.
- **Quick Paws.** Idle ripples breathe; the sprat arcs with a spray of particles; a catch freezes it for
  120 ms and floats the reaction time; a slip sends a ring of nervous bubbles and the otter's `ouch` pose.
- **Heave Ho.** Perfects flash the crest gold and tug the rope with a `heavy` haptic, goods a `light` one;
  both otters lean back in time; the rope knot is a little kelp bow.
- **Number Nibbles / Shell Count.** Right answers pop the clam open (`pop`, pitch stepping up with
  `chainSemitone` on consecutive rights); a crossed-out choice sinks.
- **Thumb Type.** Key bubbles, a soft `tap` per letter rising through the word, a `success` chime and a
  splash when a word slides off.
- **Tide Order.** Bubbles burst with `playChainPop(step)`; clearing the flood board sends a wave across the
  field that reveals the ebb board.
- **Result card.** Two columns fill with water to each player's points; the higher one overflows with a few
  shell particles; the ribbon unfurls. On a dead heat both overflow.
- **Series card.** The winner's otter gets the kelp-bow knot; both otters high-five regardless. `celebrate
  ('shells')` once, same burst for both phones.
- **Otter cameo.** My otter sits in the HUD corner: `cheer` on a perfect or a streak of rights, `ouch` on a
  paid slip, `sleep` on the waiting card while the partner finishes.
- **Pebble.** A grey-brown otter who floats on its back throughout; raises one eyebrow when beaten.
- Shakes use `shakeSpec`; under calm effects or reduced motion there are no shakes, particles are cut to a
  third, fills snap instead of sloshing, and the Quick Paws fish simply appears (its timing is unchanged).

---

## 9. Accessibility and settings

- **Sit-outs.** "Splashes we sit out" lets each member switch off up to two splashes and shows what is left, with whose
  choice each one is. They are removed from
  live and bot series lineups for both partners (section 4.5). Gauntlets use the fixed pool so both partners
  play the same three; the sheet says so.
- **Nothing depends on sound.** Every beat, tick and tone has a visual twin; Echo Shells is playable by
  position and glyph alone. `beatTone` turns Heave Ho's beat tone off without changing judging.
- **Nothing depends on colour.** Shells against pebbles, pull beats against lulls, right against wrong all
  differ by shape or pattern; sea tokens carry glyphs.
- **Nothing depends on haptics.** They accompany, never inform.
- **No flashing.** "Flash" means objects appearing and being covered by a wave; there are no full-field
  luminance changes above 3 per second. Quick Paws' cue is a moving fish, not a colour flash.
- **Targets.** Answer buttons at least 96 × 64 px, bubbles at least 56 px across on a 360 px phone, tap-zone
  splashes accept the whole playfield. Keyboard keys are narrower than 44 px by nature; nearest-centre hit
  testing and forgiving slips compensate, and calm adds the next-key glow.
- **Comfort levels** are real levers (section 4.2), self-chosen, shown openly, described by what they change.
- **Screen readers.** Lobbies, pickers, cards and result tables are real buttons, headings and tables with
  labels. Result cards announce "You 742, Sam 655. Sam takes the splash." through a polite live region.
  Splashes themselves are timed pointer games and are labelled as such; choice splashes (Number Nibbles,
  Shell Count) use real `<button>`s that work with switch and keyboard input in practice mode.
- Text scales to 200 % on every card; playfield glyphs are sized from the playfield, not the font setting.
- Reduced motion and the calm-effects toggle are honoured as in section 8. Both themes; semantic tokens only.

---

## 10. Acceptance checklist

1. For every built splash, `generate(seed)` is identical across runs and independent of comfort; a golden
   test pins one prompt per splash for `RULES_VERSION = 1`. Prompt constraints hold for 500 seeds each
   (Quick Paws gaps and decoy placement, Heave Ho lulls not adjacent, Number Nibbles choices distinct and
   positive, Thumb Type lengths and distinct words, Shell Count items on distinct cells, Tide Order bubbles
   not overlapping).
2. For every built splash, hand-written tapes give the documented points: a flawless tape scores 1,000, an
   empty tape scores 0, and one tape per rule (free slip, paid slip, lockout, timeout, anticipation tap,
   double tap on a beat) scores exactly as section 4.4 says.
3. For every built splash, folding a tape with ticks interleaved every 16 ms gives the same `SplashScore`
   as folding it without ticks, and events at or after `endMs` change nothing.
4. `pickGauntlet` returns one splash per family for 1,000 seeds and the same lineup for the same seed;
   `pickSeries` returns five entries, never the same splash twice in a row, for pools of two to eight.
5. `tally` covers: 3–0, 3–2, 2–2 with a tie (dead heat), five ties, and never reports `over` before a third
   win or a fifth round.
6. Pebble: over 300 seeds per splash, mean points rise strictly from calm to rolling to choppy, and a
   rolling Pebble averages between 450 and 800 points on every splash.
7. A free gauntlet plays three splashes of three different families, shows a running total, calls
   `submitRun` exactly once with `score` equal to the sum, and shows `ResultsScreen` with the per-splash
   table. It works with the network off.
8. Backgrounding the app during a gauntlet splash restarts that splash with different prompts on return;
   reloading after the first splash offers "Picking up at splash 2 of 3" with the first score intact.
9. `?daily=<raftDay>` and `?challenge=<id>` open the right seed; a spent daily or challenge cannot be
   replayed for score; a challenge with another `rulesVersion` shows the drifted card.
10. Practice: every built splash is playable against Pebble; the result card shows both scores; a bot
    series runs to a series card; changing comfort changes Pebble's level and the levers on the next splash.
11. Thumb Type never opens the system keyboard on iOS or Android, accepts two-thumb rollover, and resolves
    a touch between two keys to the nearer one.
12. Quick Paws measures from the frame the fish was drawn: a scripted tap 250 ms after the `SHOWN` event
    scores a 250 ms reaction at both 60 Hz and 120 Hz emulation; a tap on a decoy is a false start.
13. **Two phones, best of five.** A and B ready up; both see the same splash title under the same countdown;
    each plays on its own screen; neither sees the other's points until both are done; both then show the
    same split card and the same series pips, and the next countdown starts by itself; after the deciding splash both show the same series card, one
    knot moves on the weekly rope, both receive the same Shells, and one feed post appears.
14. **Two phones, sit-outs and comfort.** A sits out Thumb Type; the lineup on both phones omits it. A on
    calm and B on choppy see each other's comfort chips on every intro and result card, and A's
    Number Nibbles window is five seconds longer than B's.
15. **Two phones, interruption.** B backgrounds the app mid-splash and returns: A's result stands, B's splash starts
    over with different prompts, and the round then resolves with "started over" beside B's points. If B stays away
    and A chooses Save for later, no knot, reward or head-to-head entry exists; when both ready up again within
    12 hours the series goes on from the same score with the same lineup.
16. Throttling one phone's network to 400 ms latency changes neither player's points in any splash.
17. Not paired: gauntlet and practice work; Best of five and the challenge button show `PartnerGate`.
    Partner offline: the Best of five card offers practice and sending a gauntlet instead.
18. The word list has exactly 60 / 90 / 90 / 60 unique lowercase words of lengths 3 / 4 / 5 / 6.
19. Both themes; no horizontal scroll at 360 px; every splash's inputs fit above the safe area on a
    360 × 640 viewport; reduced motion removes shakes and particles without changing any score; no console
    errors; no writes outside this module's collections.
20. `node scripts/check.mjs arcade-splash-duels` is clean and `node scripts/play.mjs arcade-splash-duels`
    passes a scenario covering item 13 (taps scripted from each prompt) and item 7; the screenshots have
    been looked at.

When the "next" items are built, add: `judgeClap` bands at 0, 40, 41, 100, 101, 220, 221 ms and with a
missing tap; a two-phone High Five where scripted taps 60 ms apart report a gap within 40 ms of 60; the
co-op reward granted once per Raft day; same-phone seats ignoring each other's pointers.

---

## 11. Build notes

**Size.** L: about 2,400 lines for v1 plus about 600 lines of tests. Roughly: runner, interface and series
logic 450; six splashes 6 × 170; mode screens 600; shared widgets 200; content 130. The "next" set adds
about 900 (two splashes 340, same-phone 200, High Five 360). It stays in budget only if `arcade-kit`
carries the lobby, shell, results, live lobby, challenge and daily screens as sketched.

**Files.**

```
src/features/arcade-splash-duels/
  feature.ts                 manifest (title 'Splash Duels', icon '💦', needsPartner false)
  App.tsx                    routes, deep-link translation
  logic/types.ts             SplashDef, Tape, Ease, SplashScore, RULES_VERSION
  logic/ease.ts              EASE table, describeComfort
  logic/judge.ts             judge (fold), runner clock helpers, tapStamp
  logic/lineup.ts            families, GAUNTLET_POOL, pickGauntlet, pickSeries, seed derivation
  logic/series.ts            RoundOutcome, tally, roundWinner, seriesView
  logic/highFive.ts          judgeClap, star bands                              (next)
  logic/*.test.ts
  splashes/index.ts          SPLASHES registry: the only file every splash author touches (one line each)
  splashes/quickPaws.tsx  heaveHo.tsx  numberNibbles.tsx  thumbType.tsx  shellCount.tsx  tideOrder.tsx
  splashes/echoShells.tsx  pearlCatch.tsx                                       (next)
  splashes/<name>.test.ts    generate, step and settle for that splash
  ui/SplashRunner.tsx        intro, play, outro; tape, clock, wash-out detection
  ui/TideClock.tsx  ChoiceRow.tsx  SeaKeys.tsx  SplitResult.tsx  PartnerStrip.tsx  SplashIntro.tsx
  screens/Lobby.tsx  LiveSeries.tsx  Gauntlet.tsx  PracticePicker.tsx  PracticeSplash.tsx  BotSeries.tsx
  screens/SamePhone.tsx  HighFive.tsx                                           (next)
  data/useSeriesDocs.ts      half documents, seriesView, housekeeping
  data/useSplashRecords.ts  data/useGauntletSave.ts
  content/words.ts  content/copy.ts  content/howto.ts
  e2e.play.mjs  README.md
```

**Parallel work.** After `logic/types.ts`, `logic/judge.ts` and `ui/SplashRunner.tsx` exist (build these
first, with Quick Paws as the reference splash), each remaining splash is an independent single file plus
its test, and the three mode screens are independent of each other.

**Build order.** (1) types, ease, judge, lineup, series with tests; (2) runner and Quick Paws; (3) gauntlet
end to end with `submitRun`; (4) the other five splashes; (5) practice and bot series; (6) live series;
(7) next items in this order: High Five, same-phone, Echo Shells, Pearl Catch.

**Pure units that need tests.** Every splash's `generate`, `step`, `settle` and `bot`; `judge` tick
invariance; `pickGauntlet`, `pickSeries`; `tally`, `roundWinner`, `seriesView` (including the 12-hour
rule); the pool and lineup rules of 4.5; `judgeClap` and `tapStamp`; the word-list
shape test.

**Bindings and assumptions to verify when the kits and `docs/api/*.md` land.**

- `useVersusLink` (checked in the kit's code): a new `link.seed` per round; ties count towards the five; the knot,
  `versus.played` and stats are settled by the kit at `ended`; no ready step between rounds; `finishRound` is durable
  and may be called while the partner is away; `partnerResult` is only there while the round is open.
- `rng(seed).fork(label)`, `.int(min, max)` inclusive, `.shuffle`, `.pick`, `.chance`. Golden prompt tests
  will catch a change, which then needs a `RULES_VERSION` bump.
- `activity.post` de-duplicates on `key` across both phones; `now()` is smooth enough for High Five (if it
  can jump, sample the offset once per clap and use `performance.now()` between).
- `useNav().query` is a `URLSearchParams`, for the entry translation.
- Catalog entry must read: Splash Duels · genre `micro-duels` · `gauntlet3` (points, higher, about 90 s,
  daily, duel, no ghost) · models `solo`, `async-duel`, `live-versus`, and later `live-coop`, `same-phone`.

**Risks.**

- *Timing honesty.* Reaction and rhythm are judged on each phone's own clock, which removes the network
  but not hardware differences. Mitigation: wide bands, open comfort levels, honest copy. Do not add
  cross-phone millisecond comparisons anywhere except High Five, whose bands allow for clock error.
- *Reducer and component drift.* A `Play` component that keeps its own idea of the current item will
  disagree with `step`. Mitigation: `Play` renders from the runner's `state` only.
- *Keyboard feel at 360 px.* Prototype `SeaKeys` early on a real phone.
- *Five seconds between splashes* is the kit's fixed pace. If play shows it is too short to read the card, ask the
  `arcade-kit` owner for a longer gap per game; do not build a second ready check.
- *Audio latency on Bluetooth.* Heave Ho's tone can lag the crest; the visual is the authority and
  `beatTone` can be switched off.

**v1 (must-have).** The splash interface and runner; Quick Paws, Heave Ho, Number Nibbles, Thumb Type,
Shell Count, Tide Order; best-of-five live series with fresh restarts and picking up later; `gauntlet3` for
free play, challenges and the Daily Dip with the resume save; practice and bot series with Pebble; comfort
levers; sit-outs; the 300-word list; all tests above.

**Next.** Echo Shells and Pearl Catch (then bump `RULES_VERSION` and widen `GAUNTLET_POOL`); same-phone
sofa series; High Five from the series card and the lobby.

**Later.** A co-op gauntlet with a shared pool of slips and speed-up beats; couple-authored word lists for
Thumb Type (stored as a shared document, checked against the same character rules); more splashes through
the same interface; a "winner picks the next splash" option; rematch with the same lineup reversed.

---

## Changes

Review pass against the finished `arcade-kit` and a simulation of Pebble.

- Live series (3.3, 4.3, 4.5, 4.8): no **Next splash** button, because the kit starts the next round 5 seconds after both
  results. The `hello` and `done` events are gone; `lineup` is sent in every countdown; the partner's points come from
  their half document. An interrupted splash starts over on that phone and no longer washes out the round for both.
  An unfinished series can be picked up for 12 hours.
- `LiveLobby` is a full screen, so the "Tonight's pool" panel and our own version card are gone.
- Data (section 5): new shared `prefs` (sit-outs were unreadable for the partner); `once` removed; `SeriesHalfDoc` rounds
  hold `raw`, `line` and `again`; `GauntletSave` holds `runId`.
- Scoring: the time bonus of Number Nibbles, Thumb Type and Tide Order counts from the base window, so calm no longer
  earns more; Thumb Type and Tide Order are 500 for the work and 500 for speed. Pebble's numbers changed for those three
  and Shell Count. A simulation of the old values had Pebble at or near 1,000. With the new ones it averages, calm /
  rolling / choppy: Quick Paws 514 / 703 / 847, Heave Ho 432 / 615 / 793, Number Nibbles 485 / 725 / 923, Thumb Type
  571 / 741 / 877, Shell Count 488 / 720 / 909, Tide Order 552 / 735 / 887, which meets checklist item 6.
- High Five: both phones claim `coop.win`, with a key.
