# Building a feature: the quick start

Read this first, then your spec. The other files in this folder are references: open the section you need.
Rules that bind everybody are in `docs/PLATFORM.md`.

| I need… | Read |
| --- | --- |
| to store or sync something | [sdk.md](sdk.md): Quick start, **Write rules**, Recipes |
| a screen, a sheet, a form | [ui.md](ui.md): Rules, "Which component for which job", Screen recipes |
| rewards, notices, the feed, stats, "today" | [services.md](services.md): Quick guidance |
| a turn-based game | [match.md](match.md) |
| both phones at the same moment, or rounds and reveals | [live.md](live.md): section 1 helps you choose |
| a canvas game, seeded levels, timers | [gamekit.md](gamekit.md) |
| sound, haptics, a celebration | [fx.md](fx.md) |
| a Home widget, a route, a badge | [shell.md](shell.md): Quick answers |
| to check, run or look at my module | [tooling.md](tooling.md) |

## Start

1. Copy the shape of `src/features/meta-harness-demo`: `feature.ts`, `App.tsx`, `logic.ts` with `logic.test.ts`,
   `e2e.play.mjs`, `README.md`. It is small, complete and passes. A turn-based game starts from
   `src/features/meta-demo-match`, a live one from `src/features/meta-demo-live`.
2. Put the rules in plain `.ts` files first and test them.
3. Build the screens.
4. Run it on two phones and read the screenshots.

```bash
node scripts/check.mjs us-lists                    # types and unit tests of this module only; run it all day
node scripts/shot.mjs us-lists --theme dark --w 360   # one look at a screen
node scripts/play.mjs us-lists                     # two phones; start it in the background and carry on
```

```ts
// src/features/us-lists/feature.ts: loaded at every start, so keep it tiny
import { defineFeature } from '@/core/registry';

export default defineFeature({
  id: 'us-lists',
  title: 'Lists',
  tagline: 'Groceries, plans, packing',
  icon: '📝',
  load: () => import('./App'),
});
```

```tsx
// src/features/us-lists/App.tsx: mounted at /f/us-lists, owns every path below it
import { db, now, useCollection } from '@/core/sdk';
import { Button, Card, EmptyState, ListRow, Screen } from '@/core/ui';

interface Item { text: string; done: boolean; at: number }
const ITEMS = 'us-lists.items';

export default function App() {
  const { docs, loading } = useCollection<Item>(ITEMS);
  return (
    <Screen title="Lists" footer={<Button block onClick={() => void db.add<Item>(ITEMS, { text: 'Oat milk', done: false, at: now() })}>Add oat milk</Button>}>
      {docs.length > 0 ? (
        <Card padded={false}>{docs.map((d) => <ListRow key={d.id} title={d.data.text} />)}</Card>
      ) : (
        !loading && <EmptyState icon="📝" title="Nothing on the list" body="Whatever you add shows up on both phones." />
      )}
    </Screen>
  );
}
```

## Must know

**Data**

- One small document per item. Never keep a growing array in one document: two phones writing at once would lose items.
- Writes appear at once and are delivered later, also after a restart. Do not wait for them before you update the screen.
- For "both may do this at the same moment" use `db.inc`, or `db.update` with a pure function.
- A secret until both have answered is a sealed document, not a hidden element: the partner's phone must not receive it.
- `now()` for timestamps and `day.today()` for "today". Never `Date.now()` in logic: two phones disagree about it.
- Import from the folder (`@/core/sdk`, `@/core/ui`), never from a file inside it, except where a reference names one.

**Screens**

- Your root renders its own `<Screen>`. It brings the header, the back button, scrolling and the safe areas. Do not add
  `position: fixed`, `h-screen` or a second scroll container.
- Something that lies on top is a `Sheet`, `Dialog`, `Menu` or `toast`. A full-screen layer you draw yourself uses
  `useOverlayLayer`. They all render beside the app, so a z-index of your own never lifts anything above them.
- The phone's back gesture closes the top sheet by itself. A sheet that is a route of its own passes `onClose={nav.back}`.
- With reduced motion every CSS transition is off, so `transitionend` never fires. Put a timer beside it.
- Use tokens (`bg-surface`, `text-ink-2`, `bg-tone`). Tailwind's stock colours do not exist here.
- Check 360 px and the dark theme before you call a screen done.

**Events that must happen once**

- Rewards, feed posts, stats and notices take a `key`. Without it a reload or the other phone does them again.
- Pearls are only for things you both did.
- "Your turn" notices use one `key` per thing, and `notify.clear(key)` when the turn is taken.

**Partner away, or not there yet**

- `usePartner()` is `null` until the partner has joined. Wrap two-player parts in `PartnerGate`, or set
  `needsPartner: true` in the manifest when nothing works alone.
- Presence is a hint. Never make progress depend on the other phone being online, except in a live session.

**Tests and tools**

- `check` judges only your own files. Errors elsewhere are counted, not blamed on you.
- `play` may wait a long time for a browser. Do not start it twice, and do not stop it while it waits.
- The scenario file is read when you start `play`, the app is built when your turn comes. To change the scenario, start again.
- A scenario that opens another feature must contain that feature's id, or its screen is not in the build.
- Never put a file named `tsconfig.json` anywhere in the repository, and never launch Chromium yourself.
- Something in core is wrong or missing? Write `docs/requests/<your-id>--<topic>.md` with the exact signature you want.

## Before you say it is done

`docs/PLATFORM.md` section 15 is the list. The three points missed most often: the partner's side of the flow, the empty and
offline states, and looking at the screenshots.
