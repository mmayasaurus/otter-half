# rpg-story — Scenes, Crossroads and Tie-ups

Feature · size L · priority 1 · build wave 2 · depends on `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`,
`rpg-art-world`, `rpg-ui` · lives in `src/features/rpg-story/` · route `/f/rpg-story`

Binding: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/rpg/_overview.md`. This module plays data; it writes no
story of its own. Where a pack spec and `rpg-engine` disagree about a shape, `rpg-engine` wins and section 4.2
says how the other shape is read.

---

## 1. Summary and fantasy

The scene player. A run of kind `scene` or `tieup` arrives with a run id; this module turns its `SceneDef` into
something two people sit inside: short lines from odd harbor folk, a decision sealed in two shells, dice that
clatter across both phones, and, at the end of a chapter, a wet rope with two ends.

The fantasy: **we are the two people this place sends for, and it matters that there are two of us.** Lines are
short, somebody is always being slightly ridiculous, and every choice belongs to the pair.

What delights in the first thirty seconds: a harbor character addresses *your* Tender by name, your partner's
Tender answers in a voice that fits the Temperaments they picked, and then two shells open at the same moment on
two phones and you both said the same thing.

What keeps it interesting after a month: the Sway token moving back and forth between you, setbacks that are
funnier than successes, stars on the chart with names you argued over, and a page for every scene that remembers
who picked what.

### 1.1 Principles this module enforces

1. **Reading is private, deciding is shared.** Each phone reads at its own pace. Only decisions are synced.
2. **Nothing here can fail.** Every check band and every vote result continues the story. There is no retry
   screen, no lost content, no wrong-answer count.
3. **Nobody loses twice running.** Whoever is overruled holds the Sway next time.
4. **Never compare.** No screen counts agreements per person, says who was right, or ranks anybody. "In Sync" is a
   shared counter only.
5. **Nobody misses dialogue.** Every scene is a page that can be read again, including by the partner who was not
   there, with both picks on it.

---

## 2. Modes and two-player model

### 2.1 Three ways a scene is played

| Mode | When | What it feels like |
|---|---|---|
| **Side by side** | both partners are in the run (`partnerInRun` from `useRun`) | each reads on their own phone; at a decision both screens meet |
| **One at a time** | only one is in the run | the present partner plays; the absent hero still speaks and can still attempt checks |
| **Page** | the run is done, or this phone finished reading it | read again from the top; festival leftovers can be added |

There is no mode picker. The screen moves between the first two whenever presence changes, without a reload and
without losing a draft.

### 2.2 What each partner sees and does

| Beat | Partner A | Partner B | Synced through | B is not in the run |
|---|---|---|---|---|
| `line`, `banter`, `spotlight` | reads, taps on | the same lines, own pace | nothing (derived) | plays; B's hero is voiced from B's Temperaments |
| `choice`, lead A | picks | sees the options dimmed, "Mo has this one", then the pick | page document, compare-and-set (CAS) | A picks, whoever's turn it was |
| `crossroads` | seals a vote | seals a vote | courtesy seals, then a CAS mark | see 2.3 |
| `check` | "I will try" | may lend a paw | CAS draft, then a CAS mark holding the dice | A attempts, or lets B's hero attempt |
| `pull` | takes one end | takes the other end | CAS per end; channel for the live shimmer only | A finishes their end; it is held for as long as it takes |
| `toast` | writes one line to B's hero | writes one line to A's hero | festival document, one key per member | B adds theirs any later day |
| `name` | offers a star name | accepts or counters | festival document, CAS | the offer stays open |
| `give`, `goto` | sees a parcel card | same | granted once per run or beat | same; both heroes receive it |

### 2.3 Together moments

A run is a Together moment when `run.together` is true (`rpg-save` decides; every `tieup` is one).
`useTogetherGate(runId)` gives the state; this module never computes its own deadline except for the fallback in
4.6 rule 9.

| Gate | Crossroads | Pull |
|---|---|---|
| `ready` | both vote | both pull, live |
| `waiting` | seal my vote early, then the Together card | finish my end now; it is held |
| `released` | "Continue with Fray" appears; the present vote stands and **the absent partner receives the Sway** | Fray may take the free end; **the absent partner receives the Sway** |
| `open` | not a Together run: the present partner's pick stands at once and the Sway does not move | not possible |

Important consequences:

- **Reading is never gated.** A partner in a `waiting` run reads everything up to the first decision that needs two.
- **A tie-up needs one round trip, not several.** A does their whole end on Monday, B does theirs on Thursday, and
  the line lights on Thursday on B's phone and, when A next opens it, on A's.
- Waiting is never described as somebody's fault. The card shows an invitation line, a "meanwhile" row, and no
  hours. The clock text belongs to `TogetherCard`.

### 2.4 One Tender only (unpaired, or the partner has no hero yet)

`useParty().fray` is true. The second seat is Fray's. Rules: a `choice` is always mine; a `crossroads` is shown as a
plain choice with the same options (no seal, no In Sync, no Sway, no Together wait); a check may be attempted by my
hero or by Fray (all Traits 1), and I may lend Fray a paw; Fray takes the free end of a pull at once; toasts and star
naming finish with one person. No joint acts and no Pearls. If a partner joins mid-run, the page keeps the cast it
started with, and the next scene has two Tenders.

### 2.5 Offline

| Situation | What happens |
|---|---|
| Offline with the page and content cached | read on to the next decision; the page can be read again in full |
| Sealing a vote, writing a toast | works offline; queued by the SDK, panel says it travels later |
| Choice, check, taking an end, star offer | need the server (CAS). Buttons stay enabled-looking but show the inline line "This one needs a signal. The scene will keep." and nothing is lost |
| Offline before the page document exists on this phone | `RpgNotice kind="offline"` with Retry |
| Connection drops between the tap and the answer | button shows busy up to 4 s, then returns to normal with the same inline line; the CAS either landed (the mark arrives by sync) or did not (tap again) |

---

## 3. Screens and flows

### 3.1 Routes

| Path in `/f/rpg-story` | Screen |
|---|---|
| `/r/:runId` | Player. Becomes the Page when the run is done and this phone has reached the end |
| `/r/:runId/again` | Page, from the top, always |
| `/r/:runId/festival` | Festival leftovers for that chapter (toast, star, later the bunk) |
| `/` | Fallback for a bare link: `EmptyState` "Scenes live on the map." with "Open the map" → `rpgLinks.hub()` |
| `/dev` | dev builds only: opens each fixture scene (11.4) |

`App.tsx` wraps everything in `RpgGate` (`whenNone` → hub link) and `RpgUiProvider`. The manifest is unlisted; people
only arrive by run link, notice, feed link or Yarn link.

### 3.2 Loading order

1. `useRun(runId)` → run. `useContent()` for the core and the run's chapter (4.1).
2. `usePage(runId)` → the page document; created on first open (4.3).
3. Build the script (4.2), replay the marks (4.4), restore this phone's reading position, render.

States:

| State | Shown |
|---|---|
| Loading under 300 ms | nothing (avoid a flash) |
| Loading longer | `RpgScreen` header plus `RpgNotice kind="loading"` |
| Run not found, page found | Page |
| Neither found | `RpgNotice kind="error"`, detail "That page is not in the Yarn on this phone yet.", button to the hub |
| Chapter not built or offline | `RpgNotice kind="missing-chapter"` or `"offline"` with Retry |
| `needs-update` | `RpgNotice kind="needs-update"` |
| Scene id not in loaded content | Notice "This page got wet. The rest of the map is fine." with **On along the line** → `finishRun` with result `page-lost` and an empty bundle, so a content bug can never lock the map |
| Script error (4.4 guard) | the same notice and button |

### 3.3 The Player

Purpose: read one beat at a time and make decisions.

Layout at 360 px, top to bottom:

1. **Header** (`RpgScreen`): scene title, region name as subtitle, back button (always allowed; leaving loses
   nothing). Actions: **Log** (section 3.4) and a small partner chip.
2. **Partner chip**: `HeroPortrait` 24 px plus text. "Mo is here" when in the run; absent otherwise (no text about
   absence). While side by side it adds "reading" or "deciding".
3. **Pips** (expedition runs only): Tether, Paws and Grit as effective values (4.8). Each has a text label for
   screen readers.
4. **Backdrop**: `RegionBackdrop variant="scene"`, 160 px, never scrolls away on tall phones; collapses to 72 px
   when the viewport is under 600 px high or the text scale is over 130%.
5. **`SceneFrame`**: speaker portrait, name, text, and either a "tap to go on" mark or the beat's own panel.
6. **Footer** in the thumb zone: primary action for the current beat.

Interactions:

| Input | Result |
|---|---|
| Tap the frame, Space, Enter, Right arrow | first tap completes the typing text; the next moves on |
| Press and hold 350 ms or more | fast-forward: 8 lines a second, silent, stops at the next decision, parcel or outcome. A "Skipping ahead" pill shows while held |
| Left arrow, or tap "Back a line" in the Log | step back through lines already read; never undoes a decision |
| "Next" button (always present for assistive tech) | same as tap |

Resuming: the position is restored per phone. When the phone returns after more than 30 minutes, the last two lines
are shown dimmed above the current one.

Speakers: an NPC uses `NpcPortrait` on the left; `narrator` has no portrait; `hero-a` and `hero-b` use `HeroPortrait`
with my own hero on the right and my partner's on the left; `both` uses `HeroPair scene="side-by-side"`; `kettle` uses
the Kettle speaker art from `rpg-art-world` when it exists, otherwise no portrait and the name "The Kettle".

### 3.4 The Log

A `Sheet` listing every line of this scene read so far on this phone, newest at the bottom, with decisions as small
cards ("You both said: Keep the bell"). It scrolls to the bottom on open. Empty state: "Nothing said yet. Give it a
second." It never shows lines that this phone has not reached.

### 3.5 Choice panel

- Options as `SceneFrame.choices`. Tags: `CHOICE_TAG` texts or the option's `tag`; an option opened by a hero's Calling,
  Trait or origin carries that hero's name ("Mo knows ropes").
- Mine to pick: tap an option → it settles 180 ms → recorded.
- My partner's to pick and they are here: options are readable but disabled; caption "{partner} has this one."; the
  option they are looking at gets a small portrait marker (channel, garnish). On the lead's phone there is a text
  button **You pick** which passes the lead.
- The lead is not in the run: options are open to whoever is here.
- After: "{name} picked: {label}" stays on the panel for the outcome's first line on both phones.

### 3.6 Crossroads panel

States, all in one panel built on `SealedPairPanel what="vote" revealStyle="shell"`:

| State | Both phones | Actions |
|---|---|---|
| Voting | prompt line, my options, my shell, their shell; a Sway chip if anyone holds it: "Sway: you" or "Sway: {partner}" with a tap-for-meaning line | pick, **Seal my vote**; "Change it" until both are sealed |
| Mine sealed, gate `ready` | their shell shows soft dots while they consider | — |
| Mine sealed, gate `waiting` | `TogetherCard what="This Crossroads"`, with the chapter's own invitation line as heading when it has one | invite once, meanwhile row, "Change it" |
| Gate `released`, partner not here | the same card | **Continue with Fray** (needs my sealed vote) |
| Alike | shells open, "In Sync", Tether pip slides in, one line of flavor | tap on |
| Split, Sway held | shells open, 900 ms pause, the Sway chip crosses to the winning shell: "{holder} had the Sway." then "The Sway goes to {other}." | tap on |
| Split, no Sway | shells open, "Two good answers." | **Talk it over** · **Let the current decide** |
| Current deciding | a paper coin with both heroes' portraits turns for 1.4 s and lands (skip on tap) | tap on |

**Talk it over** opens a new round of the same vote (4.6 rule 6), then opens Chat with a prefilled, unsent line:
"About the Crossroads: I said '{mine}', you said '{theirs}'. Convince me." On return the panel shows both earlier picks
as small notes and two empty shells.

**Let the current decide** when both are here needs both to tap; the first tap shows "You nodded. {partner} can nod
too." When only one is here, one tap is enough.

### 3.7 Check panel

1. **Who tries.** Two hero rows: portrait, Trait value ("Wits 2"), difficulty word, `OddsHint compact` (with and without
   a paw when one is available). Buttons: **I will try**, and on the other row **Let {hero} try** only when that
   hero's player is not in the run or the seat is Fray's. Side by side, each partner only volunteers their own hero.
2. **Getting ready.** The volunteer's phone: full `OddsHint`, a **Spend 1 Grit for +1** toggle (when Grit is
   available), **Roll**, and **Never mind** (returns to step 1). The other phone: **Lend a paw (1 Paw)**, toggling, with
   "three dice, keep the best two".
3. **Rolling.** Both phones show the same `DiceTray` from the recorded dice. The phone that taps Roll plays at once;
   the other plays when its reader reaches the beat.
4. **Outcome.** The band label, then the band's own lines. On a setback the Grit pip fills: "Grit +1".

A `sealed` check shows "One go at this" beside the difficulty. No other difference.

### 3.8 The Tie-up

One continuous screen in five movements. Only the pull has a gate; everything after it can be left and returned to.

**Movement 1, taking an end.** `MooringKnot` across the screen, the two ends as large buttons with label and blurb.
Tapping takes that end for my hero. The other end becomes my partner's. **Swap ends** is available to either until
anyone has finished a heave. Pulls whose ends belong to a seat (4.9) skip this and say which is mine.

**Movement 2, heaving.**

- A step may ask something first (a clue on one phone, a question on the other, or an instruction with options).
- Then the **Pull** button: 96 px tall, full width. Press and hold, or tap once to latch (4.9 rule 4). The rope on my
  side tightens; my partner's side tightens on my phone when theirs does.
- When the step completes: the heave line, a rope creak, a haptic tick, and the knot opens one stage.
- Side by side the next step opens for both together. Apart, my end runs straight through all steps.

**Movement 3, my end is held** (partner not finished). A calm card: my hero sitting on the rope end with a biscuit,
"Your end is held. It is not going anywhere, and nor is the biscuit." Buttons: **Back to the map**, and, only when the
gate is `released` or the seat is Fray's, **Fray takes the other end**.

**Movement 4, the line lights.** Knot undone (`MooringKnot lit`, `Fx knot-undo`), then the camera cut to `WorldMap` with
`justLit` on this chapter's line for 1,600 ms, `rpgSfx.lineLit()`, `HeroPair scene="high-paw"`. "{region} is tied."
Then the run's `RewardSummary`.

**Movement 5, the Mooring Festival.** The remaining lines and the three festival beats (3.9). "Leave the party" is in the
header at every point; the page keeps the reader's place.

### 3.9 Festival beats

**Toast.** A paper cup card addressed "To {partnerHero}". `TextField`, 1 to 80 characters, live counter from 60, five
starter chips that fill the field and stay editable, and **Just raise a cup** for no words. After sealing: "Oona has it.
She is clearing her throat." If the partner's is already in, Oona Tack reads both aloud, one after the other, each
followed by a reaction line. If not, the scene goes on and the reading happens whenever the second toast arrives, on
the festival screen.

**Stay for the Kettle.** A quiet row under the festival beats, shown when `getFeature('rpg-campfire')` exists: "Stay for the
Kettle" → `nav.open('rpg-campfire', '/evening/{runId}')`. Optional, never announced, and still there on a later day.

**Name a star.** `WorldMap` zoomed to this chapter's empty star slot.

| State | Me | Partner |
|---|---|---|
| No offer | field 1 to 18 characters, "Suggest something" button (three original ideas a tap), **Offer it** | the same, until one offer lands |
| My offer stands | my name in dotted letters, "Change it" | **That is the one** · **Counter** |
| Third offer or later | — | also **Both in the hat** |
| Settled | the star switches on with its name | same |

**Bunk pick** and **the Unsaid** are later features; 4.11 and 4.12 say what v1 does when content contains them.

### 3.10 End of a scene

`RewardSummary` from the run receipt (`toRewardView`), `forBoth` when joint, level change if any, "Onward" →
`run.returnTo`. If my partner finished the run while I was still reading, I keep reading and see the same summary at
the end. If `finishRun` cannot reach the server: "The page is written. It will be stamped when there is a signal." with
**Back to the map** and an automatic retry the next time this run is opened or the connection returns.

### 3.11 The Page (reading again)

The whole scene as a scroll: portraits at line starts, decisions as cards showing both picks and how it was settled,
checks as a `DiceTray instant`, outcomes, parcels in one line. No typewriter, no sounds (`quiet`). At the bottom:
**Festival** if anything is still open there, **Add your paw** if a pull end was Fray's and it could be mine (4.9 rule 10),
and "In the Yarn" → `rpgLinks.yarn()`. Checks and votes cannot be changed here.

---

## 4. Rules and mechanics

All rules in this section except 4.13 are pure functions in `src/features/rpg-story/rules/`, with time and seeds
passed in.

### 4.1 Which chapter a scene belongs to

`chapterOf(run, index, expedition, campaign)`: the chapter whose `tieupSceneId` or `festivalSceneId` is this scene;
else the expedition's `chapterId`; else the chapter whose `regionId` equals the scene's; else `campaign.chapterId`.
The answer is stored on the page at creation and used for flags, art and copy ever after, because
`campaign.chapterId` moves on the moment a line is tied.

### 4.2 The script: one internal model

`script.ts` is the only file that knows authored shapes. It turns a `SceneDef` into:

```ts
interface Script { sceneId: Id; title: string; regionId: Id; start: Id; sections: Record<Id, SBeat[]>; order: Id[] }
type SBeat = { id: Id; ord: number } & Beat;        // Beat from rpg-engine, plus the optional extras below
```

| Authored variant | Read as |
|---|---|
| Engine `sections[]` | as is |
| Shallows `start` + `passages{}` | sections keyed by passage id, `start` first |
| Midwaters and Deeps flat `beats[]` with labelled parts (`at(...)`) or `goto` to a scene id | one section per label; a `goto` to another scene id splices that scene in as a section named by its id |
| Beat has an `id` | that id |
| Beat has no `id` | `{sectionId}.{index}` |
| Speakers `narr`, `p`, `q` | `narrator`, the opener's hero, the other hero |
| Option `needs.topTrait` | visible to a hero for whom that Trait is highest, ties included |
| Option `set: [flag, n][]` or `{flag: n}` | `{flag, n}[]` |
| Banter `lines` or `exchanges` | whatever `pickBanter` accepts; this module never reads the set itself |
| A chapter with a separate `festivalSceneId` | its sections are appended with ids prefixed `f.`, played after the last beat of the tie-up |

`ord` is the beat's position in the flattened script and feeds the dice key. An unknown beat kind is skipped with one
dev warning. Duplicate beat ids in one script are a dev error; in production the later one gets a `~2` suffix.

### 4.3 Creating the page

On first open, `db.update('rpg-story.pages.{chapterId}', runId, cur => cur ?? newPage(...))`. The second phone to
arrive finds it and uses it unchanged. It freezes everything that could make two phones, or two evenings, disagree:

- **`facts`**: the value of every flag the script mentions (`if`, `needs` aside), read once. Content flags come from
  `useFlags(chapterId)`, `chN:name` from that chapter's flags, and system flags from this table:

| System flag | Value at creation |
|---|---|
| `sys-calling-<id>`, `sys-origin-<id>`, `sys-temper-<id>`, `sys-knack-<id>` | 1 if either hero (or the party, for Knacks) has it |
| `sys-trait-<trait>-<n>` | 1 if either hero has that Trait at n or more |
| `sys-both-here` | 1 if `useParty().partnerHere` |
| `sys-fray-holding` | 1 if the second seat is Fray's |
| `sys-tied-<chapterId>` | 1 if in `campaign.linesTied` |
| `sys-unsaid` | 0; set only by 4.12 |

  A flag nobody has set is 0. `set` means greater than 0; `unset` means 0 or absent.
- **`cast`**: both seats in stable order (`a`, `b`): member id or `fray`, name, Calling, origin, Temperaments, Traits.
  A later rename or respec never changes an old page. Each seat also stores `plus`, its check bonus per Trait from gear and
  Knacks: `[checkBonus(stats, trait, false), checkBonus(stats, trait, true)]`, with `stats` from
  `useParty().snapshot(expeditionId)`.
- **`openedBy`**, `runId`, `sceneId`, `chapterId`, `at`.

### 4.4 Replaying

The story position is never stored in shared data. `walk(script, page) → { steps: Step[]; gate?: Gate; ended }` plays
the script from the start using `page.facts` and `page.marks`, and stops at the first decision without a mark.

```
visit = {}                                   // times each beat has been reached
repeat, at most 300 beats:
  goto      -> jump if its condition holds, else fall through
  line      -> step if its condition holds
  banter    -> pickBanter(...) lines become steps (key: rollKey('scene', runId, 0, 'party', 'pick', ord))
  spotlight -> step if a hero qualifies (4.5)
  give      -> parcel step
  choice, crossroads, check, pull -> mark = marks[beatId + '#' + visit]; none: return gate
              mark: decision step, apply Option.set to facts, jump to Option.to or the band's section,
              or fall through when there is no target
  toast, name, pick, unsaid -> soft step: shown, never a gate
  end of section -> ended
```

- `visit` lets content loop back to a decision ("Have another look"): the second visit needs its own mark.
- More than 300 beats, or a jump to a missing section, returns an error (3.2, last row).
- A mark whose option no longer exists in updated content uses the first option for flow and shows the stored label.
- Because both phones run the same function on the same page, they always agree. This is the module's central test.

The **reading position** is per phone: the index of the last step read, in `localStorage` key
`rpg-story.read.{runId}`, with an in-memory fallback. It is clamped to the steps that exist. A decision this phone has
not reached yet is never revealed early.

### 4.5 Text, tokens and voices

- Tokens: `{a}`, `{b}` (seat names), `{hero}` (qualifying or acting hero), `{other}` (the other seat), `{p}`, `{q}`
  (opener and other), `{lead}` (who made the last decision), `{star}` (this chapter's star, or "a star" before it is
  named). All through `fmt` and `cleanName`. A token with no value never prints braces.
- **Spotlight**: qualifies when a cast hero's Trait is at least `atLeast`. Both qualify: the higher Trait; equal: seat
  `a` when `hash32(runId + beatId)` is even, else `b`. None: the beat is skipped.
- **The absent hero** always speaks from their own Temperaments through `pickBanter`. No line, label or icon marks the
  hero as absent.

### 4.6 Choices and Crossroads

**Which options are shown.** Drop options whose `if` fails. For a `choice`, an option with `needs` is shown when either
hero qualifies and carries that hero's name; the lead may pick it. For a `crossroads`, an option with `needs` is shown
only on the phone of a hero who qualifies. If more than 4 remain, keep plain ones first, then gated ones, in authored
order, to 4. If fewer than 2 remain, add back plain options that were dropped only for `needs`, then record a dev
warning.

**Choice lead.** `lead: 'either'` → first recorded pick stands. `lead: 'alternate'` → the first alternate choice of a
scene goes to the member who is not in `rpg-story.lead/main.last`; later ones in the scene alternate. Recording
writes `last`. No document yet: the run's opener leads.

**Crossroads**, with `V` = the seals `sealCtx('vote', runId, beatId, visit)`, `epoch` = `votes[beat].round`:

1. A vote is `{ optionId }`. It can be changed until both are sealed.
2. **Alike**: same option id, or both options carry the same `way`. Result: In Sync. When the ids differ but the way
   matches, the option to play is chosen by the coin in rule 5, and the line is "Same way, two reasons."
3. In Sync gives +1 Tether (clamped at 5; none without an expedition), one `jointAct` half for each partner, and +1
   on the shared `rpg.insync` counter. The Sway stays where it is.
4. **Split, and one of the two holds the Sway**: the holder's pick plays. The Sway passes to the other partner.
5. **Split, nobody holds it**: the two buttons. The coin is
   `rollInt(campaign.seed, rollKey('scene', runId, round, 'party', 'pick', ord), 2)`; 0 plays seat `a`'s pick, 1 seat
   `b`'s. The Sway goes to whoever was overruled.
6. **Talk it over** sets `round + 1` and stores the earlier picks as `before`. Both may vote again, for the same or
   another option. There is no limit on rounds. At any moment of a reopened vote either of them can still choose "Let
   the current decide", which uses the most recent complete pair of picks, so talking can never hold up the map.
7. **Nods.** The coin turns when every real partner currently in the run has nodded. Leaving the run removes the need
   for that partner's nod. A new round clears nods.
8. **Released** (gate `released`, partner not in the run, my vote sealed): "Continue with Fray" plays my pick, how =
   `alone`. The Sway goes to my partner, even if I held it. Fray does not vote. A vote my partner sealed earlier
   counts as a vote, so this rule applies only when theirs is not sealed.
9. **A `together: true` Crossroads in a run not marked Together** (a pack forgot the tag): waits like a Together run,
   from `page.at` for 24 hours, using the same `partnerAshore` and `waitsForPartner` checks. With `together: false` and
   the partner not in the run, my pick plays at once and the Sway does not move.
10. Whichever phone first sees both seals computes the mark; both compute the same one; CAS keeps the first.

**Sway table** (complete):

| Before | Votes | Plays | Sway after |
|---|---|---|---|
| nobody | alike | shared pick | nobody |
| A | alike | shared pick | A |
| A | split | A's pick | B |
| B | split | B's pick | A |
| nobody | split, coin | coin winner's pick | the other one |
| anyone | A alone after release | A's pick | B |

The invariant to test: in any sequence of splits (both sealed, different answers), no partner is overruled at two
consecutive splits. A Crossroads continued with Fray is not a split, because only one vote exists; it always leaves the
Sway with the partner who did not vote.

### 4.7 Checks

`rollCheck({ seed: campaign.seed, key: rollKey('scene', runId, visit, heroId, 'check', ord), trait, difficulty,
pawLent, gritSpent, bonus })`.

1. Difficulty words: 0 "Easy", 1 "Tricky", 2 "Awkward", 3 "Stubborn". Modifier parts for the tray: Trait, difficulty,
   Grit, and the bonus when it is not 0 ("Gear and Knacks +1", "A true word +1").
   `bonus` = the attempting seat's `plus[trait][pawLent ? 1 : 0]`, plus 1 when the expedition's `buffs` hold
   `straight-story` and no check is marked on this page yet (it helps the next check, not every check). The odds shown
   before the roll use the same number. `rpg-expedition` 4.8 removes the used buff after the run.
2. `trait` is the cast's value, not the live hero's.
3. **Volunteering** writes `draft = { beat, visit, hero, by, paw: null, grit: 0 }` with CAS; the first one stands until
   it is cleared. Anyone in the run may clear a draft whose hero's player has left the run.
4. **Paw**: costs 1 of the shared Paws, needs at least 1 effective Paw, and must be lent by a real partner who is in
   the run and is not the one attempting. So: my hero attempts and my partner is here → they may lend. My partner's
   hero, or Fray, attempts because they are not here → I may lend mine. My hero attempts and I am alone → no paw.
5. **Grit**: at most 1 per check, +1 to the modifier, decided before the roll.
6. **Rolling** writes the mark: hero, dice, kept, total, band, trait, bonus, paw, grit, gritGain; and clears the draft. The
   dice are computed inside the CAS function from the draft as stored, so a paw lent at the last second either
   counts on both phones or on neither.
7. The key does not contain paw or Grit, and a beat is rolled once per visit. Leaving and returning shows the same
   dice. There is no reroll.
8. Band target: `setback`, `mixed`, `clean`, `flourish ?? clean`. A setback gives +1 Grit (cap 3).
9. A flourish adds 1 to the shared `rpg.flourishes` counter. Nothing records who rolls well.
10. Without an expedition there are no Paws, no Grit and no pips; the check is Trait against difficulty.

Example (engine numbers): Wits 2, difficulty 1, paw lent: setback 11%, mixed 37%, clean 32%, flourish 20%.

### 4.8 Effective pips and what is committed

Paws, Grit and Tether changes during a scene live on the page and reach the expedition document once, in the same
batch as everything else the scene pays:

`ledger(marks, start) → { paws, grit, tether }` applies marks in order, clamping after each: paw lent → paws -1; Grit
spent → grit -1; setback → grit +1; In Sync → tether +1. `start` is the live expedition document. Screens show the
result. `finishRun` receives the absolute values.

This is safe because an expedition has at most one open run, so nothing else changes these numbers meanwhile. It
replaces `patchExpedition` calls in this module and makes a crash between "spend" and "roll" harmless.

`outcome(script, page) → { bundle, result, took, yarn, expedition }` is pure: `bundle` merges (`mergeBundles`) every
`give` on the walked path and every picked option's `give`, plus every `set` as `bundle.flags` for the page's chapter.

### 4.9 The pull

**Model.** All authored shapes become:

```ts
interface PullModel { id: Id; title: string; intro: string; done: string; fray: string;
  ends: [PullEndM, PullEndM]; fixedSeats: boolean; steps: PullStepM[] }          // 1 to 5 steps
interface PullEndM { label: string; blurb?: string; npcId?: Id }
interface PullStepM { heave: string; table?: Record<string /* 'pickA|pickB' */, string>; asks: [Ask?, Ask?] }
interface Ask { prompt: string; clue?: string /* shown at the other end */; options: { id: Id; label: string }[];
  rule: 'right' | 'no-repeat'; right?: Id; slip: string | Record<Id, string> }
```

| Source | Mapping |
|---|---|
| Engine `{ id, prompt, ends, beats }` | `beats` steps with no asks; heave lines from the generic list (6.4); ends chosen freely |
| Engine with `steps`, which is what the Shallows author: `{ intro, ends, steps[{heave, puzzles[{clueTo, clue, askedOf, prompt, options, right, wrong}]}], done, fray }` | puzzle → an `Ask` on `askedOf` with `clue`, rule `right`, `wrong` → `slip`; ends chosen freely |
| Midwaters `{ steps[{prompt, options, rule, slip}], outro, frayLine }` | per-end asks; `ok` → `right`; seat `a` has end 0 (`fixedSeats`) |
| Deeps `{ heaves, lines }` | like the engine shape with its own lines; seats fixed |

`resolvePull(index, scene, pullId)` tries `index.pull(id)`, then `snarl.pull` with that id. Not found: a
generic three-step pull, so a tie-up can always be finished.

**Rules.**

1. **Ends.** Free ends: the first tap takes that end (CAS), the other partner gets the free one. It is not a vote, and
   the Sway plays no part. `Swap ends` works until either end has completed a step.
2. **Asks** appear at the end they belong to, before that end's heave for the step. The clue shows at the other end.
   Side by side the clue holder can read it out or tap **Call it across**, which shows it on the other phone. When the
   clue holder is not in the run, or is Fray, the clue is simply shown with the question.
3. **Answers.** Holding answer → go on. Otherwise the slip line shows, the options stay, nothing is written and
   nothing is counted in shared data. From the third try on this phone the holding option is outlined and labelled
   "This one looks right." For `no-repeat`, an option holds when this end has not used it at an earlier step.
4. **Heaving.** The bar needs 1,500 units. While I pull it fills at 1 unit per ms if my partner is pulling the same
   step right now (channel), else 0.5. So 1.5 s together, 3 s alone. Releasing keeps the progress. A tap shorter than
   250 ms latches the pull until the bar is full or I tap again. The bar never empties.
5. A full bar writes my end's step with CAS: `ends[i].step = n + 1`, plus my pick. That write is the only truth; if no
   channel message ever arrives the pull still completes.
6. **Together pacing.** Step `n + 1` opens at my end when both ends have finished step `n`, or at once if the other
   end's partner is not in the run. If they leave midway my next step opens immediately; if they join midway, the
   one further along waits with "{partner} is on the rope."
7. **Ready.** When the second end is taken and both are in the run, that CAS also writes `startAt = now() + 3000`; both
   phones show `syncedCountdown`. No countdown when apart or when either prefers reduced motion ("Whenever you both
   like.").
8. **Held.** All steps done → `ends[i].doneAt`. No reward call here: when both ends were held by real partners, `took` names
   both, and `finishRun` itself writes the receipt `joint.run.{runId}` that pays each half.
9. **Fray's end.** Offered when the gate is `released` and the partner is not in the run, or when the seat is Fray's. It
   writes the free end as `by: 'fray'`, all steps done, and shows the pull's `fray` line. An end already partly pulled
   by my partner keeps their steps, and Fray adds the rest (`helped: 'fray'`). The Sway goes to my partner. Fray's rope
   end moves 400 ms after mine.
10. **A late paw.** After a pull that Fray helped with, my partner may open the page and tap **Add your paw**. They do
    the steps of that end; the end gains `late: { by, at }`; then their phone calls `jointAct('run.' + runId, 'rpg-story')`, the same receipt a
    joint finish would have written, so a tie-up pays one pair and never two. The
    story does not change. The button never expires and is never announced by a notice.
11. **Tied.** When both ends have `doneAt`, the phone that sees it first runs the finish (4.10).

### 4.10 Finishing

A run is finished exactly once, by whichever phone gets there first; `finishRun` is idempotent.

**Ordinary scene.** Trigger: this phone reads past the last step. `took` = members with a mark, a sealed vote, a paw or a
nod on this page, plus me, plus my partner if they are in the run now. Result `done`.

**Tie-up.** Trigger: **both ends done, not the end of the scene.** The run finishes at the knot, because:

- `finishRun` for kind `tieup` applies `tieLine(campaign.chapterId)` in the same batch. Calling `rpg.tieLine` ourselves
  first would move `campaign.chapterId` on, and the later `finishRun` would then tie the *next* chapter.
- It frees the expedition and opens the next chapter without waiting for toasts or a star.
- `nameStar` needs the line to be tied already.

Steps, in order, each safe to repeat:

1. Settle the Sway (4.6 rule 4, 5, 8 and 4.9 rule 9): `rpg.passSway(to)`, then set `swayDone` on the mark. Only while the
   run is open; a page whose run is done never touches the Sway.
2. **Chapter guard.** For a tie-up, if `campaign.chapterId !== page.chapterId` (already tied from another run), finish
   with result `withdrew` and an empty bundle. Never call `finishRun` with an advancing result in that case.
3. `rpg.finishRun(runId, outcome(...))`. For a tie-up the bundle holds what was walked up to and including the pull,
   `took` = the real members who did an end, result `tied`.
4. Set `doneAt` and `took` on the page. Mirror `{ at, history }` into `run.scene` with `patchRun` **before** step 3, best
   effort; nothing in this module reads it back.
5. Rewards and posts (section 7).

If the app closes between any two steps, the next open of the run by either phone re-runs them.

**After the knot.** `give` beats in the festival part are granted when this phone reaches them:
`rpg.grant(bundle, 'page.{runId}.{beatId}')`, idempotent, to both heroes. Options picked there set flags with
`rpg.setFlag(page.chapterId, ...)`. A tie-up scene with no `pull` beat finishes at its last beat.

### 4.11 Toast, star, bunk

**Toast.**

1. One per member per chapter, 0 to 80 characters after `cleanName`-style trimming (control characters and line breaks
   removed). Empty means "raised a cup".
2. The partner's toast text is not rendered until mine is in (courtesy). Mine can be edited until theirs is in.
3. When both are in, Oona's reading is available on both phones. Each phone remembers having seen it.
4. Fray's seat: Fray's toast is one of three fixed lines ("(Fray holds up a very small cup.)").

**Star.**

1. `star = { offers: [{ by, name, at }], settled? }`, CAS. An offer is allowed when there is none or the last one is my
   partner's. My own standing offer can be replaced.
2. Names: 1 to 18 characters after `cleanName(name, 18)`; must contain a letter or digit; the same as another star on the
   chart is allowed.
3. Accept → `rpg.nameStar(chapterId, name)`, then `settled`. `RpgError('stale')` means a name already stands: read it
   from `campaign.stars` and show it. `campaign.stars` is always the truth.
4. **Both in the hat** (from the third offer): the latest offer from each partner; coin with
   `rollKey('star', chapterId, offers.length, 'party', 'pick')`. No Sway changes hands.
5. An offer with no answer waits forever and blocks nothing. The person who made it may let it stand by tapping **Let
   it shine** once 24 hours have passed since the offer, or at once if the partner is Ashore. Fray's seat: at once.
6. `name.what` other than `star`: `legend` and `guest-room` use the same panel, stored under `names.{beatId}` in the
   festival document; they call no kit function. V1 shows them only if content uses them.

**Bunk pick** (`pick`, later). V1 behavior when a script contains it: the step shows one line, "There is a free bunk at the
Ropewalk. Dabble is still measuring it.", writes nothing, and moves on. The later version finds unfilled picks by
walking old pages. Rules for that version: a sealed pair; alike → settled; split → a short coin scene with Dabble
holding two tiny pillows; never the Sway; the overruled candidate "takes the hammock and visits"; result written with
`rpg.setFlag`; waits with no deadline.

### 4.12 The Unsaid (later)

V1 behavior: the beat is skipped and `sys-unsaid` stays 0, which sends every script to its gentle alternate.

Rules for the later version: optional on both sides, offered only when both real partners are in the cast. Each
privately writes one line (1 to 200 characters, private document) or leaves the page blank, then folds it. Folding
seals only `{ w: 0 | 1 }` on a strict seal. If both are 1, each phone sends its line on a second strict seal and both
open together. Otherwise no text ever leaves the phone it was written on, both drafts are deleted, both phones play
the same blank-boat scene, and neither phone says who left it blank. Never in the feed, the Yarn, a keepsake or the
export of the other partner.

### 4.13 Presence and channel

`useRun` sets `rpgRun`. The channel is `rpg-story.live`, garnish only, ignored when `runId` differs:

```ts
type Live = { r: string } & ( { t: 'at'; beat: Id }              // on reaching a decision
  | { t: 'look'; beat: Id; opt: Id | null }                      // choice only, never a Crossroads; max 4 a second
  | { t: 'busy'; beat: Id }                                      // considering a sealed vote
  | { t: 'pull'; end: 0 | 1; step: number; on: boolean } );      // on press, on release, repeated each second
```

A `pull` message is trusted for 1.5 s, so a lost release never leaves a ghost hand on the rope.

### 4.14 Edge cases

| Case | Rule |
|---|---|
| Both tap different options of an `either` choice at once | CAS keeps the first; the other phone sees "{partner} got there first: {label}." |
| Both volunteer at once | first draft stands; the other phone changes to the lend-a-paw side |
| Both phones finish at once | same receipt, `duplicate: true`; one summary each |
| A partner opens the run when the other has already decided things | their reading starts at the top; decisions show as made when they get there |
| Same member on two devices | the reading position is per device; marks are per member; no conflict |
| Partner leaves the Raft mid-run | `usePartner()` is null: every rule that needs "in the run" sees only me; a waiting gate is treated as `released`; the Sway goes to nobody |
| Text scale 200% | backdrop collapses, footer scrolls with content if it would cover more than 40% of the height |
| Clock skew | only `now()` is used |
| Content updated mid-scene | marks are matched by beat id; unmatched marks are ignored; the walk continues from the first unmarked decision |

---

## 5. Data model

### 5.1 Collections owned

| Collection / id | Contents | Write | Size |
|---|---|---|---|
| `rpg-story.pages.{chapterId}` / `{runId}` | one page per scene played | `db.update` (CAS) only | about 1.2 KB; hard cap 24 KB |
| `rpg-story.festivals` / `{chapterId}` | toasts, star offers, card stamp | toasts: `merge` on own key; the rest CAS | under 3 KB; at most 10 documents |
| `rpg-story.lead` / `main` | `{ v, last: MemberId }` | `merge` | tiny |

Pages are sharded by chapter so opening one scene never loads a year of them. If a run document is gone, the page is
found by trying shards from the newest chapter back.

```ts
interface PageDoc {
  v: 1; runId: string; sceneId: Id; title: string; regionId: Id; chapterId: Id; at: number; openedBy: MemberId;
  facts: Record<string, number>;
  cast: [CastHero, CastHero];                            // seat a, seat b
  marks: Mark[];                                         // append only, at most 40
  votes?: Record<string /* beat#visit */, { round: number; nods?: MemberId[];
            before?: Record<MemberId, Id> }>;
  draft?: { beat: Id; visit: number; hero: MemberId | 'fray'; by: MemberId; paw: MemberId | null; grit: 0 | 1 } | null;
  pull?: { beat: Id; startAt?: number; called?: string[]; ends: [PullEndState, PullEndState]; swayTo?: MemberId;
           swayDone?: boolean };
  took: MemberId[]; doneAt?: number;
}
interface CastHero { id: MemberId | 'fray'; name: string; calling: CallingId; origin: Id; temperaments: [Id, Id];
  traits: Record<TraitId, number>; plus: Record<TraitId, [number, number]> /* check bonus without and with a paw lent */ }
interface PullEndState { by?: MemberId | 'fray'; step: number; picks: Id[]; doneAt?: number; helped?: 'fray';
  late?: { by: MemberId; at: number; step: number } }

type Mark = { beat: Id; visit: number; at: number } & (
  | { k: 'choice'; pick: Id; label: string; by: MemberId }
  | { k: 'cross'; picks: Record<string, Id>; labels: Record<Id, string>; plays: Id;
      how: 'in-sync' | 'sway' | 'coin' | 'alone' | 'solo'; swayTo?: MemberId; swayDone?: boolean }
  | { k: 'check'; hero: MemberId | 'fray'; by: MemberId; trait: number; difficulty: number; paw?: MemberId; grit: 0 | 1;
      bonus: number; dice: number[]; kept: [number, number]; total: number; band: CheckBand; gritGain: 0 | 1 } );

interface FestivalDoc { v: 1; chapterId: Id; runId: string; at: number;
  toasts?: Record<MemberId, { text: string; at: number }>;
  star?: { offers: { by: MemberId; name: string; at: number }[]; settled?: { name: string; at: number } };
  names?: Record<Id, { offers: { by: MemberId; name: string; at: number }[]; settled?: { name: string; at: number } }>;
  cardAt?: number }
```

Star `offers` keeps the last 6. The festival document is created (CAS) by the phone that finishes the tie-up; a phone
that reaches the festival before it arrives creates the same one.

### 5.2 Data used through `rpg-save`

| What | How |
|---|---|
| Votes | `useSealedPair` with `sealCtx('vote', runId, beatId, visit)`, `{ runId, epoch: round }`. Swept at `finishRun`; the picks are already on the mark |
| Run, receipt, gate | `useRun`, `useReceipt('run.' + runId)`, `useTogetherGate` |
| Sway | `campaign.swayHeldBy`, `rpg.passSway` |
| Flags, items, XP | `finishRun` bundle; `rpg.grant` and `rpg.setFlag` after the knot |
| Yarn | written by `finishRun`; `outcome.yarn`, at most 4 keys beside the kit's own 4, every string cut to 60 characters. A scene with a check: `band`, `trait`, `total` of its best check (highest band, then total), or of its first setback when no check was a flourish and there was one; plus `line`, the first line of the setback section, on a setback, else `pick`. A scene without a check: `pick`, `how`, `other` of the last decision. `band` is always present when a check was rolled (`rpg-expedition`, `rpg-quests` and `rpg-hub` read it). Full detail is on the page |

### 5.3 Shared read contracts

`rpg-chronicle` may read `rpg-story.pages.*` and links to `/r/{runId}/again`. `rpg-hub` may read `rpg-story.festivals` to
show an open festival. Only this module writes them.

### 5.4 Private documents, realtime, device-local

- Private documents: none in v1 (4.12 later).
- Realtime: `rpg-story.live` (4.13). Nothing on it changes state.
- `localStorage`, all with an in-memory fallback: `rpg-story.read.{runId}`, `rpg-story.seen.{runId}.{key}` (reveals already
  watched), `rpg-story.toast.{chapterId}` (unsent draft). Read entries for runs done more than 30 days ago are pruned on
  start.

### 5.5 Versioning

`v` on every document. A page with a higher `v` shows `needs-update`. New mark kinds must be ignorable by `walk` (it
returns a gate, and the screen shows `needs-update`), so an old phone can never corrupt a newer page.

---

## 6. Content needed

Scenes, pulls, banter and festival lines come from the content packs. This module owns the strings below in
`strings.ts`, each linted with `lintTemplate`. Tone: dry, warm, a harbor with paperwork. No pronouns for heroes, no
lesson, never a word about who was not there.

### 6.1 Quantities

| Set | Count | Used |
|---|---|---|
| In Sync lines | 10 | after an alike vote, when content has no line of its own |
| Split lines | 8 | when two shells open differently |
| Coin results | 8 | when the current decides |
| Sway lines | 4 spent, 4 received | Sway chip |
| Generic heaves | 9 (3 first, 3 middle, 3 last) | pulls without their own lines |
| Held-end lines | 4 | movement 3 |
| Oona's toast reactions | 12, plus 4 for a raised cup | after each toast |
| Toast starters | 10 (5 shown, keyed by chapter) | toast field |
| Star ideas | 40 | "Suggest something" |
| Paw and Grit lines | 6 | check panel |

Lines are picked with `hash32(runId + beatId) % n`, so both phones show the same one. Star ideas and starters may differ
per phone.

### 6.2 Decision lines (examples)

1. In Sync: "Two shells, one answer. Dabble has asked you to stop doing that, it ruins the suspense."
2. In Sync: "You both said it. Somewhere a form is being filled in with a single signature line."
3. Split: "Two good answers. The sea has room for one at a time."
4. Split: "One of you is right and so is the other. Awkward."
5. Coin: "The current thinks about it, and goes {winner's} way. {other} gets the next one."
6. Sway spent: "{winner} had the Sway, and has now spent it with great dignity."
7. Paw: "{lender} leans in. Three dice, best two. This is technically cheating and entirely allowed."
8. Grit: "That went badly in a useful way. Grit +1."

### 6.3 Festival lines (examples)

1. Oona, before: "Quiet! QUIET. There are words. I have them here on a napkin."
2. Oona, after a toast: "That is going on the wall. We have no wall. We will build one."
3. Oona, after a toast: "I am not crying. It is spray. We are indoors."
4. Oona, a raised cup: "No words. Just the cup. That is how my grandmother did it, and she was understood in four ports."
5. Toast starters: "To {hero}, who held the rope." / "To {hero}, for the business with the ladder." / "To {hero}: again,
   sometime?" / "To {hero}, who knew." / "To {hero}, and biscuits."
6. Star ideas: "Second Helping", "Dry Socks", "Mind the Step", "The Good Spoon", "Half Past Tea", "Left at the Buoy", "Old
   Reliable-ish", "Your Turn".

### 6.4 Generic heaves (examples)

- First: "The rope complains. Then it gives a paw's width, as if doing you a favor."
- Middle: "Something inside the knot goes *tk*. It sounds embarrassed."
- Last: "And then there is no knot. There is only a rope, looking relieved."

### 6.5 A worked example (fixture-sized, for the dev route and tests)

```ts
{ id: 'fx0-fork', title: 'The Toll Goose', regionId: 'fx0-practice-shoal', kind: 'scene', sections: [
  { id: 'start', beats: [
    { k: 'line', who: 'narrator', text: 'A goose stands across the plank. It has a hat, so it is official.' },
    { k: 'line', who: 'hero-a', text: 'Do we pay it?' },
    { k: 'line', who: 'hero-b', text: 'I think it pays us, if we stand here long enough.' },
    { k: 'spotlight', trait: 'wits', atLeast: 2, text: '{hero} notices the hat says Property of a Different Goose.' },
    { k: 'choice', lead: 'alternate', options: [
      { id: 'pay', label: 'Pay in biscuit', to: 'paid', set: [{ flag: 'goose-fed' }] },
      { id: 'hat', label: 'Ask about the hat', to: 'hat', needs: { trait: 'wits', atLeast: 2 } } ] } ] },
  { id: 'paid', beats: [ { k: 'line', who: 'narrator', text: 'The goose issues a receipt. It is a smaller biscuit.' } ] },
  { id: 'hat', beats: [ { k: 'line', who: 'narrator', text: 'The goose removes the hat slowly and is, at once, just a goose.' } ] } ] }
```

(`rpg-content` owns the real fixture; this shows the shape this module must play.)

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All through `rpgMoments`; this module never states an amount.

| Moment | Call | Who | Once per |
|---|---|---|---|
| A run I took part in is done | `nodeDone(runId, 'rpg-story')` | each partner in `took`, on their own phone | run |
| In Sync | `jointAct('vote.' + runId + '.' + beat + '#' + visit, 'rpg-story')` | each voter's phone, when it sees the mark | vote |
| Both ends held by the two of you | automatic: `finishRun` with both in `took` writes `joint.run.{runId}` | the kit | run |
| A late paw | `jointAct('run.' + runId, 'rpg-story')` | the partner who came later | run |
| Line tied | `milestone('chapter', chapterId)` | each phone | chapter |
| First scene ever | `firstTry('rpg-story')` | me | member |

XP is the kit's (scene 8, +25% when both took part). A scene played by one partner gives both heroes the same XP and
parcels.

**Notices** (never a second for the same thing, never a reminder):

| When | Call | Resolved |
|---|---|---|
| My Crossroads vote is sealed, my partner's is not, they are not in the run | `waiting('vote', runId, link)`; a no-op when the kit's `together` notice for this run is already out | vote opens or run finishes |
| I leave the festival having toasted or offered a name, and something there is open for my partner | `waiting('together', 'festival.' + chapterId, '/r/{runId}/festival')` | both toasts in and the star named |

No notice for an ordinary scene, a held end (the run already has its notice), the Sway, or a late paw.

**Feed**: chapter tied, weight 3, dedupe `rpg.chapter.{chapterId}`, the chapter's own `feed.tied` line with any sentence
containing `{star}` left out if no star is named yet; star named, weight 2, `rpg.star.{chapterId}`, "There is a new star
over {region}. It is called {star}."; toasts read, weight 1, `rpg.toast.{chapterId}`, "Oona read the toasts at {region}.
Everybody heard. Everybody." The text of a toast is never in the feed. Ordinary scenes never post.

**Keepsake**: one card per chapter through `keepsakes.saveCard({ kind: 'rpg-chapter', id: chapterId, moduleId: 'rpg-story',
day, title: '{chapter title}, tied', lines, art: '🪢', palette: 'gold', link: '/r/{runId}/again', by: 'raft' })`. Lines: both
hero names, the star's name, each toast. Saved once both toasts and the star are settled, or by the first phone to open
the festival 7 days or more after the tie with whatever exists then. `cardAt` guards it.

**Stats** (shared only): `bump('rpg.insync')` and `bump('rpg.flourishes')` by the phone whose CAS recorded the mark.
`rpg.chapters`, `rpg.nodes` and `rpg.together` are counted by the kit. Nothing is counted per person.

---

## 8. Juice and delight

- **Shells** open on both phones within a second of each other; when alike, the two halves click into one shell and
  the Tether pip slides out of it.
- **The Sway** is a small brass weathervane. It visibly walks from one portrait to the other. Tapping it at any time
  makes it squeak and says who has it.
- **Dice** are the kit's; the unused third die is nudged off the table by the lender's paw.
- **A setback** gets the best sound: a slow slide and a single polite honk (`rpgSfx.settle` pitched down), then the Grit
  pip pops in.
- **The rope**: tightens with a rising creak tied to the bar; the haptic is one tick per third of the bar; when both pull at
  once the rope hums and turns gold between the two hands. Letting go sags it by an eighth, visually only.
- **The line lighting** is the biggest moment in the module: 400 ms of quiet first, then `lineLit`, the gold bead runs
  the line, `celebrate('stars')` once, both heroes high-paw. Skippable, and replayable from the page.
- **Oona's reading**: text appears in large hand-lettered capitals for her own lines only. The toast itself is shown
  exactly as written.
- **Fray** gets something to do in every solo scene: on a check it covers its eyes (it has a loose end that serves);
  holding a rope end it is pulled out very straight.
- **Fast-forward** makes the portraits nod in time. No sound.
- **Small discoveries**: tapping a portrait three times makes that character look at you; the goose never does.
- After a month: pages with both picks on them read like a diary of small disagreements, and the chart fills with
  names only the two of you understand.

Timings are the kit's where a kit component plays them. This module adds: option settle 180 ms, Sway pause 900 ms, coin
1,400 ms, line light 1,600 ms. Each can be skipped with a tap and is instant under `quickReveals`.

---

## 9. Accessibility and settings

- Everything works with taps only: no drag, no required press-and-hold (Pull latches on tap; fast-forward has a "Skip to
  the next choice" item in the Log).
- No timed input anywhere. The countdown before a live pull starts nothing that can be late.
- Reduced motion: coin, Sway walk, rope hum and line lighting become one cross-fade each; no countdown; no confetti.
- Typewriter off (`useRpgUiPrefs`) shows whole lines at once. Screen readers always receive the whole line once, in a
  polite live region; the typing text is hidden from them.
- Focus moves to the new line on advance and to the first option at a decision. Order: speaker, text, panel, actions.
- Nothing by color alone: shells carry names, the Sway has a text chip, bands have labels, my end and theirs are
  labelled, the outlined answer also says so in words.
- `rollSentence` provides the dice result as text. Pips are read as "Paws, 2 of 3".
- Touch targets 44 px or more; options 48 px or more; Pull 96 px.
- 200% text: single column, nothing clipped; no horizontal scroll at 360 px; both themes.
- Star and toast fields accept any script and right-to-left text.
- Keyboard: Space, Enter, arrows, 1 to 4 for options, P to latch the pull.
- Settings: none of its own. Uses reduced motion, sound, haptics, typewriter, quick reveals, and `dontWaitForMe`.

---

## 10. Acceptance checklist

1. `/f/rpg-story/r/{id}` plays a run of kind `scene` from any of the authored shapes in 4.2 to its last line, and
   "Onward" returns to `run.returnTo`.
2. Two phones with the same page show the same steps, picks, dice and lines (property test over random marks, and
   checked in the browser).
3. Reloading at any beat returns to the same line on that phone; a decision already made cannot be made again.
4. Hold to fast-forward stops at every decision and never skips one.
5. Alternating choices alternate between partners across scenes; "You pick" passes the lead; if the lead leaves, the
   other can pick without reloading.
6. A Crossroads shows no hint of the partner's vote before both are sealed. Alike gives In Sync, +1 Tether and one
   joint act half on each phone.
7. A split with no Sway offers both buttons; "Let the current decide" needs both nods when both are here and one
   otherwise; the overruled partner holds the Sway afterwards.
8. The next split is won by the Sway holder with no buttons, and the Sway moves to the other partner. No sequence of
   splits overrules the same partner twice running (property test, 10,000 sequences).
9. "Talk it over" opens Chat with an unsent line and reopens the vote; the map can still be continued without Chat.
10. In a Together Crossroads the present partner can seal early, sees the Together card, and can continue with Fray only
    when the gate is `released`; the absent partner then holds the Sway.
11. A check shows both heroes' odds; a lent paw rolls three dice and keeps two; Grit adds 1; all four bands continue
    the story; a setback adds 1 Grit; leaving and returning shows the same dice.
12. Paws, Grit and Tether on the expedition change exactly once per scene, also when the app is closed right after a
    roll.
13. A pull can be completed live, and with each end done on a different day; the line lights when the second end is
    done, on both phones, and the map shows it.
14. After a tie-up exactly one chapter is tied, `campaign.chapterId` moved on by one, and the next expedition can start
    although no toast has been written.
15. With channel messages blocked, a live pull still completes on both phones.
16. Toasts are hidden until both are in, then read on both phones; the star shows the agreed name on the chart; both
    can be done days later from the festival link.
17. With one Tender only, every fixture scene including the tie-up completes, with no seal, no Sway and no waiting.
18. Content containing `pick` and `unsaid` plays through in v1 without an error or a dead end.
19. Offline: a cached scene can be read; decisions show the signal line; nothing typed is lost.
20. **Two-phone scenario** (`e2e.play.mjs`, fixture chapter):
    a. A and B open `fx0-fork`. A leads and picks; B's options are disabled, then B sees the pick. Both finish; one
       receipt.
    b. Both open `fx0-vote` and seal different options. Both nod; the coin lands the same on both phones; the Sway chip
       shows the overruled partner. A volunteers for the check, B lends a paw, A rolls; both see the same three dice.
    c. A second run of `fx0-vote`, split again: the Sway decides without buttons and changes hands.
    d. A opens `fx0-tie-up` alone, takes an end, completes it, sees "Your end is held", and leaves. B opens it, completes
       the other end; the line lights on B. A reopens and sees it light too.
    e. A writes a toast; B sees that one exists but not its text; B writes theirs; both see both. A offers a star name, B
       counters, A accepts; both charts show it.
    f. A opens `/again` for `fx0-vote` and sees both picks on the page. Screenshots at 360 px, both themes.

---

## 11. Build notes

### 11.1 Size and files

Size L: about 2,300 lines without tests. Build in this order; each stage is playable.

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | `id: 'rpg-story'`, title "Scenes", tagline "Short scenes, two votes and one rope", icon 🪢, `listed: false`, `order: 50`, `shelf: 'adventure'`, `models: ['coop', 'shared-state', 'realtime']`, `minutes: [1, 5]`, `soloPlay: 'stand-in'`, `load` | 25 |
| `App.tsx` | `RpgGate`, routes, provider | 80 |
| `script.ts` | authored shapes → `Script`, `PullModel` | 220 |
| `rules/walk.ts` | `walk`, conditions, options shown, spotlight | 220 |
| `rules/vote.ts` | alike, resolve, Sway, coin, nods | 120 |
| `rules/check.ts` | who may try, who may lend, mark from draft | 90 |
| `rules/pull.ts` | ends, step gating, asks, bar, Fray's end, late paw | 180 |
| `rules/outcome.ts` | `ledger`, `outcome`, `chapterOf`, facts | 150 |
| `rules/festival.ts` | toast and star transitions, card readiness | 90 |
| `page.ts` | create, CAS writers, hooks, finish sequence | 240 |
| `Player.tsx`, `Log.tsx`, `PageView.tsx` | reading | 300 |
| `ChoicePanel.tsx`, `CrossroadsPanel.tsx`, `CheckPanel.tsx` | decisions | 330 |
| `TieUp.tsx`, `PullEnd.tsx`, `LineLit.tsx` | the rope | 270 |
| `Festival.tsx`, `ToastCard.tsx`, `StarCard.tsx` | the party | 220 |
| `live.ts`, `local.ts`, `strings.ts`, `dev.tsx` | channel, device storage, copy, dev route | 230 |
| `README.md`, `e2e.play.mjs`, `*.test.ts` | per the platform contract | — |

Stages: (1) script, walk, player, finish; (2) choice, Crossroads; (3) checks; (4) pull and line; (5) toast and star; (6)
page view, notices, feed, card.

### 11.2 Pure units to test

- `script`: each authored shape in 4.2 gives the same `Script`; missing ids; duplicate ids; festival append; every real
  scene in installed packs parses and `walk` reaches an end from every option and band (exhaustive to 2,000 paths a
  scene, then sampled).
- `walk`: determinism; loops with visits; the 300-beat guard; changed content; frozen facts ignore later flag changes.
- `vote`: the full Sway table; `way`; nods with someone leaving; reopened rounds; the never-twice property.
- `check`: who may lend in each presence case; dice independent of paw toggling order; clamps.
- `ledger` and `outcome`: order of clamps; flags to the page's chapter; no double counting on repeated finish.
- `pull`: step gating when someone joins or leaves; `no-repeat`; bar rates; Fray completing a half-pulled end; late paw.
- `finish`: fault injection between every pair of steps in 4.10 leaves one tied chapter, one Sway move, one receipt.
- `festival`: offer turns, the hat, `stale` from `nameStar`.
- `strings`: `lintTemplate` on all.

### 11.3 Requests to sibling modules, each with a fallback

| # | To | Need | Fallback used until then |
|---|---|---|---|
| S1 | `rpg-save` | `finishRun` for a `tieup` ties the run's own chapter, not `campaign.chapterId` | the chapter guard in 4.10 step 2 and finishing at the knot |
| S2 | `rpg-save` | pages are kept here, so `run.scene` may stay a short summary | mirrored as in 4.10 step 4 |
| S3 | `rpg-engine` | **Resolved**: beat `id`, option `way`, `goto` with `if`, `PullDef.steps` | import the engine's types; keep the older spellings of 4.2 and 4.9 readable |
| S4 | `rpg-content` | **Resolved**: `index.pull(id)` | search `snarls[].pull`, then the generic pull, when an id is unknown |
| S5 | packs | explicit ids on `crossroads`, `check`, `pull`, `toast`, `name`, `pick`; both-hero coverage; Together tags | positional ids, which are safe only until a scene is edited |
| S6 | `rpg-hub` | an open festival in its card for two (reads `rpg-story.festivals`); skip its own line-lit ceremony on a phone that saw it here | the notice link; seeing it twice is harmless |
| S7 | `us-common-kit` | `handoff({ to: 'us-chat', action: 'compose', … })` | when `canHandoff` is false: `nav.open('us-chat', '/')` without a draft |

### 11.4 Development and testing

`rpg-content`'s fixture chapter `fx0` and `rpg-save/testing` (`seedCampaign`, `createFakeServer`) cover every path before any
pack exists. `/dev` (guarded by `import.meta.env.DEV`) seeds a campaign on `fx0`, opens each fixture scene with
`rpg.openRun({ origin: { free: true } })`, and has switches for "partner Ashore", "gate released" and "drop channel
messages". The tie-up needs `campaign.chapterId === 'fx0'`, otherwise the chapter guard will correctly refuse to tie.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| Authored shapes keep moving while packs are written | one adapter file, tested against every installed scene |
| Two phones walk differently | frozen facts and cast; one pure function; property tests |
| A tie-up ties the wrong chapter | finish at the knot; guard; fault-injection test |
| Live pull feels laggy | each phone animates itself; the channel only changes speed and shimmer |
| Scope | stages are cut from the end: page view polish, star "hat", clue "Call it across" (show clues directly) |

### 11.6 v1 and later

**v1**: line, banter, choice, Crossroads with Sway, check, spotlight, give, goto, pull, toast, star name, page, feed, notices,
keepsake card. `pick` and `unsaid` pass through as in 4.11 and 4.12.

**Later**, in order:

1. Bunk pick (4.11).
2. One-word reactions: after a partner's choice, the other taps one of six words ("Bold.", "Sure?", "Classic.", "Ha.", "Yes!",
   "Hm."). It is stored on the mark and changes the next banter line when the banter set has a variant for it; it can
   also be added from the page.
3. The Unsaid (4.12), with its own review of privacy and wording.
4. Festival extras: a second round of toasts for a re-visited island; a printable page.
5. Read-aloud of lines with the device voice.

### 11.7 Where this spec settles or changes other documents

1. **The absent partner receives the Sway** when a Together Crossroads or pull continues with Fray, as in the module
   brief. `rpg-pack-shallows` says no Sway changes hands; the brief wins.
2. **A tie-up run finishes at the knot.** Festival beats belong to the page and never hold up the map.
3. **Pull ends are first tap, not a sealed pair** (`rpg-pack-shallows` 4.8 rule 1): nothing is at stake, and Swap ends covers
   the rest.
4. **Paws and Grit are committed with `finishRun`**, not by `patchExpedition` when the dice are rolled (`rpg-save` 4.7). The
   player sees the change at once either way.
5. **Star names are at most 18 characters** here (the kit allows 24), because the chart shows 18.
6. **The scene's shared state is the page**, not `run.scene`, which cannot hold dice, both picks, rope ends or toasts.
7. The Live kit's session is not used; the ready check is taking an end, and the countdown is `syncedCountdown`.

---

## Changes

Items marked * touch something that may already be coded.

1. * 4.9 rules 8 and 10, section 7: the pull no longer calls `jointAct('pull.…')`. It paid the same tie-up a second time beside
   the kit's own `joint.run.{runId}`, and credited a partner who had not pulled yet. Only a late paw calls
   `jointAct('run.' + runId)`.
2. * 4.3, 4.7, section 5: checks count the bonus from gear, Knacks and `straight-story`; `cast[].plus` and `mark.bonus` are new
   (treat a missing value on an older page as 0).
3. * 5.2: the Yarn keys of a scene are now `band, trait, total, line | pick` or `pick, how, other`.
4. 3.9: "Stay for the Kettle".
5. 4.9, 11.3: the engine's `PullDef.steps` and `index.pull` are published; S3 and S4 are closed.
