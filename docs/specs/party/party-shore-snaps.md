# Shore Snaps — `party-shore-snaps`

Kind: feature · Size: M · Priority: 3 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-shore-snaps` · Folder: `src/features/party-shore-snaps/` · Domain overview:
`docs/specs/party/_overview.md`

Two-player model used (overview 3.4): **B** (shared board: both edit small documents at any time). Co-op, fully
async. Where this file and a kit's own spec disagree on a call name, the kit wins; the rules, shapes and numbers
here still hold. Section 11.4 lists the kit assumptions with fallbacks, so nothing here blocks on a question.

Words used below: a **grid** is one week's nine tiles; a **tile** is one prompt and its photo; a **hunt** is a
three-tile Quick Hunt; a **snap** is a photo on a tile.

---

## 1. Summary and fantasy

Two otters comb the shore for small treasures and bring them home to the same rock. Every week the couple gets a
three-by-three grid of photo prompts: "Evidence of a small victory." "The view from exactly where you are
sitting." Either partner fills any tile by taking or choosing a photo. Three in a row makes a small splash. All
nine make a collage with the week's date on it, kept for good.

It is fun for two because one grid holds two days at once. Your partner's bus stop sits next to your kitchen
window, and nobody had to think of anything to say. A photo takes ten seconds, so it fits a week where nothing
else does.

There is no loser, no deadline and no reminder. A week that ends with two photos is a two-photo week, and it goes
into the album looking just as intended.

**First thirty seconds.** The first open deals nine shells onto the sand, which turn over one after another to
show nine tiny prompts. One tile glows with the label "Try this one": always something within arm's reach. Tap,
take a photo, and it develops from pale to full colour in its place.

**After a month.** Two hundred prompts give twenty-two weeks before the deck turns over. The album becomes a
diary neither partner had to write, the collages collect on the Sandbar shelf, and each week's mix differs.

---

## 2. Modes and two-player model

| Mode | What it is | Tiles | Ends |
|---|---|---|---|
| `week` | The shared weekly grid, one per Raft per ISO week | 9 | when the week does; a full grid earns the collage |
| `hunt` | Quick Hunt, standalone or as a date-night stage | 3 | when either partner taps "That's a wrap", or 24 h after it started |

**Both modes are model B.** Any tile can be filled by either partner at any time. There are no turns and nothing
is sealed. Claiming a tile is a compare-and-set write, so two people can never overwrite each other's photo by
accident.

**What each partner sees**

| Moment | Partner A | Partner B |
|---|---|---|
| A opens first on Monday | Nine shells turn over; the grid is created | nothing (no notice for a new grid) |
| B opens later | nothing | The same nine prompts, already face up, same order |
| A opens a tile's camera | Tile sheet, then camera | If B is in the grid: that tile shows A's otter with "Mika is on this one" |
| A's photo lands | It develops on the tile, with A's colour as a thin frame | In the grid: the same develop animation, live. Elsewhere: at most one inbox line a day (7.2) |
| B reacts | A small stamp appears on the photo's corner | B picks one of three stamps |
| A line completes | A wave runs through the three tiles on both open phones | Same; if away, it plays once on the next visit |
| The ninth photo lands | Collage scene | Same if there; otherwise it plays on the next visit |

**When the partner is away** nothing is blocked. The grid always offers at least two of these:

1. Fill any empty tile, or replace or caption one of my own photos.
2. Swap a prompt that does not suit (two per grid, shared).
3. Start a Quick Hunt alone; the partner can add to it for 24 hours.
4. React to photos the partner has added.
5. Browse the album.

A full grid offers the collage, a Quick Hunt and the album. No screen says what a partner has not done, and the
two partners' photo counts are never shown next to each other.

**When I am offline.** The current grid, the album and photos already cached on the phone are readable. Taking or
choosing a photo opens the preview sheet, and its primary button reads "Needs a connection". The chosen photo
stays in the open sheet and can be saved to the phone. Stamps and captions queue and sync later. New grids, new
hunts, swaps, replacing and removing need a connection; their buttons are disabled with one line of explanation.

**Not paired yet.** Everything works alone. `Screen` is used throughout, stamps are hidden, and the album
simply holds one person's photos until the partner joins.

**Different time zones.** The week is the ISO week (Monday start) of each phone's own local day. Around a Sunday
night the partners may be on different grids for some hours. Both grids are shared documents, so nothing breaks.
If a grid exists for the week after mine, the header shows "Mika's Monday has already started" with a link to it,
and I may add photos there.

---

## 3. Screens and flows

### 3.1 Routes (inside `/f/party-shore-snaps`)

| Route | Screen |
|---|---|
| `/` | This week's grid (home) |
| `/w/:week` | A given week's grid. `:week` is `YYYY-Www`. Unknown or malformed: go to `/album` with toast "That week has drifted off." |
| `/w/:week/t/:i` | The same grid with the tile sheet open (`:i` 0–8) |
| `/hunt/:id` | A Quick Hunt |
| `/album` | Past grids and hunts |
| `/go/:blob` | play-kit handoff route, handled by `usePartyEntry()` |

The root component is `<PartyProviders moduleId="party-shore-snaps">`. Sheets are routes or history entries, so
the phone's back gesture closes them.

### 3.2 This week's grid (`/`)

Top to bottom at 390 px:

1. **Header** (`Screen` title "Shore Snaps"). Right side: album button (aria-label "Album") and an overflow menu:
   "Prompt packs" (`PackShelf`), "Comfort" (`ComfortPanel`), "How it works".
2. **Date line**, e.g. "Week of 7 December", and the partner's small otter when they are in the game.
3. **The grid**: 3×3 squares, gap 8 px, 16 px gutters. At 360 px a tile is 104 px.
4. **Progress line**: "4 of 9 found" (a `Meter`, `of` 9), then "2 swaps left" as plain small text.
5. **Actions**: "Quick Hunt" (or "Join the hunt" when one is open), and after completion "See the collage".
6. **HostLine**, one line picked by grid state (6.4).

Tile states:

| State | Look | Tap |
|---|---|---|
| empty | sand-coloured card, one glyph for its bucket, the prompt's `short` text (max 3 lines, 13 px) | opens the tile sheet |
| suggested | as empty, with a soft glow and "Try this one"; only while I have no photo in this grid | tile sheet |
| aimed | as empty, with the partner's small otter | tile sheet, with the note "Mika is on this one. There are others, or go for it too." |
| developing | photo at 20% saturation easing to full over 900 ms | nothing until settled |
| filled | photo (square crop), 3 px frame in the author's colour, author initial in a corner, stamp if any | photo view |
| resting | glyph and "This one is resting", with "New prompt" | replaces it, free (4.4) |
| closed | a past week's empty tile: pale sand with a small paw print, no text | nothing |

The author's initial sits beside the coloured frame, so colour is never the only signal.

### 3.3 Tile sheet (empty tile)

- `PromptCard` with the full `text`. If the card has an `apart` text, use it unless Tonight is set to together.
- Primary: **Take a photo** (`<input type="file" accept="image/*" capture="environment">`).
- Secondary: **Choose a photo** (the same input without `capture`).
- Tertiary: **Swap this prompt** ("2 left this week") and `CardMenu` ("Not for us").
- One line of small print, always: "Things and places, or the two of you. Ask before anyone else is in the shot."

After a file is chosen, the sheet becomes the **preview**:

- Square preview from an object URL, exactly as the tile will crop it.
- `SegmentedControl` "Crop": Left / Middle / Right for a landscape photo, Top / Middle / Bottom for a portrait
  one; hidden for a square. It changes only the crop position; the full photo is kept.
- Caption field, optional, 60 characters, placeholder "Say something, or let it speak."
- Primary **Add to the grid**. Secondary **Take another**. Text button **Save to my phone** (`<a download>`).
- While uploading: the button shows progress text "Bringing it ashore" and is disabled. The sheet can be closed;
  the upload still finishes and claims the tile.

### 3.4 Photo view (filled tile)

- The full photo, uncropped, on a dark scrim; the prompt text, caption, author name and day beneath.
- Swipe left or right, or previous and next buttons, move through the filled tiles of this grid.
- `StampTray` under the partner's photos only.
- Actions menu: **Edit caption** (author only), **Replace photo** (either), **Save to my phone**,
  **Remove photo** (either). Remove asks through the platform confirm dialog: title "Remove this photo for both
  of you?", body "It leaves the grid and the collage. Copies already saved to a phone stay there.", buttons
  "Remove" and "Keep it".

### 3.5 Collage scene

Plays once per member per grid (8.2). Shows the composed image, `SummaryCard` with the rewards, and the actions
"Save to my phone", "Back to the grid" and "Quick Hunt". It opens again any time from "See the collage", without
rewards or animation.

### 3.6 Quick Hunt (`/hunt/:id`)

- "Quick Hunt" on the grid opens a small sheet: "Three things. About fifteen minutes. Nobody is counting." with
  **Start** and a **Show the timer** switch (default on, remembered per member).
- The hunt screen shows three full-width tiles (photo area 16:9, prompt beside or under it), a calm
  `CountdownRing` in the header, and **That's a wrap** at the bottom.
- The tile sheet and photo view are the same components as for the grid. There are no swaps; "New prompt" is
  free, once per tile.
- At zero the ring turns into a small shell and reads "The tide's in. Take your time." Nothing closes.
- **That's a wrap** ends the hunt for both. If the partner was in it, their screen moves to the summary too.
- Summary: the photos in a row, one host line, rewards, **Done** (`leaveTo(returnTo)` when launched).

### 3.7 Album (`/album`)

- Newest first. Each week is a card: the live 3×3 mini grid, "Week of 7 December", and "7 found" or "All nine".
  Hunts appear in the same list as a three-photo strip with the day.
- Cards render in pages of 12, with "Show more". Images are lazy.
- Tap a week to open `/w/:week`; tap a hunt to open `/hunt/:id` read-only.
- Empty: `EmptyState` "Your first week goes here. Any nine small things will do."
- A grid with no photos at all is not listed.

### 3.8 Flows

- **Suggested tile (the sixty-second door).** `usePartyEntry()` with mode `tile`, or with mode `hunt`,
  `rounds: 1` and no launch, opens the tile sheet of the suggested tile: the first
  empty tile in layout order with category `near`, else `any`, else `you`, else any empty one. With no empty
  tile it opens `/` and suggests a Quick Hunt.
- **Entry with mode `hunt` otherwise** opens or joins a hunt (4.7).
- **New week while the app is open.** `useToday()` changes at local midnight; if the week changed, `/` moves to
  the new grid with a short tide animation. An open tile sheet stays open, and its photo may still land on the
  old grid (4.2).

---

## 4. Rules and mechanics

### 4.1 Prompt buckets and the weekly mix

Every card has one `category`:

| Category | Meaning | Per grid | Per grid, Tonight = together | Bank |
|---|---|---|---|---|
| `near` | indoors, within arm's reach | 2 | 2 | 45 |
| `out` | outdoors, always possible from a window | 2 | 2 | 45 |
| `any` | wherever you are | 2 | 1 | 45 |
| `you` | about your partner, or the two of you | 2 | 2 | 45 |
| `pair` | nicest together, with an apart wording | 1 | 2 | 20 |

Tonight only changes the mix; it never removes a tile. Every card can be done alone and apart, so the grid is
always fillable by one person on one sofa.

**Two deliberate tagging choices**, because deck-kit filters are hard:

- Every card has `setting: 'anywhere'`. Deck-kit deals `together` and `apart` cards only when Tonight is set to
  match, which would empty most of a week-long grid. The together/apart balance lives in `category` and in the
  `apart` wording instead.
- No card carries `needs: ['camera']`. If one partner privately avoids camera cards, the whole deck would come
  up empty and give that private choice away. Taking part is a choice per tile here, and choosing an existing
  photo of an object is always enough. `needs: ['movement']` is allowed on at most 10 `pair` cards.

### 4.2 Creating the weekly grid

`gridId` is the week key, e.g. `2026-W50`, from `day.weekKey()`.

1. On opening `/`, wait for the grids and tiles collections and the deck to be ready. If the grid document
   exists, show it.
2. If it does not exist and I am offline, show the latest album grid and "A fresh grid washes in when you're
   back online."
3. If the partner is in the game (`usePresence().at` starts with this module's route), the member with the lower
   id deals at once and the other waits up to 4 seconds before dealing too.
4. Deal per bucket: `deal(n, { categories: [bucket] })`, sequentially. If a bucket gives fewer cards than asked,
   fill from `any`, `near`, `you`, `out` in that order. Drop duplicate ids. If the deck still gives fewer than
   nine, the remaining tiles use the built-in id `free` ("Anything you like. A free square.").
5. Shuffle the nine ids with `rng(seedFrom(space.id, gridId))` and write one `db.batch`: the grid and its nine
   tiles, each `set` with `ifRev: 0`.
6. `ConflictError`: the partner's grid won. Use it and call `deck.skip(id)` for each of my dealt cards, so they
   return later in the tide. Any other error: keep nothing, show "Try again".

**Open and closed.** A grid accepts new photos on empty tiles while its week is my current or next week. After
that empty tiles are closed, with one exception: a tile sheet opened before the week turned may still finish.
Photos already placed can be replaced, captioned, stamped or removed in any week, and a tile emptied by removal
in a past week becomes closed.

### 4.3 Adding a photo

1. Take the `File`. If its type is `image/gif`, draw its first frame to a canvas and use that JPEG. The platform
   uploads small GIFs untouched, and this module always wants its files re-encoded without camera metadata.
2. `blobs.upload(file, { maxEdge: 1080, quality: 0.78 })`.
3. Write a private `loose` document for the new blob (5.4).
4. Claim: `db.update` on the tile, with an `fn` that throws `TileTaken` when `photo` exists, else sets it together with
   its caption (`captions: { [blob]: text }`).
5. On success delete the `loose` document, play the develop animation, and run the finishers (4.6).
6. On `TileTaken`: a sheet shows both photos side by side: "You both found this one." Buttons: **Keep Mika's**
   (removes my blob) and **Use mine** (the replace path, 4.5). Closing the sheet counts as "Keep Mika's".

Errors, all with the photo still in the preview:

| Error | Copy |
|---|---|
| `OfflineError` | "No signal out here. Your photo is safe on this screen; try again in a moment." |
| `too_large` with the storage-full message | "The photo chest is full. Removing a few older photos makes room." with **Open the album** |
| other `ApiError`, e.g. not an image | "That file wouldn't open. A photo from your camera roll works best." |
| `rate_limited` | "That's plenty for one day. More room tomorrow." |

### 4.4 Swapping a prompt

- Empty tiles only. Two per grid, shared by both partners (`MAX_SWAPS = 2`).
- Deal one card from the same bucket (falling back as in 4.2), then one batch: `merge` the grid
  `{ swaps: n + 1 }` and `merge` the tile `{ card: newId }`, both with `ifRev`. Then `deck.skip(oldId)`.
- `ConflictError`: `deck.skip(newId)`, re-read, and retry once if a swap is left and the tile is still empty.
- **Free replacements** do not count: a prompt that resolves to `resting`, and one just retired with "Not for
  us". They write only the tile, with `ifRev`.
- A filled tile whose prompt is resting keeps its photo and shows no prompt text anywhere.
- At zero swaps the button is replaced by "Both swaps used. A loose reading of the prompt always counts."

### 4.5 Replacing, removing, captioning, stamping

- **Replace**: upload, `loose` document for the new blob, then `db.update` that sets the new `photo` only if the
  current `photo.blob` is the one I was looking at. On success write a `loose` document for the old blob and
  remove that blob. The photo's stamp and caption go with it (`stamps: null`, and
  `captions` holding only the new photo's).
- **Remove**: write a `loose` document for the blob, `db.update` the tile to `photo: null, captions: null, stamps: null` (only if
  `photo.blob` still matches), then `blobs.remove`, then delete the `loose` document.
- **Caption**: author only, trimmed, at most 60 code points; `db.merge` of `captions.<blobId>` (an empty caption
  merges `null`). It is keyed by blob, like stamps, and never written inside `photo`: a queued merge into a photo
  that was removed meanwhile would create a photo without an image.
- **Stamp**: only on the partner's photo. Plain `db.merge` of `stamps.<blobId>.<myId>`, so a stamp can never
  attach to a replaced photo. Also call `giveStamp(author, stamp, { moduleId, label, roundKey })` with `label`
  the card's `short` text and `roundKey` `ss.<gridId>.<i>.<first 8 characters of the blob id>`.
- Any of these on a completed grid also refreshes the collage (4.8).

### 4.6 Lines and the full grid

Line index `k`: rows 0–2 (top first), columns 3–5 (left first), diagonals 6 (0-4-8) and 7 (2-4-6). A line is
complete when its three tiles have photos, whoever took them.

`runFinishers(gridId)` runs after every tile change while the module is open, on mount for the current and the
previous week, and whenever I open any other week. It is safe to run any number of times:

- **Line**: for each complete line that holds at least one photo of mine and has no receipt for me,
  `finishPlay` with target `ss.<gridId>.l<k>`.
- **Full grid**: when nine photos are present and `grid.done` is absent, `db.update` the grid with
  `done: { at, by }`, `by` being the distinct authors at that moment. `done` is never unset or changed, even when
  photos are later removed. Once `done` and `collage` exist and I am in `done.by`, `finishPlay` with target
  `ss.<gridId>`.

Payment follows the target ids, so removing and refilling a photo pays nothing further. A line that is broken
before a partner next opens the game is not paid to that partner; the full grid still is.

### 4.7 Quick Hunt

- Mix: one `near`, one `you`, and one `any` (or one `pair` when Tonight is together). Fallbacks as in 4.2.
- Standalone id: `h.<local day>.<n>`, `n` counting from 0 the hunts already stored for that day. At most one hunt
  is open per Raft: if one exists that is not wrapped and is younger than 24 hours, "Start" joins it.
- Launched id: `handoffSessionId(launch)`. Both phones derive the same id, so the second one joins.
- Creation is one batch (hunt and three tiles, `ifRev: 0`); on `ConflictError` skip my cards and join.
- `launch.rounds` is ignored; a hunt always has three tiles.
- Timer: 15 minutes from `startedAt`, computed from `now()`. It is decoration: no rule reads it.
- **Wrap** writes `done: { at, by }` once through `db.update` (an existing `done` is kept). `by` is the distinct
  authors of the photos on its tiles at that moment, sorted; empty when there are none. A hunt older than
  24 hours without `done` is shown as wrapped, and the next member to open it writes `done`.
- After wrap, empty hunt tiles close. Existing photos keep all the actions of 4.5.
- Each member's phone calls `finishPlay` (7.1). A hunt with no photos finishes with tier `none`.

### 4.8 The collage

**Image.** 1080 × 1350 canvas, always the light palette whatever the app theme. Margins 44; cells 320 × 320 with
16 px between columns; each cell has a 56 px caption strip under it and rows repeat every 392 px starting at
y = 130. Header: "Shore Snaps" (display font, 44 px) at the left and the week's date at the right. Footer: the
authors' names in small text. Photos are cropped square around `focus`. Captions use 22 px body text on at most
two lines, then an ellipsis. A tile without a photo is drawn as a pale shell. Wait for
`document.fonts.load(...)` for both fonts first, and load photos with `crossOrigin = 'anonymous'`.

**Who composes.** The phone that wrote `done` composes straight away. Any other phone looking at a grid with
`done` and no `collage` composes after 10 seconds. Upload the result (`maxEdge: 1350, quality: 0.85`), write a
`loose` document, then `db.update` the grid, setting `collage` only if it is absent. The slower phone removes its
own blob.

**If composing fails** (decode error, out of memory, tainted canvas), retry once, then store
`collage: { blob: null, sig }`. The app shows the live grid in place of the image, and the keepsake uses the
glyph preview.

**Keeping it honest.** `sig = hash32(JSON.stringify([[blob, focus, caption], …]))` over the nine tiles. The
collage image contains the photos, so a removed photo has to leave it too. When `sig` no longer matches:

1. `db.update` the grid to remove `collage`; write a `loose` document for the old blob; remove that blob;
   `removeKeepsake('k.ss.<gridId>')`.
2. If at least one photo is left, compose again, store `collage`, and
   `saveKeepsake(keepsake, { id: 'k.ss.<gridId>', announce: false })`.
3. If none is left, store `collage: { blob: null, sig }` and save no keepsake.

For removals and replacements step 1 runs at once. Caption and crop changes wait 3 seconds for further edits. The
phone that made the change does the work; any phone that later finds `done` without a matching `collage` repairs
it after 10 seconds. Hearts on a rebuilt keepsake start fresh; this is accepted.

### 4.9 Deck completion and constants

When the deck handle reports `justCompletedCycle`, show `DeckCompleteCeremony` on the grid screen after any
running flourish, and call `rewardDeckComplete({ moduleId, deckId: 'party-shore-snaps.prompts', cycle, deckTitle:
'Shore Snaps' })` with the cycle that was just finished. `CardMenu`'s `onRetired` triggers the free replacement
of 4.4.

Constants: `GRID = 9`, `HUNT = 3`, `MAX_SWAPS = 2`, `CAPTION_MAX = 60`, `HUNT_MS = 900000`, `HUNT_OPEN_MS = 86400000`,
`LOOSE_MS = 600000`, `PHOTO_EDGE = 1080`, `PHOTO_Q = 0.78`, `REPAIR_MS = 10000`, `DEAL_WAIT_MS = 4000`.

### 4.10 Edge cases

- Both fill the same tile: 4.3 step 6. Both fill the last two tiles at once: whichever phone sees nine first
  writes `done`; the other finds it there.
- App killed between upload and claim: the `loose` document leads to a clean-up (5.4). Killed before the `loose`
  document is written: one unused image remains in storage. Accepted.
- Photo file missing (404): the tile shows a pale shell and "This photo has drifted off", with Replace and Remove.
- Partner removes a photo I have open: the view closes with the toast "That photo was put back in the sea."
- A partner leaves the Raft: photos stay; the author shows as "someone" if the member is unknown.
- Clock or zone change: the grid of the new local week is shown; old grids are untouched.
- Unknown card id after an update: treat as `resting`.

---

## 5. Data model

All ids are at most 80 characters of `[A-Za-z0-9._-]`. `useDoc` loads a whole collection, so documents stay small.

### 5.1 `party-shore-snaps.grids` / `<YYYY-Www>` (shared)

```ts
interface GridDoc {
  v: 1;
  /** local Monday, 'YYYY-MM-DD', for the date line */
  monday: string;
  swaps: number;                                   // 0..2
  done?: { at: number; by: string[] };             // set once, never changed
  collage?: { blob: string | null; sig: number };  // absent = to be composed
}
```

Writes: created with `ifRev: 0`; `swaps`, `done` and `collage` only through compare-and-set.

### 5.2 `party-shore-snaps.hunts` / `h.<day>.<n>` or a handoff id (shared)

```ts
interface HuntDoc {
  v: 1;
  day: string;                                     // creator's local day
  startedAt: number;                               // now()
  launch?: PartyLaunch;
  done?: { at: number; by: string[] };             // by may be empty
}
```

### 5.3 `party-shore-snaps.tiles` / `<gridId or huntId>.<i>` (shared)

```ts
interface TileDoc {
  g: string;                                       // grid or hunt id
  i: number;                                       // 0..8 or 0..2
  card: string;                                    // deck card id, or 'free'
  renewed?: true;                                  // hunt only: free new prompt used
  photo?: {
    blob: string; w: number; h: number;
    by: string; at: number;
    focus: 0 | 50 | 100;                           // object-position on the longer axis
  } | null;
  /** blobId -> caption of up to 60 code points; written by the photo's author. Show only the current blob's */
  captions?: Record<string, string> | null;
  /** blobId -> memberId -> stamp; each member writes only their own key */
  stamps?: Record<string, Record<string, Stamp>> | null;
}
```

Size: under 500 bytes. A year is about 470 tile documents plus hunts.

### 5.4 `party-shore-snaps.loose` / `<blobId>` (private, `private: true`)

`{ at: number; ref: { coll: string; id: string } }`: an uploaded image that is not attached yet, or is about to
be removed. On mount, once online and synced (`useConnection()`), for each of my entries older than `LOOSE_MS`: if the referenced document does not use that
blob, call `blobs.remove`, then delete the entry; if it does use it, delete only the entry. Failures are left
for the next mount.

### 5.5 `party-shore-snaps.saw` / `<gridId>.<memberId>` (private)

`{ lines: number[]; full?: true }`: which flourishes I have watched. Written when an animation starts.

### 5.6 Settings and live hints

- `useMySetting('party-shore-snaps.timer', true)`: show the hunt timer.
- Channel `party-shore-snaps.live`: `{ t: 'aim' | 'off', g: string, i: number }`. Sent when the camera or picker
  opens, repeated every 20 seconds while the sheet is open, and `off` when it closes. A hint expires after 30
  seconds. Nothing depends on it.

### 5.7 Storage arithmetic

A Raft has 300 MB for all modules' images. At 1080 px a typical photo is estimated at 150–250 KB, so a full week
with its collage is about 2 MB and a year of full weeks about 100 MB. That is an estimate; the builder measures
five real phone photos and records the figure in the README. If the average is above 250 KB, lower `PHOTO_Q`.

---

## 6. Content needed

### 6.1 The deck

`defineDeck({ id: 'party-shore-snaps.prompts', title: 'Shore Snaps', packs: [core], spacing: { noRepeatCategory:
false }, ceremony: true })`. One core pack, 200 cards, `maxHeat: 1`, loaded with `import()`. No wildcards and no
bottles in v1.

```ts
type Snap = Card<{
  text: string;                // up to 120 characters
  short: string;               // up to 24 characters, for the small tile
  place: 'in' | 'out' | 'any'; // which glyph the tile shows
  apart?: string;              // required for `pair`: the same idea alone
}>;
```

Ids `snap-0001` to `snap-0200`. Quantities per bucket are in 4.1. Every card has `category`, one or two moods,
`minutes: 1`, depth 1 (at least 80%) or 2, heat 0 (at least 90%) or 1.

### 6.2 Writing rules

- Doable today, for free, without travelling, in rented rooms, small towns, bad weather and winter darkness.
- `out` prompts must work from a window, and at least a third say so.
- Subjects are things, places, light, pets, hands, shadows and the two partners. Never other people, children,
  strangers, screens with messages on them, documents, or anything that shows an address.
- No bodies or undress, no food or weight judgement, no assumption of a car, garden, pet, children or money.
  A prompt that mentions a pet offers another way to meet it.
- Prompts ask for noticing, not for skill. Half carry a small joke or a generous loophole ("A guess counts").
- No more than 8 of the 200 share the same three-word opening (deck-kit stem rule). Plain words, second person.

### 6.3 Examples (originals; they set the tone and may ship)

| Bucket | Text | Short |
|---|---|---|
| near | Evidence of a small victory. Folded laundry counts. | A small victory |
| near | The bossiest-looking object in the room. | The bossiest object |
| near | Something you own that has outlived its warranty and its dignity. | A proud old thing |
| out | The best cloud on offer. From a window counts. | Best cloud on offer |
| out | A plant that is clearly doing its own thing. | A plant with plans |
| any | The view from exactly where you are sitting. | Your view right now |
| any | A shadow doing something more interesting than its owner. | An interesting shadow |
| you | Something in your partner's favourite colour. A guess counts. | Their favourite colour |
| you | The thing that made you think of them today. | Made you think of them |
| pair | Both your mugs, mid-conversation. *Apart:* Your mug, leaving room for theirs. | Mugs, talking |
| pair | Your two shoes, side by side. *Apart:* One of your shoes, waiting for its friend. | Two shoes |

### 6.4 Interface lines (builder writes the full set in `strings.ts`)

- Host lines, 4 variants each, for: new grid, 1–3 found, 4–6, 7–8, all nine, past week, hunt start, hunt wrap.
  Examples: "Nine shells. No hurry on any of them." · "That's a good-looking rock you two are building." · "All
  nine. Hang it somewhere the gulls can't reach."
- Tone: warm, dry, short. No urgency, no counting of who did what, no guilt. All strings pass play-kit
  `checkCopy`, and avoid the domain's banned words.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Moment | Target id | Tier | `participants` | Other fields |
|---|---|---|---|---|
| A line holding my photo | `ss.<gridId>.l<k>` | `quick` | `[me.id]` | outcome `shared`, mode `line`, stats `{ lines: 1 }`, `feed: null` |
| Full grid | `ss.<gridId>` | `long` | `done.by` | outcome `shared`, mode `week`, stats `{ grids: 1 }`, `feed: null`, keepsake |
| Standalone hunt with photos | `ss.h.<day>` | `standard` | `done.by` | outcome `shared`, mode `hunt`, stats `{ hunts: 1 }`, `feed: null` |
| Launched hunt with photos | the hunt id, with `launch` | `standard` | `done.by` | as above, with `summaryLine` |
| Hunt without photos | the hunt id, with `launch` if any | `none` | `[me.id]` | `feed: null`, `summaryLine` |

- **Lines pass only `[me.id]`** because play-kit grants the Pair Pearl for any paid finish with two participants.
  The Pearl belongs to a finished grid or hunt that both added to.
- A member who is not in `done.by` does not finish the grid or a standalone hunt. For a launched hunt they still
  call `finishPlay` (play-kit pays only participants), so the date night can move on.
- All standalone hunts of one day share a target id, so each member is paid for one hunt a day. Read
  `useFinishReceipt(target)` before calling: show rewards in the summary only when there was no receipt yet.
  Otherwise the summary reads "Just for the fun of it."
- Ceiling from one grid: 8 lines at 1 Shell and one `long` at 8 Shells and 5 XP.
- `summaryLine`: "Found 3 of 3 on a Quick Hunt." With no photos: "Had a look around the shore."

**Keepsake** (passed to `finishPlay`, id becomes `k.ss.<gridId>`): `{ moduleId, kind: 'collage', title: 'Week of
7 December', by: done.by, preview: { blobId } or { glyph: '📸' }, link: '/f/party-shore-snaps/w/<gridId>' }`.
`finishPlay` leaves an existing keepsake unchanged, which is why it waits for `collage` (4.6).

### 7.2 Notifications

One kind only, sent after my **first photo of the day** when the partner is not in the game:
`notifyPartner({ id: 'ss.<gridId>', moduleId }, 'reveal', 'There is a new photo on this week’s grid.')`. The kit
limits it to one per module per day. Nothing is sent for stamps, lines, swaps, new grids, removals, or a grid
nobody has touched, and the text never contains a caption or prompt.

### 7.3 Activity feed

The keepsake's own line (`added "Week of 7 December" to the shelf`) is the one moment for a full grid; hence
`feed: null` everywhere. Play-kit's "tried Shore Snaps for the first time" line is automatic. Captions and
photos never appear in the feed.

### 7.4 Stats

`lines`, `grids` and `hunts` through `finishPlay`. The album header shows Raft-wide figures counted from the
documents: weeks with photos and photos in all. No per-partner figures are shown anywhere.

---

## 8. Juice and delight

### 8.1 Small moments

- **Deal**: nine shells drop in layout order, 60 ms apart, and turn over. Played for the member who creates the
  grid and once for the partner's first visit. Under 1.2 seconds, skipped by a tap.
- **Develop**: the photo fades from pale to full colour in 900 ms with a soft page sound (`partySfx.pageTurn`).
- **Line**: a ripple crosses the three tiles (600 ms), then a small shell pops with `partySfx.pop`. Several lines
  from one photo play in index order, 250 ms apart.
- **Aim**: the partner's small otter peeks over the edge of the tile they are working on.
- **Same tile, both photos**: titled "You both found this one", with both otters looking pleased.

### 8.2 The collage scene

The nine tiles lift, slide together and settle into the collage frame with the date written underneath (1.6 s),
then the reward chips drop in and `partySfx.twin` plays. It waits for the composed image for at most 6 seconds;
after that it uses the live grid and swaps the image in when ready.

### 8.3 Surprises over the weeks

- The sand texture on empty tiles changes with each week (one of six quiet patterns, chosen from the grid id), so
  two neighbouring weeks never look the same in the album.
- When a new week opens, the header shows one random photo from an older grid for a moment: "From the week of
  5 October". Only when at least four grids have photos, and never a removed one.
- Opening the album after a year shows "This week, last year" above the list when that grid has photos.

### 8.4 Reduced motion

Develop, line and collage become 150 ms cross-fades, the deal is instant, and the aim otter does not move. All
sounds go through `partySfx`, which follows the app's sound setting.

---

## 9. Accessibility and settings

- The grid is a list of nine buttons in reading order. Labels, for example: "Tile 4 of 9, empty: the view from
  exactly where you are sitting", "Tile 5 of 9, photo by Mika: mugs, talking. Caption: still warm."
- `alt` for a photo is the caption, else the prompt text, else "Photo by Mika".
- New photos from the partner are announced politely once: "Mika added a photo to tile 5." Lines and the
  completed grid are announced as text as well.
- Touch targets at least 44 px, including crop controls and photo navigation. Swiping always has buttons.
- Tiles keep their size with large text; `short` clamps to three lines and the sheet shows the full text.
- Focus moves into the sheet, returns to the tile on close, and goes to the summary title after a finish.
- The author is shown by frame colour and initial. Text over photos has a scrim with at least 4.5:1 contrast.
- Works at 360 px without horizontal scroll, in both themes.
- Settings: "Show the timer" (mine). Fences and "Not for us" come from deck-kit. No other settings.
- **Privacy**: images are re-encoded before upload, which drops location data. Image links are unguessable but
  not signed, as everywhere in the app, so blob ids never leave the module's documents and the keepsake preview.
  Removing a photo deletes the stored file and the collage containing it. A copy may remain in the partner's
  offline cache or camera roll, and the confirm text says so without drama.

---

## 10. Acceptance checklist

1. The first open of a week creates one grid with nine distinct prompts in the bucket mix of 4.1; the partner
   opening at the same moment gets the same nine in the same order.
2. A takes or chooses a photo and adds it with a caption; B, with the grid open, sees it within 2 seconds
   without reloading, framed in A's colour with A's initial.
3. Both add a photo to the same tile at once: one lands, the other phone gets the "You both found this one"
   sheet, and either choice leaves exactly one photo on the tile and no unused image after the clean-up.
4. Offline: the grid and cached photos can be browsed; adding shows the no-signal line and keeps the photo in
   the sheet; it succeeds after reconnecting.
5. Two swaps work across both phones, a third is not offered, and simultaneous swaps never exceed two. "Not for
   us" and resting prompts are replaced without using a swap.
6. Completing a line plays the flourish once per member and pays 1 Shell to each partner with a photo in it.
   Removing and refilling a photo pays nothing more.
7. The ninth photo composes the collage with captions and the date. Both partners see the scene, the keepsake
   appears on the Sandbar shelf, one feed line is posted, and both contributors get the `long` reward and the
   Pair Pearl.
8. A grid filled by one partner pays only that partner and grants no Pair Pearl.
9. Editing a caption offline on a photo the partner removes meanwhile leaves the tile empty after both reconnect.
   Removing a photo from a finished grid, from either phone, deletes the photo and the old collage image; the
   collage and keepsake come back without that photo. Removing the last photo leaves no keepsake.
10. If canvas composing is forced to fail, the grid still completes with the glyph keepsake and the rewards.
11. An unfinished week appears in the album as it was, with no message about missing tiles, and its empty tiles
    are closed. An untouched week is not listed.
12. Quick Hunt: B joins A's open hunt, the timer reaching zero closes nothing, "That's a wrap" ends it on both
    phones, and a second hunt that day shows no rewards.
13. Launched with a handoff: both phones land in the same hunt, and Done returns to `returnTo` with a
    `summaryLine`, including when no photo was taken.
14. At most one notice per day reaches the partner, none while they are in the game, and none contains a prompt
    or caption.
15. Unpaired: a member can fill tiles, run a hunt and browse the album without errors.
16. Screen reader, keyboard and reduced-motion passes hold as in section 9; no horizontal scroll at 360 px in
    either theme.
17. `lintDeck` passes on 200 cards; bucket counts match; every `pair` card has `apart`; every `short` is at most
    24 characters.
18. **Two-phone scenario** (`e2e.play.mjs`, images through `setInputFiles` with a small generated PNG buffer):
    A opens and sees nine tiles; B sees the same first prompt. A fills tile 1 with a caption; B sees it and
    stamps it; A sees the stamp. B fills 2 and 3; both see the line flourish. They fill the rest; both see the
    collage scene and the reward. B removes one photo; A sees the tile empty and the collage refreshed. A starts
    a Quick Hunt, B joins, B adds one photo, A wraps, both see the summary. Screenshots: grid, tile sheet, photo
    view, collage, hunt, album, in light and dark.

---

## 11. Build notes

### 11.1 Files

| File | Contents |
|---|---|
| `feature.ts` | `defineFeature({ id: 'party-shore-snaps', title: 'Shore Snaps', tagline: 'Nine photo prompts, one collage', icon: '📸', shelf: 'party', models: ['coop', 'shared-state'], minutes: [5, 60], soloPlay: 'full', keywords: ['photo', 'camera', 'hunt', 'collage', 'album'], load })` |
| `App.tsx` | providers, routes, entry handling, loose sweep |
| `types.ts`, `constants.ts`, `strings.ts` | shapes, 4.9, all copy |
| `logic/grid.ts` | mix, fallback order, layout, open/closed, suggested tile |
| `logic/lines.ts` | line table, complete lines, contributors, finisher plan |
| `logic/collage.ts` | geometry, crop rectangle, caption wrapping, signature |
| `logic/album.ts` | ordering, counts, "last year" lookup |
| `store/grid.ts`, `store/hunt.ts` | create, swap, wrap |
| `store/photo.ts` | upload, claim, replace, remove, caption, stamp, loose entries |
| `store/finish.ts` | `runFinishers`, collage compose and repair |
| `ui/` | `GridScreen`, `Tile`, `TileSheet`, `PhotoPreview`, `PhotoView`, `CollageScene`, `HuntScreen`, `AlbumScreen`, `ClashSheet` |
| `content/prompts.ts` | the 200 cards (dynamic import) |
| `e2e.play.mjs`, `README.md` | scenario; what is built, deviations, measured photo size |

### 11.2 Unit tests

Bucket mix and every fallback, including `free`; layout is stable for a seed; open and closed weeks around
Sunday midnight and ISO week 53; all eight lines and photos that finish several; contributor lists; the finisher
plan never repeats a target with a receipt; crop rectangles for portrait, landscape and square at each focus;
caption clipping by code point; signature changes on photo, crop and caption and not on stamps; loose sweep keeps
a blob in use; hunt ids and the 24-hour rule; content lint and counts.

### 11.3 Order of work and risks

Order: content types and 20 cards, grid creation, photo pipeline, grid and sheets, finishers, collage, hunt,
album, the remaining cards, scenario.

| Risk | Handling |
|---|---|
| Canvas tainting from cross-origin images | `crossOrigin` on collage loads. The Worker sends CORS headers for allowed app origins; check once against the local Worker, fallback in 4.8 |
| Memory on older phones with nine images | Decode and draw one at a time and release each; photos are at most 1080 px |
| The camera returning to a reloaded page (low memory) | The route holds the tile, so the sheet reopens; the photo is chosen again from the camera roll |
| Storage filling up over years | Figures in 5.7; clear copy; per-photo removal |
| Collage rebuild interrupted | Old image removed first; any phone repairs a grid with `done` and no matching `collage` |

### 11.4 Assumptions about kits and platform

| Assumption | If it differs |
|---|---|
| `finishPlay` accepts any string id and is idempotent per id and member | Keep a private `paid` document per target and call once |
| `finishPlay` saves the keepsake as `k.<id>` | Save it with `saveKeepsake` under that id before finishing |
| `removeKeepsake` followed by `saveKeepsake` with the same id works | Use `k.ss.<gridId>.<n>`, with `n` stored in the grid |
| `notifyPartner` works for a target that is not a session | Skip the notice |
| `deal` with `categories` keeps already dealt cards out | The duplicate check of 4.2 covers it |
| Catalog row: quick `Snap one tile · tile · 1`, embed `hunt · 3`, solo yes (this is the built row) | `hunt` with 1 round and no launch also works, see 3.8 |
| `party-date-night` does not offer photo stages yet | The launched path is built and tested with a hand-made launch |

### 11.5 Scope

**v1**: everything above, except the first item of the next line.
**If time allows**: "This week, last year" (8.3); "Remove all photos from this week" in the
album's week menu (runs 4.5 for each photo).
**Later**: race mode with separate grids (overview 9); themed weeks as opt-in packs; partner-written prompts as
bottles (needs a `BOTTLE_SLOTS` row in deck-kit); a year-in-photos poster; a home-screen widget with the newest
photo; photo stones in date nights.

---

## Changes

Review pass; look here if you had already started.

- 5.3, 4.3, 4.5: captions moved from `photo.caption` to `captions.<blobId>`. The old shape let a queued caption bring
  back a removed photo as a tile without an image.
- 5.4: the loose-image sweep runs only when online and synced.
- 4.7: a hunt's `done.by` defined. 3.8, 11.4: text matches the built catalog row.
