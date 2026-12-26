# `table-nook` — The Driftwood Table (hub)

Kind: feature · Size: L · Priority: 1 · Route: `/f/table-nook` · Depends on: `table-core-kit`, `table-shell-kit`
Collections owned: `table-nook.nights`, `table-nook.picks` · Collections read (shared contract, overview 3.6):
`table-core-kit.results`, `table-core-kit.index` (match summaries), both through core's hooks · Channels: none

`docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/table/_overview.md` are binding. Kit signatures quoted here
come from overview section 4. Where a kit's own spec or `index.ts` differs, keep the behaviour described here and
adapt the call; every such call sits in two files (`data/source.ts`, `links.ts`) so re-pointing is one edit.

The hub **imports no game**. It knows games only through `TABLE_CATALOG` and opens them by deep link.

---

## 1. Summary and fantasy

The Driftwood Table is the drawer under the sofa, opened: every board, deck and dice cup the two of you own,
laid out on one plank table. It answers four questions in one glance: *what shall we play*, *whose move is it*,
*how are we doing against each other*, and *what have we tried together*. Because a move is a hello, the first
thing you see is who has said hello to you. Because there are no clocks and no ratings, the long arc is a shelf
of half-finished games you can come back to, a passport of stamps, and three trophies that wander between your
two otters.

It is a quiet room. Nothing here counts days, nothing here tells one of you what the other has not done.

---

## 2. Modes and two-player model

**Model: shared state both partners see live.** There are no turns inside the hub. Everything on screen is
either derived from documents both phones already sync (matches, results) or is one of two small
collections the hub owns. Realtime channels are not used; documents converge within about a second.

| Situation | What I see and do | What my partner sees | Mechanism |
|---|---|---|---|
| I open the hub | Shelf of installed games, each with our record and a "your move" badge | Nothing; opening is not announced | Catalog + registry + cached documents |
| My partner moves somewhere | The game's tile gains a badge; the match rises to **Your move** | Their row moves to **Their move** | The match document changes; the hub re-derives |
| I heart a game | Heart fills at once | The tile shows a small second heart; if both hearted it, a paired heart | `db.merge` on my `table-nook.picks/<me>` |
| I shelve a match from the list | Row slides to the Back Shelf | Same, within a second; no notification | core `shelveMatch` (compare-and-set) |
| Either of us brings one back | Row returns to Your move or Their move | Same. If it is their move, core sends its own "back on the table" turn item | core `unshelveMatch` (compare-and-set) |
| A match has been quiet 14 days | One "Still fancy this one?" card, in the hub only | Their own copy of the card, independently | Derived; my answer is a merge on my picks doc |
| A match finishes | Records, form dots, passport and trophies update | Same | New `ResultRecord` from the core pipeline |
| I draft a Tonight's Table | Three slots I can re-roll; **Propose** | If they are on the Tonight tab, the draft live; otherwise nothing until I propose, then one inbox item | `table-nook.nights` document, merge writes |
| We both look at the Tonight tab | Either of us can re-roll a slot or start a game | The same card, live | Same document |

**Partner away or offline.** Everything except starting a new partner match is available: browse and filter,
practise against the Tide (tile menu → the game's solo mode), take every turn that is waiting on me, bring
something back from the Back Shelf, read records and the passport, answer a quiet card with **Keep**, and draft a
Tonight's Table to propose. Starting a partner match also works (it is async); the partner sees it when they
next open the app.

**Me offline.** The hub renders from the local cache with one quiet line under the header: "Offline. Showing
what this phone remembers." Hearts, filters, **Keep**, drafting and re-rolling apply instantly and queue. The
three actions that need the server (shelve, bring back, suggest or answer a draw) show their buttons disabled
with the caption "Needs a connection"; if the connection drops mid-tap the `OfflineError` becomes the toast
"That one needs a connection. It will keep."

**Not paired yet** (`usePartner() === null`): Shelf works and every tile opens (practice play).
Matches shows only the unpaired empty state. Records, Passport and Tonight render `PartnerGate` with their own
copy (3.9). Hearts work.

**Both here.** When `usePresence().at` says the partner is anywhere in a `table-` feature, the header shows both
otters side by side and the caption "{name} is at the table too". The hub never says which game.

**No surveillance, no nagging.** Active match rows carry no "last moved" time. The quiet card never names who
was to move. The hub pushes nothing about quiet matches, hearts, stamps or trophies. A suggested draw is a request to
the partner, so core sends its usual request item for it.

---

## 3. Screens and flows

### 3.0 Frame and routes

`Screen title="The Driftwood Table"` with `Tabs` directly under the header. The body scrolls; the tab bar is
sticky. Header action: `IconButton label="Table settings"` (opens 3.8).

| Path inside the feature | Query alias (overview 5.3) | Screen | In |
|---|---|---|---|
| `/` | `?tab=shelf` | Shelf | v1 |
| `/matches` | `?tab=matches` | Matches, Back Shelf | v1 |
| `/records` | `?tab=records` | Records | v1 |
| `/records/:gameId` | | Game record sheet | v1 |
| `/records/trophy/:family` | | Trophy sheet | later |
| `/passport` | `?tab=passport` | Table Passport | v1 |
| `/passport/:gameId` | | Stamp sheet | v1 |
| `/night` | `?tab=night` | Tonight's Table | later |
| `/night/:nightId` | | A past evening | later |

On mount, a `tab` query value is translated once into the matching path with `nav.go(path, { replace: true })`.
An unknown tab, an unknown `:gameId`, or a later-phase route while its flag is off (4.0) falls back to `/`.
Sheets are routes so that reload and back behave.

Tab labels: **Shelf · Matches · Records · Passport · Tonight**. The Matches tab carries a `Badge` with the number
of matches waiting on me (hidden at 0). The Tonight tab is absent while `SHOW_TONIGHT` is false.

Manifest (`feature.ts`): `id: 'table-nook'`, `title: 'The Driftwood Table'`,
`tagline: 'Boards, cards and dice for two'`, `icon: '🪵'`, `order: 1`,
`keywords: ['board games', 'cards', 'dice', 'game night', 'tabletop']`, `needsPartner: false`. No `widget` in v1.

### 3.1 Shelf (`/`)

Purpose: choose a game. From the top:

1. **Your-move strip** (only when at least one match waits on me). A `Card` titled "Your move in 3 games" with
   up to three `Chip`s (game icon and title), newest hello first. A chip opens that match. A fourth-and-more
   count becomes the text button "All matches" → `/matches`.
2. **Twist of the Week card** (later; 3.6).
3. **Filter bar** (sticky under the tabs once scrolled). One row, horizontally scrollable inside its own
   container (the page never scrolls sideways):
   - Time: `Chip`s **10 min · 20 min · 40 min**, single-select, tap again to clear. Caption for screen readers:
     "Games that fit in about N minutes".
   - Flavour: `Chip`s **Luck · Skill · Bluff**, single-select, tap again to clear.
   - **Good while apart** (toggle chip).
   - **Favourites** (toggle chip with a heart).
   A "Clear" text button appears when any filter is on. Filters persist per member (5.3).
4. **Tile grid.** `grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr))`: two columns from 360 to 430 px,
   one column when text is scaled far up. List layout is a setting (3.8).

**Tile** (a `<button>`; minimum height 9 rem):

| Element | Content |
|---|---|
| Icon | The game's manifest emoji from the registry, 32 px, top-left |
| Family glyph | Small original SVG top-centre: a square board, a fanned pair of cards, or a die, with the label as `title` |
| Heart | `IconButton label="Add to favourites"` / "Remove from favourites", top-right, 44 px hit area. Filled when mine. A second, smaller heart outline behind it when the partner hearted it; both filled and overlapping when both did |
| Title | `CatalogEntry.title`, `font-display`, up to two lines |
| Meta line | "5–10 min · Skill" (minutes as `min–max min`; flavour label from 4.2) |
| Record line | Played 0: "New to you two". Otherwise the two member shapes with numbers: `● 4 – 2 ■` (4.6 shapes and colours; draws are not shown on the tile) |
| Your-move badge | `Badge` "Your move" or "Your move ×2", bottom-left, accent colour and a paw icon |
| Twist ribbon | Corner ribbon "Twist" while this game holds the week's twist (later) |
| More | `IconButton label="More for {title}"` (three dots), bottom-right, opens the tile menu |

Tap on the tile → the game's lobby (`lobbyLink`). Long-press opens the same tile menu as the More button:
**Open** · **New game with {partner}** (`newMatchLink(mode: 'partner')`, hidden when unpaired) ·
**Us vs the Tide** (`team`, hidden when unpaired) · **Practise against the Tide** (`solo`) · **One phone**
(`tabletop`) — each of these three only when `availableModes(entry.id)` from core contains it. Never read `entry.modes`
for this: it also lists modes that are not built yet (today team and one phone) · **Our record** (→ `/records/:gameId`, only
when played > 0) · **Add to / Remove from favourites**.

Order: games both of us hearted, then games I hearted, then the rest; inside each group `TABLE_CATALOG` order.
The order does not change because of whose move it is (tiles must not jump under a thumb).

States:
- Loading: the registry is the only async input. Until `useFeatures().loading` is false show six `Skeleton`
  tiles. Records and badges fill in as collections arrive; no spinner.
- No installed games: `EmptyState` icon driftwood, title "The table is still being built", body "Games will
  turn up here as they are finished. Nothing to do but wait and stretch your paws."
- Filters match nothing: `EmptyState` title "Nothing on the shelf fits that", body "Try a longer evening or
  fewer filters.", action "Clear filters".
- Favourites filter with no hearts: title "No favourites yet", body "Tap the heart on any game you two keep
  coming back to."

### 3.2 Matches (`/matches`)

Purpose: every table match in one list. Sections in this order; an empty section is omitted.

1. **Still fancy this one?** At most one card (4.4).
2. **Your move** (count).
3. **Their move** (count). Heading uses the partner's name: "Sam's move".
4. **Back Shelf** (count). Collapsed to one row "Back Shelf · 3 games resting" when it has more than three
   entries; tap expands. The expanded state is remembered for the visit only.
5. **Recently finished.** Up to 10 results from the last 30 days, newest first, then a text button "All
   records" → `/records`.

**Active row** (`ListRow`, whole row is a button → `matchLink`):

| Slot | Content |
|---|---|
| Leading | Game icon; for Us vs the Tide a small wave glyph overlays it |
| Title | Game title. A night-tagged match adds a moon glyph; a twist-tagged match adds the word "Twist" |
| Subtitle | `summary` ("Move 12", "3 – 2"; 4.3); then chips, in this priority, as many as fit on one line: draw or take-back request pill, series chip (later), rules chip (`rulesName` or preset title), stake chip (stake text truncated to 24 characters) |
| Trailing | Your move: paw badge. Their move: the partner's `Avatar`. Both to act (`waitingOn.length === 2`): both avatars. Us vs the Tide: `AvatarPair` |
| Menu | `IconButton label="More"` → **Open** · **Put it on the Back Shelf** |

No elapsed time appears on active rows. A request from the partner (take-back or draw) shows a pill ("Sam asked
for an Oops", "Sam suggests a draw") and puts the row in **Your move** whoever is to move.

**Put it on the Back Shelf** → `confirmDialog({ title: 'Put this one on the Back Shelf?', body: 'It keeps its
place. Either of you can bring it back whenever.', confirm: 'Shelve it' })` → `shelveMatch`. Success toast:
"Resting on the Back Shelf."

**Back Shelf row:** game icon, title, subtitle "{summary} · started 3 Nov". Trailing button **Bring it back**
(secondary, 44 px). Tap elsewhere on the row opens the match (the shell shows it shelved, read-only). Bring it
back → `unshelveMatch`; toast "Back on the table." It then appears under Your move or Their move.

**Finished row:** game icon, title, subtitle from 4.5 ("Robin took it, 4–3" / "Drawn" / "You two beat the Tide"),
optional feat chip (first entry of `feats`), trailing `TimeAgo` of `finishedAt`. Tap opens the match (result
card and Fair Shake live there).

States:
- Nothing at all (paired): `EmptyState` title "Nothing on the go", body "Pick something from the shelf and make
  the first move. They can answer whenever.", action "See the shelf".
- Only finished games: the same empty state sits above Recently finished, without the icon.
- Unpaired: `EmptyState` title "Matches need two", body "Until your partner comes aboard, the Tide is always up
  for a game.", action "Practise against the Tide" → `/` with no filters.
- `useTableMatches().loading` and no rows yet: three `Skeleton` rows. Afterwards the cached list stays on screen.

### 3.3 Records (`/records`)

Purpose: how the two of us are doing, cumulatively. From the top:

1. **Trophy row** (later; 3.5).
2. **Legend and overall.** One `Card`: both otters with their shape (● for the first member of the Raft, ■ for
   the second, ◇ for a draw), then "Played 41 · Sam 22 · Robin 17 · 2 drawn". A second line when any team
   matches exist: "Together against the Tide: 6 won of 9".
3. **Series** (later; only while `TABLE_CAPS.series` is true and any exist): open series first, then the last five decided. Row: game title (or "Mixed
   bag"), "Best of 5", score "Sam 2 – 1 Robin", and either a button **Next game** or the line "Sam took it 3–1".
4. **By game.** One row per installed game with at least one counted result, most played first, ties by catalog
   order. Row: icon, title, "Sam 4 · Robin 2 · 1 drawn", five form dots (newest on the right), chevron →
   `/records/:gameId`.
5. A closing line when some installed games have no result: "12 more games you two have not finished yet" with
   the text button "See the shelf".

**Game record sheet** (`/records/:gameId`, a `Sheet` over Records):
- Title, both otters either side of the big score "4 – 2", "1 drawn" beneath.
- **Recent form:** up to 10 dots, newest on the right, with a text equivalent.
- **Who started:** two lines, one per member: "When Sam starts: Sam 3 · Robin 1" and "When Robin starts: Robin 1
  · Sam 1 · 1 drawn". Shown only when played ≥ 2.
- **With a Head Start** (only if any): "2 played · Robin 1 · Sam 1". These are not in the big score.
- **Us vs the Tide** (only if any): "3 won of 5".
- **Series** (later; hidden while `TABLE_CAPS.series` is false): the open series for this game with **Next game**, or three buttons **Best of 3 · Best of 5 ·
  Best of 7** under the label "Start a series" (hidden when unpaired; replaced by the open series while one
  exists).
- **Together** (only if any result ended with one shared outcome): "Finished together 2 times".
- **Last results:** up to 10 finished rows as in 3.2.
- Footer: `Button block` "Open {title}" → lobby.

States: no counted results at all → `EmptyState` title "No scores to settle yet", body "Finish a game together
and it shows up here. Records only ever add up; nothing resets.", action "See the shelf".

### 3.4 Table Passport (`/passport`)

Purpose: one stamp per game the two of us have finished together.

- Header card: an original SVG passport cover (kelp-teal, a small otter-paw crest), "7 stamps so far". No "of N"
  in the headline; the fraction appears only in the screen-reader label.
- Three pages, one per family, each a `Section`: **Boards**, **Cards and tiles**, **Dice**. Each page is a
  three-column grid of stamp slots, catalog order, installed games only.
- **Stamped slot:** the stamp (6.1) in its ink colour, rotated by a fixed angle from −7° to +7° derived from the
  game id, with the date of the first finish beneath ("12 Dec 2026").
- **Empty slot:** a dashed outline in `line` colour with the game's icon at 35 % opacity and its title. No lock
  icon, no "missing" wording.
- Tap a slot → **Stamp sheet** (`/passport/:gameId`): large stamp or outline; postmark name and caption (6.1);
  stamped: "First finished together on 12 Dec 2026. Sam took it, 4–3." and "Played 9 times since"; unstamped:
  "Finish one game of {title} together and this page gets its stamp."; footer `Button` "Play {title}".
- **New-stamp moment:** on opening the tab, each stamp I have not seen (5.2 `seen.stamps`) thunks down in turn
  (8), at most three per visit; then all current stamps are marked seen in one merge.

States: no stamps → the grid of outlines under the line "Blank pages. The best kind." Unpaired → `PartnerGate`
with "Stamps are for games you finish together."

### 3.5 Trophies (later; top of Records and `/records/trophy/:family`)

Three cards in one row (each about a third of the width): original SVG trophy (8), name, holder's `OtterAvatar`
(or an empty plinth), and one line:

- Unclaimed: "Unclaimed. First to two wins."
- Held, no challenge under way: "With Sam since 3 Dec".
- Challenge under way: "Robin 1 – 0 Sam · first to two".

Trophy sheet: large art; "The Driftwood Crown belongs to whoever last won a best of three across your board
games."; holder since date; "Defended 2 times"; current challenge; the list of hand-overs, newest first ("3 Dec
· from Robin to Sam, 2–1"); the games that count (titles, comma-separated). A hand-over I have not yet seen
plays the hand-over moment (8) the first time I open Records after it.

### 3.6 Twist of the Week (later; card on the Shelf)

A `Card` with a ribbon: "Twist of the Week", the preset title in `font-display` ("Pop Out"), "a twist on Four in
a Row", one line of copy (6.3, or the preset's `blurb` if the catalog carries one), and:

- No tagged match this week: buttons **Play the twist** (`newMatchLink(mode: 'partner', preset, tag:
  'twist:<week>')`, hidden when unpaired) and **Try it on the Tide** (`mode: 'solo'`, if `availableModes` has `solo`).
- A tagged match is active: **Carry on** → that match.
- A tagged result exists: a tick and "Played this week. Robin took it." The card collapses to one line.

A small caption: "A new twist arrives on Monday." No countdown. The card is hidden when the catalog has no twist
preset among installed games, or when the member switched it off (3.8).

### 3.7 Tonight's Table (later; `/night`)

**No open evening.** Illustration of the table with three empty place mats. Question "How long have you two
got?" with a `SegmentedControl` **10 · 20 · 40** (minutes; default 20) and `Button block` "Set the table".
Below: **Past evenings**, up to 10 rows ("12 Dec · Sam 2 – 1 Robin · Pig, Mancala, Liar's Dice") → `/night/:id`.
If fewer than three eligible games are installed (4.10) the control is replaced by "Tonight's Table needs at
least three games on the shelf."

**Open evening card.** Header "Tonight's Table · about 15 minutes" and who set it ("set by Sam"). Three slot
cards in fixed order:

| Slot | Label | Pool |
|---|---|---|
| `luck` | **Lucky dip** | flavour `luck` |
| `skill` | **Clever paws** | flavour `skill` |
| `wild` | **Straight face** | flavour `bluff` or `mix` |

Each slot card shows the game icon, title, "about 5 min", a preset chip when the quick preset is used ("Quick:
3 seeds"), our record in that game, and by state:

- *Open:* `Button` **Play** (→ `newMatchLink(mode: 'partner', preset, tag: 'night:<nightId>')`) and
  `IconButton label="Swap this one"` (a die icon; re-roll, 4.10).
- *Playing:* "Under way · your move" / "Under way · Sam's move" and **Open**. The swap button is gone.
- *Done:* the winner's otter and "Robin took it, 4–3" or "Drawn".

Below the slots: an optional friendly stake `TextField` ("Loser makes tea", 60 characters, words only), then:

- Draft, mine: `Button primary` **Propose to {partner}**, text buttons **Change the time** and **Scrap it**.
- Proposed: the line "Sam set the table for tonight." For the partner: `Button` **I'm in** (becomes "Robin's
  in" on both phones) and the text button **Not tonight**. Either partner may swap open slots or press Play.
- Any slot started: the text button becomes **Call it a night** (confirm: "Wrap up with what you have played?
  Games already going carry on as normal matches.").

**Evening finished.** The card turns into the result: "Sam takes the table, 2–1. Well played, both." (6.4), the
three lines, the stake read back ("Loser makes tea. Kettle's on, Robin."), the Pearl line when one was earned,
and `Button` **Set another**.

States: unpaired → `PartnerGate` "An evening for two needs two." Partner drafting right now and I open the tab:
I see the draft live with the caption "Sam is setting the table…" and may swap slots too.

### 3.8 Table settings (sheet)

Per member, stored with `useMySetting`:

| Setting | Values | Default |
|---|---|---|
| Shelf layout | Tiles / List | Tiles |
| Show "Still fancy this one?" cards | on / off | on |
| Show Twist of the Week (later) | on / off | on |

Plus a link row "Comfort settings for every table game" that opens the shell kit's `<ComfortSheet open onClose />`
(no `looks` or `cards`: those belong to single games).

### 3.9 Shared states

- **Offline line** under the header whenever `useConnection().online` is false (copy in section 2).
- **Error boundary** is the host's. Inside the hub, a failed core read never blanks a tab: the affected section
  shows "Could not read that just now" with a retry text button, and the rest renders.
- **`PartnerGate` copy** per tab is given in 3.3, 3.4, 3.7.

---

## 4. Rules and mechanics

All functions named here are pure and live in the files listed in 11.1. Time is passed in; nothing calls
`Date.now()`.

### 4.0 Constants (`config.ts`)

```ts
export const SHOW_TROPHIES = false;        // later-phase UI switches; logic and tests ship in v1
export const SHOW_TWIST    = false;
export const SHOW_TONIGHT  = false;

export const DAY_MS = 86_400_000;
export const QUIET_DAYS = 14;
export const RECENT_FINISHED_DAYS = 30;
export const RECENT_FINISHED_MAX = 10;
export const FORM_DOTS_ROW = 5;
export const FORM_DOTS_SHEET = 10;
export const SHELF_TIME_CHIPS = [10, 20, 40] as const;

export const TROPHY_WINS_NEEDED = 2;        // best of three
export const TROPHY_MIN_LONGEST_MINUTES = 4; // games whose minutes[1] is below this do not move trophies
export const TROPHY_POST_WINDOW_DAYS = 7;
export const TROPHY_BY_FAMILY = { board: 'driftwood-crown', hands: 'kelp-cup', dice: 'lucky-limpet' } as const;

export const NIGHT_MINUTES = [10, 20, 40] as const;
export const NIGHT_SLOT_CAP: Record<10 | 20 | 40, number> = { 10: 6, 20: 10, 40: 15 };  // minutes per game
export const CAP_RELAX_STEP = 3;
export const CAP_RELAX_MAX = 3;             // relax at most three times
export const NIGHT_HISTORY_MAX = 10;

// Presets the games have really shipped, as '<game>/<presetId>'. The catalog also lists planned ones, and a game
// opens Classic for an id it does not know. Kept by hand; read by 4.9 and 4.10.
export const SHIPPED_PRESETS: readonly string[] = [];
```

### 4.1 Which games are on the shelf

`visibleEntries(catalog, installed)`: the entries of `TABLE_CATALOG`, in catalog order, whose `id` is in
`installed`. `installed` is the set of feature ids from `useFeatures()` (`@/core/registry`) with
`status !== 'hidden'`. `table-nook` itself is never in the catalog. Every other rule in this spec works on
`visibleEntries` only: an uninstalled game has no tile, no match rows, no records row, no stamp slot, and is
never drafted or picked as a twist. Its past results still count toward overall totals and trophies (they
happened).

### 4.2 Labels and filters (`shelf.ts`)

| Catalog value | Label |
|---|---|
| family `board` / `hands` / `dice` | Board / Cards and tiles / Dice |
| flavour `skill` / `luck` / `mix` / `bluff` / `reflex` | Skill / Luck / Bit of both / Bluff / Fast thumbs |
| asyncFit `A`, `B` / `C` / `live` | Good while apart / Best side by side / Needs you both here |

```ts
export interface ShelfFilter { time: 10 | 20 | 40 | null; flavour: 'luck' | 'skill' | 'bluff' | null; apart: boolean; favs: boolean }
export const midMinutes = (e: CatalogEntry) => (e.minutes[0] + e.minutes[1]) / 2;
export const fitsTime   = (e: CatalogEntry, t: 10 | 20 | 40) => midMinutes(e) <= t;
export function matchesFlavour(e: CatalogEntry, f: 'luck' | 'skill' | 'bluff'): boolean;
export const goodApart  = (e: CatalogEntry) => e.asyncFit === 'A' || e.asyncFit === 'B';
export function filterShelf(entries: CatalogEntry[], f: ShelfFilter, favs: { mine: Set<string>; theirs: Set<string> }): CatalogEntry[];
export function sortShelf(entries: CatalogEntry[], favs: { mine: Set<string>; theirs: Set<string> }): CatalogEntry[];
```

- `matchesFlavour`: **Luck** = flavour `luck` or `mix`. **Skill** = `skill`, `mix` or `reflex`. **Bluff** =
  flavour `bluff`, or `mix` with `hidden === true` (games with something to hide).
- Filters combine with AND. `favs` keeps a game either of us hearted.
- `sortShelf`: both hearted, then mine, then the rest; stable in catalog order within each group.
- Reference values with the overview's catalog seed: at **10** these fit: four-in-a-row (5.5), mancala,
  dots-boxes, code-breaker, liars-dice, ultimate-ttt, go-fish (7.5), yacht, gomoku, hex (10), shut-the-box
  (4.5), deciders and speed (2). Reversi (15) and sea-battle (12.5) do not. At **20** everything except chess
  (40), gin-rummy and cribbage (22.5) fits. At **40** everything fits.

### 4.3 The hub's view of a match (`matches.ts`)

`data/source.ts` normalises every match to this row; nothing else in the hub reads a match document.

```ts
export type RowStatus = 'active' | 'shelved' | 'over';
export interface MatchRow {
  matchId: string; game: ModuleId; mode: 'partner' | 'team';
  status: RowStatus;
  waitingOn: MemberId[];                 // who can act now; [] when over. Two members = both may act
  commitNo: number;
  startedAt: number; lastCommitAt: number;
  summary?: string;
  rulesName?: string; presetId?: string; stake?: string; seriesId?: string;
  tags: Record<string, string>;
  quiet: boolean;                        // core's flag, copied
  ask?: { kind: 'takeback' | 'draw'; by: MemberId };
}
export type Bucket = 'mine' | 'theirs' | 'shelf';
export function bucketOf(row: MatchRow, me: MemberId): Bucket | null;      // null for 'over'
export function bucketMatches(rows: MatchRow[], me: MemberId): { mine: MatchRow[]; theirs: MatchRow[]; shelf: MatchRow[] };
export function waitingCount(rows: MatchRow[], me: MemberId): number;      // = mine.length
export function waitingByGame(rows: MatchRow[], me: MemberId): Record<string, number>;
```

- `toRow(m: MatchSummary, entry): MatchRow` maps core's summary: `status` = `over` unless `m.status === 'active'`, else
  `shelved` when `m.shelvedBy`, else `active`; `waitingOn` = `m.awaiting` (core has already worked it out for team
  matches and for turns open to both); `lastCommitAt` = `m.movedAt`; `summary` = "{a} – {b}" from `m.scores` (the first
  member's number first; seats come sorted from core), else "Move {commitNo}", else "Just started" at 0; the rest is
  copied.
- `bucketOf`: `shelved` → `shelf`. Active and (`waitingOn` includes me, or `ask` exists with `ask.by !== me`) →
  `mine`. Any other active row → `theirs`.
- Order inside `mine` and `theirs`: `lastCommitAt` descending, ties by `matchId` descending. Inside `shelf`:
  `lastCommitAt` descending.
- Rows whose `game` is not in `visibleEntries` are dropped. Solo practice and one-phone games never appear (they
  are not matches).

### 4.4 "Still fancy this one?" (`quiet.ts`)

```ts
export interface QuietAnswer { n: number; choice: 'keep' | 'shelve' | 'draw'; at: number }
export type QuietCard =
  | { kind: 'ask'; row: MatchRow; partnerKeeps: boolean }      // three choices
  | { kind: 'draw-offered'; row: MatchRow };                   // the partner suggested a draw
export function quietCard(i: {
  rows: MatchRow[]; me: MemberId; now: number; today: DayKey; enabled: boolean;
  mine: { quiet: Record<string, QuietAnswer>; quietDay?: DayKey };
  theirs: { quiet: Record<string, QuietAnswer> } | null;
}): QuietCard | null;
```

A **quiet spell** is the pair (`matchId`, `commitNo`). Any new commit starts a new spell.

1. If `enabled` is false (setting off) return null.
2. **Draw offered.** If any active row has `ask.kind === 'draw'`, `ask.by !== me`, and
   `now − lastCommitAt ≥ QUIET_DAYS × DAY_MS`, return `draw-offered` for the oldest such row. This case ignores
   rules 3 and 5: it is an answer, not a new question. (A draw offered in a match that is not quiet is handled
   by the row pill and the match itself, not by this card.)
3. If `mine.quietDay === today` return null: at most one answered card per local day, so a pile of old games
   never becomes a queue of chores.
4. Candidates: rows with `status === 'active'`, `row.quiet`, `now − lastCommitAt ≥ QUIET_DAYS × DAY_MS`, and no answer of
   mine for this spell (`mine.quiet[matchId]?.n !== commitNo`).
5. Return `ask` for the candidate with the smallest `lastCommitAt` (ties: smallest `matchId`), with
   `partnerKeeps = theirs?.quiet[matchId]?.n === commitNo && choice === 'keep'`.

One card per spell, ever. If both keep it and nobody moves, the hub never asks about that match again.

**Card copy and actions**

`ask`: title "Still fancy this one?", body "{Game title} has been resting a while. No rush either way." If
`partnerKeeps`: an extra line "Sam would happily keep it going." Three buttons, equal weight, stacked:

| Button | Effect |
|---|---|
| **Keep it going** | Merge my answer (`choice: 'keep'`) and `quietDay`. Toast "Kept. It will be here." |
| **Back Shelf** | `shelveMatch` (no second confirm; the card is the confirm). On success merge my answer (`'shelve'`). Applies at once for both: shelving is never a result and either partner may do it. |
| **Call it a draw** | `confirmDialog({ title: 'Suggest calling it a draw?', body: '{Partner} gets to agree first.' })` → `offerDraw`. On success merge my answer (`'draw'`). The row shows the pill "Draw suggested". Team match: the label reads **Call it a day**; same mechanism. |

`draw-offered`: title "Call this one a draw?", body "Sam suggests calling {Game title} a draw." Buttons
**Call it a draw** → `answerDraw(true)` (the core pipeline finishes the match as a draw, reason `agreed`);
**Not yet** → `answerDraw(false)` and merge my answer `'keep'`; text button "Back Shelf instead" →
`answerDraw(false)` then `shelveMatch`.

The draw is therefore agreed by both; keep needs nobody's agreement; shelving needs nobody's agreement.
In this section `offerDraw` and `answerDraw(x)` mean core's `offerMatchDraw(game, matchId)` and
`answerMatchDraw(game, matchId, x)`. They, `shelveMatch` and `unshelveMatch` resolve to `false` when there was nothing
left to do (the match moved on, ended, or was already shelved): show no error, just let the row re-derive, and still
merge my answer. They throw `TableError` with code `offline` (toast of section 2) or `conflict` (toast "That one just
changed. Have another look.").

Keep is **mine alone**. Do not call core's `keepMatch`: it restarts the 14 days for both and would take the card away
from my partner before they saw it. `row.quiet` is core's own flag: it is false for 14 days after someone brings the match
back or keeps it from the game's lobby, so the hub does not ask about a match you have just picked up again.

Housekeeping: on hub open, remove up to 20 entries from `mine.quiet` whose match is no longer active (one merge
with those keys set to `null`).

### 4.5 Results that count and outcome lines (`records.ts`)

```ts
export const isFullGame = (r: ResultRecord) => r.rewarded;                // core's floor, fixed when written
export function winnerOf(r: ResultRecord): MemberId | 'tide' | 'draw' | 'together';   // seats[outcome.winner], or the kind
export function starterOf(r: ResultRecord): MemberId | 'tide';            // seats[firstSeat]
export function outcomeLine(r: ResultRecord, names: Record<MemberId, string>): string;
```

- Core writes one `ResultRecord` per finished partner or team match; a called-off match has none. Head-to-head numbers
  count partner records that are `rewarded` and whose outcome is not `together`, exactly like core's `headToHead`, so the
  hub and each game's own lobby always agree. A match called after two moves is listed under Recently finished but
  changes no number.
- Things that are *earned* (trophies, stamps, a Tonight slot) also require `isFullGame`.
- A `together` outcome (both share one result, e.g. a co-op reason from core or a game) has no winner. It appears in the
  lists and in the sheet's "Together" line, never in wins, draws, form or trophies. It does fill a Tonight slot, as a
  draw.
- `outcomeLine`: win with scores → "{Winner} took it, {hi}–{lo}"; win without scores → "{Winner} took it";
  draw → "Drawn"; `together` → "Together" or "Together, {score}"; `r.called` → "{Loser} called it"; team win → "You two beat the Tide"; team loss → "The Tide took this one". Scores are printed
  winner first. The viewer's own name is used, never "you", so both phones read the same.

### 4.6 Records maths (`records.ts`)

Members are ordered as `useSpace().members` (the first member is ●, the second ■) so both phones show the same
line. Each mark is the member's colour **and** shape; a draw is a hollow ◇ in `ink-3`.

```ts
export interface GameRecord {
  game: ModuleId;
  played: number; wins: Record<MemberId, number>; draws: number;       // partner mode, no Head Start
  form: (MemberId | 'draw')[];                                         // newest first, at most 10
  byStarter: Record<MemberId, { played: number; starter: number; other: number; draws: number }>;
  headStart: { played: number; wins: Record<MemberId, number>; draws: number };
  team: { played: number; won: number };
  together: number;                                                    // partner mode, one shared outcome
  lastAt: number | null;
}
export function gameRecord(results: ResultRecord[], game: ModuleId, members: [MemberId, MemberId]): GameRecord;
export function overall(results: ResultRecord[], members: [MemberId, MemberId]):
  { played: number; wins: Record<MemberId, number>; draws: number; team: { played: number; won: number } };
export function recordRows(results: ResultRecord[], entries: CatalogEntry[], members: [MemberId, MemberId]): GameRecord[];
```

- Only counted partner records (4.5) are used. Those with `headStart` set go only to `headStart`. The others go to `played`, `wins`,
  `draws`, `form` and `byStarter[starterOf(r)]` (`starter` = wins by the member who started, `other` = wins by
  the one who did not).
- Team records go only to `team`; `won` counts records whose outcome is a win and `winnerOf(r) !== 'tide'`.
- Rewarded partner records with outcome `together` go only to `together`.
- Results are ordered by `finishedAt`, ties by `matchId`.
- `overall` sums across **all** games, including ones no longer installed. `recordRows` returns only installed
  games with `played + headStart.played + team.played + together > 0`, sorted by that total descending, ties by catalog
  order.
- Twist presets, night-tagged matches and series games are ordinary results and count.

**Series (later).** Core's `TABLE_CAPS.series` is false today: `startSeries` rejects and there is no list hook. Build none
of the following until it is true; then ask core for `useSeriesList()`. A series is *open* while `winner` is undefined. Sort: open first by id
descending, then decided by id descending (show five). **Next game**: if a row with `seriesId === series.id` is
active, open it; otherwise `newMatchLink(series.game, { mode: 'partner', series: id })`. For `game: 'mixed'` the
button opens the Shelf. Starting a series from a game sheet calls `startSeries(game, n)` then opens that link.
While an open series exists for a game, the three start buttons are replaced by it. Series rewards and feed
posts belong to core.

### 4.7 Passport (`passport.ts`)

```ts
export interface Stamp { game: ModuleId; stampedAt: number; first: ResultRecord; playedSince: number }
export const STAMP_MODES: readonly ('partner' | 'team')[] = ['partner'];
export function stamps(results: ResultRecord[], entries: CatalogEntry[]): Record<string, Stamp>;
```

A game is stamped by its earliest result (by `finishedAt`, ties `matchId`) with `mode` in `STAMP_MODES` and
`isFullGame`. Win, loss and draw all stamp: the stamp is for finishing together. `playedSince` is the number of
later rewarded partner results in that game. `STAMP_MODES` matches the mode the core pipeline rewards (overview 5.2; core marks
that record `passport: true`, and a test asserts both agree on fixtures); if
core starts rewarding team finishes, add `'team'` here in the same change.

The stamp reward (10 Shells each, 1 Pearl, 20 Bond XP), its feed line and the `passport` stat are granted
by the core result pipeline when the match ends. The hub shows and celebrates stamps and grants nothing for
them.

### 4.8 Travelling trophies (`trophies.ts`)

Three trophies, one per catalog family: **Driftwood Crown** (board), **Kelp Cup** (hands), **Lucky Limpet**
(dice). Each is decided by a never-ending chain of best-of-three series across *all* games of its family. No
series has to be declared; ordinary play feeds it.

```ts
export interface Handover { to: MemberId; from: MemberId | null; at: number; matchId: string; score: [number, number] }  // winner first
export interface TrophyState {
  family: 'board' | 'hands' | 'dice';
  holder: MemberId | null; since: number | null;
  defences: number;                              // series the holder has won since taking it
  challenge: Record<MemberId, number>;           // wins in the series under way, each 0 or 1
  history: Handover[];                           // oldest first
}
export function countsForTrophy(r: ResultRecord, e: CatalogEntry | undefined): boolean;
export function foldTrophy(family: TrophyState['family'], results: ResultRecord[],
                           catalog: readonly CatalogEntry[], members: [MemberId, MemberId]): TrophyState;
```

`countsForTrophy`: the entry exists in the catalog (installed or not), `mode === 'partner'`,
`outcome.kind === 'win'`, `isFullGame`, and `entry.minutes[1] >= TROPHY_MIN_LONGEST_MINUTES` (so one-minute
luck duels and the reflex race do not flip a trophy). Head Start games count: making the game closer is the
point of a Head Start. Draws are skipped; a drawn game is simply not a game of the series.

`foldTrophy`, over the family's results in `finishedAt` order (ties `matchId`), starting from
`holder = null`, `challenge = {a: 0, b: 0}`, `defences = 0`:

1. Skip results that do not count or belong to another family.
2. `w = winnerOf(r)`; `challenge[w] += 1`.
3. If `challenge[w] === TROPHY_WINS_NEEDED` the series is decided, score `[2, challenge[other]]`:
   - `holder === null` → `w` claims it: `holder = w`, `since = r.finishedAt`, push a hand-over with
     `from: null`.
   - `w !== holder` → **the trophy changes hands**: push a hand-over `from: holder`, set `holder = w`,
     `since = r.finishedAt`, `defences = 0`.
   - `w === holder` → a defence: `defences += 1`.
   Then reset `challenge` to zeros.

This is exactly "the non-holder wins a best-of-three in that family". Test vectors (A and B are the members; D
is a draw; all games count unless noted):

| Results in order | Holder | Defences | Challenge | Hand-overs |
|---|---|---|---|---|
| A | none | 0 | A1 B0 | 0 |
| A, B, A | A | 0 | 0 0 | 1 (to A, 2–1) |
| A, A, B, B | B | 0 | 0 0 | 2 |
| A, A, A, B, A | A | 1 | 0 0 | 1 |
| A, D, D, A | A | 0 | 0 0 | 1 |
| A, A, B, A, B, B | A | 1 | B 1 | 1 (third pair starts B 1) |
| A, then a 2-commit resignation won by A | none | 0 | A1 B0 | 0 |
| A (board), A (dice), A (board) | Crown: A; Limpet: none (A1) | | | |

**Settling and announcing.** Trophy state is recomputed from results whenever the hub is open; nothing is
stored. When the fold contains a hand-over whose `at` is within `TROPHY_POST_WINDOW_DAYS` and whose `from` is
not null, the hub posts the feed moment once (section 7; idempotent key). A claim of an unclaimed trophy is
posted the same way with its own line. Older hand-overs are never posted, so a couple with history does not get
a burst the first time the feature appears.

### 4.9 Twist of the Week (`twist.ts`)

```ts
export interface Twist { game: ModuleId; presetId: string; presetTitle: string }
export function isoWeekUTC(ms: number): string;      // 'YYYY-Www', ISO-8601 week of the UTC date
export function weekIndex(ms: number): number;       // floor((ms − Date.UTC(1970, 0, 5)) / (7 × DAY_MS)); 1970-01-05 was a Monday
export function twistList(entries: CatalogEntry[]): Twist[];
export function twistFor(index: number, list: Twist[], shuffle: (items: Twist[], seed: string) => Twist[]): Twist | null;
```

- The week is the UTC ISO week of server time `now()`, so both phones agree whatever their time zones. The week
  turns at Monday 00:00 UTC. Vectors: `isoWeekUTC(Date.UTC(2026, 11, 25)) === '2026-W52'`,
  `isoWeekUTC(Date.UTC(2027, 0, 1)) === '2026-W53'`, `isoWeekUTC(Date.UTC(2027, 0, 4)) === '2027-W01'`,
  `isoWeekUTC(Date.UTC(2027, 0, 18)) === '2027-W03'`.
- `twistList`: every preset with `kind === 'twist'` that is in `SHIPPED_PRESETS`, of every visible entry, sorted
  by `game` then `presetId`. Empty list → no twist, no card.
- `twistFor`: with `N = list.length`, `cycle = Math.floor(index / N)`, `pos = index mod N`,
  `perm = shuffle(list, 'table-twist:' + cycle)`. If `N > 1` and `pos === 0` and `perm[0].game` equals the game
  of the last element of the previous cycle's permutation, swap `perm[0]` and `perm[1]`. Return `perm[pos]`.
  In the app `shuffle` is `(items, seed) => rng(seed).shuffle([...items])` from `@/core/gamekit`.
- Properties (unit-tested with an injected deterministic shuffle and with the real one): the same `index` and
  list always give the same twist; over any `N` consecutive weeks inside one cycle every twist appears exactly
  once; two consecutive weeks never share a game across a cycle boundary when the list has at least two
  entries and the next cycle's first two entries are different games; the result never depends on the Raft,
  the member or the device.
- The tag is `twist:<isoWeekUTC>`, for example `twist:2027-W03`. Card state: an active row with
  `tags.twist === week` and `game === twist.game` → **Carry on**; else a result with that tag and game →
  played; else the two start buttons. A twist match is an ordinary match in every other way.

### 4.10 Tonight's Table (`draft.ts`, `night.ts`)

**Eligible games:** visible entries with `partner` in `availableModes(id)` and `asyncFit !== 'live'`. Fewer than three →
the feature is unavailable (3.7).

**Estimates and options.** `fullEst(e) = Math.ceil((e.minutes[0] + e.minutes[1]) / 2)`. If the entry has a
preset of kind `quick` that is in `SHIPPED_PRESETS`, `quickEst(e) = e.minutes[0]`. For a per-game cap `c`:

```ts
export interface Option { game: ModuleId; presetId?: string; est: number; family: CatalogEntry['family'] }
export function optionFor(e: CatalogEntry, cap: number): Option | null;
// fullEst ≤ cap → { classic (presetId undefined), est: fullEst }
// else quick exists and quickEst ≤ cap → { presetId: the first quick preset's id, est: quickEst }
// else null
```

**Slot pools.** `luck`: flavour `luck`. `skill`: flavour `skill`. `wild`: flavour `bluff` or `mix`.
`pool(slot, cap)` = options of the eligible entries of that class, sorted by game id.

```ts
export type SlotId = 'luck' | 'skill' | 'wild';
export interface DraftInput {
  entries: CatalogEntry[]; minutes: 10 | 20 | 40; seed: string;
  favourites: Set<string>;            // hearted by either partner
  lastNight: string[];                // games of the most recent finished evening
}
export interface Pick extends Option { slot: SlotId; relaxed: number; standIn: boolean }
export function pickSlot(slot: SlotId, roll: number, taken: Option[], exclude: string[], i: DraftInput): Pick | null;
export function draftNight(i: DraftInput): Record<SlotId, Pick> | null;
export function reroll(slot: SlotId, current: Record<SlotId, NightSlot>, i: DraftInput): NightSlot | null;
```

`pickSlot`:

1. `cap = NIGHT_SLOT_CAP[minutes]`. Build `pool(slot, cap)` minus games in `taken` and in `exclude`.
2. If empty, raise the cap by `CAP_RELAX_STEP` and rebuild, up to `CAP_RELAX_MAX` times (`relaxed` counts the
   raises). If still empty, take the slot's class with no cap at all and keep only the options with the
   smallest estimate (`relaxed = CAP_RELAX_MAX + 1`).
3. If the class has no eligible game left at all, use every eligible game of any class not in `taken` or
   `exclude`, at the original cap with the same relaxing, and set `standIn = true`.
4. **Family balance (wild slot only):** if the two games already taken share a family and the pool has options
   of another family, drop the options of that shared family.
5. Weight each option: `1`, × `0.25` if its family is already taken, × `0.5` if the game is in `lastNight`,
   × `1.5` if it is in `favourites`.
6. `r = rng(seed).fork(slot).fork(String(roll)).next() × totalWeight`; walk the pool in order and return the
   option where the running sum first exceeds `r`.

`draftNight` picks `luck`, then `skill`, then `wild`, each with `roll = 0`, passing earlier picks as `taken`.
It returns null only when fewer than three games are eligible.

`reroll(slot)`: `exclude = slot.seen` (which includes the current game); `roll = slot.roll + 1`; `taken` = the
other two slots. If `pickSlot` returns null, retry with `exclude = [current game]` and start `seen` afresh. If
that is null too (the only game that fits) return null and the UI toasts "That is the only one that fits. Try
a longer evening?" A re-roll therefore never returns the current game while an alternative exists and walks
through every alternative before repeating. Re-rolls are free and unlimited. A slot with a match (playing or
done) cannot be re-rolled. **Change the time** re-drafts every open slot with the new cap.

Guarantees (the "draft balance" tests): three different games; each slot holds a game of its class whenever
that class has an eligible game not already taken; at least two families among the three whenever the eligible
set allows it; every estimate is at most the cap unless `relaxed > 0`; no `live` game; identical inputs give
the identical draft.

Displayed total: the sum of the three estimates rounded to the nearest 5, as "about N minutes".

**Evening life cycle.**

| Status (stored) | Meaning | Leaves by |
|---|---|---|
| `draft` | Set by one partner, not announced | **Propose** → `proposed`; **Scrap it** → `called-off`; any slot starting → `proposed` (no notification) |
| `proposed` | Announced; either may swap open slots or play | third slot done → `done`; **Not tonight** / **Call it a night** → `called-off` |
| `done` | All three games finished | terminal |
| `called-off` | Closed early | terminal |

*The open evening* is the document with status `draft` or `proposed` and the smallest id (`openNight(docs)`).
There is one at a time: while one is open the picker is not shown. If both partners create one in the same
second, each phone marks its own extra (a `draft` it created that is not the open one and has no started slot)
as `called-off` with `reason: 'duplicate'`; duplicates are never listed.

**Slot state is derived, never stored** (`night.ts`):

```ts
export type SlotState =
  | { kind: 'open' }
  | { kind: 'playing'; matchId: string; waitingOn: MemberId[]; shelved: boolean }
  | { kind: 'done'; matchId: string; winner: MemberId | 'draw'; line: string };
export function slotState(nightId: string, slot: NightSlot, rows: MatchRow[], results: ResultRecord[], e: CatalogEntry): SlotState;
export function nightScore(states: SlotState[], members: [MemberId, MemberId]):
  { wins: Record<MemberId, number>; draws: number; played: number; winner: MemberId | 'tie' | null };   // winner null until all three are done
```

- `done`: the earliest result (by `finishedAt`, ties `matchId`) with `tags.night === nightId`,
  `game === slot.game`, `mode === 'partner'` and `isFullGame`.
- else `playing`: the active or shelved row with that tag and game and the smallest `matchId`.
- else `open`. A tagged match that was called off, or finished short of a full game, leaves the slot open: play
  it again or swap it.
- Whatever rules or preset the couple finally chose in the new-match sheet, the match counts; only the tag and
  the game matter. One-phone games leave no result and cannot fill a slot.
- **Combined result:** most games won of the three; a draw counts for neither; equal wins is a tie ("a split
  table").

**Finishing.** When all three states are `done`, whichever phone sees it first runs
`db.update` on the night (compare-and-set): if the status is not already `done`, set `status: 'done'`,
`finishedAt` = the latest of the three `finishedAt` values, and `result`. Independently of that write it grants
the rewards and posts the feed moment (section 7); both are keyed, so two phones doing this at once pay once.

**Call it a night** stores `status: 'called-off'`, `closedBy`, and the partial `result` (so the history can say
"1–0 after one game"). No Pearl. Matches already started carry on as ordinary matches.

### 4.11 Edge cases

- **Clock.** All comparisons use `now()` and stored server times. Local-day keys come from `day.today()` and
  `day.key(ts)`.
- **A game is removed from the build.** Its tile, rows, record row and stamp slot vanish; totals and trophies
  keep its results; an open evening holding it shows the slot as "No longer on the shelf" with only the swap
  button.
- **Names change.** Every line is rendered from member ids at display time.
- **One member only in a result** (a record from before the partner joined cannot exist: partner and team
  matches need two). Records with a member id that is not in the Raft are ignored.
- **Large history.** All derivations are single passes over results sorted once per change (`useMemo` keyed on
  the collection identity). 5,000 results must fold in under 16 ms on a mid-range phone.
- **Hearts on two of my devices at once.** Each heart is its own key in a merge patch; nothing is lost.
- **Deep link to a tab whose flag is off** → Shelf, silently.

---

## 5. Data model

### 5.1 What the hub reads (never writes)

| Source | Through | Used for |
|---|---|---|
| `TABLE_CATALOG`, `catalogEntry` | `@/kits/table-core-kit` | everything |
| Installed features | `useFeatures()` from `@/core/registry` | 4.1, tile icons |
| Result records | `useResults()` (all records, no limit) | records, form, trophies, passport, finished rows, evening and twist state |
| Match summaries | `useTableMatches()` → `{ matches, loading }`, mapped by `useTableMatchRows()` in `data/source.ts` | 4.3, 4.4, badges, evening and twist state |
| Which modes work | `availableModes(id)`, `TABLE_CAPS` | 3.1, 4.10 |
| Headless match operations | `shelveMatch`, `unshelveMatch`, `offerMatchDraw`, `answerMatchDraw` by `(game, matchId)` from core | 3.2, 4.4 |
| Presence, members, connection | `usePresence`, `useSpace`, `useMe`, `usePartner`, `useConnection` | header, gates, offline line |

`data/source.ts` is the only file that knows where matches live: one call to `useTableMatches()` (core keeps one small
index for all table games) and the mapping of 4.3. The hub never opens a `<game>.matches` collection. All writes to a
match go through core.

### 5.2 `table-nook.picks/{memberId}`: one per member, shared, written only by its member

```ts
interface PicksDoc {
  v: 1;
  favs: Record<string /* ModuleId */, number /* ServerTime hearted */>;
  quiet: Record<string /* matchId */, { n: number; choice: 'keep' | 'shelve' | 'draw'; at: number }>;
  quietDay?: string;                               // DayKey of the last card I answered
  seen: {
    stamps?: Record<string /* ModuleId */, 1>;     // stamps whose arrival animation I have watched
    trophies?: Partial<Record<'board' | 'hands' | 'dice', string>>;   // matchId of the last hand-over I watched
    nights?: Record<string /* nightId */, 1>;      // finished evenings whose result reveal I have watched
  };
}
```

- Not private: the partner's hearts and "keep" answers are shown to me.
- Every write is `db.merge` with the smallest patch (`{ favs: { 'table-reversi': 1735100000000 } }`, or the key
  set to `null` to un-heart). Optimistic and offline-safe. Never `db.set` after creation.
- The document is created lazily by the first merge.

### 5.3 `table-nook.nights/{nightId}`: shared, `nightId = newId()`

```ts
interface NightSlot {
  game: string;                 // ModuleId
  presetId?: string;            // set when the quick preset was drafted
  est: number;                  // minutes
  roll: number;                 // re-roll counter, starts at 0
  seen: string[];               // games shown in this slot since the last wrap-around, current one included
  relaxed: number; standIn: boolean;
}
interface NightDoc {
  v: 1;
  minutes: 10 | 20 | 40;
  slots: { luck: NightSlot; skill: NightSlot; wild: NightSlot };     // an object, so one slot can be patched alone
  status: 'draft' | 'proposed' | 'done' | 'called-off';
  by: string;                   // MemberId who set the table
  in: Record<string /* MemberId */, number>;       // "I'm in" times; the proposer is in from the start
  stake?: string;               // ≤ 60 chars, words only
  proposedAt?: number; finishedAt?: number; closedBy?: string; reason?: 'duplicate';
  result?: { wins: Record<string, number>; draws: number; played: number; winner: string | 'tie' | null };
}
```

| Write | Operation |
|---|---|
| Create a draft | `db.set` (optimistic; works offline) |
| Swap a slot | `db.merge` of `{ slots: { <slot>: NightSlot } }`. Two partners swapping the same slot at once: last write wins, both phones converge |
| Stake text, "I'm in" | `db.merge` |
| Propose | `db.merge` of `{ status: 'proposed', proposedAt }`, then the notification (section 7) |
| Finish | `db.update` (compare-and-set, retried) so `finishedAt` and `result` are written once |
| Scrap, Not tonight, Call it a night, duplicate | `db.merge` of `{ status: 'called-off', closedBy, … }` |

The hub never stores a match id in a night; slots find their matches through the `night` tag (4.10).
Housekeeping on open: delete at most 20 `called-off` nights with `result.played === 0` (or no result) older
than 30 days. Finished evenings are kept.

### 5.4 Settings (through the platform service, not a collection)

`useMySetting('table-nook.shelf', { time: null, flavour: null, apart: false, favs: false })`,
`useMySetting('table-nook.layout', 'tiles')`, `useMySetting('table-nook.quietCards', true)`,
`useMySetting('table-nook.twistCard', true)`.

### 5.5 Compare-and-set, privacy, channels

- Compare-and-set: finishing a night (hub); shelve, bring back, draw offer and answer (all inside core).
- Private documents: none. Sealed documents: none.
- Ephemeral channel traffic: none. Presence is read, never set.
- Sizes: a picks document stays under 4 KB; a night is under 1 KB.

---

## 6. Content needed

All content is original and ships in `content/*.ts`. Tone: a cozy game night; warm, a little wry, never
gloating, never chivvying.

### 6.1 Passport stamps (`content/stamps.ts`): one per catalog game, 28 in total

```ts
interface StampArt { game: ModuleId; port: string; caption: string;
                     shape: 'round' | 'scallop' | 'shield' | 'hex' | 'oval' | 'ticket';
                     ink: 'primary' | 'accent' | 'shell' | 'pearl' | 'ink-2' }
```

`port` is an invented harbour-town postmark (2 to 3 words, at most 20 characters, no real place names, no
trademarked game names). `caption` is one dry line, at most 48 characters, about the feeling of the game, never
about winning. Shapes: boards lean `round`, `shield`, `hex`; cards and tiles lean `oval`, `ticket`; dice lean
`scallop`, `round`. Vary ink so no page is one colour. A game with no entry falls back to
`{ port: title, caption: '', shape: 'round', ink: 'primary' }`.

Examples:

| Game | Port | Caption | Shape, ink |
|---|---|---|---|
| `table-four-in-a-row` | Sea-Glass Quay | Four in a line, and the tide stood still. | round, primary |
| `table-reversi` | Turnabout Sands | Every pebble here has two minds. | hex, ink-2 |
| `table-mancala` | Sowing Shoals | Counted, scattered, counted again. | round, shell |
| `table-chess` | Castle Rock Light | A long letter, one move at a time. | shield, primary |
| `table-sea-battle` | Foghorn Reach | Somewhere out there: one dinghy. | shield, accent |
| `table-code-breaker` | Cipher Cove | Cracked it. Eventually. | hex, pearl |
| `table-yacht` | Five Dice Wharf | Thirteen boxes and a few regrets. | scallop, accent |
| `table-ten-thousand` | One-More Point | Just one more roll, said everyone. | scallop, shell |
| `table-gin-rummy` | Knock Harbour | Tidy hands, quiet smiles. | oval, primary |
| `table-golf` | Low Tide Links | Fewest is finest. | ticket, pearl |

### 6.2 Flavour, family and async labels: fixed strings in 4.2 (8 + 3 + 3 strings)

### 6.3 Twist card lines (`content/copy.ts`): 8 variants

Used when the catalog preset has no blurb. Placeholders `{preset}` and `{game}`. Pick with
`rng('twist-line:' + week).pick(lines)` so the line is stable all week. Examples:

- "The game you know, with one rule that changes everything."
- "Same table, slightly different weather."
- "{game}, but somebody moved the furniture."
- "A small rule change. A large amount of grumbling."
- "This week {game} comes with a surprise in its pocket."
- "House rules on loan for seven days."

### 6.4 Evening result lines: 4 variants per outcome (2–1, 3–0, 2–0 with a draw, tie, called early)

Placeholders `{W}`, `{L}`, `{w}`, `{l}`. Picked by `rng(nightId).pick`. Examples:

- 2–1: "{W} takes the table, 2–1. Well played, both."
- 2–1: "{W} by a whisker, 2–1. {L} was robbed (politely)."
- 3–0: "{W} cleared the table, 3–0. {L}'s otter requests a rematch."
- tie: "A split table. Honours, and the last biscuit, shared."
- called early: "Called at {w}–{l}. The rest will keep."
- stake read-back, loser known: "{stake}. That's you, {L}." Tie: "{stake}. You'll have to share it."

### 6.5 Trophy copy: name, one-line legend, and 3 hand-over lines per trophy

| Trophy | Legend | Hand-over examples |
|---|---|---|
| Driftwood Crown | "For whoever last won a best of three across your board games." | "The Driftwood Crown changes heads. It suits you, {W}." |
| Kelp Cup | "For whoever last won a best of three at cards and tiles." | "The Kelp Cup sloshes over to {W}." |
| Lucky Limpet | "For whoever last won a best of three with dice." | "The Lucky Limpet has let go of {L} and stuck to {W}." |

Claim lines (first holder), 2 per trophy: "{W} is the first to wear the Driftwood Crown." The loser always gets
a kind half-line and never a taunt: "…and {L} is already plotting."

### 6.6 Empty states, quiet card, toasts, confirms

Given in full in sections 3 and 4. Count: 9 empty states, 2 quiet cards, 9 toasts, 4 confirms. The quiet card
body has 4 rotating variants (stable per match id), for example: "{Game} has been resting a while. No rush
either way." · "{Game} is still where you left it." · "Found {Game} under a cushion. Still playing?"

### 6.7 Slot names and captions: 3

Lucky dip: "Whatever the tide brings in." · Clever paws: "One for the thinkers." · Straight face: "Keep it
straight. Give nothing away."

---

## 7. Rewards, notifications, activity-feed moments, stats

The hub pays for exactly one thing. Everything a single match earns belongs to the core result pipeline.

| Event | Who acts | Reward | Idempotency key |
|---|---|---|---|
| Any match finished, stamp earned | core pipeline | per overview 5.2 | core's |
| **Tonight's Table finished** (all three games) | hub, whichever phone sees it first | 20 Shells into the shared wallet (10 for each partner) and 25 Bond XP | `table-nook:night:<nightId>` |
| …and the first evening finished on that local day | hub | 1 Pearl (`xp: 0`) | `table-nook:night-pearl:<day.key(finishedAt)>` |
| Trophy claimed or handed over | hub | none; glory only | feed key below |
| Twist played, heart added, quiet card answered | nobody | none | |

Calls: `rewards.grant({ feature: 'table-nook', reason: "Tonight's Table", shells: 20, xp: 25, key })` and
`rewards.grant({ feature: 'table-nook', reason: 'An evening together', pearls: 1, xp: 0, key })`. An evening
called early earns nothing. The winner of an evening earns nothing extra.

**Notifications** (`notify.partner`, inbox items; no push wording here):

| When | Item | Key and clearing |
|---|---|---|
| I press **Propose** | title "Tonight's Table is set", body "{Me} picked {A}, {B} and {C}. About {N} minutes.", `kind: 'info'`, `link: link('table-nook', '/night')` | `table-nook:night:<nightId>`; cleared with `notify.clear` when the partner opens the Tonight tab or the night reaches a terminal status. Sent once per night; swaps do not re-send |

Never sent by the hub: anything about quiet matches, shelving, bringing back, hearts, stamps, trophies, twists, or the
partner not having played. "Your turn" belongs to core, and so do
the request item for a suggested draw and the turn item when a match comes back from the Back Shelf.

**Activity feed** (`activity.post`, each with a key; text is written to read correctly whoever's phone posts):

| Moment | `together` | Text example | Key |
|---|---|---|---|
| Evening finished | true | "finished Tonight's Table: Sam 2 – 1 Robin" | `table-nook:night:<nightId>` |
| Trophy handed over | true | "watched the Driftwood Crown change paws. It is Robin's now" | `table-nook:trophy:<family>:<matchId>` |
| Trophy first claimed | true | "saw Robin become the first to hold the Kelp Cup" | same form |

Link for each: the relevant hub screen. Called-off evenings, drafts, twists and hearts never post.

**Stats.** The hub calls `stats.record` for nothing. Everything it shows is derived from core results and its
own two collections, and core owns the domain stats (feature
`table-core-kit`, modes `finished`, `team-win` and `passport`).
Derived counts shown in the hub: evenings finished, stamps, trophy defences.

---

## 8. Juice and delight

- **The table.** The header sits on an original SVG driftwood plank with two knots and a rope loop. When both
  partners are in a `table-` feature both otters lean on it; alone, mine does. The Tide is a small wave glyph,
  never an otter.
- **Tiles** settle onto the shelf with a 30 ms stagger and a 4 px drop (once per visit). A fresh "Your move"
  badge wiggles once when it appears while I am looking.
- **Hearts:** scale pop 1 → 1.3 → 1 in 220 ms, `sfx.play('pop')`, `haptics.light()`. When my heart completes a
  pair, the two hearts bump together and three small sparkles rise.
- **Back Shelf:** a shelved row slides down and to the right into the shelf section (`sfx.play('slide')`);
  bringing one back reverses it with `sfx.play('place')`.
- **Quiet card:** a small otter peeks over the top edge of the card. Choosing **Keep it going** makes it give a
  thumbs-up and duck away.
- **Form dots** draw in left to right, 40 ms apart, the first time a record row scrolls into view.
- **Stamp thunk:** the stamp drops from 1.5× scale with a 6° twist, lands with `sfx.play('place', { pitch: 0.7 })`
  and `haptics.medium()`, the page jolts 2 px, and a few ink flecks scatter. Then the date writes itself in.
- **Trophy art** (original SVG, 96 px): the Driftwood Crown is a ring of bleached twigs with three sea-glass
  studs; the Kelp Cup is a squat goblet wound with a kelp ribbon; the Lucky Limpet is a ridged cone shell on a
  pebble plinth with one painted pip. **Hand-over moment:** both otters appear, the trophy arcs from one to the
  other, `sfx.play('success')`, `celebrate('stars')`, and then the two otters lean together in a hug. The
  outgoing holder's otter is never shown sad.
- **Swap a slot:** the slot's die icon tumbles for 300 ms (`sfx.play('tick')` three times), the card flips to
  the new game (`sfx.play('flip')`).
- **Evening finished:** the three place mats turn over one at a time (400 ms each) to reveal each result, then
  the headline; `celebrate('pearls')` when a Pearl was earned, `sfx.play('win')`. Both partners get the same
  celebration, whoever won. It plays once per member (`seen.nights`).
- **Twist ribbon** catches a single glint on Monday's first view.
- Reduced motion: every flight, tumble and drop becomes a 150 ms cross-fade; particles and `celebrate` are
  skipped; sounds and haptics still follow their own preferences.

---

## 9. Accessibility and settings

- Tabs are a real tab list (`role="tablist"`, arrow keys move, the panel is labelled). Sheets trap focus and
  return it to the control that opened them.
- Every tile is one `<button>` with a full label: "Reversi. 10 to 20 minutes. Skill. Board game. Record: Sam 4,
  Robin 2. Your move in 1 match. In your favourites." The heart and More buttons inside are separate buttons
  with their own labels and 44 px hit areas; they stop propagation.
- Long-press is never the only way to anything: the More button opens the same menu.
- Members are told apart by **shape and colour** (●, ■, ◇ for a draw) everywhere records appear, with a legend
  at the top of Records and text equivalents ("Last five, oldest first: Sam, Sam, Robin, drawn, Sam").
- Flavour, family and filters are text, never colour alone. Filter chips expose `aria-pressed`.
- Scores and counts are numerals. Trophy cards read "Driftwood Crown. Held by Sam since 3 December. Robin leads
  the current challenge one to nil."
- Stamps have labels: "Sea-Glass Quay stamp for Four in a Row, 12 December 2026" or "No stamp yet for Chess".
- Text scales to 200 %: the tile grid falls to one column, rows wrap, nothing truncates a name to nothing.
- Both themes, semantic tokens only. Ink colours of stamps are tokens.
- A polite live region announces: a match arriving in Your move ("Your move in Reversi"), a successful shelve
  or bring-back, a slot swap ("Lucky dip is now Shut the Box").
- Settings: section 3.8. Sound, haptics and reduced motion follow device preferences through `@/core/fx`.
- The quiet card can be switched off entirely per member.

---

## 10. Acceptance checklist

v1 unless marked *(later)*.

1. The Shelf shows exactly one tile per catalog game whose module is registered and not hidden, in the order of
   4.2, and no tile for a game that is not installed. With no table game installed it shows the empty state.
2. A tile shows title, minutes, flavour, family glyph, the couple's record (or "New to you two"), my heart, the
   partner's heart, and a "Your move" badge with the right count. Tapping opens that game's lobby by deep link.
3. The four filters work alone and together, give the reference results of 4.2, survive a reload, and a filter
   with no result shows the empty state with a working "Clear filters".
4. The tile menu (More button and long-press) offers only the modes in `availableModes(id)` (today no Us vs the Tide and
   no One phone), and each item opens
   the right deep link (`?new=1&mode=…`).
5. `grep` finds no import of any `@/features/table-*` path in `src/features/table-nook/`.
6. Matches lists every active partner and team match under Your move or Their move per 4.3, shelved matches
   under Back Shelf, and up to 10 results from the last 30 days. No active row shows an elapsed time.
7. **Two phones, async:** A starts a Four in a Row match and moves. Within about a second B's hub shows the tile
   badge, the tab badge "1" and the row under Your move. B opens it from the row, replies; the row moves to
   Their move on B and Your move on A.
8. **Two phones, Back Shelf:** B shelves that match from the row menu. Both phones show it under Back Shelf and
   neither gets a notification for shelving. A taps **Bring it back**; both phones show it active again in the right bucket.
9. With the phone offline the hub renders from cache with the offline line; hearts and filters still work;
   shelve and bring-back are disabled with "Needs a connection".
10. A match made 14 days quiet (test clock) produces exactly one "Still fancy this one?" card for each partner.
    **Keep it going** removes it for that partner for good unless a new move is made and the match goes quiet
    again; a second quiet match does not produce a card the same day.
11. **Two phones, draw:** A chooses **Call it a draw** on the card; B's card reads "Call this one a draw?"; B
    agrees; the match finishes as a draw on both phones and appears in Recently finished, and in Records when both had
    reached the game's commit floor.
12. After a finished partner match the Records overall line, the game row, the form dots and the game sheet
    (who started, last results) all update on both phones with identical numbers. A Head Start result appears
    only under "With a Head Start". A team result appears only under "Us vs the Tide".
13. *(later, with `TABLE_CAPS.series`)* Starting a best of 5 from a game sheet creates the series, opens the new-match sheet with it attached, and
    the series shows in Records with **Next game** until decided.
14. The first full partner match of a game stamps the passport on both phones; the thunk animation plays once
    per member; the stamp sheet shows the date and first result. A two-move resignation does not stamp.
15. Unpaired: Shelf works and tiles open; Matches, Records, Passport show their unpaired states; no partner
    action is offered.
16. Unit tests pass for: shelf filters and sort, buckets, quiet card, records maths, passport, **trophy
    hand-over (every vector in 4.8)**, **weekly twist determinism (vectors and properties in 4.9)**, **draft
    balance (guarantees in 4.10)**, slot state and evening score.
17. Light and Night Cove themes, 360 px and 430 px: no horizontal page scroll, all targets at least 44 px,
    VoiceOver or TalkBack reads tiles, dots and stamps as specified in section 9.
18. *(later)* Trophies: three cards show holder and challenge per the fold; a hand-over plays its moment once
    per member and posts one feed line however many times either phone opens the hub.
19. *(later)* Twist: both phones show the same twist all week; **Play the twist** creates a match tagged
    `twist:<week>`; the card turns to "Carry on" and then "Played this week".
20. *(later)* **Two phones, Tonight's Table:** A drafts 20 minutes, swaps one slot, proposes; B gets one inbox
    item, opens the tab, sees the same three games, taps **I'm in**. They play all three; both phones show the
    same combined result; the wallet gains 20 Shells and 1 Pearl exactly once; a second evening the same day
    gains Shells but no Pearl.

---

## 11. Build notes

### 11.1 Size and files

L, about 2,500 lines in all: v1 about 1,750 (including all pure logic and tests), later-phase UI about 750.

| File | Contents | Lines | Phase |
|---|---|---|---|
| `feature.ts` | manifest | 15 | v1 |
| `App.tsx` | routes, tab frame, query alias, header with presence, offline line | 150 | v1 |
| `config.ts` | constants of 4.0 | 40 | v1 |
| `links.ts` | `lobbyLink`, `matchLink`, `newMatchLink`: thin wrappers over the shell kit's `buildTableLink` (practice: `{ kind: 'practice' }` when one is running is the lobby's job, so the menu uses `{ kind: 'new', mode: 'solo' }`) | 25 | v1 |
| `data/source.ts` | summaries → rows, headless core operations with their toasts | 90 | v1 |
| `data/useHub.ts` | one hook composing entries, rows, results, picks, derived records; memoised | 120 | v1 |
| `data/picks.ts` | picks document reads and merge helpers | 70 | v1 |
| `logic/shelf.ts` + test | 4.1, 4.2 | 90 + 80 | v1 |
| `logic/matches.ts` + test | 4.3 | 80 + 80 | v1 |
| `logic/quiet.ts` + test | 4.4 | 70 + 90 | v1 |
| `logic/records.ts` + test | 4.5, 4.6 | 150 + 130 | v1 |
| `logic/passport.ts` + test | 4.7 | 40 + 50 | v1 |
| `logic/trophies.ts` + test | 4.8 | 80 + 90 | v1 (logic) |
| `logic/twist.ts` + test | 4.9 | 70 + 80 | v1 (logic) |
| `logic/draft.ts`, `logic/night.ts` + tests | 4.10 | 220 + 170 | v1 (logic) |
| `screens/Shelf.tsx`, `parts/Tile.tsx`, `parts/FilterBar.tsx`, `parts/YourMoveStrip.tsx` | 3.1 | 300 | v1 |
| `screens/Matches.tsx`, `parts/MatchRowView.tsx`, `parts/QuietCard.tsx` | 3.2, 4.4 | 280 | v1 |
| `screens/Records.tsx`, `screens/GameRecordSheet.tsx`, `parts/FormDots.tsx` | 3.3 | 260 | v1 |
| `screens/Passport.tsx`, `parts/StampArt.tsx`, `screens/StampSheet.tsx` | 3.4 | 220 | v1 |
| `screens/SettingsSheet.tsx` | 3.8 | 50 | v1 |
| `parts/TrophyRow.tsx`, `parts/TrophyArt.tsx`, `screens/TrophySheet.tsx` | 3.5 | 220 | later |
| `parts/TwistCard.tsx` | 3.6 | 90 | later |
| `screens/Tonight.tsx`, `parts/SlotCard.tsx`, `screens/NightDetail.tsx`, `data/nights.ts` | 3.7 | 380 | later |
| `content/stamps.ts`, `content/copy.ts` | section 6 | 160 | v1 |
| `e2e.play.mjs`, `README.md` | | 120 | v1 |

### 11.2 Pure logic that needs unit tests

Everything under `logic/`. Tests build `CatalogEntry`, `ResultRecord` and `MatchRow` fixtures with small
factory helpers in `logic/fixtures.ts`; none of them imports React or the SDK. Required cases:

- **shelf:** each filter alone; all four together; the reference lists of 4.2; sort groups; uninstalled games
  dropped.
- **matches:** every status mapping; summary text; both may act; team rows; request pill moves a row to mine; shelved wins over
  everything; order.
- **quiet:** 13 days 23 hours is not quiet, 14 days is; one per day; answered spell stays answered; a new commit
  re-arms; oldest first; `draw-offered` beats the daily limit; setting off returns null.
- **records:** win, loss, draw; an unrewarded record counts nowhere; `together`; a called match; Head Start split; team split; `byStarter` for both starters; form order and cap;
  `overall` includes uninstalled games; unknown member ids ignored.
- **passport:** earliest full partner game stamps; a short game does not; a draw does; `playedSince`.
- **trophies:** every row of the table in 4.8, plus: team results ignored, games under the minutes floor
  ignored, an uninstalled-but-catalogued game counted, stable result for equal `finishedAt`.
- **twist:** the four week vectors; `weekIndex` monotonic and steps exactly at Monday 00:00 UTC; determinism;
  full coverage per cycle; boundary swap; empty list gives null; a list of one always gives that one.
- **draft:** 500 seeds × 3 budgets on the full catalog seed and on the priority-1 subset, asserting every
  guarantee in 4.10; relaxing engages when the cap leaves a pool empty; `standIn` when a class is absent;
  re-roll never repeats while alternatives exist and visits them all; fewer than three eligible gives null.
- **night:** slot states from tagged rows and results; a short tagged game leaves the slot open; duplicates
  resolved to the earliest; scores 2–1, 3–0, 1–1 with a draw (tie), 0–0 with three draws (tie); `openNight`.

### 11.3 Kit and platform usage

- `@/kits/table-core-kit`: `TABLE_CATALOG`, `TABLE_CAPS`, `catalogEntry`, `availableModes`, `useTableMatches`,
  `useResults`, `headToHead` (cross-check in a test: the hub's `gameRecord` wins, draws, form and Head Start numbers equal
  `headToHead` on the same records), the four headless operations, `TableError`, types.
- `@/kits/table-shell-kit`: `buildTableLink`, `ComfortSheet`, `StakeChip` (row chips; `SeriesChip` later). No game
  screens.
- `useNav()` gives `path` and `query` (a `URLSearchParams`), so the `?tab=` alias and `/records` both work. The shell's
  "All records" opens `/records`.
- `@/core/ui`: `Screen`, `Tabs`, `Card`, `ListRow`, `Section`, `Chip`, `SegmentedControl`, `Button`, `IconButton`,
  `Sheet`, `Menu`, `confirmDialog`, `toast`, `Badge`, `Avatar`, `AvatarPair`, `OtterAvatar`, `EmptyState`,
  `Skeleton`, `PartnerGate`, `TimeAgo`, `TextField`, `Currency`.
- `@/core/sdk`, `@/core/services` (`rewards`, `notify`, `activity`, `day`, `useMySetting`), `@/core/fx`,
  `@/core/gamekit` (`rng` only), `@/core/nav`, `@/core/registry`.

`e2e.play.mjs` (v1): the scenario of checklist items 7 and 8 driven through `table-four-in-a-row` when that
module is registered, then one finished match and the checks of items 12 and 14. If no table game is registered
at build time, the script instead asserts the empty Shelf and the unpaired-free empty states and says so in its
output; the README lists what could not be exercised.

### 11.4 Risks and how the spec handles them

| Risk | Handling |
|---|---|
| Core's exports change | One adapter file (`data/source.ts`); the rest of the hub sees only `MatchRow` |
| The catalog lists modes and presets that are not built yet | `availableModes` for modes, `SHIPPED_PRESETS` for presets |
| Feed posts and rewards fired from whichever phone opens the hub | Deterministic keys on every grant and post; trophy posts limited to the last seven days |
| Trophy and record folds over a growing history | Single pass, memoised; 5,000 records budgeted; a checkpoint is listed under later |
| Results from a game later removed from the build | Counted in totals and trophies, hidden from per-game lists (4.1, 4.11) |
| Catalog presets carry no blurb, so the twist card cannot explain the rule | Generic lines (6.3); request 3 adds an optional blurb |
| Passport reward paid twice or not at all | The hub grants nothing for stamps; request 4 fixes the owner and key |
| A quiet card feeling like a nag | Hub only, one per spell, one per day, no names of who is to move, can be switched off |

### 11.5 Requests to other owners

Settled in the code that exists now: match summaries (`useTableMatches`), no expiry, headless shelve and draw, core alone
pays for the stamp, the shell's links and `buildTableLink`, and reading the query (`useNav().query`).

Still open (file under `docs/requests/` when the later phase needs them):

1. **`table-core-kit`:** a series list hook, once `TABLE_CAPS.series` is true.
2. **`table-core-kit`:** an optional `blurb` on catalog presets, for the Twist card.
3. **`table-core-kit`:** core must keep **not** paying for "Tonight's Table finished"; the hub does, with the keys in
   section 7.

### 11.6 v1 and later

**v1 (one focused session):** frame and routes; Shelf with tiles, hearts, four filters, tile menu, your-move
strip; Matches with the three buckets, Back Shelf, recently finished and the quiet card; Records with overall,
by-game rows, form dots, game sheet; Passport with stamps, stamp sheet and the arrival
moment; settings sheet; all pure logic and unit tests of 11.2 including trophies, twist and draft; `e2e.play.mjs`.
The three flags in `config.ts` stay false, so no unfinished surface is visible.

**Later, in this order (each is a flag flip plus its UI files):**

1. Trophies (3.5): row, art, sheet, hand-over moment, feed posts.
2. Twist of the Week (3.6): card and ribbon.
3. Tonight's Table (3.7): picker, draft, propose, live slots, result, history, rewards.
4. Series list, start and Next game (3.3, 4.6), once core's series work.

**Further out:** a home-screen widget ("2 games waiting on you"); "practice in progress" rows from my private
solo documents; search on the Shelf; a results checkpoint so folds need not read the whole history; publishing
trophy holders for the Cove to put on the otters' shelf; team finishes stamping the passport; marking a
one-phone game's winner by hand for an evening; a completed-page flourish in the passport; a 15-second replay
of a finished evening for the feed.

---

## Changes (after the kits were built)

1. One source for matches: `useTableMatches()`. The 28-collection fallback, `LOAD_CONCURRENCY` and `MatchRow.toMove` are
   gone; `waitingOn`, `lastCommitAt` and `summary` are mapped as in 4.3.
2. Draws use `offerMatchDraw` / `answerMatchDraw`; `false` results and `TableError` codes are handled (4.4). `keepMatch` is
   not used.
3. Records count only `rewarded` partner results, like core. `isFullGame(r)` is `r.rewarded` and takes one argument.
   `winnerOf` can return `'together'`; `GameRecord` has `together`.
4. `MatchRow.quiet` copies core's flag and is needed for a quiet card.
5. Menus follow `availableModes`. Series UI is later. `SHIPPED_PRESETS` guards twists and quick presets.

