# `pet-pockets` — Pockets and Chirps

Kind: feature · Size: L · Priority: 2 · Route: `/f/pet-pockets` · Depends on: `pet-otter-kit`, `pet-cove-kit`,
`pet-goods-kit` (and `@/core/*`). Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`,
`docs/specs/pet/_overview.md`, and the three kit specs. Where a kit spec and this file disagree on a kit
signature, the kit wins (its code first, then its spec); the rules here still hold. Section 12 lists what changed since
the first draft.

Scope tags used throughout: **[v1]** ships first, **[later]** is specified here so it slots in without a data
migration.

---

## 1. Summary and fantasy

Sea otters carry their favourite things in a fold of skin under one arm, and they talk to each other across the
water in squeaks, coos and whistles. Pockets and Chirps gives a couple both: ten one-tap otter calls whose
meanings only the two of them know, and a pocket where small things turn up from the other person (an item, a
140-character note, a hand-written favour coupon) plus a comfort jar of kind lines written in advance for the
moment one of you reaches for one.

It matters for two because every gesture is cheap to give, private to receive and impossible to keep score of.
There is no sent list, no "seen", no count and no reply expected. You give when you feel like it; they find it
when they are ready.

Boundaries: anything longer than 140 characters (letters, open-when notes, the thank-you jar) belongs to the
Together domain. Reactions to a shared check-in entry belong to `pet-checkin`. Buying things to give belongs to
`pet-market`; this module only sends what you already hold.

---

## 2. Modes and two-player model

Model: **asynchronous giving with optional live moments.** Every action is a plain optimistic write, so all of it
works offline and queues for an absent partner. Nothing in this module uses compare-and-set or needs the server
to answer.

| Part | Scope | What A (giver) does and sees | What B (receiver) sees | B away or offline |
|---|---|---|---|---|
| Chirps | v1 | Taps one of ten calls. A's otter performs it. A sees "Sent across the water." for 2 s and nothing after. | If B has Pockets open: A's otter performs the call at once with its meaning as a caption. Otherwise one bundled inbox item (at most one an hour) and a reel of the last five when B next opens Pockets. | Chirps wait 48 hours, then quietly lapse. A is never told either way. |
| Meanings | v1 | Either partner renames any call (24 characters). | The label changes on both phones within a second. | Syncs on next connection. Last write wins. |
| Pocket: a thing | v1 | Picks 1 to 3 giftable items in the kit's `GiftSheet`, a wrap, an optional line and a delivery (now, a time, a rainy day). | A wrapped bundle in the pocket when due. Opens it when B likes. | Waits in the pocket. Timed and rainy-day bundles need no signal from A's phone. |
| Pocket: a note, a coupon | v1 | Writes a note (140) or a coupon (80), picks a wrap, tucks it in. | A wrapped paper bundle in the pocket. Opened papers live in B's private Kept drawer. | Waits in the pocket. |
| Comfort jar | v1 | Writes short kind lines (120) for B at any time. Never told about draws. | Taps "I could use a kind word" and gets one line. No repeats until every line has been drawn. | Fully usable offline. With no partner lines (or no partner yet) the jar still answers with a line from B's own otter. |
| Care parcel | later | Bundles up to three things of any kind, with timed or rainy-day delivery for paper too. | One bundle; a rainy-day bundle surfaces on B's phone on B's next rough day. | As above. |
| Exercise pointer | later | Slips in a pointer to an exercise A did recently. | A card with "Open it". | Waits. |
| Nudge menu | later | Sends only reminders B wrote, once each per day. Sees "closed today" if B closed the menu. | The reminder arrives in B's own words. | Inbox item waits. |
| Tend their otter | later | One small act a day for B's otter. | A "kept for you" reel of at most five. | Waits; no notification. |
| Sheltering reply | later | When B shared a soft day with a wish chip: three kind options that match it. | Whatever the option delivers, by the normal rules. | Waits. |

Rules that hold for every part:

- **No ledger.** No screen, on either phone, shows how many things were sent or received, who sent last, or
  whether something was opened, heard, drawn or read. There is no list of sent things.
- **Nothing shows as unanswered.** The giver's confirmation is the final state. There is no "delivered",
  "waiting" or "seen" marker.
- **Thanks is optional and one tap.** It is the only signal a giver can ever get about a parcel, and it is the
  receiver's choice.
- **Kindness is not farmable.** The giver gets at most one `kindness` care entry per local day (section 4.9).
  Receiving, opening, thanking, chirping and drawing earn nothing.
- **Presence is never displayed.** This module shows no online dot and no "last seen". Every screen calls
  `useCovePresence()` so the partner's presence reads "in the Cove" and nothing finer.
- **Not paired yet** (`usePartner() === null`): the screen opens. Chirps run in practice mode (the otter
  performs, nothing is written). The jar's Draw tab works with otter lines. Everything that needs a receiver
  shows `PartnerGate`.

Live moments (only when both happen to have Pockets open): an incoming chirp plays immediately, and an answer
within 8 seconds draws a ripple ring between the otters on both phones. Neither is a state anyone waits for.

---

## 3. Screens and flows

All screens render the UI kit's `Screen`, call `useCovePresence()`, and keep durable state in documents and the
route. Copy uses the otters' names for otter actions (`useMyOtter()`, `usePartnerOtter()`) and member names for
people.

Routes (inside `/f/pet-pockets`):

| Route | Screen | Scope |
|---|---|---|
| `/` | Pockets home | v1 |
| `/slip` | Paper composer (`?kind=note\|coupon`) | v1 |
| `/open/:key` | Opening a waiting thing (`g.<giftId>` or `p.<parcelId>`) | v1 |
| `/kept` | Kept drawer (`?tab=notes\|coupons\|words`) | v1 |
| `/jar` | Comfort jar (`?tab=draw\|fill`) | v1 |
| `/meanings` | Call meanings (`?call=<OtterCall>`) | v1 |
| `/settings` | Settings | v1 |
| `/parcel`, `/nudges`, `/tend` | Care parcel composer, nudge menu, tending | later |

Deep-link parameters on `/`: `to=chirp` scrolls the palette into view and pulses it once; `to=pocket` opens the
"What goes in?" sheet; `to=jar` replaces the route with `/jar`; `from=<module-id>` is accepted and ignored
(`nav.back()` already returns to the caller). `pet-cove` opens `/?to=chirp&from=pet-cove` and
`/?to=pocket&from=pet-cove`; `pet-checkin` opens `/` for a released rainy-day parcel.

### 3.1 Pockets home (`/`) [v1]

Purpose: see what is waiting for me, call across the water, start a gift.

Layout, top to bottom, at 390 by 844:

1. **Header.** Title "Pockets". Actions: `IconButton` "Kept drawer" (→ `/kept`), `IconButton` "Settings".
2. **Sheltering card** [later]: only while `useSheltering(partner.id)` is non-null (section 4.13).
3. **Scene** (full width, 16:9). `FloatBackdrop` with `timeOfDay` from the local hour (5 to 7 dawn, 8 to 16 day,
   17 to 19 dusk, otherwise night) and `kelp = clamp(useTides().together / 90, 0.15, 1)`. Two `Otter`s on the
   waterline, 120 px: mine centred at 30% facing right, the partner's at 70% facing left. Partner pose from
   `useWhereabouts(partner.id)`: `home` → `float`; `resting` → `nap-blanket`; `asleep` → `sleep-kelp`;
   `sheltering` → `float` with face `calm`; `voyage` → `wave` at 80% size with the caption "{otter} is out on
   the water. Calls will keep." My pose is `float`. While a call plays, that otter is replaced in place by
   `OtterReaction`.
   - **Pocket bulge.** When the tray (below) has entries, a `PocketBulge` overlay sits on my otter at 39% x,
     56% y of the otter box: one to three overlapping 20 px wrap thumbnails (`ItemArt` of each entry's wrap,
     `decorative`), bobbing out of phase. The overlay is one button, label "Something in your pocket. Open
     it.", and opens the first tray entry.
   - **Sea flowers** [later]: up to 12 small flowers along the lower edge, one per `flower` tending received
     by either otter (section 4.12).
4. **Tray** ("In your pocket"). Up to three wrapped bundles in a row, each a button at least 72 px wide: wrap
   art at 56 px, "From {partner}". Tap → `/open/<key>`. No count, no "3 more". The section is not rendered when
   empty, except on the first visit ever (private flag `seenIntro` unset): one `Card`, "Things {partner} slips
   you turn up here. Up to three at a time; the rest wait their turn.", dismissed by any tap, which sets the
   flag.
5. **Kept-for-you reel** [later] (section 4.12).
6. **Waiting-calls chip.** Only while Quiet water is on and unheard calls exist: `Chip` "Calls are waiting.
   Play them" (no number). Tapping plays the reel silently-or-not per the sound rules in 4.2.
7. **Palette card.** Heading "Call across the water". Ten call buttons in two rows of five (each at least
   60 by 64 px): a shape glyph (section 8) and the label (the couple's meaning or the default), one line,
   truncated with an ellipsis after about ten characters. Tap sends. Press and hold 500 ms opens
   `/meanings?call=<id>`. A text button "Meanings" under the grid opens `/meanings`. Caption line under the
   grid: idle "Only you two know what these mean."; after a send "Sent across the water." for 2 s; while
   rate-limited "Catching breath."; unpaired "Practice calls. They carry once your partner joins the Raft."
8. **Rows** (`ListRow`s): "Comfort jar" → `/jar`; [later] "Send {partner} one of their reminders" → `/nudges`
   (rendered only when the partner's menu has at least one line), "My nudge menu" → `/nudges?tab=mine`,
   "Tend {partner otter}" → `/tend`.
9. **Footer** (sticky, thumb zone): primary `Button` block "Slip something in". Opens the sheet
   **"What goes in?"** with three large options: "A thing" (opens the kit's `GiftSheet`), "A note" (→
   `/slip?kind=note`), "A coupon" (→ `/slip?kind=coupon`); [later] "An exercise you liked" and "A whole
   parcel" (→ `/parcel`). Under the options one line shows what is left today only when a cap is reached
   (section 4.5); otherwise nothing.

Incoming calls: on mount, and whenever a new call for me arrives while the document is visible, the partner's
otter performs it and a caption bubble shows the meaning for the length of the reaction plus 1.5 s
("{partner otter}: thinking of you"). Several play one after another (section 4.2).

States:

- **Loading.** The scene and palette render immediately from the cache. No spinner for sync.
- **Empty.** No tray section, no chip. The palette, rows and footer are always there.
- **Not paired.** Only my otter in the scene. Palette in practice mode. The footer button opens `PartnerGate`.
- **Offline.** Everything works. Confirmations add "It will set off when you're back in signal." while
  `useConnection().online` is false.
- **Error.** A write the server rejects is reported by the platform's toast. `GoodsError` from the kit is
  mapped in 4.5.

### 3.2 Sending a thing [v1]

"A thing" renders the kit's sheet over the home screen:

```tsx
<GiftSheet open onClose={close} ctx={{ feature: 'pet-pockets', link: link('pet-pockets', '/') }}
           onSent={(gift) => afterSend('gift')} />
```

The sheet owns item choice (1 to 3 from `useGiftable()` and `useStash()`), the six wraps, the 140-character
line, delivery (Now · Pick a time · A rainy day), the "parcels left today" footer, its own empty state and the
"Something's in your pocket" notification. This module adds only `afterSend` (4.9) and the send animation
(section 8). Item sorting inside the sheet is the kit's; nothing here reorders it.

### 3.3 Paper composer (`/slip`) [v1]

Purpose: write one note or one coupon and tuck it in.

- `SegmentedControl` "A note · A coupon" (reflects and replaces `?kind=`).
- **Note:** `TextArea` label "Your note", 140-character counter, placeholder "Small enough to fold twice."
  Above it a horizontally scrolling row of opener `Chip`s (6.3); tapping one inserts it at the start when the
  field is empty, otherwise does nothing. At 140 characters the helper line reads "That's a full pocket.
  Longer letters live in Together."
- **Coupon:** a ticket-shaped card with a perforated left edge, the fixed words "Good for" and a `TextField`
  (80 characters, placeholder "one long hug, no time limit"). Starter `Chip`s (6.4) fill the field when
  tapped. Small print on the ticket: "No expiry. Cash in whenever."
- **Wrap:** six swatches from `findItems({ kind: 'wrap' })`, `DEFAULT_WRAP` preselected.
- **Preview:** the wrapped bundle as the receiver will first see it.
- **Footer:** primary "Tuck it in" (disabled while the text is empty after cleaning, or when the paper cap is
  reached, in which case the line above it reads "Three papers today already. The pocket takes more
  tomorrow.").

On send: validation and writes per 4.4, then replace the route with `/`, play the send animation and show the
toast "Tucked into {partner}'s pocket."

The draft (kind, text, wrap) is kept in `idb-keyval` under `pet-pockets.draft`, restored on reload, cleared on
send, ignored when older than 24 hours.

States: unpaired → `PartnerGate` instead of the form. Offline → sending works; the toast adds the offline line.

### 3.4 Opening (`/open/:key`) [v1]

- `g.<giftId>`: renders the kit's `GiftReveal` over the home screen:
  `<GiftReveal giftId={id} open onClose={() => nav.back()} onUse={use} />`, where `use(owned)` opens
  `pet-wardrobe` (`'/?item=' + owned.itemId`) for a wearable or `pet-holt` (`'/?place=' + owned.id`) for decor and
  blankets (the Holt opens the right room with the piece in paw; its `item=` only finds pieces already on show),
  each only when `getFeature(id)` from `@/core/registry` finds the module; pass `onUse` as `undefined` when
  neither target exists for that item. The kit handles untie, note, thanks and the quiet rainy-day card.
- `p.<parcelId>`: this module's **PaperReveal**, full-screen `Sheet`:
  1. The wrapped bundle wobbling under "From {partner}", with the giver's `OtterAvatar` (56).
  2. Tap (or press and hold 600 ms for the slow untie) → the tie loosens, the paper unfolds.
  3. A note shows as real text on a cream card. A coupon shows as the ticket: "Good for" and its text, "From
     {partner}", "No expiry."
  4. A row of four optional thanks buttons, labelled as in the goods kit: "Paw squeeze", "Nose boop", "Happy
     spin", "Shell clink". Then "Done". For a coupon also "Cash it in now" (4.6).
  The open is recorded at step 2 (4.4), so closing the sheet at any point keeps the paper in Kept.
- **Not in the pocket** (already opened, not due, or unknown): replace the route with `/kept` when I have a
  Kept paper for that parcel, otherwise with `/` and the toast "That one's already unwrapped."

### 3.5 Kept drawer (`/kept`) [v1]

Purpose: my private drawer of papers I have opened and words I have drawn. Only I can see it.

- `Tabs`: "Notes" · "Coupons" · "Kind words". Newest first. Pinned entries (heart toggle) sort first.
- Note row: the text, "From {partner}", a heart toggle, overflow `Menu` with "Let it go" (delete, after
  `confirmDialog` "Let this one go? It can't be fetched back.").
- Coupon row: the ticket. Uncashed: `Button` "Cash it in". Cashed: a stamp "Cashed {formatDay}".
- Kind-word row: the line and "From {partner}" or "From {my otter}".
- No dates on notes and kind words (a drawer, not a log). No totals anywhere.
- Empty states (`EmptyState`): Notes "Nothing folded in here yet."; Coupons "No coupons yet. They keep for as
  long as you like."; Kind words "Draw one from the comfort jar and it stays here." with action "Open the jar".

### 3.6 Comfort jar (`/jar`) [v1]

`Tabs`: "Draw" (default) · "Fill".

**Draw** (lines written for me):

- A large jar illustration with folded slips inside, drawn at a fixed "comfortably full" level that never
  reflects how many lines the partner wrote.
- Primary `Button` "I could use a kind word". On tap: the jar tips, one slip floats up and unfolds (700 ms), my
  otter (`Otter`, pose `sit`, face `tender`, 96 px) appears holding it, and the line shows on a card with the
  footer "From {partner}, written for a moment like this." or "From {my otter}, who found the right words in
  the kelp."
- Under the card: "Keep it close" (pins it in Kept) and "Done". While `useWarmth().gentleDay` is true and
  `getFeature('pet-calm')` exists, also a text link "In the Lee" → `nav.open('pet-calm', '/?shelf=lee')`.
- After the third draw of a local day the button is replaced by "That's three for today. They're all in Kept,
  as many re-reads as you like." with a link to `/kept?tab=words`.
- Unpaired: identical, with otter lines only.

**Fill** (lines I write for my partner):

- Explainer card: "{partner} finds these one at a time, whenever they reach for one. You won't be told when.
  That's the point."
- A jar illustration whose level reflects my own line count in four steps (0, 1 to 5, 6 to 15, 16 to 40). No
  number is shown.
- `TextArea` "A kind line for {partner}" (120 characters) with a rotating placeholder from the writing prompts
  (6.6) and a "Another idea" text button that cycles the prompt. Primary "Drop it in".
- My lines, newest first, each editable in place and removable ("Take it out", no confirm, with an "Undo"
  toast for 5 s). At 40 lines the field is replaced by "The jar is brim-full. Take one out to add another."
- Unpaired: `PartnerGate`.

### 3.7 Call meanings (`/meanings`) [v1]

A list of the ten calls. Each row: glyph, call name, a play `IconButton` (my otter's voice, local only), and a
`TextField` (24 characters) holding the couple's meaning with the default label as placeholder. Three suggestion
`Chip`s per call (6.2) fill the field. Saving is on blur or Enter. Clearing the field restores the default.
`?call=` scrolls to and focuses that row. Footer line: "These labels live on your two phones. They never
appear in notifications."

### 3.8 Settings (`/settings`) [v1]

| Control | Type | Stored in | Default |
|---|---|---|---|
| Quiet water: "Calls wait without a sound or a notification. {partner} isn't told." | `SegmentedControl` Off · An hour · Until tomorrow · Until I say | `pet-pockets.prefs/<me>.quietUntil` | Off |
| "Otters keep their chirps to themselves" (mutes call sounds) | `Switch` | `CoveSettings.quietCalls` via `useCoveSettings()` | off |
| Call meanings | link → `/meanings` | | |
| Menu closed today [later] | `Switch` | `prefs/<me>.menuClosedUntil` | off |
| Empty my Kept drawer | `Button` danger, `confirmDialog` | deletes my `kept` documents | |

### 3.9 Home widget (`Widget.tsx`) [v1]

A small card for the app home, built only from this module's own collections so it stays light (it does not
call `usePocket()`; wrapped things are announced by the kit's notification and shown on the Float).

- Line 1, first match: a paper parcel is waiting → "Something's in your pocket"; unheard calls exist and
  Quiet water is off → "{partner otter} called across the water"; otherwise "Call across the water".
- Three quick-call buttons: my three most recently used calls (`me.fav`, default chirp, coo, hum), each
  sending a chirp by the same `sendChirp` as the palette, with `playOtterCall` as feedback. Hidden when
  unpaired.
- Tapping the card body opens `/`. The widget never plays incoming calls and never advances the heard cursor.

---

## 4. Rules and mechanics

### 4.1 Constants (`limits.ts`)

| Constant | Value |
|---|---|
| `NOTE_MAX` / `COUPON_MAX` / `MEANING_MAX` / `JAR_LINE_MAX` / `NUDGE_TEXT_MAX` | 140 / 80 / 24 / 120 / 80 characters |
| `POCKET_SHOWN` | 3 waiting things displayed |
| `PARCEL_THINGS_MAX` | 3 things per parcel |
| `PAPER_PER_DAY` | 3 paper parcels per sender per local day (wrapped things use the kit's own limit of 3) |
| `CHIRPS_PER_MINUTE` | 6 in any rolling 60 s |
| `REEL_MAX` | 5 calls replayed |
| `CHIRP_KEEP_MS` / `CHIRP_DELETE_MS` | 48 h playable / deleted after 72 h |
| `ANSWER_WINDOW_MS` | 8 000 |
| `JAR_LINES_MAX` | 40 per writer |
| `JAR_DRAWS_PER_DAY` | 3 |
| `JAR_PARTNER_BIAS` | 0.8 |
| `KINDNESS_PER_DAY` | 1 |
| `NUDGE_LINES_MAX` / `TEND_REEL_MAX` | 5 / 5 |

`cleanText(raw, max)`: trim, replace every run of whitespace (including line breaks) with one space, count
length in code points (`[...s].length`); returns `{ ok: false }` when empty or longer than `max`. Every
user-written string in this module passes through it before a write.

"Today" is always `day.today()`; timestamps are `now()`. A minute ticker re-derives day-keyed state when the
local day rolls over while a screen is open.

### 4.2 Chirps [v1]

**The palette** is `OTTER_CALLS` from the otter kit, in its order: chirp, chuckle, coo, whistle, twitter, buzz,
hum, squeak, purr, hah. `labelFor(call)` = the couple's meaning if a `meanings/<call>` document exists, else the
kit's default label.

**Sending** (`sendChirp(call)`):

1. Unpaired: play `OtterReaction` for my otter and stop (practice mode).
2. `canChirp(myRecentAts, now())`: allowed when fewer than 6 of my chirps have `at` within the last 60 s.
   Otherwise the palette is disabled until `waitMs` passes and the caption reads "Catching breath." The palette
   is also disabled while my own reaction is playing.
3. `id = newId()`, `at = now()`. `re` = the id of the partner call I last heard *live* if it finished playing
   at most 8 s ago, else unset. A call is heard live when it was at most 30 s old when it started playing.
4. `db.set('pet-pockets.chirps', id, { from: me.id, to: partner.id, call, at, re })` (plain write).
5. `channel('pet-pockets.live').send({ t: 'chirp', id, call, at, re })` (best effort, fast path).
6. Locally: `OtterReaction` for my otter with `silent = settings.quietCalls`, `haptics.light()`.
7. Unless the partner's `prefs.quietUntil > at`: `notify.partner({ feature: 'pet-pockets', kind: 'nudge',
   title: '{my otter} called across the water', link: link('pet-pockets', '/?to=chirp'),
   key: 'pet-pockets:chirp:' + me.id })`. The platform collapses on the key and throttles a nudge key to one an
   hour, which is the bundling: any number of calls is at most one inbox item an hour. The title never contains
   the call or its meaning. The sender's UI never reflects whether this step ran.
8. `me.fav` = the call moved to the front of the list, three kept. `noteRippleEvent('chirp-sent')`, not awaited.

**Receiving.** Pure: `pendingChirps(chirps, meId, heard, nowMs)` returns chirps with `to === meId`,
`id > heard` (string comparison; ids are time-sortable), `nowMs - at <= CHIRP_KEEP_MS`, ascending by id, last
five only. Older unheard ones are skipped without mention.

On the home screen, while `document.visibilityState === 'visible'`:

- Sources: the `chirps` collection and `pet-pockets.live` channel messages, merged and de-duplicated by id (an
  in-memory set of played ids plus the cursor).
- Quiet water on (`prefs/<me>.quietUntil > now()`): nothing auto-plays; the waiting-calls chip shows. Tapping
  it plays the pending list.
- Otherwise each pending call is queued (queue length at most 5, oldest dropped) and played in order with a
  300 ms gap: `<OtterReaction memberId={partner.id} call={c.call} silent={settings.quietCalls} />` in the
  partner otter's place, with the caption bubble `"{partner otter}: {labelFor(call)}"`.
- After each call: `heard = c.id`, written to my private `me` document debounced by 500 ms.
- When the queue empties: after 1 500 ms, `notify.clear('pet-pockets:chirp:' + partner.id)`. Also once per
  mount when nothing is pending.
- **Answer ring.** When a call arrives with `re` equal to one of my chirp ids sent in the last 30 s, or when I
  send a call with `re` set, the scene draws one ripple ring between the otters and both hold pose `cheer` for
  800 ms. No reward, no record.
- Sound: `OtterReaction` plays the sound itself unless `silent`. Device sound and haptics preferences are
  honoured by the kit and `@/core/fx`.

**Housekeeping** (either phone, on home mount): delete chirp documents with `nowMs - at > CHIRP_DELETE_MS`, at
most 50 per batch. Deletion depends only on age, so it tells the sender nothing. `staleChirpIds(chirps, nowMs)`
is pure.

**Quiet water.** `prefs/<memberId>` is a shared document that the partner's phone reads for exactly one
purpose: skipping step 7. No UI on the partner's phone shows it (honour system, as PLATFORM.md describes for
hidden information). Values: Off → `null`; An hour → `now() + 3 600 000`; Until tomorrow → end of my local day;
Until I say → `Number.MAX_SAFE_INTEGER`. Calls sent during quiet time are stored as usual and are simply there
when the receiver looks.

### 4.3 Meanings [v1]

- One shared document per call: `meanings/<call>` = `{ text, by, at }`, `text` cleaned with `MEANING_MAX`.
  Saving an empty field deletes the document. Plain writes; last write wins; no notification, no history.
- Meanings are shown on palette buttons, in captions and in `/meanings`. They are never sent to
  `notify`, `activity` or any other module.
- The first time any meaning is saved in the Raft: `activity.post({ feature: 'pet-pockets', text: 'taught the
  otters a secret call', icon: '🤫', together: true, key: 'pet-pockets:first-meaning' })`. The key makes it
  once per Raft. The feed line does not say which call or what it means.

### 4.4 Paper parcels: send, arrive, open [v1]

A **paper parcel** is one `parcels` document holding 1 to 3 slips. In v1 it holds exactly one slip and is
delivered now.

**Send** (`sendPaper({ slips, wrap })`), in order:

1. Paired, each slip's text passes `cleanText` with its cap, `wrap` is a wrap item id (unknown ids fall back to
   `DEFAULT_WRAP`).
2. `paperLeftToday(myParcels, today)` = `3 -` (my `parcels` documents with `day.key(sentAt) === today`). Zero
   → refuse with the cap line in 3.3. The count uses only the sender's own documents.
3. `id = newId()`; `db.set('pet-pockets.parcels', id, { from: me.id, to: partner.id, slips, wrap,
   deliver: 'now', sentAt: now() })` (plain write).
4. `notify.partner({ feature: 'pet-pockets', kind: 'gift', title: "Something's in your pocket",
   key: 'pet-pockets:parcel:' + id, link: link('pet-pockets', '/open/p.' + id) })`. Only for `deliver: 'now'`.
5. `afterSend('paper')` (4.9).

Sent parcels are final: no recall, no edit, no outbox.

**Arrival and state** (pure, `parcelState(parcel, opened, viewerId, nowMs)`), mirroring the goods kit:

```
arrival = opened?.arrivedAt
       ?? (deliver === 'now' ? sentAt
          : typeof deliver === 'object' && deliver.at <= nowMs ? deliver.at
          : null)
state   = viewer === from     → 'sent'        // the only state the sender's phone can compute
        : opened?.openedAt    → 'opened'
        : arrival !== null    → 'in-pocket'
        : 'wrapped'                            // not due: rendered nowhere on the receiver's phone
```

`opened` is the receiver's **private** document `opened/<parcelId>`; the sender's phone never receives it.

**The tray** (pure, `buildTray(gifts, parcels, openedById, meId, nowMs)`):

- Entries: every gift from the kit's `usePocket()` (key `g.<id>`), plus every paper parcel to me in state
  `in-pocket` that has no `giftId` (key `p.<id>`).
- Order: rainy-day arrivals first (a gift with `deliver === 'rainy-day'`; a parcel whose `opened.trigger` is
  `'rainy'`), then arrival time ascending (gift: `sentAt` for `'now'`, `deliver.at` for timed), then key.
- Only the first `POCKET_SHOWN` (3) are returned. Later ones take a place as earlier ones are opened. No count
  of the remainder exists anywhere.
- For a gift the kit gives no arrival time. Use `deliver.at` for a timed one and `sentAt` for the others; a released
  rainy-day gift sorts first anyway, so its `sentAt` only breaks ties. `usePocket()` already holds back what is not due.
- When a paper entry is first rendered in the tray: `notify.clear('pet-pockets:parcel:' + id)`. For a gift entry:
  `notify.clear('pet-goods-kit:gift:' + id)`. The kit's own `PocketTray` does that by itself, but this module draws its
  own tray, so the inbox item would otherwise stay. Clear only what is drawn, once per id and mount.

**Open** (`openPaper(parcelId)`): the parcel must be `in-pocket` for me. One `db.batch` without `ifRev` (so it
works offline):

- `set opened/<parcelId>` = `{ arrivedAt: arrival, openedAt: now(), trigger }` with `{ private: true }`
  (`trigger` keeps an existing value, else `'now'` or `'time'`),
- for slip `i`: `set kept/<parcelId>.<i>` = `{ kind, text, from, at: now(), parcel: parcelId }` with
  `{ private: true }`. Deterministic ids make a second open on another of my devices converge.

Nothing shared is written or deleted. `parcels` documents are never deleted (a few a week, about 300 bytes
each), so no deletion can act as a read receipt.

**Thanks** (`thankPaper(parcelId, kind)`): only after opening, once (guarded by `opened.thanked`). Merges
`thanked: kind` into my private `opened` document and sends `notify.partner({ feature: 'pet-pockets', kind:
'info', title: '{my otter} sent a {thanks label, lower case} for the {note | coupon}', key:
'pet-pockets:thanks:' + parcelId })`. Each button also plays a call locally: paw squeeze → purr, nose boop →
squeak, happy spin → chuckle, shell clink → chirp. Thanks for wrapped things is the kit's `thankGift`, inside
`GiftReveal`.

### 4.5 Wrapped things [v1]

Sent with the kit's `GiftSheet`; received through `usePocket()`; opened with `GiftReveal`. This module adds:

- `afterSend('gift')` in `onSent`.
- The rainy-day hook on the home screen, exactly as the kit documents it:
  `const released = useRainyDayRelease(useWarmth().gentleDay || (useSheltering()?.on ?? false));` When it
  returns a gift, navigate to `/open/g.<id>`; `GiftReveal` shows the kit's quiet card.
- Error copy for `GoodsError` codes that can reach the user: `daily-limit` "Three wrapped things today
  already. Paper still fits."; `not-giftable` and `not-yours` "That one can't travel. Pick another.";
  `bad-time` "Pick a time a little further off, within the year."; `unpaired` → `PartnerGate`; anything else
  "That didn't go through. Nothing left your shelf."
- **Today's wrack find.** Nothing to build: once `pet-cove` ships its wrack line, a kept find is an owned item
  with `via: 'wrack'` and appears in the kit's `GiftSheet` like any other giftable thing.

### 4.6 Coupons [v1]

- A coupon is a slip `{ k: 'coupon', text }` (80 characters). It never expires and has no shared state.
- **Cash in** (from PaperReveal or the Kept drawer): `confirmDialog({ title: 'Cash this in?', body:
  "{partner} will be told. That's the whole ceremony." })`. On yes: merge `cashedAt: now()` into my private
  `kept` document and `notify.partner({ feature: 'pet-pockets', kind: 'info', title: '{my name} is cashing in a
  coupon', body: 'Good for ' + text, key: 'pet-pockets:cash:' + keptId })`. Once per coupon; a cashed coupon
  stays in Kept with its stamp.
- The giver's phone holds no coupon list and no "outstanding" count. The inbox item is the only trace.

### 4.7 Kept drawer [v1]

- `kept` is a private collection; one small document per paper or drawn line. The text is a copy, so later
  edits or deletions by the writer never change what I kept.
- Pin: merge `pinned: true` (or `null` to unpin). Delete: `db.del`. "Empty my Kept drawer" deletes all of my
  `kept` documents in batches of 100; `opened` documents and the jar state are left alone, so nothing
  re-arrives.
- Housekeeping on mount: when I have more than 300 `kept` documents, delete the oldest unpinned ones down to
  300.

### 4.8 Comfort jar [v1]

**Lines.** `jar/<newId>` = `{ by, text, at }`, shared with a courtesy lock: the receiver's UI never lists the
partner's lines, only draws them. (They have to be on the receiver's phone already, because the writer's phone
may be off when the moment comes and is not to be told about it.) Rules:

- Add: `cleanText` with `JAR_LINE_MAX`; refuse when I already have `JAR_LINES_MAX` (40) lines. No
  notification. Then `afterSend('jar')` and `noteRippleEvent('note-left')`.
- Edit: merge `{ text, editedAt }`. Delete: `db.del`. Both free and silent.

**The otter bank.** 24 bundled lines with ids `o01` to `o24` (6.5), spoken by the drawer's own otter. They
guarantee that a draw always succeeds and that an otter line never proves the partner's side is empty.

**Draw** (pure, `drawFromJar({ partnerIds, otterIds, state, rand })`; `partnerIds` are the ids of lines with
`by === partner.id`, sorted ascending):

```
drawn      = state.drawn.filter(id in partnerIds)          // prune deleted lines
otterDrawn = state.otterDrawn.filter(id in otterIds)
pFresh = partnerIds minus drawn;   if partnerIds is non-empty and pFresh is empty: drawn = [],      pFresh = partnerIds
oFresh = otterIds minus otterDrawn; if oFresh is empty:                             otterDrawn = [], oFresh = otterIds
pPool = pFresh minus state.last;   oPool = oFresh minus state.last
source = pPool is empty ? 'otter' : oPool is empty ? 'partner' : (rand() < 0.8 ? 'partner' : 'otter')
pool   = source === 'partner' ? pPool : oPool               // ascending
id     = pool[floor(rand() * pool.length)]
next   = { ...state, n: state.n + 1, last: id,
           drawn: source === 'partner' ? [...drawn, id] : drawn,
           otterDrawn: source === 'otter' ? [...otterDrawn, id] : otterDrawn }
```

`rand` is `rng(me.id + '|jar|' + state.n)` from `@/core/gamekit` (two `next()` calls), so a draw is
deterministic for a given state and two of my devices drawing from the same state get the same line.

Properties (unit-tested): no partner line repeats until every partner line has been drawn; the same holds for
otter lines; the same id is never returned twice in a row; with no partner lines every draw is an otter line;
deleted lines are never returned.

**Daily allowance.** `drawsLeft(state, today) = 3 - (state.day === today ? state.count : 0)`. A draw sets
`day = today` and increments `count` (resetting it to 1 on a new day).

**Writes on a draw**, one `db.batch` of plain private writes: `set kept/<newId>` = `{ kind: 'word', text, from:
partner.id | 'otter', at: now(), lineId }` and merge `me/<me>.jar = next`. Nothing shared is written. The writer
is never notified and no thanks button is offered here (a chirp is always available).

### 4.9 Kindness care entry [v1]

`afterSend(kind: 'gift' | 'paper' | 'jar' | 'tend' | 'nudge' | 'reply')`:

1. `noteRippleEvent('pocket-gift')` for `gift` and `paper` (not awaited).
2. If `me.kindDay !== day.today()`: merge `kindDay = today` into my private `me` document, then
   `const result = await logCare({ kind: 'kindness', source: 'pet-pockets', share: 'me' })` and show it in a
   `CareToast`. Share level `me` keeps the entry in a private document, so a timed or
   rainy-day parcel cannot be inferred from the care log.
3. Otherwise nothing.

Render the toast with `<CareToast result={result} onUndo={…} />` when Undo has to be noticed: the `toastNode` of
`useCareToast()` has no callback. If the toast's Undo succeeds (`onUndo(true)`), clear `kindDay` so a later act that day can log again. Chirps
never call `afterSend`. This is the only reward path in the module.

### 4.10 Care parcels, timed and rainy-day paper, pointers [later]

- **Composer** (`/parcel`): up to `PARCEL_THINGS_MAX` things in any mix of owned items (from `useGiftable()` and
  `useStash()`), notes, coupons and pointers; one wrap; delivery Now · Pick a time (more than 1 minute and at
  most 366 days ahead) · A rainy day, with the kit's explainer line.
- **Writes.** `parcelId = newId()`. Paper only: one `parcels` document with the chosen `deliver`. With items:
  first `sendGift({ to, ownedIds, wrap, deliver, ref: parcelId }, ctx)`, then the `parcels` document with
  `giftId` set and the same `wrap` and `deliver`. If `sendGift` throws, nothing was written. Counts once
  against each cap it touches (the kit's for the items, `PAPER_PER_DAY` for the paper).
- **Mixed parcels follow their gift.** A parcel with `giftId` is never its own tray entry. Its slips are shown
  under the gift's reveal (open via `/open/g.<giftId>`: render `GiftReveal`, and on close show the papers and
  run `openPaper`). If the gift was opened somewhere else (its `ownedIds` are visible in `useInventory()`),
  the paper becomes an ordinary tray entry with `arrival = sentAt`.
- **Timed paper.** Arrival is `deliver.at` on the receiver's clock; the tray sets a timer for the next arrival
  and re-evaluates when the page becomes visible. No notification is ever sent for timed or rainy-day paper.
- **Rainy-day paper** (`useRainyPaper(active)`, called by `App` and `Widget` with the same `active` signal as
  4.5): when `active` and I have no `opened` document with `trigger: 'rainy'` and `day.key(arrivedAt) ===
  today`, take the oldest rainy-day paper parcel to me without `giftId` and without an `opened` document, and
  write `opened/<id> = { arrivedAt: now(), trigger: 'rainy' }` privately. At most one a day (independent of the
  kit's one wrapped release a day). PaperReveal then uses the quiet opening: no fanfare, the line "Tucked away
  for a day like this. Open it now, or keep it for later."
- **Nothing stays locked.** A rainy-day paper parcel older than 30 days with no `opened` document arrives with
  `trigger: 'time'` and the line "Kept for a rainy day. The weather has been kind, so here it is."
- **Pointer** slip: `{ k: 'pointer', module, refId, label, line? }`. The picker lists my own care entries from
  `useCareRange(today - 13 days, today)` with a `refId`, a `label`, and kind in `breath`, `grounding`,
  `release`, `movement`, `sound`, `winddown`, de-duplicated by `module + refId`, newest first. The receiver's
  card reads "{partner} liked this: {label}. Try it whenever you fancy." with "Open it" →
  `nav.open(module, pointerPath(module, refId))`, rendered only when `getFeature(module)` exists.
  `pointerPath` is a small table in `logic/pointers.ts`, default `'/?ref=' + encodeURIComponent(refId) +
  '&from=pet-pockets'`; the builder checks each target's documented query parameters when adding a row.

### 4.11 Nudge menu [later]

- **My menu** (`/nudges?tab=mine`): up to 5 lines, each `cleanText` 80, with an optional part-of-day hint
  (morning, midday, evening, any) that is advice for the sender and schedules nothing. Stored as
  `nudges/m.<newId>` = `{ t: 'line', owner, text, part, at }`. Edit and delete freely.
- **Sending** (`/nudges`): the partner's lines as cards with "Send". `canSendNudge(lineId, today, sendIds,
  closedUntil, nowMs)` is true when no document `s.<lineId>.<today>` exists and `closedUntil <= nowMs`
  (or unset). Send: `db.set('pet-pockets.nudges', 's.' + lineId + '.' + today, { t: 'send', line: lineId, by:
  me.id, at: now(), text })` and `notify.partner({ feature: 'pet-pockets', kind: 'nudge', title: text, body:
  'From your own menu, sent by {my name}', key: 'pet-pockets:nudge:' + lineId + ':' + today, link })`. The
  deterministic id and key make "once each per day" hold even with two devices or a retry. "Today" is the
  sender's local day. Then `afterSend('nudge')`. The card reads "Sent today" until the sender's day rolls over.
- **Receiving.** The inbox item carries the receiver's own words. On the home screen a card "From your menu:
  '{text}'" shows for sends made on my local today that are not in my private `me.nudgeAck`; "Thanks, got it"
  adds the id and sends an `info` notification (key `pet-pockets:nudge-thanks:<sendId>`); the close button adds
  the id silently.
- **Menu closed today.** One tap, no reason asked or stored: `prefs/<me>.menuClosedUntil` = end of my local
  day. The partner's send screen then shows "{partner}'s menu is closed today." and nothing else. No
  notification either way. Reopen sets `null`.
- A partner with no lines: the "Send {partner} one of their reminders" row is not rendered at all.
- Housekeeping: delete `s.*` documents older than 7 days (age only).

### 4.12 Tend their otter [later]

- Acts: `brush`, `tuck`, `snack`, `flower`. One per giver per local day: document `tending/<day>.<from>` =
  `{ from, to, act, at }`, written only when no document with that id exists. No notification.
- Giver (`/tend`): the partner's otter at 160 px and four buttons. The act plays on that otter for 1.6 s
  (`brush` → pose `groom`; `tuck` → `nap-blanket`; `snack` → `juggle`; `flower` → `float` while a flower grows
  beside it), then the buttons give way to "Tended for today. {otter} will find it." Then `afterSend('tend')`.
- Receiver: `keptForYou(tendings, meId, me.tendSeen)` (pure) returns acts to me with id greater than the
  cursor, last `TEND_REEL_MAX` (5), ascending. On the home screen they show as a "Kept for you" reel: one
  vignette each (my otter in the act's pose, one line from 6.8), auto-advancing every 2.5 s or by swipe, with
  no dates. Closing or finishing sets `me.tendSeen` to the newest id. Older acts are skipped silently.
- Sea flowers: every `flower` act adds a flower to the scene for good (up to 12 drawn, newest kept, variety
  chosen by a hash of the document id).
- Housekeeping: delete non-flower tending documents older than 30 days (age only).

### 4.13 Sheltering reply [later]

- Trigger: `useSheltering(partner.id)` returns `{ on: true, wish }`. The card at the top of the home screen
  reads "{partner otter} is sheltering today." and the chip's `partnerLine` from `WISH_CHIPS`, then exactly
  three options from the table in 6.9, each a one-tap action built from this module's own mechanics (a
  prefilled note or coupon that opens `/slip` for editing, a specific call, or a quiet act).
- Quiet acts (`lantern`, `tuck`, `flower`) are tending documents. `lantern` exists only here, id
  `tending/<day>.<from>.lantern`, allowed once per sheltering day in addition to the daily act.
- For the `space` chip all three options are silent: no notification, no call. One of them is "Do nothing,
  kindly", which only collapses the card.
- After any option the card collapses to "Left with care. That's plenty." and stays collapsed for that local
  day (`me.shelterReply = today`). Other actions on the screen remain available. Then `afterSend('reply')`
  (except for "Do nothing, kindly").
- Boundary: replies to a fully shared check-in entry are `pet-checkin`'s reaction tray. This card answers only
  the Sheltering state.

---

## 5. Data model

All collections are `pet-pockets.*`; only this module reads or writes them. The module reads no other
feature's collections; everything else comes through kit functions.

### 5.1 Collections

| Collection | Id | Visibility | Written with | Scope |
|---|---|---|---|---|
| `pet-pockets.chirps` | `newId()` | shared | plain `set`; age-based `del` | v1 |
| `pet-pockets.meanings` | `<OtterCall>` | shared | plain `set`, `del` | v1 |
| `pet-pockets.parcels` | `newId()` | shared, courtesy-locked until due | plain `set`, never changed or deleted | v1 |
| `pet-pockets.opened` | parcel id | **private to the receiver** | `set` with `{ private: true }`, `merge` | v1 |
| `pet-pockets.kept` | `<parcelId>.<i>` or `newId()` | **private to the holder** | `set` with `{ private: true }`, `merge`, `del` | v1 |
| `pet-pockets.jar` | `newId()` | shared, courtesy-locked | plain `set`, `merge`, `del` | v1 |
| `pet-pockets.me` | `<memberId>` | **private to that member** | `merge` with `{ private: true }` | v1 |
| `pet-pockets.prefs` | `<memberId>` | shared, read silently by the partner's phone | `merge` | v1 |
| `pet-pockets.nudges` | `m.<newId>` lines, `s.<lineId>.<day>` sends | shared | plain `set`, `merge`, `del` | later |
| `pet-pockets.tending` | `<day>.<from>` or `<day>.<from>.lantern` | shared | plain `set` | later |

No write uses `ifRev`, `db.update`, `db.reveal` or sealing. Caps are enforced by deterministic ids and by counts
over the actor's own documents, so they hold offline and never depend on the partner's phone.

Ephemeral channel `pet-pockets.live`: `{ t: 'chirp'; id: string; call: OtterCall; at: number; re?: string }`.
Nothing else is sent on it. Device-local: `idb-keyval` key `pet-pockets.draft` (the paper draft).

### 5.2 Document shapes

```ts
import type { OtterCall } from '@/kits/pet-otter-kit';
import type { ItemId, Deliver, ThanksKind } from '@/kits/pet-goods-kit';
type MemberId = string; type ServerTime = number; type LocalDay = string;

interface ChirpDoc { from: MemberId; to: MemberId; call: OtterCall; at: ServerTime; re?: string }
interface MeaningDoc { text: string; by: MemberId; at: ServerTime }                    // text 1..24

type Slip =
  | { k: 'note'; text: string }                                                        // 1..140
  | { k: 'coupon'; text: string }                                                      // 1..80
  | { k: 'pointer'; module: string; refId: string; label: string; line?: string };     // later; line 1..80
interface ParcelDoc {
  from: MemberId; to: MemberId; slips: Slip[];                                         // 1..3; exactly 1 in v1
  wrap: ItemId; deliver: Deliver;                                                      // 'now' in v1
  sentAt: ServerTime; giftId?: string;                                                 // later: the attached gift
}
interface OpenedDoc {                                                                   // private
  arrivedAt: ServerTime; openedAt?: ServerTime; trigger: 'now' | 'time' | 'rainy'; thanked?: ThanksKind;
}
interface KeptDoc {                                                                     // private
  kind: 'note' | 'coupon' | 'pointer' | 'word';
  text: string; from: MemberId | 'otter'; at: ServerTime;
  parcel?: string; lineId?: string; pinned?: true; cashedAt?: ServerTime;
  pointer?: { module: string; refId: string; label: string };
}
interface JarLineDoc { by: MemberId; text: string; at: ServerTime; editedAt?: ServerTime }   // text 1..120
interface JarState {
  n: number; drawn: string[]; otterDrawn: string[]; last?: string; day?: LocalDay; count?: number;
}
interface MeDoc {                                                                       // private
  heard?: string;                 // id of the newest partner chirp I have played
  kindDay?: LocalDay;             // day my kindness entry was logged
  jar?: JarState;
  fav?: OtterCall[];              // up to 3, most recent first
  seenIntro?: true;
  tendSeen?: string; nudgeAck?: string[]; shelterReply?: LocalDay;                      // later
}
interface PrefsDoc { quietUntil?: ServerTime | null; menuClosedUntil?: ServerTime | null }
interface NudgeLineDoc { t: 'line'; owner: MemberId; text: string; part: 'morning' | 'midday' | 'evening' | 'any'; at: ServerTime }
interface NudgeSendDoc { t: 'send'; line: string; by: MemberId; at: ServerTime; text: string }
interface TendDoc { from: MemberId; to: MemberId; act: 'brush' | 'tuck' | 'snack' | 'flower' | 'lantern'; at: ServerTime }
```

Initial `JarState` is `{ n: 0, drawn: [], otterDrawn: [] }`. The `me` document is only ever written with
`db.merge('pet-pockets.me', me.id, patch, { private: true })`, which creates it privately on first use; never with a
`set`, which could wipe what another of my phones wrote before this one had loaded it.

**Loaded before decided.** `me` answers "which calls have I heard", "have I logged kindness today" and "which jar
lines are drawn". Nothing plays, logs or draws before `db.load('pet-pockets.me')` has resolved (offline it resolves with
the cache), and the reel also waits for `db.load('pet-pockets.chirps')`. Otherwise a new phone would replay old calls,
log a second kindness and repeat jar lines.

### 5.3 Privacy summary

| Fact | Who can know it |
|---|---|
| A chirp was heard | The receiver only (`me.heard`). |
| A parcel was opened; when; what triggered a rainy-day arrival | The receiver only (`opened`). The sender learns of it only through optional thanks or a cashed coupon. |
| A jar line was drawn | The receiver only (`me.jar`, `kept`). Never signalled. |
| Quiet water is on | Stored shared, read by code on the partner's phone to skip a notification, shown nowhere there. |
| The nudge menu is closed today | Shown to the partner on purpose, with no reason. |
| My kindness care entry | Me only (`share: 'me'`). |

### 5.4 Expected volume

Chirps: pruned at 72 hours, normally under 100 documents. Parcels: a few a week, never pruned. Jar: at most 80.
Kept: capped at 300 per person. All collections are loaded whole.

---

## 6. Content needed

All content is freshly written, PG-13, gender-neutral, and avoids the Cove's banned words (streak, missed,
failed, lapsed, forgot, overdue, lonely, come back, should, must, pet). No assumptions about living together,
money, drinking, bodies, family or faith. Files live in `content/`.

### 6.1 Call glyphs and default labels (10)

Labels and reaction poses come from the otter kit (`OTTER_CALLS`, `OtterReaction`). This module draws the ten
palette glyphs (section 8).

### 6.2 Meaning suggestions: 3 per call (30)

Short, lower case, at most 24 characters, a mix of practical and tender. Examples:

| Call | Suggestions |
|---|---|
| chirp | "hi, you" · "home now" · "look up" |
| coo | "thinking of you" · "soft thought" · "you, specifically" |
| whistle | "kettle's on" · "come find me" · "over here" |
| hum | "all good here" · "take your time" · "I'm fine, really" |
| hah | "made you look" · "boo" · "your turn" |
| purr | "sleepy" · "this is nice" · "five more minutes" |
| twitter | "good news" · "ooh, guess what" · "it worked" |

### 6.3 Note openers (12)

Sentence starts that end mid-thought so the writer finishes them. Examples: "Saw this and thought of you:" ·
"One thing I love today:" · "Proud of you for" · "Remember when we" · "Tonight, can we" · "No reason. Just:" ·
"Save me a seat next to you." · "You're doing better than you think."

### 6.4 Coupon starters (16)

Each completes "Good for …", at most 60 characters, doable together or apart, free or nearly free. Examples:
"one long hug, no time limit" · "a walk wherever you point" · "twenty minutes of me listening, phone away" ·
"your pick of film, zero commentary" · "one job you're dreading, done by me" · "a phone call where I do the
talking so you can rest" · "a playlist made only for you" · "a meal I make or bring" · "one whole evening
planned by me" · "the last bite, no arguments".

### 6.5 Otter jar lines (24, ids `o01` to `o24`)

Spoken by the drawer's own otter. One or two sentences, at most 110 characters, second person, no advice, no
instructions, nothing about what the reader ought to do, no reference to the partner. Warm with a dry edge.
Examples:

- "You don't have to earn a rest. It's already yours."
- "I kept your spot on the water. It's still warm."
- "Whatever today was, you got through the whole of it."
- "Small paddles count. I checked."
- "Nothing to fix right now. Float a minute."
- "The tide goes out and the tide returns. Good days work the same way."
- "I'd share my best rock with you. I don't say that to everyone."
- "You are somebody's favourite person. I have it on good authority."

### 6.6 Jar writing prompts (12)

Placeholders that help the writer start; never sent. Examples: "A time they made your day easier" ·
"Something they do that nobody else notices" · "What you'd say on a wobbly afternoon" · "A thing they are
quietly good at" · "A memory that still makes you grin" · "What you'd whisper before a hard meeting" ·
"Something true they tend to doubt".

### 6.7 Interface strings

Confirmations, captions, empty states and error lines as written in sections 3 and 4, collected in
`content/strings.ts`. Thanks labels and wrap names come from the goods kit.

### 6.8 Tending lines [later]: 3 per act (15 with lantern)

One sentence, past tense, the partner as subject, no time words. Examples: brush: "{partner} smoothed
{otter}'s fur until it squeaked." · tuck: "{partner} tucked a kelp blanket round {otter}." · snack:
"{partner} left a snack on {otter}'s belly. It is gone now." · flower: "{partner} planted a sea flower by your
float." · lantern: "{partner} left a lantern lit nearby. No knocking."

### 6.9 Sheltering reply options [later]: 3 per wish chip (21)

| Wish | Option 1 | Option 2 | Option 3 |
|---|---|---|---|
| `listen` | Call: coo | Note, prefilled "I'm here. No fixing, only ears." | Act: lantern |
| `cheer` | Call: twitter | Note, prefilled "Rooting for you, whatever today holds." | Act: snack |
| `distract` | Call: hah | Coupon, prefilled "one silly distraction, your pick" | Note, prefilled "Game later? I'll choose something daft." |
| `space` | Act: lantern (silent) | Act: tuck (silent) | "Do nothing, kindly" |
| `hug-later` | Coupon, prefilled "one long hug, held in reserve" | Call: purr | Act: tuck |
| `one-thing` | Coupon, prefilled "one thing off your plate. Name it." | Note, prefilled "Tell me the thing. I'm on it." | Call: whistle |
| `nothing` or none | Call: hum | Act: lantern | Act: flower |

### 6.10 Nudge menu placeholders [later] (8)

Examples the menu owner sees as placeholder text: "Ask me if I've eaten around two" · "Remind me to stretch
after lunch" · "Tell me it's bedtime if it's past eleven" · "Ask how the tricky email went" · "Nudge me to
drink some water".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards.** One path only: the giver's `kindness` care entry through `logCare`, at most once per local day
(4.9). The Cove kit turns that into Warmth (5, or 7 on a gentle day), 2 Shells within its daily limit, a Tide
Pool drop and possibly a Pearl half. This module never calls `rewards.grant` or `rewards.spend`. Chirping,
receiving, opening, thanking, drawing and cashing earn nothing, so none of it can be farmed or owed.

**Ripple events** (inert until the kit ships ripples): `chirp-sent` on every chirp, `pocket-gift` on every
parcel or wrapped thing, `note-left` on every jar line.

**Notifications** (all `notify.partner`, `feature: 'pet-pockets'`):

| Moment | Kind | Title | Key | Cleared |
|---|---|---|---|---|
| Chirp (bundled, one an hour at most; skipped during Quiet water) | `nudge` | "{otter} called across the water" | `pet-pockets:chirp:<from>` | by the receiver's phone after the calls play |
| Paper parcel delivered now | `gift` | "Something's in your pocket" | `pet-pockets:parcel:<id>` | when the tray first shows it |
| Thanks for paper | `info` | "{otter} sent a paw squeeze for the note" | `pet-pockets:thanks:<parcelId>` | |
| Coupon cashed | `info` | "{name} is cashing in a coupon" (body: "Good for …") | `pet-pockets:cash:<keptId>` | |
| Invited nudge [later] | `nudge` | the receiver's own line | `pet-pockets:nudge:<lineId>:<day>` | |
| Nudge thanks [later] | `info` | "{name} says thanks for the nudge" | `pet-pockets:nudge-thanks:<sendId>` | |

Wrapped things and their thanks are notified by the goods kit. Never sent: anything about timed or rainy-day
parcels, jar lines or draws, tending, meanings, Quiet water, an unopened pocket, or a partner's inactivity.

**Activity feed.** One moment, once per Raft: "taught the otters a secret call" (4.3). Gifts, notes, coupons,
chirps and jar activity never post; a feed line would be a ledger.

**Stats.** None. `stats.record` is not called. There are no counts of anything given or received, on any
screen or in any document meant for display.

---

## 8. Juice and delight

- **Palette glyphs** (`ui/CallGlyph.tsx`, inline SVG, 28 px, stroke in `currentColor`), each a distinct shape:
  chirp two short arcs; chuckle three ticks; coo a heart-shaped shell; whistle a rising line; twitter five
  sparks; buzz a zigzag; hum a level wave; squeak a spark with a dot; purr a spiral; hah a burst.
- **Sending a call.** The button squashes (scale 0.92 → 1.06 → 1, 180 ms), my otter performs the kit's
  reaction, a ring of ripples leaves my otter toward the partner's side and fades at the scene edge (it never
  "lands", so it never implies receipt). `haptics.light()`.
- **Receiving a call.** The partner's otter performs with its own voice (the kit pitches each otter
  differently), a caption bubble pops with the meaning, `haptics.tap()`.
- **Answer ring.** One ring expands between the two otters, both hold `cheer`, a soft `sfx.play('splash')`.
- **Pocket.** Bundles in the bulge and tray bob out of phase. A new arrival wobbles once with `haptics.tap()`.
- **Tucking in.** The paper folds twice (two 120 ms flips), shrinks into the wrap, the tie draws itself
  (stroke-dash, 400 ms), `sfx.play('whoosh')`, and my otter (pose `carry`, face `cheeky`) slides it across the
  scene toward the partner's otter.
- **Unwrapping paper.** Tie loosens, paper unfolds with `sfx.play('flip')`, then `sfx.play('success')` at low
  volume. A coupon gets a small stamp thud (`sfx.play('place')`) when cashed. Rainy-day openings skip all
  fanfare: a slow fade and `playOtterCall('purr', { volume: 0.4 })`.
- **Comfort jar.** The jar tips, slips rustle (`sfx.play('slide')`), one floats up and unfolds over 700 ms; my
  otter holds it with face `tender`. No confetti, ever: this is a quiet moment.
- **Dropping a line in.** The slip folds and drops; the jar gives one small glow; `sfx.play('pop')`.
- **Otter cameos.** My otter peeks (`peek`) over the top edge of the Kept drawer header. On the Meanings
  screen the play button makes my otter do that call.
- **First meaning.** The renamed button does a single proud wiggle on both phones.

---

## 9. Accessibility and settings

- Every palette button is a real `<button>` with the label "{call name}: {meaning}. Send to {partner}". Glyph
  shapes are distinct, so nothing relies on colour. The press-and-hold shortcut has an equivalent: the
  "Meanings" button.
- Incoming calls are announced in a polite live region ("{partner otter}: thinking of you") by
  `OtterReaction` plus the caption, so a sound-off or screen-reader user gets the same message.
- Reduced motion (`useReducedMotion()`): reactions show as a still pose for their length; ripples, bobbing,
  folding and the jar tip are replaced by 150 ms fades; the reel of calls becomes a list of captions.
- Sound and haptics go only through `@/core/fx` and `playOtterCall`, so device preferences apply. Two extra
  controls (3.8): Quiet water (no sound, no notification, calls wait) and the Cove's quiet-calls switch.
- The scene has a text description for assistive technology: `describeOtter` for each otter plus "Something is
  in your pocket." when the bulge shows.
- PaperReveal and `GiftReveal` open with a single tap; press-and-hold is optional. Notes, coupons and jar
  lines are real, selectable text and scale to 200% (cards grow, tickets wrap to more lines).
- Touch targets are at least 44 px; palette buttons at least 60 by 64. No horizontal page scroll at 360 px; the
  opener and starter chip rows scroll inside their own container and are also reachable by keyboard.
- Character counters announce at 20 characters left and at the limit.
- Nothing in the module is time-pressured: no countdowns, no expiring papers, coupons with no expiry.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs pet-pockets` is clean and the unit tests in 11.2 pass.
2. Tapping a call plays my otter's reaction, writes one `chirps` document and shows "Sent across the water."
   for about 2 s; no other sent state exists anywhere.
3. A seventh call inside 60 s is refused with "Catching breath." and becomes possible again when the oldest of
   the six is 60 s old.
4. Any number of calls inside an hour produce at most one inbox item for the partner; with the partner's Quiet
   water on they produce none, and the sender's screen looks identical in both cases.
5. Opening Pockets with eight unheard calls replays only the newest five, oldest first; reopening replays
   none, also on a second phone of the same person; the inbox item is gone.
6. Saving a meaning changes that button's label on both phones; clearing it restores the default; the meaning
   appears in no notification and no feed line; the feed gets "taught the otters a secret call" exactly once.
7. A note longer than 140 characters or a coupon longer than 80 cannot be sent; whitespace-only text cannot be
   sent; the fourth paper parcel in a local day is refused with the cap line.
8. A sent note appears in the receiver's tray and bulge; the tray never shows more than three bundles and
   never a count; a fourth waiting bundle appears when one of the three is opened.
9. Opening paper writes only private documents (`opened`, `kept`); the sender's cache contains no document
   that changes when the receiver opens, pins, deletes or re-reads it.
10. Thanks is optional, sends one inbox item, and cannot be sent twice for the same parcel.
11. A coupon can be cashed once; the giver receives one inbox item with the coupon text; the coupon stays in
    Kept with a stamp.
12. "A thing" opens the kit's `GiftSheet`; the gift appears in the receiver's tray, its inbox item goes once the tray
    has shown it, and it opens with `GiftReveal`;
    a released rainy-day gift routes to its quiet opening.
13. Drawing from the jar never repeats a partner line until every partner line has been drawn, never returns
    the same line twice in a row, returns an otter line when the partner has written none, and allows three
    draws per local day; the writer's phone shows nothing when a line is drawn.
14. The writer can hold at most 40 lines; edits and removals are silent; a removed line is never drawn again
    but an already kept copy stays in the receiver's drawer.
15. The first gift, paper parcel or jar line of a local day logs exactly one private `kindness` care entry
    with a `CareToast`; later acts that day log none; chirps never log one.
16. Unpaired: the screen opens, practice calls write nothing, the jar draws otter lines, and send actions show
    `PartnerGate`.
17. Offline: calls, notes, coupons, jar lines, opening and drawing all work and sync on reconnect; no screen
    blocks on the network.
18. No screen shows presence, "seen", "delivered", "opened", or a count of things sent or received. Both
    themes render correctly and nothing scrolls horizontally at 360 px.
19. **Two-phone scenario** (`e2e.play.mjs`): A taps "coo" → B (Pockets open) sees A's otter react with the
    caption "thinking of you". B renames coo to "soup's ready" → A's button reads "soup's ready". A sends the
    note "Save me a seat" → B sees one bundle in the tray, opens it, reads the note, taps "Paw squeeze"; A's
    screen shows no change. A writes the coupon "one long hug, no time limit" → B opens it and cashes it in. B
    drops two lines in the jar → A draws one and sees a kind-word card; A's Kept drawer lists it; B's screen
    shows no change. Screenshots: home with a bundle, PaperReveal, jar draw, Kept drawer.
20. Later parts, checked when they ship: a rainy-day paper parcel surfaces only on the receiver's rough day
    and the sender's phone holds no trace of it; a nudge line can be sent once per day and not at all when the
    menu is closed; one tending act per day and a reel of at most five; three sheltering options that match
    the chip, all silent for "space".

---

## 11. Build notes

### 11.1 Size and files

L. About 2 400 lines for v1 without tests and content. Suggested breakdown of `src/features/pet-pockets/`:

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | Manifest: id `pet-pockets`, title "Pockets and Chirps", tagline "Small things slipped to each other", icon 🎁, `needsPartner: false`, `widget` | 20 |
| `App.tsx` | Route switch, `useCovePresence`, `goodsReady`, housekeeping on mount | 110 |
| `data.ts` | Collection names, typed hooks, `mergeMe`, `readMe`, `useLoaded`, prefs helpers | 150 |
| `limits.ts`, `logic/text.ts` | Constants, `cleanText` | 60 |
| `logic/chirps.ts` | `pendingChirps`, `staleChirpIds`, `canChirp`, `labelFor`, `sendChirp` | 170 |
| `logic/parcels.ts` | `parcelState`, `buildTray`, `paperLeftToday`, `sendPaper`, `openPaper`, `thankPaper` | 220 |
| `logic/jar.ts` | `drawFromJar`, `drawsLeft`, line add, edit, remove | 140 |
| `logic/kindness.ts` | `afterSend`, `kindnessDue` | 50 |
| `screens/Home.tsx` | 3.1 | 260 |
| `ui/Scene.tsx`, `ui/PocketBulge.tsx`, `ui/CallReel.tsx` | Scene, bulge, incoming-call queue | 300 |
| `ui/Palette.tsx`, `ui/CallGlyph.tsx` | Palette and ten glyphs | 220 |
| `screens/Slip.tsx`, `ui/Ticket.tsx`, `ui/WrapPicker.tsx` | Paper composer | 260 |
| `screens/Open.tsx`, `ui/PaperReveal.tsx` | Opening | 200 |
| `screens/Kept.tsx` | Kept drawer | 200 |
| `screens/Jar.tsx`, `ui/JarArt.tsx` | Comfort jar | 300 |
| `screens/Meanings.tsx`, `screens/Settings.tsx` | 3.7, 3.8 | 230 |
| `Widget.tsx` | 3.9 | 90 |
| `content/*.ts` | 6.2 to 6.7 | 220 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | Tests and notes | 450 |
| `later/` | `parcelComposer`, `rainyPaper`, `pointers`, `nudges`, `tending`, `shelterReply` plus screens | about 1 100 |

### 11.2 Pure units that need tests

- `cleanText`: trimming, whitespace collapse, code-point counting, empty and over-length rejection.
- **Caps:** `paperLeftToday` (counts only my documents for today, 3 → 0, new day resets); `canChirp` (6 per
  rolling minute, `waitMs` correct); `buildTray` (never more than three, rainy first, arrival order, mixed
  gifts and paper, stable on ties); jar line cap of 40; `drawsLeft` (3 a day, reset on a new day).
- `pendingChirps`: only mine, strictly after the cursor, 48-hour window, newest five, ascending.
  `staleChirpIds`: age only.
- `parcelState`: every branch, including that the sender always computes `'sent'`.
- **Jar draw without repeats:** over 200 seeded draws with 7 partner lines, each cycle of partner picks is a
  permutation; never the same id twice in a row (including a jar with exactly one partner line); otter-only
  when there are no partner lines; pruning of deleted ids; determinism for a fixed state.
- `kindnessDue`: true once per local day, false after, true again after an undo.
- Later: **`canSendNudge` once per day** (same line and day refused, next day allowed, another line allowed,
  closed menu refused); `keptForYou` (cursor, last five); rainy-paper release (at most one per day, oldest
  first, 30-day fallback); `pointerPath`.

### 11.3 Risks and seams

- **Paper is not in the kit's pocket.** The goods kit's `Gift` needs at least one owned item, so paper parcels
  live in this module and do not show in `pet-cove`'s `PocketTray` on the Float. They are announced by the
  notification, the home widget and this module's own tray. If that proves confusing, file
  `docs/requests/pet-pockets--paper-in-pocket.md` asking the kit to accept `ownedIds: []` when `ref` is set, so
  a paper parcel can ride a real gift envelope; the data here already carries `giftId` for that.
- **Courtesy locks.** Not-yet-due parcels, jar lines and the Quiet water flag sit in shared documents that the
  other phone's UI never shows. This is the same trade the goods kit makes and is required for delivery while
  the sender is offline. Only open, heard and drawn state is truly private.
- **Kit calls, checked against the kits' code.** `GiftSheet`, `GiftReveal`, `usePocket`, `useRainyDayRelease`,
  `giftsLeftToday`, `OtterReaction` (with `silent`), `CareToast`, `useSheltering()` (no argument = me) and
  `noteRippleEvent` (inert) are all exported. Never stub a kit file.
- **Quiet answers.** `useSheltering(partner.id)` is `null` unless they share it, and ripples stay empty until they ship:
  this module treats both as "nothing to show".
- **Two devices for one person** can each send up to the daily caps while offline. Accepted.
- **Notification throttle.** Chirp bundling relies on the platform's one-an-hour nudge throttle per key. If
  that interval changes, the bundling changes with it; no logic here depends on the exact value.
- **Widget weight.** The widget imports only `OtterAvatar`, `playOtterCall` and this module's `data.ts` and
  `logic/chirps.ts`; it does not import the goods kit or the home screen.

### 11.4 v1 and later

**v1 (ships first):** home scene with pocket bulge and tray; the ten-call palette, live and replayed
reactions, bundled notification, Quiet water, answer ring; call meanings; wrapped things through the kit's
`GiftSheet` and `GiftReveal` (which brings the kit's timed and rainy-day delivery for items at no cost here)
and the rainy-day release hook; notes and coupons with wraps, PaperReveal, thanks and cashing in; the Kept
drawer; the comfort jar with the otter bank; the once-a-day kindness entry; settings; the home widget; all
unit tests marked v1; the two-phone scenario.

If time runs short, cut in this order and say so in `README.md`: the answer ring; the home widget's quick
calls (keep its status line); pinning in Kept; the slow press-and-hold untie.

**Later, in this order:** rainy-day and timed paper plus the care-parcel composer for mixed bundles; the nudge
menu; tend their otter with the kept-for-you reel and sea flowers; the sheltering reply card; exercise
pointers. Each is specified in 4.10 to 4.13 and uses fields already present in the v1 document shapes.

---

## 12. Changes

For anyone who started from an earlier version of this file:

1. The tray also clears the goods kit's gift notice, `pet-goods-kit:gift:<id>` (4.4).
2. "Use it" on decor opens the Holt with `?place=`, not `?item=` (3.4).
3. `ensureMe()` is gone: the `me` document is only merged, and read after `db.load` (5.2).
4. `CareToast` directly instead of `useCareToast()` where Undo has to be noticed (4.9).
5. Sort time for gifts spelled out, since the kit's `Gift` has no arrival time (4.4).
6. Kit exports checked; the "if it is missing" fallbacks are gone (11.3).
