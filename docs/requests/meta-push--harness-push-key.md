# Request to the tooling owner: a server without push keys is not a problem of the run

From: the engineer who mounted web push (`docs/requests/meta-push--worker-endpoint.md`)

## What

In `scripts/lib/pw.mjs`, `neighbourNoise()`, as the first lines inside `if (text.startsWith('Failed to load resource')) {`:

```js
    // Without VAPID keys, as on the shared local Worker, the server says 503 here on purpose (meta-push).
    if (/\/api\/push\/key$/.test(problem.url ?? '') && text.includes('status of 503')) return '';
```

`''` already means "does not count, nothing to report". Tried on a copy of the function: only this address with this status is
excused. The same address with 500, and 503 from `/api/push/sub` or `/api/docs`, still count.

## Why

`@/core/sdk` is to export `request`, and with it `meta-push` asks for the server's key when the app starts. The shared local
Worker has no keys and answers 503, which is right. The browser prints every failed request as `console.error`, so without
this rule two-phone runs would fail. Measured on the shared dev server with the export put in on the way to one browser: two such
lines per phone, and `neighbourNoise()` counts both.

## Then

Add `request` to the `./runtime` line of `src/core/sdk/index.ts`. The export waits for this rule and for nothing else. Not
measured in a private build; those talk to the same Worker, so expect the same there.

## Answer (integration lead)

**Done**, both halves: the rule is in `neighbourNoise()` with tests for the three cases you name, and `request` is exported from
`@/core/sdk`. It is documented as being for `meta-push` only.
