# Tooling (`scripts/`)

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

How to check, run and look at a module. All commands run from the repository root. Never use `npm` or `npx`.

| Command | Use it to |
| --- | --- |
| `node scripts/check.mjs <id-or-path>` | type-check one module and run its unit tests; run it all day |
| `node scripts/play.mjs <id>` | run the module's two-phone scenario, `e2e.play.mjs` |
| `node scripts/shot.mjs <route>` | take one screenshot of a screen |
| `node scripts/play-all.mjs [--only us-]` | run every module's scenario (lead, integrators) |
| `node scripts/verify-all.mjs [--quick]` | check the whole project, with a bundle report (lead, integrators) |
| `bash scripts/dev-up.sh` | start whichever shared server is down |

`src/features/meta-harness-demo` is a complete small feature with a passing scenario. Copy it when you start one.

**Exit status** of `check`, `play`, `play-all` and `verify-all`: `0` passed, `1` failed, `2` could not run (wrong
arguments, no scenario, server down). `shot`: `0` saved, `1` saved but the screen never became ready, `2` could not run.

## Queues: a command may wait before it starts

About a hundred people share four CPU cores, so the scripts take turns:

| Queue | Shared by | At once | Change with |
| --- | --- | --- | --- |
| browser | `play`, `play --file`, `shot`, `play-all` | 5 | `OH_PLAY_MAX` |
| unit tests | `check` | 4 | `OH_CHECK_MAX` |
| types | `check` | 2 | `OH_TYPES_MAX` |

A waiting command prints its position at once and then every 20 seconds:

```
  queued: position 3 of 9 waiting for one of 5 browser slots — running: us-lists, shot /f/pet-calm, …
  queued: position 2 of 9, 20.0s so far
```

- At busy times `play` can wait half an hour. Run it in the background with a long timeout and carry on with something
  else. Do not start a second copy, and do not stop a waiting run: that gives up its place.
- `check` prints the type result within seconds, while its unit tests may still wait for many minutes. For a quick look at
  the types alone run `check.mjs <id> --no-tests`: it never waits for a test slot.
- `shot` takes seconds, so up to two shots at a time go ahead of the queue. To look at a screen, use `shot`, not `play`.
- Do not raise the limits. They are what keeps runs from timing out.
- Do not launch Chromium from a script of your own. Write a scenario and run it with `play --file`, which queues.

A run that is killed gives its slot back by itself.

## `check.mjs`

```bash
node scripts/check.mjs us-lists                          # feature id
node scripts/check.mjs table-cards-kit                   # kit id
node scripts/check.mjs src/core/ui                       # folder
node scripts/check.mjs src/features/us-lists/logic.ts    # one file, with logic.test.ts if it exists
node scripts/check.mjs us-lists us-chat                  # several modules
node scripts/check.mjs us-lists -- -t "sorts by aisle"   # everything after -- goes to vitest
```

```
check meta-harness-demo  (src/features/meta-harness-demo)
  types  ok  no errors in 4 files  6.1s
  tests  ok  4 passed in 1 file  6.7s
PASS  meta-harness-demo  7.0s
```

The result lines appear one by one. Times count the work, not the wait in the queue.

With a type error of yours and a broken neighbour:

```
check us-lists  (src/features/us-lists)
  types  FAIL  1 error in this module  2.4s
    src/features/us-lists/App.tsx:4:79  TS2307  Cannot find module './Row' or its corresponding type declarations.
         + 3 errors in 2 files outside this module — not yours, ignored (src/kits/us-common-kit ×3); --all lists them
  tests  ok  12 passed in 2 files  4.3s
FAIL  us-lists  (types)  4.5s
```

- **types**: only errors located in your own files are printed and only those fail the check. Errors in files you import
  are counted in one line.
- **tests**: every `*.test.ts(x)` in the folder. A module without tests passes with a note, but it is not done
  (PLATFORM.md section 15).
- **rules**: import-boundary problems (PLATFORM.md section 2) are warnings; `--strict` makes them fail. Tests may import
  `@/kits/<kit-id>/testing`; shipped code may not.
- **e2e**: a scenario file that does not parse fails the check.

Options: `--all` lists the errors outside the module, `--strict`, `--no-types`, `--no-tests`, `--json`.

Never put a file named `tsconfig.json` anywhere under the repository, `.tmp/` included. The shared Vite server reacts by
dropping its whole cache and reloading every open page.

## `play.mjs`: the two-phone harness

```bash
node scripts/play.mjs us-lists
node scripts/play.mjs us-lists --theme dark --w 360       # same scenario, dark, on the narrowest phone
node scripts/play.mjs us-lists --file .tmp/review-us-lists/offline.play.mjs
```

Each run builds its own copy of the app, creates a new, empty Raft, opens two separate phone browsers (390 x 844, touch)
signed in as its two partners, opens `/f/<id>` on both and runs the scenario.

```
play meta-harness-demo  src/features/meta-harness-demo/e2e.play.mjs → /f/meta-harness-demo  (2 phones 390x844)
  got a browser slot after 27.8s
  built the app in 3.4s
  ok    1. both phones start with an empty pile  355ms
  shot  .shots/meta-harness-demo/01-empty.png
  ok    2. A adds a pebble, B sees it live  844ms
  ok    3. both tap at the same moment and both taps count  1.1s
  ok    4. B leaves a note, A sees who wrote it  769ms
  shot  .shots/meta-harness-demo/02-pile-and-note.png
  ok    5. A reloads and everything is still there  4.9s
PASS  meta-harness-demo  5 steps, 41.3s
  screenshots (Read them):
    .shots/meta-harness-demo/01-empty.png
    .shots/meta-harness-demo/02-pile-and-note.png
```

| Option | Effect |
| --- | --- |
| `--file <path>` | run this scenario instead of the module's own. A file under `.tmp/review-<x>/` saves to `.shots/review-<x>/` |
| `--theme light\|dark` | start in that theme; what the scenario picks in Settings later stays |
| `--w <px>` `--h <px>` | phone size |
| `--unpaired` | only partner A exists and `b` is `null`: the not-yet-paired state |
| `--reduced-motion` | emulate the system setting |
| `--hd` | screenshots at twice the resolution |
| `--keep` | keep the screenshots of earlier runs (they are cleared by default) |
| `--timeout <s>` | overall budget in seconds, at most 900 |

### Your run has its own copy of the app

`play` and `shot` do not use the shared dev server. When a run gets its slot it builds the tree as it is at that moment
and serves the result to its own browsers. Nobody's edits can change or reload it half-way.

- **A build is used again for up to 6 minutes** while no file of your module has changed (tests, scenarios and `.md` files do
  not count); the output says `using the app built 2m10s ago`. A change somewhere else, for example in a kit you also edit,
  is not noticed: `OH_FRESH=1 node scripts/play.mjs <id>` always builds.
- **Only the screens you need are in it:** your module's, and those of every feature whose id appears in the scenario
  or a file it imports. If your scenario taps its way into another feature, that id must be written somewhere in it; a
  comment will do. Otherwise the screen fails to open and the summary says `features/us-chat: not in this build, name it
  in the scenario`. Entries, widgets and home blocks of all features are always there.
- It is a development build: `import.meta.env.DEV` is true, React prints its warnings, and `#devtoken=` signs a tab in.
  The API is the shared local Worker.
- Other people's half-written files do not stop the build. They become an error at run time that starts with
  `[unfinished features/us-chat]`. If **your** module has a missing import or a syntax error, `play` stops with
  `this module does not build` and names the file; `shot` prints a warning.
- The two partners have already met: the shell's "… is aboard!" banner and hearts, shown once when the second partner
  joins, stay away. (Only with a Raft of two. A scenario that pairs two phones itself does see them.)
- Demo pages (`src/**/dev/*.html`) are included when the route or the scenario names them, or when they belong to the
  module you run.
- Drive the app through its screens. `page.evaluate(() => import('/src/features/us-lists/logic.ts'))` works only when that
  address is written out in the scenario or in a file it imports by a relative path; any other `/src/…` address is a 404.
- `OH_SITE=dev node scripts/play.mjs <id>` uses the shared dev server instead. This is only useful to find out whether a
  problem comes from the build.

### The scenario file

`e2e.play.mjs` default-exports an async function. It receives:

| Name | What it is |
| --- | --- |
| `a`, `b` | Playwright pages: partner A's and partner B's phone |
| `step(title, fn)` | runs `fn`, prints `ok` or `FAIL`. Steps can be nested. The first failure ends the run |
| `shot(name, opts?)` | both phones side by side in `.shots/<id>/NN-name.png`. `opts`: `only: 'a'`, `fullPage: true`, `settle: ms` (default 300, more on a crowded machine) |
| `expect` | Playwright's `expect`. Checks on pages and locators retry for 5 s |
| `open(page, sub?)` | cold-open a screen of this module: `open(b, '/list/abc')` |
| `goto(page, path)` | cold-open any app path: `goto(a, '/f/us-chat')` |
| `reload(page)` | reload one phone and wait until the app is ready |
| `ready(page)` | wait until the app is ready, for example after `page.goBack()` |
| `allowErrors(...rules)` | let expected console errors through: a string, a RegExp or `(text) => boolean` |
| `pair` | `{ spaceId, space, a, b }`; `pair.a` and `pair.b` are `{ token, memberId, name, member }` |
| `baseUrl`, `route`, `id`, `log(...)` | server URL, start route, module id, print a line in the run's output |

Optional exports next to the default one:

```js
export const route = '/src/kits/us-plan-kit/dev/demo.html';   // where both phones start
export const timeout = 240;                                    // overall budget in seconds, default 120
export const allowErrors = [/expected message/];
export const unpaired = true;                                  // same as --unpaired
export const endlessAnimations = true;                         // leave animations that never end running, see below
```

**Animations that never end are paused** about a second after they start (a bobbing otter, drifting clouds): drawn in
software they cost half of every browser on this machine. Animations that end, transitions and canvas games are untouched.
A scenario that checks such an animation exports `endlessAnimations = true`; for a single run or a `shot`, set
`OH_ANIMATE=1`.

**Kits have no route of their own.** Without `export const route` both phones open `/`, the whole Home screen. Point
`route` at the kit's demo page, so that other modules cannot get in the way.

### Writing a good scenario

A complete example (this is the shape of `src/features/meta-harness-demo/e2e.play.mjs`):

```js
export default async function ({ a, b, pair, shot, step, expect, reload }) {
  await step('B leaves a note, A sees who wrote it', async () => {
    await b.getByLabel('Note', { exact: true }).fill('Shaped a bit like a heart');
    await b.keyboard.press('Enter');
    const row = a.getByRole('list', { name: 'Notes' }).getByRole('listitem');
    await expect(row).toContainText('Shaped a bit like a heart');
    await expect(row).toContainText(`from ${pair.b.name}`);
  });
  await shot('note');
  await step('A reloads and it is still there', async () => {
    await reload(a);
    await expect(a.getByText('Shaped a bit like a heart')).toBeVisible();
  });
}
```

**Select what a person sees.** Use `getByRole('button', { name: 'Add item' })`, `getByLabel('Item')` and `getByText(…)`,
not CSS classes. If something cannot be found that way, it usually needs a label anyway. Names match parts of words, so
`{ name: 'Add' }` also finds "Add a pebble": pass `exact: true`. A locator that matches two elements is an error; narrow
it by its container first.

**Wait for the other phone with `expect`, never with a pause.** `await expect(b.getByText('Oat milk')).toBeVisible()`
returns as soon as the change arrives. `b.waitForTimeout(2000)` is slow, and still fails on a slow day. For a value that
is not on the page, use `await expect.poll(() => readIt()).toBe(3)`.

**Before you check that something is gone, check that the change arrived.** `not.toBeVisible()` passes at once if the
item was never there.

**Async turns: act on A, check B, act on B, check A.**

```js
await step('A plays, then it is B\'s turn', async () => {
  await a.getByRole('button', { name: 'Column 3' }).tap();
  await expect(a.getByText('Waiting for')).toBeVisible();
  await expect(b.getByText('Your turn')).toBeVisible();
});
await step('B answers after coming back later', async () => {
  await reload(b);                                   // the game must resume from its documents and the route
  await b.getByRole('button', { name: 'Column 4' }).tap();
  await expect(a.getByText('Your turn')).toBeVisible();
});
```

**Test both at once** where both can act: `await Promise.all([a, b].map((p) => p.getByRole(…).tap()))`, then check that
both phones show the same result.

**Offline:** `await b.context().setOffline(true)`, act, then `setOffline(false)` and check phone A. The browser logs
failed requests as errors while offline, so add `allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/)` first.

**Random games:** play from what the page shows, or start from a fixed seed through your own route or test page. Do not
rely on luck.

**Cover** the main flow from both sides, one reload that resumes, and the state you are least sure about. Take a `shot`
of each distinct screen, not after every tap. Keep it short: while your scenario runs, others wait.

### What fails a run

- a failed `expect` or any error thrown in the scenario;
- an uncaught error, a `console.error` or a page crash on either phone, during any step or between steps;
- a request to anything but the app and its API (no CDNs, no third parties);
- the overall budget running out.

Four things are handled for you. They do not fail your run:

- **Other modules' breakage.** The app loads every module's manifest and every kit's background block at start. When one
  of those fails, the summary says so (`ignored: 2 failures in other modules (…)`) and your run goes on.
- **Files changing while you run.** The run keeps the copy it built, also across reloads.
- **The shared Worker restarting.** It does so whenever a file it is built from is saved: `worker/`, `src/core/sdk/protocol.ts`
  and the parts of `meta-push`, `meta-notify` and `meta-voice` that it imports. Your run repeats reads and document writes
  for up to 20 seconds. Creating or joining a Raft is never repeated, and live rooms drop and reconnect as they do in
  a tunnel: a failure in one of those, with "Your worker restarted" in the console log, is worth one more run.
- **A crowded machine.** Default waits grow up to four times as load rises, and so does the budget unless you pass
  `--timeout`. Your own explicit `{ timeout }` values stay as written, so avoid them.

### Reading a failure

```
  FAIL  2. B waits for something that never comes  5.0s
        expect(locator).toBeVisible() failed
        Locator: getByText('Kelp smoothie')
        …
FAIL  us-lists  1 of 2 steps passed, 9.4s
  failure screenshot: .shots/us-lists/FAIL-02-b-waits-for-something-that-never-comes.png
  console logs:       .shots/us-lists/console-a.log  .shots/us-lists/console-b.log
```

1. Read the failure screenshot. It shows both phones at the moment of failure, and usually explains it.
2. Read the console log of the phone that failed: console output, uncaught errors, failed requests and navigation.
3. `this module does not build` names the file and the missing import. Run `check.mjs`.
4. `the app did not become ready` means the screen never rendered. The console log says why.
5. `cannot reach …` means a server is down: `bash scripts/dev-up.sh`.
6. If only phone B fails, ask whether the change was written at all (reload A) and whether B was on the right screen.

`.shots/<id>/result.json` has the steps, times and failure in machine-readable form.

## `shot.mjs`: one screenshot

```bash
node scripts/shot.mjs us-lists                                   # /f/us-lists as partner A
node scripts/shot.mjs /f/us-lists/list/abc --as b --theme dark --w 360
node scripts/shot.mjs / --full                                   # the whole scrolling page
node scripts/shot.mjs us-lists --unpaired                        # before the partner has joined
node scripts/shot.mjs "/src/kits/us-plan-kit/dev/demo.html?only=list"
```

```
shot  .shots/meta-harness-demo/shot-root-b-dark-360x844.png  /f/meta-harness-demo as partner B (Blake), dark, 360x844, 12.4s
```

Options: `--as a|b`, `--theme light|dark`, `--w`, `--h`, `--out <file>`, `--wait <ms>` (settling time, default 400, more on a crowded machine),
`--full`, `--hd`, `--both` (both partners side by side), `--unpaired`.

The Raft is always new, so a shot shows a screen's **empty** state. To see a screen with content, let a scenario create
the content and call `shot()` there. Page problems are printed as a warning; `play` would fail on them.

### The screenshot workflow

1. Save the shots and **read the PNG files**. A passing scenario says nothing about how a screen looks.
2. Look for text that is cut off or touching an edge, unstyled controls, large empty areas, a main action out of the
   thumb's reach, and anything hidden behind the footer or tab bar.
3. Look again at `--theme dark` and at `--w 360`.
4. Fix, shoot again, compare.

Screenshots belong in `.shots/<your-id>/`, scratch files in `.tmp/<your-id>/`. Neither is committed.

## For the lead and integrators

### `play-all.mjs`

```bash
node scripts/play-all.mjs --only us-,word-     # id prefixes, separated by commas; leave out for everything
```

Builds the app once, then runs the scenarios of all features, kits and core areas on that copy, three at a time
(`--jobs <n>`), in the same browser queue. All of them test the tree as it was when `play-all` started.
`--bail` stops at the first failure, `--hd` is passed on. It prints one line per module; logs go to
`.tmp/play-all/<id>.log` and the report to `.tmp/play-all/report.json`, which also lists features without a scenario.

### `verify-all.mjs`

```bash
node scripts/verify-all.mjs --quick     # types, unit tests, rules
node scripts/verify-all.mjs             # the same, then the production build and the bundle report
```

- Type errors (app and Worker) and failing tests, grouped by owner folder.
- Rules: import boundaries, missing `feature.ts` / `README.md` / tests / scenario, and `TODO`-style markers. They are
  reported, and fail only with `--strict`.
- Bundle: size of the app entry, largest chunks, and for each feature what a phone downloads on first open. The build
  goes to a temporary folder, never to `dist/`.

It writes `.tmp/verify/summary.md` (read this) and `.tmp/verify/report.json`. It takes no queue slot and uses up to three
vitest workers (`OTTER_VERIFY_WORKERS`), so run it when few others are working: about 40 minutes on a crowded machine.
Tests that hang or time out are named under "these have no result"; run `check.mjs` on those owners.

### Tests of the tooling itself

```bash
node --test scripts/test/*.test.mjs
```

They use a small stand-in app and a miniature project, so they do not depend on the state of `src/`. The harness tests
wait in the browser queue like everything else.
