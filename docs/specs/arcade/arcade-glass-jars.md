# Glass Jars (`arcade-glass-jars`)

Kind: feature · Size: M (upper half) · Priority: 2 · Depends on: `arcade-kit`, `arcade-board-kit`
Lives in `src/features/arcade-glass-jars/`, routed at `/f/arcade-glass-jars`.

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (sections 3, 5, 7, 8),
`docs/specs/arcade/arcade-kit.md`, `docs/specs/arcade/arcade-board-kit.md`.

Original design in a public genre (sort puzzle). Our own structure: jars of five, one empty jar and a
two-unit **vial** as the only spare room, glass that arrives **coated in sand**, a stained-glass **Window** the
couple lights from both sides, and puzzles one partner scrambles by pouring backwards.

Vocabulary used below: a **unit** is one piece of sea glass; a **pile** is the contents of one container; a
**container** is a jar (holds 5) or a vial (holds 2); a **line** is an ordered list of pours; **par** is the
length of the line our solver finds, shown to players as **the otters' line**; a **glint** is one of the up to
three marks a solve earns.

---

## 1. Summary and fantasy

A tray of jars holds tumbled sea glass, all mixed up. Pour like onto like until every jar holds one colour, and
each finished jar corks itself with a chime one note higher than the last. There is no clock and undo never runs
out, so it is a puzzle to think about with a cup of tea rather than one to survive.

For two it becomes a quiet conversation. You each light your own half of the same stained-glass Window, one
solved set at a time. You pour alternately on one shared tray with a budget to keep to, reading each other's
intentions from a single move. And you can muddle a tray by hand, tuck a note under the corks and leave it for
the other to put right.

**First thirty seconds.** The first set takes exactly four pours, and three of them cork a jar: chime, chime,
chime, and a pane of the Window lights in your colour next to your partner's dark half.
**After a month.** 144 journey sets that grow from 4 to 10 colours, a Window that only finishes when both
halves are lit, endless Fewest Pours duels, a shared tray that is always mid-solve, and puzzles from the one
person who knows how you think.

---

## 2. Modes and two-player model

| Mode | Id | Model | What it is |
|---|---|---|---|
| **The Window** | `journey` | solo, shared picture | 144 generated sets on 12 shelves. Each solved set lights one pane on my half of a panel; my partner's solves light theirs. |
| **Fewest Pours** | `pours` | solo or async same-seed duel | One seeded 7-colour set, scored by pours (lower is better). The catalog variant: free runs, the Daily Dip, blind and chase challenges. |
| **Joint Budget** | `joint` | async co-op, alternating turns | One shared tray. Partners alternate single pours; solve it within a budget slightly above par. |
| **Scramble One for Jo** | `gift` | async gift | Pour backwards from sorted jars to build a puzzle, dust it with sand, add a note, send it. |

### 2.1 What each partner sees and does

- **The Window.** Each partner plays the same 144 sets in their own time. Both phones draw the same Window:
  the member who joined the Raft first owns the left half of every panel, the other the right half. I see which
  panes my partner has lit, never their pour counts or when they played. When both halves of a panel are full
  its centre medallion lights on both phones and the couple earns a Pearl.
- **Fewest Pours.** Both play the identical set from the shared seed. Everything about sealing, reveal, drift,
  attempts and the pace belongs to `arcade-kit`; this module supplies the level and calls `submitRun`.
- **Joint Budget.** Both phones show the same tray, budget and turn pill. On my turn I make one pour and the
  turn passes. On my partner's turn the jars are locked for me, but I can leave one paw print on a container to
  suggest it. Either of us can undo at any time, and an undo always hands the turn back to whoever made the
  pour that was undone. With both online the other phone animates each pour within about a second.
- **Gifts.** The author builds in private; the partner sees nothing until it is sent. The receiver gets a
  corked parcel, solves it, reads the note and can send one reaction back. The author learns that it was solved
  and in how many pours.

### 2.2 When the partner is away, offline or not here yet

- The Window, free Fewest Pours and any gift already received are fully playable alone and with no network.
- The Daily Dip and challenges are played alone and sealed; the kit reveals them later.
- In Joint Budget I take my one pour, leave a paw print, and go. No clock runs and the tray never expires. The
  waiting state offers "Light a pane while you wait".
- I can build and send gifts at any time. Sending is an offline-safe plain write.
- **Joint Budget offline:** the cached tray is shown but a pour needs the server (compare-and-set). The pour
  tips back and a banner says so. Paw prints still work and send later.
- **Not paired yet:** Window and free Fewest Pours work. Joint Budget and gift cards show the kit's partner
  gate. The Window shows the other half as "waiting for your otter half".

No live mode and no channel traffic in v1; synced documents already make Joint Budget feel live when both are
looking at it.

---

## 3. Screens and flows

| Path | Screen |
|---|---|
| `/` | Lobby. With `?daily=` or `?challenge=` it renders the sealed Fewest Pours run in place (the URL is the state) |
| `/window` | The Window: panels, shelves, set picker |
| `/set/:n` | Play journey set `n` (1 to 144) |
| `/pours` | Free Fewest Pours run |
| `/joint` | Joint Budget |
| `/gifts` | Gifts: waiting for me, sent by me, solved |
| `/gift/new` | Scramble builder (my one draft) |
| `/gift/:id` | Receiver: parcel, solve, note. Author: status |

`useArcadeLaunch('arcade-glass-jars', RULES_VERSION)` is called once in `App.tsx`. `?mode=journey` →
`/window`, `?mode=pours` → `/pours`, `?mode=joint` and `?match=<anything>` → `/joint`, `?mode=gift` → `/gifts`
(all with `replace`). Every non-playable daily or challenge state renders `<LaunchNotice>`, with `onFreeRun`
starting a free run on the given seed or a new one.

### 3.1 Lobby

`<ArcadeLobby gameId="arcade-glass-jars" modes hero extras howTo describeComfort />`.

- **Hero:** the current Window panel (the first one not complete), 160 px tall, on a night-to-day gradient from
  semantic tokens, with both otters on the sill below it.
- **Mode cards, in order:**
  1. *The Window* (`solo`). "144 sets, one window. You light your half." Badge: "Set 17" (my next unsolved set)
     or "All lit".
  2. *Joint Budget* (`async-turns`). "One tray, one pour each. Mind the budget." Badge: "Start one",
     "Your turn", "Jo's turn" or "Solved".
  3. *Fewest Pours* (`async-duel`, `variantId: 'pours'`). "Seven colours. How few can you do it in?" Badge
     "Resume" when a free run is saved.
  4. *Scramble One for Jo* (`async-coop`). "Muddle a tray, leave a note." Badge: "From Jo" when an unsolved gift
     waits for me, else "Draft" when I have one.
- **Extras:** when a gift waits, a row "A tray from Jo, corked and waiting" that opens it.
- **Comfort text** (`describeComfort`):
  - calm: "A second vial to pour into" · "Sandy glass shows its colour" · "Room left is shown on every jar"
  - rolling: "One jar and one vial spare" · "Sand hides the colour until it reaches the top" · "Pours you take
    back don't count"
  - choppy: "Pours you take back still count" · "The otters' line stays hidden until you solve it" · "No word
    from the otters when a tray is wedged"

### 3.2 Play screen (shared by all modes)

Inside `<ArcadeShell gameId context hud paused onPausedChange onQuit howTo settings>`; the same
`<TrayView>` component draws the jars everywhere.

Top to bottom, portrait:

1. **HUD** (`<Hud moves objective>`): pours so far; objective slot "Otters' line 28" (hidden in choppy until
   solved; in Joint Budget it is the budget gauge, 3.5). No timer is ever shown.
2. **Context line** (24 px): "Set 17 · Low Tide", or "From Jo", or nothing. Sealed runs use the kit's banner.
3. **Tray:** containers in two rows, `perRow = ceil(count / 2)`; jars in index order, vials last. All
   containers in a row stand on the same shelf line, so a vial looks short beside the jars. Sizes:
   `slot = floor((W - 24) / perRow)`, `unit = max(24, min(44, slot - 12, floor((H - 72) / 10)))`, jar inner
   height `5 * unit`, vial inner height `2 * unit`. At 360×640 with 13 containers a slot is 48 px and a unit
   36 px. The full slot width and the full jar height are the tap target for vials too.
4. **Action row** (56 px, thumb zone): **Undo** (large, right side; left side when `arcade.leftHanded` is on),
   **Set the jars back**, **Nudge** (journey and gifts only).

Interactions:

- **Select.** Tap a pourable container: it lifts 10 px, its top run gets a bright rim, and containers that can
  accept a pour show a small open-ring marker above the neck (all comfort levels). The marker shows the number
  that will move when it is fewer than the run ("1 of 2").
- **Pour.** Tap a marked container: the pour happens. State changes at once; animation is an overlay.
- **Change of mind.** Tap the selected container again to put it down. Tap an unmarked container: if it can be
  poured from, the selection moves there; otherwise it wobbles and nothing is spent.
- **Corked jars** cannot be selected ("Corked. That one's done.").
- **Empty containers** cannot be selected; tapping one with nothing selected does nothing.
- **Undo** takes back one pour. Holding it repeats every 180 ms after a 400 ms delay. Disabled at the start.
- **Set the jars back** returns to the starting tray (one tap, no dialog; a 4 s toast offers "Put it back how it
  was", which restores the line). In choppy the count keeps every pour already made.
- **Nudge** highlights one source and one target for 1.6 s. Rules in 4.8.
- Input is accepted during animations; a second pour starts its own animation at once.

States:

- **Preparing** (first open of a generated set): jars slide onto the shelf one by one while the solver runs;
  "Rinsing the jars…" appears only if it takes over 600 ms.
- **Wedged** (4.7): a chip above the action row, "No way through from here. Take a few back?" It never blocks.
- **Resumed:** a saved run opens exactly where it was, with no dialog.
- **Update:** a saved run from another `rulesVersion` is dropped with the toast "Fresh jars after an update."
- **Pause sheet rows:** "Always show glass names" (section 9), then the kit's rows.

**Solved, journey and gifts:** the corks land, then a `Sheet` slides up: glints, "Solved in 19. The otters took
17.", the pane or note reveal, and the buttons **Next set** (or **Back to gifts**) and **Pour it again**.
"Next set" is live within 300 ms of the last pour.

**Solved, Fewest Pours:** `<ResultsScreen>` in the same frame, `submitRun` not awaited, `extra` holding the
glints, the otters' line and a row of the seven corked jars. The last cork ends the run: a sealed run cannot be
undone after it, and the how-to says so.

### 3.3 The Window (`/window`)

A `Screen` titled "The Window".

- **Panel carousel** at the top: one large rose-shaped panel (4.9), swipe or arrow buttons between the 12
  shelves, title and count ("Low Tide · you 7 of 12 · Jo 12 of 12").
- **Set grid** below: 12 buttons, 4 per row, at least 64 px. Each shows its number, my glints if solved, and a
  small partner dot (their colour plus their initial) if they have solved it. My next unsolved set has a ring.
- A closed shelf shows its panel dark with "Opens after 8 sets on Paddle Shallows".
- Footer: "You've lit 41 panes. Jo has lit 52."
- When both halves of a panel became complete since I last looked, its medallion lighting plays once on open.

### 3.4 Fewest Pours (`/pours`, daily, challenge)

The play screen with the variant's level. "Dip again" on the results screen starts a new seed within 300 ms: the
next free set is prepared in the background as soon as the current one is on screen. `ChallengeButton` on the
results screen passes the run.

### 3.5 Joint Budget (`/joint`)

- **No tray, or the last one is finished.** The finished tray's summary if there is one ("Solved in 31 of 34.
  Three to spare."), then "Set out a tray" with three size cards: **Small** (5 colours), **Medium** (7),
  **Large** (9). Tapping a card creates it. The person who sets it out pours first.
- **Active.** Header: both avatars with presence dots and a turn pill. The objective slot is a **budget gauge**: a
  vial-shaped bar with "12 of 34". The last pour is marked with a thin arrow between the two containers and
  the pourer's initial.
  - *My turn:* the tray is live. After my pour the jars lock and a line says "Over to Jo."
  - *Partner's turn:* tapping a container places or moves my paw print there; tapping it again removes it. The
    selection and pour markers do not appear.
  - *Undo:* always available to both once there is a pour. The button names whose pour goes back: "Take back
    yours" or "Take back Jo's".
  - **Set the jars back** is in the pause sheet, with a confirm ("Set the whole tray back for both of you?").
  - *Catch-up:* on opening, up to the last 6 pours I have not seen replay at 350 ms each, captioned with who
    poured. That applies only when `line` grew by exactly as much as `moveNo` did since `jointSeen`;
    otherwise (something was undone) only the final position is shown, with "Jo rearranged things."
- **Budget reached, not solved:** "That's the whole budget. Take a few back, or pour on for the view."
  Pouring on is allowed; the tray can still be finished, but not as a win.
- **Solved within budget:** celebration on both phones (each the first time it sees it), glints, reward chips.
- **Solved over budget:** "Sorted, three over. The jars don't mind." and the same summary without the reward.
- **Pause sheet:** "Clear this tray" (either partner, confirm). It deletes the tray; nothing is recorded.
- **Conflict:** the pour tips back, the tray refreshes: "Jo got there first. Have another look."
- **Offline:** "You're offline. The shared tray needs a connection to pass the turn."

### 3.6 Gifts list (`/gifts`)

Sections: "For you" (unsolved, newest first), "On its way" (mine, unsolved, each with **Take back**), "Sorted"
(the last 30 in either direction, with note, pours and reaction). Primary button: "Scramble one for Jo", or
"Finish your tray" when a draft exists. Empty state: "No trays yet. Muddle one up?"

### 3.7 Scramble builder (`/gift/new`)

Three steps in one `Screen` with a small step header. Leaving at any point keeps the draft.

1. **Muddle.** First choose colours (`Stepper`, 4 to 7, default 5) and a start: **Sorted jars** (pour every bit
   yourself) or **Already muddled** (a generated set to rearrange). Then pour backwards:
   - Tap a container to lift 1 unit; tap it again to lift one more of the same colour, up to the run, then
     back to none. The lifted number is shown on the neck.
   - Containers where that backward pour is allowed get the marker. Tap one to pour.
   - Undo as usual. **Muddle for me** makes 5 random allowed backward pours.
   - A live line reads "14 backward pours. Fair and solvable." Changing colours or start with pours made asks
     first.
   - If no backward pour is left: "That's as muddled as these jars get." Undo or go on.
2. **Sand.** Tap a buried unit to coat it, tap again to clean it. Units in a visible top run cannot be coated.
   Counter "3 of 10". Optional.
3. **Send.** Note field (`TextArea`, 0 to 140 characters, "Jo reads this when the last jar corks"), a preview of
   the tray as Jo will see it, the way length and par. **Send to Jo**.

Next is disabled with a reason while par is under 5 ("Give it a few more pours first"). Send is disabled
when 5 unsolved trays of mine are waiting: "Jo's sill is full. Let a few get sorted first."

### 3.8 Gift (`/gift/:id`)

- **Receiver, corked:** the tray under a cloth with a kelp ribbon, "From Jo · 6 colours · a bit sandy", button
  **Unwrap**. No note, and a note's presence is not mentioned.
- **Receiver, solving:** play screen, context line "From Jo", objective "Jo's way 14".
- **Receiver, solved:** solved sheet with the note on a paper slip, "You found a shorter way than Jo's." when it
  applies, and four reactions (💛 😂 😤 🦦), one of which can be sent and changed.
- **Author:** the starting tray, "On its way" with **Take back**, or "Jo sorted it in 12" with note and reaction.
- **Gone:** "Jo took this one back to muddle it further." and a button to `/gifts`.

---

## 4. Rules and mechanics

`RULES_VERSION = 1`. It covers pouring, generation, sand placement, the solver (because par is generated) and
scoring. All of section 4 except 4.9 is pure code with no clock and no `Math.random`.

### 4.1 Trays

- A set with `n` colours has `n + 1` jars (capacity 5) and 1 vial (capacity 2). **Calm adds a second vial**,
  always empty at the start. There are exactly 5 units of each colour. In generated sets jars `0 .. n-1` start
  full, jar `n` and the vial start empty. Free space is always 7 units (9 in calm).
- Container index: jars `0 .. n`, then vials. Colour value `v` is `1 .. n` and draws as `tokenSet(n)[v - 1]`.
- In memory a pile is one integer in base 16: the **lowest** nibble is the top unit, `0` is empty. Bottom to top
  `5 5 1 4 7` is `0x55147`.

### 4.2 Pouring

`pourCount(piles, caps, a, b)` is the number of units that move from `a` to `b`; `0` means not allowed:

1. `a !== b`, `a` is not empty, and `a` is not **corked** (a jar with 5 units of one colour).
2. `b` is empty or its top colour equals the top colour of `a`.
3. The count is `min(top run of a, free space in b)`. A partial pour is allowed and is one pour.

Sand never affects legality or the count (4.3). Every allowed pour costs 1, however many units move.

Worked example, piles bottom to top, colours as digits:

| Container | Jar 0 | Jar 1 | Jar 2 | Jar 3 | Vial |
|---|---|---|---|---|---|
| Pile | 1 2 2 3 3 | 3 1 1 3 3 | 2 2 2 | 1 | 3 |

(A test position, not a dealt set.) 0 → 1 is `0` (full). 0 → vial is `1` (run of 2, room for 1). 2 → 0 is `0`
(2 on 3). 3 → 2 is `0`. 0 → 3 is `0`.

**Solved** means every container is empty or corked: each colour's five units are together in one jar and every
vial is empty. (A colour split between a jar and a vial still needs its last pour.)

### 4.3 Sand

- Sand coats chosen units of the starting tray, never one in a visible top run. A coated unit shows only a
  sandy pebble.
- When a coated unit becomes the top of its container, the sand washes off it **and off every matching unit
  directly beneath it, as far as the match runs**. So the visible run is always the true run, and sand is
  purely information: it changes what you know, never what a pour does. This is why one seed has one par at
  every comfort level.
- Washed is washed. Undo and "Set the jars back" do not re-coat (you have seen it).
- A coated unit has never been on top, so it has never moved: it is always at its starting place. State is
  therefore one bit per starting cell, `seen`. After every change of position, for each container, mark as seen
  each sandy cell inside the current top run. Hidden = `sand[i] && !seen[i]`.
- **Calm** shows the colour and glyph through a light dusting; `seen` is ignored for display.

### 4.4 Solver and par

A breadth-limited search. Both phones must get the same answer, so it counts expansions, never milliseconds, and
uses only integers and a **stable** sort. Reference implementation (binding for order and tie-breaks):

```ts
// size(p): number of units; topRun(p): matching units from the top; bands(p): colour bands in the pile
function keyOf(s, jars) {                            // order of like containers does not matter
  return sortedNumeric(s.slice(0, jars)).join() + '/' + sortedNumeric(s.slice(jars)).join();
}
export function findLine(start, caps, width, maxExp = Infinity) {
  if (isSolved(start)) return { line: [], exhausted: false };
  const jars = caps.filter((c) => c === 5).length;
  const seen = new Set([keyOf(start, jars)]);
  let layer = [{ s: start, from: null, m: null, rank: 0 }], exp = 0, trimmed = false;
  while (layer.length) {
    const next = [];
    for (const node of layer) {
      if (++exp > maxExp) return { line: null, exhausted: false };
      for (let a = 0; a < caps.length; a++) {
        let emptyJar = false, emptyVial = false;
        for (let b = 0; b < caps.length; b++) {
          const k = pourCount(node.s, caps, a, b);
          if (k === 0) continue;
          if (node.s[b] === 0) {                     // like empties are interchangeable: try the first only
            const vial = b >= jars;
            if (vial ? emptyVial : emptyJar) continue;
            if (vial) emptyVial = true; else emptyJar = true;
            if (bands(node.s[a]) === 1 && caps[a] === caps[b]) continue;      // pointless swap
          }
          const s = move(node.s, a, b, k), key = keyOf(s, jars);
          if (seen.has(key)) continue;
          seen.add(key);
          const child = { s, from: node, m: [a, b], rank: 0 };
          if (isSolved(s)) return { line: pathTo(child), exhausted: false };
          // rank: 4 per colour band, minus 2 per empty jar, minus 1 per empty vial; lower is better
          child.rank = sum(s, (p, i) => (p ? 4 * bands(p) : i < jars ? -2 : -1));
          next.push(child);
        }
      }
    }
    next.sort((x, y) => x.rank - y.rank);            // stable; ties keep generation order
    if (next.length > width) trimmed = true;
    layer = next.slice(0, width);
  }
  return { line: null, exhausted: !trimmed };        // exhausted: proven that no line exists
}
```

`par = findLine(start, capsFor(n, 1), PAR_WIDTH).line.length` with `PAR_WIDTH = 60`. Par always uses **one**
vial, whatever the player's comfort. It is a very good line, not a proven minimum: against an exact search it
averaged 0.35 pours over the minimum on 7-colour sets (3 at worst in 80 sets, one of which it could not solve
and generation would simply re-deal), so a sharp player can sometimes beat it. That is intended.

### 4.5 Generating a set

```
makeLevel(seed, { colours: n, sand, parMin, parMax }):
  for attempt = 0 .. 23:
    units = [1,1,1,1,1, 2,2,2,2,2, … n]
    d     = rng(seed).fork('deal').fork(attempt).shuffle(units)
    jar j (0 .. n-1) takes d[5j .. 5j+4], bottom to top; jar n and the vial are empty
    reject if any jar is already corked
    line  = findLine(start, caps with 1 vial, 60).line; reject if null
    reject if line.length is outside parMin .. parMax
    cand  = cells below the top run of jars 0 .. n-1, as cell indices 5j + depth (depth 0 = bottom), ascending
    sandCells = rng(seed).fork('sand').fork(attempt).sample(cand, min(cand.length, round(sand * 4 * n)))
    return { start, par: line.length, sandCells sorted ascending }
  return FALLBACK[n]       // one frozen, verified set per colour count
```

Every returned set carries a found solution, so it is always solvable. The extra calm vial can only help.
`rng` is the platform game kit's.

**Why deal-and-verify and not a backward scramble.** The architect's brief suggested scrambling backward from a
solved tray. A prototype showed that with only seven units of spare room a random backward walk jams after about
16 pours at 7 colours (par about 16, spares left part-filled), while random deals are far better mixed (typical
par 28) and nearly always solvable: 200 of 200 deals at 4 to 7 colours, 199 of 200 at 8, about 55 of 60 at 10.
Backward pouring is kept where it shines, in the gift builder (4.11).

**Parameters**

| Use | Colours | Sand | Par range |
|---|---|---|---|
| `pours` (free, daily, challenge) | 7 | 0.25 (7 units) | 25 to 31 |
| Joint Small / Medium / Large | 5 / 7 / 9 | 0.15 / 0.25 / 0.25 | 17–21 / 25–31 / 35–40 |
| Gift start "Already muddled" | 4 to 7 | 0 | any |
| Journey | table in 6.1 | table in 6.1 | table in 6.1 |

On 200 seeds the `pours` parameters accepted attempt 0 on 181, attempt 1 on 16 and attempt 2 on 3.

**Vectors** (computed with the platform `rng.ts` as committed; tests must reproduce them). `pours` parameters:

| Seed | Attempt | Par | Jars 0 to 6 (hex piles) | Sand cells |
|---|---|---|---|---|
| 1 | 0 | 29 | `55147 31723 76153 21544 27316 62564 67423` | 3, 6, 8, 11, 12, 16, 33 |
| 42 | 0 | 30 | `65633 75731 64571 32375 61424 12241 47526` | 11, 13, 16, 23, 25, 30, 32 |
| 20261225 | 0 | 26 | `44136 36767 12563 11725 77446 31223 52554` | 1, 2, 13, 16, 23, 25, 27 |

Line for seed 20261225 (encoding in 5.2):
`0747506436351317131701212728520540345315212362612686`.
Packed: start `RBNjZ2cSVjEXJXdEYxIjUlVAAAAA`, sand `YASBUAAA`.

**Speed.** About 45 ms per attempt on a desktop. On the phone run the search in slices of at most 6 ms per frame
(write `findLine` as a resumable stepper with a synchronous wrapper for tests). Journey sets ship with their par,
so they need no search at all.

### 4.6 Score, glints and comfort levels

- **Score** (lower is better): calm and rolling count the pours in the current line, so undone pours are free
  and "Set the jars back" returns to 0. Choppy counts **every pour made since the run began**, including undone
  ones and those before a reset. `spent` is that running total; it is stored for everyone and used only by choppy.
- **Glints:** solved = 1. `score <= par + max(6, ceil(0.3 * par))` = 2. `score <= par + 2` = 3. Example, par 28:
  three up to 30, two up to 37. A run that used a Nudge earns at most 2.
- **Below par** adds the line "You out-poured the otters." and a gull feather beside the glints. It is praise
  only; no extra reward.
- Comfort is fixed when a run starts; a change applies to the next run. It never changes the starting tray.

| Lever | calm | rolling | choppy |
|---|---|---|---|
| Vials | 2 | 1 | 1 |
| Sandy colours | visible | hidden | hidden |
| Undone pours | free | free | counted |
| Otters' line | shown | shown | after solving |
| Free-room pips on every container | yes | no | no |
| Wedged chip | yes | yes | only when no pour is legal |

### 4.7 Wedged trays

Trays can become unsolvable while pours remain. After each change of position in calm and rolling, run
`findLine(piles, caps, Infinity, 150)`. If it returns `exhausted: true`, show the chip. If it hits the cap,
say nothing. In simulated careless play a lost tray has so few positions left that this catches nearly all of
them at once. Choppy shows the chip only when no container can pour anywhere, worded "Nothing pours from here."

### 4.8 Nudge (journey and gifts only)

`findLine(piles, my caps, 60)`; if that is null, width 400. Highlight the first pour. If both are null: "Nothing
clever from here. Take a few back." Marks the run `nudged`. Never offered in Fewest Pours or Joint Budget.

### 4.9 The Window

- 12 shelves of 12 sets. Set `n` is on shelf `ceil(n / 12)`. Shelf 1 is open; shelf `k + 1` opens for a member
  when **they** have solved 8 of the 12 sets on shelf `k`. All sets on an open shelf are playable in any order.
- **Panel geometry:** a rose of 3 rings by 8 sectors, 24 panes in a 200 × 200 box, centre (100, 100). Ring
  radii 22–46, 48–70, 72–94. Sector `i` spans 45° starting at the top. The four sectors left of the vertical axis
  belong to seat 0 (`useSpace().members` sorted by `joinedAt`, then `id`), the four on the right to seat 1.
  Set `s` on its shelf (0 to 11) lights ring `floor(s / 4)`, sector `s mod 4` counted from the top of that half.
- Panel `k` (0-based) uses three token colours `tokenSet(10)[(k + ring * 3) mod 10]`, twists ring `r` by
  `r * (k mod 4) * 5` degrees (the vertical axis twists with the ring), and shows glyph
  `SEA_TOKENS[tokenSet(10)[k mod 10]].glyphPath` in the medallion (radius 18).
- Unlit panes are `surface-2` with a `line` outline. Lit panes use the token fill at 85% with a pale streak.
- A panel is **complete** when both members have all 12 of its sets.

### 4.10 Joint Budget

- One tray at a time, document `joint/current`. Creation draws `seed = newSeed()`, runs `makeLevel` with the
  size's parameters, and stores the start, sand, par and budget. Later generator changes cannot affect it.
- **Budget** `= par + ceil(par / 5)`. Par 19 → 23, par 28 → 34, par 38 → 46.
- **Comfort** is one level for the tray, fixed at creation: calm if either partner is on calm, choppy only if
  both are, otherwise rolling. The header states it.
- **Whose turn** is derived, never stored: `seat = (first + pours in the line) mod 2`, where `first` is the
  seat that set the tray out. Undoing a pour therefore hands the turn back to the person who made it.
- **Pour:** only the seat whose turn it is, one legal pour, `line` grows by one and `spent` by one.
- **Undo:** either partner, any time after the first pour and before the tray is solved. Removes the last pour.
  `spent` does not shrink.
- **Used** `=` pours in the line (calm, rolling) or `spent` (choppy).
- **Set back** (either, confirmed): the line becomes empty, `first` keeps its value.
- **Finish:** the pour that solves the tray writes `status: 'solved'` in the same write. It is a win when
  `used <= budget` including that pour. Glints use 4.6 with `score = used`.
- Wedged chip: as 4.7 with the tray's comfort, shown on both phones.
- **Paw prints:** one per partner, on one container. My paw disappears when a pour goes into or out of that
  container, on "set back" and with a new tray. It never notifies.
- Both phones writing at once: compare-and-set lets one through; the other re-reads (3.5).

### 4.11 Scrambled gifts

- **Backward pour** `(a, b, k)`: move `k` top units of one colour from `a` to `b`, with `1 <= k <= topRun(a)`,
  room in `b`, and the single condition that makes it fair: **in the resulting tray, `pourCount(after, b, a)`
  equals `k`**. The forward pour then undoes it exactly. Corked jars may be poured *from* here.
- So the reversed list of backward pours is a solution: every gift is solvable by construction. Its length,
  plus the line length of the generated start if one was used, is **Jo's way** (`way`).
- `par = min(way, findLine(start, 1 vial, 60).line?.length ?? way)`.
- A gift may start with glass in the spare jar and the vial; nothing is normalised.
- **Verified example**, 4 colours, from sorted jars, as `a → b × k`:
  `0→4×2, 1→0×2, 2→1×1, 3→5×2, 0→3×1, 2→0×1, 4→2×1` gives jars `11123 2223 3331 4442 1` and vial `44`; way 7,
  par 7. Pouring jar 1's top 3 onto jar 3 next would be refused: the forward pour could not return it to a 2.
- "Muddle for me" uses `rng(newSeed())`: five times, list all backward pours in order of `(a, k, b)` ascending,
  drop the direct reverse of the previous one, keep only those that increase the total number of bands if any
  do, and `pick` one. Stops early if none is left.
- Limits: 60 backward pours, `2 * n` sandy units, par at least 5, note 140 characters after trimming, 5 unsolved
  gifts per author.
- Glints as in 4.6. `score < way` shows the "shorter way" line.
- Solving a gift again afterwards is allowed and changes nothing stored.

### 4.12 Ending and edge cases

- A line holds at most 500 pours; the next is refused with "Five hundred pours! Set the jars back for a fresh
  look?"
- On load a stored line is replayed; if a pour is illegal, the line is cut before it.
- Backgrounding pauses; only active time counts in `durationMs` (each gap between inputs counts at most 60 s).
- A sealed run left unfinished is not an attempt and stays resumable until the challenge or day closes. If it
  closes first, the run may still be finished; the kit counts it as free.

---

## 5. Data model

### 5.1 Collections

| Collection | Doc id | Visible to | Written by | Write style |
|---|---|---|---|---|
| `arcade-glass-jars.journey` | `<memberId>.s<01..12>` | both | that member | plain `merge` |
| `arcade-glass-jars.runs` | `<memberId>.<slot>` | author only (`private: true`) | that member | plain `set`, `del` when finished |
| `arcade-glass-jars.joint` | `current` | both | both | **compare-and-set, always** |
| `arcade-glass-jars.paws` | `<memberId>` | both | that member | plain `set` |
| `arcade-glass-jars.gifts` | `newId()` | both | author creates; receiver solves | create plain `set`; solve `db.update`; reaction plain `merge`; take back `del` with `ifRev` |
| `arcade-glass-jars.drafts` | `<memberId>` | author only (`private: true`) | that member | plain `set`, `del` on send |

`slot`: `journey`, `pours`, `daily`, `c-<challengeId>` or `g-<giftId>`. A saved run is resumed only if it belongs to
what was opened: a `daily` run whose `context.raftDay` is not the launched day, or a `journey` run for another set,
is replaced by a fresh one. No sealed documents (the kit owns those)
and no channel traffic. Presence is read with `usePresence()` only.

### 5.2 Shapes

```ts
/** Starting tray, always one vial. cells = 5 * (colours + 1) + 2, container by container, bottom to top. */
interface TrayStart {
  colours: number;                 // 4..10 (3 only in journey set 1)
  start: string;                   // packCells(values 0..colours, 4)
  sand: string;                    // packCells(0 | 1, 1), same cell order
  par: number;
}
/** A line: two characters per pour, source then target container index in base 36. '0747' = 0→7, 4→7. */
type Line = string;

interface JourneyDoc {             // one shelf of one member
  done: Record<string, { p: number; g: 1 | 2 | 3; at: number }>;   // key '1'..'144': fewest pours, best glints
}

interface RunDoc {
  v: 1; rulesVersion: number; runId: string;            // newId(), passed to submitRun
  mode: 'journey' | 'pours' | 'gift';
  context: RunContext;                                  // from arcade-kit; { kind: 'free' } unless sealed
  set?: number;                                         // journey
  seed?: number;                                        // pours
  tray: TrayStart;
  comfort: ComfortLevel;
  line: Line; spent: number;
  seen: string;                                         // packCells(0 | 1, 1)
  nudged?: true;
  activeMs: number;
}

interface JointDoc {
  v: 1; rulesVersion: number;
  id: string;                                           // newId(), the key for once-only effects
  size: 's' | 'm' | 'l';
  tray: TrayStart; comfort: ComfortLevel; budget: number;
  seats: [MemberId, MemberId]; first: 0 | 1;
  line: Line; spent: number; seen: string;
  moveNo: number;                                       // +1 on every pour, undo and set-back
  last: null | { kind: 'pour' | 'undo' | 'reset'; by: MemberId };
  status: 'active' | 'solved';
  used?: number; within?: boolean;                      // written with status 'solved'
}

interface PawDoc { jointId: string; at: number | null; moveNo: number }   // container; void if a later pour touched it

interface GiftDoc {
  v: 1; rulesVersion: number;
  from: MemberId; to: MemberId;
  tray: TrayStart; way: number;
  note: string;                                         // honour system: the receiver's UI hides it until solved
  status: 'sent' | 'solved';
  pours?: number; glints?: 1 | 2 | 3; reaction?: '💛' | '😂' | '😤' | '🦦';
}

interface DraftDoc {
  v: 1; rulesVersion: number; step: 1 | 2 | 3;
  colours: number; baseSeed: number | null;             // null = sorted jars
  back: string;                                         // three characters per backward pour: a, b, k
  sand: number[]; note: string;
}
```

Current piles are never stored: they are `replay(tray, line)`. Every document is under 2 KB.

A paw is drawn only if `jointId` matches and no pour since its `moveNo` touched the container. As an undo can
make that ambiguous, the author's phone clears its own paw whenever it sees a touching pour, and the viewer
hides a paw whose container is part of the latest pour.

### 5.3 Writes

- **Solo:** after every pour, undo or reset, `db.set(runs, id, run, { private: true })`, debounced to 400 ms and
  flushed on pause. On solve: write the result, then delete the run.
- **Journey solve:** `db.merge(journey, id, { done: { [n]: best } })`, where `best` keeps the lower `p` and the
  higher `g` separately, and the first `at`.
- **Joint create:** `db.set(joint, 'current', doc, { ifRev: 0 })`, or `ifRev: <rev>` over a solved tray. If both
  tap at once the second phone gets `ConflictError` and simply shows the first tray.
- **Joint pour, undo, reset:** compute with the pure rules, then `db.set(…, { ifRev: doc.rev })`. Input is
  locked while the write is in flight. No blind retry on `ConflictError`.
- **Joint clear:** `db.del(…, { ifRev: doc.rev })`.
- **Gift solve:** `db.update` with a function that never returns `undefined`, because that **deletes** the document:

  ```ts
  await db.update<GiftDoc>(GIFTS, id, (cur) => {
    if (!cur) throw new GiftGone();                       // taken back meanwhile: aborts, writes nothing
    return cur.status === 'sent' ? { ...cur, status: 'solved', pours, glints } : cur;   // first solve counts
  });
  ```

  On `GiftGone` keep the note on screen, delete the run document and skip the reward, feed post, stat and notice.
  Offline the note still opens at once; the update is retried on lobby mount and when `useConnection().online`
  rises, from the kept run document.
- A phone writes a joint tray only if `doc.rulesVersion === RULES_VERSION`. Newer: "Jo's app is newer. Refresh to
  keep pouring." Older: "This tray was set out before an update." with **Clear this tray**.

Settings through `useMySetting`: `arcade-glass-jars.names` (`false`), `arcade-glass-jars.jointSeen`
(`{ id, moveNo, solved }`), `arcade-glass-jars.panelsSeen` (number of complete panels already celebrated).

---

## 6. Content needed

### 6.1 The Window's 144 sets (`content/journey.ts`)

Per shelf `{ name, colours, sand, sets: [seed, par][] }`. Runtime rebuilds a set with
`dealBoard(seed, colours, 0)` and the sand rule with attempt 0; seeds are chosen so attempt 0 qualifies.

| Shelf | Name | Colours | Sand | Par range |
|---|---|---|---|---|
| 1 | First Light | 4 | 0 | 10–15 (set 1 is authored) |
| 2 | Paddle Shallows | 5 | 0.15 | 16–20 |
| 3 | Sandy Toes | 5 | 0.30 | 18–23 |
| 4 | Kelp Curtain | 6 | 0 | 20–24 |
| 5 | Low Tide | 6 | 0.25 | 22–26 |
| 6 | Otter's Elbow | 7 | 0 | 25–29 |
| 7 | Cloudy Water | 7 | 0.25 | 26–31 |
| 8 | The Long Counter | 8 | 0 | 30–34 |
| 9 | Storm Glass | 8 | 0.35 | 31–36 |
| 10 | Night Shift | 9 | 0.15 | 34–39 |
| 11 | Deep Rinse | 9 | 0.35 | 36–41 |
| 12 | Full Spectrum | 10 | 0.25 | 40–46 |

**Set 1 is authored** with 3 colours: jars `11112 22223 33331`, one empty jar, one vial; no sand; par 4 (line
vial ← jar 0, jar 0 ← jar 2, jar 2 ← jar 1, jar 1 ← vial). Three corks in four pours.

**Choosing seeds.** A dev-only script in the module folder (`tools/build-journey.ts`, run once, output committed)
takes 200 candidate seeds per shelf. For each it computes par and `ease`: the share of 40 careless-bot runs
(random allowed pours, weight 10 for a full pour onto a match, 2 for a partial one or a full one into an empty
container, 1 otherwise, at most 150 pours, no undo) that solve it. Difficulty `= par + 10 * (1 - ease)`. Take
12 at even quantiles of difficulty, in ascending order. Each shelf thus opens easier than the last one closed.
For orientation, careless-bot solve rates in the prototype fell from 77% at 4 colours to 48, 23, 7 and 2% at
5, 6, 7 and 8; a second vial raised them to 99, 96, 78, 64 and 35%.

A test replays the solver over all 144 sets: attempt 0 qualifies and the stored par matches.

### 6.2 Fallback sets

`FALLBACK`: one `TrayStart` per colour count from 4 to 10, produced by the same script. Expected never to be
used.

### 6.3 Copy (`content/copy.ts`, about 60 strings)

Warm, short, lightly witty. Never "lose", "fail", "game over", "streak", "lives" or "waiting for you".
Three to five variants where marked (*), picked with a cosmetic rng.

| Where | Examples |
|---|---|
| Solved, 3 glints* | "Clear as a rock pool." · "Not a drop out of place." |
| Solved, 2 glints* | "Sorted, and nicely too." · "The otters nod approvingly." |
| Solved, 1 glint* | "Sorted! The scenic route counts." · "Every jar corked. That's the job." |
| Below par | "You out-poured the otters. They're checking their notes." |
| Wedged | "No way through from here. Take a few back?" |
| Pane lit | "One more pane for the Window." |
| Panel complete | "Both halves lit. Look at that." |
| Joint, over to partner | "Over to Jo." |
| Joint, win | "Sorted with three to spare. Good hands, both of you." |
| Joint, over budget | "Sorted, three over. The jars don't mind." |
| Gift, shorter way | "You found a shorter way than Jo's." |

**Note prompts** in the builder (20 needed; tapping one fills the field): "Bet you started with the teal." ·
"Open this one with a snack." · "I made this on the bus, thinking of you." · "The vial is a trap. You're
welcome." · "When you've sorted this, come and find me."

**How-to steps** (6, final text):

1. "Tap a jar, then tap where it should pour. Glass only lands on its own colour, or in an empty jar."
2. "The little vial holds two. It's most of the room you've got, so spend it wisely."
3. "Sandy glass washes clean when it reaches the top."
4. "Five of a kind and the jar corks itself. Cork every colour to finish."
5. "Take back as much as you like. In Fewest Pours, the last cork is final."
6. "Scramble One: pour backwards to muddle a tray. Anything you can do backwards, your partner can undo."

---

## 7. Rewards, notifications, activity-feed moments, stats

Through `arcade-kit` where it has the call. "Each phone" means both partners' phones call it on first seeing the
event; the kit's keys make it count once per person.

| Moment | Call |
|---|---|
| Fewest Pours finished | `submitRun({ variantId: 'pours', score, seed, runId, detail: { colours: 7, par, glints }, … })`; the kit does bests, daily, challenge, rewards, feed |
| Journey set, gift or a joint pour (first of my day) | `rewardMoment('run.first-of-day', { gameId })` |
| Panel complete (both halves) | each phone: `rewardMoment('coop.milestone', { gameId, key: 'panel-<k>', big: <all 12 complete> })` |
| Joint tray solved within budget | each phone: `rewardMoment('coop.win', { gameId, key: jointId })`; `recordOutcome({ gameId, kind: 'coop', key: 'arcade-glass-jars:joint:' + jointId })`; `submitCoopRecord(gameId, 'joint-spare-<size>', budget - used, 'higher')` |
| Gift solved | receiver after the solve is stored, author on first seeing it: `rewardMoment('gift.solved', { gameId, key: giftId })` |

Replaying a journey set or a gift pays nothing beyond first-of-day. Glints never pay. `useBonuses()` in
`App.tsx` checks panels, solved joint trays and solved gifts on mount and on change, so a missed effect is caught
the next time either phone opens the game.

**Notifications** (`feature: 'arcade-glass-jars'`; keys are per recipient, prefix `arcade-glass-jars:`):

| Event | To | Kind | Title / body | Key | Cleared |
|---|---|---|---|---|---|
| Turn passes by a pour | partner | `turn` | "Your pour on the shared tray" / "Mara corked the teal. 14 of 34." | `joint:<recipientId>` | when they pour, or the turn leaves them |
| My undo hands them the turn | partner | `turn` | "Your pour again" / "Mara tipped one back for another look." | same | same |
| Tray solved | partner | `info` | "The shared tray is sorted" / "31 of 34 pours. Come and see." | `joint-done:<jointId>` | when they open it |
| Gift sent | receiver | `gift` | "Mara muddled a tray for you" / "6 colours, a bit sandy." | `gift:<id>` | unwrapped or taken back |
| Gift solved | author | `info` | "Jo sorted your tray" / "12 pours. There's a shorter way, it turns out." or "12 pours." | `gift-solved:<id>` | opened |
| Panel completed by my solve | partner | `info` | "Low Tide is fully lit" / "Your half and Mara's, all 24 panes." | `panel:<k>` | opened |

No notification for undoing one's own pour (the partner's turn item is cleared instead), for paw prints, for a
new tray that the setter has not poured on yet, or as a reminder. The note is never mentioned in a notification.

**Activity feed** (`activity.post`, all `together: true`):

- Panel: "lit the last pane of Low Tide with Jo", key `arcade-glass-jars:panel:<k>`, link `/window`.
- Joint win: "sorted a shared tray with Jo, three pours to spare", key `arcade-glass-jars:joint:<day>`
  (at most one a day), link `/joint`.
- Gift solved, posted by the solver: "sorted a tray Mara muddled by hand", key `arcade-glass-jars:gift:<id>`.

**Stats:** `stats.record(gameId, { result: 'done', vs: 'solo', mode: 'journey' })` for a set solved for the
first time; `{ result: 'done', vs: 'partner', mode: 'joint', key: jointId }` on each phone;
`{ result: 'done', vs: 'partner', mode: 'gift', key: giftId }` for the solver. `submitRun` records `pours`.

---

## 8. Juice and delight

- **Pour** (260 ms, plus 30 ms per unit after the first): the jar lifts, slides toward the target and tilts up
  to 55°; units arc across one after another and land with a small squash; the jar settles back. Each landing
  unit clinks: `sfx.tone` at `520 + 40 * landing height` Hz, 60 ms, quiet, plus one `haptics.light()`.
- **Cork** (320 ms): a cork drops, the jar gives one bounce, light sweeps up the glass, the five pieces glow.
  `playChainPop(corks already in place)`, so a tray plays a rising scale as it is finished. `haptics.medium()`.
- **Sand washing off** (240 ms): grains slide down the glass and fade, the colour blooms.
  `sfx.play('slide', { volume: 0.4 })`.
- **Solved:** the jars ring in a left-to-right wave, then a band of their colours sweeps across the shelf.
  Three glints: `celebrate('stars')`. Otherwise `sfx.play('success')`.
- **Pane lighting:** the pane fills from its edge like poured glass (500 ms). Panel complete: light travels round
  the rose once, the medallion glyph glows, coloured light falls on both otters. `celebrate('pearls')` when a
  Pearl was granted.
- **Undo** is the pour in reverse at double speed; a corked jar reopens with a soft `sfx.play('pop')`.
- **Otters:** the HUD otter calls `cheer()` on each cork and never `ouch()`. On the lobby sill the otters hold up
  a jar in the colour each last corked. In Joint Budget the partner's otter sleeps against the jars when it is
  their turn and they are offline. Tapping a corked jar makes the HUD otter tap its nose.
- **Gift unwrap:** the ribbon unties, the cloth slides off (600 ms). The note rises out of the last corked jar
  as a rolled paper slip and unfolds.
- **Calm effects or reduced motion:** no tilt, arc, bounce or sweeps; units cross-fade to their new places in
  120 ms; panes fade in. Sounds stay.

---

## 9. Accessibility and settings

- **No timers, no precision, no dragging.** Everything is a tap on a target at least 44 px wide.
- **Colour is never alone.** Every unit is a `SeaTokenIcon` with its glyph at every size (24 px minimum). With
  "Always show glass names" on, the selected container's top glass is named in text above the action row.
- **Real buttons.** Each container is a `<button>` with a live label, bottom of the pile last: "Jar 3. Top: 2
  teal wave, then amber drop, then 2 under sand. Room for none." and "Vial, empty, room for 2." Coated units are
  read as "under sand" unless comfort is calm. With a selection, targets add "pour 2 here".
- **Announcements** (`aria-live="polite"`): "Poured 2 teal wave into jar 5." "Jar 5 corked. 3 of 7." "Took back
  one pour." Focus stays on the last tapped container; Escape cancels a selection.
- **Panes** carry text: each set button reads "Set 17, solved with 2 glints. Jo has solved it."
- **The budget gauge** always shows numbers. The turn pill uses words and avatar, not colour.
- Every sound has a visible twin; haptics carry no information.
- 200% text: the tray keeps its size, the context line wraps to two lines, sheets scroll.
- **Settings:** "Always show glass names" (synced per member); comfort level, calm effects, sound, haptics and
  left-handed layout come from the kit and platform.

---

## 10. Acceptance checklist

1. Pouring follows 4.2 exactly: the worked example passes; partial pours into a vial move only what fits; a
   corked jar cannot be poured from; each pour costs one whatever it moves.
2. Set 1 can be solved in four pours, corks three jars, and lights one pane in my half of First Light.
3. `makeLevel` reproduces the three vectors in 4.5 (tray, sand cells, par), and the listed line solves seed
   20261225 in 26 pours.
4. All 144 journey sets rebuild from their seeds, are solvable and match their stored par.
5. A sandy unit is hidden until it reaches the top, washes together with matching glass directly beneath it, and
   stays washed after undo and after "Set the jars back". In calm its colour is visible from the start.
6. Undo is available back to the first pour. In rolling an undone pour lowers the count; in choppy the count never
   goes down, not even after "Set the jars back".
7. Calm shows a second vial; the starting glass and par are the same as in rolling for the same seed.
8. Choppy shows no otters' line until the set is solved.
9. A tray with no solution left shows the wedged chip in calm and rolling; a solvable tray never does.
10. Closing the app mid-set and reopening restores tray, line, count, washed sand and comfort in every mode.
11. `?daily=` and `?challenge=` start the right seed, submit with the right context, and the last cork ends the
    run. "Dip again" gives a new playable set within 300 ms.
12. **Two phones, Window.** A solves a set: within two seconds B's Window shows that pane lit in A's half, with
    no pour count. When both have solved all 12 sets of a shelf, both phones light the medallion, exactly one
    Pearl is granted and one feed line is posted.
13. **Two phones, Joint Budget.** A sets out a Small tray and pours once. B sees the pour, "Your turn", "1 of N"
    and one inbox item. A's jars are locked; A leaves a paw print and B sees it with A's initial. B pours; the
    turn returns to A and B's inbox item is gone.
14. **Two phones, undo.** After B's pour, A taps "Take back B's": both trays go back one pour, it is B's turn
    again, and B has a "Your pour again" item. If both phones write at once, one succeeds and the other refreshes
    with no corrupted tray.
15. Finishing within budget pays the co-op win once per person, adds one to the together meter and offers a new
    tray. Finishing over budget records no win and uses kind copy.
16. **Two phones, gift.** A muddles 5 colours from sorted jars, coats two units, writes a note and sends. B sees a
    corked parcel with no hint of a note, unwraps, solves and reads it. A gets "Jo sorted your tray" with the
    pour count, and B's reaction appears on A's phone. Solving the same gift again leaves the document as it was,
    and a gift taken back while B was solving it does not come back.
17. The builder refuses every backward pour that the forward pour would not exactly undo. Property test: 500
    random backward scrambles are all solved by their reversed line.
18. Offline: the Window, free Fewest Pours and a received gift are fully playable and sync later; a joint pour is
    refused kindly and the glass returns.
19. Unpaired: the Window and Fewest Pours work; Joint Budget and gifts show the partner gate.
20. At 360×640, a 10-colour calm tray (13 containers) fits without scrolling, with slots at least 44 px wide. Both
    themes look right and there are no console errors. `check.mjs` and `play.mjs` pass for the module.

---

## 11. Build notes

**Size.** About 1,450 lines without tests and data.

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest: "Glass Jars", "Sort the sea glass, light the window", 🫙, shelf `puzzle`, models `coop`, `versus`, `async-turns`, minutes `[1, 6]`, soloPlay `full`, offlineSolo | 20 |
| `App.tsx` | routes, launch handling, `useBonuses` | 90 |
| `logic/pour.ts` | piles, `pourCount`, `move`, `replay`, corked, solved, line codec, sand and `seen` | 120 |
| `logic/solver.ts` | `findLine` (stepper and sync wrapper), wedge check, nudge | 110 |
| `logic/level.ts` | `dealBoard`, `sandFor`, `makeLevel`, parameters, pack and unpack of `TrayStart` | 90 |
| `logic/run.ts` | run reducer: pour, undo, reset, score, glints | 80 |
| `logic/joint.ts` | create, turn, pour, undo, reset, budget, comfort merge | 80 |
| `logic/scramble.ts` | backward pours, way, par, "Muddle for me", sand limits | 80 |
| `logic/window.ts` | shelves, unlocking, pane mapping, panel completion | 50 |
| `data/store.ts` | hooks and writes of section 5 | 140 |
| `view/TrayView.tsx`, `view/Container.tsx`, `view/pourAnim.ts` | the tray | 260 |
| `view/RosePanel.tsx`, `view/SolvedSheet.tsx` | Window art, solved sheet | 120 |
| `screens/*.tsx` | Lobby, Window, Play, Joint, Gifts, GiftNew, Gift | 400 |
| `content/*.ts`, `tools/build-journey.ts` | shelves and seeds, copy, build script | — |
| `e2e.play.mjs`, `README.md` | | — |

**Rendering:** DOM, not canvas. At most 59 cells, real buttons, `SeaTokenIcon` for glass (it scales and is
labelled). Animate with transforms only, on overlay copies, so state and animation never disagree.

**Unit tests:** pour legality (all rows of 4.2, vial, partial, corked, self, empty); solved detection including
a colour split over jar and vial; `replay` and the cut at an illegal pour; line codec; sand (wash through a
matching run, persistence across undo, the "never moved" invariant over random play); solver on fixtures (set
1 = 4, the vectors, an unsolvable tray gives `exhausted`, equal results from stepper and wrapper); generator
(200 seeds: five of each colour, solvable, par in range, sand never in a top run); undo stack, `spent` and score
per comfort; glint thresholds at par 12 and 28; joint turn derivation across pour, undo, double undo and reset;
budget edges (exactly on budget wins, one over does not, choppy counts undone); comfort merge; backward pours
(the example, the refusal, the property test); unlocking at 7 and 8 sets; pane mapping covers all 24 once.

**Two-phone script.** In dev builds expose `window.__jars = { solve(leave?: number): Promise<void>, state() }`,
which plays `findLine` through the normal input path and can leave the last pours for real taps. Script items 13,
14 and 16, then set 1 on phone A and the lit pane on phone B. Look at each screenshot.

**Build order.** Must-have: pour rules, solver, generator, tray view, Window with all 144 sets, Fewest Pours with
daily and challenges, gifts. Next: Joint Budget with undo and paw prints. If time runs short cut, in order: paw
prints, catch-up replay, "Already muddled" starts, Nudge. Never cut the vial, sand, unlimited undo or glyphs.

**v1:** everything above.
**Later:** drag to pour; redo; an open bench (choose colours and sand freely after the Window is finished);
themed shelves with whole hidden layers; bigger hand-built trays (8 to 10 colours); live Joint Budget with
visible selections; a weekly shared tray; naming a finished panel together; a home widget showing whose pour it
is.

**Risks and bindings**

- *Determinism.* A change to pour order, the rank formula, the sort or the shuffle changes par and generated sets.
  Bump `RULES_VERSION`; never edit a vector to make a test pass. The vectors in 4.5 come from a prototype run
  against the committed `src/core/gamekit/rng.ts`; if that file changes before release, regenerate them.
- *Search time on slow phones.* Slice it, prepare the next set early, and keep `PAR_WIDTH` at 60.
- *Catalog par.* `arcade-kit` lists `pours` at 70 → 30 and `arcade-daily-dip` at 60 → 32. Typical par is 28 to 29
  and the careless bot needs about 43 when it finishes at all. File one request to both owners proposing
  floor 55, target 28. It affects only the daily pair score.
- *Kit contract.* Journey sets, joint trays and gifts are not catalog variants, so they do not go through
  `submitRun` or `<ResultsScreen>`; they use the solved sheet and `rewardMoment`. This is the one departure from
  the domain's module contract, the same one `arcade-sand-sketches` makes.
- *Why not the Match kit.* Its matches have two seats and a winner; Joint Budget is a joint board with a shared
  undo. As the overview allows, it is one compare-and-set document plus notifications.
- *Reward keys.* `gift.solved` and `coop.win` pay the calling member, so both phones must call them (confirmed in the
  finished kit). `coop.win` and `recordOutcome` keys are not scoped by game; `jointId` comes from `newId()`, so it is
  safe.
- *Undo tug-of-war.* Either partner can undo the other's pour. The button names whose pour it is and the copy is
  gentle; if it annoys in play, limit undoing a partner's pour to one per turn.

---

## Changes

Review pass, for anyone who has already started from this file:

- 5.3 Gift solve: the update function returned `undefined` for a gift that was already solved, which deletes it. It now
  returns the document unchanged, and throws when the gift is gone. Checklist 16 covers both.
- 5.1: a saved daily run from another day, or a journey run for another set, is replaced instead of resumed.
- 11: the reward-key question is answered. The vectors in 4.5 and the example in 4.11 were run again and hold.
