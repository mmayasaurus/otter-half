# `us-ripples` — Ripples & Skies

Feature · size **L** (top of the band) · priority 1 · depends on `us-common-kit` (plus `@/core/*`).
Binding context: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/us/_overview.md`. Where this spec names a kit
or platform signature, the owner's `index.ts` / `docs/api/*.md` wins; keep the behaviour, rename to match.

Manifest: `id: 'us-ripples'`, `title: 'Ripples'`, `tagline: 'Tiny hellos, long squeezes'`, `icon: '🌊'`,
`order: 12`, `needsPartner: false`, `widget: () => import('./Widget')`, keywords
`['ping', 'thinking of you', 'hug', 'mood', 'sky', 'squeeze', 'win', 'good news']`.

---

## 1. Summary and fantasy

Ripples & Skies is the cheapest possible way to reach for your partner and the cheapest possible way to turn
toward a reach. One tap sends a ripple across the water ("thinking of you", "need a hug", "look at this"); one tap
answers it; a win of any size gets cheered instead of thumbs-upped; a held paw pad makes two phones pulse together;
and a little weather over your otter says how you are and what would help. Nothing here is counted against anyone:
there are no read receipts, no unanswered tallies and no mood history. The fantasy is two otters floating within
reach of each other all day, even when the people are busy, apart or asleep.

Four parts, one module:

| Part | What it is | Ocean name |
|---|---|---|
| Bids | One-tap ripples and one-tap answers | **Ripples** |
| Share a win | A win, an immediate self-celebration, a curious cheer from the partner, a shelf | **Good Tide** |
| Synced touch | Both hold a paw pad; phones pulse together; async paw prints | **Squeeze** |
| Status | Deliberate, expiring weather with one "what would help" tag and proud solo time | **Skies**, **Open Water** |

---

## 2. Modes and two-player model

Model: **async bid and answer by default; realtime whenever presence shows both partners online.** All durable
state is in synced documents, so either phone resumes anything after a reload. Realtime only adds liveliness.

| Part | Both online | Partner away (offline, busy, asleep) | Me offline |
|---|---|---|---|
| Ripples | Ripple doc reaches the partner in about a second; if they are in the app the platform toast shows it; on the Pond both phones animate. The answer comes back the same way and both otters perform it on the sender's Pond. | Ripple waits as a gift. Live for 24 h; if never seen it arrives once inside a "drifted in while you were away" bundle (kept 7 days). Sender's own otter reacts at once, so sending never meets silence. | Send works (optimistic, queued, "will sync" icon). Photos need a connection (the composer keeps the photo and enables Send on reconnect). |
| Good Tide | Partner gets the win as a gift; their cheer plays live on both phones (channel + doc). | Sharer's otter celebrates immediately. The win sits on the shelf and in the partner's "For you" list with no expiry. | Share works offline; celebration is local. |
| Squeeze | Both hold: linked within a second, three synced beats, complete. | Hold alone 2 s to warm a **paw print** (max 3 stored per sender). Partner presses it later to complete the hold alone. | Live squeeze unavailable (pad explains); leaving and pressing prints works offline. |
| Skies | Partner's `SkyBadge` and the Pond update live. | Sky is simply there when they next look; expires at the setter's next 04:00. | Works (optimistic). |

Not paired yet (`usePartner() === null`): the Pond opens with one otter; **My sky**, the custom-ripple designer,
settings and the (empty) trophy shelf work. Sending a ripple, sharing a win and Squeeze render `PartnerGate`.

Never shown to either partner: seen or read state, "last seen", how long something has gone unanswered, any count
of unanswered things, any sky history. A partner's presence is shown only positively ("here now" glow); absence
is drawn as the ordinary floating otter with no label.

### Two-phone timeline for the core loop

| Step | Phone A (Ari) | Phone B (Sam) |
|---|---|---|
| 1 | Taps **Thinking of you**. Own otter does the float-heart animation; a ring travels toward Sam's otter; toast "Sent. A thought is floating over." with **Take back**. | (elsewhere in the app) platform toast "Ari sent a ripple: Thinking of you". |
| 2 | Bubble appears in **Out on the water**. No "seen" indicator ever appears. | Opens the Pond: Ari's otter plays float-heart, card "Ari is thinking of you." with five answer chips. |
| 3 | Bubble gains a wave badge; both otters wave; `sfx 'pop'`, light haptic. | Taps **Wave back**: both otters wave; chips collapse to "You waved back". |
| 4 | 24 h after step 1 the bubble and the card are gone on both phones. | |

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL). The common kit links every `UsRef` as
`/f/us-ripples/<kind>/<id>`, so every kind in 5.8 has a route here, including the kinds used only as reward keys.
Any unknown path redirects to `/`.

| Route | Screen |
|---|---|
| `/` | Pond (home) |
| `/ripple/:id` | Ripple detail (notification and `UsRef` target) |
| `/look` | Pond with the Look composer sheet open |
| `/custom/:slot` | Pond with the custom-ripple designer sheet open (`slot` = `1` or `2`) |
| `/sky` (alias `/sky/mine`) | Pond with the My Sky sheet open — the deep link every other surface uses |
| `/win/new`, `/win/:id`, `/wins` | Good Tide composer, win detail, trophy shelf |
| `/squeeze` (aliases `/squeeze/now`, `/squeeze-day/:day`, `/squeeze-milestone/:n`), `/print/:id` | Squeeze; Squeeze in print mode with that print selected |
| `/settings` | Pond with the settings sheet open |

Every sheet closes with `nav.back()`.

### 3.1 Pond (`/`)

Purpose: see both otters and skies, receive, send, in one thumb reach.

Top to bottom at 360 px:

1. `Screen title="Ripples"`, actions: `IconButton label="Trophy shelf"` (`/wins`), `IconButton label="Settings"`.
2. **Pond strip** (148 px tall, full width, water band with two soft wave lines). My otter left facing right,
   partner's otter right facing left (`OtterAvatar`, 72 px), a `SkyBadge size="md"` above each.
   - Tap my otter or my badge → `/sky`. Tap the partner's otter → sends a live **poke** (4.6). Tap the partner's
     badge → expands the partner-sky card (item 3).
   - Partner online (`usePresence().online`): a soft glow ring under their otter and a gentle bob. Not online: the
     same otter, no glow, no label, no timestamp.
   - Ripple rings, answer animations and pokes are drawn inside this strip.
3. **Partner-sky card** (only while `useSky(partner.id)` is non-null): one line, for example
   "Sam's sky: drizzly · a listening ear would help", the note in quotes if any, an Open Water line if active
   ("On Open Water: deep in my hobby · back around 18:00"), and a **Ways to turn toward** row: the care reply for
   their help tag (4.9), then **Squeeze**. Collapsed by default to the first line; tap to expand.
4. **For you** (rendered only when it has items; no heading count, no badge numbers), newest first:
   paw prints for me → live received ripples not yet answered → unopened wins and unseen win replies → answered
   live ripples (compact, dimmed) → the drifted bundle card. Shows at most 6 rows, then a "Show earlier" text
   button with no number.
5. **Palette**: 3-column grid, tiles ≥ 104 × 84 px, emoji 28 px over a two-line label.
   Order: Thinking of you, Look at this, Need a hug, Tell me something good, Bored, Proud of you, Miss you,
   Good morning, Goodnight, custom 1, custom 2, **My sky**. An empty custom slot shows a dashed tile "Design one".
   Long-press (or the tile's "…" at 200 % text) on a custom tile opens the designer.
   Under the grid, one quiet hint line when relevant (4.3): "Sam asked for space. Ripples will be there when they
   surface."
6. **Out on the water**: horizontal strip of my live sent ripples as 48 px bubbles (emoji; answer emoji as a
   corner badge once answered; a small clock glyph while scheduled). Tap → `/ripple/:id`. Hidden when empty.
7. Sticky footer (`Screen footer`): two buttons side by side, **Squeeze** (primary, paw icon) and
   **Share a win** (accent, trophy icon).

Sending from a tile: one tap sends immediately (rules in 4.2), plays the kind's animation on my otter, shows a
toast for 8 s: "{sender line} · **Take back** · **Add a few words**". "Add a few words" opens a one-field prompt
(≤ 80 chars) that patches `note`. **Look at this** opens `/look` instead; **My sky** opens `/sky`.

States. First ever visit: hint line under the palette "Tap one. Your otter will carry it over." Loading: a
148 px `Skeleton` for the strip only (cache reads take milliseconds; never a spinner for sync). Offline: tiles stay
enabled; sent bubbles show `SyncWave pending`. Not paired: strip shows one otter and an invite line; palette tiles
other than **My sky** and the custom designer open `PartnerGate`.

### 3.2 Ripple card and detail (`/ripple/:id`)

The same `RippleCard` component is used in **For you** and as the body of the detail screen.

Receiver view: partner's `OtterAvatar` (56 px) playing the kind's animation once on first show (4.5), the receiver
line ("Sam could use a hug."), the note if any, the photo if any (tap → full-screen viewer with pinch-zoom off,
just fit-to-screen and a close button), then **answer chips** in the kind's order (4.4). After answering: the chips
collapse to "You waved back" plus a ghost **Tell me more** link (opens Chat without changing the answer).
For a Look ripple: a ghost **Keep this photo** button (4.2).

Sender view: what I sent, one status line, and the answer when it exists.

| Situation | Status line (sender) |
|---|---|
| Live, no answer | "Out on the water." |
| Scheduled | "Arrives with Sam's morning." / "Arrives with Sam's evening." |
| Answered | "Sam waved back." (per-answer line, 6.2) |

Sender actions: **Take back** (only while unanswered), **Add a few words** / edit note (only while unanswered).

Unknown id, taken back, or drifted: `EmptyState icon="🌊" title="This ripple has drifted off"` with a
**Back to the pond** action.

### 3.3 Look composer (sheet, `/look`)

A file input (`accept="image/*"`, camera or library) opens at once. Then: preview (max 240 px tall), caption field
(≤ 80, optional, placeholder "What am I looking at?"), **Send** (primary). Upload with
`blobs.upload(file, { maxEdge: 1600 })`, then write the ripple. While uploading: button `loading`. Upload error:
toast "That photo didn't make it. Try again?" and the composer stays filled. Offline: the composer still accepts a
photo; **Send** reads "Sends when you're back online" and fires automatically on reconnect while the sheet is open.
Cancel removes nothing (no blob exists until Send).

### 3.4 Custom ripple designer (sheet, `/custom/:slot`)

The couple owns two shared slots. Fields: `EmojiPicker` (one emoji), label `TextField` (1–24 chars), animation
`SegmentedControl` over six presets (wave, hearts, sparkle, roll, bounce, splash) with a live preview on my otter,
and a rotating placeholder idea (6.5). **Save** (enabled when emoji and label are set) and **Clear slot**
(`confirmDialog`). Footer line: "You both see and use these." Editing never changes ripples already sent
(label, emoji and animation are snapshotted into each ripple).

### 3.5 My Sky sheet (`/sky`)

Purpose: set, change or clear my sky in two taps. Reachable from the Pond tile, my otter, the home `Widget`, and
from anywhere via `nav.open('us-ripples', '/sky')` (request to the common kit: own-member `SkyBadge` taps open it).

1. Title "Your sky", subtitle "Clears itself around 4 in the morning. No history is kept."
2. **Weather**: 4 × 2 grid of eight tiles (glyph, name, four-word gloss; 6.3). Single-select, required.
3. **What would help?** (optional): seven `Chip`s, single-select; tapping the selected chip clears it.
4. **A few words** (optional): `TextField`, ≤ 60 chars (the kit's limit).
5. **Open Water** `Switch` "I'm off doing my own thing". When on: label presets as chips plus a free field
   (≤ 30 chars), and **Back around** chips: "no time", "+1 h", "+2 h", "+4 h", "this evening" (20:00), "late"
   (23:30), "pick a time" (native time input). Options that are in the past or after the sky's expiry are hidden.
   With a return time chosen, one helper line: "Your sky clears when you're back."
6. **Tell {partner}** `Switch`: defaults on when a help tag is chosen, off otherwise; recomputed when the tag
   changes until the user touches the switch.
7. Sticky footer: **Set sky** (primary; disabled until a weather is chosen) and, when a sky is active,
   **Clear sky** (ghost).

Opening the sheet with an active sky prefills everything. Saving closes the sheet and plays a short weather
change over my otter on the Pond. There is no list of past skies anywhere.

### 3.6 Good Tide composer (`/win/new`)

`Screen title="Share a win"`. `TextArea` (required, 1–280 chars, autofocus, placeholder rotates through 6.6
examples), size `SegmentedControl`: **Minnow** (small) · **Dolphin** (solid) · **Whale** (huge), default Minnow,
with the line "Small counts." beneath. Sticky **Share** button.

On Share: write the win, then show the **self-celebration** panel in place of the form: my otter bouncing,
`celebrate()` burst by size, a line from 6.6, "It's on the shelf. Sam will find it." Buttons **See the shelf**
and **Done** (back to the Pond). This panel is local and immediate; it does not wait on the network.

### 3.7 Win detail (`/win/:id`)

Common: the win text in display type, size figurine, day, `WhoDot` for the sharer, and at the bottom a
`ThreadButton` for open-ended talk.

Partner (not the sharer), before replying, top to bottom:

1. **Curiosity chips** first: three chips, one each from three chip families (6.7), chosen by seed; a ghost
   "Other questions" button rerolls. Up to two chips can be selected. A small field "Ask it your way" (≤ 120).
2. **Cheer style**: four tiles (6.8); one is preselected by win size.
3. Optional `TextArea` "Say it your way" (≤ 280).
4. Sticky **Celebrate** button (reads "Celebrate and ask" when a question is selected).

There is no thumbs-up, no generic reaction row, and `ReactionRow` is not mounted on wins.
After sending: both otters perform the chosen celebration on this phone; the reply shows as a card. If the reply
had no question, a soft line appears: "Curious about anything?" with the chips still available (adding one
patches `reply.asks`).

Sharer: sees the partner's reply card when it exists (celebration replays once on first view), each asked
question as a quote, and under them a `TextArea` "Tell the rest" (≤ 500) with **Add to the story**. Before any
reply the sharer sees "On the shelf. Your otter is still doing laps." plus **Edit** and **Remove from shelf**.

Deleted or unknown id: `EmptyState title="That one's off the shelf"`.

### 3.8 Trophy shelf (`/wins`)

`Screen title="Trophy shelf"`. Rows of three trophies on plank lines, newest first. Each trophy: figurine by size
(minnow, dolphin, whale) on a plinth tinted by one of six material variants, a `WhoDot`, the short date, a
24-char excerpt. Tap → `/win/:id`. One cumulative line at the top: "37 wins on the shelf" (a Raft total, never
split by person). Empty: `EmptyState icon="🏆" title="An empty shelf is a promise"`,
body "Anything counts. Even 'I made the call.'", action **Share a win**. Virtualise beyond 60 trophies.

### 3.9 Squeeze (`/squeeze`, `/print/:id`)

Top: both otters side by side in the pond scene (my left, partner right). Centre-bottom in the thumb zone: the
**paw pad**, a 208 px circular `<button>` in my colour, and above-right of it a 96 px **ghost pad** outline in
the partner's colour. Between them, three **beat pips**. One status line under the pad.

| Phase | Pad and ghost | Status line |
|---|---|---|
| idle | Pad breathing slowly; ghost empty | "Press and hold. If Sam holds too, you'll both feel it." |
| theirs (partner holding, I am not) | Ghost filled and pulsing | "Sam's paw is out. Press yours." |
| alone (I hold, partner not) | Pad pressed; a ring fills over 2 s | Partner online: "Holding… Sam's getting a paw tap." · Partner not online: "Hold a moment to warm a paw print." |
| linked | Both filled; pips fill one per beat; whole screen edge pulses on each beat | "Both paws. Hold on…" |
| complete | Otters link paws; hearts; pulse continues while both keep holding with a timer "0:07" | "Squeezed." |

After release from **alone** with the ring full (≥ 2 s): an inline card "Leave this warm paw print for Sam?" with
**Leave it** (primary) and **Not now**. After release from **complete**: summary card "Held for 12 seconds
together." and **Again**.

Below the pad:

- **Prints for you**: up to three warm paws in the partner's colour. Tap one to enter **print mode**: the ghost pad
  fills, labelled "Sam, earlier"; holding my pad for three beats completes the hold. `/print/:id` opens with that
  print selected. No timestamp is shown on received prints.
- **Your prints**: my unpressed prints (≤ 3) as faint paws with `TimeAgo`; a `Menu` on each offers **Take back**.

States. Not online myself: pad shows "No signal for a live squeeze. You can still warm a print or press one."
Partner not paired: `PartnerGate`. Tap-to-hold mode (section 9) changes the idle line to "Tap to hold, tap again
to let go."

### 3.10 Settings (sheet) and Widget

Settings: listed in section 9.

`Widget.tsx` (home card, light imports only: catalog, selectors, kit hooks, no art files):
row 1 both `SkyBadge size="sm"` (mine opens `/sky`) and the newest unanswered live received ripple as one line
("Sam: need a hug") with a single **{first answer}** button and a chevron to `/ripple/:id`; if none, the line reads
"Send a ripple". Row 2: three quick tiles (Thinking of you, Miss you, Need a hug) and a paw button to `/squeeze`.
The widget never shows a count.

---

## 4. Rules and mechanics

Time: `now()` everywhere, never `Date.now()`. Constants live in `constants.ts`:

| Constant | Value | Constant | Value |
|---|---|---|---|
| `RIPPLE_LIFE_MS` | 24 h | `LINK_MS` | 3000 |
| `DRIFT_KEEP_MS` | 7 d | `BEAT_MS` | 1000 |
| `KIND_COOLDOWN_MS` | 20 s | `HEARTBEAT_MS` | 1000 |
| `TAKE_BACK_TOAST_MS` | 8 s | `HOLD_STALE_MS` | 3000 |
| `NOTE_MAX` | 80 | `WARM_MS` | 2000 |
| `CUSTOM_LABEL_MAX` | 24 | `PAW_TAP_AFTER_MS` | 1500 |
| `WIN_MAX` / `MORE_MAX` / `ASK_MAX` | 280 / 500 / 120 | `PAW_TAP_COOLDOWN_MS` | 60 min |
| `SKY_NOTE_MAX` / `AWAY_LABEL_MAX` | 60 / 30 | `MAX_PRINTS` | 3 per sender |
| `SKY_NOTIFY_COOLDOWN_MS` | 30 min | `MAX_HOLD_SECS` | 600 |
| `POKE_MIN_GAP_MS` | 250 | `SEEN_KEEP_MS` | 14 d |

### 4.1 Ripple lifecycle

- `effectiveAt(r) = r.deliverAt ?? r.at`.
- **Pending** (scheduled): `now < effectiveAt`. Hidden from the receiver's UI (courtesy lock: the doc is shared,
  the UI does not show it). The sender sees it in **Out on the water** with a clock glyph.
- **Live**: `effectiveAt ≤ now < effectiveAt + RIPPLE_LIFE_MS`. Visible to both.
- **Drifted**: `now ≥ effectiveAt + RIPPLE_LIFE_MS`. Gone from the sender's UI. For the receiver: if the ripple
  is in my private seen map it is gone; if I never saw it, it appears once inside the **drifted bundle**.
- **Drifted bundle**: one card "While you were away, Sam sent these" showing up to the 12 newest unseen drifted
  ripples as emoji-and-label pills (Look ripples open their photo). One button, **Wave back**, writes a `wave`
  answer on the newest ripple of the bundle only. Rendering the card marks every ripple in it seen; it does not
  come back.
- **Prune**: on Pond mount (at most once per session), delete ripple docs with
  `now ≥ effectiveAt + RIPPLE_LIFE_MS + DRIFT_KEEP_MS` in one `db.batch` (≤ 50 per pass), and call
  `blobs.remove(photo.id)` for each pruned Look ripple where `kept !== true`. Either phone may prune; deletes are
  idempotent.
- "Seen" is recorded only in the receiver's **private** seen doc (5.5), at the moment a card's enter animation
  starts while `document.visibilityState === 'visible'`. It is never written to the ripple and never shown.

### 4.2 Sending

1. Tap a tile. If the newest ripple I sent of that kind has `now − at < KIND_COOLDOWN_MS`, do not send; pulse the
   tile and toast "Still rippling out…".
2. Build the doc (5.1): snapshot `label`, `emoji`, `anim` from the catalog or custom slot; `at = now()`.
3. Morning / night only: compute delivery (4.7).
4. Decide `quiet` (4.3).
5. `db.set('us-ripples.ripples', id, doc)` (plain optimistic write), `db.inc('us-ripples.state', 'totals',
   'ripples', 1)`, `moment('ripple.sent', { about: rippleRef })` (7.1; the ripple's own `quiet` flag is unrelated).
6. If not `quiet` and not scheduled: `notify.partner` (7.2).
7. Play the animation on my otter; if the partner is online, draw the ring travelling to their otter and a small
   perk-up when it arrives (derived from presence on my phone; nothing is acknowledged by their phone).

Take back: `db.del` the doc (sender only, only while `answer` is absent). If it had a photo, `blobs.remove`.
`notify.clear` the rolling key. No reward is clawed back. Totals are not decremented.

Keep this photo (receiver or sender, Look ripples): `keep({ day: day.key(r.at), kind: 'memory',
title: r.note ?? 'Look at this', photos: [r.photo.id], by: r.from, source: rippleRef })` then
`db.merge(…, { kept: true })`. The button becomes "Kept in Driftwood".

### 4.3 Respecting a sky when sending

Let `S = useSky(partner.id)`. The partner is **asking for quiet** when `S?.help === 'space'` or Open Water is
active (`awayActive(S, now)`, 4.8).

| Kind | While partner asks for quiet |
|---|---|
| `hug` | Sent normally with a notification (a real need gets through). |
| every other kind, and `care` replies | Sent with `quiet: true`: the doc is written, **no** `notify.partner`. It waits on the Pond. |

The Pond shows the hint line from 3.1 item 5 whenever quiet applies. Nothing is ever blocked.

### 4.4 Answering

- Five answer kinds: `wave`, `squeeze`, `chat`, `call`, `omw`. Chip order and the `chat` chip's label come from
  the ripple kind (6.1). The `chat` chip is hidden when `canHandoff('us-chat')` is false.
- Tap a chip: `db.merge('us-ripples.ripples', id, { answer: { kind, at: now() } })`,
  `db.inc(state, 'totals', 'answers', 1)`, `moment('ripple.answered', { about: rippleRef })`,
  `notify.partner` (7.2), then both otters perform the answer animation locally.
- `chat` additionally calls `handoff({ to: 'us-chat', action: 'compose', draft: { share: rippleRef } })` after
  the write.
- One answer per ripple. Once `answer` exists the chips are replaced by the result line. The ghost
  **Tell me more** link stays available and does not change the answer.
- The `squeeze` answer is a one-tap hug animation; it does not start a live Squeeze. The result line offers a
  small link "Hold paws now" → `/squeeze`.
- A receiver may answer a pending-turned-live or live ripple only; drifted ripples are answered through the bundle.
- The sender's phone learns of the answer from the document (within about a second when online). If the Pond is
  open, the bubble gains its badge and both otters perform the animation; otherwise the answer plays once as an
  arrival on next Pond open (tracked in my private seen map under `a:<rippleId>`).

### 4.5 Arrivals

`arrivals(state, now)` is a pure function returning the ordered list of things to animate in, oldest first:
unseen live received ripples, the drifted bundle, unseen answers to my ripples, unseen wins from the partner,
unseen win replies and "rest of the story" additions, unseen presses of my paw prints. The Pond plays them one at
a time, 600 ms apart, as cards entering **For you** (never as a blocking modal); each is marked seen as its
animation starts. Reduced motion: cards cross-fade in together.

### 4.6 Live reactions (ephemeral)

Channel `us-ripples.live`. A partner is "in the water" when `presence.online` and `presence.at` contains
`us-ripples`.

- **Poke**: tapping the partner's otter on the Pond sends `{ t: 'poke' }` (at most one per `POKE_MIN_GAP_MS`);
  both phones draw a small splash on the partner's otter (sender on tap, receiver on message, on *their own*
  otter) with `sfx.play('splash', { volume: 0.4 })` and `haptics.light()`. Nothing is stored; no reward.
- **Cheer**: on sending a win reply, `{ t: 'cheer', winId, cheer }` so a sharer who is in the water sees the
  duo celebration at the same moment. The document is the source of truth; the message only removes the delay.
- Messages from an offline or absent partner are simply lost, by design.

### 4.7 Good morning and goodnight delivery

Each member chooses when these reach them (settings; defaults 07:00 and 21:00), stored in a shared space setting
so the sender's phone can read it: `useSpaceSetting('us-ripples.hours.<memberId>', { am: 420, pm: 1260 })`
(minutes after local midnight; `am` 240–720, `pm` 1020–1439, 15-minute steps).

Recipient time zone: `useTogetherProfile()[0].places[partner.id]?.tz`, falling back to my device zone.
With `L` = the recipient's local minutes-of-day at `at`:

| Kind | Deliver now when | Otherwise `deliverAt` = |
|---|---|---|
| `morning` | `am − 120 ≤ L < am + 300` | the next recipient-local `am` after `at` |
| `night` | `L ≥ pm − 60` or `L < (pm + 420) mod 1440` | today's recipient-local `pm` |

- One per sunrise, one per sunset: the doc id is deterministic, `am.<fromId>.<day>` / `pm.<fromId>.<day>`, where
  `<day>` is the recipient-local `YYYY-MM-DD` of `effectiveAt`. If that doc already exists, do not send; toast
  "This morning's hello is already on its way." / "Tonight's goodnight is already tucked in."
- A scheduled ripple sends no notification (there is no server timer). It appears as an arrival the first time
  the recipient's Pond or Widget is mounted after `deliverAt`. Sender toast: "Good morning sent. It will arrive
  with Sam's morning."
- Local-time math is done with `Intl.DateTimeFormat(…, { timeZone })` in `delivery.ts`:
  `localParts(ts, tz)`, `minutesOfDay(ts, tz)`, `dayInTz(ts, tz)`, `nextLocalTime(after, tz, minutes)` (compute
  a UTC guess from the wall time, correct by the zone offset at the guess, re-check once for DST).

### 4.8 Skies

- Data and expiry belong to `us-common-kit` (`setSky`, `clearSky`, `useSky`). `useSky` returns `null` once
  expired; each `setSky` overwrites the single doc for that member. This module never writes a sky anywhere else
  and keeps no copy.
- **Expiry.** The kit's default is 8 hours, so this module passes its own: `hours: hoursUntilReset(now, tz)`
  = the time to my next local 04:00 (the kit clamps to 1 to 24 hours). With `away.backAt` set, the kit ends the
  **whole** sky at `backAt`, weather included, whatever `hours` says.
- Save: `setSky({ kind, help, note, away }, { hours, tell })` with empty strings trimmed to `undefined`. Open Water with no weather
  chosen preselects `sunny`. `away.backAt` must satisfy `now < backAt < next local 04:00`; the UI only offers
  valid options.
- `awayActive(sky, now)` = `sky?.away != null && (sky.away.backAt == null || now < sky.away.backAt)`. At
  `backAt` the sky clears and the partner's card returns to its no-sky state.
- **Tell partner**: `tell` = the switch is on and my last sky notification was more than
  `SKY_NOTIFY_COOLDOWN_MS` ago (device pref `us-ripples.skyNotifiedAt`, written when `tell` was true). The kit
  sends the item (key `us-sky:<me.id>`, link `/f/us-ripples`); this module sends none of its own.
- Clear: `clearSky()`, then `notify.clear('us-sky:<me.id>')`.
- No rewards, no feed line, no stats for skies. Nobody is paid for a mood.
- Display copy never interprets: it reads the weather name, the help phrase, and the note. No advice.

### 4.9 Care replies (answering a sky)

When the partner's sky has a help tag, the partner-sky card offers that tag's one care reply (6.4). Tapping it
sends a ripple with `kind: 'care'`, `care: <HelpTag>`, snapshotting the reply's label, emoji and animation, through
the normal send path (cooldown, rewards, answers, fade). The `space` care reply is always `quiet`.

### 4.10 Good Tide

- Share: `db.set('us-ripples.wins', newId(), win)`; `db.inc(state, 'totals', 'wins', 1)`;
  `keep({ day, kind: 'win', title: firstLine(text, 80), body: text, by: me.id, source: winRef })`;
  `moment('win.shared', { about: winRef })`; `notify.partner` (7.2). All plain optimistic writes.
- `trophy` = `rng(id).int(0, 5)` (material variant), stored at creation.
- Reply (partner, once): `db.merge(wins, id, { reply: { by, at, cheer, asks, ask?, text? } })`;
  `db.inc(state, 'totals', 'cheers', 1)`; `moment('win.cheered', { about: winRef })`; channel `cheer`;
  `notify.partner`. `asks` holds 0–2 chip ids. After the first reply only `reply.asks`, `reply.ask` and
  `reply.text` may be patched (adding a question later); `cheer` is fixed.
- Rest of the story (sharer): `db.merge(wins, id, { more: { text, at } })`, then `keep()` again with
  `body: text + '\n\n' + more.text` (idempotent upsert by source), `notify.partner`. The kit cuts a keepsake
  body at 500 characters, so Driftwood may show a shortened story; the win detail always shows all of it.
- The two partners write disjoint fields, so no compare-and-set is needed.
- Edit: the sharer may edit `text` and `size` until `reply` exists. Remove: `db.merge(wins, id,
  { deletedAt: now() })`, `unkeep(winRef)`; removed wins vanish from both phones (no drawer in v1).
- Chip choice: `pickChips(winId, roll)` uses `rng(winId + ':' + roll)`; it picks one chip from each of three
  families, always including `feel` and `story`, the third alternating `next` / `you` by `roll` parity.
  `roll` starts at 0; "Other questions" increments it.
- Default cheer by size: minnow → `tail-drum`, dolphin → `splash-dance`, whale → `victory-lap`.
- Wins never expire and never count per person.

### 4.11 Squeeze: live

Hold signal. While my pad is held, publish presence every `HEARTBEAT_MS`:
`setPresence({ usRipplesHold: { t0, beat: now() } })` where `t0 = now()` at press. On release, on
`pointercancel`, on `visibilitychange → hidden`, and on unmount: `setPresence({ usRipplesHold: null })`.

Reading the partner: `theirs = freshHold(presence.state.usRipplesHold, presence.online, now)` → their `t0`, or
`null` when absent, when the partner is not online, or when `now − beat > HOLD_STALE_MS`.

Pure view function (unit-tested), evaluated on every animation frame while the screen is visible:

```ts
export type SqueezePhase = 'idle' | 'theirs' | 'alone' | 'linked' | 'complete';
export function squeezeView(i: { mine: number | null; theirs: number | null; now: number; done: ReadonlySet<string> }): {
  phase: SqueezePhase;
  linkAt: number | null;      // max(mine, theirs) when both hold
  sid: string | null;         // 'sq-' + linkAt: identical on both phones because both t0 values are transmitted
  progress: number;           // 0..1 over LINK_MS since linkAt
  beat: number;               // floor((now - linkAt) / BEAT_MS), -1 when not linked
  aloneMs: number;            // now - mine while alone, else 0
  warmed: boolean;            // aloneMs >= WARM_MS
};
```

- `mine == null && theirs == null` → `idle`; only theirs → `theirs`; only mine → `alone`; both → `linked`, or
  `complete` when `progress ≥ 1` **or** `done.has(sid)`.
- **Beats**: a beat fires each time `beat` increases (0 at link, then 1, 2, 3 …). Because `now()` is
  server-synchronised and `linkAt` is shared, both phones beat together without exchanging messages.
  Each beat: pad and ghost scale pulse, screen-edge glow, `haptics.medium()` then `haptics.light()` 180 ms later,
  `sfx.tone(110, 0.12, { volume: 0.5 })`. Pips fill on beats 1, 2, 3.
- **Completion** at `progress ≥ 1`: try `db.set('us-ripples.squeezes', sid, record, { ifRev: 0 })`.
  Exactly one phone wins the create. The winner then does `db.inc(state, 'totals', 'squeezes', 1)`, calls
  `moment('squeeze.together', { about: squeezeDayRef(record.day) })`, and checks milestones (7.1).
  `ConflictError` → the other phone already recorded it; carry on. `OfflineError` → retry once as a plain
  `db.set` without `ifRev`. The other phone shows `complete` from its own timer or from seeing the doc
  (`done` = ids present in `us-ripples.squeezes`), whichever comes first, so a few milliseconds of skew can never
  leave one phone celebrating and the other not.
- `record.day` = `dayInTz(linkAt, anchorTz)`, where `anchorTz` is the profile time zone of the member with the
  lexicographically smaller id (fallback: device zone). This makes "first squeeze of the day" the same day on
  both phones even across time zones.
- **Afterglow**: holding past completion keeps the beats and shows the timer. The record is created with
  `secs: 3`. When the link ends (either paw lifts), each phone computes
  `final = min(MAX_HOLD_SECS, round((now − linkAt) / 1000))` and patches `secs` to `final` if that is greater
  than the stored value. Only the create-winner then calls `db.inc(state, 'totals', 'holdSecs', final)`, once
  per `sid`.
- If either paw lifts before completion the phase falls back to `alone` / `theirs`; progress restarts from zero on
  the next link (new `linkAt`, new `sid`). No failure message; the status line simply returns.
- **Paw tap**: when I have been `alone` for `PAW_TAP_AFTER_MS`, the partner is online but not on a `us-ripples`
  route, and my last paw tap was more than `PAW_TAP_COOLDOWN_MS` ago (device pref), call
  `sendWave('paw-tap', squeezeRef)`. Every other result (`'held-for-quiet-hours'`, `'cap-reached'`,
  `'too-soon'`, `'no-partner'`) is ignored silently. On mount, the partner's Squeeze screen calls
  `useIncomingWaves().markSeen()` and `notify.markAllRead('us-ripples')`; it does not need the wave's key.
- Squeeze docs older than 30 days are deleted in the Pond prune pass (totals keep the history).

Pointer handling: `pointerdown` starts a hold and calls `setPointerCapture`; `pointerup` / `pointercancel` /
`lostpointercapture` end it. The pad has `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`,
and `onContextMenu` prevented. Keyboard: Space or Enter down = hold, up = release. Tap-to-hold mode: a tap toggles.

### 4.12 Squeeze: paw prints

- **Leave**: allowed after an `alone` hold with `warmed`. Write `db.set('us-ripples.prints', newId(),
  { from, to, leftAt: now(), day: dayInTz(now, anchorTz) })`. If I already have `MAX_PRINTS` unpressed prints,
  delete my oldest first (same batch) and toast "The oldest print washed out to make room."
  Then `db.inc(state, 'totals', 'prints', 1)`, `moment('ripple.sent', { about: printRef })`,
  `notify.partner` (7.2).
- **Press** (print mode): my hold alone runs the same three beats against a virtual partner
  (`linkAt = mine`, `sid = 'pp-' + printId`). At `progress ≥ 1`, if `pressedAt` is absent:
  `db.merge(prints, id, { pressedAt: now(), pressedBy: me.id })` (plain write, works offline),
  `db.inc(state, 'totals', 'squeezes', 1)`, `notify.partner`, and
  - if `dayInTz(now, anchorTz) === print.day` → `moment('squeeze.together', { about: squeezeDayRef(print.day) })`
    (same idempotent day ref as live squeezes: at most one Pearl per Raft day in total);
  - otherwise → `moment('ripple.answered', { about: printRef })`.
- The leaver sees the completion (ghost otters linking paws, "Sam pressed your paw print.") once as an arrival.
- Pressed prints are deleted in the prune pass 7 days after `pressedAt`. Unpressed prints never expire and never
  cool, fade or change colour with age.
- **Take back**: `db.del` my own unpressed print.
- A live link always takes priority over print mode: if the partner starts holding while I am in print mode, the
  ghost label is dropped and the live rules apply; the print stays for later.

---

## 5. Data model

All shared unless marked private. Ids from `newId()` unless stated. `MemberId = string`.

### 5.1 `us-ripples.ripples` — one doc per ripple

```ts
type RippleKind = 'thinking' | 'look' | 'hug' | 'good-thing' | 'bored' | 'proud' | 'miss'
  | 'morning' | 'night' | 'custom' | 'care';
type AnswerKind = 'wave' | 'squeeze' | 'chat' | 'call' | 'omw';
type AnimId = 'float-heart' | 'peek' | 'open-arms' | 'sparkle' | 'roll' | 'puff' | 'reach'
  | 'sunrise' | 'moonrise' | 'wave' | 'bounce' | 'splash';

interface Ripple {
  from: MemberId; to: MemberId;
  kind: RippleKind;
  label: string; emoji: string; anim: AnimId;     // snapshot at send time
  slot?: 1 | 2;                                    // kind 'custom'
  care?: HelpTag;                                  // kind 'care'
  note?: string;                                   // <= 80
  photo?: { id: string; w: number; h: number };    // kind 'look'; blob id
  at: number;                                      // now() at send
  deliverAt?: number;                              // scheduled morning / night only
  quiet?: boolean;                                 // sent without a notification (4.3)
  answer?: { kind: AnswerKind; at: number };       // written by the receiver, once
  kept?: boolean;                                  // photo saved as a keepsake: never remove the blob
}
```

Id: `newId()`; for `morning` / `night` the deterministic ids of 4.7. Writes: `set` on create (sender), `merge` for
`note` (sender), `answer` (receiver), `kept` (either), `del` on take-back and prune. No compare-and-set: the two
partners write disjoint fields.

### 5.2 `us-ripples.custom` — the couple's two slots

Ids `slot-1`, `slot-2`. `interface CustomRipple { emoji: string; label: string; anim: AnimId; updatedBy: MemberId; updatedAt: number }`.
Written with `db.set` (last write wins; both editing the same slot at once is harmless). Cleared with `db.del`.

### 5.3 `us-ripples.wins` — one doc per win

```ts
type WinSize = 'minnow' | 'dolphin' | 'whale';
type CheerKind = 'splash-dance' | 'kelp-confetti' | 'victory-lap' | 'tail-drum';
interface Win {
  by: MemberId; at: number; day: string;           // LocalDay of the sharer
  text: string; size: WinSize; trophy: number;     // 0..5 material variant
  reply?: { by: MemberId; at: number; cheer: CheerKind; asks: string[]; ask?: string; text?: string };
  more?: { text: string; at: number };
  deletedAt?: number;
}
```

### 5.4 `us-ripples.prints` and `us-ripples.squeezes`

```ts
interface PawPrint { from: MemberId; to: MemberId; leftAt: number; day: string; pressedAt?: number; pressedBy?: MemberId }
interface SqueezeRecord { linkAt: number; day: string; secs: number }   // id 'sq-' + linkAt
```

`squeezes` is the only collection created with **compare-and-set** (`{ ifRev: 0 }`, section 4.11).

### 5.5 `us-ripples.state` — bookkeeping

| Doc id | Visibility | Shape | Writes |
|---|---|---|---|
| `totals` | shared | `{ ripples, answers, wins, cheers, squeezes, prints, holdSecs }` (numbers) | `db.inc` only |
| `seen.<memberId>` | **private** | `{ ids: Record<string, number> }` | `db.merge(…, { private: true })` |

Seen keys: `r:<rippleId>` (ripple landed), `a:<rippleId>` (answer seen), `w:<winId>`, `wr:<winId>` (reply),
`wm:<winId>` (more), `p:<printId>` (press seen). Values are `now()`. On each write, keys older than
`SEEN_KEEP_MS` are removed by setting them to `null` in the same patch. The partner can never read this doc.

Shared read contract: the Almanac may read `us-ripples.state/totals`. Nothing else here is read by other modules.

### 5.6 Owned elsewhere, used here

- Sky: `us-common-kit.sky` through `useSky` / `setSky` / `clearSky` only.
- Delivery hours: space setting `us-ripples.hours.<memberId>`. Hold mode: `useMySetting('us-ripples.holdMode',
  'press')`. Device prefs (`@/core/prefs`): `us-ripples.skyNotifiedAt`, `us-ripples.pawTapAt`,
  `us-ripples.arrivalSound`.

### 5.7 Ephemeral traffic

| Transport | Payload | Purpose |
|---|---|---|
| Presence state key `usRipplesHold` | `{ t0: number; beat: number } \| null` | Squeeze hold signal and heartbeat |
| Channel `us-ripples.live` | `{ t: 'poke' }` | Otter poke on the Pond |
| Channel `us-ripples.live` | `{ t: 'cheer'; winId: string; cheer: CheerKind }` | Instant duo celebration |

### 5.8 Refs

`rippleRef = { module: 'us-ripples', kind: 'ripple', id, title: label, emoji }`,
`winRef = { …, kind: 'win', id, title: firstLine(text, 40), emoji: '🏆' }`,
`printRef = { …, kind: 'print', id, title: 'Paw print', emoji: '🐾' }`,
`squeezeRef = { …, kind: 'squeeze', id: 'now', title: 'Squeeze', emoji: '🐾' }`,
`squeezeDayRef(day) = { …, kind: 'squeeze-day', id: day, title: 'Squeeze', emoji: '🐾' }` (reward key only),
`squeezeMilestoneRef(n) = { …, kind: 'squeeze-milestone', id: String(n), title: 'Squeeze', emoji: '🐾' }`
(reward key, and the target of the milestone feed line). Both open `/squeeze`.

---

## 6. Content needed

All content is original, PG-13, gender-neutral, and lives in `catalog.ts` (small; no lazy loading needed).
`{name}` is the partner's display name. Tone: warm, short, a little witty, never needy or guilt-tinged.

### 6.1 Built-in ripples (complete set: 9)

| id | Emoji | Label | Receiver line | Sender toast | Anim | Answer order | `chat` chip label |
|---|---|---|---|---|---|---|---|
| `thinking` | 💭 | Thinking of you | {name} is thinking of you. | Sent. A thought is floating over. | `float-heart` | wave, squeeze, chat, call, omw | Tell me more |
| `look` | 👀 | Look at this | {name} wants you to see something. | Sent. Eyes incoming. | `peek` | chat, wave, squeeze, call, omw | Tell me more |
| `hug` | 🫂 | Need a hug | {name} could use a hug. | Sent. Arms are open. | `open-arms` | squeeze, omw, call, chat, wave | What's up? |
| `good-thing` | ✨ | Tell me something good | {name} would love one good thing. | Sent. Fishing for good news. | `sparkle` | chat, call, wave, squeeze, omw | Here's one… |
| `bored` | 🎪 | Bored, entertain me | {name} is bored. You're the entertainment. | Sent. The audience is seated. | `roll` | chat, call, omw, wave, squeeze | Okay, incoming… |
| `proud` | 🌟 | Proud of you | {name} is proud of you. | Sent. Chest fully puffed. | `puff` | squeeze, wave, chat, call, omw | Tell me more |
| `miss` | 🫶 | Miss you | {name} misses you. | Sent. Drifting your way. | `reach` | squeeze, call, omw, wave, chat | Tell me more |
| `morning` | 🌅 | Good morning | {name} says good morning. | Good morning sent. | `sunrise` | wave, squeeze, chat, call, omw | Tell me more |
| `night` | 🌙 | Goodnight | {name} says goodnight. | Goodnight sent. | `moonrise` | wave, squeeze, chat, call, omw | Tell me more |

### 6.2 Answers (complete set: 5)

| id | Emoji | Chip | Line the original sender sees | Receiver's result line |
|---|---|---|---|---|
| `wave` | 👋 | Wave back | {name} waved back. | You waved back. |
| `squeeze` | 🐾 | Squeeze | {name} sent a squeeze. | You sent a squeeze. |
| `chat` | 💬 | (per kind) | {name} wants to hear more. | Taken to Chat. |
| `call` | 📞 | Call me? | {name} says: call me? | You asked for a call. |
| `omw` | ⛵ | On my way | {name} is on the way. | You're on your way. |

### 6.3 Skies (complete sets)

Weather (8): name and gloss. Each has a module-local SVG glyph built from five primitives (sun disc, cloud blob,
rain strokes, bolt, star), drawn in semantic tokens.

| id | Name | Gloss |
|---|---|---|
| `sunny` | Sunny | Bright and easy |
| `breezy` | Breezy | Light, on the move |
| `cloudy` | Cloudy | A bit flat |
| `foggy` | Foggy | Fuzzy, hard to think |
| `drizzly` | Drizzly | Low and tender |
| `stormy` | Stormy | Rough weather inside |
| `starry` | Starry | Calm and dreamy |
| `glowing` | Glowing | Full to the brim |

Help tags (7): chip label → phrase shown to the partner.

| id | Chip | Partner sees |
|---|---|---|
| `company` | Company | company would help |
| `space` | Space | some space would help |
| `distraction` | A distraction | a distraction would help |
| `listening-ear` | A listening ear | a listening ear would help |
| `snack` | A snack | a snack would help |
| `hug` | A hug | a hug would help |
| `cheering` | Cheering on | some cheering would help |

Open Water label presets: 10 short, proud, assumption-free labels. Examples: "Out with friends",
"Deep in my hobby", "Heads-down at work", "Family time", "Lost in a book", "Out moving about",
"Game night with the crew", "Making something".

### 6.4 Care replies (complete set: 7, one per help tag)

| Help tag | Emoji | Label | Anim |
|---|---|---|---|
| `company` | 🛟 | Coming to float with you | `reach` |
| `space` | 🌊 | All the room you need | `wave` |
| `distraction` | 🎈 | Distraction incoming | `bounce` |
| `listening-ear` | 👂 | I'm all ears | `peek` |
| `snack` | 🥨 | Snack is on its way | `bounce` |
| `hug` | 🫂 | Hug incoming | `open-arms` |
| `cheering` | 📣 | You've got this | `puff` |

Receiver line for every care reply: "{name}: {label}."

### 6.5 Custom ripple ideas (designer placeholders)

12 rotating suggestions, each an emoji plus a label of at most 24 characters, everyday and playful.
Examples: "☕ Kettle's on", "🐈 Come see the cat", "🚪 Leaving now", "🫧 Need five minutes", "🪩 Dance break",
"🍜 Dinner's ready", "🥔 Inside joke", "🛟 Rescue me".

### 6.6 Good Tide lines

- Composer placeholders: 8 small, specific first-person wins. Examples: "I finally made the call.",
  "Inbox: zero. Briefly.", "I said no and survived.", "Ran the whole loop without stopping.",
  "Fixed the wobbly shelf.", "Asked the question in the meeting."
- Self-celebration lines: 6 per size (18 total), about the sharer's otter, never grading the win. Examples —
  minnow: "That counts. Your otter did a tiny spin.", "Small fish, real splash.";
  dolphin: "Now that's a leap. Your otter is doing laps.", "Clean jump, big grin.";
  whale: "The whole cove felt that one.", "Your otter needs to lie down. In a good way."

### 6.7 Curiosity chips

16 chips in four families of four; each is a short open question that invites reliving, not rating.
Ids are stable strings (`feel-1` …).

| Family | Examples |
|---|---|
| `feel` | How did it feel? · What was the best second of it? |
| `story` | Walk me through it. · What happened right before? |
| `next` | What's next? · How are we marking this? |
| `you` | What did it take from you? · What does this say about you? |

Never include: yes/no questions, comparisons, "finally", or anything implying it was overdue.

### 6.8 Cheer styles (complete set: 4)

| id | Emoji | Name | What both otters do |
|---|---|---|---|
| `splash-dance` | 💦 | Splash dance | Alternate bounces, droplets fly outward |
| `kelp-confetti` | 🎊 | Kelp confetti | Arms up, green and gold streamers fall |
| `victory-lap` | 🏁 | Victory lap | Both otters circle each other once |
| `tail-drum` | 🥁 | Tail drumroll | Quick wobble that speeds up, then a star pop |

### 6.9 Small copy

Squeeze status lines (3.9), prints ("Sam left a warm paw print."), bundle title, empty states and toasts are
given in place above; the builder writes any remaining microcopy in the same voice. Banned everywhere:
"waiting", "unanswered", "you haven't", "still no reply", "seen", "last active".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and feed (only through `moment()` from `us-common-kit`)

All six rows exist in the kit's table (`momentRules.ts`), which wins if a number here ever differs.

| `moment` kind | Called by | When | Shells (actor) | Pearls | Bond XP | Feed line |
|---|---|---|---|---|---|---|
| `ripple.sent` | sender | a ripple, care reply or paw print is sent | 1, first 3 a day | — | 1 | none |
| `ripple.answered` | receiver | an answer is given; a print from an earlier day is pressed | 1, first 3 a day | — | 1 | none |
| `win.shared` | sharer | a win is shared | 2, first 2 a day | — | 2 | "shared a win" (once a day) |
| `win.cheered` | partner | first reply to a win | 1, first 2 a day | — | 2 | "celebrated a win together" (once a day) |
| `squeeze.together` | create-winner or print presser | first completed squeeze of the Raft day | — | 1 | 3 | none |
| `squeeze.milestone` | create-winner or print presser | `totals.squeezes` reaches 1, 10, 50, 100, 250, 500 or 1000 | — | — | 5 | "held paws for the {title} time"; pass `text` = the ordinal, "1st", "10th", "50th" |

Every call passes its `about` ref and **no `key`**. The kit then behaves in two ways:

- `squeeze.together` and `squeeze.milestone` pay the Raft once per `about` ref, from whichever phone calls.
- The four daily-capped kinds are capped per person per day but are **not** de-duplicated by `about`, so call
  each one exactly once, in the handler that wrote the document (never in an effect that could re-run). Passing
  a `key` would skip the daily cap; passing `quiet: true` would pay nothing at all.

Reward silence: skies, pokes, take-backs, custom designs, and the content of anything. Feed lines never contain a
win's text, a note or a sky.

### 7.2 Notifications (`notify.partner`, feature `'us-ripples'`)

Rolling keys are used for ripples, answers and prints so an absent partner's inbox never accumulates a growing
pile: `notify.partner` with an existing key replaces the old item, so no clear is needed first.

| Event | `kind` | Title (body) | Key | Link | Cleared when |
|---|---|---|---|---|---|
| Ripple sent (not quiet, not scheduled) | `gift` | "{me} sent a ripple: {label} {emoji}" | `us-ripples:ripple:<me.id>` | `/ripple/<id>` | recipient's Pond or the detail mounts; take-back |
| Ripple answered | `gift` | answer line from 6.2 | `us-ripples:answer:<me.id>` | `/ripple/<id>` | sender's Pond or the detail mounts |
| Win shared | `gift` | "{me} has a win to share" | `us-ripples:win:<winId>` | `/win/<id>` | partner opens the win |
| Win reply | `gift` | "{me} is celebrating your win" (body: first question, if any) | `us-ripples:win-reply:<winId>` | `/win/<id>` | sharer opens the win |
| Rest of the story | `gift` | "{me} told the rest of the story" | `us-ripples:win-more:<winId>` | `/win/<id>` | partner opens the win |
| Paw print left | `gift` | "{me} left a warm paw print" | `us-ripples:print:<me.id>` | `/print/<id>` | recipient's Squeeze mounts |
| Paw print pressed | `gift` | "{me} pressed your paw print" | `us-ripples:pressed:<printId>` | `/squeeze` | leaver's Squeeze or Pond mounts |
| Sky set with "Tell partner" | sent by the kit's `setSky(…, { tell: true })` | kit copy | `us-sky:<me.id>` | `/` | sky cleared; recipient's Pond mounts |
| Live paw out | via `sendWave('paw-tap', squeezeRef)` | kit copy | kit | `/squeeze` | recipient's Squeeze mounts |

Each client clears its **own** inbox items for the keys above on the mounts listed. On every Pond mount it also
clears any item of this feature whose ripple no longer exists or has drifted. Scheduled ripples and quiet ripples
send nothing. Quiet hours, budgets and push are the platform's business.

### 7.3 Stats

Cumulative Raft totals in `us-ripples.state/totals` (never per person): `ripples`, `answers`, `wins`, `cheers`,
`squeezes`, `prints`, `holdSecs`. Shown in this module only as two gentle lines: the shelf count (3.8) and, on
the Squeeze summary card after a completion, "That's {squeezes} squeezes." The platform streak helpers and
`stats.record` are not used.

### 7.4 Keepsakes

`kind: 'win'` for every shared win (updated when the story grows; removed with the win).
`kind: 'memory'` for a Look photo someone chose to keep. Nothing else is kept: ripples, skies and squeezes are
deliberately not memories.

---

## 8. Juice and delight

All motion uses `motion/react`; all sound and vibration go through `@/core/fx`.

Ripple animations (data in `anims.ts`; each ≤ 1600 ms, played on an `OtterAvatar` wrapper inside the pond strip
or a card). Each preset is `{ otter: keyframes, prop: sprite spec, sfx, haptic }`.

| Anim | Otter motion | Prop | Sound / haptic |
|---|---|---|---|
| `float-heart` | gentle bob ±4 px | three hearts rise and fade | `pop` / light |
| `peek` | slides up from below the waterline, tilts 8° | 👀 pops beside it | `whoosh` / light |
| `open-arms` | scale 1 → 1.12 → 1, slow | soft ring expands | `tone(196, 0.3)` / medium |
| `sparkle` | quick wiggle ±6° | five stars twinkle around | `match` / light |
| `roll` | full 360° barrel roll, 900 ms | water arc | `slide` / light |
| `puff` | scale 1 → 1.18, hold 300 ms, settle | star burst | `success` / medium |
| `reach` | drifts 24 px toward the partner, returns | dotted wake line | `whoosh` / light |
| `sunrise` | rises 10 px | sun disc arcs up behind | `tone(392, 0.25)` then `tone(523, 0.3)` / light |
| `moonrise` | sinks 6 px, eyes-closed mood if available | crescent arcs up, two stars | `tone(330, 0.4)` / light |
| `wave` | rocks ±12° three times | 👋 pops | `pop` / light |
| `bounce` | two hops, squash and stretch | none | `tap` twice / light |
| `splash` | dips and pops up | droplets burst | `splash` / light |

Other moments:

- **Send**: a ring expands from my otter and travels across the strip; if the partner is online their otter
  perks up as it arrives.
- **Answer lands** (sender): both otters perform the answer (`wave` → both wave; `squeeze` → they lean together
  with a heart; `chat` → speech bubble; `call` → a shell-phone wobble; `omw` → the partner's otter paddles across
  the strip to mine).
- **Sky change**: the weather glyph cross-fades over the otter; `stormy` adds one soft flicker, `starry` and
  `glowing` a slow twinkle. No sound.
- **Squeeze**: pad and ghost pulse on each beat with a double thump; the screen edge glows in the blended "ours"
  colour (`whoColor('both')`); at completion `haptics.success()`, `sfx.play('success')`,
  `celebrate('hearts')`, and the two otters slide together and link paws. The first squeeze of the day adds
  `sfx.play('pearl')` (the platform shows the Pearl).
- **Paw print**: leaving one stamps a warm print into the sand with `sfx.play('place')`; pressing one makes a
  translucent partner otter appear beside mine for the three beats.
- **Good Tide**: self-celebration burst by size (minnow `celebrate('stars')`, dolphin `celebrate('confetti')`,
  whale `celebrate('confetti')` then `celebrate('stars')` 400 ms later) with `sfx.play('win')`; the partner's
  cheer plays its duo animation with `sfx.play('levelup')` and `haptics.success()`.
- **Trophy shelf**: a new trophy drops onto the shelf with a small bounce the first time the shelf is opened
  after sharing.
- **Poke**: small splash, light haptic, capped rate.

---

## 9. Accessibility and settings

Accessibility:

- Every tile, chip, pad and print is a real `<button>` with a text label; emoji are `aria-hidden`.
- Arrivals are announced through one `aria-live="polite"` region ("Sam sent: need a hug"). Animations are
  decorative and never the only carrier: every ripple, answer, sky and squeeze phase has a text line.
- The paw pad has `aria-pressed`, the status line is `aria-live`, and beat pips have a text equivalent
  ("2 of 3"). Holding works by pointer, by keyboard (Space / Enter), and by **tap-to-hold** for anyone who
  cannot sustain a press.
- Weather is conveyed by name and gloss, never by colour or glyph alone. Partner colours are always paired with
  a name or `WhoDot` label.
- Reduced motion (`useReducedMotion()`): ripple animations become a 200 ms cross-fade of the prop, the travelling
  ring is skipped, squeeze beats become an opacity pulse without scaling, `celebrate()` is skipped (fx handles it).
- Haptics are absent on iOS; every haptic cue has a visual and an audio twin. Sound respects device prefs.
- At text scale ≥ 130 % the palette becomes two columns and sky tiles become a single-column list; nothing
  scrolls horizontally at 360 px. Touch targets ≥ 44 px.
- Photos: the caption is used as alt text; with no caption the alt is "Photo from {name}".

Settings (sheet):

| Setting | Storage | Default |
|---|---|---|
| Good mornings reach me at | space setting `us-ripples.hours.<me.id>`, field `am` (minutes) | 07:00 (420) |
| Goodnights reach me at | space setting `us-ripples.hours.<me.id>`, field `pm` (minutes) | 21:00 (1260) |
| Paw pad: press and hold / tap to hold | `useMySetting('us-ripples.holdMode')` | press |
| Play a sound when ripples arrive | device pref `us-ripples.arrivalSound` | on |
| Custom ripples: edit slot 1 / slot 2 | links to `/custom/1`, `/custom/2` | — |

One static line closes the sheet: "No read receipts, no history of skies, no counting. By design."

---

## 10. Acceptance checklist

1. One tap on any built-in tile creates a ripple doc, plays the animation on my otter, and shows the toast with
   **Take back**; tapping the same tile again within 20 s does not create a second doc.
2. **Two-phone scenario (in `e2e.play.mjs`)**: A taps "Thinking of you"; B's Pond shows the card with five chips
   within 2 s; B taps "Wave back"; A's bubble shows the wave badge and the line "… waved back."; then B sets a
   sky (drizzly, a listening ear, note) and A's partner-sky card shows all three; then both hold the pad
   (keyboard Space on both pages) and both reach "Squeezed." with exactly one doc in `us-ripples.squeezes`.
3. Nothing in the UI or in any shared document reveals whether or when a ripple was seen; the only seen record is
   the private `seen.<memberId>` doc, which the other phone cannot read.
4. A ripple disappears from both phones 24 h after `effectiveAt`; one never seen by the receiver appears exactly
   once in the drifted bundle, and docs are pruned 7 days later (photo blob removed unless kept).
5. Take back removes the ripple from both phones and is unavailable once answered.
6. "Look at this" uploads a photo, shows it on the partner's phone, and **Keep this photo** creates one keepsake
   and prevents blob removal at prune time.
7. Good morning sent at 22:00 recipient time is invisible to the recipient until their configured morning time,
   then arrives; a second good morning for the same recipient day is refused with the friendly toast.
   `delivery.ts` passes tests in two time zones and across a DST change.
8. While the partner's sky asks for space or Open Water is active, every ripple except "Need a hug" is written
   with `quiet: true` and sends no notification; the hint line is shown.
9. The `chat` answer writes the answer and hands off to Chat with the ripple as `share`; the chip is absent when
   `canHandoff('us-chat')` is false.
10. Custom slots: designing slot 1 on one phone makes the tile appear on both; editing it later does not change
    ripples already sent.
11. Sky: set, change and clear all work from `/sky`; the sheet opens prefilled; a sky with no return time
    clears at the setter's next 04:00, one with a return time clears at that time; "Tell" sends exactly one inbox
    item; no screen lists past skies.
12. Squeeze live: partner's hold appears on my ghost pad within a second; beats fire on both phones from the
    shared `linkAt`; lifting either paw before the third beat returns to the alone state without an error;
    completion grants `squeeze.together` once per Raft day however many squeezes follow.
13. Squeeze fallback: holding alone for 2 s offers a paw print; a fourth print replaces my oldest; the partner
    presses a print alone in three beats; pressing on the same Raft day uses the same day ref as a live squeeze.
14. Tap-to-hold mode and keyboard holding complete a squeeze; with reduced motion on, no element scales or
    travels.
15. Good Tide: sharing shows the self-celebration immediately (also offline); the partner's reply screen lists
    curiosity chips first, offers no thumbs-up or reaction row, and a reply triggers the duo celebration on the
    replier's phone and on the sharer's (live if in the water, otherwise once on next open); "Tell the rest"
    updates the win and its keepsake.
16. Trophy shelf lists every non-removed win with one Raft-wide count and no per-person split; removing a win
    removes its keepsake.
17. Not paired: My Sky, the designer, settings and the shelf work; sending, sharing and Squeeze show
    `PartnerGate`. Offline: sends queue with the "will sync" icon; the photo composer waits for a connection.
18. Notifications use the keys in 7.2; an absent partner's inbox holds at most one ripple item per sender at a
    time; scheduled and quiet ripples send none.
19. Both themes, 360 px wide, no horizontal scroll, no console errors, no network requests other than `/api`,
    no writes outside `us-ripples.*` except through `us-common-kit` and platform services.
20. `node scripts/check.mjs us-ripples` is clean and the banned words in 6.9 appear in no user-facing string.

---

## 11. Build notes

**Size.** L, at the top of the band: about 2,800 lines plus roughly 450 lines of tests. Build in the tier order
below; if the session runs long, cut from the bottom of Tier C upward and record it in `README.md`.

**Suggested files** (`src/features/us-ripples/`):

| File | Contents | ~Lines |
|---|---|---|
| `feature.ts` | manifest | 15 |
| `App.tsx` | route switch, sheet hosts, `aria-live` region | 90 |
| `constants.ts`, `types.ts`, `refs.ts` | numbers, doc types, `UsRef` builders | 110 |
| `catalog.ts` | ripples, answers, care replies, weather, help tags, chips, cheers, lines | 220 |
| `anims.ts` | animation presets as data | 100 |
| `delivery.ts` | time-zone math, morning / night delivery, deterministic ids | 110 |
| `ripples.ts` | lifecycle classification, selectors, cooldown, bundle, prune list, `arrivals()` | 190 |
| `squeeze.ts` | `freshHold`, `squeezeView`, print rules, milestones | 130 |
| `sky.ts` | `awayActive`, return-time options, quiet rule, notify throttle | 80 |
| `wins.ts` | validation, `pickChips`, default cheer, `firstLine` | 80 |
| `actions.ts` | every write: send, take back, answer, keep, wins, prints, squeeze record, seen, prune | 260 |
| `hooks.ts` | `useRipples`, `useSeen`, `useArrivals`, `useHold`, `useTotals` | 150 |
| `Pond.tsx`, `PondStrip.tsx`, `Palette.tsx`, `ForYou.tsx`, `RippleCard.tsx` | section 3.1–3.2 | 620 |
| `LookSheet.tsx`, `CustomSheet.tsx`, `SettingsSheet.tsx` | 3.3, 3.4, 3.10 | 230 |
| `SkySheet.tsx`, `WeatherGlyph.tsx` | 3.5 and the eight glyphs | 270 |
| `Squeeze.tsx`, `PawPad.tsx` | 3.9 | 330 |
| `WinNew.tsx`, `WinDetail.tsx`, `Shelf.tsx`, `Trophy.tsx` | 3.6–3.8 | 430 |
| `Widget.tsx` | home card | 70 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests, two-phone run, notes | 450+ |

**Pure-logic units that need unit tests** (time and randomness are parameters, never read inside):

- `delivery.ts`: `minutesOfDay` and `dayInTz` in `America/New_York` and `Asia/Tokyo`; `nextLocalTime` across a
  DST change; morning and night windows at each boundary minute, including the wrap past midnight and custom
  hours; deterministic id equality for two sends on the same recipient day.
- `ripples.ts`: pending / live / drifted at the exact boundary milliseconds; receiver versus sender visibility;
  bundle membership and its 12-item cap; cooldown; `arrivals()` ordering and that a seen item never returns;
  prune list including the `kept` photo rule; seen-map pruning at 14 days.
- `squeeze.ts`: every phase transition; `linkAt = max`; identical `sid` when the two inputs are swapped; beat
  index at 0, 999, 1000 and 3000 ms; `complete` via the `done` set before the timer; stale heartbeat and
  offline partner yield `null`; print cap eviction picks the oldest unpressed; same-day versus earlier-day press.
- `sky.ts`: `awayActive` around `backAt`; return-time options exclude past and post-expiry times; quiet rule
  table (hug exempt, `space` care reply always quiet); notify throttle.
- `wins.ts`: `pickChips` is deterministic, returns three distinct families always including `feel` and `story`,
  and changes with `roll`; length limits; `firstLine`.

**Build order.**

- Tier A (must-have): types, catalog, `delivery`, `ripples`, `actions` for ripples; Pond, palette, cards,
  answers, take back; My Sky sheet and partner-sky card; Squeeze live and paw prints.
- Tier B (v1): Good Tide composer, win detail and reply, basic shelf; custom slots; Look photos and keep;
  good morning / goodnight scheduling and hours settings; notifications and moments wired.
- Tier C (v1, first to cut): drifted bundle, care replies, Widget, poke, tap-to-hold setting.

**Later (not v1).**

- Trophy shelf polish: materials and dust-off animation, "a year ago" resurfacing, photo on a win, a
  "recently removed" drawer.
- Custom ripple art: draw-your-own sticker or prop, more animation presets, more than two slots.
- Ghost-rhythm squeezes: record a tapped rhythm on the pad and replay it on the partner's phone.
- "Tell me something good" answered directly with a new win; "Bored" answered with a Play invitation.
- Offline photo outbox; scheduled delivery through web push once `notify` supports a not-before time.
- Longer Open Water (overnight and multi-day) once the kit's sky supports an explicit expiry.
- Otter pair poses from the Cove's art kit (hug, cheer, hold) in place of avatar transforms.

**Risks and how the design contains them.**

- *No read receipts versus live reactions.* The "perk up" is derived from presence on the sender's phone; the
  receiver's phone acknowledges nothing. Do not add a delivery or landed message to the channel.
- *Clock skew in Squeeze.* Beats derive from the shared `linkAt` and `now()`; completion is confirmed by a single
  compare-and-set document that either phone may create. Do not make one phone the host.
- *Presence semantics.* If `setPresence` replaces rather than merges, nothing breaks (this module sets one key).
  If presence updates are slower than a second, the link simply starts later; correctness is unaffected.
- *iOS has no vibration.* The visual and audio pulse is the primary experience; haptics are a bonus.
- *Long presses on mobile browsers* (callout menu, text selection, scroll) are the most likely Squeeze bug:
  test on a touch viewport with the CSS in 4.11.
- *Module is near the L ceiling.* Follow the tier order; cut Tier C before touching Tier A quality.

**Requests to other owners** (work around locally until answered; do not edit their files):

1. `us-common-kit`: make an own-member `SkyBadge` tap open `link('us-ripples', '/sky')` if it does not yet.
   Answered: the `moment` rows exist; `openRef` routes as `/f/<module>/<kind>/<id>`; `keep()` upserts by source;
   sky expiry is as described in 4.8.
2. Platform services: a `notBefore` option would let scheduled ripples notify. Answered: an existing key is
   replaced, and `notify.clear(key)` clears the item from both inboxes.
3. Platform fx: a `haptics.pattern([ms, …])` call would make the double thump one call; `OtterAvatar` `mood`
   values (a closed-eyes and a delighted mood are used if they exist).
4. Main loop, naming and ownership to reconcile across domain overviews: the Cove overview also uses the name
   "Ripples" (daily invitations), claims the mood sky icon for `pet-checkin`, and claims live paw squeeze for
   `pet-rituals` with a shared `PawHold`. This spec follows the Together overview (Sky data in `us-common-kit`
   with the single `setSky()` bridge from a Cove check-in; synced touch named Squeeze lives here). One of the two
   "Ripples" names should change before both ship.

### Changes (critic pass, for anyone already building)

- `ripple.sent` and `ripple.answered` are called without `quiet` (4.2, 4.4, 4.12, 7.1); with it they paid nothing.
- The sky notification goes through `setSky(…, { tell })`, key `us-sky:<me.id>` (4.8, 7.2).
- `setSky` gets `hours: hoursUntilReset(…)`; a return time ends the whole sky (4.8). The sky note is 60 chars.
- Routes `/squeeze-day/:day` and `/squeeze-milestone/:n` (3). Milestone `text` is the ordinal (7.1).
- Every `sendWave` result is covered; waves are cleared with `markSeen()` and `markAllRead` (4.11).
