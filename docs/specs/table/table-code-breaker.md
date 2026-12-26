# Code Breaker — `table-code-breaker`

Kind: feature · Size: S (upper end) · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit` (no bot,
board, cards or dice kit)
Route: `/f/table-code-breaker` · Folder: `src/features/table-code-breaker/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Research: Catalog §2.21, §6.8.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit
and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit
assumption with its fallback, so nothing here blocks on a question.

Originality: this is the traditional pencil-and-paper "bulls and cows" deduction game under a generic name. Never
use the trademarked peg-game name, coloured round pegs, a drilled peg board, or a hooded code row. Ours hides
little sea things under limpet shells on a plank. All copy below is freshly written.

Sample names used throughout: **Sam** (seat 0, phone A) and **Robin** (seat 1, phone B).

---

## 1. Summary and fantasy

You tuck four little treasures (a crab, a kelp frond, two scallops) under four limpet shells and leave them for
your partner with a cheeky note. They sit down whenever they like and work out what you hid, ten guesses at most,
with an answer after every guess. Then they hide four for you.

It works for two because the puzzle is *from* someone. Your partner's otter sits beside the plank guarding the
secret and gets visibly nervous as you close in, even when your partner is asleep. Nobody ever waits in the middle
of a puzzle: a whole crack happens in one sitting. And over a month you learn how the other one thinks: who always
hides a pair, who never uses the whelk, who opens with the same guess every time.

First thirty seconds: tap four sea things, slip in a note ("You'll never think of this one"), press **Lock it in**,
watch four limpets plop down over them. After a month: the three-round duels, the Tide's daily code you both get
the same day, and the "codes left" trail that shows how sharp each guess really was.

---

## 2. Modes and two-player model

Versus, by parallel puzzles. Hidden information, no randomness in play, no clocks.

| Mode | Who | v1 | When the partner is away |
|---|---|---|---|
| `partner` (core session) | Sam vs Robin, two phones | yes | Crack the code they left you, hide the next one, leave. Both can also play at the same moment. |
| **The Tide's daily code** (this module's own screen, `/daily`) | each partner alone, same code for both, compared afterwards | yes | Fully playable alone and offline. |
| `solo` (the Tide race) | me vs the Tide | later (4.11) | Fully offline. |
| `tabletop` (one phone) | both, same room | later | Not applicable. |
| `team` | never | no | Hidden-information games have no team mode. |

### 2.1 The rhythm that avoids waiting

Each seat walks its own path through a match: **hide 1 → crack 1 → hide 2 → crack 2 → hide 3 → crack 3**.

- You may hide the code for round *r + 1* as soon as you have finished cracking in round *r*, without waiting for
  your partner to finish round *r*.
- You may crack in round *r* as soon as you have hidden your own code for round *r* **and** your partner has hidden
  theirs.

So one visit is normally "crack what they left, hide the next one", and often a second crack straight after.

### 2.2 A match on two phones

| Step | Sam's phone | Robin's phone |
|---|---|---|
| 1. Sam starts a match and hides code 1 | Hide pane: tray, palette, note. **Lock it in**. Limpets drop. Then the waiting pane: "Hidden. Robin will find it when they next look in." | One inbox item, "Your turn in Code Breaker". |
| 2. Robin opens it that evening | Nothing. Sam gets one "your turn" item when Robin hides a code. | Catch-up: Sam's otter sets down a plank with four limpets, Sam's note pops up. Then "Your turn to hide one for Sam". Robin hides code 1 and goes straight on to cracking Sam's. |
| 3. Robin cracks Sam's code in 5 | Nothing about the score. | Limpets lift one by one. "Cracked in 5." Sam's result is still to come, so there is no round result yet. Robin hides code 2 and puts the phone down. |
| 4. Sam opens it next morning | Catch-up: Robin hid a code (twice), "Robin has finished with your code" but not how it went. Sam cracks code 1 in 4. | Nothing. |
| 5. Round 1 is now complete | The **round card** opens: both codes, both sets of guesses side by side, "Sam takes round 1, 4 guesses to 5". Sam carries on: hides code 2, cracks Robin's code 2. | One "your turn" item (sent when Sam hid code 2). On opening: Catch-up, then the round 1 card, then Sam's code 2. |
| 6. Both are in the match | Both crack at once. While you are still cracking, your partner's guesses are never shown. Once you have finished, you watch theirs arrive one by one against your code. | Same. |
| 7. The match ends | Result card after the round card. | Catch-up, last round card, same result card. |

### 2.3 Turns, sync and conflicts

- The engine returns `toMove: 'both'` while each seat has something to do, one seat when only that seat has, and
  `null` when the match is over (4.4). Everything is stored by `table-core-kit` in one match document; every hide
  and every guess is one compare-and-set commit.
- **Both phones commit in the same second:** core's simultaneous rule re-reads and retries by itself. A seat's
  legal moves never depend on what the other seat did in the meantime, so the retry always applies. The one
  exception: the partner's guess just ended the match. Then core answers `stale` and the finished match is shown.
- **Notifications:** core sends one "your turn" when a partner goes from having nothing to do to having something
  to do. Guesses never notify.
- **Partner offline:** nothing in a match needs them. You can always finish what is on the plank. When there is
  nothing left for you, the waiting pane offers the daily code.
- **You are offline:** partner matches are readable; a guess or a hidden code is held by the shell and sent when
  you are back. The daily code works in full.
- **Not paired yet:** the shell shows its `PartnerGate` for a partner match. The daily code works.

---

## 3. Screens and flows

`TableGameScreen` (shell) owns the lobby, new-match sheet, match frame, Catch-up, move log, rules sheet and result
card. This module supplies the match `View`, the `DailyScreen`, and data in `def.ts`.

### 3.1 Root and routes

```tsx
// App.tsx
export default function App() {
  const nav = useNav();
  if (nav.match('/daily')) return <DailyScreen />;
  return <TableGameScreen def={def} />;          // DailyDoor comes in through def.lobbyTop, 3.2
}
```

| Route | Screen |
|---|---|
| `/f/table-code-breaker`, `?m=…`, `?new=1…` | the shell's routes, unchanged |
| `/f/table-code-breaker/daily` | the Tide's daily code |

### 3.2 Lobby

The shell's `TableLobby` as it is, plus one card of ours, the **DailyDoor**, a 64 px tappable row with four tiny
limpets on the left:

| State | Title | Sub-line |
|---|---|---|
| not started | "The Tide's daily code" | "Same four for both of you. No rush." |
| in progress | "The Tide's daily code" | "3 guesses in" |
| I am done, partner is not | "Cracked in 4" or "The Tide kept that one" | "Robin's result shows here once they've had a go." |
| partner done, I am not | "The Tide's daily code" | "Robin has had a go. Yours is still sealed." |
| both done | "Today's codes, side by side" | "Sam 4 · Robin 6 · the Tide 5" |

Placement: `def.lobbyTop: DailyDoor`. The shell has this slot and renders it above the match lists.

Lobby empty state is the shell's. Loading and error states are the shell's.

### 3.3 New-match sheet

Rules offered in v1: **Classic** (best of three rounds) and **Quick** (a single round). One rule spec, "Rounds".
Stake, Head Start and series as the shell provides them. "Who starts" has no meaning here because both start at
once; `layout.hideWhoStarts: true` hides it, and `setup` ignores `firstSeat`.

### 3.4 The match `View`: which pane

The View shows one pane at a time inside the shell frame. `step(view, me)` is the pure function of 4.4.

| Pane | When (first match wins) |
|---|---|
| **Round card** | local state `card` holds a round index (set by the rule below, or by tapping a finished round's chip) |
| **Over** | `view.over` or `session.outcome` is set |
| **Hide** | `step` is `{ t: 'set' }` |
| **Crack** | `step` is `{ t: 'guess' }` |
| **Waiting** | `step` is `null` |

**When the round card opens.** Derive it from the state, not from a `round` event: while both seats have something to do the
shell absorbs the partner's live commits (the view just changes and `playing` stays null), so the event may never reach the
View. Keep `seenRounds`, the number of complete rounds in the first `view` of this mount. When `playing` is null and `view` has
more complete rounds than that, raise `seenRounds` and open the newest round's card, unless my tray holds something; then pulse
that round's chip instead. When the `round` event does arrive in `playing`, the same rule fires right after `onPlayed()`.

Common header of every pane (44 px): **round chips** on the left ("1", "2", "3"; the current one filled, a finished
one shows who took it with their initial, or "=" when shared; tapping a finished chip opens its round card; in
Quick the chips are not rendered) and pane-specific content on the right.

### 3.5 Hide pane

```
┌──────────────────────────────────────────────┐
│ (1)(2)(3)          Hide four for Robin       │  header 44
│                                              │
│            my otter, 72 px, looking down     │
│        "Anything goes, twins included."      │  hint line
│                                              │
│        ┌────┐ ┌────┐ ┌────┐ ┌────┐           │
│        │crab│ │kelp│ │ +  │ │ +  │   ⌫       │  tray, slots 56 px
│        └────┘ └────┘ └────┘ └────┘           │
│   [ Surprise me ]        [ Slip in a note ]  │  44 px buttons
│                                              │
│  [crab][fish][jelly][kelp][scallop][whelk]   │  palette, 6 keys of 48 px
└──────────────────────────────────────────────┘
   shell turn bar:   Undo            Lock it in
```

- **Surprise me** fills the tray with a random allowed code (`crypto.getRandomValues`; this is a suggestion the
  player can edit, not game randomness). Press again for another.
- **Slip in a note** opens a `Sheet`: a `TextField` (60 characters, one line) and six tappable suggestions picked
  from `NOTE_IDEAS` (6.3). The button then reads "Note: You'll never…" (truncated). Optional.
- When all four slots are filled the View calls `propose({ t: 'set', code, note })`; changing a slot or the note
  proposes again; an incomplete tray calls `cancel()`.
- Hiding a code reveals nothing, so the shell offers its free "Take it back" until the partner has looked.

### 3.6 Crack pane

```
┌──────────────────────────────────────────────┐
│ (1)(2)(3)     🦦 [^][^][^][^]    guess 4/10  │  header 44: guard otter 32 px, four limpets 24 px
│  1  crab fish jelly kelp        ● ○ ○ ·  1·2 │
│  2  crab fish scallop whelk     ● ○ · ·  1·1 │  stack: newest row at the bottom,
│  3  crab crab fish scallop      ● ● ● ·  3·0 │  older rows pushed up
│        ┌────┐ ┌────┐ ┌────┐ ┌────┐           │
│        │    │ │    │ │    │ │    │   ⌫       │  tray, slots 48 px
│        └────┘ └────┘ └────┘ └────┘           │
│  [crab][fish][jelly][kelp][scallop][whelk]   │  palette, 6 keys of 48 px
└──────────────────────────────────────────────┘
   shell turn bar:   Undo            Lock it in  ("Can't be taken back")
```

Sizing at 360 × 640 (328 px wide, View area about 436 px): header 44, tray 52, palette 48, gaps 18, leaving 274 px
for the stack. `rowH = clamp(27, floor(stackHeight / max(rows, 6)), 44)`, so ten rows fit without scrolling. Above
ten rows (Head Start) the stack scrolls inside itself and stays pinned to the newest row. The page never scrolls.

| Element | Details |
|---|---|
| **Guard otter** | The setter's `OtterAvatar`. Mood from the newest row: no rows `calm`; nothing right `happy` (a giggle); all four symbols right but misplaced, or three snug, `worried`; otherwise `calm`; on a crack `excited` (a good sport). In the daily code it is the shell's `TideMark`. |
| **Limpets** | Four closed limpets. They tremble once when a guess has that many snug (count only, left to right, never position). They lift at the end. |
| **The note** | The setter's note, in a bubble in the empty top of the stack while there are at most 4 rows; after that a small speech-bubble button by the otter opens it. |
| **Row** | Number, four symbols, four marks, numerals. Marks: **snug** = filled disc, **adrift** = ring, remaining = faint dot; snug first, then adrift. Marks are sorted and never line up with slots; a 12 px gap and a hairline separate them from the symbols. Numerals "1·2" repeat it as text. |
| **Copy a row** | Tapping a row copies its four symbols into the tray, a fast start for "the same but swap two". It only saves taps; nothing depends on it. |
| **Tray** | 4.6. |
| **Palette** | Six keys in fixed order. A key is disabled only when repeats are off and the symbol is already in the tray. |
| **Counter** | "guess 4/10". With a Head Start: "guess 4/12" and a chip "2 free". |
| **Legend** | While there are no rows, or learner hints are on and there are at most 2 rows: "● snug: right thing, right spot   ○ adrift: right thing, wrong spot". |

Submitting: a full tray calls `propose({ t: 'guess', code })`. The guess policy is `explicit`, so only the shell's
**Lock it in** commits. While the commit is in flight the tray row stays put and its four marks pulse. When the
`guess` event plays, the tray row slides up into the stack and the marks pop in one at a time (section 8).

Before proposing, the View checks `explainIllegal`. For a repeat of an earlier guess it calls `why(line)` and does
not propose.

### 3.7 Waiting pane

There is always a "waiting for Robin" reason that is about you, never about them being slow.

| Situation | What it shows |
|---|---|
| I have finished round *r*; my partner is still cracking my code for it | **Watching**: "Robin versus your code". My code on the plank, face up. Their rows so far, live. My otter reacts instead of theirs. |
| I have hidden my code; theirs is not hidden yet | My plank with closed limpets (press and hold to peek), "Hidden. Robin will find it when they next look in." |
| Both apply | Watching, with the second line underneath. |

Under either, one card: the DailyDoor when today's code is not finished, otherwise nothing.

### 3.8 Round card and Over pane

**Round card** ("Round 1"): headline ("Sam takes round 1" / "Round 1 is shared"), then two columns of 160 px, one
per partner, me on the left. Each column: name and avatar, the code they were cracking face up, their rows
(symbols 20 px, numerals, and a muted "codes left" number), and the count in the display font ("4", or "not
cracked"). Under the columns one line, the sharpest guess of the round (4.8). Buttons: **Carry on** (closes the
card; the next pane appears). Rows are laid out in a scroll area inside the card if they do not fit.

**Over pane**: the last round card without its button, with round chips to flip through the rounds. If a partner
had already hidden a code for a round that never happened, a line says "Robin had one more ready:" and shows it.
For a match that was called off, only finished rounds have chips; unfinished codes stay hidden.

### 3.9 The Tide's daily code (`DailyScreen`)

Its own `Screen` (`title="The Tide's daily code"`, `subtitle` the date), built from the same `Plank`, `Stack`,
`Tray` and `Palette` components as the Crack pane. The footer holds **Undo** (clears the tray) and **Lock it in**.
Always classic size: 4 slots, 6 symbols, repeats, 10 guesses.

| State | Shown |
|---|---|
| Fresh | Four limpets, the Tide's mark and "Same four for you and Robin today." |
| In progress | The stack. Resumes after a reload, also offline. |
| Finished, partner not | The code face up, "Cracked in 4. The Tide took 5." and "Robin's result shows here once they've had a go." No nudge button. |
| Partner finished, I have not | A line on top: "Robin has had a go. Their guesses open when you finish." Nothing else is known, not even whether they cracked it. |
| Both finished | The round card layout with both columns, plus "The Tide 5". No winner is declared: "Sam 4 · Robin 6". |
| Not paired | As finished or in progress, without any partner line. |
| Loading | One `Skeleton` plank until the first cache read. |

Below the result, **This week**: seven small columns, oldest first, each with my count and my partner's ("4 · 6"),
"–" where there is none and "✕" for not cracked. Only days both finished show both numbers. No streak, no average
comparison, no text about missed days.

---

## 4. Rules and mechanics

### 4.1 Sizes and numbers

| | Classic / Quick (v1) | No repeats (later) | Five of eight (later) |
|---|---|---|---|
| Slots | 4 | 4 | 5 |
| Symbols | 6 | 6 | 8 |
| Repeats allowed | yes | no (codes and guesses) | yes |
| Possible codes | 1,296 | 360 | 32,768 |
| Guess limit (`base`) | 10 | 10 | 12 |
| Not cracked counts as | 11 | 11 | 13 |
| Rounds | 3 / 1 | 3 | 3 |

For calibration, a perfectly consistent solver that picks at random averages 4.6 guesses in Classic (never more
than 7 in 3,000 runs), 4.1 with no repeats and 6.0 on five of eight. Ten is generous for people.

### 4.2 Feedback

`feedback(secret, guess) → { e, n }`:

- `e` (**snug**) = number of positions where `secret[i] === guess[i]`.
- `n` (**adrift**) = Σ over symbols of `min(count in secret, count in guess)` − `e`.

Never compute `n` by asking whether each guessed symbol occurs in the secret; that over-counts repeats. Vectors
(digits are symbol indices, checked against a reference implementation):

| Secret | Guess | e / n | | Secret | Guess | e / n |
|---|---|---|---|---|---|---|
| 0012 | 0103 | 1 / 2 | | 0123 | 3012 | 0 / 4 |
| 0012 | 0012 | 4 / 0 | | 0122 | 2212 | 1 / 2 |
| 0012 | 2100 | 0 / 4 | | 0122 | 2221 | 1 / 2 |
| 0012 | 3345 | 0 / 0 | | 5500 | 0055 | 0 / 4 |
| 0000 | 0001 | 3 / 0 | | 0123 | 0145 | 2 / 0 |
| 0001 | 0000 | 3 / 0 | | 0112 | 1011 | 1 / 2 |
| 0011 | 1100 | 0 / 4 | | 01234 | 43210 | 1 / 4 |
| 0011 | 0101 | 2 / 2 | | 00112 | 11200 | 0 / 5 |

(The first row is the traditional A A B C / A B A D example.) Properties to test: symmetric in its arguments;
`e + n ≤ slots`; never `e = slots − 1, n = 1`.

### 4.3 Types

```ts
import type { Seat, TableEvent } from '@/kits/table-core-kit';

export type Code = number[];                       // symbol indices, length = slots
export interface CbRules { rounds: 1 | 3; size: 'classic' | 'hard'; repeats: boolean }
export const CLASSIC: CbRules = { rounds: 3, size: 'classic', repeats: true };

export interface Row { c: Code; e: number; n: number }
export type End = 'cracked' | 'held' | 'sealed';   // 'sealed' exists only in views: finished, result hidden from you

export interface RoundState {
  codes: [Code | null, Code | null];               // codes[s] = the code hidden BY seat s
  notes: [string | null, string | null];           // notes[s] = the note seat s slipped in; public
  rows:  [Row[], Row[]];                           // rows[s] = guesses MADE BY seat s, against codes[other]
  ends:  [End | null, End | null];                 // ends[s] = how seat s's cracking ended
}
export interface CbState {
  masked: boolean;                                 // false in the engine, true in everything viewFor returns
  slots: 4 | 5; symbols: 6 | 8; repeats: boolean; base: 10 | 12;
  free: [number, number];                          // Head Start: free guesses per seat, normally [0, 0]
  rounds: RoundState[];                            // all rounds pre-allocated, length 1 or 3
  points: [number, number];                        // from completed rounds only
  over: null
    | { kind: 'win'; winner: Seat; reason: 'points' | 'guesses'; margin: number }
    | { kind: 'draw'; reason: 'level' };
}

export type CbMove = { t: 'set'; code: Code; note?: string } | { t: 'guess'; code: Code };

export type CbEvent = TableEvent & (
  | { t: 'set';   seat: Seat; round: number; note: string | null }
  | { t: 'guess'; seat: Seat; round: number; row?: Row; secret?: { row: Row } }
  | { t: 'done';  seat: Seat; round: number; end?: 'cracked' | 'held'; used?: number;
                  secret?: { end: 'cracked' | 'held'; used: number } }
  | { t: 'round'; round: number; winner: Seat | 'shared'; counted: [number, number]; points: [number, number] }
  | { t: 'match'; winner: Seat | null; reason: 'points' | 'guesses' | 'level' });
```

A full three-round state is under 2 KB of JSON. `rounds` and `reason` strings are final; `version` is `1`.

### 4.4 The engine (`rules.ts`), `TableGame<CbState, CbMove, CbEvent, CbRules>`

```ts
export type Step = { t: 'set' | 'guess'; round: number } | null;
export function step(s: CbState, seat: Seat): Step {
  if (s.over) return null;
  for (let r = 0; r < s.rounds.length; r++) {
    const q = s.rounds[r];
    if (q.codes[seat] === null) return { t: 'set', round: r };
    if (q.ends[seat] === null) return q.codes[otherSeat(seat)] !== null ? { t: 'guess', round: r } : null;
  }
  return null;
}
```

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-code-breaker'`, `1` |
| `setup(rules, seed, ctx)` | Missing rule keys fall back to `CLASSIC`. Empty rounds, `points [0,0]`, `over null`, `masked false`. `free[ctx.headStart.forSeat]` = 2 for option `free-2`, 1 for `free-1`. `seed` and `firstSeat` are not used. |
| `toMove(s)` | `null` if over; both seats have a step → `'both'`; otherwise the one that has. It can never be that neither has while the match is open. |
| `legalMoves(s, seat)` | `[]` without a step. For `set`: every allowed code, without a note. For `guess`: every allowed code not already in `rows[seat]` of that round. The full code list per (slots, symbols, repeats) is built once and cached at module level. |
| `apply(s, m, seat)` | 4.5. Throws `IllegalMoveError(line)` with the lines of 4.7. |
| `outcome(s)` | from `s.over` (`reason` and `margin` carried over) |
| `scores(s)` | `s.points` |
| `viewFor(s, viewer)` | 4.9 |
| `eventFor(e, viewer)` | For a `guess` that still has `secret`: the event if `viewer === e.seat`, otherwise `null` (dropped, so Catch-up neither shows nor counts hidden guesses). For a `done` with `secret` and another viewer: the event without `secret`. Everything else unchanged. |
| `reveals(s, m)` | `m.t === 'guess'` |
| `forced` | not implemented |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.7 |

### 4.5 Applying a move

Let `r` be the seat's current round from `step`, `o` the other seat.

**`set`**: the step must be `set`; the code must have the right length, symbols in range and no repeats when repeats
are off. Trim `note`, collapse whitespace, cut to 60 characters, empty → `null`. Store code and note. Emit `set`
(it carries the note, never the code).

**`guess`**:

1. The step must be `guess`; the code must be allowed; it must not equal an earlier guess of this seat this round.
2. `row = { c, ...feedback(codes[o], c) }`; append. Emit `guess` with `row` public if `ends[o] !== null` **before
   this move** (my partner has finished this round, so nothing can influence them), else inside `secret`.
3. If `e === slots`: `ends[seat] = 'cracked'`. Else if `rows.length === base + free[seat]`: `ends[seat] = 'held'`.
   If either happened emit `done` with `end` and `used = rows.length`, public or secret by the same rule as step 2.
4. If both seats have now ended round `r`: score it (4.6), update `points`, emit `round`; then check for the end of
   the match and, if it is over, set `over` and emit `match`.

### 4.6 Scoring

- **Counted guesses** of a seat in a round: cracked → `max(1, used − free[seat])`; held → `base + 1`.
- **Round:** fewer counted guesses takes the round: 1 point. Equal is **shared**: 1 point each, also when neither
  code was cracked.
- **Match end:** after each completed round, if the lead is larger than the number of rounds not yet completed, the
  leader wins, `reason: 'points'`, `margin` = lead. (In three rounds only 2 – 0 ends early.)
- **After the last round:** more points wins (`'points'`). Level on points → fewer counted guesses over the whole
  match wins, `reason: 'guesses'`, `margin` = the difference. Still level → draw, `reason: 'level'`.
- Rounds complete in order, because crack *r + 1* needs crack *r* first. A code hidden for a round that is no longer
  needed is simply shown on the Over pane.

Golden matches (seat 0 first; "counts" are seat 0 / seat 1 per round):

| # | Rules | Counts | Points after each round | Result |
|---|---|---|---|---|
| M1 | Classic | 4/4, 2/3, 2/3 | 1–1, 2–1, 3–1 | seat 0, `points`, margin 2 |
| M2 | Classic | 2/3, 2/3 | 1–0, 2–0 | seat 0 after two rounds, `points`, margin 2 |
| M3 | Classic | 2/3, 4/3, 4/4 | 1–0, 1–1, 2–2 | 10 against 10: draw `level` |
| M4 | Classic | 2/4, 4/3, 4/4 | 1–0, 1–1, 2–2 | 10 against 11: seat 0, `guesses`, margin 1 |
| M5 | Quick | 3/held | 1–0 | seat 0, `points`, margin 1 |
| M6 | Quick | held/held | 1–1 | draw `level` |
| M7 | Quick, `free-2` for seat 1 | 4/6 | 1–1 (6 − 2 = 4) | draw `level` |

Guess scripts to build them from (secret: guesses with feedback):

- 0012: `0123` 1/2, `0145` 1/1, `0014` 3/0, `0012` 4/0 (4 guesses)
- 4225: `0011` 0/0, `2233` 1/1, `4252` 2/2, `4225` 4/0 (4 guesses)
- 5310: `0123` 0/3, `1350` 2/2, `5310` 4/0 (3) · 1144: `1122` 2/0, `1133` 2/0, `1144` 4/0 (3)
- 2305: `0235` 1/3, `2305` 4/0 (2) · 0530: `0011` 1/1, `0530` 4/0 (2)

**Tray** (`tray.ts`, pure reducer `{ slots: (number | null)[], at: number | null }`): *place(sym)* writes to `at`, or
the leftmost empty slot when `at` is null, then sets `at` to null; when the tray is full it does nothing and the
View says "All four spots are taken. Tap one to change it." *tapSlot(i)* clears slot `i` if filled and sets
`at = i`. *back* clears the rightmost filled slot. *fill(code)* replaces everything. *clear*.

### 4.7 Text and move codes

`encode`: `s` or `g` plus the digits; a note follows after a space (`"g0145"`, `"s0012 No crabs were harmed."`).
`decode` reverses it and throws on anything else.

`describe(e, names)` (final copy; `N` = `names[e.seat]`, `O` the other name; symbols are named in order, 6.1):

| Event | Line |
|---|---|
| `set` | "N hides a code for O." With a note: "N hides a code for O: “{note}”" |
| `guess` with a row | "N tries crab, fish, scallop, whelk: 1 snug, 1 adrift." Nothing right: "…: all at sea." Solved: "…: that's it!" |
| `guess` without a row (only if a kit ignores `eventFor`) | "N is puzzling over O's code." |
| `done`, cracked | "N cracks it in 4." (1: "N cracks it in one. Suspicious.") |
| `done`, held | "O's code holds. Ten guesses and still a secret." (number from `used`) |
| `done`, masked | "N has finished with O's code. No peeking until O is done too." |
| `round`, won | "Round 1 goes to N, 4 guesses to 5." (a held side reads "4 guesses to not cracked") |
| `round`, shared | "Round 1 is shared, 4 guesses each." Both held: "Both codes held. Round 1 is shared." |
| `match`, points | "N takes the match, 3 – 1." |
| `match`, guesses | "Level on rounds, and N used fewer guesses. The match is theirs." |
| `match`, level | "Level on rounds, level on guesses. You two think alike." |

`explainIllegal(s, attempt, seat)`, first match wins, `null` when legal:

| Case | Line |
|---|---|
| Match over | "This one's finished. All the shells are up." |
| No step for this seat | "Nothing to crack just yet." |
| Wrong kind of move for the step | "Hide a code first, then you can crack theirs." / "Your code is already hidden." |
| Wrong length | "Fill all four spots first." (or "five") |
| Repeat while repeats are off | "No twins in these rules. Each thing once." |
| Guess already made this round | "You've tried that one. It's guess 3." |

### 4.8 Reading the guesses (`solve.ts`, pure)

- `agrees(rows, code)`: true when `feedback(code, row.c)` equals the row's marks for every row.
- `candidates(shape, rows)`: all allowed codes that agree. `codesLeft(shape, rows)`: its length after each row.
  Vectors (Classic): secret 0012 with the script above → 132, 32, 1, 1; secret 4225 → 256, 56, 3, 1.
- **Sharpest guess** of a round: over both lanes, the non-solving row with the largest ratio before / after
  (starting from 1,296), ties to the earlier row, then to seat 0. Line: "Sharpest guess: Sam's first, 1,296 codes
  down to 256." Omitted when neither lane has a non-solving row.
- **Learner nudge** (hints on, tray full, code does not agree with my rows): coach line "Guess 2 already rules that
  one out. Fine as a test, though." naming the first contradicted row. It never blocks and never says what to play.
- `tideSolve(code, seed)`: the Tide's own attempt. Each guess is one of `candidates` picked with
  `nextInts(cursor, 1, count)` from cursor `{ seed, n: 0 }` (codes in ascending numeric order), advancing the
  cursor; ends when solved. Returns the rows.

These run only on the crack nudge, the round card and the daily code. Classic takes a few milliseconds.

### 4.9 What each partner may see (`viewFor`)

For viewer `v` and the other seat `o`, per round. The round is **open** to `v` when `s.over` is set or
`ends[v] !== null`; for `'spectator'` when `s.over` is set or both seats have ended, and otherwise both seats are
masked as `o` is below.

| Field | Not open to `v` | Open to `v` |
|---|---|---|
| `codes[o]` | `null` stays `null`; a hidden code becomes `[HIDDEN, …]` | real |
| `rows[o]` | `[]` | real, growing live |
| `ends[o]` | `null`, or `'sealed'` once finished | real |
| everything of seat `v`, `notes`, `points`, `over` | real | real |

`masked` is set to true, which makes the function idempotent and a view distinguishable from the state. The
number of my partner's guesses is never shown while I am still cracking, not even as a count. Consequences: no
target to beat, no pressure, and the round result always lands for both as news.

The session exposes only `session.view`. The View must never print commit numbers.

### 4.10 The daily code

- `day = useToday()` when the screen mounts. It stays pinned while the screen is open, so midnight never swaps a
  puzzle under someone's thumbs. A reload uses the new day; an unfinished older draft is dropped without a word.
- `dailyCode(spaceId, day) = nextInts({ seed: 'cb-daily/' + spaceId + '/' + day, n: 0 }, 4, 6)[0]`. Same Raft and
  same local date → same code. Partners in different time zones get the same code on their own date.
- Tide's result: `tideSolve(code, 'cb-daily/' + spaceId + '/' + day + '/tide').length`, shown only after I finish.
- 10 guesses, feedback as in 4.2, duplicate guesses refused with the same line.
- One go per member per day. When my result document for that day exists the screen shows the result.

Vectors (computed with the seed algorithm of `table-core-kit` 4.2; put them in the tests verbatim):

| spaceId | day | code | Tide's guesses |
|---|---|---|---|
| `raft-1` | `2027-01-01` | 3330 | 4: `5035` 1/1, `2155` 0/0, `0333` 2/2, `3330` 4/0 |
| `raft-1` | `2027-01-02` | 2422 | 5: `3022` 2/0, `3054` 0/1, `5522` 2/0, `4422` 3/0, `2422` 4/0 |
| `raft-1` | `2027-01-03` | 1550 | 4: `0130` 1/1, `0024` 0/1, `3112` 0/1, `1550` 4/0 |
| `raft-2` | `2027-01-01` | 0210 | 5: `4151` 0/1, `5335` 0/0, `0402` 1/2, `1200` 2/2, `0210` 4/0 |

### 4.11 The Tide race (later, fully specified)

`def.bot` with a hand-made `ShellBotHandle` (no bot kit, main thread): `choose(view, seat, level, seed)`.

- Step `set`: `nextInts({ seed: seed + '/hide', n: 0 }, slots, symbols)`; with repeats off, the first `slots`
  entries of `shuffled` over the symbols.
- Step `guess`: a random allowed code, not yet tried, that agrees with the last `memory` of its own rows. The secret
  always qualifies, so there is always a choice.

| Level | `memory` | Measured in Classic |
|---|---|---|
| Ripple | last 2 rows | about 8 guesses, misses the code about one time in four |
| Swell | last 3 rows | about 5.2 |
| Surge | all rows | about 4.6 |

It receives only `viewFor(state, itsSeat)`, so it cannot know your code. Its lane is hidden from you until you
finish yours, like a partner's.

### 4.12 Head Start and feats

**Head Start** options: `{ id: 'free-2', label: 'Two free guesses' }` (default) and `{ id: 'free-1', label: 'One
free guess' }`, `apply: () => ({})`. A free guess extends the limit by one **and** does not count (4.6); extra
guesses alone would almost never change a round. Header chip: "Head Start: Robin, two free guesses".

**Feats** (`featsOf(final)`, from the final state, at most one of each, in this order; none for a called match):

| id | Condition | Line | seat | feed |
|---|---|---|---|---|
| `both-sharp` | a round in which both cracked with `used ≤ 4` | "Both cracked in four or fewer, same round" | none | true |
| `swift` | the smallest `used` of any crack in the match is ≤ 3 | "Cracked a code in three" / "in two" / "First guess. Suspicious." | the cracker; none if both seats did it | true |
| `safe-code` | a code was held | "Hid a code that never cracked" | the setter; none if both | false |

**`scoreLines`**: one line per completed round ("Round 1", counted guesses or "not cracked"), then "Guesses in all"
with the counted totals.

### 4.13 Edge cases

| Case | Behaviour |
|---|---|
| I hide a code, then take it back while my partner is opening the match | Core refuses once they have seen it. If their guess crosses my undo, it fails as illegal, nothing is written, and their pane returns to "Nothing to crack just yet." |
| My partner's guess ends the match while I am filling a tray | The match shows as over; the tray is discarded. |
| Partner's commits arrive while I am filling my tray | My tray is local and is kept. Only a cancelled proposal clears it (5.3). |
| Both finish the last round in the same second | One commit completes the round; core's retry applies the other first or second. `round` and `match` are emitted once, by whichever commit lands last. |
| "Call it" mid-round | Core ends the match. Unfinished codes stay masked: `view.over` is null, so the Over pane lists only completed rounds. |
| All ten used, not cracked | Limpets lift anyway and show the code. "Robin's code holds." |
| Same code hidden in two rounds | Allowed. A fine bluff. |
| Same member on two devices | The duplicate-guess rule stops one tap counting twice. |

---

## 5. Data model

### 5.1 Matches (written by `table-core-kit`, not by this module)

| Collection | Content | Private | Write |
|---|---|---|---|
| `table-code-breaker.matches/{matchId}` | core's match document; `table.game` is a `Sealed<CbState>` because the game has `viewFor` | no; masked on the honour system | compare-and-set per hide, guess, undo, call-it, shelve |
| `table-code-breaker.turns/{matchId}.{nnnn}` | `TurnDoc`, `move` as in 4.7 | no | with the match commit |
| `table-core-kit.results/{matchId}` and others | core's result, index, rules and comfort documents | no | core |

Codes sit in the shared document on the honour system (Overview §3.5): that is what makes instant feedback possible
while the setter is asleep. The rules sheet carries the shell's honour line. No channel traffic: hidden games never
send a ghost.

### 5.2 The daily code (written by this module)

```ts
// table-code-breaker.daily/{day}.{memberId}      SEALED with seal key = day
interface DailyDoc { v: 1; day: string; by: string; rows: string[];      // guesses as digits: ["0123", "0145"]
                     solved: boolean; used: number; at: number; paired?: true }
// table-code-breaker.draft/{memberId}            PRIVATE; one per member, overwritten each day
interface DraftDoc { v: 1; day: string; rows: string[] }
```

- **During play:** after every guess `db.set(draft)` with `{ private: true }`. A plain optimistic write, so it works
  offline. Feedback is recomputed from `dailyCode`, not stored.
- **On finishing:** `db.set('table-code-breaker.daily', day + '.' + me.id, doc, { sealed: day })`, then delete the
  draft. The partner sees only that a document exists (`locked: true`, `data: null`), hence "Robin has had a go".
  When the second partner writes theirs, the server reveals both at once.
- **Pair settled:** when both documents of a day are readable, each phone runs `settlePair(day)` once (section 7)
  and merges `paired: true` into its **own** document. It runs on mount of the lobby or the daily screen, for today
  and yesterday only.
- **Housekeeping:** on mount of the daily screen delete my own documents older than 60 days.
- About 200 bytes per member per day. No compare-and-set, no channel, no increments here.

### 5.3 Local only

Tray, note draft, open round card, limpet peek. The View keeps the tray in step with the shell like this: it
remembers `count = my hidden codes + my rows` at the moment it proposes. `proposed` turns `null` as soon as **Lock it in** is
pressed, before the server answers, so null alone says nothing. Decide only when things have settled (`interactive`, and
`session.busy` false):

- `count` in `view` has grown → the move went through; the tray clears when my event starts playing, at the latest now.
- not grown, `proposed` null, a full tray, and no `cancel()` of our own → if a partner batch was playing in between, keep the
  tray and propose again; otherwise the user pressed Undo or the move was refused, and the tray clears.
- `proposed` is back (the phone was offline; the shell sends it by itself later) → show its code and note in the tray.

A `cancel()` the View called itself (incomplete tray) never clears anything.

---

## 6. Content needed

All in `content.ts` as plain data, except the symbol drawings. About 90 strings. Voice: Overview §8.

### 6.1 The sea things (`symbols.tsx`; 6 in v1, 8 with the later size)

Original SVG silhouettes on a rounded-square sea-glass tile (soft token background, 2 px edge in the main token).
Distinct outlines first, colour second, a different initial each. Order is fixed forever, because codes store
indices.

| # | Name | Letter | Outline | Token |
|---|---|---|---|---|
| 0 | crab | C | wide body, two raised claws | `accent` |
| 1 | fish | F | sideways lens with a tail | `cove` |
| 2 | jelly | J | dome with three trailing threads | `pearl` |
| 3 | kelp | K | upright wavy frond | `good` |
| 4 | scallop | S | fan with ribs | `shell` |
| 5 | whelk | W | tilted spiral cone | `together` |
| 6 | turtle (later) | T | oval shell, four flippers | `adventure` |
| 7 | urchin (later) | U | ball of spines | `ink` |

Each must be recognisable at 20 px in one colour. The **limpet** is a ribbed cone seen from the front, in
`surface-2` with `line` ribs; it never looks like any symbol.

### 6.2 Rules pages (five; final copy)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Hide four | "Pick four sea things and tuck them under the limpets for your partner. Twins are allowed, triplets too. They hide four for you at the same time." | tray filling, limpets dropping |
| 2 | Snug and adrift | "After each guess you get marks. **Snug** (a full disc) means right thing, right spot. **Adrift** (a ring) means right thing, wrong spot. The marks don't say which one is which. Working that out is the game." | one row being marked |
| 3 | Twins | "Each hidden thing is only counted once. If they hid crab, crab, fish, jelly and you try crab, fish, crab, kelp: one crab is snug, one crab and the fish are adrift." | that exact row, 1·2 |
| 4 | Rounds | "Fewer guesses takes the round. Same number and you share it. No luck in ten counts as eleven. Best of three takes the match; level on rounds goes to whoever used fewer guesses." | two short lanes side by side |
| 5 | No waiting | "Crack it in one go or a guess at a time. When you're done, hide the next one and wander off. You won't see how your partner did until you've finished too. The Tide hides a code for you both every day as well." | none |

### 6.3 Notes to slip in (`NOTE_IDEAS`, 24; six shown at random)

Teasing, affectionate, never about winning or being clever. At most 60 characters. Examples:

1. "You'll never think of this one."
2. "No crabs were harmed."
3. "I hid it the way I pack a suitcase."
4. "Think of what I'd do, then don't."
5. "This one took me a whole cup of tea."
6. "There's a pair in here. Or is there?"
7. "Made with love and one thumb."
8. "Honestly, I've already forgotten it."

### 6.4 Lines (final unless marked)

- Hide pane titles: "Hide four for Robin". Hints, one per visit: "Anything goes, twins included." · "Four of a kind is
  legal. Rude, but legal." · "Robin can take as long as they like." · builder writes 5 more.
- Crack pane empty stack without a note: "Robin hid these. Start anywhere."
- Setter's otter captions after a guess, in the caption strip (3 to 5 per case, builder completes): nothing right
  "All at sea. Useful, that." · all four adrift "All four, just shuffled. So close." · three snug "One to go. Somebody
  looks nervous." · last guess "Last one. Take your time."
- Cracked: 1 "First guess. Suspicious." · 2–3 "Cracked in 3. Were you watching?" · 4–5 "Cracked in 5. Neat work." ·
  6–8 "Cracked in 7. Patience pays." · 9–10 "Cracked in 10. Right on the tideline."
- Held: "Robin's code holds. Here's what it was."
- Waiting: "Hidden. Robin will find it when they next look in."
- Coach lines (hints on, 6): "Start with two pairs. It splits things nicely." · "Nothing right is good news. That's
  two things gone." · "Move one thing at a time to see what changes." · builder writes 3 more.

### 6.5 Presets, catalog, manifest

- `classic` "Classic": "Four things, ten guesses, best of three." · `quick` "Single round": "One code each. Done."
- Later: `easy` "No repeats": "No twins. A gentler tide." · `hard` "Five of eight": "Five spots, eight things, twelve
  guesses."
- Rule spec: `{ key: 'rounds', kind: 'choice', label: 'Rounds', help: 'Best of three, or just the one.', default: 3,
  options: [{ value: 3, label: 'Three' }, { value: 1, label: 'One' }] }`.
- Catalog row corrections for core: `minCommitsEach: 2` (a finished Quick round is at least one hide and one guess
  each; at 1, two people could hide codes, call it, and be paid); `modes: ['partner']` until the Tide race and
  one-phone mode ship; presets `classic`, `quick` only. The module works with the old row too.
- Manifest: title "Code Breaker", tagline "Hide four sea things. Can they work it out?", icon "🐚", `shelf: 'puzzle'`,
  `models: ['versus', 'async-turns']`, `minutes: [3, 10]`, `soloPlay: 'full'`, `offlineSolo: true`,
  `keywords: ['code', 'logic', 'deduction', 'guess', 'puzzle', 'daily']`, one `quickActions` entry "Today's code" →
  `/f/table-code-breaker/daily`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Matches: nothing here.** Core's result pipeline does it all from `outcome`, `scores` and `feats` (weight 1): 4
Shells for each partner whatever the result, 5 Bond XP, the Table Passport stamp the first time, one feed line, one
head-to-head entry, one "your turn" item per flip.

**The daily code** is not a table match, so core never sees it. This module calls the services directly, for this
only:

| Moment | Call |
|---|---|
| I finish today's code, cracked or not | `rewards.grant({ feature, reason: "The Tide's daily code", shells: 5, key: 'table-code-breaker:daily:<day>:<me>' })` |
| Same moment | `stats.record(feature, { result: 'done', vs: 'solo', mode: 'daily', key: 'daily:<day>' })`, without a score (counts are "lower is better" while match points are not) |
| Both finished the same day (`settlePair`) | `rewards.grant({ feature, reason: 'Same code, same day', pearls: 1, key: 'table-code-breaker:daily-both:<day>' })`; the key pays once per Raft |
| Same, when both cracked it | `activity.post({ feature, together: true, icon: '🐚', text: "cracked the Tide's daily code: Sam in 4, Robin in 6", key: 'table-code-breaker:daily-both:<day>' })` |
| I finish and my partner had already finished | `notify.partner({ feature, kind: 'info', title: "Today's codes are side by side", body: 'Have a look at how you both got there.', link: '/f/table-code-breaker/daily', key: 'code-daily:<day>' })` |

Never sent: a notification that I finished and they have not, a reminder about the daily code, anything about a
guess. Never posted: an uncracked daily code, or one partner's result alone.

---

## 8. Juice and delight

All through `@/core/fx`. Times scale with the member's speed; reduced motion and speed "off" use the last column.

| Moment | Motion | Sound, haptics | Reduced |
|---|---|---|---|
| Place a sea thing | Tile hops from the key into the slot, 120 ms, small squash | `tap`, `haptics.tap()` | appears |
| Lock in a hidden code | Four limpets drop over the tray one by one, 90 ms apart, each with a wobble; my otter pats the last one | `place` × 4, pitch rising; `haptics.light()` | cross-fade 150 ms |
| Catch-up: they hid a code | Their otter pushes in a plank with four limpets; the note bubble pops up | `slide`, then `pop` | fade |
| Guess marked | Tray row rises into the stack (160 ms), then marks pop in: snug first, 140 ms apart, then rings, then nothing for the rest | snug `match`, adrift `pop` at pitch 0.8, none right one soft `splash` | all marks at once |
| Setter's otter reacts | Mood change with the last mark; paws over eyes at three snug | none | mood only |
| Limpets tremble | One 200 ms shiver of as many limpets as there are snug | none | none |
| Cracked | Limpets lift left to right, 160 ms apart, the last held back 300 ms; the things bounce | `success`, `haptics.success()`; `celebrate('stars')` at 3 guesses or fewer | open at once |
| Held | Limpets lift together, slowly | `whoosh` at volume 0.4 | open at once |
| Round card | Two lanes deal their rows in step, 80 ms a row, so the shorter lane visibly finishes first | `tick` per row at 0.3 | static |
| Watching them guess live | Their row slides in, my otter reacts | `notify` at 0.3 | fade |
| Both daily results open | The two columns turn over together | `celebrate('pearls')` when the Pearl is paid | fade |

A guess from tap to last mark takes at most 1.1 s at 1×. Call `onPlayed()` after the last mark, or for a `round`
event as soon as the card is open; the card then waits for **Carry on** without holding up the shell. A batch with
no events calls `onPlayed()` immediately.

---

## 9. Accessibility and settings

- Every sea thing differs by outline and name as well as colour. A game-specific setting, "Letters on the sea
  things" (`useMySetting('table-code-breaker.letters', false)`), adds the initial in a corner. It is one `Switch`
  component, shown in the shell's comfort sheet through `def.comfort.extra` and in the menu of the daily screen.
- Marks are shape (disc, ring) plus numerals; never colour alone. The legend is text.
- Real buttons everywhere: "Crab", "Fish"… on the palette; "Spot 2, kelp. Tap to clear." / "Spot 3, empty." on the
  tray; "Clear last"; "Copy guess 3 to the tray" on rows.
- Rows are a list; each item reads "Guess 2: crab, fish, scallop, whelk. 1 snug, 1 adrift." New marks are announced
  once, through the shell's live region in a match and through a polite region on the daily screen.
- Palette keys and slots are at least 48 px, other controls 44 px. Stack rows may be 27 px high; copying a row is a
  convenience with a full alternative (tapping the keys).
- 200 % text: header text wraps under the chips, numerals stay on the row, the note bubble grows downward.
- No timers. Confirm policy, speed, learner hints, left-handed: the shell's comfort settings. With left-handed on,
  the "clear last" key moves to the left of the tray.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-code-breaker` is clean and all tests in 11.3 pass.
2. Every feedback vector in 4.2 passes; `feedback` agrees with a brute-force count over 5,000 random pairs.
3. Golden matches M1–M7 give exactly the listed points, winner, reason and margin; 2–0 ends the match without a
   third round.
4. **Two-phone scenario.** Sam creates a Classic match and hides a code with a note while Robin's app is closed.
   Robin gets exactly one "your turn" item, sees the plank and the note in Catch-up, hides a code, cracks Sam's
   without Sam online, sees "Cracked in N" but no round result, and hides round 2. Sam then opens the match, cannot
   see how Robin did, cracks, and the round card opens with both lanes. Robin sees the same card on the next visit.
5. A guess gives its marks within one round trip and can never be undone; the button says "Can't be taken back".
   A hidden code can be taken back until the partner has looked.
6. While I am cracking, neither my partner's guesses, their number, nor their result appear anywhere in our UI,
   Catch-up or the move log. After I finish, their guesses appear live.
7. The rendered DOM on Robin's phone never contains Sam's code before Robin's lane has ended (checked by a unit test
   on `viewFor` and in the e2e script by reading the pane's attributes).
8. Both phones guess in the same second: both guesses are stored, nobody sees an error, nobody loses a tray.
9. Head Start "Two free guesses": 12 rows allowed, two not counted, the stack scrolls inside itself, the chip shows.
10. The daily code is the same on both phones, survives a reload mid-puzzle, works in airplane mode, and matches the
    vectors in 4.10.
11. When only Robin has finished the daily code, Sam sees that Robin had a go and nothing else. When Sam finishes,
    both open on both phones, the Pearl is paid once, and each partner got 5 Shells once, also after reloads.
12. Repeating a guess is refused with the friendly line and uses nothing up.
13. A match called off mid-round shows no unfinished code and does not crash (`session.outcome` set, `view.over`
    null).
14. At 360 × 640 in both themes ten rows, tray and palette are all visible with no page scroll; checked on
    screenshots, as is every symbol at 20 px.
15. Playable by keyboard and screen reader from palette to Lock it in; each guess announced once.
16. Reduced motion shows no flight or shake; sound and haptics off are silent.
17. The trademarked name, round coloured pegs and a drilled board appear nowhere in code, copy or art.
18. Matches call no platform service from this module; only the daily code does, with the keys in section 7.

---

## 11. Build notes

### 11.1 Files

About 850 lines of module code, 300 of tests, 90 of e2e.

```
src/features/table-code-breaker/
  feature.ts        manifest                                                             25
  App.tsx           route switch                                                         15
  def.ts            TableGameDef wiring                                                  45
  rules.ts          engine: step, feedback, setup, apply, viewFor, eventFor, text codes  210
  solve.ts          agrees, candidates, codesLeft, sharpest, tideSolve, featsOf          90
  tray.ts           tray reducer                                                         40
  View.tsx          pane choice, playback, tray sync (5.3), Hide / Waiting / Over panes  180
  Crack.tsx         Plank, Stack, Tray, Palette, RoundCard (shared with the daily)       190
  Daily.tsx         DailyScreen, DailyDoor, week strip                                   140
  daily.ts          dailyCode, draft and result documents, settlePair, tidy              90
  symbols.tsx       eight tiles and the limpet                                           90
  content.ts        every string                                                         120
  *.test.ts         rules, solve, tray, daily
  e2e.play.mjs, README.md
```

```ts
export const def: TableGameDef<CbState, CbMove, CbEvent, CbRules> = {
  game, ruleSpecs: RULE_SPECS, presets: PRESETS,
  headStarts: [{ id: 'free-2', label: 'Two free guesses', apply: () => ({}) },
               { id: 'free-1', label: 'One free guess', apply: () => ({}) }],
  rulesPages: PAGES, View,                                 // no `bot` in v1: the shell then hides practice
  scoreLines, feats: (final) => featsOf(final), coach, lobbyTop: DailyDoor,
  layout: { multiStep: true, cellPx: 48, primaryLabel: 'Lock it in', minViewPx: 420, ownSounds: true,
            hideWhoStarts: true, bothStatus: 'Your go. {name} can play too.' },
  comfort: { extra: LettersSwitch },
};
```

`coach(view, me)` returns one line or null: no rows of mine yet in the current crack → "Start with two pairs…"; newest row 0/0 →
"Nothing right is good news…"; two or more rows → "Move one thing at a time…"; hide step → one of the builder's lines.

`multiStep: true` makes the shell treat the tray as local steps: hides resolve to the `preview` policy, guesses to
`explicit`, and both show **Lock it in**.

Build order: `rules`, `solve`, `tray` with tests; symbols and Crack components; Daily (it needs no session, so it
proves the components); the match View; e2e.

### 11.2 `e2e.play.mjs` outline

1. A: New game → Single round → hide 0 0 1 2 with a note → Lock it in. `shot('hide')`.
2. B: open the match, expect the note, hide 4 2 2 5, then guess `0123`, `0145`, `0014`, `0012` on A's code; expect
   `data-e` / `data-n` 1/2, 1/1, 3/0, 4/0 on the rows. `shot('crack')`.
3. A: expect no text about B's count; guess `0011`, `2233`, `4252`, `4225`. Expect the round card and a draw on both
   phones. `shot('round-card')`.
4. Both open `/daily`. A solves it with a 15-line candidate loop in the script (it reads the marks from the row
   attributes). Expect "has had a go" and no numbers on B. B solves it too; expect both columns on both phones and
   the wallet's Pearls up by one. `shot('daily')`.

Rows carry `data-row`, `data-e`, `data-n`; tiles in the stack carry `data-sym`. Limpets carry nothing.

### 11.3 Unit tests

- `feedback`: the table, symmetry, bounds. `step`: every position of the hide/crack path including "waiting".
- Engine: M1–M7; order independence (the same moves interleaved in 50 random legal orders give the same final
  state); every illegal case with its line; purity on a frozen state; `encode`/`decode` including notes with spaces
  and quotes; `describe` non-empty for every event, masked and not.
- `viewFor`: idempotent; for 200 random mid-match states, seat `v`'s view contains neither `codes[o]` nor `rows[o]`
  nor `'cracked'`/`'held'` for a round `v` has not finished; `eventFor` drops hidden guesses and strips `done`.
- `fuzzSelfPlay` with Classic and Quick, 200 games, `maxCommits: 66`; a second run of 100 games in which each seat
  guesses from `candidates`, so that rounds are really cracked. When the later sizes ship: both again, 78 for five
  of eight.
- `solve`: the `codesLeft` vectors, sharpest guess, `tideSolve` vectors. `daily`: code vectors, day pinning, draft
  dropped on a new day. `tray`: place, clear, full, fill. A test that the catalog entry has `hidden: true`.

### 11.4 Kit assumptions, asks and fallbacks

| # | Assumption or ask | Fallback |
|---|---|---|
| A1 | `lobbyTop` on `TableGameDef`. **Built.** | – |
| A2 | `layout.hideWhoStarts` and `layout.bothStatus`. **Built** (instead of the `simultaneous` flag asked for earlier). | – |
| A3 | **Ask, shell:** commits whose events are all masked away should produce no Catch-up step. Today they do: `fetchRun` in `useTablePlay.ts` queues them, so the step dots count the hidden guesses and each one holds the table for about half a second with nothing to see. The fix is one filter, `records.filter((r) => r.events.length > 0)`, before `planCatchUp` (and the same in "Watch that again"). File `docs/requests/table-code-breaker--shell-empty-steps.md`. | Call `onPlayed()` at once for a batch without events. The step count then still hints at the number of guesses: say so in the README and fail acceptance item 6 honestly until the shell is fixed. |
| A4 | The lobby row of a hidden game does not show "N moves in". **Built** ("Just begun" / "Under way"). | – |
| A5 | With `multiStep` and no proposal the disabled primary reads `primaryLabel`. **Built.** | – |
| A6 | Core retries simultaneous commits (core 4.5 step 11). | Without it, on `stale` the View keeps the tray and proposes again. |
| A7 | Core's development check that a view differs from the full state holds here thanks to `masked`. | None needed. |
| A8 | `sealed` documents behave as in PLATFORM §7. | None needed; already implemented by the SDK. |

`useToday()` and `stats.record` with a `key` exist as section 7 uses them.

### 11.5 Risks

- **Leaking the partner's progress** through a kit surface (step counters, "moves in", log rows). A3 and A4; test on
  two real screens.
- **Tray lost to a partner's commit** when both play live. The rule in 5.3 is the fix; test it by hand.
- **Small symbols.** If any tile fails at 20 px, simplify the drawing, do not enlarge the row.
- **Scope.** If time runs short, cut in this order: week strip, sharpest guess and "codes left", limpet tremble,
  live row animation while watching. Never cut masking, the daily seal, or tests.

### 11.6 v1 and later

**v1:** Classic and Quick; hiding with notes and Surprise me; cracking with snug and adrift marks; the no-waiting
rhythm; masking and watching; round cards; Head Start; three feats; the Tide's daily code with sealed comparison and
the Tide's own count; five rules pages; all tests above.

**Later, in this order:**

1. **No repeats** and **Five of eight** (rule specs `repeats` and `size`; the engine already covers them; the palette
   becomes two rows of four 44 px keys, tray slots 44 px, two more symbols).
2. **The Tide race** (4.11) and `solo` back in the catalog modes.
3. A notebook: press and hold a palette key to mark it "not in there" for this round (local, cleared each round).
4. One-phone mode once core defines who acts first in a `'both'` phase on a single device.
5. A home-screen `todayItem` for the daily code, and couple habits after 20 matches ("Robin hides a pair two times
   out of three"), computed from finished matches both have seen.

Never: a guess timer, a visible count of the partner's guesses while you are cracking, or streaks on the daily code.

### 11.7 Changes (review of 26 December 2026)

Rules, state, codes and vectors are unchanged; the feedback table and the daily vectors were recomputed with core's seed code and
hold. Changed after reading the kits' code:

1. `def`: `lobbyTop: DailyDoor` (no floating door), `hideWhoStarts`, `bothStatus`, `ownSounds`, `coach`, `comfort.extra`.
2. 3.4: the round card is derived from the state, because a live `round` event can be absorbed.
3. 5.3: tray rules rewritten, because `proposed` turns null at the start of a commit and returns after an offline hold.
4. 11.4 A3 is a real gap in the shell and needs the request file.
