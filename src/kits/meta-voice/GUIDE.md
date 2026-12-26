# Otter Voice: how the app talks

The guide every writer and engineer follows. It ships beside the code that enforces the parts a test can check
(`lintCopy`, `lintShape`); the rest is for your ear. Section numbers match `docs/specs/meta/meta-voice.md`. How to
call the helpers is in `README.md`.

In short: say what is there, never what is missing. News about a partner is a gift, never a debt. Nothing is owed,
nothing runs out, nobody is compared. Warm first, witty second, and quiet when it matters.

## 2.1 Three points of view for one event

Every event has up to three readers. Each gets a different sentence. Example: Sam leaves a bottle note for Alex.

| Reader | Surface | Person and tense | Example |
|---|---|---|---|
| The actor (Sam's phone) | toast, inline confirmation | no subject or "you"; present or past | "Saved for when Alex surfaces." |
| The recipient (Alex's phone) | notice title and body, toast, inbox row | "you"; the actor by name | "Sam left you something" |
| Both, later (both phones) | feed line in the Wake, keepsake card | a name or "we"; past tense; no "you" | "Sam left a bottle." |

Rule: write the recipient line and the feed line first. If either reads as a debt, the feature needs a different
moment, not different wording.

## 2.2 Rendered strings and stored strings

| Kind | Examples | Where the text is produced | Rules |
|---|---|---|---|
| **Rendered** | buttons, empty states, greetings, toasts, chips | on each phone, at render time, from that phone's names and clock | may say "you", "today", "tomorrow" |
| **Stored** | notice `title` and `body`, feed `line`, keepsake card `lines` | once, on the acting phone, then synced as a plain string | read on both phones, possibly days later, so: names are frozen as written; no "today", "tomorrow", "yesterday", "tonight"; feed and card lines never say a bare "you" or "your" ("you two" and "you both" are fine); the UI shows the time beside the line with `dateLabel` |

A notice is composed on the **sender's** phone for the **recipient's** eyes. The sender's own name goes in the
`{sender}` placeholder: `say('notice.partner.gift.title', { sender: names.me })`.

A later rename does not rewrite stored lines. That is accepted in v1.

## 4.1 Voice pillars

1. **A host, not a coach.** The app sets the table and says what is on it. It never tells people what they
   should do, how well they did it, or what their relationship needs.
2. **Not a judge.** No grades, scores or comparisons of people. Games have scores; people do not.
3. **Not a therapist.** Supportive, hedged, plain. It never diagnoses, promises an outcome or names a condition.
4. **Warm first, witty second.** Humour is dry and small, aimed at the otters, the sea or the app itself. Never
   at either partner.
5. **Nothing is owed.** The app describes what is there. It never describes what is missing, late or undone.
6. **Quiet when it matters.** On calm screens the voice goes plain: short sentences, no jokes, no rewards.

## 4.2 The four tones

A screen has one tone. Set it with `<ToneScope>`; the default is `warm`.

| Tone | Where | Puns | "!" | Emoji | Otter lines | Reward chips |
|---|---|---|---|---|---|---|
| `warm` | home, Together tools, most screens | one a screen | one a screen | one a string | yes | yes |
| `playful` | Play, celebrations, level-ups | one a screen | one a string | one a string | yes | yes |
| `plain` | settings, privacy, permissions, purchases, export, errors, destructive confirmations | none | none | none | no | yes |
| `calm` | repair tools, hard days, calm exercises, deleting data, recovery, leaving the Raft | none | none | none | no | **no** (also no confetti, no sound stings) |

Calm also means low arousal: sentences of twelve words or fewer, no time pressure, one idea per line, and a
neutral way out on every screen ("Close", "Not now").

## 4.3 Do and don't

| Do | Don't |
|---|---|
| "A new question washed up." | "You haven't answered today's question." |
| "Sam left you something." | "Sam is waiting for you." |
| "Saved for when Alex surfaces." | "Waiting on Alex." |
| "Opens when you've both answered." | "Opens when Alex answers." |
| "34 Together Days." | "You broke your 12-day streak." |
| "Pebble is napping on the dock." | "Pebble misses you." |
| "Not now" | "No thanks, I don't like fun" |
| "Shells are resting until morning." | "Daily limit reached." |
| "Back around 6:30 pm." | "02:14:09 remaining" |
| "That didn't reach the Raft. It's saved here." | "Error 503: sync failed" |
| "This one goes to Alex. Rematch?" | "You lost." · "Alex crushed you." |
| "You two answered 5 questions this week." | "Communication score: 8/10" |
| "Slow breathing helps many people settle." | "Reduces anxiety." |
| "Tell Alex one small thing you love about them." | "Tell your husband you love him." |
| "Fancy a quick one?" | "You should play more together." |
| "Delete this photo for both of you?" | "Are you sure?? You will lose everything!" |
| "This is where your bottles land." | "No messages yet." |
| "Room for one more." | "Your partner hasn't joined." |

Also never: "Oops", "Uh-oh", "Whoops", "Sorry!" as an opener, "invalid", "illegal", "failed", "wrong",
"submit", "OK" as a lone button, "users", "content", "engage", "streak" on any meta surface.

## 4.4 No-fault rules

1. **Describe what is there, never what is missing.** A thing arrived, a thing is ready, a thing was done.
2. **System copy says "we", "the Raft", "today".** It never puts a partner's name beside a negative, a wait or a
   comparison.
3. **News about the partner is a gift, never a debt.** In any notification or nudge, the partner's name may only
   be the subject of a completed, generous act ("left", "sent", "made", "played", "joined") or follow "from",
   "with", "for" or "by". The lint enforces this with a verb allow-list (section 4.15, nudge mode).
4. **Waiting belongs to things, not to people.** "Waiting for you" is the name of a tray of things. A person is
   never described as waiting.
5. **Pooled, never split.** Totals for the Raft are shown. Who contributed what is never shown or implied.
   "More than", "less than", "ahead of" never sit next to a name.
6. **Versus results name the winner kindly and never name a loser.** "Round to you." "This one goes to Alex."
   Not "beat", "lost to", "defeated". Feed lines for versus matches say that a match was finished.
7. **Absence is neutral.** After any gap the copy says what is here now. It never says how long it has been.
8. **No accounting questions.** A nudge never asks "Did you…?", "Have you…?" or "Why haven't you…?".
9. **Nothing is at risk.** No copy says something will be lost, will expire, will reset or is the last chance,
   because nothing in the app does.
10. **The feed names the act, not the content.** "We answered a question.", never the answer.

## 4.5 Inclusive language

| Topic | Say | Avoid |
|---|---|---|
| The other person | the partner's display name, "your partner", "you two", "both of you"; "your person" in pairing only | husband, wife, boyfriend, girlfriend, spouse, he, she, "better half", "other half" (the app name is the only use) |
| The couple | "you two", "the Raft", "we" | "lovebirds", "newlyweds", "the happy couple" |
| Pronouns | singular they; in templates only `{their}`, `{them}`, `{theirs}`, never a subject pronoun | he/she, s/he, hard-coded "they are" beside a name |
| Commitment | "anniversary", "a day that matters to you" | wedding, marriage, engagement, proposing |
| Household | "at home or apart", "when you next see each other" | "when you get home", "your place", "the kids", "your in-laws" |
| Money | "free or nearly free", "a treat within reach" | "book a weekend away", price assumptions |
| Food and drink | "a drink you both like", "something warm" | wine, beer, cocktails, "date-night drinks" as a default |
| Belief and holidays | season names, "the turn of the year", the couple's own days | named religious holidays as a default; prayer; "blessed" |
| Bodies and ability | "move in a way that suits you", "go outside if you can" | walk, run, stand, see, hear as the only option; "easy" for a physical task |
| Intimacy (PG-13) | "close", "cosy", "affection", "a long hug" | anything explicit; assumptions that the couple is sexual |
| Emoji | objects and nature (shell, wave, lantern) | fixed-gender couples, rings, alcohol, babies, religious symbols, skin-tone hands |

Idioms count: "you guys", "man up", "ladies first", "his and hers" are out.

## 4.6 PG-13 by default

- System copy contains no profanity, no innuendo, no explicit sexual content and no graphic violence. Flirty and
  cheeky are fine.
- Text the couple writes themselves is never filtered, scored or linted. It is their space.
- A spicier tier lives in separate `strings.spicy.ts` files that load only when the `tier.spicy` mutual switch is
  active. Those files pass the same lint. Any notice that originates from spicy content is always `sealed`.

## 4.7 Not medical

- Hedge every claim: "may help", "many people find", "one thing to try", "a common approach". Never "will",
  "proven", "treats", "reduces".
- No condition names, no "symptoms", no scores for moods, people or the relationship.
- Always offer a way out: "You can stop at any point."
- One fixed line closes every hard-day and repair screen (`calm.support`): "This app can't see how you're doing
  and can't replace real support. If things feel unsafe or too heavy, a doctor, a counsellor or a local support
  line is the right next step." No phone numbers ship in the app.

## 4.8 Buttons, declines and confirmations

- Verb first, one to three words, at most 18 characters, sentence case, no full stop: "Send bottle", "Start a
  match", "Add a photo". The primary button names the action; never "OK", "Yes" or "Submit".
- Every invitation has a neutral decline from `LABEL`: "Not now", "Skip", "Maybe", "Close". A decline is one or
  two flat words. It never speaks in the first person and never mentions a loss.
- Destructive confirmations are `plain` tone. The title names the consequence as a question, the body says who
  is affected and whether it can be undone, the buttons are the verb and "Keep it".

  | Part | Text |
  |---|---|
  | Title | "Delete this photo for both of you?" |
  | Body | "It leaves both phones. This can't be undone." |
  | Buttons | "Delete photo" · "Keep it" |

- Prefer undo to confirmation. If an action can be undone for ten minutes, do it at once and show "Undo".
- `LABEL` values (exact): `notNow` "Not now" · `done` "Done" · `undo` "Undo" · `save` "Save" · `skip` "Skip" ·
  `tryAgain` "Try again" · `gotIt` "Got it" · `maybe` "Maybe" · `close` "Close" · `cancel` "Cancel" ·
  `keep` "Keep it" · `del` "Delete" · `back` "Back" · `next` "Next" · `send` "Send" · `add` "Add" ·
  `edit` "Edit" · `open` "Open" · `share` "Share" · `playAgain` "Play again" · `rematch` "Rematch".

## 4.9 Empty, loading, offline and error states

**Empty.** A title that says what lives here (at most 36 characters) and one sentence that offers a way to start
(at most 90). Never "No … yet", "Nothing here" or "You haven't". Example: "Bottles land here" / "Notes, turns and
small surprises wash up on this shelf."

**Loading.** Show nothing for the first 400 ms. After that, one short line ending in "…": "Paddling over…".
Plain and calm screens use "One moment…". Never a percentage unless real progress is known.

**Offline.** The state is called "at sea". Say what is safe first, then what happens next: "Saved here. It will
sail when you're back in range." For things that need the network: "This one needs the Raft. It will be here
when the signal is." On return: "Back in range. Everything's caught up." No red, no warning icon, no "failed".

**Errors.** Three parts in this order, in at most two sentences: what happened in plain words, what is safe, one
thing to do. Never blame the member, never show a code, never joke on an error that blocks. Example: "That
didn't reach the Raft. It's saved here and will try again." Button: "Try again".

## 4.10 Rewards and the resting state

- Chips are numerals and the capitalised currency: "+5 Shells", "+1 Shell", "+1 Pearl", "+10 Bond".
- Currency names are always capitalised and never replaced: no "coins", "gems", "points", "XP" for the Raft.
- A duplicate grant shows nothing.
- When a daily ceiling is reached, the reward rests; the person did nothing wrong and nothing stops working.
  Chip: "Resting until morning". Sheet: "You've gathered plenty today. Shells start again in the morning, and
  everything still works." Never "limit", "cap", "maxed out" or "no more rewards".
- A waiting pair: "Half a pair. The Pearl lands when you've both done one." Complete: "Pair complete. +1 Pearl
  for the Raft."
- The economy is explained in three fixed lines, at most one new line per screen on the first day:
  "Shells come from anything either of you does." · "Pearls come from things you both do." · "Bond grows from
  all of it."
- No reward copy at all inside a `calm` scope or for anything a member marked private.

## 4.11 Notifications, sealed notices and feed lines

Notification text must work as a title plus an optional body with no buttons and no image.

| Class | Title | Body | Title max | Body max | Example |
|---|---|---|---|---|---|
| A `partner` | the sender plus a gift verb, or "A … from {sender}" | optional; one sentence, or the couple's own words clipped with `clip` | 40 | 110 | "Sam left you something" |
| A, chat | `{sender}` alone | the message, clipped | 40 | 110 | "Sam" / "Found the good bakery again" |
| B `turn` | what is ready: "Your turn in {game}" | what happened, past tense | 32 | 80 | "Your turn in Word Dive" / "Sam played a word." |
| B, bundled | "{n} things waiting on the Raft" | `joinList` of up to three feature names | 32 | 80 | "3 things waiting on the Raft" |
| C `app` | what arrived | one sentence; no request | 36 | 100 | "The otters are back" / "They brought a story and a find." |
| C, digest | "The daily bottle" | `joinList` of up to three fragments of at most 28 characters each, then a full stop | 36 | 100 | "A new question, a voyage home and 2 new finds." |
| C, back-off (sent once) | "The Cove is here whenever you like" | "No rush. Everything is as you left it." | 36 | 100 | |
| Sealed, any class | `SEALED.title` "A bottle washed up" | `SEALED.body` "Open it whenever you like." | fixed | fixed | |

Rules for every notification:

- No "!", no question marks, no emoji in the title, no all-caps, no relative day words.
- Names are passed through `shortName` (12 characters). Lengths are counted after placeholders are filled.
- The title must make sense alone; the body may be dropped by the system.
- A sealed notice shows only a sealed line on the lock screen and in toasts: `SEALED.title`, or one of the eight fixed
  lines `meta-notify` rotates by notice id (its section 6), all nudge-linted. `SEALED.body` is optional; `meta-notify`
  shows no body. No name, no hint of the content, either way. The real title appears
  in the inbox once the app is open. Sealed is the default for surprises, private notes and all spicy content.
- There are no strings for "your partner is waiting", "your otter is sad" or "you are about to lose". They do
  not exist in the bank and the lint rejects them.

**Feed lines (the Wake).** One sentence, past tense, at most 80 characters, ending in a full stop. The subject
is a name, two names, or "We". No bare "you". No content of answers, notes or journals. No counts that compare
partners, no attempt counts, no durations. Examples: "Sam left a bottle." · "We reached Bond level 7." ·
"Sam and Alex finished a match of Sea Battle." · "We held paws."

## 4.12 Level-ups, milestones and otter lines

**Level-ups and milestones.** A title that is the fact ("Bond level 7", "50 Together Days", "Keystone set:
First Light") and one line under it that credits both people. Never "Congratulations!", never "Keep it up",
never a hint about what comes next being at risk. Together Days lines may say "Not in a row. Just yours."

**Otter lines.** The otters do not talk. The app narrates what they are doing, in the present tense and the
third person, with the otter's name.

- Otters nap, float, groom, crack snacks, juggle pebbles, tidy badly, wave at gulls, hold paws and wear things.
- Otters never sulk, starve, cry, shiver, wait up, beg, look at the door or miss anyone. They have no needs
  that the member can fail to meet.
- After any absence the line is about a nap: "Pebble had a long nap and is up now."
- Use the otter's name instead of a subject pronoun. Only `{their}`, `{them}` and `{theirs}` exist as
  placeholders, because verbs after a subject pronoun change with the pronoun.
- An otter line is flavour. It never carries an instruction, an error or a request.

## 4.13 Puns, sentence case, numbers and dates

**Puns and sea talk.** At most one pun per screen and one sea metaphor per sentence. None on `plain` or `calm`
screens, in errors that block, in destructive confirmations, or in the same sentence as an instruction.
Glossary names are not puns. The "otter for other" family ("otterly", "you otter", "significant otter") belongs
to the app name; the whole shared bank may use it at most three times and module strings need an allow entry.

**Case and punctuation.** Sentence case everywhere, including titles, tabs and buttons. Glossary names keep
their capitals. Titles, buttons, labels, chips and tabs have no closing full stop. Bodies, toasts and feed
lines are sentences and end with one. One "…" character for loading. Straight apostrophes in source. No
ampersands in sentences. No all-caps words.

**Numbers.** Numerals for every count ("3 Shells", "2 photos"); words only in "you two" and "both of you".
Thousands separator from `num` ("1,250"). No decimals for currency. No percentages about people. A level is
"Bond level 12"; a day count is "100 Together Days". Never show a negative number. Where a count would be zero
in a sentence, use the empty state instead of "0".

**Dates and time.** A date is shown as a date and a time as a clock time. Nothing ticks.

| Need | Use | Output |
|---|---|---|
| A day near now | `dateLabel(d, 'soft')` | "today", "tomorrow", "Saturday", "last Sunday", "18 March" |
| A compact date | `dateLabel(d, 'short')` | "Sat 14 Mar" |
| A full date | `dateLabel(d, 'long')` | "Saturday 14 March" |
| When something timed will be ready | `whenLabel(at)` | "around 6:30 pm", "tomorrow morning" |
| A clock time | `timeLabel(d)` | "6:30 pm" or "18:30" |

Not allowed anywhere in copy: `hh:mm:ss`, "x hours left", "ends in", "expires", "last chance", "hurry". Two
things are not countdown timers and stay allowed: a whole-day count to a date the couple chose themselves
("12 days until the trip"), and a turn clock drawn inside a live game as part of play.

## 4.17 Before and after rewrites

| # | Before | Broken rule | After |
|---|---|---|---|
| 1 | "You haven't answered today's question!" | guilt, shouting | "A new question washed up." |
| 2 | "Alex is waiting for your move." | blame-partner | title "Your turn in Word Dive" · body "Alex played a word." |
| 3 | "You lost your 12-day streak." | streak-shame, guilt | "34 Together Days so far. They're yours for good." |
| 4 | "Your otter is hungry and misses you!" | guilt | "Pebble had a long nap on the dock." |
| 5 | "No thanks, I don't care about staying close" | confirmshame | "Not now" |
| 6 | "Hurry! Offer ends in 02:14:09" | countdown | "On the shelf all winter, and back every year." |
| 7 | "Alex hasn't joined yet. Remind them!" | blame-partner | "Your tide code is ready whenever Alex is." · button "Share code" |
| 8 | "Daily limit reached. No more rewards today." | no-fault (resting) | "Shells are resting until morning. Everything still works." |
| 9 | "ERROR: sync failed (503)" | shouting, error pattern | "That didn't reach the Raft. It's saved here and will try again." |
| 10 | "Great job! Your relationship score improved 12%" | clinical | "You two answered 5 questions this week." |
| 11 | "Are you sure?? You will lose everything!" | shouting, guilt | "Delete this photo for both of you?" · "It leaves both phones. This can't be undone." |
| 12 | "Sam was last seen 3 hours ago." | surveillance | no line at all; on send: "Saved for when Sam surfaces." |
| 13 | "This exercise reduces anxiety." | clinical | "Slow breathing helps many people settle. Stop any time." |
| 14 | "Tell your husband or wife you love them." | gendered | "Tell Alex one small thing you love about them." |
| 15 | "You lost. Alex beat you 3–1." | guilt, blame-partner | "This one goes to Alex. Rematch?" |

## 6.1 Glossary

`strict` terms are checked by `lintShape`. Capitalised terms keep their capitals everywhere; lower-case terms
are capitalised only at the start of a sentence.

| Term (exact form) | Plain words | Meaning and usage | Strict |
|---|---|---|---|
| the Raft | your shared space | The couple's private space. "On the Raft", never "in". | yes |
| partner / partners | | The two members. Prefer the display name. "your person" in pairing copy only. | |
| otter | | Each partner's own avatar and companion. "your otter", "Sam's otter". Never "pet". | |
| the Cove | the otters' home | The otters' shared home. | yes |
| Shells | common currency | Per partner. Always capitalised, always this word. The word "shells" is never used for anything else: the Tide Chart's marks are "days". | yes |
| Pearls | together currency | Per Raft. Only ever from things both partners did. | yes |
| Bond / Bond level | shared level | The Raft's level. "Bond level 7". Never "XP" in copy. | yes |
| the Float | home | The home screen. | yes |
| the Compass | all features | The hub. | yes |
| the Wake | activity feed | The shared feed of moments. | yes |
| Bottle Post | inbox | The inbox. | yes |
| a bottle | a piece of news | One inbox item. "A bottle washed up." | |
| the daily bottle | daily summary | The one bundled digest. | |
| Waiting for you | things to open | The tray of things that need a tap. Things wait; people never do. | |
| Together Days | days you both showed up | Lifetime count. Never "streak", never "in a row". | yes |
| Tide Chart | your last 7 days | Seven marks for seven days. | yes |
| Paw Hold | daily hello | The two-second daily ritual. Feed: "We held paws." | yes |
| Tide Goal | weekly goal | The pooled weekly goal. The total is shown, never the split. | yes |
| ashore | away | Away mode. "Sam is ashore." No reason, no duration. | yes |
| quiet tide | mute | A private mute for 1, 4 or 24 hours. | yes |
| all tucked in | done for today | The end of a member's day. | |
| tide code | invite code | The six-character pairing code, shown as 3 + 3. | yes |
| boarding pass | one-time entry code | Issued by the partner to get back in. | yes |
| Raft key | recovery phrase | A member's private recovery phrase. | |
| moving-in crates | first-week tour | The seven first-week spotlights. | |
| welcome basket | things left for arrival | What one partner prepares before the other joins. | yes |
| the Locker | settings | Settings. | yes |
| the Logbook | achievements and keepsakes | Keystones, collections, keepsakes. | yes |
| Keystones | achievements | Never "achievements", "badges" or "trophies" in copy. | yes |
| the Almanac | calendar of seasons | Seasons, paths and special days. | yes |
| small tides | weekend themes | Light themes that return every year. | |
| Raft Day | monthly anniversary | The monthly mini-anniversary of pairing. | yes |
| Tide Report | weekly recap | Three warm cards a week. | yes |
| Lantern Coast | | The endless place to spend Shells. | yes |
| chirp, coo, chuckle, whistle | quick hellos | The four quick touches. "Sam sent a chirp." | |
| at sea | offline | This phone has no signal. | |
| resting until morning | daily rewards paused | A daily ceiling was reached. | |

Words the voice does not use for these things: streak, coins, gems, points, XP, pet, user, account, feed,
login, achievement, badge, settings (as a screen name), offline (as a label), limit.

Names claimed by other domains (Tide Question, Bottle Notes, Sea-Glass Jar, Still Water, Voyages, Low Tide,
Keepstone and the rest) stay in their own overviews. A module adds its names to `GLOSSARY` by pull request to
this kit so that casing is linted app-wide; v1 ships the table above.
