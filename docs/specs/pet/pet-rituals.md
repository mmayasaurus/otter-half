# Tandem (`pet-rituals`)

Feature · size L · priority 2 · domain: the Cove · route `/f/pet-rituals`
Declared kits: `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit`. Platform: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/services`, `@/core/nav`, `@/core/prefs`, and (stage 2 only) `@/core/live`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`, and the kit specs `pet-cove-kit.md` (sections 3.5, 4.1, 4.6, 4.10, 4.16) and `pet-calm-kit.md` (sections 2, 3, 4.1 to 4.4). Where a kit's own spec names a call differently from the overview sketch, the kit's spec wins; the rules here still hold.

Nothing in this module is medical advice or sleep treatment. Lantern Hour is a cozy routine a person sets for themselves. The module tracks no sleep, no bedtimes and no wake times.

Stage labels used below: **[v1]** ships in the first build; **[stage 2]** is specified here so it can be built later without another design pass, and no screen, card or "coming soon" label for it exists in v1.

---

## 1. Summary and fantasy

Tandem is the small shelf of rituals the app is named for: things two otters do so they do not drift apart. You can breathe on one swell (live, or by leaving each other an **echo** of your own breathing to follow later), wind down under a dimming lantern, and end the day by holding a paw so the otters **Raft Up** for the night.

Every ritual has a complete form for one person. A breath echo is a present that waits. A solo Raft Up wraps your otter in kelp and is finished in itself; if your partner holds a paw later, the scene quietly becomes two otters under lanterns and a Pearl drops. Nobody is ever shown a clock, a gap or a "waiting for" line about the other person.

---

## 2. Modes and two-player model

**Model: realtime when both are present, with a complete async or solo form of every ritual.** There are no turns and no shared targets. v1 uses synced documents only; its single live moment (both holding paws) belongs to `pet-cove-kit`'s `PawHold`. Stage 2 adds two channels of its own.

| Ritual | Both here now | One now, the other later | Alone, or not paired yet | I am offline |
|---|---|---|---|---|
| **Tide Breath** | [stage 2] Live duet: ready check, synced countdown, both phones show two otters on one swell with the same clock. Optional thumb input lights an in-step glow. Both get a care entry flagged `together`. | [v1] **Echo**: A records the timing of 1 to 3 minutes of their own breathing (thumb only, no microphone). B breathes along whenever they like, with A's otter demonstrating. B's entry is flagged `together`. | [v1] **Solo**: the calm kit's pacer with my otter; my partner's otter dozes beside me. Not paired: my otter only. | Solo, echo playback (cached) and recording all work; the echo document and care entry queue and sync later. |
| **Lantern Hour** | No shared state at all. Each partner has their own lantern on their own phone. | same | Identical. | Fully local. The care entry and the "line for tomorrow" item are optimistic writes. |
| **Raft Up** | Both press the paw: the kit's shared pulse, then both phones play the raft-up scene and one Pearl drops. | The first holder's otter wraps in kelp and holds an anchor line. Whenever the second holds, both phones show the completed scene. | Kelp wrap. Complete in itself. | The hold is an optimistic write; my scene shows at once. The Pearl settles when the phones next sync. |
| **Paw squeeze** [stage 2] | Ripples from both sides meet in the middle with a shared heartbeat. | Stored as a touch pattern the partner feels when they next tap the waiting paw. Three stored at most. | Hidden until paired. | Stored squeezes queue; live needs both online. |

**What each phone shows about the other person (hard requirements):**

- Lantern Hour is invisible to the partner. Its preferences and tonight's progress live only on this device (`@/core/prefs`). Its care entry is always logged at share level `me` unless the person launched it from a goal they themselves chose to show (4.5.6). No lantern time, bedtime, wake time or "wound down at" is ever written to a shared document by this module.
- Raft Up shows a partner's hold as a **present**: a paw resting on the pad and their otter wrapped in kelp. The hold's timestamp is never rendered. There is no copy of the form "waiting for {partner}", no countdown and no "not yet".
- Echoes are gifts. The recorder never sees whether an echo was opened or played. The only signal back is an optional one-tap "ripple" the follower chooses to send.
- A stored squeeze [stage 2] disappears when felt; the sender's screen never lists pending squeezes.
- The "From {partner}" sections render only when there is something in them. There is no partner empty state.
- Every screen calls `useCovePresence()`, so presence reads "in the Cove" and nothing finer.

**Not paired yet** (`usePartner() === null`): Solo breath, Lantern Hour and a solo Raft Up work fully. Recording an echo works and shows "Echoes keep. Your partner hears them once they join the Raft." Live duet and paw squeeze [stage 2] render `PartnerGate`.

**Time zones.** Every day or night key is computed from the acting member's own local clock (`nightKey` from the cove kit; `day.today()`), exactly as the kit does.

---

## 3. Screens and flows

Routes are inside the feature (`useNav()`); every screen is restorable from its URL plus synced documents or device prefs.

| Route | Screen | Stage |
|---|---|---|
| `/` | Tandem home | v1 |
| `/breath` | Tide Breath menu | v1 |
| `/breath/solo` | Solo breath | v1 |
| `/breath/record` | Record an echo | v1 |
| `/breath/echo/:echoId` | Breathe along with an echo | v1 |
| `/lantern` | Lantern Hour | v1 |
| `/lantern/lullaby` | Lullaby Count inside Lantern Hour | v1 |
| `/raft` | Raft Up ceremony | v1 |
| `/breath/live` | Live duet | stage 2 |
| `/squeeze` | Paw squeeze | stage 2 |

Query parameters and deep links:

| Link | Effect |
|---|---|
| `/?tool=lantern` (optionally `&item=<careItemId>&from=<return>`) | `nav.go('/lantern' + carried query, { replace: true })`. This is the path Forage's "Lantern Hour" goal template launches. |
| `/?tool=raft`, `/?tool=breath` | Replace with `/raft`, `/breath`, `from` carried. |
| `/?tool=duet&pattern=<id>&seconds=<n>` | Sent by Still Water's "Breathe with {partner}" row. v1: replace with `/breath` (where an echo can be left), `from` carried. Stage 2: `/breath/live` with the plan preselected; a pattern other than `even-tide` or `long-ebb` becomes `even-tide`, and `seconds` snaps to the nearest of 60, 180, 300. |
| Unknown `tool` | Stays on Tandem home. |
| `item=<careItemId>` on `/lantern` | The care entry is logged against that item (4.5.6). |
| `from=<module-id>` or `from=<encoded /f/<module-id>… path>` | "Done" on a finished ritual returns there: `parseFrom` (same rule as `pet-calm` 4.3, returns `{ module, path }` or `null`), then `nav.open(module, path)` when that module is registered. Anything else is ignored and "Done" goes to Tandem home. Forage sends the path form (`/f/pet-goals/?returned=<id>`), so a bare module id is not enough. |
| `fast=1` (development builds only, `import.meta.env.DEV`) | Shortens waits for the two-phone script: echo minimum 8 s and 2 cycles; one lantern "minute" lasts one second. Ignored in production. |

`item` and `from` are kept in the query of every route the person passes through on the way to "Done" (`/lantern` → `/lantern/lullaby` → back, `/lantern` → `/raft`), by one pure helper `carry(query)`. The query string is read in one file only, `query.ts` (11.5).

Links this module opens in others: Unknot at `nav.open('pet-calm', '/?tool=release&from=pet-rituals')`. The Unknot chip is rendered only when `useCovePlaces()` contains a place whose `module` is `pet-calm`.

Shared screen rules: cached data renders immediately with no spinner; a small note "Saved on this phone, will sync" appears only while `useConnection().pendingWrites > 0`; every finished ritual shows the kit's `CareToast` through `useCareToast()`.

### 3.1 Tandem home (`/`) [v1]

Purpose: choose a ritual; see what is waiting for me.

Top to bottom:

1. `Screen` title "Tandem", subtitle "Rituals for two, live or in echo". Header action: settings (`IconButton`, label "Tandem settings") opening the settings sheet (9.2).
2. Scene strip, 150 px tall: `FloatBackdrop` (`timeOfDay` from the cove world clock if available through the otter kit's props, else from the local hour: dawn 5 to 7, day 8 to 16, dusk 17 to 19, night 20 to 4; `kelp = min(1, useCoveTotals().tidesTogether / 200)`) containing `OtterPair scene="side-by-side" size={280}`. Not paired: a single `Otter pose="sit"`.
3. **Morning line card** (only when I have a carried line due today, 4.5.5): "Set down last night" over the line in display type, with a round tick target (44 px). Ticking calls `completeCareItem(item.id)` and shows the toast. A small text button "Let it go" archives the item without logging anything.
4. **Lantern banner** (only while tonight's lantern is lit and not closed): "Your lantern is lit." with the button "Back to it" → `/lantern`.
5. Ritual cards (`Card`, each a full-width button, 88 px or taller, icon left, title in `font-display`, one status line). Order: in my evening window (`useRaftUp().inWindow`, or `isLanternTime`, 4.5.2) → Lantern Hour, Raft Up, Tide Breath; otherwise → Tide Breath, Lantern Hour, Raft Up.

| Card | Title and pitch | Status line (first match) |
|---|---|---|
| Tide Breath → `/breath` | "Tide Breath" · "Breathe on one swell." | "An echo from {partnerOtter} is here." when a partner echo exists that this phone has not played · otherwise the pitch only |
| Lantern Hour → `/lantern` | "Lantern Hour" · "A slow half hour before sleep." | "Lit." while lit · "Lanterns out. Sleep well." when closed tonight · "Ready when your evening is." when `isLanternTime` · otherwise the pitch only |
| Raft Up → `/raft` | "Raft Up" · "Hold paws so nobody drifts." | "Rafted up." when tonight is `rafted` · "Wrapped in kelp for the night." when I hold · "{partnerOtter} left a paw out." when the partner holds and I do not · "You two rafted up last night." when not in the window and last night was `rafted` · otherwise the pitch only |

6. [stage 2] A fourth card "Paw squeeze" and, above the cards, a pulsing paw when a squeeze is waiting for me.

Empty state: the cards are always present, so the home screen has no empty state. Errors: none can occur here beyond a failed tick, which shows the toast "That one is already done for today." and leaves the card.

### 3.2 Tide Breath menu (`/breath`) [v1]

`Screen title="Tide Breath" back`. Sections, top to bottom:

1. **From {partnerOtter}** (rendered only when the partner has at least one echo): one `ListRow` per echo, newest first: `OtterAvatar` of the recorder, the length label (4.2.6) and breath count ("About two minutes · 14 breaths"), the note if any, and a small accent dot with the accessible text "new" when this phone has not played it. Tap → `/breath/echo/:id`. No dates or times are shown.
2. **Leave an echo** card: "Breathe for a minute or three. {partnerOtter} can follow your pace later." Button "Record" → `/breath/record`.
3. **Your echoes** (rendered only when I have at least one): rows with the same label, my note, and, when `ripples ≥ 1`, the line "{partnerOtter} breathed along with this one." (`ripples ≥ 3`: "…a few times."). Row actions through a `Menu`: "Breathe with it" (→ the echo route) and "Let it go" (`confirmDialog`, then delete). Nothing indicates whether an echo has been opened.
4. **Just me** card: "The swell, your otter, a dozing companion." → `/breath/solo`.
5. [stage 2] **Together, live** card at the top (4.3).

### 3.3 Solo breath (`/breath/solo`) [v1]

- Ready state: a `SegmentedControl` of `patternsFor('settle')` (Even Tide, Long Ebb, Double Sip), a second one of `lengthsFor(pattern)`, both initialised from and written to `useBreathPrefs()`. The calm kit's last pattern may be one that is not offered here (Four Corners, Lullaby Count): then Even Tide at its first length is selected, and the pref is only written when the person taps a choice. Then a compact `ShareDial category="calm"` initialised from `useShareDefault('calm')`.
- `BreathPacer` with `pattern`, `seconds`, `gentler` and `skipHolds` from prefs, `otters={[me.id]}`, `resumeKey="pet-rituals.solo"`, `controls="full"`, `onPaceChange` writing prefs.
- **Dozing strip** under the scene (only when paired and `useWhereabouts(partner.id).state !== 'voyage'`): `<Otter memberId={partner.id} pose="sleep-kelp" face="sleepy" size={64} />` with the line "{partnerOtter} dozes beside you." It is a picture of company, not a status; it does not change with the partner's presence.
- `onDone(s)`: `toCare(s, { kind: 'breath', source: 'pet-rituals', refId: s.patternId })`; when not `null`, `logCare({ ...input, label: pattern.name, share })` and show the toast. A summary with `counted: false` ends quietly with no comment. Then the done state: the pacer's end frame, buttons "Again" and "Done".
- On mount: `takeLeftover('pet-rituals.solo')`; when present, log it the same way with the quiet toast "Kept your earlier float."

### 3.4 Record an echo (`/breath/record`) [v1]

Three states in one screen: **intro → recording → review**.

**Intro**

- `Otter pose="breathe"` (mine) on a still swell (`EchoSwell`, 3.9, lungs 0).
- Body: "Breathe the way that feels good right now. Your thumb keeps the time; nothing is recorded but the rhythm." `SafetyNote kind="breath" compact`.
- `SegmentedControl` "Thumb": **Hold** ("Hold as you breathe in, let go as you breathe out") or **Tap** ("Tap when you start breathing in, tap again when you start breathing out"). Stored in device prefs (`pet-rituals.echo.input`, default `hold`).
- Footer: primary "Begin".

**Recording**

- `EchoSwell` with my otter; lungs follow the thumb (4.2.1).
- `ThumbPad` (3.9) in the thumb zone. The recording clock starts at the first in-breath, not at "Begin". Until then the line reads "Start with a breath in."
- A thin bar across the top fills over 180 s with a notch at 60 s. One helper line: before 60 s "A minute makes an echo. Up to three if it feels good."; after 60 s "That is an echo already. Keep going or finish here."
- A small count "7 breaths" (completed cycles), no digital clock.
- Footer: before 60 s a ghost button "Finish here"; from 60 s a primary button "Finish and keep". A text button "Let it go" discards without confirmation when under 60 s and with `confirmDialog` otherwise.
- The recording ends by itself per 4.2.2 (three minutes reached, 20 s with no thumb, or the page hidden).
- Wake lock through `useWakeLock(true)` while recording. `haptics.light()` on every accepted thumb transition. No pacer cues: the recorder sets the pace.

**Review** (only when the result is keepable, 4.2.4)

- "About two minutes · 14 breaths." A two-cycle silent preview: `EchoSwell` replays the first two cycles once.
- Optional note: 10 one-tap chips (6.3) or "+ my own words" (`promptDialog`, max 60 characters).
- Footer: primary "Leave it for {partnerOtter}" (saves, 4.2.5, then `nav.go('/breath', { replace: true })` with the toast) and ghost "Let it go".

Outcomes that skip review: under 60 s or not keepable → the line "That one was more of a sigh than an echo. Nothing kept; the breathing still counts." with buttons "Try again" and "Done". In every outcome, breathing of 30 s or more is logged as care (4.2.5).

### 3.5 Breathe along (`/breath/echo/:echoId`) [v1]

- **Ready**: "{recorderOtter}'s echo", the length label and breath count, the note in a speech-bubble `Card`, `SafetyNote kind="breath" compact`, a `Switch` "Gentler pace" (device pref `pet-rituals.echo.gentler`), a compact `ShareDial category="calm"`, and "Begin". Opening this state clears the echo notification (7.2). When I open my own echo the title is "Your echo" and everything else is the same.
- **Lead-in** 3000 ms ("Settle in", 3, 2, 1, lungs at 0), then **breathing**: `EchoSwell` with my otter solid on the left and the recorder's otter on the right in the echo look (55% opacity inside a dotted ring, matching the calm kit). Both ride one swell driven by `echoClock` (4.2.3). Words under the scene ("Breathe in" / "Breathe out", the phase progress bar and whole seconds left) when the words cue is on. Cues per phase change through `calmCue('in' | 'out')` using `useBreathPrefs().cues`. A thin session bar on top with the accessible label "About N minutes left".
- Controls: primary Pause / Resume, ghost "Finish here", and a "Cues" icon button opening a sheet with the three cue switches (they write the calm kit's breath prefs).
- Pause (button, or the page was hidden): the otters rest at low water with "Paused. Pick up on the next breath in." Resume runs a 1500 ms lead-in and restarts the **current cycle** from its in-breath (4.2.3).
- **Done**: `calmCue('done')`; one closing line (6.4); the toast; buttons "Send a ripple back" (only for a partner's echo, 4.2.7), "Again", "Done".
- Missing or deleted echo id: `EmptyState` icon 🫧, title "That echo has drifted off.", action "Back to Tide Breath". An echo deleted by its recorder while I am mid-session does not interrupt me (the beats were copied at "Begin").

### 3.6 Lantern Hour (`/lantern`) [v1]

One screen with three states: **unlit → lit → out**. The screen uses the night look of the design system (the `Screen` night tone if `docs/api/ui.md` offers one; otherwise the device theme). Dimming never lowers text contrast: only the scene darkens.

**First visit** (`prefs.setupDone` is false): the setup sheet (below) opens over the unlit state.

**Unlit**

- Scene, 240 px: `FloatBackdrop timeOfDay="dusk"` with my otter (`pose="float"`, `face="sleepy"`) and one unlit kelp-bulb lantern hanging from a frond (`LanternGarland count={3} lit={[false,false,false]}`).
- Body: "Half an hour, three small things, then sleep when you're sleepy."
- My three things as a quiet list (icon and label), with the text button "Change my three things" (opens setup).
- Footer: primary "Light the lantern".

**Lit**

- The same scene, now dimming over 30 minutes (4.5.3): the sky overlay darkens, the lantern glow shrinks, and `timeOfDay` switches to `night` at minute 10.
- **Three lantern rows** (`LanternRow`): a round lantern icon that lights when ticked, the label, the hint underneath. Tap toggles (tick or untick) with `calmCue('tick')`. The matching lantern in the garland lights.
- The row of kind `line` ("One line for tomorrow") expands in place instead of ticking: an optional "Still floating" chip for an earlier undone line (4.5.5), a `TextField` "For tomorrow-you" (max 60 characters, counter from 50), a primary "Park it" and a text button "Nothing to park tonight". Either choice ticks the row. A parked line shows as "Parked for tomorrow: {line}" with an "Edit" text button.
- **Extras** (a row of `Chip`s, each optional and none required): "Lullaby Count" (→ `/lantern/lullaby`), "Unknot" (opens Still Water's muscle release; hidden when `pet-calm` is absent), and the calm kit's `<SoundscapeBar compact defaultId="swell" />`, whose own stop timer (default 30 minutes) is the "soundscape with stop timer".
- A wick line instead of a clock: "About 20 minutes of lantern left." (rounded up to 5-minute steps); at the end "The lantern is low. Sleep when you're sleepy."
- Footer: primary "Lanterns out" (closes the hour, 4.5.4). No confirmation.

**Out**

- If I already hold tonight, closing the hour re-applies the sleep state after its care entry (4.6.2, *Staying asleep*).
- Scene at full night, lanterns as embers, otter `sleep-kelp`. One closing line (6.2) and the toast.
- Buttons: "Raft up" (→ `/raft`; hidden when I already hold tonight, replaced by the line "Already wrapped in kelp.") and "Done" (to `from`, or Tandem home).
- Reopening `/lantern` later the same night shows this state. The next night (`nightKey` changed) it shows **unlit** again.

**Setup sheet** (`Sheet`, also reachable from "Change my three things"):

1. "Pick your three" : the bank of 14 items (6.1) as selectable `Chip`s plus "+ my own" (`promptDialog`, max 40 characters). Exactly three may be selected; a fourth tap shows the toast "Three is the whole idea. Swap one out." The chosen three can be reordered with up and down `IconButton`s.
2. "When does your evening start?" : a `Switch` "Offer Lantern Hour from a set time" and, when on, a time `Select` in 15-minute steps (default 21:30). Helper: "Only this phone knows. {partnerName} never sees it."
3. `Switch` "Dim the scene as the lantern burns" (default on).
4. Primary "Done" writes prefs with `setupDone: true`.

### 3.7 Lullaby Count (`/lantern/lullaby`) [v1]

`BreathPacer` with `getPattern('lullaby-count')`, `seconds = lengthsFor(pattern)[0].seconds`, `otters={[me.id]}`, `controls="minimal"`, `resumeKey="pet-rituals.lullaby"`. `onDone`: `toCare(s, { kind: 'breath', source: 'pet-rituals', refId: 'lullaby-count' })` → `logCare({ ...input, label: 'Lullaby Count', share: 'me' })` and the toast, then *Staying asleep* (4.6.2). `onDone` does **not** navigate: the pacer keeps its still end frame, and under it sit "Once more" (at most once per visit, the calm kit's rule; it remounts the pacer with a new `key` and logs its own entry) and "Back to the lantern" (`nav.go('/lantern', { replace: true })` with the carried query). On mount, `takeLeftover('pet-rituals.lullaby')` is logged the same way, without a toast.

### 3.8 Raft Up ceremony (`/raft`) [v1]

The full-screen version of the kit's ritual. `Screen` with no padding, title "Raft Up", `back`; the scene fills everything above the footer.

Scene by state (`const raft = useRaftUp()`, tonight):

| Key | Condition | Scene | Lanterns (garland of 5) | Caption | Footer |
|---|---|---|---|---|---|
| `open` | `raft.state === 'open'` | `FloatBackdrop timeOfDay="night" weather="glimmer"`; both otters `float` / `sleepy` (not paired: mine only) | unlit | "Turning in? Hold {myOtter}'s paw." (my otter on a voyage: "Turning in? Hold the anchor line.") | `PawHold` |
| `theirs` | `kelp-solo` and `!raft.mine` | partner's otter `sleep-kelp` with one paw out, mine `float` beside it (two `Otter`s placed by this module) | 2 lit | "{partnerOtter} left a paw out." | `PawHold` (the kit already draws their paw resting on the pad) |
| `mine` | `kelp-solo` and `raft.mine` | `OtterPair scene="kelp-solo" solo={me.id}` | 3 lit, low | "Wrapped in kelp. Anchored for the night." | "Goodnight" |
| `rafted` | `raft.state === 'rafted'` | `OtterPair scene="raft-up"` with `breath` from a slow local clock (4.6.4) | all 5 lit | "Rafted up. One Pearl for the two of you." | "Goodnight" |

- `PawHold` is mounted as `<PawHold holdMs={3000} size={148} onComplete={onHeld} />` while `!raft.mine || settling`. `raftUp()` writes my hold optimistically, so `raft.mine` turns true up to about 1.5 s **before** `onComplete` when both paws are down; without `settling` the pad and the second paw would vanish mid-moment. `settling` is set by a capture handler around the pad (pointer down, key down, click) and cleared in `onHeld`, or 3 s after `raft.mine` turned true. While it is set, the scene keeps the key it had (`open` or `theirs`). Under the pad, two text links: "Use a tap instead" (sets the kit setting `tapToHold: true`; the kit's pad then completes on a tap plus confirm) and, in the `open` state inside the window only, nothing else. There is no "Not yet" control; leaving the screen is the "not yet".
- While `raft.bothHoldingNow`: the two otters drift 12 scene units toward each other and the garland sways in time with the kit's 900 ms pulse. The shared pulse, second paw and haptics are the kit's.
- `onHeld(res)`: run the settle steps in 4.6.2, then show `mine` or `rafted` from `res.state`.
- **Arrival.** If the screen is showing `mine` and the night becomes `rafted` (the partner's hold arrives through the synced night document), play the arrival sequence once (8.1): kelp loosens, the partner's otter drifts in from their side, paws meet, a Pearl drops. If the night is already `rafted` when the screen opens and this phone has not yet shown the Pearl for this night, play only the Pearl drop.
- Outside my evening window the screen still works (shift workers); the `open` caption becomes "Turning in early? The paw is here."
- Twenty seconds after reaching `mine` or `rafted` with no touch, the header and caption fade to 40% so the scene is a night light; any touch restores them. No wake lock is held.
- Errors: a hold works offline. `raftUp()` rejects only when nobody is signed in or the phone cannot store the write; `PawHold` then shows its own toast, stays usable and does not call `onComplete`. This module adds no second toast and never shows a scene the kit did not confirm.
- Scene description for assistive tech comes from `describePair` for the kit scenes and from 6.6 for `open` and `theirs`.

### 3.9 Module components

| Component | Purpose | Props |
|---|---|---|
| `EchoSwell` | The breathing scene for echoes: SVG `viewBox="0 0 360 320"`, water surface at y = 214 − 60 × lungs with the same gentle ripple, crest and trough guide lines and kelp fronds as the calm kit's pacer, so the two look like one family. Otters at x = 124 and x = 236 (size 108), or one at x = 180 (size 132); `pose="breathe"`, `face="calm"`, `breath` quantised to steps of 0.05. One `requestAnimationFrame` loop writes transforms through refs. | `{ lungs: () => number; left: { memberId: MemberId; echo?: boolean }; right?: { memberId: MemberId; echo?: boolean }; word?: string; sub?: string; phaseProgress?: number; secondsLeft?: number; sessionProgress?: number; glow?: number /* 0..1, stage 2 */; label: string }` |
| `ThumbPad` | The thumb input. A 112 px round pad, pointer capture, `touch-action: none`, context menu and text selection suppressed. `hold` mode: pointer down → `onIn(now())`, pointer up or cancel → `onOut(now())`. `tap` mode: taps alternate `onIn`, `onOut`, and the pad label names the next one ("Tap: breathing in"). Keyboard: Space or Enter, held or pressed to match the mode. | `{ mode: 'hold' \| 'tap'; onIn(at: ServerTime): void; onOut(at: ServerTime): void; disabled?: boolean; label?: string }` |
| `LanternGarland` | A string of kelp-bulb lanterns drawn in SVG; each bulb has `unlit`, `lit`, `low`, `ember` looks and a soft sway. | `{ count: 3 \| 5; lit: boolean[]; level?: 'lit' \| 'low' \| 'ember'; sway?: boolean }` |
| `LanternRow` | One checklist row. | `{ item: LanternItem; ticked: boolean; onToggle(): void; children?: React.ReactNode }` |
| `DozingStrip` | The partner's otter dozing (3.3). | `{ memberId: MemberId }` |

---

## 4. Rules and mechanics

All numbers live in `constants.ts`. Times are ms from `now()` unless stated.

```ts
export const ECHO = {
  minRecordMs: 60_000, maxRecordMs: 180_000, hardStopMs: 190_000, idleStopMs: 20_000,
  bounceMs: 600, inMinMs: 1500, inMaxMs: 10_000, outMinMs: 1500, outMaxMs: 14_000,
  minCycleMs: 6000, roundMs: 50, minCycles: 4, minKeepMs: 45_000,
  perRecorder: 5, noteMax: 60, gentlerScale: 0.75, leadInMs: 3000, resumeLeadInMs: 1500, countAfterSec: 30,
} as const;
export const PHASE = { tolMs: 900, staleMs: 15_000, streakForFlourish: 3 } as const;
export const LANTERN = {
  totalMin: 30, nightAtMin: 10, lowFrom: 2 / 3, maxSkyDim: 0.5, glowShrink: 0.45,
  logAfterMin: 5, autoCloseMin: 90, lineMax: 60, customMax: 40, nightEndHour: 5,
} as const;
export const RAFT = { asleepMinMs: 8 * 3_600_000, nightLightAfterMs: 20_000 } as const;
export const SQUEEZE = { maxMs: 6000, minPressedMs: 1500, tailMs: 1200, minOnMs: 150, stored: 3, pressureHz: 8 } as const;
```

### 4.1 Care logging common to all rituals

- Every ritual reports through `logCare` (or `completeCareItem`) from `pet-cove-kit`. This module grants no Warmth, Shells, Pearls or Bond XP by itself.
- `careMinutes(ms)`: `sec = floor(ms / 1000)`; `counted = sec ≥ 30`; `minutes = counted ? max(1, round(sec / 60)) : 0`. This is the calm kit's `summarise` rule; sessions run through `BreathPacer` or `useSession` use the kit's own summary instead.
- Each session logs at most once (a ref guards against double calls from unmount plus finish).
- `logCare` resolves locally, offline included; the toast is shown from its result. If it rejects with `CoveError` code `done-for-today` (possible only when `refId` is a care item already ticked today), call once more with the ritual's own `refId` from the table and its default share. Any other rejection: no toast, no error, carry on.

| Moment | `logCare` input (all with `source: 'pet-rituals'`) |
|---|---|
| Solo breath | `kind: 'breath'`, `refId: patternId`, `label: pattern.name`, `minutes`, `share` from the dial |
| Echo recorded (30 s or more of breathing, kept or not) | `kind: 'breath'`, `refId: 'echo-record'`, `label: 'Left a breath echo'` when kept, else `'A few slow breaths'`, `minutes`, `share: 'full'` when kept, else `useShareDefault('calm')` |
| Breathed along with a partner's echo | `kind: 'breath'`, `refId: 'echo'`, `label: 'Breathed with an echo'`, `minutes`, `together: true`, `share` from the dial |
| Breathed along with my own echo | as above without `together` |
| Lullaby Count | `kind: 'breath'`, `refId: 'lullaby-count'`, `label: 'Lullaby Count'`, `minutes`, `share: 'me'` |
| Lantern Hour closed | `kind: 'winddown'`, `refId: item ?? 'lantern-hour'`, `label: 'Lantern Hour'`, `minutes`, `share: 'me'` (see 4.5.6) |
| Raft Up | logged by the kit inside `raftUp()`; this module logs nothing |
| Live duet [stage 2] | `kind: 'breath'`, `refId: patternId`, `label: 'Tide Breath, together'`, `minutes`, `together: true`, `share: 'full'` |

The `together` flag is what lets the engine complete an "us" ripple once ripples ship (11.5); this module never writes ripple state.

### 4.2 Breath echo [v1]

#### 4.2.1 Thumb to lungs while recording

The swell follows the thumb so the recorder sees their own breath: each animation frame,
`lungs += (target − lungs) × (1 − exp(−dt / 1400))` with `target = 1` while breathing in (pad held, or the last tap was an in-tap) and `0` otherwise. Display only; nothing derived from it is stored.

#### 4.2.2 From thumb events to beats

Raw input is a list `ThumbEvent = { k: 'in' | 'out'; at: number }` with strictly alternating kinds starting with `in` (a repeated kind is ignored at input time). The recording clock `t0` is the first `in`.

The recording ends at `endMs`, the earliest of:

- the person pressed Finish;
- `t0 + ECHO.maxRecordMs` reached: finish at the next `in` event (the current cycle is allowed to complete), or at `t0 + ECHO.hardStopMs` whichever comes first;
- no accepted event for `ECHO.idleStopMs`: `endMs = lastEvent.at + min(idleStopMs, medianOut ?? 6000)`;
- the page became hidden: `endMs` = that moment.

`buildBeats(events, endMs): number[]` (pure) returns alternating durations in ms, `[in, out, in, out, …]`, even length:

1. **Remove bounces.** Scan phases left to right, where phase `i` runs from `events[i].at` to `events[i+1].at`. If its length is below `ECHO.bounceMs`, delete `events[i]` and `events[i+1]` (the neighbours merge into one phase) and re-check from `i − 1`. If the very first phase is a bounce, both events go and the next `in` becomes the start.
2. **Close the end.** If the last event is an `in`, drop it (the breath in progress is not part of the echo); the out-phase before it ends at that `in`'s time, not at `endMs`, and is left as recorded. If the last event is an `out`, its phase ends at `endMs`; when at least one earlier out-phase exists and the final one is shorter than **half** their median (Finish was pressed as the breath out began), lengthen it to that median.
3. Emit the phase lengths. If fewer than two phases remain, return `[]`.

`normaliseBeats(beats): number[]` (pure) makes any recording comfortable and safe to follow. It never lets an echo lead someone faster than ten breaths a minute, the same floor the calm kit enforces on its patterns:

1. Clamp each in-phase to `[inMinMs, inMaxMs]` and each out-phase to `[outMinMs, outMaxMs]`.
2. For each cycle, if `in + out < minCycleMs`, multiply both by `minCycleMs / (in + out)`.
3. Round every value to the nearest `roundMs`.
4. Keep whole cycles while the running total is `≤ maxRecordMs`; drop the rest.

Reference values for tests:

| Input | Output |
|---|---|
| events `in@0, out@4000, in@10000, out@13000`, `endMs 18000` | `buildBeats` → `[4000, 6000, 3000, 5000]` |
| the same with `in@4300, out@4500` inserted | `[4500, 5500, 3000, 5000]` (the 300 ms gap merges into the first in-breath) |
| events `in@0, out@3000, in@3200, out@4000, in@9000`, `endMs 9500` | `[4000, 5000]` (short out merged; trailing in dropped) |
| events `in@0, out@200, in@1000, out@5000`, `endMs 11000` | `[4000, 6000]` (leading bounce removed; clock rebased) |
| events `in@0, out@4000, in@10000, out@14000`, `endMs 15000` | `[4000, 6000, 4000, 6000]` (short final out lengthened to the median) |
| `normaliseBeats([2000, 2000])` | `[3000, 3000]` |
| `normaliseBeats([1000, 1200])` | `[3000, 3000]` (clamped to 1500 each, then stretched) |
| `normaliseBeats([12000, 20000])` | `[10000, 14000]` |
| `normaliseBeats([4010, 5980])` | `[4000, 6000]` |
| 19 cycles of `[4000, 6000]` (190 s) | 18 cycles kept (180 s) |

#### 4.2.3 Playback clock

`echoClock(beats): (elapsedMs: number) => EchoFrame` (pure) precomputes cumulative starts.

```ts
export interface EchoFrame {
  kind: 'in' | 'out'; index: number;     // index into beats
  cycle: number;                         // floor(index / 2)
  progress: number;                      // 0..1 inside the phase
  lungs: number;                         // 0..1
  phaseRemainingMs: number; ended: boolean;
}
```

- `elapsedMs < 0` is treated as 0. Phases own half-open intervals `[start, end)`: exactly at a boundary the frame belongs to the next phase with `progress = 0`.
- `lungs`: in-phase `(1 − cos(π × progress)) / 2`; out-phase `1 −` that. The curve is continuous across every boundary.
- `elapsedMs ≥ total`: frozen frame, `kind: 'out'`, `index = beats.length − 1`, `progress = 1`, `lungs = 0`, `phaseRemainingMs = 0`, `ended = true`.
- `cycleStartMs(beats, elapsedMs)`: the start time of the cycle containing `elapsedMs` (the last cycle's start once ended).
- `scaleBeats(beats, factor)`: multiply every value by `factor`, then apply steps 2 and 3 of `normaliseBeats` (the six-second floor still holds). "Gentler pace" plays `scaleBeats(beats, ECHO.gentlerScale)`.

Reference values for `beats = [4000, 6000, 3000, 5000]`:

| elapsedMs | kind | index | cycle | progress | lungs | ended |
|---|---|---|---|---|---|---|
| 0 | in | 0 | 0 | 0 | 0 | false |
| 2000 | in | 0 | 0 | 0.5 | 0.5 | false |
| 4000 | out | 1 | 0 | 0 | 1 | false |
| 7000 | out | 1 | 0 | 0.5 | 0.5 | false |
| 10000 | in | 2 | 1 | 0 | 0 | false |
| 13000 | out | 3 | 1 | 0 | 1 | false |
| 18000 | out | 3 | 1 | 1 | 0 | true |

`cycleStartMs(beats, 12000) = 10000`. `scaleBeats([4000, 6000], 0.75) = [3000, 4500]`; `scaleBeats([3000, 3000], 0.75) = [3000, 3000]`.

Session timing on the playback screen uses the calm kit: `useSession({ plannedSec: 0, countAfterSec: 30, keepAwake: true, whenHidden: 'pause', resumeKey: 'pet-rituals.echo', onFinish })`. The echo clock reads `clockMs = session.elapsedMs() − leadInMs − rewoundMs`, where lead-in time and rewinds are excluded:

- On resume after a pause: `rewoundMs += clockMs − cycleStartMs(beats, clockMs)` and a 1500 ms lead-in is added to the excluded time, so the current cycle restarts from its in-breath.
- When `echoClock(beats)(clockMs).ended` becomes true the screen calls `session.stop()`. `onFinish(summary)` logs care with `minutes = careMinutes(breathedMs).minutes` where `breathedMs` is the total time the echo clock actually advanced (rewound portions count once each time they were breathed).
- A phase-change cue fires only when the new phase began less than 300 ms ago (nothing stale fires after a stall).
- `takeLeftover('pet-rituals.echo')` on mount logs an interrupted session with `refId: 'echo'` and its `minutes`, always without `together`: the leftover does not say whose echo it was.

#### 4.2.4 Keepable

`isKeepable(beats) = beats.length ≥ 2 × minCycles && beats.length % 2 === 0 && sum(beats) ≥ minKeepMs`, checked on the normalised beats. The "Finish and keep" button itself appears once the recording clock passes `minRecordMs`; `isKeepable` only guards odd cases (a long pause clamped away).

#### 4.2.5 Saving

On "Leave it for {partnerOtter}", one plain `db.batch` (optimistic, works offline):

1. `set` `pet-rituals.echoes/<newId()>` with the `EchoDoc` (5.2).
2. If I now have more than `ECHO.perRecorder` echoes, `del` my oldest ones beyond the limit. The review screen says "Your oldest echo makes room." when that will happen.

Then `logCare` (4.1) and the notification (7.2). Deleting my own echo is a plain `db.del`, plus `notify.clear` of that day's echo key when it was the newest one I left that day. Only the recorder can delete an echo.

#### 4.2.6 Labels

`echoLabel(totalMs)`: under 90 000 → "About a minute"; under 150 000 → "About two minutes"; otherwise "About three minutes". Breath count is `beats.length / 2`.

#### 4.2.7 Heard marks and the ripple back

- **Heard** is device-local: on "Begin", add the echo id to the pref `pet-rituals.heard` (keep the newest 20). It only drives the "new" dot on this phone. The recorder's phone holds no trace of it.
- **Ripple back** (optional, my choice): only while the echo is still in the cache (`db.inc` would otherwise re-create a deleted echo as an empty document; hide the button when it is gone), `db.inc('pet-rituals.echoes', id, 'ripples', 1)`, the notification in 7.2 and `playOtterCall('coo')`. At most one ripple per echo per local day from this phone (pref `pet-rituals.rippled`: `Record<echoId, LocalDay>`); after sending, the button reads "Ripple sent." and is disabled.

### 4.3 Live duet [stage 2]

**Lobby.** `/breath/live` renders `PartnerGate` when not paired. Otherwise:

```ts
const live = useLiveSession<DuetState, never>({
  feature: 'pet-rituals', countdownMs: 5000, onDrop: 'solo', dropTimeoutMs: 330_000,   // longer than any plan
  init: () => ({ plan: currentPlanRef.current }),
});
interface DuetState { plan: { patternId: BreathPatternId; seconds: number; gentler: false; skipHolds: false } }
```

- `LiveLobby session={live} countdown={false} onSolo={…}` (the pacer draws the countdown) provides the ready check, the invite nudge and the solo fallback (solo sends the person to `/breath/solo`).
- Plan picker above the lobby: pattern (`even-tide`, `long-ebb`) and length (1, 3 or 5 minutes), initial value from my breath prefs. A change is sent on the channel `pet-rituals.duet` as `{ t: 'plan', patternId, seconds }`; each phone applies the latest message it sent or received, so both lobbies show the same plan. The host's value at start is authoritative: the guest renders `live.state.plan` from the countdown on.
- From `live.phase === 'countdown'` both phones mount the same pacer; the calm kit shows "Starting together in N" until `startAt`:

```tsx
<BreathPacer pattern={getPattern(plan.patternId)} seconds={plan.seconds} gentler={false} skipHolds={false}
  startAt={live.startAt!} otters={[me.id, partner.id]} echo={partnerGone ? [partner.id] : []}
  controls="minimal" onDone={finishDuet} />
```

- `partnerGone = live.solo || (live.reconnecting && live.waitingFor === 'partner')`. The breath never stalls: this module ignores `live.paused` and draws no reconnect overlay, because the pacer runs on the shared server clock. A partner who returns is in phase at once and their otter turns solid again; the long `dropTimeoutMs` is what keeps the round open for them (after the default 12 s they would land in the lobby). A drop during the countdown gives a new `startAt`, so the pacer's `key` is `live.startAt`.
- `finishDuet(s)`: log care (4.1, `together: true` only when the partner was connected at `startAt`); the host calls `live.end({})`. Feed and stats per section 7. The Done state is local to each phone (from `onDone`) and never waits for `live.phase`, because the host may be the one who left. Done state: `OtterPair scene="side-by-side"`, a closing line, "Again" (`live.start()`) and "Done".

**Thumb input and in-step glow (optional for each person).** A `ThumbPad` in `hold` mode sits under the scene with the label "Hold as you breathe in". Each press or release:

1. updates my local `ThumbEvent`;
2. sends `{ t: 'b', k, at }` on `pet-rituals.duet`;
3. is re-sent unchanged every 2000 ms while my last touch is under 20 s old (messages are best effort).

In-phase maths (pure, `logic/phase.ts`):

```ts
export interface ThumbEvent { k: 'in' | 'out'; at: number }
export function phaseDelta(mine: ThumbEvent | null, theirs: ThumbEvent | null, nowMs: number): number | null;
export function inPhase(mine: ThumbEvent | null, theirs: ThumbEvent | null, nowMs: number): boolean;
export function syncStrength(delta: number | null): number;          // 0..1
export function stepStreak(prev: number, delta: number | null): number;
```

- `phaseDelta` is `null` when either event is missing, the kinds differ, or either event is older than `PHASE.staleMs` at `nowMs`; otherwise `|mine.at − theirs.at|`.
- `inPhase = delta !== null && delta ≤ PHASE.tolMs`.
- `syncStrength = delta === null ? 0 : clamp(1 − delta / PHASE.tolMs, 0, 1)`.
- `stepStreak`: evaluated once per matched pair of transitions (when the later of the two same-kind events arrives): `delta !== null && delta ≤ tolMs` → `prev + 1`, else `0`.

Reference values: mine `in@1000`, theirs `in@1600`, now 2000 → delta 600, in phase, strength 0.333. Theirs `in@2000` → delta 1000, not in phase, strength 0. Mine `in`, theirs `out` → `null`. Mine `in@1000`, theirs `in@1200`, now 16 001 → `null` (stale). Streak 2 then delta 300 → 3; then delta 950 → 0.

Effects: `EchoSwell`-style glow is passed to the scene as an overlay ring around both otters with opacity `syncStrength`; on every matched transition both phones call `haptics.light()` and pulse the ring once; when the streak reaches `PHASE.streakForFlourish` the line "In step." appears for 2 s (once per session). Not using the pad changes nothing: no glow, no comment.

### 4.4 Paw squeeze [stage 2]

- **Gesture.** A 160 px paw pad. The gesture starts at the first press and ends `SQUEEZE.tailMs` after the last release or at `SQUEEZE.maxMs` total. On-phases shorter than `minOnMs` are dropped. `squeezePattern(events)` returns `number[]` alternating on, off, on … (odd length, at most 15 entries, values rounded to 50 ms). It is valid when the summed on-time is at least `minPressedMs`; otherwise the pad says "A little longer. Press and hold for a couple of seconds." and nothing is sent.
- **Presence in the room.** While `/squeeze` is mounted each phone sends `{ t: 'here' }` on `pet-rituals.squeeze` every 2000 ms; the partner is "here" while their last `here` is under 5000 ms old. This is never shown as text; it only decides live versus stored.
- **Live.** While pressing, send `{ t: 'p', v }` at `pressureHz`, where `v` is `PointerEvent.pressure` when the device reports a varying value, else `min(1, heldMs / 3000)`; send `{ t: 'p', v: 0 }` on release. My ripples travel up from my paw at the bottom, the partner's travel down from theirs at the top, ring size following `v`. While both `v > 0`: the ripples meet at the centre line in a bright ring and both phones play a heartbeat (`haptics.medium()`, then `haptics.light()` 180 ms later, every 900 ms) with a two-note `sfx.tone` thrum. An overlap of 1500 ms or more counts as a met squeeze: `celebrate('hearts')` once and the line "Paws met."
- **Stored.** If the partner was not "here" at any point during a valid gesture: one batch that `set`s `pet-rituals.squeezes/<newId()>` and, if more than `SQUEEZE.stored` of mine now wait for them, `del`s my oldest. The sender sees "Sent. It keeps until they are back." and never a list.
- **Feeling one.** A waiting squeeze shows as a pulsing paw on Tandem home and in the widget. Tapping it (the tap is the user gesture browsers need for vibration) plays the pattern: for each on-phase `haptics.medium()` at its start and `haptics.light()` every 120 ms until it ends, while the paw visibly squeezes (scale 0.92) and sheds a ripple; then `db.del` the document and offer "Squeeze back". Waiting squeezes play oldest first, one per tap.
- No rewards, no care entry and no feed line: a squeeze is its own point.

### 4.5 Lantern Hour [v1]

#### 4.5.1 State

Two device-local records through `@/core/prefs` (shapes in 5.3): `pet-rituals.lantern` (preferences) and `pet-rituals.lantern.night` (tonight). Tonight's record is valid only while `record.night === nightKey(now())`; otherwise the screen treats it as absent and overwrites it on the next "Light the lantern". No history of past evenings is kept anywhere.

#### 4.5.2 Lantern time

`isLanternTime(lightAt, nowLocalMinutes)` (pure; minutes since local midnight; `E = LANTERN.nightEndHour × 60 = 300`):

- `lightAt === null` → `false`.
- `L = lightAt.h × 60 + lightAt.m`. If `L ≥ E`: `now ≥ L || now < E`. If `L < E` (a lantern time after midnight): `L ≤ now < E`.

It only reorders the home cards and sets the Lantern card's status line. v1 sends no reminder (11.6).

#### 4.5.3 The dimming Float

`lanternPhase(elapsedMs, totalMs = 30 min)` (pure):

```ts
{ dim: clamp(elapsedMs / totalMs, 0, 1),
  stage: dim < LANTERN.lowFrom ? 'lit' : dim < 1 ? 'low' : 'ember',
  minutesLeft: max(0, ceil((totalMs − elapsedMs) / 60_000)),
  night: elapsedMs ≥ LANTERN.nightAtMin × 60_000 }
```

- `elapsedMs = now() − litAt`. Derived from timestamps, so a backgrounded phone shows the right light on return. The screen re-reads once a minute and on `visibilitychange`.
- Scene: a navy overlay over the scene only at opacity `maxSkyDim × dim`; lantern glow radius × `(1 − glowShrink × dim)`; garland level follows `stage`; `timeOfDay` is `dusk` until `night` is true. With "Dim the scene" off, or under reduced motion, the scene jumps between three fixed looks at the stage changes instead of fading.
- Wick line: `roundUpTo5(minutesLeft)` → "About N minutes of lantern left."; at `ember` → "The lantern is low. Sleep when you're sleepy."
- Nothing happens at 30 minutes except the look. The hour never ends by itself while the screen is open.

Reference values: 0 ms → `dim 0`, `lit`, 30 left, not night. 10 min → `dim 0.333`, `lit`, 20 left, night. 20 min → `dim 0.667`, `low`, 10 left. 30 min → `dim 1`, `ember`, 0 left. 45 min → `dim 1`, `ember`, 0 left.

#### 4.5.4 Ticks and closing

- A tick is a boolean per slot in tonight's record. Ticks can be undone until the hour is closed.
- **Closing** ("Lanterns out", or the auto-close below): set `endedAt = now()`; if `shouldLog({ ticks, elapsedMs })` and nothing was logged for this night, log care (4.1) with `minutes = clamp(round(elapsedMs / 60_000), 1, 30)` and store the entry id in the record. `shouldLog = ticks.some(Boolean) || elapsedMs ≥ LANTERN.logAfterMin × 60_000`. Play `calmCue('done')`.
- **Auto-close.** When any Tandem screen mounts and tonight's record is lit, not closed, and `now() − litAt ≥ LANTERN.autoCloseMin × 60_000`, close it silently with `elapsedMs` capped at 30 minutes. If the record belongs to an earlier night and was never closed, do the same once before discarding it (so an evening that ended in sleep still warms the otter), with no toast.
- A closed hour is not reopened that night; "Light the lantern" returns with the next night key.

#### 4.5.5 The line for tomorrow (checklist carry-over)

The line becomes a private one-off care item so it appears in tomorrow's Today list everywhere in the Cove.

- `carryDay(atMs)` (pure): the local day after `nightKey(atMs)`. At 23:30 on the 25th and at 01:30 on the 26th alike, the carry day is the 26th.
- `cleanLine(text)`: trim, collapse inner whitespace to single spaces, cut to `LANTERN.lineMax` characters. Empty → no item.
- Carried items are exactly my unarchived care items with `module === 'pet-rituals'` (this module writes no other care items).
- `planCarry(existing, line, atMs)` (pure) returns `{ archive: string[]; upsert?: CarryInput; update?: { id: string; title: string } }`:
  1. `line` empty after cleaning: archive every existing carried item whose `schedule.date === carryDay(atMs)` (tonight's, if I am clearing it); nothing else.
  2. An existing carried item has `schedule.date === carryDay(atMs)`: `update` its title; archive nothing.
  3. Otherwise `upsert` a new item and `archive` every other existing carried item (one line is ever carried at a time).
- If `saveCareItem` rejects with `CoveError` code `invalid` (the kit allows 40 unarchived items per person), keep the text in the field, leave the row unticked and toast "Your list is full to the brim. Let one thing go in Forage, then park this."
- `CarryInput` passed to `saveCareItem`:

```ts
{ owner: me.id, mode: 'mine', module: 'pet-rituals', title: line, icon: '🏮',
  kind: 'goal', schedule: { kind: 'once', date: carryDay(atMs), part: 'morning' }, share: 'me' }
```

- Because the mode is `mine` the item is a private document: the partner's phone never receives it.
- **Still floating.** When the line row opens and an earlier carried item exists that is undone and dated before tonight's carry day, show it as a chip "Still floating: {title}" with two actions: "Carry it again" (prefills the field) and "Let it go". Saving tonight's line, or "Nothing to park tonight" after "Let it go", archives it. If the person does neither it simply stays in Today, as any `once` item does. No wording marks it late.
- **Tomorrow.** The item is due from the carry day (`isDue` for `once` with `date`). Tandem home shows it as the morning line card. In the Cove's `TodayList` the kit already sorts a due `once` item of this module to the very top. Ticking it anywhere is a normal `goal` care entry. On any Tandem mount, carried items that have a matching care entry are archived (housekeeping; no UI).
- Editing tonight's parked line re-runs `planCarry` (rule 2). Unticking the row does not delete the item; "Edit" then clearing the field does (rule 1).

Reference values: existing none, line "Call the dentist", at 23:30 on 2026-12-25 → `upsert` with date `2026-12-26`, archive `[]`. Same at 01:30 on 2026-12-26 → date `2026-12-26`. Existing item A dated `2026-12-26`, new line at 23:50 on the 25th → `update` A. Existing A dated `2026-12-24` (undone), new line on the 25th → `upsert` dated the 26th, archive `[A]`. Line `"   "` with A dated tonight's carry day → archive `[A]`, no upsert.

#### 4.5.6 The care entry and privacy

- The entry is logged with `share: 'me'`, with no dial, because a shown entry carries a timestamp that would read as a bedtime.
- Exception by the person's own choice: when `/lantern` was opened with `item=<careItemId>`, pass the id as `refId`; the engine then applies that item's own share level. If that goal is already ticked today, the retry of 4.1 logs with `refId: 'lantern-hour'`, `share: 'me'`. Someone who made a "Lantern Hour" goal and flagged it as shown has decided this for themselves.
- Lullaby Count inside the hour is its own `breath` entry at `me`. Unknot is logged by Still Water. The soundscape logs nothing here.

### 4.6 Raft Up ceremony [v1]

#### 4.6.1 Ownership

The night key, the hold, the state machine, the Shells, the Pearl, the feed line, the partner notification, the shared pulse and the `asleep` state all belong to `pet-cove-kit` (its section 4.6). This module is presentation plus one extension (4.6.2 step 2). It renders the kit's `PawHold` and never a pad of its own, and it opens no channel for the both-holding signal: it reads `useRaftUp().bothHoldingNow`.

#### 4.6.2 After the hold

`onHeld(res)`:

1. Show the scene for `res.state` (`kelp-solo` → `mine`; `rafted` → `rafted`). When `res.pearl` is true play the Pearl drop.
2. **Asleep until morning.** `setWhereabouts({ state: 'asleep', until: asleepUntil(at) })` where `asleepUntil(atMs)` (pure) is the later of `atMs + RAFT.asleepMinMs` and the next local 05:00 strictly after `atMs`. This only ever extends the kit's default of eight hours (a hold at 20:00 lasts until 05:00, a hold at 01:00 until 09:00). Any care logged later wakes the otter; that is the kit's rule.
   **Staying asleep.** Care logged by Lantern Hour or Lullaby Count belongs to going to sleep. So `logBedtimeCare` (the one function both use) reads `useRaftUp().mine` for tonight first and, when it is true, calls `setWhereabouts({ state: 'asleep', until: asleepUntil(now()) })` again once `logCare` has resolved. The silent auto-close (4.5.4) does this only when it closes **tonight's** record.
3. Store `seen.raftNight = night` in device prefs when the Pearl drop has played.

Reference values (local time): hold at 20:00 → 05:00 next day; 22:30 → 06:30; 01:00 → 09:00; 04:30 → 12:30.

#### 4.6.3 Completing whenever the other arrives

- The screen derives everything from `useRaftUp()`; it keeps no "waiting" state. A `kelp-solo` night that becomes `rafted` is simply a new render; the arrival sequence plays if the screen is mounted, and the Pearl drop plays on the next visit to `/raft` that night if it was not.
- The Pearl drop plays at most once per night per phone (`seen.raftNight`).
- Last night: `lastNight = previous local day of nightKey(now())`. Tandem home uses `useRaftUp(lastNight).state === 'rafted'` for one status line outside the evening window. The ceremony screen itself always shows tonight.
- Nothing on this screen or on home renders a hold time, an elapsed time, or text about a partner who has not held.

#### 4.6.4 The sleeping breath

In `mine` and `rafted` the otters breathe slowly: `breath = breathClock(getPattern('long-ebb'))(performance.now() − mountedAt).lungs`, sampled at 10 Hz and quantised to 0.05. Local clock, purely decorative, off under reduced motion.

---

## 5. Data model

### 5.1 Overview

| Store | Doc id or key | Shared or private | Written by | Write style | Stage |
|---|---|---|---|---|---|
| `pet-rituals.echoes` | `newId()` | shared | recorder (`set`, `del`); follower (`inc ripples`) | plain batch; atomic increment | v1 |
| `pet-rituals.squeezes` | `newId()` | shared | sender (`set`, `del` oldest); recipient (`del` when felt) | plain batch | stage 2 |
| device prefs `pet-rituals.*` | see 5.3 | this device only | this device | `setPref` | v1 |

- **Private documents: none of this module's own.** The line for tomorrow is a private care item owned and stored by `pet-cove-kit` (`mode: 'mine'`).
- **Compare-and-set writes: none.** Nothing here is a claim or a spend. Exactly-once effects (the Raft Up Pearl) are the kit's, by idempotent reward key.
- **Ephemeral channel traffic.** v1: none of its own (the both-holding signal travels on the kit's `pet-cove-kit.paw`). Stage 2: `pet-rituals.duet` (plan messages and breath phase taps) and `pet-rituals.squeeze` (presence pings and squeeze pressure).
- This module reads no other feature's collections and writes none outside its own.

### 5.2 Synced shapes

```ts
// pet-rituals.echoes/<id>
interface EchoDoc {
  v: 1;
  by: MemberId; at: ServerTime;          // `at` is used for ordering only; never rendered
  beats: number[];                       // ms; [in, out, in, out, …]; normalised; even length, 8..60 entries
  totalMs: number; cycles: number;       // sum(beats), beats.length / 2
  input: 'hold' | 'tap';
  note?: string;                         // at most 60 characters
  noteId?: string;                       // id of the chosen chip, when one was used
  ripples?: number;                      // incremented by the follower's "ripple back"
}

// pet-rituals.squeezes/<id>   [stage 2]
interface SqueezeDoc {
  v: 1;
  from: MemberId; to: MemberId; at: ServerTime;   // `at` for ordering only
  pattern: number[];                     // ms; [on, off, on, …]; odd length, 1..15 entries; total at most 6000
}
```

Readers ignore documents whose `v` they do not know and documents that fail validation (`beats` not an even-length array of finite numbers within the clamps of 4.2.2). Size: an echo is at most about 1 KB; at most 5 per member.

### 5.3 Device-local shapes (`@/core/prefs`)

```ts
// 'pet-rituals.lantern'
interface LanternPrefs {
  setupDone: boolean;                               // default false
  items: [LanternItemRef, LanternItemRef, LanternItemRef];   // default ['lights-low', 'screens-down', 'tomorrow-line']
  lightAt: { h: number; m: number } | null;         // default null
  dimScene: boolean;                                // default true
}
type LanternItemRef = { id: string } | { custom: string };   // id from the bank (6.1) or own words (max 40)

// 'pet-rituals.lantern.night'
interface LanternNight {
  night: LocalDay; litAt: ServerTime; endedAt?: ServerTime;
  ticks: [boolean, boolean, boolean];
  line?: { itemId: string; text: string } | { none: true };
  loggedEntryId?: string;
}

// 'pet-rituals.echo'     { input: 'hold' | 'tap'; gentler: boolean }     default { input: 'hold', gentler: false }
// 'pet-rituals.heard'    string[]                    newest 20 echo ids played on this phone
// 'pet-rituals.rippled'  Record<string, LocalDay>    pruned to ids that still exist
// 'pet-rituals.seen'     { raftNight?: LocalDay }
```

Unknown bank ids in stored prefs fall back to the defaults. Because these are device-local, a person with two devices sets Lantern Hour up on each; that is the price of the guarantee that nothing about their evening is synced.

### 5.4 Channel messages [stage 2]

```ts
// 'pet-rituals.duet'
type DuetMsg =
  | { t: 'plan'; patternId: BreathPatternId; seconds: number }
  | { t: 'b'; k: 'in' | 'out'; at: ServerTime };          // breath phase tap; re-sent every 2 s while active
// 'pet-rituals.squeeze'
type SqueezeMsg = { t: 'here' } | { t: 'p'; v: number };   // v 0..1 squeeze pressure, 8 Hz while pressing
```

All best effort; nothing depends on delivery except the flourish.

---

## 6. Content needed

All strings live in `content/*.ts`; all original, gender-neutral, PG, free of the banned words in overview section 7 (a test greps for them), and free of sleep or health claims. The voice is a clever, sleepy otter: short sentences, a little dry.

### 6.1 Lantern checklist bank (14 items)

`LanternItem = { id: string; label: string; hint: string; icon: string; kind: 'tick' | 'line' }`. Exactly one item has `kind: 'line'`. Labels are at most 28 characters, hints at most 60. Tone: small, physical, doable in under two minutes; nothing that assumes a house, a partner in the room, a bath, a faith or a diet. Examples:

| id | label | hint | icon |
|---|---|---|---|
| `lights-low` | Lights low | One lamp is plenty. | 💡 |
| `screens-down` | Screens down | This one can stay. It is only showing you an otter. | 📵 |
| `tomorrow-line` (`line`) | One line for tomorrow | Park it here so it is not circling at 2 am. | 📝 |
| `water-by-bed` | Water within reach | Future-you gets thirsty. | 🥛 |
| `window-air` | A minute of fresh air | Window, door or doorstep. | 🌬️ |
| `clothes-out` | Tomorrow's clothes out | One less decision before breakfast. | 🧦 |
| `slow-stretch` | One slow stretch | Seated counts. Lying down counts double. | 🌙 |
| `kind-word` | One kind word to yourself | Out loud or not. | 🫶 |

The builder writes six more in the same spirit (for example: something warm to drink, phone on its charger across the room, a page of a paper book, tidy one surface, face washed, alarm set once).

### 6.2 Lantern lines

`Record<'lighting' | 'low' | 'out', string[]>`: 6, 4 and 8 lines, picked by a hash of the night key. Examples:

1. `lighting`: "Lantern lit. Nothing else is due tonight."
2. `lighting`: "Half an hour, going nowhere."
3. `low`: "The lantern is low. Sleep when you're sleepy."
4. `out`: "Lanterns out. The Cove has the night shift."
5. `out`: "That was a good slow half hour."
6. `out`: "Tucked in. The kelp will hold."
7. `out`: "Tomorrow has its one line. The rest can wait in the water."

### 6.3 Echo note chips (10)

`{ id: string; text: string }`, each at most 40 characters; said from the recorder to the follower. Examples: "For whenever today gets loud." · "My slow one. Borrow it." · "Before sleep, maybe." · "This is me after tea." · "Breathed this thinking of you." · "No rush on this." · "For the commute." · "A calm one from the sofa."

### 6.4 Breath closing lines (8)

Shown on the done states of echo playback and (stage 2) the live duet. Examples: "Same swell, different hours." · "You kept their pace. They would be chuffed." · "One breath apart is still together." · "That echo has been well used." · "Two otters, one tide." (duet) · "In step, more or less. More, mostly." (duet)

### 6.5 Raft Up ceremony captions

`Record<'open' | 'openVoyage' | 'openEarly' | 'theirs' | 'mine' | 'rafted' | 'arrival', string[]>`, 3 variants each (21 lines), `{my}` and `{their}` filled with otter names. The first variant of each is the one quoted in 3.8. Further examples:

- `open`: "Day's done. {my} has a paw free."
- `theirs`: "{their} is wrapped in kelp, one paw out for you."
- `mine`: "Kelp wrapped. {my} is not going anywhere."
- `rafted`: "Paws held. Drift safely, both of you."
- `arrival`: "{their} found your paw."

No variant mentions time, lateness or a partner who has not held.

### 6.6 Scene descriptions (accessible names)

One sentence per scene state for the scenes this module composes itself: Lantern unlit, lit, low, out; Raft `open`, `theirs`; echo recording; echo playback. Examples: "{my} floats at dusk beside an unlit lantern." · "{my} floats under a lantern that is burning low; two of three small lanterns are lit." · "{their} sleeps wrapped in kelp with one paw out. {my} floats beside them." · "{my} and a soft echo of {their} rise and fall on one swell."

### 6.7 Stage 2 content

Paw squeeze lines (6): "Sent. It keeps until they are back." · "Paws met." · "A squeeze from {their}. Tap to feel it." · "A little longer. Press and hold for a couple of seconds." Live duet lobby lines (4): "One swell, same breath." · "In step."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards

This module calls `rewards.grant` **never**. Everything flows through the Cove engine:

| Moment | What the engine gives (see `pet-cove-kit` 4.1, 4.2, 4.6, 7) |
|---|---|
| Any care entry in 4.1 | Warmth 5 (7 on a gentle day) plus 1 per full minute after the first, at most 10 extra; 2 Shells and 2 Bond XP for the first six entries of my day; a tide day, a Pearl half step and a Tide Pool drop where they apply |
| Raft Up hold | 3 Shells |
| Raft Up by both | exactly 1 Pearl and 10 Bond XP per night |

A duet is not a Pearl source (the overview's list of Pearl sources is closed). Its `together` flag feeds the toast line and, later, the "us" ripple.

### 7.2 Notifications (`notify.partner`, `feature: 'pet-rituals'`)

| Trigger | Kind | Title · body | Link | Key | Stage |
|---|---|---|---|---|---|
| I saved an echo | `gift` | "{myOtter} left you a breath echo" · the note, or "{label}, whenever suits." | `link('pet-rituals', '/breath/echo/<id>')` | `pet-rituals:echo:<me>:<day>` (a second echo the same day replaces the item rather than adding one) | v1 |
| I sent a ripple back | `info` | "{myOtter} breathed along with your echo" | `link('pet-rituals', '/breath')` | `pet-rituals:ripple:<echoId>` | v1 |
| Live invite from the lobby | `nudge` | "{myOtter} is on the swell" · "Fancy a breath together?" | `link('pet-rituals', '/breath/live')` | `pet-rituals:duet-invite` (the platform allows one an hour) | stage 2 |
| I stored a squeeze | `gift` | "A paw squeeze from {myOtter}" · "Tap the paw to feel it." | `link('pet-rituals', '/')` | `pet-rituals:squeeze:<me>` (one item however many wait) | stage 2 |

Cleared with `notify.clear(key)`: the echo item when the follower opens that echo's ready state; the squeeze item when the last waiting squeeze is felt; the duet invite when a duet starts. The kit sends its own Raft Up notification; this module adds none. Lantern Hour never notifies anyone, including me, in v1. Nothing is ever sent about something a partner has not done.

### 7.3 Activity feed

| Moment | Post | Stage |
|---|---|---|
| Live duet finished with both connected at the start | `activity.post({ feature: 'pet-rituals', text: 'breathed on one swell', icon: '🌊', together: true, key: 'pet-rituals:duet:<startAt>' })`, posted by the host | stage 2 |
| Raft Up by both | posted by the kit | v1 |
| Care entries | posted by the engine only at `full` with the category opted in | v1 |

Echoes, ripples, squeezes and Lantern Hour post nothing.

### 7.4 Stats

Only couple moments, recorded once by one phone, so no screen can compare partners on self-care: `stats.record('pet-rituals', { result: 'done', mode: 'echo', vs: 'partner', score: minutes })` by the follower when a partner's echo is finished and counted; stage 2 adds `mode: 'duet'` (host only) and `mode: 'squeeze-met'` (the member whose id sorts first). Minutes from counted breath sessions are what consumers add to the couple total `pet.calm.minutes`. This module renders no stats screen.

---

## 8. Juice and delight

### 8.1 Raft Up

- **Hold.** The kit's pad spreads its toes as the ring fills. While both hold, the otters in the scene lean toward each other and the garland sways on the shared pulse.
- **Kelp wrap** (to `mine`, 1.6 s): two kelp strands rise and cross over the otter, the anchor line drops out of frame with its little tag, three lanterns come up low one after another (120 ms apart), `playOtterCall('hum')`.
- **Raft-up** (to `rafted`, 2.4 s): my otter drifts to the other, paws meet with the otter kit's clasp ripple, the five lanterns light left to right (100 ms apart), then a Pearl loosens from the middle lantern, falls with a slight wobble, lands between the otters with a ring on the water, `sfx.play('pearl')`, `celebrate('pearls')` at low intensity, `playOtterCall('purr')`.
- **Arrival** (from `mine` to `rafted` while mounted): the kelp loosens first (600 ms), then the raft-up sequence with the partner's otter doing the drifting.
- **Night light.** After 20 s the chrome fades; the otters keep the slow sleeping breath.

### 8.2 Lantern Hour

- Lighting: the wick catches with a two-note `sfx.tone` (392 Hz then 523 Hz, 180 ms each, soft), glow blooms over 800 ms, `haptics.light()`.
- Each tick: the matching garland bulb pops alight with a tiny squash, `calmCue('tick')`.
- Parking a line: the text folds into a small paper boat that drifts off the right edge (700 ms).
- The dim is slow enough to be noticed only in hindsight. At `ember` the bulbs breathe faintly.
- "Lanterns out": bulbs go to embers one by one, the otter rolls into `sleep-kelp`, `calmCue('done')`.

### 8.3 Tide Breath

- Recording: the swell follows the thumb with a little lag, like water. Each completed breath leaves a faint ring that drifts back along the surface, so the last few breaths are visible as ripples.
- Keeping an echo: the rings gather into a bubble that floats up and off toward the partner's side; `sfx.play('whoosh')` softly; my otter does `wave`.
- Playback: the echo otter leads by a hair (its `breath` is sampled 80 ms ahead) so it reads as demonstrating. On the last out-breath it turns `face="tender"` toward my otter.
- Ripple back: one ring travels from my otter to the echo; `playOtterCall('coo')`.
- Stage 2: the in-step ring glows warm with `syncStrength`; three matched breaths bring "In step." and both otters' whiskers twitch together.

All sound and haptics go through `@/core/fx`, the calm kit's `calmCue` and the otter kit's calls, so device preferences are honoured. Phones without vibration (all iPhones in a browser) lose nothing essential: every haptic has a visible twin.

---

## 9. Accessibility and settings

### 9.1 Accessibility

- **No gesture is the only way.** Raft Up: the kit's keyboard hold and its `tapToHold` setting, offered on the screen as "Use a tap instead". Echo recording: Tap mode needs no sustained press; both modes work from the keyboard. Checklist rows, reorder controls and chips are real buttons.
- **Reduced motion** (`useReducedMotion()`): scenes are still; the swell moves in four steps per phase instead of continuously and the words cue is forced on (as in the calm kit); lantern dimming uses three fixed looks; ceremony sequences become cross-fades of at most 300 ms; the Pearl appears in place.
- **Screen readers.** Every scene has one text description (6.6, or the otter kit's `describePair`). Phase changes during playback are announced through a polite live region only when the words cue is on, at most once per phase. Lantern ticks announce "Lit" or "Not lit". The wick line is the timer's accessible value. The ceremony announces its caption when the state changes.
- **Never colour alone.** Lit lanterns also change shape (a flame glyph appears); the "new" dot has text; the in-step glow is paired with the line "In step."
- **Text scale to 200%**: cards grow in height; the lit lantern screen scrolls under a fixed footer; no horizontal scroll at 360 px.
- **Touch targets** at least 44 px; the thumb pad is 112 px and the paw pad 148 px; primary actions sit in the thumb zone.
- **Comfort.** `SafetyNote kind="breath"` on every breath ready state. Echoes cannot lead faster than ten breaths a minute (4.2.2) and "Gentler pace" is one switch away. "Finish here" is always available and never commented on.
- **Dark surroundings.** Lantern Hour and Raft Up never flash, never use a white full-screen surface, and keep text at AA contrast against the undimmed UI surfaces.

### 9.2 Settings sheet (from Tandem home)

| Setting | Stored | Default |
|---|---|---|
| "My three things" and lantern time (opens the Lantern setup sheet) | device prefs | 5.3 |
| "Dim the scene as the lantern burns" | device prefs | on |
| "Thumb for echoes": Hold or Tap | device prefs | Hold |
| "Raft Up with a tap" | the kit's `tapToHold` through `useCoveSettings()` | off |
| "My evening starts at" (when Raft Up is offered) | the kit's `eveningHour` through `useCoveSettings()` | 20 |
| Breath cues (sound, vibration, words) | the calm kit's breath prefs | all on |

One fixed line at the bottom: "Lantern Hour stays on this phone. {partnerName} sees nothing about your evenings."

---

## 10. Acceptance checklist

1. `/f/pet-rituals` shows three ritual cards in v1 (no squeeze card, no live card, nothing labelled as upcoming); card order changes inside the evening window.
2. Recording an echo in Hold mode and in Tap mode both produce beats; a press-release glitch shorter than 600 ms does not create a breath; the recording ends by itself after three minutes, after 20 s without input, and when the page is hidden.
3. Finishing before 60 s keeps no echo, shows the gentle line, and still logs a `breath` care entry when 30 s or more were breathed.
4. A kept echo is a document in `pet-rituals.echoes` whose beats are even in length, every cycle at least 6000 ms, total at most 180 000 ms; saving a sixth removes my oldest in the same batch.
5. Playback follows the recorded rhythm: for `[4000, 6000, 3000, 5000]` the phase changes land at 4.0 s, 10.0 s and 13.0 s after the lead-in (within one animation frame), and the session ends at 18.0 s on an out-breath.
6. Pausing playback and resuming restarts the current cycle from its in-breath after a 1500 ms lead-in; a hidden page pauses; a killed page is recovered by `takeLeftover` on the next visit.
7. Finishing a partner's echo logs `kind: 'breath'` with `together: true` and shows `CareToast`; finishing my own echo logs without `together`.
8. The recorder's phone shows nothing that reveals whether an echo was opened or played. After the follower taps "Send a ripple back", the recorder's row reads "{partnerOtter} breathed along with this one." and no time is shown.
9. Solo breath runs the calm kit's pacer, shows the dozing strip only when paired and the partner's otter is not on a voyage, and logs through `toCare`.
10. Lantern Hour: first visit opens setup; exactly three items can be chosen; lighting starts a 30-minute dim whose look matches `lanternPhase` after backgrounding the app for ten minutes; ticks toggle; "Lanterns out" logs one `winddown` entry at share `me` and a second close the same night logs nothing.
11. A lantern left lit is closed silently on the next Tandem visit after 90 minutes, with at most 30 minutes credited and no toast.
12. Parking a line creates one private care item (`module: 'pet-rituals'`, `once`, dated the carry day, morning); the next local day it appears in `useToday()` and as the morning card on Tandem home; ticking it logs a `goal` entry. Closing a Lantern Hour opened with an `item` that is already ticked today still logs one entry. Editing the line the same night updates the same item; writing a new line the next night archives the previous one.
13. Raft Up alone: after the hold the screen shows the kelp-wrap scene with the caption "Wrapped in kelp. Anchored for the night.", no text about the partner, and `useWhereabouts(me)` reads `asleep` until the later of eight hours and 05:00 local, and still does after "Lanterns out" or a Lullaby Count later that evening. In a both-holding finish the pad stays on screen until the result scene appears.
14. Raft Up second: opening `/raft` after the partner held shows their otter wrapped with a paw out and their paw on the pad; my hold produces the raft-up scene with all five lanterns and one Pearl drop.
15. **Two phones.** A records and keeps an echo; within about a second B's Tide Breath menu shows it under "From {A's otter}" with a "new" dot and B's inbox has one gift item. B breathes along and sends a ripple; A's row shows the ripple line. Then A opens `/raft` and holds: A sees the kelp wrap. B opens `/raft`, sees A's paw resting, and holds: both phones show the raft-up scene (A's plays the arrival sequence without any tap), and the couple wallet has gained exactly 1 Pearl for that night.
16. **Two phones, privacy.** A sets a lantern time, lights the lantern, ticks two things and parks the line "Buy stamps". On B's phone no Tandem screen, no Cove screen and no synced collection readable by B contains the lantern time, the ticks or the text "Buy stamps".
17. No screen in the module renders a clock time, date, duration-since or count that describes the partner's actions or absence; the copy test finds none of the banned words.
18. Not paired: solo breath, Lantern Hour, recording (with the "once they join" helper) and a solo Raft Up all work; no partner section renders.
19. Offline: recording, playback of a cached echo, Lantern Hour and a Raft Up hold all complete with optimistic writes; the pending note shows until sync; nothing shows an error.
20. Reduced motion, 200% text and both themes: every screen is usable at 360 px with no horizontal scroll; `node scripts/check.mjs pet-rituals` is clean; `node scripts/play.mjs pet-rituals` passes and its screenshots have been looked at.

---

## 11. Build notes

### 11.1 Size

L. v1 is about 2 800 lines without tests. Stage 2 adds about 900 (live duet 350, paw squeeze 450, small extras 100); if it lands as one piece of work it stays inside this folder and touches no v1 logic file except `App.tsx`, `screens/Home.tsx` and `screens/BreathMenu.tsx`.

### 11.2 Suggested files (`src/features/pet-rituals/`)

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | `defineFeature({ id: 'pet-rituals', title: 'Tandem', tagline: 'Rituals for two, live or in echo', icon: '🤝', load, widget, keywords: ['breath', 'bedtime', 'wind down', 'goodnight', 'paw'], order: 60, needsPartner: false })` | 20 |
| `App.tsx` | route switch, `tool` redirects, `useCovePresence()`, lantern auto-close and carried-item housekeeping on mount | 100 |
| `constants.ts` | the block in section 4 (with the `fast=1` development overrides) | 50 |
| `logic/echo.ts` | `buildBeats`, `normaliseBeats`, `scaleBeats`, `echoClock`, `cycleStartMs`, `isKeepable`, `echoLabel`, `careMinutes`, `validEchoDoc` | 200 |
| `logic/phase.ts` | `phaseDelta`, `inPhase`, `syncStrength`, `stepStreak` (built and tested in v1, used in stage 2) | 50 |
| `logic/lantern.ts` | `lanternPhase`, `isLanternTime`, `shouldLog`, `roundUpTo5`, night-record validity and auto-close decision | 120 |
| `logic/carry.ts` | `carryDay`, `cleanLine`, `planCarry` | 90 |
| `logic/night.ts` | `asleepUntil`, `lastNight`, ceremony scene key from `useRaftUp()` | 50 |
| `data/echoes.ts` | `useEchoes()` (mine, theirs, validated, newest first), `saveEcho`, `deleteEcho`, `rippleBack` | 120 |
| `data/prefs.ts` | typed wrappers over `@/core/prefs` for the keys in 5.3 | 80 |
| `query.ts` · `logic/params.ts` | the one place that reads the query string · `resolveTool`, `parseFrom`, `carry` (pure) | 15 · 60 |
| `content/lantern.ts`, `content/breath.ts`, `content/raft.ts` | sections 6.1 to 6.6 | 200 |
| `components/EchoSwell.tsx` · `ThumbPad.tsx` · `LanternGarland.tsx` · `LanternRow.tsx` · `DozingStrip.tsx` | 3.9 | 190 · 110 · 120 · 70 · 30 |
| `screens/Home.tsx` · `BreathMenu.tsx` · `SoloBreath.tsx` | 3.1 to 3.3, with the settings sheet | 190 · 130 · 90 |
| `screens/EchoRecord.tsx` · `EchoPlay.tsx` | 3.4, 3.5 | 230 · 200 |
| `screens/Lantern.tsx` · `LanternSetup.tsx` · `Lullaby.tsx` | 3.6, 3.7 | 270 · 130 · 50 |
| `screens/Raft.tsx` | 3.8 with the three sequences | 240 |
| `Widget.tsx` | one line and one button, first match: "Raft up" (in window, not held) → "Your lantern is lit" → "An echo from {otter}" → "Tide Breath" | 60 |
| `e2e.play.mjs`, `README.md` | the two-phone script (checklist items 15 and 16, using `fast=1`); what is built, deviations, the stage 2 list | 160 |

### 11.3 Pure units that need unit tests

- **Echo recording**: `buildBeats` (every row of the table in 4.2.2, alternating-kind guard, empty and single-event input), `normaliseBeats` (clamps, six-second floor on every cycle for random input, rounding, truncation at 180 s, idempotence: normalising twice changes nothing), `isKeepable`.
- **Echo playback timing**: `echoClock` (every row of the table in 4.2.3, boundary ownership, negative input, frozen end frame, lungs continuity: the value just before and just after every boundary differs by less than 0.01), `cycleStartMs`, `scaleBeats`.
- **In-phase maths**: `phaseDelta`, `inPhase`, `syncStrength`, `stepStreak` with the reference values in 4.3, including staleness and mismatched kinds.
- **Checklist carry-over**: `carryDay` either side of midnight and either side of 05:00, `cleanLine`, `planCarry` with every reference case in 4.5.5.
- **Lantern**: `lanternPhase` reference values, `isLanternTime` for lantern times before and after midnight, `shouldLog`, the auto-close decision.
- **Night**: `asleepUntil` reference values, `lastNight`.
- **Entry links**: every row of the parameter table in section 3, both forms of `from`, rejected values (absolute URLs, unknown shapes).
- **Squeeze pattern** [stage 2]: `squeezePattern` validity and rounding.
- A copy test that greps `content/*.ts` for the banned words and for digits followed by "am" or "pm" inside any string that contains `{their}` (no partner-time copy).

Time and randomness are passed in; no test touches `Date.now()`.

### 11.4 Build order

Logic and tests first (`echo`, `carry`, `lantern`, `night`, `phase`); then `Raft.tsx` (smallest surface on the kits, proves the kit contract); then Lantern Hour; then echo record and playback; then Home, menu, solo and the widget; then the play script.

### 11.5 Requests to other owners (write the files under `docs/requests/`; work without them meanwhile)

| To | Request | Until then |
|---|---|---|
| nav owner | `useNav()` has no query accessor. File `docs/requests/pet-rituals--nav-query.md` proposing `nav.query` (the journal and loom ask for the same). | `query.ts` wraps wouter's `useSearch` and is the only file touching it. |
| `pet-cove-kit` | When ripples ship, include an `us` template completed by a `breath` entry with `together: true` (the trigger shape needs a `together` condition). | Nothing to do: this module only sets the flag. |
| fx owner | `haptics.pattern(ms: number[])` for stored squeezes [stage 2]. | Repeated `haptics.light()` calls as in 4.4. |
| services owner | A scheduled self-notification (`notify.me` with a delivery time), as Forage also requests, for an optional Lantern Hour reminder [stage 2]. | In-app offer only. |
| ui owner | A scoped night tone for a single screen, if `Screen` has none. | Device theme. |

### 11.6 Risks and open points

- **Three paw rituals.** `meta-rhythm` specifies a daily "Paw Hold" and asks the Cove not to ship a second daily hand-hold; the Cove overview and `pet-cove-kit` specify the nightly Raft Up. This module adds no pad of its own: it presents the kit's `PawHold` and follows whatever the two owners settle. The paw squeeze is held to stage 2 partly for this reason and needs that decision before it is built. The kit also has an unrelated `squeeze()` (the one-tap presence during Low Tide); keep the user-facing name "Paw squeeze" and never shorten it.
- **Night boundary.** The kit's night runs 05:00 to 05:00; `pet-cove` assumed 03:59. This module imports `nightKey` and never computes its own boundary.
- **Vibration.** iPhones do not vibrate from a web page and Android needs a user gesture. Every haptic therefore has a visible twin, and a stored squeeze plays on a tap.
- **Echo scene duplication.** `BreathPacer` plays fixed patterns, so echoes need `EchoSwell`. Keep its geometry identical to the pacer's scene (numbers in 3.9) so they do not drift apart visually; if the calm kit later accepts a custom clock, replace `EchoSwell` with it.
- **Honour system.** Echo and squeeze documents are shared, so a partner's phone technically holds `at` and `updatedAt`. The rule is in the UI: these are never rendered. Anything that must be truly unknowable (Lantern Hour) is not synced at all.
- **Device-local Lantern prefs** do not follow a person to a second device. Accepted for v1.
- **Kit timing.** If `pet-cove-kit` or `pet-calm-kit` is not finished when this is built, build the logic, content and module components against their `types.ts` first, then re-check per the platform working rules.

### 11.7 v1 versus later

**v1 (must-have):** Raft Up ceremony with all four scene states, arrival and the asleep extension; Lantern Hour with setup, dimming, three-item checklist, line carry-over, Lullaby Count, Unknot link and soundscape bar; breath echo recording, playback, heard dots and ripple back; solo breath with the dozing strip; Tandem home, settings sheet and widget; all pure units in 11.3 including the in-phase maths.

**Stage 2 (specified above):** live duet with thumb input and in-step glow (4.3); paw squeeze, live and stored (4.4); an optional Lantern Hour reminder once scheduled self-notifications exist.

**Later ideas (not specified):** thumb input and in-step glow while following an echo; pinning a favourite echo so it is never replaced; a two-person Unknot where one phone reads the prompts for both; lantern lengths of 15 or 45 minutes; a seasonal garland for the ceremony from the goods kit; a gratitude line at lights-out that hands off to Reed Notes.

---

## Changes

Corrected against the kits as built. If you already coded one of these, please adjust it.

- Links: `tool=duet` (sent by Still Water) is handled; `from` also accepts an encoded `/f/…` path (sent by Forage);
  `query.ts`, `resolveTool`, `parseFrom` and `carry` added (3, 11.2, 11.5).
- `buildBeats` step 2: a final out-breath is lengthened only when shorter than **half** the median, which is what the
  reference table showed; its second row now reads `[4500, 5500, 3000, 5000]`, as step 1 gives; the phase before a dropped `in` ends at that `in` (4.2.2). An echo has 8..60 beats.
- `PawHold` stays mounted while `settling`; the kit shows the error toast for a failed hold (3.8).
- Lantern Hour and Lullaby Count no longer wake an otter that is rafted for the night (4.6.2, *Staying asleep*).
- Lullaby Count: `onDone` logs but does not navigate (3.7). Solo breath handles a stored pattern that is not offered (3.3).
- `done-for-today` retries without the item id (4.1, 4.5.6); a full care list keeps the parked text (4.5.5).
- No ripple on a deleted echo; a recovered echo session logs without `together` (4.2.3, 4.2.7).
- Stage 2 duet: `dropTimeoutMs`, `countdown={false}`, pacer keyed by `startAt`, local Done state (4.3).
- Two requests to `pet-cove-kit` removed: the Today order is built and `raftUp()` is documented.
