# Forage (`pet-goals`)

Your own goals and habits in the Cove: each with an optional tiny version that counts exactly the same, ticked with
one thumb, private unless you choose otherwise. Spec: `docs/specs/pet/pet-goals.md` (this module is its v1).

## What is here

| Path | What it does |
|---|---|
| `screens/Today.tsx` | Catch strip, part-of-day groups, set-aside line, Whenever shelf, first run, Low Tide, the return from an exercise |
| `screens/GoalEditor.tsx` | `/new`, `/goal/:id/edit`: every v1 field, prefill by link (`?title=…`, `?idea=<id>`) |
| `screens/GoalDetail.tsx` | 14-bead rhythm string, rhythm frond, 30-day sentence, facts, rest, tuck away |
| `screens/Ideas.tsx`, `screens/Tucked.tsx` | 120 ideas with search, areas and Low battery; resting and tucked-away goals |
| `actions.tsx` | Tick, tiny, untick, set aside, rest, wake, tuck away: sounds, toasts and failures in one place |
| `hooks.ts` | My goals and today's view from the kit, small settings, readiness, the lazily loaded library |
| `pauses.ts` | The days a goal was off the tide, one small private document per pause (`pet-goals.pauses`) |
| `ribbons.ts` | Finish-line cheers opened since the app started |
| `logic/*` | Pure rules, all unit-tested: `today`, `schedule`, `beads`, `launch`, `share`, `gesture`, `ideas`, `tiny`, `dates`, `pauses`, `rhythm`, `steady` |
| `content/*` | Areas, launch targets, copy pools, and the ideas (loaded on first use) |

Goals and ticks live in `pet-cove-kit`; this module owns one member setting, `pet-goals.ui` (shelf open or not, last
rhythm band seen per goal, the days the "belly full" moment and the big-haul hint were shown), and the private collection
`pet-goals.pauses` (`{ itemId, from, until, aside? }`, swept after 130 days). It pays no rewards,
writes no feed line and records no stats of its own.

Links other modules can use: `/`, `/?item=<goal>`, `/?returned=<goal>`, `/new?title=&icon=&tiny=&anchor=&area=&part=&launch=&kind=&idea=`,
`/goal/<id>`, `/ideas?area=<id>`, `/ideas?low=1`, `/tucked`, `/tucked?tab=away`.

## Where it differs from the spec, and why

- **Finished groups fold on the next visit**, not under your thumb: a group completed while you look at it stays open,
  so the row you just ticked (and its Untick) does not disappear. Tap the heading to fold or unfold it.
- **Row sub-line shows "After I put the kettle on"**, without ", I will …": the title is directly above it. The full
  sentence is on the goal's page and in the editor. Row titles may take two lines, as section 9 asks.
- **The otter's line after a tick** appears beside the otter, not under the care toast, which belongs to the kit.
- **"Make this my usual for goals"** in the kit's share dial replaces the "Use this for new goals" checkbox.
- **Sky goals:** the kit keeps the whole goal private and gives the partner one wordless glint per tick, so the editor
  says that, instead of the title-and-icon wording in 2.1.
- **Rhythm string is drawn here**, not with the kit's component, because the spec gives open, waiting and resting days
  their own shapes. Days before a goal was planted carry no bead, and two small leaves mark the day it was.
- **Rhythm and beads are worked out here** (`logic/rhythm.ts`) from the kit's pure `rhythm` and `beadsFor`, not with
  `useRhythm`: the kit treats every day before `pausedUntil` as paused, so one "Not today" would wipe a month of rhythm.
  Forage notes when a pause began. A pause never costs rhythm, and a dive during one counts. See
  `docs/requests/pet-goals--pause-start.md`.
- **A ticked row stays put for a breath** (1.5 s after the last tick) before it sinks below the open ones, and for 600 ms
  after rows did move, taps are ignored. Both go by when the finger came down (`event.timeStamp`), not by when a busy
  phone got round to the tap. The quiet time after a tick is per goal, so ticking down a list is as fast as
  you like while a double tap is still one dive.
- **A finished "just once" goal** is tucked away on a later day and offers "Plant again" (a fresh copy): the kit
  remembers the day it was done, so clearing the archive date alone would hide it again.
- **Leaving with the phone's back gesture** cannot be stopped to ask, so an unsaved draft is kept for the visit and
  offered back in a toast. The header's back button asks first.
- **Haptics:** a light tap when a tick starts and at the long-press threshold, not on every touch, so scrolling is quiet.
- **Thirteen launch targets, not ten**: three more breathing patterns of Still Water, asked for in
  `docs/requests/pet-calm--launch-rows.md`. Its "pause" rows are left out until those links open a tool.
- **A goal of ours says when my partner has been** ("Pebble dived for this one today."). The spec only asks for the badge.
- From the fourth plain goal of a day each tick earns 1 Warmth. That is the kit's rule; Forage promises no amounts.

## Known gaps

- **Finish-line cheers cannot arrive yet**: the kit does not attach them (its v1.1). The ribbon, its fold and the
  one-time paw-wave are built and tested with a made-up result (`cheer.test.tsx`), never yet with a real one. Ribbons
  are kept until the app is closed.
- **Launch targets** appear in the editor once their module is in the build.
- **Showing a private goal to a partner needs signal** (the kit opens the document on the server); the editor says so.
- **A shown goal is one shared document in the kit**, so its tiny version, anchor, schedule and area reach the partner's
  phone although no screen shows them. The editor and the goal page say that the whole goal is kept on both phones. The
  fix belongs to the kit: `docs/requests/pet-goals--shown-goal-card.md`.
- **Pauses made before this module noted their first day**, or by another module, count as a pause from today on only.
- Elsewhere in the app, the kit's own rhythm still has the pause fault described above.

## Later (spec v1.1)

Areas and floats, routines and their run screen, times-a-day goals with a unit, the note to self, a settings screen
(hidden areas, the full-haul switch: `celebrateFullHaul` is already honoured), kept ribbons on the goal page.
