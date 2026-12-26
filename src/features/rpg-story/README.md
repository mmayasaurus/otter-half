# rpg-story: Scenes, Crossroads and Tie-ups

Plays every scene of the Adventure: lines, choices, Crossroads votes, checks with dice, the two-ended knot that closes a chapter,
and the Mooring Festival after it. People arrive by a run link (`rpgLinks.run`), a notice, a feed line or the Yarn; the module is unlisted.

Spec: `docs/specs/rpg/rpg-story.md`.

## Routes

| Path in `/f/rpg-story` | Screen |
|---|---|
| `/r/:runId` | the Player; the Page once the run is done and this phone has turned it |
| `/r/:runId/again` | the Page, always |
| `/r/:runId/festival` | what is still open at the party: toast, star, Kettle |
| `/` | "Scenes live on the map." |
| `/dev` | development builds only: opens any scene, alone or on a small walk with pips |

## How it works

- **The page is the truth.** `rpg-story.page.<chapterId>/<runId>` holds a frozen cast, the facts the script asks about and one mark
  per decision. `rules/walk.ts` replays script + page into steps and at most one open gate, the same on both phones.
- `rules/*` are pure (vote, check, pull, outcome, festival, walk). `book.ts` holds every write and the order a scene is
  finished in; each step may be repeated, and `book.test.ts` breaks it at every call.
- `useScene.ts` gathers all a screen reads into one `Scene`. `live.ts` is the garnish channel `rpg-story.live`; nothing depends on it.
- `rpg-story.festivals/<chapterId>` holds toasts, star offers and other names; `rpg-story.lead/main` whose choice comes next.
- `local.ts` keeps the reading place, what has been watched, and a half-written toast on this phone.
- `script.ts` turns every authored shape (flat list, sections, passages, separate festival scene, pulls on the scene or on its snarl)
  into one script. Unknown beats are skipped with a warning in development.

## Deviations from the spec, and why

- Joint-act ids use `.` where the spec writes `#`, and long ones are hashed: receipt keys of the save kit take neither.
- The Sway changes paws when the vote is written, and once more as the first step of finishing if that did not get through.
- In a run that is not for two, a partner who leaves after I sealed does not hold me up: "Go with my answer" records my vote as a plain
  choice, and the other one gets a notice.
- Waiting past `waitUntil` counts as released even if the partner is elsewhere in the Adventure.
- Own presence key `rpgStory` beside the kit's `rpgRun`, which goes away when a run is done: the party goes on after that.
- A tie-up whose chapter was tied from another run finishes as `withdrew`, with nothing in it.
- Flags set by a `give` beat are not read by the same scene.
- If the needs of options leave fewer than two, the next authored ones are shown as well.
- A chapter that is not on the chart (the practice one) lights its knot and skips the chart.

## Later

- The Unsaid (4.12) and the bunk pick (`pick`): v1 plays past both as the spec asks. Naming a legend or a room works where content has it.

## Try it

```bash
node scripts/check.mjs rpg-story
node scripts/play.mjs rpg-story                       # also: --theme dark --w 360, --reduced-motion
node scripts/play.mjs rpg-story --unpaired            # one Tender and Fray
```
