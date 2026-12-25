# `us-decks` — Lantern Decks

Feature · size M · priority 2 · depends on `us-common-kit`, `us-seal-kit`, `us-prompt-kit`
Route `/f/us-decks` · collections `us-decks.sessions`, `.hearts`, `.progress` (v1), `.answers` (later)

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the kits this module
calls. Where a kit's own spec or `index.ts` differs from the signatures quoted here, the kit wins; section 11.3
lists every kit behaviour this spec relies on and what to do if one is missing.

Everything marked **(later)** is designed here so the v1 data model does not need to change, and must not be
built in v1.

---

## 1. Summary and fantasy

You two light a lantern, and a short run of cards gives you something to talk about: a silly one to warm up, a
couple that go a little further, and always a light one to land on. Both of you answer every card out loud,
taking turns to go first, so nobody is only the interviewer.

It is for evenings, walks, long drives and video calls. Nothing is typed, nothing is scored, nothing is kept
except the cards you chose to heart. The phone's job is to offer the next card and then get out of the way.

---

## 2. Modes and two-player model

**v1 model: one shared session, spoken answers.** A session is one synced document plus one materialised deal
from the prompt kit. The designed experience is **one phone**, passed across the sofa or read aloud on a call.
Because the whole session lives in synced documents, the partner's phone can open the same session at any
moment and **mirrors it automatically**: same card, same flame, same dimmed "we're talking" screen, within about
a second. There is no mode switch for this; it falls out of the data model.

| Situation | Phone that started it (host) | Partner's phone |
|---|---|---|
| Session running, partner's phone closed | Card, two heart buttons (one per otter), flame, swap, next | Nothing. No notification unless the host taps "Wave {name} over" |
| Partner opens the app | Unchanged | Shelf shows a "Still glowing" card; one tap joins |
| Both phones in the session ("duo") | Card, **my** heart button, partner's heart shown as a status, partner avatar with a "here too" dot | Exactly the same, from their side |
| Either taps next / back / swap / "we're talking" | Both phones follow | Both phones follow |
| Either finishes | Both show the recap | Both show the recap |

**Three modes in the full design.**

| Mode | Label in the app | Status | How it works |
|---|---|---|---|
| One phone | (no label; the default) | **v1** | Above. Mirrors on a second phone for free |
| Two phones | "Together, two phones" | later | A short lobby so each can opt into Dive on their own phone, the `apart` card filter, live flourishes over a channel (4.14) |
| Async | "In our own time" | later | Each card is a sealed pair; each partner types at their own pace (4.15) |

**Partner away.**

- v1: **Random card** (flip through any open deck alone), **hearts** (the partner sees them later as a small
  gift: "Kai lit a heart on 4 cards"), **write your own cards** (the prompt kit's composer), browse the last
  sessions. A session can also be played alone; it earns the solo Shells and no Pearl.
- later: **Scout line-up** (pick 3 to 10 cards and leave them as a ready-made session) and **answer ahead**
  (leave sealed answers on those cards), see 4.16.

**Offline.** Every v1 action is a plain optimistic write and works offline once the deck content has been
loaded once: starting, dealing, flipping, swapping, hearting, saving for later, finishing. Nothing in v1 uses
compare-and-set. If the deck content was never loaded (first visit while offline) the shelf still renders from
the pack index and starting shows "Couldn't fetch the cards yet. They'll be here once you're back online."

**Not paired yet** (`usePartner() === null`). The feature opens and works for one phone. The other person is
called "your partner" in flame lines, only my heart button is shown, the finish ceremony and "Wave over" are
wrapped in `PartnerGate`, and no Pearl can be earned.

**Realtime.** v1 sends no channel messages. It sets one presence key, `usDecks: sid`, while a player is mounted, only
to show the "here too" dot. Document sync is fast enough for a card flip.

**Boundary.** No scoring, guessing, bluffing or winners: those are Party's. `Prompt.guessable` is ignored and
`AnswerInput mode="guess"` is never used here.

---

## 3. Screens and flows

Root component calls `useUs()` once. Every screen renders its own `<Screen>`.

| Path | Screen | v1 |
|---|---|---|
| `/` | Shelf | yes |
| `/new/:deckKey` | Setup | yes |
| `/session/:sid` | Session player while live; recap once ended (target of `UsRef` kind `session`) | yes |
| `/one` and `/one/:deckKey` | Random card | yes |
| `/card/:promptId` | Single card (target of `UsRef` kind `card`, used by the talk-later list) | yes |
| `/hearts` | Hearted cards | yes |
| `/settings` | Settings | yes |
| `/log`, `/lineup`, widget | Full log, scout line-up builder, home widget | later |

### 3.1 Shelf `/`

Purpose: choose something to talk about in two taps.

Top to bottom:

1. **Still glowing** card, only when a live session exists (4.10): deck emoji and title, "Card 3 of 5", button
   **Pick it back up** → `/session/:sid`. If several are live, the newest only.
2. **Hero**: the lantern art with both otters, the line "Fancy a question?", primary button **Surprise us**
   (shuffle icon) → `/new/surprise`, and a text button **Just one card** → `/one`.
3. **Open tonight**: a two-column grid of deck tiles for every deck whose tile state is `open` (4.2), in the
   prompt kit's pack order. A tile shows the pack emoji, title, a one-line blurb, the depth range as words
   ("Splash to Swim"), and a quiet progress line "12 talked through" (hidden at 0). Tap → `/new/:packId`.
4. **The Deep End**: one full-width tile (4.2). Enabled or explained, never hidden.
5. **Closed for now**: tiles in state `low`, `topic` or `depth`, dimmed, with one reason line:
   - `topic`: "Opens when {topic label} is on for you both." Tap opens a `Sheet` holding the kit's
     `TopicSwitches` (my own switches only).
   - `depth`: "Sits deeper than you two are wading right now." Tap opens a `Sheet` with the kit's `DepthDial`.
   - `low`: "The tide's out on this one for now." Tap opens `/one/:packId` if at least one card is playable.
6. **On your own tonight?** (shown when `usePresence().online` is false or unpaired): "Flip a few cards and
   light a heart on the ones worth saving for two." Buttons **Flip cards** → `/one`, **Write a card** →
   `/settings` scrolled to the composer.
7. **Lantern log**: one line of totals ("9 evenings · 54 cards · 31 hearts", 4.10) and the last five ended
   sessions as `ListRow`s (date, deck title, "5 cards · about 20 minutes") → `/session/:sid`.

Header actions: heart icon → `/hearts`; gear → `/settings`; a "talk later" icon opening the seal kit's
`TalkLaterSheet`.

States: tiles render at once from `listPacks('deck')`; progress and playable counts fill in when
`useReady('deck')` turns true (skeleton text until then). No sessions yet: the log section is replaced by the
house-rules card (6.2). Content failed to load: the kit's offline line under the hero; tiles stay tappable.

### 3.2 Setup `/new/:deckKey`

Purpose: pick a length; nothing else is required.

- Header: deck emoji, title, blurb. For a pack, `DepthBadge`s for its range.
- **How long?** four chips: "5 min · 3 cards", "10 min · 5 cards", "15 min · 7 cards", "25 min · 10 cards".
  Default: my last choice (`us-decks.prefs.minutes`, initially 10). The Deep End offers 15 and 25 only.
- **Tonight's depth** line: `DepthBadge` for `previewDepth` (4.3) and the sentence "Starts light, ends light."
  Below it the kit's `DepthDial compact`.
- **Dive row**, only when the Dive conditions hold (4.3): the kit's
  `<DivePact slot={slot} mode="one-phone" minutes={minutes} />`. When agreed the depth line reads "Tonight's
  depth: Dive".
- A one-line reminder of who starts: "{name} holds the flame first tonight." (4.5)
- Footer (sticky): primary **Light the lantern**; text button **Just one card from here** → `/one/:deckKey`.

On mount the screen mints the session's `day` and `n` (4.3) and keeps them in component state; the Dive pact is
tied to that slot. Reloading the screen mints new ones (an agreed pact is simply asked again).

States: content loading → the button shows `loading` until `useReady(packs)`. Fewer than 3 playable cards under
the current filters → button disabled, "The tide's out on this deck right now", with actions "Open topics" and
"Try Surprise us". Unknown `deckKey` → `EmptyState` "That deck isn't on the shelf" with a button home.

### 3.3 Session player `/session/:sid` (live)

Purpose: show one card large, make turn-taking obvious, stay out of the way.

Layout, top to bottom:

- Header: back (leaves the session running), deck title, "3 of 5", partner `Avatar` with a presence dot when
  the partner's phone is in this session, overflow menu.
- **Arc strip**: one mark per card. Warm-up cards are small ripples, deeper cards are fuller ripples, the last
  is a small sun. Visited marks are filled, the current one is ringed. Never shows numbers or depth names.
  On the second-to-last card a caption appears: "One more after this: a light one to land on."
- **The card**: `<PromptCard prompt={card} size={prefs.textSize} showWhy="toggle" onSwap onRetire onUnveil />`.
  Under it, for choice forms, a read-aloud strip (4.4). Ribbons for custom cards come from the kit.
- **Flame row** (4.5): both otter avatars with the flame over whoever answers now, one line of copy, and the
  whole row is a button that passes the flame.
- **Heart row** (4.7): two otter-heart toggles (one phone) or my heart plus the partner's heart status (duo).
- Footer (sticky, thumb zone): `IconButton` Back (hidden on card 1) · secondary **We're talking** (lantern
  icon) · primary **Next card**. On the last card the primary reads **Blow out the lantern**.

Gestures: swipe left = next, swipe right = back. A swipe needs 64 px horizontal travel with less than 40 px
vertical; the card follows the finger and springs back if released early. The footer buttons do the same.

Overflow menu: Save for in person · Save for our Raft Check (hidden while `canHandoff('us-raft-check')` is
false) · Come up for air (only when a later card is Swim or Dive) · Wrap up here (only when at least two cards
remain) · Wave {partner} over (only when paired and the partner's phone is not in the session) · Text size.

States:

- `deal.status === 'loading'` or session doc not in cache yet: card-shaped `Skeleton`, "Lighting the lantern…".
- `deal.status === 'empty'`: the session is ended with `endedHow: 'empty'` and the kit's empty state is shown
  with "Open topics", "Write one of your own" and "Back to the shelf".
- Unknown or deleted `sid`: `EmptyState` "That lantern has gone out" with a button home.
- Session written by a newer app version (`v > 1` or an unknown `mode`): the card is shown read-only with
  "Update the app on this phone to join in."
- A veiled card (kit): rendered by `PromptCard`; next and swap still work.
- First session ever on this phone (`us-decks.introSeen` false): the house-rules card (6.2) is shown before
  card 1 with one button, "Got it".

### 3.4 "We're talking" overlay

A full-screen layer over the player. Purpose: the app disappears while you talk.

- The current card text, small, at the top (so it can still be glanced at).
- The lantern, glowing, centre.
- A count-up timer, `m:ss`, low contrast, from `talk.since`. No target, no sound.
- One rotating quiet line (6.3) and the flame row, non-interactive.
- One button, **Back to the cards**. Tapping anywhere else does nothing (pocket-safe).

Rendered in Night Cove tokens whatever the app theme (11.3, item K7). While it is up the screen is kept awake
(9). It is synced: opening or closing it on one phone does the same on the other.

### 3.5 Finish sheet and recap

**Finish sheet** (paired, unless `togetherByPhones` is already true, 4.10): a bottom `Sheet` titled "Blow it out together". Two
hold-to-confirm buttons labelled with the two names; each fills like a rising tide over 1.0 s. When both have
been held (either order, within 30 s) the session finishes with `together: true`. A text button **Finish
quietly** finishes with `together: false`. When both phones have clearly followed along (`togetherByPhones`), and
when unpaired, there is no sheet: the footer button finishes at once. A partner who only peeked in for a card or two
therefore never costs a couple sharing one phone their Pearl.

**Recap** (`/session/:sid` once `endedAt` is set): title "Talked by lantern light", the date, deck title,
"5 cards · about 20 minutes", one closing line (6.4), then the cards that were reached, each as a compact
`PromptCard` with heart toggles and a "save for later" action. Buttons: **One more card** → `/one/:deckKey`,
**Done** → `/`. Overflow: Remove from the log (`confirmDialog`, soft delete).
Sessions that ended `empty` or drifted (4.10) show the same screen without the closing line.

### 3.6 Random card `/one/:deckKey?`

One card, no session, nothing synced except hearts and saves. `deckKey` defaults to `surprise`.

- `PromptCard` (text size as in the player) with its read-aloud strip, my heart toggle, overflow with the two
  save-for-later actions and "Not for us".
- Footer: secondary **We're talking** (a local overlay, same look, not synced) · primary **Another one**.
- Text link: "Deal a session from {deck title}" → `/new/:pack` of the shown card.
- Empty (`dealOne` returns `null`): the kit's "The tide's out" empty state. Loading: `Skeleton` until
  `useReady(packs)`.

### 3.7 Single card `/card/:promptId`

Resolves the prompt from a heart snapshot, else `loadPrompt(id)`. Shows it like the random-card screen without
"Another one". If it cannot be resolved: `EmptyState` "This card has drifted off" with a button to the shelf.
If it resolves but `allowedForMe(prompt)` is false: no text, "This one touches something that's switched off
right now." and a back button.

### 3.8 Hearted `/hearts`

Filter chips: All · Ours · Mine · {partner}'s. Rows newest heart first: card text (two lines), deck emoji, a
`WhoDot` (`'both'` for Ours). Tap → `/card/:promptId`. Empty: "No hearts yet. Light one on any card you'd like
to come back to." Cards whose text I may not see right now (`allowedForMe` false) are left out of the list.

### 3.9 Settings `/settings`

The kit's `<PromptSettings host={{ feature: 'us-decks', link: link('us-decks', '/') }} />` (depth dial, topic
switches, written-by-us queue with composer, "Not for us" list), followed by this module's own switches (9).

### 3.10 Later screens

Two-phone lobby (status `setup` of `/session/:sid`), async card view with `AnswerInput` and `SealedPairView`,
scout line-up builder `/lineup`, full log `/log` with month sections, the Ours deck tile, lantern marks on
tiles, and a home widget showing a card of the evening.

---

## 4. Rules and mechanics

### 4.1 Vocabulary

- **Deck**: one prompt-kit pack of kind `deck`, or a **mix** defined here (Surprise us, The Deep End, Ours).
- **Deck key**: a pack id, or `'surprise'`, `'deep-end'`, `'ours'` (later).
- **Session**: one sitting: a length, a deck key, a dealt arc of cards and a shared cursor.
- **Flame**: the token that says who answers the current card first. (The architect's brief calls it a
  "talking shell"; the domain reserves the word "shells" for the currency, so here it is the lantern's flame.)
- **Host**: the member whose phone created the session. Only the host's phone asks the kit to deal.
- **Duo**: the partner's phone has shown at least one card of this session (derived, 4.13).

### 4.2 Decks, mixes and tile states

The shelf lists `listPacks('deck')` in the kit's order: Low Tide, Mischief, How We Got Here, Field Notes, Small
Hours, Kitchen Table, The Map Room, Shop Talk, Weather Report, Roots & Rings, Loose Change, Across the Water.
(The architect's example names map onto these: Origin Story → How We Got Here, Someday → The Map Room, Long Way
Round → Across the Water, Rainy Day → Low Tide and Mischief.) Titles, blurbs and emoji come from the kit.

```ts
const APART_PACK = 'deck-across-the-water';
const DEEP_PACKS = ['deck-small-hours', 'deck-weather-report', 'deck-map-room', 'deck-roots-and-rings', 'deck-loose-change'];

settingFor(deckKey, apartMode): Setting =
  deckKey === APART_PACK || apartMode ? 'apart' : 'same-room';

resolvePacks(deckKey, allDeckPackIds, setting): string[] =
  deckKey === 'surprise' ? allDeckPackIds.filter((id) => id !== APART_PACK || setting === 'apart')
  : deckKey === 'deep-end' ? DEEP_PACKS
  : [deckKey];                               // a pack id; unknown ids yield an "isn't on the shelf" screen
```

Closed topics and depths need no handling here: the kit's eligibility drops every card whose topic is not on
for both or that is deeper than the cap.

Tile state for a pack, from `a = packAvailability(pack)`:

| State | Condition | Tile |
|---|---|---|
| `open` | `a.open && a.playable >= 3` | In "Open tonight" |
| `low` | `a.open && a.playable < 3` | Closed for now, "tide's out" |
| `topic` | `!a.open && a.reason === 'topic'` | Closed for now, topic line with `TOPICS[pack.needs].label` |
| `depth` | `!a.open && a.reason === 'depth'` | Closed for now, depth line |

**The Deep End** is a mix, not a pack: the five `DEEP_PACKS`, 15 or 25 minutes only, always reward-silent
(4.10). It can start when `useDepthDial().effective === 3`, or when the Dive pact is agreed for this slot.
Otherwise its setup screen shows the pact row and the line "The Deep End opens when you're both at Swim, or
when you both choose a Dive tonight." with the start button disabled.

**Surprise us** is every deck at once. It starts whenever at least 3 cards are playable across the mix.

### 4.3 Starting a session

Minted when the setup screen mounts:

- `day = day.today()`; `n` = 6 characters drawn with `crypto.getRandomValues` from
  `abcdefghjkmnpqrstuvwxyz23456789`.
- `sid = day.replaceAll('-', '') + '-' + n`, for example `20261225-k3f9a2` (matches `^\d{8}-[a-z2-9]{6}$`).
- `ref: DealRef = { scope: 'us-decks', day, n }`, `slot = slotOf(ref)` (26 characters).

Length to cards (the kit's numbers): 5 → 3, 10 → 5, 15 → 7, 25 → 10.

```ts
previewDepth(effective: DialDepth, minutes, diveAgreed: boolean, deckMax: Depth): Depth {
  let d: Depth = Math.min(effective, minutes === 5 ? 2 : 3) as Depth;
  if (diveAgreed && minutes >= 15) d = 4;
  return Math.min(d, deckMax) as Depth;      // deckMax = highest depths[1] among the resolved packs
}
```

The Dive row is shown only when `minutes >= 15` and `deckMax === 4`. Changing the length to under 15 calls
`pact.clear()`. `dive = pact.agreed && minutes >= 15`.

**Light the lantern** performs, in order, all as plain writes:

1. `db.set('us-decks.sessions', sid, doc)` with `host: me.id`, `mode: 'one-phone'`, `phase: 'live'`,
   `opts = { packs, minutes, dive, setting, forms: TALK_FORMS }`, `quiet` (4.10), `firstUp` (4.5),
   `startedAt: now()`, `at: 0`.
2. Save `prefs.minutes`.
3. `nav.go('/session/' + sid, { replace: true })`.

`TALK_FORMS = ['text', 'finish', 'pick-one', 'pick-many', 'this-or-that', 'slider']` (no `emoji`: it does not
read aloud; no `photo`).

A session may be started while another is live. The older one is left alone and drifts (4.10).

### 4.4 The deal, the card and the cursor

In the player:

```ts
const ref = { scope: 'us-decks', day: s.day, n: s.n };
const dealOpts: SessionOptions = { seed: s.sid, packs: s.opts.packs, maxDepth: 4, minutes: s.opts.minutes,
  dive: s.opts.dive, setting: s.opts.setting, forms: s.opts.forms, mix: { custom: true } };
const deal = useDeal(ref, isHost || takeover ? dealOpts : null);
```

- The host's phone proposes the deal. The other phone reads it.
- **Takeover:** if a non-host phone has seen `deal.status === 'idle'` for 8 s continuously, it sets `takeover`
  and proposes with the same options. The kit's resolver makes both phones settle on one base.
- `count = deal.cards.length` (the kit may deal fewer than the nominal number). The displayed index is
  `i = clamp(s.at, 0, count - 1)`.
- `mix.custom` is passed for forward compatibility; the kit ignores it for sessions today (11.3, K1).

**Read-aloud strip** (pure, `readAloud(prompt)`), rendered under the card as non-interactive text:

| Form | Strip |
|---|---|
| `text`, `finish` | none |
| `pick-one`, `pick-many` | the options as a list; `pick-many` is prefixed "Pick up to three:" |
| `this-or-that` | "{A}  ·  or  ·  {B}" |
| `slider` | "{left}  ↔  {right}" |

**Cursor.** `goTo(j)`: clamp `j` to `0..count-1`; if `j === s.at` do nothing; otherwise one write:
`db.merge(sessions, sid, { at: j, flame: { i: j, n: 0 }, talk: null })`. The value is absolute, so two phones
tapping "next" at the same moment advance one card, not two. Opposite taps resolve last-write-wins.
**Next** = `goTo(i + 1)` after recording progress for the card being left (4.11). **Back** = `goTo(i - 1)`.

**Card stamp.** Once a card has been the displayed card on this phone for 3 s (or immediately when finishing
on it), this phone merges its snapshot and its own stamp:

```ts
db.merge(sessions, sid, { cards: { ['c' + i]: {
  id: p.id, text: p.text, depth: p.depth, pack: p.pack, source: card.source, by: { [me.id]: now() } } } });
```

It is skipped when the stored entry already has this `id` and my stamp. `text` is the raw template (tokens
unrendered); each phone renders it with `renderText` for its own viewer. A card is **reached** when its `c<i>`
entry exists. After a swap the entry's `id` and `text` are overwritten by the next stamp; `by` keeps earlier
stamps (they mean "this member's phone has shown position i").

### 4.5 The flame: who answers first

- `firstUp` is fixed when the session is created: the member who is **not** the `firstUp` of the newest
  existing session (by `startedAt`, deleted ones included). No earlier session: the partner of the host (the
  guest goes first). Unpaired: me.
- For card index `i`: `first(i) = i % 2 === 0 ? firstUp : other(firstUp)`; `second(i)` is the other one.
  Swapping a card does not change who is first. When unpaired, "the other one" has no id and is rendered as
  "your partner".
- Flame step `n` for the current card: `s.flame?.i === i ? s.flame.n : 0`.

| `n` | Flame is over | Line (6.3) |
|---|---|---|
| 0 | `first(i)` | "{first} holds the flame: first answer's yours." |
| 1 | `second(i)` | "Now {second}. Same question, your version." |
| 2 | between the otters | "Flame's in the middle. Follow the tangent." |

Tapping the flame row writes `db.merge(sessions, sid, { flame: { i, n: Math.min(n + 1, 2) } })`. At `n = 2` a
tap only flickers. Either phone may tap. The flame never blocks **Next**: it is a cue, not a gate.

With `prefs.listenHints` on and `n === 0`, a second small line addresses the listener with one rotating hint
(6.3), chosen by `rng(sid + ':' + i)`.

### 4.6 Swap, "not for us", come up for air, wrap up

- **Swap**: `deal.swap(i)`. `'swapped'`: the card flips on both phones; nothing records who tapped.
  `'none-left'`: toast "That's the last of tonight's tide". `'held'` (cannot happen in v1): the kit's held
  toast. The swap button is hidden when `card.swapsLeft === 0`.
- **Not for us**: `deal.retire(i)` after `confirmDialog` "Never show this card again? Either of you can bring
  it back in settings." Not offered on custom cards (kit rule).
- **Come up for air**: `deal.surfaceFrom(i)`; toast "Shallower water from here." The current card is left as
  it is (swap it separately if wanted).
- **Wrap up here**: `db.merge(sessions, sid, { at: count - 1, flame: { i: count - 1, n: 0 }, talk: null,
  wrapped: true })`. The session jumps to its closing card, so even a short evening lands softly. The skipped
  cards are not reached.
- None of the four is attributed, counted or mentioned anywhere.

### 4.7 Hearts

- One document per card per member: id `${promptId}.${memberId}`. Heart = `db.set`, un-heart = `db.del`.
- **One phone** (not duo): two toggles, each drawn as that partner's small otter holding a heart, labelled
  "{name} hearts this". The phone's owner writes the partner's heart document on their behalf (`by` is the
  partner's id; the platform's `createdBy` is ignored everywhere in this module).
- **Duo, random card, single card, recap on a paired phone**: one toggle for me; the partner's heart is shown
  as a filled or hollow small heart next to their avatar, read-only.
- A card hearted by both members is **Ours**: both hearts merge into one double heart with the caption "Ours".
- Hearts are open, not blind: seeing that a partner hearted a card is the gift. No notification, no reward.
- Any card can be hearted, at any depth. Hearts never feed keepsakes.

### 4.8 Save for later

Both menu items call the seal kit directly:

```ts
const ref: UsRef = { module: 'us-decks', kind: 'card', id: p.id, title: neutral.slice(0, 60), emoji: '🏮' };
await saveForLater(ref, neutral, 'in-person' | 'raft-check');
```

`neutral = renderText(p.text, { me: 'me', partner: 'my partner' })`, so the saved line reads correctly on both
phones. Toasts: "Saved for in person." / "Saved for your next Raft Check." / "Already saved." (kit). Saving
does not move the cursor and is not a swap.

### 4.9 "We're talking"

- Open: `db.merge(sessions, sid, { talk: { i, since: now() } })`. The overlay shows whenever
  `s.talk?.i === i`.
- Close (the phone that taps **Back to the cards**): `elapsed = clamp(now() - s.talk.since, 0, 3_600_000)`;
  `db.inc(sessions, sid, 'talkMs', elapsed)` then `db.merge(sessions, sid, { talk: null })`.
- Moving the cursor closes it (`talk: null` is part of every cursor write) without adding to `talkMs`.
- On the random-card and single-card screens the overlay is local component state and writes nothing.

### 4.10 Ending, "together", drift, rewards gate

**Live** = `!s.endedAt && !s.deletedAt && now() - s.startedAt < 24 h`. A session past 24 h with no `endedAt` is
**drifted**: derived on read, never written, shown in the log by its reached cards, never rewarded.

**Finish** (footer button on the last card, or the finish sheet):

1. Stamp the current card (4.4) and record its progress (4.11).
2. `db.merge(sessions, sid, { endedAt: now(), endedHow: 'finished', together, count, talk: null })`.
3. For each index with no `c<i>` entry: `markSeen(deal.cards[i].prompt.id, 'us-decks', 'passed')`, so cards the
   couple never reached come back after 45 days instead of 400 (11.3, K2). Run this 1.5 s after step 2.
4. Fire the moments in section 7.

From the instant a phone sees `endedAt`, it stops mounting `useDeal` for that session and renders the recap
from the session document alone.

**`together`**:

| Case | `together` |
|---|---|
| Unpaired | `false` |
| `togetherByPhones(s)`: each member has a stamp on at least `ceil(count / 2)` of the `c<i>` entries (judged after step 1) | `true`, no sheet |
| Otherwise, finish sheet, both names held | `true` |
| Otherwise, "Finish quietly" | `false` |

**Qualifies for rewards** (pure, `qualifies(s)`): `endedHow === 'finished'`, at least `min(3, count)` cards
reached, and `endedAt - startedAt >= 120_000`. A session that does not qualify ends exactly the same way on
screen; it simply fires no moments.

**Quiet** (`s.quiet`, fixed at creation): `deckKey === 'deep-end' || opts.dive`. Quiet sessions pass
`quiet: true` to every moment: no Shells, no Pearl, no feed line, no celebration, and the recap uses the calm
closing lines.

**Totals** (pure, `totals(sessions, hearts)`), over sessions that are not deleted and have at least one reached
card: `evenings` = number of sessions; `cards` = reached cards summed; `minutes` = sum of
`(endedAt ?? startedAt) - startedAt` in whole minutes; `hearts` = heart documents; `ours` = cards hearted by
both. Derived on read; no counter document exists, so nothing can double count.

`aboutMinutes(ms)`: under 90 s "a couple of minutes"; otherwise "about N minutes" (rounded); over 90 minutes
"a long while".

### 4.11 Progress

When **Next** leaves a card, and when finishing on a card, if `card.source === 'pack'`:
`db.merge('us-decks.progress', card.prompt.pack, { v: 1, talked: { [card.prompt.id]: now() } })`.
Swapped-away and wrapped-over cards are not recorded. The shelf's "N talked through" is the number of keys in
`talked` for that pack. It only goes up in v1. On the random-card screen a card is recorded when it was on
screen for 45 s or more.

### 4.12 Random card

```ts
dealOne({ seed: `${me.id}:${visitId}:${k}`, packs, maxDepth: 3, setting, forms: TALK_FORMS, exclude: shownThisVisit })
```

`visitId` is minted on mount like `n`; `k` counts up per card. `packs` and `setting` come from 4.2. When a
card leaves the screen (Another one, back, unmount) with dwell `t`: `t >= 10 s` →
`markSeen(id, 'us-decks', 'shown')`; `t < 10 s` → `markSeen(id, 'us-decks', 'passed')`. The kit caps single
deals at Swim and at the effective dial; Dive never appears here.

### 4.13 Two phones on one session (v1 mirror rules)

- `duo = partner != null && Object.values(s.cards ?? {}).some((c) => c.by[partner.id] != null)`.
- Presence dot: `usePresence().online && usePresence().state.usDecks === sid`. The player calls
  `setPresence({ usDecks: sid })` on mount and `setPresence({ usDecks: null })` on unmount. (`usePresence().at` only
  ever names the feature, `/f/us-decks`, never a sub-path, so it cannot tell which session is open.)
- Every control works on both phones. All shared state is in the session document and the kit's deal; nothing
  is held only in one phone's memory except the swipe offset and the 3-second stamp timer.
- The non-host phone's own private mutes are honoured by the kit on that phone (automatic swap or veil). In a
  pure one-phone session only the host's mutes are known; the partner uses **Swap**, which is unattributed.
- A phone that goes offline keeps working on its cache; on reconnect the cursor converges to the last write.

### 4.14 Two phones mode (later)

Adds, on top of the mirror: `phase: 'setup'` lobby where each partner sees `DivePact mode="two-phones"` and the
host taps **Light the lantern**; `setting: 'apart'` whenever `apartMode` is on; a single heart per phone from
the start; an invitation through `sendWave('wave', sessionRef)`; and ephemeral flourishes on channel
`us-decks.live`: `{ t: 'flame'; i: number; n: 0 | 1 | 2 }` (instant echo ahead of the document),
`{ t: 'heart'; id: string }` (a heart pops from the partner's otter), `{ t: 'drag'; dx: number }` (the card
leans as the partner swipes, at most 10 messages a second). All are cosmetic; the documents stay the truth.
It does not use `useLiveSession`: there is no simulation, no countdown and no host-authoritative relay.

### 4.15 In our own time: async answers (later)

- `mode: 'async'`; forms = `FORMS_V1`; `setting` = `'apart'` if `apartMode` else `'any'`; each member has a
  personal cursor `cur[memberId]`; flame and "we're talking" are not used.
- Each card is a sealed pair in `us-decks.answers`, `pairId = ${sid}-c${i}`, body
  `{ promptId, prompt, value: AnswerValue }`, `useSealedPair(coll, pairId, { lapseHours: 72 })`.
- On seal call `deal.hold(i)`; on unsend `deal.release(i)`. If `!deal.isCurrent(i, mine.promptId)` keep my
  words as a draft and say "The card changed while you were away. Your words are saved."
- Reveal per card with `SealedPairView`, `AnswerPairView` and `ResponseTray` (ask-more chips from the prompt).
- A member is done when every card has their sealed part or their "save for in person". When both are done the
  session ends with `together: true`. A lone part drifts over as a letter after 72 h (seal-kit rule).
- One Gift notification per member per session, on their first sealed answer.
- Answers at depth 3 or 4 can never become keepsakes; lighter ones may be starred into `keep({ kind: 'answer' })`.

### 4.16 Scout line-ups, the Ours pile, lanterns, couple-written cards (later)

- **Own-list sessions.** Line-ups and Ours sessions carry their cards in the session document (`own`) and do
  not use `useDeal`. Swap replaces a card with the next unused one from the source pool; the module calls
  `markSeen` itself.
- **Scout line-up.** From the random-card screen, "Add to a line-up" collects 3 to 10 cards; saving creates a
  session with `phase: 'lined-up'`. The partner gets one Gift notification ("{name} lined up a lantern for you
  two") and a shelf card. Opening it offers "Talk it through" or "In our own time"; the scout may already have
  sealed answers on it.
- **Ours.** Cards hearted by both. The `ours` tile appears at 6 mutual hearts. `pickOurs(cards, minutes, seed,
  cap)`: drop cards deeper than the cap, seeded shuffle, take the session's card count (all of them if fewer,
  minimum 3), sort by depth ascending, then move one card with `closer` (else any depth ≤ 2) to the end.
- **Lanterns.** A pack earns a lantern when the number of `talked` ids that still resolve with `getPrompt` and
  pass `allowedForMe` is at least `packAvailability(pack).playable`. Latch `litAt` (first writer wins by
  `ifRev` on the progress doc; a duplicate is harmless). A lit pack shows a small lantern on its tile and a
  **Reshuffle** action: `round + 1`, `talked` cleared, and from then on its sessions ask the kit for a higher
  share of couple-written cards.
- **Couple-written cards in sessions.** Needs kit support (11.3, K1). Intended rate: at most one custom card
  per session, in one session out of three; every session for a reshuffled pack.

---

## 5. Data model

```ts
type DeckKey = string;                         // pack id | 'surprise' | 'deep-end' | 'ours'
type Minutes = 5 | 10 | 15 | 25;

// us-decks.sessions — shared. id = sid ('YYYYMMDD-xxxxxx').
interface SessionDoc {
  v: 1;
  sid: string; day: LocalDay; n: string;       // DealRef = { scope: 'us-decks', day, n }
  host: MemberId;
  mode: 'one-phone' | 'two-phones' | 'async';  // v1 writes 'one-phone' only
  phase: 'live' | 'setup' | 'lined-up';        // v1 writes 'live' only
  deck: DeckKey; deckTitle: string; deckEmoji: string;
  opts: { packs: string[]; minutes: Minutes; dive: boolean; setting: Setting; forms: AnswerForm[] };
  quiet: boolean;                              // reward-silent (4.10)
  firstUp: MemberId;                           // holds the flame on card 0
  startedAt: number;
  at: number;                                  // shared cursor, 0-based
  flame?: { i: number; n: 0 | 1 | 2 };
  talk?: { i: number; since: number } | null;
  talkMs?: number;                             // atomic increments
  wrapped?: boolean;
  cards?: Record<string, CardSnap>;            // key 'c<index>'; present = reached
  together?: boolean;
  endedAt?: number; endedHow?: 'finished' | 'empty';
  count?: number;                              // cards in the deal, written at the end
  deletedAt?: number;
  // later: cur?: Record<MemberId, number>; own?: OwnCard[]; linedUpBy?: MemberId
}
interface CardSnap {
  id: string; text: string;                    // raw template text
  depth: Depth; pack: string; source: 'pack' | 'custom' | 'echo';
  by: Record<MemberId, number>;                // whose phone has shown this position, and when
}

// us-decks.hearts — shared. id = `${promptId}.${memberId}`. Deleted to un-heart.
interface HeartDoc { v: 1; promptId: string; by: MemberId; at: number; prompt: Prompt; sid?: string }

// us-decks.progress — shared. id = pack id.
interface ProgressDoc { v: 1; talked: Record<string, number>;      // promptId → first time talked through
  round?: number; litAt?: number; lanterns?: number }              // later

// us-decks.answers (later) — sealed pairs, written only through us-seal-kit. pairId = `${sid}-c${index}`.
type AnswerBody = { promptId: string; prompt: Prompt; value: AnswerValue };

// per-person settings
useMySetting('us-decks.prefs', { minutes: 10, textSize: 'table', keepAwake: true, listenHints: true });
useMySetting('us-decks.introSeen', false);
```

| Question | Answer |
|---|---|
| Private documents | None in v1. (The Dive pact, dials, switches and mutes belong to `us-prompt-kit`.) Later: async drafts, as the seal kit's private slips |
| Sealed documents | None in v1. Later: `us-decks.answers`, courtesy-sealed pairs |
| Compare-and-set | None in v1. Every field is single-purpose and either absolute and idempotent (`at`, `flame`, `talk`, `endedAt`), a per-key map merge (`cards.c<i>`, `cards.c<i>.by.<member>`, `talked.<id>`), or an atomic increment (`talkMs`). Later: `litAt` latch, and the seal kit's own edit / unsend |
| Channel traffic | None in v1. Later: `us-decks.live` (4.14), cosmetic only |
| Presence | State key `usDecks`: the open session's id, `null` on unmount (4.13) |
| Other modules' data | Reads and writes only through kit APIs. The deal lives in `us-prompt-kit.deals.<month>`, saved cards in `us-seal-kit.talkLater` |

Sizes: a session document with 10 cards is under 3 KB; a heart about 0.6 KB; a progress document under 2 KB.
A year of twice-weekly use is roughly 100 sessions and a few hundred hearts: no sharding needed.

Deep links: `UsRef` kind `card` → `/f/us-decks/card/<promptId>`; kind `session` → `/f/us-decks/session/<sid>`.

---

## 6. Content needed

The cards themselves (12 decks, 484 cards) are written and shipped by `us-prompt-kit` under its own rules and
linter. This module ships only the copy below (`copy.ts`), all freshly written, in the voice of a friendly host:
warm, short, a little otter wit on light screens, plain and calm on Deep End and Dive screens.

### 6.1 Mixes (3, complete)

| Key | Title | Emoji | Blurb |
|---|---|---|---|
| `surprise` | Surprise us | 🎐 | "A little of everything that's open tonight." |
| `deep-end` | The Deep End | 🌊 | "Slow and unhurried. Starts in the shallows like everything else, then goes as deep as you both chose." |
| `ours` (later) | Ours | 💞 | "The ones you both lit a heart on." |

### 6.2 House rules (1 card, complete)

Title "How lantern talks work". Four lines: "You both answer every card." · "Whoever holds the flame goes
first; it swaps each card." · "Swap any card. No reasons needed." · "No winners. No homework."

### 6.3 Flame, listener and talking lines

Banks chosen with `rng(sid + ':' + i)` so both phones show the same line. Quantities: 8 first-speaker lines,
6 second-speaker lines, 4 open lines, 10 listener hints, 6 talking-overlay lines. Examples:

- First speaker: "{name} holds the flame: first answer's yours." · "Flame's with {name}. Take your time." ·
  "Over to {name} to start us off." · "The flame drifted to {name}. No rush."
- Second speaker: "Now {name}. Same question, your version." · "Flame's across the table, {name}." ·
  "{name}, your turn. Different answers welcome."
- Open: "Flame's in the middle. Follow the tangent." · "Both said. Stay here as long as it's good."
- Listener hints (hedged, never instructions with a promise): "Listening first? One curious question before
  your own answer tends to land well." · "No fixing needed. Hearing it is plenty." · "It's fine to say 'I
  didn't know that.'" · "Let the pause sit for a breath before you jump in." · "Two different answers is the
  point, not a problem."
- Talking overlay: "We're talking. The app is minding its own business." · "Take as long as you like." ·
  "Still here when you want the next card."

### 6.4 Closing lines

12 for ordinary sessions, 6 calm ones for quiet sessions, chosen with `rng(sid)`. Examples:

- Ordinary: "Lantern's out. The good bits stay." · "That's the evening. You two made it a good one." ·
  "Out goes the light. Otters approve." · "{count} cards, zero winners, as intended." ·
  "Nothing to file, nothing to finish."
- Quiet: "Thank you for going there together." · "Lantern's out. Be gentle with each other tonight." ·
  "That was a lot of honesty for one evening. Rest well."

### 6.5 Small copy (complete list of keys)

Shelf hero "Fancy a question?"; scout card (3.1); the three closed-tile lines (3.1); setup lines (3.2, 4.2);
"Lighting the lantern…"; arc caption (3.3); toasts (4.6, 4.8); finish sheet title, "Both here? Hold your
otters." and "Finish quietly"; empty states (3.3, 3.6, 3.7, 3.8); wave result toasts: sent "Waved {name}
over.", cap reached "That's today's waves used up.", quiet hours "It'll reach {name} when quiet hours end."

No line anywhere says "skipped", "waiting on", "you haven't", or uses the word "shells" for anything but the
currency.

### 6.6 Tone reference for deck cards (owned by the prompt kit; original, not for this module to ship)

Given so the two specs agree on what a Lantern card sounds like spoken aloud across a table.

| Deck | Depth | Card | Notes |
|---|---|---|---|
| Low Tide | 1 | What's a small thing you did today purely because you felt like it? | closer |
| Mischief | 1 | We're handed a lighthouse for a year. Do we keep the light running properly, or use it mainly for dramatic entrances? | this-or-that |
| How We Got Here | 2 | What's a moment early on when you thought, "oh, this one's different"? | |
| Field Notes | 2 | Something {partner} did this month that you noticed and kept to yourself until now. | closer |
| Kitchen Table | 1 | Which corner of where you live is most "you", and what makes it so? | topic: home |
| The Map Room | 2 | Name one small thing you'd like us to have tried by this time next year. | topic: future |
| Small Hours | 3 | What's a question you've been turning over lately that doesn't have an answer yet? | why: "Unfinished questions tend to show where someone's attention really is." |
| Weather Report | 3 | When a week gets heavy, what's the first sign in you that I could learn to spot? | why: "Knowing each other's early signs tends to make support arrive sooner." |
| Across the Water | 1 | Describe one object within reach until I can guess what it is. | not same-room |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All through `us-common-kit`'s `moment()`; this module never calls `rewards`, `activity` or `stats` directly.

| When | Call | Effect (from the common kit's table) |
|---|---|---|
| A session finishes and `qualifies(s)` | `moment('deck.session', { about: sessionRef, quiet: s.quiet })` | 3 Shells and 3 Bond XP to the caller, at most once per person per local day |
| The same, and `s.together` | `moment('deck.session-together', { key: day.today(), about: sessionRef, quiet: s.quiet })` | 1 Pearl and 5 Bond XP, once per Raft per local day; one feed line; raises the Raft number `deckNights` |
| Anything else (hearts, swaps, saves, random cards, wrap up, come up for air, talking time) | nothing | by design |

- **Who calls.** The phone that performs the finish, and any phone that has the player mounted at the moment it
  first sees `endedAt` appear. A phone that opens an already-ended session later calls nothing. The keys and the
  daily cap make double calls harmless.
- **Quiet sessions** (The Deep End, any Dive session) pass `quiet: true`: `deckNights` still counts, nothing is
  paid, nothing is posted.
- **Feed.** The line names the act and never a card. The architect's wording is "talked by lantern light"; the
  common kit's table currently says "spent a Lantern Decks evening" (11.3, K4). `sessionRef = { module:
  'us-decks', kind: 'session', id: sid, title: deckTitle, emoji: '🏮' }`.
- **Celebration.** If `hasMoment('deck.session-together', day.today())` was false just before the call and the
  session is not quiet, the recap plays `celebrate('pearls')` once. The module shows no reward amounts itself.
- **Notifications.** v1 sends exactly one kind, and only on request: "Wave {name} over" calls
  `sendWave('wave', sessionRef)` (the domain's shared cap of three a day applies). The prompt kit sends its own
  gift notification when a card is written through the composer. Nothing is ever sent for starting, finishing,
  hearting or swapping. Later: one Gift per member per async session, one Gift per line-up.
- **Stats.** Raft number `deckNights` (via the moment). Module totals derived on read (4.10): evenings, cards,
  minutes, hearts, ours. No per-person tallies, no streaks, nothing that can go down.

---

## 8. Juice and delight

- **The lantern** (`Lantern.tsx`, SVG drawn in code): a paper lantern with a small flame. Idle: the flame
  sways on a 2.4 s loop and the glow breathes. It hangs in the shelf hero between the two otters
  (`OtterAvatar`), who each hold one side of its cord.
- **Lighting:** on **Light the lantern** the flame catches (scale from 0 with a warm bloom, 400 ms),
  `sfx.tone(520, 0.12)` then `sfx.tone(660, 0.18)`, `haptics.light()`, and the first card rises from below.
- **Card flip:** the kit's flip on swap. Next and back slide the card out and in along the swipe direction
  (180 ms) with `sfx.play('slide')`.
- **Passing the flame:** the flame hops between the otter avatars in a low arc (260 ms) with
  `sfx.play('whoosh', { volume: 0.4 })` and `haptics.tap()`. The otter receiving it perks up (`mood`).
- **Hearts:** a heart pops with `sfx.play('pop')`. When the second heart makes a card Ours, the two hearts
  slide together into one and `sfx.play('match')` plays once. No confetti.
- **We're talking:** the screen dims over 600 ms to Night Cove, up to 12 slow CSS fireflies drift, the lantern
  glow breathes. No sound at all.
- **Blowing it out:** each hold button fills like a tide. On finish the flame bends, goes out, and a thin curl
  of smoke rises (500 ms), `sfx.tone(330, 0.3, { volume: 0.3 })`, `haptics.success()`. Quiet sessions: the flame
  simply fades; no sound, no haptics, no celebration.
- **Arc strip:** the closing sun mark rises a few pixels when the last card is reached.
- **Otter cameos:** empty hearts list: an otter holding an unlit lantern; "tide's out": the kit's shrugging
  otter; recap: both otters asleep, paws linked, the lantern dark between them.
- Swim and Dive cards never get humour, sparkle or reward sounds (kit rule, kept here).
- Reduced motion: all slides, hops and fireflies become 150 ms cross-fades; the lantern is static.

---

## 9. Accessibility and settings

- Every swipe has a button equivalent in the footer. The flame row, heart toggles and arc strip are real
  buttons or have text equivalents; the arc strip is `aria-hidden` and the header's "3 of 5" carries the
  position.
- On each card change an `aria-live="polite"` region announces "Card 3 of 5. {text}. {name} answers first."
  The kit announces swaps.
- Heart toggles use `aria-pressed` and names such as "Kai hearts this card". Ours is conveyed by the caption,
  not colour.
- Hold-to-confirm buttons in the finish sheet also accept a single activation followed by a `Dialog`
  confirmation, for keyboard and switch users.
- Text size `table` uses the kit's large type (at least 28 px) and stays readable at arm's length; `full` is
  for holding the phone. Everything scales to 200% without clipping; long cards scroll inside the card.
- The talking overlay keeps a visible, focusable **Back to the cards** button with at least 4.5:1 contrast even
  though the rest is dim.
- Touch targets at least 44 px; primary action in the thumb zone; semantic tokens only; both themes.
- Sound and haptics only through `@/core/fx`; reduced motion through `useReducedMotion()`.
- **Keep awake:** while the player or the talking overlay is mounted and `prefs.keepAwake` is on, request
  `navigator.wakeLock.request('screen')` if the API exists, re-request on `visibilitychange` to visible, release
  on unmount. Failures are ignored silently.

Settings on `/settings`, below the kit's panel:

| Setting | Scope | Default | Storage |
|---|---|---|---|
| Card text size: Table / In hand | me | Table | `us-decks.prefs.textSize` |
| Keep the screen awake during a session | me | on | `us-decks.prefs.keepAwake` |
| Show listening hints | me | on | `us-decks.prefs.listenHints` |
| Show the house rules again | me | — | resets `us-decks.introSeen` |
| Depth dial, topics, quiet mutes, written by us, not for us | see kit | | `us-prompt-kit.*` |

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-decks` is clean: no type errors, all unit tests pass.
2. The shelf lists all 12 kit decks plus Surprise us and The Deep End; each pack tile lands in the section its
   tile state dictates (4.2), and a topic-closed tile never reveals the partner's switch.
3. Setup offers exactly four lengths (two for The Deep End) and no other required choice; the card counts are
   3 / 5 / 7 / 10.
4. A started session shows an arc whose first card is depth 1 and whose last card is a closer of depth ≤ 2,
   for every length at every effective depth (driven from the kit's deal; asserted in the e2e for 5 minutes).
5. The depth line equals `previewDepth` and never names whose dial is lower. The Dive row appears only at 15 or
   25 minutes on a deck that reaches Dive, and a Dive card can only appear after both names were held.
6. The flame is over `firstUp` on card 1 and alternates per card; a swap does not change it; the next session's
   `firstUp` is the other partner.
7. Swap changes the card and shows no name, counter or "skipped" state; at the kit's limit the toast appears
   and the button hides.
8. Wrap up jumps to the closing card; Come up for air leaves no Swim or Dive card after the current one.
9. Save for in person adds one item to the talk-later list with neutral wording; saving again toasts "Already
   saved."; the item's chip opens `/card/:promptId`.
10. Hearts: on one phone both otter toggles work and write two documents; a card hearted by both shows "Ours"
    and appears under the Ours filter on `/hearts`.
11. "We're talking" dims the screen, counts up, keeps the screen awake where supported, and returns with one
    tap; the time is added to `talkMs`.
12. Finish sheet: holding both names finishes with `together: true`; "Finish quietly" with `false`. It still
    appears when the partner's phone showed only one card, and is skipped once both phones have stamped at least half
    the cards. The recap lists exactly the reached cards.
13. Rewards: a qualifying session fires `deck.session` once per phone present; a together one also fires
    `deck.session-together` keyed by the local day; a Deep End or Dive session passes `quiet: true` and shows
    no celebration; a session under two minutes fires nothing (unit test of `qualifies`).
14. **Two-phone scenario** (`e2e.play.mjs`): A taps Surprise us → 5 min → Light the lantern. B's shelf shows
    "Still glowing" within 2 s; B joins and sees the same card text as A. A taps Next → B shows card 2 and both
    name the same partner as holding the flame. B taps Swap → both show the same new text and no author. B
    hearts → A sees B's heart; A hearts → both show "Ours". A taps We're talking → both dim; B taps Back to the
    cards → both return. The script rests at least 4 s on each card so both phones stamp it. A goes to the last card
    and finishes with no finish sheet → both show the recap with three cards.
15. Mirror convergence: both phones tapping Next at the same moment advance exactly one card (unit test of the
    absolute cursor write plus the e2e step above).
16. Takeover: a non-host phone that sees no deal for 8 s proposes one, and both phones end on the same cards.
17. Offline: with the phone offline (decks already loaded) a session can be started, flipped, swapped, hearted
    and finished; after reconnecting the partner's phone shows the same recap and hearts.
18. Not paired: the feature opens, a session runs with one heart toggle and "your partner" in flame lines, no
    finish sheet, no Pearl.
19. Random card: Another one never repeats within a visit; a card seen for under 10 s is marked `passed`, 10 s
    or more `shown`; an exhausted pool shows the empty state.
20. No network requests other than `/api`; nothing written outside `us-decks.*` except through kit APIs; both
    themes and 360 px width look right in the screenshots; no console errors.

---

## 11. Build notes

### 11.1 Size and files

M. v1 is about 1,350 lines of code plus about 350 lines of tests. Content is one small `copy.ts`.

```
src/features/us-decks/
  feature.ts            id 'us-decks', title 'Lantern Decks', tagline 'A reason to talk. No winners, no homework.',
                        icon '🏮', keywords ['questions', 'conversation', 'cards', 'talk'], needsPartner false,
                        shelf 'talk', models ['same-room', 'shared-state'], minutes [5, 25], soloPlay 'full',
                        offlineSolo true, tags ['conversation'], quickActions [{ id: 'one', label: 'Just one card',
                        icon: '🏮', link: '/f/us-decks/one' }], description 'Light a lantern, draw a few cards and
                        talk. It starts easy, goes a little deeper and always lands somewhere light.'
  App.tsx               useUs(), route switch
  session.ts (+test)    mintSid, parseSid, refOf, CARD_COUNT, previewDepth, settingFor, resolvePacks, nextFirstUp,
                        first/second/flameStep, clampCursor, isLive, reached, isDuo, togetherByPhones, qualifies,
                        isQuiet, aboutMinutes, totals
  shelf.ts (+test)      tileState, sectioning and order
  hearts.ts (+test)     heartId, groupHearts (mine / theirs / ours), filters
  readAloud.ts (+test)  the read-aloud strip
  copy.ts (+test)       all lines in section 6; test: quantities, tokens, banned words
  store.ts              collection names, session / heart / progress writers (the only file that calls db.*)
  Shelf.tsx, Setup.tsx, Player.tsx, TalkOverlay.tsx, FinishSheet.tsx, Recap.tsx, RandomCard.tsx, CardView.tsx,
  Hearts.tsx, Settings.tsx
  parts/Lantern.tsx, FlameRow.tsx, HeartRow.tsx, ArcStrip.tsx, DeckTile.tsx
  useWakeLock.ts, useSwipe.ts
  e2e.play.mjs, README.md
```

### 11.2 Pure logic that must have unit tests

- `mintSid` / `parseSid` round trip and format; slot length ≤ 44.
- `previewDepth` for every (effective, minutes, dive, deckMax) combination; Dive row condition.
- `resolvePacks` and `settingFor` for a pack, Surprise us (apart and not), The Deep End, Across the Water.
- `nextFirstUp`: alternates across sessions, first-ever, unpaired. `first(i)` alternation.
- Cursor: clamp, absolute idempotency (applying the same `goTo` twice equals once).
- `reached`, `isDuo`, `togetherByPhones` (thresholds at `ceil(count / 2)`; one partner stamp out of five → `false`,
  so the sheet shows), `qualifies` (each of the three
  conditions), `isQuiet`, `isLive` at the 24 h boundary, `aboutMinutes`, `totals`.
- `tileState` for the four states; `groupHearts`; `readAloud` per form.
- `copy.test.ts`: bank sizes, only known tokens, and none of: "shell" (outside the currency component),
  "skipped", "waiting on", "you haven't".

### 11.3 Kit behaviour this spec relies on, and requests

The builder files the requests as `docs/requests/us-decks--<topic>.md` and uses the fallback meanwhile.

| # | Kit | Relied on / requested | Fallback until it exists |
|---|---|---|---|
| K0 | prompt | `useDeal`, `SessionOptions`, `useDivePact`, `DivePact`, `PromptCard` (`size`, `onSwap`, `onRetire`, `onUnveil`), `dealOne`, `markSeen`, `packAvailability`, `useReady`, `loadPrompt`, `allowedForMe`, `renderText`, `PromptSettings`, `DepthDial`, `TopicSwitches`, `DepthBadge`, `TOPICS` as specified | None: these are the kit's published surface |
| K1 | prompt | **Request:** honour `mix.custom` in sessions (at most one eligible unused custom card per session, at a `deeper` position, about one session in three) | Pass the flag; sessions contain pack cards only |
| K2 | prompt | **Request:** mark a session card `shown` only once a feature reports it (for example `deal.markShown(i)`), instead of marking the whole deal when it resolves | Mark unreached cards `passed` at finish (4.10). Drifted sessions leave theirs `shown` |
| K3 | prompt | **Request:** `listPrompts(packId)` or `Pack.prefix`, for exact lantern completion (later) | The count-based rule in 4.16 |
| K4 | common | Settled: the kit's table says "spent a Lantern Decks evening". Use it; no request | None |
| K5 | common | `refLink` produces `/f/us-decks/card/<id>` and `/f/us-decks/session/<sid>`; `sendWave`, `moment`, `hasMoment`, `canHandoff`, `WhoDot`, `useUs` as specified | None |
| K6 | seal | `saveForLater`, `TalkLaterSheet` as specified | None |
| K7 | ui | A way to render a subtree in Night Cove tokens regardless of the app theme (check `docs/api/ui.md`) | A full-screen `bg-bg` panel with `text-ink-3` in the current theme |
| K8 | prompt | `loadPrompt('cu.<id>')` resolves couple-written cards (for `/card/:id`) | Heart snapshot, else the "drifted off" state |

### 11.4 Risks and notes

- **Seen log versus reached cards (K2).** Today the kit marks every dealt card as shown. Short sessions would
  burn through a 40-card deck in four to eight sittings; the `passed` fallback softens this to 45 days. It
  races with a mirroring phone that still has the deal mounted, which is why the marking is delayed 1.5 s and
  both phones drop `useDeal` as soon as `endedAt` is seen.
- **One phone, two identities.** The partner's hearts and the finish ceremony are honour-based on the host's
  phone. That is in keeping with the platform's honour system and is bounded: one Pearl per local day.
- **Private mutes on one phone.** Only the host's mutes shape a one-phone deal (4.13). Swap is the remedy.
- **Dive pact and reloads.** The pact is tied to the slot minted when setup mounts; a reload asks again.
- **Two time zones.** `day` comes from the host's phone and is stored in the session, so both phones use the
  same deal slot. The together moment is keyed by each caller's own local day (accepted by the common kit).
- **Long cards at table size.** Test the longest allowed card (160 characters plus five options) at 360 px.
- **Wake Lock** is unavailable in some browsers; the feature must behave identically without it.
- **Deviation from the architect's brief:** the "talking shell" is named the flame (domain naming rule), and
  deck names follow the prompt kit's shipped packs rather than the brief's examples.

### 11.5 v1 versus later

**v1:** shelf with tile states and totals; setup (length, depth line, one-phone Dive pact); the session player
with arc strip, flame, swipe / next / back, swap, not for us, come up for air, wrap up, hearts, save for later,
"we're talking", wave over; automatic mirroring on the partner's phone; finish ceremony and recap; random
card; single-card deep link; hearted list; settings; progress recording; rewards and feed through `moment()`.

**Later, in suggested order:**

1. Two phones mode: lobby, per-phone Dive pact, `apart` setting, channel flourishes (4.14).
2. In our own time: sealed answers per card, pair views, response tray (4.15).
3. Scout line-ups and answer-ahead (4.16).
4. The Ours deck and own-list sessions (4.16).
5. Completion lanterns and Reshuffle; couple-written cards inside sessions once K1 lands (4.16).
6. Full log screen with month sections; home widget with a card of the evening; a thread per card.

---

## Changes

Critic pass. Check these if you have already coded them:

- The finish sheet shows whenever the couple is paired and `togetherByPhones` is false, not only when "not duo" (3.5, 4.10, checklist 12).
- The "here too" dot uses the presence state key `usDecks`; `usePresence().at` never contains a sub-path, so the old test could never be true (2, 4.13, 5).
- K4 is settled with the kit's wording. K1 to K3 remain open requests. Manifest fields added (11.1).
