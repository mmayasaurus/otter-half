# Otter Half — Platform Contract

Binding for everyone writing code in this repository. `docs/BRIEF.md` is the *what and why*; this file is the
*how*. Where this file and the code under `src/core` disagree once that code exists, **the code and the
owner-written references in `docs/api/*.md` win** — read them before you use an API.

Contents: 1 Stack · 2 Layout and ownership · 3 Working rules · 4 Tooling · 5 Module contract · 6 Navigation ·
7 SDK (data, realtime, identity) · 8 Backend · 9 UI kit and design language · 10 FX and game kit ·
11 Services · 12 Match kit · 13 Live kit · 14 Patterns · 15 Definition of done

---

## 1. Stack (installed — do not add or upgrade packages)

| Area | Package (version) |
| --- | --- |
| UI | react / react-dom 19.3, wouter 3.13 (routing), motion 15 (`import { motion } from 'motion/react'`), lucide-react 1.96 (icons), clsx |
| Build | vite 8.4, @vitejs/plugin-react 6, typescript 7.1 (`./node_modules/.bin/tsc`), tailwindcss 4.3 via `@tailwindcss/vite` (no config file; theme in CSS) |
| Test | vitest 5 (node environment by default; put `// @vitest-environment happy-dom` on the first line of a DOM test), Playwright + Chromium preinstalled globally (`import { chromium } from 'playwright'` works anywhere; never install it) |
| Data helpers | idb-keyval, date-fns 4, qrcode-generator |
| Drag and drop | @dnd-kit/core 6, @dnd-kit/sortable 10, @dnd-kit/utilities |
| Game data | chess.js 1.4, word-list 4 (English word list file) |
| Fonts | @fontsource-variable/nunito (UI/body), @fontsource-variable/fraunces (display) — bundled, no CDN |
| Backend (`worker/`) | hono 5, wrangler 4.177, @cloudflare/workers-types, typescript 7, vitest 5 |

Several of these are newer than your training data. **Look up current docs with the Context7 tools
(`mcp__Context7__resolve-library-id`, then `mcp__Context7__query-docs`; load them with ToolSearch) before using an
API you are not sure about** — especially Tailwind v4, motion, wouter, Vite 8, vitest 5, hono 5, wrangler 4,
Durable Objects.

Path alias: `@/…` → `src/…`. TypeScript is `strict`. No runtime AI, no third-party APIs, no CDNs, no external
assets: art is SVG / CSS / canvas / emoji drawn in code, sound is synthesized, content ships as bundled data.

## 2. Layout and ownership

```
docs/BRIEF.md, docs/PLATFORM.md         product brief, this contract            (main loop only)
docs/api/<area>.md                      reference written by the owner of each core area
docs/specs/<domain>/<module-id>.md      build-ready module specs; docs/specs/<domain>/_overview.md per domain
docs/research/*.md                      research notes
docs/requests/<your-id>--<topic>.md     requests to other owners (see rules)
package.json, vite/ts/vitest configs, index.html, netlify.toml, src/main.tsx, src/styles.css   (main loop only)
scripts/                                dev tooling                             (tooling owner)
worker/                                 Cloudflare Worker + Durable Object      (data owner)
public/                                 manifest, icons, service worker         (shell owner)
src/core/prefs.ts, src/core/nav.ts, src/core/registry/   device prefs, navigation, feature registry (main loop)
src/core/sdk/                           data layer client                       (data owner)
src/core/ui/                            design system                           (ui owner)
src/core/fx/, src/core/gamekit/         juice, sound, haptics, canvas game kit  (fx owner)
src/core/services/                      rewards, inbox, activity, stats, streaks, settings (services owner)
src/core/match/                         turn-based match kit                    (match owner)
src/core/live/                          realtime session kit                    (live owner)
src/core/shell/                         app frame, onboarding, home, hubs, settings, feature host (shell owner)
src/kits/<kit-id>/                      a domain kit — public entry is index.ts(x)   (one owner per kit)
src/features/<module-id>/               a feature module                        (one owner per feature)
```

Import rules: a feature or kit imports only from `@/core/*`, from the kits its spec declares (`@/kits/<kit-id>`),
from installed packages, and from its own folder. Core areas may import each other in this direction only:
`sdk, prefs, nav, registry` ← `ui, fx` ← `gamekit, services` ← `match, live` ← `shell`. Never import another
feature. Never deep-import a kit's internals — only what its `index` exports.

## 3. Working rules (many engineers share this one working tree at the same time)

1. **Edit only the paths you own.** You may read anything. Need a change elsewhere? Write
   `docs/requests/<your-id>--<topic>.md` (what, why, exact proposed signature) and work around it locally.
2. **No git commands that change state** (commit, add, checkout, stash, reset, clean, restore). Only the main loop
   commits. **No package installs**, no edits to root configs. Need a package? Write a request.
3. **Never start, stop or restart the shared dev servers by hand, and never kill processes you did not start**
   (no `pkill node`, no `killall`). If a server is down run `bash scripts/dev-up.sh` (idempotent).
4. Other people's half-written files are in the tree. Whole-project `tsc` / `vite build` / `vitest run` output
   includes their breakage — **use the scoped commands in section 4** and judge only your own paths.
5. Temporary files go in `.tmp/<your-id>/`, screenshots in `.shots/<your-id>/`. Nothing else outside your paths.
6. The repository is **public**. Never write secrets, tokens, real names, emails or personal data anywhere.
7. No placeholders: no `TODO`, no "coming soon" screens, no lorem ipsum, no fake data pretending to be real.
   If you cut scope, say so in your module `README.md` and your final report.
8. Do not weaken checks to pass them (no blanket `any`, `@ts-ignore`, skipped tests, swallowed errors).
9. Originality (BRIEF section 2) applies to code, names, art and content you write.
10. When something you depend on is not built yet: build everything that does not need it first, then re-check.
    Never create or stub files in someone else's path. If it is still missing at the end, wait and re-check
    (`sleep 60`, up to about 15 minutes), then report exactly what you could not verify.

## 4. Tooling

Shared dev servers (already running or started by `bash scripts/dev-up.sh`):
**Vite `http://127.0.0.1:5173`** (hot reload; proxies `/api`, including WebSockets, to the Worker) and the
**local Worker `http://127.0.0.1:8787`** (`wrangler dev`, local D1 + Durable Objects, no Cloudflare login).
Logs: `.tmp/dev/vite.log`, `.tmp/dev/worker.log`.

| Command | What it does |
| --- | --- |
| `node scripts/check.mjs <id-or-path>` | **Your main loop.** Type-checks only that module (reports only errors in its own files) and runs its vitest files. `<id>` is a feature id, kit id, or a path such as `src/core/ui`. |
| `node scripts/play.mjs <id>` | Two-phone browser run of that module's `e2e.play.mjs` (below). Screenshots land in `.shots/<id>/`. Fails on uncaught page errors. Concurrency is limited globally, so it may queue. |
| `node scripts/shot.mjs <route> [--as a\|b] [--theme dark] [--w 360]` | One screenshot of any route as a signed-in partner, to look at your UI. |
| `./node_modules/.bin/vitest run <path>` | Unit tests for a path. |
| `bash scripts/dev-up.sh` | Start whatever shared server is not running. |

Do **not** call `npm` / `npx` for anything; run tools from `./node_modules/.bin/`.

`e2e.play.mjs` — every feature (and every kit with UI) ships one next to its code:

```js
// src/features/us-lists/e2e.play.mjs
export default async function ({ a, b, shot, step, expect }) {
  // a and b are Playwright pages: two phones (390x844, touch) signed in as the two partners of a brand-new
  // Raft, both already open at this feature's route.
  await step('A adds an item, B sees it live', async () => {
    await a.getByRole('button', { name: 'Add item' }).click();
    await a.getByLabel('Item').fill('Oat milk');
    await a.keyboard.press('Enter');
    await expect(b.getByText('Oat milk')).toBeVisible();
  });
  await shot('list-with-item');          // saves both phones side by side
}
```

**Look at your screenshots** (Read the PNG files) and fix what looks broken, cramped or unstyled.

## 5. Module contract

A feature is a folder `src/features/<module-id>/` with at least:

```ts
// feature.ts — tiny, no React imports, no heavy imports (every manifest is loaded at app start)
import { defineFeature } from '@/core/registry';
export default defineFeature({
  id: 'us-lists',                       // = folder name; kebab-case with the domain prefix
  title: 'Lists',
  tagline: 'Groceries, plans, packing — together',
  icon: '📝',                           // one emoji
  load: () => import('./App'),          // default export: the feature's root React component
  widget: () => import('./Widget'),     // optional small home-screen card (keep it light)
  keywords: ['todo', 'shopping'],       // optional, for search
  order: 20,                            // optional sort within its hub (lower first, default 100)
  status: 'ready',                      // 'ready' (default) | 'beta' | 'hidden'
  listed: true,                         // false = not a hub tile (a sub-screen opened by sibling modules)
  needsPartner: false,                  // true = show an invite prompt until the second partner has joined
});
```

Optional hub metadata — fill in what applies, the hub derives defaults for the rest: `shelf` (`'word' |
'puzzle' | 'arcade' | 'board' | 'cards' | 'dice' | 'party' | 'quiz' | 'creative' | 'talk' | 'plan' | 'remember' |
'care' | 'calm' | 'adventure'`), `models` (any of `'coop' | 'versus' | 'async-turns' | 'realtime' |
'shared-state' | 'same-room'`), `minutes: [shortest, longest]`, `soloPlay` (`'full' | 'stand-in' | 'prepare'`),
`offlineSolo`, `tags`, `description` (≤ 280 chars), `contentTier: 'spicy'` (visible only while both partners
have the spicier tier on), `featurable: false` (utilities), `showsConnection: true` (says itself when offline), `atStart` (small work after sign-in), `quickActions` (≤ 3 `{ id, label, icon, link }`),
`todayItem` (a tiny React hook returning `{ id, label, icon, state, link, order } | null` for the home screen)
and `settings: () => import('./Settings')`. Where a spec describes a different manifest shape (`manifest.ts`,
`pillar`, an icon object, `index.tsx`), this section wins: one `feature.ts`, emoji icon, `load`.

`category` (`'cove' | 'together' | 'play' | 'adventure' | 'system'`) and Play `group`
(`'word' | 'arcade' | 'table' | 'party'`) are derived from the id prefix (`pet-`→cove, `us-`→together,
`word-`/`arcade-`/`table-`/`party-`→play, `rpg-`→adventure, `meta-`→system); set them only to override.

- `App.tsx` default-exports the root component. It is mounted at `/f/<module-id>` and owns every path below it.
  It renders inside the app frame with the session ready (`useMe()` never fails) — it must render its own
  `<Screen>` (section 9). It is wrapped in an error boundary and a suspense fallback by the host.
- Also in the folder: pure logic in plain `.ts` files with `*.test.ts` next to them, content as data files
  (lazy-`import()` anything over ~50 KB), `e2e.play.mjs`, and a short `README.md` (what is built, deviations
  from the spec, known gaps, "later" list).
- A kit is `src/kits/<kit-id>/` with `index.ts` or `index.tsx` as its only public entry, tests, and a `README.md`
  documenting its API with examples. Kits have no manifest and no route.
- Data a module stores lives in collections named `<module-id>.<name>` (kits: `<kit-id>.<name>`). `core.*` is
  reserved for the platform. Reading another module's collections is allowed only where its spec or its
  domain `_overview.md` declares them a shared contract; only the owning module or kit writes them.

## 6. Navigation (`@/core/nav`)

History-API routing (wouter). Features never touch `window.location` or wouter directly.

```ts
const nav = useNav();
nav.path                      // path inside this feature: '/', '/list/abc'
nav.match('/list/:listId')    // → { listId: 'abc' } | null
nav.query                     // URLSearchParams of the current screen: nav.query.get('tab')
nav.go('/list/abc')           // push a screen inside this feature;  nav.go(p, { replace: true })
nav.open('us-chat', '/new')   // open another feature (deep link)
nav.back()                    // back; from a cold deep link it goes to the parent path instead of leaving the app
nav.home()
link('us-lists', '/list/abc') // → '/f/us-lists/list/abc' — use for notification and activity links
```

Every screen is reachable by URL and restorable from it (reload, deep link, notification). Keep durable state in
synced documents and the route — not only in React state.

## 7. SDK (`@/core/sdk`) — data, realtime, identity

### Types

```ts
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export interface OtterLook {            // a partner's otter appearance; unknown cosmetic ids must be ignored
  fur: string;                          // hex colour
  belly: string;                        // hex colour
  eyes?: 'round' | 'sleepy' | 'sparkle' | 'wink';
  hat?: string; accessory?: string; held?: string; pattern?: string;   // cosmetic ids
  [key: string]: unknown;
}
export interface Member { id: string; name: string; color: string; otter: OtterLook; joinedAt: number }
export interface Space  { id: string; name: string; createdAt: number; members: Member[] }   // 1 or 2 members
export interface Session {
  status: 'loading' | 'signed-out' | 'ready';
  space: Space | null; me: Member | null; partner: Member | null;     // partner is null until they join
}

export interface Doc<T = any> {
  coll: string; id: string;
  data: T;                              // null when `locked`
  rev: number;                          // server revision; 0 = created locally, not confirmed yet
  createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;   // epoch ms, member ids
  private: boolean;                     // hidden from the other partner (or sealed, see below)
  locked: boolean;                      // the partner's sealed doc: you know it exists, content hidden
  pending: boolean;                     // has local writes the server has not confirmed yet
}
export interface WriteOpts {
  ifRev?: number;                       // compare-and-set: apply only if the doc's rev equals this (0 = must not exist)
  private?: boolean;                    // on create: only the author can see it (the partner sees nothing at all)
  sealed?: string;                      // on create: hidden until BOTH partners have written a doc with this same
}                                       // seal key in this collection — then the server reveals both at once
export type BatchOp =
  | { op: 'set';   coll: string; id: string; data: Json; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: WriteOpts }
  | { op: 'inc';   coll: string; id: string; field: string; by: number }
  | { op: 'del';   coll: string; id: string; opts?: WriteOpts };
export class ConflictError extends Error {}   // ifRev did not match (the local change is rolled back)
export class OfflineError  extends Error {}   // the operation needs the server and we are offline
```

### Documents

```ts
import { db, newId, now } from '@/core/sdk';

db.get<T>(coll, id): Doc<T> | undefined             // sync, from the local cache
db.list<T>(coll): Doc<T>[]                           // sync, cache, ordered by id (ids from newId() sort by time)
db.load(coll): Promise<void>                         // make sure a collection is loaded (cache, then server)
db.fetch<T>(coll): Promise<Doc<T>[]>                // load + list
db.set<T>(coll, id, data, opts?): Promise<Doc<T>>   // create or replace (last write wins)
db.add<T>(coll, data, opts?): Promise<Doc<T>>       // set with a fresh newId()
db.merge<T>(coll, id, patch, opts?): Promise<Doc<T>>   // JSON merge patch: keys set to null are removed, arrays are
                                                       // replaced whole, nested objects merge; creates the doc if missing
db.inc(coll, id, field, by): Promise<Doc>            // atomic add on a numeric field ('score' or dotted 'a.b');
                                                     // both partners' increments always both count
db.del(coll, id, opts?): Promise<void>
db.reveal(coll, id): Promise<Doc>                    // make my private doc visible to my partner (one-way)
db.update<T>(coll, id, fn: (cur: T | undefined) => T | null | undefined, opts?): Promise<Doc<T> | undefined>
                                                     // read → fn → compare-and-set, retried on conflict (≤ 5);
                                                     // fn returns undefined: nothing changes, null: delete
                                                     // (specs that warn "undefined deletes" predate this)
db.batch(ops: BatchOp[]): Promise<void>              // applied together on the server, all or nothing (≤ 100 ops)
db.subscribe(coll, cb: () => void): () => void       // local change listener (the hooks below use this)
db.flush(): Promise<void>                            // resolves when every queued write has been confirmed
newId(): string                                      // unique, time-sortable, same order on both phones
now(): number                                        // server-synchronised epoch ms — use instead of Date.now()
```

Write semantics — **read this, it shapes your UI**:

- **Plain writes are optimistic and offline-safe.** `set / add / merge / inc / del` apply to the local cache
  immediately (subscribers fire, `doc.pending` is true), are queued durably, and are delivered when online. Their
  promise resolves as soon as the change is applied locally — never block a screen on the network for them.
  A write the server later rejects is rolled back and reported through a global toast.
- **Compare-and-set needs the server.** Any write with `ifRev`, `db.update`, `db.reveal` and any `db.batch`
  containing `ifRev` resolves only after the server answers; it rejects with `ConflictError` (someone else changed
  the doc — re-read and retry or tell the user) or `OfflineError`. Use it for turn-based moves, claiming, spending.
- Both phones converge: every change reaches the other phone within about a second while both are online, and on
  the next connection otherwise. Do not poll.
- **Many small documents, never one big array.** One list item / message / move = one doc. Limits: document JSON
  ≤ 64 KB, ids and collection names ≤ 80 chars of `[A-Za-z0-9._-]`.
- **Big append-only logs** (chat, journals): shard the collection by month — `us-chat.msgs.2026-12` — load the
  current and previous month, and load older months on demand.
- **Private** docs are for things the partner must not see at all (private journal, a draft surprise).
  **Sealed** docs are for "both answer, then reveal": write `db.set(coll, myId, answer, { sealed: roundKey })`;
  until the partner has done the same you see their doc with `locked: true` and `data: null` (so you can show
  "Sam has answered"); the moment both exist the server reveals both.
- Hidden information in games (hands, ships, a shuffled deck) is kept by the **honour system**: store it in the
  shared state and simply do not show it. Use private or sealed docs only where a real surprise matters.

### React hooks

```ts
useCollection<T>(coll): { docs: Doc<T>[]; loading: boolean }      // live; `docs` keeps its identity until it changes
useDoc<T>(coll, id | null | undefined): { doc: Doc<T> | undefined; data: T | undefined; loading: boolean }
useSession(): Session
useMe(): Member                         // safe inside any feature
usePartner(): Member | null             // null until the second partner joins — always handle it
useMembers(): Member[]                  // me first
useSpace(): Space
useConnection(): { online: boolean; syncing: boolean; pendingWrites: number }
```

Filter and sort with `useMemo` over `docs`. `loading` is true only until the first local-cache read finishes
(milliseconds) — show cached data immediately, do not show spinners for sync.

### Realtime (both phones online; nothing is stored)

```ts
import { channel, useChannel, usePresence, setPresence } from '@/core/sdk';

const send = useChannel<Msg>('arcade-blocks.live', (msg, fromMemberId) => { … });   // returns a stable send()
const ch = channel<Msg>('arcade-blocks.live'); ch.send(msg); const off = ch.on((msg, from) => {});
usePresence(): { online: boolean; at: string | null; lastSeen: number | null; state: Record<string, Json> }  // partner
setPresence({ typing: true })           // small ephemeral state shown to the partner; cleared on disconnect
```

Channel messages are best-effort (dropped when either side is offline, ≤ 16 KB, not echoed to the sender). Anything
that must survive goes in documents. Channel names are namespaced like collections.

### Images

```ts
import { blobs } from '@/core/sdk';
const { id, url, width, height } = await blobs.upload(fileOrBlob, { maxEdge: 1600 });   // compresses on the phone
<img src={blobs.url(id)} />             // store the id in a document, never the bytes
await blobs.remove(id);
```

### Session (used by the shell; features rarely need it)

`session.createSpace`, `session.joinSpace(code, me)`, `session.invite()`, `session.updateMe(patch)`,
`session.updateSpace(patch)`, `session.linkDevice()`, `session.claimDevice(code)`, `session.signOut()`,
`session.exportAll()`, `session.deleteSpace()` — see `docs/api/sdk.md`.

Dev and tests: `POST /api/dev/pair` (local Worker only) creates a Raft with two members and returns two device
tokens; opening any app URL with `#devtoken=<token>` in a dev build signs that page in. `scripts/play.mjs` and
`scripts/shot.mjs` do this for you.

## 8. Backend (`worker/`) — one generic Worker, no per-feature code

- Hono app on Cloudflare Workers. **Directory data in D1** (binding `DB`, database `otter-half`): spaces,
  members, hashed device tokens, invite and device-link codes, image blobs, rate limits. **Each Raft's documents
  live in its own SQLite-backed Durable Object** (binding `RAFT`, class `RaftRoom`, addressed by space id), which
  is the single writer: it applies operations in order, assigns a per-space `seq` and per-doc `rev`, enforces
  compare-and-set, privacy and sealing, keeps tombstones, and fans changes out over hibernatable WebSockets.
- Auth: a random device token per device, stored in `localStorage`, sent as `Authorization: Bearer`, only its
  SHA-256 hash stored server-side. Pairing: creator gets a short invite code (unambiguous alphabet, expires,
  single use, rate-limited). No email, no passwords, no third parties. A Raft has at most two members.
- REST (JSON): `POST /api/spaces`, `POST /api/spaces/join`, `GET|PATCH /api/me`, `PATCH /api/space`,
  `POST /api/invite`, `POST /api/devices/link`, `POST /api/devices/claim`, `GET /api/docs?coll=&since=`,
  `POST /api/docs/batch`, `PUT|GET|DELETE /api/blobs/:id`, `GET /api/export`, `DELETE /api/space`,
  `GET /api/time`, `GET /api/health`, `GET /api/ws?token=` (WebSocket upgrade), dev-only `POST /api/dev/pair`.
- The one exception to "no per-feature code" is web push (`/api/push/*`, `worker/src/push.ts`): it imports the pure parts of
  `meta-push`, `meta-notify` and `meta-voice`, because the server must decide whether a sleeping phone may ring, by the same
  rules as the app; so a syntax error saved in one of those files stops the shared local Worker for everyone.
- The browser calls `${import.meta.env.VITE_API_URL ?? ''}/api/…` (empty in dev → Vite proxy; the deployed Worker
  URL in production, with CORS limited to the app's origins).

## 9. UI kit (`@/core/ui`) and design language

**Look: a cozy coastal storybook.** Warm sand and cream surfaces, deep kelp-teal as the primary, coral as the
accent, sunny shell-gold and pearly lilac for the currencies. Chunky rounded shapes, soft layered shadows, gentle
wobble and squash in motion, hand-made feeling SVG. Display type **Fraunces** (soft, characterful serif) for
titles and numbers that matter; **Nunito** for everything else. Dark theme **"Night Cove"**: deep navy-teal water
with warm lantern highlights — never pure black, never neon. It should feel like a place, not a dashboard.
Avoid generic app-template looks: no default blue, no flat grey cards on white, no purple gradients.

Use **semantic tokens only** (Tailwind utilities generated from the theme), never raw hex or Tailwind palette
colours, so both themes work:

| Token | Utilities | Meaning |
| --- | --- | --- |
| `bg`, `surface`, `surface-2` | `bg-bg` `bg-surface` `bg-surface-2` | app background, cards, inset/raised alternate |
| `ink`, `ink-2`, `ink-3` | `text-ink` `text-ink-2` `text-ink-3` | primary, secondary, muted text |
| `line` | `border-line` | borders and dividers |
| `primary`, `primary-ink`, `primary-soft` | `bg-primary text-primary-ink` `bg-primary-soft` | main actions |
| `accent`, `accent-ink`, `accent-soft` | … | highlights, hearts, "new" |
| `good`, `warn`, `bad` (+ `-soft`) | … | status |
| `shell`, `pearl` (+ `-soft`) | … | the two currencies |
| `cove`, `together`, `play`, `adventure` (+ `-soft`) | … | category accents |

Also: `font-display`, `font-body`; `rounded-card`, `rounded-pill`; `shadow-card`, `shadow-pop`;
`pt-safe pb-safe pl-safe pr-safe` (safe-area padding). Touch targets ≥ 44 px. Layout for 360–430 px wide portrait;
never horizontal page scroll; the main action sits in the thumb zone (bottom).

Components (exact props in `docs/api/ui.md` — read it):

- Layout: `Screen` (`title`, `subtitle?`, `back?`, `actions?`, `footer?`, `scroll?`, `padded?`, `tone?`) — the page
  scaffold every screen uses: sticky header with back, scrolling body, optional sticky footer, safe areas.
  `Section`, `Card`, `ListRow`, `Divider`, `Stack`/`Row` helpers.
- Actions: `Button` (`variant: 'primary'|'secondary'|'ghost'|'danger'|'accent'`, `size`, `block`, `loading`,
  `icon`), `IconButton` (needs `label`), `Chip`, `SegmentedControl`, `Tabs`, `Fab`.
- Inputs: `TextField`, `TextArea`, `Select`, `Switch`, `Checkbox`, `Slider`, `Stepper`, `EmojiPicker`
  (all controlled: `value` + `onChange(value)`; all take `label`).
- Overlays: `Sheet` (bottom sheet), `Dialog`, `confirmDialog(opts): Promise<boolean>`,
  `promptDialog(opts): Promise<string | null>`, `toast(message, opts?)`, `Menu`.
- People: `Avatar` (`member`, `size`, `presence?`), `AvatarPair`, `OtterAvatar` (`look`, `size`, `mood?`),
  `WaitingForPartner`, `PartnerGate`.
- Feedback: `Badge`, `ProgressBar`, `ProgressRing`, `EmptyState` (`icon`, `title`, `body?`, `action?`),
  `Spinner`, `Skeleton`, `Countdown`, `TimeAgo`, `Currency` (`kind: 'shells' | 'pearls'`, `amount`).
- Helpers: `cx`, `formatRelative`, `formatDay`, `formatClock`, `useKeyboardInset`.

Motion uses the `motion` package; honour reduced motion (`useReducedMotion()` from `@/core/fx`). Copy voice: warm,
short, lightly witty, gender-neutral, never guilt-trippy (BRIEF design laws). Empty states invite, errors
reassure and say what to do next.

## 10. FX (`@/core/fx`) and game kit (`@/core/gamekit`)

```ts
import { sfx, haptics, celebrate, floatText, useReducedMotion } from '@/core/fx';
sfx.play('tap' | 'pop' | 'success' | 'fail' | 'coin' | 'pearl' | 'levelup' | 'whoosh' | 'place' | 'slide' | 'flip'
       | 'match' | 'combo' | 'error' | 'notify' | 'win' | 'lose' | 'tick' | 'splash' | 'dice', { volume?, pitch? });
sfx.tone(freq, seconds, opts?)          // custom synthesized blip
haptics.tap() | .light() | .medium() | .heavy() | .success() | .error()
celebrate('confetti' | 'shells' | 'pearls' | 'hearts' | 'stars', opts?)   // full-screen burst
floatText('+5', elementOrPoint)         // little rising number
```

All of it respects the device preferences (`@/core/prefs`: sound, music, haptics, reduced motion) — never play
sound or vibrate except through these.

```ts
import { GameCanvas, useGameLoop, createLoop, createInput, rng, dailySeed, createParticles, ease, lerp, clamp,
         makeGrid, DPad, ActionButton, GameHud, PauseOverlay, GameOver } from '@/core/gamekit';
rng(seed).next() | .int(min, max) | .pick(arr) | .shuffle(arr) | .chance(p) | .fork(label)   // deterministic
dailySeed(key?)                         // identical on both phones for the same local day and Raft
```

`GameCanvas` is DPR-aware, sized to its container, works in logical coordinates, pauses when hidden. `createInput`
turns pointer events into taps, swipes, drags and long-presses. Game logic stays pure and seeded (same seed →
same game on both phones) and unit-tested; rendering reads state. Target 60 fps on mid-range phones; no layout
thrash in the loop; pool objects. See `docs/api/gamekit.md`.

## 11. Services (`@/core/services`)

```ts
import { rewards, useWallet, notify, useInbox, activity, useActivity, stats, useStats, day, streaks, useStreak,
         useSpaceSetting, useMySetting, useMutualOptIn } from '@/core/services';

rewards.grant({ feature, reason, shells?, pearls?, xp?, key? })   // → amounts actually granted after daily caps.
                                        // `key` makes it idempotent: the same key pays out once per Raft, ever.
rewards.spend({ feature, reason, shells?, pearls? })              // → false when the couple cannot afford it
useWallet()                             // { shells, pearls, xp, level, levelProgress } — one shared couple wallet

notify.partner({ feature, title, body?, link?, kind?: 'turn' | 'nudge' | 'gift' | 'info', key? })
notify.clear(key)                       // e.g. when the turn has been taken; unread items badge the feature tile
                                        // { who: 'me' | 'partner' } withdraws it from one inbox only
useInbox()                              // { items, unread, markRead, markAllRead }

activity.post({ feature, text, icon?, link?, together?, key? })   // text is a predicate: "won Four in a Row"
useActivity(limit?)                     // newest first

stats.record(feature, { result?: 'win' | 'loss' | 'draw' | 'done', score?, vs?: 'partner' | 'ai' | 'solo', mode? })
useStats(feature)                       // { me, partner, h2h: { me, partner, draws } } incl. plays, wins, bestScore

day.today() | day.key(ts) | day.diff(a, b) | day.weekKey(ts)      // local-day keys 'YYYY-MM-DD'
streaks.mark(key)                       // idempotent per day;  useStreak(key, memberId?) → { count, best, doneToday }

useSpaceSetting(key, fallback)          // [value, set] shared by both partners
useMySetting(key, fallback)             // [value, set] synced across my devices
useMutualOptIn(key)                     // { mine, theirs, active, set } — active only when BOTH switched it on
```

Reward sizes (keep the economy sane; the service also enforces daily caps): small action 1–3 Shells · finishing a
casual game 5–10 · a win +5 · a daily ritual 10–20 · Pearls only for *together* moments (both did it today, a
co-op win, a shared milestone): 1, or 3–5 for a big one. Always pass an idempotency `key` for one-time payouts
(`'<feature>:<thing-id>'`). Never invent another currency. Post to the activity feed only for moments worth
telling the partner about — not every tap.

## 12. Match kit (`@/core/match`) — turn-based games in a few lines

```ts
import { defineGame, createMatchFeature, useMatch, useMatches, MatchLobby, MatchShell, IllegalMove } from '@/core/match';

export const game = defineGame<State, Move, Config>({
  id: 'table-four-in-a-row', name: 'Four in a Row',
  setup: ({ players, rng, config }) => initialState,          // players: [memberId, memberId | 'ai']
  turn: (s) => 0 | 1 | 'both' | null,                         // whose move (seat index); null = over
  move: (s, move, seat, { rng, now }) => nextState,           // pure; throw new IllegalMove('why') when invalid
  result: (s) => null | { winner: 0 | 1 | 'draw', reason?, scores? },
  ai: (s, seat, level, rng) => move,                          // optional built-in opponent: 'easy' | 'medium' | 'hard'
  summary: (s) => 'Move 12',                                  // optional one-liner for lobby rows
});
export default createMatchFeature(game, Board);               // lobby at '/', a match at '/m/:id'
// Board props: { state, mySeat, myTurn, play(move), match, opponent, lastMove }
```

The kit stores each match as one document in `<feature-id>.matches`, applies moves with compare-and-set, sends and
clears "your turn" notifications, plays the AI seat locally, records stats and head-to-head, grants rewards and
posts results once (idempotent), and provides the lobby (your-turn first, new game versus partner or versus the
otter AI, history) and the in-match frame (both otters, whose turn, resign, rematch). Write the rules as a pure,
unit-tested module; draw the board; done. Every match game must be fully playable **async** (moves hours apart)
and versus AI when the partner is away, unless its spec says otherwise.

## 13. Live kit (`@/core/live`) — both online, or a shared room

```ts
import { useLiveSession, LiveLobby, useRoom, syncedCountdown } from '@/core/live';

const live = useLiveSession<State, Input>({ feature, init, reduce?, tickHz? });
// live.phase: 'idle' | 'lobby' | 'countdown' | 'playing' | 'ended'; live.isHost; live.ready; live.partnerConnected
// live.state; live.send(input); live.setState(next) (host); live.setReady(b); live.start(); live.end(result)
<LiveLobby session={live} />            // ready check with both otters, "invite partner" nudge, solo fallback

const room = useRoom<RoomState>(feature, roomId, initialState);
// a durable shared room document (phase, round, scores …) either partner advances; survives reloads and
// works when the two are on different schedules: room.state, room.update(fn), room.reset()
```

Realtime games are host-authoritative (the host simulates and relays; the guest sends inputs and renders
snapshots), start on a server-clock countdown, pause with a friendly overlay if a phone drops, and always offer a
solo mode. Party and conversation games usually want `useRoom` plus sealed documents rather than a live session.

## 14. Patterns to follow

- **Partner away?** Every screen answers "what can I do alone right now?" — solo mode, AI seat, leave something
  for them, or a warm "waiting" state with a nudge button (`notify.partner`, at most once per hour per thing).
- **Not paired yet** (`usePartner() === null`): features still open; two-player actions show `PartnerGate`.
- **Async first:** state lives in documents; either phone can resume anything after a reload.
- **Once-only effects** (rewards, feed posts, notifications for an event) take a deterministic `key`.
- **Time:** `now()` for timestamps, `day.today()` for "today", never `Date.now()` in logic. Pass time and
  randomness into pure functions so tests are deterministic.
- **Performance:** lazy-load heavy content; virtualise long lists; no work in render loops; images via `blobs`.
- **Accessibility:** real `<button>`s and labels, visible focus, colour never the only signal, text scales to
  200%, reduced motion honoured, game alternatives to drag where feasible.
- **Content:** freshly written, inclusive, PG-13; spicier tiers only behind `useMutualOptIn`.

## 15. Definition of done (a module is not finished until all of these hold)

1. Its spec's v1 scope works end to end; nothing stubbed. Deviations are listed in the module `README.md`.
2. `node scripts/check.mjs <id>` is clean: no type errors in its files, its unit tests pass. Rules, scoring,
   generators and other pure logic have real tests.
3. `node scripts/play.mjs <id>` passes a two-phone scenario covering the main flow including the partner's side,
   and you have **looked at the screenshots** at phone size and fixed what looked wrong.
4. Empty, loading, error, offline and not-yet-paired states are handled and friendly.
5. Built from the UI kit and semantic tokens; works in both themes; no horizontal scroll at 360 px.
6. Rewards, notifications, activity and stats are wired as the spec says, with idempotency keys.
7. No console errors, no network requests other than `/api`, nothing written outside its own collections.

## 16. The meta layer — cross-cutting kits on top of the services

The cross-cutting systems specified in `docs/specs/meta/` (reward keys and the economy config, Together Days
and the Tide Chart, the notice router and feed, hub, home, onboarding, settings, keepsakes, seasons, push,
recaps, tone of voice) are kits in `src/kits/meta-*/`, built **on top of** the services of section 11.

1. **One store of record.** The section 11 services stay the store of record for wallet balances and Bond XP
   (`rewards`), the inbox (`notify`), the feed (`activity`), `stats`, `day`, `streaks` and settings. A meta kit
   never keeps a second wallet, inbox or feed. Where a meta spec names its own collection for something a
   service already stores, the kit uses the service and adds only what is new (reward-key config, caps, pairs,
   ledger view, day stamps, notice classes, …) in collections named `meta-<kit>.<name>`. If a service cannot
   carry what a kit needs, the kit's owner files `docs/requests/<kit-id>--<topic>.md`; it does not fork.
2. **Both APIs work and hit the same data.** `rewards.grant({ …amounts })` of section 11 and the key-based
   grants of `meta-economy` pay into the same wallet under the same idempotency rule; the same holds for
   `notify`/`activity` and `meta-notify`. Feature authors follow their spec: when it names a meta facade that
   does not exist yet, use the section 11 service (amounts from the reward-size guidance) and say so in the
   module README — a later pass switches the call.
3. **Facades.** A meta kit's public API is re-exported from a facade folder that the kit's owner also owns:
   `src/core/copy` (meta-voice), `src/core/rewards` (meta-economy), `src/core/days` (meta-rhythm),
   `src/core/notify` and `src/core/feed` (meta-notify), `src/core/keepsakes` (meta-keepsakes),
   `src/core/almanac` (meta-seasons), `src/core/consent` (meta-settings). A facade is an `index.ts` of
   re-exports and nothing else. Every module may import facades. Meta kits may import each other only through
   facades. `src/core/registry` stays with the lead; `meta-hub` builds on it.
4. **Screens and blocks reach the shell through shell extensions**, never by editing `src/core/shell`. A kit
   adds `src/kits/<kit-id>/shell.ts`:

   ```ts
   import { defineShell } from '@/core/registry';
   export default defineShell({
     id: 'meta-economy',
     routes: [{ path: '/purse', load: () => import('./screens/Purse'), tab: 'home' }],
     blocks: { 'home.cards': [{ id: 'purse', load: () => import('./blocks/PurseCard'), order: 40 }] },
   });
   ```

   - `routes`: full screens at shell paths (`'/'` is Home, `'/logbook/*'`, `'/join/:code'`; never below `/f/`).
     The screen gets `{ params }`, renders its own `Screen`, and may set `fullscreen: true` (no tab bar),
     `tab`, and `showsConnection: true` (it says itself when the phone is offline, so the shell's strip stays away). A kit route wins over the shell's built-in screen for the same path; `priority` breaks ties.
   - `blocks`: pieces rendered inside named slots. Slots every shell build renders: `app.overlay` (once, above
     everything), `home.top`, `home.cards`, `home.bottom`, `settings.sections`, `hub.cove`, `hub.together`,
     `hub.play`, `hub.adventure`. A kit may define more slots for its own screens with
     `<ShellBlocks slot="meta-home.today" />` so other kits can contribute to them.
   - `shell.ts` is bundled eagerly: import only types and `defineShell` in it; reach everything else through
     `load: () => import(…)`.
   - API (`@/core/registry`): `defineShell`, `useShellRoute(path)`, `findShellRoute(path)`,
     `useShellBlocks(slot)`, `<ShellBlocks slot props? />`, `<ShellRouteView match fallback? errorFallback? />`.
5. **Standalone first.** Every meta screen must also be reachable before the shell mounts it: a kit with
   screens ships a demo page (`src/kits/<id>/dev/demo.html`) and verifies its shell routes on two phones once
   the shell is up.
