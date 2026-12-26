# Us (the Almanac)

`us-almanac`, at `/f/us-almanac`: one page about the two of you. How long it has been, what is coming, what you have
done here, where you both are. It keeps no list of its own that matters: the facts live in `@/kits/us-common-kit`.
Spec: `docs/specs/us/us-almanac.md`.

## What is here

| Address | Screen |
| --- | --- |
| `/` | The page: header, celebration card, counter, milestones, key dates, numbers, on this day, places, settings |
| `/setup` | Three skippable questions, offered once per person; again from Together settings |
| `/milestones`, `/milestone/:id` | Ahead by year, behind newest first, or straight to one |
| `/dates`, `/dates/new`, `/dates/new?kind=`, `/date/:id` | All key dates and the editor (the fixed row opens the together-since sheet) |
| `/numbers` | Every number that is not nought |
| `/bigger-than-an-app` | The calm page |

## Where things live

- Pure and unit-tested: `days`, `units`, `since`, `milestoneView`, `keyDateView`, `numbers`, `places`, `widgetLine`.
- Words: `content/copy.ts` (screens), `content/celebrations.ts` (card lines), `content/bigger.ts` (spec 6.6, verbatim).
- `platform.ts` is what this module asks of the app; `hooks.ts` is the wiring; `App.test.tsx` runs the real screens, kit
  and services over the in-memory data layer in `testing/fake.ts`.

## Data

| Where | What |
| --- | --- |
| `us-almanac.seenMilestones/<id>` (private) | Celebration cards I have celebrated or put away |
| space setting `us-almanac.sinceNote` | Who last moved the together-since date, from what, and a change count |
| my settings `us-almanac.unit`, `us-almanac.setupDone` | How I read the counter; whether setup has met me |
| presence `usAlmanac`, channel `us-almanac.live` | "Both here", and a cheer; nothing stored |

Milestone rewards, keepsakes and feed lines are the kit's (`moment`, `keep`), under ids both phones share, so they
happen once however many phones notice.

## Different from the spec, and why

- The counter menu reads "Show as days", "Show as weeks" and so on: `Menu` has no group headings.
- The otters hop, looking excited, instead of raising a paw: `OtterAvatar` has no such pose.
- Games played are read through `stats.get` with one subscription, not through a mounted probe per game.
- A milestone row leaves the weekday out of its date when the note beside it already names it ("Mar 30, 2027 · a Tuesday"),
  and the four kind glyphs are drawn as SVG, because phones render the characters differently or not at all.
- The kit now lets a new date stand overnight before it notices milestones. This page still does so at once when the date
  is set for the first time (spec 4.5, checklist 6); a date changed within the last week waits for the kit.
- With very large text the header puts the Bond pill under the otters, and a date's buttons go under its row.

## Known gaps

- Rows and numbers of sibling features appear when those features are installed; until then they are absent.

## Later

Fun facts and Firsts (v1.1: spec 3.8, 3.10, 4.9, 4.10, 6.4), and everything the spec lists as later.
