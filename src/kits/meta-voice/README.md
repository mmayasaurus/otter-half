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
| `lintCopy(strings, opts?)` · `lintShape(strings)` | the two lints, as lists of issues |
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

## Differences from the spec

- **Facade.** `src/core/copy/index.ts`, a folder as PLATFORM.md section 16 asks, not `src/core/copy.ts`.
- **Solo lines.** The spec picks `solo` only when the line contains `{partner}`, but also expects
  `empty.feed.body` ("Things you two do…") to go solo. So `solo` is also used when the caller passes
  `partner: null`, as `useSay` does.
- **`stored-pov`** skips keys whose first segment is an on-screen family, or the spec's own `empty.feed.body` would fail.
- **Two names in a nudge.** After "{a} and {b}", the second name is checked like the first; the literal rule let
  anything follow "and".
- **`glossary`** also catches a half-capitalised pair such as "Tide chart".
- **`assertCopy`** leaves out glossary casing, because a composed line can carry the couple's own words.
- **`copy.lint.test.ts`** loads each strings file on its own, so one that does not import fails alone.
- **Glossary.** `partner` and `otter` have no everyday word in the spec, so `plain` repeats the term; Lantern Coast
  reads "a place to spend Shells".
- **Added:** `lintStrings`, `useTerm`, `CopyError`, `PLAIN_WORDS_PREF`, `usePlainWords`, and `.*` groups in `COPY_ALLOW`.

Not built, as planned for later: other languages, nicknames, seasonal lines, name tokens in stored lines, more shape
rules, the on-screen lint overlay, and the allow-entry report.

For the push Worker: `pick` lives in `text.ts`, which imports no React, DOM or SDK.
