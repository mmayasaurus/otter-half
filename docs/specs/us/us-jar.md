# `us-jar` — Sea-Glass Jar

Feature · size M · priority 1 · depends on `us-common-kit`
Route `/f/us-jar` · collections `us-jar.openings`, `us-jar.kept` · reads and writes thanks only through the kit
(`us-common-kit.thanks`) · channel `us-jar.pour` · presence key `usJarPour`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` and
`docs/specs/us/us-common-kit.md` define the kit this module calls. Where the kit's own spec or `index.ts`
differs from a signature quoted here, the kit wins; section 11.4 lists every kit and platform behaviour this
spec relies on and what to do if one is missing.

---

## 1. Summary and fantasy

A jar sits on the Raft. Either partner can drop a thank-you into it in a few seconds: three words, or a small
specific note about what the other did and what it meant. Each note becomes a piece of sea glass. Some are read
straight away, some wait for jar day, when the jar is tipped out and the pieces are turned over one at a time
with a soft chime. Every piece that has been turned over joins a mosaic that belongs to both of them and only
ever grows.

It is the domain's answer to the positivity surplus: make appreciation cheap, specific and visible, and never
keep score. There is no quota, no reminder to be grateful, and no number attached to either person anywhere.

---

## 2. Modes and two-player model

**Model: asynchronous giving, one reader per piece, an optional shared opening.** A piece of glass has one
giver and one receiver. Only its receiver can turn it over. Everything is plain optimistic document writes; the
module uses **no compare-and-set**, so every action except "open together" works offline.

| Situation | Giver's phone | Receiver's phone |
|---|---|---|
| Note dropped as **read now** | Piece clinks into the jar. Nothing more is asked of them. | Inbox line "{name} dropped sea glass in the jar". A frosted piece glows in the **For you** tray. Tap turns it over. |
| Note dropped as **save for jar day** | Same clink. The note is listed under "Yours in the jar". | Same inbox line. The jar looks fuller. No text, colour or subject is visible until jar day. |
| "I saw that" stamp given elsewhere in Together | Handled by the kit's `ThanksStamp` at the source. | A small chip of glass appears in the **For you** tray. |
| Jar day, one partner opens alone | — | "Tip out the jar": their own due pieces come out; they turn each over. 2 Shells once that day. |
| Jar day, both on the pour screen at once | Both phones show both otters side by side and every piece for either partner. Each turns over their own pieces; the other watches them open live. One Pearl drops, once per jar day. | Same. |
| A piece has been turned over | It is now in the shared mosaic on both phones, with the receiver's reaction or reply if they left one. | Same. |

**Partner away (the normal case).** Giving never waits on anyone: I drop notes now and they find them later.
Read-now notes can be opened at any hour, forever. Held notes become openable on jar day and stay openable
from then on; a missed jar day locks nothing. Opening alone works exactly like opening together, minus the
Pearl. With no partner activity at all I can still write, browse the mosaic, re-read old pieces, reply, and
keep favourites.

**Offline.** Giving, turning pieces over, reacting, replying, keeping and browsing all work offline and sync
later (pending rows show `SyncWave`). Only two things need both phones online: the shared view of a pour and
its Pearl.

**Not paired yet** (`usePartner() === null`). The feature opens and shows the empty jar and empty mosaic. The
composer and the "Drop in a thank-you" button are wrapped in `PartnerGate`. No function throws.

**Two time zones.** Jar day is a calendar label. A held note's `openDay` is fixed by the kit when it is written
and is tested against the *reader's* local day. A pour is identified by a day label `D` that travels in the
route (`/pour/2026-12-27`), so both phones meet in the same pour even when their calendars differ (4.4).

**What this module never does.** It never shows a count, total or comparison attached to one person; never
tells a giver when their note was read; never reminds anyone to give thanks; never says "your partner has
not…". The only numerals on any screen are Raft totals (pieces in the mosaic, jar days opened).

---

## 3. Screens and flows

Every screen renders its own `Screen` from `@/core/ui`. The feature root calls `useUs()` once. Paths are inside
the feature.

| Path | Screen |
|---|---|
| `/` | Home: the jar, what is here for me, the way into everything |
| `/new` | Composer (also the `new-thanks` handoff target). `?hold=1` preselects "save for jar day" |
| `/pour/:day` | Jar day: rim (lobby) → pouring → done. `/pour/today` resolves to the current pour day |
| `/mosaic` | The mosaic and its list view |
| `/note/:id` | The mosaic with that piece's sheet open (the ref route for kind `note`) |
| `/jar/:any` | Redirects to `/` (the ref route for kind `jar`, used by the feed line) |
| `/pane/:k` | Redirects to `/mosaic` (the ref route for kind `pane`, used by the pane keepsake) |
| anything else | Redirects to `/` |

Refs minted by this module (titles never contain note text, because the kit puts ref titles into inbox lines):

```ts
const jarRef:  UsRef = { module: 'us-jar', kind: 'jar',  id: 'main', title: 'Sea-Glass Jar',        emoji: '🫙' };
const noteRef = (id: string): UsRef => ({ module: 'us-jar', kind: 'note', id, title: 'a piece of sea glass', emoji: '🫙' });
const pourRef = (d: LocalDay): UsRef => ({ module: 'us-jar', kind: 'pour', id: d, title: 'Jar day',  emoji: '🫙' });
const paneRef = (k: number, title: string): UsRef => ({ module: 'us-jar', kind: 'pane', id: String(k), title, emoji: '🫙' });
```

### 3.1 Home `/`

Purpose: see the jar fill, open what is for me, and drop a thank-you in one tap.

Elements, top to bottom:

1. `Screen title="Sea-Glass Jar"`, `actions`: `IconButton` label "Jar settings" (opens the settings sheet, 9).
2. **Jar hero.** The `JarVessel` drawing (4.7), about 220 px tall, centred. It holds every piece not yet turned
   over, from both partners, all drawn frosted. Under it a `Chip`: "Jar day is {weekday}" (today: "It's jar
   day"). Tapping the chip opens the settings sheet. The vessel is decorative and not tappable.
3. **Join card** (only when `partnerHere` for some day `P`, i.e. the partner's presence state has
   `usJarPour = P`): accent `Card`, both `OtterAvatar`s, "{name} is at the jar", `Button` "Join them" →
   `/pour/P`.
4. **Jar-day card** (only when rule 4.3 says a pour is offered and the join card is not showing): primary
   `Card`, "The jar's ready to tip", `Button variant="primary"` "Tip out the jar" → `/pour/D`.
   On jar day with nothing for me to turn over the card is quiet instead: "It's jar day" and a ghost button
   "Drop one in" → `/new?hold=1`. No tip button.
5. **For you** `Section` (only when I have fresh notes or chips, 4.2): a wrapping row of frosted `Glass` pieces
   (56 px for notes, 34 px drawn inside a 44 px hit area for chips), oldest first. Tapping one opens the
   **reveal sheet** (3.2). Pieces pulse gently (opacity 0.85 ↔ 1, 2.4 s).
6. **Tucked-in line** (only when at least one held note is addressed to me): one line of `text-ink-2`,
   "Something's tucked in for jar day." Never a count.
7. **Just landed** `Section` (only when non-empty): up to 3 pieces turned over in the last 7 days, either
   direction, newest first, as small coloured `Glass` pieces with the giver's `Avatar` (20 px) and, if the
   receiver reacted, their emoji as a corner badge. Tap → `/note/:id`.
8. **Mosaic card**: thumbnail of the pane in progress (same SVG at 96 px), "Our mosaic", and the Raft total
   "{n} pieces" in `font-display` (hidden while 0). Tap → `/mosaic`.
9. **Yours in the jar** link (only when I gave notes that are not yet turned over): ghost row "Yours in the
   jar" → a `Sheet` listing those notes in full, oldest first, each with its glass colour, its text, and a
   small "for jar day" tag when held. Header line: "Things you've tucked in. They're {name}'s to find."
   No status, no times.
10. `footer`: `Button variant="primary" block icon` "Drop in a thank-you" → `/new`.

On mount and on `visibilitychange`: recompute `day.today()` (also every 60 s); mark this feature's inbox items
read with `notify.markAllRead('us-jar')`.

States:

- Loading (first cache read, milliseconds): the vessel outline and two `Skeleton` rows. Never a spinner for sync.
- Empty (no thanks at all): the empty vessel with one line under it, "Empty for now. Three words is plenty."
  Sections 3–9 are hidden except the mosaic card, which reads "Our mosaic · every piece you two open lands here".
- Not paired: empty vessel, `EmptyState icon="🫙" title="A jar for two" body="It's ready the moment your
  partner joins the Raft."`; footer button inside `PartnerGate`.
- Offline: everything stays enabled; a pending give shows `SyncWave` beside "Yours in the jar".
- Write rejected by the server: the platform's global toast; the piece disappears from the jar again.

### 3.2 Reveal sheet (Home, and reused by the pour and the mosaic as `PieceCard`)

A bottom `Sheet` for one piece addressed to me that is not yet turned over.

- Face-down: the frosted `Glass` at 120 px on a soft glow, "From {name}", `Button variant="primary"`
  "Turn it over". The whole glass is also tappable.
- On tap: `openThanks(id)`; the piece flips (8), the chime plays, and the sheet shows the **face-up card**:
  - the coloured glass (96 px), with the care current's emoji and label as a `Chip` if one was chosen;
  - the body: `text`, or the filled `parts` as up to three short paragraphs, each led by a small glass dot
    (accessible names "The act", "What it shows", "What it meant"; no visible labels, so the wording reads
    correctly on both phones);
  - "from {giver}" with `Avatar`, and the day it was written (`formatDay(day.key(at))`);
  - `RefChip target={about}` when the note is about something;
  - `ReactionRow target={noteRef(id)} palette={['❤️','🥹','🫶','😂','✨','🦦']}`;
  - **reply chips** (receiver only, hidden once I have posted in this piece's thread): three chips drawn from
    the reply bank (6.3) by `rng(id)`; tapping one calls `postComment(noteRef(id), { text })` and shows it as
    sent; then `ThreadButton target={noteRef(id)} compact` for anything longer;
  - `IconButton` label "Keep this one" / "Kept" (receiver only, 4.9).
- A chip (stamp) uses the same sheet: face-down frosted chip → "Turn it over" → "{giver} saw that", the
  subject's `RefChip`, the current chip if any, and the `ReactionRow`. No reply chips, no keep button.
- Closing the sheet after turning over: the piece shrinks and flies to the mosaic card (400 ms).

The giver never opens this sheet; on their phone a turned-over piece is reachable at `/note/:id`.

### 3.3 Composer `/new`

Purpose: a specific thank-you in under 20 seconds, with nothing mandatory beyond a few words.

Elements, top to bottom:

1. `Screen title="Drop in a thank-you" back`; subtitle "for {partner name}" with the partner's `Avatar`.
2. **Preview**: a `Glass` at 72 px that takes the chosen current's colour live (plain tint when none).
3. **About** (only when the handoff draft has `about`): "About" + `RefChip`.
4. **Starter chips**: three chips from the starter bank (6.1) and an `IconButton` label "Other ideas" that
   shows the next three. Tapping a chip puts its `stem` into the first text field if that field is empty
   (otherwise it only shows the chip's wording as a hint line above the field) and focuses it. Starters are
   sparks; nothing about them is stored.
5. **Words**, in one of two modes (`SegmentedControl`: "Quick" · "Three small parts"; last choice remembered
   in `useMySetting('us-jar.mode', 'quick')`):
   - Quick: one `TextArea` label "Your thank-you", placeholder "Thank you for…", max 500.
   - Three small parts: three `TextArea`s, each max 280, each optional:
     "What you did" (placeholder "You…"), "What it says about you" (placeholder "That's so you, because…"),
     "What it meant to me" (placeholder "It meant…"). Helper under the group: "Any one of these is enough."
   Counters appear at 90% of a limit. Switching mode converts the words (4.1).
6. **Care current** (optional): the kit's `CurrentChips value onChange`, with the helper "Optional. It sets the
   colour of the glass." The chosen current's `feeling` line shows beneath ("You … took a load off me").
7. **When**: `SegmentedControl` "Read now" · "Save for jar day". Under it one line: for hold, "Opens {weekday}
   {formatDay(nextJarDay)}" (on jar day: "Goes into today's tip-out"); for now, "{name} can open it any time".
   Default "Read now"; "Save for jar day" when the route has `?hold=1`.
8. `footer`: `Button variant="primary" block` "Drop it in", disabled only while every text field is empty after
   trimming.

Flow on send: disable the button, call `giveThanks(...)` (4.1). It is an optimistic local write, so it settles at
once, online or not. If it resolves to `''` (the kit wrote nothing) or rejects: keep the text and the draft,
re-enable the button, toast "That didn't drop in. Try again?". Otherwise the preview piece drops out of the bottom
of the screen with a clink; clear the local draft; `h?.done()` if a handoff was open; `nav.back()` (to Home or the
pour). The kit fires the reward and the partner notification; the composer fires nothing itself.

Flow on leaving without sending: the draft is kept on this device (5.3) and offered again next time; if a
handoff was open, `h.done()` is still called.

States: not paired → the whole body is a `PartnerGate`. Offline → sending works; toast "It'll land when
you're back online." No loading state (no content to fetch).

### 3.4 Jar day `/pour/:day`

One screen with three phases derived from documents (4.5), so a reload or deep link restores it.

**Rim (lobby).** Header "Jar day". The vessel, large, lid off. Below it the otters: mine alone, or both side by
side as soon as `partnerHere` is true.

| Condition | Line | Actions |
|---|---|---|
| I have pieces to turn over, partner not here | "There's glass in here for you." | `Button primary` "Tip it out" · `WaveButton about={pourRef(D)} presets={['wave','left-you-something']} label="Wave {name} over"` (hidden when not paired) |
| Partner here | "You're both here." | `Button primary` "Tip it out together" |
| Nothing for me, partner not here | "The jar's light today. Drop one in, or just enjoy the mosaic." | `Button` "Drop one in" → `/new?hold=1` · ghost "See the mosaic" |
| My held pieces are not openable yet where I am (other time zone) and partner here | "Yours open when it's jar day where you are. {name}'s are ready." | `Button primary` "Tip it out together" |

If my partner tips while I am on the rim (channel `tip` message, or `tips[partner]` newer than my mount time),
the line becomes "{name} tipped the jar" and my phone starts pouring 600 ms later.

**Pouring.** The vessel tips (8) and the **spill** (4.5) is laid out as one scrolling column of `PieceCard`s
in chronological order of writing, with a sticky header strip showing the otter(s). Card states:

- *Mine, face-down, next*: frosted glass, "Turn it over" (the whole card is the button).
- *Mine, face-down, not next*: drawn as a dimmed stack edge under the next card; not interactive. Pieces are
  turned over one at a time, oldest first.
- *Theirs, face-down* (shared view only): frosted glass, "{name}'s to turn over". Not interactive.
- *Face-up* (either partner's): the face-up card of 3.2. On my partner's pieces I can react and open the
  thread; reply chips and the keep button appear only on pieces addressed to me.
- *Handful of chips* (one card per receiver, last in the column, only when that receiver has stamps in the
  spill): face-down "A handful of chips" with "Gather them up" (mine) or "{name}'s to gather" (theirs).
  Gathering turns over all my chips at once (one `openThanks` per chip, 120 ms apart, a quick run of chimes)
  and lists them: "{giver} saw: " + `RefChip`, with the current emoji when set.

When a piece is turned over on the other phone, my column scrolls it into view (unless I am touching the
screen) and plays the same chime at half volume.

Tapping my own otter in the header sends an `aww` (8). When the together rule (4.6) is first met, the Pearl
drops between the otters and a `Badge` "Opened together" stays in the header.

**Done.** When no face-down card remains in my current view, a closing card slides in: the otter(s), a closing
line (6.4), "{n} new pieces in the mosaic" (the count of pieces turned over in this pour, a Raft number),
`Button primary` "See the mosaic" → `/mosaic`, ghost "Drop one in" → `/new?hold=1`. If my partner turns up
later and has pieces left, the shared view returns and this card moves down.

States: invalid or out-of-range `:day` (4.4) → replace with `/`. Offline → the solo view works in full; the
rim shows "You're offline, so this one's a solo tip. It all still counts." in place of the wave button. Not
paired → the solo view only.

### 3.5 Mosaic `/mosaic` and `/note/:id`

Purpose: the shared, cumulative picture of everything the two have noticed in each other.

- `Screen title="Our mosaic"`, subtitle "{n} pieces · {m} jar days" (Raft totals: `n` is the number of
  turned-over pieces, `m` the number of `us-jar.openings` documents; each part is hidden while 0).
- `SegmentedControl` "Mosaic" · "List" (remembered in `useMySetting('us-jar.view', 'mosaic')`).
- **Mosaic view**: pane cards, the pane in progress first, completed panes after it newest first. Each card
  has the pane SVG at full content width (4.8), its title, and for a completed pane "finished
  {formatDay}". Only panes within one viewport of the screen render their SVG; the rest are fixed-height
  placeholders. Tapping a piece (nearest filled cell within 28 px of the touch) goes to `/note/:id`.
- **List view**: `ListRow`s newest first, 30 at a time with "Show more": glass dot, first 60 characters of
  the note (or "{giver} saw: {title}" for a chip), giver's `Avatar`, written day. Tap → `/note/:id`.
- `/note/:id` renders the mosaic scrolled to that piece's pane with a `Sheet` holding the face-up card
  (3.2). Closing the sheet replaces the path with `/mosaic`. If the id is unknown → `/mosaic`. If the piece
  exists, is addressed to me and is not turned over → `/` (it is in my tray). If it is not turned over and I
  am its giver → `/mosaic`.
- Pieces turned over since I last looked at the mosaic (`useMySetting('us-jar.mosaicSeenAt', 0)`, updated on
  leave) sparkle once.
- Empty: `EmptyState icon="🫙" title="No glass yet" body="Every thank-you you two open lands here, and
  stays." action="Drop in a thank-you"`.

### 3.6 Widget (home dashboard card)

Light, no art beyond a 40 px vessel glyph. Line by priority: partner at the jar → "{name} is at the jar";
a pour is offered → "Jar day · ready to tip"; fresh pieces for me → "Sea glass for you"; otherwise "Our
mosaic · {n} pieces" (or "Sea-Glass Jar" while 0). Tap opens the matching route.

---

## 4. Rules and mechanics

All time comes from `now()` and `day.today()`. All pure functions below take time and identity as arguments.

### 4.1 Giving a note

- Receiver is always the partner. `kind: 'note'`.
- Quick mode sends `{ text }`; three-parts mode sends `{ parts }` with only the non-empty fields. Never both.
  Every field is trimmed; inner runs of 3 or more newlines collapse to 2.
- Complete means: `text` non-empty, or at least one part non-empty. There is no minimum length and no warning
  about short notes. Limits: `text` 500, each part 280 (hard `maxLength`).
- Mode switch conversion (`convertDraft`): quick → parts puts the text into `did`; parts → quick joins the
  non-empty parts with one newline. If the result is longer than the target field holds (280 for `did`, 500
  for the quick text), ask first with `confirmDialog` "That's longer than this holds. Trim it?"; on yes the
  text is cut at the limit, on no the mode does not change.
- `current` is optional. `about` comes only from a handoff draft in v1.
- `holdForJarDay` is true for "Save for jar day". The kit sets `openDay` (first local day on or after today
  whose weekday is `profile.jarDay`) and never moves it.
- Call: `giveThanks({ to: partner.id, kind: 'note', text?, parts?, current?, about?, holdForJarDay })`.
  The kit itself fires `moment('jar.note')` and the gift notification. **The module must not repeat either.**
- There is no edit and no take-back for notes in v1 (the kit exposes none; see 11.5). The composer's live
  preview is the review step.
- Handoff: `const h = useHandoff('new-thanks')`. When present, prefill `about` and `current` from the draft
  (drop a `current` that is not a key of the kit's `CARE_CURRENTS`; the kit passes it through unchecked) and
  ignore `draft.to` unless it equals the partner's id. Call `h.done()` on send and on leaving.

### 4.2 Where a piece is (pure `placeOf`)

```ts
type Place = 'mosaic' | 'chip' | 'held' | 'due' | 'fresh';
function placeOf(t: ThanksView, today: LocalDay): Place {
  if (t.openedAt) return 'mosaic';
  if (t.kind === 'stamp') return 'chip';
  if (!t.holdForJarDay) return 'fresh';
  return canOpenThanks(t, today) ? 'due' : 'held';
}
```

- **In the jar** = every place except `mosaic`, both directions. That is what `JarVessel` draws.
- **For you tray** = pieces to me with place `fresh` or `chip`.
- **Tucked-in line** = at least one piece to me with place `held`.
- **Yours in the jar** = notes from me with place `fresh`, `held` or `due`.
- A piece is **face-down** exactly while `openedAt` is unset. The kit hands over the text of an openable note
  before it is opened; the UI must not render text, current or subject of a face-down piece addressed to me.
- Only the receiver turns a piece over, by `openThanks(id)`. It is a plain write and works offline.

### 4.3 Jar day and when a pour is offered

`profile.jarDay` is 0 Sunday … 6 Saturday. Pure helpers in `jarDays.ts` (calendar arithmetic through
`Date.UTC`, never local milliseconds):

```ts
weekdayOf(d: LocalDay): 0|1|2|3|4|5|6           // 0 Sunday
isJarDay(today, jarDay): boolean
nextJarDay(today, jarDay): LocalDay             // first day ≥ today with that weekday (mirrors the kit's openDay)
lastJarDay(today, jarDay): LocalDay             // most recent day ≤ today with that weekday
```

Let `mine = { due, fresh, chips }` be the pieces addressed to me in those places.

- A pour is **offered to me** when `mine.due.length > 0`, or when `isJarDay(today)` and
  `mine.due.length + mine.fresh.length + mine.chips.length > 0`.
- On jar day a tip-out sweeps everything of mine: due notes, unread read-now notes and chips. On any other day
  it exists only to catch up on due notes from a jar day that went by, and it sweeps the same three groups.
- Held notes never expire and the offer never turns into a reminder: no inbox item, no badge, no copy about
  how long anything has waited.
- If the couple changes jar day, existing held notes keep their `openDay`; the chip under the jar and the
  composer's "Opens …" line use the new weekday at once.

### 4.4 The pour day `D`

```ts
function currentPourDay(today, jarDay, all: ThanksView[]): LocalDay | null {
  if (isJarDay(today, jarDay)) return today;
  const due = all.filter(t => !t.openedAt && t.kind === 'note' && t.holdForJarDay && t.openDay && t.openDay <= today);
  return due.length ? max(due.map(t => t.openDay)) : null;       // either partner's due notes
}
```

- Home's buttons use `currentPourDay`; `/pour/today` resolves to `currentPourDay(...) ?? today`.
- A wave or join link carries the sender's `D`, so the two phones share one pour even across time zones.
- `/pour/:day` accepts a syntactically valid local day with `−1 ≤ day.diff(day, today) ≤ 35` (at most one day
  ahead of my calendar, at most 35 behind). Anything else is replaced with `/`.

### 4.5 Phases and the spill

Opening document `O = us-jar.openings/D` (5.1). `since = max(O.firstTipAt ?? mountedAt, day.startOf(today))`.

- **Phase** (pure `phaseOf`): `'rim'` until `O.tips[me] ≥ day.startOf(today)`; then `'pouring'`; `'done'` is
  pouring with no face-down card in my current view.
- **Tipping** (my tap, or my partner's tip seen while I am on the rim):
  `db.merge('us-jar.openings', D, { day: D, tips: { [me.id]: now() }, ...(O?.firstTipAt ? {} : { firstTipAt: now() }) })`
  then `send({ t: 'tip', day: D })`. Two phones tipping in the same second may both write `firstTipAt`; the
  later value wins and the difference is harmless.
- **partnerHere** = `usePresence().online && usePresence().state.usJarPour === D`. While `/pour/D` is mounted
  the screen keeps `setPresence({ usJarPour: D })` and clears it (`null`) on unmount.
- **Viewers** `V` = `{ me }`, or `{ me, partner }` while `partnerHere`. The view switches live.
- **Spill** (pure `spillOf(all, V, today, since)`): every thanks `t` with `t.to ∈ V` and either
  (a) `placeOf(t, today) ∈ { due, fresh, chip }`, or (b) `t.openedAt ≥ since`.
  Notes are ordered by `(at, id)` ascending, one card each. Stamps are grouped into one handful card per
  receiver after all notes, mine first.
- **Next** for a member = their first face-down note in that order; when they have none, their handful.
- Turning over (receiver only): `openThanks(id)`. On my first turn-over after mount while `partnerHere` is
  false: `moment('jar.opened-solo')` (the kit caps it at once a day).
- Pieces my partner writes during the pour with "Save for jar day" get `openDay = today` on jar day and so
  appear in the spill at once; this is how "add a fresh one while we're here" works.

### 4.6 Opened together (the Pearl)

Evaluated on each phone while pouring (pure `togetherNow`):

```ts
togetherNow = partnerHere && spill.some(t => t.openedAt !== undefined && t.openedAt >= since)
```

That is: both partners are on the pour screen for `D` at the same moment, and at least one piece of this pour
has been turned over today, by either of them. An empty jar earns nothing.

When it first becomes true on a phone:

1. `const key = day.weekKey(D)`; if `!hasMoment('jar.opened-together', key)` call
   `moment('jar.opened-together', { key, about: jarRef })` and play the Pearl drop (8).
2. `db.merge('us-jar.openings', D, { together: true })`.

Both phones do this; the kit's keyed moment pays one Pearl, posts one feed line and raises `jarsTipped` once.
If the moment already existed on mount, no animation plays and the "Opened together" badge shows from
`O.together`. `together` is never unset.

### 4.7 The jar vessel (pure `pileOf`)

- Input: the pieces in the jar (4.2), sorted by `(at, id)` ascending; if more than 32, the newest 32 and the
  flag `brimming`.
- Slots fill bottom-up. Row capacities from the bottom: `[5, 6, 6, 6, 5, 4]`. In a `200 × 240` viewBox, slot
  `(r, c)` of a row with capacity `cap` is at `x = 100 + (c − (cap − 1) / 2) · 20 + jx`,
  `y = 204 − r · 21 + jy`, rotation `rot`, where `jx, jy ∈ [−4, 4]` and `rot ∈ [−35°, 35°]` come from three
  draws of `rng('pile:' + id)`.
- Every piece in the vessel is drawn **frosted** in one of the three plain tints (6.5), whoever it is for and
  whatever its current, so the jar shows no colour, subject or owner. Notes are 18 units across, chips 10.
- The vessel never shows a number. Its accessible name is one of "The jar is empty", "The jar has glass in
  it", "The jar is brimming".
- A piece that appears while the vessel is mounted drops in from the rim (8).

### 4.8 The mosaic (pure, in `mosaic.ts`)

- **Members**: every thanks with `openedAt` set, notes and stamps, both directions.
- **Order** `P`: by `(openedAt, id)` ascending. (A piece opened offline and synced late can land earlier in the
  order and shift later pieces by one cell; accepted.)
- **Panes**: templates `T[0..11]` (6.2). Pane `k` uses `T[k]` for `k < 12`, and `T[3 + ((k − 12) mod 9)]`
  after that, forever. A template is a list of equal-length rows of `#` (cell) and `.` (gap), at most 8
  columns and 9 rows. Capacity = number of `#`.
- **Fill order** of a template's cells: rows from the bottom row upward; left to right in the bottom row,
  right to left in the next, alternating. So a pane fills like a rising tide.
- **Assignment** `locate(i)`: piece `P[i]` goes to the pane whose cumulative capacity range contains `i`, at
  cell `i − start(k)` in that pane's fill order. The pane in progress is the first one not full.
- **Geometry**: cell size 10 units; viewBox `−3 −3 (W·10 + 6) (H·10 + 6)`. Every grid vertex `(vx, vy)`
  (`0..W`, `0..H`) is moved by `(dx, dy)`, each in `[−2.2, 2.2]`, from two draws of
  `rng(template.id + ':' + vx + ':' + vy)`. A cell's shape is the quadrilateral of its four moved vertices,
  each vertex pulled 0.6 units toward the cell's centroid (the grout), drawn with `stroke-linejoin="round"`
  and a 0.8-unit stroke in the fill colour to soften the corners. Neighbouring cells therefore fit together
  like hand-cut tiles, identically on both phones.
- **Drawing a cell**:
  - empty: outline only, dashed, `stroke-line` at 40% opacity;
  - note: full shape filled with its tone (6.5), plus a highlight facet (the triangle of the first three
    vertices scaled 0.5 toward the first vertex, white at 30% opacity);
  - chip (stamp): the same shape scaled 0.55 toward its centroid;
  - kept: an extra 0.9-unit rim in the `shell` token colour;
  - with "Marks on glass" on (9): the current's emoji centred at 4.5 units.
- **Pane completed**: the first time a phone renders a pane that has just become full (compare with
  `useMySetting('us-jar.panesSeen', 0)`), it plays the completion sheen (8), calls
  `keep({ kind: 'milestone', day: today, title: 'Finished a mosaic pane: ' + T.title, by: 'both',
  source: paneRef(k, T.title) }, { auto: true })` and `moment('jar.pane', { key: String(k), text: T.title })`
  (keyed, so both phones may call it). The keepsake's link (`/pane/:k`) redirects to `/mosaic`.

### 4.9 Keeping a favourite

- Only the receiver of a turned-over **note** can keep it.
- Keep: `db.set('us-jar.kept', id, { by: me.id, at: now() })` and
  `keep({ kind: 'letter', day: day.key(t.at), title: 'A thank-you from ' + giver.name, body: flat(t),
  by: t.from, source: noteRef(id) })`, where `flat` is `text`, or the non-empty parts joined by a newline
  (the kit trims to 500).
- Unkeep: `db.del('us-jar.kept', id)` and `unkeep(noteRef(id))`.
- Kept pieces get the gold rim in the mosaic and a small "Kept" mark in the list view. Keeping is silent: no
  reward, no notification, no feed line.

### 4.10 Guardrails (reviewers reject any change that breaks one)

1. No numeral, bar, ring or ranking tied to one partner. Collections of pieces are shown as the pieces.
2. `openedAt` is never rendered as a time or a "seen" label, and never sent in a notification.
3. The module sends no notification of its own. Partner-facing lines come only from the kit (`giveThanks`,
   thread comments) and from a wave the partner chose to send.
4. No streaks (`streaks.*` is not imported), no `stats.record`, no quota, no "it's been a while" copy.
5. Feed and inbox lines never contain the text, current or subject of a note.
6. Reply chips never frame thanks as a debt ("I owe you one" style lines are not written).

---

## 5. Data model

### 5.1 Collections owned by this module

```ts
// us-jar.openings          id: D (the pour day, 'YYYY-MM-DD')        shared · plain merges only
interface OpeningDoc {
  day: LocalDay;
  firstTipAt: number;                          // when this pour was first tipped (server ms)
  tips: Partial<Record<MemberId, number>>;     // last time each partner tipped it; never displayed
  together?: true;                             // set once by either phone (4.6); never unset
}

// us-jar.kept              id: the thanks id                          shared · set / del by the receiver
interface KeptDoc { by: MemberId; at: number }
```

Expected size after two years: about 100 openings, tens of kept docs.

### 5.2 Kit data this module uses (never written directly)

`us-common-kit.thanks` through `useThanks()`, `giveThanks`, `openThanks`, `canOpenThanks`; `us-common-kit.profile`
through `useUs().profile` and `ProfileSheet`; keepsakes through `keep` / `unkeep`; comments and reactions
through `ThreadButton`, `postComment`, `ReactionRow`, `useReactions`, `useThread`; handoff drafts through
`useHandoff`; moments through `moment` / `hasMoment`; waves through `WaveButton`.

One `useThanks()` call with no filter at the feature root feeds every screen; derive the rest with `useMemo`.

### 5.3 Private, sealed, compare-and-set, ephemeral

- **Private documents:** none. **Sealed documents (platform `sealed`):** none. Held notes are the kit's
  courtesy seal: the body is in the shared document and the kit's hook withholds it from the reader until
  `openDay`. It is a courtesy lock, not a secret.
- **Compare-and-set:** none. Every write is idempotent or converging: `openThanks` by one reader, `merge` of
  `tips[me]`, `together: true`, a kept doc keyed by the thanks id, and the keyed Pearl moment.
- **Channel `us-jar.pour`** (ephemeral, best effort, never required):
  `type PourMsg = { t: 'tip'; day: LocalDay } | { t: 'aww' }`. `tip` only makes the partner's rim react
  sooner than the document would; `aww` is decoration.
- **Presence:** `usJarPour: LocalDay | null`, set only while a pour screen is mounted.
- **Per-member synced settings** (`useMySetting`): `us-jar.mode`, `us-jar.view`, `us-jar.marks`,
  `us-jar.mosaicSeenAt`, `us-jar.panesSeen`.
- **Device-local** (`localStorage`, never synced): `us-jar.draft.v1` =
  `{ mode, text, parts, current?, hold, savedAt }`, written 500 ms after the last keystroke, cleared on send,
  ignored when older than 14 days.

---

## 6. Content needed

All content is freshly written for Otter Half and ships as small data files in `content/`. Tone: a friendly
host. Warm, short, specific, a little playful. Never a coach, never a debt, never a quota. PG-13, no
assumptions about living together, children, marriage, money, religion, drinking or ability.

### 6.1 Starters (24) — `content/starters.ts`

`{ id: string; chip: string; stem: string }`. `chip` is 3–8 words, lower case, completes "Thank you for…" or
names a kind of moment. `stem` is a sentence opening of at most 40 characters ending in a space, pointing at
the partner (other-praising) rather than at the convenience gained. Cover: unasked help, humour, small
noticing, carrying a load, calm, kindness to others, words that stuck, everyday habits, giving room, making
something nicer, effort that failed but was kind, things from long ago. Rotation: shuffle the bank with
`rng(today + ':' + me.id)`; show items 0–2; "Other ideas" advances by three and wraps.

| chip | stem |
|---|---|
| something you did without being asked | "You didn't have to, but you " |
| a moment you made me laugh | "I'm still laughing about " |
| a small thing only you would notice | "Only you would have noticed " |
| something you took off my plate | "Thank you for taking on " |
| a time you stayed steady | "When it got wobbly, you " |
| the way you treated someone else | "I loved watching you " |
| something you said that stuck | "I keep thinking about when you said " |
| a tiny habit of yours I love | "I love that you always " |
| a time you gave me room | "Thanks for giving me space to " |
| something that didn't work but was kind | "It didn't go to plan, but you " |

### 6.2 Mosaic panes (12) — `content/panes.ts`

`{ id: string; title: string; rows: string[] }`. Simple, readable silhouettes on at most 8 × 9 cells, every
cell 4-connected to the rest, capacities rising roughly as listed. Titles are ours.

| # | id | title | silhouette | capacity (about) |
|---|---|---|---|---|
| 0 | `pebble` | First Pebble | a rounded pebble | 26 |
| 1 | `wave` | Small Wave | a curling wave on a flat sea | 32 |
| 2 | `kelp` | Kelp Frond | a leaning frond with two leaves | 36 |
| 3 | `boat` | Little Boat | hull and one sail | 40 |
| 4 | `otter` | Sleeping Otter | an otter floating on its back | 44 |
| 5 | `lighthouse` | Lighthouse | tower on a rock | 48 |
| 6 | `pool` | Tide Pool | a ring with a starfish gap | 48 |
| 7 | `moon` | Moon Over Water | crescent above a waterline | 52 |
| 8 | `paws` | Two Paws | two paw prints touching | 54 |
| 9 | `gull` | Gull | a bird in flight | 56 |
| 10 | `lantern` | Lantern | a hanging lantern | 60 |
| 11 | `raft` | Raft for Two | a raft with two small shapes | 64 |

Two complete examples (top row first):

```
pebble (26)      wave (32)
.####.           ....##..
######           ...####.
######           ..##.###
######           .###..##
.####.           ########
                 ########
```

### 6.3 Reply chips (12) — `content/replies.ts`

One short line each, at most 32 characters, said by the receiver. Receiving warmly, never repaying. Examples:
"That means a lot." · "I'm so glad it landed." · "You noticing made my day." · "Anytime. Truly." ·
"Saving this one." · "I felt that." · "Reading this twice." · "You're the best kind of noticer."

### 6.4 Micro-copy — `content/copy.ts`

- Closing lines for a pour (8; pick with `rng(D)`), at most 60 characters: "That's the jar. It all stays in
  the mosaic." · "Every piece of that was real." · "Tipped, turned, treasured." · "Look what you two noticed."
  · "The jar's empty. The mosaic isn't."
- Chip under the jar: "Jar day is {weekday}" / "It's jar day".
- Home, empty: "Empty for now. Three words is plenty."
- Tucked-in line: "Something's tucked in for jar day."
- Yours-in-the-jar header: "Things you've tucked in. They're {name}'s to find."
- Rim lines and button labels exactly as in 3.4. Offline give: "It'll land when you're back online."
- Pearl: "Opened together". Pane finished: "Pane finished: {title}".
- Face-down labels: "Turn it over" · "{name}'s to turn over" · "A handful of chips" · "Gather them up" ·
  "{name}'s to gather".
- Composer helpers exactly as in 3.3.

Words to avoid everywhere: "shells" (the currency only), "streak", "score", "owe", "haven't", "waiting on",
"should", "remember to".

### 6.5 Glass tones — `glass.ts`

`type GlassTone = CareCurrent | 'plain-frost' | 'plain-mint' | 'plain-smoke'`. A note or chip with a current
uses that tone; without one it uses `plain-*` chosen by `rng('tone:' + id).int(0, 2)`. Frosted (face-down)
glass always uses a plain tone at 70% opacity with a white inner haze.

Tones are pigment data for drawn art (like an otter's fur colour), applied as inline SVG fills. They are the
one sanctioned exception to "semantic tokens only" in this module; all interface chrome uses tokens. Values are
`oklch(L C H)`; in the Night Cove theme subtract 0.08 from `L` and add 0.01 to `C`.

| tone | glass | L | C | H |
|---|---|---|---|---|
| `noticed` | sea foam | 0.82 | 0.09 | 165 |
| `told` | aqua | 0.78 | 0.10 | 215 |
| `held` | rose | 0.78 | 0.11 | 5 |
| `carried` | amber | 0.78 | 0.13 | 70 |
| `chosen` | cobalt | 0.62 | 0.15 | 262 |
| `surprised` | coral | 0.74 | 0.15 | 35 |
| `cheered` | sun | 0.88 | 0.14 | 98 |
| `played-with` | lime | 0.82 | 0.16 | 128 |
| `steadied` | deep teal | 0.58 | 0.09 | 190 |
| `given-room` | lilac | 0.78 | 0.09 | 305 |
| `plain-frost` | frost | 0.93 | 0.02 | 200 |
| `plain-mint` | pale mint | 0.90 | 0.04 | 160 |
| `plain-smoke` | pale smoke | 0.80 | 0.02 | 250 |

Care current labels, feelings and emoji come from the kit's `CARE_CURRENTS`; this module writes none of them.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through the kit's `moment()`; the module never calls `rewards`, `activity` or `stats` directly.

| Event | Who fires it | Kind | Effect (kit table) |
|---|---|---|---|
| Note dropped | the kit, inside `giveThanks` | `jar.note` | 1 Shell + 1 XP to the giver, first 3 a day; `thanksGiven` +1 |
| Stamp given | the kit, inside `giveThanks` | `thanks.stamp` | 1 XP, first 5 a day; `thanksGiven` +1 |
| First turn-over of a pour, alone | this module (4.5) | `jar.opened-solo` | 2 Shells + 2 XP, once a day |
| Pour opened together | this module, both phones (4.6) | `jar.opened-together`, key `day.weekKey(D)` | 1 Pearl + 5 Bond XP, once; feed line; `jarsTipped` +1 |
| Pane finished | this module, both phones (4.8) | `jar.pane`, key pane index | 10 Bond XP, once per pane; feed line |

Turning over a single read-now note, reacting, replying and keeping are reward-silent.

**Notifications** (all sent by the kit, none by this module):

| Event | Class | Title | Link |
|---|---|---|---|
| Note dropped (read-now or held) | gift | "{name} dropped sea glass in the jar" | `/f/us-jar` |
| Stamp given | gift | "{name} saw that: {title}" | the stamped object |
| Reply in a piece's thread | info | "{name} wrote on a piece of sea glass" | `/f/us-jar/note/:id` |
| Wave from the rim | nudge | the wave preset's line | `/f/us-jar/pour/:day` |

Reactions never notify. Nothing tells a giver that a note was read. There is no "it's jar day" notification
(no server clock, and no reminders by design); the Home card and the widget show it when the app is open.

**Activity feed:** two kinds of line only: "tipped out the jar" from the together moment and "finished a mosaic
pane: {title}" from `jar.pane`. Never the contents, never a solo opening, never a single note.

**Stats (Raft totals only):** `thanksGiven` and `jarsTipped` (kit numbers, shown by the Almanac); pieces in the
mosaic and jar days opened (derived here from documents). No per-member stat exists or is derivable from any
screen as a number.

---

## 8. Juice and delight

All sound, haptics and motion go through `@/core/fx`; motion uses the `motion` package.

- **Drop.** The composer's preview piece falls off the bottom edge (ease-in, 260 ms). On Home the new piece
  enters the vessel from the rim with a spring (stiffness 320, damping 18), lands in its slot, and its two
  nearest neighbours jiggle 2 units. Sound: `sfx.play('place')` then `sfx.tone(1568, 0.07, { volume: 0.4 })`
  40 ms later (the clink). `haptics.light()`. The same drop plays without haptics when the partner's piece
  arrives while Home is open.
- **Light through glass.** Every `Glass` has a highlight facet. The vessel has a slow diagonal sheen crossing
  it every 9 s (1.1 s sweep, 25% opacity). Fresh pieces in the tray breathe.
- **Jar day.** On jar day the vessel's cork sits beside it and the vessel rocks ±2° every 4 s while a pour is
  offered. Tipping: the vessel rotates to 115° over 500 ms, pieces tumble out along short arcs staggered
  60 ms apart, `sfx.play('whoosh')`, `haptics.medium()`, then the column fades in.
- **Turn over.** The card flips on its vertical axis (320 ms); colour floods in from the centre; four small
  glints fly outward. Chime: `sfx.tone(f, 0.6, { volume: 0.5 })` where `f` steps through
  `[523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]` Hz by the number of pieces turned over in this pour so
  far (wrapping), so a pour plays a rising scale. `haptics.tap()`. The partner's phone plays the same note at
  half volume, no haptic.
- **Handful.** Chips scatter out of a cupped shape, each with a quick chime two steps apart.
- **Otters.** The receiver's `OtterAvatar` leans toward a piece as it turns and looks pleased afterwards (use
  the moods `docs/api/ui.md` lists; default mood if none fits). In the shared view the two otters sit touching.
  Tapping my otter sends `aww` (at most one per 800 ms): my otter hops on both phones and three hearts rise
  (`floatText('♥', el)`), `sfx.play('pop')` on the receiving phone.
- **Pearl.** A pearl drops from the top edge, bounces once between the otters and settles into the header
  badge; `sfx.play('pearl')`, `haptics.success()`, `celebrate('pearls')`.
- **Into the mosaic.** Leaving a reveal, the piece flies to the mosaic card. On the mosaic, new pieces sparkle
  once; a finished pane gets one full sheen sweep and its title fades in, with `sfx.play('success')`.
- **Reduced motion:** no rocking, tumbling, flying, breathing or sheen. Flips become 120 ms cross-fades.
  Chimes still play if sound is on.

---

## 9. Accessibility and settings

- Every interactive thing is a real `<button>` with a name: "Turn over a piece from {name}", "Turn over a
  chip from {name}", "Thank-you from {giver} to {receiver}, written {day}, {current label}".
- The pour column is an `aria-live="polite"` region; a turn-over announces "From {giver}: {text}" once.
- Colour is never the only signal: the current's emoji and label appear on every face-up card; "Marks on
  glass" overlays emoji in the mosaic; kept pieces have a rim and a text mark in the list.
- Mosaic cells are about 41 px at 360 px wide, so taps resolve to the nearest piece within 28 px, pieces are
  also focusable in fill order (`role="button"`, `tabIndex=0`, Enter / Space), and the **List** view is a
  complete alternative with standard rows.
- Text scales to 200%: trays wrap, the pour is a single column, the composer's controls stack.
- Touch targets are at least 44 px, including chips (padded hit area). Nothing scrolls horizontally at 360 px.
- Both themes; chrome uses semantic tokens only; glass tones have Night Cove variants (6.5).
- **Settings sheet** (from Home): "Jar day: {weekday}" row that opens the kit's `ProfileSheet` (`focus="week"`),
  where the couple picks the weekday; `Switch` "Marks on glass" (`us-jar.marks`, default off). Sound, haptics
  and motion follow the device preferences. There is deliberately no notification setting, no reminder
  setting, and nothing that shows what the other person has or has not opened.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-jar` is clean; the module imports only `@/core/*`, `@/kits/us-common-kit`,
   installed packages and its own folder; it writes only `us-jar.openings` and `us-jar.kept`.
2. A three-word note in Quick mode can be dropped in two taps after typing; a note with only "What it meant to
   me" filled is accepted; an all-blank note cannot be sent; limits are 500 and 280.
3. Tapping a starter chip fills its stem into an empty field and never overwrites typed text; "Other ideas"
   rotates through all 24; the same three show all day for one member.
4. Choosing a care current changes the preview glass at once, and the turned-over piece has that colour and
   the current's label on both phones.
5. A read-now note appears in the receiver's For you tray as frosted glass with no text; "Turn it over" shows
   the text, plays a chime and moves the piece into the mosaic on both phones.
6. A held note shows the receiver no text, colour or subject before `openDay`; Home says only "Something's
   tucked in for jar day."; the giver can read it under "Yours in the jar".
7. A stamp given through `ThanksStamp` in another module shows up here as a chip for its receiver and joins the
   mosaic at 0.55 scale once turned over or gathered.
8. `placeOf`, `currentPourDay`, `nextJarDay` and `lastJarDay` pass their unit tests for every weekday,
   "today is jar day", a changed jar day, and a due note left over from an earlier jar day.
9. On jar day "Tip out the jar" is offered when something is mine to turn over; pieces turn over strictly one
   at a time, oldest first; the handful gathers all chips at once; the closing card shows the pour's total.
10. Opening alone grants 2 Shells once that day and no Pearl, posts nothing to the feed, and leaves every
    piece in the mosaic.
11. **Two-phone scenario** (`e2e.play.mjs`): A opens Jar settings and sets jar day to today's weekday. A drops
    a read-now note "Thanks for the tea" tagged Carried; B sees a frosted piece, turns it over, reads the
    text, reacts 🫶 and taps a reply chip; A sees the piece under Just landed with B's reaction. A drops a
    second note with "Save for jar day"; B's Home shows no text for it. B drops a held note for A. Both tap
    "Tip out the jar"; both phones show both otters and "Tip it out together"; A tips; B's phone starts
    pouring by itself; each turns over their own piece while the other phone shows it face-up within two
    seconds; "Opened together" appears on both; the wallet shows one more Pearl; the feed has one "tipped out
    the jar" line. The mosaic shows 3 pieces on both phones in the same cells.
12. Reloading mid-pour returns to the pouring phase with the same cards; `/pour/today`, `/note/:id` and the
    kit's inbox links all land on the right screen from a cold start.
13. The together moment is paid once even when both phones fire it and when the screen is reopened later the
    same week; an empty jar on jar day pays nothing.
14. `locate()` puts piece `i` in the same pane and cell on both phones; the cell geometry for a template is
    identical across runs; every template is connected, within 8 × 9, and has equal-length rows; after pane
    11 the sequence continues with `T[3]`.
15. Keeping a note (receiver only) adds the gold rim on both phones and one `letter` keepsake; unkeeping
    removes both; the giver sees no keep button.
16. **Offline scenario:** with A's network off, A drops a note and turns over a waiting one; both work with
    `SyncWave` shown; on reconnect B receives the note and sees A's piece in the mosaic.
17. Not paired: Home, mosaic and settings render; the composer shows `PartnerGate`; nothing throws.
18. **Guardrail audit:** no screen shows a number attached to one partner; no string contains "haven't",
    "waiting on", "owe" or "streak"; `streaks` and `stats.record` are not imported; no notification or feed
    line contains note text; `openedAt` is never rendered as a time.
19. Works in light and Night Cove themes at 360 px with no horizontal scroll; with reduced motion on there is
    no looping animation; the mosaic's List view exposes every piece to a screen reader.
20. A handoff from a stamp ("Say more") opens the composer with the subject chip and current prefilled; the
    sent note carries `about`; `useHandoff` returns `null` afterwards.

---

## 11. Build notes

### 11.1 Size

M, about 1,400 lines without tests: logic 330, glass and vessel and pane art 300, screens 620, content 150.

### 11.2 Suggested files (`src/features/us-jar/`)

```
feature.ts          manifest: id 'us-jar', title 'Sea-Glass Jar', tagline 'Thank-yous that grow into a mosaic',
                    icon '🫙', order 80, needsPartner false, load App, widget Widget, shelf 'remember',
                    models ['shared-state', 'same-room'], minutes [1, 5], soloPlay 'prepare', offlineSolo true,
                    keywords ['thanks', 'gratitude', 'appreciation', 'jar'], tags ['gratitude'],
                    quickActions [{ id: 'thank', label: 'Drop in a thank-you', icon: '🫙', link: '/f/us-jar/new' }],
                    description 'Small, specific thank-yous turn into sea glass, tip out once a week and build a
                    mosaic that only ever grows.'
App.tsx             useUs(), one useThanks(), route table, redirects
refs.ts             jarRef, noteRef, pourRef, paneRef
jarDays.ts          weekdayOf, isJarDay, nextJarDay, lastJarDay, currentPourDay      + jarDays.test.ts
pieces.ts           placeOf, mineOf, inJar, justLanded, flat                          + pieces.test.ts
pour.ts             phaseOf, spillOf, nextFor, togetherNow, chimeFor                  + pour.test.ts
mosaic.ts           orderOf, paneFor, fillOrder, locate, cellShape, validateTemplate  + mosaic.test.ts
pile.ts             pileOf (vessel slots)                                             + pile.test.ts
compose.ts          convertDraft, isComplete, toThanksInput, startersFor, draft store + compose.test.ts
glass.ts            tones, toneOf, cssColor(tone, theme)                              + glass.test.ts
Glass.tsx           one piece of glass (seeded blob; frosted / chip / kept variants)
JarVessel.tsx       the jar drawing with its pile, sheen and drop-in
PieceCard.tsx       face-down / face-up card, reply chips, keep button
Home.tsx  Composer.tsx  Pour.tsx  Mosaic.tsx  Pane.tsx  SettingsSheet.tsx  Widget.tsx
content/            starters.ts, panes.ts, replies.ts, copy.ts
e2e.play.mjs  README.md
```

`Glass` shape: 6 vertices on a circle with radii `0.72–1.0` from `rng('glass:' + seed)`, joined by quadratic
curves through the edge midpoints, so each piece has its own tumbled outline and is the same on both phones.

### 11.3 Pure logic that needs unit tests

- `jarDays`: all seven weekdays; today is jar day; year and month boundaries; `currentPourDay` for jar day,
  leftover due notes, mixed `openDay`s after a jar-day change, and `null`.
- `pieces`: `placeOf` for every combination of kind, hold, `openDay` before / on / after today, and
  `openedAt`; tray, tucked-in and yours-in-the-jar membership; sealed views never yield text.
- `pour`: `phaseOf` across a day boundary; `spillOf` solo and shared, ordering, handful grouping, pieces
  opened before `since` excluded, pieces opened after included; `nextFor`; `togetherNow` truth table;
  `chimeFor` wrap-around.
- `mosaic`: order stability; `locate` at pane boundaries and past pane 11; boustrophedon fill order on both
  example templates; vertex jitter determinism and bounds; inset shape stays inside its cell's jittered
  quad; every shipped template passes `validateTemplate`.
- `pile`: slot coordinates, the 32-piece cap and `brimming`, determinism by id.
- `compose`: completeness, trimming, both conversions including the over-length paths, starter rotation
  determinism and wrap, draft expiry.
- `glass`: every `CareCurrent` has a tone; plain tone choice is deterministic; Night Cove adjustment.

### 11.4 Kit and platform behaviour relied on

| Assumption | Used for | If it does not hold |
|---|---|---|
| `useThanks()` with no filter returns both directions, with `sealed` views for held notes to me | everything | Call it twice (`to: me`, `from: me`) and merge |
| `openThanks` is a plain optimistic write | offline turn-over | Queue the call until online and keep the card flipped locally |
| `giveThanks` fires `jar.note` and the gift notification itself | 4.1 | If the kit does not, call `moment('jar.note')` and `notify.partner` with the kit spec's key |
| `canOpenThanks` accepts a `ThanksView` | `placeOf` | Compare `openDay <= today` directly |
| `hasMoment`, keyed `moment` and the rows `jar.opened-together`, `jar.opened-solo` exist | 4.5, 4.6 | Guard the animation with `O.together` only |
| `ProfileSheet` contains the jar-day chips | settings | Render seven chips here and patch `jarDay` through `useTogetherProfile` |
| `usePresence().state` carries keys set by `setPresence` | `partnerHere` | Fall back to `O.tips[partner]` within the last 2 minutes plus `usePresence().online` |
| `notify.markAllRead('us-jar')` (docs/api/services.md) | Home mount | Call `notify.clear('us-thanks:' + d)` for today and yesterday |
| `OtterAvatar` is exported by `@/core/ui` | rim, pour | Use `Avatar` |
| `sfx.tone(freq, seconds, opts)` exists | chimes | Use `sfx.play('tick', { pitch })` |

### 11.5 Requests to file with the kit owner (`docs/requests/us-jar--*.md`)

1. `takeBackThanks(id)` for a giver's own unopened note, so the composer can offer a ten-second undo and
   "Yours in the jar" can offer "Take it back". Until then, v1 has no undo.
2. (Done: the `jar.pane` moments row is in the kit's table.)

### 11.6 Risks

- **Read state is visible by inference.** A piece appearing in the shared mosaic tells its giver it was
  opened. That is accepted as a deliberate act, like opening a gift in front of someone; the rule that
  matters is that no time, label or notification is ever attached to it.
- **Order shifts.** A late-syncing offline open, or a stamp taken back, moves later pieces by one cell.
  Rare and cosmetic. Do not "fix" it by storing cell indexes without a compare-and-set design.
- **Courtesy seal.** Held notes are hidden by the kit's hook, not by the server. Fine for thank-yous; do not
  reuse the pattern for real secrets.
- **Presence flicker** could drop the shared view for a second mid-pour. Debounce `partnerHere` going false by
  3 seconds; going true is immediate.
- **Scope creep toward a scoreboard.** Any request for "who gives more", weekly counts, or reminders is out of
  scope by design (4.10).

### 11.7 v1 and later

**v1 (must ship):** composer with starters, quick and three-part modes, care current, read-now and
save-for-jar-day; Home with the vessel, For you tray, tucked-in line, Just landed, mosaic card and "Yours in
the jar"; chips from stamps; jar day with rim, solo and shared pours, handful, chimes, the together Pearl and
the solo reward; reactions, reply chips and threads on pieces; the mosaic with 12 panes, piece sheet and list
view; keeping a favourite; settings sheet; widget; handoff target.

**Later, in this order:**

1. **Kinds of care we have noticed.** A third mosaic view that regroups the same pieces into pools by care
   current, each labelled with the current's name and feeling line, sized by its pieces, with no numbers.
   Only currents that have at least one piece are shown, and the pools are never split by person.
2. **Resurfacing.** At most once a week, a banner at the top of Home for a turned-over note written on this
   calendar day (±3 days) in an earlier year: to the receiver "A year ago {name} thanked you for…", to the
   giver "A year ago you thanked {name} for…", with the first 80 characters, "Read it" and, for the receiver,
   "Keep it". Chosen with `rng(weekKey)`; shown ids remembered in `useMySetting('us-jar.resurfaced', [])`
   (last 50) so nothing repeats within a year.
3. Undo and take-back, once the kit provides it.
4. One-phone jar day (pass the phone), a printable pane, choosing `about` from inside the composer, a slow
   "light through the window" time-of-day tint on the mosaic.

---

## Changes

Critic pass. Check these if you have already coded them:

- `jar.pane` is in the kit's table: call it without an existence check; it pays 10 Bond XP and posts a feed line (4.8, 7).
- `paneRef` added (3). `notify.markAllRead('us-jar')` on Home (3.1, 11.4).
- Sending handles `giveThanks` resolving to `''` (3.3); a handoff's `current` is validated (4.1).
- Manifest fields added (11.2).
