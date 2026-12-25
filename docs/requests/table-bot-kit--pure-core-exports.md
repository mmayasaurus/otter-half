# Request: let a game's bot worker drop React and the SDK

From: `table-bot-kit` · To: the lead (`package.json` or `vite.config.ts`); for information, the owner of `table-core-kit`

Status: **done**. The lead added the `worker` option to `vite.config.ts`. Checked with that config: the same tiny game's
worker builds to 12 KB with no React and no SDK. Nothing more is needed; the text below is the original request.

## What

Tell the bundler that the TypeScript modules under `src/core` and `src/kits` have no import side effects, so an import
nobody uses is dropped. Either of these does it:

```json
// package.json: keep in this list every file that is imported only for what it does
"sideEffects": ["**/*.css", "src/main.tsx"]
```

```ts
// vite.config.ts: limited to worker bundles, so the app bundle cannot change at all
worker: { rolldownOptions: { treeshake: { moduleSideEffects: [{ test: /src\/(kits|core)\/.*\.tsx?$/, sideEffects: false }] } } },
```

The second is the safer one: a bot worker needs nothing from those folders but pure functions.

## Why

A game's `rules.ts` imports `nextInts`, `otherSeat`, `IllegalMoveError` and `HIDDEN` from `@/kits/table-core-kit`, and
the game's bot worker imports `rules.ts`. The core kit's own files are pure, but its index also re-exports the hooks,
which import the SDK, services and wouter. Those have top-level code (`src/core/sdk/runtime.ts`,
`src/core/services/rewards.ts`, …), so the bundler keeps them.

Measured on a tiny game that imports those four names (app build with this Vite config, minified):

| | Worker bundle |
| --- | --- |
| today | 70 KB, with React, the SDK runtime, rewards and wouter |
| with the `worker` option above | 12 KB, none of them |

The spec's limit is 40 KB with no React and no SDK (`docs/specs/table/table-bot-kit.md`, checklist item 18). Every
one of the 24 games with a bot is affected, and each worker would also run its own copy of the SDK's start-up code.

## Until then

Nothing is blocked: games play, and if a worker cannot start the Tide searches on the page instead.
