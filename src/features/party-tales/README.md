# Driftwood Tales (`party-tales`)

Short branching stories for two. Both partners read the same pages and vote in secret at every fork. Agree and the tale
runs on; split and it may find a third way, or the tide settles it and changes sides. Now and then a page shows each
partner only half of the scene. Spec: `docs/specs/party/party-tales.md`.

## What is built

- **Six tales** (`content/tales/`): The Midnight Marmalade; The Gull of Pier Nine; Table Four, Again; Vacancy at Number
  Nine; The Velvet Sock Job; Last Exit for Pancakes. Their cards are in `content/index.ts`; the text loads on
  demand.
- **Reading together, any time**, on one play-kit session with one sealed step for each stop. Where a reader is follows from
  the revealed answers (`logic/walk.ts`) and one private bookmark; nothing about the path is stored while a tale is open.
- **By lantern**: both phones on one tale turn the pages together (`logic/lantern.ts`, `hooks/useLantern.ts`).
- **With Barnacle**: the whole of it alone, offline and unpaired, in private documents.
- **Endings**: the finish sequence, keepsakes, the shelf (ours, and mine with Barnacle), the book with both halves, and the
  map of streams followed so far.
- **Doors**: the sixty-second start (`scene`) and Moonpath launches.
- **Checks on the tales**: `logic/validate.ts` walks every path of every tale. `content/content.test.ts` runs it.

## Map of the folder

| Where | What |
| --- | --- |
| `logic/` | pure rules with their tests: votes, walking, validating, the shelf, the lantern, the book, the map |
| `content/` | the tales, their cards and the small helper they are written with |
| `hooks/` | documents and writes; `useReader` and `useSoloReader` return the same `ReaderModel` |
| `screens/`, `ui/`, `art/` | what is drawn |
| `strings.ts` | every word of the interface |
| `dev.tsx` | development only: `/dev/solo?stops=2&at=stop` opens a tale at a place, `/dev/ours?to=/endings` adds two finished readings |

A shipped tale keeps its ids and its structure. A wording fix raises `rev`, in the file and on the card. A change of
structure is a new tale, and the old card gets `retired: true`.

## Trying it

- `node scripts/check.mjs party-tales`
- `node scripts/play.mjs party-tales`: reading apart with one phone offline, a split scene, a reload, a lantern, the ending
  on both sides, the book, the second reading, and putting a tale back.
- `node scripts/play.mjs party-tales --file src/features/party-tales/more.play.mjs`: a whole tale with Barnacle offline,
  three open tales, a fence, Moonpath, and the largest text at 360 px.

## Where it differs from the spec

- **The tide's shell** rests between the two otters under the choices and the reveal. `SessionShell` has no place for it in
  its header.
- **The ending's title** is on the plate. The summary card below says "A new one for the shelf" or "You've been here before.
  Still good.", so that the title is not there twice.
- **A third way** has its authored line on the plank that floats up, and the caption above says only "Two minds, one boat."
- **The first page** shows the cover instead of the air band.
- **Solo endings** open at `/ending/<key>?mine=1`.
- **A solo finish** is quiet, so that play-kit's "first time" line in the feed cannot tell the partner about it.
- **Putting back**: when the session can no longer be withdrawn, it is finished with `left: true`, as in the spec; the same
  is done when a withdrawal is refused.
- **The count of three open tales** leaves out a resting one. Counting it would show that something is hidden.

## Known gaps

- Barnacle's otter is drawn by the stage kit from an id, so in the header it looks like any otter; the knitted cap is only on
  the host line.

## Later (spec 11.7, not built)

Six more tales; a richer map (replay a reading along it, reread a visited page from it); tales written by the couple in a
small guided editor; stamps on a partner's split-scene line; seasonal tales; a "start from this fork" replay; Warm tales
behind the shared heat switch; synthesized ambience for each air.
