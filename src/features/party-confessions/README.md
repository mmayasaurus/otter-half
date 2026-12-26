# Otter Confessions (`party-confessions`)

Two tap-only decks. In **Which Otter?** a card asks which of you would do something; name the same otter and that otter
earns a title. In **Never Have I Otter** you own up (or not), guess about each other, and swap the stories behind it.
Spec: `docs/specs/party/party-confessions.md`.

## What is built

- **Both decks**, 250 cards each, in stacks of three or a full ten / eight, whenever (`per-session` reveal) or right now
  (`per-step`). One tap seals a card after 0.7 s; "Confirm before sealing" replaces the hold with a seal button. Skip,
  back one card, change my answer, "Wrap it up here", and the late guard for cards that are resting by now.
- **Reveals**: seven outcomes for Which Otter?, title plaques, make-your-case with a calm 30 / 60 second timer that
  starts on both phones, story nudges, "Tell me later" on the shared list.
- **Summaries** with new and held titles, the liveliest split, stories to hear, one stamp, "See every card".
- **Titles** as documents and as `title` keepsakes on the Sandbar shelf, `/t/:titleId` for each, `/history` for all.
- **Lobby** with everything that waits, the bank of three, withdraw, bottles for both decks, packs, comfort, settings,
  shared totals and repairs of anything that could not be written at the time. `/go/:blob` for quick start and Moonpath.

## Map

| Where | What |
| --- | --- |
| `logic/` | Pure rules with tests: `who`, `arrange`, `deal`, `score`, `titles`, `stories`, `flow` (`nextView`, `bucketOf`), `tallies` (the guarded batch), `bottle` |
| `content/` | Six packs as compact rows (`card.ts` turns them into cards), the small banks, and `content.test.ts`, which lints all of it |
| `hooks/` | `useCreate` (the only place that deals), `useConfSessions`, `useViews`, `useFinish` (finish, totals, titles, repairs), `useAutoSeal`, `useLiveLink`, `useLater`, `usePair` |
| `screens/`, `components/` | One file per screen; `SessionView` is the state machine behind `/s/:id` |
| `dev/` | Extra two-phone scenarios, see below |

Documents: sessions, sealed entries, stamps, stories and keepsakes belong to play-kit; this module owns
`party-confessions.views` (one per session and member), `.titles`, `.tallies/raft` and `.counted` (the once-only guard).

Card ids are permanent. Append new cards at the end of the numbering and extend the ranges in `logic/deal.ts`.

## Different from the spec, and why

- **One phone** is not offered: play-kit's flag for it is off, so `ONE_PHONE` in `config.ts` is false (spec 4.9 allows
  this). The pass-the-phone screens are not written; switching the flag on needs them first.
- **"Wrap it up here"** has its own small menu in the header and the card menu sits on the card, because deck-kit's
  `CardMenu` takes no extra items.
- `nextView` has one extra case (both halves are sealed but the server has not opened them on this phone yet: wait for
  the pop) and goes straight to the summary once I have finished. A skipped card never makes a live player wait.
- The reveal that leads to the summary is reported to play-kit (`markWatched`) after the finish sequence. Play-kit lists
  a session only while something in it is unwatched or it is finished, so reporting it earlier made a stack vanish from
  the lobby when somebody left in between. `views.watched` is written at once.
- "Change my answer" clears the tiles instead of keeping the old pick: a kept pick would start sealing itself again.
- When a story is pinned, the otter it is about sees "On the list" too, although only the listener can pin it (4.4 and
  checklist 12 read together).
- Live reveals always use the shared pop moment, not only the first one, so both phones pop together on every card.
- A shell drawn open and full means "has", a closed outline means "hasn't" (3.5 and section 8 describe it differently).
- About 130 statements carry a story nudge of their own; the spec asked for about 80. `nvr-0003` says "made-up words".
- Not drawn: the scroll that flies up after "Tell me later" (it has its sound), the smug otter after a call, and
  `floatText` for rewards. Those moments belong to stage-kit components, which bring their own.
- Wildcards are never dealt here: their sentences do not finish either stem.
- "Saved on this phone, will sync" shows only while offline; online, the app frame has its own strip.

## Checking it

- `node scripts/check.mjs party-confessions`: rules, both scorers, the flow, the guarded batch and the content lint.
- `node scripts/play.mjs party-confessions`: the main scenario (`e2e.play.mjs`).
- `… --keep --file src/features/party-confessions/dev/apart.play.mjs`: phones that are never online together, the bank,
  totals counted once, live play, wrapping up, a card retired mid-stack, both Moonpath modes, offline play.
- `… --keep --file src/features/party-confessions/dev/bottle.play.mjs`: a bottle from cork to signature, a stack nobody
  answered, a title held again, the timer switched off, a topic fenced after the deal.
- `… --keep --w 360 --theme dark --file src/features/party-confessions/dev/alone.play.mjs`: before the partner has joined,
  on the narrowest phone, with auto-seal on.

## Later

A yearbook of titles, themed packs, re-asks after a season, a "settle it" re-vote, passing a title on, an "Ours" filter,
more cards (to 400 per deck), a widget with the newest title, and one-phone play once play-kit supports it.
