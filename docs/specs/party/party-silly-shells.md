# Silly Shells — `party-silly-shells`

Kind: feature · Size: S · Priority: 3 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-silly-shells` · Folder: `src/features/party-silly-shells/` · Domain overview: `docs/specs/party/_overview.md`

Two-player model used (overview 3.4): **S** (one sealed pair from play-kit). Where this file and a kit's own spec
disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section 11.4 lists every
assumption with its fallback, so nothing here blocks on a question.

---

## 1. Summary and fantasy

Somebody has found a perfectly respectable document (a weather report, a recall notice, the legend of two heroes)
and the tide has washed a dozen words out of it. Each partner is asked for half of the missing words, one small
odd request at a time, without seeing the story or the other half. When both halves are in, the shell opens and
the two of you read out a very serious piece of nonsense starring yourselves.

It is fun for two because the jokes are made of both of you: your partner's snack, your excuse, one sentence
neither of you would ever have written. It is the easiest game on the Sandbar: no skill, no score, no timer, and
it works when both of you are tired.

---

## 2. Modes and two-player model

| Mode | Who fills the blanks | Session |
|---|---|---|
| `classic` (default) | Half each, blind | One play-kit session, one step, `reveal: 'per-step'` |
| `solo` | Half me, half Barnacle's house lists | No play-kit session; a private document of mine |

A story has 10 to 14 blanks. They are dealt out **alternately in reading order**, so both voices run all the way
through. Until both halves are sealed, neither partner sees the story text or the other half. Whoever picks the shell
sees its title; the other partner sees only its shape ("Recall notice").

**Async and live are the same session.** There is no separate live mode in the lobby. If both partners are in the
app the reveal lands on both phones within about a second; if not, it waits. Only a Moonpath launch sets
`pace: 'live'` (which just stops the notices).

**What each partner sees:**

| Moment | Partner A (started it) | Partner B |
|---|---|---|
| A opens "New story" and picks a shell | First request: "Word 1 of 7" | Lobby row "A story is open. Add your words." |
| A types seven words, checks them, seals | Bubble floating, away actions | Notice "A bubble is waiting for you in Silly Shells."; lobby row "Half a story is here. It wants your words." |
| B opens it | unchanged | Their own six requests. Nothing of A's, not even a count of words |
| B seals | If online: the shell pops at once | The shell pops at once, whether or not A is around |
| B reads the story, closes the book | Notice "Your bubbles popped in Silly Shells. Come and see." | End card: stamp a word, rewards, "Another one" |
| A opens the app later | Same pop, same story, own end card and own reward | Sees A's stamp on the story next time they open it |

**Order does not matter.** B may fill a story A opened before A has sealed anything.

**When the partner is away** the lobby always offers:

1. **Fill another half**: up to three stories banked (`MAX_BANKED`, play-kit).
2. **Play with Barnacle**: a whole story now, alone.
3. **Reread the shelf**: every story made so far, with stamps.

No screen says the partner has not answered. A banked story reads "Sealed and floating. It pops when both halves
are in."

**Offline.** Dealing, filling, and sealing work offline (all optimistic). A seal that has not reached the server
shows "Sealed. It will float off when you are back online." The pop itself needs the server, because the server
holds the other half. Solo and the shelf are fully offline once the content has loaded once.

**Not paired yet** (`usePartner() === null`): solo works in full. "New story" is wrapped in `PartnerGate`.

**One phone** is not in v1 (`FLAGS.onePhone` is false and this game is not in the overview's list of five). See 11.6.

---

## 3. Screens and flows

Everything is built from `@/core/ui` and stage-kit inside `PartyProviders` (`moduleId: 'party-silly-shells'`).

| Route | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New story sheet (over the lobby) |
| `/s/:sid` | Session: fill, sealed, pop or end card (view chosen by `viewOf`, 4.8) |
| `/solo` | Solo run with Barnacle (one at a time) |
| `/r/:id` | Story page (transcript of a shelved story) |
| `/go/:blob` | Quick start and Moonpath launch (4.9) |

### 3.1 Lobby (`/`)

Purpose: show what is ready for me, then the shelf.

- **Header**: `Screen` title "Silly Shells", subtitle "Blind word swaps, read aloud." Menu: "How it works" (three
  lines), "Comfort" (`ComfortPanel` in a `Sheet`).
- **Ready** list, one `ListRow` per session, in this order. Tap opens `/s/:sid`.

| Bucket (`useModuleSessions`) | Row title | Chip |
|---|---|---|
| `toReveal` | "It popped. Come and read it." | "Pop" |
| `forMe` | "Half a story is here. It wants your words." | "6 words" (my own count) |
| `resumable`, I have a draft | "Your half is part-written." | "4 of 7" |
| `resumable`, no draft | "A story is open. Add your words." | "7 words" |
| `mineWaiting` | "Sealed and floating. It pops when both halves are in." | none |

  Rows never show the story title for sessions that have not popped; they show the shape glyph and shape name
  ("Recall notice"). A session whose step was skipped (4.7) is not listed.
- **Sticky footer button**: "Pop it" when `toReveal` is non-empty, else "Add your words" when `forMe` is
  non-empty, else "New story". The first two open the oldest row.
- When something else owns the footer, "New story" is a secondary button under the list. When `canBank` is false
  it is replaced by a `HostLine`: "Three stories afloat. That is a full tide pool."
- **Play with Barnacle** row: "Barnacle fills the other half. Barnacle has opinions." If a solo draft exists:
  "Pick up your story with Barnacle."
- **Shelf**: a grid of `KeepsakeTile`s (`kind: 'reading'`, title, subtitle "Recall notice · 3 Mar", preview = the
  shape glyph), newest first, 60 loaded, "Show more" adds 60. A story made since my last visit carries `isNew`.
  Line under the grid: "14 stories · 178 words between you." (`max` of `stories`, `sum` of `words`.)

States. *Loading*: cached rows at once; three `Skeleton` tiles only before the first cache read. *Empty*:
`EmptyState` with a shell glyph, title "Nothing in the shells yet", body "You bring half the words. Your partner
brings the rest. Nobody knows what they are for.", action "New story". *Offline*: unchanged; sessions open as far
as the cache allows. *Deck error*: only the new-story sheet shows it.

### 3.2 New story sheet (`/new`)

A bottom `Sheet` titled "Pick a shell".

- **Three shells on offer**: large tappable cards showing shape glyph, story title with names woven in ("An urgent
  recall notice"), and blank count for each of us ("7 words from you, 6 from Sam"). Never any story text.
- **Surprise us** (primary button) picks one of the three with `seeded(newId())`.
- The three stay on offer until used (4.2), so closing and reopening the sheet does not burn stories.
- Picking creates the session (4.3) and replaces the route with `/s/:sid`.

States: *loading* three skeleton cards. *Error* "The shells are stuck in the sand." with Retry (`deck.retry`).
*Nothing dealable* (fences leave no stories): "Every shell is resting tonight." with "Play a shelf story again"
and "Open Comfort". *Fewer than three*: show what there is. `bank-full` on create: close the sheet, toast "Three
stories afloat already."

### 3.3 Filling (`/s/:sid`, view `fill`; also `/solo`)

Purpose: one request at a time, thumb-friendly, no story in sight.

- `SessionShell` with title = shape name, `step`/`steps` = my blank index and count (dots), `partnerState` from
  `usePartnerState(sid, 0)` in `classic`.
- `PromptCard` with `eyebrow` "Word 3 of 7", `text` = the request ("Something you would not lend out"), `note` =
  "Like: a cast-iron pan".
- `TextField` (hidden label = the request text, `maxLength={60}` as a hard stop, own counter showing `n/30` in code
  points from 20 upwards, `enterKeyHint="next"`, `autoCapitalize="none"`, `autoComplete="off"`, spellcheck off).
  Focus stays in the field between blanks so the keyboard never drops.
- **Next** (Enter does the same) is enabled when `cleanWord(value)` is non-empty. **Back** returns to the previous
  word, which is kept.
- **Barnacle, help**: a ghost button that writes a house option for this request into the field. Tapping again
  gives another. The word is marked as Barnacle's (wavy underline later) unless the player edits it.
- **Soft hint** for `ing` requests: when the cleaned value's first word does not end in "ing", the line under the
  field reads "Works best ending in -ing, like “ironing socks”." It never blocks.
- After the last word: **Check your words**, a list of my requests and words. Tap a row to change it. If any are
  empty, "Let Barnacle fill the rest". Footer: `SealButton` with labels `{ seal: 'Seal my words', notReady: 'A few
  shells are still empty' }`.
- Menu: "Leave for now" (draft kept, back to lobby); "Take this story back" (creator only, before the partner
  seals; `confirmDialog`, then `withdraw()`).

States: *loading* a skeleton prompt; *missing* "This story has drifted off." with "Back to the shells"; *withdrawn*
"This one was taken back. Plenty more in the sea."; *archived* (30 days untouched) the same screen as missing.

### 3.4 Sealed (view `sealed`)

`SealedBubble` (`state: 'mine'`) over a slow tide, the words "Sealed and floating.", and `WaitingPanel` with
headline "It pops when both halves are in." and actions: "Fill another half" (hidden when `canBank` is false),
"Play with Barnacle", "Read the shelf". Under it, "See my words" (read-only list) and, when `canUnseal`,
"Change my words" (unseals and reopens the draft at the check list). `too-late` from `unseal`: say nothing, the pop
starts. When `delivery === 'queued'` the line is "Sealed. It will float off when you are back online."

If the partner is present, their otter sits beside the bubble; when they seal, the view turns into the pop without
a tap.

### 3.5 Pop and reading (view `pop`)

1. `SealedBubble` with `state: 'both'`, label "Open the shell". Under it a **voice card**:
   "Read it like *a weather presenter with a secret*." and, on the next line, "In the same room? Sam takes page
   one, then swap." The voice comes from the template; the first reader is `config.one`'s partner, so nobody opens
   by reading their own name.
2. Tap: `partySfx.pop()`, then `ReadAloudBook` with the woven title, the pages (4.6) and highlights in author
   colours. No timers: pages turn by tap or swipe.
3. Closing the book on any page calls `markWatched()`. The session's phase becomes `done` and the end card shows.
   If the app is closed mid-book, the pop replays next time on that phone only.

### 3.6 End card (view `done`)

`SummaryCard`:

- Title: "That was a story." Lines: "13 words, two authors." and the woven story title.
- **Best word?** The partner's words as chips (mine are not offered: nobody stamps themselves). Tapping one shows
  `StampTray` for that word: Funniest, Sweetest, Most unhinged. One stamp per reader per story; tapping another
  word moves it. Skippable; no prompt if ignored. Words Barnacle supplied are not chips; if none of the partner's
  words are their own, the row is absent.
- Rewards from the receipt.
- Primary: "Another one" (opens `/new`; "Add your words" if `forMe` is non-empty). Secondary: "Read it again".
- From Moonpath: primary is "Back to the Moonpath" (`leaveTo(returnTo)`), and there is no "Another one".

### 3.7 Story page (`/r/:id`)

The permanent home of a story, and the keepsake's link.

- Title, date, shape name, and a legend: each author's name in their mark.
- The full story as paragraphs with every contributed word marked exactly (own renderer, `StoryText`). Stamped
  words carry the stamp glyph.
- **Read it aloud** opens `ReadAloudBook`.
- **What we asked**: a disclosure listing each request next to the word it got and who gave it. This is the second
  laugh: it is where you learn that "gravy" was the answer to "something you would not want to swim in".
- **Stamp a word** opens the same chip row as the end card. Absent in solo stories.
- Menu: "Take off the shelf" (either partner; `confirmDialog` "Take this story off the shelf? It goes from both
  phones.").

States: *loading* text skeleton; *missing or removed* "This one has left the shelf." with "Back to the shells".

### 3.8 Solo with Barnacle (`/solo`)

Pick from the same three shells, fill my half with the 3.3 screen (no partner otter; Barnacle's otter instead),
then "Hand it to Barnacle". A 600 ms scribble (none with reduced motion), then the pop and the book. End card: a
`HostLine` from the house list in 6.5, the reward, primary "Put it on the shelf", secondary "Another with
Barnacle". Shelving is a choice so the shared shelf is not crowded by practice runs; an unshelved solo story is
gone when the next one starts.

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value | Meaning |
|---|---|---|
| `WORD_MAX` | 30 | code points kept from one entry |
| `BLANKS` | 10–14 | per story |
| `STORY_WORDS` | 90–140 | counted on the template text, a token counting as one word |
| `PAGES` | 3–5 | per story; each page at most 60 words |
| `OFFER` | 3 | shells on offer per member |
| `DRAFT_MS` | 800 | draft save debounce (also saved on blur, Next and page hide) |
| `SHELF_PAGE` | 60 | tiles per page of the shelf |
| `TEMPLATE_V` | 1 | version of the session config shape |

### 4.2 Deck and offers

- `defineDeck<Story>({ id: 'party-silly-shells.stories', title: 'Silly Shells', packs: [core], spacing:
  { noRepeatCategory: true }, ceremony: false })`. One core pack, `maxHeat: 1`, `count: 30`. The category is the
  shape. No bottles and no wildcards (`include: { wildcards: false, custom: false }`).
- **Offer**: my private document holds up to three dealt ids. When the sheet opens: `resolve` the ids, drop any
  `resting`, `deal` the shortfall, save. Using a shell removes its id. A story therefore never repeats until the
  tide turns, and at most six are parked across both partners.
- If the deal hands back a card already in my offer (possible at the turn of a tide), keep one copy.
- Solo uses the same offer and the same tide: a story you have heard is a story you have heard.

### 4.3 Creating a session

```ts
const seed = newId();
const pair = [me.id, partner.id].sort();
const config: ShellConfig = {
  v: 1,
  first: pair[hash32(seed + ':first') & 1],   // fills b1, b3, b5 ...
  one:   pair[hash32(seed + ':one') & 1],     // is {one} in the text; the other member is {two}
};
createSession({ moduleId, mode: 'classic', pace: 'async', reveal: 'per-step', seed, config, steps: [storyId] });
```

`steps` holds the story id only. Both phones resolve it from the bundled deck.

**Shipped stories are frozen in shape.** Once released, a story's blank count, blank order and blank kinds never
change (spelling fixes in the prose are fine). A structural change is a new id and `retired: true` on the old one.
Otherwise a half sealed against the old text would land in the wrong holes.

### 4.4 Splitting

`splitBlanks(n, first, second)`: blank `i` (0-based) goes to `first` when `i` is even, `second` when odd. With an
odd count `first` has one more. Blanks are numbered in order of first appearance (enforced by a content test), so
the alternation follows the reading order. A blank used twice in the text is one request.

### 4.5 Words

`cleanWord(raw)`, applied on Next, on seal and to Barnacle's options:

1. Drop lone surrogates; turn control characters and line breaks into spaces; remove `{` and `}`; collapse
   whitespace.
2. Repeatedly trim surrounding quotes (`"“”«»`) and spaces, and trailing `. , ; :` until nothing changes. A final
   `!`, `?` or `…` is kept.
3. Keep the first 30 code points and trim again as in step 2.

Empty after cleaning means the blank is empty. There is no word filter: this is a private room for two adults.

`prepare(word, form)`: for forms `one`, `many`, `stuff` and `sound`, drop one leading `a`, `an`, `the` or `some`
when something follows it ("a teapot" → "teapot"). Other forms are untouched ("a multi-storey car park" stays).

### 4.6 Template language and assembly

A page is plain text with tokens. This is the whole grammar:

| Token | Output |
|---|---|
| `{b1}` … `{b14}` | the word |
| `{b1:a}` / `{b1:a^}` | "a" or "an" plus the word / the same with a capital "A" |
| `{b1:s}` | the word made plural |
| `{b1:^}` | the word with its first letter capitalised |
| `{one}` `{two}` | the display names |
| `{one:'s}` | the name plus ’s |

```ts
const TOKEN = /\{(b1[0-4]|b[1-9]|one|two)(?::('s|a\^?|s|\^))?\}/g;
```

`assemble(page, words, forms, names)` makes a **single pass** and returns `{ text, marks }`, where a mark is
`{ b, at, len }` in UTF-16 units over the word only (never the article). Because it is one pass, a word or a name
that looks like a token is never expanded. If a word ends in `!`, `?` or `…` and the template continues with
`. , ! ?`, that one template character is dropped, so there is no "Crumbs!.".

**`articleFor(phrase)`** looks at the first run of letters or digits:

1. Digits: "an" for 8, 80–89, 800…, and for 11 and 18 when they are the leading spoken group (11, 18, 11,000);
   otherwise "a".
2. Two to five capitals read as letters unless four or more with a vowel (a spoken acronym): "an" when the first
   is one of `AEFHILMNORSX`.
3. Lower-cased with accents removed: starts with `hour`, `honest`, `hono`, `heir` → "an"; is `one`, or starts with
   `once`, `eu`, `ewe`, `ufo`, `ub[io]`, `uk[eu]`, `ur[aio]`, `ut[eio]`, `us` + `e/u/a`, or `uni` not followed by
   `n`, `m` or `d` → "a"; other vowel → "an"; anything else → "a".

**`pluralOf(phrase)`** changes one word: the last word before the first ` of `, ` in `, ` with `, ` on `, ` from `,
` for `, ` at ` or ` to `, or the last word when there is none ("cup of tea" → "cups of tea"). Rules in order: does
not end in a letter → unchanged; invariant list (sheep, fish, deer, squid, series…); irregular table (mouse, goose,
person, foot, leaf, quiz, potato…); `-man` → `-men` except human, German, Roman, talisman, shaman; `-is` → `-es`;
`-ss -us -x -z -ch -sh` → `+es`; already ends in `-s` → unchanged; consonant + `y` → `-ies`; otherwise `+s`.

Both helpers aim for "right nearly always". An odd plural is part of the charm; nobody is shown an error.

**Pages for `ReadAloudBook`.** `bookPages(reading)` gives `{ text, highlights }` per page and leaves `by` unset
(`by` would label a page's author, and every page has two). The kit marks the *first* match of each highlight in
the text, so a player's word that also occurs earlier in the prose ("the") would be marked in the wrong place.
`bookHighlights(text, marks)` runs the kit's exported `segmentHighlights`, compares positions with the real marks
and drops any highlight that would land wrongly, repeating until all remaining ones are right. A missing highlight
is acceptable in the book; a false one is not. The story page always marks every word exactly.

**Barnacle's half and Barnacle's help.** `houseWord(kind, seed, taken)` picks from the kind's list with
`barnacle.pick(seed, options)` over options not already in `taken` (compared lower-case), so one story never repeats
a house word. Seeds: solo `<soloId>:<blank>`; help `<sid>:<me>:<blank>:<tap count>`.

### 4.7 Sealing, revealing, finishing

- **Seal**: `seal({ w, h })` on step 0, where `w` maps my blank ids to cleaned words and `h` lists the ones Barnacle
  supplied. All my blanks are required. Largest possible entry is about 650 characters against the kit's 1,024.
  After it resolves, delete my draft.
- **Pop**: when `revealed`, build the reading with the pure `makeReading(...)` and write it once with
  `db.set(readings, sid, data, { ifRev: 0 })`. On `ConflictError` use the stored one. Render from the stored
  document when present and from memory until then; on `OfflineError` keep going and try again on the next mount.
- **Same day**: `reading.sameDay = day.key(a.sealedAt) === day.key(b.sealedAt)`, computed by whichever phone writes
  first and read by both from the document, so two phones in different time zones pay the same tier.
- **Finish**: when the end card mounts with a stored reading, call `finishPlay` (7.1). It is idempotent, so a reload
  is harmless.
- **Resting story**: if `useResolved` returns `resting` for the session's card (a fence was raised, or it was
  retired), show "This card is resting. On to the next." with one button, "Deal another" (in a launched session,
  "Back to the Moonpath"). It calls `seal(null)` if I
  have not sealed. If my half was already sealed, the creator's phone tries `withdraw()` so that the story stops holding a bank
  slot (`too-late` and `offline` are ignored); otherwise nothing more is needed. A revealed step with a `null` on either
  side makes no reading, no reward and no keepsake: mark it watched and call `finishPlay` with tier `none`. Nothing
  says why it rested or whose fence it was.
- **`resting` with `stale: true`** (this phone runs an older build that lacks the story): "This shell came from a
  newer tide. Reload to catch up." with a Reload button. Do **not** seal `null`.

### 4.8 View choice (pure, `logic/flow.ts`)

`viewOf({ status, session, cursor, card, mine, revealed, partnerAnswer })`, first match wins:

| Condition | View |
|---|---|
| status `loading`, or card not resolved | `loading` |
| status `missing`, session `archived` without `withdrawnAt` | `missing` |
| session withdrawn | `withdrawn` |
| revealed and either answer is `null` | `resting` |
| revealed and not watched | `pop` (works from the entries even if the card now rests, as long as a reading document exists; else `resting`) |
| revealed and watched | `done` |
| card resting and stale | `stale` |
| card resting | `resting` |
| I have sealed | `sealed` |
| otherwise | `fill` |

### 4.9 Quick start and Moonpath launch

- `/go/<blob>` with no `launch`: open the oldest `toReveal`, else `forMe`, else `resumable`, else create a session
  from a random shell on offer. `rounds` is always 1; an unknown mode means `classic`; `solo` opens `/solo`.
- With `launch`: `ensureHandoffSession(launch, make)` where `make` deals one story with `launch.filter`, and if that
  gives nothing deals again with no filter. `pace: 'live'`. If nothing can be dealt, or the call rejects `offline`:
  "Every shell is resting tonight." / "This one needs a signal." with "Back to the Moonpath".
- `finishPlay` gets `summaryLine`: "Wrote " + the story title, cut to 80 characters. The end card returns with
  `leaveTo(returnTo)`.
- While my half is sealed in a launched session, the waiting actions are "Read a shelf story" and "Back to the
  Moonpath".

### 4.10 Edge cases

| Case | Behaviour |
|---|---|
| Both seal in the same second | The server reveals both; each phone pops; one reading survives (`ifRev: 0`) |
| Both start a story at once | Two sessions, both listed. Nothing is merged |
| A changes display name later | Old readings keep the name they were written with |
| Both partners have the same display name | Text is unchanged; colours and underline styles tell the words apart |
| Same word from both partners | Both kept, both marked. No special scoring |
| Word is only emoji | Allowed: "a" before it, plural leaves it alone |
| Word holds an article where none fits | Removed by `prepare` for noun forms; otherwise read as typed |
| App killed while filling | Draft restores words and position |
| Draft exists but the session was taken back | Draft deleted on open; "taken back" screen |
| Reading removed before the partner has seen the pop | Their pop still plays from the sealed entries; the story is not re-shelved and no keepsake is saved |
| Same story open on two of my devices | First seal wins (kit is idempotent); the other device shows `sealed` |
| Session pruned after 45 days | The reading document and keepsake are independent of it |

---

## 5. Data model

```ts
type Kind = keyof typeof KINDS;                       // 24 kinds, section 6.2
type Form = 'adj' | 'one' | 'many' | 'stuff' | 'place' | 'where' | 'ing' | 'count' | 'span' | 'sound' | 'way'
          | 'say' | 'name';
type BlankId = `b${number}`;                          // b1 .. b14
type Author = MemberId | 'barnacle';

interface Blank { k: Kind; ask?: string; eg?: string }   // ask/eg override the kind's own request
interface StoryPayload { title: string; voice: string; blanks: Blank[]; pages: string[] }
type Story = Card<StoryPayload>;                      // category = shape

interface ShellConfig { v: 1; first: MemberId; one: MemberId }
interface MyHalf { w: Record<BlankId, string>; h?: BlankId[] }   // the sealed answer

interface Reading {
  v: 1;
  storyId: string; shape: string; title: string;      // title already has names woven in
  mode: 'classic' | 'solo';
  authors: Author[];                                  // [first, second]
  names: Record<string, string>;                      // author id -> name when written
  pages: { text: string; marks: { b: BlankId; at: number; len: number }[] }[];
  blanks: { ask: string; word: string; by: Author }[];   // index 0 is b1
  sameDay: boolean;
  at: ServerTime;
  stamps?: Record<MemberId, { b: BlankId; s: Stamp }>;   // each member writes only their own key
  removedAt?: ServerTime;                             // tombstone; pages, blanks and names are emptied
}
```

| Collection / id | Data | Visibility | Write style |
|---|---|---|---|
| `party-play-kit.sessions`, `.entries` | session, two sealed halves | sealed until both exist | play-kit only |
| `party-silly-shells.readings/<sid or soloId>` | `Reading`, about 3 KB | shared | create `ifRev: 0`; stamps by `merge` on my key; removal by `update` |
| `party-silly-shells.drafts/<sid>.<me>` | `{ w, h, i }` (`i` = current blank) | **private** | plain set, debounced |
| `party-silly-shells.drafts/offer.<me>` | `{ ids: string[] }` | **private** | plain set |
| `party-silly-shells.drafts/solo.<me>` | `{ id, storyId, seed, first, one, w, h, i, reading? }` | **private** | plain set |

- **Compare-and-set**: reading creation (`ifRev: 0`), removal (`db.update`, no-op if already removed). Everything
  else is single-writer or play-kit's business.
- **Ephemeral**: only `usePartnerState().touch()` on typing. Words, counts and blank positions are never sent.
- **Solo ids**: `'so.' + newId()`. In solo, `first` is me (my word opens the story) and `one` comes from the seed;
  with no partner, `{two}` is "Barnacle". With a partner, both real names are used.
- **Drafts of finished or withdrawn sessions** are deleted when noticed in the lobby.
- **Settings**: `useMySetting('party-silly-shells.lastVisit', 0)` drives the "new" markers.

---

## 6. Content needed

Bundled under `src/features/party-silly-shells/content/`. Original text only. Ids `ssh-0001`… are never reused.

### 6.1 Stories: 30 in v1 (60 is a comfortable later size)

Ten shapes, three stories each. The voice is a deadpan official document that is quietly fond of both people.

| Shape (`category`) | Ids | Titles and premises |
|---|---|---|
| `outlook` Weather report | 0001–0003 | Outlook for {one} and {two} · A storm warning for the sofa · The long-range forecast, read by someone who has given up |
| `recall` Recall notice | 0004–0006 | An urgent recall notice · Please stop using the hat · A correction to the previous recall |
| `wild` Nature documentary | 0007–0009 | A rare sighting of {one} and {two} · The great kitchen migration · Night footage from the hallway |
| `recipe` Recipe | 0010–0012 | A stew for difficult Tuesdays · Toast, advanced · A cake that apologises for itself |
| `legend` Heroic legend | 0013–0015 | The legend of {one} and {two} · The quest for the other sock · How the lighthouse got its hiccups |
| `apology` Formal apology | 0016–0018 | A formal apology · Regarding the trombone · A statement from both of us, prepared separately |
| `tour` Guided tour | 0019–0021 | A tour of one ordinary drawer · The museum of small mistakes · Mind your head: the attic walk |
| `minutes` Minutes of a meeting | 0022–0024 | Minutes of a very small meeting · Emergency session about the biscuits · The annual general nap |
| `review` Five-star review | 0025–0027 | Five stars for a puddle · We stayed one night in a shoe · An honest review of Wednesday |
| `manual` Instruction manual | 0028–0030 | Assembling your new cloud · Care and feeding of a grudge · How to fold {one} |

Writing rules:

1. 90–140 words, 3–5 pages, 10–14 blanks, at least 8 different kinds, no kind more than twice.
2. Each partner is named at least twice, and the two get equally silly parts. Neither is the butt of the joke.
3. Build each page so its last blank is the laugh. Reuse one or two early words near the end; that is where the
   biggest laugh lives.
4. Write around the blank so **any** answer parses. Prefer "asked for {b5}" to clauses that need agreement. Never
   make a verb agree with a blank unless its form fixes the number (`many` is plural, `stuff` is singular).
5. No gendered words; assume nothing about home, marriage, children, family, money, drink, faith, bodies, season
   or hemisphere. At most two stories need `cohabiting`, and those carry the tag.
6. Tags: depth 1, heat 0 (1 allowed for five at most), mood `silly` plus one other, `minutes: 3`, `setting:
   'anywhere'`. Add `topics` wherever the prose touches one (a story about an office carries `work`).
7. `voice` completes "Read it like …" in at most 60 characters.
8. At least four blanks per story have their own `ask`, written for that story without giving it away.

**Six complete stories.** These parse, and pass every rule above except rule 8: in this listing blanks are given as
kinds only, and the builder adds the custom requests. `ssh-0001` shows one done in full (6.3).

```ts
export const SAMPLES = [
  { id: 'ssh-0001', shape: 'outlook', title: 'Outlook for {one} and {two}',
    voice: 'a weather presenter with a secret',
    blanks: ['mood', 'liquid', 'place', 'grand', 'object', 'chore', 'count', 'smalls', 'sound', 'doing', 'colour', 'manner', 'shout'],
    pages: [
      'Good evening. Here is the outlook for {one} and {two}, wherever they happen to be sitting. The day starts {b1}, with patches of {b2} drifting in from {b3}.',
      'By lunchtime, expect {b4:a} front. {one} is advised to keep {b5:a} within arm’s reach and to avoid {b6} near open windows.',
      'The afternoon brings {b7} separate gusts, each carrying loose {b8}. If you hear {b9:a}, do not be alarmed. That is only {two}, {b10}.',
      'Overnight, skies turn {b11} and both of them will sleep {b12}. Tomorrow looks much the same, with added {b2}. Stay safe out there, and remember the words of the coastguard: “{b13:^}!”',
    ] },
  { id: 'ssh-0004', shape: 'recall', title: 'An urgent recall notice',
    voice: 'a newsreader trying very hard not to laugh',
    blanks: ['gadget', 'place', 'texture', 'sound', 'excuse', 'job', 'doing', 'grand', 'smalls', 'clothing', 'nook', 'snack', 'span'],
    pages: [
      'Important notice. We are recalling every {b1} sold near {b2} since last spring. Owners report that it turns {b3} without warning and makes {b4:a} whenever somebody says “{b5}”.',
      'The fault was found by {one}, a fully trained {b6}, who had been {b7} at the time. “It was {b8},” said {one}. “There were {b9} everywhere.”',
      'If you own one, stay calm. Cover it with {b10:a}, leave it {b11} and offer it {b12} until help arrives.',
      'Refunds are handled by {two} and usually take {b13}. Please bring the {b1}, the {b10} and a receipt. {two} would like it known that we are very sorry. We are also, frankly, a little impressed.',
    ] },
  { id: 'ssh-0007', shape: 'wild', title: 'A rare sighting of {one} and {two}',
    voice: 'a naturalist whispering from inside a bush',
    blanks: ['span', 'object', 'mood', 'manner', 'snack', 'compliment', 'sound', 'animal', 'place', 'chore', 'smalls', 'grand'],
    pages: [
      'Hush now. We have waited {b1} in the undergrowth for this. There, beside {b2:a}, stand two of nature’s most {b3} creatures: {one} and {two}.',
      '{one} approaches first, {b4}, and offers a small gift of {b5}. In this species, that is how one says “{b6}”.',
      '{two} answers with the traditional call: {b7:a}, a pause, then {b7:a} again. Somewhere nearby, {b8:a} looks away out of politeness.',
      'Soon the pair will set off for {b9}, where they spend the season {b10} and lining the nest with {b11}. Scientists have described the whole display as {b12}. We are backing away slowly now, so as not to disturb the {b5}.',
    ] },
  { id: 'ssh-0010', shape: 'recipe', title: 'A stew for difficult Tuesdays',
    voice: 'a television cook with nothing left to lose',
    blanks: ['span', 'animal', 'liquid', 'texture', 'count', 'smalls', 'manner', 'object', 'sound', 'doing', 'place', 'snack', 'colour', 'excuse'],
    pages: [
      'This recipe has been in {one}’s back pocket for {b1}. It serves two, or one {b2} with ambition. Begin by warming a generous cup of {b3} until it turns {b4}.',
      'Fold in {b5} {b6}, finely chopped. {two} will say this is too many. {two} said the same last time, {b7}, then had seconds.',
      'Stir with {b8:a} until you hear {b9:a}. Do not stop for {b10}, however tempting.',
      'Serve at once in {b11}, topped with {b12}. The finished dish looks {b13} and smells faintly of {b3}. Leftovers keep for {b1}, although nobody has ever checked. If {one} asks what it is called, say “{b14:^}” and leave the room.',
    ] },
  { id: 'ssh-0013', shape: 'legend', title: 'The legend of {one} and {two}',
    voice: 'an elder by a fire who was definitely there',
    blanks: ['name', 'mood', 'clothing', 'animal', 'shout', 'liquid', 'doing', 'span', 'place', 'object', 'colour', 'grand', 'snack'],
    pages: [
      'Long ago, in the kingdom of {b1}, there lived two heroes. {one} was known across the land for being {b2}. {two} wore {b3:a} and was respected by {b4:s} everywhere.',
      'One night a voice cried “{b5:^}!” and the last of the {b6} was gone. Without it, the people could only sit about {b7}. Somebody had to go.',
      'They travelled for {b8}, past {b9}, until they met a giant {b10}, entirely {b11}. It was {b12}, but {one} bowed, and {two} offered it {b13}.',
      'The giant wept. It handed back the {b6} and asked only to be remembered. And so, each year, the people gather at {b9} to salute the {b10} and feel {b2} together.',
    ] },
  { id: 'ssh-0016', shape: 'apology', title: 'A formal apology',
    voice: 'somebody reading a statement written by a lawyer',
    blanks: ['place', 'gadget', 'grand', 'liquid', 'doing', 'animal', 'shout', 'smalls', 'sound', 'manner', 'clothing', 'span', 'mood'],
    pages: [
      'To our neighbours, passers-by and anyone who was near {b1} on the day in question. We, {one} and {two}, wish to apologise for the {b2}, and for everything that came out of it.',
      'At the time, it seemed {b3} to fill it with {b4}. We now accept that {b5} beside {b6:a} was unwise, and that shouting “{b7:^}!” did not help.',
      '{two} would like to add that the {b8} were already loose. {one} would like to add {b9:a}, for effect.',
      'We have since returned the {b6}, apologised {b10} and wrapped the {b2} in {b11:a}. We can promise that nothing like this will happen again for at least {b12}. Yours sincerely, and still slightly {b13}, {one} and {two}.',
    ] },
];
```

How a page reads once filled: "If you own one, stay calm. Cover it with a **cardigan**, leave it **under the
stairs** and offer it **pickled onions** until help arrives."

### 6.2 Requests and house words: 24 kinds

`content/kinds.ts`: `KINDS[kind] = { form, asks: { ask, eg }[] /* exactly 3 */, house: string[] /* 20 */ }`. A blank
without its own `ask` uses `asks[hash32(storyId + ':' + blankId) % 3]`, so both phones agree. That is 72 requests
and 480 house words. Requests are at most 70 characters, examples at most 30. House words are at most 30 code
points and unchanged by `cleanWord`.

The best requests are specific and a little personal: they send the player to a memory, not a dictionary. Never
ask for a part of speech.

| Kind | Form | One request (example) | Some house words |
|---|---|---|---|
| `mood` | adj | How a cat feels about rain (deeply betrayed) | suspicious, freshly buttered, overdressed |
| `texture` | adj | What old soap is like (slippery) | crumbly, damp at the edges, squeaky |
| `grand` | adj | A word for a very good sandwich (magnificent) | legendary, unnecessary, award-winning |
| `colour` | adj | A colour nobody paints a bedroom (mustard) | beige, traffic-cone orange, pond green |
| `liquid` | stuff | Something you would not want to swim in (gravy) | cold soup, custard, lukewarm tea |
| `snack` | stuff | A snack your partner guards (pickled onions) | cheese ends, emergency biscuits, dry cereal |
| `place` | place | Somewhere you would never go on holiday (a car park) | a lay-by, the lost property office, a lift |
| `nook` | where | Where lost things turn up (under the stairs) | behind the fridge, in a boot, up a ladder |
| `object` | one | Something you would not lend out (cast-iron pan) | teapot, folding chair, single oar |
| `gadget` | one | A machine that has let you down (toaster) | hand dryer, label maker, talking scale |
| `clothing` | one | Something to wear with false confidence (cape) | cardigan, paper hat, borrowed anorak |
| `animal` | one | An animal that would make a good boss (badger) | goose, tired pony, crab |
| `job` | one | A job you would be oddly good at (lighthouse inspector) | bell tuner, cheese witness, fog manager |
| `chore` | ing | A chore you put off, ending in -ing (descaling the kettle) | ironing socks, bleeding a radiator |
| `doing` | ing | What your partner does when alone, ending in -ing (humming) | pacing, whispering to bread, waving |
| `count` | count | A number that sounds made up (47) | eleven, 612, nine and a half |
| `span` | span | How long a bad film feels (three weeks) | an afternoon, forty minutes, most of March |
| `smalls` | many | Small things at the bottom of a bag (receipts) | buttons, spare keys, loose raisins |
| `sound` | sound | A sound a machine makes (clonk) | sad whistle, distant honk, wet pop |
| `manner` | way | How you walk on ice (cautiously) | with great dignity, sideways, like a duke |
| `shout` | say | What you say when you drop something (crumbs) | not again, everybody down, my soup |
| `compliment` | say | A compliment for a dog (what excellent ears) | you smell of toast, nice elbows |
| `excuse` | say | A poor reason for being late (there was a goose) | my shoes were asleep, I was busy blinking |
| `name` | name | A grand name for a small boat (The Damp Duchess) | Lord Biscuit, Upper Wobbling, Doris |

`{one}` and `{two}` never appear in a request. Where a request says "your partner", solo without a partner uses the
next of the three asks that does not.

### 6.3 One story's requests in full (`ssh-0001`)

| Blank | Request | Example |
|---|---|---|
| b1 `mood` | How a cat feels about rain | deeply betrayed |
| b2 `liquid` | Something you would not want to swim in | gravy |
| b3 `place` | Somewhere you would never go on holiday | a car park |
| b4 `grand` | A word for a very good sandwich | magnificent |
| b5 `object` | The first thing you would save from a sinking boat | teapot |
| b6 `chore` | A chore you put off, ending in -ing | descaling the kettle |
| b7 `count` | How many pillows is too many | 47 |
| b8 `smalls` | Small things at the bottom of a bag | receipts |
| b9 `sound` | A sound a machine makes | clonk |
| b10 `doing` | What your partner does when alone, ending in -ing | humming |
| b11 `colour` | A colour nobody paints a bedroom | mustard |
| b12 `manner` | How you walk on ice | cautiously |
| b13 `shout` | What you say when you drop something | crumbs |

### 6.4 Voices

Thirty, one per story, in the style of the six above. More for tone: "an estate agent hiding a leak", "a referee at
a very gentle match", "someone reading their own diary by accident".

### 6.5 Small banks (`content/lines.ts`)

Barnacle's solo end lines, 12: "I stand by every word." · "I have never seen that story before in my life." · "You
brought the sense. I brought the raisins." · "That one goes in the good drawer." Barnacle never uses a pronoun for
itself other than "I", and never mentions the partner's absence.

### 6.6 Content tests (`content/content.test.ts`)

- `lintDeck` clean twice: with `textOf` = title (`maxLen: 60`) and with `textOf` = the joined pages (`maxLen: 1100`).
- Every `{…}` in a title or page matches `TOKEN`; titles use only `{one}` and `{two}`.
- Blank count, word count, page count and page length are within 4.1; `blanks[i]` first appears in order as `b(i+1)`;
  every blank is used; each name appears at least twice.
- `:a` only on forms `one` and `sound`; `:s` only on `one`; `:^` only on `say` and `name`. (`grand` with `:a` is
  the one adjective exception: "a majestic front".)
- 30 stories, 3 per shape, unique ids and titles; each has at least 4 custom asks and a voice of at most 60
  characters.
- 24 kinds, 3 asks and 20 distinct house words each; every house word survives `cleanWord` unchanged.
- **Smoke read**: each story assembled with 20 seeded sets of house words has no `{`, no double space, no `!.` and
  no "a a" / "a an".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Finish | `tier` | `participants` | Result |
|---|---|---|---|
| Story, both halves sealed on the same local day (`sameDay`) | `standard` | both | 4 Shells, 2 Bond XP each; Pair Pearl if first today |
| Story, sealed on different days | `quick` | both | 1 Shell each; Pair Pearl if first today |
| Solo | `quick` | me | 1 Shell, no Pearl |
| Rested | `none` | both | nothing |

`outcome: { kind: 'shared' }`, `mode: 'classic' | 'solo'`, `feed: null`, `summary: { title }`. The keepsake (not for
rested, removed or unshelved solo stories) is `{ moduleId, kind: 'reading', title, by: [the members], preview:
{ glyph: shape glyph, text: first 140 characters of page 1 }, link: link('party-silly-shells', '/r/' + id) }`, title
cut to 60 characters. Shelving a solo story calls `saveKeepsake(k, { id: 'k.' + id })`. Taking a story off the shelf
also calls `removeKeepsake('k.' + id)`.

Stamps, word length, Barnacle's help and speed never change a reward.

### 7.2 Notifications

Only play-kit's two automatic notices (`waiting`, `reveal`), inside its budget. This module sends none of its own.
Nothing is sent for stamps, solo stories or a story opened but not sealed.

### 7.3 Activity feed

- `tried Silly Shells for the first time` (kit).
- `added "An urgent recall notice" to the shelf` (kit, at most once a day for this game).

No contributed word ever appears in the feed or in a notification.

### 7.4 Stats

| Key | Passed by | Read as |
|---|---|---|
| `stories: 1` | each phone, `classic` only | `max` |
| `words: n` | my own words, Barnacle's excluded | `sum` |
| `solos: 1` | me, solo | per member |

No count of who got more stamps, and no count of help used.

---

## 8. Juice and delight

**First thirty seconds.** Tap "Surprise us" and the first request is on screen inside a second, keyboard up:
"What your partner does when alone, ending in -ing." You are smiling before you know what the game is.

- Each sealed word drops into a row of small shells along the bottom with `sfx.play('place')` and a light haptic;
  the shells rock when a new one lands. They show that a word is in, never which.
- Requests slide in from alternating sides, 180 ms.
- "Barnacle, help" makes the otter glance sideways before the word appears.
- Sealing: the shells close in a ripple (40 ms apart), then `partySfx.seal()`.
- The pop: the big shell opens a crack, holds for `popDelay`, then opens with `partySfx.pop()`.
- In the book, contributed words settle in 60 ms after the page text, in reading order, so the eye lands on them.
- A stamp thumps onto its word with `partySfx.stamp()`. The partner finds it there later.
- A story made only of the couple's own words (no Barnacle help) shows "All your own words." on the end card.

**After a month.** Ten shapes that never repeat back to back; three shells to choose from; the shelf, which is
better on the second reading because "What we asked" explains the jokes; and the same partner turning up with
"cheese ends" for the ninth time.

No confetti on a normal story. `celebrate('shells')` fires once, on the couple's very first one.

---

## 9. Accessibility and settings

- Authors are told apart by underline style (solid, dotted, wavy for Barnacle) as well as colour, in the book and on
  the story page. The legend names each style.
- On the story page each contributed word is followed by visually hidden text "(Sam’s word)". The book's page
  announcement is the kit's.
- The request is the field's accessible name; the example is its description. Moving to the next request announces
  "Word 4 of 7" and the request (polite).
- The counter is announced only at 30 of 30: "That is all the room there is."
- Everything works from a hardware keyboard: Enter for Next, Escape to leave the book. After closing the book, focus
  goes to the end card's heading.
- Touch targets are at least 44 px; chips wrap; no horizontal scroll at 360 px or at 200% text size. The footer
  stays above the keyboard (`useKeyboardInset`).
- Reduced motion: no slides, ripple, rocking or scribble delay; the pop is a cross-fade.
- Colours come from semantic tokens and member colours; both themes.
- No settings of its own. Fences, heat and Tonight come from Comfort; sound and haptics from the app.
- Copy avoids "still waiting", "should", "must", "wrong", "fail" and any pronoun for a partner.

---

## 10. Acceptance checklist

1. From the lobby, "Surprise us" shows the first request with the field focused, with no story text anywhere on
   screen or in the DOM.
2. A 13-blank story gives one partner 7 requests and the other 6, strictly alternating in reading order.
3. Reloading in the middle of filling restores every word and the current position.
4. A half-filled story cannot be sealed; "Let Barnacle fill the rest" completes it and marks those words as
   Barnacle's.
5. Before both halves are sealed, neither phone's document cache holds the other's words, and no copy mentions the
   partner's progress.
6. Both phones show the same story text, title and marks, and exactly one reading document and one keepsake exist.
7. Each partner is paid once, including after a reload of the end card and when finishing on different days.
8. Same-day halves pay `standard`; halves on different local days pay `quick`; both phones agree when their time
   zones differ.
9. "an umbrella", "a unicorn", "an hour", "badgers", "cups of tea" and "Crumbs!" (with no stray full stop) all come
   out right in a real story.
10. A partner word equal to an earlier word in the prose is never marked in the wrong place in the book, and is
    marked in the right place on the story page.
11. Only the partner's words can be stamped; the stamp shows on both phones' story page; stamping another word moves
    it.
12. Solo plays start to finish offline and unpaired, repeats no house word, pays 1 Shell and no Pearl, and reaches
    the shelf only when asked.
13. A story whose topic is fenced after dealing shows the resting screen on both phones, with no hint whose fence
    it was, and pays nothing.
14. A shelved story still opens after its play-kit session has been deleted.
15. Taking a story off the shelf removes it and its keepsake on both phones, and a later pop does not bring it back.
16. Launched from Moonpath, both phones join one session and return with a summary line of at most 80 characters.
17. A fourth banked story is refused with the "full tide pool" line, and the other away actions still work.
18. At 360 px, in both themes, with the keyboard open, the request, field and Next button are all visible.
19. **Two phones.** B goes offline. A fills and seals two stories. B, still offline, starts and seals one of their
    own, then reconnects: B's lobby lists A's two halves. B fills one and sees the pop at once with A's app closed.
    A opens the app: that story pops with the same text, and B's third story asks for A's words. Each partner's
    Shells are granted once per story and the Pair Pearl once for the day.

---

## 11. Build notes

Size **S**: about 600 lines of code plus content. One focused session if the logic and its tests come first.

### 11.1 File breakdown

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | `defineFeature`: title "Silly Shells", tagline "Blind word swaps, read aloud.", icon 🐚, `shelf: 'party'`, `models: ['coop', 'async-turns']`, `minutes: [2, 8]`, `needsPartner: false`, `soloPlay: 'stand-in'`, `offlineSolo: true` | 20 |
| `App.tsx` | providers, launch handling, routes | 60 |
| `config.ts` | 4.1 constants, deck definition, collection names, types | 50 |
| `logic/words.ts` | `cleanWord`, `prepare`, `articleFor`, `pluralOf`, `capFirst` | 80 |
| `logic/assemble.ts` | `TOKEN`, `assemble`, `splitBlanks`, `makeReading`, `bookHighlights`, `bookPages` | 90 |
| `logic/flow.ts` | `viewOf`, lobby rows, `houseWord`, `askFor` | 60 |
| `store.ts` | offer, drafts, readings, stamps, removal, finishing | 100 |
| `Lobby.tsx`, `NewStory.tsx` | 3.1, 3.2 | 100 |
| `Fill.tsx` | the fill screen and check list, shared by session and solo | 90 |
| `SessionScreen.tsx`, `Solo.tsx` | view switch, sealed, pop, end card | 120 |
| `StoryPage.tsx`, `StoryText.tsx` | 3.7 and exact marks | 70 |
| `content/*` | stories, kinds, lines, content tests | data |
| `e2e.play.mjs`, `README.md` | scenario; deviations | 80 |

### 11.2 Pure logic that needs unit tests

- **Splitting**: 10, 13 and 14 blanks; either member first; no blank lost or shared.
- **`cleanWord`**: `'  “Pickled   onions”. '` → `Pickled onions`; `'“ok”.'` → `ok`; `'...'` and `'{}'` → empty;
  `'crumbs!'` unchanged; 31 otter emoji → 30, never half of one.
- **`articleFor`**: *an* umbrella, uninvited gull, hour, honest mistake, onion, usher, 8-ball, 11 o’clock snack, 18
  geese, FBI agent, MRI, élan, “odd” hat, urgent goose, unidentified smell; *a* unicorn, ukulele, hotel, one-eyed
  cat, user, utensil, union, euphonium, yacht, 110 geese, UFO, NASA mug, a word that is only 🦦.
- **`pluralOf`**: teapots, boxes, cups of tea, badgers in a hat, scissors, buses, glasses, berries, keys, sea otters,
  mice, sheep, quizzes, postmen, humans, left feet, Potatoes, octopuses, R2.
- **`assemble`**: names, possessive, repeated blanks, capitals, dropped full stop after `!`, a word of `{b2}` typed
  by a player, a display name of `{two}`; every mark satisfies `text.slice(at, at + len)` = the word.
- **`bookHighlights`**: the collision case drops the mark; "A pie and a pie." with both pies contributed keeps both.
- **`viewOf`**: every row of 4.8. **`houseWord`**: deterministic, never repeats within a story.

### 11.3 `e2e.play.mjs` scenario

A starts with "Surprise us", fills with one use of "Barnacle, help", reloads half-way, seals. B opens the row, fills,
seals, sees the pop, pages to the end, closes, stamps a word. A pops the same story; compare the two transcripts for
equality; check A's stamped word shows B's stamp. Then A plays one solo story and shelves it; B sees it. Screenshots:
lobby, request, check list, sealed, book page, end card, story page, in both themes.

### 11.4 Kit and platform assumptions, with fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| 1 | play-kit's built catalog row for this game has `solo: false` | This spec wins: solo is yes. File `docs/requests/party-silly-shells--catalog-solo.md` asking for `solo: true`. Nothing in this module depends on it |
| 2 | `finishPlay` accepts an id with no session document (solo) | Skip the solo reward and note it in the README |
| 3 | `useDeck().deal` works offline and marks cards as seen | Solo and "New story" show the sheet's error state offline |
| 4 | `ReadAloudBook` marks the first match of each highlight | Already handled by `bookHighlights`. Ask the stage-kit owner for an optional `at` on highlights; when it lands, pass exact positions and delete the workaround |
| 5 | The book gives the first author seen the solid line, the second dotted, later ones wavy | Barnacle may get another style when its word comes first. Accept it in the book; the story page is always exact |
| 6 | `saveKeepsake` with an existing id returns the first one unchanged | Check with `useKeepsakes` before saving |
| 7 | `lintDeck` near-duplicate and stem rules suit long texts | Run the title lint through the kit and keep only the banned-phrase and gendered-word rules for pages |

### 11.5 Risks

- **The stories are the game.** The code is small; keep at least half the session for writing and reading aloud. Cut
  any story that is only funny once you know the answers.
- **Grammar around blanks.** Players type verbs where nouns were asked. Phrase the request so the example does the
  teaching, and read the smoke-test output rather than trusting it to be empty of errors.
- **Leaks.** Titles, shape names and requests are visible before the pop. Read all of one side's requests together
  and make sure they do not tell the story.
- **Kits in progress.** Build `logic/*` and `content/*` first; they need no kit except `hash32`, `segmentHighlights`
  and `lintDeck`.

### 11.6 v1 versus later

**v1 (must):** template engine with split blanks and helpers; private drafts; sealed fill; pop, book and end card;
shelf and story page with exact marks and "What we asked"; stamps; solo with Barnacle; keepsake; rewards; quick start
and Moonpath launch; 30 stories, 72 requests, 480 house words; unit, content and two-phone tests.

**v1 (if time allows):** shell-row animation; "All your own words."; the otter's sideways glance.

**Later:** stories written by a partner for the other to fill; "All about you", where one partner fills every blank
about the other; illustrated readings with `party-canvas-kit`; one-phone play once `FLAGS.onePhone` is on; 60 stories;
sharing a story as an image; a sequel that reuses three words from an old story.

---

## Changes

Review pass; look here if you had already started.

- 4.7: a resting story that only I have sealed is withdrawn when possible, so it does not hold a bank slot; launched
  sessions get a way back to Moonpath from the resting screen.
- 11.1: manifest fields given in full. The six sample stories were checked by script against 4.1 and the token rules of
  6.6 and pass.
