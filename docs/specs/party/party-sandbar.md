# The Sandbar (`party-sandbar`)

Kind: feature · Size: M (upper end) · Priority: 1 · Route: `/f/party-sandbar`
Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`, `party-canvas-kit`, platform (`@/core/*`).

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md` (wins on platform call names), and
`docs/specs/party/_overview.md` (wins on kit shapes, shared numbers and tone). This module contains **no game
logic**. It reads kit data and the platform, and owns two tiny collections of its own. It can be built while
the games are still landing: every section fills in from whatever `useAvailableGames()` returns.

All copy, names and art described here are original. The copy tables in section 6 are the tone reference; the
builder writes the full set in `strings.ts`.

---

## 1. Summary and fantasy

The Sandbar is the strip of sand the two otters paddle out to when they want to play with words, pictures and
each other. It is the party domain's home: one glance shows what your partner has left for you (a small stack
of bubbles, always a gift and never a debt), one tap sets tonight's mood, and one more drops you into something
finishable in a minute. Behind the home screen sit the things play leaves behind: a shelf of doodles, books and
endings, a menu of stories you still owe each other in person, a stash of secret cards written for your
partner, and a private comfort page where each of you quietly shapes what the decks may deal.

It is meaningful for two because it turns scattered asynchronous play into one shared place: your partner banks
rounds on the bus, you find them here tonight, and what you made together is still on the shelf next year.

---

## 2. Modes and two-player model

**Model B, shared board** (overview 3.4): both partners read and edit many small documents at any time. There
are no turns, no sessions and no realtime channel traffic in this module.

| Surface | Who writes | How it syncs | Conflict rule |
|---|---|---|---|
| For-you stack | nobody here (derived from play-kit sessions and turn notices) | live through kit hooks | derived on each phone from its own point of view |
| Tonight (setting, mood) | either partner, through `useTonight().set` | shared deck-kit document | last write wins; both phones converge within about a second |
| Keepsake hearts | each partner sets only their own | play-kit `heartKeepsake(id, on)`, stored in `Keepsake.hearts` | merge patch per member, never overwrites the other |
| Story queue | either partner, through `useStoryQueue()` | play-kit documents | `markTold` and `remove` are idempotent in the kit |
| Bottles | each partner writes only their own | deck-kit custom cards | the partner sees a count, never text |
| Fences, Warm and Hot switches | each partner, privately | deck-kit (private and kit-internal) | not visible to the partner at all |
| Party notification preferences | each partner writes only their own document | `party-sandbar.notifyPrefs` | one document per member |

**What each partner sees.** Everything shared (Tonight, shelf, hearts, stories) is identical on both phones.
The stack is mirrored: A's sealed rounds are B's bubbles and never appear on A's own phone in any form. Comfort
is entirely private to its owner.

**When the partner is away** (offline, or not paired yet) the Sandbar is still fully useful:

- Home shows a "While they're away" card with two to four things to do now: leave a bubble in a game that can
  still bank a round, write a bottle, play a solo dip against Barnacle, wander the shelf, jot a story for later.
- Stash, Shelf, Stories and Comfort all work offline; every write is a plain optimistic write that queues.
- Nothing anywhere says the partner has not answered, has not opened something, or was last seen at any time.
  My own banked rounds (`mineWaiting`) are never displayed, not even as a count.

**Presence.** The Sandbar reads `usePresence()` and never calls `setPresence`. It reduces the partner's location
to three values (section 4.6) and shows at most "{name} is on the Sandbar". It never shows a sub-screen, a game
card, a depth or a last-seen time.

**Not paired** (`usePartner() === null`): every screen opens. The stack is empty, the scene shows one otter
and a spare spot on the sand, the away card uses its not-paired wording, and games with `solo: false` carry a
"needs two" tag. No `PartnerGate` is needed here because the Sandbar starts no two-player action itself.

---

## 3. Screens and flows

Every screen renders the UI kit `Screen` and renders from the local cache immediately. `Skeleton` blocks appear
only until the first cache read (milliseconds); there are no sync spinners. When `useConnection().online` is
false the header shows one small chip, "Offline: showing what's on this phone", and nothing is disabled.

### 3.0 Route map

| Path (inside the feature) | Screen |
|---|---|
| `/` | Home |
| `/intro` | First-visit intro (three cards) |
| `/shelf` | Shelf, Keepsakes tab |
| `/shelf/stickers` | Shelf, Stickers tab |
| `/shelf/titles` | Shelf, Titles tab |
| `/shelf/k/:kind` | Every keepsake of one kind (`:kind` is a `KeepsakeKind`, `ours`, or `other`) |
| `/shelf/i/:id` | Shelf with the keepsake sheet open for that id (feed moments link here) |
| `/stories` | Story queue |
| `/stash` | Stash: bottle slots |
| `/stash/:deckId` | One slot: editor and my bottles for that deck |
| `/comfort` | Comfort |

Unknown sub-paths render Home. `App.tsx` mounts one `SandbarStoreProvider` (section 5.3) around all routes.

### 3.1 Home (`/`)

Purpose: show what is waiting for me, set tonight, and get into a game in one tap.

Top to bottom:

1. **Scene header** (`SandbarScene`, 132 px tall, SVG drawn in code with semantic tokens). A sand spit at low
   water, a driftwood signpost reading "The Sandbar" in the display font, my otter and my partner's otter
   (`PartnerOtter`, size 56), and Barnacle leaning on a crate at the right edge with a `HostLine` showing
   `barnacle.line('welcome', day.today() + ':' + me.id)`. Up to five small bubbles float between the otters,
   one per waiting item (five drawn at most). Otter moods: mine is `curious` when the stack is non-empty,
   otherwise `idle`; the partner's is `delighted` when their place is `sandbar`, `idle` when `elsewhere`,
   `sleepy` when `offline`. Under the sign, only when the place is `sandbar`: a chip "{name} is on the Sandbar".
2. **For you** (section 4.1). Headline plus a wrapping grid of bubbles, three per row, each a `SealedBubble`
   (`state: 'theirs'` for answer and turn groups, `'both'` when the group's top item is a reveal) with the
   game glyph inside, the game title under it (two lines at most), a one-line sub-label, and a count badge
   when the group holds more than one item. Tap: open the group's top item (4.1.5). The first five bubbles
   show; a sixth cell reads "and {n} more" and expands the rest inline. Empty state: the grid is replaced by
   one line, "Nothing waiting. The tide's all yours." No button, no illustration of absence.
3. **Tonight strip** (section 4.2): a `SegmentedControl` "Together | Apart", a mood chip that opens a bottom
   `Sheet`, and one summary line.
4. **Doors**: a row of four equal tiles, each at least 72 px wide and 64 px tall: **Shelf** (count of
   keepsakes), **Stories** (count of untold items), **Stash** (count of my waiting bottles), **Comfort** (no
   count). Counts are neutral `Badge`s, never accent-coloured, and hidden at zero.
5. **Context card**, one of:
   - place `offline` or not paired: **While they're away** (section 4.5);
   - place `sandbar`: **You're both here**, up to three available games whose `paces` include `'live'`,
     ordered as in 4.4, each a compact row that opens the game (`nav.open(id)`);
   - place `elsewhere`: no card.
6. **Quick dips** (section 4.3): a horizontally scrolling row (inner scroll only) of up to six cards, 132 by
   76 px, each with glyph, `quick.label` and "about a minute". The row shows a partial seventh-of-a-card peek
   so it reads as scrollable.
7. **All games** (section 4.4): seven family sections, each with a heading, a one-line blurb and one
   `GameCard` per available game: glyph, title, pitch (two lines), tags, and a small waiting badge when that
   module has non-quiet stack items. Tap: `nav.open(game.id)`.

States:

- Loading: skeleton for the stack row and three game cards while `useFeatures().loading` is true.
- No games installed: the Quick dips row and All games are replaced by one `EmptyState`: "The games are still
  being unpacked. The stash and the story menu are already open." with actions to `/stash` and `/stories`.
- A probe that throws (a half-built kit path) is caught by its own error boundary: that module contributes
  nothing to the stack and logs one `console.warn`. Home never fails because one game is broken.

First visit: if the member has not seen the intro, Home redirects to `/intro` with `replace: true`. The
redirect must wait until settings have loaded so a returning member never sees a flash of the intro, and it
fires only from `/`, never from a deep link to another screen.

### 3.2 Intro (`/intro`)

Three full-screen cards hosted by Barnacle (`HostLine` over a large Barnacle drawing reused from the scene),
with dots, "Next", and "Skip" on every card. Swipe left or right also moves between cards. Copy in 6.1.
The last card has two buttons: "Take a quick dip" (opens the first quick dip from 4.3; falls back to Home when
there is none) and "Look around first" (Home). Finishing or skipping sets `party-sandbar.introSeen` to true
through `useMySetting` and navigates with `replace: true`. Each partner sees the intro once, independently.
Comfort has a "Show the welcome again" row that opens `/intro` without clearing the flag.

### 3.3 Shelf (`/shelf`, `/shelf/stickers`, `/shelf/titles`)

Purpose: the couple's growing collection of things play produced. `Tabs`: **Keepsakes · Stickers · Titles**
(the tab is the route).

**Keepsakes tab.** One vertical virtualised list (4.8) of rows built by `shelfRows` (4.7):

- Section "Hearted by both" first, when at least one keepsake has both hearts.
- Then one section per kind that has at least one keepsake, in the fixed order of table 6.4. Kind `title` is
  excluded here (it has its own tab). Unknown kinds fall into a last section, "Odds and ends".
- A section is a header row (kind glyph, plural label, count, and "See all" when it holds more than six) and
  up to three tile rows of two `KeepsakeTile`s each (the six newest). "See all" opens `/shelf/k/:kind`, a
  full virtualised two-column grid of that kind, newest first.
- Tile preview (`KeepsakePreview`): `preview.drawing` renders `DrawingThumb` (size 132); else
  `preview.blobId` renders `<img src={blobs.url(id)} loading="lazy">` cropped to a square, falling back to the
  kind glyph on load error; else `preview.text` renders up to four lines on a paper-toned card; else
  `preview.glyph`; else the kind glyph. Tile subtitle: `formatDay(createdAt)`. A small heart marker sits in
  the tile corner: outline when nobody hearted it, half-filled with the label "1" when one partner did,
  filled with the label "2" when both did (shape and label, not colour alone).
- Tap a tile: open the **keepsake sheet** (route `/shelf/i/:id`): a larger preview (drawing at 280 px; text in
  full inside a scroll area of at most 60% of the viewport height; image at full width), title, kind label,
  date, "Made by" with `Avatar`s for `by`, a heart `IconButton` with `aria-pressed`, a line "{name} hearted
  this" when the partner has, and a primary button "Open in {game title}" that navigates to `keepsake.link`.
  When the owning module is not in `useAvailableGames()` the button is replaced by the line "Its game isn't on
  this Raft right now." Closing the sheet returns to the route underneath.
- Empty state (no keepsakes at all): `EmptyState` "This shelf is waiting for its first doodle. Bad drawings
  especially welcome." with an action "Find something to make" that opens Home scrolled to the first family
  that has games, preferring `create`.
- `/shelf/i/:id` with an unknown id: the shelf renders with a toast "That keepsake has drifted off."

**Stickers tab.** Stamps from `useStamps()`. A `SegmentedControl` "For me | For {partner name}" filters by
`to`. Above the grid, one totals line built from 6.5, for example "Cackling Clam ×12 · Sea-Glass Heart ×7 ·
Googly Starfish ×3". The grid is three columns of sticker cells (virtualised by rows): an SVG sticker drawn in
code (one design per stamp), rotated by a fixed angle derived from the stamp's time (4.7), with the stamp's
`label` under it (two lines at most), the game glyph and the day. Tap: the sticker wobbles; nothing else.
Empty: "No stickers yet. They turn up when an answer is too good not to stamp."

**Titles tab.** Keepsakes of kind `title`, grouped by holder: "{my name}'s titles", "{partner name}'s titles",
"Shared titles" (both members in `by`, or `by` empty). Each title is a driftwood plaque row: the title text in
the display font, the day, and the same heart marker. Tap opens the keepsake sheet. Empty: "No titles yet.
They're handed out in Otter Confessions." with an "Open it" action only when `party-confessions` is available.

### 3.4 Story queue (`/stories`)

Purpose: the shared list of stories pinned with "tell me later", used as a conversation menu in person.

- Header: title "Stories for later", subtitle "A menu for dinner, a walk, or the drive home."
- **Pick one for tonight** button (shown with two or more untold items): highlights one untold card at the top
  under a serving line from 6.6. The pick is the same on both phones for the local day (4.9). Pressing again
  moves to the next card in the same seeded order. The highlight is view state only.
- **Untold list**, newest first. Each card: the text (three lines, tap to expand), a who-tells label ("Yours
  to tell", "{name}'s to tell", or "One for you both" when `owedBy` is missing or unknown), the source game
  glyph and title (or "Jotted down" for items added here), `TimeAgo`, a **Told** button with a tick icon, and
  an overflow `Menu` with "Remove".
- **Told**: tapping Told folds the card away at once and shows a toast "Told. Undo" for four seconds. The
  kit's `markTold(id)` is called when the four seconds pass, or immediately if the screen unmounts first.
  Undo within the window restores the card and writes nothing. "Remove" asks `confirmDialog` ("Remove this
  from the menu?") and then calls `remove(id)`.
- **Add** (`Fab`, label "Jot a story"): a `Sheet` with a `TextArea` (1 to 120 characters after trimming) and a
  `SegmentedControl` "Who tells it?: Me | {partner name} | Both of us" (default "Me"). Save calls
  `add(text, { moduleId: 'party-sandbar', owedBy })` where "Both of us" passes no `owedBy`.
- `add` rejects with `queue-full` at 50 untold stories: keep the text in the sheet and say "Fifty stories on the menu
  already. Tell one first." The kit clears told stories after 30 days, so the Told section is a month, not an archive.
- **Told section**: a collapsed row "Told ({n})" at the bottom; expanding it shows told items by `toldAt`
  descending, virtualised, read-only, each with the day it was told.
- Empty (nothing untold): `EmptyState` "No stories on the menu. Tap 'tell me later' after any reveal, or jot
  one down now." with the action "Jot a story".

Both partners see the same list and either may tick, add or remove. No notification is ever sent from here.

### 3.5 Stash (`/stash`, `/stash/:deckId`)

Purpose: write secret cards (bottles) for any game without opening it.

**`/stash`.**

- Explainer card: "A bottle is a card only you could write. It stays sealed and drifts into a game when your
  partner least expects it, about one card in eight."
- **Drifting toward me**: shown only when the partner has at least one waiting bottle across all slots:
  "{n} bottles are drifting your way. They'll turn up in play." (singular: "1 bottle is drifting your way.")
  It is one total, never broken down by game, and never any text. At zero nothing is shown at all.
- **Slots**: one `ListRow` per entry of `BOTTLE_SLOTS` whose `moduleId` is available, **except**
  `party-trivia.about-us` (`HIDDEN_SLOTS` in `store/bottles.tsx`): Trivia Tides v1 has no deck that deals it, so such a
  bottle would drift for ever. Hidden slots get no probe, no row and no `/stash/:deckId`. Rows are grouped under the game's
  title and glyph when a game has several slots, ordered by catalog priority then title. Each row shows
  `slot.label`, `slot.hint`, and my own tally "{w} waiting · {f} found", or "None yet. Write the first." Tap
  opens `/stash/:deckId`.
- Empty (no slots available): `EmptyState` "No decks are taking bottles yet. They open up as games arrive."

**`/stash/:deckId`.**

- **Spark** row: a line of inspiration from 6.3 with a "Another" button that cycles (4.10).
- `BottleEditor` for the slot. `onSaved`: play the bottle-away animation (section 8) and keep the editor open
  for another.
- **My bottles for this deck**: waiting ones first (`dealtAt` missing, newest first), then found ones (by
  `dealtAt` descending) under a "Found" divider with "Found on {day}". A waiting bottle opens an edit `Sheet`
  (`BottleEditor slot editId`, which edits the text, the slot's extra fields and the optional tags; "Tip it out" asks
  `confirmDialog` "Tip this bottle out? It hasn't been found, so nobody will know." then calls `remove(id)`).
  If the bottle is found while the sheet is open, the sheet closes. Found bottles are read-only and cannot be removed here, because old rounds
  resolve them by id. The list is virtualised above 30 rows.
- The kit allows 30 drifting bottles per member (all decks together); its editor says so, nothing to add here.
- Unknown `deckId`, or a slot whose module is not available: redirect to `/stash` with `replace: true`.

Partner view: B never sees A's bottle text anywhere in the Sandbar. B's "drifting toward me" total rises by
one within about a second of A saving, and falls when a bottle is dealt in play.

### 3.6 Comfort (`/comfort`)

Purpose: each partner privately shapes what may be dealt and what may notify them. Nothing on this screen is
ever shown to the partner.

1. **Plain-language card** (copy in 6.7): what a fence does, how the Warm and Hot switches work (both must be
   on; one alone changes nothing and shows nothing; off takes effect at once), and that nothing is attributed
   to either of you.
2. **`ComfortPanel`** from deck-kit, unwrapped and unmodified. The Sandbar never reads or renders
   `useComfort().heatCap` or the fence union itself.
3. **Notifications from the Sandbar** (4.11): five `Switch` rows and the footer line "The Sandbar sends at most
   three a day, and never a reminder. Quiet hours and push live in the app's settings."
4. **Decks and packs** (4.12): one collapsible row per known deck: title, owning game glyph (or "Shared" for
   the two deck-kit decks), `DeckProgress` in compact form; expanding a row shows `PackShelf` and the full
   `DeckProgress`. Below, "More packs live inside their games" lists every available game that has no known
   deck in this page session; each row opens that game.
5. **Sandbar extras**: "Show the welcome again"; a `Switch` "Show what's waiting on my home card" (my setting
   `party-sandbar.widgetCounts`, default on).

Empty and error states: when a deck's handle reports an error, its row shows "This deck is having a moment."
with a Retry button that remounts the row.

### 3.7 Home-screen widget (`Widget.tsx`)

A small card for the app's home dashboard. With waiting items and `widgetCounts` on: "{Count word} bubbles
waiting on the Sandbar" (never a game name, since the home screen is glanceable). Otherwise: "Quick dip:
{label}" for today's first quick dip. Tap opens `/f/party-sandbar`. With nothing waiting and no games it
renders "The Sandbar is open."

---

## 4. Rules and mechanics

Every rule in this section is a pure function in `model/` with unit tests. Time comes from `now()` and
`day.today()`; randomness from `rng(seed)` and `dailySeed(key)`. No function reads `Date.now()` or
`Math.random()`.

### 4.1 The for-you stack

**4.1.1 Inputs.** For each catalog module the store holds a `ModuleFeed` (5.3) filled by probes:

- `forMe` and `toReveal` from `useModuleSessions(moduleId)` (they already leave out archived sessions);
- `turns`: matches in that module where it is my move (4.1.6);
- `canBank` from `useModuleSessions(moduleId)` (used only by 4.5).

`mineWaiting` and `recent` are never read.

**4.1.2 Items.** One item per session in `forMe` (kind `answer`), one per session in `toReveal` (kind
`reveal`), one per turn (kind `turn`). A session is one item however many steps it has. **A session in `toReveal` counts whatever
its status, `finished` included**: the first phone to reach the summary finishes the session for both, and that is
exactly when the other partner has a reveal to watch. Only `archived` sessions are left out, and `finished` ones from
`forMe` (the kit never puts one there). Also excluded: any item whose module is not in `useAvailableGames()`; duplicates by
key `moduleId + ':' + refId` (the reveal wins over the answer if a session is somehow in both).
`item.at` is `session.createdAt` for sessions and the notice time for turns. `item.quiet` is
`session.quiet === true`; turns are never quiet.

**4.1.3 Groups (bubbles).** Non-quiet items group by module: bubble title and glyph come from the catalog
entry. All quiet items, from every module, group into one bubble with id `quiet`, the title "Something for
you", a plain bubble glyph and no game name anywhere, including its accessible name.

**4.1.4 Order.** Rank: `reveal` 0, `answer` 1, `turn` 2.

- Inside a bubble the **top item** is the lowest rank, then the **oldest** `at`, then `refId` ascending, so
  nothing is buried under newer arrivals.
- Bubbles sort by their top item's rank, then by their newest item's `at` descending, then by id ascending.
- The first five bubbles are visible; the rest sit behind "and {n} more" (n counts bubbles).

**4.1.5 Counts, labels and links.**

- `total` is the number of items, not bubbles. Headline: total 1 gives "One bubble is waiting for you.";
  2 to 12 give "{Word} bubbles are waiting for you." with the number spelled out; above 12 use digits.
- Badge: the bubble's item count when above 1; "99+" above 99.
- Sub-label for a module bubble joins the non-zero parts with " · " in rank order: reveal "1 ready to pop" or
  "{n} ready to pop"; answer "1 to answer" or "{n} to answer"; turn "your move" or "{n} moves". The quiet
  bubble's sub-label is "1 waiting" or "{n} waiting" only.
- Accessible name: "{title}: {sub-label}. Opens the next one."
- The stack shows no timestamps, no ages and no names of who is waiting.
- Link of an item: a session opens `link(moduleId, sessionPath(moduleId, sessionId))`, where `sessionPath`
  returns `'/s/' + sessionId` (the party-domain session route, as implemented by `party-rather`) unless the
  override table in `links.ts` maps the module to another builder or to `null` (meaning "open the game's
  lobby"). A turn opens the link carried by its source (4.1.6). Navigation uses `go()` from `@/core/nav`.

**4.1.6 Turn items.** `store/turns.ts` is the only file that knows where turn data comes from. Its contract:
`useTurnRefs(): Record<ModuleId, TurnRef[]>`, each ref being one unfinished match in a party module where the
next move is mine. Implementation, in order of preference:

1. If the Match kit reference (`docs/api/match.md`) documents a query that lists a feature's matches with a
   my-turn flag from outside that feature, use it, with a match link of `link(moduleId, '/m/' + matchId)`.
2. Otherwise (this is what v1 does: the Match kit has no such query) derive them from the inbox: `useInbox().items` filtered to `kind === 'turn'` and a `feature` in
   `TURN_MODULES` (`party-dare-share`, `party-fishy`, `party-twenty`, `party-yarn`, `party-doodle`,
   `party-emoji`, `party-trivia`), deduplicated by `key` (then by `link`), read or unread alike. An item whose
   link contains the id of a session already in that module's `forMe` or `toReveal` is dropped. The Match kit
   clears a turn notice when the move is made, which is what removes the item here.

The pure part, `turnRefsFromInbox(items, sessionIdsByModule)`, is unit-tested.

**4.1.7 Clearing.** The stack is purely derived. An `answer` item leaves when I seal the session (it moves to
`toReveal` if the partner has sealed everything, which makes a `reveal` item); a `reveal` item leaves when I
have watched it; a `turn` item leaves when I move. The Sandbar stores no "seen" state and never hides an item
merely because it was opened. Returning to Home after playing shows the reduced counts with no refresh.

### 4.2 Tonight strip

- Reads `useTonight()`. The segmented control writes `set({ setting })`; the mood sheet (`FilterChips`,
  single choice, the ten moods of 6.8 plus "No mood") writes `set({ mood })`, or clears it.
- `useTonight()` also returns `isSet` (someone set it less than eight hours ago) and `clear()`. "No mood" is
  `set({ mood: undefined })`. The strip's `fresh` is `isSet` (computing `now() - setAt < 8 h` gives the same); when not fresh the control keeps its value but is drawn
  with a dashed outline and the summary line reads "Set tonight?".
- Summary line when fresh, built from setting and mood: "Dealing for a {mood} night {together | apart}.", or
  without a mood "Dealing for a night {together | apart}." "Together" means in the same room.
- The strip never shows who set it or when. A change made on the other phone simply appears, with a
  single 300 ms pulse (none under reduced motion).

### 4.3 Quick dips

`quickDips(games, setting, seed)`:

1. Keep available games that define `quick`.
2. Split into games that suit tonight (`best === setting` or `best === 'both'`) and the rest.
3. Shuffle each part with `rng(seed)` (forked per part), concatenate suiting first, take six.

`seed` is `dailySeed('party-sandbar.dips')`, so both phones show the same row all day. It is recomputed when
the app becomes visible on a new local day. A dip opens
`partyLink(game.id, { mode: game.quick.mode, rounds: game.quick.rounds })`.

### 4.4 All games

`gamesByFamily(games, setting)` returns the families in the fixed order talk, quiz, bluff, create, coop,
story, out-and-about; empty families are omitted. Inside a family: `priority` ascending, then games that suit
tonight first, then title. Tags on a card, in this order, at most four:

- time: "{min}–{max} min" (or "{min} min" when equal);
- pace: `async` "anytime", `live` "live", `one-phone` "one phone" (one tag per pace the game supports);
- place: `best === 'together'` "best side by side", `'apart'` "great apart", `'both'` no tag;
- `solo: true` "solo ok"; when not paired and `solo: false`, "needs two" replaces it.

Games that are not installed are simply absent: no "coming soon" tiles.

### 4.5 While they're away

`awayOptions(ctx)` returns two to four actions, in this order, skipping any that do not apply:

1. **Leave a bubble in {title}**: a paired couple only. The game is the first, in today's quick-dip shuffle
   order, that is available, defines `quick`, lists `async` in `paces` and whose feed has `canBank` true.
   Opens its quick dip. Omitted when no game qualifies; the card never explains why.
2. **Write a bottle**: when at least one bottle slot is available. Opens `/stash`.
3. **Solo dip: {title}**: the first available game with `solo: true` in the same shuffle order, skipping the
   game used in option 1. Opens the game.
4. **Wander the shelf**: when at least one keepsake exists. Opens `/shelf`.
5. **Jot a story for later**: always available; used to fill up to a minimum of two and never beyond four.

Card title: "While {name} is away", or "Before your partner comes aboard" when not paired. One `HostLine`
with `barnacle.line('waiting', day.today())`. The card shows no last-seen time.

### 4.6 Partner place

`partnerPlace({ online, at })` returns `'offline'` when not online; `'sandbar'` when online and `at` (a feature
id or an in-app path) names a module whose id starts with `party-` (test:
`/(^|\/)party-[a-z0-9-]+/`); otherwise `'elsewhere'`. Not paired counts as `'offline'`.

### 4.7 Shelf rules

- Keepsakes come from one `useKeepsakes()` call. Sort everywhere: `createdAt` descending, then id descending.
- `shelfSections(keepsakes, meId, partnerId)` yields: "Hearted by both" (kind key `ours`; the six newest by
  `createdAt`), then kinds in table order, then `other`. Kind `title` is never in a section.
- `shelfRows(sections)` flattens to a typed row list for the virtual list: header row 48 px; tile row 196 px
  (two tiles; the last row of a section may hold one).
- `heartState(keepsake.hearts, meId, partnerId)` returns `{ mine, theirs, both }`. The kit stores `true`, not a time.
- **Hearting.** Tapping the heart calls play-kit `heartKeepsake(id, !mine)`. It is optimistic and offline-safe, and
  rejects with `missing` for a keepsake that is gone (toast "That keepsake has drifted off."). Doodle Drift and
  Otterglyphs write the same hearts from their own galleries, so the Sandbar must not keep a second set.
- **Both-hearted moment.** When a keepsake has both hearts and its marker (5.2) does not say `posted`, the phone that
  observes it (in the keepsake sheet or on the Keepsakes tab) calls `activity.post` with the idempotency key
  `party-sandbar:both-heart:<keepsakeId>` and then merges `posted: true`. The key makes it once per keepsake
  for the Raft even if both phones observe it together or the hearts were placed offline. Un-hearting later
  does not retract the post; hearting again does not repeat it. The phone whose tap completed the pair also
  plays the celebration in section 8.
- **Sticker angle.** `stickerAngle(at)` is `((at % 13) - 6)` degrees, so a sticker keeps its tilt forever.
- **Titles.** `titlesByHolder(keepsakes, meId, partnerId)`: `by` equal to one member goes to that member; both
  members or an empty list goes to "Shared".

### 4.8 Virtual lists

`visibleRange(offsets, scrollTop, viewportHeight, overscan)` returns the first and last row index to render,
with an overscan of six rows. `VirtualList` takes a row count, a `heightOf(index)` function and a row
renderer; it finds the nearest scrolling ancestor on mount, listens to scroll with one `requestAnimationFrame`
throttle, and uses a `ResizeObserver` for viewport changes. Rows keep `role="listitem"` with `aria-setsize`
and `aria-posinset`. Used by: the Keepsakes tab, `/shelf/k/:kind`, Stickers, Titles above 30 rows, the Told
section, and my-bottles lists above 30 rows. The games list (at most 17 cards) is not virtualised.

### 4.9 Story pick

Untold items sorted by id ascending are shuffled with `rng(dailySeed('party-sandbar.story'))`; the first
press shows index 0 of that order, each further press the next, wrapping. Both phones therefore offer the same
first pick on the same local day. The serving line is `SERVING_LINES[pressCount % length]`.

### 4.10 Bottle sparks

`sparksFor(family)` returns the family's sparks followed by the generic ones. The first spark shown is at index
`rng(dailySeed('party-sandbar.spark.' + deckId)).int(0, n - 1)`; "Another" advances by one, wrapping.

### 4.11 Party notification preferences

One shared document per member in `party-sandbar.notifyPrefs` (5.2). Rows:

| Key | Label | Helper text | Default |
|---|---|---|---|
| `turn` | Your move | When it's your go in a turn game. | on |
| `waiting` | Bubbles waiting | One heads-up a day that something has been left for you. | on |
| `reveal` | Ready to pop | When you've both answered and the reveal is ready. | on |
| `invite` | Evening invites | When your partner starts a Moonpath evening. | on |
| `vague` | Keep them vague | Notifications say only "Something is waiting on the Sandbar". | off |

A missing document or key means the default. **Shared contract** (PLATFORM section 5): this collection is
written only by this module, each member writing only their own document, and is read by
`party-play-kit.notifyPartner`, which looks up the recipient's document in its local cache before sending:
a kind switched off is not sent; `vague` forces the generic text exactly as a quiet session does. The
Sandbar renders its own preferences only; no screen renders the partner's.

Ship gate: `store/notifyPrefs.ts` exports `PREFS_HONOURED`. The section renders only when it is true. Set it
to true after confirming in the play-kit source that `notifyPartner` consults this collection (or point the
adapter at the kit's own preference hook if the kit ships one). A switch that does nothing must never ship.

### 4.12 Decks on the Comfort screen

`store/decks.ts` exports `useSandbarDecks(): { known: { deck: Deck<unknown>; moduleId: ModuleId | null }[];
elsewhere: PartyGame[] }`.

- `known` always starts with `wildcardDeck` and `surfacingDeck` (`moduleId: null`, shown as "Shared").
- It then adds every deck a deck-kit registry reports (**not in the shipped kit**: v1 uses the fallback below),
  with `moduleId` taken from the part of `deck.def.id` before the first dot, keeping only decks whose module
  is available. Order: catalog priority, then deck title.
- `elsewhere` is every available game with no deck in `known`.

If the registry export does not exist at build time, `known` is the two shared decks and every game is in
`elsewhere`; the README says so.

### 4.13 Edge cases

- Both partners set Tonight in the same second: last write wins, both converge, no toast.
- A keepsake whose blob was deleted: the tile and sheet fall back to the kind glyph.
- A `posted` marker for a keepsake that no longer exists is ignored.
- A story with very long text is clamped to three lines and expands on tap; `owedBy` naming an unknown member
  is treated as "One for you both".
- The local day changes while Home is open: quick dips, the away card's choices and Barnacle's line update on
  the next visibility change, not mid-interaction.
- The module registry is still loading: the stack waits (skeleton) rather than dropping items and re-adding
  them.
- A game is installed but `status: 'hidden'`: it is absent from `useAvailableGames()`, so its items, cards
  and bottle slots are all absent.
- Reduced motion: no bobbing, no pulses; pops become a 150 ms fade.

---

## 5. Data model

### 5.1 What this module reads (never writes)

| Source | Through |
|---|---|
| Sessions per module | `useModuleSessions(moduleId)` (play-kit) |
| Catalog and availability | `PARTY_CATALOG`, `useAvailableGames()` (play-kit), `useFeatures()` (`@/core/registry`) |
| Keepsakes, their hearts, stamps | `useKeepsakes()`, `heartKeepsake()`, `useStamps()` (play-kit) |
| Story queue (read and write through the kit) | `useStoryQueue()` (play-kit) |
| Tonight (read and write through the kit) | `useTonight()` (deck-kit) |
| Bottles (read and write through the kit) | `BOTTLE_SLOTS`, `useCustomCards(deckId)`, `BottleEditor` (deck-kit) |
| Comfort, packs, progress | `ComfortPanel`, `PackShelf`, `DeckProgress` (deck-kit) |
| Turn notices | `useInbox()` (`@/core/services`), or the Match kit query if one exists |
| Presence, identity, connection | `usePresence()`, `useMe()`, `usePartner()`, `useConnection()` (`@/core/sdk`) |

The Sandbar never opens `party-play-kit.*`, `party-deck-kit.*` or any `<game>.*` collection directly.

### 5.2 Collections this module owns

```ts
// party-sandbar.hearts/{keepsakeId}        shared; only a marker, the hearts themselves are Keepsake.hearts
interface HeartDoc {
  posted?: true;                           // the both-hearted feed moment has been posted
}

// party-sandbar.notifyPrefs/{memberId}     shared contract (4.11); written only by that member
interface PartyNotifyPrefs {
  turn?: boolean; waiting?: boolean; reveal?: boolean; invite?: boolean;   // default true
  vague?: boolean;                                                          // default false
}
```

Per-member settings through `useMySetting`: `party-sandbar.introSeen` (boolean, default false) and
`party-sandbar.widgetCounts` (boolean, default true).

- **Private documents**: none owned here. Fences and heat switches are deck-kit's.
- **Compare-and-set**: none. Every write is a plain optimistic merge of the writer's own key, or goes through
  a kit function. The only once-only effect (the feed moment) is guarded by the activity idempotency key.
- **Ephemeral channel traffic**: none. Presence is read, never set.
- **Sizes**: one marker per keepsake hearted by both (under 50 bytes); two preference documents per Raft.

### 5.3 In-memory store (not persisted)

```ts
interface SessionRef { id: string; createdAt: number; quiet: boolean }
interface TurnRef    { id: string; at: number; link: DeepLink }
interface ModuleFeed { moduleId: ModuleId; forMe: SessionRef[]; toReveal: SessionRef[];
                       turns: TurnRef[]; canBank: boolean }
interface BottleFeed { deckId: string; moduleId: ModuleId; mineWaiting: number; mineFound: number;
                       partnerWaiting: number }
interface SandbarSnapshot { feeds: Record<ModuleId, ModuleFeed>; bottles: Record<string, BottleFeed> }

// model/stack.ts
type StackKind = 'reveal' | 'answer' | 'turn';
interface StackItem   { key: string; moduleId: ModuleId; kind: StackKind; refId: string; at: number;
                        quiet: boolean; link: DeepLink }
interface StackBubble { id: string /* moduleId or 'quiet' */; moduleId: ModuleId | null; title: string;
                        glyph: string; count: number; reveal: number; answer: number; turn: number;
                        top: StackItem; newestAt: number; label: string; a11y: string }
interface Stack       { total: number; headline: string; bubbles: StackBubble[] }
function buildStack(feeds: ModuleFeed[], games: PartyGame[]): Stack;
```

`SandbarStoreProvider` creates a small external store (`subscribe`, `getSnapshot`, used with
`useSyncExternalStore`) and mounts headless probes, each inside its own error boundary and rendering `null`:

- one `SessionProbe` per entry of the static `PARTY_CATALOG` (calls `useModuleSessions(moduleId)` and writes
  that module's feed; it compares id lists before writing so it cannot loop);
- one `TurnsProbe` (calls `useTurnRefs()` and merges turns into the feeds);
- one `BottleProbe` per entry of `BOTTLE_SLOTS` that is not hidden (calls `useCustomCards(deckId)` and writes the tallies).

Hooks for screens: `useStack()`, `useModuleBadge(moduleId)` (non-quiet item count), `useBottleTotals()`
(`{ mineWaiting, partnerWaiting }` across available slots), `useCanBank(moduleId)`. Probes exist so no hook is
ever called in a loop and one faulty game cannot take the hub down.

---

## 6. Content needed

All strings live in `strings.ts` (copy) and `content/sparks.ts` (bottle sparks). Voice per overview section 8:
a clever friend at a beach bar who hands you a card and leaves you to it. Second person, gender-neutral, short.
Run every string past the banned-word list in overview section 8 (a unit test does this, 6.9).

### 6.1 Intro cards (3, final copy)

| # | Title | Body | Barnacle says |
|---|---|---|---|
| 1 | Pull up a rock. | This is the Sandbar: games that are mostly an excuse to find out something new about someone you already know. | "I'm Barnacle. I deal the cards, then I mind my own business." |
| 2 | Sealed, then together. | Answers wait inside a bubble until you've both answered. Play whenever it suits you. Anything waiting here is a gift, never homework. | "No clocks out here. I checked." |
| 3 | Your comfort, your call. | Fence off any topic in private. Warmer decks stay asleep unless you both switch them on. Nobody is ever told who chose what. | "Couldn't tell you if I tried. Nobody tells me anything." |

### 6.2 Family headings (7, final copy)

| Family | Heading | Blurb |
|---|---|---|
| talk | Talk it over | Cards that start the conversation, then leave. |
| quiz | How well, really? | Guess each other. A miss counts as a discovery. |
| bluff | Straight faces | Fibs, decoys and suspicious confidence. |
| create | Make a mess | Draw it, write it, keep it on the shelf. |
| coop | Same side | The two of you against a target. |
| story | Once upon a tide | Write one together or choose your way through. |
| out-and-about | Off the couch | Take it outside, or at least to the kitchen. |

### 6.3 Bottle sparks (52: 6 per family × 7 families, plus 10 generic)

Structure: `{ id: 'spk-0001', family: PartyGame['family'] | 'any', text }`, at most 90 characters, phrased as a
nudge toward something only this couple shares, never as a finished card. No assumptions about marriage,
kids, living together, drinking or long shared history. Examples:

- any: "Ask about a place only the two of you would recognise."
- any: "Start from a photo on your phone that they have never seen."
- talk: "What is a question you've been curious about but never found the moment for?"
- quiz: "Write one about a tiny habit of yours you suspect they've noticed."
- bluff: "Think of a true thing about you that sounds completely made up."
- create: "Name something from your week that would be very funny as a bad drawing."
- coop: "Pick a word that means something different to the two of you than to anyone else."
- story: "Open with the strangest thing either of you has said half-asleep."
- out-and-about: "Think of something within ten minutes of here that deserves a photo."
- any: "Borrow a running joke. Do not explain it."

### 6.4 Keepsake kinds (final table)

| Order | Kind | Plural label | Glyph | Section header when one item |
|---|---|---|---|---|
| 0 | `ours` (derived) | Hearted by both | 💞 | Hearted by both |
| 1 | `doodle` | Doodles | 🖍️ | 1 doodle |
| 2 | `book` | Books | 📖 | 1 book |
| 3 | `reading` | Read-alouds | 🎭 | 1 read-aloud |
| 4 | `collage` | Collages | 🖼️ | 1 collage |
| 5 | `ending` | Endings | 🪵 | 1 ending |
| 6 | `glyph` | Glyph puzzles | 🔣 | 1 glyph puzzle |
| 7 | `discovery` | Discoveries | 🐚 | 1 discovery |
| 8 | `night` | Evenings | 🌙 | 1 evening |
| 9 | `card` | Kept cards | 🃏 | 1 kept card |
| 10 | `other` (fallback) | Odds and ends | 🫧 | 1 odd thing |

`title` appears only on the Titles tab (glyph 🎖️).

### 6.5 Stickers (3 designs, drawn as SVG in code, about 20 lines each)

| Stamp | Sticker name | Drawing |
|---|---|---|
| `funniest` | Cackling Clam | An open clam shell mid-laugh, two curved eyes, a tear of laughter, scalloped edge. |
| `sweetest` | Sea-Glass Heart | A soft frosted heart with one bright corner highlight and a wave-worn outline. |
| `unhinged` | Googly Starfish | A five-armed star with two different-sized eyes looking in different directions. |

Each sticker has a white die-cut border and a faint shadow so it reads as stuck to the page in both themes.

### 6.6 Story serving lines (12)

Short, menu-flavoured, never implying a debt. Examples: "Tonight's special:", "Fresh off the queue:",
"Barnacle recommends:", "Goes well with dessert:", "Best told with hand gestures:", "One for the walk home:",
"Pairs nicely with a blanket:", "Served warm:".

### 6.7 Comfort explainer (final copy)

- **Fences.** "A fence is a topic you'd rather not be dealt. Switch one on and cards on that topic quietly
  stop turning up, for both of you. Nothing shows whose fence it is. Not here, not anywhere."
- **Warm and Hot.** "These decks rest unless you have both switched them on. If only one of you has, nothing
  changes and nothing is shown to either of you. Switch off whenever you like: it takes effect straight away
  and nobody gets a message."
- **Private.** "Everything on this page is yours alone. Your partner has their own."

### 6.8 Mood chips (10, final)

playful 🎈 Playful · silly 🤪 Silly · cozy 🧣 Cozy · nostalgic 📼 Nostalgic · dreamy ☁️ Dreamy ·
romantic 🌹 Romantic · reflective 🪞 Reflective · grateful 🌼 Grateful · competitive 🏁 Competitive ·
adventurous 🧭 Adventurous. The sheet's first option is "No mood".

### 6.9 Other strings and the copy test

Also in `strings.ts`: number words one to twelve; stack headlines and sub-label parts (4.1.5); tag labels
(4.4); every empty state in section 3 (each one an invitation that names a next step); away and both-here
card titles; toasts ("Told. Undo", "You both hearted this one.", "That keepsake has drifted off.").

`strings.test.ts` asserts that no exported string contains a banned word from overview section 8
(compatibility, fail, lose, wrong, streak, refused, overdue, "still waiting on", should, must, "love
language") or the phrases "has not answered", "hasn't answered", "last seen", and that every spark is at most
90 characters with a unique id.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

- **Rewards**: none. The Sandbar never calls `rewards.grant`, `rewards.spend` or `finishPlay`.
- **Notifications**: none sent. It never calls `notify.partner` or `notifyPartner`, and never clears or marks
  inbox items (the owning game or the Match kit does that when the item is acted on).
- **Activity feed**: exactly one moment, when both partners have hearted the same keepsake:
  `activity.post({ feature: 'party-sandbar', text, icon: '💞', link: link('party-sandbar', '/shelf/i/' + id),
  together: true, key: 'party-sandbar:both-heart:' + id })`. `text` is a predicate. For kinds `doodle`,
  `book`, `reading`, `collage`, `ending`, `glyph`, `night` and `title` it is
  `hearted the same keepsake, “{title}”` (title cut to 40 characters with an ellipsis); for `discovery`,
  `card` and unknown kinds it is the generic `hearted the same keepsake`, so no answer text from a sealed
  round can reach the feed.
- **Stats**: none recorded. Domain totals (`party.sessions`, `party.keepsakes` and the rest) belong to
  play-kit. The Sandbar is not a game and has no head-to-head record.
- **Badging**: the feature tile's unread badge is the platform's own, driven by inbox items; the Sandbar adds
  nothing to it.

---

## 8. Juice and delight

- **Scene**: bubbles bob on 3 to 4 second loops with staggered phases (transform only). Barnacle blinks every
  few seconds and tips an imaginary hat when Home mounts. The partner's otter dozes with a slow "z" when
  offline and does a small hop when their place becomes `sandbar`.
- **Stack**: bubbles enter with a staggered rise (40 ms apart). When Home mounts with a lower total than the
  last one it rendered in this page session, the departed bubble (or its badge) pops: `partySfx.pop()`,
  `haptics.light()`, a ring of droplets. Reaching zero plays one soft `sfx.play('splash')` and the empty line
  fades in. No sound plays for items that arrive.
- **Tonight**: the segmented thumb slides with `sfx.play('slide')`; the scene's sky tint shifts a step between
  the two settings.
- **Quick dips and game cards**: press squashes to 0.97 scale and springs back; `haptics.tap()`.
- **Shelf**: tiles tilt 1 to 2 degrees alternately, like things propped on a plank. Hearting: the heart fills
  with a 200 ms squash and `haptics.tap()`. Completing a pair: `celebrate('hearts')`, `sfx.play('match')`,
  `haptics.success()`, toast "You both hearted this one." If the other phone has that sheet open, its heart
  marker fills live with a small pulse and no burst.
- **Stickers**: fixed tilt; tap gives a peel-and-settle wobble with `partySfx.stamp()`.
- **Stories**: Told folds the card like a paper napkin (`sfx.play('flip')`), with `floatText('told', card)`.
  "Pick one for tonight" slides the pick up under its serving line with `sfx.play('whoosh')`.
- **Stash**: on save a little bottle arcs from the editor to the header and bobs off-screen
  (`sfx.play('splash')`, `haptics.light()`); my waiting tally ticks up.
- **Intro**: Barnacle pops up from behind the crate on each card with a different pose.

All sound and haptics go through `@/core/fx` or `partySfx`, and therefore through device preferences.
Everything honours `useReducedMotion()`.

---

## 9. Accessibility and settings

- Every bubble, dip, game card, door, tile and sticker is a real `<button>` at least 44 px in each dimension,
  with visible focus and an accessible name that includes its count and what it opens (4.1.5).
- The stack headline sits in a polite live region and is announced at most once per five seconds.
- Hearts, waiting badges and tags never rely on colour alone: hearts use outline, half and filled shapes plus
  "1" or "2"; badges carry numbers; tags are text.
- Keepsake previews have text alternatives: a drawing is "{kind label}: {title}, made {day}"; an image uses
  the title; the sheet repeats title, kind, date and makers as text.
- Text scales to 200%: the bubble grid drops from three columns to two and then one; door tiles wrap two by
  two; tags wrap; nothing scrolls horizontally except the Quick dips row, which is reachable by swipe, by
  keyboard and by screen-reader navigation in order.
- Virtual lists keep list semantics with set size and position (4.8), and focus is never lost when rows
  recycle: the focused row stays mounted.
- The Told action has a four-second undo and a "Told. Undo" toast that is reachable by screen reader.
- The intro is skippable on every card, and swipe has button equivalents.
- Reduced motion: section 4.13.
- Both themes; semantic tokens only; the scene uses `fill-*` and `stroke-*` token utilities so "Night Cove"
  turns the sandbar to lantern-lit dusk without separate art.

Settings owned here (on Comfort): party notification preferences (4.11), "Show the welcome again", and "Show
what's waiting on my home card". Fences, switches and pack toggles are deck-kit's and are only hosted here.

---

## 10. Acceptance checklist

1. `/f/party-sandbar` renders Home from the local cache with the network offline: scene, stack (or its empty
   line), Tonight, doors and games all appear with no spinner and no error.
2. With no party game installed, Home shows the "still being unpacked" state and Stash, Stories, Shelf and
   Comfort all still open and work.
3. The games list shows only games returned by `useAvailableGames()`, grouped under the seven family headings
   in the fixed order, each card with correct time, pace and place tags; no placeholder tiles exist.
4. Quick dips show the same six games in the same order on both phones on the same local day, and a dip opens
   the game at its quick mode through `partyLink`.
5. **Two-phone stack scenario.** B is offline. A banks two rounds in one sealed-pair game and one round in a
   second game. B opens the Sandbar and sees one combined stack with the headline "Three bubbles are waiting
   for you.", two bubbles (badge "2" and no badge), and sub-labels "2 to answer" and "1 to answer". A's
   phone shows nothing anywhere about those three rounds. B taps the first bubble, lands directly in the
   oldest of that game's rounds, answers and sees the reveal at once; back on the Sandbar the headline reads
   "Two bubbles are waiting for you." with no refresh. A later opens the Sandbar and sees one bubble with
   "1 ready to pop", also when B's phone has already reached that game's summary and so finished the session; after A
   watches the reveal it is gone. When every item is cleared both phones show
   "Nothing waiting. The tide's all yours."
6. A quiet session never shows its game's name, glyph or title on the Sandbar: it appears in the single
   "Something for you" bubble with "{n} waiting", and the home widget never names any game.
7. No screen, label or accessible name says that the partner has not answered, shows a last-seen time, or
   displays my own banked rounds. The copy test in 6.9 passes.
8. Tonight: A switches to Together and picks "Cozy"; B's strip shows Together and Cozy within about a second,
   with no indication of who set it. A Tonight older than eight hours is drawn as "Set tonight?".
9. When the partner is offline the "While they're away" card lists at least two and at most four actions,
   each of which opens a working screen. When the partner is on any `party-*` screen, Home shows
   "{name} is on the Sandbar" and the both-here card, and never names the screen or game they are on.
10. Shelf groups keepsakes by kind in table order, with drawing, image and text previews rendering correctly
    and a kind-glyph fallback for a missing image; "See all" opens the full kind screen; a shelf of 500
    keepsakes scrolls at 60 fps on a mid-range phone with at most about 40 tiles mounted.
11. Hearts: A hearts a keepsake and B sees the half marker live; B hearts it and both phones show the filled
    marker; exactly one feed moment appears, linking to `/shelf/i/:id`; un-hearting and re-hearting never
    posts a second one; hearting the same keepsake on both phones while offline still yields exactly one post
    after reconnecting.
12. Stickers and Titles tabs render stamps and title keepsakes with the right owner split, and their empty
    states are invitations.
13. Story queue: A jots a story, B sees it within about a second; B taps Told, can undo within four seconds,
    and after that the item is under "Told" on both phones; leaving the screen inside the undo window still
    records it as told.
14. Stash: A writes a bottle for a slot; A sees it under "waiting" and can edit or tip it out; B's Stash
    shows only "1 bottle is drifting your way." and no text, deck or game for it anywhere in the Sandbar.
    With zero partner bottles, B sees no line at all.
15. Comfort: A switches on a fence and the Warm switch; nothing on B's phone changes or reveals it. The
    plain-language card is present. Pack shelves and progress render for every known deck and the remaining
    games are listed with working links.
16. Party notification preferences are not rendered in v1, because play-kit does not read them (4.11). Once it does: with "Bubbles waiting" off
    on B's phone, A banking a round produces no `waiting` notice for B; with "Keep them vague" on, B's
    notice text is the generic line.
17. The intro shows once per member on first arrival at `/`, is skippable from every card, never flashes for
    a returning member, and can be replayed from Comfort.
18. Not paired: every screen opens, the stack is empty, non-solo games are tagged "needs two", and the away
    card uses its not-paired title.
19. `node scripts/check.mjs party-sandbar` is clean; unit tests cover every pure unit listed in section 11;
    `node scripts/play.mjs party-sandbar` passes and the screenshots look right at 360 px in both themes
    with no horizontal page scroll.
20. The module writes only to `party-sandbar.hearts` (the marker), `party-sandbar.notifyPrefs`, its two per-member
    settings and kit functions, calls no reward or notification API, and makes no request other than `/api`.

---

## 11. Build notes

**Size.** M, upper end: about 1,500 lines of code, not counting `strings.ts`, `content/` and tests.

**Suggested files** (`src/features/party-sandbar/`):

| File | Lines | Contents |
|---|---|---|
| `feature.ts` | 15 | `defineFeature({ id: 'party-sandbar', title: 'The Sandbar', tagline: 'Games, bubbles and keepsakes for two', icon: '🏖️', order: 1, load, widget, keywords: ['party', 'games', 'questions', 'draw', 'quiz'] })` |
| `App.tsx` | 60 | provider, route switch, intro gate |
| `strings.ts`, `content/sparks.ts` | content | all copy; 52 sparks |
| `links.ts` | 30 | `sessionPath`, override table, `openLink` |
| `model/stack.ts` | 120 | `buildStack`, labels, number words |
| `model/games.ts` | 90 | `gamesByFamily`, `quickDips`, `awayOptions`, `tagsFor` |
| `model/shelf.ts` | 90 | `shelfSections`, `shelfRows`, `heartState`, `titlesByHolder`, `stickerAngle`, `feedTextFor` |
| `model/misc.ts` | 50 | `partnerPlace`, `storyOrder`, `sparksFor`, `tonightLine` |
| `model/virtual.ts` | 40 | `offsetsOf`, `visibleRange` |
| `store/store.tsx` | 120 | external store, provider, probes, selector hooks |
| `store/turns.ts` | 50 | `useTurnRefs`, `turnRefsFromInbox` |
| `store/hearts.ts` | 50 | `useHearts`, `toggleHeart`, both-hearted effect |
| `store/notifyPrefs.ts` | 35 | `PREFS_HONOURED`, `useMyPartyPrefs` |
| `store/decks.ts` | 35 | `useSandbarDecks` |
| `ui/SandbarScene.tsx` | 110 | the scene and Barnacle drawing |
| `ui/StackGrid.tsx`, `ui/TonightStrip.tsx`, `ui/GameCard.tsx`, `ui/Doors.tsx` | 230 | Home parts |
| `ui/VirtualList.tsx`, `ui/KeepsakePreview.tsx`, `ui/KeepsakeSheet.tsx`, `ui/Sticker.tsx` | 250 | shelf parts |
| `screens/Home.tsx`, `Shelf.tsx`, `Stories.tsx`, `Stash.tsx`, `StashSlot.tsx`, `Comfort.tsx`, `Intro.tsx` | 560 | screens |
| `Widget.tsx` | 40 | home card |
| `e2e.play.mjs`, `README.md` | | two-phone run; what is built, deviations, requests filed |

**Pure logic that needs unit tests**

- `buildStack`: grouping, a `finished` session in `toReveal` still counting, quiet bucket, dedupe, ordering, top item, counts, headline words, sub-labels,
  dropped unavailable modules, 99+ badge.
- `turnRefsFromInbox`: module filter, dedupe by key, drop when the link names a known session.
- `quickDips` and `awayOptions`: determinism for a seed, suit-tonight ordering, the two-to-four guarantee,
  not-paired and no-games cases.
- `gamesByFamily` and `tagsFor`.
- `shelfSections`, `shelfRows`, `heartState`, `titlesByHolder`, `feedTextFor` (generic text for `discovery`
  and `card`), `stickerAngle`.
- `partnerPlace` for feature ids, paths, null and offline.
- `visibleRange` at the top, the bottom, with overscan and with zero rows.
- `strings.test.ts` (6.9).

**Two-phone script (`e2e.play.mjs`).** Always: intro on A and skip on B; Tonight sync; jot a story on A and
tell it on B; write a bottle on A and check B's total and absence of text; heart a keepsake from both phones
when one exists. The stack scenario (checklist 5) is driven through the real games' quick dips, using the two
sealed-pair games that have landed (expected `party-rather` and `party-know-you`). If fewer than two have
landed when this module is finished, cover the stack with the `buildStack` tests plus a happy-dom render of
Home over a hand-filled store, and say so in the README.

**Requests to file on day one** (`docs/requests/party-sandbar--<topic>.md`), each with a working fallback
already specified above:

1. `deck-registry`, to `party-deck-kit`: export `useKnownDecks(): Deck<unknown>[]` (every deck passed to
   `defineDeck` in this page session; ideally also decks of party features not yet loaded). Fallback: 4.12.
2. `notify-prefs`, to `party-play-kit`: `notifyPartner` honours `party-sandbar.notifyPrefs/{recipientId}`.
   Fallback: the section stays hidden (4.11).
3. `session-route`, to all party features: a play-kit session is reachable at `/s/:sessionId` inside its
   game (or add `sessionPath` to `PartyGame`). Fallback: the override table in `links.ts`.
4. `match-turns`, to the Match kit owner: a query for "matches in feature X where it is my move" usable from
   another module. Fallback: inbox-derived turns (4.1.6).
5. `presence-scope`, to the SDK owner: confirm that presence `at` for party modules carries no more than the
   feature id. The Sandbar already reduces whatever it receives to three values.

**Risks**

- The stack is the first thing a returning partner sees, so a wrong count is the worst bug here. Keep it
  purely derived, test `buildStack` hard, and never cache counts.
- Deep links into a session depend on a route convention this module does not own (request 3).
- Turn counts depend on either a Match kit query or inbox hygiene (request 4); a turn game that sends no
  turn notice will be missing from the stack until the query exists.
- Probes mount one hook per catalog module on Home and in the widget; they must write to the store only when
  ids change, or they will re-render the hub in a loop.
- Without the deck registry the Comfort screen shows only the two shared decks plus links (request 1).
- The scene must stay cheap: one SVG, transform-only animation, no per-frame layout.

**v1 (in build order)**

1. Store, probes, `buildStack`, Home with stack, Tonight, doors, quick dips, all games, away card.
2. Stash and slot screens.
3. Story queue with add, told with undo, told section.
4. Shelf: Keepsakes tab, kind screen, keepsake sheet, hearts and the feed moment; Stickers; Titles.
5. Comfort: explainer, `ComfortPanel`, decks section, extras; notification preferences behind the ship gate.
6. Build last and cut first if time runs out, in this order: both-here card, "Pick one for tonight", home
   widget, intro. Anything cut is listed in the README.

**Later**

- Shelf search and filters (by game, by maker, by season); sorting by most hearted.
- An Ours-pile browser across decks (cards both hearted), playable from the Sandbar.
- Offering a keepsake to Together's memories timeline, once the intake call in overview 6.2 item 7 exists.
- Seasonal decor for the Sandbar scene, switched on by the couple.
- Remembered deck snapshots so Comfort can show progress for decks whose games are not loaded.
- Removing a keepsake from the shelf (play-kit has `removeKeepsake`).
- A "this time last season" strip of old keepsakes on Home.

---

## Changes (critic pass, after the kits and most of this module were built)

1. **Reveals that went missing (4.1.2).** A `finished` session in `toReveal` must stay in the stack: the phone that
   reaches the summary first finishes the session for both, so filtering on status hid the partner's reveal. In
   `model/stack.ts` the status filter applies to `forMe` only, and its test needs the opposite expectation for
   `toReveal`.
2. **Hearts** live in play-kit's `Keepsake.hearts` through `heartKeepsake`, because Doodle Drift and Otterglyphs heart
   the same keepsakes there. `party-sandbar.hearts` keeps only the `posted` marker. No heart times, so "Hearted by
   both" sorts by `createdAt`.
3. The `party-trivia.about-us` bottle slot is hidden: no v1 deck deals it.
4. Turn items come from the inbox and Comfort shows the two shared decks; the Match kit query and the deck registry
   do not exist. Notification preferences stay hidden: play-kit does not read them.
5. Bottles are edited with `BottleEditor editId`, fields included. `queue-full` and the 30-day life of told stories
   are specified in 3.4. The games list has 17 rows.
