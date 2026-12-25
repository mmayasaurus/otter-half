# rpg-hub — The Gentle Latitudes (Adventure home)

Kind: feature · Size: M (top of the band) · Priority: 1 · Build wave: 2
Depends on: `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui`
Code: `src/features/rpg-hub/` · Route: `/f/rpg-hub` · Collections: `rpg-hub.*`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray,
Steps, the Yarn, Kettle, Ropewalk ...) is fixed by the overview, section 2.2. Kit calls use the exact
signatures of `rpg-save.md`, `rpg-ui.md`, `rpg-art-world.md`, `rpg-content.md` and `rpg-engine.md`. Where a
kit has not yet published a shape this module reads, the assumption is listed in section 11.4 and isolated in
one adapter file.

---

## 1. Summary and fantasy

The hub is the chart table of the campaign: a night map of ten islands joined by kelp-lines that turn amber
as the two of you tie them, a card saying where the story stands, and one large button that always knows the
next tiny thing worth three minutes. It is where a partner who has been busy opens the app and finds a gift
instead of a to-do list: Dabble's slightly wrong account of what their other half got up to, the loot already
in their Kitbag, the same level as before, and nothing to make up. Whatever is better with two is kept on its
own card with a small flag from Fray, and everything else is one tap away.

---

## 2. Modes and two-player model

Model: **shared state**. There is no turn, no host and no seat order in this module. Both phones render the
same campaign documents from `rpg-save` and differ only in "mine first" ordering and in per-member private
bookkeeping (which ceremonies I have watched, where my recap cursor stands).

### 2.1 What each partner sees

| Situation | Partner A (holding the phone) | Partner B |
|---|---|---|
| Nobody has started | Prologue cards, then "Sign the roster" | The same, until either signs; then B skips straight to "Make my Tender" after the prologue |
| A has a Tender, B has none | Home. Party strip shows A's hero and Fray "holding the spare end". Everything is playable | Prologue (skippable), then "Make my Tender". Their Tender joins at the party level |
| Both in the hub at once | Map boat carries two lanterns; Steps chip reads "Free while you are both here"; one line "You are both here." | Identical |
| A plays three nodes while B is elsewhere | Nothing special | Next time B opens the hub: a "Yarn so far" card (section 4.7), same level and XP bar as A, any new line lights up for B exactly once |
| A reaches a Together moment alone | "For two" card with a soft countdown, "An invitation is with {partner}." and things to do meanwhile; the big button offers something off the main path | Gets one invitation notice (sent by the kit when A opened the node). On their hub the same run shows on the "For two" card |
| Both arrive at a Together moment | The big button reads "Together now: The Harbor Knot" | Identical |
| B changes the pace, tuning ask or Kettle depth | Sheet values update live; one toast for a pace change | The acting side |
| One phone is on an older build | Unchanged | `RpgGate` shows "Update to keep adventuring"; the hub writes nothing |

### 2.2 Sync rules

- **State comes only from documents.** The hub reads `rpg-save` hooks and three small collections of its own
  (section 5). It sends and reads **no channel messages**. Presence is read only through
  `useParty().partnerHere` (lanterns, the free-Steps chip, the "both here" line).
- **Writes the hub makes.** (a) `rpg-save` transactions: `rpg.createCampaign`, `rpg.setSettings`,
  `rpg.startExpedition`, `rpg.openNode`, `rpg.openRun` (the swearing-in scene only). All five are compare-and-set inside the kit, need a connection, are
  idempotent, and are safe when both partners tap at the same moment. (b) Plain optimistic merges to its own
  per-member documents (`rpg-hub.seen`, `rpg-hub.today`, `rpg-hub.asks`) and to platform settings. No hub
  document uses compare-and-set, because each one has exactly one writer (its member).
- **Private documents.** `rpg-hub.seen/{memberId}` and `rpg-hub.today/{memberId}` are created with
  `{ private: true }`: the partner's phone never receives them. `rpg-hub.asks/{memberId}` is shared, because
  the other phone needs it to work out the effective tuning and Kettle depth.
- **Partner offline or away.** Nothing in the hub waits for the partner. Every card renders from the local
  cache. The only things marked as "for two" are Together moments and the Pair Knack pick, and both sit on
  their own card while the big button offers something else.
- **This phone offline.** The hub opens from cache and every navigation works. The five transactions above
  are refused by the kit with `RpgError('offline')`; the hub shows `rpgErrorLine('offline')` as a toast and
  changes nothing. Its own plain merges queue and deliver later.

### 2.3 What the hub never shows (binding)

1. No timestamp, relative time or day count about the partner: not "last played", not "3 days ago", not
   "while you were away for a week".
2. Nothing the partner has not done: no "Sam has not made a Tender", no "Sam has not voted", no empty
   progress attributed to a person. A missing hero is "Fray is holding the spare end".
3. No comparison between partners: no per-partner node counts, XP shares or contribution bars.
4. The recap is written about the heroes, in past tense, as a story. It has no dates and no totals.
5. The partner's private choices: their Kettle depth pick, their notice switches, their side of a mutual
   switch. Only the effective, shared result is shown.

A unit test greps `strings.ts` for the overview's banned words and for `ago`, `since`, `days`, `hours` in any
string that also contains `{partner}` (section 11.3).

---

## 3. Screens and flows

`App.tsx` wraps everything in `<RpgGate>` (no `whenNone`: the hub renders its own beginning). Paths inside
`/f/rpg-hub`:

| Path | Screen |
|---|---|
| `/` | First run (3.1) or Home (3.2), decided by state |
| `/island/:regionId` | Home with the island sheet open (3.4) |
| `/settings` | Home with the settings sheet open (3.5) |
| `/kit`, `/art`, `/dev/seed` | Dev builds only (section 11.6) |

Sheets are routes so that reload, deep links and the back gesture work. Closing a sheet calls `nav.back()`.
Ceremonies (3.6) are overlays derived from documents, so they also survive a reload.

Every full path from `rpgLinks.*` is opened with one helper:
`goTo(path) { const p = rpgLinks.parse(path); if (p) nav.open(p.moduleId, p.rest); }`.

### 3.1 First run

Shown at `/` while `useCampaign().status === 'none'`, or while a campaign exists and I have no Tender.

**Step A — Prologue.** Shown when `seen.prologue` is false. A full-height `RpgScreen title="The Gentle
Latitudes"` with `RegionBackdrop regionId="pebble-harbor" variant="scene"` behind three cards, one at a time.

| Card | Art | Text (final) |
|---|---|---|
| 1 | the backdrop alone | "The Gentle Latitudes are a warm sea of small islands, tied to one another by living kelp-lines. Lately the lines have gone slack. The islands are sliding apart, politely, a little further each week." |
| 2 | `LooseEnd defId="odd-sock" family="left-behinds" tier={1} mood="wary"` | "Where a line sags, Loose Ends turn up: small creatures made of things left undone. An Odd Sock. A Later. Nobody is in danger. Everything is slightly untidy." |
| 3 | `NpcPortrait npcId="marigold-bilge" expression="huffy"` and `FrayMascot mood="bouncy"` | "Tenders walk the lines and tie the loose ones again. A line has two ends, so Tenders are sworn in twos. Keeper Marigold Bilge has a roster, a pen that mostly works, and two blank spaces." |

Footer: primary `Button` "Next" on cards 1 and 2 with a ghost "Skip the speech" that jumps to card 3. Dots
show the position (with "Card 2 of 3" as accessible text). Swiping left or right also moves between cards.

**Step B — The roster** (the footer of card 3). A form-voiced line: "Form 1-A: Declaration of Intent to Hold
One End. Two signatures required. One will do for now."

- If there is no campaign: a `SegmentedControl` labelled "How do you two like to play?" with "A little most
  days" (`daily`, default) and "Mostly weekends" (`weekends`), helper text "You can change this whenever you
  like. Steps arrive 3 a morning either way.", and the primary button "Sign the roster". On tap:
  `await rpg.createCampaign()`, then `rpg.setSettings({ pace: 'weekends' })` if that was picked, then merge
  `seen.prologue = true`.
- If a campaign already exists (my partner signed first): no pace control; the button reads "Sign beside
  {partnerHero}" when their Tender exists, else "Sign the roster". It only merges `seen.prologue = true`.
- The button shows `loading` while the transaction runs. `RpgError('offline')` shows
  `RpgNotice kind="offline"` under the card with "Try again". Any other error shows `RpgNotice kind="error"`.
- If the campaign appears (from the partner) while I am on cards 1 to 3, the footer simply re-renders into
  the second form. Two simultaneous taps are safe: `createCampaign` is idempotent.

**Step C — Hand-off.** Shown when a campaign exists, `seen.prologue` is true and I have no Tender.

- My partner's Tender exists: `HeroCard compact` of it and the line "{partnerHero} has tied on to one end.
  The other is yours."
- Otherwise: `FrayMascot mood="holding" size={96}` and "Fray has picked up the spare end and will not be
  talked out of it."
- Primary button "Make my Tender" calls `goTo(rpgLinks.hero())`. `rpg-hero` owns creation and returns to
  `rpgLinks.hub()` when done (if it returns elsewhere, nothing breaks: the hub derives this step from
  documents every time it mounts).
- Not paired yet (`usePartner() === null`): identical. No invite prompt here; the whole campaign is playable
  with Fray.

When my Tender exists, `/` is Home. The sworn-in card (3.6) plays once.

### 3.2 Home

`RpgScreen title="The Gentle Latitudes"`, `subtitle` = chapter line (4.3), `steps={useSteps()}`,
`tint={REGION_PALETTES[currentRegion].a}`, `party={...}`, `actions` = `IconButton label="Adventure settings"`
(gear, opens `/settings`), `footer` = the next-tiny-thing block. Scrolling body, top to bottom:

| # | Block | Shown when | Content |
|---|---|---|---|
| 1 | Notice row | content `missing`, or an own-document read failed | `RpgNotice kind="offline"` or `"missing-chapter"` in its compact form, with retry |
| 2 | **Yarn so far** | section 4.7 says there is one | the recap card |
| 3 | **World map** | always | `WorldMap` in a peek frame (below) |
| 4 | **Chapter card** | always | title, region, four beats, leg and stop line; tap opens the trail |
| 5 | **For two** | section 4.6 has at least one entry | `TogetherCard` for the Together moment, and a Pair Knack row |
| 6 | **Party strip** | always | two hero cards, shared level and XP bar, presence line |
| 7 | **Tiles** | at least one tile is unlocked | grid of doors (3.3) |

**Map peek.** The map's viewBox is 360 by 460, which is taller than the fold. It is rendered at full width
inside a frame 240 px high with `overflow: hidden` and `rounded-card`. The inner map is translated up by
`clamp(focusY * scale - 120, 0, 460 * scale - 240)` px, where `scale = frameWidth / 360` and `focusY` is the
`WORLD_LAYOUT` y of the `current` island (or the last tied one). A ghost button under the frame toggles
"Whole chart" and "Fold the chart"; the height animates over 250 ms (instant with reduced motion). The frame
opens to full height by itself while a line is lighting (3.6). The toggle is plain React state.

**Chapter card.** `Card` with a 56 px `RegionBackdrop variant="map"` strip, the chapter title in the display
font, the region name, and four beat chips in a row: "Arrive", "Settle in", "The Turn", "Tie up". Each chip
shows its state by glyph as well as tone: done = a tied-knot check, now = a filled dot with a ring, ahead = a
hollow dot. Under the chips one line from section 4.3. The whole card is a button named "Chapter {n},
{title}. Open the trail." that calls `goTo(rpgLinks.expedition())` when an expedition is active, and does
nothing (no button role) otherwise.

**Party strip.** `HeroCard compact me` for my Tender (press: `goTo(rpgLinks.hero(me.id))`); then either
`HeroCard compact` for my partner's Tender (press: `goTo(rpgLinks.hero(partner.id))`, read-only there) or,
when `useParty().fray` is true, a matching row with `FrayMascot mood="holding" size={40}`, the name "Fray"
and the tag "holding the spare end" (press opens a small `Sheet`: "Fray holds the other end until a second
Tender ties on. A Tender who joins later starts at the party's level, with nothing to make up."). Below: a
`Badge` "Level {n}" and a `ProgressBar` of `xp.into / xp.toNext` with the text "{into} of {toNext} XP for the
pair" (at level 30: a full bar and "Level 30. The sea salutes."). When `partnerHere`: one line "You are both
here." with a two-lantern glyph.

**Footer: the next tiny thing.** One primary `Button block size="lg"` with the label of the resolver's
primary thing (4.4). Above it a one-line caption: "Uses 1 of your {n} Steps" · "Free while you are both
here" · nothing when no Step is needed · or a resolver note (4.4). Under it, up to two ghost text buttons
introduced by "Or:" for the resolver's `also` things. The button shows `loading` and ignores further taps
while its action runs.

**Empty and edge states of Home.**

- Content still loading: blocks 4 and 5 show `Skeleton`; the footer button reads "Onward" and is enabled
  (the resolver needs no content to act; only labels do).
- Content missing with reason `offline`: block 1 shows the offline notice with retry; labels fall back to
  the generic forms in section 6.2.
- Content missing with reason `not-built` for the current chapter: the chapter card reads "The chart past
  here is still being inked." and the resolver skips the main path.
- A document newer than this client surfaces from an adapter (`NewerThanMe`): Home is replaced by
  `RpgNotice kind="needs-update"`; "Refresh" behaves as in `RpgGate`.

### 3.3 Tiles

A two-column grid of `Card` buttons, each 72 px high: emoji icon, title, one-line tagline. A tile exists
only when **both** hold: its module is in the registry (`getFeature(id)` is defined and its status is not
`hidden`) and its story gate is open. Nothing is shown greyed out or locked.

| Order | Tile | Module | Story gate | Link | Tagline |
|---|---|---|---|---|---|
| 1 | My Tender | `rpg-hero` | I have a Tender | `rpgLinks.hero(me.id)` | "Skills, Standing Orders, the look" |
| 2 | Kitbag | `rpg-gear` | `useItems().length > 0`, or chapter 0 is tied | `rpgLinks.gear()` | "What you found, what it does" |
| 3 | The Yarn | `rpg-chronicle` | at least one Yarn entry | `rpgLinks.yarn()` | "Dabble wrote it down. Mostly." |
| 4 | The Ropewalk | `rpg-lodge` | chapter 0 is tied | `rpgLinks.lodge()` | "Home, with a workbench" |
| 5 | The Slate | `rpg-quests` | chapter 0 is tied | `rpgLinks.slate()` | "Odd Jobs and flags up" |
| 6 | Line Fishing | `rpg-fishing` | chapter 1 is tied | `rpgLinks.fishing()` | "One thumb, one line" |
| 7 | Galley | `rpg-galley` | chapter 2 is tied | `rpgLinks.galley()` | "Slow things and hot things" |

"Chapter n is tied" means `campaign.linesTied` contains `'ch' + n`. A tile whose module id is not yet in
`seen.tiles` carries a small "new" dot (with "new" as accessible text); opening it adds the id. The My
Tender tile carries a dot while `hero.learnPending` (4.4) is true.

### 3.4 Island sheet (`/island/:regionId`)

A `Sheet` titled with the region name (`REGION_LABELS`), opened by `WorldMap.onIsland`.

| Island state | Body | Action |
|---|---|---|
| `far` | "Not charted yet. The line has to reach it first." | none |
| `reachable`, pack available | "Next along the line: {chapterTitle}." | none |
| `reachable` or `current`, pack not available | "Charted, not yet reachable. The ink is still drying." | none |
| `current` | chapter title, the four beats as text ("Arrive: done. Settle in: now. ..."), the region blurb from `index.region(id).blurb` when content is loaded | "Open the trail" → `goTo(rpgLinks.expedition())` when an expedition is active |
| `tied` | "Tied." plus "Your star here: {starName}." when a star was named for that chapter; the region blurb | "See the flag" → `goTo(rpgLinks.slate())` when the island has a Tending flag and `rpg-quests` exists |

An unknown `regionId` in the URL closes the sheet (`nav.go('/', { replace: true })`).

### 3.5 Settings sheet (`/settings`)

A `Sheet` titled "Adventure settings" rendering `<SettingsBlock />`. The same component is the manifest's
`settings` loader, so it also appears inside the app's Settings. Groups, in order; rules are in section 4.8.

| Group | Control | Copy (final) |
|---|---|---|
| Pace | `SegmentedControl`: "A little most days" / "Mostly weekends" | "Steps arrive 3 a morning either way. On the weekend pace you can keep 21 Steps instead of 9. This is shared: it changes for both of you." |
| Tuning | `Switch` "Gentler untanglings" (my ask) | "Loose Ends go a little easier. Story and loot stay exactly the same. Either of you can ask; it is on for the pair while either ask stands." When on for the pair without my ask: "On for the pair right now." |
| Tuning | mutual row "Knottier untanglings" (`custom.rpg.knottier`) | "One more Knot on the big ones and Loose Ends with more pull. Needs both of you." With a gentler ask standing: "Resting while a gentler ask stands." |
| Table | mutual row "Open table" (`custom.rpg.open-table`) | "See each other's plans while you draft them, instead of the reveal. Needs both of you." |
| Kettle | `SegmentedControl` "Sparks" / "Embers" / "Deep Coals" (my pick) | "How deep the Kettle may go when it asks the two of you something. It goes as deep as you are both up for, and no deeper." Then: "Right now the Kettle asks at: {effective}." |
| Together | `Switch` "Don't wait for me" | "Together moments go ahead with Fray when I am not around. Nothing is lost either way." |
| Notices | three `Switch` rows (4.8) | "Your half is ready" · "Gifts and Waymarks" · "Harbor news". Group note: "Switched off, these arrive already read. The map always shows what is ready." |
| Reveals | `<RpgUiSettings />` from `rpg-ui` | (the kit's own two switches) |
| Footer | text in `ink-3` | "Chart {CONTENT_V} · Rules {ENGINE_V} · Save {SAVE_V}" |

Controls that need a connection (Pace, Gentler, Don't wait for me) are disabled while
`useConnection().online` is false, with one line "These need a connection. Everything else is saved on this
phone." With no campaign yet, the block renders only the Reveals group and the line "The rest opens once the
roster is signed."

### 3.6 Ceremonies

Full-screen overlays above Home (`role="dialog"`, focus trapped, dismissible with the button, never by a
timer). At most one shows at a time; the queue is `ceremonyQueue()` in section 4.9. Each one writes its
`seen` field when closed, so it shows once per member, on whichever of their devices opens the hub first.

| Kind | Trigger | Content | Buttons |
|---|---|---|---|
| `line-tied` | a tied chapter not in `seen.chapters` | The map frame opens to full height and scrolls into view, the line lights (`justLit`, 1,600 ms, `rpgSfx.lineLit()`), then a card: `HeroPair scene="high-paw"`, "{region} is tied.", "The line to {nextRegion} is lit." (omitted for chapter 9), and "Your star: {starName}." when named | "Onward" |
| `level-up` | `party.level > seen.level` | `HeroPair scene="side-by-side"`, "Level {to}" in the display font with "for the pair of you", then one row per merged unlock (4.9) | "See what is new" → `goTo(rpgLinks.hero(me.id, 'skills'))` · "Lovely" |
| `joined` | my partner's Tender exists and `seen.partnerHero` is false and mine existed first | their `HeroFigure pose="wave"`, "{partnerHero} has tied on. Two ends held.", "Level {n}, same as you. Fray hands over the spare end with great ceremony and some reluctance." | "Welcome aboard" |
| `sworn` | my Tender exists and `seen.sworn` is false | my `HeroFigure pose="cheer"`, "Tender {me}, {Calling}.", then "One end held. Fray has the other." or, when my partner's Tender already exists, "Two ends held." | "To the map" |

### 3.7 Loading, no campaign, needs update

- **Loading** (first cache read): `RpgGate` renders skeleton rows. The hub adds none of its own.
- **No campaign**: section 3.1. The manifest's home card renders nothing and the today item is null, so a
  couple who never start the Adventure are never prompted about it outside the Adventure tab.
- **Needs update**: `RpgGate`'s screen. The hub's manifest hooks read raw documents tolerantly (4.10) and
  degrade to a plain link to the hub.
- **Own documents not loaded yet** (`rpg-hub.seen` on a brand-new device): Home renders with in-memory
  defaults and shows no ceremony until `db.load('rpg-hub.seen')` has resolved, so a second device never
  replays old ceremonies or overwrites the synced document.

---

## 4. Rules and mechanics

All rules below are pure functions over plain data in `derive.ts`, `resolve.ts` and `recap.ts`. Components
only gather inputs from hooks and render outputs.

### 4.1 Inputs

```ts
const { campaign, status } = useCampaign();
const party = useParty();                 // level, xp, me, partner, fray, partnerHere, waitsForPartner
const steps = useSteps();                 // banked, cap, freeNow
const exp = useExpedition();              // the active story expedition, if any
const reach = useReachable(exp?.id);      // nodes, myVote, partnerVoted, resolvesAt, openRunId
const mainRun = useRun(reach.openRunId ?? '');
const gate = useTogetherGate(reach.openRunId ?? '');
const { index, status: contentStatus, reason, retry } = useContent(campaign ? [campaign.chapterId] : undefined);
```

plus the adapters of section 11.4 (`useOpenRuns`, `useWaitingOnMe`, `useChapterProgress`, `useSlateItems`,
`useMyOrdersExist`, `useSwearIn`) and the hub's own documents.

### 4.2 Map state

For each `manifest.chapters` entry `c` (index 0 to 9), with `cur` = the entry whose id is
`campaign.chapterId`:

| Island state | Rule (first match) |
|---|---|
| `tied` | `campaign.linesTied` includes `c.id` |
| `current` | `c.id === cur.id` and `c.available` |
| `reachable` | `c.id === cur.id` and not available; or `c.index === cur.index + 1` and `cur` is tied or current |
| `far` | everything else |

`flag` is true for a tied island with a Tending flag (adapter; always false until `rpg-quests` exists).
`name` is `REGION_LABELS[c.regionId]`.

Lines: `MAIN_LINES.map(l => ({ from: l.from, to: l.to, tied: linesTied.includes('ch' + l.index),
justLit: tied && !seen.lines.includes(l.index) }))`. Stars: `campaign.stars.map(s => ({ name: s.name,
...starSlot(indexOf(s.chapterId)) }))`. `lanterns = party.partnerHere ? 2 : 1`. `litClock` is
`{ at, now: now() }` where `at` is the `at` of the newest Yarn entry with `kind === 'line.tied'` and
`data.chapterId` equal to that chapter's id; when no such entry is found, `litClock` is omitted and the lighting plays in full.
`onLitDone(from, to)` merges that line index into `seen.lines`. `title` is `describeWorldMap(...)`.

### 4.3 Chapter progress and the four beats

One rule covers ordinary chapters (4 expeditions), chapter 0 (1 short expedition) and chapter 9 (2):

```
E        = number of expeditions in the chapter  (index.chapter(id).expeditions.length; 4 while content loads)
done     = campaign.expeditionsDone[chapterId] ?? 0                     (0..E)
R        = rows of the active expedition's map (max of map.nodes[].row, plus 1; 9 when none is active)
cleared  = expedition.at === null ? 0 : row of the node `expedition.at`, plus 1   (0..R; 0 when none is active)
p1000    = floor((done * 1000 + floor(cleared * 1000 / R)) / E)         (0..1000, integers only)
beatNow  = min(3, floor(p1000 * 4 / 1000))
```

Beat `k` (0 Arrive, 1 Settle in, 2 The Turn, 3 Tie up) is `done` when `k < beatNow` or the chapter is tied,
`now` when `k === beatNow` and the chapter is not tied, `ahead` otherwise. The "Tie up" beat is `done` only
when the chapter is tied, whatever `p1000` says.

**Preloading.** When `done >= 3` for the current chapter, Home calls `preloadChapter(nextId)` once per mount
(`rpg-content` expects this from the hub), where `nextId` is the next manifest entry, if there is one and it is
`available`. It is fire-and-forget; chapter 0, which has a single leg, preloads chapter 1 as soon as that leg is
active.

Lines of text:

- Screen subtitle: "Prologue · Two Ends" for chapter 0, otherwise "Chapter {index} · {title}". In phase
  `tending`: "Tending · every line lit".
- Under the beats, first match: chapter tied → "Tied. {region} is snug." · expedition active → "Leg
  {done + 1} of {E} · stop {min(cleared + 1, R)} of {R}" · none active and `done < E` → "Leg {done + 1} of
  {E} is ready when you are." · none active, `done === E` and not tied → "The line is ready to be tied." · pack not available → "The chart past here is still being inked."

### 4.4 The next tiny thing

```ts
export type ThingKind = 'begin' | 'make-hero' | 'my-half' | 'together-now' | 'resume' | 'swear-in' | 'next-node'
  | 'follow-up' | 'tie-up' | 'fork' | 'set-out' | 'tending' | 'odd-job' | 'learn' | 'knack' | 'orders' | 'kitbag' | 'sheet';
export type Act =
  | { t: 'go'; path: string }                                   // a full app path, opened with goTo()
  | { t: 'open-node'; expeditionId: string; nodeId: string; kind: NodeKind }
  | { t: 'set-out'; chapterId: Id; index: number; kind: 'story' | 'short' }
  | { t: 'swear-in'; defId: Id };
export interface Thing { kind: ThingKind; key: string; label: string; act: Act;
  cost: 'step' | 'free-together' | 'none' }
export type Note = 'steps-resting' | 'pick-sealed' | 'for-two-below' | 'chart-inking';
export interface HubInput {
  hasCampaign: boolean; hasMyHero: boolean; phase: 'prologue' | 'chapter' | 'tending';
  steps: { banked: number; freeNow: boolean };
  waitsForPartner: boolean;
  waitingOnMe: { runId: string; kind: NodeKind; what: 'plan' | 'vote' | 'kettle' | 'pick';
                 mainPath: boolean; openedAt: number; title?: string }[];
  mainRun: null | { runId: string; kind: NodeKind; together: boolean;
                    gate: 'open' | 'ready' | 'waiting' | 'released'; title?: string };
  sideRuns: { runId: string; kind: NodeKind; openedAt: number; title?: string }[];   // open, not the main path; either opener
  expedition: null | { id: string; myVote?: string; voteWaiting: boolean;
                       reachable: { nodeId: string; kind: NodeKind; title?: string;
                                    together: boolean; paid: boolean }[] };
  followUp: null | { nodeId: string; kind: NodeKind; title?: string };   // the second half of a stop, not finished (rule 6)
  swearIn: null | { defId: Id };                                 // the prologue scene, while it is still to be played
  chapter: null | { id: Id; index: number; title: string; regionName: string; available: boolean; tied: boolean;
                    legs: number; legsDone: number; nextKind: 'story' | 'short' };
  flags: { regionId: Id; regionName: string }[];                 // Tending flags up
  oddJobs: { id: Id; title: string }[];                          // mine, open today
  hero: null | { name: string; learnPending: boolean; knackPending: boolean; hasOrders: boolean };
  modules: { gear: boolean; quests: boolean };
  links: { hero(tab?: string): string; expedition(): string; run(runId: string, kind: NodeKind): string;
           slate(): string; gear(): string };
}
export function resolveNext(i: HubInput): { primary: Thing; also: Thing[]; notes: Note[] };
```

`resolveNext` builds the list below in order, keeps every row whose condition holds, returns the first as
`primary` and the next two **of different kinds** as `also`. Steps are charged per node (`rpg-save` 4.5), so:

```ts
const free    = (n: Reach) => n.together || n.paid;                       // costs nothing, whoever is here
const canOpen = (n: Reach) => free(n) || steps.freeNow || steps.banked >= 1;
const costOf  = (n: Reach) => free(n) ? 'none' : steps.freeNow ? 'free-together' : 'step';
const canStep = steps.freeNow || steps.banked >= 1;                       // for setting out
```

`together` is true for kinds `snarl` and `tieup` and for nodes whose `tags` include `'together'`; `paid` is
`expedition.paid.includes(node.id)` (a retry after a regroup).

| # | Kind | Condition | Label | Act | Cost |
|---|---|---|---|---|---|
| 0a | `begin` | no campaign | "Sign the roster" | go hub `/` | none |
| 0b | `make-hero` | campaign, no Tender of mine | "Make my Tender" | go `links.hero()` | none |
| 1 | `my-half` | one row per `waitingOnMe`, main path first, then oldest `openedAt` | by `what` (6.2) | go `links.run` | none |
| 2 | `together-now` | `mainRun.together` and gate is `ready` | "Together now: {title}" | go `links.run` | none |
| 3 | `resume` | `mainRun` exists and is not a Together run; or it is one and `waitsForPartner` is false; or it is one and its gate is `open` | "Back to {title}" (Together and not waiting for the partner: "{title}, with Fray") | go `links.run` | none |
| 4 | `resume` | one row per `sideRuns`, oldest first | "Back to {title}" | go `links.run` | none |
| 5 | `swear-in` | `swearIn`, no `mainRun`, no `expedition`, and its run is not already open (then row 1 or 4 has it) | "Get sworn in properly" | swear-in | none |
| 5a | `follow-up` | `followUp`, no `mainRun`, its kind is not `tieup` | "First: {title}" | go `links.expedition()` | none |
| 5a | `tie-up` | no `mainRun`, no `expedition`, not `chapter.tied`, and `followUp.kind` is `tieup` or `legsDone >= legs` with `legs > 0` | "Tie up {regionName}" | go `links.expedition()` | none |
| 5b | `fork` | `expedition`, no `mainRun`, 2 or more `reachable`, no `myVote`, `canOpen` holds for at least one | "Choose the way" | go `links.expedition()` | the dearest `costOf` among them |
| 6 | `next-node` | `expedition`, no `mainRun`, exactly 1 `reachable`, `canOpen` | by node kind (6.2) | open-node | `costOf` |
| 7 | `set-out` | no `expedition`, no `swearIn`, `chapter.available`, not `chapter.tied`, `legsDone < legs`, `canStep` | first leg: "Set out: {chapterTitle}" · later: "Set out again: leg {n} of {legs}" | set-out | none |
| 8 | `tending` | `modules.quests`, one row per flag | "{regionName} has a flag up" | go `links.slate()` | none |
| 9 | `odd-job` | `modules.quests`, one row per open Odd Job | "Odd Job: {title}" | go `links.slate()` | none |
| 10 | `learn` | `hero.learnPending` | "{hero} has something new to learn" | go `links.hero()` (the sheet marks which tab) | none |
| 11 | `knack` | `hero.knackPending` | "Seal your Pair Knack pick" | go `links.hero('knacks')` | none |
| 12 | `orders` | `hero` and not `hero.hasOrders` | "Write Standing Orders for Fray" | go `links.hero('orders')` | none |
| 13 | `kitbag` | `modules.gear` | "Sort the Kitbag" | go `links.gear()` | none |
| 14 | `sheet` | `hero` | "Look in on {hero}" | go `links.hero()` | none |

Row 14 always holds once I have a Tender, and rows 0a and 0b cover everything before that, so **`primary` is
never missing**. Rows 0a and 0b return alone (no `also`).

Rules that keep the button kind:

1. **A Together moment is never the default tap while my partner could still join.** A Together `mainRun`
   whose gate is `waiting` or `released` produces no row when `waitsForPartner` is true. It lives on the
   "For two" card, where "Continue with Fray" is a deliberate choice. Note `for-two-below` is added.
2. **A blocked main path falls through to side things, never to a dead button.** With a Together run
   waiting, a sealed fork pick (`myVote` and `voteWaiting`: note `pick-sealed`), no Steps
   (row 5b, 6 or 7 fails only on its Step condition: note `steps-resting`), or a chapter pack that is
   not built (note `chart-inking`), those rows are skipped and the first holding row of 8 to 14 is primary.
3. `learnPending` = `knownSkillSlots(level) > hero.knownSkillIds.length`, or `level >= 10` and no
   `hero.path`, or `traitPoints(level) - sum(hero.traits) > 0`. `traitPoints(level) = 4 + floor(level / 5)`,
   the rule in `rpg-hero.md` section 4.3; the hub keeps its own one-line copy, because features cannot import
   each other.
4. `knackPending` = my partner has a Tender and `campaign.knacks.length < [8, 16, 24].filter(n => n <=
   level).length`.
5. **The swearing-in scene.** `swearIn` is `{ defId }` when all of these hold, else `null`: the current
   chapter's `ChapterDef.prologueSceneId` is set (chapter 0: `ch0-sworn-in`; while the pack still writes `prologue`, read
   that as a fallback), `rpg-story` is in the registry, chapter
   0 is not tied, no expedition has been started (`expeditionsDone.ch0` is 0 and no active one), and the flag
   `signed` is not set in `useFlags('ch0')`. It is offered as soon as **my** Tender exists, with or without
   the other one, so nobody has to wait to begin. (The Shallows pack describes it as played once both Tenders
   exist; starting alone wins, and a partner who joins later gets the `sworn` ceremony and can re-read the
   scene in the Yarn.) If the field or the module is missing, `swearIn` is `null` and "Set out" comes first.
   The hub never reads `campaign.phase === 'prologue'` for anything: no transaction changes it before
   `tieLine('ch0')` does, and nothing depends on it.
6. **Second halves.** Some stops have one: a camp leads into a scene, a last leg into the chapter's Turn, a Snarl into the
   tie-up (`rpg-expedition` 4.10). `usePendingFollowUp()` (11.4) finds it on the active expedition or, when none is active,
   on the newest finished one of this chapter. While one is pending, rows 5b, 6 and 7 are left out, so a Turn is never
   skipped by setting out again. If its run is already open and no expedition run is, that run **is** `mainRun`: a Together
   tie-up then lives on the "For two" card like any other Together moment, and never appears among `sideRuns`.

Caption above the button, first match: primary cost `step` → "Uses 1 of your {banked} Steps" · cost
`free-together` → "Free while you are both here" · note `steps-resting` → "Your Steps are resting until
morning. Plenty else to do." · note `pick-sealed` → "Your pick for the fork is sealed. The trail decides
soon." · note `for-two-below` → "{title} is saved for two. Meanwhile:" · note `chart-inking` → "The next
island is still being charted. Meanwhile:" · otherwise no caption.

**Running an act.**

- `go`: `goTo(path)`.
- `open-node`: `r = await rpg.openNode(expeditionId, nodeId)`. A run → `goTo(rpgLinks.run({ id: r.runId,
  kind: kindOf(r.nodeId) }))` (the kit may have opened a different node than the one tapped; always use
  `r.nodeId`). `{ blocked: 'steps' }` → toast "Your Steps are resting until morning." and re-render (the
  hooks have already updated). `{ blocked: 'vote' }` → `goTo(rpgLinks.expedition())`.
  `{ blocked: 'waiting' }` → scroll the "For two" card into view.
- `set-out`: `id = await rpg.startExpedition({ chapterId, index, kind })`, then
  `goTo(rpgLinks.expedition(id))`. Both partners tapping at once get the same id.
- `swear-in`: `id = await rpg.openRun({ kind: 'scene', defId, origin: { free: true }, returnTo:
  rpgLinks.hub(), key: 'prologue' })`, then `goTo(rpgLinks.run({ id, kind: 'scene' }))`. The key makes it one
  run for the pair, whoever taps first. While it is open it is a `sideRuns` or `my-half` row like any other.
- Any `RpgError`: toast `rpgErrorLine(e.reason)`; the button returns to idle. Nothing is retried
  automatically.

### 4.5 Party strip rules

Level and XP come from `useParty()` and are the same number on both phones. The strip never shows who
earned what. Fray's row appears exactly when `party.fray` is true. Presence shows only the present-tense
"You are both here." and only while `partnerHere` is true; there is no "not here" state.

### 4.6 The "For two" card

Entries, in order:

1. **A Together moment.** `mainRun.together` is true, the run is open, `waitsForPartner` is true, and the
   gate is `waiting` or `released`. Rendered with `TogetherCard`:

   | Prop | Value |
   |---|---|
   | `what` | the run's title (6.2), for example "The Harbor Knot" |
   | `waitUntil`, `nowMs` | `gate.until` and `now()` when the gate is `waiting`; both omitted when `released` |
   | `onContinueWithFray` | given only when the gate is `released`: `goTo(rpgLinks.run(run))`. The run's own feature seals Fray's part; the hub only navigates |
   | `partnerName` | my partner's display name |
   | `invited` | `run.openedBy === me.id` (the kit sent the invitation when I opened the node), or `seen.invited` includes the run id |
   | `onInvite` | given only when `invited` is false, which happens when my partner opened it and is not here now: `rpgMoments.waiting('together', run.id, rpgLinks.run(run))`, then merge the run id into `seen.invited` |
   | `onElsewhere` | runs the resolver's primary act |
   | `meanwhile` | the resolver's `primary` and `also` as chips (at most 3) |
   | `mascot` | `<FrayMascot mood="holding" />` |

   Under it a ghost button "Get my half ready" → `goTo(rpgLinks.run(run))`, shown while the gate is
   `waiting` (the run's feature lets me seal my own part ahead of time).
   With gate `ready` this entry disappears and row 2 of the resolver takes over.
   `seen.invited` is pruned to run ids that are still open whenever it is written.

2. **A Pair Knack to pick.** When `knackPending`: a `ListRow` "A Pair Knack to pick together" with the
   sub-line "Seal your pick whenever you like. It opens when both are in." →
   `goTo(rpgLinks.hero(me.id, 'knacks'))`.

The card has no entry for things my partner sealed and I have not answered: those are `my-half` rows of the
resolver, phrased as mine to do, never as theirs waiting.

### 4.7 The "Yarn so far" card

```ts
export function recapView(i: { entries: YarnEntry[]; recapAt: number; meId: MemberId; partnerId: MemberId | null;
  items: Pick<ItemInstance, 'ownerId' | 'foundBy' | 'foundAt'>[]; levelNow: number; levelSeen: number;
  names: Record<MemberId, string>; skillName(id: Id): string | undefined }):
  null | { lines: string[]; best?: string; setback?: string; fray?: string; kitbag: boolean; level?: number; cursor: number };
```

- `fresh` = entries with `at > recapAt` (from `useYarn({ since: seen.recapAt, limit: 50 })`).
- `theirs` = `fresh` entries with `by === partnerId`.
- **The card exists only when `theirs` is not empty.** It is a gift about what my partner's play added to
  our story; it never appears to tell me nothing happened.
- When `theirs` is empty and `fresh` is not, the hub quietly merges `seen.recapAt = max(at of fresh)` (my own
  play and joint play are not news to me). This write is debounced by 1 s.
- `lines` = `recap(fresh, recapAt, meId, { include: 'all', max: 3, names, label }).lines`, where `label` turns a content id into
  its display name (Dabble's sentences from the
  engine's templates).
- Highlights come from `theirs` through one adapter, `yarnFacts(e)`. Rows marked "kit" need only what
  `rpg-save` writes by itself, so the card is worth reading before any other module adds detail. Each row is
  left out when no entry qualifies:

  | Row | Pick, first match | Text |
  |---|---|---|
  | Best roll | newest `run.scene`, `run.camp` or `run.tieup` with `band === 'flourish'`, preferring the highest `total` | with `trait` and `total`: "Best roll: a flourish on {trait}, {total} on the dice." · otherwise: "Best roll: a flourish. Somebody wrote it down." |
  | Best roll (battle) | the entry with the highest `best` | "Biggest tug: {best} in one go." |
  | Funniest setback | newest entry with `band === 'setback'`, or of kind `run.regroup` (kit) | with `line`: "Funniest setback: {line}" · otherwise: "Funniest setback: a tactical retreat, conducted with great dignity." |
  | Fray, on my orders | newest `fray.held` with `frayFor === meId` | "Fray, on your orders: Standing Order {frayRule}, {skillName}. It worked. Fray is unbearable about it." (no skill name: "Fray followed your Standing Order {frayRule} to the letter.") |
  | Fray, on my orders (kit) | newest `run.untangle`, `run.knotty` or `run.snarl` with `fray === 1` and `result !== 'regroup'` | "Fray held your end throughout and has asked for a certificate." |

- The rows not marked "kit" need data keys that other modules add, inside the kit's limits (8 keys an entry,
  strings up to 60 characters). Both modules now specify them: `rpg-battle` 4.10 writes `best` (integer) on its run
  entries and one `fray.held` entry per run with `frayFor` (member id), `frayRule` (1-based) and `fraySkill` (skill
  id); `rpg-story` 5.2 writes `band`, `trait`, `total` and, on a setback, `line`. Older entries simply lack them.
- `kitbag` is true when an item with `ownerId === meId`, `foundBy !== meId` and `foundAt > recapAt` exists:
  "Something new is in your Kitbag." with a link to `rpgLinks.gear()` (when `rpg-gear` exists).
- `level` is set when `levelNow > levelSeen`: "The pair of you are Level {level} now." (the level-up
  ceremony still plays; this line just makes the story whole).
- `cursor` = the largest `at` in `fresh`.

Layout: a `Card` in the `yarn` voice with `NpcPortrait npcId="dabble" expression="pleased" size={48}`, the
heading "The Yarn so far", the lines, the highlight rows with small glyphs (die, biscuit, rope-end), and two
buttons: "Read it all" → `goTo(rpgLinks.yarn())` (only when `rpg-chronicle` exists) and "Lovely" which
merges `seen.recapAt = cursor` and folds the card away. The card does not close by itself and does not
re-open in the same visit; entries that arrive while it is open are added to it.

The card carries no dates, no durations, no entry counts and no sentence about me. Section 2.3 applies.

### 4.8 Settings rules

**Pace.** `rpg.setSettings({ pace })`. Shared; either partner may change it at any time; no confirmation.
The Steps the hub shows are always `useSteps()` as the kit reports them after the change. When the campaign's
pace changes while this phone's hub is open and this phone did not make the change, one toast: "The pace is
now {label}."

**Tuning.** Each partner has one ask, `asks.gentler`, in their own `rpg-hub.asks` document.

```ts
export function wantTuning(mineGentler: boolean, theirsGentler: boolean, knottierActive: boolean): Tuning {
  return mineGentler || theirsGentler ? 'gentler' : knottierActive ? 'knottier' : 'standard';
}
```

- My switch changes only my ask. I cannot switch off my partner's ask, and the sheet never says whose ask
  is standing (it says "On for the pair right now.").
- `knottierActive` is the mutual switch `custom.rpg.knottier` (both keys on). A gentler ask wins over it.
- **Reconcile.** Whenever the inputs or `campaign.settings.tuning` change while the hub or the settings
  block is mounted and this phone is online: if `campaign.settings.tuning !== wantTuning(...)`, call
  `rpg.setSettings({ tuning: wantTuning(...) })`. It is idempotent, so both phones may do it. A switch tap
  therefore takes effect within about a second on both phones, and at the latest the next time either hub
  opens.
- `RpgError('offline')` or a lost race in this effect is swallowed; the next change or visit tries again.
- A tuning change never touches an open battle's numbers mid-round; the kit applies it when the next battle
  starts.

**Open table.** The mutual switch `custom.rpg.open-table`. The kit calls it effective only when
`campaign.settings.openTable` is true **and** both keys are on, so the same reconcile effect also keeps
`settings.openTable` equal to the switch's `active` value. Screens read `useRpgSettings().openTable`.

**Kettle depth.** Each partner picks how deep they are up for: `asks.kettle`, default `'embers'`.

```ts
const ORDER = ['sparks', 'embers', 'deep-coals'] as const;
export function effectiveKettle(mine: KettleDepth, theirs: KettleDepth): KettleDepth {
  return ORDER[Math.min(ORDER.indexOf(mine), ORDER.indexOf(theirs))];
}
```

- A missing partner document (or an unpaired Raft) counts as `'embers'`.
- Picking "Deep Coals" also sets my key of the mutual switch `custom.rpg.deep-coals` on; picking anything
  shallower sets it off. Deep Coals is therefore effective exactly when both picked it, which is exactly
  when the mutual switch is active (the switch is what `rpg-save` and `rpg-campfire` check before using
  truly private answer documents).
- The sheet shows my pick and the effective depth, never my partner's pick.
- `rpg-hub.asks` is a **shared contract**: `rpg-campfire` may read both documents and apply
  `effectiveKettle` (it copies the three-line function; features cannot import each other).

**Don't wait for me.** `rpg.setSettings({ dontWaitForMe })`. Mine alone. The current value is
`useRpgSettings().dontWaitForMe`.

**Notices.** `useMySetting<NoticePrefs>('rpg-hub.notices', { turn: true, gifts: true, news: true })`:
private, synced across my devices, invisible to my partner. Enforcement is on the receiving phone, by
`useNoticeFilter()`: for every unread inbox item whose `feature` starts with `rpg-` and whose kind maps to a
switched-off group, call `inbox.markRead(item.id)`. Mapping of platform kinds: `turn` → "Your half is
ready"; `gift` → "Gifts and Waymarks"; `info` and `nudge` → "Harbor news". The filter is mounted in the hub
`App` and in the manifest's `todayItem` hook, so it also runs on the app's home screen. The sending phone
and the partner never learn of it. (A router-level per-feature mute, which would also cover push, is
requested from `meta-notify`; see 11.5.)

### 4.9 Ceremony queue and once-only platform calls

```ts
export type Ceremony =
  | { t: 'line-tied'; chapterIds: Id[]; lineIndexes: number[] }
  | { t: 'level-up'; from: number; to: number; unlocks: Unlock[] }
  | { t: 'joined' } | { t: 'sworn'; second: boolean };
export function ceremonyQueue(i: { seen: SeenDoc; level: number; linesTied: Id[]; hasMyHero: boolean;
  hasPartnerHero: boolean; myHeroIsOlder: boolean }): Ceremony[];
```

Order: `sworn`, `joined`, `line-tied`, `level-up`. Rules:

- `sworn`: `hasMyHero && !seen.sworn`. `second` = `hasPartnerHero`.
- `joined`: `hasMyHero && hasPartnerHero && !seen.partnerHero && myHeroIsOlder` (compare the two hero
  documents' `createdAt`). If mine is the newer one, `seen.partnerHero` is set silently with `sworn`.
- `line-tied`: every id in `linesTied` not in `seen.chapters`, merged into **one** ceremony, lit in chapter
  order. Closing it adds the ids to `seen.chapters` (lines are added to `seen.lines` by `onLitDone`; if the
  overlay is closed before the animation ends, both are written on close).
- `level-up`: `level > seen.level`. `from = seen.level`, `to = level`, `unlocks = unlocksBetween(from, to)`
  merged by kind: "A new skill to learn" (with "× {n}" when several), "A Path to choose" (level 10), "+1 to
  a Trait", "A Pair Knack to pick together", "A capstone". Closing writes `seen.level = to`.
- **First sight.** When `rpg-hub.seen/{me}` does not exist after `db.load` resolved, it is created (private)
  with `level = party.level`, `chapters = linesTied`, `lines = every tied line index`, `recapAt = now()`,
  everything else false or empty. A Tender who joins a campaign in progress therefore gets `sworn` and
  nothing else.

One platform call is made from Home itself: the first time Home shows with my Tender and
`!seen.posted.firstTry`, call `rpgMoments.firstTry('rpg-hub')` and record it. The reward key is idempotent, so a
second device cannot pay twice.

The hub does **not** post the "made a Tender" line or the party-level lines, and does not call
`rpgMoments.milestone('level', n)`. `rpg-save` posts both by itself (its section 4.14, keys
`rpg.hero.{memberId}` and `rpg.level.{n}`) and claims the level rewards in its background sync. The architect's
brief gave these to the hub; posting here as well would double them. The hub's part is the ceremony.

### 4.10 Today item and home card

The registry loads every `feature.ts` at app start, so the manifest hooks import nothing from the `rpg-*`
kits. `today.ts` imports only `@/core/sdk`, `@/core/services`, `@/core/nav` and its own pure function.

```ts
export function todayFrom(i: { hasCampaign: boolean; hasMyHero: boolean; turnLink: string | null;
  hint: TodayHint | null; today: DayKey; dayDiff(a: DayKey, b: DayKey): number; hubLink: string }): TodayItem | null;
```

| # | Condition (first match) | Item |
|---|---|---|
| 1 | no campaign | `null` |
| 2 | no Tender of mine | open · "Make a Tender for the Adventure" · hub |
| 3 | `turnLink` (an inbox item of kind `turn`, feature `rpg-*`, read or unread, newest first) | open · "Your half of a plan is ready" · that item's link |
| 4 | `hint.day === today && hint.played` | done · "Lines tended today" · hub |
| 5 | `hint.forTwo` | saved-for-partner · "Saved for two: {forTwo}" · hub |
| 6 | `stepsNow >= 1`, where `stepsNow = min(hint.cap, hint.steps + 3 * max(0, dayDiff(hint.day, today)))` | open · "{n} Steps ready" ("1 Step ready") · hub |
| 7 | no hint at all (hub never opened on my devices since the Tender was made) | open · "A line wants walking" · hub |
| 8 | otherwise | `null` |

`id: 'rpg-hub.today'`, `icon: '🪢'`, `order: 400` (the start of `meta-home`'s Adventure band). `hasCampaign` is "a document `rpg-save.campaign/main`
exists"; `hasMyHero` is "a document `rpg-save.heroes/{me.id}` exists" (presence only; no field of either is
read, so no migration is needed). `hint` is the hub's own `rpg-hub.today/{me}` document, which Home rewrites
(debounced 1 s, only when a field changes): `day = day.today()`, `steps = steps.banked`, `cap = steps.cap`,
`played` = I have a Yarn entry with `by === me.id` or `'both'` whose `day.key(at)` is today, `forTwo` = the
`what` of the "For two" card's Together entry or `null`.

**Home card** (`widget: () => import('./Widget')`). Renders `null` without a campaign or without my Tender.
Otherwise a compact card: "The Gentle Latitudes", "Level {n}", the chapter subtitle, the first recap line
when section 4.7 has a card (it never moves the cursor), and one button with the resolver's primary label
that opens the hub (`nav.open('rpg-hub', '/')`; it does not run the act from the home screen). The widget is
lazy, so it may import the kits.

### 4.11 Edge cases

| Case | Behavior |
|---|---|
| Both partners sign the roster in the same second | One campaign. The loser's transaction resolves as already done |
| Party gains several levels between visits | One `level-up` ceremony, `from` to `to`, merged unlocks |
| Two chapters tied between visits | One `line-tied` ceremony lighting both lines in order |
| Open run whose definition is not in the loaded content | Title falls back to the generic label for its kind (6.2); the act still works |
| Raft not paired | Everything works with Fray. No invitation button. `waitsForPartner` is false, so Together runs are ordinary `resume` rows |
| My partner has "don't wait for me" on, or is Ashore | Same as above for Together runs (the kit reports `waitsForPartner: false`); the hub shows neither fact |
| Steps at 0, partner away, `rpg-quests` not built | Primary falls to rows 10 to 14; the button is never disabled |
| Phase `tending` (finale done) | No main path rows; flags, Odd Jobs and the hero rows carry the button. The map shows the finished-map bead |
| Hub opened on a second device of the same member | `seen` syncs (private documents follow the member), so nothing replays |
| A hub document write is rejected by the server | The platform's global toast reports it; the hub re-reads on the next change |

---

## 5. Data model

The hub owns three collections. It reads `rpg-save.*` through the kit's hooks and adapters and never writes
there except through `rpg.*` transactions.

```ts
// rpg-hub.seen/{memberId} — PRIVATE to its member. Plain merges. Created on first sight (4.9).
export interface SeenDoc { v: 1;
  prologue: boolean;                 // I watched or skipped the prologue cards
  sworn: boolean;                    // my sworn-in card has been shown
  partnerHero: boolean;              // the "two ends held" card has been shown or was not needed
  level: number;                     // highest party level I have celebrated
  lines: number[];                   // MAIN_LINES indexes whose lighting I watched
  chapters: Id[];                    // chapter ids whose tied card I closed
  recapAt: number;                   // server ms; Yarn entries at or before this are old news to me
  tiles: string[];                   // module ids whose "new" dot I cleared
  invited: string[];                 // open Together run ids I sent an invitation for (at most 8)
  posted: { firstTry?: true };
}

// rpg-hub.today/{memberId} — PRIVATE. Plain merge, rewritten by Home when a field changes.
export interface TodayHint { v: 1; day: DayKey; steps: number; cap: number; played: boolean; forTwo: string | null }

// rpg-hub.asks/{memberId} — SHARED (declared contract; rpg-campfire may read it). Plain merge by its member only.
export type KettleDepth = 'sparks' | 'embers' | 'deep-coals';
export interface AsksDoc { v: 1; gentler: boolean; kettle: KettleDepth }       // defaults: false, 'embers'

// platform setting (private, per member): key 'rpg-hub.notices'
export interface NoticePrefs { turn: boolean; gifts: boolean; news: boolean }  // defaults: all true
```

| Question | Answer |
|---|---|
| Private documents | `rpg-hub.seen/*`, `rpg-hub.today/*` (created with `{ private: true }`), and the platform setting `rpg-hub.notices` |
| Shared documents | `rpg-hub.asks/*` |
| Compare-and-set | none of the hub's own; all inside `rpg.createCampaign`, `rpg.setSettings`, `rpg.startExpedition`, `rpg.openNode`, `rpg.openRun` |
| Channel traffic | none |
| Mutual switches used | `custom.rpg.knottier`, `custom.rpg.open-table`, `custom.rpg.deep-coals` |
| Sizes | each hub document stays under 1 KB; arrays are capped (`invited` 8, `tiles` 7, `lines` 9, `chapters` 10) |
| Arrays and merge patches | a merge replaces an array whole, so every array write sends the full new array built from the latest cached document |

Documents of `rpg-save` this module reads, and through what:

| Data | Through |
|---|---|
| Campaign, settings, party, Steps, expedition, reachable nodes, a run, its Together gate, items, flags, Yarn | `useCampaign`, `useRpgSettings`, `useParty`, `useSteps`, `useExpedition`, `useReachable`, `useRun`, `useTogetherGate`, `useItems`, `useFlags`, `useYarn` |
| All open runs, seals waiting for me, the two hero documents' `createdAt`, quests, my Standing Orders | adapters in `selectors.ts` (section 11.4) over `COLLECTIONS.*` with `migrate()` |
| Presence of the campaign and of my hero document, for the manifest hooks only | `useDoc` on the literal collection names in `today.ts` |

---

## 6. Content needed

The hub ships no story content. It needs about 150 short strings, all in `strings.ts`, all passed through
`fmt` from `rpg-ui` when they hold a name. Tone: the overview's section 8. Strings marked final are to be
used as written; for the others the builder completes the set in the same voice.

### 6.1 Prologue, roster, hand-off, ceremonies

Final, as given in sections 3.1 and 3.6.

### 6.2 Labels for the next tiny thing

Two variants per row where shown; pick with `hash32(thing.key) % n` so the label is stable for one thing
and varied across things. `{title}` falls back to the generic noun when content is missing.

| Thing | Variants |
|---|---|
| `my-half`, plan | "Your half of the plan: {title}" · "Seal your end: {title}" |
| `my-half`, vote | "Your say at the Crossroads" · "The Crossroads wants your pick" |
| `my-half`, kettle | "The Kettle has a question for you" · "A question is keeping warm" |
| `my-half`, pick | "Your pick is wanted: {title}" |
| `resume` | "Back to {title}" · "Pick up the line: {title}" |
| `swear-in` | "Get sworn in properly" · "Sign Form 7-C" |
| `follow-up` | "First: {title}" · "There is more to it: {title}" |
| `tie-up` | "Tie up {regionName}" · "Two ends, one rope: {regionName}" |
| `next-node`, untangle | "Onward: an untangling" · "Onward: something needs settling" |
| `next-node`, knotty | "Onward: a knotty one" |
| `next-node`, scene | "Onward: {title}" · "Onward: a scene" |
| `next-node`, camp | "Onward: the Kettle stop" |
| `next-node`, trader | "Onward: a trader on the path" |
| `next-node`, cache | "Onward: a cache" |
| `next-node`, snarl | "Onward: {title}" |
| `next-node`, tieup | "Onward: the tie-up" |

Run titles: `snarl` → `index.snarl(defId).name`; `scene`, `tieup` → `index.scene(defId).title`; `untangle`,
`knotty` → the first Loose End's name, plural-safe ("Odd Sock and friends" for more than one foe); `camp` →
"the Kettle stop"; `trader` → "the trader"; `cache` → "the cache". Generic fallbacks when content is
missing: "an untangling", "a knotty one", "a scene", "the Kettle stop", "the trader", "the cache", "the
Snarl", "the tie-up".

### 6.3 Captions, notes and toasts (final)

Section 4.4's captions; "Your Steps are resting until morning."; "The pace is now {label}."; "You are both
here."; "Whole chart"; "Fold the chart"; "Or:"; "Get my half ready"; "new".

### 6.4 Recap frame lines

The story sentences come from the engine's templates. The hub adds the three highlight frames of section 4.7
and one closing aside under the card, picked by `hash32(String(cursor))`. Eight are needed; six examples:

1. "Dabble checked the spelling of everything except the names."
2. "Events may have occurred in a slightly different order. Or sea."
3. "Recorded faithfully, from a safe distance, behind a barrel."
4. "The biscuit count is accurate. Dabble is firm on this."
5. "Dabble has underlined the good parts. All of it is underlined."
6. "Any heroics described above are, if anything, understated."

### 6.5 Fray on the home screen

One line under the party strip when the party's second place is Fray's, picked by `hash32(day.today())`.
Six needed; five examples:

1. "Fray has been practicing holding. It is going very well."
2. "The spare end is held. Firmly. Slightly too firmly."
3. "Fray has tied itself to the roster for safekeeping."
4. "Fray saluted the kettle this morning. The kettle did not respond."
5. "Fray would like it known that the spare end is in excellent condition."

### 6.6 Tile taglines, settings copy, island sheet copy

Final, as given in sections 3.3, 3.4 and 3.5.

### 6.7 Keystones and number lines (`keepsakes.ts`)

Ten Keystones, one per shared counter, all `scope: 'raft'`, `moduleId: 'rpg-hub'`, `source: { stat }` with the
default `combine`. Titles and blurbs are final. `pace` is units per week for a typical couple; every tier passes
the keepsakes rule `tiers[i] <= ceil(pace * [4, 16, 52][i])`.

| id | Title | Stat | Tiers | Pace | Unit | Blurb |
|---|---|---|---|---|---|---|
| `rpg-hub.walker` | Line Walkers | `rpg.nodes` | 10 / 50 / 200 | 8 | stop, stops | "Stops played along the lines, in any weather." |
| `rpg-hub.settlers` | Settlers of Small Things | `rpg.settled` | 25 / 100 / 400 | 12 | Loose End, Loose Ends | "Loose Ends settled. Politely." |
| `rpg-hub.two-ends` | Two Ends Held | `rpg.together` | 5 / 25 / 100 | 3 | stop, stops | "Stops where you each held an end." |
| `rpg-hub.spliced` | Nicely Spliced | `rpg.splices` | 5 / 25 / 100 | 3 | Splice, Splices | "One opened, the other finished." |
| `rpg-hub.great-minds` | Great Minds | `rpg.insync` | 3 / 10 / 30 | 1 | vote, votes | "Sealed votes that opened the same." |
| `rpg-hub.flourish` | With a Flourish | `rpg.flourishes` | 3 / 10 / 30 | 1 | flourish, flourishes | "Twelve or better on the dice." |
| `rpg-hub.moorings` | Moorings Tied | `rpg.chapters` | 1 / 5 / 10 | 0.4 | island, islands | "Islands snug on the line again." |
| `rpg-hub.kettle` | Kettle Regulars | `rpg.kettle` | 3 / 15 / 40 | 1 | question, questions | "Questions answered over tea, both of you." |
| `rpg-hub.on-the-line` | Something on the Line | `rpg.fish` | 10 / 50 / 150 | 4 | catch, catches | "Fish, mostly. Occasionally a boot." |
| `rpg-hub.galley` | Galley Hands | `rpg.meals` | 5 / 20 / 60 | 2 | meal, meals | "Meals cooked for the road." |

A Keystone whose feature is not built yet (`rpg.fish`, `rpg.meals`) is left out of the list until it is, so the
Logbook never shows one that cannot move. Three number lines: "Stops walked" (`rpg.nodes`), "Loose Ends
settled" (`rpg.settled`), "Islands tied" (`rpg.chapters`).

**No sets.** The overview suggested sets for the Splice Journal, Lost and Settled and the catch ledger. The
keepsakes contract makes a set 6 to 8 items filled by seeded draws, so it cannot record "you made this Splice".
Those three books are pages of `rpg-chronicle` and `rpg-fishing`, read from `rpg-save`'s codex.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The hub is the Adventure's only source of a today item, a home card and a settings block (4.10, 3.5).

| Kind | What | How |
|---|---|---|
| Reward | First visit to Home with my Tender | `rpgMoments.firstTry('rpg-hub')`, once per member |
| Reward and feed, by the kit | A Tender is made; party level 5, 10, 15, 20, 25, 30 | `rpg-save` posts and pays these itself; the hub only plays the ceremony (4.9) |
| Notice sent | An invitation back to a Together moment my partner opened | `rpgMoments.waiting('together', run.id, link)`, only on an explicit tap of "Send an invitation"; one live notice per run; the kit sends the first one when the node opens and resolves it when the run finishes |
| Notices received | Read tolerantly for the today item (kind `turn`); marked read by the notice filter when the member switched that group off | `useInbox()` |
| Stats | none bumped here | the counters are bumped by the features that play runs |
| Keepsakes | ten Keystones and three number lines (6.7) | the default export of `keepsakes.ts`, discovered by `meta-keepsakes` |

The hub grants no Shells or Pearls of its own beyond `first.try`, spends nothing, and never posts ordinary
progress. Chapter-tied feed posts and keepsake cards belong to `rpg-story`.

Platform facades: `@/core/keepsakes`, `@/core/consent` and `@/core/notify` may not exist at build time.
Rule (PLATFORM 16.2): use the section 11 services where they cover the need (`useMutualOptIn` for the three
mutual switches, with a local row that shows only `mine` and `active`; `useInbox` for the filter); ship
`keepsakes.ts` as a data-only default export, typed `satisfies KeepsakesManifest` through a type-only import once
`@/core/keepsakes` exists (until then, a local copy of the three types it needs, so the type check stays green);
say which was used in the module `README.md`.

---

## 8. Juice and delight

**The first thirty seconds:** a night sea drifting apart, an Odd Sock looking wary, a form that needs two
signatures and settles for one, and a rope-end who will not be talked out of holding yours.
**After a month:** the chart is a record of the two of you (amber lines, stars you named), the big button
names the actual next thing rather than "Continue", and there is usually a paper slip from Dabble about what your other half
got up to.

- **The line lighting** is the hub's big moment: the map opens, the dotted line pulls snug and turns amber
  with a paper bead running along it, `rpgSfx.lineLit()` plays, `celebrate('stars')` fires as the tied card
  appears, and `haptics.success()` lands with the bead. When both partners have the hub open, `litClock`
  makes both phones play it in step.
- **Two lanterns.** The boat beside the current island carries one lantern, or two while both partners are
  in the Adventure. Nothing announces it; couples notice.
- **Level-up:** `rpgSfx.levelUp()`, `rpgHaptics.levelUp()`, both heroes in `cheer` pose; at levels 5, 10,
  15, 20, 25 and 30 also `celebrate('confetti')`.
- **The big button breathes:** a 2 percent scale pulse every 8 s while idle, and a short rope-tug wobble on
  press. Label changes cross-fade over 150 ms.
- **Fray's moods** in the party strip and cards: `holding` for the spare end and the "For two" card, `proud`
  for a few seconds after a ceremony closes, `asleep` when the caption is the Steps-resting note, `bouncy`
  otherwise.
- **The recap card** unrolls like a paper slip (height from 0, 300 ms) with `rpgSfx.reveal()`; Dabble's
  portrait is `pleased`. "Lovely" folds it away with `haptics.light()`.
- **New tiles** pop in with a small overshoot and a "new" dot the first time their gate opens.
- **Stars** twinkle on their own periods; a newly named star appears with the tied ceremony.
- **Sworn in:** the hero cheers, Fray bounces, `sfx.play('success')`.
- All of the above honor reduced motion (section 9) and the device's sound and haptics preferences, since
  every effect goes through `@/core/fx` and `rpg-ui`.

---

## 9. Accessibility and settings

- **Reduced motion:** no breathing button, no map height animation, no unrolling; the line lighting is the
  art kit's 300 ms cross-fade; ceremonies appear without transitions. Every ceremony has a visible button
  and never advances by timer.
- **Not colour alone:** beat chips use three different glyphs plus text; tile "new" dots carry text for
  screen readers; the Steps chip and captions are words.
- **Screen readers:** the map carries `describeWorldMap(...)` as its title and each island is a labelled
  button (from the art kit). The party strip reads "Mo, Whipcord, level 7, you" and "Fray, holding the spare
  end". The big button's accessible name is its label plus its caption. The recap card is a `region` named
  "The Yarn so far"; highlights are a list. Ceremonies are dialogs with the heading as their label and
  focus on the first button; closing returns focus to the big button.
- **Touch:** every control is at least 44 px; the main action sits in the sticky footer inside the thumb
  zone; nothing needs a drag or a long press; the prologue can be moved by buttons as well as by swipe.
- **Text scaling to 200 percent:** tiles fall to one column under 340 px of available width; the beat chips
  wrap to two rows; the footer button label wraps to two lines and never truncates a hero or node name
  mid-word.
- **Themes:** semantic tokens only. The map is a night scene in both themes by design (art kit). Cards over
  it use `surface`.
- **Plain language:** no sentence depends on knowing RPG vocabulary to act; the one button always starts
  with a verb or "Onward".
- **Settings** are section 3.5. Device-local switches for quick reveals and the typewriter come from
  `RpgUiSettings`. There is no setting that shows partner activity times, by design.

---

## 10. Acceptance checklist

1. With no campaign, `/f/rpg-hub` shows the three prologue cards; "Skip the speech" jumps to the roster;
   "Sign the roster" creates exactly one campaign even when both phones tap within the same second.
2. Picking "Mostly weekends" on the roster results in `useRpgSettings().pace === 'weekends'` on both phones
   and a Steps cap of 21.
3. After signing, a partner with no Tender sees the hand-off with Fray holding the spare end (or the other
   Tender's card), and "Make my Tender" opens `rpg-hero`. Returning with a Tender shows Home and the
   sworn-in card exactly once.
4. A partner may play alone: with one Tender the party strip shows Fray, every resolver row works, and when
   the second Tender is made the first partner sees the "two ends held" card once, with the same level on
   both phones.
5. Home shows the map with the current island, tied lines in amber and untied lines dotted; tapping an
   island opens `/island/{regionId}` with the right state text; reload on that URL restores the sheet.
6. `resolveNext` unit tests cover every row of the table in 4.4, the four notes, free Together and already-paid nodes at 0 Steps, and prove that `primary`
   exists for every generated input (property test over at least 2,000 random `HubInput`s).
7. With Steps at 0 and the partner away, the big button is enabled, offers an off-path thing, and the
   caption reads "Your Steps are resting until morning. Plenty else to do."
8. After a Snarl the big button reads "Tie up {region}" and leads to the expedition's follow-up; after a last leg with a Turn it
   offers the Turn before "Set out again"; an open Together tie-up is on the "For two" card, not the big button.
   "Get sworn in properly" comes before the first "Set out", opens one run even when both tap it, and never
   returns once the scene is finished. A single reachable node with a Step available: the button opens the node and lands in the right run
   feature; `{ blocked: ... }` results follow 4.4 and never leave a spinner.
9. A Together moment reached alone is absent from the big button, present on the "For two" card with a
   soft countdown line; the partner receives exactly one invitation notice; "Send an invitation" appears only
   for a run the partner opened; when the gate is released
   the card offers "Continue with Fray"; when both partners are present the button reads "Together now:
   ...".
10. After partner A finishes at least one run alone, partner B's next hub visit shows the "Yarn so far"
    card with Dabble's lines and any qualifying highlight rows; "Lovely" hides it and it stays hidden after
    reload; A never sees a recap of A's own play.
11. No string rendered by the hub contains a time or day count about the partner, or a statement of
    something the partner has not done (string test in 11.3, plus a manual pass over all screens with the
    partner offline).
12. A newly tied chapter lights its line once per member: B sees the lighting on their next visit even if A
    watched it days earlier, and with both hubs open the two animations are in step within about 300 ms.
13. A party level gain shows one level-up ceremony per member with merged unlocks; crossing level 5, and
    making a Tender, each leave exactly one line in the feed (the kit's).
14. Settings: pace changes on one phone update the other within about a second with one toast; a gentler
    ask by either partner makes `campaign.settings.tuning === 'gentler'`; withdrawing the only ask restores
    `standard` (or `knottier` when both keys are on); the Kettle line shows the shallower of the two picks;
    "Deep Coals" and "Open table" are effective only when both chose them.
15. Notice switches are private: toggling one changes no document visible to the partner, and an arriving
    Adventure notice of a switched-off group is marked read on this phone.
16. Tiles appear only when their module exists and their story gate is open; a tile for a module that is
    not built is never rendered.
17. The today item follows the table in 4.10 (unit-tested); with no campaign both the today item and the
    home card are absent; `feature.ts` and `today.ts` import nothing from `@/kits/rpg-*`.
18. Offline: the hub opens from cache, navigation works, the five transactions show the offline line and
    change nothing, settings that need a connection are disabled, and hub-owned writes are delivered after
    reconnecting.
19. Works at 360 px wide in both themes with no horizontal scroll; with reduced motion on, no ceremony or
    map transition animates; all controls have accessible names.
20. **Two-phone scenario** (`e2e.play.mjs`): A opens the hub, reads the prologue, signs the roster and gets
    a Tender (through `rpg-hero`, or the dev seed route when it is not built yet). B opens the hub: sees
    "Sign beside ..." and gets a Tender. Both see Home with two hero cards, two lanterns and "Free while you
    are both here". A taps "Get sworn in properly" and plays the scene (skipped while `rpg-story` is not
    in the registry), then "Set out: Two Ends"; B's chapter card shows "Leg 1 of 1 · stop 1 of ..." within
    a second. B changes the pace; A sees the toast. A asks for gentler tuning; B's sheet reads "On for the
    pair right now." Screenshots of Home, the settings sheet and a ceremony are taken on both phones.

---

## 11. Build notes

### 11.1 Size

About 1,500 to 1,800 lines without tests: the top of M, because the module is wide rather than deep. If it
runs over, cut in this order (each is listed under "later" as a fallback): the `also` buttons, the island
sheet's blurbs, the home card's recap line, the number lines.

### 11.2 Suggested files

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | manifest: `id: 'rpg-hub'`, `title: 'The Gentle Latitudes'`, `tagline: 'One long adventure, in three-minute pieces'`, `icon: '🧭'`, `order: 10`, `shelf: 'adventure'`, `models: ['shared-state', 'coop']`, `minutes: [2, 15]`, `soloPlay: 'stand-in'`, `offlineSolo: false`, `load`, `widget`, `settings`, `todayItem` | 40 |
| `today.ts` | `todayFrom` (pure), the `todayItem` hook, `useNoticeFilter` | 80 |
| `keepsakes.ts` | Keystone and number data only | 50 |
| `App.tsx` | `RpgGate`, path matching, sheets as routes, dev routes | 70 |
| `Home.tsx` | gathers inputs, lays out blocks, writes `today` hint, once-only calls | 170 |
| `FirstRun.tsx` | prologue cards, roster, hand-off | 120 |
| `NextThing.tsx` | footer button, caption, `also`, `runAct` | 90 |
| `MapPeek.tsx`, `ChapterCard.tsx`, `PartyStrip.tsx`, `Tiles.tsx` | the four plain blocks | 230 |
| `ForTwoCard.tsx`, `RecapCard.tsx` | the two partner-facing cards | 150 |
| `IslandSheet.tsx`, `SettingsBlock.tsx` | the two sheets | 190 |
| `Ceremonies.tsx` | overlay host and four ceremony bodies | 120 |
| `Widget.tsx` | home card | 45 |
| `resolve.ts` | `resolveNext`, types | 130 |
| `derive.ts` | map state, chapter progress, tiles, `ceremonyQueue`, `wantTuning`, `effectiveKettle` | 130 |
| `recap.ts` | `recapView`, `yarnFacts` | 70 |
| `selectors.ts` | adapters over `rpg-save` collections (11.4) | 120 |
| `seen.ts` | `useSeen()`: load, first-sight create, typed merge helpers | 60 |
| `strings.ts` | every string, label tables, `pickVariant` | 130 |
| `dev.tsx` | dev-only routes | 40 |
| `README.md`, `e2e.play.mjs`, `*.test.ts` | as the platform contract requires | — |

### 11.3 Pure units that need unit tests

- `resolveNext`: one test per table row, each fall-through rule, `also` picks different kinds, label
  variants are stable for a key, plus the property test of checklist item 6.
- `chapterProgress`: 4-leg, 1-leg and 2-leg chapters at every boundary; tied overrides; integers only.
- `islandStates` and `lineStates`: prologue, mid-campaign, unavailable pack, finale.
- `ceremonyQueue`: first sight, order, merging of several lines and several levels, the `joined` and `sworn`
  split by hero age.
- `recapView`: nothing from my own or joint entries; cursor moves; each highlight picker; `kitbag` and
  `level` flags; entries lacking fact keys are ignored without error.
- `todayFrom`: every row, Step accrual across days, cap.
- `wantTuning`, `effectiveKettle`: full truth tables.
- `tileList`: module missing, gate closed, both open.
- `strings.test.ts`: no banned word from the overview's section 8; no string mentioning `{partner}` or
  `{partnerHero}` contains "ago", "since", "last", "yet", "still", "hasn't", "has not", a digit followed by
  "day" or "hour"; every template passes `lintTemplate`.

### 11.4 Adapters and the assumptions behind them

The field names below are those of `rpg-save.md` section 5 and `rpg-engine.md` section 3. Each adapter is one
function in `selectors.ts` or `recap.ts`; prefer a kit hook if one has appeared.

| Adapter | Reads | How |
|---|---|---|
| `useOpenRuns()` | `COLLECTIONS.runs` through `migrate('runs', ...)` | `status === 'open'`. The main run is the one whose id is `expedition.openRunId`, else the open run of the pending follow-up (4.4 rule 6); the rest are `sideRuns` |
| `usePendingFollowUp()` | `COLLECTIONS.expeditions` (active, else `x-{chapterId}-{expeditionsDone - 1}`), `COLLECTIONS.runs`, and `rpg-expedition.trips/{expId}.follow` (a read contract of that module) | the last node of `path`: its tag `then:<kind>:<defId>`, or for a `snarl` the chapter's `tieupSceneId`. Pending while no run of it is done with a result other than `regroup` or `withdrew`; its runs are `follow[nodeId]` plus later free runs with the same `defId` and `returnTo`. A swept run counts as finished. A `tieup` is pending exactly while the line is untied |
| `useWaitingOnMe()` | `COLLECTIONS.seals` through `migrate('seals', ...)` | group by `ctx`; keep a context when my partner's document is `locked` with `by !== 'fray'`, its `runId` is an open run, and mine is absent, unlocked or of another `epoch`. For battle runs only `epoch === run.battle.round` counts. `what` comes from the run's kind: `untangle`, `knotty`, `snarl` → `plan`; `scene`, `tieup` → `vote`; `camp` → `kettle`; anything else → `pick`. It never touches `payload`. Strict (Deep Coals) seals are withheld by the server and simply produce no row; the kit's `kettle` notice still arrives. **Kettle answers outlive the run:** also read `rpg-campfire.answers` (shared contract) when that module exists. The newest `runId` where my partner's document exists and mine does not gives one row `what: 'kettle'`, `mainPath: false`, opening `/f/rpg-campfire/r/{runId}`; it replaces a seal row for the same run. Newest only, and no count |
| `useChapterProgress()` | `useCampaign()`, `useExpedition()` | `campaign.expeditionsDone`, `expedition.at`, `expedition.map.nodes` (4.3) |
| `useSwearIn()` | `useContent`, `useFlags('ch0')`, registry | 4.4 rule 5: `ChapterDef.prologueSceneId` and the flag `signed` that the Shallows' scene sets (1 or 2) |
| `useSlateItems()` | `useQuests()` | returns two empty lists unless `getFeature('rpg-quests')` exists; the split into Tending flags and Odd Jobs follows the `rpg-quests` spec once written |
| `useMyOrdersExist()` | `COLLECTIONS.orders/{me.id}` | `createHero` writes default orders, so "has orders" means `updatedAt` is later than my hero's `createdAt` by more than 5 s |
| `useHeroAges()` | `COLLECTIONS.heroes` | `HeroDoc.createdAt` of both, for the `joined` ceremony |
| `yarnFacts(e)` | `YarnEntry.kind`, `data` | the keys of 4.7; anything absent is `undefined` |

Any adapter that meets `NewerThanMe` reports `needs-update` and Home shows the update notice. `Widget.tsx` and
`SettingsBlock.tsx` are mounted outside the Adventure, so they use the same hooks but do **not** mount `RpgGate`
(it would announce this phone as being in the Adventure and make Steps free for the partner).

### 11.5 Dependencies, requests and risks

- **`rpg-hero` hand-off.** The hub assumes `rpgLinks.hero()` opens creation when the viewer has no Tender
  and that creation ends at `rpgLinks.hub()`. If `rpg-hero` is late, use the dev seed route to verify Home.
- **Requests to file at build time** (`docs/requests/rpg-hub--<topic>.md`), each with a fallback so nothing
  blocks:

  | To | Ask | Until then |
  |---|---|---|
  | shell owner | the Adventure tab opens `/f/rpg-hub` (or the built-in hub shows it as a full-width first tile) | the tile sorts first (`order: 10`) |
  | `rpg-save` | `useOpenRuns()` and `useWaitingOnMe()` as kit hooks | the adapters in 11.4 |
  | `rpg-save` | mirror every `codex/stat.*` increment to `bumpStat(name, n, { for: 'raft' })` once `@/core/keepsakes` exists, including the ones made inside `finishRun` | the Keystones are declared and stay at their first tier's start |
  | `rpg-pack-shallows` | name the swear-in scene in `prologueSceneId`, the engine's field, not `prologue` | the adapter reads both |
  | `rpg-campfire` | read `rpg-hub.asks` with `effectiveKettle` | Embers |
  | `meta-notify` | a per-feature mute in the router, so the switches also cover push | the receiving-phone filter in 4.8 |

- **One exception to a kit rule.** `rpg-save` says only its `platform.ts` touches consent and notices. The hub
  renders the mutual switch rows and the notice filter, so it imports `useMutualOptIn`, `useMySetting` and
  `useInbox` from `@/core/services` directly. It grants, posts and sends nothing that way. The switch ids are the
  same keys the consent facade stores, so moving to its `MutualSwitchRow` later needs no migration.
- **Registry shape.** The real manifest (`src/core/registry/index.ts`) has `widget` (the home card),
  `settings` (the settings block) and `todayItem`; the meta overview's `homeCard` and `settingsSection`
  names map onto those. `todayItem` is a hook and runs on the home screen: keep `today.ts` free of kit
  imports (checklist item 17 has a test for it).
- **Level-up shown twice.** A partner who levels up inside a run sees the run's reward summary and then the
  hub ceremony. Accepted: the hub's version carries the unlock links. If playtests find it heavy, show the
  compact card form when `onRpgMoment` reported a `level-up` on this phone in this session.
- **Tall map.** The peek frame keeps the main action above the fold; verify at 360 by 640.
- **Tuning reconcile loops.** `rpg.setSettings` is only called when the stored value differs from
  `wantTuning`, and both phones compute the same target from the same documents, so it settles after one
  write. Test with the fake server and two clients.
- **Private flag on create.** `rpg-hub.seen` must be created with `db.set(..., { private: true })` after
  `db.load` resolved; later writes are merges. Never create it from defaults before the load finishes.

### 11.6 Dev-only routes (inside `import.meta.env.DEV`, absent from production builds)

- `/kit` renders `RpgUiGallery` and `/art` renders `WorldArtGallery` (requested by those kits for their own
  two-phone runs).
- `/dev/seed` creates the campaign if needed and a Tender for the signed-in member from
  `fixtures.party.heroes[seat].build`, then opens `/`. It exists so that the hub's `e2e.play.mjs` passes
  before `rpg-hero` is built; the play script uses the real hand-off once `rpg-hero` is in the registry.

### 11.7 v1 and later

**v1 (must have):** first run (prologue, roster with pace, hand-off, solo start with Fray); Home with the
map peek, chapter card and beats, party strip, tiles; the full `resolveNext` table with captions and `also`;
the "For two" card for Together moments and the Pair Knack row; the "Yarn so far" card with lines, the three
highlights, Kitbag and level lines; settings (pace, gentler ask, knottier, open table, Kettle depth, don't
wait for me, notice switches, reveal switches); the four ceremonies; today item, home card, settings block;
Keystones and number lines; the swearing-in hand-off; loading, no-campaign, needs-update, offline and
missing-content states; dev routes.

**Later:**

- Tide-of-the-week flourishes: a cosmetic variation of the map keyed by the ISO week (weather over one
  island, a visiting gull, the Weekly Sandbar marked on the chart).
- Richer ceremonies: a replay of the tie-up pull on the map, a keepsake card preview, the heroes' banter in
  the level-up card.
- A 10-second animated replay of the partner's highlights in the recap card, built from stored battle
  events.
- The partners' Cove otters reading the Yarn alongside (needs the avatar re-export in overview question 7).
- A one-tap "match our pace" suggestion when chapter 6 (The Becalm) sets its `going-in-circles` pace flag.
- A per-chapter page in the island sheet with re-readable scenes (with
  `rpg-chronicle`).
- Two-key craft halves, gifts with notes and an open festival (`rpg-story.festivals`: my toast or the star still open →
  `/f/rpg-story/r/{runId}/festival`) listed on the "For two" card.
- A "start over" and "export the Yarn" pair in settings, behind a two-signature confirmation.
- Per-device memory of the map's open or folded state.

---

## Changes

Items marked * touch something that may already be coded.

1. * 4.4, 6.2, 11.4: new rows `follow-up` and `tie-up`, `HubInput.followUp`, `HubInput.chapter.regionName` and
   `usePendingFollowUp()`. Before, the big button had no main path between a Snarl and its tie-up, and "Set out again" could
   jump over a chapter's Turn.
2. * 11.4 `useOpenRuns()`: an open follow-up run counts as the main run, so a Together tie-up follows the Together rules.
3. * 4.4 rule 5: the field is `prologueSceneId`, the scene `ch0-sworn-in`.
4. 11.4 `useWaitingOnMe()`: a Kettle question stays offered after its run is finished.
5. 4.7: `recap` gets `names` and `label`; the Yarn keys are now specified by `rpg-battle` and `rpg-story`; "Biggest tug" no
   longer names a hero (2.3 rule 3: no comparison).
