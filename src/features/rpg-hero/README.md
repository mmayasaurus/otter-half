# rpg-hero: Tenders

Making a Tender, and the sheet that shows it. Route `/f/rpg-hero`, not listed on a shelf: `rpg-hub` links here through `rpgLinks.hero()`.
Spec: `docs/specs/rpg/rpg-hero.md`.

## What is built

- **The wizard** (`screens/Wizard.tsx`, `screens/steps/`): Look, Name, Origin, Temperaments, Calling, Traits and the signing. Every change is kept
  in a private draft, so any reload comes back to the same step. While it runs, both phones see a live peek of each other's Tender.
- **Signing** (`swearIn.ts`): one Tender, its Memento, its Orders and one feed line, also after a double tap or a reload half-way.
  `useKeepHero.ts` finishes a signing that was cut off, on the next visit to the sheet.
- **Welcome**, for one end or both.
- **The sheet** (`screens/SheetFrame.tsx`, `screens/tabs/`): Sheet, Skills, Growth, Orders and Knacks, for both Tenders. The other half's sheet
  has no controls, no dots and no word about unspent points.
- **Standing Orders** (`orders.ts`, `RuleSheet.tsx`) with a sentence that builds itself, and **Watch Fray try it** (`tryOrders.ts`, `TryIt.tsx`):
  three practice untanglings on the real engine, each move of Fray quoted with the order behind it. Nothing is written.
- **Pair Knacks** (`pair.ts`, `settle.ts`, `KnacksTab.tsx`): sealed picks, then In Sync, Sway or a shell in the air. Both phones may settle
  at once; the save lets one write through and every later step is safe to repeat.
- `/dev` (development builds only): party XP to a chosen level, and the art gallery.

## Where things are

| File | What |
|---|---|
| `draft.ts`, `growth.ts`, `pair.ts`, `orders.ts`, `tryOrders.ts`, `routes.ts`, `core.ts` | the rules, without React |
| `swearIn.ts`, `settle.ts`, `useKeepHero.ts` | everything that writes more than one thing |
| `content/` | names, pair lines, example checks, practice sets and all copy |
| `*.test.ts` | rules, content and copy checks, and the write paths against the save kit's test kit |
| `e2e.play.mjs` | the two-phone run |

Data: `rpg-hero.drafts` (owner only, deleted after signing), the synced setting `rpg-hero.seen`, and everything else through `rpg-save`.

## Different from the spec, and why

- **Rule sheet:** When, Do and On are lists of large buttons, not `Select` menus. The kit's `Select` has no groups, and the "Do" list needs them.
- **A pick and its Sway move in one write** (`rpg.pickKnack(level, id, { swayTo })`), because the save kit offers that. Spec 4.9 has two.
- **Orders check:** `validateOrders` refuses the five `auto:` moves that the suggested Orders themselves use. `orderProblems` lets those five
  through. Request: `docs/requests/rpg-hero--validate-orders-auto.md`.
- **Back** goes to the map when `rpg-hub` is there and to Home when it is not. Links to the Kitbag and the line about the Bunkroom also wait for
  their module.
- **A split seen later** says who holds Sway, without saying whether Sway or the shell decided: the save does not keep that.

## Known gaps

- A split that was settled before this phone looked has no coin animation.
- `/h/other` is the address of the empty place on a Raft with one person, who has no id to link to.

## Later (from the spec, not in v1)

Changing Kin and parts after signing; changing Calling at a chapter's end; a Path ceremony; cosmetic titles; saved loadouts; Knack re-picks
while Tending; trying Orders against a Snarl with Knots; a note left on the other half's sheet; level 30 capstones and full Paths.
