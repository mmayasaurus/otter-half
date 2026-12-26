# Rather Otter (`party-rather`)

Pick one of two options, guess what your partner picks, say why if you like, and seal it. Nothing shows until both of
you have sealed; then both bubbles pop at once. Split Second is the quick mode: 20 pairs, no guessing, one shared meter.
Spec: `docs/specs/party/party-rather.md`.

## What is built

- **Dilemmas**: sets of one or seven, whenever (`per-session` reveal) or right now (`per-step`), skip, back one card,
  unseal, late fence guard, reveal with guesses and becauses, summary with the sharpest split, tell me later, one stamp.
- **Split Second**: a deterministic run of 20 pairs, swipe or tap, three paces (per member), pause when the app is
  hidden, synced "Start together", meter, up to three talk cards, "See all 20".
- **Lobby** with everything that is waiting, banking through play-kit's `canBank`, withdraw, bottles, packs, comfort,
  shared totals, `/history`, and `/go/:blob` for quick start and Moonpath.
- **Content**: 300 dilemmas in four lazily loaded packs, 30 pools of 12 for Split Second, 12 general follow-ups.

## Map

| Where | What |
| --- | --- |
| `logic/` | Pure rules with tests: `arc` (order of a set), `pairs`, `score`, `flow` (`nextView`, `bucketOf`), `run`, `tallies`, `bottle` |
| `content/` | Cards, pools, follow-ups, and `content.test.ts`, which lints all of it |
| `hooks/` | `useCreate` (the only place that deals), `useRatherSessions`, `useViews`, `useFinish`, `useLiveLink`, `useLater`, `usePair` |
| `screens/`, `parts/` | One file per screen; shared bits in `parts/` |

Documents: sessions, sealed entries, stamps and stories belong to play-kit; this module owns `party-rather.views`
(one per session and member), `party-rather.tallies/raft` and `party-rather.counted` (the once-only guard).

Card and pool item ids are permanent. Append new dilemmas at the end of the numbering and new pool items at the end
of a pool (and extend `toneOf` in `logic/arc.ts` when a pack grows past its number range).

## Different from the spec, and why

- `nextView` has one extra case: both halves are sealed but the server has not opened them on this phone yet. The
  screen then waits for the pop instead of jumping to the next card. A skipped card never makes a live player wait.
- A card without a lead gets one of ten short openers ("Left paw or right paw?"), never the same twice in a set, because
  stage-kit's `PromptCard` draws a loading line for empty text. The reveal shows the same line again.
- The reveal that leads to the summary is reported to play-kit (`markWatched`) after the finish sequence, not when it
  is shown. Play-kit lists a session only while something in it is unwatched or it is finished, so reporting it earlier
  made a set vanish from the lobby when somebody left between the last reveal and the summary.
- A revealed step that somebody skipped is marked watched at once, so the lobby never promises an empty reveal.
- "Saved on this phone, will sync" shows only while offline: online, the app frame has its own strip for pending writes.
- The reveal repeats both options in small print, so the option nobody picked stays visible.
- Otter moods during a reveal and the reward count-up are stage-kit's own (no "smug" otter, no `floatText`).
- The "a storm is waiting" row in the lobby has no k-of-n count: a storm is sealed as one answer.

## Checking it

- `node scripts/check.mjs party-rather`: rules, both scorers, the flow, the run reducer and the content lint.
- `node scripts/play.mjs party-rather`: the main scenario (`e2e.play.mjs`).
- `node scripts/play.mjs party-rather --keep --file src/features/party-rather/dev/apart.play.mjs`: phones that are never
  online together, the bank, totals counted once, offline play, both Moonpath modes, a topic fenced after the deal.
- `node scripts/play.mjs party-rather --keep --file src/features/party-rather/dev/bottle.play.mjs`: a bottle from cork to
  signature, a set nobody answered, "Keep going" with queued reveals, a three-card Moonpath stage.
- `node scripts/play.mjs party-rather --keep --w 360 --theme dark --file src/features/party-rather/dev/alone.play.mjs`:
  before the partner has joined, on the narrowest phone, with the real three-second clock.

## Later

One-phone play (play-kit's flag is off in v1), "minds changed" re-asks, a Hot Takes slider deck, more pools (to 45) and
dilemmas (to 500), an "Ours" tone, pinning a split as a keepsake, removing a set from history, seasonal pools, a widget.
