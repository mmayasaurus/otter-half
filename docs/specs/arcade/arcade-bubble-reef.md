# Bubble Reef (`arcade-bubble-reef`)

Kind: feature · Size: L · Priority 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Catalog entry this spec must match (owned by `arcade-kit`): title "Bubble Reef", icon 🫧, genre label "bubble
shooter"; one variant `shots` ("Fewest shots", unit `moves`, lower is better, label shot / shots, daily yes, duel
yes, no ghost, par floor 60 → target 25); play models `solo`, `async-turns`, `async-duel`.

---

## 1. Summary and fantasy

A little reef hangs from a shelf under the water, made of bubbles with tiny creatures napping inside. Two otters
float on their backs in the bottom corners, one per partner, each with a bubble balanced on their tummy. Bat a
bubble up, touch three or more of a colour and they pop; everything that was only hanging on by those bubbles
comes loose, wobbles down, and the creatures swim away.

**The two-player idea.** The launchers sit in *different corners*, so each partner can reach places the other
cannot. Once per turn you may pass: your bubble goes over to your partner's otter and theirs comes to you. Most
good tandem turns are a small gift: "I left you the violet one, you have the angle."

**The first thirty seconds.** Open Tandem and both otters are there, wearing your two otters' colours. The first reef
is three colours and two dangling fronds. A sensible first or second shot usually brings down half the reef: the
pop ladder climbs, a dozen bubbles wobble past the otters, and your partner's otter cheers. Their phone gets one
line: "Your shot on the reef".

**What keeps it interesting after a month.** The Daily Dip reef (same reef, sealed scores), fewest-shots duels
sent from any finished run, a twelve-reef tandem journey with joint stars that is different each time, a joint
"biggest fall" record to beat, and the slow skill of bank shots and setting up your partner.

**Tone.** Nothing is ever lost here. When the reef hangs too low, the tide carries the bottom of it off and you
carry on, a few shots worse. There is no clock anywhere.

---

## 2. Modes and two-player model

| Mode | `modeId` | Model | What it is | Tier |
|---|---|---|---|---|
| Tandem | `tandem` | `async-turns`, co-op | One shared reef, one shot each in turn, each from your own corner. Twelve reefs make a journey with up to 36 joint stars. | v1 |
| Fewest shots | `shots` | `solo`, `async-duel`, daily | You control both launchers. Clear a seeded reef in as few shots as you can. | v1 |
| Live tandem | (same board) | realtime | Tandem with both phones open: shots replay at once (v1, it falls out of sync), partner's aim line streams (Next). | v1 / Next |

There is no separate "solo" ruleset: solo play is `shots` with a fresh seed. Live versus is deferred (section 11).

### 2.1 Tandem: what each partner sees and does

- **My turn.** My otter sits up and holds a bright bubble; my launcher has a soft ring in my member colour; the
  aim guide follows my finger. I may tap **Pass** once, then shoot. After the shot settles the ring moves over.
- **Partner's turn.** I see the same reef, both launchers and both queues. Dragging does nothing except show the
  hint chip "Jo's shot". Buttons: "Dip into a reef of your own" and, when 12 h have passed since the last shot,
  "Send a little wave" (a nudge, section 7).
- **I open the app after my partner has shot.** The reef first appears as I left it, the partner's shot replays
  (aim line 300 ms, flight, pops, falls), then it is my turn. Exactly one shot is ever replayed, because turns
  alternate strictly.
- **Both phones open.** The document change arrives over the socket and replays the same way, usually within a second.

The left corner always belongs to `seats[0]`, the partner who started the journey, on **both** phones. The board is
never mirrored: "bottom left" means the same thing to both people when they talk about it.

### 2.2 How it syncs

| Data | Mechanism | Why |
|---|---|---|
| Tandem reef | one packed document `arcade-bubble-reef.tandem/current`, every write compare-and-set (`ifRev`) | one shared truth, one writer per turn |
| Journey history | `arcade-bubble-reef.journeys/<journeyId>`, written in the same batch as a clearing shot | rewards, records, album |
| My unfinished solo run | private document `arcade-bubble-reef.runs/<memberId>.run` | resume; never visible to the partner |
| Finished `shots` runs, daily, challenges | `submitRun` in `arcade-kit` | sealing and reveal are the kit's job |
| Partner's aim (Next) | channel `arcade-bubble-reef.aim` | throwaway, best-effort |

**The Match kit is not used for Tandem.** It models seats with a winner, resign and rematch; this is one joint,
long-lived board with no opponent. Per the overview's fallback the feature uses one compare-and-set document plus
`notify.partner`, as Raftwright's Shared Deck does.

### 2.3 Partner away, offline, not paired

| Situation | Behaviour |
|---|---|
| Partner offline, my turn | I shoot as normal. The write needs only the server. |
| Partner away, their turn | The reef keeps for ever. Solo, daily and challenges are one tap away. No one can shoot for them. |
| I am offline, Tandem | The last known reef is shown. Aiming works, but releasing does not shoot: banner "Out of range. The reef will keep." with a button to a solo reef. |
| I am offline, `shots` | Fully playable. `submitRun` is local-first. |
| Not paired yet | The Tandem card has `needsPartner`; everything else works. |

---

## 3. Screens and flows

### 3.1 Routes

| Path | Screen |
|---|---|
| `/f/arcade-bubble-reef` | Lobby. Honours `?daily=`, `?challenge=`, `?mode=shots`, `?mode=tandem` through `useArcadeLaunch('arcade-bubble-reef', RULES_VERSION)`; non-play states render `<LaunchNotice>` |
| `/f/arcade-bubble-reef/tandem` | Tandem board (also the notification target) |
| `/f/arcade-bubble-reef/journeys` | List of finished and drifted journeys |

`shots` play is state on the lobby route (the kit's launch hook decides), so the system back gesture leaves a run
to the lobby and the run document keeps it.

### 3.2 Lobby

`<ArcadeLobby gameId="arcade-bubble-reef">` with:

- `hero`: a 120 px strip drawing the tandem reef if one exists, with both otters and one status line: "Your shot,
  reef 4 of 12", "Jo's shot, reef 4 of 12", or "Hang a reef together".
- `modes`: Tandem (first, badge "Your shot" when it is), Fewest shots. If an unfinished free run exists, the
  Fewest shots card says "Carry on · 9 shots so far" and offers "New reef" in its overflow.
- `describeComfort`: Calm "The guide shows the whole path. The reef sinks every 7th miss." · Rolling "The guide
  shows one bounce. The reef sinks every 5th miss." · Choppy "A short guide. Free reefs grow a sixth colour."
- `extras`: a row "Journeys" (count, best stars) linking to `/journeys`, and "Biggest fall together: 21".
- Opening the lobby calls `notify.markAllRead('arcade-bubble-reef')`.

### 3.3 Play screen (both modes)

Inside `<ArcadeShell>`, top to bottom, sized for 360 × 640 with no scrolling:

1. **HUD, 48 px.** `shots`: moves = shots, objective "12 left" (bubbles). Tandem: "Reef 4 / 12", shots, objective.
2. **Canvas, logical 360 × 540**, `fit` contain, centred. All geometry in section 4.1.
3. **Control row, 52 px, DOM.** Pass button (`⇄ Pass`, 48 px tall, toggles), the sink meter in the middle, and in
   `shots` a Switch button (`↔ Other otter`). `arcade.leftHanded` swaps the two buttons.

**Sink meter.** Five small pebbles (seven in calm). Each miss fills one. With one left the last pebble pulses and the
reef creaks. Label for assistive tech: "3 of 5 misses until the reef sinks".

**Launchers on the canvas.** At each corner: the otter on its back, the current bubble (40 units) on its paws, the
next bubble (24 units) floating beside it. Inactive launchers draw at 55 % opacity, but their bubbles stay at 100 %,
because passing depends on reading them.

**Aiming.**

- Touch or drag anywhere above logical y = 450. The aim points from the launcher's mouth **to the finger**, and the
  guide appears immediately.
- Release shoots if the pointer moved more than 10 CSS px or was held for 120 ms. A quicker tap only sets the aim
  and leaves the guide showing, so a stray tap never costs a shot.
- Drag down below y = 450 and the guide fades to the hint "Let go to keep it"; releasing there cancels.
- A second finger down, `pointercancel`, or the pause sheet cancels.
- In `shots`, tapping an otter (64 × 64 unit target) or the Switch button changes launcher. The aim is kept per launcher.
- Input is locked from release until the reef has settled (typically 0.5–1.4 s). A touch that begins during the lock
  starts aiming as soon as the lock ends, so fast players never wait for a second touch.

### 3.4 Flow: first tandem journey

1. Tap Tandem with no journey: a sheet, "Hang a reef together. Twelve reefs, one shot each in turn." Shows the comfort
   that will apply (the calmer of the two partners' levels). Button "Hang the first reef".
2. The reef grows in bubble by bubble (700 ms, tap to skip). I take the first shot from the left corner.
3. The partner is notified. The journey exists from this point, whether or not they have ever opened the game.

### 3.5 Flow: clearing a reef

1. Last bubbles fall; 500 ms of quiet water; the star card slides up: stars, "11 shots, tide chart said 9", who popped
   and dropped what ("You 14 · Jo 22"), and the biggest fall.
2. Button "Swim on" (either partner). It writes the next reef. The turn goes to the partner of whoever cleared.
3. After reef 12 the card is the journey card: total stars of 36, biggest fall, days taken, and "Start another".

### 3.6 Flow: `shots`

Ready reef → shots → cleared → `<ResultsScreen>` in the same frame the clearing animation ends (or at once on tap).
"Dip again" starts a new free seed without navigation. `extra` offers "Same reef again" for free runs (same seed;
counts as a normal free run). `canChallenge` is false for six-colour reefs (4.9).

### 3.7 Other states

- **Leaving a run:** pause sheet → Leave. The run is kept; nothing is submitted and no attempt is spent.
- **Letting a journey go:** Tandem overflow → "Let this journey drift" → confirm "It stays in your journeys with the
  stars you have." Either partner may do it; the document's phase becomes `drifted`.
- **Version mismatch:** if `doc.rulesVersion > RULES_VERSION`: read-only board, "This reef needs the newer app.
  Reload to catch up." If lower: "The reef rules have changed" with the drift button as the only action.
- **Loading:** the water, both otters, no bubbles. **Error:** `EmptyState` with a
  "Try again" `Button` as its action.

---

## 4. Rules and mechanics

All rules live in pure modules without DOM, time or `Math.random`. Shared arithmetic uses only `+ − × ÷`, comparison,
`Math.floor`, `Math.round` and `Math.sqrt`, so both phones compute bit-identical results. **No `sin`, `cos`, `atan2`
or `pow` in `logic/`.** (View code may use them.)

### 4.1 Geometry (logical units)

| Constant | Value | Meaning |
|---|---|---|
| `W`, `H` | 360, 540 | canvas |
| `D`, `R` | 40, 20 | bubble diameter, radius |
| `PITCH` | 35 | row height (0.866 D, rounded) |
| `GRID` | `{ cols: 9, rows: 12 }` | 108 stored cells |
| `MOUTH` | `[{x:60,y:470},{x:300,y:470}]` | launch points, seat 0 and seat 1 |
| `STEP` | 6 | flight sub-step length |
| `HIT2` | `34 * 34` | hit distance squared: 0.85 D, so near misses slip through gaps |
| `LINE_ROW` | 11 | the tide line, first visible row that is too low |

- Cell index `i = row * 9 + col`. Odd rows are shifted right by `R` and hold **eight** bubbles: column 8 of an odd row
  does not exist (`valid(i)` is false, value always 0).
- Neighbours: `neighborTable(GRID, 'hex')` from the board kit, filtered by `valid`.
- `sink` is how many rows the whole reef has been lowered. Stored rows never move, so row parity and neighbours never change.
- Centre of a cell: `cx = R + D*col + (row odd ? R : 0)`, `cy = R + PITCH*(row + sink)`.
- When `sink > 0`, the space above visible row `sink` is drawn as solid coral shelf; the shelf's underside is the ceiling.

Use the board kit for grid, pack, bag, tokens and juice, but **not** `fitBoard`/`hexCellAtPoint`: the playfield is
physics first and lives in these fixed units.

### 4.2 Aim

An aim is an integer vector `(ax, ay)`, about 1,000 long, with `ay <= -139` (at least 8° above horizontal).

```ts
export function quantiseAim(dx: number, dy: number): [number, number] | null {   // finger minus mouth
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 12) return null;                                   // too close to the mouth: keep the last aim
  const ax = Math.round((dx / len) * 1000), ay = Math.round((dy / len) * 1000);
  if (ay > -139) return [ax < 0 ? -990 : 990, -139];
  return [ax, ay];
}
```

The stored shot is exactly this pair. Screens never send pixels or angles.

### 4.3 Flight and landing

```ts
export interface Landing { cell: number; steps: number; bounces: number }
export function fly(b: Uint8Array, sink: number, seat: 0 | 1, ax: number, ay: number): Landing {
  const len = Math.sqrt(ax * ax + ay * ay);
  let vx = (ax / len) * STEP; const vy = (ay / len) * STEP;
  let x = MOUTH[seat].x, y = MOUTH[seat].y, steps = 0, bounces = 0;
  const roof = R + PITCH * sink;
  for (;;) {
    x += vx; y += vy; steps++;
    if (x < R) { x = 2 * R - x; vx = -vx; bounces++; }
    else if (x > W - R) { x = 2 * (W - R) - x; vx = -vx; bounces++; }
    let hit = -1, best = HIT2 + 1e-9;
    const vr = Math.floor((y - R) / PITCH) - sink;             // only rows near the bubble
    for (let row = Math.max(0, vr - 1); row <= Math.min(11, vr + 2); row++)
      for (let col = 0; col < 9; col++) {
        const i = row * 9 + col; if (!b[i]) continue;
        const dx = x - cx(i), dy = y - cy(i, sink), d = dx * dx + dy * dy;
        if (d < best) { best = d; hit = i; }
      }
    if (hit < 0 && y > roof) continue;
    return { cell: snapCell(b, sink, x, y, hit), steps, bounces };
  }
}
```

`snapCell`: the candidates are the **empty valid neighbours of the bubble that was hit**, or, if the ceiling was
reached, the empty cells of row 0. If there are none, the candidates are every empty valid cell in row 0 or next to
a filled cell. The nearest centre to `(x, y)` wins; ties go to the lower index. The result is always an empty, valid cell.

The view animates the same path: 3 sub-steps per 60 Hz frame (about 1,080 units/s), then 6 per frame after sub-step
180 so long bank shots do not drag, then a 90 ms settle from the contact point to the cell centre.
The rules are resolved at release; the animation only shows them. Backgrounding the app mid-flight changes nothing.

### 4.4 Resolving a shot

Inputs: core state, `seat`, `passed`, `aim`. Order is fixed:

1. If `passed`, swap the two launchers' **current** bubbles.
2. `colour = dealColour(hands[seat][0])` (4.6). `cell = fly(…).cell`. Put the bubble there.
3. `cluster` = connected bubbles of that colour from `cell`.
4. **Pop.** If the cluster has 3 or more: remove it. Then flood fill from every filled cell of row 0; everything not
   reached is **dropped** and removed. `misses` is unchanged.
5. **Miss.** Otherwise `misses += 1`. If `misses` reaches `every`, then `misses = 0` and `sink += 1`.
   Floaters are only ever looked for after a pop, because adding a bubble cannot detach anything.
6. **Tide line.** If any bubble now has `row + sink >= 11`: remove every bubble with `row + sink >= 9`, then drop
   floaters. `washes += 1`. These bubbles are "washed off"; they count as neither popped nor dropped.
7. Advance the queue: `hands[seat] = [hands[seat][1], dealt]`, `dealt += 1`. `shots += 1`.
8. If the board is empty the reef is **cleared**, whichever step emptied it.

`every` is 5 (rolling, choppy) or 7 (calm). A popping shot never sinks the reef and never resets the meter.

**Score** (lower is better, everywhere): `score = shots + 3 * washes`. The tide line therefore costs three shots and
never ends a run. Because the reef only sinks and never grows from above, every run finishes: a scripted player
choosing deliberately useless shots still finished within 67 shots in the prototype.

### 4.5 Two launchers and the pass

- `hands: [[current, next], [current, next]]` holds **deal numbers**, not colours. At the start:
  `[[0, 2], [1, 3]]`, `dealt = 4`.
- **`shots`:** any launcher may take any shot. Pass swaps the two current bubbles, so either bubble can go from either
  corner. Only the launcher that shoots draws a new bubble.
- **Tandem:** I shoot only from my seat. Pass gives my current bubble to my partner's launcher and brings theirs to
  mine. They keep what I passed until their turn, and may pass it straight back.
- Pass is a toggle until release: tapping it again takes it back. It is part of the shot (`passed: boolean`), never a
  separate write, so "once per turn" cannot be broken. It is free and never sinks the reef.
- If both current bubbles show the same colour, the button is disabled ("Same colour").

### 4.6 The deal

```ts
const items = [1, 1, 2, 2, …, colours, colours];
const base = makeBag(items, rng(seed).fork('deal'));           // two of each colour per bag
function dealColour(k: number, present: boolean[]): number {
  const c = base.peek(k + 1)[k];                               // memoise the list
  if (present[c]) return c;
  for (const f of rng(seed).fork('fallback').fork(k).shuffle([1, …, colours])) if (present[f]) return f;
  return 0;                                                    // board empty
}
```

- `present[c]` = colour `c` is on the reef **right now**. A colour that has left the reef can never come back, so a held
  bubble changes colour at most when its colour disappears. The view plays a 200 ms shimmer when that happens.
- The deal depends only on seed and deal number, never on who shoots or from where. Two phones on the same daily get the
  same sequence.

### 4.7 The reef generator

A reef is two or three **fronds**: fat, irregular shapes that each hang from one two-bubble stem on the shelf, so that
cutting high brings down a lot. This is what makes "anything unattached drops" the heart of the game rather than a
rare bonus. (A plain "fill eight rows" generator was tried first; its largest possible drop had a median of one bubble.)

`ReefSpec { rows, cells, colours, fronds: 2 | 3, bridges }`. Attempt `t` uses `r = rng(seed).fork('reef').fork(t)`:

1. **Stems**, stream `r.fork('stems')`. For frond `f`, pick column `c` from `SLOTS[fronds][f]`, where
   `SLOTS = { 2: [[1,2],[5,6]], 3: [[0,1],[3,4],[6,7]] }`. Fill row 0 columns `c`, `c + 1` and row 1 column `c`.
2. **Grow**, stream `r.fork('grow')`, until `cells` are filled. Candidates are empty valid cells in rows 2 … `rows − 1`
   next to a filled cell, listed in index order. A candidate touching two different fronds is a *bridge*: weight 1, and
   not allowed once `bridges` have been used. Others: weight `2 × filled neighbours + 1`. Choose with `weighted`. The new
   cell belongs to the frond of its first filled neighbour in table order.
3. **Paint**, stream `r.fork('paint')`. Each three-bubble stem is one patch, in frond order. Then take the remaining cells in
   index order, `shuffle` them, and for each unpainted one choose a patch size with `weighted([1,2,3,4], [2,5,4,1])` and
   extend the patch by repeatedly `pick`ing among adjacent unpainted reef cells (found by scanning the patch in
   order, neighbours in table order).
   Colour of a patch: go through `shuffle([1…colours])` and keep the lowest
   `100 × (neighbouring bubbles already of that colour) + (bubbles of that colour so far)`; first one wins ties.
4. **Accept** if at least `cells − 6` cells were filled, every colour has at least 3 bubbles, and `bigDrop >= floor(cells / 5)`.
   `bigDrop` is the most bubbles that would fall if one whole existing colour cluster vanished. Otherwise try `t + 1`.

Give up after 60 attempts by returning the last attempt that satisfied everything except `bigDrop`. This must be
unreachable for the specs below (test it): the worst seen over 400 seeds per spec was 30 attempts.

| Use | rows | cells | colours | fronds | bridges |
|---|---|---|---|---|---|
| `shots`: daily, challenge, free (calm, rolling) | 9 | 54 | 5 | 3 | 2 |
| `shots`: free, choppy | 9 | 54 | 6 | 3 | 2 |
| Journey reefs | see 4.8 | | | | |

### 4.8 The tandem journey

Twelve reefs. Reef `n` (0-based) has seed `seedFrom('bubble-reef', journeySeed, n)`.

| # | Name | rows | cells | colours | fronds | bridges | Prototype tide chart, median |
|---|---|---|---|---|---|---|---|
| 1 | Paddling Shelf | 6 | 24 | 3 | 2 | 0 | 4 |
| 2 | Two Ribbons | 6 | 28 | 3 | 2 | 0 | 4 |
| 3 | The Slow Garden | 7 | 30 | 4 | 2 | 0 | 5 |
| 4 | Three Chimes | 7 | 34 | 4 | 3 | 0 | 7 |
| 5 | Lantern Ledge | 7 | 38 | 4 | 2 | 1 | 7 |
| 6 | Wobbly Curtain | 8 | 40 | 4 | 3 | 0 | 7 |
| 7 | Fifth Colour Bay | 8 | 42 | 5 | 2 | 1 | 9 |
| 8 | The Tangle | 8 | 46 | 5 | 3 | 1 | 10 |
| 9 | Humming Arch | 8 | 48 | 5 | 2 | 2 | 9 |
| 10 | Long Shadows | 9 | 50 | 5 | 3 | 1 | 11 |
| 11 | Quiet Cathedral | 9 | 54 | 5 | 3 | 2 | 13 |
| 12 | The Hanging Tide | 9 | 56 | 5 | 3 | 3 | 13 |

If the journey's comfort is choppy, reefs 7 to 12 use six colours.

**Turns.** Strictly alternate, one shot each, always. The starter shoots first on reef 1. On every later reef the first
shot goes to the partner of whoever cleared the one before, which is simply the next turn. No skipping, no double
turns, no undo.

**Tide chart (par).** The number of shots a simple bot needs, computed by whichever phone hangs the reef and stored in
the document:

- The bot considers 61 aims from the seat whose turn it is, with and without passing. `aims(30)`: for `k = −30 … 30`,
  `t = (k / 30) × 0.869`, `q = 1 + t²`, `aim = [round(2000 t / q), −round(1000 (1 − t²) / q)]`.
- A popping shot scores `10 + cluster + 2 × dropped`; any other `2 × cluster − 0.3 × row`; both minus `0.1 × bounces`. The
  first highest wins. It plays with `every = 5`.
- `par` is the bot's final `score`. Run it as a generator, yielding after each bot shot, inside the 700 ms grow-in. If it has
  not finished after 2.5 s, store the table's median instead.

**Stars.** `score <= ceil(1.3 × par) + 1` → 3 stars; `score <= 2 × par + 2` → 2; otherwise 1. A cleared reef always
earns at least one star.

### 4.9 Comfort

| Level | Guide | `every` | Colours |
|---|---|---|---|
| Calm | Full path to the landing cell, all bounces; ghost bubble there; bubbles that would pop get a ring | 7 | standard |
| Rolling | Path up to the second wall contact; ghost bubble if it lands before that | 5 | standard |
| Choppy | First 160 units only, no bounce, no ghost | 5 | six in **free** `shots` runs and in choppy journeys |

- Daily and challenge reefs always use the standard spec with five colours at every comfort level, so the seed means the
  same reef on both phones. Guide and sink pace may differ between partners; that is what comfort is for, and the
  results screen shows each partner's level as the kit does.
- Comfort is fixed when a run or journey starts. A journey takes the **calmer** of the two partners' levels, using
  `useComfort` and `usePartnerComfort`; an unknown partner level counts as rolling.
- The guide is computed with the same `fly` as the real shot. It can never be wrong.

### 4.10 Edge cases

| Case | Rule |
|---|---|
| Aim straight through a gap | Allowed if every centre distance stays above 34. |
| Bubble lands on the ceiling beside nothing | Legal; it hangs there and counts as a miss. |
| Bubble lands in visible row 11 and pops | It pops; step 6 then finds nothing low. No wash. |
| Miss that both sinks and crosses the line | Sink, then one wash. At most one wash per shot. |
| Wash empties the reef | Cleared. The three-shot cost applies. |
| Only one or two bubbles of a colour left | Still dealt. The player builds the group. |
| Both partners press "Swim on" together | Same seed, so same reef; one write wins, the other's `ConflictError` is swallowed. |
| Same person on two devices | `ifRev` lets one shot through; the other device shows the resulting reef without a replay. |
| Clock or time zone differences | Irrelevant; no rule reads time. |

### 4.11 Pinned vectors

Taken from the prototype with the repository's own `rng`, `makeBag`, `grid` and `pack`. Copy them into the unit tests.

Flight on an **empty** board, `sink = 0`:

| Seat | Aim | Cell | Steps | Bounces |
|---|---|---|---|---|
| 0 | 0, −1000 | 1 | 75 | 0 |
| 1 | 0, −1000 | 7 | 75 | 0 |
| 0 | 707, −707 | 4 | 107 | 1 |
| 1 | −707, −707 | 4 | 107 | 1 |
| 0 | −600, −800 with `sink = 3` | 5 | 72 | 1 |

The `shots` reef for seed `20261225` (accepted on the 8th attempt, `bigDrop` 10):

```text
2 2 . . 5 5 3 3 .
 2 . . . 5 . 3 . .
1 1 . 1 1 . 2 2 2
 1 5 2 2 4 . 3 4 .
5 5 . 3 2 4 . . 1
 1 . 3 3 5 1 4 . .
3 1 4 . . 1 2 2 .
 3 4 . . 1 4 5 5 .
3 1 4 . 5 4 . 4 4
packCells(cells, 3) = SAtbCAFDAJBISRqUDgtDUAJDdMAZgBSDgBloZgsEgAAAAAAAAAAAAAA
```

First 20 deals for that seed with all colours present: `32234541154352542131`; with only colours 2 and 4 present:
`42244244444442442222`.

Playing that reef, rolling comfort:

| Shot | Seat | Pass | Aim | Colour | Cell | Popped | Dropped | Misses after | Hands after |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | no | 0, −1000 | 3 | 81 | 4 | 0 | 0 | `[[2,4],[1,3]]` |
| 2 | 1 | no | −600, −800 | 2 | 85 | 0 | 0 | 1 | `[[2,4],[3,5]]` |
| 3 | 0 | yes | 707, −707 | 3 | 94 | 0 | 0 | 2 | `[[4,6],[2,5]]` |
| 4 | 1 | no | 0, −1000 | 2 | 87 | 0 | 0 | 3 | `[[4,6],[5,7]]` |
| 5 | 0 | no | −300, −954 | 4 | 72 | 0 | 0 | 4 | `[[6,8],[5,7]]` |
| 6 | 1 | yes | 500, −866 | 4 | 88 | 3 | 1 | 4 | `[[5,8],[7,9]]` |

Board after shot 6: `SAtbCAFDAJBISRqUDgtDUAJDdMABgBSAgBlohgsAAACAAAAYAAAAAAA`.

### 4.12 Calibration so far

Prototype results for the standard `shots` reef. "Casual" is a sloppy bot (considers a random 15 % of its options and
wobbles its aim); it stands in for people, who have not been measured.

| Player | Sample | Lowest | Median | 90th percentile | Highest |
|---|---|---|---|---|---|
| Greedy bot | 40 reefs | 7 | 12 | 17 | 22 |
| Casual bot | 40 reefs | 9 | 21 | 27 | 36 |

Over 300 further reefs the casual bot's median was 19, it reached the catalog target of 25 on 87 % of them and the
par floor of 60 on all. The band 60 → 25 is a sensible first setting; adjust it in the catalog after real play, not here.

---

## 5. Data model

| Collection | Doc id | Private | Writer | Write style |
|---|---|---|---|---|
| `arcade-bubble-reef.tandem` | `current` | no | both | compare-and-set, always |
| `arcade-bubble-reef.journeys` | `<journeyId>` | no | both | only in the same batch as a tandem write |
| `arcade-bubble-reef.runs` | `<memberId>.run` | yes (`private: true`) | that member | plain `set`, offline-safe |

```ts
export const RULES_VERSION = 1;
type Seat = 0 | 1;
type Hands = [[number, number], [number, number]];             // [current, next] deal numbers per seat

/** Everything the rules read or write. */
interface ReefCore {
  seed: number; colours: 3 | 4 | 5 | 6; every: 5 | 7;
  cells: string;                                               // packCells(108 values, 3 bits): 55 characters
  sink: number; misses: number; shots: number; washes: number;
  hands: Hands; dealt: number;
}
interface Shot { seat: Seat; passed: boolean; ax: number; ay: number }
interface Tally { popped: number; dropped: number; biggest: number; banks: number }  // biggest = most dropped by one shot

/** arcade-bubble-reef.runs/<memberId>.run: my one unfinished `shots` run */
interface RunDoc {
  v: 1; rulesVersion: number;
  runId: string;                                               // newId() at start; passed to submitRun
  context: RunContext; comfort: ComfortLevel;
  core: ReefCore; tally: Tally;
  activeMs: number;                                            // each gap between shots counts at most 60 s
  startedAt: number;
}

/** arcade-bubble-reef.tandem/current */
interface TandemDoc {
  v: 1; rulesVersion: number;
  journeyId: string; journeySeed: number; comfort: ComfortLevel;
  seats: [string, string];                                     // member ids; seat 0 started it, left corner
  phase: 'play' | 'cleared' | 'done' | 'drifted';              // done = reef 12 cleared
  reef: number;                                                // 0..11
  par: number;
  turn: Seat;                                                  // in 'cleared': who shoots first on the next reef
  core: ReefCore;
  tally: [Tally, Tally];                                       // this reef, per seat
  moveNo: number;                                              // +1 per shot, across the whole journey
  last: null | (Shot & { id: string; moveNo: number; colour: number; cell: number; before: ReefCore; at: number });
  stars: number[];                                             // one entry per cleared reef
  startedAt: number;
}

/** arcade-bubble-reef.journeys/<journeyId>: written on each clear and on drift */
interface JourneyDoc {
  v: 1; seats: [string, string]; comfort: ComfortLevel;
  reefs: Array<{ stars: 1 | 2 | 3; score: number; par: number; biggest: number; at: number }>;
  state: 'open' | 'done' | 'drifted'; startedAt: number; endedAt?: number;
}
```

**The run slot.** There is one per member, written after every shot and deleted once `submitRun` has been called. Launching the
same context (same daily, same challenge, or free) resumes it. Launching a different one replaces it; if the old run was a
free run with 5 or more shots, ask first: "Leave your other reef? You are 9 shots in." A slot with another
`rulesVersion` is dropped silently and the reef starts afresh.

A tandem document is under 1.5 KB. Settings through `useMySetting`: `arcade-bubble-reef.seen`
(`{ journeyId, moveNo }`: last shot this member has watched), `arcade-bubble-reef.confirm` (false),
`arcade-bubble-reef.settled` (`{ [journeyId]: number }`, reefs already settled, newest 3 kept).

**Tandem writes**

- **Start:** build the document, then `db.set(tandem, 'current', doc, { ifRev: existing?.rev ?? 0 })`. Allowed only when
  there is none or the phase is `done` or `drifted`. On `ConflictError`, show the one my partner just started.
- **Shoot:** require `phase === 'play'`, `seats[turn] === me.id`, matching `rulesVersion`, `useConnection().online`. Compute the next
  document purely, with `last.id = newId()`, then write with `ifRev: doc.rev`. The flight animation starts at once; the
  write runs alongside. For a clearing shot use `db.batch` with the tandem set and the journey set together.
- **`ConflictError`:** re-read. If `last.id` is mine, the write did land: carry on. Otherwise drop the local
  animation, show the current reef and the toast "The reef moved on. Here it is now."
- **`OfflineError`** means "no answer", not "did not happen". Float the bubble back to my paws with the aim kept, show
  "Out of range. Your bubble is safe.", and lock shooting until the connection is back and the document has been
  re-read. If it then contains `last.id` of my shot, replay it as done; otherwise unlock. Never resend automatically.
- **Swim on:** require `phase === 'cleared'`. Write `reef + 1`, the new `core`, `par`, empty tallies, `last: null`,
  `phase: 'play'`, `turn` unchanged, with `ifRev`.
- **Drift:** phase to `drifted` plus the journey state, in one batch with `ifRev`.

**Replay.** When a document arrives with `last !== null`, `last.seat` is my partner's, and `last.moveNo` is newer than my
`seen`: draw `last.before`, animate the shot, then show `core`. If the re-resolved result differs from `core`
(it should not), show `core` without animating; the document is always right. Update `seen` when the animation starts.
A clearing shot followed by "Swim on" before I looked has `last: null`: I simply see the new reef, and the star card
for the previous one comes from the journey document (settling, section 7).

**Aim stream (Next).** `useChannel('arcade-bubble-reef.aim')`, message
`{ j: journeyId, m: moveNo, ax, ay, p: 0 | 1 }` or `{ j, m, off: 1 }`. Sent only on my turn while the partner's presence
is on `/f/arcade-bubble-reef/tandem`, through `createLatestThrottle(100, …)`. The receiver ignores other `j` or `m`, eases
between messages over 100 ms and hides the line 1,500 ms after the last one. The guide drawn is always **my own**
comfort level's guide, in my partner's member colour.

**Channel, sealed and private use, in one line:** nothing here is secret between partners except an unfinished run (private)
and duel results (sealed by the kit).

---

## 6. Content needed

All text lives in `content.ts`. Tone: warm, dry, short. No exclamation marks in rows; "you two" rather than "team".

| Content | v1 quantity | Structure |
|---|---|---|
| Reef names | 12 | table in 4.8 |
| Creatures | 6 | one per token colour |
| Fall lines | 12 | shown when one shot drops 8 or more |
| Clear lines | 3 sets of 5 | by stars |
| Sink and wash lines | 4 + 4 | rotated with the cosmetic stream |
| How-to cards | 4 | title, one sentence, small drawing |
| Turn notification bodies | 8 | chosen by what the shot did |

**Creatures** (drawn as simple canvas shapes inside the kit's bubble tokens; the kit's glyph stays on top):

| Token | Glyph | Creature | Swims away |
|---|---|---|---|
| 1 amber | drop | pocket seahorse | upright, bobbing |
| 2 violet | star | brittle star | cartwheels |
| 3 teal | wave | minnow | fast, in a line with other minnows |
| 4 pearl | ring | moon snail | slowly, last to leave |
| 5 slate | pebble | hermit crab | sinks and walks off |
| 6 sun | sun | button jelly | pulses upwards |

**Fall lines** (examples): "Well, that was holding everything up." · "Somebody's ceiling is somebody's floor." · "The
snails would like a moment." · "That one had been thinking about it." · "All down. Nobody hurt."

**Clear lines** (examples): 3 stars "The tide chart would like a word with you two." · 2 stars "Tidy. The minnows
approve." · 1 star "The scenic route is still a route."

**Sink lines:** "The shelf settles with a sigh." · "A little lower. It does that." **Wash lines:** "The tide borrowed the
bottom row." · "Off it goes. Three shots for the ferry."

**Notification bodies:** "Jo brought down 14 at once. Your shot." · "Jo passed you the violet one. Your shot." · "Jo banked
one off the wall. Your shot." · "Jo set something up on the left. Your shot." (used for misses; never says "missed").

**How-to cards:** 1 "Three of a colour pop." 2 "Whatever was hanging from them falls too. Aim high." 3 "Two corners, two
angles. Pass your bubble across once a turn." 4 "The reef sinks a row on every fifth miss. No clock, ever."

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards.** All through `arcade-kit`; amounts and caps are the platform's.

| Moment | When | Call |
|---|---|---|
| First dip, personal best, daily, daily both, challenge both played | any `shots` run | inside `submitRun`; the feature calls nothing |
| Tandem reef cleared | each reef, once per member | `rewardMoment('coop.win', { gameId, key: 'tandem:<journeyId>:<reef>' })` |
| Together meter | once per Raft day with a clear | `recordOutcome({ gameId, kind: 'coop', key: 'arcade-bubble-reef:reef:<raftDay of the clear>' })` |
| Reefs 4 and 8 | once per couple | `rewardMoment('coop.milestone', { gameId, key: '<journeyId>:4' })` (and `:8`) |
| Journey finished | once per couple | `rewardMoment('coop.milestone', { gameId, key: '<journeyId>:12', big: true })` |

**Settling.** The partner who did not make the clearing shot must be paid too. On mounting the lobby or the tandem screen,
and on any journey change, each phone looks at the three newest journeys and, for every entry of `reefs` beyond its
`settled` count, makes the calls above, records stats and updates `settled`. Every call is keyed, so
two phones settling together are harmless. Do rely on `settled` and not on the keys alone: the kit's first-of-the-day
Pearl is keyed by the calling day, so repeating an old `coop.win` on a later day would mint a new Pearl. If I did not see a reef being cleared, its star card is shown
once, before the current board.

**Notifications** (event-driven only):

| Event | Call |
|---|---|
| I shot, the partner is next | `notify.partner({ feature: 'arcade-bubble-reef', kind: 'turn', title: 'Your shot on the reef', body, link: link('arcade-bubble-reef', '/tandem'), key: 'arcade-bubble-reef:turn:<partnerId>' })` |
| My shot cleared the reef | the same key, title "The reef is clear", body "11 shots, three stars. Reef 5 is yours to start." |
| My shot was accepted | `notify.clear('arcade-bubble-reef:turn:<myId>')` |
| "Send a little wave", from 12 h after the last shot | `useNudge('arcade-bubble-reef:wave')`, title "A small wave from the reef" |

Send the turn notification only after the write succeeded, and skip it if the partner's presence is on the tandem route.
There is no reminder, no schedule, and no copy that says someone is waiting.

**Activity feed** (`together: true` for tandem; posted by the phone whose clearing write succeeded):

- Reefs 4, 8 and 12: "cleared Three Chimes together, 9 of 12 stars so far", key `arcade-bubble-reef:<journeyId>:4`.
- Journey finished: "finished a Bubble Reef journey: 29 of 36 stars", key `…:done`.
- New joint biggest fall of 12 or more: "brought down 21 bubbles with one shot", key `…:fall:<n>`.
- Raft bests, daily and challenge reveals are posted by the kit.

**Stats and records**

- `submitRun({ gameId, variantId: 'shots', seed, rulesVersion, score, durationMs: activeMs, comfort, context, runId, detail })` with
  `detail = { popped, dropped, biggest, banks, sinks, washes }` (exactly six keys, all numbers).
- `submitCoopRecord(gameId, 'journey-stars', total, 'higher')` at the end of a journey and
  `submitCoopRecord(gameId, 'biggest-fall', n, 'higher')` on each clear.
- Per member when settling: `stats.record('arcade-bubble-reef', { result: 'done', score, best: 'low', vs: 'partner',
  mode: 'tandem', key: '<journeyId>:<reef>' })`.

---

## 8. Juice and delight

| Moment | What happens |
|---|---|
| Aim | The active otter tilts to the aim (`aim` pose). Dots drift along the guide. |
| Release | Tummy bounce, soft "poonk", light haptic, three small ripples. |
| Wall bounce | A click pitched by bounce number and a ring on the wall. |
| Stick, no pop | The neighbours nudge outward 2 units and spring back over 160 ms. |
| Pop | Bubbles pop outward from the landing cell, 45 ms apart, `playChainPop(step)` climbing; each releases its creature. |
| Fall | After the last pop, a 90 ms hush. Then loose bubbles wobble, fall with slight sideways drift, and burst at the waterline between the otters with a splash each (sounds capped at 8). `ScorePop` "14 fell". |
| Big fall (8+) | `shakeSpec('small')`, both otters `cheer`, a fall line. 16+: `'medium'` and confetti-like bubbles. |
| Creatures | Freed creatures swim off the edges in their own way over 1.5 s, at most 24 at once. |
| Pass | The two bubbles swap in an arc past each other; each otter catches with both paws. |
| One miss left | A low wooden creak, a trickle of sand from the shelf, the last pebble pulses. |
| Sink | The shelf grinds down one row over 500 ms, the otters look up. |
| Wash | A foam band sweeps across the bottom rows and carries them off sideways. |
| Clear | Light shafts through empty water, both otters clap, remaining creatures do one lap. |
| Partner's shot replaying | Their otter gets a small name tag; mine looks across and follows the bubble. |

The otters use `drawArcadeOtter` with `otterColors(member)`. In `shots` the second otter is the partner's when paired
(they are "helping"), otherwise `BOT_OTTER_COLORS`.

**Performance.** Render on demand: no frames while nothing moves, except the 5 fps idle breath of the otters, which stops after
20 s without input. Tokens come from `tokenSprite` after `prewarmTokens`; the settled reef is cached in an offscreen canvas and
redrawn only when the board changes. Particles at most 120, scaled by `particleBudget`. Computing the calm guide is one `fly`
per aim change.

---

## 9. Accessibility and settings

- **Colour is never alone.** Every bubble has the board kit's glyph; launchers' accessible names say "amber drop, next
  violet star".
- **Aiming without precision.** Setting "Aim, then shoot" (`arcade-bubble-reef.confirm`): release only sets the aim, and a
  56 px Shoot button appears in the control row. Two small nudge buttons move the aim by about 1°.
- **Keyboard:** left and right arrows nudge the aim (about 1°, held: 4°), up points straight up, Space or Enter shoots,
  X or K passes, Tab reaches the DOM buttons. In `shots`, down switches launcher.
- **Nudging without trigonometry:** step through a precomputed table `aims(80)`.
- **Screen reader:** the canvas has a label; a polite live region announces results: "Popped 4, dropped 9. 21 left. Jo's shot."
  A "Describe the reef" button in the pause sheet reads row by row.
- **Reduced motion or calm effects:** no shake, no drift; falls fade over 200 ms; creatures fade out in place; the sink
  is a 150 ms cross-fade; replays keep the flight (it carries meaning) but skip the flourish.
- **Sound off:** the creak has the pulsing pebble, pops have rings, the pass has its arc. Haptics carry no information.
- **Targets** at least 48 px. The aim area is most of the screen, so either hand works. `arcade.leftHanded` mirrors only the control row.
- **Themes:** water, shelf and foam come from semantic tokens; both themes keep 3:1 contrast between bubble rim and water.
- **In the pause sheet's `settings` slot:** "Aim, then shoot". Comfort, sound, haptics and calm effects are the kit's.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs arcade-bubble-reef` passes; every pinned vector in 4.11 is a unit test.
2. Lobby, tandem board and `shots` board fit 360 × 640 in both themes without scrolling, both launchers fully visible.
3. Three or more connected bubbles pop; everything no longer connected to row 0 falls; a shot that pops nothing drops nothing.
4. The rolling guide shows the path up to the second wall contact, calm shows the landing cell and what pops, choppy
   shows 160 units; whenever a ghost bubble is shown the shot lands exactly there.
5. A quick tap never shoots; releasing below the launcher line cancels; a second finger cancels.
6. The meter fills on misses only; the reef sinks after the 5th (calm: 7th); leaving the app open for ten minutes changes nothing.
7. When the reef touches the tide line the lowest rows wash off, the score rises by 3 and the run continues.
8. Pass swaps the two current bubbles, can be taken back before shooting and cannot be used twice in a turn.
9. Once a colour has left the reef it is never dealt or held again.
10. The same daily on two phones shows the same reef and deal order, at any two comfort levels.
11. A finished `shots` run appears in bests with shots as unit, lower is better; "Dip again" responds within 300 ms.
12. A blind challenge sent from a finished run gives the partner the same reef and reveals through the kit; six-colour runs offer no challenge.
13. Killing the app in the middle of a run or a flight and reopening resumes with the shot already counted, and spends no attempt.
14. **Two phones, tandem:** A starts a journey and shoots; B gets one "Your shot on the reef" item, opens it, sees A's shot
    replay, passes, shoots from the right corner; A, with the board open, sees B's shot without reloading, and both show the
    same reef, hands and meter. While it is B's turn A cannot shoot.
15. **Two phones, clear:** the clearing shot shows the star card on both phones; both members receive the reef reward exactly once, even
    if one opens the app only after "Swim on"; pressing "Swim on" on both at once produces one reef 2.
16. With the network off, releasing a tandem shot changes nothing and says so; `shots` stays fully playable, and its result syncs later.
17. A tandem write whose answer is lost is never applied twice (simulate an `OfflineError` after the server accepted it).
18. A document with a higher `rulesVersion` is read-only and offers a reload.
19. Playable by keyboard alone and with "Aim, then shoot"; the live region announces every result.
20. No shake or drift with reduced motion, and a full-reef collapse stays at 50 fps or better on a mid-range phone profile (4× CPU throttle).

`e2e.play.mjs` covers 14 and 15. Canvas play is driven through a development-only hook, absent from production builds:
`window.__bubbleReef = { state(), shoot(ax, ay, passed?), bestShot(), skipAnimations(on) }`.

---

## 11. Build notes

**Size.** L: about 2,200 lines without tests. Build in this order, each step playable: logic and tests → `shots` canvas → kit
wiring (daily, challenge, results) → Tandem → juice. If time runs short, cut in this order: aim stream, journeys screen
(keep the counter), creature exits (fade instead), nudge buttons. Never cut: two launchers with pass, the frond
generator, daily and challenge, async Tandem with replay.

| File (`src/features/arcade-bubble-reef/`) | Contents |
|---|---|
| `feature.ts` | manifest: id, title "Bubble Reef", tagline "Two otters, one reef, mind the snails", icon 🫧 |
| `App.tsx` | routes, `useArcadeLaunch`, `LaunchNotice` |
| `logic/geometry.ts` | constants, `valid`, `cx`, `cy`, `quantiseAim`, `aims` |
| `logic/flight.ts` | `fly`, `snapCell`, `tracePath` (the same loop, returning points for guide and animation) |
| `logic/rules.ts` | `startCore`, `cluster`, `floaters`, `resolveShot` (returns next core plus events), `scoreOf`, pack and unpack |
| `logic/deal.ts` | the bag, `dealColour`, `present` |
| `logic/reef.ts` | `ReefSpec`, `makeReef`, `bigDrop`, `JOURNEY` table |
| `logic/bot.ts` | `bestShot`, `parGenerator` |
| `logic/tandem.ts` | `newJourney`, `applyShot`, `nextReef`, `starsFor`, `canShoot` |
| `logic/*.test.ts` | tests below |
| `data/store.ts` | documents, compare-and-set writes, conflict and lost-answer handling, settling |
| `view/ReefCanvas.tsx`, `view/draw.ts`, `view/anim.ts`, `view/creatures.ts` | canvas, input, animation queue |
| `view/Controls.tsx`, `view/StarCard.tsx` | DOM chrome |
| `screens/Lobby.tsx`, `ShotsScreen.tsx`, `TandemScreen.tsx`, `JourneysScreen.tsx` | screens |
| `content.ts`, `e2e.play.mjs`, `README.md` | copy, two-phone scenario, notes |

`fly` and `tracePath` must share one implementation (`tracePath` with a visitor); a second copy will drift.

**Pure-logic units that need tests**

- **Hex neighbours:** even and odd rows, both edges, the missing ninth cell; symmetry (a next to b ⇔ b next to a).
- **Snap choice:** nearest empty neighbour; lower index on a tie; ceiling; the no-candidate fallback. Property: for random
  mid-game reefs and all 61 aims, the landing cell is empty and valid (the prototype held over 146,400 flights).
- **Wall reflection:** pinned flights; mirror symmetry of seat 0 and seat 1 on an empty board.
- **No tunnelling:** `STEP` below a third of `D`; no straight path crosses a closed row.
- **Clusters and floaters:** sizes 2, 3 and 10; a ring; a frond hanging by one bubble; two fronds joined by a bridge.
- **Sink and wash:** 5th and 7th miss; pops leave the meter alone; the single wash; wash that clears; the score formula.
- **Fair deal:** two of each colour per bag; absent colours never appear; independence from seat and pass; pinned string.
- **Generator:** pinned reef; over 200 seeds per spec: full cell count, every colour at least 3 times, everything attached to row 0,
  `bigDrop` met, fewer than 60 attempts.
- **Solvability:** the bot clears 100 `shots` reefs and 20 of each journey reef. A player choosing useless shots still ends
  (assert under 150 shots).
- **Pass rule:** swap, undo of the swap, colours after a pass, disabled when equal.
- **Turn order:** strict alternation, across reefs too; `canShoot` false for the wrong seat, phase or version.
- **Tandem round trip:** resolving `last` on `last.before` equals `core`, for a whole bot-played journey reef.
- **Stars:** boundaries for par 3, 9 and 13.

**Risks**

| Risk | Mitigation |
|---|---|
| Different results on two phones | Integer aims, no trigonometry, one `fly`; the document is always the truth and replay checks itself |
| Generator or bot too slow on old phones | In the prototype (Node, desktop-class CPU) a reef took 0.5–14 ms on average and a full solo bot game about 0.15 s; phones are untested. Hence the yielding generator and the 2.5 s fallback. |
| Reefs too easy for good players | The duel is against each other, not the par. Only change `cells` or `bridges` together with `RULES_VERSION`. |
| Bank shots feel random on small screens | "Aim, then shoot", nudges, and a guide that is always exact |
| Changing any constant in 4.1–4.7 | Changes what a seed means: raise `RULES_VERSION` and re-pin the vectors |

**v1:** `shots` (free, daily, challenge), async Tandem with journey, stars and replay, pass, comfort levels, all of section 9.

**Next:** aim streaming with live pacing; "Reef friends" album, where freed creatures are counted per colour and 18 named
visitors move in (for example "Gerald, a moon snail. Arrived first, left last."); replaying a finished journey
reef for more stars.

**Later:** live versus with small events; special bubbles (a clear one that takes any colour, a heavy one that rolls);
boss reefs; swapping corners between reefs. None of these should leave stubs in v1.

---

## Changes

- The middle comfort level is called **Rolling** (`'rolling'`), as in the kit, not "Standard". "Standard" now only
  means the default reef recipe.
- Section 7: `settled` must gate the calls; keys alone do not stop a repeat on a later day.
- 3.7: there is no `ErrorState` in the UI kit; use `EmptyState` with a retry button.
- The vectors in 4.11 were re-run from the listings here against the repository's `rng`, bag and pack helpers; all match.
