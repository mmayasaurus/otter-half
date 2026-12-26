# Otter Half API

One generic Cloudflare Worker behind the app. It has no per-feature code: features store documents through
`@/core/sdk` (see `docs/api/sdk.md`, which also describes the wire protocol).

| File | Role |
| --- | --- |
| `src/index.ts` | HTTP routes: pairing, sessions, documents, images, export; CORS; rate limits |
| `src/raft.ts` | `RaftRoom`, one SQLite-backed Durable Object per Raft: documents, realtime, presence, channels |
| `src/util.ts` | codes, tokens, validation, image sniffing, allowed origins |
| `migrations/` | D1 schema: spaces, members, devices, codes, Raft keys, blobs, rate limits |
| `../src/core/sdk/protocol.ts` | wire types and document logic, shared with the phone |
| `test/` | `util.test.ts` (pure), `api.test.ts` (against the local Worker) |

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

After changing bindings in `wrangler.jsonc`: `./node_modules/.bin/wrangler types`.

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

# 3. check, with the URL that step 2 printed
curl https://<worker-url>/api/health                      # {"ok":true}
curl -X POST https://<worker-url>/api/dev/pair            # must answer 404
```

4. Build the web app with `VITE_API_URL=https://<worker-url>` (no trailing slash) in the Netlify build environment, then
   redeploy the site. It is a public address, not a secret.
5. If the site is served from another domain, add the origin to `ALLOWED_ORIGINS` in `wrangler.jsonc` (comma-separated)
   and deploy again. `https://<anything>--otter-half.netlify.app` previews are always allowed.

Worker before web app: the phone falls back to older routes only for reading documents. `peek`, `setRecoveryKey` and
`redeemRecoveryKey` answer `not_found` until the Worker has them.

Change the schema only by adding `migrations/0003_….sql` and so on, never by editing one that has run. Tables inside the Durable Object are created in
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
- Private documents never leave the server for the other member, not even as a tombstone or in the export.

## Capacity

Images live in D1: at most 1.5 MB each, 300 MB per Raft. Documents: 256 MB per Raft; after that only deleting works. The D1 size limit of the Cloudflare plan applies to all
Rafts together, so check it before opening the app to more than a few couples.
