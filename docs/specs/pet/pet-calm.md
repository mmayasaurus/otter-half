# Still Water (`pet-calm`)

Feature · size L · priority 1 · domain: the Cove · route `/f/pet-calm`
Declared kits: `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit`. Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`,
`@/core/nav`, `@/core/prefs`, `@/core/registry`, `@/core/services` (`day`; stage 2 also `notify`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`, `docs/specs/pet/pet-calm-kit.md`.
Where a kit's own spec names a call differently from this file, the kit's spec wins; the rules here still hold.

Nothing in this module is medical, diagnostic or therapeutic. Every tool is a short, optional, cozy routine.
There is no screening, no scoring and no measurement anywhere in it.

---

## 1. Summary and fantasy

Still Water is the quiet pool at the back of the Cove: a small menu of short, single-purpose ways to settle.
Breathe with your otter on a slow swell, sweep the room with your senses and fill five little trays, let an
otter show you how to unknot your shoulders, or put rain on kelp in your ears. Every tool has a clear end, never
takes more than five minutes, works with no signal, and quietly warms your otter when you finish.

For two people it is deliberately light. What you do here is yours: your partner sees "in the Cove" and nothing
finer unless you choose to show more. The couple layer is made of offers, not reports: breathe this one together
live in Tandem, pin a tool as your own goal, or slip a favourite into your partner's pocket for them to try.
For rough moments there is **In the Lee**, the sheltered side of the rock: the three fastest tools and one plain
line about where real emergency help lives.

---

## 2. Modes and two-player model

**Model: private solo tools, fully offline, with opt-in hand-offs to the couple layer.** No turns, no realtime
session, no shared target and no channel traffic in this module.

| Situation | What happens |
|---|---|
| I use any tool | It runs on my phone only. On finishing, one `logCare` call (section 4.4) at my *calm* share level, which defaults to *Just me*: a private care entry my partner cannot read. |
| What my partner sees while I am here | Presence "in the Cove" (every screen calls `useCovePresence()`), never "breathing", "In the Lee" or a tool name. |
| My calm share level is *Sky* or *Full* | The care entry is logged at that level and the Cove kit decides what the partner sees (an icon, or a line such as "Even Tide, 3 min"). This module renders nothing about either partner's sessions. |
| Anything started from In the Lee, and the vent box always | Logged at *Just me* whatever my default is. Never labelled, never offered for pinning or sending. |
| Partner is offline, asleep or busy | Irrelevant. Nothing here waits for, needs or mentions the partner. |
| I am offline | Every tool runs. The care entry is logged when it can be (section 4.9); nothing done is lost. |
| Partner has not joined the Raft (`usePartner() === null`) | Everything works. Rows that involve the partner ("Breathe with …", "Send as a favourite", "Both of us, this phone") do not render. |
| "Breathe with {partner}" | A deep link into Tandem (`pet-rituals`) carrying the pattern and length. Tandem owns the ready check, the shared start time and the live duet. Hidden when `pet-rituals` is not registered. |
| "Pin as a goal" | Opens Forage's goal editor prefilled. Nothing is saved until I tap Save there. The goal is mine, private by Forage's own rules. |
| "Send as a favourite" (stage 2) | Opens Pockets with a prefilled invitation that carries a deep link back to the tool. Pockets owns delivery and notification. Hidden when `pet-pockets` is not registered. |
| "Both of us, this phone" (stage 2) | Two people in one room share one phone: both otters ride the swell, my entry is logged with `together: true`, and my partner gets one inbox item whose single tap logs *their own* entry on their phone (section 4.11). |

**Absence rules (hard requirements):**

- No screen in this module shows anything about the partner's use of calm tools: no counts, no "last used", no
  shared history, no "your partner tried this".
- The sender of a favourite or a "both of us" offer is never shown whether it was opened or counted.
- A gentle day (section 4.7) changes my own menu only. Nothing about it is written to any document the partner
  can read.

---

## 3. Screens and flows

Routes are inside the feature (`useNav()`); every screen is restorable from its URL. `App.tsx` calls
`useCovePresence()` once for all of them.

| Route | Screen | Stage |
|---|---|---|
| `/` | Menu (and the In the Lee shelf) | v1 |
| `/breath` | All five patterns | v1 |
| `/breath/go?pattern=&seconds=` | Breathing session | v1 |
| `/sweep` | Sense Sweep | v1 |
| `/unknot?stops=` | Unknot | v1 |
| `/lee/tide` | Let the tide take it (vent box) | v1 |
| `/done?tool=&ref=&e=` | Done | v1 |
| `/sound?scape=` | Listen (basic soundscapes) | v1, first to cut |
| `/pause/:id` | Small pauses: `kind-minute`, `paws-up`, `savour` | stage 2 |
| `/together/:id` | "Count me in" confirmation on the partner's phone | stage 2 |

### 3.0 Deep links

All entry links target `/` with query parameters; the menu redirects with `nav.go(target, { replace: true })`.

| Parameter | Values | Effect |
|---|---|---|
| `tool` | `breath` · `grounding` · `release` · `sound` · `tide` · `pause` | Redirect per the table below. Unknown value: stay on the menu, drop the parameter silently. |
| `pattern` | a `BreathPatternId` | With `tool=breath`. Invalid or absent → `/breath`. |
| `seconds` | integer | With `tool=breath`: snapped to the nearest entry of `lengthsFor(pattern, pace)` (ties go to the shorter). Absent → my last length for that pattern, else the first length. |
| `stops` | `4` · `7` | With `tool=release`. Absent → my last choice, else `4`. |
| `scape` | a `SoundscapeId` | With `tool=sound`: preselected, not auto-played (sound needs a tap). |
| `id` | `kind-minute` · `paws-up` · `savour` | With `tool=pause`. |
| `shelf` | `lee` | Menu opens with In the Lee pinned and expanded; tools started from it run in Lee mode (4.7). |
| `intent` | `settle` · `focus` · `sleep` · `lift` | Menu opens with that intent chip selected. |
| `from` | a module id, or an encoded in-app path beginning `/f/<module-id>` | Where "Done" returns (4.3). |
| `item` | a care item id | Passed to `logCare` as `refId` so a Forage launch goal counts as done. |

| `tool` | Redirect |
|---|---|
| `breath` with a valid `pattern` | `/breath/go?pattern=…&seconds=…` |
| `breath` otherwise | `/breath` |
| `grounding` | `/sweep` |
| `release` | `/unknot?stops=…` |
| `sound` | `/sound?scape=…` (if Listen was cut: stay on the menu) |
| `tide` | `/lee/tide` |
| `pause` with a valid `id` | `/pause/:id` (before stage 2: stay on the menu) |

`from`, `item` and Lee mode (`lee=1`, set when the tool was started from the shelf or by `tool=tide`) are
**carried** in the query string of every tool route and of `/done`, by one helper `carry(query)`.

### 3.1 Menu (`/`)

Purpose: find something that fits how long I have and what I want from it, in one or two taps.

Top to bottom:

1. `Screen` title "Still Water", subtitle "Small ways to settle". Header actions: `IconButton` "In the Lee"
   (a small rock-and-calm-water glyph drawn in SVG; scrolls to and expands the shelf) and `IconButton`
   "Settings" (opens 3.10).
2. **In the Lee shelf, pinned and expanded** when any of: `?shelf=lee`, `useWarmth().gentleDay` is true, or the
   device setting "Keep In the Lee at the top" is on. See 3.2.
3. **Hero**: `<Otter memberId={me.id} pose="float" face="calm" size={96} animate />` beside one line from the
   hero pool (6.7), picked with `rng(day.today() + me.id)`.
4. **Filters**: a wrapping row of intent `Chip`s, single select: "All" (default), "Settle", "Focus", "Sleep",
   "Lift". Under it a `SegmentedControl` for length: "Any" (default), "Up to a minute", "2 to 3 min", "5 min".
   Filters live in React state only and reset on each visit (an `intent` link parameter preselects).
5. **Tool list**: one `ListRow` per menu entry (4.1) that passes both filters, in the order of 4.1. Each row:
   icon, name, one-line blurb, and a trailing length label ("1, 3 or 5 min", "about 2 min", "30 sec", "as long
   as you like"). Up to three recently used entries are promoted to the top and carry a sub-line "Last time:
   3 min" (4.2). Tap opens the tool with my last variant.
6. **In the Lee, collapsed** (when not pinned): a single row at the end of the list, "In the Lee" · "For rough
   moments. Three quick things." Tap expands it in place.
7. Footer link row: "All breathing patterns" → `/breath`.

States:

- Empty filter result: `EmptyState` icon 🌊, title "Nothing that size here", body "Try any length, or another
  mood.", action "Show everything" (clears both filters).
- Loading: none; the menu is bundled content plus device prefs and renders on the first frame.
- Offline: no banner. A small line "Kept on this phone. It will count when you're back in signal." appears under
  the hero only while the outbox (4.9) is not empty.
- Leftover recovery: on mount the menu runs 4.12 once; a recovered session shows `CareToast` and the toast
  "Kept your earlier float."

### 3.2 In the Lee shelf

A `Card` with `tone` soft, heading "In the Lee", sub "The sheltered side of the rock. Three quick things for a
rough moment." Three large buttons (each at least 64 px tall, full width, icon left):

| Button | Sub-line | Opens |
|---|---|---|
| "One slow minute" | "Long Ebb, sixty seconds. Starts by itself." | `/breath/go?pattern=long-ebb&seconds=60&lee=1` |
| "Sense Sweep" | "Land back in the room. About two minutes." | `/sweep?lee=1` |
| "Let the tide take it" | "Write it, watch it go. Nothing is kept." | `/lee/tide?lee=1` |

Each link also carries `from` and `item` when the menu was opened with them.

Under the buttons, always visible, never collapsible, never animated, in `text-ink-2` at body size:

> "If you or someone else is in danger, or you can't keep yourself safe, contact your local emergency services
> or a crisis line right now. This shelf is a cozy tool, not emergency help."

No phone numbers, no links, no country detection, no questions about how bad things are. When pinned because of
`?shelf=lee` or a gentle day the shelf shows no explanation of why it is at the top.

### 3.3 All patterns (`/breath`)

Purpose: choose a pattern with honest information.

- `Screen` title "Breathing", back.
- The legend line from the calm kit (its 6.1): "Labels say how much research sits behind a pattern, not how nice
  it feels. Pick what suits you."
- Five `Card`s in `PATTERNS` order (Even Tide first, with a small "Start here" `Badge`): name in display type,
  blurb, phase summary built from `effectivePhases` ("in 5.5 · out 5.5"), `<BasisChip pattern expanded />`,
  length label from `lengthsFor`. Tap → `/breath/go?pattern=<id>&seconds=<last or first>` (carrying `from`,
  `item`).
- With `?intent=`, patterns from `patternsFor(intent)` are listed first under the heading "For {intent}", the
  rest under "Also here".

### 3.4 Breathing session (`/breath/go`)

- `Screen` title = pattern name, back, `scroll={false}`. Header action `IconButton` "More" → `Menu`: "Pin as a
  goal", "Breathe with {partner}" (4.10), [stage 2] "Send as a favourite" (4.10), "All patterns". The menu is absent in
  Lee mode.
- **Length strip** (only until breathing starts, and only when `lengthsFor` returns more than one entry): a
  `SegmentedControl` of the labels from `lengthsFor(pattern, { gentler, skipHolds })`. Changing it replaces the
  `seconds` query parameter (`nav.go(…, { replace: true })`) and re-keys the pacer. "Started" means the pacer's
  `onProgress` has fired at least once.
- **Favourite banner** (only when `from=pet-pockets`): one line above the strip, "A favourite of {partner}'s.
  Try it whenever you like."
- **Pacer**, filling the rest of the screen (minimum 320 px):

```tsx
<BreathPacer
  key={`${pattern.id}:${seconds}:${duo}`}
  pattern={pattern} seconds={seconds}
  gentler={prefs.gentler} skipHolds={prefs.skipHolds}
  otters={duo ? [me.id, partner.id] : [me.id]}       // duo is stage 2 (4.11)
  controls={lee ? 'none' : 'full'}                   // Lee: begins by itself, see below
  resumeKey="pet-calm.breath" countAfterSec={30}
  onPaceChange={(p) => setPrefs(p)}
  onProgress={() => setStarted(true)}
  onDone={(s) => finish({ tool: 'breath', ref: pattern.id, summary: s })}
/>
```

- Gentler pace, No holds and the three cue channels live in the pacer's own Cues sheet (kit-owned) and persist
  through `useBreathPrefs`. This screen adds no second set of switches.
- **Lee mode**: Long Ebb, 60 s, `controls="none"` so the swell begins on mount after the kit's 3 s lead-in with
  word and haptic cues; the kit's "tap for sound" line covers audio. This screen supplies its own sticky footer
  with one ghost `Button` "Finish here", which unmounts the pacer (the kit then calls `onDone` with what was
  breathed).
- `finish` (4.4) starts the care log call, leaves the pacer's end frame up for 1200 ms, then
  `nav.go('/done?…', { replace: true })`.
- Invalid `pattern`: redirect to `/breath`. Leaving by back mid-session is allowed with no confirmation; the
  kit reports what was breathed and it is logged if it counts.

### 3.5 Sense Sweep (`/sweep`)

Purpose: bring attention back to the room by noticing things, played as a tiny collection game. No typing.

Layout, top to bottom:

1. `Screen` title "Sense Sweep", back, `scroll={false}`.
2. **Tray row**: five small trays in a row (each a shallow shell, 48 px), numbered by what they need: 5, 4, 3,
   2, 1. A filled tray shows its lane glyph and a check; a skipped tray shows a dash; the active tray is
   outlined and labelled. `role="list"`, each tray `aria-label="Tray 2 of 5: touch, 1 of 4 found"`.
3. **Otter**: `<Otter pose="peek" face="curious" size={96} />` (pose `float`, face `content` on the last card).
4. **Prompt card**: the count and lane in display type ("Four things you can feel against you"), a hint line
   in `text-ink-2` (6.3), and the active tray drawn large: `need` hollows that fill with pebbles.
5. **Footer** (thumb zone): a large round primary button "Found one" (72 px), a ghost "Swap" (changes what this
   tray asks for) and a ghost "Skip" (leaves this tray). A text button "Back" appears from the second tray on.

Flow:

- **Intro card** (only when the device setting "Three slow breaths first" is on; default on in Lee mode, off
  otherwise): `StepCard` title "Three slow ones first", body "In and out at your own pace. Then we look
  around.", `seconds={15}`, `autoAdvance`, `onSkip`.
- **Five trays** in order. Each tap on "Found one" drops a pebble into the next hollow (`haptics.tap()`, a
  `calmCue('tick')` whose pitch steps up with each pebble). When the tray is full the prompt reads "Tray full."
  for 900 ms, then the next tray opens (immediately under reduced motion). Sequencing rules are in 4.5.
- **Outro card**: title "Five trays, one room", one closing line (6.3), primary "Done". "Done" calls `finish`.
- A header text button "Finish here" is available from the first tray on and calls `finish` with what was done.

States: none to load. Reload mid-sweep returns to the first tray; the earlier time is recovered by 4.12.

### 3.6 Unknot (`/unknot`)

Purpose: gentle muscle release, tense about five seconds at half effort, let go for fifteen, one area at a
time, with an otter showing the move.

**Setup** (first state of the route):

- `Screen` title "Unknot", back. `<Otter pose="paws-up" face="calm" size={120} />`.
- `SegmentedControl` "Four stops · about 2 min" / "Seven stops · about 3 min" (from `stops`, else last used).
- `SegmentedControl` "Squeeze and let go" / "No squeezing, just notice" (style; last used, default squeeze).
- `Switch` "Move on by itself" (default on; when off, each stop waits for Next).
- `<SafetyNote kind="stretch" />` in its full form, plus the line "Skip any stop. Your otter won't mind."
- Sticky footer: primary "Begin". "More" menu as in 3.4 without the Tandem row.

**Deck** (second state, same route, React state only):

```tsx
<StepDeck
  steps={buildUnknot(stops, style)}                 // 4.6
  safety="stretch" autoAdvance={auto} keepAwake
  resumeKey="pet-calm.unknot" countAfterSec={30}
  onDone={(d) => finish({ tool: 'unknot', ref: `unknot-${stops}`, summary: d })}
  onExit={() => {}}                                 // shows the kit's "Finish here"; navigation happens in finish
/>
```

Every stop has Skip. The haptic tick and soft chime come from the step timeline's cues (4.6), so the deck can be
followed with eyes closed.

### 3.7 Listen (`/sound`): v1, first to cut

- `Screen` title "Listen", back. `<Otter pose="float" face="sleepy" size={120} animate />`.
- One large `Card` per entry of the kit's `SOUNDSCAPES` (v1: Swell, Drizzle on Kelp): icon, name, blurb, a play
  or stop button. Under the cards the kit's `<SoundscapeBar only={…} defaultId={scape} />`, which owns volume,
  stop-after and the "plays while the app is open" hint.
- Counting: an open-ended session (`plannedSec: 0`, `countAfterSec: 60`, `whenHidden: 'pause'`,
  `resumeKey: 'pet-calm.sound'`) runs while `useSoundscape().status === 'playing'` and is paused otherwise. When
  playback stops (button, stop-after, leaving the screen) the session is stopped and `finish` is called with
  `ref` = the soundscape that was playing last. On this screen `finish` does not navigate: the `CareToast`
  appears in place and the otter rolls over. A minute of listening counts; less ends quietly.
- `status === 'muted'` or `'blocked'`: the kit's bar explains; the cards stay tappable.
- Later: per-layer mixer sliders under each card (`setLayer`), the other four soundscapes as the kit builds
  them.

### 3.8 Let the tide take it (`/lee/tide`)

Purpose: write the thing down and watch the water carry it off. **The text is never saved anywhere.**

- `Screen` title "Let the tide take it", back, quiet tone.
- One line under the title, always visible: "Nothing you write here is kept. Not on this phone, not anywhere."
- A `TextArea` (label "Write it here", 6 rows, grows to 12, max 2000 characters, placeholder from the prompt
  pool in 6.5 picked at random on mount). Below it a strip of water drawn in SVG.
- Sticky footer: primary "Let it go"; ghost "Back to the Lee".
- "Let it go": the text block lifts off the field, its lines drift down into the water strip and fade over
  1600 ms while a wave crosses the strip (reduced motion: a 300 ms fade). The field is then empty and a
  release line (6.5) shows for 2.5 s. The person can write again or leave. Rules are in 4.8.
- The same static safety line as the shelf (3.2) sits at the bottom of the screen.

### 3.9 Done (`/done`)

Purpose: one calm end state for every tool, the shared reward moment, and the couple hand-offs.

Query: `tool`, `ref`, optional `e` (care entry id), plus the carried `from`, `item`, `lee`.

Top to bottom:

1. `<Otter pose="float" face="content" size={132} animate />`.
2. Headline: one line from the tool's done pool (6.6). When the session did not count the headline comes from
   the kit's `early` closing lines; nothing on the screen mentions length or amount.
3. `<CareToast result />` when a `CareResult` for `e` is held in memory (it arrives up to a few seconds after
   the screen opens; the slot keeps its height so nothing jumps). After a reload there is no toast and
   nothing else changes.
4. **Rows** (a `Section` of `ListRow`s; only when the session counted and not in Lee mode):
   - "Pin as a goal" · "Make this one of your own" (4.10; hidden unless `pet-goals` is registered).
   - "Breathe this with {partner}" (breath only; 4.10).
   - [stage 2] "Send to {partner} as a favourite" (4.10).
   - "One more small thing?" · the suggested next entry from 6.8, opening it directly.
5. Who-sees line, `text-ink-3`: "Just you can see this." at *Just me*; "{partner} sees a small icon, nothing
   else." at *Sky*; "{partner} can see: {label}." at *Full*. Tapping it opens Settings (3.10). Not shown when
   unpaired.
6. Sticky footer: primary "Done" (returns per 4.3); secondary "Again" (same tool, same variant, replacing this
   route). For Lullaby Count the secondary reads "Once more" the first time in a visit and, after that, "Try
   Even Tide instead" (opens Even Tide at 1 min), following the kit's cap.
7. Header "More" → `Menu`: "Take it back" while `now() < result.undoUntil` (calls `undoCare(e)`, hides the
   toast, shows the toast "Taken back.").

In Lee mode the footer primary reads "Back to the Lee" and the only other control is "Again".

### 3.10 Settings (a `Sheet` from the menu)

- **Who sees my calm time**: `<ShareDial category="calm" />` bound to `useShareDefault('calm')`, with the line
  "In the Lee is always just you." Hidden when unpaired.
- `Switch` "Keep In the Lee at the top" (default off).
- `Switch` "Sense Sweep: three slow breaths first" (default off).
- Button "Reset my Sense Sweep swaps".
- Button "Clear recently used" (empties the recents pref).
- A line pointing to the pacer's Cues sheet: "Sound, vibration, words and pace are in Cues, on any breathing
  screen."
- `<SafetyNote kind="general" />`.

### 3.11 Stage 2 screens

- **Small pauses** (`/pause/:id`): a `StepDeck` of the scripts in 6.4 with `safety="general"`, `autoAdvance`
  off, `resumeKey="pet-calm.pause"`; `onDone` calls `finish`. Unknown id → menu.
- **Count me in** (`/together/:id`), on the partner's phone: both otters side by side
  (`<OtterPair scene="side-by-side" />`), the line "{name} counted you in: {label}.", primary "Count it for me
  too", ghost "Not this time". Rules in 4.11. If the offer is gone or already used: "That one has floated on."
  and a button "Open Still Water".

---

## 4. Rules and mechanics

### 4.1 Menu entries, filters and order

```ts
type ToolId = 'breath' | 'sweep' | 'unknot' | 'listen' | 'pause' | 'tide';
type Intent = 'settle' | 'focus' | 'sleep' | 'lift';                 // = the calm kit's BreathIntent
type EntryId = BreathPatternId | 'sense-sweep' | 'unknot' | 'listen' | 'kind-minute' | 'paws-up' | 'savour';
type LengthBucket = 'quick' | 'mid' | 'long';                        // <= 60 s · 61..180 s · 181..300 s

interface MenuEntry {
  id: EntryId; tool: ToolId; name: string; blurb: string; icon: string;
  intents: Intent[];
  lengthsSec: number[];            // every length this entry can run at
  open?: boolean;                  // open-ended: passes every length filter
  lengthLabel: string;
  kind: CareKind;
  stage: 1 | 2;                    // stage 2 entries are left out of the list until built
  pin: { title: string; icon: string; tiny: string; launch?: string };   // 4.10
}
```

| id | tool | intents | lengthsSec | kind | stage |
|---|---|---|---|---|---|
| `even-tide` | breath | settle, focus | 60, 180, 300 | `breath` | 1 |
| `long-ebb` | breath | settle, sleep | 60, 180, 300 | `breath` | 1 |
| `four-corners` | breath | focus | 60, 180, 300 | `breath` | 1 |
| `lullaby-count` | breath | sleep | 76 | `breath` | 1 |
| `double-sip` | breath | settle, lift | 60, 180, 300 | `breath` | 1 |
| `sense-sweep` | sweep | settle, focus | 120 | `grounding` | 1 |
| `unknot` | unknot | settle, sleep | 100, 160 | `release` | 1 |
| `listen` | listen | focus, sleep | open | `sound` | 1 |
| `kind-minute` | pause | settle, lift | 60 | `kindness` | 2 |
| `paws-up` | pause | focus, settle | 60 | `rest` | 2 |
| `savour` | pause | lift | 30 | `gratitude` | 2 |

Breath rows take `intents` and lengths from the kit (`PATTERNS`, `lengthsFor`) at build time of the list, so
the table above is a check, not a second source. "Let the tide take it" is not a menu entry; it lives only on
the shelf.

Order (`orderFor(intent)`), first to last:

- All: even-tide, sense-sweep, unknot, long-ebb, double-sip, four-corners, lullaby-count, listen, kind-minute,
  paws-up, savour.
- Settle: even-tide, sense-sweep, long-ebb, unknot, double-sip, kind-minute, paws-up.
- Focus: even-tide, four-corners, sense-sweep, paws-up, listen.
- Sleep: long-ebb, unknot, lullaby-count, listen.
- Lift: double-sip, savour, kind-minute.

`visibleEntries(entries, { intent, bucket, recents, nowMs })`, pure:

1. Drop entries whose `stage` is not built.
2. Intent filter: keep entries whose `intents` include it ("All" keeps everything).
3. Length filter: keep entries that are `open` or have at least one `lengthsSec` value in the bucket ("Any"
   keeps everything).
4. Sort by `orderFor(intent)`.
5. Promote recents: take recents (4.2) used within the last 14 days, newest first, at most 3, that survived
   steps 1 to 3, and move them to the front in that order.

### 4.2 Recently used

Device pref `pet-calm.recents`: at most 6 records `{ entry: EntryId; variant: { seconds?: number; stops?: 4 | 7;
style?: 'squeeze' | 'notice'; scape?: string }; at: number }`, unique by `entry`, newest first.

- Written by `finish` only when the session **counted** (4.4). The vent box never writes one.
- Opening a row from the menu uses the stored variant (for example Even Tide at 3 min).
- "Last time" sub-line: breath "Last time: 3 min" (from `lengthsFor` labels); unknot "Last time: seven stops";
  listen "Last time: Drizzle on Kelp"; others none.
- Recents are device-local on purpose: they are never synced and never visible to the partner.

### 4.3 `from` and returning

`parseFrom(raw: string | undefined): { module: string; path: string } | null`, pure:

- A value matching `^[a-z]+(-[a-z0-9]+)+$` is a module id → `{ module: raw, path: '/' }`.
- A value that, after one `decodeURIComponent`, matches `^/f/([a-z]+(?:-[a-z0-9]+)+)(/.*|\?.*)?$` →
  `{ module: $1, path: $2 or '/' }` (a path starting with `?` is prefixed with `/`).
- Anything else (absolute URLs, other paths, empty) → `null`. This module never navigates outside the app.

"Done" on `/done`, in priority order: Lee mode → `nav.go('/?shelf=lee' + carried, { replace: true })` where
`carried` keeps `from` and `item`; a parsed `from` whose module is registered → `nav.open(module, path)`;
otherwise `nav.go('/', { replace: true })`. So a session started from the shelf returns to the shelf first.
The menu's own back button follows a parsed `from` when one is present (`nav.open(module, path)`) and is
`nav.back()` otherwise.

### 4.4 Counting and the care log

One function finishes every tool:

```ts
interface RunEnd {
  tool: ToolId; ref: string;
  summary: { counted: boolean; minutes: number; completed: boolean };   // BreathSummary | DeckSummary | SessionSummary | local
  extra?: { traysFilled?: number; stopsDone?: number; hadText?: boolean; scapeName?: string; patternName?: string; lengthLabel?: string };
}
interface RunCtx { item?: string; lee: boolean; shareDefault: ShareLevel; duo: boolean; paired: boolean }

// pure; returns null when the session does not count
function careFor(end: RunEnd, ctx: RunCtx): {
  kind: CareKind; source: 'pet-calm'; refId: string; minutes: number;
  share: ShareLevel; label?: string; together?: boolean;
} | null;
```

| Tool | Counts when | `kind` | `refId` (unless `item`) | `minutes` | `label` (only at *Full*) |
|---|---|---|---|---|---|
| Breathing | `summary.counted` (the kit: at least 30 s actually breathed) | `breath` | pattern id | `summary.minutes` | "{Pattern name}, {length label}" |
| Sense Sweep | at least 30 s of active time **and** at least one tray filled | `grounding` | `sense-sweep` | `summary.minutes` | "Sense Sweep" |
| Unknot | `summary.counted` (30 s) **and** at least one stop in `stepsDone` (intro and outro excluded) | `release` | `unknot-4` or `unknot-7` | `summary.minutes` | "Unknot" |
| Listen | at least 60 s of playback | `sound` | soundscape id | `summary.minutes` | "Listening: {soundscape name}" |
| Let the tide take it | text was let go at least once, **or** 30 s on the screen | `reflection` | `tide` | 1 | never |
| Kind Minute | 30 s and at least two steps done | `kindness` | `kind-minute` | 1 | "Kind Minute" |
| Paws Up | 30 s | `rest` | `paws-up` | 1 | "Paws Up" |
| Savour | 20 s (`countAfterSec: 20`) | `gratitude` | `savour` | 1 | "Savour" |

- `minutes` follows the kit: `max(1, Math.round(elapsedSec / 60))` for a counted session.
- `refId` is `ctx.item` when present (Forage's launch contract), otherwise the table value.
- `share`: `'me'` when `ctx.lee` or the tool is `tide` or `!ctx.paired`; otherwise `ctx.shareDefault`.
- `label` is set only when `share === 'full'`. `together` is set only when `ctx.duo`.
- A session that does not count logs nothing, writes no recent, and is never commented on.

`finish(end)`:

1. `input = careFor(end, ctx)`. If `null` → go to `/done?tool=&ref=` with no `e` (Listen: do nothing).
2. Write the recent (4.2), delete the checkpoint side note (4.12).
3. `p = logCare(input)`. Navigate (after the 1200 ms end frame for breath, at once otherwise) to
   `/done?tool=&ref=`. When `p` resolves, store the `CareResult` in a module-level `Map` keyed by entry id, add
   `e=<entry id>` with `nav.go(…, { replace: true })`, and the Done screen shows `CareToast`.
4. If `p` rejects:
   - `CoveError('done-for-today')` (the goal in `item` is already at its target) → call `logCare` once more with the
     table's plain `refId` instead of `item`: the session still counts. This never goes to the outbox, where it
     would be refused again and block everything behind it.
   - anything else → push `input` and the plain `refId` to the outbox (4.9).
5. `finish` is idempotent per run: a `ran` ref guards against the kit's unmount path calling it twice.

This module never calls `rewards.grant`, `rewards.spend`, `stats.record` or `activity.post`.

### 4.5 Sense Sweep sequencing (`logic/sweep.ts`, pure)

```ts
type LaneId = 'see' | 'touch' | 'hear' | 'smell' | 'taste' | 'inside' | 'move' | 'still' | 'near' | 'kind';
interface Tray { need: number; got: number; lane: LaneId; status: 'waiting' | 'open' | 'filled' | 'skipped' }
interface SweepState { trays: Tray[]; active: number; phase: 'intro' | 'trays' | 'outro' }
type SweepAction = { type: 'begin' } | { type: 'found' } | { type: 'advance' } | { type: 'swap' }
                 | { type: 'skip' } | { type: 'back' };
function initSweep(opts: { intro: boolean; lanes?: (LaneId | null)[] }): SweepState;
function sweepReduce(s: SweepState, a: SweepAction): SweepState;
function sweepSummary(s: SweepState): { traysFilled: number; traysSkipped: number; found: number; completed: boolean };
```

- Trays need 5, 4, 3, 2, 1 in that order. Default lanes: `see`, `touch`, `hear`, `smell`, `taste`.
- Swap cycles per tray (first is the default):

| Tray | Cycle |
|---|---|
| 1 (five) | see → near → still → move |
| 2 (four) | touch → inside → move → near |
| 3 (three) | hear → inside → still → touch |
| 4 (two) | smell → inside → kind → move |
| 5 (one) | taste → kind → inside → smell |

- `swap` moves the active tray to the next lane in its cycle that no other tray currently uses (wrapping; if
  every other lane is taken it is a no-op). `got` is kept. The chosen lane per tray is remembered on the device
  (`pet-calm.sweep.lanes`) and used as the starting lane next time, subject to the same uniqueness rule,
  resolved from tray 1 to tray 5.
- `found`: only in phase `trays` on an `open` tray with `got < need`; `got += 1`; when `got === need` the
  status becomes `filled`. The UI dispatches `advance` 900 ms later.
- `advance`: only when the active tray is `filled` or `skipped`. Next tray becomes `open`; after tray 5 the
  phase becomes `outro`.
- `skip`: the active tray becomes `skipped` (its `got` is kept for the count of things found), then behaves as
  `advance`.
- `back`: from `outro` to tray 5, or from tray n to tray n − 1. A `skipped` tray reopens as `open`; a `filled`
  tray stays `filled` and the UI shows "Next" in place of "Found one".
- `begin`: `intro` → `trays`, tray 1 `open`. With `intro: false` the initial phase is already `trays`.
- `completed` = phase is `outro` and at least 3 trays are `filled`. Skipping everything is allowed and simply
  does not count.
- Hint choice: `hintIndex = rng(day.today() + ':' + lane).int(0, hints.length - 1)`, so a lane's hint changes
  by day and not within a sweep.

Timing: one open-ended kit session (`plannedSec: 0`, `countAfterSec: 30`, `whenHidden: 'pause'`,
`resumeKey: 'pet-calm.sweep'`) starts on `begin` (or on mount without an intro) and stops on Done or "Finish
here"; its `SessionSummary` plus `sweepSummary` form the `RunEnd`.

### 4.6 Unknot sequencing (`logic/unknot.ts`, pure)

`buildUnknot(stops: 4 | 7, style: 'squeeze' | 'notice'): StepDef[]` returns intro + stops + outro from the
scripts in 6.2:

- Intro: `seconds: 10`, not counted as a stop. Outro: `seconds: 10`, not counted as a stop.
- Each stop in `squeeze` style: `timeline: [{ label: 'Squeeze gently', seconds: 5, cue: 'in' }, { label:
  'Let go', seconds: 15, cue: 'out' }]`. The kit fires `calmCue('tick')` when the release ends.
- Each stop in `notice` style: `timeline: [{ label: 'Rest here', seconds: 20, cue: 'out' }]` and the `notice`
  body text.
- Planned length: four stops 10 + 4 × 20 + 10 = 100 s; seven stops 10 + 7 × 20 + 10 = 160 s.
- Step ids are stable (`intro`, `feet`, `legs`, `belly`, `shoulders`, `arms`, `neck`, `face`, `lower`,
  `middle`, `arms4`, `face-neck`, `outro`) so `stopsDone = stepsDone.filter(id => id !== 'intro' && id !==
  'outro').length`.
- Order, seven: feet, legs, belly, shoulders, arms, neck, face. Order, four: lower, middle, arms4, face-neck.
  Both run from the feet upward.
- Otter poses: intro `sit`, feet and legs and lower `float`, belly and middle `breathe`, shoulders `hug`, arms
  and arms4 `paws-up`, neck `sit`, face and face-neck `groom`, outro `sleep-kelp`.

### 4.7 In the Lee rules

- **Pinned** when `shelf=lee` is present, or `useWarmth().gentleDay` is true, or the device setting is on.
  Otherwise it is the last row of the menu and one header tap away. It is never hidden and never gated.
- **Lee mode** (`lee=1` carried in the route) applies to a session started from the shelf:
  - logged at share `'me'`, no label;
  - breath is Long Ebb, 60 s, self-starting, no length strip, no More menu;
  - Sense Sweep starts with the three-breaths intro;
  - Done shows the headline, `CareToast`, "Again" and "Back to the Lee"; no pinning, sending, suggestions or
    who-sees line.
- The shelf holds exactly three tools and the static line. No tool is added to it without a spec change.
- No screening: nothing asks how bad things are, nothing branches on a mood value, nothing is scored, nothing
  is recorded about having opened the shelf (not even a device pref).
- The gentle-day flag is read, never written, by this module.

### 4.8 The vent box

- The text exists only in the component's React state. It is never written to a synced document, a private
  document, device prefs, `idb-keyval`, the URL, history state, a draft store, a log or an error report. There
  is no draft restore: a reload gives an empty field.
- The `TextArea` is rendered with `autoComplete="off"`, `spellCheck={false}` and no `name`.
- "Let it go" with a non-empty (after trim) field: sets `hadText = true` (a boolean; no length, no content),
  plays the release, clears the state. With an empty field it plays the wave only.
- Leaving the route clears the state. If the page has been hidden for more than 120 s, the state is cleared on
  return and the line "The tide took it while you were away." shows for 2.5 s.
- On leaving, `finish({ tool: 'tide', ref: 'tide', summary })` runs once with `counted = hadText ||
  elapsedSec >= 30`, `minutes: 1`. It does not navigate to `/done`; leaving goes to `/?shelf=lee`, where the
  `CareToast` appears.
- No character count is shown until 1900 characters, then "Nearly full. Let this lot go and keep writing."

### 4.9 Offline and the outbox

- Device pref `pet-calm.outbox`: at most 10 records `{ tryId: string (newId()); input: <careFor result>; at:
  number; day: LocalDay }`. Oldest dropped beyond 10; records older than 7 days are dropped.
- Filled only when `logCare` **rejects**. A slow call is simply awaited in the background.
- Drained, oldest first, one at a time, when the menu mounts and when `useConnection().online` turns true: each
  record is removed from the pref **before** its `logCare` call and re-added (same `tryId`) if that call
  rejects. A resolved call shows its `CareToast` on the menu. Draining stops at the first rejection, except
  `done-for-today`, which retries at once with the plain `refId` as in 4.4.
- The line under the hero ("Kept on this phone…") is the only offline message in the module.
- The kit's `logCare` is optimistic and resolves offline, so the outbox normally stays empty; keep it as a net.

### 4.10 Hand-offs

All three are plain deep links built in `logic/links.ts` (pure). None of them writes anything in this module,
grants anything or notifies anyone.

**Pin as a goal** → `nav.open('pet-goals', '/new?' + query)` with Forage's documented prefill parameters:
`title`, `icon`, `tiny`, `kind`, and `launch` when Forage's launch catalog has a matching row.

| Entry | `title` | `icon` | `tiny` | `kind` | `launch` |
|---|---|---|---|---|---|
| even-tide | "Even Tide, {length label}" | 🌊 | "Three slow breaths" | `breath` | `breath-even` |
| long-ebb | "Long Ebb, {length label}" | 🌊 | "Three slow breaths" | `breath` | `breath-ebb` |
| four-corners · lullaby-count · double-sip | "{Pattern name}" | 🌊 | "Three slow breaths" | `breath` | none |
| sense-sweep | "Sense Sweep" | 🐚 | "Name three things I can see" | `grounding` | `grounding` |
| unknot | "Unknot" | 🪢 | "Drop my shoulders once" | `release` | `release` |
| listen | "A few minutes of {soundscape name}" | 🎧 | "One minute of sound" | `sound` | `sound` |
| kind-minute · paws-up · savour | the entry name | 🫶 · 🐾 · ✨ | "One kind sentence" · "Hands open, one breath" · "One good moment" | per 4.1 | none |

An entry with no `launch` row becomes a plain tick goal with the title prefilled. The row is hidden when
`getFeature('pet-goals')` is undefined.

**Breathe with {partner}** → `nav.open('pet-rituals', '/?tool=duet&pattern=<id>&seconds=<n>&from=pet-calm')`.
Shown only for breath, only when paired and `getFeature('pet-rituals')` is defined. Lullaby Count sends
`seconds=76`. Tandem's spec (section 3) accepts exactly this: v1 lands on its breath menu, where an echo can be
left; its stage 2 opens the live duet with the plan preselected.

**Send as a favourite** (stage 2; do not render the row in v1). Pockets lists "An exercise you liked" as later and
documents no prefill, so today the link would open a blank composer. When its spec names the parameters, use them
in `favouriteLink`; proposed: `/slip?kind=note&text=<encoded>&link=<encoded>&from=pet-calm`, where `link` is
`/f/pet-calm` plus this tool's entry link with `from=pet-pockets` appended (for example
`/?tool=breath&pattern=double-sip&seconds=180&from=pet-pockets`) and `text` is "Try my favourite: {entry
name}". Then show it only when paired and `getFeature('pet-pockets')` is defined. A tool opened with
`from=pet-pockets` shows the favourite banner (3.4; the same line sits on the Sweep, Unknot setup and Listen
screens) and is otherwise an ordinary private session for the receiver. The sender learns nothing.

### 4.11 Both of us, this phone (stage 2)

- A `Switch` "Both of us, this phone" on the breath length strip, the Unknot setup and the Sweep intro; shown
  only when paired and not in Lee mode; off at the start of every visit.
- While on: breath draws both otters (`otters=[me.id, partner.id]`); Unknot and Sweep cards use
  `<OtterPair scene="side-by-side" />`. Nothing else about the tool changes.
- On a counted finish: my entry is logged with `together: true`, then one offer document is created (5.2) and
  `notify.partner({ feature: 'pet-calm', kind: 'info', title: '{me} counted you in', body: 'One tap adds it to
  your day.', link: link('pet-calm', '/together/<id>'), key: 'pet-calm:together:<id>' })`. At most 2 such
  notifications per sender per local day; further offers that day are created silently.
- On the partner's phone, "Count it for me too":
  1. `db.update('pet-calm.together', id, cur => { if (cur?.state !== 'offered') throw new Skip(); return { ...cur,
     state: 'counted', countedAt: now() }; })` (compare-and-set; needs the server; catch `Skip` outside). Never
     return `undefined` from an update: that deletes the document.
  2. If the update applied (no `Skip`): `logCare({ kind, source: 'pet-calm', refId, minutes, together: true, share: 'me' })`
     on their phone, `notify.clear(key)`, `CareToast`. If it did not apply: "That one has floated on."
  3. Offline: the button shows "Needs a little signal. Try again in a bit." and stays.
- "Not this time" deletes the offer and clears the notification. Nothing tells the sender.
- An offer is usable for 36 hours from `at`. Either phone deletes offers older than 7 days when Still Water
  opens.
- The sender's phone never renders offer state. Any Pearl for doing something together is the Cove kit's
  decision from `together: true`.

### 4.12 Leftover recovery

- Each resumable session writes a side note in device prefs when it starts,
  `pet-calm.cpmeta.<resumeKey>` = `{ tool, ref, lee, item?, duo }`, and deletes it in `finish`.
- On menu mount, for each of `pet-calm.breath`, `pet-calm.sweep`, `pet-calm.unknot`, `pet-calm.sound`,
  `pet-calm.pause`: `const s = takeLeftover(key)`; if `s` and a side note exist → build a `RunEnd` from them
  (for the sweep `traysFilled` is taken as 1 and for Unknot `stopsDone` as 1, since at least 30 s of active
  time is the real proof) and run the logging half of `finish` without navigating. Then delete the side note.
- A leftover with no side note is discarded. The vent box has no leftover.

---

## 5. Data model

### 5.1 v1

**Synced collections owned by this module: none. Private documents: none. Compare-and-set writes: none.
Channel traffic: none.** The only shared effect is the kit's care log, written through `logCare` (a private
care entry at *Just me*, the default), and presence through `useCovePresence()`.

Device-local preferences (`@/core/prefs`; never synced, never visible to the partner):

```ts
// 'pet-calm.recents'
type Recents = { entry: EntryId; variant: { seconds?: number; stops?: 4 | 7; style?: 'squeeze' | 'notice'; scape?: string }; at: number }[];  // max 6
// 'pet-calm.sweep'
interface SweepPrefs { lanes: (LaneId | null)[]; intro: boolean }        // 5 entries; default [null × 5], false
// 'pet-calm.unknot'
interface UnknotPrefs { stops: 4 | 7; style: 'squeeze' | 'notice'; auto: boolean }   // default 4, 'squeeze', true
// 'pet-calm.ui'
interface UiPrefs { leePinned: boolean }                                 // default false
// 'pet-calm.outbox'
type Outbox = { tryId: string; input: CareInput; at: number; day: string }[];          // max 10
// 'pet-calm.cpmeta.<resumeKey>'
interface CpMeta { tool: ToolId; ref: string; lee: boolean; item?: string; duo: boolean }
```

Breath pattern, length, pace and cue preferences belong to the calm kit (`useBreathPrefs`); the calm share
default belongs to the Cove kit (`useShareDefault('calm')`). In memory only: the `CareResult` map for
`CareToast`, the Lullaby "once more" flag, menu filters, and the vent text.

### 5.2 Stage 2

```ts
// collection 'pet-calm.together', one small shared document per offer, id = newId()
interface TogetherOffer {
  from: MemberId; to: MemberId;
  kind: CareKind; refId: string; minutes: number;
  label: string;                  // "Even Tide, 3 min": the sender chose to share this by switching the mode on
  at: ServerTime; day: LocalDay;
  state: 'offered' | 'counted'; countedAt?: ServerTime;
}
```

- Created with a plain `db.add` (optimistic, offline-safe) by the sender.
- `offered → counted` is the module's only compare-and-set write (`db.update`), made by the receiver.
- Deleted by the receiver on "Not this time", or by either phone after 7 days.
- Not private: both partners can read it, and it exists only because the sender switched "Both of us" on.

---

## 6. Content needed

All text is freshly written for Otter Half. Voice: warm, short, lightly witty, second person, gender-neutral,
body-neutral. The overview's banned words apply to every string. No line promises an effect on health.
About 40 step scripts in total: Unknot 13, Sense Sweep 12, small pauses 8, vent prompts 6, plus short line
pools. Text marked **final** ships as written; elsewhere the examples set the voice and the builder writes the
rest.

### 6.1 Menu entries (11, final)

| id | name | icon | blurb | lengthLabel |
|---|---|---|---|---|
| even-tide · long-ebb · four-corners · lullaby-count · double-sip | from the kit | 🌊 | the kit's blurb | from `lengthsFor` ("1, 3 or 5 min"; Lullaby "4 rounds") |
| sense-sweep | Sense Sweep | 🐚 | "Fill five little trays with things you notice." | "about 2 min" |
| unknot | Unknot | 🪢 | "Squeeze, let go, feel the difference. Your otter shows you how." | "2 or 3 min" |
| listen | Listen | 🎧 | "Rain on kelp, slow surf. A minute counts." | "as long as you like" |
| kind-minute | Kind Minute | 🫶 | "Three small steps toward going easier on yourself." | "1 min" |
| paws-up | Paws Up | 🐾 | "Put it all down for sixty seconds." | "1 min" |
| savour | Savour | ✨ | "Half a minute with one good moment." | "30 sec" |

### 6.2 Unknot scripts (13, final)

Each stop has a `squeeze` body and a `notice` body.

| id | Title | Squeeze body | Notice body |
|---|---|---|---|
| `intro` | Before the knots | "Get comfy, sitting or lying down. Each stop is a gentle squeeze at about half effort, then a long let-go. Skip any stop you like." | "Get comfy, sitting or lying down. At each stop, rest your attention there and let it soften. No squeezing needed." |
| `feet` | Feet | "Curl your toes as if gripping a smooth pebble. Then let them go slack." | "Find your feet. Notice what they're touching. Let them get heavy." |
| `legs` | Legs | "Press your heels down and tighten your thighs a little. Then let your legs flop." | "Notice the weight of your legs. Let whatever is under them do the holding." |
| `belly` | Belly | "Draw your belly in toward your back, softly. Then let it round out like a floating otter." | "Rest a hand, or just your attention, on your belly. Let it rise and fall by itself." |
| `shoulders` | Chest and shoulders | "Lift your shoulders toward your ears. Then let them drop like wet kelp." | "Notice your shoulders. See whether they'd like to sit a little lower." |
| `arms` | Hands and arms | "Make two soft fists and hug your elbows in. Then open your hands, paws up." | "Let your hands lie open, or picture it. Feel your fingers uncurl." |
| `neck` | Neck | "Tuck your chin a little and press your head gently back into the pillow, the chair or your own hand. Then rest." | "Let your head be heavy. Something else is holding it now." |
| `face` | Face | "Scrunch everything toward your nose: eyes, cheeks, lips. Then let your whole face go smooth." | "Let your jaw hang loose and your tongue drop. Soften the space around your eyes." |
| `lower` | Feet and legs | "Curl your toes and tighten your legs, gently. Then let everything below the waist go heavy." | "Notice your feet and legs. Let them sink into whatever holds them." |
| `middle` | Belly and shoulders | "Draw your belly in and lift your shoulders a little. Then let both go at once." | "Notice your belly and your shoulders. Let one rise and fall, and the other settle." |
| `arms4` | Hands and arms | "Soft fists, elbows hugged in. Then open your hands, paws up." | "Let your hands lie open, or picture it. Feel your fingers uncurl." |
| `face-neck` | Face and neck | "Scrunch your face toward your nose and tuck your chin. Then let it all go smooth." | "Loosen your jaw and let your head be heavy." |
| `outro` | All unknotted | "One slow breath. Notice anything that feels different, even a little. Float here as long as you like." | same |

### 6.3 Sense Sweep content (12 scripts)

Prompt = count word + lane phrase, for example "Four things you can feel against you." Count words: "Five",
"Four", "Three", "Two", "One" (singular phrases for one).

| Lane | Glyph | Phrase (plural / singular) | Hints (3 each; first is final, builder writes two more) |
|---|---|---|---|
| `see` | 👁️ | things you can see / thing you can see | "Anything with a corner counts." |
| `touch` | ✋ | things you can feel against you / thing you can feel against you | "Fabric, floor, the phone in your hand." |
| `hear` | 👂 | sounds you can hear / sound you can hear | "Far ones count. So does a hum." |
| `smell` | 👃 | things you can smell / thing you can smell | "Faint is fine. Your sleeve will do." |
| `taste` | 👅 | things you can taste / thing you can taste | "Even just 'mouth'. That counts." |
| `inside` | 🫀 | things you can feel inside your body / thing you can feel inside your body | "A heartbeat, a full belly, warm hands." |
| `move` | 🤸 | small movements you can make / small movement you can make | "A toe, an eyebrow, one finger." |
| `still` | 🪨 | things that are holding still / thing that is holding still | "Walls are very good at this." |
| `near` | 🫳 | things within reach / thing within reach | "No need to pick them up." |
| `kind` | 🌱 | true, kind things about you / true, kind thing about you | "'I got through this morning' counts." |

Intro (**final**): "Three slow ones first" · "In and out at your own pace. Then we look around."
Outro title (**final**): "Five trays, one room". Outro lines (4; examples): "You're here. So is everything you
just counted." · "That's the room, noticed." · "Feet, floor, here." · "Good sweeping. The room held still for
you."

Microcopy (**final**): "Found one" · "Swap" · "Skip" · "Back" · "Next" · "Tray full." · "Finish here" ·
swap announcement "Now: {phrase}".

### 6.4 Small pauses (8 scripts, stage 2, final)

| Pause | Step | Title | Body | Timer | Alt |
|---|---|---|---|---|---|
| Kind Minute | 1 | Name it | "Say it plainly, out loud or in your head: this is a hard bit." | 20 s | none |
| | 2 | Plenty of company | "Right now, other people are having a hard bit too. It comes with being a person." | 20 s | none |
| | 3 | One kind sentence | "Tell yourself what you'd tell someone you love who felt like this. One sentence is the whole job." | 20 s | "Borrow one" · "Try: 'I'm doing what I can with what I've got today.'" |
| Paws Up | 1 | Paws up | "Put down whatever you're holding. Hands open, resting anywhere." | 10 s | "Hands-free" · "Wherever your hands are, let them stop." |
| | 2 | Three slow ones | "Three slow breaths at your own pace. Nothing to count but those." | 30 s | none |
| | 3 | Next small thing | "Pick the very next small thing you'll do. Just that one." | 20 s | none |
| Savour | 1 | Pick one | "One good moment from today or lately. Small is fine: a warm mug, a joke, a patch of sun." | none | none |
| | 2 | Stay with it | "Play it again, slowly. What could you see? What could you hear? What made it good?" | 30 s | none |

### 6.5 Vent box lines

Placeholder prompts (6; examples, builder completes): "What's sitting heavy?" · "Start anywhere. Spelling is
optional." · "The crabs can't read. Go on." · "One word is enough." · "Say the thing you've been carrying."
Release lines (4; examples): "Gone out with the tide." · "The sea has it now." · "Carried off. Nothing kept."

Fixed lines (**final**): "Nothing you write here is kept. Not on this phone, not anywhere." · "The tide took it
while you were away." · "Nearly full. Let this lot go and keep writing." · buttons "Let it go", "Back to the
Lee".

### 6.6 Shelf and Done lines

Shelf copy and the emergency line are **final** as written in 3.2.

Done headlines: 3 per tool (24 with the pauses; examples below, builder completes). Rules: at most 60
characters, no time or amounts, no comparison, no promised effect.

- breath: "Nicely floated." · "A few slow ones in the bank."
- sweep: "Room, noticed."
- unknot: "Looser than you arrived."
- listen: "Ears rinsed."
- tide (shown as a toast on the shelf): "Lighter pockets."
- kind-minute: "That was a kind thing to do."
- savour: "Kept one good thing a little longer."

Who-sees lines, banner line and settings lines are **final** as written in section 3.

### 6.7 Hero lines (8; examples)

"The water's flat today. Take your time." · "Nothing here takes longer than a cup of tea." · "Pick the smallest
one. That's allowed." · "Your otter saved you a spot on the swell." · "A minute is a real amount of time."

### 6.8 Next suggestions (final)

| After | Suggest |
|---|---|
| any breath | sense-sweep |
| sense-sweep | even-tide (1 min) |
| unknot | long-ebb (1 min) |
| kind-minute · paws-up | even-tide (1 min) |
| savour | none |

A suggestion that is not built, or that is the entry just finished, is left out (the row then does not render).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** Only through `logCare`, with kit-owned numbers: 5 Warmth per counted session (7 on a gentle day),
plus 1 per full minute after the first up to 10, full value for the first three entries of a kind in a day and 1
each after; Shells, the Pearl half, Tide Pool drops, ripples and tide days as for any care. This module grants
and spends nothing itself. Pinning, sending, swapping, skipping and opening the shelf earn nothing.

**Notifications.** v1: none, in either direction. Stage 2: the "counted you in" notification of 4.11 (kind
`info`, keyed, at most 2 per sender per local day, cleared on use or decline). This module never schedules a
reminder and never notifies anyone about the absence of a session. An invitation to try a favourite is sent by
Pockets under its own budget.

**Activity feed.** This module posts nothing. The Cove kit may post a completion only when its share level is
*Full* and the couple has opted the *calm* category in. Lee sessions and the vent box are always *Just me* and
therefore never reach the feed.

**Stats.** No `stats.record` calls (the platform's per-member and head-to-head shape does not fit private
self-care). `minutes` on the care entries is all this module contributes to any couple total.

---

## 8. Juice and delight

- **The menu breathes.** The hero otter bobs on a slow line of water that runs the width of the screen behind
  the title; rows slide in with a 20 ms stagger on first paint only.
- **Breathing** is the kit's swell with my otter riding it; this module adds nothing on top during a session.
- **Sense Sweep pebbles.** Each "Found one" tosses a pebble in a short arc into the next hollow with a squash
  on landing, `haptics.tap()` and a tick that rises a scale step per pebble (five pebbles climb five notes). A
  full tray gets a single ring ripple and its lane glyph pops into the tray row. The otter does `peek` with a
  whisker twitch on each pebble and `cheer` once at the outro. Swapping flips the prompt card like a turned
  shell.
- **Unknot.** The otter holds the stop's pose and visibly tightens during "Squeeze gently" (scale 0.96, ears
  back) then melts on "Let go" (scale 1.02, slow settle). The timeline ring changes from a firm stroke to a
  soft dashed one for the let-go. Outro: the otter wraps in kelp and floats.
- **Listen.** The otter's bob follows the kit's level bars; on the minute mark a single fur-puff particle
  marks that it now counts. No number is shown.
- **In the Lee** is deliberately plain: no bounce, no particles, large calm buttons, slower transitions
  (300 ms fades). The shelf's water line is flat.
- **Let the tide take it.** The written lines lift, tilt a few degrees, sink into the water strip and
  dissolve while one wave crosses; `sfx.play('splash', { volume: 0.25 })` and one `haptics.light()`. The otter
  is not on this screen: this one is between you and the sea.
- **Done.** Three rings spread under the otter; `CareToast` is the reward moment. No confetti anywhere in this
  module.
- All sound and vibration go through `@/core/fx`, `calmCue` and the otter kit, so device preferences apply.

---

## 9. Accessibility and settings

- **Everything works without motion, sound or vibration.** Reduced motion: the menu water is still, pebbles
  appear in place, card flips and the vent release become short fades, auto-advance delays drop to zero. The
  kit supplies the pacer's tide gauge and forced words.
- **Sense Sweep is fully inclusive by design.** Any sense can be swapped or skipped; the alternates need no
  sight (`near`, `touch`, `inside`), no hearing (`still`, `inside`), no smell or taste (`inside`, `kind`,
  `move`) and no movement (`still`, `kind`). There is no typing and no wrong answer. Swaps are remembered.
- **Unknot is body-neutral.** "No squeezing, just notice" is a first-class style, every stop can be skipped,
  no stop assumes standing, two hands, or a particular body. `SafetyNote kind="stretch"` is always shown.
- **Screen readers**: trays are a labelled list; "Found one" announces "2 of 5" through an
  `aria-live="polite"` region; a swap announces the new prompt; the shelf's safety line is ordinary text in the
  reading order directly after the three buttons; the vent field is labelled and its "nothing is kept" line is
  linked with `aria-describedby`; otter scenes carry text labels through the kit's `label` prop.
- **Never colour alone**: tray states differ by glyph (number, check, dash) and label; intents and lengths are
  text chips.
- **Touch and type**: targets at least 44 px ("Found one" 72 px, shelf buttons 64 px); primary actions in the
  thumb zone; text scales to 200% without horizontal scroll (the tray row wraps to two lines below 340 px of
  usable width).
- **Both themes** through semantic tokens only (`cove`, `cove-soft`, `surface`, `ink` …).
- **Settings** are listed in 3.10; pace and cue settings are the kit's. Sharing defaults to *Just me*.
- **Not medical**: `SafetyNote` on Unknot, in the pacer's ready state (kit) and in Settings; the static
  emergency line on the shelf and the vent screen; no claims in any copy.

---

## 10. Acceptance checklist

1. The menu lists the eight v1 entries in the "All" order of 4.1; each intent chip and each length choice
   filters as `visibleEntries` specifies; an empty result shows the "Nothing that size here" state and its
   button clears both filters.
2. After a counted session, that entry is first in the menu with its "Last time" line and opens with the same
   variant; a session that did not count changes nothing in the menu.
3. Deep links: `/?tool=breath&pattern=even-tide` opens the Even Tide session; `/?tool=breath` opens the
   pattern list; `/?tool=grounding`, `/?tool=release&stops=7` and `/?tool=sound` open Sweep, Unknot (seven
   preselected) and Listen; an unknown `tool` leaves the menu showing with no error.
4. `seconds=170` on Even Tide selects 3 min; Lullaby Count ignores `seconds`, shows no length strip and ends by
   itself after four rounds; "Once more" is offered once per visit and then replaced by the Even Tide offer.
5. A full 1-minute Even Tide session calls `logCare` exactly once with `kind: 'breath'`, `refId: 'even-tide'`,
   `minutes: 1` and the calm share default; `CareToast` appears on Done; "Take it back" within the undo window
   calls `undoCare` and removes the toast.
6. "Finish here" at 40 s logs one entry with `minutes: 1`; at 12 s it logs nothing and Done shows an early
   closing line with no mention of time.
7. With `item=<id>` in the link the entry's `refId` is that id (and the plain one when that goal is already done
   today: the session is still logged); with `from=pet-checkin` "Done" opens Fluff-Up;
   with `from=%2Ff%2Fpet-goals%2F%3Freturned%3Dabc` it opens Forage at `/?returned=abc`; a `from` of
   `https://example.com` is ignored.
8. Sense Sweep: trays need 5, 4, 3, 2, 1 taps; a full tray advances by itself; Swap changes the prompt, never
   repeats a lane used by another tray, keeps the pebbles and is remembered next time; Skip and Back behave as
   in 4.5; finishing with at least one tray filled after 30 s logs `kind: 'grounding'`.
9. Unknot: four stops run intro, four stops, outro with a 5 s then 15 s timeline and distinct cues; seven stops
   run seven; "No squeezing" shows the notice text with one 20 s segment; every stop can be skipped; with "Move
   on by itself" off each card waits for Next; a counted deck logs `kind: 'release'` with `refId` `unknot-4`
   or `unknot-7`.
10. In the Lee is pinned and expanded with `?shelf=lee`, on a gentle day and with the setting on; otherwise it
    is the last menu row and one header tap away. It always shows exactly three tools and the static emergency
    line, with no numbers and no questions.
11. "One slow minute" starts Long Ebb by itself after the lead-in, offers "Finish here", and its entry is
    logged at share `'me'` with no label even when my calm default is *Full*. Lee Done screens show no pin,
    send, suggestion or who-sees rows.
12. Vent box: typed text disappears on "Let it go", on leaving and after a reload; after typing a unique string
    and letting it go, that string is found nowhere in `localStorage`, IndexedDB, the URL or any request body;
    one `reflection` entry at share `'me'` is logged per visit that counted.
13. "Pin as a goal" opens Forage's editor with the title, icon, tiny version and launch target of 4.10 and
    saves nothing by itself; the row is absent when `pet-goals` is not registered. "Breathe with {partner}" is
    absent when unpaired or when Tandem is not registered. "Send as a favourite" is absent in v1.
14. Offline: every v1 tool runs with the network off; a rejected `logCare` lands in the outbox, the "Kept on
    this phone" line shows, and on reconnect the entry is logged exactly once and the line disappears.
15. Killing the page 45 s into a breath session and reopening Still Water logs the recovered session once and
    shows "Kept your earlier float."
16. Listen: playing Swell for 60 s logs one `sound` entry when playback stops; 20 s logs nothing; with the
    device `music` pref off the kit's bar explains and nothing is logged.
17. Unit tests pass for `visibleEntries`, `parseFrom`, redirect resolution, `careFor` (every row of 4.4 at
    its threshold and one second under it), `sweepReduce`, `buildUnknot`, the outbox and link builders.
18. **Two phones** (`e2e.play.mjs`): A and B open Still Water. A completes a Sense Sweep (clock advanced past
    30 s) at the default *Just me*: A sees `CareToast` and Sense Sweep first in A's menu; B's menu, inbox
    count and activity feed are unchanged and no text on B's phone mentions A's session. A opens
    `/?shelf=lee&from=pet-checkin`, uses the vent box, and returns to the shelf; B still shows nothing. B runs
    Unknot (four stops, clock advanced) and gets B's own toast; A's menu shows no trace of B's session and
    A's recents are unchanged. Screenshots of both phones are taken at each step and looked at.
19. Presence from any Still Water screen reads "in the Cove" on the partner's phone and nothing finer; no
    channel message and no document is written by this module in v1 (checked by listing collections with the
    `pet-calm.` prefix: none exist).
20. `node scripts/check.mjs pet-calm` is clean; no console errors; no network requests other than `/api`;
    both themes; no horizontal scroll at 360 px; no banned word appears in any string (a test scans the
    content files).

---

## 11. Build notes

### 11.1 Size and files

Size L. v1 is about 2,400 to 2,800 lines including content, tests and the play script.

```
src/features/pet-calm/
  feature.ts              manifest: id 'pet-calm', title 'Still Water', tagline 'Small ways to settle',
                          icon '🌊', order 40, needsPartner false
  App.tsx                 route switch on nav.match; useCovePresence(); outbox drain; leftover recovery
  types.ts                ToolId, EntryId, MenuEntry, RunEnd, RunCtx, CareInput, prefs shapes
  logic/menu.ts           ENTRIES (built from the kit's PATTERNS), orderFor, visibleEntries, bucketOf   + menu.test.ts
  logic/params.ts         parseQuery, resolveRedirect, snapSeconds, carry, parseFrom                    + params.test.ts
  logic/care.ts           careFor                                                                       + care.test.ts
  logic/sweep.ts          initSweep, sweepReduce, sweepSummary, nextLane                                + sweep.test.ts
  logic/unknot.ts         buildUnknot, stopsDone                                                        + unknot.test.ts
  logic/outbox.ts         push, take, restore, prune (pure over an array)                               + outbox.test.ts
  logic/links.ts          pinLink, duetLink, favouriteLink, entryLink                                   + links.test.ts
  store.ts                prefs hooks (recents, sweep, unknot, ui, outbox, cpmeta), result map, useFinish()
  bridge.ts               the seams in 11.3
  content/entries.ts  unknot.ts  lanes.ts  pauses.ts  lines.ts (hero, done, vent, shelf, safety line)
  content/content.test.ts banned-word scan, length limits, every lane has three hints
  ui/LeeShelf.tsx  ToolRow.tsx  TrayRow.tsx  PebbleTray.tsx  WaterLine.tsx  HandOffRows.tsx
  screens/Menu.tsx  Patterns.tsx  Breath.tsx  Sweep.tsx  Unknot.tsx  Listen.tsx  Tide.tsx  Done.tsx
  screens/SettingsSheet.tsx
  screens/Pause.tsx  Together.tsx                                                                       (stage 2)
  e2e.play.mjs
  README.md
```

Import note: the calm kit and the SDK both export a `useSession`. Import the kit's as
`useSession as useCalmSession`.

### 11.2 Pure logic that needs unit tests

- **Step sequencing** (`sweep.ts`): the 5-4-3-2-1 needs; `found` beyond `need` is ignored; full tray then
  `advance`; `advance` refused on an open tray; `skip` keeps `got`; `back` from the outro and across filled
  and skipped trays; swap cycles for each tray, uniqueness across trays, wrap-around, no-op when nothing is
  free; remembered lanes resolved with the uniqueness rule; `completed` at exactly 3 filled trays and not at 2.
- **Step sequencing** (`unknot.ts`): 6 and 9 steps for four and seven stops; order from the feet upward;
  timelines per style (5 + 15, or one 20); planned lengths 100 s and 160 s; `stopsDone` excludes intro and
  outro.
- **Minimum-duration counting** (`care.ts`): every row of 4.4 at the threshold and one second below it; sweep
  with 30 s but no filled tray; Unknot with 30 s but only the intro done; Listen at 59 s and 60 s; the tide rule
  with and without text; `refId` replaced by `item`; `share` forced to `'me'` in Lee mode, for `tide` and when
  unpaired; `label` present only at *Full*; `together` only with `duo`.
- `menu.ts`: every intent order; each length bucket; `open` entries pass all buckets; recents promotion (cap of
  3, the 14-day window, a recent that fails the filter is not promoted); stage 2 entries hidden.
- `params.ts`: every row of the redirect table; unknown tool; seconds snapping including ties and Lullaby;
  `parseFrom` for a module id, an encoded `/f/` path with and without a query, and rejected inputs; `carry`
  keeps only `from`, `item`, `lee`.
- `outbox.ts`: cap of 10, 7-day pruning, remove-before-send and restore-on-reject ordering.
- `links.ts`: the exact strings of 4.10 for each entry, with encoding.

Pass time and randomness in; no pure function reads a clock.

### 11.3 Seams with other modules (`bridge.ts`)

Each seam has one required behaviour and one decidable binding, so nothing is left to guess.

1. **Is a module installed?** `getFeature(id)` from `@/core/registry` (use `useFeature(id)` in components so a
   late-loading registry re-renders). Hand-off rows render only when it returns a feature.
2. **Forage prefill.** Contract: `pet-goals` spec 3.9 (`/new?title=&icon=&tiny=&kind=&launch=`). Its launch
   catalog currently has rows for Even Tide, Long Ebb, grounding, release and sound only. Write
   `docs/requests/pet-calm--launch-rows.md` asking Forage for `breath-corners`, `breath-lullaby`, `breath-sip`,
   `pause-kind`, `pause-paws`, `pause-savour`; when they exist, add them to the table in `content/entries.ts`.
3. **Tandem duet link.** Settled: `tool=duet&pattern=&seconds=&from=` as in 4.10.
4. **Pockets favourite link.** Open, so the row is stage 2 (4.10). Write `docs/requests/pet-calm--favourite.md`
   asking Pockets to document the prefill.
5. **Couple calm minutes.** Settled: nothing to do; the kit exports no such total and needs no call from here.
6. **Changing who sees one finished session.** Settled: the cove kit exports `setCareShare(entryId, level, label?)`.
   v1 may keep the plain who-sees line; stage 2 turns it into a `ShareDial` for that entry. Raising the level needs
   the server (`OfflineError` → keep the old level and say so). Lowering to `'me'` gives the entry a new id, so
   drop `e` from the route afterwards and hide "Take it back".
7. **Settled:** `CareToast { result, durationMs?, onDone?, onUndo? }`; `ShareDial { value, onChange, category,
   compact?, allow? }`; `logCare` resolves offline; the poses `peek`, `hug`, `groom` and `sleep-kelp` exist.

### 11.4 Risks

- **Privacy is the main risk.** The vent text has no path to storage; keep it in one component, add the
  storage-scan step to the play script, and never add "restore my draft". Lee mode forces share `'me'` inside
  `careFor`, not in the UI, so no screen can forget it.
- **Double logging**: the kit's unmount path, the Done navigation and leftover recovery can all report the same
  session. `finish` is guarded per run, the checkpoint side note is deleted in `finish`, and `takeLeftover` is
  single-use.
- **Tone on the shelf.** Every Lee string is reviewed against section 6: nothing cheerleads, advises,
  diagnoses or implies an emergency service is one tap away.
- **Kits not finished when this is built.** Build `logic/`, `content/` and the Sweep (which needs only the
  kit's session hook and `StepCard`) first; wire `BreathPacer`, `StepDeck` and `SoundscapeBar` as their
  contracts land. Never stub files in a kit's folder.
- **Long sessions in the play script.** Drive time with Playwright's clock control on the page; do not add a
  test-only fast mode. If the SDK clock cannot be driven that way, run one real 35 s Sweep.
- **Menu creep.** Eleven entries is the ceiling for this module; new tools belong in Tandem, the Kelp Loom or
  Reed Notes.

### 11.5 v1 and later

**v1 (must ship):** the menu with intent and length filters and recents; all five breathing patterns with
1 / 3 / 5 minutes, the kit's gentler and no-holds controls and honest basis labels; Sense Sweep with swap, skip
and remembered swaps; Unknot in four and seven stops, both styles; In the Lee with its three tools, the vent
box and the static line; Done with `CareToast`, undo, Again and the Lullaby rule; pin as a goal; the Tandem
row (it renders when that module exists); every deep-link parameter of 3.0; counting, outbox and
leftover recovery; settings; all unit tests in 11.2; the two-phone script.

If time runs short, cut in this order and record it in `README.md`: Listen (then `tool=sound` stays on the
menu), next-step suggestions, the "Keep In the Lee at the top" setting. Never cut the shelf, the static line or
the vent box's no-storage rule.

**Stage 2 (same module, after v1 passes its checks):** the three small pauses; "Both of us, this phone" with
the `pet-calm.together` offer and the Count me in screen; a per-session share dial (seam 6); "Send as a favourite"
once Pockets documents its prefill (seam 4).

**Later:** the layer mixer and the other four soundscapes as the kit builds them; an ambience under breathing
and Unknot; a three-tray short sweep; a "sense postcard" (one thing I heard today) sent through Pockets; a
bedtime Unknot where one phone reads for two; a home-screen widget offering one slow minute; a private
"what I reach for" view of my own most-used tools.

---

## Changes

Corrected against the kits, SDK and sibling specs as they stand. If you already coded one of these, please adjust it.

- `duetLink` sends `tool=duet` (not `tool=breath`), which is what Tandem documents (4.10).
- "Send as a favourite" is not rendered in v1; `favouriteLink` can stay in the code unused (3.9, 4.10, checklist 13).
- `done-for-today` retries with the plain `refId` and never enters the outbox (4.4, 4.9, checklist 7).
- "Count it for me too" must not return `undefined` from `db.update`: that deletes the offer (4.11).
- Seams 3 and 5 to 7 are answered (11.3).
