# rpg-campfire — Kettle Stops (camp scenes)

Kind: feature · Size: M · Priority: 1 · Build wave: 2
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui`
Code: `src/features/rpg-campfire/` · Route: `/f/rpg-campfire` · Collections: `rpg-campfire.*`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray,
Tether, Paws, Grit, the Yarn, Kettle ...) is fixed by the overview, section 2.2. Kit calls use the signatures of
`rpg-save.md`, `rpg-content.md`, `rpg-ui.md`, `rpg-art-world.md` and `rpg-engine.md`. Anything this module needs
that a sibling has not published is listed in 11.4 **with a fallback**, so the build never waits.

---

## 1. Summary and fantasy

Halfway through every expedition the boats tie up, somebody lights a fire, and the Kettle starts muttering. Each
hero does one useful thing, and the two things turn into a third thing with a name ("Picnic with a View"). The
heroes bicker fondly for a few lines. Then the Kettle whistles and asks one question, not of the heroes but of the
two people holding the phones. Both answer without seeing the other, and the lid lifts for both at once.

It is a scene, not a menu, it takes 60 to 150 seconds, and it is optional every time: "Bank the fire" is on screen
from the first second and costs nothing.

**First thirty seconds.** The fire crackles, both heroes are sitting in their usual places, and one dry line sets the
scene. You tap Cook, your partner has picked Tell a tale, and the camp announces **A Proper Feast**. You now want to
know what the other fourteen are.

**After a month.** The question is what lasts: about 120 opening questions in eight forms, plus the region packs',
none repeated until all are used, and a drawer of kept evenings in both your handwriting. Around it, fifteen named
camp results to find, banter that changes with region and Temperaments, and, much later, old questions returning to
ask whether anything has changed.

---

## 2. Modes and two-player model

Model: **asynchronous co-op with a simultaneous reveal.** No timer, turn order or host. Each phone walks through the
scene at its own pace; the facts are shared documents. "Here" below means the partner's presence is online and its
`rpgRun` equals this run id (set by `useRun`; this module never calls `setPresence`).

| Moment | Both here | Partner elsewhere, away or offline |
|---|---|---|
| Settle | Same vignette, both heroes at the fire. | Same vignette. Fray keeps the other hero's bedroll warm (`CampScene.frayHolds`). |
| Camp actions | Each picks and seals; both flip together. | My pick settles the camp at once. Their hero acts by stance (4.3). If they arrive before the fire is banked they may change it. |
| Banter | Same lines, each phone at its own reading pace. | Same lines; they can read them later at the same link. |
| Kettle | Both answer; the lid lifts on both phones. | I seal and move on. My answer waits for as long as it likes. Nothing in the game depends on it. |
| Bank the fire | First tap finishes the run for both. The other phone is not pushed out of what it is doing. | Same. The night stays open at its link for a late answer. |

- **Finishing is separate from answering.** `rpg.finishRun` moves the expedition on. The night and its answers live in
  this module's own collections because `rpg-save` sweeps a run's seals when the run finishes and other untouched seals
  after 30 days, while a partner's half may arrive much later.
- **Privacy.** Sparks and Embers use the courtesy seal (overview R4): an ordinary synced document the interface refuses
  to show early. Unsent drafts are private documents. Deep Coals (later) uses the SDK's `sealed` option, so the server
  withholds the text.
- **Realtime.** Presence only. No channel.
- **No partner on the Raft, or a partner with no Tender yet** (`useParty().fray`): Fray sits in the second place and
  acts as stance `steady`. The Kettle still asks, from forms that work alone (4.5). The answer waits for whoever joins.
  No Pearls are paid for Fray's half.
- **Offline.** Reading, drafting and sealing an answer work offline. Creating the night, settling the camp and banking
  the fire need the server. The per-step behaviour is in 3 and 4.9.

---

## 3. Screens and flows

Every route is wrapped in `RpgGate` (`whenNone` = a card linking to `rpgLinks.hub()`) and drawn in `RpgScreen` with the
night's `regionId`. Every string comes from `strings.ts` through `fmt`.

| Route | Screen |
|---|---|
| `/r/:runId` | The camp. The target of `rpgLinks.run({ kind: 'camp' })`. Also the permanent address of that night. |
| `/evening/:runId` | Kettle only, after a Mooring Festival. `rpg-story` links here from its last beat ("Stay for the Kettle"). |
| `/` | The Kettle shelf: open questions, kept evenings, the camp book. |
| `/night/:runId` | One kept evening, with hide and show again. Linked from the shelf and from `rpg-chronicle`. |

### 3.1 The camp (`/r/:runId`)

One screen in five stages: `settle → actions → outcome → kettle → banked`. The stage is local to the phone. On load it
is derived, never stored:

```
run done and no unread Kettle business                       -> banked
night.camp exists and (banter read on this phone or run done) -> kettle
night.camp exists                                             -> outcome
otherwise                                                     -> settle
```

"Unread Kettle business" = I have not answered, or both answers are in and my answer has no `seenAt`. "Banter read on
this phone" is a session-memory set of run ids; after a reload the banter simply shows again.

Fixed layout, 360 px up: `CampScene` on top (max height 38 vh, shrinks to 24 vh when the keyboard is open), the stage
panel below, and a footer that always contains **Bank the fire** as a quiet button until the last stage, where it
becomes the primary one. The header holds the region name, `TetherMeter` and back (`run.returnTo`). Leaving with back
never finishes the run.

**Settle.** Purpose: arrive. Vignette line (typewriter if `useRpgUiPrefs().typewriter`), kettle art `cold`. One button,
"Sit down". Tapping anywhere on the panel completes the typing. If an older night has a sealed partner answer and none
of mine, a small link under the vignette reads "An earlier Kettle still has something under its lid" and opens the
newest such night. One link at most, with no count.

**Actions.** Purpose: choose one of five. Five full-width rows (icon, name, one-line effect; min height 56 px), a
radio group. The effect line comes from the live state: if Tether is full the Tale row says what it becomes (4.4).
Selecting a row and tapping "That's my job tonight" seals it.
- Both here: `SealedPairPanel` with `what="pick"` and `revealStyle="kettle"`. If my partner is here and has not picked,
  a quiet button "Let {partnerHero} decide alone" appears after 20 s; it settles the camp with their stance. No
  countdown is drawn.
- Partner not here: no panel, straight to the outcome.
- I may take my pick back until the camp is settled.

**Outcome.** The two actions slide together, the combo name lands as a title, then a result line, then one effect chip
per thing gained ("+1 Tether", "Paws back to 3"). When a side was chosen by stance a small tag says "{hero}'s usual
job". Below, banter plays through `SceneFrame`, one tap per line, with Skip. When the banter ends the button is "See
what the Kettle wants". A combo found for the first time gets a "New in the camp book" chip.

If my own side was settled by stance and the run is still open, a link "I'd rather do something else" returns me to
Actions once (4.3).

**Kettle.** Purpose: one question for two people. Kettle art `whistling`. Contents in order: a whistle line, the prompt
as a heading, the input for its form (4.6), then three equal-weight controls: **Seal it**, **Ask something else**
(hidden once anyone has sealed or after two swaps) and **Pass the kettle**.
- After sealing: my answer on my side, a lid on theirs. "It'll keep. The lid lifts when you both have one in." "Take it
  back out" is available until their answer is in. If the partner is not here, one opt-in button: "Tell {partner} there's an
  answer in". It sends one notice, then reads "Told" and is disabled for good on this night.
- When both are in: `SealedPairPanel` plays the kettle reveal. Then **Keep this evening** and **Let it burn down**,
  neither preselected, plus "Talk it over", which opens `us-chat` through `nav.open('us-chat', '/')`; the link is
  hidden if the module is not registered. Nothing is prefilled or sent.
- Passing goes to Bank the fire. Neither phone records or shows that anybody passed.

**Banked.** The embers glow and the art switches to `cold`. `RewardSummary` shows the receipt for both heroes, then
"Back to the map" (`run.returnTo`). If the Kettle is unanswered by me, a text link "The Kettle is still warm" returns to
that stage.

| State | Behaviour |
|---|---|
| Loading | `RpgNotice kind="loading"` over the region backdrop; no spinner text until 600 ms. |
| Run not found | `RpgNotice kind="error"` with "This fire has been moved." and a button to the hub. |
| Run of another kind | Redirect with `nav.open` to `rpgLinks.run(run)`. |
| Content not loaded or chapter missing | `RpgNotice kind="missing-chapter"`; a finished night still renders from its own snapshot. |
| `needs-update` | `RpgNotice kind="needs-update"`; nothing is written. |
| Offline before the night exists | Vignette shows; the actions panel says "The fire will catch once you're back in range." Retries by itself on reconnect. |
| Offline at Bank | Button becomes "Bank it when we're back in range"; it retries while the screen is open. Leaving loses only the tap. |
| Night created by a newer version (`v` higher) | `needs-update` notice. |

### 3.2 Festival evening (`/evening/:runId`)

The Kettle stage only, with a festival backdrop and the line "The music has stopped. The Kettle has not." It accepts a
run of kind `tieup` with status `done`; anything else redirects as above. No actions, banter, expedition change or XP.
"Head home" replaces Bank the fire.

### 3.3 The Kettle shelf (`/`)

Three sections. **Under the lid**: nights with one answer in, newest first, at most 20, each showing region, chapter
star and prompt, with "Yours is in" or "{partner}'s is in"; no dates and no ages. **Kept evenings**: nights kept by
both, grouped by chapter. **The camp book**: 15 tiles; found ones show name and result line, unfound ones show the two
action icons, so the pair can plan. Empty state for the first two: "Nothing on the shelf. The next camp has a kettle."
Skeleton rows while loading. Offline the shelf reads from cache.

### 3.4 One evening (`/night/:runId`)

Prompt, both answers, both hero portraits, what each hero did that night. Controls: "Tuck this away" (mine, 4.7) and
its reverse. If the page is not kept by both, it says "This one isn't on the shelf." without saying whose choice that was.

---

## 4. Rules and mechanics

### 4.1 Opening a night

On first load of an open camp run, `ensureNight(run)` reads `nights/{runId}`; if absent, it builds one with the pure
`dealNight(inputs)` and writes it with `ifRev: 0`. On `ConflictError` it reads and uses the other phone's. A night is
never re-dealt. The same call serves `/evening/`, with `kind: 'festival'`. A finished camp run with no night (banked by
an older version) gets a Kettle-only night on demand, again with `ifRev: 0`.

`dealNight` is pure: `(campaign.seed, run, camp content, heroes, past nights, effective depth, flags) → NightDoc`.
All chance uses `rollKey(...)` with `run.id` in the key. `Math.random` is banned here.

**Vignette.** Normalise the camp (4.8), drop vignettes whose `if` conditions fail or whose lodger is not resident,
prefer ones not used by an earlier night, then pick by key. When all have been seen, any but the most recent.

**Banter.** Pack set for the camp, else `banter-quiet-night`. Exchanges not used by an earlier night win; then highest
Temperament match; then key. The chosen exchange is stored resolved, as final text.

### 4.2 The five actions

| Id | Name | Row text | Gives |
|---|---|---|---|
| `cook` | Cook | "Something hot, in a bowl." | buff `warm-supper` |
| `mend` | Mend | "Patch what flaps." | buff `patched` (both heroes start the next untangling with cover 60) |
| `scout` | Scout | "Climb something and squint." | buff `scouted` |
| `tinker` | Tinker | "Improve a thing that was fine." | +1 of a supply |
| `tale` | Tell a tale | "Mostly true." | +1 Tether |

- `warm-supper`: both heroes start the next untangling with status `sipping` 2 (steady 30 at round end). Poise is not
  saved between nodes, so Cook and Mend act at the start of the next untangling.
- `scouted`: the map shows node kinds two rows further for the rest of this expedition. It has no charge.
- Tinker picks the supply with the smallest positive count in `expedition.supplies`, ties by id; with none carried,
  `sturdy-patch`.
- Every camp also sets `paws` to 3, whatever was chosen, including when nothing was.

### 4.3 Settling the camp

`settleCamp(night, picks, stances)` writes `night.camp` with `ifRev`:

1. My side: my sealed pick, `by: 'self'`.
2. Their side: their sealed pick if present, `by: 'self'`; otherwise by stance, `by: 'stance'`.
3. Stance table, first entry that differs from the other side's action: bold `scout, tale`; steady `cook, tinker`;
   careful `mend, cook`. No Standing Orders document = steady. Fray = steady.
4. `comboId` = the two action ids sorted by table order and joined with `+`.

It runs when both picks are sealed (either phone), when I seal and my partner is not here, when I tap "Let {partnerHero}
decide alone", or at Bank if nothing is settled yet (then both sides may be by stance).

**Changing a stance side.** While the run is open, the member whose side is `by: 'stance'` may pick once. The write
replaces that side with `by: 'self'` and recomputes the combo. The other phone sees the new result with "{hero} had
another idea". A side with `by: 'self'` is final. Effects are applied only at Bank, so nothing is undone.

On `ConflictError`: re-read, recompute from the new document, retry up to 3 times, then show the stored result.

### 4.4 The fifteen results

Everything in the "Extra" column is on top of both actions' own effects. For a same-action pair, "own effect" counts
once unless stated.

| Combo id | Name | Extra |
|---|---|---|
| `cook+cook` | Two Dinners | +1 Tether |
| `mend+mend` | Belt and Braces | +1 Grit |
| `scout+scout` | Four Good Eyes | buff `straight-story` (+1 to the next check) |
| `tinker+tinker` | One Screw Left Over | the supply gain counts twice |
| `tale+tale` | The Long Version | the Tether gain counts twice |
| `cook+mend` | Stew and a Stitch | none |
| `cook+scout` | Picnic with a View | +1 Grit |
| `cook+tinker` | The Improved Ladle | none |
| `cook+tale` | A Proper Feast | +1 Tether (2 in all) |
| `mend+scout` | Socks for the Road | none |
| `mend+tinker` | Good as Slightly New | +1 of the same supply (2 in all) |
| `mend+tale` | Sewing Circle | none |
| `scout+tinker` | The Folding Telescope | buff `straight-story` |
| `scout+tale` | Tall Tale, Accurate Map | none |
| `tinker+tale` | Instructions, Performed Aloud | none |

**At a limit** (`applyCamp`, pure). Tether max 5, Grit max 3, each supply max 9, buffs max 8 ids with no duplicates. A
gain that does not fit moves down this chain once: Tether → Grit → +1 `sturdy-patch` → nothing; a buff already held
or a ninth buff → +1 Tether → Grit → `sturdy-patch` → nothing. If it reaches nothing the chip reads "Pockets full". Chips always
describe what was really given.

`applyCamp(expedition, camp)` returns the absolute `ExpeditionPatch` and the chips. The outcome screen previews it from
the current expedition; Bank computes it again from a fresh read. Runs with a `free` or `questId` origin have no
expedition: no patch, and one chip, "Good company".

### 4.5 Dealing the prompt

1. **Depth.** `effectiveKettle(mine, theirs)` over `rpg-hub.asks/{memberId}`: the shallower pick; a missing document is
   `embers`. Until Deep Coals ships, `deep-coals` is treated as `embers`. The first three nights of a campaign are always
   Sparks. After that, at depth Embers, nights alternate Sparks and Embers by the count of earlier nights with an answer.
2. **Pool** = this module's bank plus the loaded packs' prompts whose id belongs to the current chapter.
3. **Remove** prompts with any answer on an earlier night, prompts swapped away tonight, and, when Fray holds the
   second place, the forms `guess`, `co-written` and `naming`.
4. **Prefer** a form not used on the last two nights; drop this preference if it empties the pool.
5. On every second night, a chapter prompt wins if one is left. Otherwise pick by key.
6. If the pool at tonight's depth is empty, use the other permitted depth. If all are used, **a return**: the prompt whose
   last answer is oldest and at least 90 days old, `round + 1`, headed "The Kettle has asked this before. Has anything
   changed?" The two earlier answers are shown after the new reveal, and only if both had kept them. If none is that
   old, the least recently asked, without the heading.

The night stores the prompt's text, so later content edits never change an old page.

**Ask something else**: either partner, at most twice a night in total, only while no answer exists. CAS on the night
(`ifRev`), re-running 3 to 6. The prompt set aside is not marked used. If my partner is typing when it changes, their
draft is kept under the old prompt id and the panel says "The Kettle changed its mind."

### 4.6 Forms and inputs

| Form | Input | Reveal |
|---|---|---|
| `open`, `appreciation` (one small good thing about them) | text, 1 to 240 characters | two cards |
| `remember-when` | text, 240 | two cards |
| `dream` | text, 240 | two cards |
| `guess` | "Mine" 80 and "My guess for {partner}" 80, both needed | my answer beside their guess, and the reverse. No tick, no score, no "right". |
| `either-or` | one of two options, optional "because" 80 | both picks, then both reasons. Same or different gets the same animation. |
| `co-written` | one line, 120, with a stem: seat a continues, seat b ends | the opening line, a's line, b's line, as one short legend |
| `dare` | "Done", "Saving it for later", or a line of 120 | two cards. All three count as an answer. |
| `naming` | a name, 24 | both names, joined with "or, on formal occasions," |

Text is trimmed, runs of blank lines collapse to one, and `cleanName` applies to `naming`. The counter appears for the last
30 characters. Pack prompts without a form are `open`; an `either-or` with no option pair in our data falls back to
`open`. Drafts save after 600 ms of quiet.

### 4.7 Sealing, reveal, keep

- **Seal**: write `answers/{runId}.{me}`; then delete the draft. Also lock a marker, `useSealedPair(sealCtx('kettle',
  runId), { runId })` with payload `{ v: 1 }` and no text, so the hub's "my half" row works while the run is open. If the
  run is already done, skip the marker. The marker is never read here.
- **Take back**: only while no partner answer is visible on this phone. Deletes my answer (`ifRev`), restores the draft and
  unlocks the marker. If their answer arrives in the same moment, theirs stays sealed and mine is simply a draft again.
- **Lid**: both answers present. The first phone to notice merges `lidAt` into the night with `ifRev`. **Only the winner
  of that write** runs the once-only steps: `rpgMoments.bump('rpg.kettle')`, `rpg.say({ kind: 'kettle.answered', ... })`,
  and `rpgMoments.resolved('kettle.' + runId)`. If both answers exist and `lidAt` is absent on any later load, the step runs then.
- **Joint act**: each phone, on showing the reveal, calls `rpgMoments.jointAct('run.' + runId, 'rpg-campfire')`. This is
  the same receipt that `finishRun` creates when both partners took part, so a camp pays each partner at most once.
- **Keep**: my choice is `keep` on my own answer: `'keep' | 'burn' | 'hidden'`, or absent. An evening is **on the shelf
  exactly when both values are `'keep'`**.
- **Burn** is final for my words. Once both answers have `seenAt`, the author's phone blanks its text on its next visit to
  the module (`text: '', extra: null`). Until then the partner can still read it at the reveal.
- **Hide** (`'keep'` → `'hidden'`) and back again at any time by the author. The whole evening leaves the shelf and the
  chronicle, so a lone answer never shows who tucked it away.
- No choice means not on the shelf; the night remains readable at its own link.

### 4.8 One internal camp shape

`adapt.ts` accepts the camp and banter shapes used by the packs and returns:

```ts
interface Camp { id: Id; regionId: Id; vignettes: { id: string; text: string; if?: FlagCond[]; lodger?: Id }[];
  banter: { id: string; temps: { a?: Id[]; b?: Id[] }; lines: { who: 'a' | 'b'; text: string; by?: Record<Id, string> }[] }[] }
```

| Source shape | Rule |
|---|---|
| engine `CampDef.vignettes { id, text, if?, withGuest? }` | direct; `withGuest` becomes `lodger` |
| engine `BanterSetDef.exchanges { a?, b?, lines: ['a' \| 'b', string][] }`, found by `banterSetId` | direct; `a` and `b` become `temps` of one entry |
| Shallows `vignettes`, `{ who: 'p' \| 'q', text, by? }` | `p` = the run opener's seat, `q` = the other; `{p}` `{q}` become names; `withGuest` becomes `lodger` |
| Midwaters `settle`, `lodgerLines`, `{ slot, text, variants? }` | `settle` plus one vignette per lodger; `variants` becomes `by` |
| Deeps `settles: string[]` | ids `s0`, `s1`, ... |

Variant pick: the speaker's first Temperament, then the second, then base text. An unknown shape logs in dev and
yields the fallback camp in `strings.ts` with `banter-quiet-night`.

### 4.9 Banking the fire

1. Offline: stop, as in 3.1.
2. If `night.camp` is absent, settle it (4.3). If the night itself cannot be created, bank anyway with `paws: 3` only.
3. `took` = members whose side is `by: 'self'`; if empty, `[me]`.
4. `rpg.finishRun(runId, { result: 'banked', bundle: {}, took, yarn: { combo: comboId }, expedition: applyCamp(...) })`.
   XP uses the kit default for camps (5, or 6 when joint). A repeat call returns the first receipt.
5. `rpgMoments.nodeDone(runId, 'rpg-campfire')`, then the Banked stage.

If the partner banks while I am elsewhere in the scene, my stage does not change; the footer button becomes "Back to the
map" and a toast says "{partnerHero} banked the fire. No rush." If I had an unsettled pick selected, it is dropped with
that same toast.

| Failure | Result |
|---|---|
| `RpgError('stale')` | re-read and retry once, then show the current state |
| `RpgError('not-found')` | the run-not-found notice |
| Tab closed between 4 and 5 | `nodeDone` runs on the next load of the finished run |
| Joint receipt refused (Fray) | no Pearl line is shown; no error |

### 4.10 Fairness

- Banking at once, passing, or answering years later changes nothing in XP, supplies or story, apart from what the
  chosen action gives.
- No screen, notice or feed line says how long an answer has waited, who passed, who burned or who hid.
- No answer is scored, matched, counted per person or compared.
- No Steps are charged here; the node was paid for when it was opened.

---

## 5. Data model

| Collection | Id | Visibility | Writes | Size |
|---|---|---|---|---|
| `rpg-campfire.nights` | `{runId}` | shared | create `ifRev: 0`; later CAS | ≤ 3 KB |
| `rpg-campfire.answers` | `{runId}.{memberId}` | shared, courtesy seal; Deep Coals: `{ sealed: runId }` | author only | ≤ 1 KB |
| `rpg-campfire.drafts` | `newId()`, one per member | `private: true` | author, last write wins | ≤ 2 KB |

```ts
type ActionId = 'cook' | 'mend' | 'scout' | 'tinker' | 'tale';
type Depth = 'sparks' | 'embers' | 'deep-coals';
type Form = 'open' | 'guess' | 'either-or' | 'co-written' | 'appreciation' | 'remember-when' | 'dream' | 'naming' | 'dare';
interface Side { action: ActionId; by: 'self' | 'stance' }

interface NightDoc {
  v: 1; runId: string; kind: 'camp' | 'festival';
  chapterId: Id; regionId: Id; openedAt: number;
  heroes: { a: string; b: string };                    // names that night
  vignette: { id: string; text: string } | null;       // null for a festival
  banter: { id: string; lines: { who: 'a' | 'b'; text: string }[] } | null;   // at most 6 lines
  camp?: { a: Side; b: Side; comboId: string };
  prompt: { id: Id; depth: Depth; form: Form; text: string; options?: [string, string];
            stems?: [string, string]; round: number };
  setAside: Id[];                                      // at most 2
  lidAt?: number;
}
interface AnswerDoc {
  v: 1; runId: string; memberId: MemberId; promptId: Id;
  text: string;                                        // the answer, name, line, or 'done' | 'later' for a dare
  extra: string | null;                                // guess: my guess; either-or: the reason
  choice: 0 | 1 | null;                                // either-or
  sealedAt: number; seenAt?: number; told?: true;      // told: I used the one notice
  keep?: 'keep' | 'burn' | 'hidden';
}
interface DraftsDoc { v: 1; drafts: Record<string /* runId */, { promptId: Id; text: string; extra?: string; choice?: 0 | 1 }> }  // newest 5
```

Working state in the kit: `useSealedPair<{ action: ActionId }>(sealCtx('pick', runId, 'camp'), { runId })` for the action,
and the textless `kettle` marker (4.7). Both are swept with the run.

**Reads of others' data:** `rpg-hub.asks/{memberId}` (declared shared contract); everything else through kit hooks.

**Shared contract for `rpg-chronicle` and `rpg-hub` (read only):** `rpg-campfire.nights` and `rpg-campfire.answers`.
Readers must apply two rules: show text only when both answers exist and neither is `locked`; list an evening only when
both have `keep === 'keep'`. An evening belongs to the star whose `chapterId` matches.

**Yarn.** `rpg.say({ kind: 'kettle.answered', by: 'both', chapterId, data: { runId, prompt: promptId } })`. Answer text never
goes in the Yarn, which is append-only and could not be hidden later.

Growth: about 2.5 KB a night; 150 nights a year is under 400 KB. The shelf loads both collections; `/r/:runId` needs `nights`
for dealing and only two answer documents.

---

## 6. Content needed

Voice: warm, dry, brief; US spelling; pronoun-free heroes; no banned word from the overview's section 8. Limits:
prompt 140, vignette and line 220, action name 18, combo name 32, result line 90.

| Type | v1 quantity | Where |
|---|---|---|
| Sparks prompts | 60 (about 8 per form; at least 5) | `content/sparks.ts` |
| Embers prompts | 60 | `content/embers.ts` |
| Deep Coals prompts | 30, with the later stage; `open`, `remember-when`, `appreciation` and `dream` only | `content/coals.ts` |
| Combo result lines | 15 × 2 | `content/combos.ts` |
| Whistle lines | 20 | `content/lines.ts` |
| Fallback vignettes | 6 | `content/lines.ts` |
| Banked lines | 12 | `content/lines.ts` |

Region vignettes and region banter belong to the packs.

**Tone guard for prompts** (tested with `lintText`, rule `tone.assume`). Never assume living together, marriage, children,
family contact, alcohol, religion, income, travel, health or physical ability. Never fish for a complaint ("what
annoys you ..."). Never ask for a ranking of the partner. No claim that answering does anyone good. Every prompt works in
one sentence and works for a couple who are apart. Each prompt can be answered honestly by someone having a bad day.

**Sparks**
1. (open) "What did you enjoy today that nobody else would have noticed?"
2. (either-or) "Breakfast at midnight, or dinner at sunrise?" options "Midnight breakfast", "Sunrise dinner"
3. (guess) "Which small sound do you like most? Then guess theirs."
4. (remember-when) "What is the silliest thing the two of you have ever taken seriously?"
5. (dare) "Describe the nearest round thing to them as if it were priceless."
6. (naming) "The odd-shaped cloud over camp needs a name."
7. (co-written) "Once there was a teapot who refused to pour." stems "One night, though,", "Which is why, even now,"
8. (dream) "You two run a tiny shop that sells exactly one thing. What is it?"
9. (appreciation) "Name one good thing about how they say hello."
10. (either-or) "A raft with a library, or a raft with a slide?" options "Library", "Slide"

**Embers**
1. (open) "When did you last feel properly looked after?"
2. (remember-when) "Which ordinary day together would you happily have again?"
3. (appreciation) "What is something they do quietly that you have noticed?"
4. (guess) "What are you a little proud of this month? Then guess theirs."
5. (dream) "Picture a perfect slow afternoon for the two of you. What is the first hour like?"
6. (either-or) "On a hard day: company, or quiet company?" options "Company", "Quiet company"
7. (co-written) "Two boats left the same harbor on different tides." stems "The first one had aboard", "And where they met,"
8. (naming) "Give a name to the kind of evening you like best together."
9. (dare) "Tell them one true good thing, out loud or typed, in under ten words."
10. (open) "What have you changed your mind about, for the better?"

**Deep Coals** (later)
1. "What feels lighter once they know about it?"
2. "When did you first feel you could be quite yourself with them?"
3. "What would you like more room for in your life?"
4. "What does being on the same side look like to you, on a hard day?"
5. "What is a hope you have been keeping your voice down about?"
6. "What have they taught you without setting out to?"

**Combo result lines**
- A Proper Feast: "The story had three courses and so did dinner."
- Two Dinners: "Nobody checked. Nobody is sorry."
- One Screw Left Over: "Everything works. The screw is being kept, for its feelings."
- Picnic with a View: "Lunch went up a hill and is now much better lunch."
- Tall Tale, Accurate Map: "Everything on the map is true. Everything about how it was drawn is not."
- Belt and Braces: "Patched, then patched again by somebody with opinions."

**Whistle lines**
- "The Kettle clears its throat."
- "The Kettle has been thinking. You can tell by the lid."
- "A whistle, in the shape of a question."
- "The Kettle would like a word. Two, ideally: one each."
- "Steam. Then, unmistakably, curiosity."

**Fallback vignettes**
- "Somebody has found the only dry log. It is a very short log. You share it."
- "The fire catches on the third try and takes full credit."
- "The bedrolls are out. One of them is facing the wrong way, and is happy."
- "The tide is out, the socks are up, and nothing needs doing."
- "A moth inspects the camp and gives it a pass."

**Banked lines**
- "Embers down. Boots by the door that isn't there."
- "The fire says goodnight by falling over slightly."
- "Kettle off. Stars on."
- "You leave the good log for whoever comes next."
- "Nothing left but warmth and one spoon."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

| Event | Call | Pays |
|---|---|---|
| Fire banked | `rpg.finishRun` | camp XP 5 (joint 6), the camp's effects, one `run.camp` Yarn line |
| I chose my own action, or I banked with nobody choosing | `rpgMoments.nodeDone` | the scene quest key, for me |
| Both chose, or both answered | `rpgMoments.jointAct('run.' + runId, ...)` | one Pearl half each, once per camp however it was reached |
| First camp ever | `rpgMoments.firstTry('rpg-campfire')` | first-try reward |

- **Notice:** one kind, opt-in, sent by the person who sealed: `rpgMoments.waiting('kettle', 'kettle.' + runId,
  '/f/rpg-campfire/r/' + runId)`. The tag differs from the run id because `finishRun` resolves the run id's tag and the
  question outlives the run. At most one per night, never repeated, resolved when the lid lifts.
- **Feed:** nothing. Camps are ordinary nodes, and an answer is nobody's news. No answer text reaches the feed or a notice.
- **Stats:** `rpg.kettle` +1 per night with both answers. Shared, never per person.

---

## 8. Juice and delight

- **The camp is alive:** firelight flicker, steam that thickens from `cold` to `warming` (outcome) to `whistling` (kettle).
- **The combine:** the two action icons slide in from their heroes' sides, bump, and drop the combo title with a small bounce
  (420 ms), `rpgSfx.reveal`, one light haptic. New combos add a ring of sparks.
- **The lid:** the shared kettle reveal (1,100 ms): rattle, lift, steam, both cards at once, `rpgSfx.kettle`.
- **Legends** reveal line by line in story order, as if read aloud. **Guesses** cross the screen to sit beside what they
  guessed.
- **Keep:** the evening folds into a tag and hangs under the chapter's star. **Burn:** the cards curl at the edges and
  become sparks, equally pretty.
- **Small surprise:** about one camp in twelve (keyed by run id) Fray falls asleep mid-scene and the last banter line is
  followed by "(snoring, cable-knit)".
- Everything over 400 ms can be tapped through and is skipped when `quickReveals` is on.

---

## 9. Accessibility and settings

- Actions and either-or options are radio groups with visible focus; whole rows are the target, at least 48 px high.
- The reveal moves focus to a heading, "Both answers", and announces both texts through a polite live region. Nothing
  about the partner's answer is in the DOM before the lid lifts.
- `CampScene` has a text description from `describeCamp`; the vignette and combo are real text.
- Reduced motion: cross-fades of 150 ms; no slide, steam or flicker. No meaning is carried by sound or colour alone.
- Text scales to 200 percent without clipping; the art shrinks first. No horizontal scroll at 360 px. Both themes.
- The keyboard never covers Seal it: the footer sits above it and the art collapses.
- Settings: none of its own. Kettle depth lives in the hub's settings sheet; a "Kettle depth" link on the shelf opens
  `/f/rpg-hub/settings`. The screen never says that a depth was limited by the other person.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-campfire` and `node scripts/play.mjs rpg-campfire` pass; screenshots of all five stages, the
   shelf and one evening have been looked at in both themes at 360 px.
2. **Two-phone scenario.** A and B open the same camp. A seals Cook, B seals Tell a tale; neither sees the other's pick
   first. Both see A Proper Feast, Tether +2, Paws 3. Both read the same banter and the same prompt. A seals; B's
   phone shows a lid and the DOM does not contain A's text. B seals; both reveal. Both keep it. A banks. The expedition has
   moved on for both, and the evening is on both shelves.
3. **Away scenario.** A plays alone: B's hero acts by stance, A seals, taps the one notice, banks and returns to the map.
   Later B opens the link, reads the night, answers, and sees the reveal. A sees it on the next visit. Each has one Pearl half.
4. Tapping Bank the fire on the first screen finishes the run, refills Paws, gives camp XP and shows no regret copy.
5. Both phones creating the night at the same moment end with one night, one prompt and one banter.
6. Both phones banking at the same moment produce one receipt and one set of effects.
7. All 15 combos give exactly the table in 4.4; every limit case moves along the chain; chips match the stored expedition.
8. A partner whose side was settled by stance can change it once before banking and not after.
9. Passing writes no document, and the partner's phone cannot tell.
10. Ask something else works twice at most, never after a seal, and never marks a prompt used.
11. No prompt repeats across 120 simulated nights with one bank; a return appears only after the bank is used and 90 days.
12. A sealed answer survives the run finishing, a reload, and 60 simulated days.
13. Keep needs both; hiding removes the evening from both shelves; burning blanks the author's text once both have seen it.
14. Offline: an answer can be drafted and sealed; banking waits with friendly copy and succeeds after reconnecting.
15. With no partner Tender the camp completes with Fray, gives no `guess`, `co-written` or `naming` prompt, and pays no Pearls.
16. Every pack camp and banter shape passes through the adapter; unknown input shows the fallback camp.
17. `rpg.kettle` rises by exactly one per answered night, even when both phones reveal together.
18. All copy passes `lintText` and the prompt tone guard; no screen shows a waiting time or a per-person count.
19. The hub's Kettle row appears for the partner while the run is open and clears when both have answered.

---

## 11. Build notes

### 11.1 Size and files

M: about 1,250 lines of code plus about 350 of content.

| File | Holds | About |
|---|---|---|
| `feature.ts` | manifest: `listed: false`, `shelf: 'adventure'`, `minutes: [1, 3]`, `soloPlay: 'stand-in'`, icon 🫖 | 20 |
| `App.tsx` | gate, routes | 60 |
| `Camp.tsx` | stage shell, footer, `CampScene` | 150 |
| `Actions.tsx`, `Outcome.tsx` | picks, combine, banter | 220 |
| `Kettle.tsx`, `forms.tsx` | prompt, inputs, reveal, keep or burn | 280 |
| `Shelf.tsx`, `Evening.tsx` | shelf, camp book, one evening | 170 |
| `useNight.ts` | subscriptions, `ensureNight`, `settle`, `bank`, lid step, tidy pass | 180 |
| `deal.ts`, `camp.ts`, `adapt.ts`, `keep.ts` | pure rules | 260 |
| `strings.ts`, `content/*.ts` | all copy | 400 |
| `e2e.play.mjs`, `README.md`, `*.test.ts` | as the platform contract requires | |

Suggested order: pure rules and tests → night, actions, bank → Kettle → banter adapter → shelf → content.

### 11.2 Pure units that need unit tests

`dealNight` (determinism, vignette rotation, first three nights, alternation, form variety, exhaustion, returns, Fray's
exclusions) · `settleCamp` (all 25 ordered pairs, every stance collision) · `applyCamp` (every combo at zero and at each limit)
· `adapt` (one fixture per shape in 4.8 plus an unknown one) · `stageOf` · `onShelf` and the burn rule · answer validation per
form · `effectiveKettle` truth table · the content lint. Use `@/kits/rpg-save/testing` for two-client tests of checklist 5, 6 and 17.

### 11.3 Risks

1. **Kits are being built in parallel.** Keep every kit read inside `useNight.ts` and `adapt.ts`.
2. **Buff ids.** Never write a buff id the content index does not know; see 11.4.
3. **Two overlapping writers.** All once-only steps hang on a successful CAS, never on a component mounting.
4. **Courtesy is not secrecy.** Sparks and Embers text is in the partner's local cache. This is overview decision R4.
5. **Late answers have few doorways.** The notice is opt-in and the hub offers only the newest open question, so the Settle
   link and the shelf matter; do not cut them.

### 11.4 Requests to siblings, with fallbacks

| Ask | Of | Until then |
|---|---|---|
| Buff `warm-supper` (start status `sipping` 2 for both, one untangling charge) | **Resolved**: `rpg-content` defines it | if the id is unknown at run time, Cook gives `fair-weather` and the row and chip use that buff's own text |
| Buff `scouted` (no charge, no battle effect); `rpg-expedition` 4.4 reads it as +2 revealed rows | **Resolved**: `rpg-content` defines it | if the id is unknown, Scout gives `straight-story`. With `scout+scout` or `scout+tinker` the second one follows the limit chain |
| Who removes a spent buff | **Resolved**: `rpg-expedition` 4.8, after a run that advanced | not handled here; a held buff follows the limit chain |
| Read `rpg-campfire.answers` for the "my half" Kettle row, so it survives the run | **Resolved**: `rpg-hub` 11.4 | none needed; the marker seal (4.7), Settle link and shelf stay |
| A door to the shelf | `rpg-hub`, `rpg-chronicle` | reachable from the Banked stage and by link |
| End-of-festival link to `/evening/:runId` | **Resolved**: `rpg-story` 3.9 | none needed |
| Which lodgers live at the Ropewalk | `rpg-lodge` | `residents()` returns none; lodger vignettes stay out of the pool |
| Barnaby's inserts and the bonus vignette in the Midwaters | `rpg-pack-midwaters` | played only if they arrive as ordinary vignettes; the flag-driven version is later |

### 11.5 v1 and later

**v1:** all five stages, 15 combos, stance and change-of-mind, banter with all adapters, Sparks and Embers in every form, swap,
pass, keep, burn, hide, shelf with camp book, festival evening, 120 prompts.

**Later, in this order:**
1. **Deep Coals:** 30 prompts, `{ sealed: runId }` on answers, available only while the mutual switch `custom.rpg.deep-coals`
   is on. If either switches it off, no new ones are dealt; answers already sealed stay under the same rules. No notice text
   names the depth. "Take it back out" works until the reveal; if the server refuses to delete a sealed document, it is
   replaced by hiding the control.
2. Packed meals from `rpg-galley`: Cook may use one for a stronger supper.
3. Legend seeds that continue across nights, one line per partner per night, with `rpg-chronicle`.
4. Lodger questions at the Kettle, Barnaby's flag-driven inserts, and choosing one of the two names in `naming`.
5. Hearth level effects (a better log, a second vignette). Never a reward for answering more.

---

## Changes

1. 11.1: `soloPlay` is `'stand-in'` (the manifest type has no boolean).
2. 4.8: the engine shapes are `CampDef.vignettes` and `BanterSetDef.exchanges`; the older row described fields that do not exist.
3. 11.3, 11.4: six requests are answered by siblings, the buffs `warm-supper` and `scouted` included.
