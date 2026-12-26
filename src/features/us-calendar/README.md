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

### What keeps things attached to a plan

- **Refs.** A one-off is `event/<id>`, a day of a series is `occ/<id>.<rule day>`. Threads, reactions and keepsakes hang on
  these, so they must not change when a plan starts or stops repeating. `CalEvent.firstRef` says what the first day keeps:
  `'event'` for a former one-off, a rule day for what is left of a series. That occurrence is `Occ.own`: its answer and
  its keepsake marks stay on the plan's document, not on an exception. Always go through `occRef()` and `patchOccState()`.
- **Happened, then changed.** A new day, another kind, or a trip whose end moves ahead of today starts afresh: the answer
  and the keepsake go (`startAfresh` in `data/store.ts`). A new name or place leaves both alone.
- **Reminder marks** in `us-calendar.sent` are `r.<plan>.<rule day or 0>.<start>.<offset>.<seat>`, where `<start>` is the day
  of an all-day plan or the start instant in minutes, base 36. A plan that moves therefore reminds again. The id is also
  the inbox key: `forgetReminders()` clears it when the plan moves or goes.
- **A hidden note** follows its date to a new day or name. While its date is removed the note waits, untouched, for the 30
  days in which the date can be put back; only then is it taken back.
- **Leaving a screen** goes through `ui/leave.ts`. Core's `back()` climbs to the parent path on a cold link, and the parent of
  a day of a series leads straight back to one of its days.
- **An open editor keeps what it opened with.** If the plan goes away meanwhile, the form stays and Save brings it back.

## Deviations, and why

- **"Our anniversary".** The common kit makes the yearly entry from the together-since day. It is shown here with that
  title and an otter. Its type and owner cannot be changed; its day is the together-since day itself.
- **Default reminder "None"** is stored as `-1`. A stored `null` reads as "never set" and would bring the hour back.
- **No emoji field in the plan editor**, as in the table of 3.5. An emoji comes from the kind, the idea or the handoff.
- **Someday chips carry a small calendar button** instead of a menu with a single entry.
- **Removed days of a series** show in Settings with their own "Put it back", next to whole plans, ideas and countdowns.
- **An evening that ends by 6 am the next morning is drawn on its evening only**, with a dot and its clock time ("11 pm to
  1 am"). Section 4.2 would make it a two-day bar and "day 2 of 2". See `shownUntil` in `logic/time.ts`.
- **Quick add keeps an end past midnight** (`11pm-1am`): the plan kit reports minutes and `endDay` becomes the next day.
- **Choosing a day scrolls just far enough to show the first plan of that day.** The grid fills most of a phone.
- **"So, did {title} happen?"** replaces "How did {title} go?": the buttons under it answer yes or no.
- **Putting a plan back puts its keepsake back**, from Undo, from Settings and from the page of a removed plan. Moving a
  date night that was marked as happened to another day takes its keepsake away, together with the answer.
- **What a surprise keeps free follows the plan** (the hours of an evening, all the days of a trip) until the planner picks
  "These hours" or "The whole day" by hand.
- **"Every one from now on" never plans a day that has gone.** Moved to an earlier weekday, a series starts on the next
  such day from today; today stays put once you both had it.
- **Dates are written one way** ("Sat 14 June") on every phone. Clock times follow the phone's 12 or 24 hours.

## Known gaps

- There is no server-side timer: a reminder needs one of the two phones open at or after its time (4.11). Settings says so.
- "Every one from now on" carries on as a new plan, so comments already left on days ahead stay with the old one.
- Editing a tucked-in note, and moving it when its date changes, need a connection. Taking it back does not.
- "Only I see this" on something to prepare hides it on the other phone's screens. The document itself is shared (4.9), so
  it is a courtesy, not a lock.
- The Home card is one of many: Home decides whether it is among the first few or behind "Show more".
- An open editor asks before its own back arrow leaves. The phone's back gesture leaves at once; the shell has no guard.
- A surprise is a courtesy: the plan itself is private to the planner, but its public half is an ordinary shared
  document. Calling a surprise off deletes the plan for good, so that has a question first and no Undo.

## Later

As in section 11.5: a both-free finder, a week view, "this and later" from any day, dated to-dos and routines from other
modules, reminder choices per countdown, photos, proposing another time, push delivery, calendar files.
