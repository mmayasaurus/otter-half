# Dare or Share — `party-dare-share`

Kind: feature · Size: M (upper end) · Priority: 1 · Path: `src/features/party-dare-share/` ·
Domain deps: `party-deck-kit`, `party-play-kit`, `party-stage-kit` ·
Platform: `@/core/match`, `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/nav`, `@/core/services` (settings only)

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md`, and the three kit specs
in this folder. This module is the domain's **reference for model T** (alternating turns on the platform Match
kit) and for the **both-on Warm tier**. Every card, line of copy and rule below is original.

---

## 1. Summary and fantasy

Dare or Share is truth-or-dare rebuilt for exactly two people who like each other. On your turn you pick
**Share** (a question to answer) or **Dare** (a small thing to do), or let your otter pick; a card is dealt;
you do it, or you pass as often as you like and nobody ever knows. Then the deck goes to your partner.

There is no score and no winner. The fun is the card you would not have picked yourself, the bottle your
partner wrote for you three weeks ago washing up at the perfect moment, and a stamp that says "most unhinged"
on your six-word summary of your day. It plays in ten loud minutes on the sofa or over three quiet days
apart, and it ends the moment either of you says "that's enough".

---

## 2. Modes and two-player model

### 2.1 Models used

| Mode | Model (overview 3.4) | Built on | Notes |
|---|---|---|---|
| **Two phones** (default) | **T** alternating async turns | Match kit, one match document, compare-and-set | Works live in one room and days apart. Up to 3 games at once. |
| **One phone** (later) | **H** pass and play | the same pure rules run locally + `PassThePhone` | Built only once play-kit's `FLAGS.onePhone` is on; it is **off in v1**, so nothing about this mode is shown (4.13). |
| **Launched** (from Moonpath) | **T**, capped | same as two phones, `cap` cards | Six cards unless the launch says otherwise. |

A **turn** is one completed card. A **game** is one match: the partners alternate turns until either taps
"That's enough" (or the cap is reached). Passing is not a turn and leaves no trace anywhere.

### 2.2 What each partner sees (two phones)

A is the active partner, B the other.

| Moment | A's phone | B's phone |
|---|---|---|
| A's turn starts | B's last card with its completion and a stamp tray, then **Share · Dare · Let the otter choose** | "Card played" panel with things to do (2.3). If A is in the game: the partner badge reads `here`. |
| A draws | The card, a **Pass** button and the completion control | Badge `thinking` (hint only: "has a card in hand"). Never the card, never a pass. |
| A passes (any number of times) | A new card | Nothing changes. Nothing is written that B's phone can read as a pass. |
| A completes | "Off it goes" → (bottle only) "From your otter, B" → the "Card played" panel | Within about a second: A's card, how A completed it (typed text, photo, "Said it out loud", "Did it"), a stamp tray, and B's own three choices. A "your turn" notice arrives from the Match kit. |
| B stamps A's card | The stamp appears on A's last card, live or on next open | Tray shows the stamp pressed |
| Either taps "That's enough" | Summary at once | Summary at once if online, otherwise on next open. Each phone grants its own finish reward once. |

### 2.3 Partner away (the away law)

Nothing in this game blocks on the partner being online. When it is not my turn, or my partner is offline:

1. **Start another game.** Up to `MAX_ACTIVE = 3` games run at once; in each new one I take the first turn
   straight away.
2. **Write a bottle**: a secret dare or question that drifts into my partner's future turns (3.9).
3. Re-read finished games and give stamps I have not given yet.

My completed turn simply waits. No screen says the partner "has not played"; the waiting panel says
"Card played. Nothing more to do here." There is **no nudge button** in this module and no automatic
reminder (overview 3.3 notification budget). A returning partner finds one turn notice per game, replaced not
stacked, and the card waiting.

### 2.4 Offline behaviour (me)

| Action | Offline behaviour |
|---|---|
| Draw, pass, swap kind, type, change filters | Work fully offline (deck-kit deals from bundled data; drafts are plain optimistic writes). |
| Complete a card / start a game | Needs the server (compare-and-set). The composed move is stored in my private draft as `ready`, the card shows "Saved here. It will send when you're back online.", and it is sent automatically when the connection returns while the game is open, or on next open. |
| Photo dare | Upload needs a connection. Offline copy: "Photos need a connection. Try again in a bit, or tap Did it and tell them about it." |
| "That's enough" | Works offline: it is a plain write to the signal document (4.7). The summary shows at once. |
| Stamp | Works offline (plain writes). |

### 2.5 Not paired yet

`usePartner() === null`: the lobby renders the pitch (3.1 empty state) with `PartnerGate` in place of the
start buttons. Bottles, games and one-phone mode all need the second member (names and otters).

---

## 3. Screens and flows

`App.tsx` wraps everything in `<PartyProviders moduleId="party-dare-share">` and checks `usePartyEntry()`
before routing (3.11).

| Route (inside `/f/party-dare-share`) | Screen |
|---|---|
| `/` | Lobby |
| `/start` | Lobby with the New game sheet open (used by "Play again") |
| `/new` , `/new/quick` | Turn screen for a game that does not exist yet (lazy creation, 4.2) |
| `/m/:id` | Turn screen for a match: choose, card, waiting or summary, derived from state (4.14). This is the Match kit's link target, so turn notices and the Sandbar stack land here. |
| `/one` | One-phone game; while `FLAGS.onePhone` is false it redirects to `/` |
| `/bottles` | Bottle stash for this game |
| `/go/:blob` | Entry and launch links (play-kit `usePartyEntry`) |

Every screen uses `Screen` from `@/core/ui` (lobby, bottles) or `SessionShell` from stage-kit (anything
inside a game). All data comes from the local cache first; no spinners for sync.

### 3.1 Lobby (`/`)

Purpose: what is ready for me, start something, bottles, history.

Top to bottom:

1. `HostLine` with `barnacle.line('welcome', day.today())` on the first open of a local day (device-local
   flag via `useMySetting('party-dare-share.welcomed', '')`).
2. **Ready for you**: active, un-wrapped games where it is my turn. `ListRow` title "Your card", subtitle
   `"{n} cards in · started {formatRelative(startedAt)}"`; a `Badge` "Card in hand" when I have a draft.
   Tap → `/m/:id`.
3. **Out at sea**: active, un-wrapped games where it is my partner's turn. Subtitle
   `"Your move is in · {n} cards so far"`. Tap → `/m/:id` (waiting view).
4. **Bottles** card: "Write a dare or a question for later." When
   `useCustomCards(shares).partnerWaiting + useCustomCards(dares).partnerWaiting > 0`:
   "{k} bottle(s) drifting your way." (a count only). Tap → `/bottles`.
5. **Recent**: up to 10 wrapped games with `n >= 1`, newest first: `"{n} cards · {formatDay(endedAt)}"` →
   `/m/:id` (summary). Warm games look exactly like any other row.
6. Text links: **Decks** (sheet with two `PackShelf` + `DeckProgress compact`), **Comfort** (sheet with
   deck-kit `ComfortPanel`).
7. Sticky footer: primary **New game** (opens 3.2) and secondary **One quick card** (→ `/new/quick`).
   With 3 active games both are disabled and the footer reads "Three games on the go. Wrap one up to
   start another."

States:

- **Empty** (no games ever): `EmptyState` icon 🎲, title "A share or a dare?", body "Take turns. Pass as
  often as you like. Stop whenever.", action "Deal the first card" (→ `/new/quick`).
- **Loading**: `Skeleton` rows only until the first cache read.
- **Deck error** (`useDeck().status === 'error'`): inline card "The deck would not open. Try again." with a
  button calling `retry()`; games already in progress stay listed.
- On mount, once, when online: the settle pass and housekeeping (4.11).

### 3.2 New game sheet

A `Sheet` over the lobby.

| Control | Component | Behaviour |
|---|---|---|
| "Where are you two right now?" | `FilterChips single` Together / Apart | Reads and writes shared Tonight (`useTonight`). Unselected when `!isSet`; leaving it unselected is allowed (only "anywhere" cards are dealt, completion follows the apart rules). |
| "Who starts?" | `SegmentedControl` Me / {partner} / Otter picks | Maps to Match kit `first: 'me' | 'partner' | 'random'`. Default Me. |
| "Phones" | `SegmentedControl` Two phones / One phone | **Not rendered while `FLAGS.onePhone` is false (v1).** Later: only when Tonight is together; One phone → `/one`. |
| "Energy" | `SegmentedControl` Any / Cozy / Lively | My filter (5.4). |
| "No props" | `Switch`, hint "Skip dares that need a spoon, a sock or similar." | My filter. |
| "Warm deck" | `Switch`, hint "You both switched this on. Flirtier cards join the deck. Warm games stay quiet: no photos, nothing in the feed." | **Rendered only when `useComfort().heatCap >= 2`.** Default from `useMySetting('party-dare-share.warmDefault', true)`; the choice is saved back. When `heatCap < 2` there is no row, no hint and no disabled state. |
| **Deal** (primary) | | First = Me → `/new` (nothing is created yet). Otherwise create the match now and go to `/m/:id`. |

Errors: creating with `first !== 'me'` while offline → toast "Starting with {partner} needs a connection.
You can start yourself and it will send later."

### 3.3 Turn screen: choose (my turn, no card in hand)

`SessionShell title="Dare or Share"`, `partnerState` from 5.5, `step`/`steps` only in a capped game
(`step = n`, `steps = cap`). Header menu: **Filters**, **Comfort**, and in a Warm game **Rest the Warm deck
for this game** (4.8). In a Warm game a small text chip under the title reads "Warm", or "Warm deck resting".

Body, top to bottom:

1. **Review** of my partner's latest turn, when the last log entry is theirs (3.6). Omitted on turn 1.
2. **Ten-card suggestion** when `n >= 10 && n % 10 === 0`: card "Ten cards in. Keep going, or call it a
   night?" (text uses the real count), buttons **Keep going** (hides the card for this visit) and **That's
   enough**.
3. Prompt "Your turn." and `ChoiceRow layout="two"` with options
   `{ id: 'share', label: 'Share', sub: 'Answer a question' }` and
   `{ id: 'dare', label: 'Dare', sub: 'Do a small thing' }`.
4. `Button variant="ghost"` **Let the otter choose** (4.5).
5. Tonight chips (same control as 3.2) and a one-line filter summary ("Cozy · no props") that opens the
   Filters sheet.

Footer: `Button variant="ghost"` **That's enough** (variant `secondary` once `n >= 10`).

`/new/quick` skips this view on first render and runs "Let the otter choose" at once (the sixty-second door).

### 3.4 Turn screen: card in hand

| Element | Detail |
|---|---|
| `PromptCard size="lg"` | `eyebrow`: "Share", "Dare", or "A bottle washed up" for a bottle. `text`: the card. `depth`: shares only. `note`: for a dare with `alt`, "Or, staying put: {alt}" (always visible, never behind a tap); for a props dare, "You'll need: {props}". `actions`: deck-kit `CardMenu` (`onRetired` → deal a replacement of the same kind). |
| Completion control | From `completionOptions` (4.6): a tap button, a `TextArea` with a live counter and rule hint, or a photo picker with preview. Alternative completions appear as text links under it ("Type it instead", "Said it on a call", "Did it, no photo", "Did it my own way"). |
| Footer | `Button variant="secondary"` **Pass** and the primary completion button (**Said it**, **Send**, **Did it**, **Send photo**). |
| Under the footer row | Text link "Swap for a dare" / "Swap for a share". |

- **Pass** deals another card of the same kind with a 180 ms card-slide and one line from `lines.pass`
  ("Skip. Plenty more in the sea."). No counter, no limit, no confirmation.
- Typing is saved into the draft (debounced 500 ms) so a reload or a switch of device keeps it.
- Filters or Tonight changed while a card is held apply from the next card; the sheet offers **Deal a fresh
  card** (= Pass).
- A held card that starts resolving as `resting` (fence or heat changed, bottle removed) is replaced at
  once with a `HostLine`: "That card is resting. Here's another."
- **Empty deal** (nothing eligible even after the fallback ladder, 4.4): `EmptyState` title "This corner of
  the deck is dealt out", body "Try the other kind, or loosen tonight's filters.", actions "Swap kind" and
  "Open filters".
- **Sending**: the primary button shows `loading`; on `offline` see 2.4; other results per 4.15.

### 3.5 After completing

- Non-bottle: straight to the waiting view (3.7) with the line "Off it goes."
- Bottle: one beat first: `PromptCard from={partner}` (stage-kit renders "A bottle from {name}") with the
  caption "From your otter, {name}." and a **Nice** button → waiting view. This is the only place the author
  is named to the player; while the card is in hand it is unsigned.

### 3.6 Review block (the partner's latest turn)

Shown at the top of the choose view and in the waiting view; the same component renders rows in the summary.

- Eyebrow: "{Name} took a dare" / "{Name} took a share"; for a bottle I wrote: "Your bottle washed up.
  {Name} took it."
- The card text through `useResolved` (a `resting` result renders only "This card is resting." with no
  completion, no stamp tray and no photo).
- Completion: typed text in a quote block; "Said it out loud"; "Did it"; "Did it" + note; photo thumbnail
  (tap → full-screen `Dialog` with **Save to my phone** and **Remove photo**, 4.10).
- `StampTray` when I have not stamped this turn (4.9).
- For a share in a non-quiet game: stage-kit `FollowUp` with `card.followUps?.[0] ?? "Ask them: what's the
  story there?"`; "Tell me later" calls `useStoryQueue().add(card.text, { moduleId, owedBy: partner.id })`.

### 3.7 Waiting view (their turn)

`SessionShell` with the partner badge. Body: my last card (compact, with my partner's stamp once given:
"{Name} stamped this: Funniest"), the review block for their previous card if I still owe it a stamp, then
`WaitingPanel headline="Card played. Nothing more to do here."` with actions:

1. "Start another game" (hint "Up to three at once"; omitted at `MAX_ACTIVE`),
2. "Write a bottle" (hint "A dare or a question for later"),
3. "Back to the Sandbar" (`nav.open('party-sandbar')`).

Footer: ghost **That's enough**. A zero-turn game created with my partner first shows the headline "The first
card is {partner}'s." and the footer button reads **Put this game away** (calls it off, 4.7).

### 3.8 Summary (wrapped game)

`SummaryCard title="Cards down."` with

- `lines`: `"{n} cards: {d} dares, {s} shares."` (singular forms when 1; omit a zero part), then
  `"{b} came by bottle."` when `b > 0`. **No per-person counts anywhere**: this game has no tally to compare.
- `rewards`: from `useFinishReceipt(matchId)` when present.
- `primary`: "Play again" → `/start` (New game sheet with "Who starts?" preset to whoever did not start this
  one). In a launched game: "Back to Moonpath" → `leaveTo(returnTo)`.
- `secondary`: "Back to the Sandbar".
- `children`: the turn list, oldest first, one review row per log entry (3.6), each expandable for a stamp.
  When `n > log.length`: a first row "+ {n - log.length} earlier cards".
- Under the list in games with photos: "Dare photos stay for 30 days."

An abandoned game with at least one turn (put away by the Match kit after 30 quiet days) shows the same
summary under the title "This game drifted off." A game that no longer exists: `EmptyState` "This game has
drifted away." with a button to the lobby.

### 3.9 Bottles (`/bottles`)

`Screen title="Bottles"`. Two deck-kit `BottleEditor` blocks, using `bottleSlot('party-dare-share.shares')`
and `bottleSlot('party-dare-share.dares')`, then "Yours" : my bottles for both decks from
`useCustomCards(...).mine`, each row showing the text and one of two states: **adrift** or **found**
(found = its id appears as `cardId` in any log entry of any game in the collection). `dealtAt` is never
shown, so a passed bottle is indistinguishable from an undealt one. Rows open `BottleEditor editId` (edit or
remove). Hint under the dare editor: "Kind, doable anywhere, and stoppable. They can always pass."
Empty: "No bottles yet. Write one and forget about it. That's the fun."

### 3.10 Filters sheet

Energy (`SegmentedControl` Any / Cozy / Lively), No props (`Switch`), and when a card is held "Deal a fresh
card". Values are mine, synced across my devices (5.4).

### 3.11 Entry and launch (`/go/:blob`)

- `usePartyEntry()` non-null **without** `launch` (a quick start from the Sandbar or catalog): replace-navigate
  to `/new/quick`. `rounds` is ignored; the game is open-ended.
- With `launch`: render `Launched` (4.12): "Dealing you in…" (no spinner needed beyond 300 ms), then
  replace-navigate to `/m/:id`. Offline: panel "Dare or Share needs a connection to start." with
  "Back to Moonpath" (`leaveTo(launch.returnTo)`).

---

## 4. Rules and mechanics

### 4.1 Constants (`game.ts`)

| Constant | Value | Meaning |
|---|---|---|
| `MAX_ACTIVE` | 3 | concurrent active, un-wrapped games |
| `SUGGEST_EVERY` | 10 | "keep going or call it a night?" at 10, 20, 30… |
| `STANDARD_MIN` / `QUICK_MIN` | 6 / 2 | cards for reward tier `standard` / `quick` |
| `LAUNCH_CARDS` | 6 | cap for a launched game when the launch gives no `rounds` (clamped 2..20) |
| `ANSWER_MAX` / `NOTE_MAX` | 280 / 80 | code points: typed answers and text dares / do-and-report note |
| `LOG_KEEP` | 40 | turn entries kept in match state (older ones are counted, not kept) |
| `BOTTLE_RATE` | 5 | deck-kit `custom.rate`: about one dealt card in five is a waiting bottle |
| `PHOTO_KEEP_DAYS` / `PHOTO_KEEP_GAMES` | 30 / 30 | dare photos are released after 30 days, or once the game falls out of the newest 30 finished |
| `STALE_DAYS` | 30 | Match kit `staleDays` |
| `OTTER_BIAS` | 3 | weight of the other kind after two same-kind turns of mine |
| `HINT_TTL_MS` | 60 000 | lifetime of a "card in hand" channel hint |
| `LAUNCH_WAIT_MS` | 4 000 | how long the non-dealer waits for the launched match to appear |

### 4.2 The game definition (Match kit)

```ts
export type Seat = 0 | 1;
export type Kind = 'share' | 'dare';
export type How = 'aloud' | 'typed' | 'did' | 'photo' | 'text' | 'report';

export interface DsConfig {
  warm: boolean;                       // chosen in the New game sheet; makes the game quiet for good
  cap: number | null;                  // stop after this many cards (launched games); null = open-ended
  launch?: { playlistId: string; stepIndex: number; returnTo: string };   // set for launched games
}
export interface TurnEntry {
  n: number; seat: Seat; at: number;   // 1-based turn number, who, server time
  kind: Kind; cardId: string;
  bottle: boolean; authorId?: string;  // bottle = a partner-written card
  setting: 'together' | 'apart';       // Tonight when the card was dealt ('apart' when unset)
  how: How; text?: string; blobId?: string;
}
export interface DsState {
  v: 1;
  warm: boolean; cap: number | null;   // copied from the config at setup, so the rules can read them
  n: number;                           // completed cards
  next: Seat;
  count: [number, number];             // completed cards per seat
  dares: [number, number];             // of which dares (shares = count - dares)
  bottles: [number, number];           // bottles completed per seat
  log: TurnEntry[];                    // newest LOG_KEEP entries, oldest first
  over: null | { reason: 'enough' | 'cap'; at: number };
}
export type DsMove =
  | ({ t: 'done' } & Omit<TurnEntry, 'n' | 'seat' | 'at'>)
  | { t: 'enough' };

export const game = defineGame<DsState, DsMove, DsConfig>({
  id: 'party-dare-share', name: 'Dare or Share', icon: '🎲',
  coop: true,
  defaultConfig: { warm: false, cap: null },
  setup: ({ config }) => ({ v: 1, warm: config.warm, cap: config.cap, n: 0, next: 0, count: [0, 0],
    dares: [0, 0], bottles: [0, 0], log: [], over: null }),
  turn: (s) => (s.over ? null : s.next),
  move: applyMove,
  result: (s) => (s.over ? { winner: 'both', reason: s.over.reason } : null),
  historyLimit: 1,                     // the log lives in state; do not duplicate it in match.history
  staleDays: 30,
  rewards: false, feed: false, stats: false,   // finishPlay is the only payer, poster and counter
  // no `ai` (there is no solo opponent) and deliberately no `summary` (see below)
});
```

Why these settings (checked against `docs/api/match.md` and `src/core/match`):

- **`coop: true` + winner `'both'`**: the kit's end-of-game notice reads "You two finished Dare or Share!".
  Nobody wins.
- **`rewards: false, feed: false, stats: false`**: the Match kit never pays, posts or counts. `finishPlay` does
  all three (overview 4.2), which is what lets Warm games stay out of the feed.
- **`callOff()`, never `resign()`**, to put away a game without a card: it closes the match as `abandoned`, in or out
  of turn, without a winner. (After `minMoves` moves a co-op `resign` is recorded as a loss for the pair, which this
  game does not have.) Hide the kit's own resign entry wherever kit UI is used.
- **No `summary`**: the kit's turn notice body then reads "{name} made a move." for every game, Warm or not.
  It never carries card text, kind, count or heat. This module sends no other notification.

**Lazy creation.** A game started with "Who starts? Me" does not exist until its first card is completed:
`/new` holds the card in the private draft `new.<me>` and the first completion does `create({ vs: 'partner',
first: 'me', config })` followed by `play(id, move)`. If the create succeeds and the play does not, the draft
is rewritten as `<id>.<me>` with `ready` set and the screen moves to `/m/:id`, which retries. So a game the
partner can see always has a card in it, or is an explicit invitation ("{partner} starts").

**Who is seat 0** is the kit's `first` option. `state.next` starts at 0 and alternates after every `done`.

### 4.3 `applyMove(state, move, seat, { now })` (pure, throws `IllegalMove`)

`done`:

1. `state.over` is null and `seat === state.next`.
2. `kind` is `'share'` or `'dare'`; `cardId` matches `^[A-Za-z0-9._-]{1,80}$`; `setting` is `'together'` or
   `'apart'`; `bottle` is boolean; `authorId`, when present, is a non-empty string of at most 80 characters.
3. `how` fits `kind`: share → `aloud | typed`; dare → `did | photo | text | report`.
4. `text` is cleaned first (`cleanText`: strip control characters except `\n`, collapse runs of spaces and
   tabs, trim each line, drop empty lines beyond one in a row, at most 6 lines, trim). Then by `how`:
   `typed` and `text` need 1..`ANSWER_MAX` code points; `report` allows 0..`NOTE_MAX` on a single line
   (newlines become spaces; an empty note is stored as absent); `aloud`, `did`, `photo` reject any text.
5. `blobId` is required for `photo` (same id pattern) and rejected for every other `how`.
6. `how === 'photo'` is rejected when `state.warm`. Message: "Photos stay out of Warm games."
7. Result: append `{ n: state.n + 1, seat, at: now, ...fields }`, keep the newest `LOG_KEEP` entries,
   `n += 1`, `count[seat] += 1`, `dares[seat] += 1` for a dare, `bottles[seat] += 1` for a bottle,
   `next = 1 - seat`; when `state.cap !== null && n >= state.cap`: `over = { reason: 'cap', at: now }`.

`enough`: allowed for the seat to move whenever `over` is null → `over = { reason: 'enough', at: now }`.
Nothing records who ended it.

Messages thrown are user-facing and pass `checkCopy`: "That card can't be finished that way.",
"That answer is a little long. 280 characters at most.", "Add a few words first.", "Photos stay out of
Warm games.", "This game is already wrapped up."

### 4.4 Dealing

Two decks (5.6): `sharesDeck` and `daresDeck`. Only the active partner's phone deals, one card at a time,
when they pick a kind; the id is stored in their private draft and reaches the partner only inside the
completed move.

```ts
export interface Filters { energy: 'any' | 'cozy' | 'lively'; noProps: boolean }
export const COZY_MOODS: Mood[] = ['cozy', 'nostalgic', 'dreamy', 'romantic', 'reflective', 'grateful'];
export const LIVELY_MOODS: Mood[] = ['playful', 'silly', 'competitive', 'adventurous'];

export function dealFilter(kind: Kind, f: Filters, ctx: {
  turnNo: number;              // the turn this card is for (state.n + 1)
  warmOn: boolean;             // config.warm && !signal.warmRest
  quiet: boolean;              // config.warm
  onePhone: boolean;
  launchFilter?: DealFilter;   // only minutesMax and moods are honoured
}): DealFilter;
```

| Field | Value |
|---|---|
| `packs` | share: `['core']` + `'warm'` when `warmOn`. dare: `['core']` + `'props'` unless `f.noProps` + `'warm'` when `warmOn`. (deck-kit still drops the warm pack whenever `heatCap < 2`.) |
| `moods` | `launchFilter.moods` if given; else `COZY_MOODS` / `LIVELY_MOODS` for the energy toggle; absent for `any`. A hard filter in deck-kit. |
| `depth` | shares: `[1, 2]` for `turnNo <= 2`, then `[1, 3]` (the arc warms up; no Dive cards exist in this game). dares: absent. |
| `minutesMax` | `launchFilter.minutesMax` if given. |
| `have` | `['camera']`, or `[]` when `quiet` (so camera dares cannot be dealt in a Warm game). `voice`, `props` and `movement` are left to deck-kit: they are met only when Tonight is together. |
| `include` | `{ custom: !onePhone, ours: false, wildcards: false, saved: false }` |

Tonight (together / apart), both partners' fences and "leave out" kinds, the heat cap, pack toggles and
never-repeat are applied inside `deck.deal`.

**`drawCard(kind)`** (in `deal.ts`, async, uses the deck handle):

1. `const [d] = await deck.deal(1, filter)`.
2. Nothing dealt → retry without `moods`; still nothing → retry without `depth` (shares) ; still nothing →
   return `null` (empty state, 3.4). The filters shown in the UI are not changed by this ladder.
3. `d.source === 'custom' && d.authorId === me.id` (my own bottle): `await deck.skip(d.id)` and deal once
   more with `include.custom: false`. (Fallback until deck-kit can deal partner-written bottles only; see
   11.4. The bottle stays in play for my partner.)
4. Any other non-card result (`wildcard`, `resting`): treat as nothing dealt and retry once.
5. Write the draft (5.2) with `setting = tonight.isSet ? tonight.setting : 'apart'`,
   `bottle = d.source === 'custom'`, `authorId = d.authorId`.

**Pass**: `deck.skip(draft.cardId)` (the card comes back once, later, per deck-kit), delete an un-sent photo
blob if one was uploaded, then `drawCard(sameKind)`. The draft is **replaced**, never appended to; no pass
count exists in any document, channel message, stat or log. **Swap kind**: the same with the other kind.
**Retired through `CardMenu`**: `drawCard(sameKind)` without `skip`.

**Deck completed**: when a handle reports `justCompletedCycle`, show deck-kit `DeckCompleteCeremony` after the
current card is completed. The deck kit has already paid the 10 Bond XP and posted the line; calling play-kit's
`rewardDeckComplete` as well would pay twice, so this module never does.

### 4.5 Let the otter choose

`kind = barnacle.pick(newId(), ['share', 'dare'], weights)` with `weights = [1, 1]`, except that when my two
most recent log entries in this game are the same kind the other kind gets weight `OTTER_BIAS` (3). The pick
plays a 900 ms otter flip (`PartnerOtter who={me}` mood `curious` → `smug`; reduced motion: no flip, 200 ms
fade), then one line from `lines.otter[kind]` ("The otter says: dare."), then `drawCard(kind)`.

### 4.6 Completing a card

```ts
export function completionOptions(i: {
  kind: Kind; bottle: boolean; setting: 'together' | 'apart'; quiet: boolean;
  card?: { needs?: Need[]; apart?: DareApart };
}): { primary: How; others: How[] };
```

| Card | Setting | `primary` | `others` |
|---|---|---|---|
| share (pack or bottle) | together | `aloud` ("Said it") | `typed` ("Type it instead") |
| share (pack or bottle) | apart | `typed` (`TextArea` + "Send") | `aloud` ("Said it on a call") |
| dare, pack | together | `did` ("Did it") | `photo` ("Add a photo") only when the card has `needs: ['camera']` and not `quiet` |
| dare, pack | apart | `card.apart.via` (`photo`, `text` or `report`); a `photo` card in a quiet game falls back to `report` | `report` ("Did it my own way") unless the primary already is `report` |
| dare, bottle | together | `did` | none |
| dare, bottle | apart | `report` | none |

- `aloud` and `did` are single taps. `report` is a tap with an optional one-line `BecauseInput` (max 80,
  placeholder from `card.apart.prompt ?? 'How did it go?'`).
- `typed`: `TextArea`, counter "{left}" from 280, Send enabled at 1+ non-space characters.
- `text` (a typed dare with a constraint): `TextArea` plus the card's rule line; Send is enabled only when
  `checkText(text, card.apart.check).ok`; the hint line shows `checkText(...).hint` live.
- `photo`: a file input (`accept="image/*"`, one button "Take a photo" with `capture="environment"`, one
  "Choose a photo" without). Preview from an object URL with "Retake". On Send: `blobs.upload(file,
  { maxEdge: 1600 })`, then the move with `blobId`. If the move does not go through, the `blobId` is kept in
  `draft.ready` for the retry; if the card is then passed or the game wraps, `blobs.remove(blobId)`.
- Honour system throughout: nobody verifies a dare. Every dare has a no-camera, no-typing way to finish
  (`report` apart, `did` together) or can simply be passed.

**Text checks** (`textCheck.ts`, pure):

```ts
export interface TextCheck {
  words?: [number, number];      // inclusive; a word is a whitespace-separated token with a letter or digit
  lines?: [number, number];      // non-empty lines
  includes?: string[];           // each must appear as a whole word, case-insensitive
  avoids?: string;               // letters that may not appear (case-insensitive, diacritics stripped via NFD)
  emojiOnly?: boolean;           // only emoji and whitespace; `words` then counts emoji graphemes
}
export function checkText(text: string, check?: TextCheck): { ok: boolean; hint: string };
```

All given conditions must hold. Emoji graphemes are counted with `Intl.Segmenter` when available, otherwise
`Array.from` over a regex of `\p{Extended_Pictographic}` sequences (ZWJ, variation selectors, skin tones and
regional-indicator pairs join the preceding grapheme). The first unmet condition gives the hint:

| Condition | Hint when unmet | Hint when met and it is the only check |
|---|---|---|
| `words: [6, 6]` | "Six words exactly. You have {k}." | "Six words. Lovely." |
| `words: [a, b]`, a < b | "Between {a} and {b} words. You have {k}." | "" |
| `lines: [2, 2]` | "Two lines. You have {k}." | "" |
| `includes: ['kettle']` | "It needs the word 'kettle'." | "" |
| `avoids: 'e'` | "There's an E in there." | "" |
| `emojiOnly` | "Emoji only for this one." | "" |

Numbers one to ten are spelled out in hints; larger ones use digits.

### 4.7 Ending a game

A game is **wrapped** when `match.status !== 'active'` or its signal document has `wrap`
(`isWrapped(match, signal)`). Both phones treat a wrapped game as over at once.

"That's enough" tapped by either partner, at any moment:

| Case | What the tapping phone does |
|---|---|
| `n === 0` (button reads "Put this game away") | Match kit `callOff()` → called off (`abandoned`). Delete my draft. Back to the lobby. A pending `/new` game is simply discarded (delete draft `new.<me>`, `deck.skip` the held card). |
| `n >= 1` | 1. `db.merge('party-dare-share.signals', matchId, { wrap: { at: now() } })` (plain write, works offline). 2. Delete my draft for this game; `deck.skip` a held card; remove an un-sent photo blob. 3. If it is my turn: `play({ t: 'enough' })`, best effort. 4. Show the summary. |

- No confirmation dialog: ending is always free. The summary's "Play again" is the undo.
- **Finalising.** The match document can only be closed by the seat to move. The settle pass (4.11) on that
  partner's phone plays `{ t: 'enough' }` the next time the feature is open, which also clears the kit's
  turn notice. Until then the kit still lists the match as active; this module's lists use `isWrapped`.
- A card my partner was holding when I wrapped is dropped on their phone with the toast "This game was
  wrapped up. On to the next." A `done` move that reached the server before the signal still counts.
- **Cap** (launched games): the `done` move that makes `n >= cap` ends the game inside the rules.
- **Stale**: 30 days without a move → the Match kit puts the game away silently (`abandoned`); with
  `n >= 1` it is treated as wrapped (summary, rewards), with `n === 0` it just disappears.
- The UI never says who ended a game.

### 4.8 Warm tier

- **Gate.** The only input is `useComfort().heatCap` from deck-kit. This module never reads either
  partner's switch and never calls `setSwitch`.
- **Starting.** The Warm row in the New game sheet exists only when `heatCap >= 2` (3.2). A game created
  with it on has `config.warm = true`. Launched games and `/new/quick` are never Warm.
- **Loading.** `shares.warm.ts` and `dares.warm.ts` are separate files behind `PackDef.load` with
  `kind: 'warm', maxHeat: 2`; deck-kit imports them only while `heatCap >= 2`. Nothing else in this module
  imports them (a unit test greps for it).
- **Dealing.** The warm packs are in the `packs` filter only when `warmOn = config.warm && !signal.warmRest`.
  They are mixed with the core packs, not dealt on their own.
- **One-sided switch.** With `heatCap < 2` nothing in this module differs in any way: no row, no chip, no
  copy, no disabled control.
- **Switching off** (either partner, in Comfort): `heatCap` drops to 1 at once. The next deal has no Warm
  cards; a Warm card in hand resolves as `resting` and is replaced on the spot (3.4); Warm cards already in
  the log resolve as `resting` on both phones ("This card is resting.", no answer shown). In a Warm game
  the chip reads "Warm deck resting". No toast, notice or attribution on the other phone.
- **Resting it for one game.** Header menu → "Rest the Warm deck for this game" →
  `db.merge(signals, matchId, { warmRest: true })`. One-way for that game (holding back is silent and
  free; nobody can switch it back on over the other). My phone toasts "Resting. Lighter cards from here.";
  the other phone only sees the chip change.
- **Quiet.** `quiet = config.warm`, fixed for the life of the game. A quiet game: passes `quiet: true` in
  the `finishPlay` target (no feed text of any kind) and in `giveStamp`; never offers a photo (no `camera`
  in `have`, no "Add a photo", rule 6 in 4.3); never writes to the story queue; shows no `FollowUp`.
  Notifications are the Match kit's generic turn notices, identical for every game. Lobby rows, inbox items
  and presence ("on the Sandbar · Dare or Share") are identical to any other game.

### 4.9 Stamps

- Offered on any log entry made by my partner that has no stamp yet and does not resolve as `resting`:
  in the review block, the waiting view and summary rows.
- On tap: `db.merge('party-dare-share.extras', `${matchId}.${n}`, { stamp })`, then
  `giveStamp(partner.id, stamp, { moduleId: 'party-dare-share', label: kind === 'dare' ? 'a dare' : 'a share',
  roundKey: `${matchId}.${n}`, quiet })`. Skipped when the extras document already has a stamp.
- One stamp per turn, final: `StampTray given={stamp}`. No stamp is ever required; no reward, no notice.
- Not available in one-phone games.

### 4.10 Photos

- Only for dares, only in non-quiet games, only one per turn. The bytes go through `blobs.upload`; documents
  hold the id.
- Either partner can remove any dare photo at any time: full-screen view → "Remove photo" →
  `confirmDialog("Remove this photo for both of you?")` → `blobs.remove(blobId)` and
  `db.merge(extras, `${matchId}.${n}`, { photoGone: true })`. The row then reads "Photo removed."
- "Save to my phone": an `<a download>` on `blobs.url(blobId)`.
- Released automatically by housekeeping (4.11) after 30 days or once the game is no longer among the 30
  most recently finished. The summary says so.
- Alt text: "Photo for the dare: {card text}".

### 4.11 Settle pass and housekeeping (`store.ts`)

`settlePass()` runs on lobby mount, on `/m/:id` mount and whenever the match list or the signals collection
changes; it is guarded by an in-memory set so a match is never submitted twice at once. For each match
between the two partners:

1. `status === 'active'` and `signal.wrap` and it is my turn → `n === 0` ? kit `callOff()` : `play({ t:
   'enough' })`. Failures are ignored and retried on the next run.
2. Wrapped, `n >= 1`, ended within the last 14 days, and `useFinishReceipt(id)` is undefined →
   `finishGame(match)` (7.1). `finishPlay` is idempotent per (game, member), so this is safe to repeat.

`housekeeping()` runs once per lobby mount when online, after `db.load` of the four collections, with at
most 30 deletes per run:

1. Photos: for each finished or abandoned game older than `PHOTO_KEEP_DAYS` or outside the newest
   `PHOTO_KEEP_GAMES` finished games, every log entry with a `blobId` and no `photoGone` →
   `blobs.remove`, then merge `{ photoGone: true }`.
2. Orphans: delete `signals`, `extras` and my own `drafts` documents whose match id is not in the matches
   collection (never `new.<me>` or `one.<me>`).
3. Drafts whose `turn` no longer equals `state.n + 1`, or whose game is wrapped: delete.

Match documents themselves are pruned by the Match kit (newest 40 finished kept).

### 4.12 Launch from Moonpath

`Launched` receives a `PartyLaunch`. Key: `launchKey = handoffSessionId(launch)`.

1. `db.load` matches. If one has `config.launch` with the same `playlistId` and `stepIndex` → open the one
   with the smallest id.
2. Otherwise, if my member id sorts before my partner's (plain string comparison): create
   `{ vs: 'partner', first: 'random', config: { warm: false, cap: clamp(launch.rounds ?? LAUNCH_CARDS, 2,
   20), launch: { playlistId, stepIndex, returnTo } } }` and open it.
3. Otherwise wait up to `LAUNCH_WAIT_MS` on the live collection for it to appear; if it does not, create it
   myself as in step 2.
4. If two matches for the same key ever exist, both phones use the smallest id; a phone whose own creation
   was the other one and has `n === 0` calls it off.

`rounds` means **cards** in this game. `launch.filter` contributes only `minutesMax` and `moods` (4.4). The
game plays exactly like any other, with step dots. When it wraps each phone calls `finishGame` with the
launch in the target; the summary's primary button is "Back to Moonpath" (`leaveTo(returnTo)`).
`summaryLine`: `"{n} cards: {d} dares, {s} shares."`. `launch.mode`: only `'classic'` exists; any other value
is treated as `classic`.

### 4.13 One phone (`/one`): not in v1

Play-kit ships with `FLAGS.onePhone = false`. Leave this section unbuilt in v1; it is the design for later.

- The same `applyMove` runs locally. State, config and the held card live in my private draft `one.<me>`
  (one such game per member; opening `/one` resumes it). Nothing is written to the matches collection.
- Seats: seat 0 is the member chosen in "Who starts?". The device owner's deck handles deal for both
  players with `include.custom: false` (no bottles) and, because the couple is together, completion is
  always a tap (`aloud` / `did`); no typing, photos or stamps.
- Flow: choose (the header names whose turn it is: "{Name}'s turn") → card → **Said it** / **Did it** or
  **Pass** → `PassThePhone to={nextPlayer} hint="Dare or share? Your pick."` → choose … "That's enough" is
  in the footer on every step and on the pass screen is not offered (hand the phone first).
- Warm: allowed under the same gate; `quiet` applies.
- End: summary (counts and the list of cards played), then
  `finishPlay({ id: draft.gameId, moduleId, quiet }, …)` with both members as participants when both took at
  least one turn; the draft is deleted. `gameId` is a `newId()` made when the game starts.

### 4.14 Which view to show (`view.ts`, pure)

```ts
export type View =
  | { v: 'missing' }
  | { v: 'summary'; drifted: boolean }
  | { v: 'choose'; review?: TurnEntry; suggest: boolean }
  | { v: 'card'; draft: Draft; sending: boolean }
  | { v: 'signed'; entry: TurnEntry }                 // I just completed a bottle (local flag)
  | { v: 'waiting'; mine?: TurnEntry; review?: TurnEntry; first: boolean };

export function viewOf(i: { match?: MatchLike; mySeat: Seat; signal?: Signal; draft?: Draft;
  justSigned?: number /* turn n */ }): View;
```

Order of checks: no match → `missing`; `isWrapped` → `summary` (`drifted` when `status === 'abandoned'`);
`justSigned === state.n` and that entry is a bottle of mine-to-play → `signed`; my turn with a draft whose
`turn === n + 1` → `card` (`sending` when `draft.ready`); my turn → `choose` (`review` = last entry if it is
my partner's; `suggest` per 3.3); otherwise `waiting` (`first` when `n === 0`).

### 4.15 Results of `play` / `create` (Match kit `ActionResult`)

| `reason` | Handling |
|---|---|
| ok | Delete the draft; for a bottle set `justSigned`; send channel hint `away`. |
| `offline` | Keep `draft.ready`; inline line from 2.4; auto-retry when `useConnection().online` turns true. |
| `conflict` | Re-read once and retry once. If the game is now wrapped: drop the draft, toast "This game was wrapped up. On to the next." |
| `not-your-turn` | Another device of mine already played: drop the draft silently. |
| `finished` | Drop the draft, show the summary. |
| `illegal` | Clear `draft.ready`, keep the card, toast the message. |
| `missing` | View `missing`. |
| `unpaired` | `PartnerGate`. |
| `error` | Keep everything, toast "Something went sideways. Give it another go." |

---

## 5. Data model

### 5.1 Collections

| Collection | Id | Visibility | Written by | Write kind |
|---|---|---|---|---|
| `party-dare-share.matches` | Match kit id | shared | Match kit (`create`, `play`, `callOff`) | **compare-and-set** |
| `party-dare-share.match-marks` | Match kit | shared | Match kit | kit-internal |
| `party-dare-share.drafts` | `<matchId>.<memberId>`, `new.<memberId>`, `one.<memberId>` | **private to its author** (`{ private: true }` on create) | its author | plain set / delete |
| `party-dare-share.signals` | `<matchId>` | shared | either partner | plain merge |
| `party-dare-share.extras` | `<matchId>.<n>` | shared | either partner | plain merge |

Kit-owned data used through kit APIs only: `party-deck-kit.*` (seen sets, marks, custom cards, Tonight, pack
toggles, comfort), `party-play-kit.*` (receipts, stamps, story queue, handoffs). Nothing here writes to
another module's collections.

### 5.2 Document shapes

```ts
// party-dare-share.matches: MatchDoc<DsState, DsMove, DsConfig> (Match kit), with DsState from 4.2 plus
//   warm: boolean; cap: number | null   (copied from config at setup, see 4.3 rule 6)

// party-dare-share.drafts (private)
export interface Draft {
  v: 1;
  turn: number;                         // the turn this card is for; stale drafts are deleted
  kind: Kind; cardId: string; bottle: boolean; authorId?: string;
  setting: 'together' | 'apart';
  input?: { how: How; text?: string };  // what I have typed so far (debounced)
  ready?: Extract<DsMove, { t: 'done' }>;   // composed, waiting for the network
  pending?: { config: DsConfig };       // only in 'new.<me>': the game to create with the first card
}
export interface OnePhoneDraft {        // 'one.<me>'
  v: 1; gameId: string; players: [string, string]; config: DsConfig;
  state: DsState; held?: Pick<Draft, 'kind' | 'cardId' | 'setting'>; passTo?: Seat;
}

// party-dare-share.signals
export interface Signal { wrap?: { at: number }; warmRest?: true }

// party-dare-share.extras
export interface Extra { stamp?: 'funniest' | 'sweetest' | 'unhinged'; photoGone?: true }
```

Sizes: a full log of 40 entries with 280-character answers is under 20 KB; every other document is under
1 KB. Photos are blobs (`blobs.upload`, at most about 1.5 MB each); only ids are stored.

### 5.3 What is private, and why

- **Drafts are private documents.** The held card, every pass (as an overwrite of the same document), a
  half-typed answer and a bottle's author all stay on the active partner's side. The partner's phone gets
  nothing at all, not even a `locked` placeholder.
- The match document, signals and extras are shared. Nothing in them records a pass, a swap, a filter, who
  ended the game or who rested the Warm deck (document metadata such as `updatedBy` is never rendered).
- Bottles are deck-kit custom cards: shared documents that deck-kit never lists to the partner before they
  are dealt (honour-system pattern, deck-kit 4.13). This module shows the author only after completion.

### 5.4 Settings (no documents of our own)

| Key | Hook | Default | Meaning |
|---|---|---|---|
| `party-dare-share.filters` | `useMySetting` | `{ energy: 'any', noProps: false }` | my deal filters |
| `party-dare-share.warmDefault` | `useMySetting` | `true` | preselection of the Warm row when it is shown |
| `party-dare-share.welcomed` | `useMySetting` | `''` | last local day the host line was shown |

### 5.5 Ephemeral channel traffic and presence

Channel `party-dare-share.live`, message `{ m: string /* matchId */; p: 'choosing' | 'holding' | 'away' }`:

- sent `choosing` when the choose view mounts on my turn, `holding` on the **first** deal of a turn (never
  again on pass or swap), `away` on unmount or after completing;
- the receiver keeps the latest hint per match for `HINT_TTL_MS` and feeds
  `derivePartnerState({ online: presence.online, inThisGame: presence.at?.startsWith('/f/party-dare-share')
  ?? false, typing: hint is 'choosing' or 'holding', sealed: false })` into `SessionShell.partnerState`.

Best effort and never stored. No card content, kind or count is ever sent. Platform presence shows only
"on the Sandbar" and the game title.

### 5.6 Decks (`decks.ts`)

```ts
export interface DareApart { via: 'photo' | 'text' | 'report'; prompt?: string; check?: TextCheck }
export type ShareP = { text: string };
export type DareP = { text: string; alt?: string; props?: string; apart?: DareApart };

export const sharesDeck = defineDeck<ShareP>({
  id: 'party-dare-share.shares', title: 'Shares',
  packs: [
    { id: 'core', title: 'Shares', blurb: 'Two hundred questions worth an honest answer.', kind: 'core',
      maxHeat: 1, count: 200, load: () => import('./content/shares.core').then((m) => m.default) },
    { id: 'warm', title: 'Warm shares', blurb: 'Closer questions, in plain words.', kind: 'warm',
      maxHeat: 2, count: 36, load: () => import('./content/shares.warm').then((m) => m.default) },
  ],
  custom: { maxLen: 140, rate: BOTTLE_RATE, fromCustom: (c) => ({ id: 'btl_' + c.id, depth: 2, heat: 0, text: c.text }) },
  spacing: { noRepeatCategory: true, noConsecutiveDive: false },
});
export const daresDeck = defineDeck<DareP>({
  id: 'party-dare-share.dares', title: 'Dares',
  packs: [
    { id: 'core', title: 'Everyday dares', blurb: 'Small, silly and kind. Nothing to fetch.', kind: 'core',
      maxHeat: 1, count: 170, load: () => import('./content/dares.core').then((m) => m.default) },
    { id: 'props', title: 'Dares with props', blurb: 'For when a spoon or a sock is within reach.',
      kind: 'core', maxHeat: 1, count: 30, load: () => import('./content/dares.props').then((m) => m.default) },
    { id: 'warm', title: 'Warm dares', blurb: 'A little closer. Words and small gestures only.', kind: 'warm',
      maxHeat: 2, count: 24, load: () => import('./content/dares.warm').then((m) => m.default) },
  ],
  custom: { maxLen: 140, rate: BOTTLE_RATE,
    fromCustom: (c) => ({ id: 'btl_' + c.id, depth: 1, heat: 0, text: c.text, apart: { via: 'report' } }) },
  spacing: { noRepeatCategory: true, noConsecutiveDive: false },
});
```

Both deck ids are the ones registered in deck-kit `BOTTLE_SLOTS` (deck-kit 6.3); this module uses
`bottleSlot(deckId)` and defines no slot of its own.

---

## 6. Content needed

All content is freshly written for this module, bundled as typed arrays, one file per pack:
`content/shares.core.ts`, `content/dares.core.ts`, `content/dares.props.ts`, `content/shares.warm.ts`,
`content/dares.warm.ts`, plus `lines.ts` for host copy. Ids are stable forever: `dss-0001…` (shares),
`dsd-0001…` (dares, both core and props), `dsws-0001…` and `dswd-0001…` (Warm). Card text is at most 120
characters; `alt` at most 100; `props` at most 30; `apart.prompt` at most 60.

### 6.1 Tags on every card

| Tag | Shares | Dares |
|---|---|---|
| `depth` | 1–3 (no Dive) | 1 (2 for tender ones) |
| `heat` | 0 or 1 (Warm pack: 2) | 0 or 1 (Warm pack: 2) |
| `category` | one of `everyday`, `memories`, `tastes`, `what-ifs`, `small-secrets`, `feelings`, `us`, `dreams` | one of `perform`, `make`, `words`, `care`, `senses`, `snap`, `quest` |
| `mood` (1–2) | **all from one energy group** (`COZY_MOODS` or `LIVELY_MOODS`, 4.4); this is the energy tag | same |
| `setting` | `anywhere` (at most 10 `together`) | `together`, `apart` or `anywhere` |
| `minutes` | 1, 3 or 10 | 1 (about 60%), 3 (about 35%), 10 (at most 10 cards) |
| `topics` | every fenceable topic the card touches | same |
| `needs` | `shared-history`, `cohabiting` where true | `movement` (then `alt` is required), `voice`, `props` (props pack only, then `props` text is required), `camera` (exactly the cards with `apart.via === 'photo'`), `shared-history`, `cohabiting` |
| payload | `text`, optional `followUps` (one line starting "Ask them:") on at least 100 cards | `text`; `alt`; `props`; `apart` (required when `setting` is not `together`) |

### 6.2 Quantities and mix (v1 minimum)

| Bank | Count | Mix |
|---|---|---|
| Shares, core | 200 | 25 per category · depth 80 / 80 / 40 (Splash / Wade / Swim) · heat 0: 150, heat 1: 50 · cozy 120, lively 80 |
| Dares, core | 170 | `together` 55 · `anywhere` 65 · `apart` 50 · among the 115 with `apart`: photo 30, text 40 (at least 30 with a `check`), report 45 · at least 25 `movement` cards (all `together`, all with `alt`) · at least 15 `voice` · heat 0: 130, heat 1: 40 |
| Dares, props | 30 | all `together`, all `needs: ['props']`, props limited to things nearly every home has (a spoon, a sock, a cushion, a pen, a mug, paper, a blanket, a book) |
| Energy across all 200 dares | | cozy 90–110, lively 90–110, and neither below 35% within any setting |
| Warm shares | 36 | heat 2 · depth 2–3 · `topics: ['intimacy']` on all · cozy 26, lively 10 |
| Warm dares | 24 | heat 2 · `topics: ['intimacy']` on all · `together` 14, `anywhere` or `apart` 10 (text 6, report 4) · no `camera`, no `props` |
| Host lines (`lines.ts`) | 6 each for `pass`, `otter.share`, `otter.dare`, `sent`, `bottle`, `wrap` | one dry line each; must pass `checkCopy` |

### 6.3 Writing rules

Overview 6.1 applies in full. In addition, for this game:

- **Shares** are open questions about the answerer: tastes, small confessions, memories, wishes. One idea
  each. Relationship questions ask for appreciations and wishes, never faults, rankings or comparisons.
  Nothing about exes outside the `exes` topic. Nothing that reads as a test.
- **Dares** are small, kind and finishable in under three minutes with what is already in the room.
  Never: involving a third person (no messaging, calling or posting to anyone else), spending money, eating
  or drinking anything, alcohol, leaving the building as a requirement, cold, heat, heights or speed, anything
  permanent, anything on someone's phone or accounts (no "show me your messages"), anything that needs
  another person's body without an easy out, humiliation, endurance.
- Durations in dares ("for thirty seconds") are on the honour system; there is no timer in v1.
- Every `movement` dare has an `alt` that keeps the joke while staying seated. No card assumes sight of a
  particular thing, a shared home, a car, a garden, a pet, children, a job, or a body that can do a given
  movement.
- **Apart dares**: `photo` asks for a photo of a thing or a scene, never of a person's body and never a
  selfie requirement ("a photo of…" not "a photo of you…"); `text` gives a constraint that makes typing a
  game; `report` is a real-world micro-task with a one-line debrief.
- **Warm**: attraction, wanting and closeness in plain, non-graphic words. No anatomy, no described acts, no
  performance or frequency questions, no comparisons with anyone. Dares are words and small gestures,
  phrased as offers, each stoppable at once. Nothing asks for a photo.
- **Voice**: second person, gender-neutral, "your partner", no exclamation marks in card text.

### 6.4 Examples (original; the builder writes the full set)

Shares (core):

| id | mood | depth · heat | category | text |
|---|---|---|---|---|
| `dss-0001` | playful | 1 · 0 | tastes | What is a food you defended for years and have quietly gone off? |
| `dss-0002` | reflective | 2 · 0 | memories | What is a compliment you got once and still carry around? |
| `dss-0003` | silly | 1 · 0 | small-secrets | What song would you least like me to catch you singing? |
| `dss-0004` | reflective | 2 · 0 | everyday | What is a tiny rule you live by that nobody asked you to follow? |
| `dss-0005` | grateful | 3 · 0 | feelings | When did you last feel properly looked after, and what did it? |
| `dss-0006` | romantic | 2 · 1 | us | What is something I do without noticing that you hope I never stop? |
| `dss-0007` | dreamy | 2 · 0 | dreams | A free Saturday and a small budget land on us. What goes first on the list? |
| `dss-0008` | playful | 1 · 0 | what-ifs | You can be instantly brilliant at one useless skill. Which one? |
| `dss-0009` | nostalgic | 2 · 0 | us | Which small moment of ours do you think about more than the big ones? (`needs: ['shared-history']`) |
| `dss-0010` | silly | 1 · 1 | us | What is the least cool thing about me that you are secretly fond of? |

`dss-0005` carries `followUps: ['Ask them: what would make that happen more often?']`.

Dares:

| id | pack · setting | mood | tags | text and payload |
|---|---|---|---|---|
| `dsd-0001` | core · together | silly | `needs: ['movement']` | Show the walk of someone who has just remembered the oven is on. · `alt`: "Do it seated, with only your face and shoulders." |
| `dsd-0002` | core · together | playful | `needs: ['voice']` | Give a thirty-second weather forecast for your partner's mood today. |
| `dsd-0003` | core · together | grateful | depth 2 | Tell your partner three things they did this week that you noticed and never mentioned. |
| `dsd-0004` | props · together | competitive | `needs: ['props']`, `props`: "a spoon" | Balance a spoon on your nose for ten seconds without breaking eye contact. |
| `dsd-0005` | core · anywhere | nostalgic | minutes 3 | Put on a song you loved at fifteen and stay with it to the end. · `apart`: `{ via: 'report', prompt: 'Which song, and how did it hold up?' }` |
| `dsd-0006` | core · apart | playful | `needs: ['camera']` | Send a photo of the most interesting thing within arm's reach. No tidying first. · `apart`: `{ via: 'photo' }` |
| `dsd-0007` | core · apart | playful | | Describe your day so far in exactly six words. · `apart`: `{ via: 'text', check: { words: [6, 6] } }` |
| `dsd-0008` | core · anywhere | romantic | heat 1 | Write your partner a two-line poem with the word "kettle" in it. · `apart`: `{ via: 'text', check: { lines: [2, 2], includes: ['kettle'] } }` |
| `dsd-0009` | core · apart | silly | | Send your partner a compliment that never uses the letter E. · `apart`: `{ via: 'text', check: { avoids: 'e' } }` |
| `dsd-0010` | core · anywhere | silly | `needs: ['shared-history']` | Tell the story of how you two met in emoji only. Eight at most. · `apart`: `{ via: 'text', check: { emojiOnly: true, words: [1, 8] } }` |
| `dsd-0011` | core · apart | dreamy | | Go to a window, find the brightest light you can see, and describe it to your partner. · `apart`: `{ via: 'report', prompt: 'What did you find?' }` |
| `dsd-0012` | core · anywhere | playful | `needs: ['camera']` | Fold any scrap of paper into something that could pass for a boat. · `apart`: `{ via: 'photo' }` |

Warm (heat 2, loaded only when both switched Warm on):

| id | kind · setting | text |
|---|---|---|
| `dsws-0001` | share | What do I do that gets your attention in that way, even when I'm not trying? |
| `dsws-0002` | share | When did you last want to be closer to me and keep it to yourself? |
| `dsws-0003` | share | What part of an ordinary evening most often makes you want to be close? |
| `dsws-0004` | share | What is a signal of yours you wish I picked up on sooner? |
| `dswd-0001` | dare · together | Whisper one thing you'd like tonight to include. One sentence, then ten seconds of quiet. |
| `dswd-0002` | dare · together | Trace a short word on your partner's back with one finger until they guess it. |
| `dswd-0003` | dare · apart | Send three lines meant to make your partner blush wherever they are. Words only. · `apart`: `{ via: 'text', check: { lines: [3, 3] } }` |
| `dswd-0004` | dare · together | Offer your partner one slow kiss on the neck or the shoulder. Their pick. |

Host lines (examples): pass: "Skip. Plenty more in the sea." · "Back it goes." · "Not that one. Fair." ·
otter: "The otter says: dare." · "The otter says: share. Don't look at me." · sent: "Off it goes." ·
bottle: "That one came by bottle." · wrap: "Good game. Cards down."

### 6.5 Content tests (`content.test.ts`)

- `lintDeck(cards, { maxHeat, categories, require: ['category', 'mood', 'minutes'] })` returns no errors for
  each of the five files (`maxHeat` 1 for core and props, 2 for Warm).
- Every card's moods come from exactly one energy group.
- Dares: `setting !== 'together'` ⇔ `apart` present; `needs` has `camera` ⇔ `apart.via === 'photo'`;
  `needs` has `movement` ⇒ `alt` present and `setting === 'together'`; props pack ⇔ `needs` has `props` and
  `props` text present; every `check` is satisfiable (`words[0] <= words[1]`, an `includes` word does not
  contain a letter in `avoids`).
- Warm files: every card has heat 2 and `topics` containing `intimacy`; no `camera`, no `props`.
- Quotas from 6.2 hold within ±10%, and counts match the `count` in each `PackDef`.
- No file other than `decks.ts` imports a `*.warm.ts` file, and `decks.ts` does so only inside `load`.
- All of `lines.ts` passes play-kit `checkCopy`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Finishing (`finishGame`, the only place this module touches rewards, feed and stats)

Called once per member per wrapped game with `n >= 1` (summary mount and settle pass):

```ts
finishPlay(
  { id: matchId, moduleId: 'party-dare-share', launch: config.launch && { ...config.launch }, quiet: config.warm },
  {
    tier: n >= STANDARD_MIN ? 'standard' : n >= QUICK_MIN ? 'quick' : 'none',
    outcome: { kind: 'shared' },
    participants: both seats with count >= 1 (member ids),
    mode: 'classic',
    stats: { games: 1, cards: count[mySeat], dares: dares[mySeat],
             shares: count[mySeat] - dares[mySeat], bottles: bottles[mySeat] },
    bests: { longest: n },
    feed: undefined,                    // automatic moments only (first play); nothing at all when quiet
    summaryLine: `${n} cards: ${d} dares, ${s} shares.`,
  });
```

| Reward | Condition | Source |
|---|---|---|
| `standard` tier (4 Shells, 2 Bond XP per play-kit table) | a game of at least 6 cards | `finishPlay` |
| `quick` tier (1 Shell) | 2–5 cards | `finishPlay` |
| nothing | 1 card | `finishPlay` with tier `none` (stats only) |
| Pair Pearl | both partners took a turn, tier not `none`, first party finish of the local day | play-kit |
| Deck complete, 10 Bond XP | a deck's tide completes | deck kit, by itself (4.4) |

Never rewarded or counted: passes, not passing, Warm, depth, typed length, photos, stamps given or received,
bottles written. A pass-heavy game earns exactly what any other game of the same length earns.

### 7.2 Notifications

| Event | Sender | Text |
|---|---|---|
| It becomes the partner's turn | Match kit, keyed per match, replaced and cleared by the kit | "Your turn in Dare or Share" · "{name} made a move." (or "{name} set up a new game.") |
| A game is finalised | Match kit | "You two finished Dare or Share!" · "Fancy a rematch?" |
| A zero-turn game is put away | Match kit | "{name} called off Dare or Share" · "No harm done — start a fresh one whenever you like." |

This module sends nothing else: no `notifyPartner`, no nudge, no notice for bottles written or found, stamps,
photos, Warm, or wrap signals. All texts above are identical for Warm games.

### 7.3 Activity feed

Only the automatic "tried Dare or Share for the first time" from `finishPlay`, and the deck kit's deck completion
line. Nothing from quiet games. Never card text, answers, photos, counts of dares, or passes.

### 7.4 Stats

Through `finishPlay` (play-kit namespaces them under `party.dareShare`): per member `games`, `cards`,
`dares`, `shares`, `bottles`; pair best `longest`. The Match kit counts nothing (`stats: false`), so a game is
counted once. There is **no head-to-head record** and no screen in this
module that compares the two partners' counts; the tally of dares done exists for the Sandbar and meta stats
pages only.

---

## 8. Juice and delight

| Moment | Motion | Sound · haptic |
|---|---|---|
| Card dealt | card slides up from a small deck glyph and flips, 260 ms | `sfx.play('flip')` · `haptics.light()` |
| Pass | card slides off to the left, the next slides in, 180 ms | `sfx.play('slide')` |
| Otter chooses | my otter does a little flip, lands pointing at Share or Dare, 900 ms | `sfx.play('whoosh')` then `sfx.play('pop')` · `haptics.medium()` |
| Completion sent | card shrinks into a paper-boat glyph that drifts off to the right, 400 ms | `partySfx.seal()` · `haptics.success()` |
| Partner's card arrives while I watch | review card rises in with a gentle overshoot | `partySfx.pop()` |
| Bottle signature | cork pop, the label "From your otter, {name}" unrolls, small `celebrate('hearts')` | `partySfx.discovery()` · `haptics.success()` |
| "Your bottle washed up" (author's side) | a bottle glyph bobs twice beside the eyebrow | `sfx.play('splash')` |
| Stamp | stage-kit stamp thunk on the card corner, slight tilt | `partySfx.stamp()` · `haptics.medium()` |
| Text check satisfied | hint line turns to the `good` tone with a tick glyph (tick, not colour alone) | `sfx.play('tick')` once |
| Wrap | cards fan out and fold into the summary; `celebrate('shells')` only when a reward was granted | `sfx.play('success')` |

Otter cameos: `PartnerOtter` moods in the shell follow the partner hint (`curious` while they hold a card,
`delighted` for two seconds when their card lands); my own otter is the one that "chooses". Barnacle speaks
only through `HostLine` (welcome, pass lines, resting line) and never comments on what was shared.

All motion honours `useReducedMotion()` (fades of 150 ms or less, no flips, no confetti); all sound and
haptics go through `@/core/fx` and stage-kit `partySfx`.

---

## 9. Accessibility and settings

- Real buttons and labelled inputs everywhere; the two choices are a radio group (stage-kit `ChoiceRow`);
  touch targets at least 44 px; nothing signalled by colour alone (kind is always a word: "Share" / "Dare").
- A dealt card is announced through an `aria-live="polite"` region: "Dare: {text}. Or, staying put: {alt}."
  A pass announces only the new card.
- The seated alternative is always visible text, and partners who set "leave out movement" (deck-kit
  Comfort, private) never get movement dares at all. The same holds for voice and camera.
- Typing is never required: every share can be "said out loud", every dare has a tap completion or can be
  passed. Photos are never required: "Did it, no photo".
- No timers anywhere in v1. Durations in card text are suggestions.
- Text scales to 200% without clipping: the card scrolls inside `PromptCard`; footer buttons wrap to two
  rows at large sizes.
- Photos have alt text (4.10); the full-screen photo dialog traps focus and closes with Escape.
- One-phone mode uses stage-kit `PassThePhone`, an opaque cover with focus management, so the next player
  never sees the previous card.
- Reduced motion per section 8.

Settings (all reachable in-game, none in a global settings page): Tonight together/apart (shared), Energy
and No props (mine), Warm row and "Rest the Warm deck for this game" (only when both switched Warm on),
Decks (`PackShelf`: "Dares with props" can be switched off for good, shared and unattributed), Comfort
(`ComfortPanel`: fences, leave-outs, my Warm switch).

---

## 10. Acceptance checklist

1. `node scripts/check.mjs party-dare-share` is clean; the unit tests in 11.3 pass.
2. `applyMove`: seats alternate; counters and the log are correct after 45 `done` moves (log length 40,
   `n === 45`); every rule in 4.3 has a rejecting test; a capped game ends on the cap-th card; `enough` ends
   a game with result `{ winner: 'both', reason: 'enough' }`.
3. The game definition has `rewards: false`, `feed: false`, `stats: false`, no `ai`, no `summary`, `coop: true`; a
   finished 12-card match produces no Match kit reward, feed post or play count.
4. Choosing Share or Dare deals a card of that kind; "Let the otter choose" deals one of either; after two
   dares of mine in a row the otter picks Share about three times in four (seeded test of the weights).
5. Pass deals a different card every time, any number of times; after 15 passes followed by one completion
   the partner's phone, the match document, `signals`, `extras`, stats and the summary are byte-for-byte
   what they would be with zero passes (test: only the private draft and deck-kit's seen/skip state differ).
6. Tonight apart + a `text` dare: Send stays disabled until `checkText` passes, the hint updates live, and
   "Did it my own way" completes it as `report`. `checkText` matches the table in 4.6 for words, lines,
   includes, avoids and emoji-only, including a ZWJ emoji and a flag counted as one each.
7. Tonight apart + a `photo` dare: the photo uploads, appears on the partner's phone, can be removed by
   either partner ("Photo removed." on both), and "Did it, no photo" works without the camera.
8. A share completed with "Said it" when together shows "Said it out loud" on the partner's phone; typed
   when apart shows the text.
9. A bottle written by B is dealt to A unsigned ("A bottle washed up"), is signed "From your otter, B" only
   after A completes it, shows "Your bottle washed up" on B's phone, and reads "found" in B's bottle list.
   A never receives a bottle A wrote. A passed bottle still reads "adrift" for its author.
10. The partner can stamp a completed card once; the stamp shows on both phones and on the Sandbar sticker
    page; a second tap changes nothing.
11. With `heatCap === 1` (neither, or only one partner switched Warm on) no Warm row, chip, copy or network
    request for a `*.warm` chunk exists anywhere. With both on, the row appears; a Warm game deals heat-2
    cards mixed with core cards, never deals a camera dare, offers no photo button, posts nothing to the
    feed and writes nothing to the story queue.
12. Switching Warm off on either phone mid-game: a Warm card in hand is replaced at once, no further Warm
    card is dealt, Warm cards in the log read "This card is resting." on both phones, the chip reads "Warm
    deck resting", and the other phone gets no toast or notice. "Rest the Warm deck for this game" does the
    same for that game only and cannot be undone inside it.
13. A fenced topic set on either phone never appears on either phone, in pack cards of both decks.
14. "That's enough" shows the summary at once on the tapping phone (also offline) and on the other phone
    within a second when online; the game leaves "Ready for you" / "Out at sea" on both; each partner's
    finish reward is granted exactly once however often the summary is opened; 6+ cards pay the standard
    tier, 2–5 the quick tier, 1 nothing; the summary shows no per-person counts.
15. A fourth concurrent game cannot be started; after wrapping one, it can.
16. Completing a card offline keeps the card and the text, shows the saved-here line, and sends it
    automatically after reconnecting; a reload in between loses nothing.
17. A launch link creates one capped game on both phones (one match document), plays six cards, ends by
    itself, writes the handoff result and returns to `returnTo`.
18. With `FLAGS.onePhone` false no control, copy or route offers a one-phone game.
19. **Two-phone scenario** (`e2e.play.mjs`): A starts a game (Tonight apart) while B's context is offline,
    passes twice, completes a typed share, then starts a second game and completes a `report` dare; A writes
    one dare bottle. B comes online: the lobby lists two games under "Ready for you"; B opens the first and
    sees A's share text at once, stamps it "Sweetest" (A sees the stamp), takes a dare by text with a word
    check, and A sees it within a second. They alternate to six cards; B taps "That's enough"; both phones
    show the same summary; A reopens it later and sees the same list; each wallet change happened once; no
    document readable by B contains any trace of A's two passes.
20. Works in both themes at 360 px wide with no horizontal scroll; unpaired, empty, loading, deck-error,
    offline and missing-game states render as specified; no console errors; no requests other than `/api`.

---

## 11. Build notes

### 11.1 Size and order

About 1,500–1,700 lines of code (top of M) excluding content (about 460 cards in five files) and tests.
One engineer, one focused session. Build order: `game.ts` + tests → `textCheck.ts` + tests → `decks.ts` with
20 seed cards per file → `matchApi.ts`, `store.ts` → Turn screen (choose, card, waiting) → Summary and
finish → Lobby → Bottles → Warm → Launch → full content → e2e. If time runs short, cut in this
order and say so in the README: "Save to my phone", per-game Warm rest, the channel hint.

### 11.2 Suggested files (`src/features/party-dare-share/`)

| File | Contents | Approx. lines |
|---|---|---|
| `feature.ts` | `defineFeature({ id: 'party-dare-share', title: 'Dare or Share', tagline: 'A share or a dare, with free passes', icon: '🎲', needsPartner: true, load: () => import('./App') })` | 15 |
| `App.tsx` | `PartyProviders`, entry check, routes | 60 |
| `game.ts` | types, constants, `game`, `applyMove`, `cleanText` | 170 |
| `decks.ts` | payload types, the two `defineDeck` calls, mood groups | 70 |
| `deal.ts` | `dealFilter`, `drawCard`, `completionOptions`, otter weights | 130 |
| `textCheck.ts` | `checkText`, emoji and word counting, hints | 80 |
| `view.ts` | `isWrapped`, `viewOf`, `rewardTier`, `summaryLines`, list grouping for the lobby | 110 |
| `matchApi.ts` | **the only file importing `@/core/match`**: `useDsMatches()` → `{ loading, matches, create(opts) }`, `useDsMatch(id)` → `{ loading, match, mySeat, myTurn, play(move), callOff() }` over the kit's `useMatches`, `useMatch` and `matchActions(game)` | 60 |
| `store.ts` | drafts, signals, extras hooks and writers; `wrap`, `settlePass`, `housekeeping`, `finishGame` | 190 |
| `live.ts` | channel hint send and receive | 35 |
| `lines.ts` | host lines | 45 |
| `screens/Lobby.tsx`, `NewGameSheet.tsx` | 3.1, 3.2 | 210 |
| `screens/Turn.tsx` | shell, choose view, review block, waiting view, auto-send | 220 |
| `screens/CardInHand.tsx` | card, completion controls, photo picker | 180 |
| `screens/Summary.tsx` | 3.8, photo dialog | 120 |
| `screens/Bottles.tsx`, `screens/Launched.tsx`, `screens/sheets.tsx` | 3.9, 3.11, 3.10 + Decks + Comfort | 150 |
| `content/*.ts` | five pack files | data |
| `*.test.ts`, `content.test.ts`, `e2e.play.mjs`, `README.md` | | |

### 11.3 Pure logic that needs unit tests

- `applyMove` and `cleanText`: every rule and message in 4.3; log trimming; cap; determinism (same inputs →
  same state; never mutates its input).
- `dealFilter`: the table in 4.4 row by row (packs for each kind × noProps × warmOn; moods; depth ramp;
  `have` when quiet; one-phone `include`; launch filter precedence).
- `completionOptions`: every row of 4.6, including the quiet fallback.
- `checkText`: the hint table; code-point and grapheme counting; diacritics in `avoids`.
- `viewOf` and `isWrapped`: every branch in 4.14, including a stale draft and an abandoned game with turns.
- `rewardTier` (0, 1, 2, 5, 6, 40 cards) and `summaryLines` (singular and zero parts).
- Otter weights after 0, 1 and 2 same-kind turns.
- `drawCard` with a fake deck handle: the fallback ladder, the own-bottle rule, `skip` called on pass and
  not on retire.
- `settlePass` planning as a pure function `settlePlan(matches, signals, receipts, me, now)` → list of
  actions.
- Content tests from 6.5.

### 11.4 Kit assumptions, fallbacks and requests

The spec writer could not file request documents; the builder should raise these with the owners and use
the fallback meanwhile.

| # | To | Wanted | Fallback used in this spec |
|---|---|---|---|
| 1 | `party-deck-kit` | `DealFilter.include.custom: 'partner'` (deal only bottles written by the other member), so a bottle is never unsealed by its own author's deal | 4.4 step 3: skip my own bottle and deal again without bottles |
| 2 | Match kit | A way for the seat that is not to move to finish a co-op game with its result, also offline (`rewards`, `feed` and `stats` switches exist) | the `signals` document and the settle pass (4.7, 4.11) |
| 3 | `party-play-kit` | Catalog row for this game: embed default rounds 6, where a round is one card | `LAUNCH_CARDS = 6` when a launch gives no `rounds`; a given `rounds` is honoured as cards |

Other assumptions: `custom.rate` is "one bottle per N cards on average" (deck-kit 4.5), so `rate: 5`;
`deck.skip`, `useResolved`, `bottleSlot`, `useFinishReceipt`, `leaveTo`,
`usePartyEntry` and `giveStamp`'s `roundKey` exist as in the kit specs. Where a kit's shipped `index`
differs from its spec, the shipped code wins; note the difference in the README.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| A pass leaks (a count, a channel message, a visible card change) | Single write path for drafts (private, replace-in-place); channel hint sent once per turn; acceptance item 5 compares documents with and without passes. |
| Warm leaks through a one-sided switch or a notice | Only `heatCap` is read; Warm files load only through `PackDef.load`; quiet is fixed at creation; all notices are the kit's generic ones; acceptance items 11 and 12. |
| Match kit pays or posts on its own | `rewards`, `feed` and `stats` are `false`, asserted by a test on the game definition. |
| A wrapped game lingers as "your turn" for the partner | Settle pass on every open; lists use `isWrapped`, not the kit status. |
| Photo blobs outlive their game | Housekeeping by age and by rank (4.11), run before the kit prunes match documents. |
| Dares that exclude someone | Writing rules 6.3, `alt` on every movement dare, deck-kit leave-outs, content tests. |
| Two decks give a bottle too often | Each deck mixes at about 1 in 5 independently, so the overall rate stays about 1 in 5. |

### 11.6 v1 and later

**v1:** two-phone turns on the Match kit with lazy creation; Share / Dare / otter's choice; Tonight, energy
and no-props filters; free untraceable passes; all six completion types with text checks and photos; bottles
for both decks with signature after completion; stamps; "That's enough" from either side with the settle
pass; up to three concurrent games; Warm tier (gate, separate files, per-game rest, quiet); launch from
Moonpath with a six-card cap; rewards, stats and housekeeping as specified; 200 shares, 200
dares, 60 Warm cards.

**Later:** one-phone mode (4.13); a Hot pack (the switch already exists in deck-kit); timed dares with a relaxed-timer setting; a
gallery of dare photos and "keep this photo" as a keepsake; themed and seasonal packs; a home-screen widget
("Your card in Dare or Share"); dares that dress up your otter once the Cove exposes a safe hook; re-asking
old shares a season later; a "last card" wrap that lets the active partner finish the card in hand; bottle
fields for a custom text check or an "apart only" tag.

---

## Changes (critic pass, after the kits shipped)

1. `game`: `rewards: false, feed: false, stats: false` replace the zeroed payouts and the unreachable `minMoves`.
   `stats: false` matters: `finishPlay` already records the play, so without it a game counts twice.
2. `warm` and `cap` live in `DsState` from `setup`; the rules read only the state.
3. A game without a card is put away with the Match kit's `callOff()`, not `resign`.
4. `rewardDeckComplete` is never called: the deck kit pays and posts a completed deck itself.
5. One-phone mode is out of v1 (play-kit `FLAGS.onePhone` is off): no control, no copy, `/one` redirects. A
   `dealFilter` that already takes `onePhone` can keep the parameter.
