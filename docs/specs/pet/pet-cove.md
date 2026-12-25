# `pet-cove` — The Float (Cove home)

Kind: feature · Size: L (upper end) · Priority: 1 · Route: `/f/pet-cove`
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`, `pet-world-kit` (plus `@/core/*`). Nothing else.
Collections owned: `pet-cove.cove`, `pet-cove.me`, and (later) `pet-cove.visits`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Numbers are starting values.

Scope tags used below: **[v1]** ships in the first build; **[later]** is fully specified here so it can be
added without changing any data shape, but is not part of the v1 definition of done.

---

## 1. Summary and fantasy

The Float is the patch of kelp where both otters live, drawn as one living scene: real time of day, a real
tide, kelp that gets taller the more days either of you has shown up, and two otters doing whatever they are
actually doing right now (floating, out on a voyage, napping under a blanket, asleep holding paws). Under the
scene, everything you might want today sits within one thumb: your list, three small ripples, a 20-second
check-in, a one-minute breath, the voyage, half a Pearl on the raft, the shared Tide Pool.

It is meaningful for two because it is one home, not two dashboards: your partner's otter is always there and
always content, things they left for you bob up beside your otter, and at night one press of a paw ties the two
of you together. It never shows what your partner has not done, and every single thing on it works alone.

---

## 2. Modes and two-player model

**Model: shared state shown as one scene, fully asynchronous.** There are no turns and no host. Both phones
render the same Cove from the same synced documents; each phone adds private detail about its own owner only.

| Thing on screen | Source | Who can see it |
|---|---|---|
| Kelp height, Tide Pool level, Pearl half, Raft Up state, "Tides together" | `pet-cove-kit` shared docs | both, identical |
| Each otter's whereabouts (home, voyage, resting, asleep, sheltering) | `useWhereabouts(memberId)` | both, as far as the owner allows (the kit filters) |
| Each otter's name, look, stage | `pet-otter-kit` profile | both |
| Sky icon over an otter | kit (see A1 in section 11) | the partner only when shared |
| Warmth, own tide days, days to next stage, traits bars, my Today list, my ripple ticks | kit, mine | **owner only** |
| First-run progress, last visit, morning card seen, wrack state, currents | `pet-cove.me/{memberId}` (private doc) | **owner only**; the partner's client cannot read it |
| Things left for me | `usePocket()` + the welcome parcel | receiver only; the sender never sees "opened" |

Rules that hold on every surface of this module:

1. **Presents, never gaps.** The partner's otter is rendered only from `useWhereabouts(partnerId)` and their
   public profile. This module never calls `useWarmth(partnerId)`, never reads `OtterProfile.tideDays` of the
   partner for display, never shows "last seen", a count of the partner's care, or an empty state about them.
2. **A partner's finished voyage is never shown as "unopened".** If the partner's `voyage.until` has passed,
   their otter is simply drawn at home, content.
3. **Nothing here needs the partner.** Not paired (`usePartner() === null`): the second slot is a spare float
   ring with a little flag; every action still works; partner-only actions show the UI kit's `PartnerGate`.
4. **Partner offline:** nothing changes. All plain writes are optimistic. Three operations need the server
   (founding the Cove, claiming the welcome parcel, Raft Up inside the kit) and each has a stated offline
   behaviour in section 4.
5. **Realtime:** this module sends **no channel messages**. The only live moment on the Float (both holding paws)
   is channel traffic owned by the kit's `PawHold`. A small "both here" wave is derived from presence only.
6. **Presence:** every screen calls `useCovePresence()`, so the partner can learn "in the Cove" and nothing finer.

What the partner is doing while away is never a blocker: their otter idles, sleeps, or is out; your surplus goes
into gifts (`pet-pockets`, wrack finds), never into a lead.

---

## 3. Screens and flows

All screens use the UI kit `Screen` and semantic tokens. Routes are relative to `/f/pet-cove` and every one is
restorable from its URL. Sheets are routes so that reload and deep links work.

| Route | Screen | Scope |
|---|---|---|
| `/` | The Float: scene + Today panel | v1 |
| `/me` | My otter sheet (over the Float) | v1 |
| `/partner` | Partner's otter sheet (over the Float) | v1 |
| `/pocket/:giftId` | Opening something left for me (`giftId` may be `welcome`) | v1 |
| `/map` | Cove map | v1 |
| `/settings` (`?focus=sharing|feed|world|pearls|sound`) | Cove settings | v1 |
| `/low-tide` | Low Tide sheet | v1 |
| `/breathe` (`?from=<module-id>`) | Built-in "three slow breaths" mini | v1 |
| `/first`, `/first/arrive`, `/first/meet`, `/first/tiny`, `/first/off`, `/first/gift` | First run | v1 |
| `/back` | First Paddle return card | v1 |
| `/wrack` | Today's wrack-line find | later |
| `/welcome-back` | Welcome-back current | later |

Entry rule for `/`: if `pet-cove.me/{me}.firstRun.state` is absent or `'new'`, replace to `/first` (or
`/first/arrive` when the Cove was founded by the partner). `'skipped'` and everything else stay on `/`.

### 3.1 The Float (`/`) [v1]

**Purpose:** see both otters and do today's care with one thumb.

**Layout (portrait, 360–430 px):** `Screen title="The Float" tone="cove" padded={false}` with two header
actions: Map (`IconButton label="Cove map"`) and Settings (`IconButton label="Cove settings"`). Body scrolls as
one column: the scene on top, then the Today panel as a rounded card that overlaps the scene's bottom by 20 px.

**Scene box.** Width `W` = container width; height `H = clamp(round(W * 0.92), 320, 400)`.
`FloatBackdrop` fills it with `timeOfDay`, `weather`, `kelp`, `tide` from section 4.1. Positions are
percentages of the box; otter size `S = clamp(round(W * 0.31), 108, 132)`.

| Element | Position (x, y) | Notes |
|---|---|---|
| My otter | 33%, 60% | `facing="right"`, real `<button>` wrapper, opens `/me` |
| Partner's otter | 67%, 60% | `facing="left"`, opens `/partner` |
| Rafted pair | 50%, 60% | `OtterPair scene="raft-up"`, width `round(S * 1.9)`; replaces both otters |
| Float ring (voyage or spare) | the otter's own slot | ring with a small flag in the member colour; caption under it |
| Pearl plank | 50%, 76% | 44 px target; drawn only when `usePearlHalf().waiting !== null` |
| Lee nook (sheltering) | 12%, 58% | otter at `0.85 * S` under a kelp lean-to |
| Caption chip | top-left, 12 px inset | one line of place and weather flavour (section 6.3), `aria-live="polite"` |
| Pocket bulge | badge on my otter, lower-right | shown when the tray has at least one thing |
| Paw dock | bottom centre of the scene | evening only (3.6) |
| Visitor rock | 90%, 57% | later (4.9) |
| Wrack glint | 9%, 80% | later (4.8) |

Tide shifts every otter and ring slot vertically: low `+3%`, mid `0`, high `-3%`.

Under each ring or otter that needs words, a caption pill (max 2 lines, `text-ink` on `bg-surface/85`):

| State | Caption for my otter | Caption for the partner's otter |
|---|---|---|
| voyage, not back | "Out on {label}. Back around {clock}." | same |
| voyage, back (`until <= now()`) | "Back with something for you" (accent pill, tap opens the return) | none (drawn at home) |
| resting | "Resting. Blanket deployed." | same, only when the kit returns `resting` |
| asleep | none | none |
| sheltering | "In the lee for a bit." | same, only when the kit returns `sheltering` |
| spare ring (not paired) | — | "Room on the raft for one more." |

**Interactions**

- Tap my otter: squash, `playOtterCall('chirp')` (unless quiet calls), `haptics.tap()`, go `/me`.
- Tap partner's otter or ring: go `/partner`. Tap the spare ring: sheet with `PartnerGate`.
- Tap the Pearl plank: popover. `waiting === 'mine'`: "Your half is on the raft. It keeps."
  `waiting === 'theirs'`: "Half a Pearl is waiting on the raft. Any small thing today completes it."
- "Both here" wave: when the kit's `usePartnerInCove()` is true (at mount or flipping to
  true), both otters play pose `wave` for 1.6 s. At most once per 10 minutes, session-local. No copy.

**Today panel** (top to bottom; each block is omitted entirely when it has nothing to show):

1. **Card slot** (at most one card, by priority): First Paddle return ("Back from a first paddle" → `/back`)
   › morning card (3.6) › welcome-gift prompt for the founder ("Leave something for your partner" → `/first/gift`,
   dismissible) › "Meet {name} properly" when first run was skipped (→ `/first`, dismissible) › invitation
   (later, 4.10).
2. **Left for you** tray (3.5).
3. **Quick actions**: exactly three chips in a row (3.4).
4. **Today**: `<TodayList compact max={5} showLanes onOpen={openItem} />`. Ticking happens inside the kit
   component and shows the kit's `CareToast`. "All of today" link opens Forage when installed. When
   `useToday()` is empty: one line, "Nothing planned. That's allowed.", and (if `pet-goals` is installed) a
   ghost button "Add one small thing".
5. **Ripples**: three rows from `useRipples()`; lane chip text "For me" / "For you" / "For us", title, a tick
   when `done`. Tap opens `ripple.hint` when present. Footer: "5 Shells each, 10 more for all three."
6. **Together** card: Pearl half line (same copy as the popover; hidden when `waiting === null`),
   `<TidePoolMeter />`, and the line "Tides together: {together}". Tap opens an explainer sheet: "One drop for
   each bit of care, up to three each a day. One pool. No split shown. A quarter carries over."
7. **End of day**: once I have rafted up tonight the panel collapses to "All tucked in. See you on the morning
   tide." with a "Still up?" link that expands blocks 2–6 again.

**States**

- *Loading* (`loading` true, a few ms): draw `FloatBackdrop` at once (it needs no data); otters and panel fade
  in when the cache answers. No spinner, ever, for sync.
- *Offline:* identical from cache. A small "At sea, changes will catch up" line appears in the Together card
  when `useConnection().online === false`.
- *Partner joined but has no otter profile yet:* render `<Otter memberId={partner.id}>` anyway (the kit falls
  back to the identity look); name it with the member's display name; stage `fluff`.
- *Error from a kit call:* `toast("That didn't stick. Try once more?")`; nothing is left half-shown.

### 3.2 My otter sheet (`/me`) [v1]

`Sheet` over the Float. Top: `<Otter memberId={me.id} size={140} animate />`, name in `font-display`, pronouns.

| Row | Content |
|---|---|
| Stage | `StageBadge` + stage name; "{n} tide days to {next stage name}" from `daysToNextStage(profile.tideDays)`; at the last stage: "Keystone. As grown as an otter gets." Sub-line: "Your tide days: {useTides().mine}" |
| Warmth | small meter `now / 90`; line "Warmth: {now}. A Paddle takes 10." When `gentleDay`: a quiet "Gentle day" tag (own phone only) |
| Traits | `<TraitBars traits={profile.traits} />` |
| Duo title | `duoTitle(mine.traits, partner.traits)` title + blurb; hidden when not paired or the partner has no profile |
| Sky | my own sky icon for today when set (A1), with "Only you" / "Sky shared" hint |
| Looking Pool | `ListRow` → `pet-wardrobe` (hidden when not installed) |
| Low Tide | `ListRow` → `/low-tide`; shows "On" when `useLowTide().on` |
| Raft Up now | shown when `!useRaftUp().mine`; opens the paw dock at any hour (for shift workers) |

Empty profile (no name yet): the sheet shows "Meet your otter" button → `/first/meet`.

### 3.3 Partner's otter sheet (`/partner`) [v1]

Shows only what the partner allows. Top: their otter at 140 px with their sky icon if shared.

| Row | Rule |
|---|---|
| Name | otter name, and "{member name}'s otter" |
| Stage | `StageBadge` + stage name only. No tide days, no days to next. |
| Sky | icon + its plain name ("Sparkling", "Still", "Choppy", "Foggy") only when the kit exposes it to me; otherwise the row does not exist (no "not shared" text) |
| Whereabouts | one line from the caption table, or "Home on the Float." |
| Wish | when `useLowTide(partnerId)` is visible with a `wish`, or `useSheltering(partnerId)` is non-null with a `wish`: "They'd like: {wish label}" |
| Duo title | same as on `/me` |
| Send a chirp | → `pet-pockets` (row hidden when not installed) |
| Slip something in their pocket | → `pet-pockets` (row hidden when not installed) |
| Wave | present when paired (section 4.6); hidden while the partner's shared wish is `space` or `nothing`, so a request for quiet is honoured |

Never on this sheet: Warmth, counts, history, online status text, anything about today's care.
Not paired: the route shows `PartnerGate` with "Room on the raft for one more."

### 3.4 Quick actions [v1]

Three chips, each at least 104 px wide and 56 px tall, icon above label, in this order:

| Chip | Label / sub-label | Action |
|---|---|---|
| Fluff-Up | "Fluff-Up" / "20 seconds"; after my own check-in today: tick + "Again?" | `pet-checkin`; chip hidden when not installed |
| Breath | "One-minute breath"; tick after a `breath` entry of mine today | `pet-calm` when installed, else `/breathe` |
| Voyage | by state, below | `pet-voyages`, or `/back` for the First Paddle |

Voyage chip state (pure function `voyageChip`, first match wins):

| Condition (my otter) | Label | Tap |
|---|---|---|
| First Paddle out, `backAt > now()` | "First paddle · back in {m} min" | none (pulse) |
| First Paddle back, not opened | "Back with something for you" (accent) | `/back` |
| `voyage`, `until > now()` | "Out · back {countdown}" | open `pet-voyages` |
| `voyage`, `until <= now()` | "Back with something for you" (accent) | open `pet-voyages` |
| `resting` / `asleep` / `sheltering` | "Resting" / "Asleep" / "In the lee" | go `/me` |
| `home`, `warmth.now >= 10` | "Send {name} off" (primary) | open `pet-voyages` launch |
| `home`, `warmth.now < 10` | "Warmth {now}/10 for a Paddle" | open `pet-voyages` (nothing is locked) |

When `pet-voyages` is not installed the chip shows only the two First Paddle rows and is otherwise hidden; the
row then centres the remaining chips.

### 3.5 Left-for-you tray and opening (`/pocket/:giftId`) [v1]

Tray contents = the welcome parcel (when unclaimed and I am not the founder) followed by `usePocket()` (the kit
caps it at three). Each is a wrapped parcel button (`ItemArt` of the wrap, or a default kelp-tied bundle) with
"From {sender otter name}". An empty tray is not rendered at all.

Opening: full-height sheet; the ribbon unties (600 ms), then `openGift(id)` resolves to the items, shown as
`ItemCard`s with the sender's note (at most 140 characters) in a speech-bubble card. Buttons: "Lovely" (close) and
"Send a happy chirp" (optional thanks, section 4.6). The sender is told nothing unless that button is pressed.
Errors: `OfflineError` → "This one needs a signal to untie. It keeps." and the parcel stays wrapped.

### 3.6 Evening and morning [v1]

**Evening.** From my local evening (section 4.4) a **paw dock** rises at the bottom of the scene:
`<PawHold holdMs={2500} onComplete={onRafted} />` with the caption "Turning in? Hold {name}'s paw."
(on a voyage: "Turning in? Hold the anchor line."). Under it two text links: "Tap instead" (calls `raftUp()`
directly; motor accessibility) and "Not yet" (collapses the dock to a 44 px paw button at the scene's
bottom-right for the rest of this night).

| What happened | My phone | Partner's phone |
|---|---|---|
| I hold, partner has not | My otter wraps in kelp (`sleep-kelp`), one paw out. Text: "Wrapped in kelp. Anchored for the night." No mention of the partner. | Next time they look: my otter asleep in kelp with a paw out, their dock (in their evening) says "Turning in? Hold {name}'s paw." |
| I hold, partner already had | Raft-up scene, `celebrate('pearls')` when `res.pearl`, text: "Rafted up. One Pearl for the two of you." | On next open the scene shows the pair rafted; morning card says so. |
| Both holding at once | The kit's `PawHold` shows the shared pulse; both land on the raft-up scene together. | same |

**Morning.** On the first open between 05:00 and 11:59 local, one card for last night, shown once:

| Last night (`useRaftUp(lastNight)`) | Card |
|---|---|
| `rafted` | "You two rafted up last night. One Pearl, already on the raft." |
| partner did, I did not | "You were anchored. {partner otter} tied a line to {my otter} last night, so nobody drifted." + optional "Wave" |
| I did, partner did not | "Morning. {my otter} slept wrapped in kelp and didn't drift an inch." (partner not mentioned) |
| neither | no card |

### 3.7 Cove map (`/map`) [v1]

`Screen title="Cove map" back`. A two-column grid of illustrated tiles built from `COVE_PLACES`, in the kit's
order, filtered by section 4.5. Each tile: a 4:3 SVG vignette (section 6.6), the place name in `font-display`,
the kit's one-line blurb. Tap: mark the place seen in my private doc, then `nav.open(place.module)`.
A small "new" dot sits on tiles I have never opened from here (own phone only). With one or two places the grid
becomes a single centred column. With none (only this module installed): `EmptyState` "Just the Float for now.
More of the Cove is on its way down the tide."

### 3.8 Cove settings (`/settings`) [v1]

`Screen title="Cove settings" back`. Two groups, labelled so nobody changes a shared thing by accident.

**Just for you**

| Setting | Control | Source | Default |
|---|---|---|---|
| Share defaults, one row per `ShareCategory` (Goals, Fluff-Ups, Journal, Calm, Rituals, Rest) | `<ShareDial>` | `useShareDefault(cat)` | `me` |
| Feed moments, one switch per category: "Post my shared {category} moments to our feed" | `Switch` | `CoveSettings.feedOptIn[cat]` | off |
| My evening starts at | `Select` 16:00 … 23:00 | `useCoveSettings().eveningHour` (mine only; the kit offers Raft Up by the same hour) | 20:00 |
| Quiet calls ("Otters keep their chirps to themselves") | `Switch` | `CoveSettings.quietCalls` | off |

**For both of you** (header note: "Changing these changes them for your partner too.")

| Setting | Control | Source | Default |
|---|---|---|---|
| Hemisphere | `SegmentedControl` North / South | `CoveSettings.hemisphere` | north |
| Cove seasons | `Switch` | `CoveSettings.seasonsOn` | on |
| Pearl spending | `SegmentedControl` "Open" / "Ask first" + one-line explanation of each | `CoveSettings.pearlSpending` | open |
| Show our colours in the Tide Pool | `Switch`, helper "Only shows when you both switch it on." | `CoveSettings.showOurColors` | off |

At the bottom, a plain card "What {partner name} can see": three lines — "Where your otter is, and its name
and look." / "A sky icon, only when you choose 'sky'." / "The things you choose to share in full. Nothing else."

A feed switch is disabled with the hint "Set to 'full' above to use this" while that category's default is not
`full`. Changing Pearl spending sends the partner one inbox note (section 7). Not paired: the "For both of you"
group still works (it applies when the partner arrives).

### 3.9 Low Tide (`/low-tide`) [v1]

`Sheet`. Title "Low Tide". Body: "Rest is part of the tide. No reason needed."

| Control | Behaviour |
|---|---|
| Main switch | `setLowTide({ on })` |
| How long | chips: "Until I say" (default, no `until`), "Just today", "3 days", "A week" → `until` as a `LocalDay` |
| Let {partner} see "resting" | `Switch`, default **off**. Helper off: "{name} just looks cozy." Helper on: "{partner} sees 'resting', never why." |
| What I'd like | 7 chips, only when the switch above is on: "Just listen", "Cheer me on", "Distract me", "A bit of space", "A hug later", "Help with one thing", "Nothing needed" (`WishChip`) |
| Squeeze | button while Low Tide is on: "One squeeze. That counts for today." → `squeeze()` → `CareToast`. Disabled for the rest of the local day after it succeeds (A6). |

Footer line: "Shared targets shrink to fit while you rest."

### 3.10 Built-in breath (`/breathe`) [v1]

A dependency-free mini used by first run and as the Breath chip fallback. My otter floats centre screen
(`pose="breathe"`, `breath` prop driven 0..1). Three cycles of in 4 s, out 6 s (30 s total) with the words
"In…" / "And out…" (words always; `sfx.tone` and `haptics.light()` at each turn when enabled). A "Stop" button is
always visible; a line "Stop any time. Breathe normally if you feel dizzy." sits under the otter. Finishing the
third cycle (or at least 20 s elapsed, then Stop) calls
`logCare({ kind: 'breath', source: 'pet-cove', minutes: 1, tiny: true })`, shows `CareToast`, then goes back
(`?from=` module root if given, else `/`). Stopping earlier logs nothing and says "That was still a breath."

### 3.11 First run (`/first/*`) [v1]

Target: under 60 seconds, four taps minimum. A "Skip for now" text link on every step sets
`firstRun.state = 'skipped'` and goes to `/`.

| Step | Route | What the person sees and does | Budget |
|---|---|---|---|
| 0 (second partner only) | `/first/arrive` | The living scene exactly as it is right now: the founder's otter in its real whereabouts, kelp at its real height. Line: "{founder otter} has been keeping a patch of kelp warm." A wrapped parcel bobs at my float ring; tap → it opens (section 4.7): item, note. Button "Meet your otter". | 10 s |
| 1 | `/first/meet` | My otter surfaces (`surface` → `wave`). If the profile has no name: `TextField label="Name"` prefilled with a suggestion, a shuffle button, pronoun chips (they / she / he / custom). Link "Change the look" opens `OtterCreator compact` in a sheet (optional). If a name already exists: "This is {name}. Already found the best patch of kelp." Button "Hello, {name}". | 15 s |
| 2 | `/first/tiny` | "Pick one tiny thing. Do it now. That's the whole trick." Four cards (section 6.2). Choosing one runs it in place (10–30 s) and then calls `logCare`; the kit's `CareToast` shows the Warmth. If I already have a care entry today or `useTides().mine > 0`: "You've already done a small thing. That counts." and the step is one tap. | 30 s |
| 3 | `/first/off` | "{name} is warm enough for a first paddle." The otter dives and paddles off to the right; a float ring with a flag stays. "Back in about five minutes with something for you." Button "Have a look around" → `/`. | 8 s |
| 3b (founder only, optional) | `/first/gift` | "Leave something by the kelp for your partner." Three keepsakes to pick from, optional note (140 chars), "Leave it" / "Let the neighbours pick". | optional |

The Float after first run shows the map and settings as normal; nothing is locked or drip-fed in v1.

### 3.12 First Paddle return (`/back`) [v1]

Sheet: my otter in `carry` pose, a three-beat micro story (section 6.4), the find as an `ItemCard`, and one
teaching line: "Small things make Warmth. Warmth sends {name} out. That's the Cove." Button "Keep it" grants the
find and closes. If `pet-voyages` is installed, a second line: "A proper Paddle takes 10 Warmth. You have {now}."

### 3.13 Wrack find (`/wrack`) [later] and welcome-back (`/welcome-back`) [later]

Specified in 4.8 and 4.11.

---

## 4. Rules and mechanics

Time: `now()` for every timestamp, `day.today()` for today, local clock from `new Date(now())`. A one-minute
ticker re-evaluates time of day, tide, evening, voyage countdowns and local-day rollover while the Float is open.
All functions named in `code` below are pure and take time and seeds as arguments.

### 4.1 Scene parameters [v1]

| Parameter | Rule |
|---|---|
| `timeOfDay` | `timeOfDay(new Date(now()))` from the world kit (my phone's local time; partners in different time zones see different skies, by design) |
| `tide` | `tideState(date).level`: `low-low` and `low` → `'low'`; `mid` → `'mid'`; `high` → `'high'` |
| `kelp` | `kelpHeight(together) = min(1, 0.12 + 0.88 * sqrt(together / 180))`, rounded to 2 decimals, with `together` from `useTides()`. Only ever grows. Samples: 0 → 0.12, 5 → 0.27, 30 → 0.48, 90 → 0.74, 180+ → 1 |
| `weather` | `weatherFor(day, raftId, season, timeOfDay, moonName, seasonsOn)` below |

`weatherFor`: `r = rng('weather:' + raftId + ':' + day).next()`; pick by cumulative weight:

| Season (`coveSeason`, or "none" when `seasonsOn` is false) | clear | mist | drizzle | snow |
|---|---|---|---|---|
| none | 0.65 | 0.20 | 0.15 | 0 |
| stormlight | 0.40 | 0.20 | 0.25 | 0.15 |
| welling | 0.55 | 0.25 | 0.20 | 0 |
| longlight | 0.75 | 0.15 | 0.10 | 0 |
| gathering | 0.50 | 0.30 | 0.20 | 0 |

Then: if the result is `clear`, `timeOfDay === 'night'` and `moonPhase(date).name === 'new'`, return `glimmer`.
Weather is scenery. It is never derived from anybody's check-in and never shares an icon set with Sky.

### 4.2 Posing the otters [v1]

`sceneModel(input)` returns slots, poses, captions and the text description. Input: both members (or one),
both `Whereabouts`, `nowMs`, time of day, raft state for tonight, presence flag, pocket count, pearl half.

| Whereabouts from the kit | My otter | Partner's otter |
|---|---|---|
| `home` | idle cycle | idle cycle |
| `voyage`, `until > now` | ring with flag + caption | ring with flag + caption |
| `voyage`, `until <= now` | otter, pose `carry`, face `proud`, accent caption | otter, idle cycle, no caption |
| `resting` | pose `nap-blanket`, face `sleepy` | same |
| `asleep` | pose `sleep-kelp`, face `sleepy`; if tonight's raft state is `rafted` and both are asleep, the rafted pair | same |
| `sheltering` | pose `sit`, face `calm`, in the lee nook | same |

Defensive rule: `asleep` is drawn as `home` when my local hour is in 10–15 (a stale flag never puts an otter to
bed at noon).

Idle cycle for `home`: `index = hash32(memberId + ':' + floor(nowMs / 20000)) % cycle.length` so that both
phones show the same pose for the same otter at the same moment.

| Time of day | Pose cycle | Face |
|---|---|---|
| dawn | float, groom, paws-up, float | `content`, or `sleepy` for the first hour |
| day | float, float, paws-up, groom, juggle, float, peek | `content`; `curious` on `peek`; `cheeky` on `juggle` |
| dusk | float, float, paws-up, groom | `calm` |
| night | float, float, float, groom | `sleepy` |

Own-phone extras (never synced): `cheer` + face `delighted` for 2 s after any `CareToast` on this screen;
`wave` for the "both here" moment; `surface` when my voyage flips to back while I am watching.
Reduced motion: the bucket is 60 s and poses cut instead of tweening.

Text description (`describeScene`, used as the scene's accessible name and unit-tested), e.g.:
"Dusk on the Float, low tide, tall kelp. Mossy is floating on their back. Biscuit is out on a paddle, back
around 7:40. Half a Pearl is on the raft."

### 4.3 Today panel, ripples, Pearl half, Tide Pool [v1]

This module displays and links; the kit owns every number.

- Ticking a row calls the kit (`completeCareItem` inside `TodayList`). This module never calls
  `rewards.grant` for care and never posts care to the feed.
- `openItem(item)`: `item.launch` if present, with `item=<item.id>&from=pet-cove` appended to its query (passing
  `onOpen` replaces the kit's own launch, which would have added them; without `item` the exercise cannot tick the
  row), else `nav.open(item.module, '/?item=' + item.id + '&from=pet-cove')`.
- Pearl join animation: when `usePearlHalf().waiting` goes from non-null to `null` while the Float is mounted,
  the two halves click together on the plank once (`sfx.play('pearl')`), then the plank fades.
- Ripple rows render exactly what `useRipples()` returns for me. The kit ships ripples after its v1 and returns `[]`
  until then: render no heading and no empty space. No row ever says who has not done something.

### 4.4 Evening, night and morning [v1]

- `E` = `useCoveSettings().eveningHour` (default 20). `isEvening(hour) = hour >= E || hour < 5`, the kit's own
  window (`useRaftUp().inWindow`). A night runs 05:00 to 05:00 and is named for its evening: `nightKey(now())`.
- Tonight's raft state is `useRaftUp()` with no argument. `lastNight` for the morning card is the `LocalDay` before
  `nightKey(now())`.
- Dock visible ⇔ `isEvening && !raft.mine && raft.state !== 'rafted' && dockDismissedNight !== tonight`, or when
  opened by hand from `/me` at any hour.
- `onRafted(res)`: `res.state === 'rafted'` → raft-up scene (+ Pearl celebration when `res.pearl`); otherwise the
  kelp-wrap scene. Then merge nothing: the kit already wrote the night. Collapse the Today panel (3.1 block 7).
- `OfflineError` or any rejection from the hold: keep the dock, toast "No signal just now. Try the paw again in
  a moment." Never fake a success.
- Morning card: shown when local hour is 5–11, `morningSeenNight !== lastNight`, and the table in 3.6 yields a
  card. Showing it merges `morningSeenNight = lastNight` into my private doc.
- This module grants nothing for Raft Up; the kit does (1 Pearl a night for both).

### 4.5 Map visibility and links [v1]

`visiblePlaces(COVE_PLACES, features)`: keep a place when `place.module !== 'pet-cove'` and the registry has a
feature with that id whose `status !== 'hidden'`. Order is the kit's order.

Every outgoing link goes through `links.ts`, one function per target, each returning `null` when the target
feature is not installed (the caller then renders nothing):

| Link | Call (checked against the sibling specs) |
|---|---|
| Fluff-Up | `nav.open('pet-checkin', '/new?from=pet-cove')` (straight to the 20-second flow) |
| Breath | `nav.open('pet-calm', '/?tool=breath&pattern=even-tide&seconds=60&from=pet-cove')` |
| Voyage launch / status | `nav.open('pet-voyages', '/?from=pet-cove')` |
| Forage / add | `nav.open('pet-goals', '/?from=pet-cove')` / `nav.open('pet-goals', '/new?from=pet-cove')` |
| Looking Pool | `nav.open('pet-wardrobe', '/?from=pet-cove')` |
| Chirp / pocket | `nav.open('pet-pockets', '/?to=chirp&from=pet-cove')` / `'/?to=pocket&from=pet-cove'` |

### 4.6 Wave and thanks [v1]

- **Wave** (partner sheet, anchored morning card, welcome-back): `OtterReaction` with call `chirp` locally, then
  `notify.partner({ feature: 'pet-cove', kind: 'nudge', title: '{my otter} waved from the Float', link:
  link('pet-cove'), key: 'pet-cove:wave:' + me.id + ':' + hourBucket })` where `hourBucket = floor(now() / 3600000)`.
  One per hour: after sending, merge `lastWaveAt`; the button reads "Waved" and is disabled until the bucket
  changes. Stores nothing else, earns nothing.
- **Thanks** after opening a gift: `notify.partner({ feature: 'pet-cove', kind: 'info', title: '{my otter} sent
  a happy chirp about the {item name}', key: 'pet-cove:thanks:' + giftId })`. Once per gift.

### 4.7 First run, founding, welcome parcel, First Paddle [v1]

**State machine** (`firstRun.state` in my private doc; `firstRunReducer` is pure):

```
new ──meet──> met ──tiny──> tiny-done ──launch──> paddling ──(now >= backAt)──> returned ──keep──> done
 └─────────────── skip (from any state before paddling) ──> skipped ──open /first──> (resumes where it was)
```

- **Founding.** Entering `/first` loads `pet-cove.cove/main`. If it does not exist, at step 1's confirm the client
  writes it with `db.set('pet-cove.cove', 'main', { foundedBy: me.id, foundedAt: now(), welcome: null }, { ifRev: 0 })`.
  On success, post the "founded" feed moment (section 7).
  `ConflictError` (the partner got there first): re-read; I am the second partner; show `/first/arrive` next.
  `OfflineError`: carry on as if founder, set `firstRun.foundPending = true`, retry on every Float mount; if the
  doc exists by then and was founded by the partner, the welcome parcel simply appears in my tray.
- **Tiny thing.** `logCare({ kind, source: 'pet-cove', tiny: true, share: 'me' })` with the kind from 6.2. The
  explicit `share: 'me'` means nothing is shared before the person has ever seen a sharing control.
- **First Paddle** is owned by this module, costs no Warmth, and is not a `pet-voyages` voyage (it never appears
  in the scrapbook). Launch, in order: merge `firstRun.paddle = { leftAt: now(), backAt: now() + 300000,
  storyId, findItemId }` and `state = 'paddling'`; then `setWhereabouts({ state: 'voyage', until: backAt, label:
  'a first paddle round the point' })`; then the first-run reward (section 7).
  Skipped when my whereabouts is already `voyage` (a real voyage is out): state goes straight to `done`.
- **Find.** `findItemId = pickUnowned(pool, 'first:' + me.id)` with `pool` = ids of
  `findItems({ kind: 'keepsake', rarity: 'common' })` minus every id in `STARTER_KIT` (the kit hands those to
  everyone, so they would arrive as nothing new; `source: 'starter'` alone leaves only two). Await `goodsReady()`
  first. `null` → `'shells'` (10 Shells instead).
  `storyId = hash32(me.id) % FIRST_PADDLE_STORIES.length`.
- **Return.** When `now() >= backAt`: state `returned`; if my whereabouts is still exactly our voyage (same label
  and `until`), `setWhereabouts({ state: 'home' })`. The return is driven by my private doc, never by
  whereabouts, so another module resetting whereabouts cannot lose it. No expiry: it keeps until opened.
- **Keep** (on `/back`): `db.update` on my private doc sets `paddle.openedAt` (compare-and-set, so two of my
  devices cannot both grant); on success `grantItem(findItemId, { to: me.id, via: 'starter', key: 'cove:first:' + me.id })` or the Shell
  fallback; state `done`. Offline: button shows "Needs a signal. It keeps."
- **Welcome parcel.** The founder may set `welcome = { from: me.id, itemId, note? }` with `db.update` on the cove
  doc while `welcome?.claimedBy` is unset. Candidates: the first three of
  `rng('welcome:' + raftId).shuffle(pool)` (same pool as the find). "Let the neighbours pick", skipping, or never
  visiting the step all end the same way for the receiver: if `welcome` is still `null` when the second partner
  arrives, their client fills in `{ from: 'neighbours', itemId: candidates[0], note: NEIGHBOUR_WELCOME_NOTES[seeded] }`
  in the same compare-and-set as the claim. **The second partner always gets a parcel, and can never tell
  whether the founder skipped.**
- **Claim** (second partner opens `welcome`): `db.update` sets `welcome.claimedBy = me.id`, `claimedAt`; on
  success `grantItem(itemId, { to: me.id, via: 'starter', key: 'cove:welcome', meta: { from: welcome.from } })`, then the "both home"
  Pearl and the "arrived" feed post (section 7). A founder never sees a parcel addressed to themselves.

### 4.8 Wrack-line find [later]

- One find per partner per local day, free, available from the first open of the day once first run is `done`.
  A glint bobs at the left water edge; tap → `/wrack`.
- `wrackFind(day, raftId, memberId, seat, pool, ownedCheck)`:
  `pool = findItems({ source: 'wrack' })` ids; `seat` = my index in `space.members` ordered by `joinedAt` (0 or 1);
  `mine = pool.filter(id => hash32(id + raftId) % 2 === seat)`; `r = rng('wrack:' + raftId + ':' + memberId + ':' + day)`;
  with probability 0.8 draw `pickUnowned(mine, seed)`, else (or when that is `null`) `pickUnowned(pool, seed)`;
  still `null` → a smooth pebble worth 3 Shells. So the two partners' finds differ and each tends to find what
  the other cannot, which is what makes giving worthwhile.
- Sheet: `ItemCard`, one "how it turned up" line (6.5), buttons "Keep it" and "Give it to {partner}" (the second is
  hidden when not paired). Keep: `grantItem(id, { to: me.id, via: 'wrack' })`. Give: `grantItem(id, { to: me.id,
  via: 'wrack', quiet: true })` then `sendGift({ to: partner.id, ownedIds: [owned.id], note, deliver: 'now' })`
  with an optional 140-character note. Either way merge `wrack = { day, how }` into my private doc.
- No stockpile, no counter, no "unopened" state: yesterday's untouched find is simply replaced by today's.

### 4.9 Neighbour visits as Tide Pool tier rewards [later]

- Trigger: `useTidePool().reached` is `t` (1–3) for week `w` and `pet-cove.visits/{w}.{t}` does not exist.
  The observing phone creates it with `ifRev: 0`; a `ConflictError` just means the other phone did.
- `visitFor(raftId, week, tier, neighbours, pool)`: neighbour = `rng('visit:' + raftId + ':' + week + ':' + tier).pick(eligible)`,
  excluding this week's earlier visitors; item: tier 1 none; tier 2 `pickUnowned(findItems({ source: 'tide-pool',
  rarity: 'common' | 'uncommon' }))`; tier 3 `pickUnowned(findItems({ source: 'tide-pool', rarity: 'rare' }))`.
  The creator then calls `grantItem(itemId, { to: 'raft', via: 'tide-pool' })` and merges `ownedId`.
- Recovery: a visit doc older than 2 minutes with an `itemId`, no `ownedId`, and `owns(itemId, 'raft') === false`
  is completed by whichever phone wins a `db.update` setting `claimBy`.
- Presentation: `NeighbourArt` on the visitor rock until the week ends (latest tier's visitor). Tap → a speech
  bubble with one line: `NEIGHBOURS[i].lines.visit` when the world kit has that key, else this module's bank
  (6.5), index `hash32(week + tier) % lines.length`. Tier 2 and 3 add "They left you both something: {item}."
- Pearls for the top tier and any feed post for tiers belong to the kit, not to this module.

### 4.10 Gentle currents [later]

- Per person, private. On a local day when `useTides().todayMine` is true and `currents.lastDay !== today`,
  take the first module in `CURRENT_ORDER` that is installed and not known to me, where "known" means: in
  `seenPlaces`, in `currents.introduced`, or the `source` of any of my care entries in the last 30 days.
  `CURRENT_ORDER`: `pet-goals`, `pet-checkin`, `pet-calm`, `pet-voyages`, `pet-journal`, `pet-market`,
  `pet-wardrobe`, `pet-holt`, `pet-pockets`, `pet-holdfasts`, `pet-rituals`, `pet-loom`, `pet-almanac`.
- Show one invitation card in the Today card slot: the host neighbour's portrait (`pose="wave"`), their line,
  "Paddle over" (opens the place) and "Maybe later". Either tap, or the day ending, records the place in
  `currents.introduced` with today's date. One per tide day, never repeated, never queued up.
- The invited tile on the map wears a small ribbon that day. **Nothing is ever locked**: every tile is tappable
  from the first minute, invitations are only a pointer.
- Hosts (resolved by neighbour name in `NEIGHBOURS`; if not found, the card is signed "A neighbour"): goals
  Dabble · check-in Limpet Row · calm Stilts · voyages Homer · journal Old Sunny · market Marigold · wardrobe
  Quill · holt Lodger · pockets Gust · holdfasts Barnaby · rituals Bramble · loom Madam Tooth · almanac Inkwell.

### 4.11 Welcome-back current [later]

- `awayDays(lastSeenDay, lastOwnCareDay, today)` = `day.diff` from the later of the two to today. The card shows
  on a Float open when that is 3 or more and `welcomeBack.shownDay !== today`. `lastSeenDay` is merged on every
  Float mount when it differs from today (after the check).
- One screen: "The Cove kept your spot." An urchin feast under the Float (my otter `cheer`, face `delighted`,
  snack particles). Up to five "kept for you" lines, in this order, only those that exist: things in my pocket
  ("{n} things left for you" capped at "3"), a voyage that is back, a Pearl half waiting from the partner, the
  kelp ("The kelp grew while you were out." when `together` rose), a Tide Pool carry-over.
  **No day count, no list of anything not done.**
- Bonus: `rewards.grant({ feature: 'pet-cove', reason: 'pet.feast', shells: 10, key: 'pet-cove:feast:' + me.id + ':' + day.weekKey(now()) })`
  (at most once a week).
- One primary button, the single easiest action, from `easiestAction`: Low Tide on → "One squeeze"
  (`squeeze()`); else a due row in `useToday()` whose item has a `tiny` → "The tiny one: {tiny}"
  (`completeCareItem(id, { tiny: true })`); else `pet-checkin` installed → "Fluff-Up, 20 seconds"; else
  "Three slow breaths" (`/breathe`). Secondary: "Just float for a bit" (close).
- The partner is told nothing: no notification, no feed post, no visible marker. A small optional "Wave to
  {partner}" link is the only way anything leaves this phone.

### 4.12 Edge cases

| Case | Behaviour |
|---|---|
| Both partners start first run at the same moment | compare-and-set on `cove/main`; exactly one founder; the other gets the arrival variant on their next step |
| Founder leaves a gift, partner joins weeks later | the parcel keeps; it never expires |
| Care logged elsewhere before first run | step 2 collapses to one tap (3.11) |
| App closed during the First Paddle | on next open the return card is there; no time limit |
| Local day rolls over while the Float is open | the minute ticker re-derives day-keyed things (morning card, wrack, weather) |
| Partners in different time zones | each sees their own time of day, tide phase and weather; shared numbers are identical |
| Two devices for one person | the private doc syncs; one-time grants are guarded by compare-and-set or reward keys |
| A linked module is not installed | its chip, row or tile is not rendered; nothing shows as disabled or "coming soon" |
| Partner's voyage finished but unopened | their otter is drawn at home; I see no badge |
| Kit returns `asleep` at midday | drawn as `home` (4.2) |

---

## 5. Data model

```ts
// pet-cove.cove / 'main'  — shared, one doc per Raft
interface CoveDoc {
  foundedBy: MemberId;
  foundedAt: ServerTime;
  welcome: null | {
    from: MemberId | 'neighbours';
    itemId: ItemId;
    note?: string;                 // <= 140 chars
    claimedBy?: MemberId;
    claimedAt?: ServerTime;
  };
}

// pet-cove.me / {memberId}  — PRIVATE to its author (created and merged with { private: true })
interface MyCoveDoc {
  v: 1;
  firstRun: {
    state: 'new' | 'met' | 'tiny-done' | 'paddling' | 'returned' | 'done' | 'skipped';
    resumeFrom?: 'new' | 'met' | 'tiny-done';      // set when skipped
    foundPending?: boolean;
    tiny?: 'breaths' | 'sip' | 'shoulders' | 'notice';
    paddle?: { leftAt: ServerTime; backAt: ServerTime; storyId: number;
               findItemId: ItemId | 'shells'; openedAt?: ServerTime };
    doneAt?: ServerTime;
  };
  lastSeenDay?: LocalDay;
  morningSeenNight?: LocalDay;
  dockDismissedNight?: LocalDay;
  lastWaveAt?: ServerTime;
  seenPlaces?: Record<string /* ModuleId */, LocalDay>;
  dismissed?: { giftPrompt?: boolean; meetPrompt?: boolean };
  // later
  wrack?: { day: LocalDay; how: 'kept' | 'gifted' };
  welcomeBack?: { shownDay: LocalDay };
  currents?: { introduced: Record<string, LocalDay>; lastDay?: LocalDay };
}

// pet-cove.visits / '{weekKey}.{tier}'  — shared [later]
interface VisitDoc {
  week: string; tier: 1 | 2 | 3; neighbourId: string; at: ServerTime; by: MemberId;
  itemId?: ItemId; ownedId?: string; claimBy?: MemberId;
}
```

| Write | Operation | Needs server |
|---|---|---|
| Create `cove/main` | `db.set(..., { ifRev: 0 })` | yes (compare-and-set) |
| Set or change `welcome` (founder), claim it (second partner) | `db.update` | yes |
| Everything in `me/{id}` except `paddle.openedAt` | `db.merge(..., { private: true })` | no (optimistic, offline-safe) |
| `paddle.openedAt` | `db.update` | yes |
| Create a visit doc [later] | `db.set(..., { ifRev: 0 })`; `claimBy` via `db.update` | yes |

In every `db.update` above, "nothing to do" means returning `cur` unchanged or throwing. Returning `undefined`
**deletes the document** (here: the couple's `cove/main` or my first-run state).

No settings of its own: the evening hour is `CoveSettings.eveningHour` in the kit.
Ephemeral channel traffic from this module: **none**. Presence: only what `useCovePresence()` sets.
Read from kits (never written directly): everything in `pet-cove-kit.*`, `pet-otter-kit.*`, `pet-goods-kit.*`.
This module reads no other feature's collections.

---

## 6. Content needed

All content lives in `content.ts` as typed arrays. Tone: warm, short, lightly witty; an otter who is clever
rather than babyish. Banned words from the overview apply to every string. Templates use `pronounFill` tokens
(`{name}`, `{they}`, `{them}`, `{their}`) and are written **in the past tense with no be-verb directly after
`{they}`**, so they read correctly for every pronoun set.

### 6.1 Otter name suggestions [v1] — 24 names, one or two syllables, no gendered or human-celebrity names

Examples: Mossy, Biscuit, Tumble, Fennel, Pipit, Bobbin, Sorrel, Drizzle, Nib, Clover.

### 6.2 Tiny things [v1] — exactly 4, fixed

| id | Title | Instruction | Runs for | `CareKind` |
|---|---|---|---|---|
| `breaths` | Three slow breaths | the built-in pacer (3.10) | 30 s | `breath` |
| `sip` | A sip of something | "Water, tea, whatever's near. Tap when it's down." | tap | `goal` |
| `shoulders` | Drop your shoulders | "Up to your ears. Hold. And let them fall. Twice." with a 10 s ring; seated is fine | 10 s | `release` |
| `notice` | One nice thing in sight | "Look around. Find one thing you like the look of. Tap when you've got it." | tap | `grounding` |

### 6.3 Scene flavour captions [v1] — 40 lines, keyed `{ timeOfDay?, weather?, tide? }`; the most specific match wins, ties broken by `hash32(day + hour)`

- "First light. The kelp is doing its slow morning stretch." (dawn)
- "Low tide. The rocks are showing off their barnacles." (tide low)
- "High water. Everything floats a little taller." (tide high)
- "Lantern-coloured water. Nobody is in a hurry." (dusk)
- "The water sparkles when stirred, so the otters keep stirring it." (glimmer)
- "Mist on the Float. Sounds carry; so do whispers." (mist)
- "Drizzle on the kelp. Otters are waterproof and a bit smug about it." (drizzle)
- "Snow on the water, melting as it lands." (snow)
- "Midday. Paws up, sun on the pads." (day, clear)

### 6.4 First Paddle micro stories [v1] — 6 stories, 3 beats each, each beat at most 110 characters, last beat contains `{find}`

1. "{name} paddled once round the point, just to see what was there." / "A gull was arguing with a rope. {name}
   stayed well out of it." / "On the way home {they} spotted {find} and tucked it under one arm for you."
2. "{name} followed a ribbon of bubbles to the edge of the kelp." / "The bubbles turned out to be a very small
   crab with a lot to say." / "{name} listened politely, then brought you {find}."
3. "{name} went looking for the exact place where the water turns from green to blue." / "{they} found it,
   lost it, and found it again." / "Somewhere in between, {find} floated past. Now it's yours."

### 6.5 Neighbour lines

- `NEIGHBOUR_WELCOME_NOTES` [v1] — 4 notes for a neighbour-picked welcome parcel. Examples: "Every new neighbour
  gets one. House rule. — Marigold" · "Found this and thought of nobody in particular. Then you arrived. —
  Lodger" · "Delivered with only a small splash. — Gust".
- Visit lines [later] — fallback bank of 24, used when the world kit has no `visit` lines. Examples: "I was
  passing. I am always passing. It's most of what I do." · "Your pool is looking deep this week. I approve of
  deep." · "I brought gossip, but I've mislaid it. Lovely kelp, though." · "Don't mind me. I only came for the
  view and stayed for the float." · "Somebody's been looking after this place. You can tell by the quiet."
- Invitation lines [later] — one per place (13). Examples: Marigold (market): "There's a stall on the tideline
  today. Bring nothing. Browse everything." · Stilts (calm): "I stand very still for a living. I could show
  you the easy version." · Homer (voyages): "I know a way out past the point, and, more to the point, the way
  home." · Quill (wardrobe): "You have a neck. I have scarves. I'm only saying." · Old Sunny (journal): "I've
  a flat rock that's good for thinking on. Borrow it whenever." · Gust (pockets): "I carry things between
  otters. Small things. Mostly dry."
- Wrack "how it turned up" lines [later] — 12. Examples: "Tangled in the kelp, pretending to be kelp." · "Left
  by the tide with no note." · "It was under a shell, which was under another shell." · "Rolled in on the
  third wave. The first two were practising."
- Welcome-back lines [later] — 6. Examples: "While you were out, the urchins moved in under the Float. So. Many.
  Snacks." · "The kelp saved your place. It's very good at that." · "Nothing here ran out. A few things piled up,
  in the good way."

### 6.6 Place vignettes [v1] — one 4:3 SVG per module id, drawn from six shared primitives (water band, rock, kelp frond, plank, lantern bulb, shell) plus one signature shape; unknown ids fall back to a kelp-framed tile with the place's emoji icon

| Module | Signature shape and palette cue |
|---|---|
| `pet-goals` | a foraging basket of shells on a rock; morning gold |
| `pet-checkin` | a ruffled patch of fur-like wavelets and a small mirror pool; soft teal |
| `pet-voyages` | a float ring with a flag heading for an open horizon; bright sky |
| `pet-calm` | a still pool with one widening ring; pale lilac dusk |
| `pet-market` | a driftwood stall with a striped awning on the tideline; coral accent |
| `pet-wardrobe` | a round reflecting pool with a scarf draped on a rock |
| `pet-holt` | a den door under driftwood roots, a lit window |
| `pet-holdfasts` | three kelp stalks of different heights rising from the seabed |
| `pet-pockets` | a kelp-tied bundle tucked under a stone |
| `pet-rituals` | two lantern bulbs side by side on the water at night |
| `pet-journal` | a bed of reeds with one flat writing stone |
| `pet-loom` | a half-woven kelp blanket on a frame |
| `pet-almanac` | an open sketchbook on a rock with a sea star beside it |

### 6.7 Fixed interface copy [v1]

Every string quoted in sections 3 and 4 is final copy. Keep all strings in `strings.ts`.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (all care rewards are granted by `pet-cove-kit`; these are the only grants this module makes):

| Moment | Grant | Idempotency key | Scope |
|---|---|---|---|
| First Paddle launched (first run complete) | 10 Shells, 5 XP, reason `pet.first-run` | `pet-cove:first-run:{memberId}` | v1 |
| Second partner opens the welcome parcel | 1 Pearl, 10 XP, reason `pet.both-home` | `pet-cove:both-home` | v1 |
| First Paddle find fallback (no item available) | 10 Shells, reason `pet.first-find` | `pet-cove:first-find:{memberId}` | v1 |
| Welcome-back feast | 10 Shells, reason `pet.feast` | `pet-cove:feast:{memberId}:{weekKey}` | later |
| Wrack pebble fallback | 3 Shells, reason `pet.wrack` | `pet-cove:wrack:{memberId}:{day}` | later |

**Notifications** (`notify.partner`; all user-initiated, none about anyone's inactivity):

| Trigger | Kind | Title | Key |
|---|---|---|---|
| Wave | `nudge` | "{otter} waved from the Float" | `pet-cove:wave:{from}:{hourBucket}` |
| Thanks for a gift | `info` | "{otter} sent a happy chirp about the {item}" | `pet-cove:thanks:{giftId}` |
| Pearl spending mode changed | `info` | "Pearl spending is now: {Open / Ask first}" | `pet-cove:pearl-mode:{value}:{day}` |

**Activity feed** (world events only; **this module never posts self-care**):

| Moment | Text (predicate) | Key |
|---|---|---|
| Cove founded | "found a patch of kelp to call home" | `pet-cove:founded` |
| Second partner arrived | "arrived in the Cove" (`together: true`) | `pet-cove:arrived:{memberId}` |
| First Paddle find kept | "is back from a first paddle with {item name}" | `pet-cove:first-paddle:{memberId}` |

**Stats:** none. `stats.record` exposes per-member counts to both partners, which would turn "opened the Float"
into a comparison; this module records nothing. Couple-level `pet.*` stats come from the kit.

---

## 8. Juice and delight

- **Water and kelp:** otters bob 3 px on a 4 s sine, half a phase apart; kelp fronds sway; a slow shimmer band
  on the water. Time of day cross-fades over 2 s when the bucket changes while the screen is open.
- **Tap an otter:** 120 ms squash-and-stretch, a chirp, a light haptic.
- **Paddling off (first run):** pose `dive` for 400 ms, then the otter slides right 120% of the scene width over
  1.6 s ease-in with a V-shaped wake (`createParticles`), `sfx.play('splash')`. The float ring pops up with a
  small flag flutter.
- **Return:** pose `surface` with a ring of droplets, then `carry`; `sfx.play('splash')` then `playOtterCall('chuckle')`.
- **Pearl half:** the half glows with a 2 s pulse. Completion: both halves slide together, `sfx.play('pearl')`,
  one soft flash; from the kit's toast the wallet number ticks up.
- **Raft Up:** the scene dims to night-lantern tones, paws meet with a tiny sparkle, `playOtterCall('purr')`,
  `haptics.success()`; `celebrate('pearls')` only when a Pearl dropped. Solo: a kelp strand wraps round the otter
  in two loops, `playOtterCall('hum')`.
- **Both here:** the two otters turn and wave at each other, once.
- **Parcel:** ribbon unties, the wrap falls open like a shell, the item rises with `floatText` of its name.
- **Later:** neighbours hop onto the visitor rock with a small squash; the wrack glint winks every 6 s; the
  feast scatters snack particles and the otter does a full back-roll.
- Otter cameos: neighbours on the rock; Fizz the nudibranch on the exposed rock during a low-low tide window
  (later, decorative only).
- All sound and haptics go through `@/core/fx` and `playOtterCall`; `quietCalls` mutes otter calls in this
  module without touching device sound preferences.

---

## 9. Accessibility and settings

- The scene is a labelled group whose accessible name is `describeScene()`; each otter, ring, plank and dock
  control is a real `<button>` with its own label ("Mossy, floating. Open details.").
- Reduced motion (`useReducedMotion()`): no bob, sway, wake or pose tweening; the paddle-off and return become
  cross-fades; idle poses change every 60 s; celebrations become a still badge.
- Press-and-hold has a tap alternative ("Tap instead") at the dock. The breath mini always shows words; sound
  and haptic cues are optional and independent; "Stop" is always visible.
- Nothing depends on colour alone: lanes are labelled, the Pearl half has text, sky icons are distinct shapes
  with names, the member flag on a ring is paired with the otter's name in the caption.
- Touch targets at least 44 px, including the plank, the collapsed paw button and both text links under the dock.
- Text scales to 200%: captions wrap to two lines, quick-action chips stack vertically below 320 px of
  available width, the Today panel is ordinary scrolling content.
- Screen readers: the caption chip is a polite live region; arrivals ("Biscuit is back from a paddle") are
  announced once.
- Both themes: the backdrop already carries the time of day; panel and sheets use semantic tokens only.
- Settings owned here are listed in 3.8 and 3.9. Privacy-protective defaults throughout: share defaults `me`,
  feed switches off, Low Tide not visible, colours off.

---

## 10. Acceptance checklist

v1:

1. `/f/pet-cove` paints the backdrop immediately and both otters from cache with no spinner; with the network
   off after one prior load it still paints fully and shows the "At sea" line.
2. Time of day, tide and weather match `timeOfDay`, `tideState` and `weatherFor` for the device clock; kelp height
   equals `kelpHeight(together)` and never decreases across a session.
3. Each otter's pose follows the table in 4.2 for all five whereabouts states; a partner's finished voyage
   shows them at home with no badge.
4. My sheet shows stage, days to next, Warmth, traits, duo title, Looking Pool and Low Tide links; the partner
   sheet shows only name, stage, shared sky, whereabouts, wish and shortcuts, and no Warmth, counts or history.
5. Not paired: one otter plus a spare ring; every screen works; partner actions show `PartnerGate`.
6. Today panel shows me and us lanes, the ripples the kit returns (none until it ships them), three quick actions, the Pearl half line only when a half
   is waiting, the Tide Pool meter and "Tides together".
7. Ticking a Today row on the Float shows the kit's toast and the row is done in Forage too (integration check). A
   launch row opens its exercise with `item` and `from`, and is ticked on return.
8. Quick actions hide when their target module is absent; the Breath chip falls back to `/breathe`, which logs
   exactly one `breath` care entry after 20 s or more and none before.
9. Voyage chip shows each of its seven states correctly, including the First Paddle countdown and return.
10. First run finishes in under 60 seconds with four taps; it logs one private (`share: 'me'`) care entry, sets
    whereabouts to a 5-minute voyage, and grants 10 Shells once.
11. After five minutes the return card appears (also after closing and reopening); "Keep it" grants exactly one
    item even with two devices.
12. From my local evening the paw dock appears; holding (or "Tap instead") gives the kelp-wrap scene alone and
    the raft-up scene with exactly one Pearl when both have held; the Today panel then collapses to "All tucked in".
13. The morning card shows "You were anchored" only to the partner who did not hold when the other did, shows
    nothing about the partner to the one who held alone, and shows at most once per night.
14. The tray lists the welcome parcel and pocket gifts; opening shows item and note; the sender's phone shows
    nothing unless "Send a happy chirp" is tapped.
15. The map shows only installed, non-hidden modules from `COVE_PLACES`, never this module, never a disabled tile.
16. Settings: share dials, feed switches (disabled unless that default is `full`), evening hour, quiet calls,
    hemisphere, seasons, Pearl spending and colours all persist; shared ones appear on the partner's phone within
    about a second; changing Pearl spending sends one inbox note.
17. Low Tide: switching on naps my otter under a blanket on my phone; the partner sees `resting` only when the
    visibility switch is on; Squeeze logs once per local day.
18. No `activity.post`, `stats.record` or `rewards.grant` call in this module is triggered by a care entry.
19. **Two-phone scenario** (`e2e.play.mjs`): A opens the Float, runs first run (names the otter, picks "A sip of
    something", watches the paddle-off), leaves a keepsake with a note. B opens: sees the arrival scene with A's
    float ring out on a paddle, opens the parcel (item and note visible), meets their otter, does three slow
    breaths, paddles off. The shared wallet shows two Pearls on both phones: one from "both home", one from the
    completed Pearl half.
    A's Float now shows two rings; A's partner sheet shows B's otter name and stage and no numbers. With
    `?clock=21:30`, A holds the paw (kelp wrap), then B holds (both phones show the raft-up scene, one Pearl).
    With `?clock=07:30` on a fresh night where only A held, B sees "You were anchored".
20. No horizontal scroll at 360 px; both themes; reduced motion verified; no console errors; only `/api` requests.

Later (checked when those parts ship): one wrack find per person per day, different per partner, keep or give;
a neighbour appears for each Tide Pool tier with exactly one item granted for tiers 2 and 3; one invitation per
tide day with nothing locked; welcome-back shows after three days away with no day count and no signal to the
partner.

---

## 11. Build notes

**Size.** L, upper end: about 2,800 lines of code for v1 plus tests and content; the four later mechanics add
about 700.

**Suggested files** (`src/features/pet-cove/`):

| File | Holds | ~Lines |
|---|---|---|
| `feature.ts` | manifest: id `pet-cove`, title "The Cove", tagline "Both otters, today's care, one thumb", icon 🦦, `order: 1`, `needsPartner: false`, `widget` | 20 |
| `Widget.tsx` | `<CovePeek variant="card" onOpen={() => nav.open('pet-cove')} />` | 15 |
| `App.tsx` | route table, entry redirect, `useCovePresence()` | 120 |
| `state.ts` | `useCoveDoc`, `useMyCove`, merge helpers, minute ticker, dev clock | 180 |
| `scene/sceneModel.ts` | `kelpHeight`, `weatherFor`, `sceneModel`, `describeScene`, `hash32` | 220 |
| `scene/Scene.tsx` | backdrop, slots, rings, plank, captions, dock mount | 300 |
| `FloatScreen.tsx`, `TodayPanel.tsx`, `QuickActions.tsx` | 3.1, 3.4 | 520 |
| `OtterSheets.tsx` | 3.2, 3.3, wave | 230 |
| `PocketTray.tsx` | 3.5 | 150 |
| `night.ts`, `RaftDock.tsx`, `MorningCard.tsx` | 4.4, 3.6 | 220 |
| `MapScreen.tsx`, `placeArt.tsx` | 3.7, 6.6 | 280 |
| `SettingsScreen.tsx`, `LowTideSheet.tsx` | 3.8, 3.9 | 330 |
| `first/firstRun.ts`, `first/FirstRun.tsx`, `first/Back.tsx`, `Breathe.tsx` | 4.7, 3.10–3.12 | 520 |
| `links.ts`, `strings.ts`, `content.ts` | 4.5, copy, section 6 | 300 |
| `e2e.play.mjs`, `README.md` | scenario 19; deviations and the later list | 150 |
| later: `later/wrack.ts`, `later/visits.ts`, `later/currents.ts`, `later/welcomeBack.ts` + screens | 4.8–4.11 | 700 |

**Pure units that need tests:** `kelpHeight` (monotone, bounds), `weatherFor` (weights sum, seasons off, glimmer
rule, same seed same answer), `sceneModel` (every whereabouts for both seats, stale voyage, stale asleep, rafted,
not paired), `describeScene`, `isEvening` / `lastNight` / `morningCard`, `voyageChip` (seven states),
`firstRunReducer` (every transition, skip and resume, existing care, real voyage already out), `visiblePlaces`,
`hash32` idle pose stability; later: `wrackFind` (differs per seat, never an owned item, pebble fallback),
`visitFor`, `nextCurrent`, `awayDays`, `easiestAction`.

**Dev clock.** In dev builds only (`import.meta.env.DEV`), `?clock=HH:MM` overrides the local clock used by the
scene and evening logic so the two-phone run can reach evening and morning. It is ignored in production.

**Kit contract, settled** (the kits' code is the reference):

| # | Fact |
|---|---|
| A1 | `useSky(memberId): SkyIcon \| undefined`; `undefined` when not set today or not shared with me |
| A2 | `useWhereabouts(partnerId)` already hides `resting` and `sheltering` the partner has not shared |
| A3 | `useWarmth().now` is the spendable amount |
| A4 | `nightKey(at)` is the local day of `at − 5 h`; `useRaftUp()` with no argument resolves tonight |
| A5 | `PawHold` performs `raftUp()` itself and reports through `onComplete`; do not call it again |
| A6 | Squeeze care entries have `refId === 'squeeze'` |
| A7 | `grantItem` accepts `via: 'starter'`, a string `meta.from` and an idempotency `key` |
| A8 | `<Otter memberId>` draws a provisional otter when no profile doc exists |
| A9 | `pet-voyages` reads its own dock, not whereabouts, so a First Paddle never blocks a real voyage; a real launch simply replaces the whereabouts (4.7 already copes) |

**Risks and open points**

- **Raft Up ownership.** The meta overview proposes a daily paw-hold of its own. This module uses only
  `pet-cove-kit`'s `PawHold` and `useRaftUp`; whichever way the two domains settle it, the kit adapts and this
  module does not render a second pad.
- **Name clash.** The shell may call the app home "Float". The manifest title is therefore "The Cove"; "The
  Float" is the in-screen title of the scene.
- **Scene performance.** Two animated SVG otters, a backdrop and particles: animate transforms only, pause the
  minute ticker and all loops when the page is hidden, and keep particles on a single canvas layer.
- **Hidden-by-honour data.** `cove/main.welcome` is a shared doc; the surprise holds because the receiver has
  not arrived yet. Nothing sensitive is in it.
- **Shared wallet.** PLATFORM gives the couple one wallet, so the feast and first-run Shells land in it with no
  attribution, which is exactly the "no notice to the partner" behaviour wanted.

**v1 versus later**

- **v1:** scene, both otter sheets, Today panel, quick actions, Pearl half, tray and opening, Raft Up dock and
  morning card, map, settings, Low Tide sheet, built-in breath, first run with founding, welcome parcel and
  First Paddle, wave and thanks, widget.
- **Later, in this order:** welcome-back current; wrack-line find; neighbour visits for Tide Pool tiers; gentle
  currents; then smaller delights (duo idle animations from the duo title, "sit nearby" for a sheltering partner
  using presence, Fizz at low-low tide, editing the welcome parcel after first run).
- **Never:** any display of the partner's care counts, last-seen times or unfinished things; any timer that
  needs both; any state in which an otter looks unwell.

---

## Changes

Corrected against the kits and sibling specs as they stand. If you already coded one of these, please adjust it.

- Fluff-Up opens `/new?from=pet-cove` (4.5; `links.ts` still has the root).
- `openItem` appends `item` and `from` to a launch link (4.3).
- Evening default 20:00 from `useCoveSettings().eveningHour`; nights end at 05:00 (3.6, 3.8, 4.4; `night.ts` already
  matches).
- First Paddle and welcome parcel pool is common keepsakes minus `STARTER_KIT`; grants carry a `key` (4.7).
- `usePartnerInCove()` for "Both here"; `useSky` returns the icon itself; ripples render nothing for now.
