# rpg-chronicle — The Yarn (chronicle and codex)

Feature · size M · priority 2 · depends on `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`,
`rpg-ui` · lives in `src/features/rpg-chronicle/` · route `/f/rpg-chronicle`

Binding: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/rpg/_overview.md`. Vocabulary is the overview's, section 2.2.
This module is a **reader**. The Yarn and the codex belong to `rpg-save`, scene pages to `rpg-story`, Kettle evenings to
`rpg-campfire`. Where this spec settles a conflict between those documents, section 11.4 says so.

---

## 1. Summary and fantasy

Dabble, the Ropewalk's duckling apprentice, writes down everything the two Tenders do. Dabble is sincere, very
impressed, and gets one detail wrong per entry. The Yarn is that book: a twenty-second recap of what is new, every scene
with both partners' picks on it, a journal of joint moves, and a cabinet of small lost things you settled together.

The fantasy: **somebody has been keeping our story, and we come out of it rather well.**

**First thirty seconds.** The book opens on a page about you two by name. Three short sentences say what happened, one of
them miscounts something, and a card says what Fray did on your orders. One tap leads to the scene your partner played
at lunch, with the exact line that was picked.

**After a month.** The Yarn is long enough to argue with. Old choices are there with both names on them, the cabinet has a
shelf of settled oddities with the date each one calmed down, and no line has changed since the day it was written.

It answers two known complaints about co-op campaigns: "I missed the dialogue" (every scene can be read again, with the
picks) and "the campaign quietly ended after a gap" (one page brings either partner up to date without a word about the
gap).

---

## 2. Modes and two-player model

No modes, no turns, no realtime channel. The model is a **shared record with a private bookmark**.

| | Both partners | Only one partner |
|---|---|---|
| So Far | Each phone shows what is new since *that* partner last looked, so the two pages differ | Same |
| Chapters, scene pages | Identical on both phones; both picks visible to both | Fully readable alone. A scene played by one partner is offered to the other as "Read it" |
| Splice Journal, Lost and Settled | Identical | Identical |
| New entries while reading | Arrive by sync within a second or two and wait under a pill; the page never jumps | Same |
| Legends (later) | One line each per page; the second line answers the first | Add your line; it stays until there is another |

- **Synced documents** do all the work. Everything shown is derived on the phone by pure functions, so both phones agree.
- **Compare-and-set:** none in v1. The module's only document has a single writer.
- **Private documents:** one, my bookmark (5.2). My partner cannot see when I last read the book, and no screen
  implies it.
- **Partner offline or away:** nothing changes. No screen says who has not read, not played or not answered something, or how
  long anything took.
- **One Tender only** (`useParty().fray`): fully usable. Fray is named as the other end where it held one.
- **Me offline:** everything already synced can be read. Chapter text not yet cached shows the offline notice for that
  part only (3.8). Moving the bookmark is a plain write and queues.

---

## 3. Screens and flows

### 3.1 Routes

`App.tsx` = `RpgGate` (`whenNone`: `RpgNotice kind="no-hero"` with a button to `rpgLinks.hub()`) around `RpgUiProvider quiet`
around the router.

| Path in `/f/rpg-chronicle` | Screen |
|---|---|
| `/` | So Far (first tab) |
| `/c` | Chapters (second tab) |
| `/c/:chapterId` | One chapter's timeline |
| `/c/:chapterId/e/:entryId` | The same timeline, scrolled to that entry, which glows once |
| `/c/:chapterId/s/:runId` | One scene page |
| `/splices`, `/splices/:spliceId` | Splice Journal (third tab); the second opens the page's sheet |
| `/settled`, `/settled/:family/:tier` | Lost and Settled (fourth tab); the second opens the slot's sheet |
| `/e/:entryId` | **Deep link contract of `rpgLinks.yarn(id)`.** Resolves, then replaces itself (4.9) |
| `/dev` | dev builds only: seeds the fixture book (11.5) |
| anything else, `/c/:id/e`, `/c/:id/s` | replaced by the nearest parent above |

Tabs use the UI kit's `Tabs` with four short labels: **So Far · Chapters · Splices · Settled**. Switching tabs uses
`nav.go(path, { replace: true })`, so Back leaves the book instead of walking the tabs. Sub-pages are pushed. The last tab is
**not** remembered: the book always opens on So Far.

### 3.2 So Far (`/`)

**Purpose:** know the story in 20 seconds.

Layout at 360 px, top to bottom:

1. `NpcPortrait npcId="dabble"` 56 px beside the opening line, in the `yarn` voice.
2. **The tale**: one to three sentences as a paragraph list, each with a small `NodeGlyph` or `MarkIcon`. Tapping a sentence
   opens its entry in the chapter timeline.
3. **Up to four highlight cards**, each a `ListRow` with a glyph, a label and one line: **A choice**, **Best roll**, **Funniest
   setback**, **Fray, on your orders** (4.4). A card with no material is not drawn.
4. Primary button **Turn the page**: marks this recap as read (4.3), then opens the newest chapter. Quiet button **Read this one
   again** appears only in the "nothing new" state.
5. **On the shelves**: three plain links with a fact each: "Chapter 3, Postage Due", "2 Splices written down", "41 Loose
   Ends settled".

| State | What is drawn |
|---|---|
| First visit ever | Recap from the first entry, or the newest 60 if there are more; opening line from the `first` set |
| New entries | as above |
| Nothing new | The previous recap again under "The last page you turned", with an opening line from the `quiet` set. Never "nothing happened" |
| No entries at all | `EmptyState` icon 🧶, title "The first page is blank", body "Dabble has sharpened a pencil. Then the other end of the pencil.", button "To the map" |
| Entries arrive while I read | A pill above the tale: "Dabble has added something". Tapping re-composes the recap with the wider window. Nothing moves until tapped |
| Loading | `RpgNotice kind="loading"` |

### 3.3 Chapters (`/c`)

A vertical list, newest first, of every chapter from chapter 0 to `campaign.chapterId`. Each card: `RegionBackdrop` strip
72 px, "Chapter 3", title, and one fact line: for a tied chapter the day it was tied and its star ("Tied 14 March · under
Second Helping"); for the current one "Being written". Below the newest: a dotted line and "The line goes on from here."
Chapters beyond the current one are never named, drawn or counted.

### 3.4 One chapter (`/c/:chapterId`)

**Purpose:** find a moment and read it again.

1. Header: title, region, star name. When the chapter is tied, **"As Dabble tells it"**: the chapter's own three `recap` lines
   when the pack has them.
2. Filter: `SegmentedControl` **Everything · Scenes · Choices**. "Choices" keeps scenes whose page or entry holds a pick.
   The filter resets when leaving the chapter.
3. **Timeline**, oldest first, in sections. A section starts at each `expedition.set-out` ("First outing", "Second outing", ...);
   entries before the first one are "Before setting out", entries after `line.tied` are "Since then". The last section is
   open, earlier ones are collapsed with a count of scenes ("Second outing · 3 scenes"). A deep link opens its section.
4. Rows, by type:

| Row | Shows | Tap |
|---|---|---|
| Scene, tie-up | Title in bold, Dabble's line, up to two pick chips ("Moss: Pay in biscuit"), a **Read it** tag if I was not in the scene | scene page |
| Untangling, knotty, Snarl | Encounter or Snarl name, Dabble's line, small settled figure | expands in place: rounds, Splice, "Fray held an end" |
| Camp | Dabble's line, kettle glyph | `rpg-campfire` `/r/:runId` when that feature exists |
| Line tied, star named, level, station, gift, two-key, errand, Waymark, sworn, Splice | Dabble's line with a glyph | Splice → its page; star, line → nothing |

   Runs of three or more plain untanglings with nothing between them fold into one row ("Four untanglings along the way") that
   unfolds on tap.
5. Entries newer than my bookmark carry a small dot labelled "New ink". It fades when the bookmark moves.

Rows render 60 at a time; **More of this chapter** adds the next 60. Empty filter result: "No choices in this stretch. Plenty
of rope, though."

### 3.5 A scene page (`/c/:chapterId/s/:runId`)

**Purpose:** what was said, what each of us picked, and the door to the full text.

1. **Plate** (Hearth level 2 and up): `RegionBackdrop variant="scene"` 140 px with `HeroPair` and up to one `NpcPortrait` of the
   scene's first speaking character. At level 1 the header is type only. **The text is never gated.**
2. Title, region, day (`formatDay`). Dabble's line.
3. **"What was picked"**: one card per mark on the page, in order (4.6): choices, Crossroads with both names and both picks,
   checks as `DiceTray instant`, the pull's two ends.
4. Tie-ups also show **The party**: the star's name, and both toasts when both are in.
5. Primary button **Read it again** (or **Read it** when I am not in `took`) → `nav.open('rpg-story', '/r/{runId}/again')`,
   which shows every line. For a tie-up whose festival is still open for me: secondary **Join the party** →
   `/r/{runId}/festival`.
6. Previous and next scene in this chapter, as two quiet links.

| State | What is drawn |
|---|---|
| Page document missing, entry present | Title and Dabble's line, the pick from the entry's data if any, no read button, "The rest of this page got damp." |
| Scene id unknown to the loaded content | Page title and marks still show (labels are stored on the page); Dabble's generic line |
| `rpg-story` not registered | Same as above without the button |
| Neither entry nor page | `RpgNotice kind="error"`, detail "That page is not in the Yarn on this phone yet.", button to `/c` |

### 3.6 Splice Journal (`/splices`)

**Purpose:** a scrapbook of your joint moves.

A pair of Callings can make at most **two** Splices (A opens and B finishes; B opens and A finishes), or **one** when both
Tenders share a Calling, and Callings do not change. The other slots of the 36 belong to other pairs. The page says so, so
it never looks like an unfinishable collection.

1. **Yours to tie**: one or two large pages. Found: both `CallingCrest`s joined by the splice glyph, the name in large type,
   "Moss opens, Pip finishes", what each half does (`explainEffects`), "First tied 2 March", "Tied 14 times" when the count
   is over 1. Not found: crests in outline, the name hidden as "A Splice with no name yet", and "Three pips of Tether, then one of
   you opens and the other finishes."
2. **Other crews' Splices**: a 6 by 6 grid (rows open, columns finish) of 44 px cells, all silhouettes: two small crests in
   outline. Tapping one says "Whipcord opens, Lightkeeper finishes. Another pair's to name." Found cells (possible after a
   content change) show normally. Caption: "Thirty-six ways to tie two Tenders together. These belong to other pairs."
3. No fraction, percentage or bar.

The grid is one table with row and column headers for assistive tech and scrolls inside its own container only if text scaling
makes it wider than the screen.

### 3.7 Lost and Settled (`/settled`)

**Purpose:** a cabinet of the small lost things, and the rules you learned from them.

Top line: "{n} settled, all told." from `useCounters()['rpg.settled']`. Then eight **family shelves**, in `CORE_IDS.families` order:

- Shelf header: family name, or "Some sort of {shape hint}" until one member is settled (6.4).
- Four 72 px slots by tier: `LooseEnd still mood="settled"` with its name, or `silhouette` with "Not met".
- **Rule card** under the shelf, once learned (4.8).
- Shelves with nothing found collapse into one row at the end: "And some shelves with only dust."

Tapping a found slot opens a `Sheet`: figure at 120 px, name, codex line, "First settled 9 March", "Settled on 14 outings", "Became: a
claim ticket for its owner", what it does (up to three `explainOrder` lines), and **Cousins**: regional variants found, each with
figure, name and region. Tapping a silhouette gives a toast from 6.4. Empty cabinet: `EmptyState` 🧦 "The cabinet is ready. Dabble
has labelled the dust."

### 3.8 Loading, offline and content

Yarn, pages and codex come from the local cache and render at once. Content loads per screen: So Far needs the chapters of the
entries it shows; a chapter page needs its own; the Splice Journal needs core only; the cabinet needs core, then the chapters
that hold ids core does not know.

| Status | Behavior |
|---|---|
| Content loading | Rows appear immediately with lines that need no names; `Skeleton` in place of titles, up to 600 ms, then the generic noun |
| `missing`, reason `offline` | Inline notice at the top of the list: "The pictures and names for this chapter need a signal." with Retry; rows remain |
| `missing`, reason `not-built` or `bad-pack` | Generic nouns, no notice |
| Unknown Loose End id after loading | Listed under the last shelf as "Something unlabelled", with date and count |

---

## 4. Rules and mechanics

Everything in this section except 4.3's write is a pure function in `src/features/rpg-chronicle/logic/`, with the clock and ids passed
in. `Math.random` is not used anywhere.

### 4.1 Facts: one adapter for Yarn entries

`facts(e: YarnEntry): Facts` is the only code that reads `entry.data`. Every field may be absent.

```ts
interface Facts {
  id: string; at: number; kind: Id; chapterId: Id; by: MemberId | 'both' | 'fray';
  runId?: string; defId?: Id; result?: string; fray: boolean;         // data.fray === 1
  rounds?: number; splice?: string; closest?: number; best?: number;   // battle
  band?: CheckBand; pick?: string; other?: string; how?: string;       // story: labels, not ids
  total?: number; trait?: Id; setbackLine?: string;                    // optional extras (data.line)
  frayFor?: MemberId; frayRule?: number; fraySkill?: Id;
  name?: string; to?: string; level?: number; baseId?: Id; stationId?: Id; index?: number;
  title?: string; fish?: string; spot?: string }                       // names, not ids: errand, galley.page, fish.first
```

Wrong types are treated as absent. `level.up` reads its number from `data.to`; `gift.given` reads a member id from `data.to`;
`galley.page` reads `title` from `data.recipe`; `station.built` reads `stationId` from `data.station`.

### 4.2 Dabble's lines: a text that never changes

`tell(e, ctx) → string` turns one entry into one sentence.

```ts
interface Variant { id: string; text: string; needs?: (keyof Facts)[]; when?: (f: Facts) => boolean; since?: number }
export const BANK: Record<Id /* kind */, { one: Variant[]; many?: Variant[] }>;
```

1. **Authored line first.** For `run.scene` and `run.tieup`, when the loaded scene has its own Dabble line (`scene.yarn`, a
   string), use it. Same text for every couple, and it is better than a template.
2. Otherwise take the kind's `one` list. An unknown kind uses the `generic` list.
3. Keep variants whose `needs` are all present in the entry, whose `when` passes, and whose `since` (default 0) is at or before
   `e.at`. Eligibility depends **only on the entry**, never on what content is loaded or who is reading.
4. Pick the eligible variant with the highest `hash32(e.id + '|' + variant.id)`; ties by id.
5. Fill with `fmt`.

Consequences, each tested: the same entry reads the same on both phones and forever; adding variants later does not change old
lines, because a new variant carries `since` = its release time; a shipped variant is never edited or deleted, only given
`until?: number` (the mirror of `since`).

**Tokens** (all optional; a line needing an absent one is not eligible, except names, which fall back):

| Token | Value | Fallback |
|---|---|---|
| `{who}` | the hero who did it; "The Tenders" when `by` is `both`; "Fray" when `fray` | "A Tender" |
| `{a}`, `{b}` | both hero names in seat order | "one Tender", "the other" |
| `{thing}` | encounter, Snarl, scene, item or station name from content | per kind: "a small tangle", "a large tangle", "a stop along the line", "something useful", "the lodge" |
| `{place}` | region name | "the Latitudes" |
| `{rounds}`, `{miscount}` | rounds, and rounds + 1 | not eligible |
| `{pick}`, `{other}`, `{splice}`, `{name}`, `{level}`, `{title}`, `{fish}`, `{spot}` | from facts | not eligible |

Names go through `cleanName`. A renamed Tender appears under the new name in old lines; that is intended, and it is the only
thing about a line that can change.

**The wrong detail.** Dabble's error is always about Dabble or a count ("I had it down as five"), and the true figure is in the
same line or on the row. Dabble is never wrong about who did something, what was picked, or how it ended.

### 4.3 The recap window and my bookmark

`SeenDoc { cursor, prev }` (5.2). `fresh` = entries with `at > cursor`, from `useYarn({ since: cursor, limit: 200 })`.

1. On mounting So Far, freeze a **window** in component state: `(cursor, top]`, `top` = the newest `at` then. If `fresh` is empty,
   the window is `(prev, cursor]` and the state is "nothing new". With no document yet: `(0, top]`, or from the 60th newest entry.
2. The window does not react to later entries or to my own bookmark write. The pill in 3.2 sets `top` to the new newest.
3. **The bookmark moves** (`prev = window start`, `cursor = top`) when I tap **Turn the page**, or when the recap has been on a
   visible screen for 6 seconds in total. Leaving sooner keeps it new.
4. `cursor` never moves backwards. With two devices of mine, the larger `cursor` wins: before writing, compare with the current document
   and skip if it is already at or past `top`.
5. The hub has its own bookmark for its own card. The two are independent on purpose; reading the card does not empty the book.

### 4.4 Composing So Far

`composeRecap(entries, { me, partner, start }) → { opener, tale: TaleLine[], cards: Card[] }`, target **20 seconds, at most 75 words**
in `opener`, `tale` and `cards` together.

**Cards first** (each uses the newest qualifying entry; an entry used by a card is not used in the tale):

| Card | Qualifies | Line |
|---|---|---|
| A choice | scene entry with `pick`; prefer one with `how`, prefer not by me alone | `in-sync`: "In Sync: {pick}." · `sway` or `coin` with `other`: "{pick}. The other idea was: {other}." · else "{pick}." |
| Best roll | `band === 'flourish'`, highest `total`, then newest; else the highest `best` | with `trait` and `total`: "A flourish on {trait}, {total} on the dice." · flourish only: "A flourish. Dabble drew a box around it." · battle: "One tug undid {best} at once." |
| Funniest setback | `band === 'setback'` or kind `run.regroup` | `setbackLine` when present, else a line from the `setback` set (6.3) |
| Fray, on your orders | `fray.held` with `frayFor === me`; else an untangling with `fray` set, result not `regroup`, and `by === partner` | with a rule: "Standing Order {frayRule}, {fraySkill}. It worked. Fray would like it framed." · else a line from the `fray` set |

No card says whose roll or whose setback it was. That is on the scene page, where it is a record and not a headline.

**Then the tale.** Score each remaining entry: kind weight, +3 if `by === partner`, +1 if `both`.

| Weight | Kinds |
|---|---|
| 9 | `line.tied` |
| 8 | `run.snarl` (settled), `star.named` |
| 6 | `splice.first`, `twokey.made` |
| 5 | `hero.sworn`, `level.up`, `errand` |
| 4 | `run.scene`, `run.knotty`, `station.built`, `gift.given` |
| 3 | `run.camp`, `kettle.answered`, `run.regroup`, `galley.page`, `fish.first` |
| 2 | `run.untangle`, `fray.held`, `errand.back`, `waymark.left` |
| 1 | `expedition.set-out`, unknown kinds |

1. Drop `run.tieup` when the window holds `line.tied` for the same chapter.
2. If the window holds three or more `run.untangle`, replace them with one `many` line ("{n} small tangles, all settled."), keyed by the
   newest entry's id and weighted 4.
3. Take the highest scores, newest first on ties, **at most one per kind**, up to three. If fewer than three kinds exist, allow a second
   of the highest kind.
4. Show in time order.
5. While over 75 words, drop the lowest-scored tale line, but keep at least one; then drop cards from the bottom of the table up.

The opener comes from set `first`, `new` or `quiet`, picked by `hash32(newest entry id)`. No opener mentions time.

### 4.5 The chapter timeline

`buildTimeline(entries, pages, filter) → Section[]`.

1. Source: `useYarn({ chapterId, limit: 1000 })`, reversed to oldest first, plus `rpg-story.pages.{chapterId}` documents with `doneAt`.
2. Match by `runId`. A finished page with no entry gets a synthetic scene row at `doneAt` (id `p-{runId}`, `tell` with kind
   `run.scene`). An entry with no page still gets its row. A page without `doneAt` is not listed: the scene is still being played.
3. Two entries with the same `runId` and kind: keep the first.
4. Sort by `at`, then id. Section boundaries as in 3.4. "First outing" uses the order of `expedition.set-out` in this chapter, not `index`.
5. `line.tied` and `star.named` directly after a `run.tieup` attach to that row as sub-lines.

### 4.6 Picks on a scene page

`picksOf(page) → PickCard[]` reads `marks` and `pull`; names come from `page.cast`, so an old page keeps the names it had.

| Mark | Card |
|---|---|
| `choice` | "{name} picked: {label}" |
| `cross`, `in-sync` | "In Sync" chip; both names and both labels (the labels may differ when they lead the same way) |
| `cross`, `sway` | both names and labels; "The Sway settled it: {plays label}." |
| `cross`, `coin` | both names and labels; "The current settled it: {plays label}." |
| `cross`, `alone`, `solo` | "{name} picked: {label}" and nothing about anybody else |
| `check` | "{hero} tried it", `DiceTray instant`, band label; "With a paw from {name}" when lent |
| `pull` | "{end label}: {name}" for each end; Fray's end reads "Fray, leaning"; a late paw adds that partner's name |
| unknown kind | skipped |

No card says right, wrong, won, lost or overruled, and nothing on the page adds picks up.

`toasts` come from `rpg-story.festivals/{chapterId}` and are shown **only when both are in** (or the second seat is Fray's).
An empty toast reads "raised a cup". With one toast in, nothing is drawn: not even that one exists.

### 4.7 Splices

- Ids are `<opener>-<finisher>` by Calling id. `parseSplice(id)` tries each Calling id as a prefix, so an id with a hyphen in it is safe.
- `mine(heroes)` = `[a-b, b-a]` with duplicates removed; with no second Tender, only the silhouette of "a page for two" is drawn.
- Names from `spliceName(index, opener, finisher)`; what each half does from `index.spliceHalf(calling, half).effects` through `explainEffects`.
- `firstAt` and `count` from `useCodex('splice')`. Who opened follows from the Callings and is not stored.

### 4.8 The cabinet and rule cards

`cabinet(index, codex) → Shelf[]`: every Loose End definition is placed at `family × tier`. The slot's face is the core definition; other
definitions in the slot are **Cousins**. A slot is found when any of its definitions is in the codex; if only a cousin is
found, the cousin is the face. `firstAt` is the smallest and `count` the sum over the slot.

Definitions, not id patterns, decide the place: packs use both `le-…` and plain ids.

**Rule cards** are the family's behavior, in words, learned in two steps:

| Step | Learned when | Shows |
|---|---|---|
| 1, the habit | any member of the family is settled | what the family does |
| 2, the answer | two different definitions of the family are settled, or one three times | what two Tenders do about it |

Between the steps the card's second half reads "Dabble is still working out what you did." Text in 6.4. A card is reference, never a gate.

### 4.9 Resolving a deep link

`/e/:entryId`: look in the local cache of `rpg-save.yarn`, then `db.fetch` once. Found → replace with `splice.first` → its Splice page;
`run.scene`, `run.tieup` with a `runId` → the scene page; anything else → `/c/{chapterId}/e/{entryId}`. Not found within 3 seconds or
offline → `/c` with a toast "That page is still on its way."

An entry whose kind is unknown but which has a `chapterId` resolves to the timeline.

### 4.10 Hearth levels

`hearth = useStations().hearth.level`, 1 when there is no lodge.

| Level | v1 | When the later stages ship (11.6) |
|---|---|---|
| 1 | Everything in this spec that is text, including every scene, pick and rule | same |
| 2 | Plates on scene pages | same |
| 3 | Dabble's margin notes in the Splice Journal | plus legend pages for chapters 0 to 4 |
| 4 | Margin notes in Lost and Settled | plus the cast's later notes |
| 5 | An endpaper line on each tied chapter | plus legend pages for chapters 5 to 9 |

A locked extra is simply absent. The book never shows a padlock or names a level.

### 4.11 Edge cases

| Case | Rule |
|---|---|
| Entry from a newer app version | unknown kind → generic line; extra data keys ignored |
| Clock skew puts an entry in the future | sorted by `at` as stored; the bookmark never goes past `now()`, so it reads as new until then |
| Two entries with the same `at` | id order; the bookmark compares `at` only, and both are in the same window |
| More than 200 new entries | the recap uses the newest 200; the chapters have them all |
| Partner leaves the Raft | names remain from pages and the hero documents; missing ones use the fallbacks |
| Partner renames a Tender | see 4.2; scene pages keep the old name |
| A chapter shows no entries | "Dabble has the date and nothing else yet." |
| Text scale 200% | tabs scroll sideways inside their own bar; the Splice grid scrolls in its container; nothing else does |

---

## 5. Data model

### 5.1 Read only

| Source | Used for | How |
|---|---|---|
| `rpg-save`: campaign, party, stations, Yarn, codex, counters | everything | kit hooks only |
| `rpg-story.pages.{chapterId}` | picks, `took`, cast names | `useCollection`; contract in `rpg-story` 5.3 |
| `rpg-story.festivals/{chapterId}` | toasts, whether the party is open | `useDoc`; request R2 |
| `rpg-campfire.nights`, `rpg-campfire.answers` | later, Stars | contract in `rpg-campfire` section 5 |

All cross-feature reads live in one file, `sources.ts`, with local tolerant types: a field that is missing or of the wrong type
makes that part of the screen disappear, never crash. This module writes to none of them.

### 5.2 Written by this module

| Collection / id | Visibility | Write | Size |
|---|---|---|---|
| `rpg-chronicle.seen` / `{memberId}` | `private: true` | create after `db.load` has resolved and found nothing; then `merge` | under 150 B |

```ts
interface SeenDoc { v: 1; memberId: MemberId; cursor: number; prev: number }
```

At most one write per visit. An unknown higher `v` is read as it is and never written.

Later: `rpg-chronicle.legends` / `{pageId}.{memberId}` (11.6).

### 5.3 Compare-and-set, channels, device storage

No compare-and-set, no channel, no presence state of its own, no `localStorage`. Open sections, filter and scroll live in memory; the
scroll position of a timeline is restored when returning from a scene page within the same visit.

### 5.4 Volume

A year is about 1,100 entries and 300 scene pages. A chapter page subscribes to one page shard (about 40 KB). `buildTimeline` on 1,000
entries takes under 16 ms on a mid-range phone; memoise it on the entry count, the page revisions and the filter.

---

## 6. Content needed

All copy lives in `content/*.ts`, linted with `lintTemplate` and `lintText`. Voice: Dabble, earnest and admiring, one small error,
never sarcastic. Sentences of at most 110 characters (hard limit 160). No pronouns for heroes, at most one exclamation mark, none of
the overview's banned words, no lesson, nothing about time passing.

### 6.1 Quantities

| Set | Count |
|---|---|
| `run.untangle` | 10, plus 5 `many` |
| `run.scene` (when the scene has no line of its own) | 8 |
| `run.knotty`, `run.snarl`, `run.camp`, `run.regroup`, `run.tieup` | 6 each |
| `hero.sworn`, `expedition.set-out`, `line.tied`, `star.named`, `gift.given`, `twokey.made`, `level.up` | 5 each |
| `fray.held`, `splice.first`, `kettle.answered`, `waymark.left`, `station.built`, `errand.back` | 5 each |
| `errand`, `galley.page`, `fish.first` (written by `rpg-quests`, `rpg-galley`, `rpg-fishing`) | 5 each |
| `generic` | 5 |
| Openers | 6 `first`, 12 `new`, 8 `quiet` |
| Card sets | 8 `setback`, 8 `fray` |
| Rule cards | 8 families × 2 |
| Shape hints, and silhouette toasts | 8 and 6 |
| Margin notes, endpapers | 6 Splice (one per opening Calling), 8 family, 10 chapter |

About 235 short lines. At least five variants of every kind must have no `needs` beyond the data keys that kind always carries, so
that every entry has a real choice.

### 6.2 Entry lines (examples)

1. `run.untangle`: "{who} settled {thing} in {rounds}. I had it down as {miscount}, but I was also counting the kettle."
2. `run.untangle`, with Fray: "{who} took one end of {thing} and Fray took the other. Fray has asked for a medal, or string."
3. `run.untangle` many: "{n} small tangles, all settled. I drew each one. Any likeness is down to my drawing."
4. `run.scene`: "Something was decided at {thing}. I wrote down every word and then sat on the page."
5. `run.snarl`: "{thing} came undone at both ends at once, which I am told is the whole idea."
6. `run.regroup`: "A pause was taken, with biscuits. In the ledger it says 'strategy'."
7. `line.tied`: "{place} is snug on the line again. I cheered. A gull cheered. It may have been one cheer."
8. `star.named`: "There is a star called {name} now. I checked, and it answers to it, in the sense of being there."
9. `splice.first`: "{a} and {b} did one thing with four paws. I have looked it up. It is a Splice."
10. `gift.given`: "{who} gave {thing} away and looked pleased about it. The bow was my idea. There was no bow."
11. `level.up`: "The Tenders are Level {level}. I asked what of. Marigold said 'paperwork' and closed the hatch."
12. `kettle.answered`: "The Kettle asked, and two answers went in. I was not told them. I only heard the lid."
13. `errand`: "'{title}' is settled. I filed it under T, for 'the'."
14. `galley.page`: "{who} wrote a page called {title}. I have licked it, for accuracy."
15. `fish.first`: "{who} met a {fish} at {spot}. I asked how big. The paws went wider each time."

### 6.3 Openers and cards (examples)

1. `first`: "This is the Yarn. It is all true, apart from the numbers, the spelling and one of the fish."
2. `new`: "New ink. Mind your sleeves."
3. `new`: "I have written it all down in order. The order may be a little wrong."
4. `quiet`: "Here is a good page. I like the part with the rope."
5. `setback`: "A tactical retreat, conducted with great dignity and one shoe."
6. `setback`: "It went sideways, in a way I would pay to see again."
7. `fray`: "Fray held your end throughout and has asked for a certificate."
8. `fray`: "Fray did exactly what your orders said. Fray asked to hear the orders read aloud first, for the tone."

### 6.4 Rule cards, hints and margins

| Family | Shape hint | The habit | The answer |
|---|---|---|---|
| Ravels | loop | "Ties your moves in a loop: whatever you do, you do again." | "Pick something worth doing twice, or let your partner clear it." |
| Left-Behinds | object with legs | "Wanders off after round three unless both of you reach for it at once." | "Both of you, same round. Then it stays, and loosens easier." |
| Murmurs | speech bubble | "Says your last skill back to you, slightly wrong." | "Feed it something small. Keep the big move for its neighbor." |
| Squalls | cloud | "Changes the weather." | "Use the weather's good side, or ask a Weatherhand." |
| Clingers | dome | "Holds on to one of you." | "Only the other one can coax it off. Trade places." |
| Dawdles | spiral | "Pushes one Tender's move to the next round." | "Give the setup to whoever it is not looking at. Swift moves land first." |
| Reruns | set of rings | "Shrugs off whatever worked on it last." | "Take turns, and change the move each time." |
| Tin Things | box | "Counts down three rounds to a loud, harmless commotion." | "Settle it before three, or untie it like a Knot." |

If the kit exports rule texts for behaviors, use those and delete these, so battle and book say the same thing (request R4).

- Silhouette toast: "Dabble has drawn the outline and is waiting for somebody to fill it in."
- Silhouette toast: "Could be anything. Could be a hat."
- Margin, Splice Journal, Whipcord opening: "It goes *crack* and then there is a rope where there was a problem."
- Margin, Left-Behinds: "I asked the sock its name. It said 'the other one'."
- Endpaper, chapter 0: "End of the first part. Two Tenders and a ladder. I counted twice."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

| Kind | What |
|---|---|
| Reward | `rpgMoments.firstTry('rpg-chronicle')` once the gate has passed; idempotent, one per member. Reading pays nothing else, so nobody opens the book to collect |
| Notifications | none, ever. The book does not ask to be read |
| Activity feed | none. Every moment worth posting is posted by the module that made it |
| Stats | none bumped. Displays the shared counters only; there is no per-partner figure on any screen |
| Keepsakes | none registered in v1. The chapter card is saved by `rpg-story` (kind `rpg-chapter`), the "Nicely Spliced" and "Settlers of Small Things" Keystones by `rpg-hub`. 11.4 row 3 explains why there are no sets |
| Today item, widget | none; `rpg-hub` supplies them for the domain |

---

## 8. Juice and delight

- **Opening the book**: the page slides up 12 px with a paper rustle at most once per visit (platform sound facade, very quiet). The
  recap's sentences appear one after another, 120 ms apart; a tap shows them all.
- **Dabble reacts**: `expression` is `pleased` for a normal recap, `moved` when it holds a tied line or a star, `huffy` never.
  Tapping Dabble three times drops a small ink blot on the page; it stays until you leave.
- **New ink**: rows newer than the bookmark are drawn slightly bluer with the dot, and dry to the normal ink color over 600 ms when
  the bookmark moves.
- **Deep link glow**: the target row gets one warm highlight for 1,200 ms.
- **Picks**: a Crossroads card shows two shells, closed for 200 ms, then open. When it was In Sync they sit as one shell.
- **Splice page**: the two crests swing in from their own sides and the name is written between them on the first view of a found page in a
  visit; `rpgSfx.splice()` plays only if the person taps the name.
- **Cabinet**: a tapped settled figure gives one contented wobble. The Odd Sock faces the Lone Mitten when both are found.
- **Fray** sleeps across the bottom margin of the last timeline section and shuffles over when "More of this chapter" is tapped.
- Leaving with **Turn the page** plays a 260 ms page turn into the newest chapter.

`RpgUiProvider quiet` keeps dice and scene components silent here. Under reduced motion or quick reveals every item above is a cross-fade
or an instant state.

---

## 9. Accessibility and settings

- Real headings: `h1` book, `h2` tab or chapter, `h3` section. The timeline is an ordered list; section toggles are buttons with
  `aria-expanded`.
- The recap is one readable block for screen readers, available at once regardless of the staged appearance.
- "New ink", "In Sync", "Not met" and band results are words, never color alone.
- Every figure has alt text from `altText`; decorative strips are `aria-hidden`. Silhouettes read "Not met", without naming what
  they hide.
- Splice grid: a table with headers; arrow keys move, Enter opens. Cells are 44 px.
- Sheets return focus to the row that opened them. Returning from a scene page restores scroll and focus to its row.
- Targets at least 44 px, no horizontal page scroll at 360 px, 200% text without clipping, both themes.
- Dates use `formatDay` with the calendar day; no relative times and no `TimeAgo` anywhere in this module, because "three weeks ago" is
  a remark about a gap.
- Settings: none. It follows reduced motion, sound, haptics, typewriter (off in this module) and quick reveals.

---

## 10. Acceptance checklist

1. So Far shows only entries after my bookmark, in at most 75 words with at most three tale lines and four cards (property test over
   1,000 generated windows).
2. The same entry gives the same sentence on both phones, after a reload, with content missing, and after new variants with a later
   `since` are added.
3. Every kind in `YARN_KINDS` (from `rpg-save`), and `errand`, `galley.page` and `fish.first`, has at least five variants, and an unknown kind renders a generic line without an error.
4. The bookmark moves on "Turn the page" or after 6 visible seconds, never backwards; leaving earlier keeps the recap new.
5. With nothing new, the last recap is shown again. No text on any screen mentions a gap, an absence or an elapsed time.
6. My bookmark document is private: it does not appear on my partner's phone or in their local cache.
7. An entry arriving while I read shows the pill and does not move or change the page until tapped.
8. A chapter timeline lists every finished scene exactly once, whether it has an entry, a page or both; an unfinished scene is not listed.
9. A scene page shows both partners' picks with the names used at the time, and "Read it again" opens the full scene text.
10. A scene played by my partner alone shows "Read it" on my phone, and opens in full at Hearth level 1.
11. Toasts are invisible until both are in, including the fact that one exists.
12. `rpgLinks.yarn(id)` lands on the right scene, Splice or timeline row; an unknown id lands on Chapters with a toast.
13. The Splice Journal shows exactly the couple's one or two pages on top, for all 21 unordered Calling pairs, and shows no completion figure.
14. Every Loose End definition in core and in every installed pack lands in one of the 32 slots; cousins appear in the right slot; unknown
    ids are listed, not dropped.
15. Rule cards appear in two steps at the thresholds in 4.8.
16. Chapters past the current one appear nowhere, including in the page source text and alt text.
17. Offline with a warm cache every tab opens; missing chapter content shows the inline notice and the rows remain.
18. With one Tender, with no lodge, and with `rpg-story` or `rpg-campfire` absent, every screen renders and no button leads nowhere.
19. No per-partner count or comparison exists on any screen. All copy passes `lintTemplate` and `lintText`.
20. **Two-phone scenario** (`e2e.play.mjs`, fixture book from `/dev`):
    a. A and B open the seeded book. Each sees the first recap; A turns the page, B leaves after two seconds.
    b. The script adds a finished scene played by A with a Crossroads split and a Splice through the real kit calls. B's So Far shows both on
       one page; A's shows the pill if open.
    c. B opens the scene page: both names, both picks, "The Sway settled it". A opens the same page: identical text.
    d. B turns the page, reloads: "The last page you turned" with the same sentences. A's recap is unaffected.
    e. B follows a `rpgLinks.yarn(id)` link for the Splice and lands on its page, now found on both phones.
    f. One toast is written for the tie-up: neither phone shows any. The second is written: both show both.
    g. B goes offline and opens every tab. Screenshots of the four tabs and a scene page at 360 px in both themes.

---

## 11. Build notes

### 11.1 Size and files

M: about 1,150 lines of code and 330 of copy.

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | `id: 'rpg-chronicle'`, title "The Yarn", tagline "Dabble wrote it down. Mostly.", icon 🧶, `listed: false`, `order: 60`, `shelf: 'adventure'`, `models: ['shared-state']`, `minutes: [1, 5]`, `soloPlay: 'full'`, `offlineSolo: true`, `featurable: false`, keywords "recap, codex, journal, story" | 25 |
| `App.tsx` | gate, provider, router, tabs, `/e/:id` | 120 |
| `sources.ts` | every read of `rpg-story` data, tolerant types, `useFeature` checks | 90 |
| `useSeen.ts` | bookmark, frozen window, 6-second rule | 80 |
| `logic/facts.ts`, `logic/tell.ts` | adapter, variant choice, tokens | 140 |
| `logic/recap.ts` | cards, scoring, word budget | 130 |
| `logic/timeline.ts`, `logic/picks.ts` | sections, folding, pick cards | 150 |
| `logic/cabinet.ts`, `logic/splices.ts` | shelves, slots, rule steps, own pages | 100 |
| `SoFar.tsx`, `Chapters.tsx`, `Chapter.tsx`, `ScenePage.tsx` | screens | 330 |
| `Splices.tsx`, `Settled.tsx` | screens and sheets | 220 |
| `content/bank.ts`, `openers.ts`, `rules.ts`, `margins.ts`, `strings.ts` | copy | 330 |
| `dev.tsx`, `README.md`, `e2e.play.mjs`, `*.test.ts` | per the platform contract | — |

Order: facts, tell and their tests → So Far with the bookmark → timeline and scene page → Splices → Settled → margins, juice, scenario.
Each step ships on its own; if time runs short, cut margins and the folding of untanglings first.

### 11.2 Pure units that need unit tests

- `facts`: every kind in `YARN_KINDS`, wrong types, empty data.
- `tell`: determinism over 5,000 ids; roughly even use of variants (none under half its fair share); `since` and `until`; no unfilled braces for any
  combination of absent facts; independence from loaded content.
- `composeRecap`: word budget, one per kind, no entry used twice, each card's preference order, `many` threshold, tie-up folding, a window of one.
- `nextSeen`: the four transitions of 4.3, two devices, a future-dated entry.
- `buildTimeline`: entry only, page only, both, duplicates, unfinished pages, sections with no outing, 1,000 entries inside the time limit.
- `picksOf`: every mark kind and every `how`, Fray's seat, late paw, unknown marks.
- `cabinet`: all installed definitions, cousin-only slot, sums, unknown ids. `parseSplice` and `mine`: all 36 ids and 21 pairs.
- `resolveEntry`: every kind to its route. Copy: quantities in 6.1, lint, length.

### 11.3 Risks

| Risk | Mitigation |
|---|---|
| Sibling data differs from its spec when built | all of it passes through `facts.ts` and `sources.ts`; everything is optional |
| The book reads as filler | authored scene lines come first; five free variants per kind is a floor; read 100 generated recaps aloud before calling it done |
| Repetition in long chapters | folding of untanglings; `many` lines |
| Old lines change by accident | a frozen snapshot test of 200 entries and their sentences; editing a shipped variant fails it |
| A collection that cannot be finished | Splices split into yours and other crews'; no totals |

### 11.4 Conflicts settled and requests to siblings

**Settled here:**

1. **Who owns Dabble's templates.** `rpg-engine` exports `YARN_TEMPLATES`, `rpg-save` says they live in `rpg-content`, and the brief gives
   them to this module. The bank is here, with its own `tell`, because the never-changing rule needs `since`. The hub keeps using the engine's
   `recap` with its small default set, so the two may word the same event differently. That is Dabble telling it twice.
2. **"Writes only legend lines and keep or hide choices"** (brief). `rpg-campfire` now owns keep and hide on the author's own answer. This
   module links to `/night/:runId` instead of writing. In v1 it writes only its private bookmark.
3. **Keepsake sets** (overview, brief). A set holds 6 to 8 items and fills by seeded draws, so it cannot record "you tied this Splice".
   `rpg-hub` reached the same conclusion. The codex is the record.
4. **36 Splice slots.** A couple can reach one or two of them, so the page leads with those (3.6).
5. **Durable scenes.** Runs are swept after 30 days; `rpg-story` pages are not. Picks are read from the pages, so this module needs no archive.
6. **Chapter cards** are saved by `rpg-story` with both toasts as the "one line each". This module does not save a second one.

**Requests, each with the fallback used until then:**

| # | To | Request | Fallback |
|---|---|---|---|
| R1 | `rpg-lodge`, `rpg-content` | **Settled:** the lodge's table (its 4.2) now has the five v1 strings for the Hearth; `rpg-content` ships them as `gives` | — |
| R2 | `rpg-story` | name `rpg-chronicle` as a reader of `rpg-story.festivals` | leave out toasts and "Join the party" |
| R3 | `rpg-battle`, `rpg-story` | the optional keys `rpg-hub` asked for: `best`; `trait`, `total`, `line`; a `fray.held` entry with `frayFor`, `frayRule`, `fraySkill`; and `rpg-battle` saying `splice.first` with the Splice id in `name` | cards use their simpler wording; a first Splice appears in the journal but not in the timeline |
| R4 | `rpg-content` | export the two rule texts per behavior (its 4.6) and a codex line per Loose End | texts in 6.4; no codex line |
| R5 | `rpg-art-world` | accept `ravels` as a family id (it lists `frays`) | map `ravels` to `frays` in one constant where figures are drawn |
| R6 | `rpg-save` | an index by run id is not needed, but keep `runId` in every `run.*` entry | rows without one do not open a scene page |
| R7 | `rpg-save`, `rpg-engine` | list `errand`, `galley.page`, `fish.first` in `YARN_KINDS` (one shape: the engine exports ids, `rpg-save` exports `{ kind, data }`) | `rpg.say` accepts any kind; the bank here has the lines, the hub's recap leaves them out |

### 11.5 Development

`/dev` (guarded by `import.meta.env.DEV`) seeds through `@/kits/rpg-save/testing`: chapter `fx0` with two outings, one of every Yarn kind, three
scene pages covering every mark kind, a tie-up with a festival, both own Splices as buttons, six Loose Ends in three families, and switches for
Hearth level, second Tender, and "content offline". Unit tests use the same builder.

### 11.6 v1 and later

**v1**: So Far, Chapters with scene pages and re-reading, Splice Journal, Lost and Settled, deep links, Hearth extras as in 4.10.

**Later, in this order.** A fifth tab, **More**, lists whichever of these exist.

1. **Cast** (`/cast`). Nine entries: Marigold Bilge, Dabble, Fray, Barnaby Crank, Oona Tack, Captain Sorrel Quay, Postmaster Hawser, Bosun
   Thistle, and Hale Oarlock with Hartley Splice as one entry that reads as a tall tale until the finale. Each has three notes shown after
   chapters 1, 4 and 7 are tied, and a fourth at Hearth level 4. Notes warm up: Marigold, first "Says there are no biscuits. I have
   seen the tin."; third "Put out two extra mugs. Said the mugs were chipped. The mugs are not chipped." 36 notes.
2. **Stars** (`/stars`). `WorldMap` as a night sky with every named star. Tapping a star lists the evenings kept under it, read from
   `rpg-campfire`: listed only when both answers have `keep === 'keep'`, text only when neither is `locked`. The evening opens at
   `rpg-campfire` `/night/:runId`, where its author can tuck it away at any time; it then leaves this page on both phones, and the page says
   nothing about it. Deep Coals evenings follow the same two rules. If none is kept: "A good clear night, and nothing written on it."
3. **Legends** (inside Stars). One page per kept evening and one per tied chapter, `pageId` = `night.{runId}` or `ch.{chapterId}`, with a
   printed first sentence (30 needed, for example "The ferry once sailed a day early, out of spite."). Each partner adds one line of 1 to
   120 characters, in `rpg-chronicle.legends/{pageId}.{memberId}` `{ v, pageId, memberId, text, at }`, plain `set` by its author. The first
   line is visible at once, so the second can answer it. An author can edit until the other line is in, and can take their own line back at
   any time. Both lines in: `rpgMoments.jointAct('legend.' + pageId, 'rpg-chronicle')`, once per page. No notice. The packs' logbook pages
   (codex kind `legend`) are read here too. Pages for chapters 0 to 4 open at Hearth level 3, the rest at level 5.
4. **Numbers** (`/numbers`). The ten shared counters as sentences: "Together you have walked 212 stops and eaten 31 meals." A counter at 0 is left
   out. No split, chart or trend.
5. **Keystone** "Friends of the Unpaired": distinct families settled, tiers 3 / 6 / 8, `pace: 1`, scope `raft`, mark-backed
   (`markOnce('rpg-chronicle.families', family)` when the cabinet is opened).
6. Search across the Yarn; a printable chapter.

### 11.7 Changes

1. Three more kinds with their own lines: `errand`, `galley.page`, `fish.first`; facts `title`, `fish`, `spot` (4.1, 4.2, 4.4, 6.1).
2. `scene.yarn` is only ever a string (4.2).
3. R1 is settled; R7 is new.
