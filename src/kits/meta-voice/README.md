# meta-voice: Otter Voice

How the app talks: the shared words, a few pure text and date helpers, and a lint that keeps guilt, blame and
countdowns out of every string. Import it as `@/core/copy`. How to *write* is in [GUIDE.md](./GUIDE.md); this file is
how to *call*.

The kit stores nothing, sends nothing and works offline. Its one preference, `voice.plainWords`, lives on the device.

## Your module's strings

```ts
// src/features/word-dive/strings.ts
import { defineStrings, type CopyAllow } from '@/core/copy';

export const STRINGS = {
  'lobby.title': 'Word Dive',
  'turn.done': 'Word played. Over to {partner}.',
  'turn.done.solo': 'Word played.',             // shown until somebody has joined
  'win.1': 'Round to you. Nicely played.',
  'win.2': 'That one is yours.',
  'rules.length': 'You must use at least three letters.',
  'notice.turn.move.title': 'Your turn in Word Dive',
  'feed.match': '{a} and {b} finished a match of Word Dive.',
} as const;

export const COPY_ALLOW: CopyAllow = {};
export const t = defineStrings(STRINGS);
```

```tsx
const names = useNames();                                          // { me, partner: string | null, raft }
t('turn.done', { partner: names.partner });                        // picks the solo line when partner is null
t.any('win', undefined, { seed: matchId });                        // same variant on both phones for this match

const say = useSay();                                              // the shared bank, names and tone filled in
say(`greet.${timeOfDay()}`);                                       // "Evening, Sam. The lanterns are on."
say('toast.sentFor');                                              // "Saved for when Alex surfaces."
say('notice.partner.gift.title', { sender: names.me });            // composed here, read on the other phone
```

Check your own strings: `./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts -t src/features/<id>/`

### Keys the lint reads

| Segment | Effect |
|---|---|
| `notice`, `push`, `nudge`, `digest` | nudge rules: no "!", and a partner's name only beside a finished, generous act |
| `feed`, `card` | read later by both: no bare "you", no "today" |
| `rules`, `howto` | game rules may say "you must" |
| `calm` | no "!", emoji, capitals or reward talk |
| `confirm`, `error`, `settings`, `privacy`, `export`, `recovery` | no "!" or emoji |
| first segment `btn`, `chip`, `tab`, `toast`, `feed`, `empty`, `notice` … | length limits from `LIMITS` |
| last segment `.solo`, `.1` … `.9`, `.aria` | no-partner sibling, variant for `t.any`, spoken text |

### Exceptions

```ts
export const COPY_ALLOW: CopyAllow = {
  'got.*': { rules: ['solo-missing'], why: 'Only shown when a partner sent something.' },
};
```

A key, or a group ending in `.*`. The reason needs ten characters or more, an entry that matches nothing fails, and
`guilt`, `blame-partner`, `streak-shame`, `confirmshame` and `surveillance` can never be waived on a notification.

## API

| Export | What it does |
|---|---|
| `useNames(): Names` · `namesFrom(members, myId, raftName?)` | display names; `partner` is `null` until someone joins; safe before the session is ready |
| `shortName(name, max = 12)` · `possessive(name)` | "Alexandra" · "Jess's" |
| `fill(template, vars?)` | `{name}`, `{Name}`, `{n\|one\|many}`, and `{their}` `{them}` `{theirs}` `{themself}`. A missing value throws in dev and is tidied away in production |
| `plural(n, one, many)` · `pluralWord` · `num(n)` | "3 Shells" · "Shells" · "1,250" |
| `joinList(items, { max? })` · `clip(text, max)` · `cap(text)` | "a, b and c" · "Fetching it…" · "The Raft" |
| `pick(variants, seed)` | stable variety; the same seed gives the same item on every phone |
| `say(key, vars?, opts?)` · `useSay()` | a line from the shared bank; the hook adds names and tone |
| `defineStrings(STRINGS)` | your `t` and `t.any` |
| `dateLabel(day, 'soft' \| 'short' \| 'long', now?)` | "tomorrow", "Sat 14 Mar", "Saturday 14 March" |
| `timeLabel(date)` · `whenLabel(at, now?)` · `timeOfDay(date?)` | "6:30 pm" · "around 6:30 pm" · `'evening'` |
| `<ToneScope tone>` · `useTone()` | `warm` by default; nothing inside `calm` can leave it. Render no rewards, confetti or stings under `calm` |
| `usePlainWords()` · `PLAIN_WORDS_PREF` · `useTerm()` | the "Plain words" setting; `useTerm()('wake')` gives "the Wake" or "activity feed" |
| `LABEL` · `SEALED` · `LIMITS` · `TERM` · `GLOSSARY` | shared buttons, the sealed notice, lengths, words |
| `lintCopy(strings, opts?)` · `lintShape(strings)` | the two lints, as lists of issues. `opts.quoted`: words the couple typed (a Raft name, a list title), read by no rule |
| `lintStrings(strings, allow?, opts?)` | both lints plus exceptions, as printable lines; `[]` is clean |
| `assertCopy(kind, text, names?)` | last check on a composed notice, feed line or toast; dev and test only |
| `RULE_HINT` · `CopyError` | how to fix each rule · what the kit throws |

Seeds: the default is the key plus this device's day, right for personal lines. Pass `raftId + '|' + dayKey` or an id for
anything both phones show.

## Do and don't

- Do write the recipient's line and the feed line first. If either reads as a debt, change the moment, not the words.
- Do pass a sender through `shortName` in a notice, and stored lines through `assertCopy`.
- Don't pass text a member wrote to `assertCopy` or the lint. Their words are theirs.
- Don't store "today" or "tomorrow". Store the line and show `dateLabel` beside it.
- Don't build a sentence from pieces. Write it whole, with placeholders.

## The copy desk

`http://127.0.0.1:5173/src/kits/meta-voice/dev/demo.html` (dev only): try a line against the lint, browse the bank by
tone, look up a word. `node scripts/play.mjs meta-voice` runs it on two phones.

## Checks

| Command | What it covers |
|---|---|
| `node scripts/check.mjs meta-voice -- --exclude '**/copy.lint.test.ts'` | this kit alone |
| `node scripts/check.mjs meta-voice` | the kit, plus the strings files of every module in the app |
| `./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts` | the strings files alone |

The second is red while any module's strings file is (spec 4.15). The failing test names the file, and the fix belongs to
its owner; do not loosen the lint or skip the file here.

## Differences from the spec

- **"Your partner"** counts as the partner in `blame-partner` and in nudges, so "Your partner is waiting" fails.
- **Short names.** The lint knows a name both in full and as `shortName` gives it. A first word that is an ordinary
  English one ("The", "My") is not treated as a name on its own.
- **Plurals.** `feed.bothIn`, `milestone.days.*` and `notice.turn.bundle.title` use `{n|one|many}`, so one is "1 Together
  Day".
- **More `calm` and `solo` wording** than the spec's bank, so "Plain words" and a Raft of one are served beyond the
  greetings. Three kinds of line have no calm wording: `toast.turn` (it would lose whose turn it is), lines that name
  Shells or Pearls (calm lines may not), and `notice.*` and `feed.*`.
- **Stored lines have one wording.** `notice.*` and `feed.*` are read on the other phone, so this phone's private
  preference must not change them.
- **`stored-pov`** skips keys whose first segment is an on-screen family, or the spec's own `empty.feed.body` would fail.
- **`glossary`** also catches a half-capitalised pair such as "Tide chart".
- **`assertCopy`** leaves out glossary casing, because a composed line can carry the couple's own words.
- **Glossary.** `partner` and `otter` have no everyday word in the spec, so `plain` repeats the term; Lantern Coast
  reads "a place to spend Shells".
- **Added:** `useTerm`, `CopyError`.

"Plain words" has no switch in the app yet: `docs/requests/meta-voice--plain-words-toggle.md`.

Not built, as planned for later: other languages, nicknames, seasonal lines, name tokens in stored lines, more shape
rules, the on-screen lint overlay, and the allow-entry report.

For the push Worker: `pick` lives in `text.ts`, which imports no React, DOM or SDK.
