# How We Float (`party-how-we-float`)

**Kind:** feature · **Size:** M · **Priority:** 2 · **Route:** `/f/party-how-we-float`
**Depends on:** `party-deck-kit`, `party-play-kit`, `party-stage-kit`

> Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md` (domain laws, copy rules,
> reveal model S) and the three kit specs. Where this file is silent, those win. Kit types named here
> (`PartySession`, `Sealed`, `ChoiceRow` and so on) are used exactly as the kits export them.

---

## 1. Summary and fantasy

Little quizzes about how the two of you tick: how you recharge, how you travel, what mornings are like, what a good
celebration is. Each of you answers alone. When both have sealed, a bubble pops and you get one **float card**: two
otters placed on the same few lines, a short paragraph about how those two spots fit together, what you share, three
differences worth a chat and one small thing to try this week.

**The fantasy.** Two otters on one raft, noticing how each of them floats. The interesting thing is never who is
where. It is "oh, *that's* why Sunday mornings go like that".

**What this is not.** There is no score, type, percentage or verdict, and nobody gets a label. The paragraph is about
the pair. Every cover and every float card carries the line **"For fun, not advice. You two are the experts on you
two."**

**First thirty seconds.** The shelf opens on a hand-drawn raft with quiz covers bobbing beside it. You tap *Trip
mode*, and the first question is already funny: "The place you're staying has a wobbly everything." You drag your own
otter along a line for the second. No setup, no explanation screen.

**After a month.** Twelve quizzes at two a week last six weeks. By then the first ones are close to a season old and
**Then and now** shows where your otters used to sit. The raft collects a pennant for each quiz you finish. The
differences feed the domain's "tell me later" stories, and there is always one small thing to try.

**Vocabulary.** *Quiz*, *float card* (the shared result), *your side of the raft* (the private preview), *line* (an
axis; never say "axis" in the UI), *spot* (a marker position), *resting* (unavailable, never explained).

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode id | Name | Used for | Steps |
|---|---|---|---|
| `quiz` | One quiz | all twelve quizzes, including Warm Fuzzies | 8–12 questions, or 2 steps for Warm Fuzzies |

One mode, two shapes of quiz: a **line quiz** (eleven of them) and **Warm Fuzzies** (section 4.7).

### 2.2 Pace

| Pace | When it is used | What differs |
|---|---|---|
| `async` | default | answer whenever; the card is ready when both have sealed |
| `live` | my partner is present in this module when I tap Start, or the launch asks for it | both answer at their own speed on their own phone; the reveal starts together (`popDelay(revealAt, now())`) |

Both paces use `reveal: 'per-session'`: nothing is revealed question by question, because half a float card means
nothing. One-phone play is not supported (the kit has it flagged off, and handing over a phone full of answers defeats
the seal).

### 2.3 What each partner sees and does (A starts, B follows)

| Moment | A's phone | B's phone |
|---|---|---|
| A starts *Trip mode* and answers | Questions. Answers go to A's private draft | Nothing. No sign that A has started |
| A taps **Seal it** | Bubble floats up, then *Your side of the raft*: A's own spots | Shelf shows *Trip mode* under "Ready for you". One notification at most (kit budget) |
| B opens it | No change. A is never told that B opened it or how far B is | Same questions, same order. No hint about A's answers |
| B seals | If A is in the module, the shelf card changes to "Ready to pop" | The bubble pops at once: float card |
| A comes back later | "Ready to pop" on the shelf, the same reveal, the same card | Can reread the card any time |

### 2.4 Sync, by kind of data

| Data | Mechanism | Owner |
|---|---|---|
| The session (quiz, question ids, seed) | shared party session, created once and then immutable | play-kit |
| My answers before sealing | my private draft; my partner cannot read it or see that it exists | play-kit |
| My sealed pack | sealed entries; readable by my partner only when both packs are in | play-kit |
| The float card | shared doc `party-how-we-float.readings/<sessionId>`, written by both phones from the same pure function | this module |
| "We tried it", removal | two fields merged into the same doc | this module |
| Which quizzes are available | `useResolved` over the quiz deck (fences, heat cap, retired) | deck-kit |
| Presence in a live round | `usePartnerState` | play-kit |

There is no compare-and-set in this module. The float card is a deterministic function of the revealed answers, so two
writes give the same doc. The kit does the compare-and-set for sealing and hand-off creation.

### 2.5 Partner away or offline

At least five things work alone, and none of them mentions the partner's absence:

1. Answer and seal up to **three** quizzes (`MAX_BANKED`).
2. Read my own preview for each sealed quiz.
3. Reread any float card, its follow-ups and its "try this week".
4. Compare "Then and now" on quizzes done more than once.
5. Change an answer, or put a quiz back, before my partner has sealed it.

If **I** am offline: the shelf, saved float cards, quizzes already loaded, answering and drafting all work. Sealing is
queued (`delivery: 'queued'`) and the bubble says "It'll pop the moment you're back online." Quiz text is bundled and
precached by the service worker like any other lazy chunk.

**Unpaired.** The shelf, answering, sealing and the private preview work before a partner joins. The space under the
preview shows the shared `PartnerGate` invite.

### 2.6 One open session per quiz

Opening a quiz never makes a second session if one is open. `openQuiz(quizId)` picks the first match:

1. a `toReveal` session for that quiz → go to its reveal;
2. a `forMe` session → answer it;
3. a `resumable` session → continue it;
4. a `mineWaiting` session → my private preview;
5. otherwise create a new one, if `canBank`.

Two phones can still both start the same quiz while apart. Until someone seals there is no harm: drafts are private,
and an unsealed session drops off by itself. If **both have sealed** their own session, each sees the partner's under
"Ready for you". Its first screen then offers **"Use the answers I already sealed"**: my entries from my own session
are copied by question id into the new draft, I land on the review list, and I tap Seal it. When the reveal has been
watched, the creator's phone calls `withdraw()` on the leftover session. If that is refused (my partner sealed it in
the meantime) it simply becomes a second card for the same quiz, which is harmless.

---

## 3. Screens and flows

### 3.1 Routes

| Route | Screen |
|---|---|
| `/` | Shelf |
| `/q/:quizId` | Quiz cover |
| `/s/:sessionId` | Answering, private preview, reveal (one route, four views) |
| `/r/:readingId` | A saved float card (target of keepsake links) |
| `/history` | All float cards by date |
| `/history/:quizId` | One quiz: its cards and "Then and now" |
| `/go/:blob` | Launch entry, handled by `usePartyEntry()` |

The whole app is wrapped in `<PartyProviders moduleId="party-how-we-float">`. Unknown routes go to `/`.

### 3.2 Shelf (`/`)

Top to bottom. An empty section is not rendered.

1. **Raft scene** (SVG, 140 px tall): both otters on a raft, with one small pennant for each different quiz the pair
   has finished. A caption is shown only from the first pennant: "3 pennants on the raft." Never "3 of 12", because a
   total would reveal that something is resting.
2. **Ready to pop**: `toReveal` sessions as bobbing bubbles. Tap to open the reveal.
3. **Ready for you**: `forMe` sessions as covers with "Your side is open."
4. **Pick a quiz**: a two-column grid of available quizzes. Each cover has a glyph, title, one-line pitch and minutes.
   Order: not done yet in content order, then done 90 or more days ago ("A season has passed"), then the rest with the
   oldest card first. A quiz in progress shows "Carry on".
5. **Sealed and floating**: my `mineWaiting` sessions. Tap for the preview. Menu: **Change an answer**, **Put it back**.
6. **Lately**: the three newest float cards and a **All float cards** link.

Header menu: *How it works* (three lines, below), *Comfort* (deep link to the Sandbar's `/comfort`).

> How it works: "Answer on your own. When both sides are sealed, the bubble pops." / "You get one card about the two of
> you. No scores and no types." / "Skip anything you like. It costs nothing."

| State | What is shown |
|---|---|
| Loading | skeleton raft and four skeleton covers |
| First visit | the raft without pennants; *Trip mode* first with a "Good first float" tag |
| Raft full (`!canBank`) | grid covers that need a new session are dimmed; panel: "Plenty afloat already. Nice stack." (no number: a resting quiz may be one of them) with **See my side** and **Look back at a card** |
| No quiz available | "The shelf is quiet tonight." with **All float cards** and **Back to the Sandbar** |
| Content failed to load | "That quiz didn't wash up. Try again?" with **Try again** |
| Offline | everything above, plus the platform's own offline chip |

### 3.3 Quiz cover (`/q/:quizId`)

Glyph, title, two-sentence blurb, "About 4 minutes · 12 questions", the lines it looks at as plain pairs ("Loose plan
to full plan"), the disclaimer line, and **Start**. If earlier cards exist: "Last floated in March" and **See that
card**. `CardMenu` for the quiz card offers **Not for us** (removes it for both, no attribution). A resting quiz id
opened by URL shows "This one is resting." and **Back to the shelf**.

### 3.4 Answering (`/s/:id`, cursor phase `answer`)

`SessionShell` with title = quiz title, step dots, and `partnerState` only in live pace. One question per screen:

- `PromptCard` with the question.
- The input for its form (4.2).
- **Add a note** (`BecauseInput`, 80 characters, collapsed).
- Footer: **Skip** (always enabled) and **Next** (enabled when the question has an answer).
- Back chevron on questions 2 and later: returns to the previous question with its answer filled in.

Picking an option does not auto-advance, because the note comes after the choice.

After the last question comes the **review list** titled "Your side, before it floats off": each question's short label
with my answer, "Skipped" where skipped. Tap a row to change it. The footer has the `SealButton` **Seal it**. Nothing is
committed before that tap.

Leaving at any point keeps the draft, except the one **held** answer (5.4) if I leave before sealing; I land on that
question again.

### 3.5 Your side of the raft (after sealing)

Only on my phone:

- "Your side of the raft" and "Just for you. This stays on your phone's side until the bubble pops."
- Each line with **my otter alone**, and one neutral sentence: "Here's where you floated on this one." There is no band
  text and no description of me as a kind of person.
- My answers, collapsed under **What I said**.
- `WaitingPanel` headline **"Sealed and floating."** with actions **Pick another quiz** (if `canBank`), **Look back at a
  card** (if any), **Back to the Sandbar**. Always at least two are shown.
- Menu: **Change an answer** (online, until my partner seals), **Put it back** (creator only, until my partner seals).

If the pack completes while I am here, `RevealStage` takes over after the kit's pop delay.

### 3.6 Reveal and float card (`/s/:id` reveal, `/r/:id` saved)

The reveal is one scroll in five beats; **Next** moves on, and "Show it all" skips the pacing.

1. **Pop.** The bubble pops; the card's title and opener appear.
2. **The lines.** One at a time, both otters slide from the middle to their spots. Under each line is its pair sentence.
3. **Things you share.** Up to four rows.
4. **Worth a chat.** Up to three talk cards, one at a time: the question's label, both answers side by side with
   `RevealStage` (me left, partner right, verdict `'none'`), any notes, and `FollowUp` with **Tell me later** and
   **We're talking** (opens `TalkingOverlay`).
5. **Try this week.** One idea, then `SummaryCard` with the rewards line, **All done** and **Another quiz**.

When beat 5 shows, the module marks the session watched, writes the reading and calls `finishPlay` (4.8).

`/r/:id` shows the same content without pacing, plus the date, **Everything you both said** (collapsed; only questions
both answered), **Then and now** if there is an earlier card, a "We tried it" tick under the idea, **Float it again**,
and the menu item **Let it drift off** (remove).

| State | What is shown |
|---|---|
| Session missing, withdrawn or pruned, reading exists | redirect to `/r/:id` |
| Session missing, no reading | "That one has drifted off." with **Back to the shelf** |
| Reading removed | the same line |
| Reading exists but I have not watched the reveal | redirect to `/s/:id`, so a saved card never spoils the pop |
| The quiz is resting | "This one is resting. On to the next." See 4.9 |
| Reading from a quiz version my app does not have | known questions shown, unknown ones left out |

### 3.7 History

`/history` lists cards newest first, grouped by month, with title, opener title and a tiny drawing of the lines. Resting
quizzes are left out silently. Empty: "Your float cards will gather here." with **Pick a quiz**.

`/history/:quizId` lists that quiz's cards. With two or more, the newest is drawn with the previous spots as faint
outlines (see 4.6).

### 3.8 Launch from the Sandbar or Moonpath

`/go/:blob` → `usePartyLaunch()` → `ensureHandoffSession(launch, make)`. `make` calls the pure
`pickLaunchQuiz(shelf, openQuizIds, filter)`:

1. Start from the available quizzes in shelf order (3.2). Drop those with an open session, unless that leaves none.
2. Keep those whose card tags pass `launch.filter`: `depth` inside the range, one of `moods` when given, `minutes` at
   most `minutesMax`. Other filter fields are ignored.
3. If none is left, repeat step 2 without `moods` and `minutesMax`. `depth` is never relaxed.
4. Take the first. With none, `make` throws and the screen says "Nothing to float just now." with **Back to
   Moonpath** (`leaveTo(returnTo)`; without a launch, **Back to the shelf**). The same button covers an `offline`
   rejection, with "This one needs a signal."

The kit's compare-and-set keeps whichever session lands first. Rounds is always 1. The cover is skipped. After beat 5, **All
done** calls `leaveTo(returnTo)`. The `summaryLine` is "Popped a float card: Trip mode." For quizzes with a topic tag
it is "Popped a float card."

---

## 4. Rules and mechanics

### 4.1 A quiz

A line quiz has 2–3 lines and 8–12 questions. Its question list is fixed: both partners get the same questions in the
same order, and a retake uses the same list so that cards are comparable. `steps` in the session is the list of
non-retired question ids at creation time.

### 4.2 The four question forms

| Form | Input | Answer | Rules |
|---|---|---|---|
| `pick` | `ChoiceRow` stacked, 4 options plus **Something else** with a 40-character field | one option id, or typed text | typed text is trimmed; empty text keeps **Next** disabled |
| `slide` | `LineSlider`: my otter on a line between two named ends | whole number 0–100 in steps of 5 | starts in the middle, drawn hollow. **Next** is enabled after the first move or a tap on **Right in the middle** |
| `rank` | `RankThree`: 5–6 items; tap to give 1st, 2nd, 3rd; tap again to remove and close the gap | exactly 3 item ids in order | no drag. **Next** is enabled at three |
| `toss` | two large cards | `a` or `b` | no "something else"; the note covers it |

Every form can be **skipped**. A skip is stored as `null`, costs nothing and changes no reward. On the float card a
question that either partner skipped is left out on both phones, so nothing points at a skip.

### 4.3 From answers to a spot (pure, `score.ts`)

Each question says how it speaks to one or more lines. Contributions are numbers from 0 (the line's `low` end) to 100
(its `high` end):

| Form | Contribution to a line |
|---|---|
| `pick` | the chosen option's `at[line]`, if present. Typed answers contribute nothing |
| `slide` | the value `v`, or `100 − v` when the question has `flip: true` |
| `rank` | items with an `at[line]`, weighted 3, 2, 1 by place and divided by the sum of the weights used. None present → no contribution |
| `toss` | the chosen side's `at[line]` |

**Spot** = the plain mean of a person's contributions to that line, rounded half up. Notes never count.
A person needs **at least 2 contributions** on a line, otherwise that line has no spot for them.
If either person has no spot, the line is **unplaced** and shows "Not enough to place this one, and that's fine." with
no markers for either person.

**Bands.** With `d = |spotA − spotB|` and `m = (spotA + spotB) / 2`:

| Band | Condition |
|---|---|
| `nearLow` | d ≤ 20 and m < 40 |
| `nearMid` | d ≤ 20 and 40 ≤ m ≤ 60 |
| `nearHigh` | d ≤ 20 and m > 60 |
| `apart` | 21 ≤ d ≤ 49 |
| `opposite` | d ≥ 50 |

The UI never shows a number, a distance, a tick mark or the band's name.

**Worked example (use as a unit test).** Trip mode, line `plan`. A answers q02 slide 80, q07 `a` (85), q10 `b` (65):
mean 76.67 → 77. B answers q02 slide 30, q07 `b` (15), q10 `a` (5): mean 16.67 → 17. d = 60 → `opposite`; low = B,
high = A.

### 4.4 The pair paragraph

**Opener.** Let `n` be the number of placed lines. First match wins:

| Pattern | Condition |
|---|---|
| `light` | n = 0 |
| `poles` | two or more placed lines are `opposite` |
| `calm` | every placed line is a near band |
| `stretch` | no placed line is a near band |
| `blend` | anything else |

Each quiz has its own title and one-sentence opener for `poles`, `calm`, `stretch` and `blend`. `light` is shared by all
quizzes: title "A light dip", text "You both kept this one loose. Here's what washed up."

**Line sentences.** One bundled text per line per band. `apart` and `opposite` texts use `{low}` and `{high}`, filled
with the names of the partner nearer each end. Near texts say "you both" or "you two" and use no names. The paragraph
is the opener followed by the line sentences in line order.

**No ranking of patterns.** All five patterns use the same layout, colour and celebration. `calm` is not a prize and
`poles` is not a warning.

### 4.5 Things you share, and worth a chat (pure, `compare.ts`)

Only questions that both answered are compared.

| Form | Shared when | Difference strength `s` when not shared |
|---|---|---|
| `pick` | same option, or both typed and equal after trimming, lower-casing and collapsing spaces | both picked options and they have a line in common: mean of the gaps on common lines ÷ 100. Otherwise 0.5 |
| `slide` | values within 15 | gap ÷ 100 |
| `rank` | the same first item, or the same three in any order | 1 − (items in common ÷ 3) |
| `toss` | same side | 0.7 |

**Things you share**: sort by form (`rank`, `pick`, `toss`, `slide`), then step order; take 4. Text: "{label}: {answer}".
For a slide: "{label}: you both lean towards {end}" when both values are on that side of 40/60, otherwise "{label}: both
near the middle". For the same three in a different order: "{label}: the same three, in your own order".

**Worth a chat**: keep differences with `s ≥ 0.3`. Interest = `s` + 0.15 if either answer was typed + 0.15 if either has
a note. Sort by interest descending, then step order; take 3. Each card shows the question's `nudge`. **Tell me later**
adds `"{label}: {nudge}"` to the kit's story queue (the module cuts it to 120 characters at a word). No difference
qualifies → "You landed side by side on nearly everything this time." Fewer than three → show what there is.

**Try this week.** Tries are tagged with a line and bands, or `any`. Take the placed line with the largest `d` (ties:
line order) and the tries matching its band; if none match or nothing is placed, use the `any` tries. Pick with
`seeded(session.seed).int(0, list.length - 1)`. The chosen id is stored on the reading so it stays the same if content
grows. The tick **We tried it** stores who ticked it and when, can be undone, earns nothing and never causes a
reminder.

### 4.6 Then and now

For a card, the *earlier card* is the newest reading of the same quiz with an older `at` that is not removed. It is
looked up when viewing, not stored. Earlier spots are drawn as faint outlines with a dotted trail. One sentence per
line, by whether each person's spot moved by 15 or more:

- neither: "Much the same spot as in {month}."
- one: "{name} has drifted a little since {month}."
- both: "You've both drifted since {month}."

Drifting closer or further apart is **never** mentioned. If the earlier card is from another year, say the year too.

A retake is possible at any time with no open session for the quiz. After 90 days the cover says "A season has passed.
Curious what changed?" There is no push and no feed line about it.

### 4.7 Warm Fuzzies

Two steps, both on the same screen pattern as other quizzes.

**Step 1, `rate`.** "How good does each of these feel to receive?" Ten small gestures, each with four taps: **Not for
me** (0), **Nice** (1), **Lovely** (2), **Melts me** (3). Each row can be left blank. **Next** is enabled after three
rows. Optional last row: "Something that isn't here?" (40 characters, `own`). These are ratings, not a ranking; all ten
can melt you.

**Step 2, `guess`.** "Which three do you think melt {partner} most?" The same ten items; tap three. Can be skipped.

**Resolution** (`fuzzies.ts`):

- **Top set** of a person: items rated at least `max(2, r3)`, where `r3` is their third-highest rating (0 if fewer than
  three rows were rated). Ordered by rating descending, then bundled order. It can be empty and can hold all ten.
- **Top warmers** shown: the first five of the top set, then "and a few more" if there are others. No rating words are
  shown. All ten in the set → "Honestly? All ten."
- Empty top set → "Nothing here quite hit the spot. What would?" with a **Tell me later** button. If `own` was typed,
  show it as well: "And in {name}'s words: …".
- **Spotted**: guessed items in the partner's full top set: "{guesser} spotted this one."
- **New discovery**: shown warmers the partner did not guess, at most 2 per person, with the domain's discovery beat.
  Only when a guess was made.
- A guessed item outside the top set is **not mentioned**. Items rated 0 or 1 are never shown to the partner and are not
  written to the reading.
- **One each to try**: for each person, one item from the partner's shown warmers, preferring new discoveries, picked
  with `seeded(session.seed + ':' + memberId)`. Nothing in the set → use `own` if typed, otherwise leave it out.
- **Worth a chat**: up to 3, new discoveries first (alternating partners), then the first shown warmer of each person,
  without repeats, using each gesture's `nudge`.

The private preview after sealing shows my own warmers only. There is no typology and no summary of "how someone is".
If the feature registry contains `us-care-menu` (`useFeature('us-care-menu')`), the card ends with a link "Go further
with the Care Menu"; otherwise nothing is shown.

### 4.8 Finishing

When beat 5 is first shown to a person:

1. `markWatched()` for all revealed steps.
2. Write the reading, unless one with this id exists already (5.3).
3. `finishPlay(session, …)` as in section 7. It is idempotent per member.

All three work offline and are safe to repeat. If the app closes before beat 5, the session stays in "Ready to pop" and
the reveal plays again.

### 4.9 Edge cases

| Case | Behaviour |
|---|---|
| A quiz starts resting while a session is open | On either phone the session opens to "This one is resting. On to the next." **Next** seals my remaining steps as `null` if I have not sealed, or marks the session watched if revealed. No reading, no `finishPlay`. The shelf hides such sessions. So that a hidden session does not hold a bank slot, the lobby of its **creator** calls `withdraw()` on it silently on mount; `too-late` and `offline` are ignored |
| A quiz starts resting after a card exists | The card leaves the shelf, history and pennants; it returns if the quiz does. The doc is not deleted |
| **Not for us** on a quiz | the same as resting, for both, permanently (undo in Comfort) |
| Both skipped everything | `light` opener, no lines, shares or chats; an `any` try; same reward |
| One skipped everything | the same result. The skipper is not named |
| Changing an answer after sealing | The review list opens on my sealed answers; only tapping a row calls `unseal(k)`, which returns the pack to the draft without step `k`. The new answer is held until **Seal it** (5.4). Leaving in between leaves the quiz unsealed ("Carry on"), with question `k` open. |
| My partner seals while I am changing an answer | If my partner sealed first the kit refuses and the reveal starts: "Pop! It was ready already." |
| Two devices of one person | the kit's draft is shared across them; the first seal wins |
| Partner leaves in a live round | nothing changes; the round carries on as async |
| Text updated between app versions | question ids are never reused; a retired question stays in the file with `retired: true` so old cards still read |
| The session has a question my app lacks | "This quiz needs the newest tide. Refresh to get it." with **Refresh**. No partial answering |
| Member name changes | names are looked up when viewing, never stored |
| Clock differences | `at` comes from server times, not from the phone |

---

## 5. Data model

### 5.1 Collections and settings

| Collection | Visibility | Id | Purpose |
|---|---|---|---|
| `party-how-we-float.readings` | shared | session id | saved float cards |

Sessions, drafts, sealed entries, keepsakes and stories belong to the kits. The module has no settings of its own.

### 5.2 Content types (`types.ts`)

```ts
type LineId = string;                      // short, unique inside a quiz: 'plan'
type At = Record<LineId, number>;          // 0..100

interface QBase {
  id: string;                              // '<slug>.qNN', e.g. 'trips.q01'; never reused
  text: string;                            // <= 90 characters
  label: string;                           // noun phrase for results, <= 40, no "you/your/my"
  nudge: string;                           // spoken follow-up, <= 70
  retired?: true;
}
interface Option { id: string; text: string /* <= 40 */; at?: At }

type Question =
  | QBase & { form: 'pick';  options: Option[] }                          // exactly 4
  | QBase & { form: 'slide'; low: string; high: string; line: LineId; flip?: true }   // ends <= 24
  | QBase & { form: 'rank';  items: Option[] }                            // 5 or 6
  | QBase & { form: 'toss';  a: { text: string; at: At }; b: { text: string; at: At } };

type Band = 'nearLow' | 'nearMid' | 'nearHigh' | 'apart' | 'opposite';
type Pattern = 'poles' | 'calm' | 'stretch' | 'blend';

interface Line { id: LineId; low: string; high: string; texts: Record<Band, string> }   // text <= 200
interface Try  { id: string; text: string /* <= 140 */; when: 'any' | { line: LineId; bands: Band[] } }

interface LineQuiz {
  kind: 'lines'; id: string /* 'float-0002' */; rev: number; slug: string;
  blurb: string; lines: Line[] /* 2..3 */; questions: Question[] /* 8..12 live */;
  openers: Record<Pattern, { title: string /* <= 40 */; text: string /* <= 160 */ }>;
  tries: Try[];
}
interface Gesture { id: string; text: string; tryText: string; nudge: string }
interface FuzzyQuiz { kind: 'fuzzies'; id: 'float-0012'; rev: number; slug: 'fuzzies'; blurb: string;
                      gestures: Gesture[] /* 10 */ }
type Quiz = LineQuiz | FuzzyQuiz;
```

### 5.3 Session, answers and reading

```ts
interface FloatConfig { v: 1; quizId: string; quizRev: number }
type FloatStep = string;                   // question id; 'fuzzies.rate' and 'fuzzies.guess' for Warm Fuzzies

type FloatAnswer =
  | { k: 'pick'; opt: string } | { k: 'pick'; other: string }
  | { k: 'slide'; v: number }
  | { k: 'rank'; top: [string, string, string] }
  | { k: 'toss'; opt: 'a' | 'b' }
  | { k: 'rate'; r: Record<string, 0 | 1 | 2 | 3>; own?: string }
  | { k: 'guess'; top: [string, string, string] };

type FloatSession = PartySession<FloatConfig, FloatStep>;
// createSession({ moduleId, mode: 'quiz', pace, reveal: 'per-session', config, steps })
// useSealedStep<FloatAnswer>(id, step).seal(answer | null, { note })

interface Reading {                        // party-how-we-float.readings/<sessionId>
  v: 1;
  quizId: string; quizRev: number;
  at: number;                              // latest sealedAt over both packs (server time)
  answers: Record<string, Record<MemberId, { a: FloatAnswer; note?: string }>>;  // only steps both answered
  places: Record<LineId, Record<MemberId, number>>;                              // only placed lines
  tryId?: string;
  warm?: Record<MemberId, { top: string[]; own?: string; guess?: string[]; tryId?: string }>; // Warm Fuzzies only
  // merged later, never written by buildReading:
  tried?: { by: MemberId; at: number } | null;
  removed?: true;
}
```

- `buildReading(quiz, session, entriesA, entriesB): Reading` is pure and gives the same object on both phones.
  `answers` stays empty for Warm Fuzzies: raw ratings are never copied into the shared doc. `warm[x].guess` holds only
  the ids that were spotted, so a guess that missed is not kept. `[]` means a guess was made and nothing was spotted;
  absent means the guess was skipped, so no new discoveries are shown.
- Bands, opener, shares and chat cards are **recomputed** from the reading when viewing, so wording fixes reach old
  cards. `places`, `tryId` and `answers` are facts and are stored.
- Largest reading: 12 steps × 2 people × about 300 bytes ≈ 8 KB, far below the 64 KB limit.
- **Write with `db.merge`**, never `set`, so a late write from the second phone cannot undo `tried` or `removed`. Skip
  the write if the doc exists.
- **Remove** (either partner, after a confirm: "Let this card drift off? It goes from both phones."): merge
  `{ removed: true, answers: null, places: null, warm: null, tryId: null }`. If a phone finds a removed doc with content
  (a late offline write), it blanks it again. Also call `removeKeepsake('k.' + sessionId)`.
- Readings are kept until removed. Play-kit prunes sessions after its own retention period, which is why the card has to
  live here.

### 5.4 Private, compare-and-set, ephemeral

- **Private:** drafts and unrevealed entries (kit). Under the domain's honour-system rule, the UI never shows any trace
  of a partner's draft.
- **Compare-and-set:** none in this module.
- **Ephemeral:** partner presence in live rounds (kit channel), and the held answer.
- **The held answer.** The kit commits the pack by itself the moment every step is in the draft. So exactly one answer is
  kept back in component state: `held = { step, answer, note }`. Before each `seal(step, …)`, if every *other* step is
  already in the draft, do not call it; set `held` instead. **Seal it** is the only code that seals the held step.
- **Changing a drafted answer:** `unseal()` that step, then `seal()` the new one (a second `seal` alone is ignored).
  When something is held, changing another row `j` runs in this order: `unseal(j)`, then `seal(held)`, then the new
  answer for `j` becomes the held one. Changing the held row itself only changes component state. After a commit,
  `unseal(k)` makes `k` the held step by the same rule.
- **Reload:** the held answer is gone, the cursor is on that step, and every other answer is still there.

### 5.5 The quiz deck (`deck.ts`)

```ts
export const quizDeck = defineDeck<QuizCard>({
  id: 'party-how-we-float.quizzes', title: 'How We Float',
  packs: [{ id: 'hwf-core', title: 'Little quizzes', blurb: 'How you two tick, one line at a time.',
            kind: 'core', maxHeat: 1, count: 12, load: () => import('./content/shelf').then(m => m.SHELF) }],
  ceremony: false,
});
// QuizCard = Card<{ text: string /* title */; pitch: string; glyph: string; slug: string; minutes: number; count: number }>
```

The deck is only an availability filter. `useResolved(quizDeck, ALL_QUIZ_IDS)` returns `source: 'resting'` for a quiz
that either partner's fences, the heat cap or **Not for us** rule out, without saying which. The module drops those rows
and never shows a count, gap or placeholder. Never call `deal`, `remaining` or `available`. Quiz bodies are separate
lazy files: `content/<slug>.ts`.

### 5.6 Keepsake and catalog

```ts
// only for quizzes with no topic tags
{ kind: 'reading', title: `Float card: ${quizTitle}`, by: [m0, m1],
  preview: { text: openerTitle, glyph: quizGlyph },          // Warm Fuzzies: 'What melts you two.'
  link: link('party-how-we-float', `/r/${sessionId}`) }
```

Quizzes tagged with a topic save no keepsake and post no feed line, so a topic one partner fences later does not linger
on the Sandbar shelf. The card is still in this module's history.

Catalog entry for play-kit's `PARTY_CATALOG`: `id: 'party-how-we-float'`, title "How We Float", pitch "Little quizzes
about how you two tick.", glyph U+1F6DF (ring buoy), family `quiz`, minutes `[3, 10]`, paces `['async', 'live']`, best
`both`, quick `{ label: 'One quiz', mode: 'quiz', rounds: 1 }`, embed `{ modes: ['quiz'], defaultRounds: 1 }`, solo
`false`, priority 2.

`feature.ts`: the same id and title; `tagline: 'Little quizzes about how you two tick'`; the same icon; `keywords:
['quiz', 'personality', 'us', 'questions', 'habits', 'warm fuzzies']`; `needsPartner: false`; `shelf: 'quiz'`; `models:
['async-turns', 'realtime']`; `minutes: [3, 10]`; `soloPlay: 'prepare'`; `offlineSolo: true`.

---

## 6. Content needed

### 6.1 The twelve quizzes

Glyphs are the builder's choice from the app's emoji set. "D" is the depth tag. All are heat 0.

| Id · slug | Title | Topics | D | Lines (low end / high end) | Questions |
|---|---|---|---|---|---|
| `float-0001` · `recharge` | How we recharge | none | 1 | `folk`: Time alone / Time with people · `motion`: Staying put / Moving about · `rest`: Rest when it comes / Rest in the diary | 10 |
| `float-0002` · `trips` | Trip mode | none | 1 | `plan`: Loose plan / Full plan · `tempo`: Slow days / Packed days · `nest`: Rough and ready / Comfy base | 12 |
| `float-0003` · `clock` | Mornings and nights | none | 1 | `peak`: Best early / Best late · `dawn`: Quiet starts / Chatty starts · `dusk`: Slow wind-down / Lights out and gone | 9 |
| `float-0004` · `cheers` | How we celebrate | none | 1 | `crowd`: Just a few / Everyone welcome · `secret`: Tell me the plan / Surprise me · `fuss`: Low-key / Full fanfare | 10 |
| `float-0005` · `nest` | Mess and order | none | 1 | `tidy`: Lived-in / Everything has a home · `rhythm`: Little and often / One big go · `keep`: Let it go / Keep it, it's lovely | 10 |
| `float-0006` · `battery` | Social battery | none | 1 | `warmup`: Slow to warm up / Straight in · `exit`: Early goodbye / Last to leave · `after`: Quiet afterwards / Talk it all over | 10 |
| `float-0007` · `dares` | Adventure appetite | none | 1 | `new`: Old favourites / Something new · `leap`: Ease in / Jump in · `spice`: Gentle thrills / Big thrills | 10 |
| `float-0008` · `forks` | How we decide | none | 1 | `speed`: Sleep on it / Decide now · `compass`: Gut feeling / Lists and facts · `aloud`: Think it through alone / Think out loud | 10 |
| `float-0009` · `gifts` | How we gift | none | 1 | `use`: Purely delightful / Properly useful · `when`: On the big day / Any old Tuesday · `hint`: Total secret / Shared wish list | 9 |
| `float-0010` · `soothe` | Comfort habits | `health` | 2 | `near`: Space first / Company first · `help`: Just listen / Help me sort it · `tone`: Soft and quiet / Make me laugh | 9 |
| `float-0011` · `coins` | Money weather | `money` | 2 | `pace`: Tuck it away / Enjoy it now · `zoom`: Big picture / Every detail · `chat`: Talk now and then / Talk often | 8 |
| `float-0012` · `fuzzies` | Warm Fuzzies | none | 2 | no lines (4.7) | 2 steps, 10 gestures |

**Quantities:** 107 questions, 33 lines × 5 bands = 165 line texts, 44 openers with titles, 66 tries (6 per line quiz:
at least one for each line's `apart`/`opposite`, and at least 2 `any`), 10 gestures. About 9,000 words. A comfortable
later size is 30 quizzes.

### 6.2 Construction rules

- Every line quiz uses **all four forms**; at most half the questions are `pick`; no two neighbouring questions have the
  same form.
- Every line gets contributions from **at least 4 questions**, so a few skips still leave a spot.
- Every line can be reached: picking the lowest contribution everywhere gives a spot of 25 or less, the highest 75 or
  more.
- Question 1 is funny and easy. The most reflective question sits at about two thirds. The last one is light.
- Use real situations ("It rains all day"), not self-description ("Are you spontaneous?").

### 6.3 Voice and inclusivity

- Both ends of every line are good places to be. Test: could someone be pleased to sit at either end? If one end sounds
  like the grown-up answer, rewrite it.
- Pair texts describe how two spots **fit**, then offer something concrete. They never advise, diagnose, predict or
  compare the two people's worth.
- Name spots, not people: "{high} likes the day sketched out", never "{high} is a planner".
- No assumption about gender, marriage, children, living together, alcohol, income, living parents, faith, physical
  ability, hemisphere or season. "At your place" becomes "at home". *Mess and order* asks about any space you look
  after; *Money weather* asks for no amounts, earnings, debts or comparisons.
- *Comfort habits* is about ordinary rough days. No question asks about crisis, illness or past hurt.
- All UI and content strings pass play-kit's `checkCopy` and deck-kit's banned list. In addition for this module:
  no "type", "score", "match", "result says", "you are a", no "%".

### 6.4 Worked example: Trip mode (use as is)

| Id | Form | Question | Answers and contributions |
|---|---|---|---|
| `q01` | pick | Day one, bags down. What's first? | Straight out the door {tempo 90} · Nap, then see {tempo 10} · Find the best snack {plan 20, tempo 45} · Check the list {plan 90, tempo 65} |
| `q02` | slide | How much is booked before you leave? | "Just the way there" to "Nearly every day" → plan |
| `q03` | toss | An extra hour in the morning. | More sleep {tempo 15} · More places {tempo 85} |
| `q04` | rank | Which three earn their space in the bag? | Your own pillow {nest 95} · A printed plan {plan 95} · Good walking shoes {tempo 90} · A book for doing nothing {tempo 15} · A tiny tent, just in case {nest 5} · Empty space for finds {plan 15} |
| `q05` | pick | The place you're staying has a wobbly everything. | Part of the charm {nest 10} · Fine for one night {nest 45} · Quietly looking elsewhere {nest 90} · Already fixing the table {nest 30} |
| `q06` | slide | A perfect day away has… | "One good thing" to "Six good things" → tempo |
| `q07` | toss | Dinner tonight. | Booked last week {plan 85} · Following our noses {plan 15} |
| `q08` | pick | It rains all day. | Perfect, an indoors day {tempo 10, nest 80} · Out in it anyway {tempo 85, nest 15} · Plan B, already saved {plan 95} · See what's open {plan 20} |
| `q09` | slide | Sleeping somewhere very basic. | "Sounds fun" to "Only with a proper bed" → nest |
| `q10` | pick | A stranger recommends a detour. | Turn round now {plan 5, tempo 75} · Yes, after the next stop {plan 65} · Saved for next time {plan 90} · Only if there's cake {tempo 35} |
| `q11` | rank | What makes a trip feel like yours? | An unplanned find {plan 5} · Seeing the big sight {plan 85, tempo 80} · One long slow meal {tempo 10} · A gorgeous bed {nest 95} · A story about it all going sideways {nest 10} · The same café twice {tempo 20} |
| `q12` | toss | Last morning. | One more sight {tempo 85} · A long goodbye breakfast {tempo 15} |

Labels and nudges, for example: `q05` "Wobbly places to stay" / "What's the strangest place you've slept and loved?";
`q08` "A rained-out day" / "Best rainy day you can remember?"; `q10` "Detours" / "Which detour was worth it?"

**Line texts**

| Line | Band | Text |
|---|---|---|
| plan | nearLow | You both travel with plenty of blank space. The best bits tend to be the ones nobody looked up. |
| plan | nearMid | You two like a sketch, not a timetable: a couple of fixed points and room to wander between them. |
| plan | nearHigh | You both enjoy knowing what's next. Half the fun starts weeks before, with a list. |
| plan | apart | {high} likes the day pencilled in and {low} likes room to wander. One booked thing a day tends to suit both. |
| plan | opposite | {high} brings the map and {low} brings the detours. Together that's a trip with a spine and a few surprises. |
| tempo | nearLow | Slow days for both of you. One good thing, a long sit, maybe the same café again. |
| tempo | nearMid | You both like a day with a middle gear: something to see, then somewhere to stop. |
| tempo | nearHigh | You two run on "one more stop". Pack snacks. |
| tempo | apart | {high} has energy for one more stop while {low} is eyeing a bench. Splitting an afternoon can be a treat for both. |
| tempo | opposite | {high} collects places and {low} collects long sits. Swap stories at dinner and you've had two trips in one. |
| nest | nearLow | Wobbly table, thin walls, great story. You're both easy about where you land. |
| nest | nearMid | A little rough is fine, a little comfort is better. You two meet in the middle. |
| nest | nearHigh | A good bed makes the trip for both of you. No need to pretend otherwise. |
| nest | apart | {high} sleeps better with a few comforts and {low} hardly notices. A good pillow goes a long way. |
| nest | opposite | {low} would sleep under a tree and {high} would like a door on it. One rough night, one lovely one? |

**Openers**

| Pattern | Title | Text |
|---|---|---|
| calm | Same tide, same bag | You two travel in much the same way, so the packing chat is short. |
| blend | One map, some scribbles | You meet easily in places, and bring something different in others. |
| stretch | Two ways down the river | You each have your own travelling rhythm, and there's room on the raft for both. |
| poles | A map and a kite | One end holds steady and the other catches the wind. That makes for good stories. |

**Tries:** "Plan a two-hour outing with one booked thing and one blank hour." (plan, apart or opposite) · "Take a walk
where one of you picks the stops and the other picks the benches." (tempo, apart or opposite) · "Build the comfiest
possible camp on the floor for one film. Apart? Send a photo of yours." (nest, apart or opposite) · "Each name one place
you'd go back to, and one thing you'd eat there." (any) · "Pick a street neither of you knows and look at it on a map
together." (any) · "Write the first line of the next packing list." (any)

### 6.5 More tone-setters

| Quiz | Form | Example |
|---|---|---|
| recharge | toss | A free evening falls out of the sky. "Message everyone" / "Tell no one" |
| clock | slide | Someone starts a real conversation at 7 a.m. "Lovely, go on" to "Not a word till ten" → `dawn`, `flip: true` |
| cheers | pick | You did something brilliant. How does the news get out? One quiet text · Everyone at once · I wait to be asked · There's already a cake |
| nest | rank | Three things that are allowed to pile up: Books · Clean laundry · Mugs · Post · Half-done projects · Bags for life |
| battery | pick | The party's winding down. Where are you? Coat on since nine · Saying goodbye for an hour · In the kitchen, deep in it · Choosing the next song |
| forks | toss | Two good menus. "The one that smells right" / "Read all the reviews" |
| gifts | slide | Best kind of present. "Useless and wonderful" to "Used every day" → `use` |
| soothe | pick | A flat sort of day. What's the kindest first move? Sit nearby, say little · Ask what happened · Say something daft · Give me an hour |
| coins | pick | A little extra lands. What's the weather? Straight to a treat · Tucked away, feeling smug · Half and half · I'd like to look at it for a while |

### 6.6 Warm Fuzzies gestures (all ten)

| Id | Gesture | Try line |
|---|---|---|
| `drink` | A drink made just how I like it, without asking | Make one just right, unprompted. Apart? Order one to their door or cheer theirs on. |
| `ears` | Someone remembering a small thing I said | Bring up something small they told you last week. |
| `hands` | A hand to hold, or a long hug | Hold on a few seconds longer. Apart? Send a squeeze. |
| `told` | Being told exactly what someone likes about me | Say one specific thing out loud, with a reason. |
| `chore` | A dull job quietly done for me | Take one small job off their list. |
| `phone` | Phones away, just us talking | Twenty minutes, screens face down, or a call with nothing else open. |
| `silly` | A joke that is only ours | Bring back an old one today. |
| `cheer` | Someone being on my side about a goal | Ask how the thing they care about is going. |
| `room` | Being given time to myself, happily | Offer a free hour, no reason needed. |
| `note` | A little surprise on an ordinary day | Leave a tiny note where it will be found. |

Nudges, for example: `drink` "Who first got it exactly right?"; `room` "What would you do with the hour?"

### 6.7 Content tests (`content.test.ts`)

`lintDeck` is clean for the shelf deck. Module checks over all quizzes: unique ids; forms, counts and neighbour rule
(6.2); at least 4 contributing questions per line; reachability; `at` values in 0–100 and only for lines of that quiz;
all five band texts, all four openers; every try's line and bands exist and there are at least 2 `any`; `{low}` and
`{high}` appear in `apart` and `opposite` texts and nowhere else; length limits; `checkCopy` clean with sample names of
2 and 20 characters; the extra banned words of 6.3; no digits followed by "%"; *Money weather* is tagged `money` and
*Comfort habits* `health`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through play-kit. This module never calls the platform's rewards, notify, activity or stats services.

```ts
finishPlay(session, {
  tier: 'standard', outcome: { kind: 'shared' }, participants: [m0, m1], mode: 'quiz',
  stats: { quizzes: 1 },
  feed: quiz.topics.length ? null : undefined,       // undefined = the kit's automatic lines only
  keepsake: quiz.topics.length ? undefined : keepsake,
  summaryLine: quiz.topics.length ? 'Popped a float card.' : `Popped a float card: ${title}.`,
});
```

| Area | Rule |
|---|---|
| Rewards | standard tier for each partner, once per session (4 Shells and 2 Bond XP under the kit's current table). Eligible for the domain's daily Pair Pearl. The same for skipped questions, any pattern and any retake |
| Never rewarded | agreeing, spotting warmers, notes, ticking "We tried it", sealing before the partner has |
| Notifications | the kit's automatic `waiting` and `reveal` notices, within its budget (one per module per day). Suggested texts: "A little quiz is floating on the Sandbar." and "A bubble popped in How We Float." No quiz titles, so a topic never shows on a lock screen. No reminders of any kind |
| Feed | the kit's automatic first-play and shelf lines only. Never an answer, a line position or an opener |
| Stats | `quizzes` only. It is not shown per person. Pennants are derived from readings |

---

## 8. Juice and delight

- **My otter is the slider handle.** It wobbles while dragged and looks towards the end it is nearer. A soft
  `haptics.light()` on each 25% of the line.
- **Rank** items get a small numbered shell that pops on; removing one closes the gap with a hop.
- **Seal:** the answers fold into a bubble that rises off the screen (`partySfx.seal()`).
- **Pop:** `partySfx.pop()`, then both otters start in the middle of the first line and drift to their spots over 700 ms
  with a slight overshoot. If they land near each other they bump and settle; if far apart they turn and wave. Both
  animations are equally charming, and neither uses confetti.
- **Worth a chat** cards slide in like postcards. A typed answer is shown in quotation marks as its author wrote it.
- **New discovery** in Warm Fuzzies uses the domain's sprout and `partySfx.discovery()`.
- **Pennant:** the first time a quiz is finished, its pennant is hoisted on the raft when you return to the shelf, with
  one `partySfx.twin()` chime. The scene has a slow 8 s bob.
- **Then and now:** the ghost otters are faint and asleep.
- Barnacle speaks at most once per screen and only about the raft ("Mind the pennants."), never about the couple.

---

## 9. Accessibility and settings

- `LineSlider` is a real slider (`role="slider"`, arrow keys move 5, Home and End go to the ends). `aria-valuetext` uses
  words in five steps: "All the way towards loose plan", "Leaning towards loose plan", "In the middle" and so on. Never a
  number. Two 44 px nudge buttons sit at the ends, so dragging is not required.
- `RankThree` items are toggle buttons that announce "First", "Second", "Third" or "Not chosen". No dragging.
- Warm Fuzzies rows are radio groups with visible text labels; at 360 px each row is a 2 × 2 grid.
- On a line, the two otters differ by **shape and name label**, not only by colour. When spots are within 12% of the
  width, the otters stack vertically with a leader to the line so neither is hidden.
- Each line has a text equivalent: "Loose plan to full plan. Sam sits towards loose plan, Alex towards full plan." The
  reveal announces one sentence per beat through `aria-live="polite"`.
- Reduced motion: no drift, bob or overshoot; otters fade in at their spots.
- Text scales to 200% without clipping; end labels wrap above the line. No horizontal scroll at 360 px. Both themes use
  semantic tokens only.
- No timers anywhere. Skip is always one tap.
- Settings: none in the module. Fences, heat cap and undoing **Not for us** are in the shared Comfort panel.

---

## 10. Acceptance checklist

1. The shelf shows every available quiz, and a first visit can reach question one in two taps.
2. Each question form works by touch and by keyboard; **Next** stays disabled until there is a valid answer; **Skip** is
   always available.
3. A draft survives a reload mid-quiz, and the partner's phone shows no trace of it.
4. Nothing is committed before **Seal it**; any answer can be changed from the review list first.
5. After sealing, I see only my own spots and answers. No text mentions whether my partner has answered.
6. With three quizzes floating, a new one cannot be started, and two or more other things to do are offered. **Put it
   back** frees a slot.
7. The worked example in 4.3 gives 77 and 17 and the `opposite` text with the right names in both slots.
8. Both phones show the same title, paragraph, shares, chat cards and try idea for a session.
9. A line with fewer than two contributions from either person shows the neutral sentence and no markers.
10. No screen, notification, feed line or keepsake contains a percentage, a score, a type or a word on the banned lists.
    The disclaimer line is on every cover and float card.
11. Finishing the same quiz twice shows "Then and now" with earlier spots and no comment on closer or further apart.
12. Warm Fuzzies shows each person's warmers, spotted items and new discoveries. A low rating or a guess that missed
    appears neither on screen nor in the shared reading doc.
13. *Money weather* disappears from the shelf and history on **both** phones when either partner fences `money`, with no
    gap, count or explanation. Lifting the fence brings its cards back.
14. Removing a card removes its content on both phones, and a late offline write does not bring it back.
15. "Tell me later" puts the difference in the domain's story queue once.
16. A Moonpath launch opens the same quiz on both phones, skips the cover and returns with one summary line.
17. Rewards arrive once per partner per session, also after reopening the reveal. Skipping every question pays the same.
18. `node scripts/check.mjs party-how-we-float` is clean, including the content tests for all 12 quizzes.
19. 360 px width, both themes, reduced motion and a screen reader all pass one full quiz and one Warm Fuzzies.
20. **Two-phone scenario** (`e2e.play.mjs`):
    - B goes offline. A completes and seals *Trip mode*, then banks *Mornings and nights*. A sees a private preview for
      each and no word about B.
    - B comes back, sees both under "Ready for you", answers *Trip mode* with different answers and seals. **B gets the
      float card at once.**
    - A, who was on the shelf, sees "Ready to pop", opens it and sees the same title, paragraph, chat cards and idea.
      `/r/:id` opened by A before the pop redirects to the reveal.
    - Each partner is rewarded once; reopening changes nothing. The shelf holds one keepsake and both rafts one pennant.
    - B fences `money`. After sync, *Money weather* is on neither phone's shelf, and neither phone says why.

---

## 11. Build notes

**Size.** M: about 1,300 lines of code plus about 1,800 lines of content data. The content is half the work.

### 11.1 Files (`src/features/party-how-we-float/`)

| File | Contents | Lines |
|---|---|---|
| `feature.ts`, `App.tsx` | manifest, routes, `PartyProviders` | 80 |
| `types.ts`, `deck.ts` | section 5 types, deck, lazy quiz loader | 120 |
| `score.ts` | contributions, spots, bands, pattern | 110 |
| `compare.ts` | shares, differences, chat cards, try choice, then-and-now sentences | 150 |
| `fuzzies.ts` | top set, spotted, discoveries, gesture to try | 80 |
| `reading.ts` | `buildReading`, `saveReading`, `removeReading`, `visibleReadings`, `finish` | 120 |
| `sessions.ts` | `openQuiz`, `startQuiz`, `copyMyAnswers`, `editAnswer` | 100 |
| `screens/Shelf.tsx`, `Cover.tsx`, `History.tsx` | | 240 |
| `screens/Play.tsx`, `Review.tsx`, `MySide.tsx` | | 200 |
| `screens/FloatCard.tsx`, `FuzzyCard.tsx` | shared by the reveal and `/r/:id`, with a `paced` prop | 240 |
| `components/LineSlider.tsx`, `RankThree.tsx`, `RateGrid.tsx`, `LinePair.tsx`, `RaftScene.tsx` | | 260 |
| `content/shelf.ts`, `content/<slug>.ts` × 12 | data, lazy per quiz | data |
| `*.test.ts`, `content.test.ts`, `e2e.play.mjs`, `README.md` | | |

`LinePair` draws one or two markers, optional ghosts and the text equivalent. The preview, reveal, card and history all
use it. Stage-kit's `Meter` is deliberately not used for lines, because a bar that fills up reads as a score.

### 11.2 Pure logic that needs unit tests

- Contributions for every form, `flip`, rank with missing values, typed and skipped answers; the worked example; rounding
  at .5.
- Bands at d = 20, 21, 49, 50 and m = 39.5, 40, 60, 60.5; unplaced lines.
- The opener is total: every combination of bands and unplaced lines for 2 and 3 lines gives exactly one pattern.
- Shares and differences for each form; ordering, ties, the 0.3 floor, typed and note bonuses, caps of 4 and 3.
- `buildReading` is deep-equal when run as either member and with entries in any order; it leaves out one-sided answers,
  raw ratings and missed guesses.
- Top set with no ratings, one rating, all 3s, all 0s and ties at third place.
- Try choice: tag match, fallback to `any`, stable for a seed.
- Then-and-now sentences at a move of 14 and 15; earlier-card lookup skips removed ones.
- `openQuiz` precedence for each session list; `copyMyAnswers` when question lists differ.
- `visibleReadings` hides resting, removed and not-yet-watched cards.

### 11.3 Risks

- **Texts that sound like a verdict.** The biggest risk is tone, not code. Write *Trip mode* first (6.4), then hold every
  other text next to it. The lint catches words, not attitude: read each line as the person at either end.
- **The last answer commits the pack.** Play-kit commits when the last step is sealed, so one answer has to stay
  local until **Seal it** (the held answer, 5.4). Put the rule in one pure function and test: first pass, editing
  two rows in turn, changing an answer after sealing, and a reload on the review list.
- **Skewed `at` values** can pull everyone to the middle. The reachability test catches the worst; also check that random
  answers do not land in `nearMid` for every line.
- **Leaking a fence** through counts, gaps, history, keepsakes or notifications. Section 4.9 and checklist item 13 list
  the places.
- **Kit components still landing.** The kits are partly stubs today. All logic files are pure and can be built and tested
  first.

### 11.4 Contracts with other owners

- **play-kit:** as specified, plus `removeKeepsake`. If its generic notification text would include a quiz title, it uses
  the game title instead.
- **deck-kit:** `useResolved` works for ids that were never dealt and marks nothing as seen.
- **party-sandbar:** shows keepsake kind `reading`; `/comfort` hosts `ComfortPanel`.
- **Together:** nothing is written to `us-*`. The Care Menu link appears only if that module is installed.

### 11.5 v1 and later

**v1:** the shelf with raft and pennants, quiz player with all four forms, notes and review, private preview, reveal and
float card, history, Then and now, Warm Fuzzies, tell me later, banking and copying a duplicate, live pace, launch, and
all 12 quizzes.

If time is short, cut in this order: pennant hoist animation, ghost trail (keep the sentence), "Use the answers I already
sealed", live pace.

**Later:** more quizzes towards 30; an opt-in yearly "float it again" reminder that both partners switch on; quizzes one
partner writes for the other (4 questions, no lines, just shares and chat cards); sharing a card into Together's
scrapbook; a guess-their-spot layer on one line per quiz.

---

## Changes

Review pass; look here if you had already started.

- 5.4, 3.4, 4.9: the "last answer stays local" rule is now the general **held answer** rule. Before, changing an answer
  after sealing committed the pack without **Seal it**.
- 4.9, 3.2: a resting session is withdrawn silently by its creator's lobby, and the full-raft line has no number.
- 3.8: `pickLaunchQuiz` defined, with the case where nothing can be picked.
