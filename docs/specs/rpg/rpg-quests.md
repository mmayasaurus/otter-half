# rpg-quests — The Slate (Odd Jobs, side errands, Tending)

Kind: feature · Size: M (about 1,450 lines without tests) · Priority: 2 · Build wave: 2
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui`
Code: `src/features/rpg-quests/` · Route: `/f/rpg-quests`
Own collections: `rpg-quests.board`, `rpg-quests.pair`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray, the
Yarn, Kettle, Ropewalk) is fixed by the overview, section 2.2. The chapter packs, the engine and the content kit
were specified in parallel and give Odd Jobs, side errands and Tending different shapes. This module reads all of
them through one adapter (`normalize.ts`), and section 11.4 lists every gap with a fallback, so nothing blocks the
build.

Two words that are easy to mix up: a **side errand** (here) is a small story for an islander. A **timed errand**
(`rpg-lodge`) is a 2 to 8 hour trip a hero takes alone. This module only counts timed errands; it never starts one.

---

## 1. Summary and fantasy

By the Ropewalk door hangs a chalk slate. It lists what could be done today, in Marigold's handwriting, on
forms nobody remembers approving: Settle Three of Anything. Leave Word. Return One Sock. Below the jobs, an
islander would like a favor, and an island you already saved has put a small flag up because something nice
happened there and it would like to show you.

It is the part of the Adventure for a night with five minutes in it. Nothing on the Slate costs a Step, expires,
counts down or is needed for the story. Everything on it moves the shared level a little and leaves chalk behind.

**First thirty seconds.** The slate chalks itself in, line by line. Two of today's three jobs already have a tick,
because you did them an hour ago without knowing. You press the big wooden stamp: *thunk*, FILED, a puff of
chalk, 5 XP and a length of spare line. In the margin is a small wobbly otter in a hat, which your partner left
there this morning.

**After a month.** The margin has a history. Pair forms have both your names on them. You know that Burdock asks
for favors sideways, and that a flag at Pebble Harbor means something has happened to the ladder again. The
errands are short stories you did half of each, on different days, and the folder of settled ones reads like a
small town's memory of the two of you.

**Pillars**

1. **It noticed.** Jobs count what you were doing anyway. Often the Slate thanks you instead of asking.
2. **It keeps.** A job, a half or a flag stays exactly as you left it for a day or a year, and says nothing about it.
3. **Halves fit.** What needs two people takes one small act from each, in any order, and is never compared.

---

## 2. Modes and two-player model

Model: **shared state, parallel solo, with a few two-part forms**. No turns, no seats, no realtime channel.
Both phones may be open on everything here at once. Opening the Slate alone is full play.

### 2.1 What each partner sees and does

| Situation | Partner A | Partner B |
|---|---|---|
| A new local day | A's phone tops up A's own three jobs when A opens the Slate | B has a different three. B sees A's titles in a folded row, "On {partner}'s side" |
| A settles three Loose Ends alone | A's "Settle Three of Anything" gets its tick | No change to B's jobs |
| A and B untangle something together | Counts on A's jobs | The same fight counts on B's jobs too, in full |
| A files a job | Stamp, party XP for the pair, materials for A | The shared level rises. No notice |
| A does A's half of the pair form | A's name is chalked in: "Your half is in." | "{partner}'s half is in. The other half is open, any time." No notice |
| B does the other half, two weeks later | On next look: both names, the stamp, a Pearl half, materials for both | The stamp at once, with the same reward |
| An islander asks for something | Either partner says yes; the errand is then open for both | The same errand appears under "On the go" with the same steps ticked |
| A step for each | A plays the scene and picks one end of it | B plays the same scene; the end A took is gone and the other is there |
| An "one finds it, one returns it" errand | A finds the lost thing | The return is offered to B first: "This one has your name on it" |
| An island raises a flag | Same flag on both phones | Same. Whoever visits first has visited for both, and the scene can be re-read in the Yarn |
| Both open the same step at once | Both land in the same run | The scene screen lets them play it together; it counts for both |

### 2.2 Sync rules

- **My board** (`rpg-quests.board/{memberId}`) has one writer: its owner. My partner's phone only reads it.
- **The pair form** (`rpg-quests.pair/now`) is one shared document, changed only by compare-and-set.
- **Errands and flags** are `rpg-save.quests/{questId}` documents, changed only through `rpg.questStep`, whose first
  write stands. Runs come from `rpg.openRun`, which allows one open run per quest: two taps on two phones give one
  run.
- **Progress is derived, not reported.** No other feature calls this one. Progress on every job and step is
  computed from the Yarn and other save data (4.4). It is therefore the same on both phones, works with the
  Slate closed, and cannot be lost by closing the app at the wrong time.
- **Every payout has a fixed key** (section 7), so a double tap, a retry or two phones pay once.
- **Presence.** `useParty().partnerHere` shows a small "{partner} is here too" line. Nothing else is live.

### 2.3 Offline and away

| State | What happens |
|---|---|
| My phone is offline | The Slate renders from cache. Today's jobs are drawn in memory (same result as online) and stored at the next connection. Progress shows. Filing, saying yes to an errand, visiting and opening a step are disabled under one banner: "The chalk is fine. Filing needs a connection." |
| Partner is away for a month | Nothing on my side stops. My jobs, errands with `either` steps and flags all work. Their half of the pair form stays open. No screen says how long |
| Partner returns | At most nine jobs, at most two flags, the pair form as it was, and errands with my steps ticked. No total, no pile |
| Partner has no Tender, or I play alone | The pair form is not shown. Both halves of a two-part errand step can be played by me (4.7). Jobs that need a partner are not drawn |
| Partner is Ashore or has "don't wait for me" on (`waitsForPartner` false) | The same, except the pair form stays visible with whatever is on it |

---

## 3. Screens and flows

`App.tsx` renders `<RpgGate whenNone={<NoCampaign />}>`, then `useContent()` (core only), then the routes.
`NoCampaign` is `RpgNotice kind="no-hero"` with a button to `rpgLinks.hub()`.

| Route | Screen |
|---|---|
| `/` | The Slate (3.1) |
| `/e/:questId` | One side errand (3.2) |
| `/margin` | Doodle picker sheet (3.3) |
| `/folder` | The folder of settled errands and visits (3.4) |
| `/far`, `/knots`, `/sandbar` | Release 2 (4.10 to 4.12); until then they redirect to `/` |

Every run opened here uses `returnTo` = the full path of the screen it was opened from: `/f/rpg-quests` for flags,
`/f/rpg-quests/e/{questId}` for errand steps.

**Closed state.** Until `campaign.linesTied` contains `'ch0'`, `/` shows the backdrop, `NpcPortrait` of Marigold
(`marigold-bilge`, `huffy`) and "The Slate goes up once the harbor is untied. I have ordered chalk." with a button
"Back to the map" → `rpgLinks.hub()`.

### 3.1 The Slate (`/`)

`RpgScreen title="The Slate"`, subtitle = the line of the day (4.9), `back={rpgLinks.hub()}`,
`banner` = offline line, or the half-XP line (4.8), or nothing. One scrolling column, in this order. A block with
nothing in it is left out unless noted.

1. **Header strip** (88 px): the chalk slate frame with today's weekday in chalk, the two margin doodles (mine and
   my partner's, 40 px each), and bunting (release 2). Tapping my doodle, or the empty dashed square, opens
   `/margin`. Mine is labelled "Your doodle", my partner's "{partner}'s doodle".
2. **Flags up** (0 to 2 cards): `REGION_LABELS[regionId]`, a 40 px pennant in `islandFill(regionId)`, the scene title,
   the line "{region} has a flag up." and the button "Visit". If its run is open: "Go back in". Under the title a
   short tag "About a minute".
3. **Today's jobs.** Section title "Odd Jobs", with the count as text, "4 on the slate". One `JobRow` per slot in the
   order: ready to file, then in progress, then not begun; ties by `seq` ascending.
   - Row: chalk tick box, title, one-line text, progress ("2 of 3") when `n > 1`, and on the right "File it" when
     ready. A row with a sensible place to go has a quiet link: see 4.5.
   - Two or more ready: a full-width button above the rows, "Stamp all {k}".
   - Overflow menu (three dots) per row: "Swap for another" (4.3).
   - Empty and drawn today: "All filed. Fresh chalk in the morning." with Fray asleep on the ledge.
   - Empty because nothing can be drawn: "Nothing on the slate. Marigold is choosing a font."
   - First two visits only: a hint under the title, "These keep. Do them whenever, or by accident."
4. **The pair form.** A paper form pinned over the slate: title, text, two signature lines. Each line is the
   member's name in chalk when that half is in, else "open". States and buttons in 4.6. Hidden when unavailable.
5. **On the go.** Active side errands: portrait of the giver, title, the next step's text, a rope of step dots with
   text "1 of 3". Tap → `/e/:questId`.
6. **Asking.** Errands that can be begun, at most three rows, newest chapter first, then pack order. "{n} more" expands
   the list in place. Row: portrait, title, blurb.
7. **On {partner}'s side** (folded by default): titles only of my partner's unfiled jobs. No progress, no counts, no
   age. Header: "On {partner}'s side". Left out when there are none.
8. **Footer links:** "The folder" → `/folder`; and Always open (4.7) when it applies.

While chapter packs load, blocks 2, 5 and 6 show one `Skeleton` row each; blocks 3 and 4 need only core and
render at once. A pack that is offline and not cached: "Some islanders are out of range right now." with "Try again".
Core missing: `RpgNotice kind="missing-chapter"`.

### 3.2 Side errand (`/e/:questId`)

`RpgScreen` with the errand title, `regionId`, and back to `/`.

1. `NpcPortrait` 96 px and a speech card: the blurb before it is begun, the current step's text while active, the
   closing line (6.5) when done.
2. **Steps** as a vertical rope: done (knot tied, "Done by {name}" or "Done together"), current (loose end), later
   (dim, text visible). Step text is always readable; nothing is hidden for effect.
3. Primary button in the footer, from `stepAction` (4.7):

| State | Button | Under it |
|---|---|---|
| Not begun | "Say yes" | "No hurry on this one." |
| Run step | "Go" (scene) or "Go looking" (untangling) | "A short scene" / "A small untangling" |
| Run open | "Go back in" | — |
| My half to do | "Do your half" | "Two halves, any order." |
| My half done, partner's open | none | "Your half is in. The other half keeps." and the link "Back to the Slate" |
| Offered to my partner first | "Take it with Fray" (secondary) | "This one has {partner}'s name on it." |
| Offered to me first | "Go" | "This one has your name on it." |
| Bring | "Hand over {n} {material}" when I have enough | else "You have {have} of {n}. They turn up along the trail." |
| Flag step | none | the step text |
| All steps done | "Hand it in" | `toRewardView` chips |
| Done | "Back to the Slate" | — |

4. Handing in shows `RewardSummary` in place (`forBoth`, `doneLabel="Lovely"`).

Unknown `questId`: `nav.go('/', { replace: true })`. An errand whose definition has gone from content: 4.13.

There is no "drop this errand" button in v1: an active errand costs nothing and reminds nobody.

### 3.3 Margin (`/margin`)

`Sheet` titled "A doodle in the margin". A 4 by 4 grid of 16 chalk doodles, 64 px targets, each with a name. Tap =
chosen and saved at once; the sheet stays open so I can change my mind. "Wipe it" clears mine. Line under the
grid: "It stays until you draw another." No text input (so nothing to moderate) and no notice is sent.

### 3.4 The folder (`/folder`)

Two groups by chapter, newest first: settled errands (title, giver portrait 32 px, closing line, both names or one)
and visits (region, scene title). Tapping a visit or errand opens its Yarn entry with `rpgLinks.yarn(entryId)` when one is
known, otherwise nothing. Top line: "{n} forms filed between the two of you." `n` = both boards' `filed` + settled pair
forms (`pair.n - 1`, plus 1 if the present one is filed). Never split by person. Empty: "An empty folder, neatly labelled."

---

## 4. Rules and mechanics

### 4.1 Opening and the content it needs

- Open from chapter 0 tied. `rpgLinks.slate()` is the only entry; hub, notices and the Yarn all use it.
- `reached` = the chapters in `campaign.linesTied` plus `campaign.chapterId`. Content is loaded with `useContent(reached)`.
  Unreached packs are never loaded in v1, so no title leaks ahead.
- `chapterIndex` = the highest index in `reached`.
- `useFlags(chapterId)` is called once per entry of the constant list `manifest.chapters`, in order, which keeps the
  rules of hooks. `flagsOf[chapterId]` is what conditions read. A condition is checked against the flags of the
  chapter that owns the definition.

`holds(cond, flags)`: `set` → value is a number other than 0; `unset` → absent or 0; `gte`, `lt`, `eq` → compare with
`n` (absent = 0). An unknown `op` holds false.

### 4.2 Drawing Odd Jobs

Constants: `PER_DAY = 3`, `BANK = 9`, `RECENT = 12`.

```ts
topUp(board: BoardDoc | undefined, ctx): BoardDoc
  today = ctx.today                                     // DayKey of this phone
  if (board && diff(board.day, today) <= 0) return board        // same day, or the clock went back
  days  = board ? min(3, diff(board.day, today)) : 1
  add   = min(PER_DAY * days, BANK - jobs.length)
  repeat add times: draw one (below); push { seq, jobId, day: today, since: startOf(today), base? }; seq += 1
  board.day = today
```

So a day away brings its three jobs along, up to nine in all, and three or more days away is simply a full
slate. A full slate draws nothing and says nothing about it.

**Drawing one job** for slot number `seq` (counts up for ever, starts at 1):

1. `pool` = normalized Odd Jobs that are solo, not deprecated, `minChapter <= chapterIndex`, **countable now** (4.4),
   and not already on the board. If `needsPartner(job)` the partner must have a Tender and `waitsForPartner` must be true.
2. Remove ids in `recent`. If that leaves fewer than 3, put them back oldest first until there are 3 (or none left).
3. **Variety.** A page is each run of three slots: `slot = (seq - 1) % 3`. Remove jobs whose goal kind was already drawn in
   this page. In slot 2 (the third), if the page has no *home* job yet, keep only home jobs; if it has no *trail* job
   yet, keep only trail jobs. Home kinds: `gift`, `waymark`, `errand`, `upgrade`, `craft`, `cook`, `fish`. Everything else is
   trail. Undo any removal that would leave the pool empty, latest rule first.
4. Pool still empty → stop drawing; the board keeps what it has.
5. `pickWeighted(campaign.seed, rollKey('job', memberId, seq, 'solo', 'pick'), pool)`, entries sorted by id first so the order in
   content does not matter. Append the id to `recent` (keep the last 12).

`since` is the **start of the local day of drawing**, not the moment of drawing. Anything done earlier today
already counts. This is the "it noticed" pillar; do not replace it with `now()`.

**When it runs.** On mount, when `useToday()` changes and when content becomes ready. Online: `db.update` on my board
with `topUp` as the pure function. Offline: `topUp` runs in memory for display and nothing is written. If the
document does not exist, `db.set` with `ifRev: 0`; on conflict, read again.

### 4.3 Filing and swapping

**File** (one job, online only):

1. Progress is recomputed; if it is not complete, nothing happens.
2. `receipt = await rpg.grant({ xp: XP_REWARD.oddJob, loot: [{ tableId: 'loot-odd-job', level }] }, 'job.' + memberId + '.' + seq, { to: memberId })`.
   XP goes to the party, materials to me. `level` = party level.
3. `db.update` on my board: remove the slot with that `seq`; if it was there, `filed += 1`.
4. If `receipt.duplicate` is false: the stamp ceremony (8.1), and `rpgMoments.firstTry('rpg-quests')`, which pays once ever.

If the app closes between 2 and 3, the job is still there, still ready, and filing it again returns the stored
receipt: the slot goes, nothing is paid twice, and the summary shows what was found the first time.

**Stamp all** files ready jobs one after another in display order, stops at the first error, and shows one
combined summary: total XP and summed materials of the receipts with `duplicate: false`.

**Swap for another.** Once per local day (`swapDay !== today`). Replaces the slot by a new draw with the next `seq` (rules above; the
swapped id is in `recent`, so it does not come straight back). Used up: the menu entry reads "One swap a day" and is disabled. A
job that is ready to file cannot be swapped. The system itself never replaces a job.

A job never expires, never changes on its own, and never loses progress.

### 4.4 Counting: where evidence comes from

`progress(slot, job, evidence): number` (0 to `n`) is pure. Evidence is collected once per render of the Slate by
`useEvidence(earliest)`, where `earliest` = the smallest `since` of any unfiled slot, the pair form and any unfinished
errand step. It calls `useYarn({ since: earliest, limit: 2000 })`.

**Mine** means `entry.by === memberId || entry.by === 'both'`. Entries with `at < since` never count. A run entry counts only
if it advanced: `kind !== 'run.regroup'` and `data.result` is neither `'regroup'` nor `'withdrew'`. One act may count toward
several jobs, and toward jobs on both boards when done together.

| Normalized goal | Count | Source | Countable when |
|---|---|---|---|
| `settle` `{ family? }` | foes that are Loose Ends (of that family) in the encounter | Yarn `run.untangle`, `run.knotty`, `run.snarl` of mine; `data.defId` → `EncounterDef.foes`, each checked with `index.has('looseEnd', id)` and the definition's family | always |
| `node` `{ kind? }` | 1 per run of that kind; without a kind, any `run.*` | Yarn `run.{kind}` of mine | the module that plays the kind is registered |
| `check` `{ band? }` | 1 per scene whose `data.band` is at least `band` (setback < mixed < clean < flourish); without `band`, any `data.band` | Yarn `run.scene`, `run.tieup` of mine | `rpg-story` registered |
| `kettle` | 1 per camp | Yarn `run.camp` of mine | `rpg-campfire` registered |
| `splice` | 1 per fight with a non-empty `data.splice` | Yarn battle entries of mine | always |
| `cash`, `untie` | the numbers in `data.tally` (request B1) | Yarn battle entries of mine | B1 has shipped (constant `HAS_TALLY`) |
| `gift` | 1 each | Yarn `gift.given`, `by` me | `rpg-gear` registered; needs partner |
| `waymark` | 1 each | Yarn `waymark.left`, `by` me | `rpg-expedition` registered; needs partner |
| `errand` | 1 each | Yarn `errand.back`, `by` me | `rpg-lodge` registered |
| `craft` | 1 each | receipts of kind `exchange` and `pledge` for a recipe, by me (request S1) | S1 has shipped and `rpg-gear` registered |
| `upgrade` | 1 each | receipts of kind `upgrade`, by me (request S1) | the same |
| `insync`; `fish`, `cook`, `counter` once a definition uses them (C3) | present counter value − `slot.base` | `useCounters()`: `rpg.fish`, `rpg.meals`, `rpg.insync`, or the named one | the counter exists in `useCounters()` and, for fish and cook, the module is registered |

- "Registered" = `getFeature(id)` is defined and its status is not `hidden`.
- Counter goals store `base` = the counter's value when the job is drawn. Counters belong to the pair, so either
  partner's fishing counts. They are not retroactive for the day. Offline-drawn jobs take the cached value.
- `needsPartner` is true for goals `gift`, `waymark` and `cash` with `partners`.
- **A job on a board that has become uncountable, unknown or deprecated is ready to file at once**, with the title
  "Form withdrawn" and the text "Paid anyway. Marigold was not consulted." A content change never strands a slot.
- Encounters whose definition is not loaded count as one Loose End of no family.

### 4.5 Row links

A quiet text link, only if the target module is registered. It is a convenience, not an instruction.

| Goal | Link |
|---|---|
| `settle`, `node`, `check`, `splice`, `cash`, `untie`, `kettle`, `insync` | "The trail" → `rpgLinks.expedition()` when an expedition is active, else none |
| `gift`, `upgrade`, `craft` | "The Kitbag" → `rpgLinks.gear()` |
| `errand` | "The Ropewalk" → `rpgLinks.lodge()` |
| `waymark` | "The map" → `rpgLinks.expedition()` when active |
| `fish` / `cook` | "Line Fishing" → `rpgLinks.fishing()` / "The Galley" → `rpgLinks.galley()` |

### 4.6 The pair form

One pair form is open at a time. Shown when both partners have a Tender, or when a form already exists and at least
one half is in.

**Drawing form number `n`** (starts at 1): pool = pair jobs that are countable, not deprecated, `minChapter <= chapterIndex`,
not in the document's `recent` (last 6, relaxed oldest first if the pool is empty); `pickWeighted(campaign.seed, rollKey('job', 'pair', n,
'party', 'pick'), pool sorted by id)`. `since` = start of the drawing phone's local day. Counter goals store `base`.

- First form: `db.set('rpg-quests.pair', 'now', …, { ifRev: 0 })`.
- Next form: when the present one is filed and `today > filed.day`, any phone opening the Slate replaces it by
  `db.update` guarded on `cur.n === n && cur.filed`. So there is at most one a day, and none ever gets replaced unfiled.

**Halves.** `half(member)` = progress counted for that member alone, where entries with `by: 'both'` count for each. A half is in
at `>= n`. For counter goals (which have no member) both halves are in when the counter has risen by `n`. The form is
complete when both halves are in. An untangling where both sealed plans is one act that fills both halves.

| State | Form shows | Button |
|---|---|---|
| Neither half | both lines "open" | row link (4.5) |
| Mine in | my name; the other line "open"; "Your half is in." | none |
| Theirs in | their name; "The other half is open, any time." | row link |
| Both in | both names | "Stamp it for both" |
| Filed | both names under a stamp; "Another form tomorrow." | none |

**Stamping** (either phone, online):

1. `rpg.grant({ xp: 5, loot: [{ tableId: 'loot-odd-job', level }] }, 'pairjob.' + n, { to: 'each' })`.
2. `rpgMoments.jointAct('job.' + n, 'rpg-quests')`: my half of a joint act. The kit claims my partner's half on their phone.
3. `db.update` pair: if `cur.n === n && !cur.filed`, set `filed = { day: today, at: now(), by: me }`.
4. The ceremony (8.2) here; on the other phone it plays once when `pair.filed && board.pairSeen < pair.n`, then
   `pairSeen = n` is merged into that member's own board. The stamping phone sets its own `pairSeen` too.

If step 2 or 3 is lost, the next Slate visit by either partner sees a complete unfiled form and repeats from step 1, which
is harmless. If my partner stops being a real member of the party (no Tender), a complete form still files;
an incomplete one just stays.

If the form's job leaves content, it is replaced on the next visit without a payout, unless a half was in, in which
case it counts as complete for both.

### 4.7 Side errands

**Normalized step** (`normalize.ts` maps the four authored shapes to this; table in 11.4):

```ts
type StepGoal =
  | { k: 'run'; kind: NodeKind; defId: Id; who: 'either' | 'each' | 'other' }
  | { k: 'settle'; looseEndId: Id; n: number }
  | { k: 'bring'; materialId: Id; n: number }
  | { k: 'flag'; cond: FlagCond }
  | { k: 'done' };                                         // nothing to do; ticks itself
```

- `either`: whoever goes, goes. `each`: one half per partner. `other`: offered first to the partner who did **not** do
  the nearest earlier `run` step of this errand (a "find it, then return it" errand).

**Available** ("Asking"): the owning chapter is in `reached`, every `requires` condition holds, and no
`quests/{questId}` document exists. **Active**: the document exists with state `active`. **Done**: state `done`. There is no limit on
active errands.

**Say yes** = `rpg.questStep(questId, 'start')`. `start` is a reserved step id; a pack step may not use it. Both phones tapping is
harmless: the first write stands. The errand appears on my partner's Slate without a notice.

**Steps are sequential.** The current step is the first one without an entry in `quest.steps`. `from` = `doneAt` of the
previous step (`start` for the first). A step is complete when:

| Goal | Complete when |
|---|---|
| `run`, `either` or `other` | a Yarn entry `run.{kind}` with `data.defId === defId`, advanced (4.4), `at >= from`, by anyone |
| `run`, `each` | such entries exist for **both** members (one `by: 'both'` entry is enough); or `waitsForPartner` is false and there are two such entries by anyone |
| `settle` | the Loose Ends with that id in advanced battle entries by either partner since `from` add up to `n` |
| `bring` | the step's payment has gone through (below) |
| `flag` | the condition holds |
| `done` | at once |

When the current step is complete, any phone on the Slate or the errand screen writes
`rpg.questStep(questId, stepId, { by })`, `by` = the member of the entry, or `'both'` when two members or a joint run did it. It then looks
at the next step. This works offline, since `questStep` is a plain merge that skips a step it already sees. (Two phones ticking in
the same second may both write; the later `doneAt` stands and nothing depends on which.)

A step with its own reward (`onDone` in the engine's type; no shipped pack uses it yet) is ticked online only: first
`rpg.grant(step.onDone, 'qstep.' + questId + '.' + stepId, { to: 'each' })`, then `questStep`.

**`stepAction` for `run` steps.** `rpg.openRun({ kind, defId, origin: { questId }, returnTo })`, then
`const p = rpgLinks.parse(rpgLinks.run({ id, kind })); nav.open(p.moduleId, p.rest)`. If `quest.runId` names an open run the button is "Go back in" and opens it.

- `each`: my button shows while I have no entry of my own. If my partner has the run open, I join that run; if we
  finish it together it counts for both halves, and if one of us finishes it alone the other half is still open.
  When `waitsForPartner` is false the button stays for the second half: "Do the other half with Fray".
- `other`: the partner it is offered to sees "Go". The one who did the earlier step sees "Take it with Fray" as a
  secondary button, enabled at once. There is no waiting period. With no real partner it is just "Go".
- **`settle`** opens a small untangling of its own: candidates = encounters (`index.all('encounter')`) of the errand's
  chapter that are not Snarls and hold the Loose End, fewest foes first, then id; take the first 3 and pick
  `rollInt(campaign.seed, rollKey('quest', questId, k, 'party', 'pick'), count)`, `k` = matching fights already finished in this step. `kind:
  'untangle'`. No candidate: no button, "They turn up along the trail." Settling them on the main path counts as well.
- **`bring`**: `rpg.spendMaterials({ [materialId]: n }, 'bring.' + questId + '.' + stepId)`, paid from the tapping partner's materials.
  `true` → `questStep`. `false` → "Not quite enough in the Kitbag yet." The key belongs to the errand, not to the person: if my
  partner paid a moment earlier the call is a duplicate, answers `true` and takes nothing.
  Payment and tick are two writes; if the second is lost, tapping again takes nothing and ticks the step.

**Handing in** (online, either partner, all steps ticked):

1. `receipt = await rpg.grant(bundle, 'quest.' + questId, { to: 'each', yarn: { kind: 'errand', by, chapterId, data: { questId, title } } })`, `by` = `'both'` when both
   members appear in `steps`, otherwise the one who does. The bundle is the authored one with its `xp`.
2. `rpg.questStep(questId, lastStepId, { done: true })`, which sets `state: 'done'`.
3. A `flag` named in the authored reward: `rpg.setFlag(chapterId, flag)`.
4. On the phone with `duplicate: false`: the feed line (section 7) and `RewardSummary`. If my partner already handed it
   in, I see the finished errand with its closing line.

XP: the authored value, clamped to 15 to 30; if absent, 15 for one step, 20 for two, 30 for three or more or
any `each` step. This is in addition to what each run pays by itself. It is not halved by 4.8.

**Always open.** One row in the footer when the data names it: chapter 8 tied and `chapter.unsaid.later` defined (the
two-page scene) while flag `sys-unsaid` is not 1; and `finale.latePaw` when the finale is tied and my own Tender did
not take part. Text = the scene title, no flag and no notice ever. Opens a `free` run with `key: 'open.' + sceneId`.

### 4.8 Pacing

`rpg-save` counts off-path runs per opener per local day: after six, a run opened alone pays full loot and
half XP. Runs opened while my partner is in the Adventure always pay in full. This module shows it before the tap
and never blocks: banner "Finds as usual, half XP on solo side trips until morning." Shown when `offPathToday >= 6 && !partnerHere`
(request S2). Odd Job, pair form and errand payouts are grants, not runs, and are unaffected.

Nothing on the Slate reads or spends Steps.

### 4.9 Tending

A **visit** is one short scene on an island whose line is tied. Flags are stored as quest documents, so one open run per
flag, resume and "visited for both" come from `rpg-save` as they are.

- Id: `tend.{regionId}.{sceneId}.{k}`, `k` = 1 for the first time this scene is offered, 2 for the second, and so on.
- **Up** = state `active`. If more than two are ever up (two phones with different content cached), show the two
  with the oldest `startedAt`, ties by id; the others appear as those are visited.

**Raising** runs when the Slate opens online with content ready, and again after a visit completes:

```ts
week     = day.weekKey(now())
raised   = tending quest docs with day.weekKey(startedAt) === week
room     = min(2 - up.length, 2 - raised.length)
for i in 0 until room:
  slot  = raised.length + i
  pool  = tending scenes of tied chapters, conditions hold, not up, region not the region of a flag that is up
          and, in order of preference:  never offered  ->  last visited 56 or more days ago and not `once`  ->  none
  pick  = pickWeighted(campaign.seed, rollKey('tend', week, slot, 'party', 'pick'), pool sorted by sceneId)
  await rpg.questStep('tend.' + ..., 'up')
```

If the region rule empties the pool, drop the region rule. If the pool is empty, no flag goes up; that is a normal,
quiet week. Both phones raising together compute the same ids, and `questStep` lets the first write stand.

So: at most two new flags in an ISO week, at most two up at once, and an unvisited flag simply holds its place. A flag
is never lowered by time.

**Visiting.** `rpg.openRun({ kind: 'scene', defId: sceneId, origin: { questId: id }, returnTo: rpgLinks.slate() })`. Complete when
Yarn has an advanced `run.scene` with that `defId` and `at >= startedAt`. Then:

1. If the run's receipt (`useReceipt('run.' + entry.data.runId)`) carried no materials,
   `rpg.grant({ loot: [{ tableId: 'loot-mats-mixed', level }] }, id, { to: 'each' })`. Packs that already give materials in the scene are not
   paid twice. If the receipt has not loaded, wait for it. If it has been swept, skip the grant.
2. `rpg.questStep(id, 'visit', { by, done: true })`.
3. The flag folds itself up (8.3) and the summary shows both.

`weight` missing = 10. The scene named in `chapter.unsaid.later` and the finale's late-paw scene are never raised as flags.

**Line of the day** (subtitle): index `rollInt(campaign.seed, rollKey('slate', today, 0, 'party', 'pick'), LINES.length)`, same for both partners on
the same date; when a flag is up, from the flag set; when chapter 9 is tied, from the evening set.

### 4.10 Far Lines (release 2)

Repeatable, seeded expeditions at the party's level, played in `rpg-expedition`.

- **Opens** when `ch3` is tied **and** at least four `fair` conditions are readable. The twelve conditions ship in the
  chapter 9 pack; request D1 moves them to core. Until then, the Slate may call `loadChapter('ch9')` for its
  `conditions` only and shows nothing else from it. If that is not available, Far Lines opens after the finale.
- **Offers:** three per ISO week, the same on both phones. Slot 0: one fair condition. Slot 1: one foul. Slot 2:
  one fair and one foul. Conditions: `pickWeighted(seed, rollKey('far', week, slot, 'offer', 'pick', i), list)`, no condition twice in a week.
  Region: from tied chapters, `rollKey('far', week, slot, 'region', 'pick')`, no region twice while there are enough.
- **Length:** the player picks Short (5 rows) or Long (9 rows) on the card, with "about 25 minutes" or "about 45 minutes"
  of play in total. Rows, condition ids and level are stored on the expedition when it is created and never rolled again.
- **One at a time** (`campaign.farExpeditionId`). Either partner sets out; both then see "Go back to it" →
  `rpgLinks.expedition(id)`. "Wind it in" (with `confirmDialog`: "What you found stays found.") calls `rpg.leaveExpedition`.
- No Steps, ever. Pools: `region.rules.far` when present, otherwise the region's story pools.
- **Rewards:** the usual node loot, plus at the end the condition's `reward.finaleTableId`; materials, never better gear
  odds than the main path at the same level. First finish under each condition adds one pennant (12 in all) to the
  bunting on the Slate, drawn here, read from `expedition` documents with status `done`. Pair Knack re-picks after level 30 wait
  for support in `rpg-save`.
- Presentation card: region backdrop strip, condition name, icon, blurb, two length chips, "Set out".

### 4.11 Old Knots (release 2)

Every settled Snarl (`run.snarl` in the Yarn with result `settled`) is listed at `/knots` with its `SnarlCenter` and "Once more, for old
times' sake". It opens the same encounter at party level through `rpg.openRun({ kind: 'knotty', defId, origin: { free: true }, key: 'knot.' + defId + '.' + k,
returnTo })`, `k` = finished rematches + 1. Kind `knotty` pays 20 XP instead of 60, so nobody is drawn into grinding one, and
does not repeat the first-settle story. The tuning is the pair's present setting; the card shows it and links to the
hub's settings. No best time, no turn count to beat.

### 4.12 The Weekly Sandbar (release 2, first in line)

One sandbar per ISO week with six mounds. Each partner digs one mound, once a week. What is under each mound is fixed by
the week: three hold a `loot-sandbar` roll, two hold a `loot-mats-mixed` roll, one holds a note from Barnaby and a mixed roll. Order =
`shuffled(stream(campaign.seed, rollKey('sandbar', week, 0, 'party', 'pick')), CONTENTS)`. Digging: `rpg.grant(bundle, 'sandbar.' + week + '.' + memberId, { to: 'each' })`, so both
partners always get what either finds. The dug mounds show whose paw it was, and all six are shown open once both have dug. Line:
"Last week's is not lost, just different." No bonus for a week in a row, no note about one without a dig.

### 4.13 Edge cases

| Case | Rule |
|---|---|
| Two of my devices top up or file at once | `db.update` serializes; the draw is a pure function of the board, so the second changes nothing |
| Clock or time zone moves back | `diff <= 0`: no draw until the day passes `board.day` |
| Time zone moves forward | At most one extra day of three jobs, still capped at nine |
| Local midnight while the Slate is open | `useToday()` changes; new jobs chalk in below the old ones |
| Board full and all nine ready | "Stamp all 9"; tomorrow brings three |
| Party level rises during Stamp all | Each grant uses the level at its call; the level ceremony is the kit's |
| `grant` answers `offline` or `stale` | Row stays; toast `rpgErrorLine(reason)`; nothing half-done to clean up |
| Errand run ends in a regroup | The step stays current; the button is "Go" again; no text about it |
| Errand definition gone from content | Active: row "This one is being rewritten." with no button; hidden from "Asking"; the document is left alone. If it returns, it resumes |
| A step added to an errand already done | `state: 'done'` stands |
| A step removed while active | The remaining steps decide; if all are ticked, "Hand it in" |
| Chapter unties | Cannot happen |
| Campaign document newer than this client | `RpgGate` shows the update notice |
| `rpg-story` not registered | Scene steps and visits show "The storyteller is still unpacking." and no button. Odd Jobs work |

---

## 5. Data model

### 5.1 Owned here

| Collection | Id | Visibility | Writes | Size |
|---|---|---|---|---|
| `rpg-quests.board` | `{memberId}` | shared, written by its owner only | `db.set` with `ifRev: 0` to create; `db.update` for draw, file, swap; `db.merge` for `pairSeen`, `doodle`, `hint` | about 1 KB, at most 2 KB |
| `rpg-quests.pair` | `now` | shared | compare-and-set only | under 400 B |

```ts
interface JobSlot { seq: number; jobId: Id; day: DayKey; since: number; base?: number }
interface BoardDoc {
  v: 1; memberId: MemberId;
  day: DayKey;                 // the day it was last topped up
  seq: number;                 // the next slot number; starts at 1
  jobs: JobSlot[];             // unfiled, at most 9, seq ascending
  recent: Id[];                // last 12 drawn ids
  filed: number;               // lifetime; shown only as a sum of both partners
  swapDay?: DayKey;
  pairSeen: number;            // the last pair form whose stamp I have watched
  hint: number;                // 0..2, times the first-visit hint has been shown
  doodle?: { id: Id; at: number } | null;
}
interface PairDoc {
  v: 1; n: number;             // form number, from 1
  jobId: Id; since: number; base?: number;
  recent: Id[];                // last 6 ids
  filed?: { day: DayKey; at: number; by: MemberId } | null;
}
```

A document with `v` greater than 1 is read-only and the screen shows `RpgNotice kind="needs-update"`. `seq` is in the grant key, so it is never reset; if a board
is ever missing while receipts exist, start `seq` at `1 + Math.floor(now() / 1000)`, which cannot repeat an old key. (A board is
"missing while receipts exist" when `receipts/grant.job.{memberId}.1` exists.)

No private documents: nothing here is a secret. No sealed picks, no channel, no ephemeral messages.
Device-local preference: `rpg-quests.partnerOpen` (the fold in block 7).

### 5.2 Shared contract (for `rpg-hub`; read-only)

Declared as a shared contract under PLATFORM section 5. Readers never write it.

- **Flags up:** `useQuests()` filtered by `id.startsWith('tend.') && state === 'active'`, oldest two by `startedAt`. `regionId` is the second dot-separated
  part of the id. Every `useQuests()` reader treats ids starting with `tend.` as visits, not errands.
- **My open Odd Jobs:** `rpg-quests.board/{me}.jobs`, titles from `index.get('oddJob', jobId)`; skip ids that are unknown.
- **New chalk:** if the board is missing or `board.day` is before today, there are jobs nobody has drawn yet. The hub then shows one
  item `{ id: 'fresh', title: 'fresh chalk on the Slate' }` first in its list. That covers a new day and a new week, since
  opening the Slate draws jobs and raises flags.

### 5.3 Read and changed through `rpg-save`

| Data | Read with | Changed with |
|---|---|---|
| `quests/*` | `useQuests()`, `useQuest(id)` | `rpg.questStep`, `rpg.openRun` |
| `yarn/*` | `useYarn` | the `yarn` option of `rpg.grant` |
| `receipts/run.*` | `useReceipt` | by the kit |
| `mats/*` | `useMaterials()` | `rpg.spendMaterials`, `rpg.grant` |
| `flags/{chapterId}` | `useFlags` | `rpg.setFlag` (errand reward flags only) |
| counters, party, campaign, settings | `useCounters`, `useParty`, `useCampaign` | never |

### 5.4 Volume and retention

About 3 board writes a day per partner and 1 pair write. Quest documents: at most 104 visits a year plus about 45
errands in all, each under 600 B, kept for the folder. No sweep.

---

## 6. Content needed

Odd Jobs (40), errands, scenes, Tending and conditions are written by `rpg-content` and the packs. This module
writes the Slate's own voice: Marigold's handwriting, short, dry, warm. Every string is in `strings.ts`, passes
`lintTemplate`, and stays inside: title 28, button 18, toast 60, desc 90.

| Set | Count | Where |
|---|---|---|
| 6.1 Line of the day | 40 any, 12 flag, 10 evening | subtitle |
| 6.2 Stamp lines | 20 | after filing |
| 6.3 Pair stamp lines | 12 | after stamping a pair form |
| 6.4 Doodles | 16 drawings with names | margin |
| 6.5 Closing and feed lines | 10 generic closings, 8 feed templates | errand done |
| 6.6 Flag lines | 12 generic, plus 1 per region (10) | flag card and digest |

Rules for all of them: no line mentions time since anything, what is not done, or who did it. No partner pronouns.
The Slate may be rude about paperwork, biscuits, weather and itself; never about a player.

### 6.1 Line of the day (examples)

1. "Three jobs. None of them is the ferry."
2. "Written in chalk, so do not lean."
3. "Anything already ticked was you."
4. "Form 9-C covers all of this. Nobody has Form 9-C."
5. "Low tide at some point. High tide at another."
6. "The biscuit audit is ongoing."
7. "Small things. That is the whole method."
8. Flag: "There is a flag up. It is waving at you in particular."
9. Evening: "Every line lit. The chalk still works."

### 6.2 Stamp lines (examples)

1. "Filed. In a drawer. With the others."
2. "Received, stamped, admired briefly."
3. "That one was real work. I checked."
4. "Filed under Done, which is a nice drawer."
5. "Form accepted. The pen was not returned."
6. "Marigold nodded. Do not tell anyone."

### 6.3 Pair stamp lines (examples)

1. "Two signatures. The form looks better for it."
2. "Both halves received. They fit, which saves glue."
3. "Signed twice. This is legally a duet."
4. "{a} and {b}. In that order, and also the other one."
5. "Countersigned. The chalk is showing off."

### 6.4 Doodles (names; 16 line drawings, 24 by 24 grid, one stroke color)

otter in a hat · single sock · kettle with steam · small wave · biscuit with a bite · ladder · crooked star · paw print ·
knot shaped like a heart · snail in no hurry · lighthouse · letter with wings · two mugs · umbrella · sleeping Fray · a
very small boat.

### 6.5 Closings and feed (examples)

Closings, used when the errand has none of its own (the giver says it):

1. "Well. That is that, and better than it was."
2. "I would have managed. It would not have been as nice."
3. "Thank you. I have written it down so I cannot deny it."
4. "Off you go. There would be biscuits, if there were biscuits."

Feed: "“{title}” is settled at {region}. {a} and {b} did it in halves." (`by: 'both'`) · "“{title}” is settled at {region}. Everyone
is pleased and one person admits it." (otherwise)

### 6.6 Flag lines (examples)

1. Generic: "Something nice happened. They would like to show you."
2. Generic: "No hurry. It is a very patient flag."
3. Pebble Harbor: "The harbor has a flag up. It may be about the ladder."
4. Greenhush: "A flag over the kelp. It has been pruned to a point."
5. Tin Whistle Cliffs: "A flag on the cliffs, sent first class."
6. Digest: "{region} has a flag up on the Slate. It keeps."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** Party XP and materials only through `rpg.grant`; platform rewards only through `rpgMoments`.

| Moment | Pays | Key |
|---|---|---|
| Odd Job filed | 5 party XP; one `loot-odd-job` roll to the filer | `job.{memberId}.{seq}` |
| Pair form stamped | 5 party XP; one `loot-odd-job` roll each; a joint act (a Pearl half each) | `pairjob.{n}`; joint `job.{n}` |
| Errand handed in | authored bundle to both, XP 15 to 30 | `quest.{questId}` |
| Visit | scene XP (8) from the run; materials to both, from the scene or 4.9 | `run.{runId}`; `tend.…` |
| First job ever filed | `firstTry('rpg-quests')` | by the kit |

Keys are at most 64 characters: a member id is at most 36, a quest id at most 40, a step id at most 16. A unit test
checks the shipped packs. Scene Shells (`quest.scene`) are requested by the playing feature, not here. Nothing on the
Slate costs Shells or Pearls.

**Notices.** One kind only: when raising flags, the raising phone calls once
`rpgMoments.tell('flag-up', { link: rpgLinks.slate(), line })` for its partner (class `app`: the daily digest, never an instant push; the constant link makes
repeats collapse). None for jobs, halves, errands, doodles or anything not yet done. The pair form sends nothing when a
half goes in: it is seen on the next visit.

**Feed.** One line per errand handed in: `rpgMoments.post('errand', line, { weight: 1, dedupeKey: 'rpg.side.' + questId, link: '/f/rpg-quests/e/' + questId })`.
Nothing for jobs, visits or pair forms.

**Yarn.** `errand { questId, title }`, written inside the hand-in grant. Visits already have the kit's `run.scene` entry.

**Stats.** "We" numbers only, derived, not stored twice: forms filed (3.4), errands settled (quest documents that are done), visits.
Shown only in the folder. Release 2 adds Far Lines walked (`campaign.farCount` minus those left). No per-partner number is shown anywhere.

**Hub.** No `todayItem` and no home widget: `rpg-hub` supplies those for the whole Adventure from 5.2.

---

## 8. Juice and delight

### 8.1 The stamp (650 ms, tap to skip)

1. 0 ms: the tick box draws its chalk tick if not yet seen (180 ms), silently.
2. 180 ms: a wooden stamp drops from the top right, scales 1.3 to 1, 4 degrees of tilt fixed by `seq`. At 300 ms contact: the row squashes 4
   percent, "FILED" in ink, 10 chalk specks fall, platform sound `place`, `haptics.medium()`.
3. 420 ms: "+5 XP" and the material icon hop to the header; the row folds up and the list closes (220 ms).
4. A stamp line (6.2) replaces the subtitle for 4 s.

Stamp all: the same per row, 160 ms apart, at most 9; one summary at the end.

### 8.2 The pair form (1.6 s)

The second signature writes itself, the two names' tails run together into one small knot, then the stamp lands and
`celebrate('stars')` fires once. Line from 6.3. Plays once per phone. "Skip" from the start.

### 8.3 Small moments

- **Chalking in.** New jobs write themselves left to right with a mask, 240 ms each, 120 ms apart; older rows are just there.
  A job already complete draws its tick last, with a soft two-note chime: the "it noticed" moment.
- **The flag** sways 3 degrees over 3 s. After a visit it lowers, folds in two and slides under the slate.
- **Errand rope:** finishing a step pulls its loop tight with `rpgSfx.knot()`.
- **The margin.** My partner's new doodle draws itself once, the first time I see it.
- **Fray** (`FrayMascot` 32 px) sits on the slate's ledge: asleep when all is filed, head tilted when a job is ready, holding the
  chalk while jobs are being drawn.
- **Tapping empty slate** leaves a small chalk smudge for two seconds. It does nothing else.
- **Every fiftieth form** between the two of you: Marigold's line is "That is fifty. I have opened a second drawer." (then third, and so on).
  No reward and no counting toward it on screen.

---

## 9. Accessibility and settings

- Slate look: chalk on a dark panel in both themes, using tokens for the text and a surface pair that meets 4.5 to 1.
  The chalk texture is decoration behind solid text. The font is the app's own; no handwriting font for sentences.
- Ticks, halves and steps are always text as well ("Ready to file", "Your half is in", "Step 2 of 3"). Nothing depends
  on color, tilt or handwriting.
- Rows are list items; the title, text and progress read as one sentence. Buttons carry the job name
  ("File: Return One Sock"). Targets at least 44 px. The overflow menu is a real button.
- After filing, focus moves to the next row's button, or to the section title. A polite live region says "Filed. 5 XP and one
  spare line." Stamp all announces only the total.
- Reduced motion: no drop, squash, sway or drawing; states cross-fade in at most 200 ms; no `celebrate`.
- Sound and haptics follow the platform's switches. Quick reveals (`rpg-ui`) skips 8.1 and 8.2 to their last frame.
- Text at 200 percent wraps; no horizontal scroll at 360 px.
- No settings of its own. The flag notice is switched off with the hub's notice switches; doodles have no switch
  because they make no sound and send nothing.

---

## 10. Acceptance checklist

1. Before chapter 0 is tied, `/f/rpg-quests` shows the closed state and a way back; after, it opens with three jobs.
2. My three jobs differ from my partner's, are the same on all my devices, and are the same whether drawn online or
   offline.
3. Opening after one, two, three and thirty days adds 3, 6, 9 and 9 jobs, never past nine unfiled, and no text
   mentions the gap.
4. A job drawn in the evening counts what I did that morning and nothing from the day before.
5. A fight played by both partners counts on both boards; a solo fight counts only on the player's.
6. Each page of three has at least one home and one trail job when both kinds are available, and no goal kind twice.
7. Filing pays 5 party XP once and materials to the filer once: double tap, two devices, and a restart between payment and
   board update all end with one payout and no job left behind.
8. Goals whose module or data source is absent are never drawn; a job whose definition disappears can be filed at once.
9. One swap a day; the swapped job does not return within the next twelve draws unless the pool is too small.
10. The pair form accepts halves in either order, any time apart; stamping pays both partners once and each gets one Pearl
    half (the partner's is claimed by the kit on their own phone); the next form appears no earlier than the next local day; two phones stamping together file one form.
11. An errand can be begun by either partner, is then active for both, and each step type of 4.7 completes from save data alone,
    including after the app was closed during the run.
12. An `each` step needs one entry from each partner, and can be completed alone with two when `waitsForPartner` is false.
13. A "return it" step is offered to the other partner first, and the finder can take it with Fray at once.
14. Two taps by two partners on a `bring` step take materials from one of them only.
15. After chapter 0 is tied a flag goes up within the same visit; never more than two are up or two raised in an ISO week; an
    unvisited flag is still there after eight simulated weeks; a visit by one partner clears it for both and pays both.
16. Raising a flag sends the partner at most one digest line; no other notice is sent by this module.
17. With six solo off-path runs today the half-XP line shows before the next one; with my partner present it does not.
18. The hub's reading contract (5.2) holds: a test reads only the documented fields and gets my jobs, flags and the new-chalk
    item.
19. No screen shows per-partner totals, a countdown, an age or a word on the banned list (`strings.test.ts` lints every string).
20. Offline everything renders, the four online actions are disabled under one line, and nothing is queued.
21. 360 px in both themes with no horizontal scroll; reduced motion removes all movement; all controls have names.
22. **Two-phone scenario** (`e2e.play.mjs`): both phones seed (11.6). A opens the Slate, finds one job already ticked and stamps it; B
    sees the party XP rise. A leaves a doodle; B sees it. A says yes to the two-step errand and does the first step; B
    finds it under "On the go", offered to B, plays the second step and hands it in; A sees it settled in the folder. A
    does a half of the pair form, B the other half and stamps it; both see both names and the stamp. B visits a flag; it is
    gone on A. Screenshots of the Slate, errand, stamped pair form and folder from both phones.

---

## 11. Build notes

### 11.1 Files

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | `id: 'rpg-quests'`, `title: 'The Slate'`, `tagline: 'Odd Jobs and flags up'`, `icon: '🪧'`, `load`, `listed: false`, `needsPartner: false`, `shelf: 'adventure'`, `models: ['shared-state', 'coop']`, `minutes: [1, 10]`, `soloPlay: 'full'`, `offlineSolo: false`, `order: 50`, `status: 'ready'` | 25 |
| `App.tsx` | gate, content, routes, `SlateContext` | 110 |
| `Slate.tsx` | the main screen and its blocks | 190 |
| `JobRow.tsx`, `Stamp.tsx`, `PairForm.tsx` | rows, stamp, pair form and ceremony | 260 |
| `Errand.tsx` | 3.2 | 150 |
| `Margin.tsx`, `doodles.tsx`, `Folder.tsx` | picker, 16 inline drawings, folder | 200 |
| `normalize.ts` | authored shapes → `Job`, `Errand`, `Visit`; the only file that knows pack shapes | 130 |
| `draw.ts` | `topUp`, `drawJob`, `swap`, `drawPair` (pure) | 110 |
| `evidence.ts` | `progress`, `half`, `countable`, `needsPartner` (pure) and `useEvidence` | 130 |
| `errands.ts` | `available`, `currentStep`, `stepComplete`, `stepAction`, `pickEncounter` (pure) | 130 |
| `tending.ts` | `flagsUp`, `raise` (pure plan), ids | 70 |
| `actions.ts` | file, stamp, begin, open, hand in, sync steps, raise | 130 |
| `strings.ts` | every string | 160 |
| `dev.tsx`, `README.md`, `e2e.play.mjs`, `*.test.ts` | per the platform contract | — |

Build order: `normalize`, `draw`, `evidence` with tests → Slate with Odd Jobs and the stamp → errands → Tending → pair form →
margin and folder. If time runs short cut the folder first, then the margin. Jobs, errands and Tending are the must-haves.

### 11.2 Pure units that need tests

- `topUp`: first day; 1, 2, 3 and 30 days; full board; clock back; empty pool; idempotent on the same day.
- `drawJob`: stable for a key, independent of content order; `recent` relaxation; the page rule and its undo; 2,000 seeded
  draws give every job of the fixture pool at least once.
- `progress`: one test per goal row in 4.4, `by` mine / theirs / both, `since` boundary, regroup ignored, unknown encounter.
- `half` and completeness, including one joint entry filling both halves and counter goals.
- `normalize`: one fixture per authored shape in 11.4 gives the same `Errand`; unknown goals give an uncountable job, never a throw.
- `currentStep` / `stepComplete`: the same `defId` in two steps; `each` with one partner; Fray; `settle` across several fights.
- `raise`: at most two up and two a week, region rule, 56-day rule, `once`, both phones equal, empty pool.
- `stepAction`: the full table of 3.2.
- Keys: length and character set for all shipped quest, step and scene ids.
- `strings.test.ts`: `lintTemplate`, counts from section 6, length limits.
- Two-client tests with `createFakeServer`: both stamp the pair form; both hand in; both pay a `bring` step; both raise flags;
  restart between grant and board update.

### 11.3 Time

`useToday()` for the day, `day.weekKey(now())` for the week, `now()` from `@/core/sdk` for timestamps, `day.startOf(today)` for `since`. No
intervals or timers. All pure functions take `today`, `week` and `now` as arguments.

### 11.4 Contract gaps, requests and fallbacks

File each as `docs/requests/rpg-quests--<topic>.md` at build time if it is still open.

**Shapes mapped by `normalize.ts`.** The engine's published types (its 3.12) are the contract, and packs are compiled against
them. Build and test the rows marked **engine** first. The others are a tolerant reading of what the pack specs still
say; add one only if the shipped pack really has that shape.

| Thing | Shape | Mapped to |
|---|---|---|
| Odd Job | **engine** (same as content): `{ title, text, pair, weight, minChapter, n, goal: { k, … } }` | as is |
| | Deeps: `goal: { counter, n, regionId? }`, `reward` | `counter`; `minChapter` = the pack's chapter; one with a `regionId` is uncountable in v1 and never drawn |
| | rewards on the definition | ignored: every Odd Job pays the same (section 7) |
| Errand step | **engine**: `goal.k` `run`, `flag`, `settle`, `collect`, `both { act }`, with `by: 'either' \| 'each' \| 'a' \| 'b'` | `run` with `who` from `by` (letters as in the Deeps row; no `by` → `either`), `flag`, `settle`, `bring`; `both` → `run` each when `act` is a scene id, else `done` |
| | Shallows `goal.k`: `scene`, `both`, `settle`, `bring` | `run` either, `run` each, `settle`, `bring` |
| | Midwaters: `sceneId`, `by: 'either' \| 'each'` | `run` with that `who` |
| | Deeps: `by: 'a' \| 'b' \| 'either' \| 'both'`, `run?` | first lettered step → `either`; a later step with the other letter → `other`; `both` → `each`; no `run` → `done` |
| Errand reward | **engine** `give: Bundle`; also `xp` + `bundle`; `rewards.{xp,bundle,flag}`; `reward` | one Bundle; `loot: 'id'` → `[{ tableId: 'id', level }]` |
| Tending | **engine**: `index.all('tending')`, `TendingDef { id, chapterId, sceneId, weight, once?, requires? }`; also Midwaters `chapter.tendingSceneIds`; Deeps `chapter.tending[]` with `if` | `{ sceneId, chapterId, regionId, weight, once, requires }` |

Which errands belong to a chapter: `chapter.questIds` if present, else `index.all('quest')` by `chapterId`, else by the pack's id prefix.

| # | To | Request | Fallback |
|---|---|---|---|
| B1 | `rpg-battle` | Add `tally: 'c{cashes}u{unties}'` to the Yarn data of a finished fight (it already holds both numbers; the entry stays within 8 keys) | `HAS_TALLY = false`: `cash` and `untie` jobs are not drawn |
| S1 | `rpg-save` | `useReceipts({ kinds, since, by }): { kind, at }[]` for `upgrade`, `exchange` and `pledge`, with a marker that tells a craft from cooking | `craft` and `upgrade` jobs are not drawn |
| S2 | `rpg-save` | `useSteps().offPathToday: number` | No line in advance; after a run with `xpPct` 50 (`useRun`) the banner shows for the rest of the day |
| S3 | `rpg-save` | List `errand` (data `questId`, `title`) in `YARN_KINDS`; treat `start`, `up`, `visit` as ordinary step ids | The entry is accepted anyway; `rpg-chronicle` has lines for it |
| S4 | `rpg-save`, `rpg-engine` (release 2) | `startExpedition` for `kind: 'far'` takes `rows: 5 \| 9` and `conditionIds`, stored on the document | Far Lines stays closed |
| S5 | `rpg-save` (later) | Counters `rpg.jobs`, `rpg.sideErrands`, `rpg.visits`, for the platform's milestones | Numbers stay derived and local to the folder |
| C1 | packs | **Settled:** the engine has kind `'tending'` and `ChapterPack.tending`. Packs fill it | The adapter |
| C2 | `rpg-content` | `loot-odd-job` gives one or two common materials and never an item, since up to six are filed a day | Whatever ships |
| C3 | `rpg-engine`, `rpg-content` | Neither goal union has fishing or cooking, though both briefs want them on the Slate. Add `{ k: 'fish' }` and `{ k: 'cook' }` (`n` stays beside `goal`) and two or three jobs of each | No such jobs are drawn; the counting rows in 4.4 are ready |
| D1 | `rpg-pack-deeps`, `rpg-content` (release 2) | Far Lines conditions move to core | 4.10 |
| H1 | `rpg-hub` | `useSlateItems()` follows 5.2, including the new-chalk item | The hub shows stored jobs and flags only |
| T1 | `rpg-story` | Write `band` in the Yarn data of scenes with a check; for `each` scenes hide the option already taken | `check` jobs only count entries that have it |

Two places where the brief and the packs disagree, settled here:

- The brief opens **Far Lines** from chapter 3; the Deeps pack says after the finale, because the conditions ship there. The
  brief stands and D1 makes it possible; until then they open when the data is readable.
- `rpg-content` says a **pair job** needs "at least one count from each partner". Here each half is `n` counts. They agree for `n = 1`;
  pair jobs with a larger `n` ask that of each.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| `questStep` and quest runs are "may follow" work in `rpg-save` | Odd Jobs need only `grant` and the Yarn: build them first. Use `status: 'beta'` until quest runs are live |
| Odd Jobs feel like chores | Retroactive counting, no reminders, a swap, jobs that fall out of ordinary play. Marigold never asks |
| Yarn grows and evidence gets slow | Only entries since `earliest` are read, memoized by Yarn length and board revision; ticked steps are stored and never recounted |
| An old unfiled job keeps `earliest` far back | Same bound: a year is about 1,100 entries; measure once with the kit's `yearOfPlay` fixture |
| Counting a fight by its definition, not by what was settled | A finished fight has settled everything in it; the difference is invisible in play |
| Both halves of an `each` step taken in one shared run show only one end of the scene | Accepted: they did it together. The other end is in the pack's closing line |
| Content packs land late | Everything but errands and Tending runs on core; those blocks are simply absent |

### 11.6 Development routes (inside `import.meta.env.DEV`, absent from production)

- `/dev/seed`: creates the campaign and this member's Tender from `fixtures` if missing, ties `ch0`, writes one solo
  `run.untangle` for this member (so one `settle` job is already complete) and puts fixture content `fx0` in reach: its two Odd Jobs (one
  marked as pair here), its two-step errand and one Tending entry that points at an `fx0` scene.
- `/dev/finish/:runId`: calls `rpg.finishRun` with result `cleared` and an empty bundle, then goes to `returnTo`. Lets the scenario run
  before `rpg-story` exists; the scenario prefers the real scene screen when it is registered.
- `/dev/day/:n`: shifts the `today` and `week` passed to the pure functions by `n` days for this tab.

### 11.7 v1 and later

**v1:** the Slate with Odd Jobs (draw, rollover, counting, file, stamp all, swap), side errands with all step kinds, Tending with
the digest line, the pair form, the margin doodle, the folder, the hub contract, all states, development routes and the
two-phone scenario.

**Later, in this order:**

1. The Weekly Sandbar (4.12): small, and the source of some ember salt.
2. Old Knots (4.11).
3. Far Lines with bunting (4.10), after S4 and D1.
4. Pair Knack re-picks past level 30; region-bound Odd Jobs from the Deeps pack.
5. An errand told as a two-page keepsake: both halves side by side, for the folder.
6. Answering a doodle with a doodle: two margins that meet in the middle once both are drawn.

### 11.8 Changes

1. The engine's published Odd Job, quest and Tending types are the contract for `normalize.ts`; the older engine shape
   (`runs`, `tag`, `camp`) is dropped (11.4).
2. Steps may carry `onDone` (4.7).
3. `fish`, `cook` and `counter` goals are ready but not drawn until C3 lands.
