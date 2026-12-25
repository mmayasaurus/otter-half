# Otterglyphs (`party-emoji`)

> Say it in emoji. Three guesses.

**Kind:** feature · **Size:** M · **Priority:** 2 · **Depends:** `party-deck-kit`, `party-play-kit`, `party-stage-kit`
**Route:** `/f/party-emoji` · **Folder:** `src/features/party-emoji/`
**Shares its shape with** Doodle Drift (`party-doodle`): same round lifecycle, same veil, same settling. Never import
from it; features do not import features.

---

## 1. Summary and fantasy

One partner gets a phrase and a tiny emoji budget. The other gets the emoji, a row of blanks and three guesses. It is
the game couples already play by accident in their messages, with a host otter, a shared run and a shelf that fills
with a private picture language.

- **The feeling:** "how on earth did you get that from a sofa, a detective and a cold face?"
- **First thirty seconds:** the lobby opens with a glyph already waiting, or with three phrases to choose from. Emoji
  drop onto wet sand with a soft plop as they are tapped. Nobody reads any rules before doing something silly.
- **After a month:** the phrases that matter are the ones the couple wrote for each other; the shelf is a record of
  how the two of them think; hard phrases bar the obvious emoji, so old habits stop working; the long run is worth
  protecting together; and "From the shelf" keeps asking whether they still know what 🛏️🕵️🏃🥶 meant.
- **Co-op always.** Points, run and shelf belong to the pair. There is no per-partner score and no comparison of who
  guesses or encodes better.

Words used in the interface: a *glyph* (the emoji message), the *maker*, the *guesser*, a *spare* (backup emoji), the
*run* (glyphs solved in a row; never the word "streak"), the *shelf* (past glyphs), a *bottle* (a phrase you wrote
for a later round).

---

## 2. Modes and two-player model

| Mode | Id | Model | What syncs | Length |
|---|---|---|---|---|
| Glyph | `classic` | T: async first, live by nature | one Match kit match per glyph | maker about 60 s, guesser about 40 s |
| Trade | `trade` | S: both make at once, then swap | one small set document plus ordinary glyph matches | two glyphs each, 5 to 7 minutes |

There is no separate live mode. When both phones are open the same documents arrive within about a second, so the
maker watches guesses land one by one. Nothing depends on both being online.

### 2.1 What each partner sees and does

| Step | Maker's phone | Guesser's phone |
|---|---|---|
| Choose | Three phrases worth 1, 2 and 3 | nothing |
| Compose | Budget row, emoji keyboard, up to two spares | nothing |
| Send | "On its way" and at least two next things to do | Turn notice; the glyph under "For you" |
| Guess | If open: each guess appears as it is made, spares pop out by themselves | Glyph, blanks, three tries |
| Result | The same result card | The same result card, plus the stamp tray |
| Next | "Make one" | "Send one back" |

Roles swap by invitation, not by a lock: after a result the guesser's main button is **Send one back**. Either partner
may make a glyph at any time while fewer than five of theirs are floating.

### 2.2 Alone, offline, not paired

- **Partner away:** make and send up to `MAX_FLOATING` = 5 glyphs, write bottles, browse the shelf, play "From the
  shelf". The waiting view always offers two of these. Nothing ever says the partner has not answered.
- **I am offline:** composing works fully if the offer was already dealt or the deck pack is cached. Sending packs the
  glyph on my desk and sends it on reconnect. Guessing needs a connection (compare-and-set); typed text is kept.
- **Not paired:** `soloPlay: 'prepare'`. The lobby, `/make` and bottles work; Send is wrapped in `PartnerGate` and the
  finished glyph stays on the desk ("It will keep. Send it when your partner arrives.").

### 2.3 Match seats

The maker creates the match on Send with `first: 'partner'`. So **seat 0 is always the guesser** and the only mover;
**seat 1 is always the maker**, who is also `startedBy`. The match has no maker moves.

---

## 3. Screens and flows

`App.tsx` renders `<PartyProviders moduleId="party-emoji">` around the routes. Every screen renders its own `Screen`.

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/make` | Maker's desk (async) |
| `/m/:id` | One glyph: guess, watch or result, chosen by state and seat |
| `/set/:id` | Trade |
| `/shelf` | Shelf |
| `/g/:month/:id` | One shelf glyph |
| `/bottles` | Phrases I wrote |
| `/go/:blob` | Entry from the Sandbar or Moonpath (section 4.10) |

### 3.1 Lobby (`/`)

Purpose: get into a glyph in one tap.

Top to bottom:
1. **Run card**: "Run of 6" in display type, "Longest 11 · 84 points together" under it. At run 0 and no history:
   "Your first glyph starts the run." At run 0 with history: "Fresh run. Longest so far: 11."
2. **For you**: glyphs waiting for my guess, oldest first. Row: the emoji themselves (24 px, one line), "Worth 3 ·
   Idioms", and "2 tries left" once started. Tap opens `/m/:id`. If none, the section is absent.
3. **Main button**: "Make a glyph" (primary when "For you" is empty, secondary otherwise). If my desk holds an
   unfinished glyph: "Back to your glyph". If it holds a packed one: a `Card` "Packed and ready. It goes out when you
   are back online."
4. **Trade now**: only when `usePresence()` shows the partner in the app. "{name} is here. Trade two each?" with a
   "Start a trade" button. If an open trade exists the card reads "A trade is under way" and "Join".
5. **Out there**: my floating glyphs. Row: emoji, "Floating" or "2 tries left". Tap opens the maker's watch view.
6. **From the shelf** (section 4.9): one old glyph, phrase hidden, "Do you still know it?".
7. **Links**: `ListRow` "Shelf · 47 glyphs", `ListRow` "Phrases in bottles" with "3 of yours waiting" (and, when
   `partnerWaiting > 0`, "some from {partner}"; never a text).

Header menu: "How it works" (a `Sheet` with three illustrated lines), "Comfort" (`ComfortPanel`), "Settings".

- **Loading:** run card and two row skeletons, only while the local cache has not been read.
- **First visit:** `HostLine` "Pick a phrase, spell it in emoji, see what your otter half makes of it."
- **Error:** a toast only for actions; the cached lobby always renders.

### 3.2 Maker's desk (`/make`)

`SessionShell` with title "Make a glyph", exit back to the lobby (the desk keeps everything). Two steps on one route.

**Step 1: pick.**
- Three `PromptCard`s stacked: phrase, category chip, value as one to three shell pips with the text "Worth 2". A hard
  card also shows its barred emoji: "Without 🌧️ ⛈️ 🌩️". A bottle shows a small bottle and "From a bottle" (the author
  is shown only after the result).
- Under them: "Three new" (once per offer, then it disappears) and "Write your own" (opens a `Sheet` with one
  `TextField`, limit 40, live validation from 4.2, "Worth 2").
- Tapping a card selects it and moves to step 2. "Back to phrases" is available until the first emoji is placed.
- `CardMenu` on pack cards ("Not for us").
- **Loading:** three card skeletons. **Deck error:** `EmptyState` "The phrases are stuck in the net." with "Try
  again" (`deck.retry()`) and "Write your own". **Empty offer:** same state with "Your comfort settings leave nothing
  here right now." and "Write your own".

**Step 2: compose.** From top to bottom, no page scroll at 360 × 640:
- Phrase, small, with its value: "stealing the blankets · worth 2".
- **Glyph tray**: one slot per budget emoji. Filled slots show the emoji at 40 px, empty ones a dent in the sand.
  Tap a filled slot to select it: a small bar offers move left, move right, remove. Dragging a filled slot reorders it
  too. "3 to 5 emoji" sits under the tray and turns into "Ready" from the third.
- **Spares row**: two smaller slots labelled "Spares. One pops out after each miss." Tapping the row makes it the
  target for keyboard taps (outlined, `aria-pressed`); tapping the tray switches back.
- **Keyboard** (section 3.8) fills the rest.
- Footer: "Preview" (secondary) and "Send" (primary, enabled at three or more emoji).

**Preview** is a `Sheet` showing exactly the guesser's view (glyph, blanks, category, value), with "Looks good, send
it" and "Keep tinkering".

**After Send**: `partySfx.seal`, the tray slides up like a tide-borne note, then a `WaitingPanel` "On its way" with
"Make another", "Watch it" (`/m/:id`) and "Write a phrase for later". At the limit of five: "Five are floating. This one
waits on your desk." with "Browse the shelf" and "Write a phrase for later".

### 3.3 Guess (`/m/:id`, seat 0, no outcome)

- Title "Otterglyphs"; the partner's otter with "{name} made this".
- **The glyph**: centred, large (48 px up to four emoji, 40 px above; wraps to a second row only above 5 at the largest
  text size). Long-press or the "Name them" button lists the emoji labels in order: "sofa, detective, runner, cold
  face". Released spares sit on a second line behind a small "+".
- **Blanks**: one group per word. Little words are printed; other words are blanks with a count under the group:
  `_ _ _ _ _ _ _ _  the  _ _ _ _ _ _ _ _`. Words already found are filled in.
- Chips: category, "Worth 3 now" (falls as tries are used), three shells for tries left.
- **Past guesses** as small bubbles, newest last, with found words underlined and "found: beans" read to assistive
  technology.
- **Input**: `TextField` (`autoCapitalize="none"`, `autoComplete="off"`, `spellCheck={false}`, `enterKeyHint="send"`,
  max 40) and "Guess". It stays above the keyboard through `useKeyboardInset`; the glyph shrinks to 32 px and stays
  visible while typing.
- Menu: "I'm stumped" (confirm: "Show the phrase? The run starts fresh."), "Comfort".
- **After a miss**: the input clears, a gentle line appears ("Not that one, but **bed** is in there" or "Not that
  one"), found words fill in, and the next spare pops out if there is one.
- **Offline:** button reads "Needs a connection"; a guess in the box is kept.
- **Missing:** if the match is gone, look for its id in the shelf months I have loaded, then in the current and
  previous month; if found, replace the route with `/g/:month/:id`; otherwise `EmptyState` "This glyph has drifted off."
  with "Back to the lobby".

### 3.4 Watch (`/m/:id`, seat 1, no outcome)

The phrase, the glyph, my unreleased spares (dimmed, "still in your pocket"), guesses as they come. If the partner is
present: `PartnerOtter` thinking and "{name} is looking at it". Otherwise a `WaitingPanel` "Floating" with "Make
another" and "Write a phrase for later". "Take it back" in the menu while no guess has been made.

### 3.5 Result (`/m/:id`, any outcome; same card on both phones)

1. The glyph, then the phrase flips in under it word by word (skipped with reduced motion).
2. Headline: solved first try "First try!", second "Got it in two", third "Got it in three"; missed "This one got away";
   stumped "Now you know". A solve by completing the board (4.4) uses the same headlines.
3. "+2 points · Run of 7", or "Run starts fresh · Longest 11". A new longest run: "Longest run yet: 7".
4. **Guesses made**, in order. They are half the fun.
5. **Barnacle's version**: for pack cards, a small card "Barnacle would have said 🤫➡️🗣️😱" (the card's `eg`). Never
   shown before the result. Absent for bottles and own phrases; those show "From a bottle by {name}" or "{name}'s own
   words".
6. `StampTray` for the guesser (one stamp for the maker); the maker sees the stamp appear.
7. Heart button (both).
8. Buttons: guesser "Send one back" (primary) and "Next one for you" if another waits; maker "Make another" (primary)
   and "Next one for you" if one waits. Always "Shelf" in the menu.

`dropped` (4.7) shows only "This one slipped back into the sea." and "Make a glyph".

### 3.6 Trade (`/set/:id`)

`SessionShell` with `step`/`steps` over my own tasks (make 1, make 2, guess 1, guess 2) and the partner's otter with one
of "making", "guessing", "done".

- **Make phase:** the desk of 3.2 inside the shell, one phrase after another, with "Glyph 1 of 2".
- **Guess phase:** the guess view, then the compact result (no stamp tray delay; "Next" moves on).
- **Waiting for the other's glyph:** `WaitingPanel` "{name} is still picking emoji" with "Write a phrase for later" and
  "Look at the shelf" (both return here), plus "Finish here" after 60 s.
- **Summary:** `SummaryCard` "3 of 4 solved", "+6 points", "Run of 7", the four glyphs with their phrases, primary
  "Back to Moonpath" (launch) or "Back to Otterglyphs".
- A glyph that is never reached stays an ordinary floating glyph; leaving a trade loses nothing.

### 3.7 Shelf (`/shelf`, `/g/:month/:id`)

- `FilterChips`: All, Solved (default), Hearted, Bottles, Got away. Two columns of `KeepsakeTile`-sized tiles: emoji
  string, phrase, small heart. Months as section headings, newest first; "Load earlier" adds a month.
- Detail: the result card (guesses, stamp, heart, date), menu "Remove from shelf" (confirm; totals stay).
- **Empty:** "Solved glyphs wash up here." with "Make a glyph". Filter empty: "Nothing under that one yet."

### 3.8 The emoji keyboard (`ui/Keyboard.tsx`)

- Tabs: Recent, then the nine themes of section 6.3. Tab strip scrolls sideways inside itself; the page never does.
- Grid of 7 columns, 44 × 44 px keys, 3 px gaps (fits 328 px of content width at 360 px).
- Search field above the grid: matches labels and keywords by prefix; results replace the grid; "Nothing by that name
  on this beach." when empty. Search text is never usable as clue content.
- Barred emoji: 40 % opacity **and** a diagonal strike **and** `aria-disabled` with the label "rain cloud, off the
  table for this phrase". Tapping one plays `tick` softly and shows "Too easy. Try it sideways."
- When the active row is full, keys stay enabled and a tap shows "That's the whole budget. Remove one first."
- Recent: the last 14 emoji used on this device (`localStorage`, wrapped in try/catch).
- The system emoji keyboard is never accepted: there is no text field for the glyph.

### 3.9 Bottles (`/bottles`)

`BottleEditor` for deck `party-emoji.phrases` (label, hint and placeholder come from the registry), my waiting bottles
with edit and remove, and "{name} has some floating for you" when `partnerWaiting > 0`. Empty: "Write something only
the two of you would get."

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value | Meaning |
|---|---|---|
| `TRIES` | 3 | guesses per glyph |
| `MIN_EMOJI` | 3 | fewest emoji in a glyph |
| `BUDGET` | `{ 1: 4, 2: 5, 3: 6 }` | most emoji, by value |
| `MAX_SPARES` | 2 | spares per glyph; not part of the budget |
| `MAX_FLOATING` | 5 | active non-trade glyphs per maker |
| `GUESS_MAX` | 40 | characters in a guess |
| `PHRASE_MAX` | 40 | characters in any phrase |
| `BEST_MIN` | 3 | shortest run that can be a new longest |
| `MILESTONES` | 5, 10, 15, 20, 30, 40, 50, 75, 100, then every 50 | feed lines |
| `DAILY_PAID` | 4 | solved glyphs per member per local day that pay |
| `STALE_DAYS` | 30 | an untouched glyph is put away silently |
| `KEEP_MATCH_DAYS` | 7 | finished match documents kept after settling |
| `TRADE_EACH_DEFAULT` | 2 | glyphs per partner in a trade |

Spares are counted in emoji, in order: spare 1 is released by miss 1, spare 2 by miss 2.

### 4.2 Phrases and the offer

One deck, id **`party-emoji.phrases`** (the id already registered for bottles), three `core` packs `easy`, `medium`,
`hard`, `custom: { maxLen: 40, rate: 3, fromCustom }`, `spacing: { noRepeatCategory: false, noConsecutiveDive: false }`,
`ceremony: false`. No `PackShelf`: the packs are tiers, not toggles.

```ts
type Tier = 1 | 2 | 3;
type Phrase = { text: string; tier: Tier; alts?: string[]; ban?: string[]; eg?: string[] };
// fromCustom(c): { id: c.id, text: cleanPhrase(c.text), tier: 2, depth: 1, heat: 0, category: 'bottle',
//                  topics: c.tags?.topics }
```

`dealOffer(deck, categories?)` runs on the maker's phone only, three calls in sequence:

```ts
const only = { wildcards: false, custom: false };
const e = await deck.deal(1, { categories, packs: ['easy'],   include: only });
const m = await deck.deal(1, { categories, packs: ['medium'], include: { wildcards: false } }); // bottles land here
const h = await deck.deal(1, { categories, packs: ['hard'],   include: only });
```

- The kit applies fences, Tonight, the heat cap and never-repeat. An empty call leaves its slot out (0 to 3 cards).
- `custom.rate` is the average number of cards per bottle, counted only over deals that allow bottles. Only the medium
  deal does, so `rate: 3` (the minimum) means roughly one offer in three while a bottle waits; the default is 8.
- The offer is saved to my private draft the moment it is dealt. Reopening the desk never deals again.
- Once the first emoji is placed, `deck.skip(id)` is called for the offered cards that were not picked. "Three new"
  skips all three and deals again, once per offer. A rejected `skip` is ignored.
- `cleanPhrase(text)`: Unicode NFC, characters other than letters, digits, spaces, apostrophes and hyphens become
  spaces, spaces collapsed, trimmed.
- `phraseProblems(text)` for own phrases, after cleaning: 2 to 40 characters, 1 to 5 words, at least two letters or
  digits, and a non-empty `normalizeGuess`. Messages: "Two letters at least.", "Five words at most.", "Shorter,
  please: 40 characters."
- A bottle that is unusable after cleaning (no letters) is skipped and the medium slot is dealt again with `only`.
  Bottles may have more than five words.
- Own phrases and bottles are worth 2, have the budget of 5, no bars, no alternates, no Barnacle version.
- A bottle my partner wrote is the classic case: they wrote it, I encode it, they recognise their own words. A bottle I
  wrote can also be dealt to me; it plays normally.

### 4.3 The secret

- **Before Send** the offer, pick and composition exist only in the maker's **private** draft document.
- **After Send** the guesser's phone must judge guesses while the maker is offline, and there is no per-feature server
  code. So the answer travels in the match config **veiled**: `veil(text, key)` = `'v1.' + base64url(utf8(text) XOR
  keystream(key))`, keystream = xorshift32 seeded with FNV-1a of `key`, `key` = `rid`. This is an honour-system cover
  against casual sight in synced data and logs, not encryption. Say so in the README.
- The veiled text is `JSON.stringify(Secret)`:

```ts
interface Secret { a: string; alts?: string[]; spares: string[]; card?: string; by?: MemberId /* bottle author */ }
```

- **Display rule:** while `state.outcome === null`, only three things may open the veil: `gameMove`, `boardOf` (found
  words only) and the maker's own views (`mySeat === 1`). `restingCheck` (4.7) may read `card`. Nothing else.
- The phrase never appears in a notice, feed line, presence, match `summary`, `aria` text, `data-` attribute on the
  guesser's phone, or console output.

### 4.4 Judging a guess (`logic/guess.ts`, pure)

Built on the play kit's `normalizeGuess` and `closeEnough`. The kit's whole-string tolerance alone is not enough for
phrases (it would let one word stand in for another), so phrases are compared word by word.

```ts
const LITTLE = new Set(['a','an','the','of','in','on','at','to','for','and','or','with','by','from',
                        'my','your','our','it','is']);
words(t)    // /[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{N}\p{M}]+)*/gu matches, each through normalizeGuess, empties dropped
content(t)  // words(t) without LITTLE; if that leaves nothing, words(t)
squash(t)   // normalizeGuess(t) without spaces
stem(w)     // in order:
            // 1. '-ing' if length >= 6; else '-ed' (not after e) if length >= 5; else '-es' if length >= 5;
            //    else '-s' (not after s) if length >= 4
            // 2. a doubled final consonant becomes single
            // 3. final 'e' dropped if length >= 4
            // 4. final 'y' becomes 'i'
same(g, c)  // closeEnough(g, c) || stem(g) === stem(c)
```

**`hit(guess, answer, alts)`** is true when, for the answer or any alternate `cand`:
1. `squash(guess)` equals `squash(cand)`, or the joined `content` words are equal; or
2. with `C = content(cand)` and `G = content(guess)`: every word of `C` is `same` as a different word of `G` (greedy, in
   order), and `G` has at most one word more than `C` (none more when `C` has a single word).

Word order does not matter. An empty `squash(guess)` is never a hit.

**`board(answer, guesses)`**: the hidden words are the non-little words (all words if every word is little). A hidden
word is *found* when any guess contains a word that is `same`. Per guess only the first `C + 1` content words count
(`C` = number of hidden words); when `C` is 1, a guess with more than one content word finds nothing. This stops a
guess from being a list.

**Solved** means `hit(...)` is true **or** the guess leaves every hidden word found. The second case is a kindness:
between the guesses they have said the whole phrase.

Test vectors (checked against the kit's current `guess.ts`; copy into `guess.test.ts`):

| Answer | Guess | `hit` |
|---|---|---|
| walking the dog | `walk the dog`, `Dog walking!`, `walkingthedog` | yes |
| walking the dog | `wash the dog`, `talk the dog` | no |
| breakfast in bed | `brekfast in bed`, `breakfast in the bed` | yes |
| breakfast in bed | `breakfast`, `lunch in bed`, `in the` | no |
| baking a cake | `bake cake` yes; `make a cake` | no |
| burning the toast | `burnt toast` | no, and yes with alternate `burnt toast` |
| movie marathon | `movie marathons`, `big movie marathon` | yes |
| movie marathon | `the long big movie marathon` | no |
| the calm before the storm | `calm before storm`, `the storm before the calm` | yes |
| a day at the beach | `beach day` | yes |
| hide-and-seek | `hide and seek` | yes |
| on the phone | `phone box`, `on the fone` | no |
| snowball fight | `snow ball fight`, `snowball fights` | yes |

| Answer | Guesses | Found | Full |
|---|---|---|---|
| breakfast in bed | `lunch in bed` | bed | no |
| breakfast in bed | `breakfast on the sofa`, `lunch in bed` | breakfast, bed | yes |
| the calm before the storm | `quiet storm` | storm | no |
| walking the dog | `a cat walk` | walking | no |
| movie marathon | `the long big movie marathon` | movie | no |
| on the phone | `phone box` | none | no |

Because irregular verb forms do not share a stem (`burnt`, `slept`, `caught`), content authors list them as alternates.

### 4.5 The glyph as a Match kit game (`logic/game.ts`)

```ts
interface GlyphConfig {
  rid: string;                 // newId(); veil key and dedupe id (trade: '<setId>.<memberId>.<slot>')
  value: Tier; cat: string;    // category id, 'bottle' or 'own'
  src: 'card' | 'bottle' | 'own';
  glyph: string[];             // 3..BUDGET[value] keyboard emoji
  shape: ShapeWord[];          // for the blanks; computed once by the maker
  veil: string;                // veil(JSON.stringify(Secret), rid)
  set?: string; slot?: number; // trade only
}
type ShapeWord = { w: string } | { n: number };   // printed little word | number of letters and digits

interface GlyphState extends GlyphConfig {
  guesses: { t: string; at: number }[];
  spares: string[];            // released so far, in clear
  outcome: null | 'solved' | 'missed' | 'stumped' | 'dropped';
  points: number;
}
type GlyphMove = { k: 'guess'; t: string } | { k: 'stumped' } | { k: 'drop' };

export const glyphGame = defineGame<GlyphState, GlyphMove, GlyphConfig>({
  id: 'party-emoji', name: 'Otterglyphs', icon: '🗿', coop: true,
  historyLimit: 4, staleDays: 30,
  rewards: false, feed: false, stats: false,   // finishPlay is the only payer, poster and counter
  keepFinished: Infinity,                      // this module deletes its own settled matches
  setup: ({ config }) => ({ ...config, guesses: [], spares: [], outcome: null, points: 0 }),
  turn: (s) => (s.outcome ? null : 0),
  move: gameMove, result, summary,
});
```

`gameMove(s, m, seat, { now })`:
- `IllegalMove` if `s.outcome` is set or `seat !== 0`.
- `stumped`: `outcome = 'stumped'`, `points = 0`. `drop`: `outcome = 'dropped'`, `points = 0`.
- `guess`: `t` trimmed, spaces collapsed, cut to 40 characters.
  - empty `squash(t)`: `IllegalMove('Type a guess first.')`;
  - same `squash` as an earlier guess: `IllegalMove('You tried that one already.')`. Neither costs a try.
  - append the guess. Solved (4.4): `outcome = 'solved'`, `points = pointsFor(value, misses)`.
  - otherwise, on the third guess `outcome = 'missed'`, `points = 0`; before that, append the next spare from the
    secret, if any, to `s.spares`.

`pointsFor(value, misses) = Math.max(1, value - misses)`:

| Value | First try | Second | Third |
|---|---|---|---|
| 1 | 1 | 1 | 1 |
| 2 | 2 | 1 | 1 |
| 3 | 3 | 2 | 1 |

`result`: `solved` gives `{ winner: 'both', reason: 'solved' }`; `missed`, `stumped` and `dropped` give
`{ winner: 'nobody', reason: outcome }`. `summary`: "3 tries left", "1 try left"; never emoji labels, never a word.

**Reading and writing.** `store/rounds.ts` is the only file that touches the Match kit: it lists
`useCollection('party-emoji.matches')` and writes through `matchActions(glyphGame)` from `@/core/match` (`create`,
`play`, `callOff`; each resolves `{ ok: true, … }` or `{ ok: false, reason, message }` and never rejects). The kit's own
hooks are not needed. Everything is paid, posted and counted once, through `finishPlay`.

### 4.6 Making and sending (`store/desk.ts`)

Draft documents are private (`{ private: true }` on every write): `party-emoji.drafts/<memberId>.desk` for `/make`,
`<memberId>.trade` inside a trade. Composition changes are saved with a 400 ms debounce, and at once on leaving.

**Send**, in order:
1. `glyphProblems(draft)` must be empty: 3 to `BUDGET[value]` emoji, 0 to 2 spares, every emoji on the keyboard, none
   barred (spares included).
2. Not a trade: count my active glyphs without `set`; at five, stop with the message of 3.2.
3. Build the config; merge `{ ready: true }` into the draft.
4. `await db.load` the matches. If one with `config.rid === rid` exists, treat it as sent. Otherwise
   `matchActions(glyphGame).create({ vs: 'partner', first: 'partner', config })`.
5. On success delete the draft.
6. On `offline`, the draft stays `ready` and is shown as packed. While the module is open and the connection returns,
   steps 2, 4 and 5 run again once per reconnect. Opening the desk with a packed glyph offers "Unpack and edit"
   (clears `ready`).

**Take it back** (maker, `moveCount === 0`): `callOff(matchId)`. A guess made at the same moment is called off with it;
if the glyph had already finished it answers `finished` and the result is shown.

### 4.7 Guessing

- `play()` in `store/rounds.ts` calls `matchActions(glyphGame).play` (compare-and-set). The button is disabled while a write is in
  flight, so a double tap cannot spend two tries.
- `conflict` (the same person on two devices): re-read, keep the typed text, show the latest board. If the glyph has
  ended meanwhile, show the result silently.
- `illegal`: the message sits under the field. `offline`: "Needs a connection", text kept.
- **Resting phrases:** `restingCheck` resolves `secret.card` with `useResolved(deck, ids)`. A card with `source:
  'resting'` and no `stale` flag is hidden on **both** phones: no lobby row, no "Out there" row, not counted toward the
  five, and `/m/:id` shows "This card is resting. On to the next." The guesser's phone also plays `drop` quietly. Nobody
  is told why. `stale: true` only means this app build lacks the card; the glyph carries its own text, so it plays on.
  Packed drafts are checked the same way before sending: the draft is discarded with "That phrase has drifted off. Pick
  another."
- Pace: there is no timer anywhere in this game.

### 4.8 Settling once, finishing for me

**`settlePending()`** runs after a final move, on mount of the lobby, a glyph or a trade, and on reconnect. For my
finished, not-dropped matches in ascending `finishedAt`:
1. `month = utcMonth(finishedAt)`; load `party-emoji.shelf.<month>`; skip if entry `<matchId>` exists.
2. Read `party-emoji.tallies/raft` (or zero) and compute `applyResult`.
3. One `db.batch`: `set` the shelf entry with `ifRev: 0`, `set` the tallies with `ifRev:` the revision read (or 0).
4. `ConflictError`: reload both; done if the entry exists, otherwise repeat from step 2, at most five times.
   `OfflineError`: stop; a later run finishes it.

`applyResult(t, r)` returns `{ next, runAfter, newBest }`: `rounds + 1`; solved: `solved + 1`, `points + r.points`,
`run + 1`, `best = max(best, run)`, `firstTry + 1` when there were no misses, `hard + 1` when worth 3; not solved: `run
= 0`. `newBest = solved && runAfter > t.best && runAfter >= BEST_MIN`. `months` gains `month` if new. A miss costs
nothing but the run. `dropped` and called-off glyphs change nothing at all.

**`finishForMe(entry)`** runs the first time I see a settled result (`entry.seen?.[me.id]` unset):
1. `paidToday` = entries of this and last month with `paid?.[me.id] === day.today()`.
2. `tier = solved && paidToday < DAILY_PAID ? 'quick' : 'none'`.
3. `finishPlay({ id: entry id, moduleId: 'party-emoji' }, { tier, mode: 'classic', outcome: { kind: 'coop', stars,
   best: entry.newBest }, participants: [entry.maker, entry.guesser], stats: { rounds: 1, solved: solved ? 1 : 0 },
   bests: { run: entry.runAfter }, feed, summaryLine })`. `stars`: 0 not solved, 1 solved after a miss, 2 solved first
   try; never 3, so the Co-op Pearl comes only from a new longest run. `feed` as in 7.3, else `null`.
4. `db.merge` the entry with `{ seen: { [me.id]: now() } }` and, when paid, `{ paid: { [me.id]: day.today() } }`.

`finishPlay` is idempotent per (id, member), so a crash between 3 and 4 only repeats a no-op. If I return to several
settled glyphs, the lobby shows "2 glyphs came home" as one row; opening each one finishes it. Glyphs not opened within
14 days are finished quietly from the lobby (`tier: 'none'`, `feed: null`).

### 4.9 Hearts, stamps, From the shelf

- **Heart:** `db.merge(entry, { hearts: { [me.id]: true | null } })`. When switching on, also `saveKeepsake({ moduleId:
  'party-emoji', kind: 'glyph', title: phrase with a capital, by: [entry.maker], preview: { text: entry.glyph.join('')
  }, link: link('party-emoji', '/g/' + month + '/' + id) }, { id: 'kg.' + id })` then `heartKeepsake('kg.' + id,
  true)`. The emoji go in `preview.text`, because `preview.glyph` is limited to 16 characters and six emoji can be
  longer. Un-hearting calls `heartKeepsake(…, false)` and leaves the keepsake.
- **Stamp** (guesser, one per glyph): `giveStamp(entry.maker, stamp, { moduleId, label: phrase, roundKey: id })`, then
  merge `{ stamp }`. The same stamp again: `removeStamp(id)` and `{ stamp: null }`.
- **From the shelf:** `throwback(entries, dateKey, memberId)` picks one solved entry older than 14 days from the two
  most recent months plus one older month chosen by the same seed. The card shows only the glyph; tapping flips it to
  the phrase and the date with "Knew it" and "No idea" (both just say something kind and close it for today, stored on
  the device). No reward, no stats, no sync. Hidden when there is no candidate.

### 4.10 Trades and entry links

```ts
tradeEach(rounds?: number) = clamp(Math.ceil((rounds ?? 2 * TRADE_EACH_DEFAULT) / 2), 1, 3)   // glyphs per partner
```

- **Moonpath launch** (`usePartyEntry().launch`): set id = `handoffSessionId(launch)`, `each = tradeEach(entry.rounds)`,
  so the catalog's default of 3 rounds, or no number, gives **two glyphs each**. The member whose id sorts first creates
  the set with `ifRev: 0`; the other waits up to 4 s for it, then tries as well; `ConflictError` means join. No lobby.
  Then `nav.go('/set/' + id, { replace: true })`. `entry.filter.categories`, when it names known categories, goes to
  `dealOffer`; other filter fields are ignored. Offline: `EmptyState` "A trade needs a connection to start." with "Back
  to Moonpath".
- **From the lobby:** id = `newId()`, `each = 2`, then `notifyPartner({ id, moduleId: 'party-emoji' }, 'invite',
  'Emoji for emoji? A trade is open.')`.
- **Quick start** (`classic`): my oldest waiting glyph if any, else `/make`. Anything else: the lobby.

Both partners make at the same time, so nobody idles; as soon as I have made mine I guess whatever has arrived. The
glyphs are ordinary matches with `config.set` and `config.slot`; the set document only frames them. They do not count
toward `MAX_FLOATING`. `rid` is `<setId>.<memberId>.<slot>`; if two devices of one person send the same slot, the match
with the lower `startedAt` (then lower id) counts and the other is called off by its maker's phone.

`tradeView(set, matches, entries, meId)` (pure):

| Condition, first match wins | View |
|---|---|
| `set.status === 'done'`, or all `2 × each` slots have an outcome | `summary` |
| I have made fewer than `each` | `make`, slot = lowest free |
| A partner glyph has arrived without an outcome | `guess`, lowest slot |
| Otherwise | `wait` |

On `summary` each phone merges `{ status: 'done' }` and calls once `finishPlay({ id: setId, moduleId: 'party-emoji',
launch: set.launch }, { tier: 'none', mode: 'trade', outcome: { kind: 'coop', stars }, participants, feed: null,
summaryLine })` with `stars` 0 when nothing was solved, 2 when all were, else 1. `summaryLine`: "Solved 3 of 4 in
Otterglyphs", dropped glyphs left out of both numbers; if none remain, "Traded emoji in Otterglyphs". Then `leaveTo`
for a launch. "Finish here" sets `status: 'done', early: true`; unguessed glyphs stay in the guesser's "For you" list.
Rewards for the glyphs themselves come from `finishForMe`, as always.

### 4.11 Housekeeping (lobby mount, online, at most ten writes, best effort)

1. `settlePending()`; then `restingCheck` on glyphs waiting for me.
2. Delete matches that are finished with a shelf entry and older than 7 days; dropped or called off and older than 7
   days; active and untouched for 30 days (also `notify.clear('turn:' + id)`, silently).
3. Delete sets that are done, or older than 7 days, and my trade draft when its set is gone or done.

---

## 5. Data model

### 5.1 `party-emoji.matches` (Match kit; shared; compare-and-set moves)

`state` and `config` as in 4.5. Status `finished` for every outcome, `abandoned` when taken back. About 1 KB each.

### 5.2 `party-emoji.drafts/<memberId>.<desk|trade>` (**private**)

```ts
interface DraftDoc {
  v: 1; rid: string;
  offer: { id?: string; text: string; tier: Tier; cat: string; src: 'card' | 'bottle' | 'own';
           alts?: string[]; ban?: string[]; by?: MemberId }[];   // 0..3 snapshots
  rerolled?: boolean;
  pick?: DraftDoc['offer'][number];
  glyph: string[]; spares: string[];
  skipped?: boolean;            // unpicked cards already returned
  ready?: boolean;              // packed: waiting for a connection
  set?: string; slot?: number;
  updatedAt: number;
}
```

Plain optimistic writes; last write wins between my own devices.

### 5.3 `party-emoji.shelf.<YYYY-MM>/<matchId>` (shared; UTC month of `finishedAt`)

```ts
interface ShelfEntry {
  v: 1; phrase: string; glyph: string[]; spares: string[];   // spares = released ones
  value: Tier; cat: string; src: 'card' | 'bottle' | 'own'; card?: string; by?: MemberId;
  maker: MemberId; guesser: MemberId;
  outcome: 'solved' | 'missed' | 'stumped'; guesses: string[]; points: number;
  runAfter: number; newBest: boolean; at: number; set?: string;
  seen?: Record<MemberId, number>; paid?: Record<MemberId, string>;
  hearts?: Record<MemberId, true>; stamp?: StampId | null;
}
```

Created once with `ifRev: 0`; later changes are merges of the caller's own keys, so the partners never collide.
Barnacle's version is looked up from `card`, not stored.

### 5.4 `party-emoji.tallies/raft` (shared, always `ifRev`)

```ts
interface Tallies { v: 1; rounds: number; solved: number; points: number; run: number; best: number;
                    firstTry: number; hard: number; months: string[] /* newest first */ }
```

### 5.5 `party-emoji.sets/<setId>` (shared)

```ts
interface TradeSet { v: 1; each: 1 | 2 | 3; createdBy: MemberId; createdAt: number;
                     status: 'open' | 'done'; early?: boolean; launch?: PartyLaunch }
```

### 5.6 Settings and device data

- `useMySetting('party-emoji.bigGlyphs', false)`: larger emoji on the guess and result views.
- `useMySetting('party-emoji.nameThem', false)`: emoji labels always written under the glyph.
- `localStorage`: `party-emoji.recent` (14 emoji), `party-emoji.throwback` (date closed). Losing either changes nothing.
- Bottles and fences live in the deck kit.
- No realtime channel is used. `usePresence` is read only to show the partner's otter and the trade card.

---

## 6. Content needed

### 6.1 Phrases: 400 in v1 (600 is comfortable later)

Files `content/easy.ts`, `medium.ts`, `hard.ts`, each lazily imported. Ids `ege-0001…`, `egm-0001…`, `egh-0001…`;
never renumbered.

| Category (`category`) | Easy (1) | Medium (2) | Hard (3) | Total |
|---|---|---|---|---|
| `everyday` Everyday | 40 | 25 | 10 | 75 |
| `idioms` Idioms | 10 | 30 | 45 | 85 |
| `places` Places | 30 | 20 | 10 | 60 |
| `food` Food | 30 | 20 | 10 | 60 |
| `feelings` Feelings | 15 | 20 | 20 | 55 |
| `us` Things we do | 15 | 25 | 25 | 65 |
| **Total** | **140** | **140** | **120** | **400** |

Rules for authors:
- 2 to 5 words, at most 32 characters, lower-case unless a word needs a capital, at least two non-little words
  (`home is where you are` is fine; `on the phone` is not), no digits.
- Easy: things you can point at. Medium: a scene or a situation. Hard: figurative or abstract.
- Everyone can play: no brands, titles, celebrities, real shops, songs, or knowledge of one country; no assumption
  about gender, bodies, children, religion, money, living together (tag `needs: ['cohabiting']` if it matters) or
  drinking. Idioms must be widely known. "Things we do" is about affection and shared silliness, never a complaint
  about a partner.
- `depth: 1`, `heat: 0` for nearly all; at most 15 cards at `heat: 1`. Sensitive topics get their `topics` tag so
  fences work (for example "calling in sick" gets `health`, "the morning meeting" gets `work`).
- `alts`: 0 to 4. Irregular forms, common synonyms for the whole phrase, spelling variants.
- `ban`: hard cards only, 1 to 3 keyboard emoji, the most literal ones. At least 90 of the 120 hard cards have one.
- `eg`: **required.** Barnacle's own glyph: 3 to `BUDGET[tier]` keyboard emoji, none barred. It proves the phrase can be
  encoded with this keyboard and becomes the "Barnacle would have said" line. Be cheeky, not perfect.
- Nothing may hinge on how one phone maker draws an emoji (which way a figure faces, the colour of a heart-shaped
  thing, the time on a clock).

Examples (all original selections and encodings; the builder writes the rest to this standard):

```ts
{ id: 'ege-0001', text: 'walking the dog', category: 'everyday', eg: ['🚶','🐕','🌳'] }
{ id: 'ege-0002', text: 'brushing your teeth', category: 'everyday', eg: ['😁','🦷','🧼'] }
{ id: 'ege-0003', text: 'a day at the beach', category: 'places', eg: ['☀️','🏖️','🌊'] }
{ id: 'ege-0004', text: 'birthday cake', category: 'food', eg: ['🎂','🎁','🎈'] }
{ id: 'egm-0001', text: 'breakfast in bed', category: 'food', eg: ['🥐','☕','➡️','🛏️'] }
{ id: 'egm-0002', text: 'missing the last train', category: 'everyday', eg: ['🏃','💨','🚆','👋'] }
{ id: 'egm-0003', text: 'butterflies in your stomach', category: 'feelings', eg: ['🦋','🦋','😳'],
  alts: ['nervous butterflies', 'butterflies in the tummy'] }
{ id: 'egm-0004', text: 'stealing the blankets', category: 'us', eg: ['🛏️','🕵️','🏃','🥶'],
  alts: ['blanket thief', 'hogging the covers', 'hogging the blankets'] }
{ id: 'egh-0001', text: 'the calm before the storm', category: 'idioms', eg: ['😌','⏳','💨','⚡'],
  ban: ['🌧️','⛈️','🌩️'] }
{ id: 'egh-0002', text: 'spilling the beans', category: 'idioms', eg: ['🤫','➡️','🗣️','😱'], ban: ['🥫'],
  alts: ['spilt the beans', 'letting the secret out'] }
{ id: 'egh-0003', text: 'walking on eggshells', category: 'idioms', eg: ['🦶','🐣','🤫','😬'], ban: ['🥚','🍳'],
  alts: ['treading on eggshells', 'tiptoeing around'] }
{ id: 'egh-0004', text: 'home is where you are', category: 'us', eg: ['👉','😍','🛋️','🔑'], ban: ['🏠','🏡'],
  alts: ['you are my home'] }
```

(`depth`, `heat` and the pack's `tier` are filled in by a small `phrases(tier, rows)` helper.)

### 6.2 Labels and registry

- Category labels: Everyday, Idioms, Places, Food, Feelings, Things we do, From a bottle, Own words.
- The play kit catalog row and the bottle registry row already exist. The catalog's embed default of three rounds is
  read here as two glyphs each (4.10); no change is needed.
- `feature.ts`: title "Otterglyphs", tagline "Say it in emoji. Three guesses.", icon U+1F5FF, `soloPlay: 'prepare'`,
  `needsPartner: false`, shelf and models as the sibling party features, minutes 1 to 10, keywords `emoji, charades,
  guess, phrase, picture, message`, quick action "Make a glyph" to `/make`.

### 6.3 The keyboard: 300 emoji (`content/keyboard.ts`)

`type Key = { e: string; l: string; k?: string }`: emoji, plain label ("sofa and lamp"), extra search words.

| Tab | Count | Covers |
|---|---|---|
| Faces | 44 | joy, love, awkwardness, tiredness, cold, heat, shock, thinking, sneaking, crying, sleeping |
| People | 30 | generic figures walking, running, dancing, sleeping, shrugging; hands, foot, ear, eye, tooth, brain, footprints |
| Animals | 34 | pets, farm, sea (otter included), forest, insects, birds, egg and chick |
| Food | 38 | fruit, bakery, meals, sweets, drinks, cooking tools |
| Things | 42 | home, bathroom, phone, camera, books, keys, money, gifts, clothes, tools, clocks |
| Places | 34 | house, office, hospital, school, beach, mountain, camp, city, castle, transport |
| Sky | 26 | sun, moon, stars, clouds, rain, snow, wind, fire, wave, plants, flowers, seasons |
| Doing | 24 | sport, games, music, art, party, travel, celebration |
| Signs | 28 | arrows, plus, no-entry, repeat, stop, question, exclamation, hearts, hourglass, speech, sleep, sparkles |

Rules: every entry matches `/^(\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)$/u` (one code point, with the
variation selector where the emoji needs it), and is from Emoji 12.0 (2019) or older so both phones can draw it. No
flags, keycaps, joined sequences, skin tones, letters or buttons whose artwork is a word, brands, weapons used as
threats, or innuendo classics as the first items of a tab. Each emoji appears in one tab only. Prefer the gender-neutral
default of a figure where one exists.

### 6.4 Small line banks (`content/lines.ts`, picked with `barnacle.pick(id, bank)`)

| Bank | Lines | Examples |
|---|---|---|
| First try | 12 | "One mind, four paws." · "Remind me never to play cards against you two." |
| Solved later | 12 | "Got there by the scenic route." |
| Got away | 12 | "In fairness, it made perfect sense to one of you." · "Frame it. Discuss it over dinner." |
| Warm miss | 8 | "Not that one, but {word} is in there." |
| Cold miss | 8 | "Not that one. Squint a little." |
| Desk | 10 | "Emoji are cheap. Yours are rationed." |

Tone: dry, fond, on the side of both. Never about who is better, never guilt.

### 6.5 Content tests (`content/content.test.ts`)

- `lintDeck` on all 400 with `textOf`, `maxHeat: 1`, the category list and `require: ['category']`; counts per the
  table in 6.1; id pattern and uniqueness.
- Word, length and non-little-word limits; `phraseProblems` empty.
- `eg` present, on the keyboard, 3 to budget, nothing barred; `ban` on the keyboard and only on hard cards.
- No alternate that `hit` already accepts without it; no two phrases where `hit(a.text, b.text, b.alts)`.
- Keyboard: 300 entries (260 to 330 allowed), the pattern of 6.3, unique emoji, unique non-empty labels, 7 or more in
  each tab.
- Every line bank passes `checkCopy`; no bank line contains fail, lose, wrong, streak, should or must.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

| Moment | Payout |
|---|---|
| Solved glyph, each partner, on first view of the result | tier `quick` (1 Shell), at most 4 per member per local day: the Shells of one `standard` tier |
| Not solved | tier `none`; no penalty |
| New longest run, 3 or more | Co-op Pearl through `outcome.best` (play kit caps it at one a day for the domain) |
| First paid glyph of the day | Pair Pearl, decided and capped by play kit |
| Trade summary | tier `none` (it exists for the Moonpath handoff) |

Never rewarded: speed, sending many, bottles written, hearts, stamps, From the shelf.

### 7.2 Notifications

| When | Sender | Text |
|---|---|---|
| A glyph is sent | Match kit turn notice | "Your turn in Otterglyphs" · "{name} set up a new game." |
| A glyph ends | Match kit, to the maker | "You two finished Otterglyphs!" or "Otterglyphs got away this time" |
| A glyph is taken back | Match kit | "{name} called off Otterglyphs" |
| A trade opens from the lobby | `notifyPartner(…, 'invite', …)` | "Emoji for emoji? A trade is open." |

Never `notifyPartner('turn')` from here. No reminders, nothing about inactivity, never a phrase or emoji from one.

### 7.3 Activity feed

One line, only when `newBest` and `runAfter` is in `MILESTONES`: "reached a run of 10 in Otterglyphs", linking to the
lobby. Everything else passes `feed: null`. Play kit and `saveKeepsake` add their own limited lines.

### 7.4 Stats shown

From `tallies` only: run, longest run, points, "47 of 60 solved", first-try solves, hard ones solved. Shown in the
lobby's run card and at the top of the shelf. Always for the pair.

---

## 8. Juice and delight

| Moment | What happens |
|---|---|
| Emoji placed | It drops 24 px into its dent with a small squash; `sfx.play('place', { pitch })` rising with each slot; `haptics.tap()` |
| Budget full | The dents glow once; `tick` |
| Barred emoji tapped | The key shakes 4 px; the strike flashes |
| Send | Tray rolls up and slides off on a wave; `partySfx.seal`; `haptics.medium()` |
| Glyph opened by the guesser | Emoji pop in left to right, 90 ms apart, `pop` with rising pitch; tap one to make it wiggle |
| Word found in a miss | The word writes itself into its blanks; `match` |
| Miss | The guess bubble drifts down to the list; no buzzer, no red |
| Spare released | It bursts out of a small pocket beside the glyph with "One more from {name}"; `partySfx.pop` |
| Solved | Phrase flips in; first try: `celebrate('shells')` and `partySfx.discovery`; later: `success` only |
| New longest run | `celebrate('pearls')`, the run number rolls up, `haptics.success()` |
| Got away | The phrase surfaces slowly; soft `splash`; Barnacle's version follows after 600 ms |
| Live watching | The maker sees each guess arrive with a pop and may tap the partner's otter to make it scratch its head (local only) |

Never the `fail` or `lose` sound. With reduced motion everything above becomes a 120 ms fade and the text is there at
once. No animation blocks input for more than 400 ms.

Small touches: the lobby's empty "For you" space shows a random three-emoji mutter from Barnacle; a glyph made only of
one repeated emoji gets the line "Bold."; the shelf header writes the couple's three most-used emoji ("Your dialect: 😴
🍝 🛋️", computed from the loaded months, never split by person).

---

## 9. Accessibility and settings

- **Screen readers:** the glyph is a list with one item per emoji, each named by its keyboard label; so the game is
  fully playable by ear. Blanks read as "word 1, 8 letters; the; word 3, 8 letters"; found words are read out. New
  guesses, released spares and the result are announced through one polite live region.
- **Emoji look different on different phones.** "How it works" says so in one line, and "Name them" on the guess view
  gives both partners the same words. Using it costs nothing.
- **Targets** 44 px; the tray works entirely by tap (select, then move or remove), dragging is optional.
- **Not colour alone:** barred keys have a strike and a label; tries have shapes and a number; found words are
  underlined as well as tinted.
- Text scales to 200 %: the keyboard keeps its key size and scrolls; the blanks wrap by word, never inside one.
- Both themes use semantic tokens; the sand tray keeps 3:1 contrast against empty dents in each.
- **Settings sheet:** "Bigger emoji" (`bigGlyphs`: 56 px / 48 px), "Always name the emoji" (`nameThem`), Comfort
  (`ComfortPanel`). Sound, haptics and motion are app-wide.
- No timers, no speed bonus.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs party-emoji` passes, content tests included; 400 phrases in the split of 6.1, 300 keys.
2. A new maker gets from the lobby to a sent glyph in six taps: make, phrase, three emoji, send.
3. The offer shows one phrase per value; leaving and reopening the desk shows the same offer and the same unfinished
   glyph; "Three new" works once.
4. Send is disabled below three emoji; a fifth, sixth or seventh emoji is refused at values 1, 2 and 3 respectively;
   barred emoji cannot be placed as glyph or spare and say why.
5. Every vector in the tables of 4.4 passes as a unit test.
6. With two spares, the first appears on both phones after the first miss and the second after the second, with the
   maker's phone switched off.
7. Points are 3, 2, 1 for a hard phrase on tries one, two and three, and 1, 1, 1 for an easy one; three misses end the
   glyph with 0 points and a run of 0, and nothing is taken away.
8. A repeated guess or an empty one does not use a try; a double tap on "Guess" uses one try only.
9. Before the outcome, the phrase and unreleased spares are not visible in clear in the synced match document, the page
   text, `data-` attributes, notices or the guesser's accessibility tree.
10. **Two phones, async:** A sends a glyph while B is offline, then a second. B comes online, finds both under "For
    you", solves one and misses the other, and sees each result at once. A opens the app later and sees the same two
    result cards, points and run.
11. Both phones open during a guess: the maker's watch view shows each guess within about two seconds, without a reload.
12. If both phones settle the same glyph at the same moment there is one shelf entry and `tallies.rounds` rises by one;
    each member is paid once; reloading `/m/:id` pays nothing more.
13. A fifth solved glyph on one day pays no Shells but still adds points and run.
14. A bottle written by B can turn up in A's medium slot, and B can solve it; the author's name appears only on the
    result.
15. Fencing a topic keeps its phrases out of new offers on both phones, and an already floating glyph on that topic
    disappears for the guesser without explanation and without touching the run.
16. Sending offline shows "Packed and ready"; the glyph goes out once, and only once, after reconnecting.
17. A sixth floating glyph is not sent and stays on the desk; a glyph with no guesses can be taken back.
18. Launched from Moonpath without a round count, both phones land in the same trade with no lobby, make two glyphs each
    at the same time, guess two each, see one summary, and return to `returnTo`.
19. Hearting a glyph puts one keepsake of kind `glyph` on the Sandbar shelf, showing the emoji, even if both heart it.
20. At 360 × 640 the desk, guess view (keyboard open) and shelf have no horizontal scroll and the glyph stays visible
    while typing; light and dark both checked with `scripts/shot.mjs`.
21. Not paired: everything up to Send works and the glyph is kept.
22. No user-facing text contains "streak", "fail", "lose", "wrong", "must" or "should", or says a partner has not
    answered.

---

## 11. Build notes

**Size M:** one focused session. Build in this order: guess logic and tests; keyboard and content skeleton (10 phrases per
tier); game and rounds; desk; guess and result; settling; lobby and shelf; trade; the full 400 phrases; polish.

### 11.1 File breakdown

```
src/features/party-emoji/
  feature.ts  App.tsx  config.ts  README.md  e2e.play.mjs
  logic/
    guess.ts         words, content, stem, same, hit, board, shapeOf            (+ guess.test.ts)
    veil.ts          veil, unveil                                               (+ veil.test.ts)
    game.ts          glyphGame, gameMove, pointsFor                             (+ game.test.ts)
    compose.ts       cleanPhrase, phraseProblems, glyphProblems, toConfig       (+ compose.test.ts)
    tallies.ts       applyResult, isMilestone                                   (+ tallies.test.ts)
    trade.ts         tradeEach, tradeView, tradeSummary                         (+ trade.test.ts)
    throwback.ts     throwback, dialect                                         (+ throwback.test.ts)
  store/
    rounds.ts        the only file that touches the Match kit
    desk.ts          draft, offer, send, retry
    shelf.ts         settlePending, finishForMe, hearts, stamps, months
    trades.ts        create, join, finish
    housekeeping.ts
  content/
    deck.ts  easy.ts  medium.ts  hard.ts  keyboard.ts  lines.ts  content.test.ts
  ui/
    Keyboard.tsx  GlyphTray.tsx  GlyphView.tsx  Blanks.tsx  RunCard.tsx  ResultCard.tsx  Desk.tsx  GuessPanel.tsx
  screens/
    Lobby.tsx  MakeScreen.tsx  GlyphScreen.tsx  TradeScreen.tsx  Shelf.tsx  ShelfItem.tsx  Bottles.tsx
    SettingsSheet.tsx
```

`Desk` and `GuessPanel` are shared by the async screens and the trade. `GlyphView` is the only component that renders a
glyph for reading, so labels, sizes and the live region are solved once.

### 11.2 Pure logic that needs unit tests

- `guess`: both vector tables; accents, apostrophes, hyphens, capitals; empty and symbol-only guesses; all-little
  phrases ("on and on"); non-Latin letters.
- `veil`: round trip with accents and emoji; different keys give different text; malformed input returns `null` rather
  than throwing (the view then behaves as "missing").
- `gameMove`: every outcome; spares with 0, 1 and 2 queued; board completion solving on tries two and three; refused
  guesses change nothing; the maker's seat refused; the input state is not mutated. Also run the Match kit's `testGame`.
- `compose`: limits per value, barred spares, unknown emoji, `shapeOf` counts letters without apostrophes and prints
  little words.
- `applyResult`: first round, run growth, reset, `newBest` at 2, 3 and equal to best, months.
- `tradeEach`: missing → 2, 1 → 1, 2 → 1, 3 → 2, 4 → 2, 9 → 3. `tradeView`: each row of the table, dropped slots,
  duplicate slot matches, early finish.
- `throwback`: same seed gives the same pick; none younger than 14 days; empty list.

### 11.3 `e2e.play.mjs` scenario

1. A opens `/make`, picks the first phrase (`data-testid="offer-1"`; the text is readable on the maker's phone only),
   taps three keys (`data-testid="key"`) and two spares, sends. B's lobby shows one glyph. Screenshot.
2. B opens it, guesses "purple bicycle nonsense": one spare shows on both phones, "2 tries left". B types the phrase the
   script read from A. Both show the same result, "Run of 1". Screenshot both.
3. B taps "Send one back", writes their own phrase "sunday pancakes", sends. A uses "I'm stumped". Both see the phrase
   and "Run starts fresh"; the shelf shows one entry under Solved and one under Got away.
4. B goes offline; A sends two glyphs; B reconnects and sees both.
5. B hearts the first glyph; A's shelf shows the heart.
6. Both open a `/go/` link built with `partyLink('party-emoji', { playlistId, stepIndex, returnTo })`: same trade, two
   glyphs each made in parallel, two guesses each, summary "of 4", then `returnTo`.
7. Reload both on the first glyph: same card, wallet unchanged.

### 11.4 Kit assumptions and fallbacks

Checked by reading `src/core/match`, `docs/api/match.md` and `party-play-kit/guess.ts`: `first: 'partner'` seats the
partner at 0; `config` is stored; `rewards`, `feed` and `stats` may be `false`; `keepFinished` may be `Infinity`; either
seat may call a match off; a non-final guess sends no notice. The rest comes from the kit specs.

| Assumption | If the kit differs |
|---|---|
| `matchActions(game)` is exported by `@/core/match` (true today) | Use `useMatches().create` and `useMatch()`; the `false` options keep them quiet too. Never write match documents by hand. |
| Match kit notice texts cannot be changed | Ship with them. Doodle Drift files the request for wording; do not duplicate it. |
| `deck.skip` accepts pack cards | Skip nothing; the tide only turns sooner. |
| `useResolved` returns `resting` for fenced cards (true today) | Call `useDeck(deck).resolve(ids)` on mount. Never compare with `myFences`: the partner's phone would disagree. |
| `saveKeepsake` with `opts.id` is create-if-absent | Guard with a document `party-emoji.kept/<id>` written with `ifRev: 0`. |
| `giveStamp` takes `roundKey`; `removeStamp` exists | Give once, then disable the tray. |
| `closeEnough` tolerances change | The vector tests catch it; adjust `same`, not the kit. |

### 11.5 Risks

- **Matching that feels unfair** hurts most. Keep the vectors, add every surprise as a new one, and prefer an alternate
  on the card over a looser rule.
- **Phrases that cannot be encoded.** `eg` on every card is the guard.
- **Emoji missing on an old phone.** The Emoji 12.0 ceiling and "Name them" cover it.
- **Settling races.** Only `settlePending` writes tallies; never update them from a component.
- **Bundle size.** Phrases and keyboard are lazy; the first load of `/m/:id` needs the keyboard labels but not the packs.

### 11.6 v1 versus later

**v1:** encoding with budget, bars and spares; three guesses with blanks and found words; points, run and longest run;
bottles and own phrases; the shelf with hearts, stamps and Barnacle's version; From the shelf; trades and the Moonpath
launch; 400 phrases and 300 keys.

**Later:** 200 more phrases; challenge cards ("no faces today"); a movie-night pack written from scratch; a timed live
sprint; reactions from the maker while watching; encoding the same phrase separately and comparing; seasonal key tabs.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 4.5, 4.6, 4.7, 11.4: the Match kit does not export `engine`. Use `matchActions(glyphGame)`; "Take it back" is `callOff`, not `resign`.
- 4.5: game options are `rewards: false, feed: false, stats: false, keepFinished: Infinity`; `minMoves: 50` is gone.
- 4.2: the phrase deck sets `custom.rate: 3`, otherwise bottles would take about eight offers to appear.
- 4.7: a resting phrase is hidden on both phones and a `stale` one plays on.
