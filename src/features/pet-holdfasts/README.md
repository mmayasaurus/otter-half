# Holdfast Garden (`pet-holdfasts`)

A kelp garden under the Float for the things a couple wants more of. Every time one happens in real life, its stalk
climbs. It only ever grows. Spec: `docs/specs/pet/pet-holdfasts.md`.

## What is here

| Folder | Contents |
| --- | --- |
| `logic/` | pure rules and their tests: `canopy` (goal, wording), `growth` (fold, checkpoint, owed rewards, history beads, view), `bed` (row state and order), `form` (editor draft), `seen` ("Since you were here"), `window` (7 days, care range). `effects` pays out. `useGarden` joins everything and keeps checkpoints up to date |
| `content/` | 40 templates in eight groups, and every word on screen |
| `scene/` | the SVG garden: `geometry` (pure), `Stalk`, `GardenScene` and the detail portrait, `SandPuff`, `garden.css` (colours mixed from theme tokens only) |
| `screens/`, `ui/` | garden, gallery, editor, detail; bed row, join sheet, moment cards, bead string, juice |

## How growth works

- `pet-holdfasts.stalks/<itemId>` is a **checkpoint**. The screen always shows `liveStalk()`: the checkpoint plus a pure
  fold of the kit's cached care entries. A tick is therefore visible at once, on either phone, with or without signal.
- Entries older than 11 minutes (past the kit's undo) are folded in by compare-and-set. The canopy and the Twin Pearl
  are stamped at once, so an undo cannot take them back.
- Rewards come from the document: `owedEffects()` lists what `paid` does not cover yet. An app closed at the wrong
  moment loses nothing, and the reward keys make a second phone a no-op.
- `pet-holdfasts.me/<memberId>` (private) remembers what I have been shown.

## Choices where the spec left room, or where this differs

- **Lantern reward timing.** The lantern shows at once, but its Shells follow after the 11-minute settle, because only a
  settled entry is in the checkpoint.
- **Care range** also reaches back to the first of last month (the kit holds those months anyway), so a partner's
  ticks from a week without signal still count.
- **Checkpoint passes wait** until the connection has finished syncing. Folding half-arrived months could skip an entry.
- **`grew` and `lantern` lines** appear in a small status line over the scene: `CareToast` takes no extra text.
- **`historyBeads`** takes the list of days and my rest days as arguments instead of `today` and a count.
- **The settings sheet** has one button, "Bring back cards I set aside".
- **A paw card also shows** to a partner who has not joined; "Add your paw" joins first.
- **A paw added after midnight** counts for the day it was asked for, as in the kit, so today stays open. With mine done
  for today, an older mark of my partner's no longer offers a paw: it settles by itself.
- **A mark that settles** while the garden is open lights its bulb without a sound or a line.
- **Known limit.** If the server refuses one old month of care entries while newer ones load, a checkpoint pass can move
  past that month, and spans that were never folded from it are not counted. The kit offers no per-month loading state.

## Later (not built)

Residents and their screen, invitations, finish-line cheers, the Low Tide rescale for Twins (`foldEntries` already takes
`restDays`), a "Gone to seed" list with Replant, a home widget, template `launch` links, resting only my half of a Twin.
