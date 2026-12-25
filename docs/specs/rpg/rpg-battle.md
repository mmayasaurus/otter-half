# rpg-battle — Untanglings (co-op battles)

Domain: Adventure · Type: feature (unlisted sub-screen) · Size: L · Priority: 1
Code: `src/features/rpg-battle/` · Route: `/f/rpg-battle/r/{runId}`
Depends on: `rpg-engine` (every rule), `rpg-content` (every definition and most words), `rpg-save` (every
transaction, `useBattleDriver`), `rpg-art` and `rpg-art-world` (every drawing), `rpg-ui` (Adventure components).

This module is the screen and its choreography. It computes no hit, rolls no die, writes no run document and
grants no reward of its own. If you find yourself writing a combat rule here, it belongs in `rpg-engine`.

**When documents disagree.** Types: `rpg-engine`'s published types win. Transactions: `rpg-save`'s published
signatures win. Section 11.4 lists every place where the kit specs leave a gap or contradict each other, what
this module does about it, and a fallback, so nothing in this spec blocks on another module.

---

## 1. Summary and fantasy

Two small Tenders stand on one side of a clearing. On the other side: a Stray Thread, an Odd Sock with legs, a
raincloud in a mood. Each partner picks a move in private and presses it shut in a shell. When both shells are
in, they crack open together, both plans lie side by side, and the round plays out: one hero drenches the Sock,
the other wrings it out, and a bright pip lands on the shared Tether because *that was a team move*. Three pips
buy a **Splice**, a big two-person move that exists only because of the particular two Callings this couple chose.

Loose Ends are never hurt. They are untangled, and each one settles, breathes out, and turns into something
useful. If it all goes sideways, the pair regroups at the Kettle with a biscuit and a hint.

**First thirty seconds.** The Loose Ends wobble into place, each with a card that says in plain words what it
does. What they plan to do this round is already written above their heads. I tap "Slosh", tap the Sock, see "20 to
24, leaves Soaked", and seal. My partner's shell lands beside mine with a click. Crack. *We both went for the
Sock.*

**After a month.** The interest comes from order and setup (is my mark early enough for your cash-in?), from
Knots that need one of each of us, from two Splices of our own whose timing we learn, from Loose Ends whose
habits change what "a good round" is, and from the small, funny gap between what we each thought the other
was going to do. New skills every other level, new families every chapter and new regional conditions keep moving
the answer. The player never has to memorise anything: every number, rule and intent is on the screen.

**Pillars for this module**

1. **The reveal is the moment.** Everything before it is quick; everything after it explains itself.
2. **No surprises that were not on the screen.** Intents, behaviours, order and numbers are shown before sealing.
3. **Your partner's contribution is always visible.** Marks, pips, Knots and Splices are credited by name.
4. **It never waits for a person.** Ordinary fights offer Fray at once. Every state has something to do.

---

## 2. Modes and two-player model

### 2.1 Three tempos, one screen

The tempo is `useBattleDriver().tempo`. It can change between exchanges and this screen adapts without a dialog.
An **exchange** is one pair of plans and the 1 to 3 rounds they resolve.

| | **Live** | **Relay** | **Echo** |
|---|---|---|---|
| When | both phones are in this run | partner is not in this run, and I have not asked Fray in | Fray holds the partner's end |
| I plan | exactly 1 round | 1 to 3 rounds and one Signal | 1 round by default, up to 3 |
| Resolves when | both have sealed | the partner seals, minutes or a day later | at once when I seal |
| Reveal | full shell on both phones | full shell, on each phone when it next looks | short: Fray's card flips over |
| Typical pace | 20 to 40 s a round | 60 to 90 s for a three-round plan | 10 to 20 s a round |
| Tempo chip | "Live" | "Relay" | "With Fray" |

### 2.2 What each partner sees and does

| Moment | Partner A | Partner B |
|---|---|---|
| Intro | reads the rule cards, taps "Ready the line" | the same, on their own phone, at their own speed |
| Planning | builds a plan; sees intents, order, previews | the same for the other hero |
| A seals first | A sees their own plan in a shell, can still change it | B sees A's shell arrive, A's **Signal**, and A's **Splice offer** if there is one. Never A's moves |
| B seals | both plans are in. The phone that wrote the last seal resolves; the other waits 700 ms and only steps in if nothing arrives | the same |
| Reveal | 1.1 s shell, then both plans side by side | the same, within about 200 ms of A in Live |
| Playback | watches, skips or doubles the speed; does not affect B | independent |
| Next round | plans as soon as playback ends | independent; a slow watcher never blocks a fast planner |

**Open table** (`useRpgSettings().openTable`, on only when both agreed): the partner's draft shows live in the
strip and the reveal is skipped (straight to playback). Everything else is identical.

### 2.3 How sync works

| Thing | Mechanism | Owner |
|---|---|---|
| Fight state | `rpg-save.runs/{runId}.battle`, compare-and-set by the driver | `rpg-save` |
| Plans | courtesy seals `rpg-save.seals/{ctx}.{memberId}`, epoch = round | `rpg-save` |
| Signal and Splice offer, visible once sealed | `rpg-battle.signals/{runId}.{memberId}` (section 5) | this module |
| Fight tally for the summary and the Yarn | `rpg-battle.fights/{runId}` | this module |
| Lesson cards seen | `rpg-battle.seen/{memberId}` | this module |
| Hover, reaching for a Splice, sealed pulse | channel `rpg-battle.live`, best effort | this module |

No private (server-enforced) documents: this is a co-op game and a courtesy seal is the domain's decision (R4).
Nothing that arrives on the channel changes what is stored or what resolves. With the channel dead, every rule,
screen and acceptance test still works.

**Channel messages** (one static channel name; ignore messages for other runs):

```ts
type LiveMsg =
  | { t: 'look'; run: string; uid: string | null }            // the Loose End my finger is on or last chose
  | { t: 'reach'; run: string; round: number; half: 'open' | 'finish' | null }   // I have a Splice half drafted
  | { t: 'sealed'; run: string; round: number };              // plays the click a beat before the document lands
```

`look` is sent at most 4 times a second, only on change, and cleared after 4 s without a new one. It draws a small
paw print on the Loose End in the partner's trim colour with a dotted ring. It shows *where* the partner is
looking, not with what. `look` and `reach` are sent only while drafting.

### 2.4 Partner away, partner leaves, partner arrives

| Case | What happens |
|---|---|
| Ordinary run (`untangle`, `knotty`), partner not in it | Intro offers two equal buttons at once: **"Play on with Fray"** (sets `setFrayMode(true)`) and **"Plan ahead for {partner}"** (Relay). No wait, no countdown |
| Snarl or other Together run, gate `waiting` | `TogetherCard` above the plan area: invitation, countdown to `until`, "meanwhile" links. I can already read the intro and seal my plan. No Fray button until the gate is `released` |
| Gate becomes `released` | The card is replaced by the same two buttons as an ordinary run |
| Fray's place (no partner Tender or unpaired) | Echo from the start; the buttons are not shown |
| Partner opens the run while I play Echo | toast "{partner} is here. Fray hands back the line."; `setFrayMode(false)`; the next exchange is Live. An exchange already resolving finishes first |
| Partner leaves in Live before sealing | after the kit's 20 s grace the tempo reads Relay. My sealed plan stands. Two quiet buttons appear under it: "Add two more rounds" (unseals and extends the draft) and "Play on with Fray" |
| Partner leaves in Live after sealing | nothing to do: both plans are in, the round resolves |
| Partner arrives while my Relay plan of 3 is sealed | it stands. If they seal one action, one round plays and my other two come back as my next draft |
| I leave with a sealed Relay plan | the assist offer (3.8), then I go. The partner gets one quiet notice (section 7) |
| Fray played while the partner was elsewhere | their hero kept their skills, stats and Standing Orders. On their next visit they see the last exchange and, if there were more, one line: "Fray held your end for rounds 1 to 4. Here is round 5." |

### 2.5 Offline

- Planning works fully offline: legality, previews, order and intents are pure functions over cached content.
- Sealing offline is allowed (plain write, durable outbox). The panel shows `offline`.
- Resolution needs the server (compare-and-set). `driver.waitingOffline` renders `RpgNotice kind="offline"` with the
  detail "Both plans are safe. The round opens when this phone is back in range." This applies to Echo too.
- The outcome needs the server as well: the settled scene shows, the reward area shows a `Skeleton` with "Tucking
  the finds away. This finishes by itself when you are back in range."

---

## 3. Screens and flows

### 3.1 Routes and shell

| Path (inside the feature) | Screen |
|---|---|
| `/r/{runId}` | the fight, all phases on one route |
| `/` | redirect with `replace` to the open battle run (`useExpedition()?.openRunId` when its kind is a battle), else the "No untangling open" empty state with a button to `rpgLinks.hub()` |
| `/bench` | development only (`import.meta.env.DEV`), section 11.3 |

`App.tsx` = `<RpgGate whenNone={<BackToHub />}><Routes /></RpgGate>` inside `RpgUiProvider`. Phases are derived,
never stored:

```
loading   content or driver not ready
gone      run missing                                    -> empty state "This one is already settled up." + hub
intro     driver.status 'plan', battle.round == 1, nothing to play, intro not dismissed on this phone, not sealed
plan      driver.status 'plan', nothing to play, my plan not locked
sealed    my plan locked, partner's not, nothing to play
opening   driver.status 'resolving'                      -> both shells closed, wobbling
reveal    eventsToPlay not empty, reveal not finished
playback  reveal finished, playback running
outcome   battle.phase 'done' and everything played (or skipped)
```

One pure function `phaseOf(input): Phase` decides this and is unit tested; components never infer phase
themselves. `reveal`, `playback` and `outcome` survive a reload because `eventsToPlay` stays filled until
`ackPlayed`.

**Frame.** `RpgScreen` with `regionId`, `scroll={false}`, `padded={false}`. Title: the Snarl's name, or "An
untangling", or "A knotty one". Subtitle: "Round {n}" plus the tempo chip. Header action: overflow `IconButton`
"More" (3.9). Back = leave (3.8).

**Vertical budget** (checked at 360 x 640 and 390 x 844):

| Band | Height at 640 | Contents |
|---|---|---|
| Header | 52 | title, round, tempo, More |
| Stage | `clamp(168px, 30dvh, 260px)` → 192 | backdrop, foes, intents, heroes, Knots |
| Pair strip | 56 | both heroes: portrait, Poise, Focus, marks; the Tether meter between them |
| Phase area | flexible, about 284 | plan builder / shells / playback captions / summary |
| Footer | 56 + safe area | the one primary button of the phase |

Only the phase area scrolls, and only when the text size is enlarged. No horizontal scrolling anywhere.

### 3.2 The stage (present in every phase)

**Purpose:** everything that is true about the fight, at a glance.

- `RegionBackdrop variant="battle"` with `state.weather`. Region = the chapter of the run's expedition or quest; else
  the campaign's current chapter.
- **Heroes** on the left, seat `a` in front, seat `b` half a body to the left and 12 px higher, same on both phones.
  `HeroFigure` at 84 px. A small amber tick under mine. Fray (`FrayMascot mood="holding"`, 36 px) stands next to a
  hero it is holding for.
- **Loose Ends** on the right, up to four, in unit order; sizes 84 (1 or 2), 72 (3), 62 (4), staggered on two depth
  rows. `LooseEnd` with `marks`, `tangle`, `tug`, `mood`. A Snarl takes the right two thirds as `SnarlFigure` (width
  220) with its companion at 56 px in front.
- **`TangleBar`** under each foe with its name (one line, ellipsis). In `plan`, the bar carries `preview {min, max}`.
- **Intent flag** above each foe: a paper tag with a glyph, a word and a target, for example "Tug → Mo" or "Winding
  up". Glyph by `tell`: `light` one stroke, `heavy` two strokes, `windup` coil, `support` cup, `trick` question curl,
  `none` dots. When `firm` is false the tag has a dashed border and reads "likely". Tap: the foe card (3.3).
- **Target tap area:** each foe is a `button` of at least 64 x 64 px. In `plan` with a targeted move selected, legal
  targets get a dotted ring and others drop to 45 percent opacity.
- **Knot row** (Snarls and `fuse` Loose Ends): drawn by `SnarlFigure`, mirrored as a row of buttons above the pair
  strip, 44 px each: `MarkIcon` shape, name ("Lit"), whose side ("yours", "{partner's}", "either"), a check when
  untied, and "lands in 1 round". Tap: a sheet that names each hero's moves that can untie it, or "Neither of you has a
  move for this one equipped. Guard is the other answer."
- **Condition and weather chips** at the stage's lower left, icon plus name; tap for the one-line rule. Turned Wind
  adds a flag to the round counter two rounds ahead: "Round 4 runs Slow first".
- A Loose End that has wandered off stays as a 30 percent silhouette labelled "wandered off". A settled one stays as
  its small settled self at 60 percent size, so the clearing fills with calm creatures as the fight goes on.

### 3.3 Intro

**Purpose:** meet them, learn the rule that matters, start.

- The stage enters first: foes pop in one at a time (120 ms apart). Skippable by any tap.
- One line of narration (`loadingLine` while loading; then the encounter's line if content has one, else section 6.2).
- **Rule cards**, one per distinct Loose End, in a vertical list: portrait 48, name, count ("x2"), tier word, then each
  behaviour as a readable sentence from `extras.cards[looseEndId][ruleIndex]` (read through `loadCore()`, or
  `loadChapter()` for a chapter's own Loose Ends; it is not on `ContentIndex`; fallback `explainOrder`). Example: "**Odd Sock.** Wanders off at the end of round 3 unless both of you have reached for it in
  one round." Then "Settles into: spare line." A Snarl's card shows phase count, "winds up every 3 rounds", and its
  first Knots.
- The regional condition as a card when one applies.
- A "First time meeting" ribbon when `useCodex('looseEnd')` has no entry.
- **Footer:** Live: "Ready the line". Partner elsewhere: "Play on with Fray" and "Plan ahead for {partner}" as two
  buttons of equal weight. Neither is styled as the lesser choice.
- **Compact intro:** when every card in this fight is already in the codex, the list starts collapsed to one row of
  portraits and the footer is enabled at once. A second fight against known Loose Ends reaches the plan in one tap.
- **Loading:** stage `Skeleton`, "{loadingLine}". **Error:** `useContent` status error → `RpgNotice` with retry.
  **needs-update:** handled by `RpgGate`.

### 3.4 Plan

**Purpose:** choose a move for this round (or up to three), see exactly what it will do, seal it.

Phase area, top to bottom:

1. **Partner strip.** One line: "{partner} is choosing" (three soft dots when `partnerActive`), "{partner} has sealed"
   with a small shell, `SignalBadge` and the Splice offer; or `FrayBanner` with the first Standing Order that would
   fire ("Fray, by {hero}'s orders: ..."). Fray's exact move is not promised, only the rule.
2. **Round slots** (hidden when `maxActions` is 1). Three pill tabs: "Round 4", "Round 5", "Round 6". A filled slot
   shows the skill icon and target. Empty slots 2 and 3 say "Add". Filled slots must be contiguous; clearing slot 1
   shifts the others down.
3. **Tray.** Four equipped skills as `SkillCard dense` in a two-by-two grid, `hot` when the move would cash a mark on
   the current target. Below, one row of three 44 px buttons: the Calling's basic (its own name, "Slap", "Flick"),
   **Guard**, **Rally**. Rally is enabled only when the partner is Frazzled and then moves to the front and glows.
   When Tether is at 3 or more a full-width **Splice** card slides in above the grid (4.4).
4. **Preview line** (4.3) with the **order ribbon** (4.2) under it.
5. **Footer:** `Signal` chip on the left (opens `SignalPicker` in a sheet; shows the picked Signal), primary
   "Seal my plan" on the right. In Echo the label is "Seal and go".

**Interactions**

- Tap a move: it fills the active slot at once with a sensible target (4.1) and the preview updates. Tap a foe or a
  hero to change the target. Tap the selected move again: opens its detail sheet (`explainSkill`, cost, speed, marks,
  who could cash them). Long-press does the same; nothing is available *only* by long-press.
- After filling slot 1 in Relay, slot 2 does not open by itself. "Add round 5" is offered. Planning one round is
  always enough to seal.
- Unaffordable moves stay readable, dimmed, with the reason in words: "Needs 2 Focus".
- Every change is drafted through `plan.draft` (600 ms debounce, survives reload).
- **Empty:** nothing chosen: footer disabled with the hint "Pick a move first". **Error:** `lock` rejecting `stale`
  means the round already played: no message, the phase moves on. Any other rejection: `toast(rpgErrorLine(reason))`
  and the draft stays.

**When I am Frazzled:** my hero sits with a biscuit. The tray becomes a single card, "Have a biscuit", already
selected, plus the Signal picker. In Relay, slots 2 and 3 can hold real moves labelled "if {partner} gets you up".

### 3.5 Sealed

**Purpose:** my part is done; feel good and know what happens next.

- `SealedPairPanel what="plan" state="mine-sealed"` with my plan as rows, `onUnseal` while `canUnlock`.
- Live: the partner's dots. Relay: a line from section 6.3 and two actions: "Play on with Fray" when `canFray`, and
  "Leave a Banked Assist" when capacity allows. Together waiting: `TogetherCard`.
- `rpgMoments.waiting('plan', runId, link)` is sent once when a plan is locked in Relay while the partner is not in the
  Adventure. Never in Live or Echo.

### 3.6 Reveal

**Purpose:** the shared "oh!".

- `SealedPairPanel state="both" layout="split" revealKey={runId + ':' + lastFrom}` with `mine` and `theirs` as
  **plan rows**: "Round 4 · Slosh → Odd Sock", speed tag, plus the Signal pill for each side.
- Rows are built from the stored events (4.6), so they are right on a phone that was closed when the round resolved.
- After the 1,100 ms shell, the two columns hold for 900 ms, and connections light up between them: a thread joins a
  mark and the cash-in that uses it, two Splice halves lock into one card, two Guards bump paws. One caption when
  something notable matched (4.7): "You both went for the Sock."
- Any tap goes on to playback. `onRevealed` starts playback; it does **not** call `ackPlayed`.
- Echo: no shell. Fray's card flips in 300 ms with the rule it followed, then playback. Open table: skipped.

### 3.7 Playback

**Purpose:** see what happened and why, in 3 to 6 seconds a round.

- The phase area shows the current round's log, newest line at the bottom, large type, at most four lines visible.
  The stage animates one event at a time (4.8).
- Footer: speed toggle "1x / 2x" (remembered on this phone) and "Skip". Skip jumps to the end of the exchange, shows
  the final state and a one-line digest per round.
- Between rounds of one exchange: a 500 ms round card, "Round 5".
- When the last event is done: `ackPlayed(run.battle.round)`; then the next plan, or the outcome.
- **Full log:** overflow → "What happened" opens a sheet with the whole last exchange as plain text (`logLine`),
  grouped by round, selectable. Lines caused by Fray quote the order: "As {hero}'s orders say: when the partner's
  Poise is under 40%, Sea Mist."

### 3.8 Leaving, and the Banked Assist

Back or "Come back later" always works, in every phase, with no penalty and no confirmation about loss. The run stays
open and the hub's Onward button brings either partner back to it.

When I leave **in Relay with my plan sealed**, have a real partner, and my assist bank has room, one sheet appears (at
most once per visit): "Leave {partner} a move?" with my four equipped skills as `SkillCard`s. Tapping one banks it
(`bankAssist`) and leaves. "Not this time" leaves. Copy: "{partner} can call on it whenever Fray has your end."

In **Echo**, `partnerAssists` appear at the top of the tray as gift-tagged cards: "From {partner}: Sea Mist". Tapping one
puts it in the active round as an extra row "Fray's place: Sea Mist → Sulk" with a target picker (only one per
exchange). It costs no Focus and replaces whatever Fray would have done that round. When it fires, the absent hero
steps forward, Fray steps aside and salutes.

### 3.9 Overflow menu

"What happened" (log), "Who is here" (the rule cards from the intro), "How it works" (the lesson cards I have seen),
"Battle sounds and motion" (link to Settings), "Come back later".

### 3.10 Outcome: settled

**Purpose:** the payoff, warm and short.

1. The stage stays. Each settled Loose End turns, one after another (300 ms apart, at most 1.6 s total), into what it
   becomes: a small object rises and a label reads "The Odd Sock is a sock again. It would like its pair." (settle line
   from content). A wanderer: "The other one wandered off. It looked cheerful about it."
2. Both heroes `cheer`, facing each other; `HeroPair scene="high-paw"` for joint fights. One exchange from
   `banter-settled` using both temperaments.
3. **New Splice** or **first meeting** plates, if any.
4. `RewardSummary` with finds for **both** heroes, viewer first, the "+25% together" ribbon when the receipt is joint,
   and the platform chips from `nodeDone`.
5. Footer: "Onward" → `returnTo`. For a Snarl: a full-width `celebrate('stars')`, the centre object revealed on its own
   for 1.5 s, and the button "To the tie-up" when the chapter is not tied yet, else "Onward". Both go to
   `run.returnTo`: the expedition map offers the follow-up (`rpg-expedition` 4.10). This module never opens it.

**Loading:** receipt not there yet: skeleton in the reward card only. **Error:** retry inline; nothing is lost because
`finishRun` is idempotent. **Revisit** of a finished run: the summary with `instant`, no animation.

### 3.11 Outcome: regroup

**Purpose:** make losing a fight the funniest thing that happens that day.

- `CampScene kettle="whistling"` with both heroes on their bedrolls. No minor-key sting, no haptic, no red.
- Heading "Regrouping at the Kettle". Two short lines (content's regroup line and one `banter-regroup` exchange).
- One **hint** card, chosen by 4.10, worded as Marigold's note.
- Buttons: **"Once more"** (primary), "Come back later". When the Yarn holds two or more `run.regroup` entries with this
  `defId` (this one included) a quiet text button appears: "Try gentler untanglings" → `/f/rpg-hub/settings`.
- A "how close it was" line when the remaining Tangle is under 35 percent: "That was nearly all of it."
- The first partner to tap "Once more" opens the new run; the other partner's button becomes "Join {partner}".

---

## 4. Rules and mechanics

All rules come from `rpg-engine`. This section says how they are surfaced, and defines the module's own pure logic.
Each heading is one file in `logic/`.

### 4.0 The rules players see

| Rule | How the screen says it |
|---|---|
| Moves always land. Variance is 90 to 110 percent | ranges ("20 to 24"), never a chance |
| Focus: max 3, +1 a round, skills cost 0 to 3 | `FocusPips` with a preview of what is left |
| Basic and Guard cost nothing; Guard halves what lands on me and gives +1 Focus | on the buttons: "free", "halves hits, +1 Focus" |
| Rally: Swift, 1 Focus, stands the partner up at 30 percent | on the button |
| A mark is a favour for the partner; cashing your own Calling's mark does nothing special | `MarkChip cashableByMe` on foes; `hot` cards |
| Cashed mark +50 percent, +1 Tether if the partner placed it | "Cashes Soaked, +1 Tether" in the preview |
| Order: Swift, Steady, Slow; heroes before Loose Ends in each | the order ribbon |
| A setup lands in time only when it is at least as fast as its payoff | ribbon plus a warning (4.2) |
| Tether max 5; Splice costs 3 and both moves | `TetherMeter`; the Splice card |
| Fray finishes a Splice but does not start one | disabled reason (4.4) |
| All Knots undone before the wind-up lands: Stagger, payload cancelled, +1 Tether | Knot row caption |
| Both Frazzled: regroup | never announced in advance; the Rally button does the talking |

### 4.1 Plan builder (`logic/plan.ts`)

```ts
interface Slot { use: Id; targets: string[]; splice?: 'open' | 'finish'; orElse?: { use: Id; targets: string[] } }
interface Draft { slots: Slot[]; active: 0 | 1 | 2; signals: Signal[]; assist?: PlanPayload['assist'] }
```

- **Projection.** Slot 1 is evaluated against the real state. For slot 2, `project(state, mySlots, 1)` runs
  `resolveRound` with my first action and `guard` for the partner, seed key `'preview'`; for slot 3, twice. The result
  is used only for legality, Focus, Tether and target lists. Memoised on `stateHash + JSON(slots)`. If the projection
  has an outcome, later slots read "It may be settled by then" and stay optional.
- If I am Frazzled, slots 2 and 3 are evaluated on a copy where I stand at 30 percent Poise with 1 Focus (Rally leaves
  0, and the round end adds 1).
- **Default target**, first that applies: the target the other slots share if legal; a legal target where the preview
  has `cashReady`; the foe with the lowest Tangle share that is not settled; the first legal choice. `self`, `party`
  and `allFoes` moves have one choice and skip targeting. For `partner` moves tap either hero to choose.
- **Default `orElse`.** Splice halves: basic on the same target. Everything in slots 2 and 3: `guard` on self. The
  Splice card lets me switch its fallback between basic and Guard with one tap.
- **Carry-forward.** When an exchange played fewer rounds than I planned, my unplayed slots become my next draft,
  labelled "from your last plan". Each is re-checked; an illegal one is dropped silently.
- **Signals.** One per plan, or `signalsPerPlan` when the active condition has that mod. Payload field `signal` is the
  first; the signals document holds all.
- `toPayload(draft)` produces `PlanPayload` and is asserted under 2 KB.

### 4.2 Order ribbon and timing (`logic/order.ts`)

A row of three lanes, Swift, Steady, Slow. Each lane lists small tokens in resolution order: a
completed Splice (always in Swift), heroes without a cash-in, heroes with one, then Loose Ends. So two moves of the same
speed set up and cash in the same round, whichever hero makes which.
My token is my portrait with the move's icon; foes use their intent; the partner is a portrait with "?" in no lane
(sealed), the real lane (open table), or Fray's likely lane marked "likely". On a reversed round the lanes are drawn
Slow, Steady, Swift with the flag, and "faster" and "slower" below mean earlier and later **in that round's order**.

Timing sentence, first match wins:

| Case | Sentence |
|---|---|
| my move marks, and a partner skill that cashes it is at least as slow | "Early enough for {partner} to cash in this round." |
| my move marks, but every partner cash-in is faster | "{partner} can use this next round." |
| my move cashes a mark already on the target | "Cashes {partner's} Soaked: half as much again, +1 Tether." |
| my move could cash, the mark is not there, the partner could apply it in time | "If {partner} leaves Soaked first, this cashes it." |
| otherwise | none |

### 4.3 Preview (`logic/preview.ts`)

`previewLine(preview, names)` composes at most two short sentences from `ActionPreview`: amounts, marks, unties,
Steady amounts, `settles` ("Settles it" for `yes`, "Might settle it" for `maybe`), Focus left. Slots 2 and 3 are
prefixed "About". Warnings map to words:

| Warning | Line |
|---|---|
| `looped-extra` | "About to tie you in a loop. Pick something worth doing twice." |
| `will-be-put-off` | "The Dawdler will put this off a round." |
| `no-grip` | "It has already seen this one. Half effect." |
| `not-cornered` | "Reach for it together and it stays put." |
| `seen-it` | "Seen it before. Something new works better." |

If `amount[1]` of all intents on me would reach my Poise, one calm line: "That could Frazzle you. Guard halves it."

### 4.4 Splices (`logic/splice.ts`)

- The card appears when projected Tether for the active slot is 3 or more and both heroes can act. It shows both
  versions with their real names (`spliceName`): "**Seawall Whipping** · you open, {partner} finishes" and
  "**Snapline Swell** · {partner} opens, you finish". Tap one to fill the slot; tap a target if the half needs one.
- **The offer.** A Splice spends a shared resource and both moves, so it is the one thing a sealed plan discloses. When
  I seal a plan with a Splice half, my partner sees: "{partner} is holding out half a Splice: **opens, round 4**." Their
  tray then leads with one amber button: **"Take the other end"**, which fills the matching half into the matching
  slot. The first sealer offers; the second answers. The target of the offer is not disclosed.
- Before either has sealed, `reach` on the channel shows a soft line, "{partner} is reaching for a Splice", with the
  opposite half highlighted on my card.
- **No answer, or both chose the same half:** the engine uses `orElse`. The playback line is kind to both: "Two openers.
  Very polite. Nobody finished." No Tether is spent.
- **With Fray:** the "you open" version is available; the "you finish" version is disabled with "Fray can finish a
  Splice, not start one."
- **Relay:** an offer in slot 2 or 3 names its round. If the exchange stops earlier it simply is not used, and carries
  forward.
- The first time this couple completes a given Splice: fanfare (4.9).

### 4.5 Knots and wind-ups (`logic/knots.ts`)

`knotHelp(state, uidA, uidB, index)` returns, per Knot, who can untie it now (`skillMarks`, `by`, Focus on hand,
`untie` effects). Captions:

| Case | Caption |
|---|---|
| all Knots coverable this round by the two heroes together | "Between you, this comes undone." |
| my move in the active slot unties one | the Knot button shows a hollow check |
| some need the partner | "{partner} has the Lit one." |
| lands this round and not coverable | "Guard is the answer to this one." |
| last untied | "Off balance! It loses its next move." |

In Relay the exchange is planned past the landing round: slots show a coil on the round where the wind-up lands.

### 4.6 Reading a finished exchange (`logic/reveal.ts`, `logic/rewind.ts`)

**Plan rows from events.** Split `lastEvents` into rounds at each `{ t: 'round', n }` event, which opens every round. For
each round and hero: `use` from `act`; `was` gives the original choice ("Splice, then Tug instead"); target = `dst` of
the first following `hit`, `mark`, `steady` or `status` by that hero before the next `act`. `splice` events make a
merged row. A Frazzled hero without an `act` reads "Biscuit". `byRule` marks Fray's rows.

**Start-of-playback state.** The run stores only the state after the exchange. If this phone still holds the state it
planned on in memory, and its `round === lastFrom`, use that. Otherwise `rewind(state, events)` walks the events
backwards: `hit` adds `amount - (covered ?? 0)` back to `dst`, `steady` subtracts it, `mark add` removes, `mark cash|fade`
re-adds, `tether` and `focus` subtract `delta`, `cover` restores the `amount` of the previous `cover` event on that unit (0
if none), `settle`, `away`, `frazzle`, `rally` and `knot untie|retie` are undone; values are clamped to their
ranges; a Knot id that no longer exists is recreated as `any`. The rewound state is for drawing only. **When playback
ends or is skipped the display snaps to the true stored state**, so a rounding difference never lasts.

### 4.7 Notable matches (`logic/notable.ts`)

At most one caption per exchange, first match wins: Splice completed · my mark cashed by the partner (or the reverse) in
the same round · last Knot untied together · both targeted the same foe · both Guarded · both chose Slow · Signal kept
its word (`cover-me` answered with a protective move on me; `untying` followed by an untie). Lines in 6.4.

### 4.8 Playback director (`logic/director.ts`)

`buildCues(events, { reduced, speed }): Cue[]` is pure. A cue is `{ at, dur, event, sound?, haptic?, line? }`.

| Event | Duration at 1x | On stage |
|---|---|---|
| `round` | 500 ms, only when the exchange has more than one round | a small paper card, "Round 4", with the flag on a reversed round |
| `act` | 420 ms | the figure steps forward 10 px into `act` (or `guard`); foes squash and stretch; the move's name floats |
| `hit` | 260 | `tug` wobble, bar slides, number floats up; `cashed`: 420, `Fx glow`, "Cash-in!" and the partner's name |
| `steady`, `rally` | 260, 600 | bar refills; Rally: the hero gets up, crumbs fall |
| `cover`, `focus` | 120 | the cover ring or the Focus pips change; overlaps the next cue |
| `mark` | 160 | badge pops, folds (cash) or drifts off (fade) |
| `status` | 160 | chip; `field` changes the weather overlay |
| `tether` | 200 | a pip slides along the line between the two heroes |
| `knot` | 340 | `untie`: loop opens, `Fx knot-undo`. `retie`: the loop closes again with a soft tug. `show`: the row slides in |
| `stagger` | 700 | the Snarl tilts, curls drift up |
| `splice` | 1,600 (first time 2,600) | 4.9 |
| `frazzle` | 500 | sits, biscuit, "oops" face. Soft sound, no haptic |
| `settle` | 1,200 | the settling one-shot; overlaps the next cue after 600 ms |
| `away` | 600 | it wanders off stage, unhurried |
| `say` | 900 | speech pill, does not block the next cue after 300 ms |
| `end` | 0 | hands over to the outcome |

- A round longer than 6,000 ms is compressed evenly to 6,000 (floor 60 percent of each duration). Speed 2x halves.
- Hits from one `act` on several targets play together.
- `HitNote` words: `guarded` "Guarded", `misted` "Through the mist", `slipped` "Slipped past", `decoyed`
  "Went for the decoy", `no-grip` "No grip", `staggered` "Off balance".
- One hero line per round at most, picked by a keyed roll from content's battle `lines` for the acting temperament, on:
  cash-in, Rally, Frazzled, all settled.
- Hidden tab: the player pauses. Returning resumes at the start of the current cue.
- Runs on one `requestAnimationFrame` clock in `usePlayer`; no chained timeouts. Unmount cancels and does not ack.

### 4.9 Splice fanfare

Every Splice: the stage dims 30 percent, both heroes step to the centre in `act`, the opener's Tool draws a line, the
finisher pulls it taut, `Fx spark`, the composed name in display type, then its hits. **First time:** +1 second, a paper
plate "New Splice · **Fairwind Tonic** · Written in the Splice journal · +5 XP for you both", `celebrate('pearls')`.
Tap skips.

"First time" = `rpg.discover('splice', id, 'both')` returned `first: true` on the phone that resolved the exchange
(`run.battle.resolvedBy === me`). That phone writes `f_{spliceId}: true` to the fight tally; the other phone waits up
to 600 ms for it before playing the plain version. The XP is `rpg.grant({ xp: XP_REWARD.firstSplice }, 'splice.' + id)`.

### 4.10 Finishing (`logic/finish.ts`)

Either phone finishes the run **as soon as `driver.status` is `done`**, before playback, so rewards are safe even if the
app closes. The summary simply waits for playback.

```ts
bundleFor(run, index): Bundle
  outcome 'settled':
    loot  = battleLoot(index.encounter(run.defId), state, index)      // rpg-engine: tables, order and item level
    codex = one { kind: 'looseEnd', id: defId } per distinct settled Loose End
  otherwise: {}
```

- `xp` is left out on purpose: `finishRun` fills the default for the kind and applies the together bonus.
- Call: `rpg.finishRun(runId, { result: state.outcome, bundle, yarn, expedition: { tether: state.tether } })`. `yarn` =
  `{ rounds, best, tally, splice? | closest? }`. The kit adds four keys of its own and an entry holds 8 at most, so nothing
  else fits. `best` = the largest single `hit` by a hero (integer), `tally` = `'c{cashes}u{unties}'` (`rpg-quests` reads it),
  `splice` = name of the last Splice when settled, `closest` = remaining Tangle percent on a regroup.
  Omit `expedition` when the run has no expedition origin.
- The bundle depends only on the stored state, so both phones compute the same one and the second call is a duplicate.
- Then, per phone, if I am in `receipt.took`: `rpgMoments.nodeDone(runId, 'rpg-battle')`. The Pearl half for joint fights
  is claimed by the kit from its `joint.run.*` receipt: do not call `jointAct` for battles.
- On the phone whose receipt has `duplicate: false`: `bump('rpg.splices', n)`, feed posts (section 7), `resolved(runId)`,
  delete both signals documents, and `discover` any Splice in the tally that the codex lacks. The same phone writes, with
  `rpg.say`: `splice.first` `{ name: spliceId, runId }` for each Splice that was new, `by: 'both'`; and, when `fray` in the
  tally is set and the result is `settled`, one `fray.held` `{ frayFor, frayRule, fraySkill, runId }`, `by` = the partner who
  played (`rpg-hub` 4.7 and `rpg-chronicle` read both).

**Hint choice for a regroup** (from the summed tallies), first match wins: the pack's hint for this encounter; a wind-up landed with Knots tied;
a wind-up landed on two unguarded heroes; no mark was cashed all fight; Tether ended at 3 or more; a hero stayed
Frazzled for two rounds; the family's rule was ignored (repeat, wander, adapt); a general hint.

**Once more.** Expedition origin: `rpg.openNode(expeditionId, nodeId)` (the node stays paid). A returned `runId`, blocked
as `waiting` or not → `nav.go('/r/' + runId, { replace: true })`. `blocked: 'vote'` or `'steps'` → `returnTo`. Quest
origin: `rpg.openRun` with the same kind, defId, origin and `returnTo`. Free origin: the same plus `key: 'again.' +
runId`, so two taps on two phones land in one run. The partner's button watches `useExpedition().openRunId` or
`useQuest().runId`; for a free run it calls `openRun` with the same key.

### 4.11 Lessons (`logic/lessons.ts`)

Teaching is by one paper card at a time, on a trigger, never blocking a second card.

- Source: `chapter.lessons[encounterId]` and the lesson definitions if the pack exposes them; else this module's six
  built-in cards (6.6).
- Triggers: `battle-start` (after the intro), `plan-open`, `round-2`, `wind-up` (first intent with tell `windup`),
  `knots-show`, `frazzle`, `tether-3`, `solo` (first Echo exchange).
- A card is a non-modal `Card` above the tray with "Got it". It never covers the target or the Seal button. At most one
  per phase entry; the rest wait for the next round.
- Shown at most once **per member** (`seen/{memberId}`), so a partner who joins on day four is taught too.

### 4.12 Edge cases

| Case | Behaviour |
|---|---|
| Two seals at the same instant | the driver: compare-and-set, one result stored, the loser discards |
| I unseal as the partner seals | `unlock` rejects `stale`; toast "Both shells were already open."; the reveal plays |
| Partner resolves while I am mid-playback of the previous exchange | cannot happen in Live (my seal is needed). In Relay or on a second device: finish the current playback, then play the new exchange |
| Several exchanges resolved since I last looked | play only the last one, preceded by the `missedExchanges` line |
| My own second device | same member, same draft document; the last write wins. The sealed state shows on both |
| Reload during playback | plays again from the reveal; `ackPlayed` was not called |
| Target settled earlier in the round | the engine retargets or falls to `orElse`; the log says what happened |
| Every skill unaffordable | basic and Guard are always there |
| 4 foes and 3 marks each | the art kit shows 3 badges then "+n"; the foe sheet lists all |
| Battle longer than `softCap` | nothing special here; the engine leans on the fight |
| Content missing for the run's chapter | `RpgNotice` with retry; the plan draft is untouched |
| Unknown foe art, unknown event type | art fallback; the director skips an unknown event with zero duration and logs once in development |
| Hero name of 12 wide characters | one line with an ellipsis in the strip; full name in text descriptions |
| Mirror pair (same Calling) | works from the engine's half-bonus rule; the preview says "Half bonus: same Calling" |

---

## 5. Data model

Three small collections of its own; everything else belongs to `rpg-save`. All shapes start with `v: 1`.

| Collection | Document id | Written by | How | Cap |
|---|---|---|---|---|
| `rpg-battle.signals` | `{runId}.{memberId}` | the member | plain `set` just before `plan.lock` | 300 B |
| `rpg-battle.fights` | `{runId}` | whichever phone plays an exchange first | `merge` with flat keys, deterministic content | 1.5 KB |
| `rpg-battle.seen` | `{memberId}` | the member | `merge` | 1 KB |

```ts
interface SignalsDoc { v: 1; runId: string; memberId: MemberId; epoch: number /* round of the plan */;
  signals: Signal[]; splice?: { round: number; half: 'open' | 'finish' };
  prev?: { epoch: number; signals: Signal[] } }        // so the reveal can still show the last exchange's Signals

interface FightDoc { v: 1; runId: string; at: number;
  [k: `x${number}`]: ExchangeTally;                    // key = 'x' + lastFrom; the same content from either phone
  [k: `f_${string}`]: true }                           // a Splice that was new to the couple
interface ExchangeTally { rounds: number; splices: string[] /* opener-finisher */; cashes: number; unties: number;
  staggers: number; rallies: number; guards: number; assists: Id[];
  landed: number /* wind-ups that landed */; landedTied: number /* with Knots still tied */;
  landedBare: number /* while neither hero had guarded that round */;
  frazzled: number /* longest run of rounds one hero stayed Frazzled */;
  ignored: number /* `no-grip` notes on hero hits, plus loops, plus `away` events */;
  best: number /* largest hero hit */;
  fray?: { for: MemberId; rule: number /* 1-based */; skill: Id } /* last `act` with `byRule` */ }

interface SeenDoc { v: 1; memberId: MemberId; lessons: Record<Id, true> }
```

- **Visibility rule for `signals`.** Show the partner's Signal and offer only when `plan.theirsLocked` is true and
  `doc.epoch === battle.round`. An unsealed or stale document shows nothing. Writing it before the lock means it is
  there when the lock arrives; if the lock then fails, nothing shows.
- `signals` holds no move, no target and no skill id. A test asserts this.
- **Atomicity.** None of the three needs compare-and-set: each has one writer per key or identical content per key.
- **When the tally is written.** As soon as `eventsToPlay` arrives, before the reveal and before `finishRun`, so the
  finish step always reads a complete tally (it also adds the exchange in hand from memory).
- **Retention.** Signals are deleted when the run finishes. Fight tallies older than 7 days are deleted on mount, at
  most 20 per visit. `seen` is kept.
- **Local preferences** (`usePref`): `rpg-battle.speed` (1 or 2), `rpg-battle.introSeen` (last 20 run ids).
- **In memory only:** the state I planned on, the draft's active slot, the partner's `look` and `reach`.

Expected volume: about 3 writes per member per exchange, one or two of them this module's.

---

## 6. Content needed

Names, rule cards, skill text, settle lines, Splice names, banter and lesson cards come from `rpg-content` and the
packs. This module writes only screen copy. All of it goes in `strings.ts`, passes `lintTemplate` from `rpg-ui` in a
test (no pronouns for a hero or partner, no banned words, no talk about time away, 160 characters, one exclamation
mark at most), and uses `{me}` and `{partner}` through `fmt`.

**Tone:** dry, kind, small. The narrator is fond of everybody, including the Loose Ends. Jokes are about knots, forms,
weather and biscuits, never about a player's choices.

| Set | Quantity | Used in |
|---|---|---|
| 6.2 Opening lines | 16 | intro, when the encounter has none |
| 6.3 Sealed lines | 12 | sealed phase in Relay |
| 6.4 Notable captions | 2 per case, 14 | reveal |
| 6.5 Regroup lines and hints | 16 lines, 8 hints | regroup, when the pack has none |
| 6.6 Lesson cards | 6 | when the pack has none |
| 6.7 Round digests | 10 templates | skip |

**6.2 Opening lines** (examples)

1. "Something has been left lying about. Several somethings."
2. "The knots were here first. The knots do not know what to do about it either."
3. "A small committee of knots has formed."
4. "Nobody is in charge over there. That much is clear."
5. "At least one of these is pretending to be furniture."
6. "It would like it known that it was fine before anybody pulled on it."

**6.3 Sealed lines**

1. "Sealed. {partner} can answer from the sofa, the bus or the moon."
2. "Your half is in the shell. It keeps."
3. "Three rounds, one Signal, nicely folded."
4. "Fray has offered to sit on it."
5. "Done. The other half goes on top, whenever that is."

**6.4 Notable captions**

1. Same target: "You both went for the {foe}."
2. Mark and cash-in: "{a} set it up. {b} did the honors."
3. Both Guarded: "Two shields up. Very cozy."
4. Signal kept: "Asked for cover. Got cover."
5. Knots: "One each. That is how knots like it."
6. Both Slow: "Nobody was in a hurry."

**6.5 Regroup lines and hints**

- "Everybody sits down at once. The Kettle takes it from there."
- "The knot won that one. It seems surprised."
- "Two biscuits left. That is one each, which is the right number."
- "Fray has drawn a diagram of what went wrong. It is mostly a drawing of Fray."
- Hint, Knots: "Marigold's note: Each loop wants a mark. Look whose side it is on, then take one each."
- Hint, wind-up: "Marigold's note: When it coils, Guard. Then have your turn."
- Hint, no cash-ins: "Marigold's note: One of you leaves a mark, the other uses it. That is the whole trick."
- Hint, spare Tether: "Marigold's note: Three pips on the line is a Splice. Pips are for spending."
- Hint, general: "Marigold's note: Settle one at a time. Two half-done jobs is no jobs."

**6.6 Built-in lesson cards** (id · trigger · body)

1. `basic` · battle-start · "Skills cost Focus. You get one a round. {basic} and Guard are free."
2. `sealed-plans` · plan-open · "Seal a plan. {partner} seals one too. Then both open together."
3. `marks` · round-2 · "Marks are left for each other. Yours are the ones {partner} can cash in."
4. `splice` · tether-3 · "Three pips. One of you opens, one finishes, same round."
5. `knots` · knots-show · "Undo every loop before it lands and it loses a turn."
6. `fray-holds` · solo · "Fray follows the Standing Orders {partner} wrote. You both still get everything."

**6.7 Digests:** "Round {n}: {k} cash-ins, {m} settled." · "Round {n}: mostly Guarding. Sensible." · "Round {n}: a
Splice, and then quiet."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Amounts live in the kits. This module calls keys only.

| What | When | Call |
|---|---|---|
| Party XP, finds for both heroes | run finished | `rpg.finishRun` (4.10). Same for both partners, whoever played |
| Together bonus, Pearl half | both sealed at least one real plan in the fight | automatic from `run.battle.real` and the joint receipt |
| Scene reward, day stamp | my phone sees a finished run I took part in | `rpgMoments.nodeDone(runId, 'rpg-battle')` |
| First Splice XP | once per Splice per couple | `rpg.grant({ xp }, 'splice.' + id)` |
| First visit | first fight | `rpgMoments.firstTry('rpg-battle')` |
| Splice book complete (both own Splices found) | after a first Splice | `rpgMoments.milestone('splice-book')` |

**Notices.** One kind: `rpgMoments.waiting('plan', runId, rpgLinks.run(run))` when I seal in Relay and the partner is not
in the Adventure. One live per run, never repeated, resolved by the next exchange or the finish. The invitation to a
Together moment is sent by the kit or by an explicit tap on the `TogetherCard`.

**Feed** (posted once, dedupe keys):

| Moment | Line | Weight, key |
|---|---|---|
| Snarl settled | the chapter's `feed.snarl` line, else "{Snarl} is settled. It took both ends." | 3, `rpg.snarl.{runId}` |
| New Splice | "A new Splice for the journal: {name}." Several in a day merge | 2, `rpg.splice.{today}` |

Ordinary untanglings and regroups are never posted.

**Stats.** `bump('rpg.splices', n)`. `rpg.nodes`, `rpg.settled` and `rpg.together` are counted by `finishRun`. There is no
per-partner count of anything: no "most Tangle undone", no comparison in the summary. If `@/core/keepsakes` offers a
way to mark a specific item, mark `splice-{opener}-{finisher}` and the Loose End id in the two hub sets; otherwise skip,
since the codex is the record.

---

## 8. Juice and delight

| Moment | Look | Sound (`rpgSfx`) | Haptic |
|---|---|---|---|
| Pick a move | card lifts 2 px, preview slides | `sfx.play('tap')` | `haptics.tap` |
| Target | dotted ring snaps on, foe glances up | `sfx.play('place')` | none |
| Seal | the plan folds into the shell, which hops | `sfx.play('slide')` | `rpgHaptics.seal` |
| Partner seals | their shell lands beside mine, 6 px bounce | soft click | `haptics.light` |
| Reveal | shells rock, crack, open | `reveal` | `rpgHaptics.reveal` |
| Cash-in | glow, number at 130 percent, a pip runs along the line | `cash`, a fifth above `hit` | `rpgHaptics.cash` |
| Knot undone, all undone | loop opens; the Snarl tilts | `knot`, then a falling slide | `haptics.medium` |
| Settle | the top-knot unwinds, a long breath | `settle` | none |
| Splice | 4.9 | `splice` | `rpgHaptics.splice` |
| Frazzled | sits down, crumbs | a small descending two-note | none |
| Rally | springs up, crumbs fly | `sfx.play('pop')` | `haptics.light` |
| Regroup | the kettle whistles and everybody looks at it | `kettle` | none |
| Settled, all | heroes face each other, high paw | `sfx.play('win')`, quiet | `haptics.success` |

**Small things worth the time**

- Consecutive cash-ins in one round step the note up the pentatonic scale, so a good round plays a small tune.
- Loose Ends look at whoever they intend to tug. When their target Guards, they look unsure.
- The Odd Sock edges a few pixels toward the exit each round until it is cornered; then it sits down, caught.
- When both seal within two seconds of each other the shells click together like a toast and crack without the wobble.
- Fray copies the pose of the hero it is standing in for, slightly late.
- A settled Limpet stays stuck to the hero it was clinging to until the summary closes.
- The Splice name is written on the plate one word per hero: the opener's half first, then the finisher's.
- An idle Snarl hums; the hum stops the moment it is off balance.
- Tapping a settled Loose End makes it wave. This does nothing else.

---

## 9. Accessibility and settings

- **No timed input.** Nothing in this module closes by itself except captions that also appear in the log.
- **Reduced motion** (`useReducedMotion`): no steps forward, shakes or floats; each event is a 150 ms cross-fade with its
  log line; the shell reveal and Splice use the kits' calm versions; rounds advance on a "Next round" tap instead of
  automatically.
- **Never colour alone.** Marks and Knots have shapes and names; Swift, Steady and Slow have words; intents have glyphs
  and words; cash-in readiness has the word "Cash-in".
- **Text descriptions.** The stage is one `role="group"` labelled "The clearing". Each foe button reads: "Odd Sock, Tangle 14
  of 22, Soaked for 2 rounds. Plans to Tug Mo for 4 to 5. Wanders off after round 3." Preview text is an `aria-live
  polite` region, debounced 400 ms. During playback only log lines are announced.
- **Focus order:** partner strip, slots, tray, preview, Signal, Seal, then the stage. Targets are also a `radiogroup` list
  in the move's detail sheet, so no target needs the stage.
- **Touch:** 44 px minimum; foes 64 px. No drag, no long-press-only, no hover-only.
- **Large text:** at 130 percent the tray becomes one column and the phase area scrolls; the Seal button stays pinned.
- **Themes:** semantic tokens; the stage dims with the art kit's dusk variable in the dark theme.
- **Settings used, not owned:** open table, tuning, don't-wait (hub), sound and haptics (app), quick reveals and typewriter
  (`useRpgUiPrefs`). Quick reveals shortens the shell to 300 ms. Owned here: playback speed only.
- **Same couch.** Two phones is the normal case. Nothing on my screen before the reveal shows my partner's moves, so
  glancing across is harmless either way.

---

## 10. Acceptance checklist

1. `/f/rpg-battle` is not a hub tile (`listed: false`), and `/f/rpg-battle/r/{id}` opens each battle kind from
   `rpgLinks.run`.
2. Intro lists every distinct Loose End with its behaviour sentence; known ones collapse; the plan is one tap away.
3. Every foe shows an intent with word, glyph, target and range before I seal, and what happens matches it unless marked
   "likely".
4. Tapping a move and a target shows Tangle range, marks, cash-in, Focus left and place in the order; the values equal
   `previewAction` for that state (unit test).
5. Unaffordable moves are visible with a reason; Guard and the basic are always available.
6. After A seals, B sees "sealed", the Signal and any Splice offer, and nothing else. The signals document contains no
   move or target (unit test), and B's DOM contains none of A's move names before the reveal (e2e).
7. **Live:** both seal; both phones show the same reveal and the same final Poise, Tangle, Focus and Tether.
8. **Relay:** A seals three rounds and closes the app; B opens later, seals three; three rounds play in one go on B's phone;
   A sees the same exchange on the next visit.
9. **Echo:** "Play on with Fray" is available at once in an ordinary run; sealing resolves within 500 ms online; the log
   quotes the Standing Order that fired.
10. A Snarl with the partner away shows the Together card and no Fray button until released; my plan can be sealed
    meanwhile.
11. The tempo changes mid-fight in both directions without losing a draft or a sealed plan; unplayed Relay rounds return
    as the next draft.
12. "Take the other end" fills the right half in the right round; the Splice fires and spends 3 Tether; two openers
    spend none and use their fallback; the first completion shows the plate exactly once on each phone and grants 5 XP
    once.
13. On `fx0-the-muddle`, untying every Knot in time staggers the Snarl and cancels the payload; the row says who can untie
    which.
14. A Banked Assist left by A appears in B's Echo tray, fires once in A's hero's place, and is gone afterwards.
15. Closing the app right after the last seal still pays both heroes; reopening shows the last exchange and then the
    summary; finishing on both phones at once grants once.
16. Both heroes Frazzled leads to the Kettle scene with a hint; "Once more" on both phones lands in the same new run.
17. Airplane mode: planning and sealing work, the notice says the plans are safe, and the round resolves after reconnect.
18. Skip and 2x never change the end state; a reload mid-playback replays it.
19. Reduced motion, dark theme, 360 x 640 and 130 percent text: no overlap, no horizontal scroll, Seal always reachable.
20. No string in the module fails `lintTemplate`; no visible text uses a banned word.
21. **Two-phone scenario** (`e2e.play.mjs`, from `/bench`): seed two heroes; open `fx0-two-threads`; both read the intro; A
    picks a marking skill on the first Stray Thread and the "Setting up" Signal and seals; B sees the Signal and not the
    move; B seals a cash-in on the same target; both see the reveal, the cash-in and one Tether pip; continue until
    settled; both see finds for both heroes and the together ribbon. Then `fx0-the-muddle` with B's page closed: A sees
    the Together card. Shots: intro, plan, sealed, reveal, playback, Splice, Knots, settled, regroup, in both themes.

---

## 11. Build notes

### 11.1 Manifest

```ts
export default defineFeature({
  id: 'rpg-battle', title: 'Untanglings', tagline: 'Two plans, one shell, one tidy knot',
  icon: '🪢', load: () => import('./App'), listed: false, featurable: false, order: 40,
  shelf: 'adventure', models: ['coop', 'realtime', 'async-turns'], minutes: [2, 12],
  soloPlay: 'stand-in', offlineSolo: false, needsPartner: false,
  description: 'Plan a round each, seal it, and watch both plans open together. Settle Loose Ends, undo Knots, and find the two Splices only your pair can make. Fray holds an end whenever one of you is elsewhere.',
});
```

### 11.2 Files (about 2,700 lines with tests)

| File | Contents | Lines |
|---|---|---|
| `feature.ts`, `App.tsx` | manifest; gate, providers, routes | 80 |
| `Fight.tsx` | loads run and content, computes the phase, frame, lifecycle effects (finish, notices, sweep) | 240 |
| `stage/Stage.tsx`, `FoeSpot.tsx`, `KnotRow.tsx`, `PairStrip.tsx` | everything in 3.2 | 420 |
| `phases/Intro.tsx`, `Plan.tsx`, `Sealed.tsx`, `Reveal.tsx`, `Playback.tsx` | 3.3 to 3.7 | 620 |
| `phases/Settled.tsx`, `Regroup.tsx` | 3.10, 3.11 | 230 |
| `parts/Tray.tsx`, `SpliceCard.tsx`, `OrderRibbon.tsx`, `AssistSheet.tsx`, `LessonCard.tsx`, `LogSheet.tsx`, `FoeSheet.tsx` | | 380 |
| `hooks/usePlayer.ts`, `useLive.ts`, `useSignals.ts`, `useDraft.ts` | clock, channel, signals document, draft | 230 |
| `logic/phase.ts, plan.ts, order.ts, preview.ts, splice.ts, knots.ts, reveal.ts, rewind.ts, notable.ts, director.ts, finish.ts, hints.ts, lessons.ts` | pure, no React | 520 |
| `strings.ts`, `battle.css` | copy; keyframes, prefix `rpgb-` | 220 |
| `logic/*.test.ts`, `strings.test.ts` | | 480 |
| `bench/Bench.tsx`, `e2e.play.mjs`, `README.md` | 11.3 | 200 |

Lazy-load `phases/Settled`, `phases/Regroup` and `bench`. Target at most 45 KB gzipped for the feature's own code.

**Build order:** `logic/` with tests against `rpg-engine`'s `fixtures` → Stage with a static state → Plan → driver and
Sealed → Playback → Reveal → outcomes → Splices and Knots → Fray, assists and lessons → polish.

### 11.3 Bench and tests

`/bench` (development only): two-hero campaign through `rpg.createCampaign` and `rpg.createHero`, then buttons that call
`rpg.openRun({ kind, defId, origin: { free: true }, returnTo: link('rpg-battle', '/bench'), key })` for the four `fx0`
encounters, and a "third pip" button that seeds a battle with Tether 3. Both phones use the same `key` and land in the
same run.

**Unit tests:** `phaseOf` for every row of 3.1 including reload cases · slot contiguity, default targets, projection never
mutates the input, carry-forward, payload size · timing sentence table against the 21 Calling pairs' real skills ·
preview equals engine · offer visibility and "take the other end" slot math · `knotHelp` · rounds split, plan rows,
`rewind` followed by applying the events reaches the stored bars on 200 seeded fights (tolerance: clamped values) ·
director: monotonic cues, round cap, 2x, reduced, unknown event · bundle equality on both seats, wanderers pay nothing ·
hint order · strings lint · with `createFakeServer`: two drivers through Live, Relay and Echo with one result.

### 11.4 Contract gaps, decisions and requests

Write a request file `docs/requests/rpg-battle--<topic>.md` for each row still open at build time, and use the fallback.

| # | To | Gap or conflict | Decision here | Fallback |
|---|---|---|---|---|
| S1 | `rpg-save` | The driver has no withdraw. `rpg-engine` has `withdraw`; `finishRun` accepts the result | "Come back later" leaves the run open, which is what players want. No surrender button in v1 | none needed |
| S2 | `rpg-save` | The resolve loop calls `echoAction` without `ctx`, so `partnerSignal` and `sameAsPartner` orders never fire | ask it to pass `{ partnerAction, partnerSignal }` from the real seat's plan | Fray ignores those two orders |
| S3 | `rpg-save` | Retrying a regrouped Snarl through `openNode` starts a new 24 h Together window | ask that a node with an earlier `regroup` run opens with `waitUntil = now` | the Together card shows again; "don't wait for me" releases it |
| S4 | `rpg-save` | Only the state after an exchange is stored | optional `battle.prevState` would replace `rewind` | `rewind` (4.6) |
| S5 | `rpg-save`, `rpg-engine` | **Resolved.** `Bundle` has `loot` and `items` in both kits | `battleLoot` builds the list; the save kit rolls it | none needed |
| S6 | `rpg-save` | `startBattle` in the driver passes no `conditionIds`, and plans are checked against `legalActions` by hand | ask it to pass the region's `conditionId` and to call `isLegal` (`rpg-engine` 3.15) | no condition card; a plan on a settled target may turn into a Guard |
| E1 | `rpg-engine` | **Resolved.** `{ t: 'round'; n }` opens every round | 4.6 | none needed |
| E2 | `rpg-engine` | **Resolved.** `Unit.away` and the `away` event | draw it as wandered | none needed |
| E3 | `rpg-engine` | **Resolved.** Its section 4 now states every rule | previews are read from the engine, never recomputed | none needed |
| C1 | `rpg-content`, packs | **Mostly resolved.** `lessons`, `regroup { lines, hints }`, `feed` and `together` are typed on `ChapterDef`; `signalsPerPlan` and `reverseOrderEvery` are condition rules in `state.rules` | keep one tolerant adapter, `logic/packExtras.ts`, that returns `undefined` when absent | section 6 copy; one Signal; no flag |
| U1 | `rpg-ui` | It says the partner's Signal is seen at the reveal; the overview, engine and brief say once sealed | **visible once sealed.** A hint that arrives after planning is no hint | none needed: own document, `SignalBadge` in the partner strip |
| U2 | `rpg-ui` | Its example acknowledges playback in `onRevealed` | `ackPlayed` runs after playback, or a reload would lose the round | none needed |

### 11.5 Risks

1. **Screen density at 360 px.** The plan phase is the tightest screen in the domain. Build it first at 360 x 640 with four
   foes, three marks each and three slots. If something has to give, the order ribbon collapses to its sentence.
2. **Playback that drags.** Watch ten fights in a row at 1x. If a fingertip reaches for Skip, cut durations, not
   information.
3. **Kits still moving.** Keep all kit calls in `Fight.tsx`, `hooks/` and `logic/`; components take plain props.
4. **Leaking a sealed plan.** The driver withholds it; do not read `rpg-save.seals` directly for any reason.
5. **Performance.** Memoise projections; re-render only the foe or hero an event touches; one animation clock. Budget: 60
   frames a second on a mid-range phone with four foes.

### 11.6 v1 and later

**v1:** all three tempos and switching between them, plan builder with previews and order, Signals, Splice offers, reveal,
playback with 1x, 2x and skip, log, Knots, Banked Assists, lessons, both outcomes, retry, bench and two-phone scenario.

**Later:** quick emotes on the stage · more speed presets and auto-advance · watching a finished fight again as a replay ·
a "what if" button that replays the last round with a different move, for fun only · a shareable Splice card · withdraw
as an explicit choice (S1) · a photo pose after a Snarl · spoken log.

---

## Changes

Corrections after the kit specs settled. Items marked * touch something that may already be coded.

1. * 4.10: loot comes from `battleLoot`; the Yarn keys are `rounds, best, tally, splice | closest` (`assist` is gone); new
   `splice.first` and `fray.held` entries.
2. * Section 5: `ExchangeTally` has the fields the hint order and the Yarn need.
3. * 4.6, 4.8: rounds split on the `round` event; cues and rewind for `round`, `cover`, `focus`, `away`, `retie`; the
   `HitNote` words follow the engine's list (`decoyed` in, `seen-it` out). `seen-it` stays a preview warning in 4.3.
4. 4.1, 4.2: Rally leaves 1 Focus for the next round; at equal speed a cash-in resolves after the other hero's setup;
   reversed rounds compare in their own order.
5. 4.3: new wording for `looped-extra`.
6. 3.3, 3.10, 3.11: where rule cards are read; "To the tie-up" returns to the map; when the gentler button shows.
7. 6.4: US spelling. 11.4: resolved rows marked, S6 added.
