# `us-calendar` — Calendar

The couple's shared plans, countdowns and dateless ideas. Spec: `docs/specs/us/us-calendar.md` (section numbers below
refer to it).

## What is built

The whole v1 scope of section 11.5: month and agenda views; timed, all-day and multi-day plans; repeats with one-day
changes, the split at today and three delete scopes; one-line adding; threads and reactions on every occurrence; the
Someday tray with dragging; the Countdown Shelf with day milestones, prep lists and hidden notes; reminders, heads-ups
and the change digest; date nights, trips and their keepsakes; two clocks in apart mode; surprises; the Home card.

| Where | What |
|---|---|
| `model.ts` | Document types, limits, setting names, refs, every route |
| `logic/` | Pure rules, no React, no store, no clock of their own. Unit tests beside them |
| `content/` | Lines, starter ideas, packing starters, dress chips, key date types |
| `data/store.ts`, `surprise.ts`, `dates.ts` | Every write. The only code that touches the collections |
| `data/hooks.ts` | What the screens read: `useCalendar()`, `useOccs(from, to)`, `useOcc()`, `useBanners()` |
| `data/runner.ts` | Reminders, note gifts, trip keepsakes and housekeeping. Mounted by the feature and by the Home card |
| `data/digest.ts` | One settled inbox line per changed plan |
| `ui/`, `screens/` | Parts and the screens of section 3 |
| `e2e.play.mjs` | The two-phone scenario |

A plan stores a local day and a clock time with its zone, never an instant. Repeats are expanded when they are shown;
nothing is written per occurrence until somebody changes, answers or comments on one.

## Deviations, and why

- **"Our anniversary".** The common kit makes the yearly entry from the together-since day. It is shown here with that
  title and an otter. Its type and owner cannot be changed; its day is the together-since day itself.
- **Default reminder "None"** is stored as `-1`. A stored `null` reads as "never set" and would bring the hour back.
- **No emoji field in the plan editor**, as in the table of 3.5. An emoji comes from the kind, the idea or the handoff.
- **Someday chips carry a small calendar button** instead of a menu with a single entry.
- **Removed days of a series** show in Settings with their own "Put it back", next to whole plans, ideas and countdowns.
- **Dates are written one way** ("Sat 14 June") on every phone. Clock times follow the phone's 12 or 24 hours.

## Known gaps

- There is no server-side timer: a reminder needs one of the two phones open at or after its time (4.11). Settings says so.
- Editing a tucked-in note, and moving it when its date changes, need a connection. Taking it back does not.
- An open editor asks before its own back arrow leaves. The phone's back gesture leaves at once; the shell has no guard.
- A surprise is a courtesy: the plan itself is private to the planner, but its public half is an ordinary shared
  document. Calling a surprise off deletes the plan for good, so that has a question first and no Undo.

## Later

As in section 11.5: a both-free finder, a week view, "this and later" from any day, dated to-dos and routines from other
modules, reminder choices per countdown, photos, proposing another time, push delivery, calendar files.
