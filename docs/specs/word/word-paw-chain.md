# Paw Chain (`word-paw-chain`)

Kind: feature · Size: S (top of the band) · Priority: 3 · Domain: Word Shore (`word-`)
Depends on: `word-kit`, `word-play-kit`, platform (`@/core/sdk`, `@/core/services`, `@/core/ui`, `@/core/fx`,
`@/core/gamekit` for `rng` only, `@/core/nav`, `@/core/registry`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 5, 6, 8).
Not used: Match kit (the chain never ends, so it is not a match), Live kit, `word-duo-kit`, `word-puzzle-kit`.

Build tiers used throughout:

- **v1 core** (must ship): the chain, alternation, own-paw links, knots, a little help, milestones, the Peek sheet.
- **v1 second wave** (fully specified; build in this order, cut from the end): weekly theme and stars, paddling with
  the otter (practice), home widget and today item.
- **Later**: 11.5.

Anything not built is not shown anywhere (no placeholder buttons).

---

## 1. Summary and fantasy

One word chain, one couple, no ending. Sam plays TIDE, which hands Robin an E; Robin plays ELBOW, which hands Sam a
W; and by spring there are three hundred words holding paws down the beach. Each word starts with the last letter of
the one before, and no word may ever appear twice. It is the traditional last-letter chain, played as something two
people grow rather than something one of them wins.

It is fun for two because every word is also a small gift or a small prank: you are always choosing which letter your
partner has to live with. It asks for ten seconds a day, it is always exactly where you left it, and after a few
months it is a long, silly record of what was on both your minds.

| Term | Meaning |
|------|---------|
| **Link** | One word in the chain, with its author and time |
| **The hand-off** | The last letter of the newest link: the letter the next word must start with |
| **Tricky paw** | A link ending in J, Q, X or Z |
| **Boomerang** | A link that starts and ends with the same letter, handing it straight back (KAYAK, ROAR) |
| **Own paw** | A link added after your own link because your partner was away 12 hours or more |
| **Knot** | Changing the required letter because you are stuck; at most one per person per day |
| **Peek** | The sheet of chain facts |

**The first thirty seconds.** Two otters float with one paw stretched out and nothing between them. "Every chain
starts with a word. Any word." You type one. As you type, a line underneath says what you are about to do to your
partner: "Hands Robin an X. Tricky paw!" You link it, the otters clasp paws around the letter, and your partner's
phone says "Sam handed you an X".

**After a month.** The used-word list starts to bite (the easy E words are gone), the alphabet strip has two stubborn
gaps, someone has become known for handing over Ys, the next milestone is always in sight, and the weekly theme
changes what "a good word" means.

---

## 2. Modes and two-player model

One mode: **async turns on shared state** (overview models A and E). There is exactly one chain per Raft. Nobody
wins, nothing is scored, nothing expires. Moves are appended with compare-and-set, so two simultaneous links can
never both land.

### 2.1 Whose turn

| Chain state | What I may do |
|-------------|----------------|
| No links yet | Start it with any valid word. Either partner may. |
| Last link is my partner's | **My turn**, immediately and for as long as I like |
| Last link is mine, less than 12 hours old | Wait. Partner's turn |
| Last link is mine, 12 hours old or more, and it was *not* an own-paw link | I may add **one own-paw link**. Partner may still link at any moment |
| Last link is mine and it *was* an own-paw link | Wait for my partner, however long that takes |

So one person can place at most two links in a row, and the chain always keeps both of you in it.

### 2.2 What each partner sees

| Moment | Sam (acting) | Robin (other phone) |
|--------|--------------|----------------------|
| Sam opens the chain on their turn | Chain scrolled to the newest link, a locked tile with the required letter, keyboard | If Robin has the chain open: "Sam is here" dot on Sam's avatar |
| Sam types | Letters fill the row; the hand-off line updates live | If open: "Sam is reaching for a word…" (never the letters) |
| Sam links STARFISH | The word drops in, paws clasp around the shared letter, the entry area becomes the waiting panel | If open: the word drops in within about a second and the entry row appears with **H**. If not: one inbox item, "Sam handed you an H" |
| Robin links HAMMOCK | Same as above, mirrored; Sam's phone gets the K | Robin's inbox item is cleared |
| Both online | The turns simply bounce back and forth; no inbox items are sent while the partner has the chain open | same |

### 2.3 When the partner is away

- My turn: nothing needs the partner. I link whenever I like.
- Their turn: the waiting panel (3.3) says so without counting the hours at them, and offers paddling with the otter,
  Peek, another word game where it is my turn, and today's Tide Table.
- After 12 hours: "Add one yourself" appears.
- Nothing elsewhere in the app waits on the chain.

### 2.4 Offline and not yet paired

- **Offline**: the whole chain, Peek, link details and practice are readable and usable from cache. Landing a link
  needs the server (compare-and-set). The word I tried stays in the entry row and survives a reload (5.4); when the
  connection returns the button works again. It is not sent automatically, because the chain may have moved.
- **Not paired** (`usePartner() === null`): I may start the chain and, 12 hours later, add one own-paw link. The
  waiting panel shows `WaitingForPartner` with "This chain needs a second paw." and offers practice. Copy that would
  name the partner says "your partner". No notifications are sent.

---

## 3. Screens and flows

Routes inside the feature. The sheets are routes so that links, reloads and Back all work.

| Path | What |
|------|------|
| `/` | The chain |
| `/link/:n` | The chain with the link sheet open on link `n` |
| `/peek` | The chain with the Peek sheet open |
| `/settings` | The chain with the settings sheet open |
| `/practice` | Paddling with the otter (second wave) |

An unknown path, or `/link/:n` with `n` outside 1 to the chain length, replaces itself with `/`.

### 3.1 The chain (`/`)

`Screen` with title "Paw Chain", subtitle "212 links" (none while empty), actions: Peek (`IconButton`, label "Chain
facts"), and a menu with "How it works" and "Settings". Top to bottom:

1. **Notices**, only when they apply: `VouchInbox` (banner variant); the theme strip (3.6).
2. **The chain**: fills the remaining height, scrolls on its own, newest link at the bottom, opens scrolled to the
   bottom.
3. **The dock**, pinned to the bottom with safe-area padding: either the entry dock (3.2) or the waiting panel (3.3).

At 360 × 640 with the QWERTY keyboard showing, at least three links must stay visible above the dock. If they do not
fit, the theme strip collapses first, then the hand-off line merges into the entry row's caption.

**A link row** is 44 px tall:

- A pebble-outlined pill holding the whole word in uppercase Fraunces. Mine lean to the right edge, my partner's to
  the left. The pill has the author's member colour as a 3 px bottom bar, solid or dashed per
  `useOwnerStyle().pattern`, and an `OwnerBadge size="xs"` on the outer corner.
- The first and last letters are bold; the rest are regular weight, so the hand-offs can be read down the chain.
- At most two glyphs inside the pill, in this priority: star, tricky paw, deep find, boomerang. All of them are listed
  in the link sheet.
- Words of 10 to 12 letters step the font down one size; a word never wraps or truncates.
- The whole pill is a button that opens `/link/:n`.

**The joint**: rows sit 14 px apart, and a 22 px pebble centred on that gap (overlapping each row by 4 px) shows
the shared letter, held by two small SVG paws, one from each side, each in its author's colour. Horizontally it sits
midway between the two pills. Variants:

| Joint | Looks like | Label |
|-------|-----------|-------|
| Normal hand-off | two paws around the letter | "joined at H" |
| Knot | a rope knot with the old and new letters, "Y → B" | "knot, Y became B" |
| Own paw | one otter's two paws (same colour) around the letter, with a small curl underneath | "own paw, joined at H" |

The architect's brief draws a self-link "with a small knot". Because knots are also the name of the letter-change
rule, the own-paw link gets its own mark (the curl) so the two are never confused.

**Dividers**: a thin month label where the month changes ("March"); a "New since you were here" line above the first
link I have not seen (5.4), only if my partner wrote at least one of them; and a **buoy** row after every milestone
link ("100 links").

**Long chains**: render the newest 60 links; a button "Earlier links" at the top prepends 60 more and keeps the scroll
position. When scrolled up more than one screen a round button "Back to the end" appears bottom-right. A link arriving
while I am scrolled up does not move my view; the button gains a dot and the label "New link".

**States**

| State | What shows |
|-------|------------|
| Links loading (first cache read) | three skeleton pills; no spinner |
| Empty chain | the two-otter illustration (8), "Every chain starts with a word. Any word.", the entry dock with no locked letter, and three starter chips from 6.3 captioned "Or borrow one:". A chip fills the entry row; it does not send |
| Dictionary loading | chain readable; entry row shows ghost tiles, keyboard disabled, "The dictionary is washing in…" |
| Dictionary error | in the dock: the text for the error code from `word-kit` 3.7 and a Retry (or Reload) button; chain still readable |
| Offline, my turn | entry works; the Link button reads "Link when online" and is disabled; caption "Your word is safe here." |
| Chain incomplete (4.4) | Link button shows its loading state, caption "Reeling in the chain…" |

### 3.2 Entry dock (my turn, own paw, or empty chain)

Top to bottom inside a `position: relative` container that also holds `WordToastHost`:

1. **Prompt line**: "Your turn. **H** is yours." For an own-paw link: "Robin's busy, so this one's an own paw." For the
   empty chain: "Start with any word."
2. **Entry row**: `WordRow` with the required letter as its first tile in the `locked` state (`locked={[0]}`), followed
   by what I type. `length = clamp(letters.length + 1, 5, 12)`, `active`, `shake={entry.shakeKey}`. The first letter is
   already there, so a wrong first letter is impossible.
3. **Hand-off line** (`aria-live="polite"`, from two letters on, blank before that), using the *shown* word:
   - ends in J, Q, X, Z: "Hands Robin an X. Tricky paw!"
   - same first and last letter: "Boomerang! Hands the H straight back."
   - otherwise: "Hands Robin a Y."

   It says nothing about whether the word is valid. Tricky wins over boomerang (XEROX is a tricky paw here and gets
   both marks later).
4. **Actions**: "Stuck?" (`Button variant="ghost"`) on the left, **Link it** (`Button`) on the right, disabled under
   three letters in total.
5. `LetterKeyboard` with `onEnter` = Link it, `onClear` = clear, `enterDisabled` under three letters.

While a link is being sent the button is `loading`, the keyboard is disabled and the row stays as it is.

### 3.3 Waiting panel (partner's turn)

Replaces the entry dock, no keyboard. Contents:

- "Robin has the **H**." with Robin's `OtterAvatar` holding the letter pebble. While `usePresence().state.pawChain ===
  'reaching'`: "Robin is reaching for a word…".
- If an own-paw link will be allowed later: "If Robin's busy, you can add one yourself from 21:40." (`formatClock`; add
  "tomorrow" when it is another day). When allowed: a secondary button **Add one yourself**, which swaps in the entry
  dock. If the last link was already an own paw: "Two of yours in a row. This one's for Robin."
- **Meanwhile** (list rows, hidden when they do not apply):
  1. "Paddle with the otter" → `/practice`.
  2. The newest unread inbox item with `kind: 'turn'` whose `feature` starts with `word-` and is not this module →
     its title and link.
  3. "Today's Tide Table" → `link('word-tide-table', '/')`, hidden unless `getFeature('word-tide-table')` exists.
  4. "Look back along the chain" → `/peek`.
- "Wave a paw" (`useNudge('word-paw-chain:wave')`), shown only when the last link is more than an hour old and a
  partner exists. Disabled state: "Waved".

### 3.4 Stuck sheet

Opened by "Stuck?". Local state, not a route (it belongs to a word in progress).

- Header: "Stuck on **X**?" and a fact line from `openWords` (4.6): "About 100 words start with X, and 97 are still
  free."
- **A little help** (always free, any number of times): "The otter is thinking of a word that starts **XEN…**".
  Pressing again gives another. If there is none: "Even the otter's got nothing. A knot is honourable."
- **Tie a knot**: "Pick any letter and carry on from there. One a day each." A 7 × 4 letter grid (44 px minimum),
  required letter disabled. Picking a letter closes the sheet, sets the locked tile to it, clears what was typed and
  shows a chip above the entry row: "Knot: X → B · Undo". **Nothing is tied until the word lands**: undoing, leaving
  or reloading costs nothing.
- Knot already used today: the grid is replaced with "You've tied today's knot. There's another tomorrow." The help
  above still works.

On an empty chain "Stuck?" is hidden.

### 3.5 Link sheet (`/link/:n`)

A `Sheet` with the word in `WordRow size="md"`, then: "Link 212 · Robin · Tuesday 14 March, 21:40"; the two
neighbours as small text buttons (previous and next link, which replace the route); one line per fact that applies:

- "Handed Sam an H."
- "Tricky paw." / "Boomerang." / "Deep find." / "Own paw: Sam was busy." / "Knot: Y became B."
- "Starred by Sam for *things at a market*."

If my partner wrote it, the link carries a theme, and themes are on: a toggle button **Star it: on theme** / **Starred**.
My own links show no star button. There is no edit and no delete: a link is a link.

### 3.6 Theme strip and theme sheet (second wave)

- Strip, 36 px: "This week: *things at a market*" with a star glyph; tapping opens a small sheet: "A theme is only a
  nudge. Any word still counts. If one of Robin's fits, tap it and give it a star." and "Themes can be switched off in
  Settings."
- Hidden entirely when `word-paw-chain.themes` is off.

### 3.7 Peek (`/peek`)

A full-height `Sheet` titled "Our chain so far". Every value comes from `chainFacts` (4.8). Sections:

1. **Big number**: "212 links" (Fraunces), "since 3 January · about 254 metres of otters", and a `ProgressBar` to the
   next milestone, "38 to 250".
2. **The alphabet**: 26 letter pebbles; a letter that has *started* at least one link is solid, others are ghosted.
   "24 of 26 letters have opened a link. Still waiting: Q, X."
3. **Records**: longest word (tap opens the link) · most common first letter · longest run without a knot.
4. **Hand-offs**: for each partner, `Avatar`, name, and their three most frequent last letters as tiles with counts:
   "Robin mostly hands over Y, E and T." Neutral wording; no ranking, no better or worse.
5. **Tricky paws**: total, and the five newest as word chips that open their links. Empty: "None yet. Somebody play
   JINX."
6. **Small print**: boomerangs, deep finds, knots, own paws, stars. Rows with a zero count are hidden.

With fewer than 5 links, sections 3 and 4 are replaced by "A few more links and there'll be something to tell."

### 3.8 Settings sheet (`/settings`)

"Weekly theme" `Switch` (shared by both, `useSpaceSetting('word-paw-chain.themes', true)`, note "Changes it for both
of you") and `WordPrefsSection` from `word-play-kit` (its calm-mode control has no effect here; there are no clocks).

### 3.9 Paddling with the otter (`/practice`, second wave)

A private, throwaway chain against my own otter. Same link rows, entry row and rules (starts with the last letter,
three letters or more, no repeats within this run), with these differences:

- Lives only in component state. Nothing is synced, rewarded, posted or added to the real chain, and its words are not
  "used" for the real chain.
- I start with any word. The otter answers after 700 ms (instantly under reduced motion) with `otterReply` (4.7).
- Knots are unlimited. If the otter has no reply it ties a knot itself: "The otter ties a knot and picks S."
- "Haul out" ends the run: "14 links with the otter. Longest: HAMMOCK." with "Again" and "Back to our chain". The best
  length is kept in `useMySetting('word-paw-chain.practiceBest', 0)`.
- Works offline once the dictionary is cached.
- If my partner links in the real chain meanwhile, a tappable toast says "Robin handed you a K."

### 3.10 How it works

`HowToSheet` with `useHowTo('word-paw-chain')`; first visit opens it automatically only if the chain is **not** empty
(an empty chain explains itself). Steps in 6.4.

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

```ts
export const MODULE = 'word-paw-chain';
export const MIN_LETTERS = 3;
export const MAX_LETTERS = 12;                    // what fits one readable row at 360 px
export const OWN_PAW_AFTER_MS = 12 * 3_600_000;
export const TRICKY = ['j', 'q', 'x', 'z'] as const;
export const MILESTONES = [25, 50, 100, 250, 500, 1000] as const;   // then every 500: 1500, 2000, …
export const OTTER_METRES = 1.2;
export const PAGE = 60;
```

### 4.2 A valid link

Let `head` be the chain head (5.1), `need` the required letter: `null` for an empty chain, the knot letter if a knot is
being tied, otherwise the last letter of `head.word`. A word is valid when, in this order:

1. it is 3 to 12 letters, a to z (after `normalizeWord`);
2. it starts with `need` (guaranteed by the locked tile, re-checked in `planLink`);
3. it is not already in the chain, by either partner, ever;
4. it is in the dictionary or vouched on this Raft (`checkWord`).

Plurals, tenses, rude words and proper-noun look-alikes are all fine if the dictionary has them. Links are never
re-checked later: removing a word from the lexicon does not touch the chain.

**Entering.** `useWordEntry(dict, { minLength: 3, maxLength: 12, seen }, { moduleId: MODULE, maxLength: need ? 11 : 12,
clearOn: 'never', recordFinds: false, praise: false, messages })`. The hook's `value` holds only what was typed; the
submitted string is `resolveCandidate(need, value, dict.has)`:

```ts
// People often type the given letter again. H + "hammock" should mean HAMMOCK, not HHAMMOCK.
export function resolveCandidate(need: string | null, typed: string, has: (w: string) => boolean): string {
  if (!need) return typed;
  const full = need + typed;
  return typed[0] === need && !has(full) && has(typed) ? typed : full;
}
```

`l` + `lama` stays LLAMA (what the row shows); `l` + `llama` becomes LLAMA; `r` + `river` becomes RIVER. When the typed
part is used alone, the entry row redraws without the doubled letter before sending.

- `clearOn: 'never'` because the word must survive a lost race or a dropped connection; the feature clears it once the
  link has landed.
- `recordFinds: false` because a find may only count once the link has really landed (4.5).
- `messages.repeat`: "HAMMOCK is already in the chain. Robin, link 14." (from a `Map<Word, ChainLink>`).
- Unknown words get the kit's vouch flow unchanged. A vouched word can be played on my next try.

### 4.3 Words of 9 to 12 letters

The default dictionary scope (`core`) stops at 8 letters, but CHOCOLATE must be playable. Submitting a 9-letter word
against `core` would wrongly report it as unknown, so:

1. `useDictionary('core')` on mount.
2. When the shown word reaches 9 letters, call `loadDictionary('long')` in the background. The kit switches every
   mounted `useDictionary` to the superset when it is ready.
3. On submit, if `word.length > dict.maxLength` and `!dict.inLexicon(word)`: do **not** call `submitWord`. Set
   `pendingLong = word`, show the button as loading with "Fetching the long words…", and submit from an effect once
   `dict.scope === 'long'` (dropped if the entry has changed meanwhile).
4. If loading fails: `say('rule', 'Long words need the big dictionary. Connect once and it stays.')`; the word is kept.

A member who never types a long word never pays the memory for the long scope.

### 4.4 Landing a link

`planLink` is pure and is the only place that builds chain documents:

```ts
export type Turn =
  | { kind: 'start' } | { kind: 'mine' } | { kind: 'own-paw' }
  | { kind: 'waiting'; ownPawAt: number | null };            // null: last link was already an own paw

export function turnFor(head: ChainHead | undefined, me: string, nowMs: number): Turn;
export function requiredLetter(head: ChainHead | undefined): string | null;
export function canKnot(head: ChainHead | undefined, me: string, today: string): boolean;   // head.knotDay[me] !== today

export function planLink(input: {
  head: ChainHead | undefined; seen: ReadonlySet<string>; me: string; word: string;
  knotTo: string | null; deep: boolean; theme: string | null; nowMs: number; today: string;
}): { ok: true; head: ChainHead; link: ChainLink }
  | { ok: false; reason: 'not-your-turn' | 'wrong-letter' | 'repeat' | 'length' | 'knot-used' | 'knot-same-letter' };
```

`commitLink`:

1. Read the head fresh: `const doc = db.get<ChainHead>(CHAIN, 'main')`.
2. **Completeness check.** The local link count must equal `doc?.data.n ?? 0`. If it does not, the used-word set may be
   missing words: call `db.load(LINKS)`, wait for the collection to catch up (`db.subscribe`, at most 3 s), and if it
   still differs, `say('rule', 'Still reeling in the chain. Try again in a moment.')` and stop.
3. `planLink` with that head and a freshly derived `seen`.
4. One batch, all or nothing:

   ```ts
   await db.batch([
     { op: 'set', coll: CHAIN, id: 'main', data: plan.head, opts: { ifRev: doc?.rev ?? 0 } },
     { op: 'set', coll: LINKS, id: linkId(plan.link.n), data: plan.link, opts: { ifRev: 0 } },
   ]);
   ```

5. Outcomes:

| Result | What happens |
|--------|--------------|
| resolves | landed: clear entry, draft and knot; run the after-landing steps (4.5) |
| `ConflictError`, and the head now has `by === me`, my `word` and my `n` | an earlier attempt landed but its answer was lost; treat as landed |
| `ConflictError`, and the head has `by === me` but another word | I linked from my other phone. Toast: "That link's already in place." Clear the entry and draft |
| `ConflictError` otherwise | the partner got there first. Toast: "Robin got there first with NARWHAL. You're on L." Drop any knot. Keep the typed word only if it still fits the new letter, otherwise clear it. The dock re-renders from the new head |
| `OfflineError` | toast "You're offline. Your word is safe here."; keep everything; save the draft (5.4) |
| anything else | toast "That didn't hold. Try again in a moment."; keep everything |

Because every link goes through compare-and-set on the head, the server applies links strictly one after another. A
phone whose head revision is current and whose link count matches has seen every used word, so repeats cannot land
either.

`at` is `now()`; `day` is `day.today()` on the author's phone; the knot day uses the same key, so "once a day" means
the member's own local day.

### 4.5 After landing (author's phone, in this order, none of it awaited by the UI)

1. Landing animation (8).
2. `setPresence({ pawChain: null })`.
3. Turn notification: `await notify.clear('word-paw-chain:turn')`, then `notify.partner` (7.2) unless
   `usePresence()` says the partner is online with `at` containing `word-paw-chain`.
4. Deep find: if `word.length <= 8` and the check result had `deepFind`: when `!isKnownFind(word)` show
   `say('deep-find', undefined, { word })`; then `void recordFind(word, MODULE)`. `word-kit` pays and posts; this
   module does not. **Words of 9 or more letters never count as deep finds here**: the kit's familiar list stops at 8
   letters, so CHOCOLATE would be flagged as obscure.
5. If no earlier link of mine has today's `day`: the first-of-the-day reward and stat (7.1, 7.4).
6. `settleMilestones()`.

`settleMilestones` also runs once when the chain screen mounts, so a phone that died at link 100 does not swallow the
moment: for every milestone `m` with `settled < m <= head.n`, in ascending order, grant the reward and post the feed
item (both keyed, so doing it twice is harmless), then store the highest one with
`useSpaceSetting('word-paw-chain.settled', 0)`. Never store this on the head document: any extra write there would
change its revision and make the partner's link fail.

```ts
export function milestonesBetween(after: number, upTo: number): number[];   // (24, 25) → [25]; (999, 1500) → [1000, 1500]
export function nextMilestone(n: number): number;                           // 212 → 250; 1000 → 1500
```

### 4.6 Help and counts

- `openWords(dict, letter, seen)`: base words of 3 to 8 letters starting with `letter`, minus the used words of 3 to 8
  letters starting with it. Always lengths 3 to 8, whatever scope is loaded, so both phones agree. The total per letter
  is memoised per dictionary version. Display: 1,000 and up rounded to the nearest 100 and 100 to 999 to the nearest 10,
  both with "about"; below 100 exact. The scarcest letter, X, has about 100 words, so the chain cannot realistically
  run dry.
- `helpOpening(dict, letter, seen, chainLength, press)`: candidates are `dict.familiar(4)` to `dict.familiar(7)` starting
  with `letter` and unused. None → `null`. Otherwise the word at `(hashSeed(letter, String(chainLength)) + press) %
  count`, shown as its first `max(2, ceil(length / 2))` letters in uppercase plus "…". Pressing again increases `press`.
  Help is not recorded and carries no mark, because nothing here is compared.

### 4.7 The practice otter

`otterReply(dict, letter, used, rng)`: candidates are `dict.familiar(3)` to `dict.familiar(6)` starting with `letter`,
unused. Pick with `rng.pick`; if the pick ends in a tricky letter, pick once more and keep the second. None → `null`
(the otter ties a knot to a random letter from `b c d m p s t` and replies from there). Seed: `rng(hashSeed(newId()))`,
created once per run.

### 4.8 Facts

`chainFacts(links, memberIds)` is one pure pass over links sorted by `n`:

```ts
export interface ChainFacts {
  n: number; startedAt: number | null; metres: number;                      // round(n * 1.2)
  longest: ChainLink | null;                                                // ties: earliest
  topStart: { letter: string; count: number } | null;                       // ties: alphabetical
  usedStarts: string[]; missingStarts: string[];                            // alphabetical
  noKnotRun: number;                                                        // longest run of consecutive links without a knot
  byMember: Record<string, { links: number; handsOver: { letter: string; count: number }[] }>;   // top 3; ties alphabetical
  tricky: { total: number; latest: ChainLink[] };                           // newest 5
  boomerangs: number; deepFinds: number; knots: number; ownPaws: number; stars: number;
}
export function isTricky(word: string): boolean;
export function isBoomerang(word: string): boolean;
```

`article(letter)` gives "an" for A, E, F, H, I, L, M, N, O, R, S and X, otherwise "a" ("a U").

### 4.9 Weekly theme and stars (second wave)

- Week index: `floor(day.diff('2026-01-05', day.today()) / 7)` (5 January 2026 is a Monday). Cycle:
  `floor(index / 60)`. Order for a cycle: `rng(hashSeed(space.id, 'paw-theme', String(cycle))).shuffle(themeIds)`. Theme:
  position `index mod 60` (non-negative). Every couple gets its own order, and no theme repeats within 60 weeks.
- A link stores the theme id that was showing on its author's phone. That, not the calendar, decides what a star on it
  means, so partners in different time zones never disagree. No theme is stored while themes are off.
- Only the partner of the author can star, at any time later, and can take it back. Stars are appreciation: no reward,
  no notification, no feed post. A link whose theme id is unknown to an older build shows no theme line and no star
  button, but still counts in Peek.

### 4.10 Edge cases

- **Both start the chain at once**: `ifRev: 0` on the head lets one through. The other sees "Robin started us off with
  TIDE. You're on E."
- **Partner links while I am typing an own paw**: my batch conflicts; handled in 4.4. If I have not sent yet, the head
  update switches the dock to my turn with the new letter; the typed word is kept only if it fits.
- **Same member on two phones**: the second phone conflicts and shows the updated chain ("That link's already in
  place."). The once-a-day knot holds across devices because it is on the head.
- **Clock wrong on a phone**: all comparisons use `now()`.
- **Partner has a much older cached build**: documents carry `v: 1`; unknown fields are ignored.
- **Hardware back while a knot is pending**: closes the chain as normal; the knot is forgotten.

---

## 5. Data model

### 5.1 The head

```ts
// word-paw-chain.chain/main        shared; written ONLY by the link batch, always with { ifRev }
interface ChainHead {
  v: 1;
  n: number;                         // number of links; the newest link's number
  word: string;                      // newest word; its last letter is the hand-off
  by: string; at: number;            // author and server time of the newest link
  own: boolean;                      // the newest link is an own-paw link
  startedAt: number;                 // time of link 1
  knotDay: Record<string, string>;   // member id → local day key of their last knot
}
```

### 5.2 The links

```ts
// word-paw-chain.links/000212      shared; created once with { ifRev: 0 } in the same batch as the head
interface ChainLink {
  v: 1;
  n: number; word: string;
  by: string; at: number; day: string;          // author's local day key
  own?: true;
  knot?: { from: string; to: string };          // the letter that was required, the letter chosen
  deep?: true;                                  // obscure word of 4 to 8 letters (word-kit's deep-find rule)
  theme?: string;                               // theme id showing when it was written
  star?: { by: string; at: number };            // set or removed by the partner with a plain merge
}
export const linkId = (n: number) => String(n).padStart(6, '0');   // so db.list() is already in chain order
```

| Question | Answer |
|---|---|
| Private or sealed documents | none; the chain has no secrets |
| Compare-and-set | every link: one `db.batch` with `ifRev` on the head and `ifRev: 0` on the link |
| Plain optimistic writes | the star: `db.merge(LINKS, id, { star: { by, at } })`, removed with `{ star: null }` |
| Channels | none |
| Presence | `setPresence({ pawChain: 'reaching' })` on the first typed letter; `null` when the row is empty, after 6 s without a key, on landing and on unmount. Read: `usePresence().state.pawChain` and `.at` |
| Size | about 170 bytes of data per link; one or two thousand a year for a keen couple. Not sharded: the used-word check needs all of it |
| Readers | nobody else. The home widget and today item read only the head |

Derived, never stored: the required letter, whose turn it is, the used-word set, tricky, boomerang, all facts.

### 5.3 Shared settings (`useSpaceSetting`)

`word-paw-chain.themes` (`true`) · `word-paw-chain.settled` (`0`, highest milestone paid and posted).

### 5.4 My settings (`useMySetting`)

- `word-paw-chain.seen` (`0`): highest link number I have had on screen. Set to `head.n` 1.5 s after the chain is shown
  at the bottom, and after my own link lands.
- `word-paw-chain.draft` (`null`): `{ n: number; typed: string; knotTo: string | null }`. Written when a send fails
  offline and when the screen is hidden or left with something typed. Restored on mount only if `n` still equals
  `head.n` and it is still a state in which I may link; otherwise cleared.
- `word-paw-chain.practiceBest` (`0`).

---

## 6. Content needed

### 6.1 Weekly themes (second wave): 60

`themes.ts`: `{ id: string; text: string }[]`. `id` is kebab-case and permanent; `text` is lowercase, 2 to 6 words, and
reads naturally after "This week:". Each theme must have at least 30 ordinary words that fit and must not depend on
one country, religion, income, body, family shape or drinking. Prefer places and senses over school categories. Aim
for a mix: about 15 places, 15 senses and textures, 15 everyday activities, 10 nature, 5 odd ones.

| id | text |
|----|------|
| `market` | things at a market |
| `backpack` | things in a backpack |
| `louder-than-a-whisper` | things louder than a whisper |
| `under-the-bed` | things found under a bed |
| `rainy-window` | things seen from a rainy window |
| `smells-good` | things that smell good |
| `round-ish` | things that are more or less round |
| `needs-two-hands` | things that need two hands |
| `otter-approves` | things an otter would steal |
| `tiny-kingdom` | things smaller than a thumb |

### 6.2 Milestone lines: 6 plus one template

One sentence each, shown on the milestone card, with a size comparison based on 1.2 m of otter per link. Keep
comparisons true and widely known.

| Links | Line |
|-------|------|
| 25 | "Twenty-five otters, paw to paw. About one blue whale." |
| 50 | "Fifty links. The chain no longer fits in an Olympic pool." |
| 100 | "One hundred. Longer than a football pitch, and better company." |
| 250 | "Two hundred and fifty. Stood on end, nearly the Eiffel Tower." |
| 500 | "Five hundred words, and you still had one more." |
| 1000 | "One thousand links. The first otter is a dot on the horizon." |
| further | "{n} links. About {metres} metres of otter." |

### 6.3 Starter words: 12

For the three borrow-one chips on an empty chain (chosen with `hashSeed(space.id)`; the same three on both phones).
Friendly, 4 to 8 letters, in the dictionary, ending in an easy letter: `raft`, `tide`, `kelp`, `puffin`, `lantern`,
`nectar`, `pebble`, `hammock`, `lagoon`, plus three more from the builder. A unit test checks that every starter is a
`core` word.

### 6.4 How-to steps: 4

1. "Every word starts with the last letter of the one before."
2. "Three letters or more, and no word twice. Ever."
3. "Take turns, whenever you like. If your partner's away for half a day, you can add one yourself."
4. "Properly stuck? Tie a knot and pick a new letter. You each get one a day."

### 6.5 Fixed strings

About 50, in `copy.ts`: every quoted line in sections 3 and 4. Rules: `{partner}` is the display name or "your
partner"; words in uppercase; no currency words; no scolding; never mention how long someone has been away. More
examples in the tone:

- Notification: "Sam handed you a Y" · "Sam handed you an X. Sorry about that."
- Own-paw prompt: "Robin's busy, so this one's an own paw."
- Vouched mid-chain (kit toast): "Robin vouched for YEET. It's a word on this Raft now."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards

| Event | Granted by | Call |
|-------|-----------|------|
| My first link of my local day | author's phone | `rewards.grant({ feature, reason: 'First link of the day', shells: 3, key: 'word-paw-chain:day:<day>:<memberId>' })` |
| Milestones 25 and 50 | `settleMilestones` | `pearls: 1, shells: 10`, key `word-paw-chain:milestone:<m>` |
| Milestones 100 and 250 | same | `pearls: 3, shells: 10`, same key pattern |
| Milestones 500, 1000 and every 500 after | same | `pearls: 5, shells: 10`, same key pattern |

Milestone grants pass `uncapped: true`: a key is used up by its first grant, so a day already at the Shell cap would
otherwise lose the milestone Shells for good.

Nothing else pays: not further links, tricky paws, stars, practice or own paws. Milestones are together moments by
construction, since nobody can place more than two links in a row. Knots and help never reduce a reward. Deep finds and
vouches are paid by `word-kit`. On a receipt with `shells > 0`, `floatText('+3', linkElement)`; a capped or queued
receipt shows nothing.

### 7.2 Notifications

| Trigger | Call | Cleared |
|---------|------|---------|
| A link lands and the partner does not have the chain open | `notify.partner({ feature, kind: 'turn', title: 'Sam handed you an H', body: 'STARFISH, link 212. Whenever you like.', link: link('word-paw-chain', '/'), key: 'word-paw-chain:turn' })` | replaced by the next link; cleared when either partner lands a link |
| "Wave a paw" pressed | `useNudge('word-paw-chain:wave').send({ feature, title: 'Sam waved a paw', body: 'The H is still yours. No rush.' })` | when a link lands: `notify.clear('word-paw-chain:wave')` |

One key per chain, so there is never more than one turn item. Opening the chain calls
`notify.markAllRead('word-paw-chain')`. Never sent: reminders, "you can add one yourself now", stars, milestones.

### 7.3 Activity feed

Milestones only: `activity.post({ feature, icon: '🐾', together: true, text: 'grew the Paw Chain to 100 links, from TIDE
to OSPREY', link: link('word-paw-chain', '/link/100'), key: 'word-paw-chain:milestone:100' })`, read as "You two grew the
Paw Chain…". The two words are link 1 and link `m`.

### 7.4 Stats

`stats.record('word-paw-chain', { result: 'done', vs: 'partner', mode: 'chain', key: 'day:<day>' })` with the first link
of each day, so a "play" is a day on which I added to the chain and the feature shows up in recently played. No win,
loss, score or streak is ever recorded or shown.

---

## 8. Juice and delight

- **The clasp** (signature moment, 600 ms): the new pill drops 24 px and squashes; the two paws reach in from the sides
  and close around the shared letter, which pops from the pill into the joint. `sfx.play('place')` at the drop,
  `sfx.play('match')` and `haptics.light()` at the clasp. On the partner's open phone the same animation plays.
- **Rising note**: consecutive links landed while both have the chain open climb a five-note scale with `sfx.tone`,
  resetting after 30 s without a link.
- **Tricky paw**: the joint pebble wobbles as if too hot to hold; the receiving otter pulls a face (`OtterAvatar`
  mood) for one second.
- **Boomerang**: the letter pebble flies out in a small arc and comes back.
- **Knot**: a rope loops once around the joint and pulls tight, `sfx.play('slide')`.
- **Own paw**: one otter clasps its own paws and looks quite pleased about it.
- **Catching up**: links I have not seen drop in one after another, 120 ms apart, at most the last 5; earlier ones are
  simply there.
- **Milestone card**: over the chain, both otters holding a buoy with the number, the line from 6.2, the first and
  newest word, `sfx.play('levelup')`, `celebrate('pearls')`, "Onwards". Each phone shows it once, when a milestone lies
  between `word-paw-chain.seen` and `head.n` (the highest one if there are several).
- **Empty chain**: two otters on their backs (each partner's own look), one paw each stretched towards the middle,
  bobbing out of step. When the first word lands they drift closer; when the second lands they hold paws.
- **Live company**: "Robin is reaching for a word…" with a paw sliding in from their side and back.

All sound and haptics go through `@/core/fx` and the kit's `wordFx`; all art is SVG in code. The chain itself uses CSS
transforms only and animates at most five rows at a time.

---

## 9. Accessibility and settings

- The chain is an ordered list. Each link reads: "Link 212, STARFISH, by Robin, hands over H, tricky paw" (with only the
  facts that apply). Joints are `aria-hidden` unless they carry a knot or own paw, whose label joins the link's.
- New links from the partner are announced politely: "Robin linked HAMMOCK. Your letter is K."
- The locked tile reads "H, given"; the hand-off line is a polite live region that speaks at most once per second.
- Authors are told apart by side, badge initial and solid or dashed bar, never by colour alone. Tricky, deep, boomerang
  and star marks are distinct shapes with labels.
- The bold first and last letters are repeated by the joint, so weight is never the only cue.
- Every action is a tap; there are no gestures and no time limits. The 12-hour wait is stated as a clock time.
- Reduced motion: links fade in, no flying or wobbling pebbles, no staggered catch-up, no bobbing.
- Text at 200%: pills grow in height and step the word font down before overflowing; Peek sections stack; the keyboard
  keeps its size and the chain area shrinks to no less than two links.
- Hardware keyboards work through `LetterKeyboard`. Focus returns to the entry row after a sheet closes.
- Settings: weekly theme (shared), keyboard layout (mine, shared across word games). Sound, haptics and motion are
  device preferences.

---

## 10. Acceptance checklist

Core:

1. `node scripts/check.mjs word-paw-chain` is clean and every unit test in 11.3 passes.
2. **Two phones, main flow**: on a new Raft both phones show the empty chain. A links `tide`; within 2 s B sees TIDE
   and an entry row whose locked tile is E. B types `lbow` and links; A sees ELBOW joined at E and a locked W. The
   chain is identical on both phones and survives a reload on each.
3. A cannot link twice in a row: after A's link A sees the waiting panel with a clock time 12 hours ahead and no
   keyboard.
4. With the head back-dated 13 hours (test helper), A sees "Add one yourself", links one word, it shows the own-paw
   curl, and A cannot add another. B can still link immediately.
5. **Race**: with the head back-dated, A and B send different words at the same moment. Exactly one lands; the other
   phone names the winner's word and shows the new letter; `head.n` equals the number of link documents.
6. A word already in the chain is refused with its author and link number; `HAMMOCK`, `hammock` and typing the given
   letter twice (`h` + `hammock`) all mean the same word.
7. The hand-off line shows "Tricky paw!" for a word ending in X and the boomerang line for `kayak`, before sending.
8. A knot changes the required letter, is drawn as "Y → B" on both phones, and is refused a second time the same local
   day. Undoing or leaving before the word lands uses nothing up.
9. "A little help" always shows the opening of an unused word starting with the required letter, or the "got nothing"
   line; it costs nothing.
10. `chocolate` can be linked: the long dictionary loads on demand, the word is never reported as unknown while it
    loads, and it is not recorded as a deep find.
11. An unknown word offers the vouch prompt; after B vouches in the chain's `VouchInbox`, A can link it.
12. A deep find of 8 letters or fewer is recorded only after its link lands, once.
13. **Milestone**: with 24 links seeded, the 25th grants the milestone reward exactly once for the Raft, posts one feed
    item that opens `/link/25`, and both phones show the milestone card once. If the author's phone is closed right
    after landing, the next phone to open the chain settles it.
14. The first link of a member's day grants 3 Shells once; further links that day grant nothing.
15. B gets one inbox item naming the letter; ten quick turns never leave more than one; none is sent while B has the
    chain open; it is gone once B links.
16. Offline: the chain and Peek open; sending keeps the word; after a reload and reconnect the word is still in the row
    and can be linked.
17. Peek matches a hand-checked fixture of 30 links, and its progress bar names the right next milestone.
18. With 1,000 seeded links the screen opens at the bottom in under a second on a desktop dev build, renders at most 60
    rows, and "Earlier links" keeps the scroll position.
19. Not paired: the chain can be started, the waiting panel invites a partner, and nothing throws.
20. No horizontal scroll at 360 px in either theme with a 12-letter word; three links visible above the keyboard at
    360 × 640; no console errors; no network requests other than `/api` and the app's own static assets.

Second wave, if built:

21. Both phones show the same theme on the same day; B can star and unstar A's link and never their own; switching
    themes off on one phone hides the strip on both.
22. Practice works with the network off, never writes to `word-paw-chain.links`, and never uses up a real-chain word.
23. The widget and today item show my letter on my turn and load only the head document.

---

## 11. Build notes

### 11.1 Size and files

About 600 lines for the core, 220 for the second wave, 350 of tests.

| File | Contents | Lines |
|------|----------|-------|
| `feature.ts` | manifest (below) | 25 |
| `config.ts`, `types.ts` | 4.1, 5.1, 5.2 | 50 |
| `chain.ts` | pure: `turnFor`, `requiredLetter`, `canKnot`, `planLink`, `resolveCandidate`, `linkId`, milestones, `article`, tricky, boomerang | 130 |
| `facts.ts` | pure: `chainFacts` | 80 |
| `help.ts` | pure: `openWords`, `helpOpening`, `otterReply` | 60 |
| `useChain.ts` | reads head and links, `seen`, turn; `commitLink`, after-landing steps, `settleMilestones` | 150 |
| `App.tsx` | routes, screen, notices, milestone card | 90 |
| `ChainView.tsx`, `art.tsx` | rows, joints, dividers, paging; paws, knot, curl, otters | 190 |
| `EntryDock.tsx`, `WaitingPanel.tsx`, `StuckSheet.tsx` | 3.2 to 3.4 | 190 |
| `LinkSheet.tsx`, `PeekSheet.tsx`, `SettingsSheet.tsx` | 3.5, 3.7, 3.8 | 150 |
| `copy.ts` | strings, milestone lines, starters | 70 |
| `themes.ts`, `theme.ts`, `Practice.tsx`, `Widget.tsx` | second wave | 220 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | | 350 |

Manifest: `title: 'Paw Chain'`, `tagline: 'One endless word chain, a link at a time'`, `icon: '🐾'`, `shelf: 'word'`,
`models: ['async-turns', 'shared-state']`, `minutes: [1, 3]`, `soloPlay: 'stand-in'` (`'prepare'` if practice is cut),
`offlineSolo: true` only with practice, `keywords: ['words', 'letters', 'chain', 'last letter']`, `needsPartner: false`.
Second wave: `widget`, and `todayItem` returning `{ id: 'paw-chain', label: 'Your letter is H', icon: '🐾', state:
'open', link: '/f/word-paw-chain', order: 60 }` on my turn when the chain has at least one link, else `null`.

### 11.2 Order of work

`chain.ts` and `facts.ts` with tests → `useChain.ts` and the two-phone race → chain view and entry dock → waiting
panel, Stuck and link sheets → Peek → milestones, notifications, rewards → juice → second wave. The core is a working
game after the third step; keep it that way.

### 11.3 Pure logic that needs unit tests

- `turnFor`: all five rows of 2.1, and exactly 12 hours versus one millisecond less.
- `planLink`: first link; normal; own paw; knot; every refusal; `knotDay` keeps the other member's entry; `n`, `own` and
  `startedAt` correct.
- `resolveCandidate`: `h`+`hammock`, `l`+`lama`, `l`+`llama`, `o`+`oze`, `r`+`iver`, no required letter.
- `milestonesBetween`, `nextMilestone`: boundaries, several at once, beyond 1,000.
- `chainFacts`: empty, one link, ties, the 30-link fixture, an unknown member id.
- `openWords` rounding; `helpOpening` never offers a used word and returns `null` when nothing is left; `otterReply`.
- `article` for all 26 letters; `linkId` ordering across 9 → 10 and 999 → 1,000.
- Themes: 60 unique ids, no repeat within a cycle, the same result on two phones, week boundaries.
- `commitLink` with a fake `db`: landed, beaten, lost answer recognised as landed, offline, incomplete links.
- Content: starters are `core` words (use `loadTestDictionary` from `@/kits/word-kit/testing`).

### 11.4 Two-phone script and risks

`e2e.play.mjs` covers checklist items 2, 3, 4, 6, 8, 11 and 13. For time and length, seed through the page: `await
a.evaluate(async () => { const { db } = await import('/src/core/sdk/index.ts'); … })`. Back-date the head with
`db.merge('word-paw-chain.chain', 'main', { at })`; create the head and 24 links in one batch (the limit is 100 ops).
Screenshots: empty, mid-chain on both phones, knot, waiting, Peek, milestone card, dark theme.

- **Head revision hygiene.** Only link batches may write the head. Any other write there makes an honest link conflict.
- **Who records a deep find.** Both kits are built. This module calls `recordFind` itself with the hook's recording
  switched off, so either answer works.
- **Deep finds over 8 letters** are a gap in the kit's rule, not only here (4.5). Worth a request to the `word-kit`
  owner if another module uses the long scope.
- **Dictionary overlap.** `useDictionary` switching from `core` to `long` mid-word must not reset the entry row.
- **Dock height** is the tightest layout constraint; check 360 × 640 before polishing anything.
- **Letter fatigue.** English hands over E and S a lot. That is what the used-word list, tricky paws and themes push
  against; do not add penalties for easy letters.

### 11.5 v1 versus later

**v1 core**: everything in sections 2 to 9 not marked second wave. If time runs short, cut within the core in this
order and say so in the README: the rising note and catching-up animation, "Wave a paw", the longest-run-without-a-knot
fact. Never cut: compare-and-set landing, own paws, knots, milestones, Peek.

**Later**

1. **Quick Paws**: a live mode for the same sofa. Ten seconds a turn, three slips each, on a throwaway chain (Live kit).
2. **Undertow**: a fragment-building bluff. Add a letter to the front or back; whoever completes a word loses the round.
3. **Parallel strands**: a second chain with its own rule (themes only, five letters or more). `chain/main` leaves room
   for further ids, but links would need a strand field or a collection of their own.
4. House rules both agree on: a longer minimum, no plurals.
5. A year-end keepsake: the chain drawn as one long picture to scroll or save.
6. "On this day" in Peek: the link from exactly a year ago.

## 12. Changes after the first draft

- 7.1: milestone grants pass `uncapped: true`.
