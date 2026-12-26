# meta-hub: The Compass

The browsing layer over the feature registry: the `/hub` page, the four pillar pages behind the tab bar, the feature
sheet, pins, recents, "new" dots, the weekly featured pair, "Surprise us", suggestions and invites.

It is **not** a second registry. It reads `useFeatures()` / `loadFeatures()` from `@/core/registry` and derives one
`HubFeature` per manifest. A feature never registers here: a folder with a `feature.ts` is enough.

## What a feature author needs

Nothing to import. Fill in these optional manifest fields so that the hub does not have to guess:

```ts
shelf: 'plan', models: ['shared-state', 'realtime'], minutes: [1, 10],
soloPlay: 'full', offlineSolo: true, keywords: ['shopping', 'groceries'],
```

`HubFeature.derived` lists every field the hub had to fill in. Advice on all real manifests:
`node_modules/.bin/vitest run src/kits/meta-hub/manifests.repo.test.ts`, or `?page=issues` on the demo page. Only
`id.folder`, `spicy.quiet` and `terms.generic` make that test fail.

## Public API (`@/kits/meta-hub`)

```ts
// features (visible ones only)
deriveFeature(f: Feature): HubFeature | null            // null for system features
validateManifest(m: unknown, ctx?: { folder?: string }): ManifestIssue[]
getHubFeature(id): HubFeature | undefined;  isAvailable(id): boolean;  listFeatures(): readonly HubFeature[]
preloadFeature(id): void;  sheetLink(id, invite?): DeepLink

// pure logic
filterFeatures(all, filter, ours?);  searchFeatures(all, query, ours?): { m, score }[];  hash32(s);  raftWeek(serverMs)
featuredFor(serverMs, raftId, all): Featured;  rankFeatures(all, signals, ctx);  surprisePick(pool, seed, roll, rejected)
isNew(id, me, openedIds, nowMs)

// hooks, and suggest() for code outside React
useFeatures(filter?);  useFeature(id);  useFavorites();  useRecents();  useFeatured();  useTileBadges(id)
usePartnerHere(): boolean                               // aboard, and willing to be seen
useInvite(featureId): { incoming, outgoing, canSend, restingToday, send(when), answer(how) }
suggest(ctx);  useSuggestions(ctx?)

// components
<HubScreen/>  <PillarPage pillar/>  <HubRuntime/>  <FeatureTile id size? onPress? badges?/>
<FeatureSheet id inviteId? onClose?/>  <FilterChips value onChange within?/>  <YourTurnStrip pillar? max?/>
<RightNowCard pillar?/>  <SurpriseButton pool?/>

// catalog: SHELVES, SHELF_ORDER, PILLARS, PILLAR_ORDER, CHIP_LABELS, CHIP_ORDER, MODEL_LABELS, timeLabel, isPillar
```

Types are in `types.ts`.

```tsx
import { FeatureTile, suggest, useFavorites } from '@/kits/meta-hub';

const ideas = suggest({ partnerHere, minutes: 5, seed: `${space.id}|${me.id}|${localDay()}`, limit: 3 });
const { ours } = useFavorites();                       // ids pinned by both
return ours.map((id) => <FeatureTile key={id} id={id} size="sm" />);
```

A `FeatureTile` outside the Compass pages opens its own `FeatureSheet`; nothing has to be mounted around it.

## In the shell

`shell.ts` claims `/hub`, `/hub/:pillar`, `/cove`, `/together`, `/play` and `/adventure`, and adds two blocks:
`app.overlay` (`HubRuntime`) and `settings.sections` (`HubSettings`, order 60). `PillarPage` renders
`<ShellBlocks slot="hub.<pillar>" />` under its header while no filter is on.

`HubRuntime` must be mounted once. Without it no opens are recorded, "new" dots never start, answers given offline are
not sent, the two local toasts never show, and `getHubFeature()` keeps treating spicy features as hidden.

URL state: `?f=turns,quick` (chips), `?q=word`, `?sheet=<id>[&invite=<id>]`. `url.ts` is the only file that reads them.

## Data

| Collection | Id | Who writes | Data |
|---|---|---|---|
| `meta-hub.pins` | `{member}.{feature}` | its member | `{ memberId, featureId, at }` |
| `meta-hub.invites` | `{from}.{feature}` | sender sets, recipient answers by compare-and-set | `HubInvite`, plus `today` |
| `meta-hub.opened` | `{member}.{feature}` | its member, **private** | `{ featureId, first, last, n }` |
| `meta-hub.me` | `{member}` | its member, **private** | `{ seen, hiddenBefore?, straightIn?, suggestions? }` |
| `meta-hub.tally` | `raft` | both | `{ invitesJoined?, surprisesTaken?, ourShelf? }` |

Device prefs: `hub.minutes`, `hub.surprise` (`{ day, roll, firsts }`), `hub.pinHintSeen`, `hub.answers`.

## Do and don't

- Do read `memberId` and `featureId` from the document. Never split the id.
- Do ask `usePartnerHere()`, never `usePresence().online`: a partner who is unseen or on a quiet tide counts as not here.
  It reads `at === 'unseen'` and `meta-home.float/{partner}.veil`, the rule in `docs/api/shell.md`.
- Do ask `useAtSea()` (or `isAtSea()` outside React, both in `sea.ts`) for anything that looks or ranks differently
  offline, never `useConnection().online`: it waits two seconds, once for the whole kit, and does not count time in the
  background, so a blip or a cold start never shows the offline look. Only `HubRuntime` reads the bare connection, to
  know when it can send.
- An invite answer leaves the `hub.answers` queue only when it has arrived or when there is nothing left to answer.
  Offline or refused, it is sent again at the next connection.
- Don't show a member's opens, searches or invite answers to the partner. "Not now" is silent by design.
- Don't pay rewards or post to the feed for browsing, pinning, spinning or inviting.
- A feature that only asks whether a neighbour is installed uses `getFeature(id)` from `@/core/registry`, not this kit.
- `ports.ts` is the only file that touches `@/core/notify` and `@/core/rewards`.

## Files

`derive`, `validate`, `filter`, `search`, `featured`, `suggest`, `seed`, `url`: logic. `data`: every write.
`stores`: hooks. `sea`: the offline clock. `gone`: closes what a switched-off tier leaves open. `HubPage`: the frame both page kinds share. `parts`: page sections. `art`: drawings. `strings`: copy.

## Demo and tests

- `http://127.0.0.1:5173/src/kits/meta-hub/dev/demo.html` with `?page=hub|play|together|cove|adventure|settings|issues`,
  `?theme=dark`, `?real=1` (the repository's own features instead of the examples). It signs itself in to a throwaway Raft.
- `node scripts/check.mjs meta-hub`: types and unit tests.
- `node scripts/play.mjs meta-hub`: two phones on the demo page: invites (one way, crossed, at sea), "Not now", private
  recents, Our shelf, the spicier tier on, off and on again, a quiet tide, Surprise, a blip in the signal and a real
  outage.

## Where this differs from the spec

- Badges sit on the icon's corner, not the tile's: on `md` and `lg` the tile corner holds the info button.
- `sm` titles wrap to two lines instead of being cut after one.
- With large text the grid falls to one column of `md` tiles, not `lg` ones, and it does so by available width.
- The "This week" ribbon hangs over the card's top edge. Across the corner it covered the icon.
- `?sheet=` is removed when the sheet opens, not when it closes. Back behaves the same.
- Invites carry an extra `today` counter. A re-invite overwrites its document, so without it re-sends would not count
  towards the five a day.
- "First seen" uses compare-and-set on `meta-hub.me`, which reaches the server by itself, instead of `db.fetch` first.
- `listFeatures()` includes `listed: false` features (check `listed`); shelves, suggestions and Surprise leave them out.
- `stores.ts` is split into `data.ts` (writes) and `stores.ts` (hooks); `HubPage.tsx` and `ports.ts` are extra.
- Four invite lines differ from the spec's examples: Bottle Post refuses a name beside "fancies", "has in mind",
  "thought of" or "pencilled in". A name may only sit beside a finished, generous act; `data.test.ts` lints the filled lines.
- "Partner aboard" is `usePartnerHere()`, not the bare `usePresence().online` of the spec, so that a hidden partner stays hidden.
- `hub.surprise` also keeps the day's first picks. The spec's counter alone made a repeated first pick rare, not
  impossible. When every member of the pool has opened a sheet once that day, the round starts over.
- When both invite each other and one joins, the joiner also settles the other's Bottle Post item (`resolve … 'both'`).
- `TileBadges.fresh` is always `false`, as the spec reserves it.
