# Pearl Volley (`arcade-pearl-volley`)

Feature · size M · icon 🏓 · genre "paddle duel" · depends on `arcade-kit`, `arcade-board-kit`, `@/core/live`,
`@/core/gamekit`.

---

## 1. Summary and fantasy

Two otters float on their backs at either end of a tide pool and bat a glowing pearl back and forth. Drag to
slide your otter; where the pearl meets your paws decides where it goes. The twist is the **currents**: one or
two bands of moving water cross the court and curve the pearl, drawn as flowing lines so you can read the bend
and use it. Let the pearl slip past and your partner scores. First to seven.

**The first thirty seconds.** Tap "Same phone", put the phone flat between you, and a pearl bubbles up from the
middle. No menus, no network, one thumb each. The first rally has one gentle current, so within two returns
both players have seen the pearl bend and one of them has laughed about it.

**After a month.** The duel feeds the head-to-head count and the weekly Kelp Tug. Currents are different in
every rally and change again every ten returns, so rallies do not settle into a rhythm. The joint rally record
gives you something to beat together, and passing its milestones unlocks new pearl looks for both of you.

**Design promises**

- The pearl's path is always readable. The same shot through the same current bends by the same amount at any
  speed.
- What you hit is what you get: the exit angle depends only on where the pearl met your paws.
- Lag and dropped connections never cost anyone a point.

---

## 2. Modes and two-player model

| Mode id | Card title | Players | Network | Kit play model | `needsPartner` |
|---|---|---|---|---|---|
| `sofa` | Same phone | Two people, one phone | None | `same-phone` | `false` |
| `pebble` | Play Pebble | Me and the otter bot | None | `solo` | `false` |
| `rally` | Keep it up | Two people, one phone, co-op | None | `same-phone` | `false` |
| `live` | Two phones | Both partners online | Realtime | `live-versus` | `true` |
| `rally-live` | Keep it up, two phones | Both partners online, co-op | Realtime | `live-coop` | `true` |

`needsPartner` must be set explicitly: the kit defaults it to `true` for every model except `solo`.
The Same phone card carries the badge "Best on the sofa" and comes first.

### 2.1 Same phone (`sofa`)

The phone lies flat between the players, or is held by its sides. The bottom player sees the court normally; the
top player's otter, score and messages are rotated 180°. Each thumb controls the otter in the half where that
touch **started**.

This is one shared court on **one canvas**. Do not use the kit's `SplitScreen`, which makes two separate
playfields.

The signed-in member sits at the bottom by default. "Swap ends" on the pre-match card exchanges seats. If the
space has no partner yet, the other seat is "Guest" with neutral otter colours, and the match records nothing in
the head-to-head or Kelp Tug.

### 2.2 Play Pebble (`pebble`)

Pebble is the arcade's unbothered resident otter. My comfort level sets both my paddle width and how well
Pebble plays (section 4.8). This is the partner-away mode and works fully offline.

### 2.3 Keep it up (`rally`, `rally-live`)

One pearl, both players on the same side of the story. Every return adds one to a shared count. The run ends
when the pearl slips past either otter. The result never says who missed.

### 2.4 Two phones (`live`)

Each phone shows its own otter at the bottom. `useLiveSession` supplies the ready check, synced start, shared
seed, shared play clock, score state and pause handling. A second, ephemeral channel carries paddle positions
and pearl hand-offs. Section 5.4 is the full protocol.

What each partner sees:

| Moment | The player the pearl is heading to | The player who just hit it |
|---|---|---|
| Pearl in flight | Owns the pearl; sees its exact position in their own half | Sees a prediction on the identical path |
| Return | Instant bounce, sound and tap on their own phone | Sees the return a moment later, smoothed to nothing by the midline |
| Miss | Pearl drifts past; their phone reports it | Sees the pearl drift past, then the score |
| Score | Both phones show the same score from the shared state | Same |

### 2.5 When the partner is not there

| Situation | Behaviour |
|---|---|
| Not paired | `sofa`, `pebble`, `rally` work. Live cards show the kit's partner gate |
| Partner offline | Live cards still open the lobby, which offers "Ask <name> to play" (one note an hour) and "Play Pebble while you wait" |
| Partner in the app, elsewhere | Same lobby; the partner gets the in-app invitation |
| Either phone drops, hides or locks mid-match | Both phones pause at once. `ReconnectOverlay` shows who is missing and a 45 s countdown |
| They return within 45 s | 3-2-1, then the interrupted rally is served again. No point |
| They do not return | The match is banked as **unfinished** with its score. No result, knot, reward or head-to-head entry |
| I lose my own connection | The same, from my side. Never a loss |

---

## 3. Screens and flows

### 3.1 Routes

| Path in the feature | Screen |
|---|---|
| `/` | Lobby |
| `/sofa` | Seat card, match, result |
| `/pebble` | Match, result |
| `/rally` | Seat card, run, result |
| `/live` | Live lobby, match, result |
| `/rally-live` | Live lobby, run, result |

`useArcadeLaunch('arcade-pearl-volley', RULES_VERSION)` handles entry links. `?mode=<mode id>` replaces the
route with that mode's path. The game has no daily and no challenges, so `?daily=` and `?challenge=` show the
lobby after `launch.clear()`. `?match=` is ignored in the same way.

### 3.2 Lobby

`ArcadeLobby` with:

- **hero**: a 120 px strip of water with both members' otters batting a pearl in a slow loop. Static under
  reduced motion.
- **modes**: the five cards in the order of the table in section 2.
- **extras**, top to bottom:
  1. Head-to-head line from `useRivalry`: "You 12 · Sam 9". Hidden at 0–0.
  2. Best rallies: "Sofa 34 · Two phones 21", from `useCoopRecord`. An empty record shows "No rally yet".
  3. Pearl looks: a row of five pearls; locked ones show the rally count that opens them.
  4. Recent matches: up to five rows, newest first, for example "7–4, two phones, yesterday" or "Left at 5–3,
     unfinished". Hidden when empty.
- **howTo**: the three cards in section 6.4. Shown automatically once per device before the first match.
- **describeComfort**: section 4.7.

### 3.3 Seat card (`sofa`, `rally`)

One card, thumb reachable. Top: the far player's otter, name and comfort chip, rotated 180°. Bottom: mine. In
the middle, "Swap ends" and a large "Play". Tapping a comfort chip cycles calm → rolling → choppy for this
match only; it does not change either member's saved setting. Chips start from `useComfort` for me and
`usePartnerComfort` for the partner. "Play" gives a 3-2-1 drawn both ways up, then the serve.

The card is skipped on "Dip again".

### 3.4 Match screen

`ArcadeShell` with `wakeLock`, a 48 px HUD row and the canvas filling the rest.

- **HUD, versus.** Two rows of seven shell pips with the numerals between them ("4 – 3"). Each side's pips use
  that member's colour **and** a pattern: solid for me, ringed for the other side.
- **HUD, rally.** The shared count, large, and "Best 34" beside it.
- **On the court.** Each player's score is also drawn in their own half at 20 % opacity, 96 units high, facing
  that player. In rally mode, the count is drawn once at the midline in `sofa` seating and faces both ways
  (one copy each side of the line).
- **Status text** sits on the midline: "Match pearl", "Pearl's up", the current's name. In same-phone modes it
  is drawn twice, once each way up.

**Pausing.** Offline modes: the shell pauses the simulation, and `resumeCountdown` gives the 3-count on resume,
after which play continues from the exact same state. Live modes: opening the pause sheet holds the match for
both phones (section 5.4.6).

### 3.5 Result

Pearl Volley has no score variants, so the kit's `ResultsScreen`, `ResultCard`, `submitRun` and
`ChallengeButton` cannot be used (`getVariant` throws for this game). Build a local `VolleyResult`:

1. The deciding pearl drifts out in slow motion for 700 ms while both otters start their poses. A tap after
   300 ms skips it.
2. The card rises: headline, final score or rally count, one detail line ("Longest rally 23"), rewards, and in
   `live` both comfort chips.
3. Buttons: **Dip again** (primary), **Swap ends** (same-phone only), **Back to the lobby**.

Timing matches the kit: a 250 ms tap guard after the card appears, buttons live by 300 ms, and "Dip again"
reaches the next serve without passing through the lobby.

**Dip again in live modes.** `live.reset()` moves *both* phones to the `lobby` phase and clears `live.state` and
`live.result`, so:

1. When the phase becomes `ended`, copy the result into component state. The card draws only that copy and stays up
   through the `lobby` phase; `LiveLobby` is not shown under it.
2. A tap sets a local `again = true` and, if the phase is still `ended`, calls `live.reset()`.
3. An effect calls `live.setReady(true)` once `again` is true **and** `live.phase === 'lobby'`. Do not call it straight
   after `reset()`: on the guest's phone `reset()` is only a request to the host, and `setReady` is ignored outside
   the lobby phase, so the rematch would hang for whoever is not the host.
4. The phone that tapped shows "Waiting for Sam". The other one sees `live.partnerReady`, adds the line "Sam wants to
   dip again" and turns its button into "I'm in", which does step 2.
5. With both ready, `autoStart` (the default) begins the countdown. On `countdown`, drop the card and `again`.

If `live.partnerConnected` turns false during the `lobby` phase, drop the card and show `LiveLobby`. "Back to the
lobby" on either phone leaves the route, which has the same effect on the other.

---

## 4. Rules and mechanics

All numbers below are in `logic/tuning.ts`. Any change to a value that affects play bumps `RULES_VERSION`
(starts at 1).

### 4.1 Court and coordinates

- Logical court 360 × 600 units; `GameCanvas width={360} height={600} fit="contain"`; fixed step 1/60 s.
- **Canonical coordinates** are used in all logic, messages and stored state: origin top left, y down.
- **Seat 0** defends the bottom, seat 1 the top.

| Constant | Value |
|---|---|
| Pearl radius | 10 |
| Paddle face, seat 0 / seat 1 | y = 540 / y = 60 |
| Midline | y = 300 |
| Side walls (pearl centre) | x = 10 and x = 350 |
| Otter centre, drawn | 16 units behind its face line |

In live modes seat 1's phone draws the court rotated 180°: screen point = (360 − x, 600 − y). In same-phone
modes nothing is rotated except seat 1's otter and text.

### 4.2 Moving the otter

- Relative drag: on pointer down the otter does not jump. While dragging, its target moves by the finger's
  horizontal travel × 1.25. The player can rest a thumb anywhere in their half and is never covering the otter.
- The otter moves toward its target at up to **900 units/s** and is clamped so its paddle stays inside the
  court.
- A pointer belongs to the seat whose half it started in, until it lifts. Only the first pointer per seat
  counts; if it lifts while another is down in that half, the other takes over from its current position with no
  jump. In one-seat modes the whole canvas belongs to me.
- Use `onDown`, `onMove`, `onUp`, `onCancel` with pointer ids. Ignore `pinch`, `swipe` and other gestures: two
  thumbs on one canvas will trigger the pinch recogniser and it must have no effect.
- Keyboard (desktop and testing): left/right at 520 units/s for seat 0; in `sofa`, A/D drives seat 1 through a
  custom key map.
- Paddle velocity `pv` for spin is the average over the last 5 steps.

### 4.3 The pearl

Per step, in this exact order:

1. `ax = spin · v²`, plus for each current band `a · v² · (1 − u²)` when `|u| < 1`, where
   `u = (y − cy) / (h / 2)`.
2. `vx += ax / 60`.
3. `spin *= 1 − 0.0036 · v / 60`.
4. Keep the speed constant: `m = clamp(vx / |vy|, −1.5, 1.5)`, `k = 1 / sqrt(1 + m²)`, `vx = v·m·k`,
   `vy = sign(vy)·v·k`.
5. Move by `(vx, vy) / 60`.
6. Side walls: mirror x about the wall, negate `vx`, multiply `spin` by −0.5.

`v` is the pearl's current speed. Because every sideways term scales with `v²`, the *shape* of the path is the
same at every speed. The slope limit of 1.5 guarantees that at least 55 % of the speed is always up or down the
court, so the pearl cannot stall between the walls.

Only `+ − × ÷ sqrt` may appear here. No `Math.sin`, `Math.pow` or `Math.hypot`.

**Speed.** `n` is the number of returns so far in this rally.

| Mode | Speed (units/s) |
|---|---|
| Versus and Pebble | `320 + 16n` up to n = 20 (640), then `640 + 6(n − 20)`, at most 820 |
| Keep it up | `240 + 8n`, at most 640 |

The serve is n = 0. At 320 a straight pearl takes 1.5 s from face to face; at 640, 0.75 s.

### 4.4 Returning

- A return is tested on the step in which the pearl's centre reaches the defending face line, with x
  interpolated to the crossing. This sweep prevents tunnelling at any allowed speed.
- Contact when `|x − paddleX| ≤ w/2 + 6`.
- `o = clamp((x − paddleX) / (w/2 + 6), −1, 1)`; exit slope `m = 1.1 · o`. Dead centre goes straight; the very
  edge goes out at about 48°.
- `n += 1`, speed becomes `speed(n)`, `vx = v·m·k`, `vy = v·k` away from the defender, y is set to the face line.
- Spin on exit: `clamp(pv / 600, −1, 1) · 0.001`, replacing any earlier spin. A full swipe carries a straight
  shot about 72 units sideways by the far face.
- **Fingertip save.** If the pearl crosses without contact, the next 3 steps still count: if the paddle comes
  under it, the return succeeds with `o` = ±1 on the side the pearl is on.
- After that the pearl is past. It drifts out over 500 ms and cannot be returned.

### 4.5 Currents

`currentsFor(seed, rally, stage)` is pure. `stage = floor(n / 10)`: the currents change on every tenth return.
All randomness comes from `rng(seed).fork('cur:' + rally + ':' + stage)`.

| Shape | Chance | Bands |
|---|---|---|
| Single | 55 % | One: centre 300, height 100 |
| Twin, together | 22.5 % | Two: centres 220 and 380, height 80, same direction |
| Twin, crossed | 22.5 % | Two: as above, opposite directions |

- Strength `a` is picked evenly from **0.0035** (gentle), **0.0050** (steady), **0.0062** (strong), with a sign
  for direction. Both bands of a twin share the same strength.
- Rally 1, stage 0 is always a single gentle band.
- Draw order from the stream, so tests can pin it: twin? (`chance(0.45)`), strength (`pick`), direction
  (`chance(0.5)`), then for twins together? (`chance(0.5)`). The opening rally still draws `chance`, skips
  `pick`, then draws direction.
- Every shape is fair: rotating the court 180° gives both players a current of the same shape and strength.

Reference bends for a straight shot from (180, 540) with no spin, measured at the far face. The unit tests use
these with a tolerance of 4 units, at speeds 300, 580 and 800:

| Current | Sideways shift |
|---|---|
| Single gentle | 58 |
| Single strong | 106 |
| Twin crossed, strong | 54 |
| Spin 0.001, no current | 73 |

**Changing tide.** From return 8 of each ten, the coming bands are previewed as thin dashed outlines. The new
set takes effect on the tenth return, when the pearl is at a face line and outside every band, so nothing ever
bends unannounced. The picture cross-fades over 300 ms.

### 4.6 Serving, scoring and winning

- The pearl bubbles up at (180, 300). Its direction is shown by a small ripple arrow for the whole wait. After
  the wait it sets off with a slope picked from −0.35, −0.2, 0.2, 0.35 (`rng(seed).fork('serve:' + rally)`).
- Wait: 1,400 ms between rallies, 900 ms for a rally-mode restart, 3,000 ms with a visible 3-2-1 after any
  interruption.
- The first serve travels toward a random seat (`rng(seed).fork('first').int(0, 1)`). After that the pearl goes
  toward **whoever scored last**, so the player who just missed gets the easier start.
- A pearl past your face line scores one for the other side. First to **seven** wins; there is no two-point
  lead rule. The longest possible match is 13 rallies.
- **Match pearl**: when either side has six, "Match pearl" shows on the midline during the serve wait. At 6–6 it
  reads "Next one takes it".
- Keep it up: the run ends on the first slip. The score is the number of returns.

### 4.7 Comfort levels

Comfort sets **your own paddle width**, so partners at different levels share one pearl fairly. It never changes
the pearl, the currents or your partner's paddle.

| Level | Paddle width | Text for `describeComfort` |
|---|---|---|
| Calm | 96 | "A wide float. More room to catch the pearl." |
| Rolling | 76 | "A middling float." |
| Choppy | 60 | "A narrow float. Every catch is a stretch." |

In `pebble` each description adds a line on Pebble: "Pebble is half asleep", "Pebble is paying attention",
"Pebble has had breakfast". Comfort is locked when the match starts and shown openly to both players.

### 4.8 Pebble

Pebble's paddle is 76 wide at every level.

| | Reaction (steps) | Base error `e` | Error growth `g` | Top speed (units/s) | Reads currents |
|---|---|---|---|---|---|
| Calm | 21 (350 ms) | 28 | 1.5 | 240 | 0 % |
| Rolling | 15 (250 ms) | 21 | 1.05 | 330 | 60 % |
| Choppy | 10 (167 ms) | 18 | 0.8 | 440 | 100 % |

- When the pearl starts toward Pebble, draw one error for that leg: `(r1 + r2) · (e + g·n)` with `r1, r2`
  uniform in [−1, 1) from `rng(seed).fork('pebble:' + rally)`.
- After the reaction delay, and every 6 steps from then on, predict where the pearl will cross the face by
  running the same step function with current strength multiplied by "reads currents". Target = prediction +
  error, clamped to the court.
- When the pearl is going away, wait 20 steps, then drift to the centre at half speed.
- Pebble never sees my finger, and uses the same speed limit, contact and spin rules as a player.

So a calm Pebble is reliably fooled by currents, which is a fair and visible weakness to exploit.

These values were tuned with a throwaway simulation of the rules above (without the fingertip save) against
modelled players, **not** real people. In 400 simulated matches, a mid-skill model on rolling won 99 % against calm, 66 % against rolling and
10 % against choppy. Median rally was 10 to 18 returns and matches lasted about 2.5 to 4 minutes. Treat them as a
good first setting and adjust after real play.

---

## 5. Data model

### 5.1 Local simulation state (never synced)

```ts
type Seat = 0 | 1;
type ModeId = 'sofa' | 'pebble' | 'rally' | 'live' | 'rally-live';

interface Band { cy: number; h: number; a: number }
interface Pearl { x: number; y: number; vx: number; vy: number; v: number; spin: number }
interface Paddle { x: number; targetX: number; width: number; vel: number[] }   // vel: last 5 steps

interface VolleyState {
  mode: ModeId;
  seed: number;
  score: [number, number];
  rally: number;                 // 1-based
  n: number;                     // returns in this rally
  toward: Seat;
  phase: 'serve' | 'flight' | 'late' | 'past' | 'over';
  phaseSteps: number;            // steps spent in this phase
  pearl: Pearl;
  bands: Band[];
  paddles: [Paddle, Paddle];
  longest: number;
  winner: Seat | null;
}
```

`stepVolley(state, inputs)` advances one step and returns events for the renderer:
`{t:'return', seat, n, x, edge} | {t:'wall', x, y} | {t:'save', seat} | {t:'slip', seat} | {t:'score', seat} |
{t:'tide', bands} | {t:'over', winner}`. Sound and particles are driven only by these events.

### 5.2 Synced collections

One collection, `arcade-pearl-volley.matches`, shared by the couple. It exists for the "Recent matches" list.

```ts
interface MatchDoc {              // id = match key (section 5.3)
  mode: 'sofa' | 'live';
  status: 'finished' | 'unfinished';
  score: Record<MemberId, number>;
  winner: MemberId | null;        // null when unfinished
  longest: number;
  at: number;                     // now() at the end
}
```

- Both phones write the same document after a live match; the content is identical apart from `at`, so last
  write wins safely. Before writing `unfinished`, check for an existing `finished` document and leave it alone.
- Whoever writes also deletes documents beyond the newest 20.
- Matches with Pebble or a guest are not stored here.

Everything else already has a home: head-to-head and Kelp Tug in the kit, the joint records through
`submitCoopRecord`, personal totals in platform stats.

**Settings.** Couple setting `arcade-pearl-volley.look` (`useSpaceSetting`): the chosen pearl look, default
`'moon'`. Device preferences: `arcade-pearl-volley.seat` (0 or 1, my end in same-phone play) and
`arcade-pearl-volley.howToSeen`.

No private or sealed documents are needed: nothing in this game is hidden. No compare-and-set is needed: live
state has one writer (the session host) and stored matches are idempotent by id.

### 5.3 Keys

- Same phone: `matchKey = newId()`, created when the match starts.
- Live: `matchKey = 'live-' + live.seed + '-' + live.startAt`, captured when play begins. Both phones hold the
  same two values, so both compute the same key.

### 5.4 Live protocol

#### 5.4.1 Session

```ts
useLiveSession<CourtState, CourtInput, CourtResult>({
  feature: 'arcade-pearl-volley',
  sessionId: mode,                // 'live' or 'rally-live', so the two never meet
  init, reduce, result,
  dropTimeoutMs: 45_000,
  onDrop: 'end',
});
```

Seats come from the session's sorted `players`: `players[0]` is seat 0. The host is irrelevant to play. No
`tick` is used.

`init` is a pure function of `ctx.seed`; the 3-2-1 has already run when play begins, so only the normal wait is left:

```ts
const init = ({ seed }: { seed: number }): CourtState => ({
  score: [0, 0], rally: 1, serveNo: 1,
  toward: rng(seed).fork('first').int(0, 1) as Seat,       // 4.6
  serveAt: 1400, heldBy: null, longest: 0, last: null,
});
```

```ts
interface CourtState {
  score: [number, number];
  rally: number;
  serveNo: number;                // goes up on every serve, including repeats
  toward: Seat;
  serveAt: number | null;         // play-clock ms; null while held
  heldBy: Seat | null;
  longest: number;
  last: { seat: Seat; n: number; x: number } | null;   // the last slip, for the drift-out picture
}

type CourtInput =
  | { k: 'slip'; rally: number; serveNo: number; n: number; x: number }
  | { k: 'replay'; serveNo: number }
  | { k: 'hold'; serveNo: number }
  | { k: 'resume'; serveNo: number };

interface CourtResult { winner: Seat | null; score: [number, number]; longest: number; rallies: number }
```

`live.elapsed()` is the shared time base. It excludes pauses and runs on the server clock. Read it through a
guard that never goes backwards within a round: `t = max(lastT, live.elapsed())`.

#### 5.4.2 Reducer rules

Every input whose `serveNo` is not the current one is ignored. That single rule makes duplicates, late messages
and crossed messages harmless.

| Input | Accepted when | Effect |
|---|---|---|
| `slip` | `rally` matches, not held | The sender's seat missed; the other seat scores. `longest = max(longest, n)`, `last` set, `rally + 1`, `serveNo + 1`, `toward` = scorer, `serveAt = elapsed + 1400` |
| `replay` | not held | No score. `serveNo + 1`, `serveAt = elapsed + 3000`; `rally` and `toward` unchanged |
| `hold` | not held | `heldBy` = sender's seat, `serveAt = null`, `serveNo + 1` |
| `resume` | sender is `heldBy` | `heldBy = null`, `serveNo + 1`, `serveAt = elapsed + 3000` |

The seat always comes from `ctx.from`, never from the message, so a phone can only report its own miss. `result`
returns a value once either score reaches 7 (`live`) or after the first accepted `slip` (`rally-live`).

#### 5.4.3 Court channel

`channel('arcade-pearl-volley.court-' + mode)`, ephemeral, two message types:

```ts
{ k: 'p', s: number, x: number, w: number }                         // paddle: serveNo, x, my width
{ k: 'leg', s: number, n: number, t0: number, x: number, y: number, // pearl hand-off
  vx: number, vy: number, v: number, spin: number, px: number }     // px: the hitter's paddle x
```

- `p`: at most 15 a second through `createLatestThrottle`, only when x has changed by at least 1 unit, plus once
  a second as a keep-alive. The receiver eases the drawn otter toward the newest x with `damp` (λ = 18).
- `leg`: sent once per return, immediately, never throttled. Ignore it if `s` is not the current `serveNo` or
  `n` is not greater than the last one seen.
- Values are sent as full doubles, not rounded, so both phones step the identical path.

#### 5.4.4 Legs and ownership

A **leg** is one crossing, from a serve or a return to the next face line. Between returns the path depends only
on the leg's starting values and the seeded currents, so either phone can compute all of it.

- The seat a leg travels toward **owns** it: only that phone decides whether it was returned or missed, using
  its own paddle with no delay.
- On a serve, both phones build the first leg from the seed and `serveAt`. No message is needed.
- On a return, the owner builds the next leg with `t0` = the time of the return on the shared clock, starts
  drawing it, and sends `leg`. Ownership passes to the other phone.
- On a miss, once the fingertip-save window has closed, the owner calls `live.send({k:'slip', …})`. If `send`
  returns false the match has paused; do nothing, and let the replay rule handle it.

State machine for each phone, as a pure reducer in `logic/handoff.ts`:

```
waiting ──serveAt reached──▶ mine | theirs           (by `toward`)
mine    ──I return it──────▶ theirs                  send leg
mine    ──I miss it────────▶ settling                send slip
theirs  ──leg arrives──────▶ mine
theirs  ──new serveNo──────▶ waiting                 they missed, or a replay
theirs  ──no news 1.5 s after the pearl should have reached them──▶ settling   send replay
settling ─new serveNo──────▶ waiting
any     ──held or paused───▶ frozen ──new serveNo──▶ waiting
```

#### 5.4.5 Hiding the delay

A return reaches the other phone late by the network delay. The far half of the court absorbs it. In its own
half, a phone always draws the owned pearl at its true position.

Let `D = clamp(live.latencyMs + 40, 60, 180)` ms and let `M` be the time a leg takes from its start to the
midline, found by stepping it forward.

- **Pearl going away from me.** True time as far as the midline. From there to the far face, the picture falls
  behind smoothly until it is `D` late at the face. Nothing jumps.
- **Pearl coming back.** `lag = max(D, now − t0)`. Start drawing the leg from the far face when `lag` has passed
  and play it slightly fast so that it is exactly on time at the midline.
- **Very late news.** The catch-up may not exceed 1.5 times normal speed. If it would, the owner shifts the leg
  later by `defer = max(0, lag − M/3)` and plays it from there. The owner is the only judge of that leg, so
  nobody loses time to react and no message is needed.
- **Nothing yet.** If the drawn pearl reaches the far face before news arrives, it rests on the other otter's
  paws with a small ripple until news comes.
- When a `leg` arrives, ease the other otter to `px` over 80 ms so that the bounce visibly meets its paws.

At a latency of 80 ms and speed 640, `D` is 120 ms and `M` is about 375 ms, so the catch-up runs at about 1.47
times for a third of a second in the half of the court farthest from the player.

#### 5.4.6 Pauses, holds and drops

- **Drop, lock or app switch.** The engine pauses both phones. Freeze the picture and show `ReconnectOverlay`.
  On the change from paused to playing, each phone sends `replay` with the `serveNo` it holds; the first is
  accepted and the second is ignored. The rally is served again after a 3-2-1. The engine has no resume
  countdown of its own, so this step is required.
- **Pause sheet.** Opening it sends `hold`; closing it sends `resume`. The other phone shows "Sam has paused"
  with a Leave button. A hold lasts until its owner resumes or leaves.
- **A `slip` caught by a pause** carries an old `serveNo` after the replay and is dropped. The rally is simply
  played again.
- **Leaving on purpose** during a match asks first: "Leave at 4–3? This one will be kept as unfinished." The
  other phone sees the normal wait. The phone that leaves writes the `unfinished` document first. On the waiting phone
  `ReconnectOverlay`'s own "Leave the game" button gets an `onLeave` that writes the same document from the last state
  and returns to the lobby, so nobody has to sit out the 45 s. (Do not use `live.end()` for this: from a guest it is
  a request to a host who may be gone.) In `rally-live` neither writes anything.
- `endReason === 'partner-left'` → write the `unfinished` document and show "Left at 4–3. We'll call that one
  unfinished." No `recordOutcome`, `stats.record` or rewards. In `rally-live`, nothing is stored.

---

## 6. Content needed

Tone: warm, dry, short. No text ever blames the player who missed. Avoid the words lives, game over, loser,
fail, streak and easy.

### 6.1 Current names (9)

Shown on the midline for 900 ms at each new set. Names must not contain a direction, because left and right are
swapped for the two players.

| | Gentle | Steady | Strong |
|---|---|---|---|
| Single | Lazy Ribbon | Middling Pull | Big Shrug |
| Twin, together | Two Whispers | Double Drift | Long Lean |
| Twin, crossed | Soft Zigzag | Kelp Weave | Crosspatch |

### 6.2 Pearl looks (5)

Unlocked for both partners by the better of the two joint records. Each differs by pattern as well as colour.

| Look | Opens at | Appearance |
|---|---|---|
| Moon | Always | Plain cream with one highlight |
| Blush | 10 returns | Pink with a single swirl |
| Sundown | 25 | Amber with two bands |
| Squall | 50 | Slate with a zigzag |
| Star Tide | 100 | Deep blue with small stars |

### 6.3 Lines

The builder writes the full sets below in `content/copy.ts`.

| Set | Quantity | Examples |
|---|---|---|
| Versus headlines, my win | 6 | "Yours, by a whisker." (margin 1–2) · "The pearl likes you today." |
| Versus headlines, partner's win | 6 | "Sam takes the pool." · "Close water. Sam's this time." |
| Rally headlines | 6 | "Twenty-three, together." · "That one had legs." · "A new best. Look at you two." |
| Pebble's remarks after a match | 10 | "Oh. Were we playing?" · "The current did that." · "I'll allow it." |
| Long-rally calls at 10, 20, 30 returns | 3 per step | "Still going!" · "Don't look down." · "Nobody blink." |

### 6.4 How to play (3 cards)

1. **Slide.** "Drag anywhere on your side. Your otter follows."
2. **Aim.** "Middle of the paws goes straight. The edges send it wide. Swipe as you hit for a curl."
3. **Read the water.** "The moving lines bend the pearl. First to seven."

Each has a looping picture drawn with the real court renderer.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 At the end of a match or run

| Event | Calls |
|---|---|
| `sofa` finished, paired | `recordOutcome({gameId, kind:'versus', winner, key: matchKey})`; `rewardMoment('versus.played', {gameId, key: matchKey})`; `stats.record(id, {result, vs:'partner', mode:'sofa', key: matchKey})`; write `MatchDoc` |
| `live` finished | The same on **both** phones, with `mode:'live'` |
| `sofa` with a guest | `stats.record(id, {result:'done', vs:'solo', mode:'guest', key})` only |
| `pebble` finished | `stats.record(id, {result, vs:'ai', mode:'pebble-' + level, key})`; the first-of-day reward below |
| `rally`, `rally-live` finished with at least 1 return, paired | `recordOutcome({gameId, kind:'coop', key})`; `stats.record(id, {result:'done', score:n, vs:'partner', mode, key})`; `submitCoopRecord(gameId, mode, n, 'higher')`; rewards below |
| Unfinished, any mode | Nothing except the `unfinished` document for `live` |

The winner and the other player get the same Shells. In same-phone modes the kit grants to the signed-in member
only; that is existing kit behaviour. The partner's head-to-head is still right, because platform stats derive
it from either side.

### 7.2 Rewards

- `versus.played`: 5 Shells (kit).
- `coop.win`: once per day, for the first run of at least **15** returns. Key
  `'arcade-pearl-volley:' + day.today()`, so repeat runs do not pay again.
- `coop.milestone`: once ever for each joint rally of 10, 25, 50 and 100 (use `big` for 100). Key
  `'rally:' + milestone`. A run that passes several pays each.
- First finished match against Pebble each day: `rewardMoment('run.first-of-day', {gameId})`, 3 Shells. The kit keys it
  by game, day and member, so call it after every Pebble match.

### 7.3 Notifications

Only the live lobby's own "Ask <name> to play" button, limited to one an hour by the platform. The game never
sends a reminder or a result notification.

### 7.4 Activity feed

| Moment | Text | Key |
|---|---|---|
| First finished partner match of the day | "played Pearl Volley, 7–5" with `together: true` | `ak:feed:arcade-pearl-volley:<day>` |
| New joint record of at least 10 | "kept the pearl up for 34 returns" with `together: true` | `arcade-pearl-volley:rally:<mode>:<n>` |

Scores are shown without naming who won. The routine key is the kit's shared one, so there is at most one
routine post a day for this game.

---

## 8. Juice and delight

| Moment | Picture | Sound and touch |
|---|---|---|
| Serve | Bubbles gather at the midline, then the pearl pops up and turns toward its first receiver | `sfx.play('pop')` |
| Return | Splash ring at the contact point; the otter's paws dip 4 units and spring back over 120 ms | `playChainPop(min(n, 12))`: each return climbs the scale. Light haptic on my own returns |
| Edge hit (over 80 % out) | A longer spray in the exit direction | `sfx.play('splash', {volume: 0.5})` |
| Fingertip save | The otter stretches; "Just!" pops above it | `sfx.play('success', {volume: 0.6})` |
| Wall | Small foam puff | `sfx.play('tick', {volume: 0.4})` |
| Trail | 10 fading dots, bent by the current; longer from return 10, sparkling from 20 | None |
| Current | Flow lines drift in the band's direction; the pearl nudges the lines it passes | None |
| Changing tide | Old lines fade, new ones sweep in; the name shows on the midline | `sfx.play('whoosh', {volume: 0.4})` |
| Score | A shell pip fills with water; the scorer's otter cheers for 600 ms; the other shrugs | `sfx.play('coin')` |
| Match pearl | The pool's edge dims a little and the pearl glows | Two soft `sfx.tone` notes |
| Deciding slip | The pearl drifts out at 30 % speed for 700 ms, then **both** otters cheer | `sfx.play('win')` on both sides |
| New joint record | `celebrate('pearls')` once; both otters hold up the pearl | `sfx.play('levelup')` |

Slow motion happens only after the result is decided, so it never affects a rally or the live clock.

Otters use `drawArcadeOtter` with pose `bat`, sized so the drawn width equals the paddle width, in each member's
colours from `otterColors`; seat 1 is rotated 180°. If the kit draws `bat` as `float`, the game still works. The
court uses `drawWater`; the pearl uses `drawToken(ctx, 'pearl', …)` with the look's pattern on top. Under the
otter, draw a thin rounded bar exactly as wide as the paddle, so that the real hit area is always visible.

Particles go through `particleBudget`; the pool is capped at 120.

---

## 9. Accessibility and settings

- **Colour is never alone.** The two sides differ by pattern and by position. Current direction is shown by
  moving arrow-headed lines, strength by the number of lines (3, 5 or 7), pearl looks by pattern.
- **Sound is never needed.** Every sound in section 8 has a picture. Haptics repeat what is shown.
- **Reduced motion or calm effects.** No shake, no slow motion, no trail sparkle; flow lines become fixed
  arrows; cross-fades become cuts; the hero is still. The pearl's movement and all timings are unchanged.
- **Contrast.** The pearl keeps a 2-unit outline in the opposite tone and stays at least 3:1 against the water in
  both themes.
- **Reach.** Play needs only a short horizontal drag from any resting point. Full court travel takes about 210
  units of finger movement at the calm width.
- **Comfort** changes a real lever (paddle width) and is described by what it does.
- **Screen readers.** The lobby, seat card and result are ordinary headings and buttons. The canvas is labelled
  "Pearl Volley court"; scores are announced politely: "4 to 3". The result card announces the outcome. The
  rally itself is a timed visual game and is described as such.
- **Safe areas.** Drag areas run to the screen's edge, but no buttons sit within 16 px of the bottom inset.
- The shell's pause sheet carries sound, haptics, calm effects, comfort and how to play. Comfort changes made in
  a match apply from the next one, and the sheet says so.

---

## 10. Acceptance checklist

1. **Bounce.** Unit tests: `o` = −1, −0.5, 0, 0.5, 1 gives exit slopes −1.1, −0.55, 0, 0.55, 1.1; speed after the
   bounce equals `speed(n)` within 0.001; contact is accepted at `w/2 + 6` and refused at `w/2 + 6.01`.
2. **Speed table.** Versus: n = 0, 20, 50, 80 gives 320, 640, 820, 820. Keep it up: n = 0, 50, 90 gives 240, 640,
   640.
3. **Currents.** Reference bends in section 4.5 hold within 4 units at 300, 580 and 800. `currentsFor` returns the
   same bands for the same inputs, the opening set is always single and gentle, and a golden test pins three seeds
   for `RULES_VERSION = 1`.
4. **Fairness.** For 200 seeds, stepping a leg and stepping its 180° rotation with rotated bands give paths that
   match within 0.001 units.
5. **No tunnelling, no stall.** At speed 820 no pearl passes a centred paddle. Over 10,000 random legs, every leg
   reaches a face line in under 4 seconds of play.
6. **Scoring.** The scorer's side receives the next serve; 6–6 is decided by one point; a match never exceeds 13
   rallies; the fingertip save works on steps 1 to 3 after the crossing and not on step 4.
7. **Pebble.** Over 300 seeded matches against a fixed scripted opponent, Pebble's wins rise strictly from calm to
   rolling to choppy. Pebble never moves faster than its limit and never moves toward the pearl before its
   reaction delay.
8. **Same phone.** With the network off, two simultaneous touches move the two otters independently, neither can
   move the other's, crossing the midline while dragging changes nothing, and pinching does nothing.
9. **Same phone, unpaired.** The other seat is "Guest"; a finished match makes no head-to-head entry, knot or
   `MatchDoc`.
10. **Pausing offline.** Backgrounding the app mid-rally pauses; after returning and resuming, a 3-count runs and
    the pearl continues from the same position and speed.
11. **Hand-off logic.** Unit tests on `logic/handoff.ts` cover: normal return both ways, duplicate `leg`, `leg` from
    an old serve, `slip` sent twice, two `replay` inputs at once, `slip` arriving after a `replay` (dropped), and
    the 1.5-second watchdog.
12. **Two phones, full match.** A and B ready up and see the same countdown. Each sees their own otter at the
    bottom. Both show the same score after every point and the same final result. Exactly one knot moves, both
    receive 5 Shells, the head-to-head rises by one, and one feed post appears.
13. **Two phones, delay.** With 150 ms of added one-way delay, the pearl never jumps by more than 20 units in one
    frame in a player's own half, and a return made on the owner's phone is never overturned.
14. **Two phones, interruption.** B hides the app mid-rally: A pauses within 4 seconds and sees the overlay. B
    returns within 45 seconds: 3-2-1, the same rally again, score unchanged. If B stays away: both phones list the
    match as unfinished, with no knot, reward or head-to-head entry.
15. **Two phones, hold.** Opening the pause sheet on A shows "<name> has paused" on B and stops the pearl on both;
    closing it restarts the rally after a 3-count with no point.
16. **Two phones, comfort.** A on calm and B on choppy: each phone draws A's paddle wider than B's, and both chips
    show in the lobby and on the result.
17. **Keep it up.** The count matches the number of returns, a new record is saved once, milestone rewards are paid
    once ever, and the result does not say who missed.
18. **Retry.** "Dip again" is live within 300 ms of the result card in every mode; offline modes serve again
    without passing through the lobby. In live modes the rematch starts whichever phone taps first: test it once from
    the host's phone and once from the guest's.
19. **Look and feel.** Both themes; no horizontal scroll at 360 px; the whole court is visible at 360 × 640;
    reduced motion removes slow motion, shake and sparkle without changing any result; no console errors. On a
    mid-range phone the game holds 60 frames a second with both otters, two bands and a full trail.
20. `node scripts/check.mjs arcade-pearl-volley` is clean and `node scripts/play.mjs arcade-pearl-volley` passes a
    scenario covering items 8, 12 and 14, with its screenshots looked at.

---

## 11. Build notes

**Size.** M: about 1,450 lines plus about 450 lines of tests. Logic 420, court renderer 280, match screens 330,
live 260, content and small UI 160.

**Files**

```
src/features/arcade-pearl-volley/
  feature.ts               title 'Pearl Volley', tagline 'Bat a pearl through curving currents', icon '🏓',
                           shelf 'arcade', needsPartner false, models ['versus', 'coop', 'realtime', 'same-room'],
                           minutes [2, 5], soloPlay 'full', offlineSolo true
  App.tsx                  routes and entry links
  logic/tuning.ts          every number in section 4, RULES_VERSION
  logic/pearl.ts           stepPearl, bounce, speed, legTime
  logic/currents.ts        currentsFor, current names
  logic/volley.ts          VolleyState, stepVolley, serve and scoring rules
  logic/pebble.ts          the bot
  logic/court.ts           CourtState, reduce, result
  logic/handoff.ts         ownership machine, delay hiding (D, M, lag, defer)
  logic/*.test.ts
  ui/CourtCanvas.tsx       GameCanvas wiring, pointers per seat, events to effects
  ui/drawCourt.ts          water, bands, otters, pearl, trail, text both ways up
  ui/VolleyHud.tsx  SeatCard.tsx  VolleyResult.tsx  PearlLooks.tsx
  screens/Lobby.tsx  LocalMatch.tsx (sofa, pebble, rally)  LiveMatch.tsx (live, rally-live)
  data/finish.ts           everything in section 7.1 in one function; data/useMatches.ts
  content/copy.ts  content/howto.tsx
  e2e.play.mjs  README.md
```

**Build order.** (1) `tuning`, `pearl`, `currents`, `volley` with tests. (2) Canvas and `sofa` end to end; play it
on a real phone before going on. (3) `pebble`. (4) `rally` and results, rewards, records. (5) `court` and `handoff`
with tests, using a fake channel with adjustable delay. (6) `live`, then `rally-live`, which is the same screen with
a different speed table and end rule. (7) Looks, how to play, polish.

**Testing hook.** In development builds only (`import.meta.env.DEV`), expose `window.__pearlVolley` with
`snapshot()` (score, rally, n, pearl, ownership) and `autopilot(seat, 'perfect' | 'miss' | 'off')`. The two-phone
scenario needs it because a script cannot chase the pearl reliably with pointer events. At least one step of the
scenario must still move an otter with a real drag.

**Checked in the code at the time of writing**

- `useLiveSession`: `send` returns false while paused; `reduce` gets `from`, `players`, `elapsed`, `seed`;
  `init` gets sorted `players` and `seed`; there is no countdown when a paused round resumes.
- `LiveLobby` and `ReconnectOverlay` from `@/core/live` take the session directly. Use these, not the kit's
  `LiveLobby` and `HoldingYourSpot`, which expect a `VersusLink`. Do not pass `link` to `ArcadeShell`.

- `LiveLobby` takes `onSolo` and `soloLabel`: go to `/pebble`, labelled "Play Pebble while you wait". Without `onSolo`
  its button would start a solo *live* round, which this game does not have.
- `submitCoopRecord` is implemented, accepts free-form keys (`'rally'`, `'rally-live'`) and works offline.
- The rematch flow of 3.5 follows the live engine as built (`reset`, `setReady`, `autoStart`).

**To confirm while building**

- That the real `drawArcadeOtter` paws line up with the drawn paddle bar in pose `bat`.

**Risks**

- *Live feel.* Section 5.4.5 is a design, not yet tried on real networks. The offline modes do not depend on it.
  If it disappoints, first raise the upper limit of `D`, then lower the top speed for `live` only.
- *Two thumbs on one screen.* Some phones cancel touches near the edges. Handle `onCancel` as a lift with no jump.
- *Difficulty.* Pebble and the speed table were tuned against models. Expect one tuning pass after real play.
- *Frame drops.* `GameCanvas` discards backlog after 5 steps. Offline that only slows the pearl. In live play,
  step the pearl from the shared clock, not from the number of frames.

**v1, must have.** Same phone, Pebble, Keep it up on one phone, currents, comfort widths, results, records and
rewards, pearl looks.

**v1, next.** `live`, then `rally-live`. Hide their two cards until each passes its checklist items (12 to 16).

**Later.** Best-of-three sets; drifting obstacles such as a kelp frond; a power current that one player can call
once a match; resuming an unfinished match at its old score; Pebble joining as a third otter in Keep it up; court
themes that follow the season in The Cove.

---

## Changes

Review pass, for anyone who has already started from this file:

- 3.5: the live rematch is rewritten. `setReady(true)` directly after `reset()` does nothing on the guest's phone.
- 5.4.1: the first `CourtState` is given. 5.4.6: how the waiting phone leaves early, and who writes `unfinished`.
- 7.2: Pebble's first-of-day reward uses `rewardMoment('run.first-of-day')` instead of a direct grant, so the key is
  different.
- 11: the manifest's `models` were kit catalogue values, which `defineFeature` does not accept. Open questions about
  `LiveLobby` and `submitCoopRecord` are answered. The bends in 4.5 were run again and hold within the tolerance.
