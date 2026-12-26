# meta-voice — Otter Voice: tone guide and copy kit

| | |
|---|---|
| Module id | `meta-voice` |
| Kind | kit (no routes, no screens) |
| Size | S (logic about 450 to 550 lines; the line bank, rule lists, glossary and tests are data on top) |
| Priority | 1, build wave 0 |
| Depends on | no domain kits. Platform only: identity (member names), `@/core/prefs` |
| Code | `src/kits/meta-voice/`, re-exported by the platform as `@/core/copy` |
| Used by | every module in every domain |

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md` (sections 6.1, 10 and 13). Where this file adds to
the signatures in overview 6.1, the additions are listed in section 11.4.

---

## 1. Summary and fantasy

Otter Voice is how the app talks: one friendly host with a dry sense of humour who is glad you came, never keeps
score and never tells one partner about the other's absence. It is two things in one small kit. First, a written
guide every writer and engineer follows (pillars, no-fault rules, patterns, glossary). Second, a few pure helpers
and a copy lint, so that the rules that matter most are enforced by a test instead of by memory.

For a couple this matters more than in a solo app. In a two-person space every "you haven't" has a culprit and
every "Sam is waiting" is a small accusation delivered by software. The voice makes the Raft feel like a place
where things are left for you, never owed by you.

---

## 2. Modes and two-player model

The kit holds **no shared state**. It writes no synced documents, sends no channel messages and reads nothing
but the two members' display names. It works fully offline and behaves the same whether the partner is online,
offline, ashore or not yet invited. Its two-player model is a set of writing rules about **who is reading**.

### 2.1 Three points of view for one event

Every event has up to three readers. Each gets a different sentence. Example: Sam leaves a bottle note for Alex.

| Reader | Surface | Person and tense | Example |
|---|---|---|---|
| The actor (Sam's phone) | toast, inline confirmation | no subject or "you"; present or past | "Saved for when Alex surfaces." |
| The recipient (Alex's phone) | notice title and body, toast, inbox row | "you"; the actor by name | "Sam left you something" |
| Both, later (both phones) | feed line in the Wake, keepsake card | a name or "we"; past tense; no "you" | "Sam left a bottle." |

Rule: write the recipient line and the feed line first. If either reads as a debt, the feature needs a different
moment, not different wording.

### 2.2 Rendered strings and stored strings

| Kind | Examples | Where the text is produced | Rules |
|---|---|---|---|
| **Rendered** | buttons, empty states, greetings, toasts, chips | on each phone, at render time, from that phone's names and clock | may say "you", "today", "tomorrow" |
| **Stored** | notice `title` and `body`, feed `line`, keepsake card `lines` | once, on the acting phone, then synced as a plain string | read on both phones, possibly days later, so: names are frozen as written; no "today", "tomorrow", "yesterday", "tonight"; feed and card lines never say a bare "you" or "your" ("you two" and "you both" are fine); the UI shows the time beside the line with `dateLabel` |

A notice is composed on the **sender's** phone for the **recipient's** eyes. The sender's own name goes in the
`{sender}` placeholder: `say('notice.partner.gift.title', { sender: names.me })`.

A later rename does not rewrite stored lines. That is accepted in v1.

### 2.3 Solo float (no partner yet)

`useNames().partner` is `null` until pairing is complete. No rendered string may show "null", "undefined", an
empty gap or "your partner" as a stand-in name. Every line that names the partner has a **solo variant** that
does not (section 4.14, `say`). The lint fails a `{partner}` line with no solo sibling. Solo copy never implies
the member is incomplete: "Saved for later.", not "You need a partner for this."

### 2.4 Partner away, phone offline

| Situation | What the copy says | What it never says |
|---|---|---|
| Partner not in the app | "Saved for when {partner} surfaces." · "Over to {partner}." | "{partner} isn't here" · "Waiting on {partner}" |
| Partner ashore (away mode) | nothing extra; the `AshoreBadge` is the only signal | any reason, any duration, any "since" |
| A live feature needs both | "Live play needs you both here. Set it up and {partner} can join from the inbox." | a blocking "Waiting for partner…" screen |
| My phone has no signal | chip "At sea" · "Saved here. It will sail when you're back in range." | "Sync failed" · "Error" · anything in red |
| Both wrote at once (compare-and-set lost) | "You both moved at once. Here's the latest." | "Conflict" · "Your change was rejected" |

### 2.5 The same words on two phones

`pick` is a seeded pure function (section 4.14), so two phones that pass the same seed show the same variant.
Use a shared seed (`raftId + DayKey`) for anything both partners may read side by side, such as a banner or a
level-up line. Use the default seed (line key plus the device's own day) for personal lines such as greetings.
Stored strings are byte-identical on both phones by construction.

---

## 3. Public API (`@/core/copy`)

### 3.1 Types

```ts
export type Tone = 'warm' | 'playful' | 'plain' | 'calm';

export interface Names { me: string; partner: string | null; raft: string }

/** Values for placeholders. null, undefined and '' all mean "not available". */
export type Vars = Record<string, string | number | null | undefined>;

/** Structural twin of the DayKey in @/core/days ('YYYY-MM-DD'). Type only; no runtime import. */
export type DayKey = string;
export type DayPart = 'morning' | 'midday' | 'evening' | 'late';

export interface SayOpts { seed?: string; tone?: Tone }

export type LineKey = keyof typeof BANK;            // 'greet.morning' | 'toast.saved' | ...

export type CopyRule =
  | 'guilt' | 'blame-partner' | 'streak-shame' | 'gendered' | 'clinical'
  | 'countdown' | 'shouting' | 'confirmshame' | 'surveillance';
export interface CopyIssue { key: string; rule: CopyRule; excerpt: string }

export type ShapeRule =
  | 'too-long' | 'placeholder' | 'solo-missing' | 'calm-tone' | 'stored-pov' | 'glossary';
export interface ShapeIssue { key: string; rule: ShapeRule; excerpt: string; detail?: string }

export interface LintOpts {
  nudge?: boolean;        // treat every string as a notification or nudge
  names?: string[];       // real member names to treat as person placeholders (for rendered strings)
}
export type CopyAllow = Record<string, { rules: (CopyRule | ShapeRule)[]; why: string }>;
```

### 3.2 Functions and constants

```ts
// names
export function useNames(): Names;
export function namesFrom(members: readonly { id: string; name: string }[], myId: string, raftName?: string): Names;
export function shortName(name: string, max?: number): string;          // default 12
export function possessive(name: string): string;                       // "Jess's"

// text
export function fill(template: string, vars?: Vars): string;
export function plural(n: number, one: string, many: string): string;   // "3 Shells", "1 Shell"
export function pluralWord(n: number, one: string, many: string): string; // "Shells"
export function num(n: number): string;                                  // "1,250"
export function joinList(items: readonly string[], opts?: { max?: number }): string; // "a, b and c"
export function clip(text: string, max: number): string;                 // "Fetching it…"
export function cap(text: string): string;                               // first letter upper-case
export function pick<T>(variants: readonly T[], seed: string): T;        // stable, never Math.random

// lines
export function say(key: LineKey, vars?: Vars, opts?: SayOpts): string;
export function useSay(): (key: LineKey, vars?: Vars, opts?: SayOpts) => string; // fills me, partner, raft and tone
export function defineStrings<K extends string>(strings: Readonly<Record<K, string>>): StringsFn<K>;
export interface StringsFn<K extends string> {
  (key: K, vars?: Vars, opts?: SayOpts): string;                        // exact key, solo fallback, fill
  any(prefix: string, vars?: Vars, opts?: SayOpts): string;             // picks among prefix.1 … prefix.N
}

// dates and time (never a countdown)
export function dateLabel(d: DayKey | Date, style?: 'short' | 'long' | 'soft', now?: Date): string;
export function timeLabel(d: Date): string;                              // "6:30 pm" or "18:30"
export function whenLabel(at: Date | number, now?: Date): string;        // "around 6:30 pm", "tomorrow morning"
export function timeOfDay(d?: Date): DayPart;

// tone
export function ToneScope(p: { tone: Tone; children: React.ReactNode }): JSX.Element;
export function useTone(): Tone;                                         // 'warm' outside any scope

// constants
export const LABEL: Readonly<{
  notNow: string; done: string; undo: string; save: string; skip: string;
  tryAgain: string; gotIt: string; maybe: string; close: string;
  cancel: string; keep: string; del: string; back: string; next: string; send: string;
  add: string; edit: string; open: string; share: string; playAgain: string; rematch: string;
}>;
export const SEALED: Readonly<{ title: string; body: string }>;
export const LIMITS: Readonly<{
  noticeTitle: { partner: 40; turn: 32; app: 36 };
  noticeBody: { partner: 110; turn: 80; app: 100 };
  toastTitle: 28; toastBody: 60; feedLine: 80; button: 18; chip: 22; tab: 10;
  title: 36; emptyBody: 90; tagline: 60; name: 12;
}>;
export const TERM: Readonly<Record<TermId, string>>;                     // TERM.wake === 'the Wake'
export const GLOSSARY: readonly GlossaryEntry[];
export interface GlossaryEntry { id: TermId; term: string; plain: string; meaning: string; owner: string; strict: boolean }

// lint (pure; safe in tests and in dev builds)
export function lintCopy(strings: Record<string, string>, opts?: LintOpts): CopyIssue[]; // opts.quoted: words the couple chose, left out
export function lintShape(strings: Record<string, string>): ShapeIssue[];
export function assertCopy(kind: 'notice' | 'feed' | 'toast', text: string, names?: string[]): void; // dev and test only
export const RULE_HINT: Readonly<Record<CopyRule | ShapeRule, string>>; // one-line "how to fix"
```

### 3.3 Usage examples

A module's `strings.ts` (the convention for every module in every domain):

```ts
// src/features/word-dive/strings.ts
import { defineStrings, type CopyAllow } from '@/core/copy';

export const STRINGS = {
  'lobby.title': 'Word Dive',
  'turn.done': 'Word played. Over to {partner}.',
  'turn.done.solo': 'Word played.',
  'win.1': 'Round to you. Nicely played.',
  'win.2': 'That one is yours.',
  'partnerWin': 'This one goes to {partner}.',
  'partnerWin.solo': 'This one goes to the stand-in.',
  'rules.length': 'You must use at least three letters.',
  'notice.turn.move.title': 'Your turn in Word Dive',
  'notice.turn.move.body': '{sender} played a word.',
  'feed.match': '{a} and {b} finished a match of Word Dive.',
} as const;

export const COPY_ALLOW: CopyAllow = {};      // empty for most modules
export const t = defineStrings(STRINGS);
```

In a component:

```tsx
const names = useNames();
toast(t('turn.done', { partner: names.partner }));      // solo variant is chosen when partner is null
<p>{t.any('win', undefined, { seed: matchId })}</p>     // same line on both phones for this match
```

Telling the partner and the Wake (stored strings, composed on the acting phone):

```ts
await notify.send({
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive', tag: matchId, actionable: true,
  title: t('notice.turn.move.title'),
  body: t('notice.turn.move.body', { sender: shortName(names.me) }),
  link: `/f/word-dive?m=${matchId}`,
});
await feed.post({
  kind: 'match.done', moduleId: 'word-dive', actors: 'raft',
  line: t('feed.match', { a: names.me, b: names.partner }),
});
```

Shared lines, with names and tone filled in by the hook:

```tsx
const say = useSay();
<h1>{say(`greet.${timeOfDay()}`)}</h1>                   // "Evening, Sam. The lanterns are on."
<Button>{LABEL.notNow}</Button>
<p>{plural(3, 'Shell', 'Shells')} · {dateLabel(day, 'soft')}</p>
```

A calm screen:

```tsx
<ToneScope tone="calm">
  <p>{say('calm.open')}</p>      {/* plain words, no puns */}
  {/* RewardChips, confetti and otter jokes read useTone() and render nothing here */}
</ToneScope>
```

---

## 4. Rules and mechanics

Sections 4.1 to 4.13 and 4.17 are the guide. The builder copies them, with the glossary from section 6.1, into
`src/kits/meta-voice/GUIDE.md` so the guide ships beside the code. Sections 4.14 to 4.16 are exact helper and
lint behaviour.

### 4.1 Voice pillars

1. **A host, not a coach.** The app sets the table and says what is on it. It never tells people what they
   should do, how well they did it, or what their relationship needs.
2. **Not a judge.** No grades, scores or comparisons of people. Games have scores; people do not.
3. **Not a therapist.** Supportive, hedged, plain. It never diagnoses, promises an outcome or names a condition.
4. **Warm first, witty second.** Humour is dry and small, aimed at the otters, the sea or the app itself. Never
   at either partner.
5. **Nothing is owed.** The app describes what is there. It never describes what is missing, late or undone.
6. **Quiet when it matters.** On calm screens the voice goes plain: short sentences, no jokes, no rewards.

### 4.2 The four tones

A screen has one tone. Set it with `<ToneScope>`; the default is `warm`.

| Tone | Where | Puns | "!" | Emoji | Otter lines | Reward chips |
|---|---|---|---|---|---|---|
| `warm` | home, Together tools, most screens | one a screen | one a screen | one a string | yes | yes |
| `playful` | Play, celebrations, level-ups | one a screen | one a string | one a string | yes | yes |
| `plain` | settings, privacy, permissions, purchases, export, errors, destructive confirmations | none | none | none | no | yes |
| `calm` | repair tools, hard days, calm exercises, deleting data, recovery, leaving the Raft | none | none | none | no | **no** (also no confetti, no sound stings) |

Calm also means low arousal: sentences of twelve words or fewer, no time pressure, one idea per line, and a
neutral way out on every screen ("Close", "Not now").

### 4.3 Do and don't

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

### 4.4 No-fault rules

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

### 4.5 Inclusive language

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

### 4.6 PG-13 by default

- System copy contains no profanity, no innuendo, no explicit sexual content and no graphic violence. Flirty and
  cheeky are fine.
- Text the couple writes themselves is never filtered, scored or linted. It is their space.
- A spicier tier lives in separate `strings.spicy.ts` files that load only when the `tier.spicy` mutual switch is
  active. Those files pass the same lint. Any notice that originates from spicy content is always `sealed`.

### 4.7 Not medical

- Hedge every claim: "may help", "many people find", "one thing to try", "a common approach". Never "will",
  "proven", "treats", "reduces".
- No condition names, no "symptoms", no scores for moods, people or the relationship.
- Always offer a way out: "You can stop at any point."
- One fixed line closes every hard-day and repair screen (`calm.support`): "This app can't see how you're doing
  and can't replace real support. If things feel unsafe or too heavy, a doctor, a counsellor or a local support
  line is the right next step." No phone numbers ship in the app.

### 4.8 Buttons, declines and confirmations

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

### 4.9 Empty, loading, offline and error states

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

### 4.10 Rewards and the resting state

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

### 4.11 Notifications, sealed notices and feed lines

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

### 4.12 Level-ups, milestones and otter lines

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

### 4.13 Puns, sentence case, numbers and dates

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

### 4.14 Helper behaviour (exact)

**`useNames()`** reads the two members from the platform identity hook. `me` is my trimmed display name, or
"friend" if empty. `partner` is the other member's trimmed display name, or `null` when there is no second
confirmed member or the name is empty. `raft` is the Raft's name if the platform stores one, else "the Raft".
`namesFrom` is the same logic as a pure function for tests.

**`shortName(name, max = 12)`**: the name if it fits; else its first word if that fits; else `clip(name, max)`.

**`possessive(name)`**: `name + "'s"` always ("Jess's"). Empty in, empty out.

**`fill(template, vars)`**: one left-to-right pass; inserted values are never re-scanned.

| Form | Meaning |
|---|---|
| `{name}` | the value of `vars.name`; numbers go through `num` |
| `{Name}` | the value of `vars.name` with its first letter upper-cased |
| `{n\|one\|many}` | the word `one` if `vars.n === 1` or `-1`, else `many`; prints no number |
| `{their}`, `{them}`, `{theirs}`, `{themself}` | default to those words when not supplied |

A placeholder with no value (missing, `null`, `undefined` or `''`): in dev and test, throw
`CopyError('missing {name} in "<template>"')`; in production, insert nothing, then tidy (collapse double
spaces, remove a space before `. , ! ? :`, trim). Literal braces are not supported in copy.

Vectors: `fill('{n} {n|thing is|things are} waiting to sail.', { n: 1 })` → "1 thing is waiting to sail." ·
with `n: 3` → "3 things are waiting to sail." · `fill('{Raft} has two now.', { raft: 'the Raft' })` →
"The Raft has two now."

**`num(n)`**: integers with a comma every three digits (`1250` → "1,250"); non-integers rounded to one decimal
with a trailing ".0" dropped (`2.5` → "2.5", `3.04` → "3"); negatives use "−" (U+2212). Fixed format, no `Intl`.

**`plural(n, one, many)`** → `num(n) + ' ' + pluralWord(n, one, many)`. Singular only when `|n| === 1`.
`plural(0, 'Shell', 'Shells')` → "0 Shells".

**`joinList(items, { max })`**: trims items and drops empty ones. 0 → "" · 1 → "a" · 2 → "a and b" · 3 or more
→ "a, b and c" (no comma before "and"). With `max` and more items than `max`: the first `max` items, then
"and N more": `joinList(['a','b','c','d','e'], { max: 3 })` → "a, b, c and 2 more".

**`clip(text, max)`**: counts code points. If the text fits, return it. Else take the first `max − 1` code
points; if the next code point is not whitespace and the slice has a space at index ≥ `floor(max × 0.6)`, cut
back to the last such space; strip trailing whitespace and `, ; : . -`; append "…".
`clip('Fetching it from the Raft', 12)` → "Fetching it…" · `clip('Untangling the kelp', 12)` → "Untangling…".

**`cap(text)`**: upper-cases the first letter; leaves the rest alone.

**`pick(variants, seed)`**: throws on an empty list. Index = `fnv1a(seed) % variants.length`, where

```ts
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
```

Vectors: `fnv1a('')` = 2166136261 · `fnv1a('a')` = 3826002220 · `fnv1a('foobar')` = 3214735720 ·
`pick(['a','b','c','d'], 'greet.morning|2026-03-14')` → "c".

**`say(key, vars, opts)`**: a bank entry is `string | string[] | { text; solo?; calm? }` where each of `text`,
`solo`, `calm` is a string or a list of variants.

1. Choose the family. `solo` also applies when the caller passes `partner: null` explicitly (as `useSay` does) and the
   entry has a `solo`, even if the text has no `{partner}`: "Things you two do" is wrong for one. If `opts.tone` is `'calm'` or `'plain'`, or the device pref `voice.plainWords` is on, and
   the entry has `calm`, use `calm`. Else if the `text` family contains `{partner}` and `vars.partner` has no
   value, use `solo`. Else use `text`.
2. If the family is a list, `pick(family, opts.seed ?? key + '|' + deviceDay())`. `deviceDay()` is the device's
   local date as `YYYY-MM-DD` after subtracting four hours, to match the 04:00 day rollover.
3. `fill` the chosen template with `vars`.

`useSay()` returns the same function with `me`, `partner` and `raft` from `useNames()` merged under the
caller's `vars`, and `tone` from `useTone()` unless the caller passes one.

**`defineStrings(STRINGS)`** returns `t`. `t(key, vars, opts)`: if the string contains `{partner}`,
`vars.partner` has no value and `key + '.solo'` exists, use that; then `fill`. `t.any(prefix, …)`: collect
`prefix.1`, `prefix.2`, … while they exist (or `prefix.solo.1`, … under the same solo condition, falling back
to `prefix.solo`), then `pick` with `opts.seed ?? prefix + '|' + deviceDay()`, then `fill`. An unknown key or an
empty group throws in dev and returns "" in production.

**`timeOfDay(d = new Date())`**, by device local time: `morning` 04:00–11:59 · `midday` 12:00–16:59 ·
`evening` 17:00–21:29 · `late` 21:30–03:59.

**`dateLabel(d, style = 'soft', now = new Date())`**. A `DayKey` is read as that calendar date and compared with
`deviceDay(now)`. A `Date` is read as its own local calendar date and compared with `now`'s local calendar
date. Let `diff` be the whole-day difference. Day and month names are the kit's own English arrays. Month goes
first when the device locale is `en-US`, `en-CA` or `en-PH`; otherwise day first. The year is added only when
it differs from `now`'s year.

| Style | Rule | Day first | Month first |
|---|---|---|---|
| `soft` | 0 "today" · +1 "tomorrow" · −1 "yesterday" · +2 to +6 the weekday · −2 to −6 "last " + weekday · else day and full month | "18 March" · "2 January 2027" | "March 18" · "January 2, 2027" |
| `short` | short weekday, day, short month; with a year the weekday is dropped | "Sat 14 Mar" · "2 Jan 2027" | "Sat, Mar 14" · "Jan 2, 2027" |
| `long` | full weekday, day, full month | "Saturday 14 March" · "Saturday 2 January 2027" | "Saturday, March 14" · "Saturday, January 2, 2027" |

Vectors with `now` = Wednesday 11 March 2026, day first, `soft`: `2026-03-11` "today" · `2026-03-12`
"tomorrow" · `2026-03-10` "yesterday" · `2026-03-14` "Saturday" · `2026-03-17` "Tuesday" · `2026-03-18`
"18 March" · `2026-03-08` "last Sunday" · `2026-03-04` "4 March" · `2027-01-02` "2 January 2027".

**`timeLabel(d)`**: 12-hour devices (hour cycle `h11` or `h12` from
`Intl.DateTimeFormat().resolvedOptions()`) → "6:30 pm", and "6 pm" on the hour; 24-hour devices → "18:30".

**`whenLabel(at, now)`** never returns a duration in numbers:

| Case | Output |
|---|---|
| `at ≤ now` | "now" |
| same calendar day, under 45 minutes away | "in a little while" |
| same calendar day | "around " + `timeLabel` of `at` rounded to the nearest 30 minutes |
| `at` is before 04:00 on the next calendar day and under 8 hours away | "later tonight" |
| next calendar day | "tomorrow " + "morning" (04:00–11:59), "afternoon" (12:00–16:59), "evening" (17:00–21:29) or "night" (the rest) |
| otherwise | `dateLabel(at, 'soft', now)` |

**`ToneScope` / `useTone`**: a React context. Nested scopes: the innermost wins, except that nothing inside a
`calm` scope can leave it. Other kits read it: `RewardChips`, `LevelUpCeremony` and `KeystoneToastHost` render
nothing under `calm`; the UI kit turns off confetti and sound stings under `calm`.

### 4.15 `lintCopy` (exact)

For each `[key, raw]`:

1. **Normalise.** NFKC; curly quotes to straight; "…" to "..."; collapse whitespace; trim. If `opts.names` is
   given, replace each name (two or more characters, whole word, exact case) with `{p}`. Replace `{partner}`,
   `{sender}`, `{name}`, `{a}`, `{b}`, `{winner}`, `{actor}`, `{actors}` with `{p}` and `{otter}`, `{otterName}` with `{o}`. Keep this
   as `t`; `low = t.toLowerCase()`.
2. **Reassurance strip.** For `guilt`, `streak-shame` and `countdown` only, blank out matches of
   `\b(never|nothing|doesn't|won't) (ever )?(expires?|runs? out|resets?|decays?|breaks?|is lost|are lost|gets? lost|goes? away)\b|\bno (timers?|countdowns?|deadlines?|streaks?)\b`
   so that "Paths never expire. Nothing resets." passes.
3. **Nudge mode** is on when `opts.nudge` is true or the key has a segment `notice`, `push`, `nudge` or
   `digest`.
4. Test every pattern below against `low` (or the stripped text). Report at most **one issue per key per
   rule**; `excerpt` is the matched text, at most 60 characters.
5. Sort by key, then by the order of `CopyRule`.

Patterns (JavaScript regular expression sources, `u` flag, applied to lower-cased text; `P` is `\{p\}`):

```ts
const P = '\\{p\\}';
const GIFT = 'left|sent|made|wrote|added|played|finished|started|picked|saved|drew|shared|answered|opened|' +
  'chose|tucked|gave|wrapped|found|pinned|planned|took|moved|sealed|replied|invited|waved|chirped|cooed|' +
  'chuckled|whistled|ticked|built|planted|cleared|joined|set|named|dressed|decorated|rolled|dealt|solved|' +
  'hid|guessed|cheered|reacted|sketched|packed|returned|completed|placed|scored|landed|launched|squeezed|' +
  'held|updated|booked|logged|voted|suggested';

export const RULES: Record<Exclude<CopyRule, 'shouting'>, string[]> = {
  guilt: [
    `\\byou (still )?(haven't|have not|havent|didn't|did not|didnt|never|forgot|missed|skipped|ignored|neglected|abandoned)\\b`,
    `\\b(don't|do not|dont) (forget|miss)\\b`,
    /* G3, skipped for keys with a 'rules' or 'howto' segment */
    `\\byou (really )?(should|need to|must|have to|ought to)\\b|\\byou're supposed to\\b`,
    `(\\b(we|i|it|they|everyone|otters?|the cove|the raft)|\\{o\\}) (really |already |all )?miss(es|ed)? you\\b|\\bmissing you already\\b`,
    `\\b(is|are|was|were|looks?|feels?|seems?|getting|got) (so |very |really |a bit |a little )?(sad|lonely|hungry|starving|neglected|abandoned|upset|disappointed|heartbroken|worried)\\b`,
    `\\b(sulk\\w*|starv\\w*|neglect\\w*|disappoint\\w*|let(ting)? (them|${P}|us|me|your otter) down)\\b`,
    `\\bwhere (have|did) you (been|go)\\b|\\blong time no see\\b|\\bfinally back\\b|\\bback at last\\b|\\bit's been (a while|too long|ages)\\b|\\bwe thought you\\b`,
    `\\b(shame on|guilty|lazy|slacking|falling behind|behind on|you owe|overdue|failed to)\\b`,
    `\\byou('ll| will| could| might) lose\\b|\\babout to lose\\b|\\bdon't lose\\b|\\byou (lose|lost|failed)\\b|\\bbefore it's too late\\b`,
  ],
  'blame-partner': [
    `${P}('s| is| has)? (still |just )?(hasn't|has not|hasnt|haven't|didn't|did not|didnt|never|forgot|won't|will not|isn't|is not|refused|ignored|missed|skipped|declined|rejected|ghosted)\\b`,
    `${P} (is|are|was) (still |always |already )?(waiting|behind|late|slow|away again|too busy|busy|ignoring|holding)\\b`,
    `\\bwaiting (on|for) ${P}|\\bstill waiting\\b|\\bblocked (by|until)\\b`,
    `\\b(until|once|when|whenever|after|as soon as) ${P} (answers|plays|joins|finishes|responds|replies|moves|does|gets|catches|shows|bothers|wakes)\\b`,
    `\\b(because of|blame|depends on|up to|needs?) ${P}\\b|${P}'s fault\\b`,
    `\\b(more|less|fewer|better|worse|faster|slower|further|ahead) (than|of) ${P}|${P} did (more|less|fewer)\\b`,
    `\\b(beat|crushed|destroyed|defeated|thrashed|schooled) ${P}|${P} (lost|failed|gave up|quit|resigned|forfeited)\\b`,
    `\\b(remind|tell|ask|get|make|push|poke) ${P} to\\b|\\bhurry ${P}`,
  ],
  'streak-shame': [
    `\\b(lose|lost|losing|broke|broken|break|breaking|reset|ended|end|over|gone|at risk|in danger|save|keep|protect|rescue|repair|restore|about to)\\b[^.]{0,30}\\bstreak`,
    `\\bstreak\\b[^.]{0,30}\\b(lost|broken|broke|reset|ended|ends|over|gone|at risk|in danger|expires?|alive|going|dies?|died)\\b`,
    `\\b(back to|start(ing|ed)? (again )?(from|at)) (zero|0|day (one|1)|square one|scratch)\\b|\\bstart(ing)? over\\b|\\bbreak the chain\\b|\\bdon't break\\b`,
    `\\bmissed (a|one|\\d+|several|some) days?\\b|\\bmissed yesterday\\b|\\bdays? missed\\b|\\b\\d+ days? (since|without|away|gone)\\b|\\b(it's|it has|its) been \\d+ days?\\b|\\bhaven't [^.]{0,30} in \\d+ days?\\b`,
    `\\byou (were|had been) on a roll\\b|\\b(perfect )?(week|month|record|run) (lost|ruined|broken)\\b|\\b(only|just) \\d ?(of|out of|/) ?7\\b`,
  ],
  gendered: [
    `\\b(husband|wife|wives|hubby|wifey|boyfriend|girlfriend|bf|gf|fianc[eé]e?|bride|groom|spouse|newlyweds?|mrs?\\.?|sir|madam|ma'am|ladies|lady|gentlem[ae]n|mankind|manpower|man up|his and hers)\\b`,
    `\\b(he|she|him|her|his|hers|himself|herself|he's|she's|he'll|she'll|he'd|she'd)\\b`,
    `\\b(guys|dudes?|bros?)\\b`,
    `[\\u{1F46B}-\\u{1F46D}\\u{1F491}\\u{1F48F}\\u{1F935}\\u{1F470}\\u{1F478}\\u{1F934}]`,
  ],
  clinical: [
    `\\b(diagnos\\w+|disorders?|symptoms?|prescri\\w+|medication|dosage|clinical\\w*|therapy|therapeutic|therapists?|mental illness|relapse|trauma\\w*|narcissis\\w+|codependen\\w+|attachment styles?|love languages?|adhd|ocd|ptsd|bipolar)\\b`,
    `\\b(proven|scientifically|guaranteed?|studies show|research (shows|proves)|science says|experts (say|agree)|doctors? recommends?)\\b`,
    `\\b(will|can) (fix|save|cure|repair|heal) your (relationship|marriage|anxiety|stress|mood|sleep)\\b|\\b(treats?|cures?|reduces?|lowers?|eliminates?|relieves?|boosts?) (your )?(anxiety|stress|depression|insomnia|cortisol|blood pressure|serotonin|dopamine)\\b`,
    `\\b(relationship|compatibility|communication|intimacy|love) (score|grade|rating|health|quiz result)\\b|\\b\\d{1,3} ?% ?(compatible|match|in sync)\\b`,
  ],
  countdown: [
    `\\b\\d{1,2}:\\d{2}(:\\d{2})? ?(left|remaining|to go)\\b|\\b(ends?|expires?|closes?|disappears?|vanishes|resets?) in\\b|\\bin \\d{1,2}:\\d{2}:\\d{2}\\b`,
    `\\b(only |just )?\\d+ ?(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?|days?) (left|remaining|to go)\\b`,
    `\\b(last chance|hurry|act now|limited time|today only|while (it|stocks?|supplies) lasts?|before (it's|it is|they're|they are) gone|running out|ends (soon|today|tonight|tomorrow)|expir\\w+|time is running|miss out|final (hours?|days?))\\b`,
  ],
  confirmshame: [
    `^(no|nah|nope)[,.!]? (thanks?[,.!]? )?(i|i'm|i'd|i'll|we|we'd|we'll)\\b`,
    `^i (don't|do not|dont) (want|care|like|need|love)\\b|^i('d| would) rather (not|be|stay|miss)\\b|^i (hate|give up|prefer (being|to be|to stay))\\b|^(maybe|skip),? (and|i'll) (miss|lose)\\b`,
    `\\bare you sure you (don't|do not) (want|love|care)\\b`,
  ],
  surveillance: [
    `\\blast (seen|active|online)\\b|\\b(active|online|seen|here) \\d+ ?(s|m|min|mins|minutes?|h|hrs?|hours?|days?) ago\\b|\\b(was|were) (online|active|here) (at|until|for)\\b`,
    `\\b(read|seen|opened|viewed) (at|on) \\d|\\b(has |have )?(read|seen|viewed) your\\b|\\bread receipts?\\b|\\bseen by\\b|${P} (has )?(read|saw|viewed|seen) `,
    `\\b(track|monitor|watch|spy on|check up on|keep tabs on|keep an eye on)\\w* (${P}|your partner's|their (activity|location|time|phone))|\\bactivity log\\b|\\bscreen time\\b|\\blocation\\b|\\bwhereabouts\\b|\\bwhere ${P} is\\b`,
    `${P} (spent|was on|has been on|used|played for) (\\w+ )?\\d+ ?(m|min|mins|minutes?|h|hrs?|hours?)\\b|\\bsee (what|when|where|how (long|often|much)) ${P}|${P}'s (activity|history|usage|last)\\b|\\btime spent\\b`,
  ],
};
```

Extra checks:

- **`confirmshame` on buttons.** For keys with a `btn` segment, also flag
  `\b(miss out|lose|sad|boring|lonely|alone|sorry|regret|worse|give up)\b`.
- **`shouting`** runs on the text before lower-casing, with placeholders removed. Split into words on
  non-letters. Flag when: a word of four or more letters is all upper-case and not in `ACRONYMS` (initially
  `['RSVP']`); or two all-caps words of two or more letters appear in a row; or the text contains "!!", "?!" or
  "!?"; or it has more than one "!"; or nudge mode is on and it has any "!".
- **Nudge mode, `guilt`.** Flag an accounting question: `^(did you|have you|haven't you|why (haven't|didn't) you|are you still)\b`.
- **Nudge mode, `blame-partner` allow-list.** For every `{p}` in `low`, with `before` and `after` the text
  around it, the token is accepted when any of these holds, and is otherwise an issue:
  1. `before` ends with `from `, `with `, `for `, `by `, `and `, `to ` or `& `;
  2. `after` is empty, or is `'s`, or is one closing `.` or `,`, or starts with `: ` (a chat prefix);
  3. `after` matches `^ (just |also )?(GIFT)\b`;
  4. `after` starts with ` and {p}` (two names; the second is checked like the first, so rule 1 does not accept an
     `and ` that itself follows a `{p}`, unless that first name was accepted by rule 1);
  5. `after` starts with `'s ` and a word (a possessive; the patterns above still apply).

**Allow entries.** A module may export `COPY_ALLOW` to accept a named rule on a named key with a reason of ten
or more characters. The shared test fails on an entry with no reason, on an entry that no longer matches
anything, and on any allow entry for `guilt`, `blame-partner`, `streak-shame`, `confirmshame` or `surveillance`
on a key in nudge mode. Those five can never be waived in a notification. A key ending in `.*` covers a group
(`'got.*'`); the longest match wins. `lintStrings(strings, allow?, opts?)` runs both lints with the exceptions applied and
returns printable lines (`[]` is clean); a module's own unit test may call it directly.

**Unit cases (all must pass; verified against the patterns above).** `→` lists the exact rules returned.

| # | Key | String | Opts | → |
|---|---|---|---|---|
| 1 | `home.a` | You haven't answered today's question | | guilt |
| 2 | `home.b` | Don't forget your goals | | guilt |
| 3 | `pet.c` | {otter} misses you | | guilt |
| 4 | `pet.d` | Your otter is hungry | | guilt |
| 5 | `tip.e` | You should talk more | | guilt |
| 6 | `rules.suit` | You must follow suit | | none |
| 7 | `home.tip` | You must follow suit | | guilt |
| 8 | `shop.f` | You'll lose your progress | | guilt |
| 9 | `game.g` | You lost this round | | guilt |
| 10 | `back.h` | Long time no see | | guilt |
| 11 | `q.i` | {partner} hasn't answered yet | | blame-partner |
| 12 | `q.j` | {partner} is waiting for you | | blame-partner |
| 13 | `q.k` | Waiting on {partner} | | blame-partner |
| 14 | `q.l` | Opens when {partner} answers | | blame-partner |
| 15 | `w.m` | You did more than {partner} this week | | blame-partner |
| 16 | `w.n` | Sam forgot to play | names Sam, Alex | blame-partner |
| 17 | `w.o` | Remind {partner} to play | | blame-partner |
| 18 | `feed.p` | {a} beat {b} at Four in a Row. | | blame-partner |
| 19 | `x.q` | {sender} is online now | nudge | blame-partner |
| 20 | `notice.app.bad.title` | {sender} is aboard | | blame-partner |
| 21 | `notice.app.joined.title` | {sender} joined the Raft | | none |
| 22 | `notice.partner.gift.title` | {sender} left you a bottle | | none |
| 23 | `notice.partner.note.title` | A note from {sender} | | none |
| 24 | `notice.turn.title` | Your turn in Word Dive | | none |
| 25 | `notice.turn.body` | {sender} made a move. | | none |
| 26 | `notice.turn.x` | Sam's move is in. | names Sam | none |
| 27 | `notice.turn.y` | Your turn! | | shouting |
| 28 | `notice.app.z` | Did you see the new question? | | guilt |
| 29 | `s.a` | You lost your streak | | guilt, streak-shame |
| 30 | `s.b` | Don't break the chain | | streak-shame |
| 31 | `s.c` | Back to day one | | streak-shame |
| 32 | `s.d` | Keep your streak alive | | streak-shame |
| 33 | `s.e` | It's been 5 days | | streak-shame |
| 34 | `s.f` | Only 3 of 7 this week | | streak-shame |
| 35 | `g.a` | Tell your wife something kind | | gendered |
| 36 | `g.b` | He will love this | | gendered |
| 37 | `g.c` | Hey guys | | gendered |
| 38 | `g.d` | Bring the other otter over there | | none |
| 39 | `c.a` | This treats anxiety | | clinical |
| 40 | `c.b` | Clinically proven to help | | clinical |
| 41 | `c.c` | Your relationship score went up | | clinical |
| 42 | `c.d` | My treat | | none |
| 43 | `t.a` | Ends in 02:14:09 | | countdown |
| 44 | `t.b` | Only 3 hours left | | countdown |
| 45 | `t.c` | Last chance to claim | | countdown |
| 46 | `t.d` | Offer expires tonight | | countdown |
| 47 | `t.e` | 12 days until the trip | | none |
| 48 | `t.f` | Paths never expire. Nothing resets. | | none |
| 49 | `t.g` | Back around 6:30 pm | | none |
| 50 | `h.a` | YOUR TURN NOW | | shouting |
| 51 | `h.b` | Wow!! | | shouting |
| 52 | `h.c` | 3, 2, 1, GO! | | none |
| 53 | `h.d` | PG-13 by default | | none |
| 54 | `btn.decline` | No thanks, I don't like fun | | confirmshame |
| 55 | `f.b` | I don't want to stay close | | confirmshame |
| 56 | `btn.skip` | Skip and miss out | | countdown, confirmshame |
| 57 | `btn.no` | Not now | | none |
| 58 | `v.a` | Last seen 3 hours ago | | surveillance |
| 59 | `v.b` | {partner} read your note at 9:14 | | surveillance |
| 60 | `v.c` | See what {partner} has been doing | | surveillance |
| 61 | `v.d` | Alex spent 40 minutes in Word Dive | names Sam, Alex | surveillance |
| 62 | `ok.a` | A new question washed up | | none |
| 63 | `ok.b` | Waiting for you | | none |
| 64 | `ok.c` | Resting until morning | | none |
| 65 | `ok.d` | The king is in check | | none |
| 66 | `ok.e` | Saved for when {partner} surfaces. | | none |
| 67 | `feed.g` | {a} and {b} finished a match of Sea Battle. | | none |
| 68 | `ok.h` | Half a pair. The Pearl lands when you've both done one. | | none |
| 69 | `ok.i` | {otter} is napping on the dock. | | none |
| 70 | `ok.j` | Shells are resting until morning. Everything still works. | | none |

### 4.16 `lintShape` (exact)

Key grammar: dot-separated segments. Reserved segments and suffixes:

| Segment or suffix | Meaning |
|---|---|
| `notice`, `push`, `nudge`, `digest` | nudge mode; stored string |
| `notice.<partner\|turn\|app>.<kind>.<title\|body>` | the shape of a notice key |
| `feed`, `card` | stored string read by both partners |
| `toast`, `btn`, `chip`, `tab`, `empty`, `error`, `loading`, `offline`, `confirm`, `calm` | pattern families |
| `rules`, `howto` | game rules text (exempt from the obligation pattern) |
| final `.solo` | the no-partner variant of the sibling key |
| final `.1` … `.9` | a variant group for `t.any` |
| final `.aria` | screen-reader text (no length limit) |

| Rule | Fails when |
|---|---|
| `too-long` | measured length exceeds the limit for the first matching row: `notice.partner.*.title` 40, `.body` 110 · `notice.turn.*.title` 32, `.body` 80 · other `notice`/`push`/`digest` `.title` 36, `.body` 100 · `toast.*.title` 28 · other `toast.*` 60 · `feed.*` 80 · `btn.*` 18 · `chip.*` 22 · `tab.*` 10 · `empty.*.body` 90 · any other key ending `.title` 36. Length is in code points after replacing placeholders with budgets: person placeholders and `{me}` 12 · `{otter}` 10 · `{n}`, `{count}` 3 · `{game}`, `{feature}`, `{list}`, `{album}`, `{title}`, `{thing}` 16 · an inline plural its longer form · any other 8 |
| `placeholder` | unbalanced braces; a name not matching `^[A-Za-z][A-Za-z0-9]*$`; an inline plural without exactly two forms; a subject pronoun placeholder (`{they}`, `{he}`, `{she}`) |
| `solo-missing` | the string contains `{partner}`, the key has no `notice`, `push` or `digest` segment, and none of `key.solo`, `prefix.solo`, `prefix.solo.1` exists (where `prefix` is the key without a numeric suffix) |
| `calm-tone` | a key with a `calm` segment contains "!", an emoji, an all-caps word, or `\b(shells?\|pearls?\|bond\|reward\|bonus\|prize\|level up\|confetti\|streak)\b`; or a key with a `confirm`, `error`, `settings`, `privacy`, `export` or `recovery` segment contains "!" or an emoji |
| `stored-pov` | a key with a `feed` or `card` segment contains `you`, `your`, `yours` or `yourself` not followed by " two" or " both"; or a key with a `feed`, `card`, `notice`, `push` or `digest` segment contains `today`, `tomorrow`, `yesterday`, `tonight`, `this morning`, `this afternoon`, `this evening` or `last night` |
| `glossary` | a `strict` glossary term appears in the wrong case (section 6.1): lower-case `shell(s)`, `pearl(s)`, `bond level`, `paw hold`, `tide chart`, `tide goal`, `together days`, `raft day`, `tide report`, `bottle post`, `lantern coast`, `keystone(s)`, or `the raft`, `the cove`, `the wake`, `the float`, `the compass`, `the locker`, `the logbook`, `the almanac`; or a lower-case term capitalised away from the start of a sentence: `Tide Code`, `Boarding Pass`, `Quiet Tide`, `Welcome Basket`, `Ashore` |

Unit cases for `lintShape` (at least twelve): a 41-character partner title fails and a 40-character one passes;
`{partner}` with and without a `.solo` sibling; `{they}` fails; "Nice work!" under `calm.` fails; "+5 Shells"
under `calm.` fails; `feed.x` "You left a bottle." fails and "You two held paws." passes; `notice.app.x.title`
"Today's bottle" fails; "5 shells" fails and "5 Shells" passes; "Enter your Tide Code" fails and "Tide code
copied." passes; `'{n|one}'` fails.

### 4.17 Before and after rewrites (fifteen; ten are required)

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

---

## 5. Data model

**Synced documents:** none. **Private documents:** none. **Compare-and-set writes:** none. **Channel traffic:**
none. The kit is stateless and deterministic.

**Device preference** (via `@/core/prefs`, not synced, not visible to the partner):

```ts
// key 'voice.plainWords': boolean, default false
// When true: say() prefers a line's `calm` family, and TERM-aware components show GlossaryEntry.plain.
export const PLAIN_WORDS_PREF = 'voice.plainWords';
export function usePlainWords(): [boolean, (on: boolean) => void];
```

**In-code data shapes:**

```ts
type Family = string | readonly string[];
type Entry = Family | { text: Family; solo?: Family; calm?: Family };
export const BANK = { /* about 150 entries, section 6.2 */ } as const satisfies Record<string, Entry>;

export type TermId =
  | 'raft' | 'partner' | 'otter' | 'cove' | 'shells' | 'pearls' | 'bond'
  | 'float' | 'compass' | 'wake' | 'bottlePost' | 'bottle' | 'dailyBottle' | 'waiting'
  | 'togetherDays' | 'tideChart' | 'pawHold' | 'tideGoal' | 'ashore' | 'quietTide' | 'tuckedIn'
  | 'tideCode' | 'boardingPass' | 'raftKey' | 'crates' | 'basket' | 'locker' | 'logbook' | 'keystones'
  | 'almanac' | 'smallTides' | 'raftDay' | 'tideReport' | 'lanternCoast'
  | 'chirp' | 'coo' | 'chuckle' | 'whistle' | 'atSea' | 'resting';
```

**Per-module convention (every domain):** `strings.ts` exports `STRINGS` (a flat `as const` record following
the key grammar in 4.16), optionally `COPY_ALLOW`, and `t = defineStrings(STRINGS)`. Optional
`strings.spicy.ts` follows the same shape. Long-form content (questions, stories, word lists) lives in the
module's content files, not in `strings.ts`, and is reviewed against the guide by hand.

---

## 6. Content needed

### 6.1 Glossary (ships as `GLOSSARY`, `TERM` and the table in `GUIDE.md`)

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

### 6.2 Shared line bank (`BANK`)

About 150 entries (at least 150, at most 180), each one or more variants. Every line is original, passes
`lintCopy` and `lintShape`, and follows the key grammar. Quantity by family, with examples (all verified against
the lint). The builder writes the rest in the same register.

| Family | Keys | Variants | Notes |
|---|---|---|---|
| `greet.morning`, `.midday`, `.evening`, `.late` | 4 | 4 each | uses `{me}`; no partner, no data claims |
| `tucked` | 1 | 10 | end-of-day lines |
| `empty.<place>.title` / `.body` | 14 | 1 each | inbox, waiting, feed, search, matches, keepsakes, generic |
| `loading` | 1 (+ calm) | 7 + 1 | all end in "…" |
| `offline.*` | 8 | 1 each | chip, saved, needs, back, queue, live |
| `error.*` | 10 | 1 each | generic, send, load, conflict, photo, code, full, storage |
| `toast.*` | 16 | 1 to 3 | saved, sent, sentFor, undone, copied, added, removed, deleted, gift, turn, both, firstTry, shared, private |
| `reward.*` | 9 | 1 each | chips, resting, pair, spent |
| `level.*`, `milestone.*` | 16 | titles 1, lines 4 to 6 | |
| `notice.*` | 16 | 1 each | sealed, turn, bundle, reveal, gift, note, touch, bottle, voyage, report, quiet, joined |
| `feed.*` | 12 | 1 each | templates for common moments |
| `otter.idle`, `otter.both`, `otter.back` | 3 | 10, 3, 3 | narrated, present tense |
| `solo.*` | 8 | 1 each | solo float |
| `confirm.*` | 8 | 1 each | plain tone |
| `calm.*` | 8 | 1 each | calm tone |
| `explain.shells`, `.pearls`, `.bond` | 3 | 1 each | fixed wording |

Examples:

```ts
'greet.morning': [
  "Morning, {me}. The water's calm.",
  'Up with the tide, {me}.',
  'Morning, {me}. Nothing urgent. There never is.',
],
'greet.midday': ['Hello, {me}. Fine day for floating.', "Afternoon, {me}. The Cove's ticking along nicely."],
'greet.evening': ['Evening, {me}. The lanterns are on.', 'Evening, {me}. The day can put its feet up.'],
'greet.late': ["Still up, {me}? The otters won't tell.", "Late one, {me}. The water's quiet."],

'tucked': [
  'All tucked in. See you when the tide turns.',
  "That's the day, nicely folded.",
  'All tucked in. Everything still works, and nothing more is asked.',
  'Day done. The otters have the watch.',
  'Tucked in. Tomorrow can wait its turn.',
],

'empty.inbox.title': 'Bottles land here',
'empty.inbox.body': 'Notes, turns and small surprises wash up on this shelf.',
'empty.waiting.title': 'Clear water',
'empty.waiting.body': 'When something needs a tap, it shows up here.',
'empty.feed.title': 'The Wake starts here',
'empty.feed.body': {
  text: 'Things you two do leave a trail. One small thing starts it.',
  solo: 'Things you do on the Raft leave a trail. One small thing starts it.',
},
'empty.search.title': 'Try another word',
'empty.search.body': 'Search looks at names and tags, so shorter usually works.',
'empty.matches.title': 'A fresh table',
'empty.matches.body': 'Start a game and it will keep your place here.',

'loading': {
  text: ['Paddling over…', 'Fetching it from the Raft…', 'Untangling the kelp…', 'Shaking off the water…'],
  calm: 'One moment…',
},

'offline.chip': 'At sea',
'offline.saved': "Saved here. It will sail when you're back in range.",
'offline.needs': 'This one needs the Raft. It will be here when the signal is.',
'offline.back': "Back in range. Everything's caught up.",
'offline.queue': '{n} {n|thing is|things are} waiting to sail.',
'offline.live': {
  text: 'Live play needs you both here. Set it up and {partner} can join from the inbox.',
  solo: 'Live play needs two. You can still set the table.',
},

'error.generic': "That didn't work this time. Nothing was lost.",
'error.send': "That didn't reach the Raft. It's saved here and will try again.",
'error.load': "This didn't load. Pull down to try again.",
'error.conflict': "You both moved at once. Here's the latest.",
'error.photo': 'That photo is a bit big for the Raft. A smaller one will fit.',
'error.code': "That code doesn't match a Raft. Check the six characters and try again.",
'error.full': 'This Raft already has two aboard.',

'toast.saved': { text: ['Saved.', 'Tucked away.'], calm: 'Saved.' },
'toast.sentFor': { text: 'Saved for when {partner} surfaces.', solo: 'Saved for later.' },
'toast.deleted': { text: 'Deleted for both of you.', solo: 'Deleted.' },
'toast.gift': { text: 'Wrapped and on its way to {partner}.', solo: 'Wrapped and saved for later.' },
'toast.turn': { text: 'Move made. Over to {partner}.', solo: 'Move made.' },
'toast.both': 'You both did that today. A Pearl for the Raft.',
'toast.firstTry': 'First go at {feature}. Nice.',
'toast.private': { text: "Just for you. {partner} can't see this.", solo: 'Just for you.' },

'reward.shells': '+{n} {n|Shell|Shells}',
'reward.pearls': '+{n} {n|Pearl|Pearls}',
'reward.bond': '+{n} Bond',
'reward.resting.chip': 'Resting until morning',
'reward.resting.body': "You've gathered plenty today. Shells start again in the morning, and everything still works.",
'reward.pair.half': "Half a pair. The Pearl lands when you've both done one.",
'reward.pair.done': 'Pair complete. +1 Pearl for the Raft.',
'reward.spent': 'Spent {n} {n|Shell|Shells}. Undo is here for 10 minutes.',

'level.title': 'Bond level {n}',
'level.line': [
  'The Raft rides a little higher.',
  'You two keep building something good.',
  'Another knot in the rope. A good one.',
  'More room on the Raft, somehow.',
],
'level.opened': 'New on the Raft: {thing}.',
'milestone.days.title': '{n} Together Days',
'milestone.days.line': '{n} days you both showed up. Not in a row. Just yours.',
'milestone.keystone': 'Keystone set: {title}',
'milestone.raftDay': 'Raft Day. {n} {n|month|months} afloat.',

'notice.turn.move.title': 'Your turn in {game}',
'notice.turn.move.body': '{sender} made a move.',
'notice.turn.bundle.title': '{n} things waiting on the Raft',
'notice.turn.reveal.title': 'Both answers are in',
'notice.turn.reveal.body': 'Open them together or on your own.',
'notice.partner.gift.title': '{sender} left you something',
'notice.partner.note.title': 'A note from {sender}',
'notice.partner.touch.title': '{sender} sent a {touch}',
'notice.app.bottle.title': 'The daily bottle',
'notice.app.voyage.title': 'The otters are back',
'notice.app.voyage.body': 'They brought a story and a find.',
'notice.app.report.title': 'A new Tide Report',
'notice.app.quiet.title': 'The Cove is here whenever you like',
'notice.app.quiet.body': 'No rush. Everything is as you left it.',
'notice.app.joined.title': '{sender} joined the Raft',
'notice.app.joined.body': 'Your Raft has two now. 5 Pearls to start you off.',

'feed.bothIn': 'We both showed up. That makes {n} Together Days.',
'feed.bottle': '{name} left a bottle.',
'feed.match': '{a} and {b} finished a match of {game}.',
'feed.coop': 'We cleared level {n} of {game} together.',
'feed.level': 'We reached Bond level {n}.',
'feed.list': '{name} ticked off the last thing on {list}.',
'feed.pawHold': 'We held paws.',
'feed.firstTry': '{name} tried {feature} for the first time.',
'feed.photos': '{name} added {n} {n|photo|photos} to {album}.',
'feed.question': 'We answered a question.',

'otter.idle': [
  '{otter} is napping on the dock.',
  '{otter} is cracking something open on {their} belly.',
  '{otter} found a good pebble and keeps showing it off.',
  '{otter} is floating on {their} back, entirely unbothered.',
  '{otter} is grooming with great seriousness.',
  '{otter} tidied the Cove. Sort of.',
  '{otter} waved at a passing gull.',
],
'otter.both': ['Both otters are holding paws. Standard procedure.'],
'otter.back': ['{otter} had a long nap and is up now.'],

'solo.invite.chip': 'Room for one more',
'solo.invite.body': 'Your tide code is ready whenever your person is.',
'solo.saved': 'Saved for when your Raft has two.',
'solo.play': 'Play a stand-in for now. The table keeps.',
'solo.pearls': 'Pearls arrive with your person. Shells are yours already.',
'solo.basket': 'Leave something in the welcome basket for them to find.',

'confirm.delete.title': 'Delete this for both of you?',
'confirm.delete.body': "It leaves both phones. This can't be undone.",
'confirm.leave.title': 'Leave this screen?',
'confirm.leave.body': "What you've typed won't be saved.",
'confirm.spend.title': 'Spend {n} {n|Pearl|Pearls} from the purse?',

'calm.open': 'Take your time. Nothing here is scored, and nothing is shared unless you choose.',
'calm.private': 'Only you can see this.',
'calm.stop': 'You can stop at any point.',
'calm.done': "That's saved.",
'calm.pause': 'Paused. It will be here.',
'calm.hardDay': 'Rough days happen. The Raft asks nothing of you today.',
'calm.support': "This app can't see how you're doing and can't replace real support. If things feel unsafe or too heavy, a doctor, a counsellor or a local support line is the right next step.",

'explain.shells': 'Shells come from anything either of you does.',
'explain.pearls': 'Pearls come from things you both do.',
'explain.bond': 'Bond grows from all of it.',
```

`SEALED` is `{ title: 'A bottle washed up', body: 'Open it whenever you like.' }`.

### 6.3 `RULE_HINT` (one line each, shown in test failures)

Examples: `guilt` "Say what arrived, not what was not done." · `blame-partner` "A partner's name may only sit
beside a finished, generous act. Try 'we' or 'you've both'." · `streak-shame` "Use Together Days. Nothing here
can be lost." · `countdown` "Show a date or a clock time with dateLabel or whenLabel." · `confirmshame` "Use
LABEL.notNow." · `surveillance` "Never report when or how long a partner was here." · `solo-missing` "Add a
'.solo' sibling that does not name the partner." · `stored-pov` "Both partners read this later: use a name or
'we', and no 'today'."

---

## 7. Rewards, notifications, activity-feed moments, stats

This kit grants nothing, sends nothing, posts nothing and tracks nothing. It supplies the words the other kits
use and the limits they clip to.

| Consumer | What it takes from this kit |
|---|---|
| `meta-economy` | `reward.*`, `level.*`, `explain.*` lines; `useTone()` to stay silent under `calm` |
| `meta-notify` | `LIMITS` (lengths to write to; notify's own hard limits are 60 / 120 / 90), `shortName`, `clip`; calls `assertCopy('notice' \| 'feed' \| 'toast', text, [me, partner])` in dev builds inside `notify.send`, `feed.post` and `notify.toast` |
| `meta-rhythm` | `tucked`, `milestone.days.*`, `feed.bothIn`, `feed.pawHold` |
| `meta-home` | `greet.*`, `otter.*`, `solo.*`, `empty.waiting.*`, `offline.*` |
| `meta-onboarding` | `solo.*`, `error.code`, `error.full`, `explain.*` |
| `meta-settings` | renders the "Plain words" toggle from `usePlainWords()`; `confirm.*`, `calm.*` |
| every feature | `LABEL`, helpers, `defineStrings`, and the shared lint test |

No stat is recorded. No copy helper has a side effect.

---

## 8. Juice and delight

- **Stable variety.** Greetings, tucked-in lines, loading lines and otter idle lines rotate by day through
  `pick`, so the app feels alive without a line changing while someone is reading it.
- **Time of day.** `greet.*` follows the member's own clock, with a `late` set that is friendly about being up.
- **Same joke, both phones.** A shared seed lets a level-up line or a draw line read identically on two phones
  held side by side.
- **Otter cameos.** `otter.idle` gives every surface a one-line caption for an otter avatar. Pet supplies the
  pose; voice supplies a caption that can never be sad.
- **Restraint as delight.** One pun a screen. The best line on a screen is usually the shortest.
- No animation, sound or haptics live in this kit. `ToneScope` is the switch other kits read to turn theirs off.

---

## 9. Accessibility and settings

- **Reading level.** Plain English, about a twelve-year-old's reading level. Sentences of 16 words or fewer
  (12 on calm screens). Two sentences per body at most.
- **Meaning never rides on a pun or an emoji.** Every whimsical name is introduced once with its plain meaning
  ("Bottle Post, your inbox"). Emoji never replace a word.
- **Plain words setting** (device, private): turns on `voice.plainWords`. Lines switch to their plain family and
  named places show the plain label from the glossary. Rendered by `meta-settings` under accessibility.
- **Screen readers.** A `.aria` sibling key supplies spoken text where the visual string is terse:
  `reward.shells.aria` "Plus {n} {n|Shell|Shells}". Numerals with units are never split across elements.
- **Truncation.** Copy is written to fit its limit at 360 px wide and 130% text size. Where a name could push
  it over, pass the name through `shortName`. Nothing important sits after the first 40 characters of a title.
- **Dates and numbers** are deterministic strings, so they read the same to assistive technology on both phones.
- **Language.** English only in v1. All strings are centralised in `strings.ts` files and the bank, which is
  what a later translation needs.

---

## 10. Acceptance checklist

1. `@/core/copy` exports every name in section 3 and type-checks under `tsc --noEmit`.
2. `LABEL` holds the exact strings in section 4.8 and is frozen.
3. `fill`, `plural`, `num`, `joinList`, `clip`, `possessive` and `shortName` return the vectors given in 4.14.
4. `fnv1a` returns the three reference values and `pick(['a','b','c','d'], 'greet.morning|2026-03-14')` is "c".
5. `dateLabel` returns the nine `soft` vectors and the `short` and `long` forms in both orders; `whenLabel`
   never returns a string containing a digit followed by "left", "remaining", "min" or "h".
6. `lintCopy` returns exactly the rules listed for all 70 cases in 4.15.
7. `lintShape` passes at least twelve cases covering all six rules.
8. Every `BANK` entry passes `lintCopy` and `lintShape`; every entry whose `text` contains `{partner}` has a
   `solo` family; no `calm` family contains `{partner}`, "!" or an emoji.
9. The bank has between 150 and 180 entries, and at most three strings in it match the "otter for other" puns.
10. `say` with a `null` partner never returns a string containing "null", "undefined", "{" or "}", for every
    key in the bank (looped in a test with all other variables supplied).
11. In dev and test, `fill` throws on a missing variable; in a production build it returns a tidy sentence.
12. `copy.lint.test.ts` discovers every `strings.ts` and `strings.spicy.ts` under `src/`, loads each on its own with one
    test per module (so a half-built module reports on itself only; its failure is its owner's, not a failure of this
    kit's acceptance), fails with
    `module › key › rule › excerpt › hint` on any issue, and fails on an allow entry that is unused, has no
    reason, or waives a hard rule on a nudge key.
13. Inside `<ToneScope tone="calm">`, `useTone()` is "calm", `useSay()` returns calm families, and a nested
    `<ToneScope tone="playful">` does not change that.
14. With the "Plain words" pref on, `say('loading')` returns "One moment…".
15. `GUIDE.md` exists in the kit folder and contains sections 4.1 to 4.13, the rewrites in 4.17 and the glossary.
16. **Solo scenario.** With one member on the Raft, a screen that renders `say('toast.sentFor')`,
    `say('empty.feed.body')` and `say('offline.live')` through `useSay()` shows the three solo lines and never
    the words "your partner".
17. **Two-phone scenario.** Sam (phone A) and Alex (phone B) are paired. On A, Sam leaves a bottle. A shows the
    toast "Saved for when Alex surfaces." B receives a notice whose title is "Sam left you something"
    (31 characters or fewer with any 12-character name). Both phones show the identical Wake line "Sam left a
    bottle." Both phones, given the seed `raftId + '|' + dayKey`, render the same `level.line` variant.
18. **Offline scenario.** With phone A in airplane mode every helper still works, and the lines shown for a
    queued write are "At sea" and "Saved here. It will sail when you're back in range."
19. `assertCopy('notice', 'Alex is waiting for you', ['Sam', 'Alex'])` throws in dev and is a no-op in a
    production build.
20. The kit imports nothing from `src/kits/*` or `src/features/*`, and adds no dependency to `package.json`.

---

## 11. Build notes

### 11.1 Size and file breakdown (`src/kits/meta-voice/`)

| File | Contents | Lines (about) |
|---|---|---|
| `index.ts` | public exports; the facade is `src/core/copy/index.ts` (a folder with re-exports only, PLATFORM.md section 16) | 30 |
| `types.ts` | types from 3.1 | 40 |
| `text.ts` | `fill`, `plural`, `pluralWord`, `num`, `joinList`, `clip`, `cap`, `possessive`, `shortName`, `fnv1a`, `pick` | 120 |
| `dates.ts` | `deviceDay`, `timeOfDay`, `dateLabel`, `timeLabel`, `whenLabel` | 100 |
| `names.ts` | `useNames`, `namesFrom` (the only file that touches the platform identity hook) | 30 |
| `tone.tsx` | `ToneScope`, `useTone`, `useSay`, `usePlainWords` | 50 |
| `say.ts` | `say`, `defineStrings` | 70 |
| `labels.ts` | `LABEL`, `SEALED`, `LIMITS` | 40 |
| `lint/lintCopy.ts`, `lint/lintShape.ts`, `lint/assert.ts` | algorithms from 4.15 and 4.16 | 190 |
| `lint/rules.ts` | pattern lists, `GIFT`, `RULE_HINT` (data) | 110 |
| `lines.ts` | `BANK` (data) | 230 |
| `glossary.ts` | `GLOSSARY`, `TERM` (data) | 70 |
| `GUIDE.md` | sections 4.1 to 4.13, 4.17 and 6.1 | |
| tests | `text.test.ts`, `dates.test.ts`, `say.test.ts`, `lint.test.ts`, `lines.test.ts`, `copy.lint.test.ts` | 400 |

Logic is inside the S budget; data and tests sit on top of it.

### 11.2 Pure units that need tests

`fill` (all four forms, missing values in both modes, single pass) · `num` · `plural` · `joinList` · `clip` ·
`shortName` · `fnv1a` and `pick` · `timeOfDay` at each boundary minute · `dateLabel` (three styles, two orders,
year change, `DayKey` and `Date` inputs, the 04:00 rollover) · `whenLabel` (each row) · `say` (family choice
order, default seed, solo, calm) · `defineStrings` (`t`, `t.any`, solo groups) · `namesFrom` (empty names,
one member) · `lintCopy` (70 cases, one issue per rule per key, sort order, `names` option) · `lintShape`
(six rules) · the bank self-check · the repository-wide `copy.lint.test.ts`.

`copy.lint.test.ts` uses `import.meta.glob('/src/**/strings{,.spicy}.ts')` without `eager`, loads one module per test
named by its path, reads `STRINGS` and `COPY_ALLOW`, and runs both lints. A module with no `STRINGS` export fails its own
test. An owner checks one module with `vitest run src/kits/meta-voice/copy.lint.test.ts -t src/features/<id>/`.

### 11.3 Risks

| Risk | Mitigation |
|---|---|
| False positives annoy feature authors | `COPY_ALLOW` with a written reason; `rules`/`howto` exemption; the 24 "none" cases in the test table guard common safe phrases |
| A member's name is an ordinary word ("Will", "May", "Hope") | name substitution happens only in `assertCopy`, in dev builds, with exact-case whole-word matching; it never runs in production |
| A regular expression feature missing on older iOS | patterns use no lookbehind and no named groups; only the `u` flag |
| Lint gives false comfort | it catches phrasing, not intent. Section 13 of the overview and the guide remain the review gate; long-form content is reviewed by hand |
| Display names longer than the budget | `shortName` and `clip` at composition time; limits are counted with a 12-character name |
| Glossary collisions between domains | see 11.5; the glossary is one file so a collision is one diff |
| Stored lines keep an old name after a rename | accepted in v1; tokenised names are a later item |

### 11.4 Additions to overview section 6.1

The overview signatures are unchanged except where noted. Added: `Vars` (widens `say`'s `vars` to allow `null`
and `undefined`), a third `opts` parameter on `say`, a third `now` parameter on `dateLabel`, an `opts`
parameter on `joinList`, `names` in the lint options, more keys on `LABEL`, and the new exports `fill`,
`pluralWord`, `num`, `clip`, `cap`, `possessive`, `shortName`, `namesFrom`, `useSay`, `defineStrings`,
`timeLabel`, `whenLabel`, `timeOfDay`, `ToneScope`, `useTone`, `usePlainWords`, `SEALED`, `LIMITS`, `TERM`,
`GLOSSARY`, `lintShape`, `assertCopy`, `RULE_HINT`, `CopyAllow`, `ShapeRule`, `ShapeIssue`.

Requests to other kits: `meta-notify` lints with both members' names, forces `sealed` for spicy
content, and drops partner-directed notices during solo float. `meta-economy` and `meta-keepsakes` render no
reward or ceremony under a `calm` tone scope. `meta-settings` shows the "Plain words" toggle. The platform
exposes a member hook that `names.ts` can read, and a Raft name if one exists.

### 11.5 Naming collisions to settle (outside this kit)

Found while assembling the glossary; each needs one owner's decision so copy stays consistent:

- The overview describes the Tide Chart as "seven shells" while the Together domain reserves the word "shells"
  for the currency. This spec resolves it in copy: the marks are "days".
- Cove's "Low Tide" (rest state) and meta's "ashore" (away mode) are two names for nearly the same idea.
- Cove's "Raft Up" (night paw ritual) and meta's "Paw Hold" (daily ritual): the overview already asks Cove not
  to ship a second hand-hold.
- Cove's "Tides together" and "tide day" overlap with "Together Days".
- Cove's "Tide Pool" (weekly shared pool), meta's "Tide Goal" (weekly pooled goal) and the settings storage
  panel nicknamed "tide pool".
- Together's "Us (the Almanac)" page and meta's "the Almanac" calendar.
- Together's `intimacy` topic switch and meta's `tier.spicy` mutual switch.
- "Keystone" (achievement) and Cove's "Keepstone" (an otter's rock) differ by one letter.

### 11.6 v1 and later

**v1 (must have):** the guide and glossary in `GUIDE.md`; `LABEL`, `SEALED`, `LIMITS`, `TERM`; all text and date
helpers; `useNames`; `say` with the bank of at least 150 lines; `defineStrings`; `ToneScope` and `useTone`;
`lintCopy` with the nine rules, nudge mode and the 70 cases; `lintShape` with six rules; `assertCopy`; the
shared `copy.lint.test.ts`; the fifteen before and after rewrites in the guide.

**v1 if time (about 30 lines):** the "Plain words" pref wired into `say`. The `calm` families and the glossary
`plain` column ship either way.

**Later:** other languages (plural categories beyond one and many, locale date orders from `Intl`); per-couple
nicknames for each other and for the Raft; a larger line bank with seasonal lines chosen through almanac tags;
names stored as tokens in feed lines so a rename updates old lines; more shape rules (sentence case, closing
punctuation, negative empty states, pun count per screen); a dev overlay that outlines any on-screen string
that fails the lint; a script that prints every allow entry for review.

---

## 12. Changes (after review against PLATFORM.md section 16 and the other meta kits)

For an engineer who has already started. No export was renamed or removed.

1. The facade is the folder `src/core/copy/index.ts`.
2. **`{actor}` and `{actors}` count as people** in `lintCopy` (4.15 step 1): the Wake's lines use them, and without this
   "{actors} hasn't answered" passes. Add them to the `PERSON` pattern, with a case for it.
3. Sealed notices may use `meta-notify`'s eight fixed lines instead of `SEALED.title`, and need no body.
4. The solo family also applies when `partner: null` is passed; two names in a nudge are both checked.
5. The shared lint test loads modules one by one; `lintStrings` and `.*` allow groups are part of the kit.
6. `LIMITS` are writing targets. `meta-notify` rejects only above its own limits.
