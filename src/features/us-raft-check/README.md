# us-raft-check: Raft Check

A small weekly ritual for two: a thank-you, a look at the week, one wish. Quick (about 5 minutes) or Standard
(15 to 20), side by side on one phone or each in your own time. Spec: `docs/specs/us/us-raft-check.md`.

## What is where

| File | What it does |
|---|---|
| `types.ts`, `content.ts` | The data model (spec 5) and every word of content (spec 6) |
| `logic/` | Pure rules: ids and targets, home state, wishes, notches, log, beats and the session reducer, drafts, chores |
| `model.ts` | Collection names, setting keys, refs, paths, notification keys |
| `raft.tsx` | `RaftProvider` / `useRaft()`: checks, pairs, draft, preferences and a slow clock, read once |
| `data.ts` | Everything that writes: tuck in, edit, take back, sessions, topics, prep notes |
| `Collector.tsx` | Payments, the repair of `at`, fading, clearing old drafts, mirroring the ritual day |
| `today.ts`, `feature.ts` | The line on Home's Today row; the manifest |
| `screens/`, `ui/`, `art/`, `raft.css` | Screens, small shared pieces, the raft and the paddle |

Data: `us-raft-check.sessions` (shared), `.halves` (only through `us-seal-kit`), `.topics` (shared),
`.prep` and `.drafts` (private to their author).

## Things to know before changing it

- **Courtesy, not security.** Halves and topics are shared documents that the app hides until they open. Somebody
  who opens developer tools can read them. Prep notes and drafts are truly private: the server never sends them to
  the other phone.
- **Topics are read only through `useTopic`.** It applies the "opens with the rest" rule. Never list the collection
  in a screen, and never let a topic near the log, a notification or `todayItem`.
- **The log is a view, not a collection.** `logEntries()` derives it, so taking words out really removes them.
- **Only the phone named in `room.host` writes a session.** The other one shows where it is and can take over.
- **Everything inside `<Calm>` is silent.** `useFeel()` returns no sound, haptics or motion there. Do not import
  `moment`, `sfx` or `celebrate` in topic code.
- A draft belongs to no check. It gets one at the moment it is tucked in.

## Where this differs from the spec

- The query is read with `nav.query` from `@/core/nav`, which is live, instead of wouter's `useSearch()`.
- **Titles parked for later** ("I'd rather say it out loud", "Come back to this another week") carry a ref of kind
  `parked` with an id of their own instead of the check ref. The talk-later list keeps one open item per ref and
  place, so the second title for a check would have replaced the first. `/parked/:id` shows the notes.
- The seal kit calls "Take it back" **Unsend** and hides a sealed half behind its clam until it is locked, so this
  module lists "What you tucked in" on a card of its own below it.
- A kit nudge that takes longer than 400 ms fades in when it arrives; the step works without it meanwhile.
- Choosing Quick when the draft already holds something only Standard has keeps it Standard, so no words are hidden.
- The draft is saved 600 ms after a change. If the app is closed in that moment, right after a thank-you left, the
  step finds the note itself (same words, newer than the draft) and does not offer to give it again.
- An untucked thank-you is asked about before the half is tucked in: drop it in the jar, or leave it out.
- "Take my words out" of a check that never got a second half also removes the check: there would be nothing in it.
- `raft-check.half` is paid by its key (once per check) and remembered in `us-raft-check.paid`.
- The feed line of the together moment is silenced by `meta-notify`, as the spec allows.

## Later

Two phones live · the Long length with the deeper card and the care refresh · the monthly "How does it feel?"
sliders · a Home widget with the partner's wish · Calendar events inside the week step · couple-written nudges ·
thank-yous signed by either partner on one phone.

## Checks

```bash
node scripts/check.mjs us-raft-check
node scripts/play.mjs us-raft-check          # phone B runs at 360 px in the dark theme
node scripts/play.mjs us-raft-check --unpaired --file src/features/us-raft-check/solo.play.mjs
```
