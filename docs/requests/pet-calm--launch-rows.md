# pet-calm → pet-goals: six more launch rows

**What.** `src/features/pet-goals/content/launches.ts` has rows for Even Tide, Long Ebb, grounding, release and sound.
"Pin as a goal" in Still Water (`/new?…&launch=<id>`) can name a launch target only when a row exists, so a pinned
Four Corners, Lullaby Count or Double Sip becomes a plain tick goal today.

**Rows wanted** (ids and paths are what Still Water already accepts):

| id | label | path in `pet-calm` | kind |
|---|---|---|---|
| `breath-corners` | Four Corners breathing | `/?tool=breath&pattern=four-corners` | `breath` |
| `breath-lullaby` | Lullaby Count | `/?tool=breath&pattern=lullaby-count` | `breath` |
| `breath-sip` | Double Sip breathing | `/?tool=breath&pattern=double-sip` | `breath` |
| `pause-kind` | Kind Minute | `/?tool=pause&id=kind-minute` | `kindness` |
| `pause-paws` | Paws Up | `/?tool=pause&id=paws-up` | `rest` |
| `pause-savour` | Savour | `/?tool=pause&id=savour` | `gratitude` |

The three `pause-*` rows are for Still Water's stage 2; until then their links open its menu.

**Work-around until then.** The pin link leaves `launch` out for these entries. When the rows exist, add the ids to
the `pin` fields in `src/features/pet-calm/content/entries.ts`.
