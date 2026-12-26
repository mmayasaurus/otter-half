# Otter Half API

One generic Cloudflare Worker behind the app. It has no per-feature code: features store documents through
`@/core/sdk` (see `docs/api/sdk.md`, which also describes the wire protocol). The one exception is
[web push](#web-push), which imports kit code.

| File | Role |
| --- | --- |
| `src/index.ts` | HTTP routes: pairing, sessions, documents, images, export; CORS; rate limits |
| `src/raft.ts` | `RaftRoom`, one SQLite-backed Durable Object per Raft: documents, realtime, presence, channels |
| `src/push.ts` | web push: its four routes, and what `RaftRoom` hands to the dispatcher in `../src/kits/meta-push/server` |
| `src/util.ts` | codes, tokens, validation, image sniffing, allowed origins |
| `migrations/` | D1 schema: spaces, members, devices, codes, Raft keys, blobs, rate limits, push subscriptions |
| `../src/core/sdk/protocol.ts` | wire types and document logic, shared with the phone |
| `test/` | `util.test.ts` (pure), `push.test.ts` and `raft.push.test.ts` (the push routes and the real `RaftRoom` in Node, on its SQLite, with keys made for the run), `api.test.ts` (against the local Worker) |

## Local development

```bash
bash scripts/dev-up.sh            # from the repository root: Vite on :5173 and this Worker on :8787
cd worker
./node_modules/.bin/tsc --noEmit -p tsconfig.json
./node_modules/.bin/vitest run    # the integration tests need the local Worker
cd .. && node src/core/sdk/dev/smoke.mjs   # two real browsers against both servers
```

The local Worker needs no Cloudflare login. Its data is in `.wrangler/state` (ignored by git). `dev-up.sh` applies new
D1 migrations, also while the Worker is running, and passes `--var DEV:1`, which enables `POST /api/dev/pair` and localhost
origins and turns rate limits off, except for requests that send `x-oh-test-client: <name>`.

**`DEV` must never be set in production**: `/api/dev/pair` creates Rafts without any check. It is not in
`wrangler.jsonc` for that reason.

After changing bindings or variables in `wrangler.jsonc`: `./node_modules/.bin/wrangler types`.

## Web push

Whether a phone may ring is decided here, because that phone is asleep, and by the same routing table that the app uses.
A second copy of the table would drift, so `src/push.ts` imports `src/kits/meta-push/server` and the pure parts of
`meta-notify` and `meta-voice`. It is the only place that imports kit code. The logic and its tests belong to the kit
(`src/kits/meta-push/README.md`); the Worker owns the routes, the alarm, the table and its clean-up.

| Setting | Kind | |
| --- | --- | --- |
| `APP_ORIGIN` | variable | every link in a push starts with it; no slash at the end |
| `VAPID_SUBJECT` | variable | the app's `https:` address, for the push services |
| `VAPID_PUBLIC_KEY` | variable | first line of `node src/kits/meta-push/server/keygen.mjs` |
| `VAPID_PRIVATE_JWK` | **secret** | second line of the same run; never in a file |

- **Off is the normal state.** With any VAPID setting missing, or with two keys that are not a pair (the log says so), `GET /api/push/key` and `PUT /api/push/sub` answer 503,
  nothing is stored or sent, and everything else works as before. The shared local Worker runs like this. With the
  settings in place it still sends nothing to a phone whose owner has not switched it on there.
- Subscriptions are rows of `push_subscriptions` in D1. They are deleted with the device (sign-out, or pushed out by the
  device limit), with the Raft, and when the push service says that the phone is gone. A row whose device is not in `devices`
  never rings. Code that deletes devices calls `dropPush`, best with that deletion in the same batch. The queue and the budgets are
  `push_*` tables inside the Durable Object.
- **Careful when you save those kit files.** `wrangler dev` rebuilds for them too: a save restarts the shared local Worker,
  and while one of them has a syntax error every request to the API hangs until it is mended. Type errors do no harm.

## Deploy

You need a Cloudflare API token for the account that owns the D1 database, with **Workers Scripts: Edit**, **D1: Edit** and
**Account Settings: Read**. Give it to the shell as an environment variable; never write it to a file in this public
repository.

```bash
cd worker
export CLOUDFLARE_API_TOKEN=…  CLOUDFLARE_ACCOUNT_ID=…

# 1. schema first, always: new code needs its new columns (safe to repeat: only new migrations run, and they only
#    add things, so the Worker that is live keeps working in between)
./node_modules/.bin/wrangler d1 migrations apply otter-half --remote

# 2. the Worker, including the Durable Object migration in wrangler.jsonc
./node_modules/.bin/wrangler deploy

#    once, to switch web push on: make a key pair, put its public half into wrangler.jsonc as VAPID_PUBLIC_KEY and deploy,
#    then paste the private half when asked. Changing the pair later makes every phone subscribe again.
node ../src/kits/meta-push/server/keygen.mjs
./node_modules/.bin/wrangler secret put VAPID_PRIVATE_JWK

# 3. check, with the URL that step 2 printed
curl https://<worker-url>/api/health                      # {"ok":true}
curl -X POST https://<worker-url>/api/dev/pair            # must answer 404
curl https://<worker-url>/api/push/key                    # {"key":"…"}, or 503 while push is off
```

4. Build the web app with `VITE_API_URL=https://<worker-url>` (no trailing slash) in the Netlify build environment, then
   redeploy the site. It is a public address, not a secret.
5. If the site is served from another domain, add the origin to `ALLOWED_ORIGINS` in `wrangler.jsonc` (comma-separated)
   and deploy again. `https://<anything>--otter-half.netlify.app` previews are always allowed.

Worker before web app: the phone falls back to older routes only for reading documents. `peek`, `setRecoveryKey` and
`redeemRecoveryKey` answer `not_found` until the Worker has them, and a Worker from before web push answers every `fg` frame
of a newer phone with an error frame.

Change the schema only by adding `migrations/0004_….sql` and so on, never by editing one that has run. Tables inside the Durable Object are created in
`RaftRoom.ensureSchema()`; Rafts that already exist need an explicit `ALTER TABLE` there when a column is added.
`wrangler rollback` restores code, not data.

## Security model

- A device holds a random 256-bit token; the server stores only its SHA-256. A token resolves to exactly one member of
  one Raft, and no route takes a Raft or member id from the caller.
- The WebSocket takes the token in the query string, because browsers cannot set headers there. Invocation logs and
  traces, which record URLs, are therefore switched off in `wrangler.jsonc`.
- Codes: 8 characters from 30 (about 6.6 × 10¹¹), stored hashed, single use; invites live 7 days, device links 10 minutes;
  10 attempts per 10 minutes and address (a whole IPv6 /64 counts as one). Looking at an invite and joining share a limit.
- A join can be repeated after a lost answer only with the random attempt id of the phone that made it.
- A Raft key arrives as PBKDF2 of six words (60 bits) and is stored hashed once more. Redeeming one has the same limit as
  codes, and every key that does not match gets the same answer.
- A member's thirteenth device signs out the one used least recently, and closes its socket.
- A Raft has at most two members: `UNIQUE (space_id, slot)` with `slot IN (0, 1)`.
- Image ids are read capabilities (32 random characters), because `<img>` cannot send a header. The type comes from the
  file's magic bytes, SVG is refused, and responses carry `nosniff` and a sandbox policy.
- Private documents never leave the server for the other member, not even as a tombstone, in the export or in a push: the
  dispatcher reads every document as the member whose phone would ring (`viewRow`).
- A push subscription is accepted only for the known push services, over https, and belongs to the device that sent it. Who
  is looking at the app (`fg`) is kept on that phone's socket and never told to the partner.

## Capacity

Images live in D1: at most 1.5 MB each, 300 MB per Raft. Documents: 256 MB per Raft; after that only deleting works. The D1 size limit of the Cloudflare plan applies to all
Rafts together, so check it before opening the app to more than a few couples.
