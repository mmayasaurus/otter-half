# Driftwood Tales — `party-tales`

Kind: feature · Size: L · Priority: 2 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-tales` · Folder: `src/features/party-tales/` · Domain overview: `docs/specs/party/_overview.md`

Two-player models used (overview 3.4): **S** sealed pair (every vote and every split scene is one sealed step)
and **L** live (reading together by lantern, a realtime page-turn sync). Where this file and a kit's own spec
disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section 11.5 lists every
kit assumption with its fallback.

Words used throughout:

| Word | Meaning |
|---|---|
| **tale** | One story: a small graph of scenes in one data file. |
| **page** | One scene (one node of the graph), shown one at a time. |
| **fork** | A page that ends in a choice. Both partners vote in secret. |
| **split scene** | A page where each partner reads a different half. |
| **stop** | A fork or a split scene: a page the tale cannot leave until both partners have sealed something. |
| **stretch** | The pages between two stops. |
| **slot** | The number of a stop along the path actually walked: 0, 1, 2 … It is the play-kit step index. |
| **seat** | `'a'` or `'b'`: which half of a split scene a reader gets. |
| **the tide** | The tie-break token. It sits with one seat and passes over each time it is used. |

Everything here is original: titles, plots, characters, rules presentation, copy and art direction. In copy the
game is always "Driftwood Tales" or "a tale", never "Driftwood" alone (that is the title of `us-memories`).

---

## 1. Summary and fantasy

Two otters share one book and argue about it. Driftwood Tales are ten-to-fifteen-minute stories for the two of
you: you read the same pages, and at every fork you each vote in secret on what "you two" do next. Agree and
the tale carries on in sync. Disagree and it may find a third way that neither of you chose, or the tide
settles it, this time for one of you and next time for the other. Now and then a page splits: you saw the
footprints, your partner heard the voice, and nobody gets further until you have told each other.

**The first thirty seconds.** Tap a cover, read two short pages that already have a joke in them, and make one
choice that sounds small and is not. There is nothing to set up and no rule to learn before the first vote.

**After a month.** Every tale has 3 to 5 endings; some streams open only when you *disagree*; the second time
round you get the other half of each split scene; and the endings you found sit on a shelf with their silly
titles. The fun is not the plot. It is finding out that your partner would, without hesitation, steal the boat.

Tales are short, self-contained and stat-free. Nothing is collected in them, nobody levels up, nothing carries
over but the endings. The long campaign belongs to the Adventure pillar.

---

## 2. Modes and two-player model

| Mode | Model | What it is | Stored in |
|---|---|---|---|
| **Together, any time** (`session.mode = 'read'`) | S | Each reads to the next stop and seals; the tale moves on when both have. Hours or days apart. | play-kit session |
| **By lantern** | L, on top of the above | Both are on the same tale now. Pages turn only when both have tapped. | same session plus a channel |
| **With Barnacle** (solo) | none | I read, Barnacle (the house otter) casts the second vote. | my private documents |

Reading by lantern is **not a separate mode of the session**. Any open tale can be read by lantern whenever both
phones are on it, and goes back to "any time" the moment one leaves. No conversion, no lost place.

Co-op only. There is no score, no winner and no per-partner tally. One-phone pace is not offered (secret votes
and split scenes need two screens).

### 2.1 What each partner sees, any time

A starts "The Midnight Marmalade" while B is offline.

| Moment | A's phone | B's phone |
|---|---|---|
| A starts | Reads pages 1 and 2 at their own pace; page 2 is a fork. | offline |
| A votes and seals | "Sealed. The next page turns when both votes are in." with things to do (3.6). One `waiting` notice goes out. | offline |
| B opens the app | — | Inbox and lobby: a sealed vote in The Midnight Marmalade. B reads pages 1 and 2, votes. |
| B seals | If A is on the page, both votes pop. Otherwise the tale is in A's lobby as "New pages for you". One `reveal` notice, if A is not in the game. | Both votes pop within about a second. **B reads straight on** to the next stop and seals there too. |
| A returns | A sees both votes pop, reads on, finds B's sealed vote already at the next stop, votes, sees *that* pop too, reads on, and leaves a vote at the stop after. | nothing until A is done |

This leapfrog is the point of the async design: every visit after the first covers **two** stretches. A tale of
seven stops takes about four visits each, a pleasant bedtime story over two or three evenings.

### 2.2 What each partner sees, by lantern

| Moment | Both phones |
|---|---|
| Both have the tale open | A lantern banner: "Sam has this tale open too. Read it by lantern?" with "Light it". |
| Both tap it | Both jump to the earlier of the two places and the lantern lights in the header. |
| On a page | A small tag says who reads this page aloud. "Turn the page" fills half when one taps, and turns when both have. |
| At a fork | Each votes on their own screen. When the second vote lands, both pop at the same server instant. |
| At a split scene | "Your half is only on your phone." They talk. Each taps "I told them". |
| One leaves or loses signal | Within 12 seconds the lantern goes out quietly: "Reading at your own pace now." Everything carries on as 2.1. |

### 2.3 When the partner is away

At least four things to do, always: read to the next stop and seal it · start another tale (up to 3 open at
once) · read one with Barnacle · reread a finished book or browse the endings shelf. Nothing says the partner
has not voted or read; copy only says what is ready for *me*.

**Offline:** tales are bundled, so reading, voting and starting a tale all work. A vote sealed offline says
"Sealed on this phone. It will float off when you are back online."

**Not paired yet** (`usePartner() === null`): reading with Barnacle works fully; "Read together" is wrapped in
`PartnerGate`.

---

## 3. Screens and flows

`App.tsx` wraps everything in `<PartyProviders moduleId="party-tales">`, calls `usePartyEntry()` before routing,
and mounts these routes (paths inside the feature):

| Route | Screen |
|---|---|
| `/` | Lobby |
| `/tale/:taleId` | Tale page: cover, start buttons, endings, path map |
| `/s/:sessionId` | Reader, for two |
| `/solo/:runId` | Reader, with Barnacle |
| `/endings` | Endings shelf |
| `/ending/:key` | One ending; `key` is `<taleId>.<endingId>` |
| `/book/:runId` | A finished tale as a book |
| `/go/:blob` | Quick start and Moonpath launch (4.10) |

### 3.1 Lobby (`/`)

`Screen title="Driftwood Tales"`. Top to bottom:

1. **Host line**: `HostLine text={barnacle.line('welcome', day.today())}`.
2. **Open tales** (hidden when none): one card per open session (order and wording 4.8): cover thumbnail,
   title, one status line, and a bubble (`SealedBubble size="sm"`). Tap opens `/s/:id`. A `Menu` on the card
   offers "Put it back on the shelf" (4.9).
3. **Tonight's shelf**: a vertical list of `TaleCard`s for every tale that resolves (4.7). Each shows cover
   art, title, blurb, "about 12 minutes", its first mood, `DepthBadge`, and a row of ending pips (filled =
   found together, outlined = not yet) with the text "2 of 4 endings". Tap opens `/tale/:id`.
   Order: `suggestOrder` (4.7); the first card is larger and carries "Pick this one tonight".
4. **Endings shelf** teaser: the three newest endings as `KeepsakeTile`s and "See the shelf". Empty: "No
   endings yet. Every tale has a few."
5. **How it works** in the header menu: a `Sheet` with five lines (6.6).

The screen **never states how many tales exist** or how many are hidden: a fence or heat cap may be hiding one
and the count would show it.

States: *loading* — two skeleton cards while `useResolved` is `loading`; *error* — "The shelf is stuck. Give it
another tug." with a retry button (`useDeck(taleDeck).retry()`); *three tales open* — the start button on every
tale page becomes a `WaitingPanel` (3.2); *nothing resolves* — "These tales are resting. Try again another
evening." and the endings shelf stays usable.

### 3.2 Tale page (`/tale/:taleId`)

Full-width cover, title, blurb, "about 12 minutes · Cozy · Splash", an optional small `note` ("A friendly ghost.
Nobody comes to harm."), and `CardMenu` for `taleDeck` in the header (heart, save, not for us).

- **Primary** "Read together" (in `PartnerGate`). If this tale already has an open session the button is
  "Carry on" and opens it.
- **Secondary** "Read with Barnacle". If the couple has never finished this tale together, a `Dialog` first:
  "You two haven't read this one yet. Keep it for the two of you, or read it now?" with "Keep it" and "Read it
  now". No wording implies the partner would mind.
- With three tales open, "Read together" is replaced by `WaitingPanel headline="Three tales are open already."`
  and actions "Open one of them", "Read with Barnacle".
- **Endings**: a row of tiles, found ones with glyph and title, others as a blank shell labelled "Not found
  yet". A second, smaller row "Found with Barnacle" shows my own solo endings, labelled "Only you see these".
- **Path map** (3.9) once the tale has been finished together at least once. Before that: "The map draws
  itself as you go."
- Unknown id or a resting tale: "This tale is resting. On to another." with a button to the lobby. A `stale`
  id: "This tale arrives with the next app update."

### 3.3 Reader: an ordinary page (`/s/:id`)

`SessionShell title={tale.title}` without `step`/`steps` (the number of stops ahead is unknown and is part of the
surprise). `partnerState` from `usePartnerState(sessionId, openSlot)`. The `menu` slot holds the lantern button,
"Story so far", text size, and "Put it back on the shelf".

Body, top to bottom: the **air band** (a 72 px strip of sky and water, 8), the paragraphs in `font-display` at
the chosen text size with a maximum measure of 34 characters × 1.6 line height, and, by lantern, the read-aloud
tag. Under the header a 3 px **tideline** fills from left to right:
`p / (p + longestRemaining(node))`. It has no number; its accessible label is "Near the start", "In the middle"
or "Near the end" (thirds).

Footer: one full-width button **"Turn the page"**. On a page this couple has read in an earlier run there is also
a ghost button **"We know this bit"** which jumps to the next page not read before, or the next stop, whichever
comes first. Tapping text does nothing (accidental turns are worse than an extra tap). There is no back: **"Story
so far"** opens a `Sheet` with every earlier page of this run, each fork's outcome and each split line, so
looking back never moves anybody's place.

### 3.4 Reader: a fork

The page text, then:

- Eyebrow "What do you two do?"
- `ChoiceRow layout="stack"` with the 2 or 3 choices.
- A ghost button "Happy either way" (`v: 'easy'`): a real option, never framed as a skip.
- The tide line: "If you split, the tide is with Sam." or "… with you." It is shown at **every** fork, including
  those with a third way, so it never gives away that one exists.
- Footer: `SealButton` (`ready` when something is chosen; `labels.seal = "Seal my vote"`).

After sealing: `SealedBubble` (`bubbleState(true, partnerSealed)`), "Change my vote" while `canUnseal`, and the
`WaitingPanel` (3.6).

### 3.5 Reader: the vote reveal

When the slot is revealed and I have not seen it (`slot >= place.shown`), the choices are replaced by
`RevealStage`:

- `left` / `right`: the two picked labels as chips, or "Happy either way". `layout="stack"`.
- `answers`: the same two strings (never `null`).
- `verdict`: `twin` for `sync`, `split` for `compromise` and `tide`, `none` for `easy` and `drift`.
- `caption`: from the outcome table in 6.6.
- `delayMs = popDelay(max(sealedAt), now())` when both are present, otherwise the default.

After `onDone` the outcome strip stays ("In sync: open the pantry") and the footer becomes **"Read on"**. If the
reader closes the app before `onDone`, the reveal plays again next time, on that phone only.

### 3.6 Waiting at a stop

Under the sealed bubble: `WaitingPanel headline="Sealed. The next page turns when both votes are in."` with, in
this order, whichever apply (at least two always do): "Start another tale" (hint "Up to three open at once";
hidden at three) · "Read one with Barnacle" · "Reread the story so far" · "Browse the endings". A `HostLine`
shows `barnacle.line('waiting', seed + ':' + slot)`. By lantern the panel is hidden while the partner is present;
the partner's otter thinks instead.

### 3.7 Reader: a split scene

- The shared lead-in paragraph.
- A card with a torn left or right edge (seat `a` or `b`), eyebrow "Only on your phone", and my half.
- "Tell Sam what you saw" with three ways, all one tap from done:
  1. **"I told them"** — for the same room or a call.
  2. **Two ready-made lines** (the tale's `gists`): one plain, one dramatic, shown as quote chips.
  3. **"Write your own"** — a `TextField`, up to 140 characters.
- Footer: `SealButton` with `labels.seal = "Pass it on"`.

Reveal: `RevealStage layout="stack" verdict="none"`, `left` what I passed on, `right` what the partner passed on.
For "I told them" the panel reads "Told you out loud" (mine: "You told them"). Then "Read on". Partner halves are
**never** shown in the reader, not even afterwards; they appear in the book at the end (3.10).

### 3.8 Reader: an ending

The last page has no choices. After its text and a 600 ms pause the ending plate rises: glyph, "An ending", the
title in `font-display`, its one-line epitaph. The finish sequence (4.6) runs once per phone. Then:

- `SummaryCard title={ending.title}` with `lines`: "Ending 2 of 4 in The Midnight Marmalade" (or "You've been here
  before. Still good."), the **how-you-got-here** line (6.6), and `rewards` from `useFinishReceipt`.
- `FollowUp text={ending.ask}` with "Tell me later" → `useStoryQueue().add(ending.ask, { moduleId:
  'party-tales' })`, and "We're talking" → `TalkingOverlay`.
- `primary`: "Read what Sam saw" → `/book/:runId` (label "Read it as a book" when the path had no split scene;
  "Back to Moonpath" when launched, with the book as `secondary`). `secondary`: "Back to the shelf".
- The path map with this run's stream drawing itself in.

### 3.9 Path map (`PathMap`)

An SVG chart, full width, of the tale **reduced to its start, stops and endings** (ordinary pages are folded into
the lines). Followed streams are solid; the others are faint dotted lines leading to faint pebbles; found
endings show their glyph and title; the rest are blank shells marked "?". Untaken choices are never labelled and
nothing can be tapped open. Two hints appear under the map when true: "There's a stream here you only find by
disagreeing." (an unvisited third way leaves a visited fork) and "Every ending found. The tide can rest."

### 3.10 The book (`/book/:runId`)

`ReadAloudBook` over a finished run, for the two of you or solo. Pages in order: each page's text; for a split
scene the lead-in, then **both halves** on their own pages with `by` set to whoever saw it; after a fork a short
page such as "So you two opened the pantry."; last the ending with its epitaph. This is where each finally reads
what the other saw. `onClose` goes back; `onSave` is not passed (the ending is already kept).

### 3.11 Endings shelf (`/endings`, `/ending/:key`)

Grouped by tale, newest first: `KeepsakeTile kind="ending"` with title, tale title, and `isNew` until I have
opened it. A segmented control "Ours" / "Mine with Barnacle". The ending screen shows glyph, title, epitaph, the
date first found, "Read the book" for each run that reached it (newest first, at most 10), and "Read this tale
again". Endings of a tale that is resting are left out silently; opening one by link shows the resting line from
3.2. Empty: `EmptyState` "No endings yet" · "Every tale has a few. Go and find a silly one."

### 3.12 Solo reader (`/solo/:runId`)

The same screens with Barnacle as the partner: `Who = { id: 'barnacle', name: 'Barnacle', color: '#7C8F95' }`.
Barnacle's vote is ready at once, so sealing goes straight to the reveal. At a split scene Barnacle passes on the
dramatic line of the other half. No session, no notices, no lantern. The ending screen says "Found with
Barnacle" and the tile goes to my own shelf.

### 3.13 Error and edge states in the reader

| State | Screen |
|---|---|
| Session `loading` or tale file loading | Cover and skeleton paragraphs |
| Tale file fails to import | "This page is stuck together." Retry button |
| Tale `resting` (fence, heat cap or "not for us" since it began) | "This tale is resting. On to another." No title, no text, no reason. Lobby button. Its card disappears from the lobby. |
| Session `missing`, but a run with this id exists | Redirect (replace) to `/book/:id` |
| Session `missing`, `archived`, or put back | "This one is back on the shelf. Start it afresh any time." Buttons to the tale page and the lobby |

---

## 4. Rules and mechanics

All of this section is pure code in `logic/` with unit tests, except where a write is named.

### 4.1 Tale format

```ts
export type ChoiceId = 'a' | 'b' | 'c';
export type Seat = 'a' | 'b';
export type Air = 'day' | 'dusk' | 'night' | 'storm' | 'indoors' | 'dream';

export interface Tale {
  id: string;                    // = card id, 'tale-0001'
  rev: number;                   // wording fixes only; see below
  start: string;
  nodes: TaleNode[];
}
export interface TaleNode {
  id: string;                    // /^[a-z][a-z0-9-]{0,23}$/
  text: string[];                // 1-3 paragraphs, at most 90 words together
  air?: Air;                     // carries on from the previous page when absent
  // exactly one of next | choices | ending
  next?: string;                 // an ordinary page, or a split scene
  split?: { a: Half; b: Half };  // only together with next
  choices?: Choice[];            // 2 or 3: a fork
  compromise?: { to: string; line: string };     // only on a fork with exactly 2 choices; line <= 80 chars
  ending?: { id: string; title: string; tone: Tone; glyph: string; line: string; ask: string };
}
export interface Half { text: string; gists: [plain: string, dramatic: string] }   // 20-70 words; <= 80 chars each
export interface Choice { id: ChoiceId; label: string; to: string; did: string }
// label: 3-48 chars, what you would do ("Open the pantry"); did: past tense for the book ("opened the pantry")
export type Tone = 'cozy' | 'triumphant' | 'bittersweet' | 'absurd' | 'spooky-sweet' | 'quiet';
```

`next` and `did` are additions to the architect's sketch. Text may contain `{a}` and `{b}`, replaced at render by
the name of the reader in that seat (`{a}'s` works). No other markup.

**Stability.** Ids and structure of a shipped tale never change. A wording fix bumps `rev`. A structural change
ships as a new tale id and the old card gets `retired: true`, so a tale in progress can always be walked.

### 4.2 Votes and split answers

```ts
export type StopAnswer =
  | { n: string; v: ChoiceId | 'easy' }                          // fork
  | { n: string; s: 'told' } | { n: string; s: 0 | 1 }           // split: said aloud, or a ready-made line
  | { n: string; s: 'say'; text: string };                       // split: my own line, trimmed, 1-140 chars
```

`n` is the node id the answer belongs to. Sealed with `useSealedStep<StopAnswer>(sessionId, slot).seal(answer)`.
The feature never seals `null`. When reading, a `null` answer, a mismatched `n` or an unknown choice id counts as
`'easy'` at a fork and `'told'` at a split scene (defensive; it cannot happen with stable tales).

### 4.3 Resolving a fork

`resolveFork(node, va, vb, tide, seed, slot)` returns `{ how, to, pick?, tideAfter }`. First match wins:

| # | Votes | `how` | Goes to | Tide afterwards |
|---|---|---|---|---|
| 1 | same choice | `sync` | that choice | unchanged |
| 2 | one choice, one "easy" | `easy` | the choice | unchanged |
| 3 | both "easy" | `drift` | `seeded(seed + ':' + slot).int(0, n-1)`-th choice | unchanged |
| 4 | different, node has `compromise` | `compromise` | `compromise.to` (no `pick`) | unchanged |
| 5 | different, no compromise | `tide` | the choice of the seat holding the tide | **passes to the other seat** |

`seed` is `session.seed` and `seeded` comes from play-kit, so both phones agree without another message. A
split scene always goes to `next` and never touches the tide.

### 4.4 Walking a tale

`walk(tale, firstTide, answers)`, where `answers[slot] = { a, b }` holds only **revealed** stops, returns:

```ts
interface Walk {
  path: string[];                // node ids from start up to the open stop or the ending; path[p] is page p
  stops: { slot: number; page: number; kind: 'fork' | 'split'; how?: How; pick?: ChoiceId }[];   // resolved
  open?: { slot: number; page: number; kind: 'fork' | 'split' };                                  // awaiting votes
  ending?: string;               // ending id once reached
  tide: Seat;                    // who holds it now
}
```

Start at `tale.start` with slot 0. Append the node. Ending → stop. Fork or split → if `answers[slot]` exists
resolve it, increase the slot, go on; otherwise it is `open` and the walk stops. Else follow `next`. A guard
throws after 60 nodes. The walk is recomputed from documents on every render (memoised on the revealed steps);
the path itself is never stored while a tale is open, so two phones cannot disagree about where the story is.

### 4.5 Place, and when a stop counts as watched

My place is `{ p, shown }`: `p` is my page index, `shown` is how many stops' reveals I have seen. Stored in my
private `places` document so a reload, another device or a week's pause resumes on the same page.

- `p` only grows. It is clamped to `path.length - 1`.
- From page `p` I may go to `p + 1` when `path[p]` is an ordinary page, or a stop that is revealed and whose slot
  is `< shown`.
- `shown` becomes `slot + 1` in that reveal's `onDone`.
- `skipTo(p)` ("We know this bit") = the smallest `q > p` where `path[q]` is a stop, an ending, or a node not in
  `readBefore`; `readBefore` is every node of every finished run of this tale by the two of us (solo: my own
  solo runs).

**`markWatched(slot)` is called late on purpose**: only when I *arrive* at the next stop's page, or, for the last
stop, after my finish sequence has run. Until then play-kit keeps the session in my `toReveal` list, so the
lobby and the Sandbar both show "new pages for you" for exactly as long as there are unread pages.

### 4.6 Reaching an ending

Runs on each phone when that phone's reader arrives at the ending page. Every write is idempotent, so running
it twice, or on both phones at once, is harmless. In this order:

1. If `party-tales.runs/<sessionId>` does not exist, write it (5.2).
2. `isNew` = among all runs with this tale and ending, the one with the smallest `(at, id)` is this one.
3. If `isNew`: `saveKeepsake({ moduleId, kind: 'ending', title: ending.title, by: [aId, bId], preview: { text:
   ending.line, glyph: ending.glyph }, link: link('party-tales', '/ending/' + key) }, { id: 'tale.' + key,
   announce: false })`.
4. `finishPlay(session, input)` with the values in 7.1.
5. `markWatched()` for every revealed step.

If I close the app before step 4, the session stays in `toReveal` and the sequence runs on the next visit.

Solo: write `endingId` and `at` into the run document, then `finishPlay({ id: 'solo.' + runId, moduleId:
'party-tales' }, …)` with only me as participant. No keepsake: solo endings live on my own shelf.

### 4.7 Which tales are on the shelf, and in what order

Each tale is one card of a deck-kit deck, `party-tales.stories` (one `core` pack, `ceremony: false`, no
`custom`). The deck is used for tags, comfort and marks, **not for dealing**: `deal()` is never called.

`useResolved(taleDeck, ALL_TALE_IDS)` gives the shelf. Cards that come back `resting` are dropped without a trace.
This applies fences, the heat cap and "not for us" live on both phones. The same call guards the reader, the
ending screen and the book.

`suggestOrder(cards, ctx)` sorts by, in turn: never finished together first · shares a mood with Tonight's mood
chip (only if set) · hearted by both · more endings still to find · least recently finished · `hash32(day +
cardId)`. `suggestTale` = the first card in that order that has no open session and passes the optional
`DealFilter` (`depth`, `moods`, `minutesMax`, compared as deck-kit's `eligible` does); if none passes, retry
without `moods` and `minutesMax`; `depth` is never relaxed. May return `null`.

### 4.8 Open tales

An **open tale** is a session of this module with status `collecting` or `revealed`, or with unwatched revealed
steps, that was not put back (4.9) and whose tale is not resting. At most **three** sessions may be collecting
for the couple (`MAX_OPEN = 3`, both partners' together); this keeps `canBank` true as well.

| Lobby status (first match) | Condition | Line | Bubble |
|---|---|---|---|
| `last` | in `toReveal`, session finished | "The last pages are in." | `both` |
| `new` | in `toReveal` | "New pages for you." | `both` |
| `vote` | in `forMe` | "A sealed vote is floating. Add yours." | `theirs` |
| `carry` | `resumable`, or no stop sealed yet | "Carry on reading." | `empty` |
| `asleep` | `mineWaiting` | "Your vote is in. The tale is napping." | `mine` |

Order: rows as in the table, then `updatedAt` ascending.

**One session per tale.** "Read together" opens the existing session if there is one. If both partners start the
same tale at the same time (offline), `canonicalSession` keeps the one with more sealed steps, ties by smaller
id; the other is hidden, and its creator's phone calls `withdraw()` on it once, ignoring a `too-late` rejection.

### 4.9 Starting, and putting a tale back

**Start** (only the starter's phone):

1. Load the tale's card (its `maxStops` is in the metadata; 6.1).
2. Seats: find the newest run of this tale by the two of us. If there is one, I take the seat I did **not** have
   then, so each reads the other half of every split scene. Otherwise my seat is `'a'` if `hash32(seed)` is even,
   else `'b'`. Store `creatorSeat`.
3. Tide: from the newest run of **any** tale, `tideNext` (a member id) mapped to that member's seat. No runs: seat
   `'a'`. The tide carries from tale to tale, so it stays fair over months.
4. `createSession({ moduleId: 'party-tales', mode: 'read', pace: 'async', reveal: 'per-step', autoNotify: false,
   seed, quiet: isQuietContent([card]), config: { taleId, rev, creatorSeat, tide }, steps: [0 … maxStops-1] })`.
   Then `nav.go('/s/' + id)`.

`steps` are plain slot numbers: play-kit steps are fixed at creation but the path is not, so the session reserves
one slot for each stop of the longest path and a shorter path leaves the rest unused. For that reason the reader
**does not use `cursor`** from `useSession`; it derives everything from `walk` and `place`.

**Put it back on the shelf** (either partner, from the lobby card or the reader menu): `confirmDialog` "Put this
tale back? Your place in it goes too. You can start it afresh any time." Then: `withdraw()` if I created it and
the partner has sealed nothing; otherwise `finishPlay({ ...session, quiet: true }, { tier: 'none', outcome: { kind: 'shared' },
participants: [me.id], feed: null, summary: { left: true } })`. A session with `summary.left` is not an open tale
on either phone. The other partner is not told who did it or notified. No run is written. `quiet: true` keeps play-kit's
"tried it for the first time" line out of the feed. Because a finished session with unwatched pages stays in
`toReveal`, and so on the Sandbar, each phone calls `markWatched()` on every session with `summary.left` when the
lobby mounts, and `/s/:id` of such a session does the same and then goes to the lobby with the toast "That tale is
back on the shelf."

Tales untouched for 30 days are archived by play-kit and vanish from the lobby silently.

### 4.10 Quick start and Moonpath

| Entry | Behaviour |
|---|---|
| `mode: 'scene'` (the sixty-second door: one stretch and one vote, about a minute) | Open the first open tale whose status is `last`, `new`, `vote` or `carry`. Otherwise start `suggestTale()`. Not paired: start it solo. Three tales asleep, or nothing to suggest: go to the lobby. |
| `mode: 'read'` or unknown, no launch | Lobby |
| a full launch (Moonpath) | `ensureHandoffSession(launch, make)`; `make` picks `suggestTale(launch.filter)` and builds 4.9 with `pace: 'live'`. Both phones open the reader with the lantern already offered from both sides. `rounds` is ignored: a stage is one tale. |

`make` with no tale to suggest throws; the screen then offers "Skip this one" → `leaveTo(launch.returnTo)`.
A launched tale shows "Keep it for later" in the reader menu: it calls `leaveTo(returnTo)` without finishing and
the tale stays open in the lobby. At the ending, "Back to Moonpath" is offered only if the session is less than
6 hours old; after that the ordinary buttons are shown.

### 4.11 Reading by lantern

State per phone: `{ on, p, ready }`. Each phone sends its own state on channel `party-tales.lantern` on every
change, in reply to a query, and every 5 seconds while `on` (5.4). The partner's lantern is **on** if their last
message for this session said so and is under 12 seconds old.

| Mine | Theirs | Shown |
|---|---|---|
| off | off | nothing, or the invitation if `usePresence().state['party-tales.sid'] === sessionId` (5.4) |
| on | off | "Lantern's lit. Reading ahead is fine too." I read at my own pace. |
| off | on | "Sam lit a lantern. Read this one together?" with one button |
| on | on | **lit** |

When both become on, each phone sets its live page to `min(mine.p, theirs.p)`. The stored `place.p` is not
lowered. While lit, tapping "Turn the page", "Read on" or "We know this bit" sets `ready` for my current page
(tapping again takes it back), and the pure function `lanternStep(mine, theirs)` decides:

- `theirs.p === mine.p`, both ready → advance;
- `theirs.p > mine.p`, mine ready → advance (their turn arrived first);
- `theirs.p < mine.p` → stay; they catch up from my state;
- otherwise stay.

Advancing means `p + 1` and `ready = false`. "We know this bit" is applied page by page through the same rule: it
sends `skip: q`; both skipping advances to the smaller `q`; one skip and one plain turn is a plain turn. There
is no host. Repeated or lost messages converge because each message carries the full state. A page is never
taken past what the documents allow (4.5), so if the vote documents lag the channel, the phone simply waits.

Leaving the screen, switching the lantern off, or 12 seconds of silence puts it out: stay on the current page, a
pending `ready` turns the page at once, and a toast says "Reading at your own pace now."

**Read-aloud tag:** page `p` even → seat `a` reads, odd → seat `b`. Shown only while lit and only if the shared
setting `party-tales.readAloud` is on (default on). Never on a split half.

### 4.12 Barnacle's vote

`barnacle.pick(seed + ':' + slot, choices.map((c) => c.id))`. Barnacle never votes "easy". My seat is `'a'` in my
first solo run of a tale and alternates after that; the tide starts with me. One open solo run per tale; starting
again opens it. "Start afresh" on the tale page's menu deletes it.

### 4.13 Validator

`validateTale(tale, limits = LIMITS): Issue[]`, run on every tale in a test. All are errors.

| Code | Rule |
|---|---|
| `id` | Node ids unique and well formed; `start` and every target exist. |
| `shape` | Exactly one of `next`, `choices`, `ending`; `split` only with `next`; `compromise` only with exactly 2 choices; choice ids are `a`, `b`, (`c`) in order. |
| `cycle` | The graph has no cycle. (A time loop is told with fresh scenes, not with a real loop.) |
| `reach` | Every node is reachable from `start`; every node reaches an ending. |
| `size` | 25–40 nodes; 3–5 endings with unique ids. |
| `path` | On **every** path: 11–18 pages, 4–7 forks, 1–2 split scenes, 700–1,400 words (one half counted per split). Computed as min and max by dynamic programming. |
| `fork` | No target of a fork (including the third way) is reachable from another target of the same fork. So every option has at least one scene of its own, and every fork has at least two reachable outcomes. |
| `stakes` | On every path at least one fork whose options lead to different sets of endings. |
| `third-way` | At least 2 forks have a compromise and at least 2 do not. |
| `split` | The first stop after a split scene is a fork, at most 2 pages later. |
| `text` | Page 15–90 words (split lead-in 8–50), at most 3 paragraphs; half 20–70 words; all character limits in 4.1; ending title 3–32, `line` at most 120, `ask` at most 90. |
| `token` | Only `{a}` and `{b}` in braces. |
| `meta` | The card's `maxStops`, `endings` count and `words` range equal the computed values. |

A second test maps every paragraph, half and label to a card and runs `lintDeck` with `maxLen: 700`, expecting no
errors (this catches gendered words, near duplicates, stray spaces and banned phrases), and runs `checkCopy` on
every string.

---

## 5. Data model

### 5.1 In play-kit (written only through its functions)

- `party-play-kit.sessions`: one per open tale. `config: { taleId: string; rev: number; creatorSeat: Seat; tide:
  Seat }`, `steps: number[]`, `summary?: { taleId: string; endingId: string } | { left: true }`.
- `party-play-kit.entries`: sealed; one `Sealed<StopAnswer>` per member per slot. The partner can see that an
  entry exists, never its content, until both have sealed that slot.
- `party-play-kit.keepsakes`: `tale.<taleId>.<endingId>`.

`seatOf(memberId) = memberId === session.createdBy ? creatorSeat : other(creatorSeat)`.

### 5.2 `party-tales.runs` — shared, one per finished tale

Id: the session id. Play-kit prunes sessions after 45 days, so this is the permanent history.

```ts
interface Run {
  taleId: string; rev: number; endingId: string;
  a: string; b: string;                          // member ids by seat
  path: string[];                                // node ids
  stops: { n: string; how?: How; pick?: ChoiceId; a: StopAnswer; b: StopAnswer }[];
  tideNext: string;                              // member id
  at: number;                                    // now() on the first phone to finish
}
```

Written once by whichever phone gets there first (`db.get` check, then a plain `db.set`); both would write the
same content. About 1–2 KB. Never edited.

### 5.3 Private to each partner

```ts
// party-tales.places/<sessionId>.<memberId>        every write passes { private: true }
interface Place { sid: string; p: number; shown: number }

// party-tales.solo/<runId>                         every write passes { private: true }
interface SoloRun {
  taleId: string; rev: number; seat: Seat; seed: string;
  answers: StopAnswer[];                         // mine, by slot; Barnacle's are recomputed from the seed
  p: number; shown: number;
  endingId?: string; at?: number;
}
```

The partner can see neither how far I have read nor that I read a tale with Barnacle. "Opened this ending"
(`isNew`) is `useMySetting('party-tales.seenEndings', [])`.

Housekeeping on lobby mount: delete my `places` documents older than 45 days (`updatedAt`) whose session is gone.

### 5.4 Ephemeral: channel `party-tales.lantern`

```ts
type LanternMsg =
  | { t: 'l'; sid: string; on: boolean; p: number; ready: boolean; skip?: number }
  | { t: 'q'; sid: string };                     // sent when the reader opens; the other phone replies with 'l'
```

Nothing durable depends on it: with the channel dead the tale is simply read at each one's own pace.

While the reader is mounted it also publishes `setPresence({ 'party-tales.sid': sessionId })` and sets the key to
`null` on unmount. `usePresence().at` cannot be used for this: the shell publishes only the feature (`/f/party-tales`),
never the path inside it.

### 5.5 Write rules

| Write | Kind |
|---|---|
| Seal, unseal, withdraw, finish | play-kit (unseal and withdraw need the server; the rest are optimistic) |
| Place, solo run, run | plain optimistic writes |
| Compare-and-set in this module | none of its own: votes are sealed pairs and everything else is derived |

---

## 6. Content needed

Six tales in v1 (12 is comfortable), each its own lazily imported file `content/tales/<slug>.ts` exporting one
`Tale`, so tales can be written in parallel. About 2,600 words per tale.

### 6.1 Metadata (`content/index.ts`, small and eager)

`Card<{ text; title; slug; cover; note?; endings; maxStops; words }>`, where `text` is the blurb (at most 120
characters), plus the usual tags. All v1 tales are `heat: 0`, `depth` 1 or 2, `minutes: 10`, `setting:
'anywhere'`, no `needs`. `topics` covers anything on **any** path, since one fence hides the whole tale.

### 6.2 The six tales

| Id · title | Mood · depth · topics | Premise | Endings (title: how it lands) | Split scenes |
|---|---|---|---|---|
| `tale-0001` **The Midnight Marmalade** | cozy, playful · 1 | You two run a guesthouse. The night before the village fair, the prize marmalade walks out of a locked pantry. | *Toast for Everyone*: the thief is the oldest guest, who only wanted a taste of home · *A Sticky Alibi*: it was the house cat, and the house cat is unrepentant · *Second Place, Best Night*: you never find it and win with something worse · *The Jar Next Door*: your rival had been trying to return it all along | Footprints seen / a voice heard on the stairs |
| `tale-0002` **The Gull of Pier Nine** | silly, adventurous · 1 | A gull has stolen the harbour master's hat and, with it, legal control of the pier. | *Long Live the Gull* · *Hat Diplomacy* · *The Great Chip Amnesty* · *You Two, Harbour Masters* | The view from the roof / the view from under the boards |
| `tale-0003` **Table Four, Again** | dreamy, romantic · 2 | It is 4:10 in a small cafe. It has been 4:10 several times now, and only the two of you have noticed. | *4:11* · *The Regulars* (you decide to stay a while) · *Somebody Else's Tuesday* · *The Spoon Was Load-Bearing* | What changed on the left of the room / on the right |
| `tale-0004` **Vacancy at Number Nine** | silly, cozy · 1 · `loss` | Your new flat comes with a ghost who is a terrible landlord and a worse cook. Note: "A friendly ghost. Nobody comes to harm." | *Rent-Free* · *The Haunting Schedule* (on the fridge, with colours) · *One Last Dinner Party* · *Promoted to Poltergeist* | A letter in the wall / a tune in the pipes |
| `tale-0005` **The Velvet Sock Job** | playful, competitive · 1 | You two are otters. The museum has your grandmother's favourite sock behind glass. Tonight you are getting it back. | *Clean Getaway* · *Gift Shop* (you exit through it, for hours) · *The Curator Knew* · *Donated by the Family* | The guard's routine / the floor plan |
| `tale-0006` **Last Exit for Pancakes** | adventurous, nostalgic · 2 | A borrowed van, a paper map with a coffee stain, and a sign promising the best pancakes in the world, 200 miles the other way. | *Best in the World, Allegedly* · *The Coffee Stain Was a Lake* · *Home by the Long Way* · *We Live Here Now* | The front of the postcard / the back of it |

### 6.3 A shape that passes the validator

35 nodes, 4 endings, 72 paths, every path 14 pages with 5 forks and 1 or 2 split scenes (checked against the
`size`, `path`, `reach`, `fork` and `stakes` rules). Use it or vary it:

```
01 page → 02 FORK(03,04) · 03→05 · 04→05 · 05 SPLIT→06 · 06 FORK(07,08 | third way 09)
07→10 · 08→10 · 09→11 · 10 FORK(12,13) · 11 FORK(14,15) · 12→16 · 13→16 · 14→16 · 15→17
16 page → 18 · 17 SPLIT→19 · 18 FORK(20,21 | third way 22) · 19 FORK(23,24,25)
20→26 · 21→26 · 22→27 · 23→26 · 24→27 · 25→27 · 26 FORK(28,29) · 27 FORK(30,31)
28→ending 1 · 29→ending 2 · 30→ending 3 · 31→ending 4
```

Note what it does: early forks change the scene, not the destination, and in this shape endings 3 and 4 can only
be reached through a third way (09 or 22), so a couple who always agree will miss them. Use that in **at most two
of the six tales** (the path-map hint in 3.9 points to it); in the others every ending must also be reachable by
agreeing at every fork, for example by sending 13 to 17.

### 6.4 Original examples (from *The Midnight Marmalade*)

1. **An opening page** (`air: 'night'`): "It is ten to midnight and the guesthouse is asleep, except for the
   stairs, which never are. Tomorrow is the fair. Tomorrow the two of you will carry one perfect jar of marmalade
   down the hill and finally beat Orla from the bakery." / "You go to look at it one last time. You have looked at
   it one last time four times tonight." / "The pantry is locked. The shelf is empty."
2. **A fork.** Text: "The key is still in {a}'s pocket. The window is the size of a loaf. From somewhere above
   you comes the small, distinct sound of a spoon being put down very carefully." Choices: "Go up and follow the
   spoon" (`did`: "followed the spoon") · "Search the pantry properly" (`did`: "searched the pantry").
3. **A third way.** The same fork, disagreeing. `line`: "So one of you searches and one of you listens, loudly."
   It leads to a scene of its own: "{a} is head first in the flour bin. {b} is on the third stair, which is the
   one that talks. This is how you both come to be found by a guest in a dressing gown, who looks at the flour,
   and at the two of you, and says, 'I can come back.'"
4. **A split scene.** Lead-in: "The landing is dark. You take one side each, because that is what people do in
   stories, and because the landing is narrow."
   Half `a`: "By the linen cupboard the dust has been disturbed. Bare feet, quite small, going in. You follow them
   with your finger. They stop at the wall. They do not turn round. On the skirting board, at about knee height,
   there is a single bright thread of orange peel."
   Gists: "Small bare footprints that stop at a wall. And peel." · "SOMEBODY WALKED INTO THE WALL AND STAYED."
   Half `b`: "Behind the door of room six someone is talking, low and fond, the way you talk to a baby or a cake.
   'Forty years,' says the voice. 'Forty years, and you still taste of the kitchen at home.' There is a pause.
   Then the unmistakable scrape of a spoon on glass."
   Gists: "Room six is talking to something. It has a spoon." · "THE MARMALADE HAS A LOVER."
5. **A tide fork.** "Room six opens before you can knock. 'Ah,' says Mr. Abelard Finch, eighty-one, marmalade on
   both cuffs. 'I can explain, or I can offer you some.'" Choices: "Hear the explanation" · "Accept the toast".
6. **An ending page**: "You do not win the fair. There is no jar left to win it with. There are, though, eleven
   people at breakfast who have never spoken before, passing one spoon." Title: *Toast for Everyone*. Tone `cozy`.
   Glyph 🍞. `line`: "Eleven guests, one spoon, no survivors." `ask`: "Ask them: what taste takes you straight
   home?"
7. **A choice that is funny because it is small** (*Table Four, Again*): "Order the same thing" · "Order what
   the other one always has".
8. **A choice with teeth** (*The Velvet Sock Job*): "Trust the pigeon" · "Trust the plan" · "Trust each other,
   improvise".

### 6.5 Writing rules

- Second person plural. "You two" are never described: no gender, age, body, job history or how long together.
  Anyone else is a name, a role or "they". No he, she, his or her anywhere (the linter enforces it).
- Never write what the couple **feels about each other**. Give them something to do and let them fill it in.
- Every fork is between two things a reasonable person would do. No trap options, no "right" answer, no moral.
  Labels say what you do, not what will happen.
- Every ending is worth finding. Quiet or absurd is fine; a punishment is not. No ending says you failed.
- A split scene must be fun even if only the gist gets across, and the next fork must be playable by somebody
  who misheard. The dramatic gist is wrong in spirit and right in fact.
- One joke or one image per page; end pages on a small hook. Read every page aloud once.
- Safe for everyone: no cruelty, no real peril to a child or an animal, no drunkenness, no real places, brands or
  people. A death only offstage, long ago and tagged `loss`.

### 6.6 Interface copy (`strings.ts`; tone reference)

| Where | Copy |
|---|---|
| Reveal, `sync` | "In sync. On you go." · "Same thought, same second." · "One brain, four paws each." (seeded pick; 8 variants) |
| Reveal, `compromise` | "Two minds, one boat. " + the authored `line` |
| Reveal, `tide` | "The tide is with Sam this time. Next one's yours." / "The tide is with you this time. Next one's Sam's." |
| Reveal, `easy` | "Sam had a feeling. You were happy to float along." (and the reverse) |
| Reveal, `drift` | "You both let go of the tiller. The tide picked." |
| How you got here | "In sync at 3 of 5 forks, one third way, and the tide stepped in once." Zero parts are left out; never a percentage. |
| Invitation | "Sam has this tale open too. Read it by lantern?" · button "Light it" |
| Wait, own pace | "Sealed. The next page turns when both votes are in." |
| Rules sheet | "Read to the fork. Vote in secret." · "Agree, and on you go." · "Split, and you may find a third way. If not, the tide decides, then changes sides." · "Sometimes you each see half. Tell each other." · "Every tale has a few endings. There is no bad one." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Finish values (all through `finishPlay`)

| | Together | With Barnacle |
|---|---|---|
| `tier` | `long` (8 Shells, 5 Bond XP) for an ending new to the couple; `standard` for one already found | `standard` for an ending new to me; `quick` otherwise |
| `outcome` | `{ kind: 'shared' }` | `{ kind: 'shared' }` |
| `participants` | both | me |
| `mode` | `'read'` | `'solo'` |
| `stats` | `{ tales: 1, endings: isNew ? 1 : 0, sync: <n> }`, read with `max` | `{ soloTales: 1 }` |
| `feed` | if new: `{ text: 'found the ending “{ending}” in {tale}', link: ending link }`, else `null` | `null` |
| `summaryLine` | `Found “{ending}” in {tale}.` (cut to 80) | — |

The Pair Pearl (first shared party session of the day) is granted by the kit. Repeats pay `standard` because "We
know this bit" makes them short. Votes, agreement, speed and typed words never affect a reward.

### 7.2 Notifications

The kit's automatic notices are off (`autoNotify: false`), because "every step revealed" never happens on a path
shorter than the longest. After a seal, if a partner exists and is not in this game (`presence.online` and
`presence.at` starting with `link('party-tales')`), send at most one:

| Kind | When | Text |
|---|---|---|
| `reveal` | my seal was the second one | "{tale} has new pages for you." |
| `waiting` | my seal was the first one | "A sealed vote is floating in {tale}." |

Both go through `notifyPartner(session, kind, text)`, so the domain budget (one per module per day) applies and a
dropped notice is not retried. Nothing is sent for starting, finishing, putting back or solo reading.

### 7.3 Feed, keepsakes, stats

Feed: one line per newly found ending (above) plus the kit's automatic "first play" line. Votes, disagreements
and split lines are never posted. Keepsake: one of kind `ending` per tale ending, ever. `usePartyStats` gives
`tales` and `endings`; the tale page counts endings from `runs`, not from stats.

---

## 8. Juice and delight

- **Covers and air.** Six cover illustrations in SVG (about 40 lines each: a jar in a moonlit pantry, a gull in a
  peaked cap, a cafe clock, a ghost with an oven glove, a sock under glass, a van and a sunset), and six air
  presets for the band: layered waterline, sky wash from semantic tokens, and one slow detail (stars, rain,
  steam, dust). Changing air cross-fades over 600 ms.
- **Page turn.** The page lifts 8 px and fades while the next slides in from the right (240 ms);
  `partySfx.pageTurn()`. By lantern the button fills halfway on the first tap, with the tapper's otter paw on it.
- **In sync.** `verdict="twin"` brings the ripple ring and hopping otters; the two chips then slide together and
  become one plank that the page "walks" across.
- **Third way.** The two chips drift apart and a third plank floats up between them. `sfx.play('splash')`.
- **The tide.** A small shell token rests by one otter in the header. When used, it bobs across to the other.
- **Split scene.** The page tears down the middle (320 ms, `haptics.medium()`) and the other half floats off.
- **Lantern.** A warm vignette breathes in at the edges; each phone's lantern flickers in step.
- **Ending.** The plate washes up on a wave, `celebrate('shells')` for a new one, `sfx.play('levelup')`; both
  otters hold paws under it. A known ending gets a quiet `sfx.play('success')`.
- **Barnacle** hosts the lobby, mutters under a sealed bubble, and in solo reads votes with great self-regard.

Reduced motion: cross-fades only, no drift, tear, flicker or vignette motion.

---

## 9. Accessibility and settings

- Story text is real text in document order; each page moves focus to its first paragraph and is announced as
  "Page 4" plus the text. Air bands, covers and the tideline art are `aria-hidden` with text equivalents.
- Reveals announce both votes and the outcome sentence through `RevealStage.answers` and `caption`.
- The path map has a text alternative: "You have followed 2 streams to 2 of 4 endings. Others are still
  uncharted."
- Text size: `SegmentedControl` Small / Medium / Large (1.0625, 1.1875, 1.4375 rem), stored in
  `useMySetting('party-tales.textSize', 'm')`, on top of the system's own scaling to 200%.
- "Take turns reading aloud" is a shared switch, `useSpaceSetting('party-tales.readAloud', true)`.
- No timers anywhere. Typing is never required: "I told them" and the ready-made lines cover every split scene.
- Found and unfound endings, followed and faint streams, and whose tide it is all differ by shape and words as
  well as colour. All targets are at least 44 px. Nothing needs a swipe or drag.
- Content notes sit on the tale page before starting; fenced topics never appear on either phone.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs party-tales` is clean; `node scripts/play.mjs party-tales` passes.
2. `validateTale` returns no issues for all six tales and reports each code in 4.13 on a fixture built to break it.
3. **Two-phone, any time.** B offline: A starts a tale, reads to the first fork and seals; the screen offers at
   least two things to do and says nothing about B. B comes online, reads, cannot see A's vote before sealing,
   seals, and sees both votes at once with A's phone closed. B reads on and seals the next stop. A returns to
   "New pages for you", sees the same first reveal, reads on, votes, and sees the second reveal straight away.
4. Agreeing goes to the agreed choice; disagreeing takes the third way where there is one; otherwise the tide
   holder's choice wins and the tide line at the next fork names the other partner. Both phones always show the
   same next page.
5. "Happy either way" follows the partner's vote and leaves the tide where it was; two of them give the same
   seeded choice on both phones.
6. "Change my vote" works until the partner seals and never after.
7. In a split scene each phone shows only its own half; no route, sheet or accessible label shows the other half
   before the ending; the book then shows both, each marked with who saw it.
8. "I told them", a ready-made line and a written line each unlock the scene; typing is never needed.
9. Reloading at any page, fork, reveal or ending resumes there; a reveal interrupted before it settles plays again.
10. **Lantern.** With both on the same tale and both lanterns lit, the page turns only after both tap, and on both
    phones within a second. Closing one phone puts the lantern out on the other within 12 seconds with no loss
    of place, and reading continues.
11. Reaching an ending on both phones writes one run and one keepsake, posts one feed line, and pays each partner
    once; reopening pays nothing. A repeated ending pays `standard` and posts nothing.
12. Starting a finished tale again swaps the seats, so each partner now gets the other half.
13. "We know this bit" skips only pages from earlier runs and always stops at forks, split scenes and new pages.
14. Reading with Barnacle works offline and unpaired; nothing on the partner's phone reveals that it happened.
15. If either partner fences `loss`, *Vacancy at Number Nine* leaves the shelf, the open tales and the endings
    shelf on both phones, an open session of it shows the resting line, and no screen shows a count that changed.
16. A fourth open tale cannot be started; both partners starting the same tale offline ends with one open tale.
17. "Put it back" removes the tale from both lobbies, frees the slot and names nobody.
18. A Moonpath launch puts both phones in one session, and the ending returns to `returnTo` with a summary line.
    The `scene` quick start reaches a votable fork in at most three taps.
19. The path map labels no untaken choice and no unfound ending.
20. Both themes at 360 px, largest text size and 200% scaling: no horizontal scroll, no clipped choices;
    screenshots of the lobby, a page, a fork, a reveal, a split scene and an ending have been looked at.

---

## 11. Build notes

### 11.1 Size and files

About 2,300 lines of code plus about 600 of tests, excluding tale text.

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | Manifest: title "Driftwood Tales", tagline "Short stories you steer by secret vote", icon 📖, `shelf: 'party'`, `models: ['coop', 'async-turns', 'realtime']`, `minutes: [2, 15]`, `soloPlay: 'stand-in'`, `offlineSolo: true` | 25 |
| `App.tsx` | Providers, entry handling, routes | 110 |
| `types.ts` | 4.1, 4.2, 5 | 90 |
| `logic/resolve.ts`, `logic/walk.ts` | `resolveFork`, `walk`, `longestRemaining`, `skipTo` | 180 |
| `logic/validate.ts` | `validateTale`, `LIMITS` | 200 |
| `logic/shelf.ts` | `suggestOrder`, `suggestTale`, `openTales`, `canonicalSession`, seats and tide | 160 |
| `logic/lantern.ts` | `lanternStep`, freshness, states | 80 |
| `logic/map.ts` | Reduce and lay out the graph | 110 |
| `logic/book.ts`, `logic/text.ts` | Run → book pages, tokens, how-you-got-here | 110 |
| `useTale.ts`, `useReader.ts`, `useSoloReader.ts`, `useLantern.ts`, `finish.ts`, `start.ts` | Hooks and writes; both readers return the same `ReaderModel` | 420 |
| `screens/` Lobby, TalePage, Reader, Ending, Endings, Book | | 560 |
| `ui/` PageText, AirBand, ForkPanel, SplitPanel, TideToken, PathMap, TaleCard | | 400 |
| `art/covers.tsx` | Six covers | 240 |
| `strings.ts` | All copy | 120 |
| `content/index.ts`, `content/tales/*.ts` | Metadata and six tales | data |
| `e2e.play.mjs`, `README.md` | Items 3, 7, 10, 11 | — |

**Map layout.** Reduce the graph to start, stops and endings; row = longest distance from the start; order within a
row by the mean x of parents, then id; rows 56 px apart in a 320-wide viewBox; edges are cubic curves. No
crossing minimisation beyond that.

### 11.2 Build order

1. `types`, `resolve`, `walk`, `validate` with an 11-node fixture tale (validator limits are a parameter).
2. The solo reader over that fixture: the whole reading experience with no sync. 3. The reader for two.
4. Finish, endings, book. 5. Lobby and tale page. 6. Lantern. 7. Map. The tales are written alongside from step 1;
they need only `types.ts` and the validator.

If time runs short, cut in this order: map drawing animation, air details, cover detail, the read-aloud tag. Never
cut the validator, the third way, split scenes, async reading or a tale below six.

### 11.3 Unit tests

- `resolveFork`: every row of 4.3, two and three choices, both tide holders, defensive answers.
- `walk`: empty, partway, to each ending, tide passing twice, determinism, seat swap giving the same path.
- `validateTale`: one broken fixture per code; all six tales clean; metadata matches.
- `lanternStep`: a simulated pair with dropped, repeated and reordered messages always converges and never turns a
  page without both taps while lit.
- `suggestTale`, `openTales`, `canonicalSession`, seat and tide carry-over; `skipTo`.
- `isNew` with two phones finishing at once; the finish sequence run twice.
- Book pages: both halves present, tokens replaced, a name containing `$` or braces is safe.
- `strings.ts` passes `checkCopy`; no string or label contains "wrong", "fail", "lose" or "should".

### 11.4 Reconciliation with other owners

- **Play-kit catalog row:** the built row already has `solo: true`, `minutes: [2, 15]`, the `scene` quick start and
  the `read` embed. Nothing to request.
- No `BottleSlot`: tales take no partner-written cards in v1.
- The overview lists this module's "read together" under the Live kit. It is not used: nothing is timed or
  simulated, and PLATFORM section 13 recommends documents over a live session for party games.

### 11.5 Assumptions and fallbacks

| Assumption | If it does not hold |
|---|---|
| A `per-step` session reveals slot k independently of higher slots and never requires all steps | Nothing in this design works without it; it is play-kit 4.3 as written |
| `finishPlay` accepts a session whose later steps are unsealed, needing one revealed step for two participants | Same: play-kit 4.11 step 3 |
| `finishPlay` accepts `participants: [me]` with `tier: 'none'` on an unrevealed session (4.9) | Store `{ left: true }` in a shared document `party-tales.left/<sessionId>` and filter on it |
| `useResolved` works for ids that were never dealt | Call `resolve(ALL_TALE_IDS)` from `useDeck` on mount and whenever comfort changes |
| `usePresence().state` carries `party-tales.sid` (5.4) | Offer the lantern whenever `at` is this game; `sid` in the messages does the rest |
| Lazy story chunks are precached by the service worker | Import a tale's file when its card is first shown, so an opened shelf is readable offline |
| `ReadAloudBook` renders one flowing text per page | Join paragraphs with a space; a page over 90 words already scrolls |

### 11.6 Risks

- **The writing is the product.** Six good tales are most of the value and most of the hours. The validator
  guarantees shape, not charm: each tale needs a read-through aloud, every branch.
- **Unused slots.** Any code that treats the session as "8 steps" (progress dots, `allRevealed`, `cursor`) will be
  subtly off. Everything goes through `walk`.
- **Leaks.** The partner's half and the partner's vote both live in the bundle or the cache. One function,
  `visibleHalf(node, seat)`, is the only place a half is read outside the book; a test greps for `split.` use.
- **Async drag.** If tales stall, the levers are fewer stops per path (4 is legal) before anything cleverer.

### 11.7 v1 and later

**v1:** the engine and validator, reading any time and by lantern, secret double vote with third ways and the
tide, split scenes, solo with Barnacle and a separate solo shelf, endings shelf and keepsakes, the book with both
halves, the simple path map, Moonpath and quick start, six tales.

**Later:** six more tales; a richer map (replay a run along it, reread a visited page from it); partner-written
tales through a small guided editor on the same format and validator; stamps on a partner's split-scene line;
seasonal tales; a "start from this fork" replay; Warm tales behind the shared heat switch; synthesized ambience
per air.

---

## Changes

Review pass; look here if you had already started.

- 4.9: "Put it back" passes `quiet: true`, and both phones mark a left session watched, so it leaves the Sandbar.
- 4.11, 5.4, 11.5: the lantern invitation reads the presence key `party-tales.sid`, not `at`, which never holds a
  sub-path.
- 11.4: the play-kit catalog row is already right; no request file is needed.
