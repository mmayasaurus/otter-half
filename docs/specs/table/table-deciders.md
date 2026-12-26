# The Decider (`table-deciders`)

Domain: table (part B, dice family). Size: M. Priority: 2. Depends on `table-core-kit`, `table-shell-kit`,
`table-dice-kit` and `table-bot-kit`. (The overview row lists `cards` and not `bot`. v1 needs the bot kit for the
Tide and needs no cards; `table-cards-kit` joins when One-pass War ships, 4.11.) Copy the file layout of
`table-four-in-a-row` and `table-shut-the-box`; this document spells out what is different here.

Names in examples: Sam is seat 0, Robin is seat 1. The **pot** is what a player has gathered this turn and not yet
kept. Numbers marked **(checked)** came from a throwaway implementation of section 4 that used core's real seed
algorithm (golden games), an exact solver (win chances) or at least 20,000 simulated games (averages).

**Scope in one paragraph.** v1 is Pig to 50 and Pig to 100 on one die, wrapped in a question ("Who does the
dishes?") and a verdict ("Robin does the dishes."), for two phones and for practice. One-pass War and Two-dice Pig
are specified here (4.11, 4.12) but are **later**. The rules and state types leave room for them, so adding them
changes no stored match.

---

## 1. Summary and fantasy

Nobody wants to do the dishes. Nobody wants to have the conversation about who did them last time, either. So you
type "does the dishes", tap **Ask the dice**, and two minutes later it is settled by something neither of you can
argue with.

The game inside is Pig, an old folk dice game with one rule worth knowing: roll as often as you like and add it
all up, but roll a one and this turn's lot is gone. Every roll is the same small, delicious question. Keep what you
have, or once more?

**The first 30 seconds.** The app does not open on a menu of games. It opens on a sentence with a hole in it:
**Who** `_____________` **?** You type, and the two possible futures appear underneath in plain words: "If Sam
wins, Robin does the dishes. If Robin wins, Sam does." One tap and a fat pebble die is waiting. By the third roll
you are holding 14 pebbles and your own nerve.

**After a month.** Four things keep it alive:

- The question is always new. The game is a container for whatever tonight's tiny standoff is.
- **Settled lately** is a funny little diary: "Robin picks the film", "Sam ran out for milk", with **Ask again** one
  tap away.
- **Second opinions.** Demand a rematch on the same question and the app notices: "Second opinion", then "Third
  opinion", then "The dice are starting to sigh."
- Pig has a real skill edge. Holding at 10 every time wins about 34 % against good play **(checked)**, so a couple
  slowly learns when to be brave.

**Tone.** A tiny court of law run by otters. Mock-solemn verdicts, soft landings. Bad luck gets sympathy and never
mockery. **Words only:** nothing is staked, nothing is tracked, and the app never asks whether the dishes got done.
No betting, drinking, "punishment", "loser" or "forfeit" wording anywhere, including keywords. Do not use the name
of the boxed game with pig-shaped dice, and draw no pigs on dice.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | v1 | What it is |
|---|---|---|
| **Decide** (partner) | yes | A partner match of Pig to 50 or 100 with a question attached. |
| **Just play** (partner) | yes | The same match with no question. |
| **Practice** (solo) | yes | Pig against the Tide at Ripple, Swell or Surge. Works offline. Never carries a question: the Tide has no say in who cooks. |
| **One phone** | when core's `TABLE_CAPS.tabletop` turns on | The same engine; pass the phone each turn. Works from the shell with no code here. |

No team mode and no Head Start. Both would bend a verdict.

### 2.2 Who can act, and when

Exactly one seat is to move. A turn is one or more `roll` commits, ended by a one, by a `keep`, or by reaching the
target. Every roll is its own commit, because it is decided by the seed and cannot be taken back.

| Moment | Sam's phone | Robin's phone |
|---|---|---|
| Sam asks | Types, taps **Ask the dice**, lands in the match | Core's notification: "Your turn in The Decider" if Robin starts; otherwise it appears in the hub |
| Sam's turn, both here | **Roll** and **Keep 14** are live | Sees each roll tumble as it happens, and Sam's pile grow. Buttons are replaced by "Sam is thinking about it" |
| Sam rolls a one | The wave takes the pile; the turn passes | The same wave, then **Roll** lights up |
| Sam's turn, Robin away | The same; nothing waits for Robin | On return: Catch-up of the last commits, then Robin's go |
| Someone reaches the target | The question plaque flips over to the verdict | The same verdict, word for word |

Both phones always show the same names and the same sentences. Verdicts use names, never "you".

### 2.3 When you are apart

Pig alternates whole turns. A match to 50 averages between 8 and 11 turns depending on how boldly you both play
**(checked)**, which is four to six short visits each. That is fine for "who picks Saturday's film" and slow for
"who cooks tonight". The app says so honestly instead of hiding it: when the partner is not present, the line under
the main button reads "Quickest when you're both here. Apart, it takes a few short visits each."

One-pass War (later) is the answer for settling something in one visit each. A tempting shortcut is **rejected**: "one
turn each, best total wins". The second player sees the number to beat and would win about 68 % **(checked)**.

### 2.4 Sync, conflicts, offline

- One compare-and-set match document, through core. This module writes **no documents of its own**. The question is
  stored in the match's `stake` and two `tags` (5.1).
- **Two taps at once** cannot both land: only the seat to move may commit. Two devices of the same person race; one
  commit wins and the other gets `stale`. A stale `roll` may be retried once by the shell, and the retry rolls the
  same die value, because the value belongs to the position, not to the tap.
- **Offline in a partner match:** `roll` and `keep` are refused by core (`'offline'`). The button row shows
  `DICE_COPY.offline`. The pot stays exactly as it was. **No die value may be shown before its commit is confirmed**
  (3.4), otherwise a player could peek at the next roll offline and then keep.
- **App closed mid-turn:** the pot and the dice so far are still there on return. Closing never earns a new roll.
- **Offline practice** is complete, from first roll to result.
- **Both partners ask at the same time:** two matches exist. Both are listed; either can be put on the Back Shelf.
  Asking a question that is already on the table opens the existing match instead (3.2).
- No realtime channels beyond what core and the shell do (presence, live delivery, reactions).
- Nothing is hidden: no `viewFor`, no private documents in partner play.

### 2.5 Saying no to a question

A question is asked by one partner, so the other needs an easy way out. Until the invited partner has made a
commit, their plaque shows a quiet text button **Not this one**. It opens
`confirmDialog({ title: 'Leave this one undecided?', body: 'The question goes away. Nobody takes it.', confirmLabel: 'Leave it' })`
and calls `session.resign()`. Below core's commit floor that puts the match away with no result, no verdict and no
rewards, and core sends its own friendly notice. If both have already played, the button is gone and the shell's
menu item **Call it** applies: the other side takes the match and the verdict stands.

### 2.6 Fairness, stated plainly

- Going first is worth something: the starter wins 54.6 % of games to 50 and 53.1 % to 100 when both play perfectly
  **(checked)**. Therefore a match started from the question screen always uses `first: 'random'`, from the match
  seed, so before the first roll it is exactly even. The match then shows "Robin starts. The dice picked."
- Matches started from the shell's sheet and rematches use core's default (whoever did not win starts).
- Dice come from the shared seed. Fair Shake and the luck panel cover "your dice love you".

---

## 3. Screens and flows

The turn bar, menu, Catch-up controls, rules sheet, comfort sheet, result card and rematch are the shell's. This
module supplies the question screen, the View and data.

### 3.1 Routes

`App.tsx` reads the query string with `useSearch()` from `wouter` (the pattern `meta-economy` already uses) and
switches on it. First match wins.

| URL under `/f/table-deciders` | Screen |
|---|---|
| `?m=<matchId>`, `?m=practice`, `/m/<id>`, `?new=1…`, `?table=1` | `<TableGameScreen def={def} />` |
| `/`, optionally with `?q=<text>&game=<id>` | `<AskScreen />` |

- `?table=1` is not known to the shell's parser, which therefore shows its lobby. That is the intended way to the full
  lobby (Our Rules, records, Back Shelf).
- `game=pig` or absent: Pig to 50. `game=pig-100`: Pig to 100. `game=war` or anything unknown: Pig to 50, silently.
  When War ships, `game=war` selects it.
- `q` is passed through `tidyAsk` (4.8), prefilled, and **not** submitted. A link must never start a match by itself.
- After creating a match the URL is **replaced** with `?m=<id>`, so Back returns to the question screen, empty.

### 3.2 The question screen (`AskScreen`), at 360 px

```
┌──────────────────────────────────────────┐
│ ‹  The Decider                        ?  │  Screen header; ? opens the rules sheet
├──────────────────────────────────────────┤
│        What are we deciding?             │
│   ( Who…? )  ( Something else )          │  SegmentedControl
│                                          │
│   Who [ does the dishes            ] ?   │  TextField, 55 characters
│                                          │
│   ┌────────────────────────────────────┐ │
│   │ If Sam wins, Robin does the dishes.│ │  the two futures
│   │ If Robin wins, Sam does the dishes.│ │
│   │                        ⇄ Swap it   │ │
│   └────────────────────────────────────┘ │
│   ( First to 50 )   ( First to 100 )     │
├──────────────────────────────────────────┤
│   On the table                           │  only if there are open matches
│   Who picks the film?          Your go   │
│   Settled lately                         │  only if there are verdicts
│   Robin walks the dog.     ↻ Ask again   │
│   ~ Practise against the Tide          › │
│   ▤ All games and Our Rules            › │
├──────────────────────────────────────────┤
│ [            Ask the dice              ] │  sticky, thumb zone
│ Quickest when you're both here. …        │
└──────────────────────────────────────────┘
```

**The sentence.** In **Who…?** form the word "Who" and the question mark are fixed text around the field, so the
player types only the middle and every verdict is grammatical by construction. In **Something else** form the field is
plain, 60 characters, for questions such as "Pizza or curry?". There the winner simply gets to choose.

**The two futures.** Shown as soon as the text is not empty. This is the agreement: what is printed here is exactly
what the verdict will say. In **Who…?** form a text button **Swap it** changes who the verdict lands on. Default from
4.8. In **Something else** form the card reads "Whoever wins makes the call." and has no swap.

**Length.** `SegmentedControl`: "First to 50" with sub-line "A couple of minutes", "First to 100" with sub-line
"About twice as long". Remembered per member (5.3).

**Main button.**

| Situation | Button | On tap |
|---|---|---|
| Text present | **Ask the dice** | create the match, go to it |
| Text empty | **Just play** | create a match without a question |
| An open match has the same question (4.8, `sameAsk`) | **It's already on the table** | open that match |
| Six active matches exist | disabled, line "That's a full table. Finish one, or pop one on the Back Shelf." | — |
| Not paired | replaced by `PartnerGate`; practice stays available below | — |
| Offline | **Ask the dice**, disabled, line "Asking needs a connection. The Tide is always up for a practice game." The text stays in the field | — |

While creating, the button shows `loading` and the field is read-only. If creation rejects, show the `TableError`
message as a toast and keep everything typed.

**On the table.** Open matches from `useTableMatches({ game: 'table-deciders', status: 'active' })` that are not
shelved, newest first, at most three, then "and 2 more" to `?table=1`. Title: the question, or "Just playing". Right
side: "Your go" (badge) or "Sam's go".

**Settled lately.** The newest five verdicts from `useResults({ game: 'table-deciders', limit: 30 })` whose stored
question produces a verdict (4.8). A rematch on the same question within 24 hours replaces the older row. Each row: the
verdict sentence, `TimeAgo`, and an **Ask again** icon button that fills in the question, its form and its landing,
scrolls up and focuses the main button. There is no tally of who does what. Do not add one.

**First visit** (no matches, no results): three tappable idea chips under the field, chosen from 6.1 by local day, for
example "does the dishes", "picks the film", "gets the last slice". Tapping fills the field and the futures appear.

### 3.3 The View at 360 px

About 328 px wide. Set `layout.minViewPx = 352`. The plaque is pinned to the **top** of the view area, because the
shell's result card covers the lower part of the screen when the game ends and the verdict must stay visible above it.

```
┌──────────────────────────────────────────┐
│  SECOND OPINION                          │  plaque, 72 px (0 px with no question)
│  Who does the dishes?       Not this one │
├──────────────────────────────────────────┤
│  Sam    ●───────────23─────────┊      50 │  RaceTrack, 56 px, with a ghost
│  Robin  ■──────16──────────────┊      50 │  marker at score + pot
├──────────────────────────────────────────┤
│        ┌──────┐                          │
│        │ ●  ● │        14                │  stage, about 128 px
│        │ ●  ● │     in Sam's paws        │
│        └──────┘     4 · 6 · 4            │
├──────────────────────────────────────────┤
│ [ Keep 14 ]  [      ⚄ Roll again       ] │  56 px
│   makes 37    Rolls and keeps are final. │  20 px
└──────────────────────────────────────────┘
```

| Part | Detail |
|---|---|
| **Plaque** | A small driftwood sign. Eyebrow (opinion count, 4.9) and question. At the end it flips to the verdict (3.5). Tapping it while playing toggles the two futures line under the question. |
| **Race track** | Shell's `RaceTrack({ target, scores, marks: [], names, previous })`. While a pot is held, overlay a faint marker at `score + pot` in the mover's lane. |
| **Die** | `Die` from the dice kit, 96 px. Before the first roll of a turn it rests on its last face at 50 % opacity. |
| **Pot** | A 44 px numeral in the display font and the caption "in {name}'s paws". `0` shows as an empty pair of paws with the caption "Nothing yet". |
| **Pot trail** | The faces rolled this turn, "4 · 6 · 4". The last eight; earlier ones collapse to "…". |
| **Paw pile** | Behind the numeral, one pebble per pip up to 30, stacked by a fixed table of positions. |
| **Last turn line** | When the pot is empty: "Robin kept 21." or "Robin lost 14 to the wave." from `state.last`. |
| **Buttons** | **Keep {pot}** (secondary, 40 % width) with "makes {score + pot}" under it; **Roll** / **Roll again** (`RollButton`, `caption={false}`). `comfort.leftHanded` swaps them. Keep is not rendered while the pot is 0 and Roll takes the full width. |
| **Not my turn** | The button row keeps its height and shows "Sam is thinking about it." live, or the shell's own waiting status when Sam is away. |

### 3.4 A turn, tap by tap

1. **Roll** calls `propose({ t: 'roll' }, { direct: true })`. Both buttons go inactive. The die wobbles (`shaking`,
   see D1 in 11.4) until the commit is confirmed.
2. Confirmed: the die tumbles 620 ms and lands on the committed face.
3. A face from 2 to 6: that many pebbles hop into the paws, the numeral counts up, the ghost marker moves. Buttons come
   back.
4. A 1: the wave (8.1). The turn passes. No extra tap.
5. `score + pot ≥ target`: everything is kept automatically and the match ends in that same commit. Nobody has to tap
   Keep to win.
6. **Keep 14** calls `propose({ t: 'keep' }, { direct: true })`. The pebbles slide to the race track, the turn passes.

**Every move counts as a reveal** (`reveals: () => true`). That gives one-tap play with the shell's `explicit` policy
and `direct: true`, and means neither rolls nor keeps can be undone. This is deliberate: a decision that could be taken
back would only move the argument. Keep is protected from slips in other ways: it is a separate, smaller button, it is
absent until there is something to keep, and it ignores taps for 300 ms after it appears or its number changes.

**No early values.** `session.view` holds my unsent roll while the write is in flight, so never read it; use the `view` prop.
The shell holds a revealing move of mine back: `playing` stays null and `view` stays old until the server has accepted it. So:

- When I press Roll or Keep, remember it as `pending` and wobble the die (Roll only) while `session.busy`.
- When my batch arrives in `playing`, tumble to the face in its event, then clear `pending`. As a guard, if a batch of mine ever
  arrives while `session.busy` is still true, keep wobbling until it is false.
- If `busy` clears, nothing plays and `view` has not changed, the move was refused or held: stop wobbling, show no value.
- If `proposed` then holds the move (the connection died during the write; the shell would send it by itself later, unseen), call
  `cancel()`. Rolling again gives the same face, so nobody gains or loses by it.

In practice there is no wait: the batch arrives at once.

**Hint.** In practice the shell shows its lamp. Draw the `hint` prop as a soft glow round Roll or Keep.

### 3.5 The verdict

When `phase` becomes `'over'` and the match has a question:

1. A 500 ms hush. The race track winner's marker plants a small flag.
2. The plaque turns over on its horizontal axis (420 ms). On the back, in the display font, the verdict: **Robin does
   the dishes.** Under it a closing line from 6.2.
3. The shell's result card rises below it, with the usual headline, luck panel and **Rematch**.
4. Under the closing line, inside the plaque: a `Checkbox` **Post it to our feed**, off by default (4.10).

The plaque grows to 128 px at the end. Reopening a finished match shows the back of the plaque at once with no
animation. With no question there is no plaque and the result card does all the work.

A verdict also exists when a match with a question ends by **Call it** after both have played. An agreed draw has its
own verdict: "Undecided. You two will have to talk." A match put away has none.

### 3.6 Other states

| State | What is shown |
|---|---|
| Loading, missing, error, shelved, offline | The shell's states |
| Question longer than one line | Wraps to two lines at 17 px; at 60 characters it still fits 328 px |
| Match created from the shell's sheet with a friendly stake and no `ask` tag | If the stake starts with "who", treat it as a question (4.8). Otherwise the plaque shows the text with the eyebrow "Riding on this" and there is no verdict and no post box |
| Practice | No plaque; the stage gets the height |
| Pot of 100 or more | Cannot happen: the pot is always below the target |

---

## 4. Rules and mechanics

### 4.1 Pig, the rules

1. Players alternate turns. On your turn, roll one die as many times as you like. You must roll at least once.
2. A 2, 3, 4, 5 or 6 is added to the pot.
3. A 1 empties the pot, and the turn passes. Kept points are never touched.
4. **Keep** adds the pot to your score, and the turn passes. It needs a pot above 0.
5. The moment your score plus the pot reaches the target, it is kept for you and you win. The target is 50 or 100.
   Overshooting is fine.
6. There are no equal turns: if the starter gets there first, the other player gets no reply. The random start (2.6)
   balances this.

Draws cannot happen by play.

### 4.2 Types (`rules.ts`)

```ts
import type { Seat, SeedCursor, TableEvent } from '@/kits/table-core-kit';

export interface DeciderRules {
  target: 50 | 100;
  /** Absent means 'pig'. 'war' is later. */
  game?: 'pig' | 'war';
  /** Absent means 1. 2 is later (Two-dice Pig). */
  dice?: 1 | 2;
}

export interface LastTurn { seat: Seat; how: 'kept' | 'wave'; pips: number; rolls: number }

export interface PigState {
  g: 'pig';                       // discriminant: War will add { g: 'war', ... }
  target: 50 | 100;
  dice: 1 | 2;
  cur: SeedCursor;
  scores: [number, number];
  turn: Seat;
  pot: number;
  rolls: number[];                // faces rolled this turn, oldest first
  turnNo: number;                 // 1 for the first turn
  last: LastTurn | null;          // the turn before this one
  winner: Seat | null;
}
export type DeciderState = PigState;

export type DeciderMove = { t: 'roll' } | { t: 'keep' };

export type DeciderEvent = TableEvent & (
  | { t: 'roll'; seat: Seat; dice: number[] }                  // dice kit's shape, so collectRolls works
  | { t: 'wave'; seat: Seat; lost: number }
  | { t: 'keep'; seat: Seat; got: number; total: number }
  | { t: 'reach'; seat: Seat; got: number; total: number });
```

### 4.3 The engine, `TableGame<DeciderState, DeciderMove, DeciderEvent, DeciderRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-deciders'`, `1` |
| `setup(rules, seed, { firstSeat })` | `target` is 100 when `rules.target === 100`, else 50. `dice: 1`, scores 0–0, `turn: firstSeat`, pot 0, `rolls: []`, `turnNo: 1`, `last: null`, `winner: null`, `cur: seed`. v1 ignores `game` and `dice` in the rules. |
| `toMove(s)` | `s.winner === null ? s.turn : null` |
| `legalMoves(s, seat)` | `[]` unless `seat` is to move. Otherwise `[{ t: 'roll' }]`, plus `{ t: 'keep' }` when `s.pot > 0`. In that order. |
| `apply` | 4.4 |
| `outcome(s)` | `null`, or `{ kind: 'win', winner, reason: 'target', margin: scores[w] - scores[1 - w] }` |
| `scores(s)` | `s.scores`. The pot is not included. |
| `reveals` | `() => true` (3.4) |
| `forced` | **not defined**. The first roll of a turn is the only legal move, but a roll must always be the player's own tap. |
| `viewFor`, `eventFor` | **not defined** (4.6) |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.5 |

### 4.4 `apply`, step by step

```
if the seat is not to move: throw IllegalMoveError("It's not your go just now.")
roll:
  [[d], cur] = rollDice(s.cur, 1)
  events = [rollEvent(seat, [d])]
  if d === 1:
    events += { t: 'wave', seat, lost: s.pot }
    state = { ...s, cur, pot: 0, rolls: [], turn: other, turnNo + 1,
              last: { seat, how: 'wave', pips: s.pot, rolls: s.rolls.length + 1 } }
  else:
    pot = s.pot + d;  rolls = [...s.rolls, d];  total = s.scores[seat] + pot
    if total >= s.target:
      events += { t: 'reach', seat, got: pot, total }
      state = { ...s, cur, scores[seat] = total, pot: 0, rolls, winner: seat,
                last: { seat, how: 'kept', pips: pot, rolls: rolls.length } }      // turn and turnNo unchanged
    else state = { ...s, cur, pot, rolls }
keep:
  if s.pot === 0: throw IllegalMoveError('Roll at least once first.')
  events = [{ t: 'keep', seat, got: s.pot, total }]
  state = { ...s, scores[seat] = total, pot: 0, rolls: [], turn: other, turnNo + 1,
            last: { seat, how: 'kept', pips: s.pot, rolls: s.rolls.length } }      // cur unchanged
```

`s` is never mutated. A `wave` with `lost: 0` is normal (a one on the first roll).

### 4.5 Words and codes

| Thing | Text |
|---|---|
| `describe(roll)` | "Sam rolled 4." |
| `describe(wave)` | lost > 0: "A one. The wave takes 14 from Sam." · lost 0: "A one straight away. On to Robin." (the other name) |
| `describe(keep)` | "Sam keeps 14 and has 37." |
| `describe(reach)` | "Sam reaches 52. That settles it." |
| `explainIllegal` | keep with an empty pot: "Roll at least once first." Anything else: `null`. |
| `encode` / `decode` | `roll` ↔ `'r'`, `keep` ↔ `'k'`. `decode` throws on anything else. |

### 4.6 Why nothing is hidden

The seed cursor sits in the match document, as it does in every open table game, and core does not treat it as a
secret. This is a trust-based game for two people who live with the result. Do not define an identity `viewFor` to
satisfy the catalog's current `hidden: true`: it would seal states for no benefit, switch off live extras and show an
honour line about hidden cards that do not exist. The catalog row should change instead (11.4, C1).

### 4.7 Rule specs and presets

One `RuleSpec`: `{ key: 'target', kind: 'choice', label: 'First to', help: 'How many points settle it.', default: 50,
options: [{ value: 50, label: '50' }, { value: 100, label: '100' }] }`.

| Preset id | Title | Kind | Rules | Blurb |
|---|---|---|---|---|
| `classic` | Pig to 50 | classic | `{ target: 50 }` | "One die, a couple of minutes, one answer." |
| `pig-100` | Pig to 100 | twist | `{ target: 100 }` | "The full-length game. Room for a comeback." |

### 4.8 Questions (`ask.ts`, pure)

```ts
export type AskForm = 'who' | 'call';
export type Lands = 'winner' | 'other';
export interface Ask { form: AskForm; text: string; lands: Lands }   // text: the predicate ('who') or the whole line ('call')

export function tidyAsk(raw: string, form?: AskForm): Ask | null;     // null when nothing is left
export function defaultLands(predicate: string): Lands;
export function askLine(a: Ask): string;                              // 'Who does the dishes?' | 'Pizza or curry?'
export function toMatch(a: Ask): { stake: string; tags: Record<string, string> };
export function fromMatch(stake?: string, tags?: Record<string, string>): Ask | null;
export function verdict(a: Ask, o: Outcome, names: [string, string]): string | null;
export function futures(a: Ask, names: [string, string]): [string, string] | [string];
export function sameAsk(a: Ask, b: Ask): boolean;                     // same form and same text ignoring case; `lands` is ignored
```

**`tidyAsk`**, in order:

1. Replace line breaks and runs of whitespace by one space; straighten curly apostrophes for matching; trim.
2. Decide the form if it was not given: starts with "who", "who's" or "whos" as a whole word (any case) → `who`; else
   `call`.
3. `who`: remove a leading "who". "Who's" and "whos" become "is". Remove trailing `?`, `.`, `!` and spaces. Lower-case
   the first letter only when the word is not all capitals and the raw text began with "Who". Cut at 55 characters, at
   the last space if there is one after character 40.
4. `call`: remove trailing spaces and `.`; if it does not end in `?` or `!`, leave it as it is. Cut at 60.
5. Empty result → `null`.

| Raw | Form | Text | Line |
|---|---|---|---|
| `who does the dishes?` | who | does the dishes | Who does the dishes? |
| `Who's cooking` | who | is cooking | Who is cooking? |
| `cooks tonight` (typed in the Who field) | who | cooks tonight | Who cooks tonight? |
| `who` | – | – | `null` |
| `Pizza or curry?` | call | Pizza or curry? | Pizza or curry? |
| `Whole roast or salad` | call | Whole roast or salad | Whole roast or salad |

**`defaultLands`** looks at the predicate in lower case. It returns `'winner'` when it starts with one of the **treat**
starts: `picks`, `chooses`, `gets`, `has`, `keeps`, `names`, `decides`, `wins`, `eats`, `opens`, `naps`, `sleeps in`, `rests`,
`relaxes`, `goes first`, `holds the remote`, `sits`, `stays in bed`, `is right`. Everything else is treated as a chore
and returns `'other'`: the winner is let off. The futures card always shows the consequence, so a wrong guess costs one
tap on **Swap it**. Once the player has swapped, further typing does not change the choice until the field is emptied.

**First person.** If the text contains `me`, `my`, `mine`, `i`, `you`, `your` or `us` as a whole word, show the hint
"Two phones will read this. A name works better than ‘me’ or ‘you’." It never blocks.

**`toMatch`**: `stake: askLine(a)` (at most 60 characters by construction) and `tags: { ask: a.form, lands: a.lands }`.
These tag values also pass the shell's link parser, so another module can build a complete link.

**`fromMatch`**: no stake → `null`. With a valid `ask` tag: that form, and `lands` from the tag (`defaultLands` if
missing; always `'winner'` for `call`). With no `ask` tag: only a stake starting with "who" is a question; anything
else → `null`.

**`verdict`** returns, with `w` the winner's name and `x` the name it lands on:

| Case | Text |
|---|---|
| `who` | `{x} {text}.` → "Robin does the dishes." |
| `call` | `{w}'s call.` → "Robin's call." (the question stays readable as the small line above it) |
| draw | "Undecided. You two will have to talk." |
| together | `null` |

**`futures`**: `who` → "If Sam wins, Robin does the dishes." and "If Robin wins, Sam does the dishes."; `call` →
"Whoever wins makes the call."

Questions are plain text. Render them as text nodes only. They are private to the couple's space and never leave it.

### 4.9 Opinions

A rematch copies `stake` and `tags` through core, so it asks the same question again. That is allowed, and the app
gently notices. `opinionNo(ask, startedAt, results)` is 1 plus the number of this game's results whose question is
`sameAsk` and whose `finishedAt` lies in the 24 hours before this match started. Inside a match use the time of the
first turn if `startedAt` is not available, and fall back to counting results finished before now, excluding this
`matchId`.

| n | Eyebrow on the plaque |
|---|---|
| 1 | none |
| 2 | "Second opinion" |
| 3 | "Third opinion" |
| 4 or more | "The dice are starting to sigh" |

The latest verdict is the one that counts, and **Settled lately** shows only that one.

### 4.10 Posting a verdict

- The box is off by default on every match. The question may be private, silly or cross.
- Ticking it calls `activity.post({ feature: 'table-deciders', text, icon: '🎲', link: matchLink('table-deciders', matchId),
  together: true, key: 'table-deciders:' + matchId + ':verdict' })`.
- `text`: `asked the dice: “{line}” {verdict}`, cut to 160 characters. The feed puts "You two" in front: "You two asked
  the dice: “Who does the dishes?” Robin does the dishes."
- After posting, the box becomes the static line "On your feed." A `null` answer means the partner got there first; show
  the same line. If the call rejects, untick the box and toast "That didn't go through. Give it another tap."
- Not offered for: no question, an agreed draw, a match ended by **Call it**, practice.
- Core also posts its own plain result line for a rewarded match. The two are different (score versus answer) and both
  may appear. v1 changes nothing about core's line.

### 4.11 Later: One-pass War

Pure luck, exactly even, settled in one visit each. Rules value `{ game: 'war' }`, preset `war`, "One-pass War".

1. Shuffle 52 cards with `shuffled(fork(seed, 'deck'), freshDeck())`. Seat 0 gets the first 26, seat 1 the rest, face
   down. Aces are high.
2. A **battle**: both flip one card. The higher card takes everything on the table.
3. **War** on equal ranks: each side lays `min(3, cards left − 1)` cards face down (never below 0) and then one face up.
   The higher face-up card takes it all. Repeat on another tie. A player's last card is always played face up.
4. If the piles run out on a tie, each side takes back its own cards from that war.
5. One pass only; captured cards are not replayed. More captured cards wins. At 26 each, a sudden-death flip from
   `fork(seed, 'sudden')`: a fresh shuffle, one card each, repeated until they differ.

| Fact **(checked, 100,000 games)** | Value |
|---|---|
| Each seat ahead after the pass | 44.9 % |
| Exact tie, going to sudden death | 10.3 % |
| Battles; wars per game | 21.3; 1.3 |
| Longest chain seen; games whose piles run out on a tie | 5; 5.9 % |

**Turns.** The architect's sketch has one partner flip everything and the other watch. Core needs at least one commit
from **each** partner before a match counts, so the pass is split: the first seat flips battles until at least 13 cards
of each pile are used, then the other seat flips the rest. Moves: `flip` (one battle) and `run` (all remaining battles of
my half in one commit). Live, you tap along. Apart, it takes exactly one visit each, and the second visitor sees the
ending first.

**State** adds `{ g: 'war', seed, used, taken: [n, n], turn, table, winner }`. The deck is derived from the seed inside
`apply` and undealt cards are **never** stored in state or put in an event, so no `viewFor` is needed. Events: `flip`
`{ a, b }`, `war { down }`, `take { seat, n }`, `split { n }`, `half`, `sudden { a, b }`. Captures for the seeds
`decider-1` and `decider-2`, dealing from the plain cursor `{ seed, n: 0 }`, are both 36–16 **(checked)**; recompute the
vector if the fork label is used as written above.

### 4.12 Later: Two-dice Pig

Rules value `{ target: 100, dice: 2 }`, preset `two-dice`. Roll two dice at a time. One 1: the pot is lost and the turn
passes. Two 1s: the pot **and the whole score** are lost and the turn passes. Any other double is added and you **must**
roll again (`keep` is illegal: "Doubles. You have to roll again."). Reaching the target on a forced double does not win
until a later roll or keep that is allowed. With both players holding at 25 a game to 100 takes about 24 turns and
someone's score is wiped 1.6 times per game **(checked)**, so the rules page must warn about it cheerfully. Reuse
`PigState` with `dice: 2` and a new field `must: boolean`.

### 4.13 The Tide

A `ruleBased` strategy that returns a **bare move**, so the kit adds no slips, and every weakness is disclosed. Let `i`
be the Tide's score, `j` the player's and `k` the pot. It rolls when `k === 0`.

| Level | Keeps when | Beats Surge | Disclosure on the level card |
|---|---|---|---|
| Ripple | `k ≥ 10` | 33.6 % at 50, 29.7 % at 100 | "Gets nervous. Keeps as soon as it has 10." |
| Swell | `k ≥ 16` | 43.6 % at 50, 43.2 % at 100 | "Steady. Keeps once it has 16." |
| Surge | neither score is within 29 of the target **and** `k ≥ 21 + Math.round((j − i) / 8)` | – | "Chases when behind, sits tight when ahead, and near the end it goes for it." |

When either side is within 29 of the target Surge never keeps; it rolls until it wins or meets a one. All percentages
are averaged over who starts **(checked)**. Surge scores 49.8 % (to 50) and 49.5 % (to 100) against mathematically
perfect play **(checked)**, so there is no table to compute, ship or cache. `thinkMs`: Ripple [350, 600], Swell
[350, 650], Surge [350, 700]. The Tide keeps deciding from the position only; it cannot see the next die, because the
bot kit scrubs the cursor.

### 4.14 Numbers in one place

| Fact **(checked)** | To 50 | To 100 |
|---|---|---|
| Average commits, both holding at 20 | 36.9 | 79.6 |
| Average turns, both holding at 20 | 9.7 | 19.9 |
| Median and 95th percentile commits, both playing like Surge | 34 and 80 | 81 and 128 |
| Starter wins, both perfect | 54.6 % | 53.1 % |
| Always holding at 20, against perfect play | 43.2 % | 46.0 % |
| Chance to win in a single turn by never keeping | 9.7 % | 1.0 % |

| Hold at | Turn ends in a one | Average kept per turn |
|---|---|---|
| 10 | 41 % | 6.9 |
| 14 | 51 % | 7.7 |
| 20 | 62 % | 8.1 |
| 25 | 70 % | 8.0 |

A starter who wins in their very first turn leaves the partner with no commit. The result and the verdict stand; core
marks the match as not rewarded. It takes a bold player and a 1 in 10 chance, and needs no special handling.

Fuzz bounds with uniformly random legal moves: longest of 20,000 games was 79 commits to 50 and 161 to 100. Use
`maxCommits` 400 and 800.

---

## 5. Data model

### 5.1 What is stored where

| Data | Where | Written by |
|---|---|---|
| Match, state, seed, turns, results | core's `table-deciders.matches`, `table-deciders.turns`, core's index and results | core |
| The question | the match's `stake`, for example `"Who does the dishes?"` | core, from `NewMatchOptions` |
| Its form and landing | the match's `tags`: `ask: 'who' \| 'call'`, `lands: 'winner' \| 'other'` | core |
| Practice game | core's solo document, slot `main` | core |
| Verdict text | **not stored**; always computed by `verdict()` | – |
| Whether a verdict was posted | the feed item's key | platform |

Core already copies `stake` and `tags` to the index row and the permanent result, which is what makes **On the table**
and **Settled lately** possible without a collection of our own. **This module creates no collections.**

### 5.2 Creating a match

```ts
createTableMatch(game, {
  mode: 'partner',
  rules: { target },
  presetId: target === 100 ? 'pig-100' : 'classic',
  first: 'random',                       // always, from the question screen
  ...(ask ? toMatch(ask) : {}),
});
```

Sizes: a state is under 400 bytes plus two bytes per roll this turn; a match to 100 is under 200 turn documents in
practice.

### 5.3 Settings

| Key | Scope | Values | Use |
|---|---|---|---|
| `table-deciders.target` | `useMySetting` | `50` (default), `100` | preselects the length |

Text in progress is component state only. It is not saved and not shared before **Ask the dice**.

### 5.4 Versions and bad data

An unknown `g` in a state makes core show its "older set of rules" message through the shell. A malformed `ask` or
`lands` tag falls back as in 4.8; the View must never throw because of a question.

---

## 6. Content needed

All strings live in `content.ts`. Player names are the members' display names. Lines are picked with
`rng` from `@/core/gamekit`, seeded with the match id (plus the turn number for turn lines), so both phones show the
same one.

### 6.1 Question ideas (48 predicates, no question marks)

For placeholders, first-visit chips and a small **Ideas** button beside the field that fills in a random one. 24 chores,
24 treats. Tone: small, domestic, a little silly. Never about money, bodies, in-laws, sex or anything one partner would
mind losing. Written so that "Robin {idea}." is a good sentence.

Chores: "does the dishes" · "takes the bins out in the rain" · "makes the first tea of the day" · "phones the
landlord" · "finds out what that smell is" · "gets up to turn the light off" · "descales the kettle".
Treats: "picks the film" · "gets the last slice" · "chooses the takeaway" · "has the warm side of the bed" · "goes
first in the shower" · "names the next houseplant" · "keeps the good blanket tonight".

"Something else" placeholders (8): "Beach or woods?" · "Do we get the big popcorn?" · "Which box do we unpack first?"

### 6.2 Verdict closers (24)

Mock-solemn, one short sentence, never about the person it lands on.

"The dice have spoken." · "So say the pebbles." · "It is written in the wet sand." · "The otters have adjourned." ·
"No further questions." · "Stamped, sealed, slightly damp." · "The tide does not take appeals." · "A fair roll, a fair
answer."

For a second or later opinion (6): "The dice have spoken twice." · "Asked again, answered again." · "The dice would like
a sit-down."

### 6.3 Turn lines (caption under the pot; all optional flavour, all name-neutral)

| Bank | Count | Examples |
|---|---|---|
| Wave took 1 to 14 | 8 | "The sea wanted those." · "Easy come, easy splash." |
| Wave took 15 or more | 8 | "That was a beautiful pile." · "A moment of silence for the pebbles." |
| A one straight away | 5 | "Well, that was brief." · "The die had other plans." |
| Kept 20 or more | 6 | "A tidy haul." · "Home and dry." |
| Pot reaches 20 | 5 | "Careful paws now." · "It's getting tall." |
| Pot reaches 30 | 5 | "Nobody breathe." · "This is a lot of pebbles." |

### 6.4 Rules pages (4, final copy)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Roll and add | "Roll the die as many times as you like. Every roll from 2 to 6 lands in your paws and adds up." | die shows 4, 6, 4; pile grows to 14 |
| 2 | Mind the one | "Roll a **1** and the wave takes everything you gathered this turn. What you kept earlier is safe." | a one, the pile washes away |
| 3 | Keep it | "Tap **Keep** to bank what you're holding and pass the die. First to the target wins, and reaching it counts at once.\n\n**A good habit:** keep at around 20, a little sooner when you're ahead." | pebbles slide to the track |
| 4 | Asking the dice | "Type a question and agree who the answer lands on **before** you roll. The dice pick who starts.\n\nIt's words only. Shells and Pearls stay out of it, and you two can always overrule the dice." | plaque flips to a verdict |

"Bank" on page 3 is the only use of that word; if the copy review prefers, use "put away".

### 6.5 Manifest

```ts
export default defineFeature({
  id: 'table-deciders',
  title: 'The Decider',
  tagline: 'Who does the dishes? Ask the dice.',
  icon: '🎲',
  load: () => import('./App'),
  shelf: 'dice', models: ['versus', 'async-turns', 'realtime'], minutes: [1, 4],
  soloPlay: 'stand-in', offlineSolo: true, needsPartner: false,
  keywords: ['decide', 'who', 'dice', 'pig', 'chores', 'settle', 'quick', 'luck', 'pick'],
  description: 'Type a tiny standoff, roll for it, and get a verdict neither of you can argue with. A quick press-your-luck dice duel for two.',
  quickActions: [{ id: 'ask', label: 'Settle something', icon: '🎲', link: '/f/table-deciders' }],
});
```

### 6.6 Art

CSS and inline SVG only: the driftwood plaque (two nail heads, four grain strokes, front and back), a pair of otter paws
seen from above, a pebble (three tints from semantic tokens), one foam-edged wave, a small flag. Check both themes.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** are core's, weight 1, the lowest tier. This module calls no reward API.

| Event | Each partner | Couple |
|---|---|---|
| Finished partner match, both played | 4 Shells, same for both | 5 Bond XP |
| First ever finished Decider | 10 Shells more | 1 Pearl, 20 XP (Table Passport) |
| Practice | 1 Shell, five a day across table games | – |

The platform's cap of 60 Shells per feature, member and day stops a couple from farming two-minute games. The verdict
itself never pays.

**Notifications** are core's, unchanged: "Your turn in The Decider" when the turn passes to someone who is not in the
match, and one notice at the end. No reminder about an unanswered question and nothing about whether a verdict was
honoured. Never put the question in a push from this module.

**Feed:** core's result line, plus the verdict only when ticked (4.10).

**Feats** (`featsOf(turns, final)`, pure, all `feed: false`, at most one of each):

| id | When | Line | Seat |
|---|---|---|---|
| `dry-paws` | the winner never rolled a one | "Sam never met the wave." | winner |
| `big-pile` | someone kept or reached with 30 or more in one turn | "Robin carried 34 home in one go." (the largest) | that seat |
| `comeback` | the winner was at least 25 behind at some point | "Sam came back from 26 behind." | winner |
| `whisker` | the other score is within 5 of the target | "Five more pips and it was Robin's." with the real number | none |

To 50 with both holding at 20: `dry-paws` 19 %, `whisker` 8 %, `comeback` 2 % of games **(checked)**.

**Stats:** core records wins, head-to-head and first-seat balance. Nothing extra, and in particular no count of who ends
up doing the chores.

**Result card data.** `scoreLines` is omitted (the score is one number). `luck`:
`luckReport(collectRolls(turns), { names, lines: ['dice', 'mean'] })` plus one line of our own,
`{ label: 'Ones rolled', values: ['3 of 14', '5 of 17'], expected: 'about 1 in 6' }`. That last line is the honest answer
to "your dice love you" in this game.

---

## 8. Juice and delight

### 8.1 Motion and sound

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Typing a question | the futures card fades in once, then only its words change | none | none |
| **Ask the dice** | the plaque drops onto the match screen with one 4° swing | `place`, pitch 0.7 | `medium` |
| Roll | dice kit tumble, 620 ms | dice kit | dice kit |
| Safe roll | pebbles hop into the paws, 40 ms apart, at most 6; numeral counts up, 220 ms | `sfx.tone`, one step of a pentatonic scale from 392 Hz per safe roll in the turn, capped at the eighth | `light` |
| Pot passes 20, then 30 | the pile sways ±1°, then ±2.5° | none | none |
| **The wave** (a one) | a foam-edged wave slides across the stage and takes the pebbles with it, 600 ms; the paws look at themselves | `splash`; with an empty pot only `tick`, pitch 0.7 | `medium` |
| Keep | pebbles stream to the race track, the marker steps up, 380 ms | `match` | `light` |
| Reaching the target | the last pebbles land, the flag goes up, 500 ms | the scale resolves upward, two notes | `success` |
| **Verdict** | hush 500 ms, plaque flips 420 ms, closing line fades in | `flip`, then a low `place` | `medium` |

The rising scale is the soul of the game: by the fifth safe roll both of you can hear how much is at risk. The wave
cuts it off mid-tune. Celebration for the winner is the shell's; add none.

### 8.2 Small touches

- The otter paws belong to whoever is rolling and take that member's colour. The Tide's are two curls of foam.
- Tapping the die while waiting makes it do a small spin on the spot. It shows its old face and rolls nothing.
- On the partner's phone, live, the pile sways too. Watching someone press their luck is half the fun.
- When the verdict lands, the flag on the race track matches the name in the verdict only for treats. For chores it
  stays with the winner, looking relieved.
- The rare 1 in 10 win on the very first turn gets the closer "In one breath."

### 8.3 Pace

- My own commits: safe roll 840 ms, wave 1,220 ms, keep 380 ms, reach 1,120 ms. All are inside the shell's watchdog
  (1,500 ms plus 350 ms per event). The verdict flip runs off `phase`, not `playing`, so it does not count.
- The partner's commits, live: the same speed.
- Catch-up: no tumble; each roll lands in 260 ms, so eight commits take about 3 s including the final keep or wave.
- Divide by `comfort.speed`. `'off'` shows final positions at once.

---

## 9. Accessibility and settings

- **Screen readers.** Die: "Die showing 4." Pot: a polite live region, "Rolled 4. Holding 14. Keeping makes 37." Wave:
  "A one. The wave takes 14. Robin's go." The verdict is announced once as "Verdict: Robin does the dishes." Use
  `describe` for the log. Both the pot region and the shell's log must not say the same roll twice: mark the View's
  region `aria-live="off"` while the shell is announcing a Catch-up.
- **Buttons.** "Roll again, 14 at risk." and "Keep 14, makes 37." At least 48 px high. Focus stays on the Roll button
  after a safe roll and moves to nothing when the turn ends.
- **The Who field.** The visible word "Who" and the question mark are decoration for sight; the field's label is "Who…
  finish the question". Errors never appear; hints use the field's `hint`.
- **Not colour alone.** Lanes have different marker shapes (shell). The pot has a number. A one is announced, drawn and
  sounded.
- **Reduced motion.** No tumble, sway, hop, wave or flip: cross-fades of 150 ms. The wave becomes a fade with the text
  line. The verdict cross-fades.
- **Sound off** loses nothing: the numeral grows in weight at 20 and at 30.
- **Text size.** At 200 % text the plaque scrolls inside itself (max 40 % of the view) and the buttons stack, Roll below.
- **Learner hints.** While `hints` is on and a pot is held: "One chance in six of losing 14." On the first turn ever:
  "Tap Roll. Stop whenever you like."
- Settings: only the remembered length. Dice style, numerals on dice, speed and left-handed layout come from the kits.

---

## 10. Acceptance checklist

Engine and words:

1. All golden games in 11.3 replay to the listed scores, winner, commit count and final cursor.
2. A one never changes a kept score. Keep with an empty pot is refused with "Roll at least once first."
3. Reaching the target ends the match in the same commit as the roll, with no tap on Keep.
4. `fuzzSelfPlay` finishes 500 games to 50 and 500 to 100 within `maxCommits`, with no broken law.
5. Every row of the tables in 4.8 passes, and `fromMatch(toMatch(a))` equals `a` for all 48 ideas in both landings.
6. The verdict shown at the end is exactly one of the two futures shown on the question screen.

Two phones (`e2e.play.mjs`, Sam on A, Robin on B):

7. A types "does the dishes" and taps **Ask the dice**. A sees the match; B finds it under **On the table** as "Who does
   the dishes?" and both plaques show the same question and starter.
8. Both play to the end. After every roll both phones show the same die, pot and scores. At the end both show the same
   verdict sentence, and it names the partner who did **not** win.
9. A ticks **Post it to our feed**. One item appears for both. B's box turns into "On your feed." or posts nothing new.
10. B taps **Rematch**. Both land in the same match, and the plaque says "Second opinion".
11. In a fresh match, B taps **Not this one** before playing. The match goes away on both phones, with no verdict, no
    result and no Shells.
12. A rolls twice and closes the app. B sees A's pot. A returns and finds the same pot, with Keep available.
13. With A offline mid-turn, Roll and Keep explain themselves, **no die value appears**, and after reconnecting the next
    roll is accepted normally.
14. A returning partner sees a Catch-up of at most 4 s, then can roll at once.

Solo and polish:

15. Practice against each level works with the network off from start to result, with no question plaque.
16. `?q=who%20walks%20the%20dog%3F&game=war` opens the question screen with "walks the dog" filled in, Pig to 50 selected
    and nothing started.
17. Not paired: the question screen opens, shows `PartnerGate` for asking, and practice works.
18. **Settled lately** shows one row per question asked again the same day, and **Ask again** restores form and landing.
19. No horizontal scroll at 360 px with a 60-character question; targets at least 44 px; both themes; reduced motion
    shows no tumble, wave or flip.
20. `node scripts/check.mjs table-deciders` and `node scripts/play.mjs table-deciders` pass, and no copy mentions
    betting, drinking, losing or forfeits.

---

## 11. Build notes

### 11.1 Files (about 1,150 lines, of which 380 are tests)

```
src/features/table-deciders/
  feature.ts        manifest (6.5)                                                   ~18
  App.tsx           route switch (3.1)                                               ~30
  AskScreen.tsx     question, futures, length, On the table, Settled lately          ~210
  def.ts            game, specs, presets, pages, View, bot, luck, feats, layout      ~60
  rules.ts          engine, featsOf. No React.                                       ~130
  rules.test.ts     golden games, legality, fuzz, feats                              ~150
  ask.ts            tidyAsk, landings, verdict, futures, opinionNo, settled list     ~120
  ask.test.ts       tables of 4.8, round trips, opinions, feed text length           ~130
  bot.ts            ruleBased policy, levels, disclosures                            ~35
  bot.test.ts       thresholds, legality, level order                                ~40
  bot.worker.ts     serveBot(spec)                                                   ~3
  View.tsx          layout, playing logic, confirmed-roll guard                      ~190
  parts.tsx         Plaque, PawPile, Wave, rules demos                               ~150
  content.ts        every string                                                     ~110
  e2e.play.mjs      two-phone scenario                                               ~100
  README.md         what is built, deviations, requests to kits, later list
```

`def.layout = { minViewPx: 352, ownSounds: true }`; `def.comfort = { extra: DiceSkinPicker }`; `def.luck = (turns, _final, names) => …`
(section 7); `def.bot` also gets `card: (level) => levelCard(spec, level)` and `lines: TIDE_LINES`. `def.coach(view, me)` returns the two
learner lines of section 9: pot above 0 → "One chance in six of losing {pot}."; no turn finished yet → "Tap Roll. Stop whenever you
like."; else null. `headStarts` and `scoreLines` are omitted. The bot is connected as in every table
game: `connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), spec)`.

Build order: `rules.ts`, `ask.ts` and `bot.ts` with their tests (they need only core, dice and bot kits), then the View,
`def.ts`, `AskScreen`, content, e2e.

### 11.2 View logic worth getting right

- `view` is the position **before** the events in `playing`. Read die values from the event, never from `view`.
- Call `onPlayed` exactly once per batch (`usePlayEvents` does), including when the confirmed-roll guard drops a value.
- The plaque reads `session.stake`, `session.tags` and `session.outcome` through `fromMatch` and `verdict`. Compute them
  with `useMemo`; never store them.
- Animate the verdict only if this mount saw `phase` change to `'over'`.
- `data-testid`: `decider-question`, `decider-futures`, `decider-ask`, `decider-die` (with `data-value`), `decider-pot`
  (with `data-pot`), `decider-roll`, `decider-keep`, `decider-verdict`.
- The e2e script cannot choose dice. Give it `playTurn(page)`: roll until the pot is 15 or the turn has passed, then
  keep. Loop on whichever phone shows a Roll button, for at most 200 commits, and compare the phones with each other.

### 11.3 Golden games (checked)

Policy: keep when the pot is 20 or more, otherwise roll. `setup(rules, { seed, n: 0 }, { firstSeat: 0 })`.

| Seed | Target | Winner | Scores | Commits | Final `cur.n` |
|---|---|---|---|---|---|
| `decider-1` | 50 | Sam | 54, 45 | 29 | 25 |
| `decider-2` | 50 | Sam | 51, 22 | 41 | 38 |
| `decider-3` | 50 | Robin | 21, 52 | 34 | 31 |
| `otter` | 50 | Sam | 51, 43 | 40 | 36 |
| `decider-1` | 100 | Sam | 100, 67 | 87 | 80 |

Dice streams, first 25 values of `rollDice(cur, 1)` in a row: `decider-1` → `5444632334226364332555546`;
`otter` → `1523134454615614622651553`.

`decider-1` to 50, move by move: Sam `5 4 4 4 6` keep 23 · Robin `3 2 3 3 4 2 2 6` keep 25 · Sam `3 6 4 3 3 2` keep 21
(44) · Robin `5 5 5 5` keep 20 (45) · Sam `4 6` reaches 54.

Further tests: a deep-frozen state survives `apply`; `encode`/`decode` round-trip and rejection; a one on the first roll
gives `wave` with `lost: 0`; a roll that lands exactly on the target wins; an unknown target becomes 50; `last` after
each kind of turn; each feat from a hand-made game; Surge keeps 21 at 0–0, never keeps at 21–0 in a game to 50, and
keeps 24 at 0–25 in a game to 100; over 2,000 seeded games per pairing at 50 the order Ripple < Swell < Surge holds.

### 11.4 Kit assumptions and requests

Never edit a kit from here. Put requests in the module README and the final report. All kits exist in code now; the rows below
were checked against them.

| # | Assumption or request | If it does not hold |
|---|---|---|
| C1 | Request to core: catalog row `hidden: false` (this game defines no `viewFor`), and list only shipped presets, `classic` titled "Pig to 50" and `pig-100`. Blurb without War until it ships: "A one-minute dice duel for settling who cooks." | The game still works. With `hidden: true` the shell may show its honour line; report it. `def.presets` stays the source for our own screens. |
| C2 | A match that ends by play below the commit floor is finished with `rewarded: false`, not called off. True in core's code today. | The verdict would vanish after a first-turn win. Report it. |
| C3 | `useTableMatches` and `useResults` return `stake` and `tags`. True today. | Show rows without the question. |
| C4 | Later, optional: put the question in core's "set up a new game" notice, as an inbox line only. | Nothing. |
| A1 | No optimistic animation when `game.reveals(view, move)` is true. **Built.** | Keep the guard in 3.4. This is the one correctness issue in the View; test it with a slowed connection. |
| S1 | `propose(m, { direct: true })` commits at once for reveals. **True.** | – |
| S2 | The result card leaves about the top third of the screen uncovered. | Render the verdict and the post box as the first thing in the stage as well, and ask the shell for a result slot on `TableGameDef`. |
| S3 | The shell ignores unknown parameters such as `table=1` and shows its lobby. **True.** | Use the path `/table`. |
| D1 | `Die` can wobble while waiting. | Use `DiceTray dice={[d]} size={96} shaking={waiting}`, which has `shaking`, `rolling` and `onSettled`. |

### 11.5 Risks

- **Peeking at a die before the commit** (A1). Highest priority; checklist item 13 is its test.
- **Many commits per turn.** On a slow line each roll waits for a round trip. The wobble covers up to about 400 ms
  gracefully. Do not queue rolls on the client.
- **Mood.** A verdict can land badly on a bad day. Mock-solemn copy about the dice, never about the person; no tallies;
  posting is opt-in; **Not this one** is one tap.
- **Grammar.** The fixed "Who … ?" frame removes nearly all bad sentences. The futures card catches the rest before
  anyone rolls. Do not add cleverer parsing.
- **Overlap with `us-picks`.** That module owns coins, wheels and choosing between options. The Decider is a game with an
  answer attached. Do not add option lists here.

### 11.6 v1 and later

**v1:** Pig to 50 and 100; the question screen with both forms, futures, swap, On the table, Settled lately; plaque,
verdict, opinions, opt-in post; decline; partner play live and apart; practice at three levels offline; feats, luck
lines, four rules pages; all tests above; the e2e script.

**Later, in this order:**

1. **One-pass War** (4.11), with a third choice in the length control and the main reason to add `table-cards-kit`. It
   settles a question in one visit each, so it becomes the suggested game when the partner is away.
2. **Pick for us:** with two or more quick games installed, a choice that lets the seed select one.
3. **Two-dice Pig** (4.12).
4. An **either/or** form where each partner backs one option and the verdict names it.
5. One-phone polish when core turns the mode on.
6. Further minis, each its own rules value: Ship, Captain, Crew; Midnight; Nim.

**Never:** wagered Shells or Pearls, reminders to honour a verdict, a chore tally, weighted dice, or a Tide that decides
who cooks.

### 11.7 Changes (review of 26 December 2026)

Rules, words, codes and bot are unchanged. All five golden games and both dice streams in 11.3 were recomputed with core's seed code
and hold. Changed after reading the kits' code:

1. 3.4: the wobble starts from my own press; my roll reaches `playing` only after the server has accepted it; a held roll is
   cancelled; the practice hint is drawn.
2. 11.1: `ownSounds`, `comfort.extra: DiceSkinPicker`, `coach`, bot `card` and `lines`.
3. C1 (catalog row) is still open with core.
