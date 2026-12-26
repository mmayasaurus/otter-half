# `@/core/sdk` — data, realtime, identity

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

**Must know:** one small document per item. Writes show at once and are delivered later. A key set to `null` in a `merge`
is removed. `usePartner()` is `null` until the partner has joined. Use `now()`, never `Date.now()`.

Everything a feature needs to store, sync and exchange data between the two phones. There is no per-feature
backend code: you name a collection and write documents. Import only from `@/core/sdk`, never from its files.

Contents: [Quick start](#quick-start) · [Exports](#exports) · [Documents](#documents) ·
[Write rules](#write-rules--read-this) · [Hooks](#hooks) · [Recipes](#recipes) · [Realtime](#realtime) ·
[Images](#images) · [Session](#session-shell-only) · [Errors](#errors) · [Offline](#offline-behaviour) ·
[Limits](#limits) · [Dev and tests](#dev-sign-in-and-tests) · [Wire protocol](#appendix-wire-protocol)

## Quick start

```tsx
import { useMemo } from 'react';
import { db, now, useCollection, useMe, usePartner } from '@/core/sdk';

interface Item { text: string; done: boolean; at: number }
const ITEMS = 'us-example.items';                       // collections are '<module-id>.<name>'

export function Items() {
  const me = useMe();
  const partner = usePartner();                         // null until they have joined
  const { docs, loading } = useCollection<Item>(ITEMS); // live on both phones, ordered by id = by creation time
  const open = useMemo(() => docs.filter((d) => !d.data.done), [docs]);
  if (loading) return null;                             // milliseconds: only the local cache read
  return (
    <ul>
      {open.map((d) => (
        <li key={d.id}>
          <button onClick={() => void db.merge<Item>(ITEMS, d.id, { done: true })}>{d.data.text}</button>
          <small>{d.createdBy === me.id ? 'you' : (partner?.name ?? '')}</small>
        </li>
      ))}
      <button onClick={() => void db.add<Item>(ITEMS, { text: 'Oat milk', done: false, at: now() })}>Add</button>
    </ul>
  );
}
```

## Exports

| Kind | Names |
| --- | --- |
| Documents | `db`, `newId`, `idTime`, `now`, `onSyncError`, `LIMITS` |
| Hooks | `useCollection`, `useDoc`, `useSession`, `useMe`, `usePartner`, `useMembers`, `useSpace`, `useConnection`, `usePresence`, `useChannel` |
| Realtime | `channel`, `setPresence`, `setPresenceRoute`, `setPresenceArea`, `setForeground` and `request` (for `meta-push` only: a feature never calls the API itself), `presence`, `connection` |
| Images | `blobs` |
| Identity | `session` |
| Errors | `ConflictError`, `OfflineError`, `ApiError` |
| Types | `Json`, `OtterLook`, `Member`, `Space`, `Session`, `Doc`, `WriteOpts`, `BatchOp`, `SyncError`, `ConnectionState`, `Presence`, `Channel`, `MemberInit`, `CodeTicket`, `RaftPreview`, `BlobInfo`, `UploadOpts`, `ExportBundle` |

`Member`, `Space`, `Session`, `Doc`, `WriteOpts` and `BatchOp` are as in `docs/PLATFORM.md` section 7. `Session` has one
more optional field, `recoveryKey?: boolean`: I have a Raft key. While signed out, `endedBy?: 'me' | 'server'` says who ended it
(`signOut` and `deleteSpace`, or a server that no longer knows this device), until the next sign-in.

## Documents

```ts
db.get<T>(coll, id): Doc<T> | undefined            // sync, local cache
db.list<T>(coll): Doc<T>[]                         // sync, local cache, ordered by id; same array until it changes
db.isLoading(coll): boolean                        // true until the local cache of the collection has been read
db.load(coll): Promise<void>                       // cache, then server. Offline: resolves with what the cache has
db.fetch<T>(coll): Promise<Doc<T>[]>               // load + list
db.refresh(coll): Promise<boolean>                 // ask the server now. true: the cache is current; false: offline or failed
db.set<T>(coll, id, data, opts?): Promise<Doc<T>>
db.add<T>(coll, data, opts?): Promise<Doc<T>>      // set with a fresh newId()
db.merge<T>(coll, id, patch, opts?): Promise<Doc<T>>
db.inc<T>(coll, id, field, by): Promise<Doc<T>>    // 'score' or 'tally.wins'
db.del(coll, id, opts?): Promise<void>
db.reveal<T>(coll, id): Promise<Doc<T>>
db.update<T>(coll, id, fn, opts?): Promise<Doc<T> | undefined>
db.batch(ops): Promise<void>
db.subscribe(coll, cb): () => void                 // local change listener. Does not load: call db.load too
db.flush(): Promise<void>                          // every queued write confirmed. Offline it waits: never block UI on it
newId(): string                                    // 18 chars, sortable by time, same order on both phones
idTime(id): number                                 // when newId() made it (ms); NaN for any other id
now(): number                                      // server-synchronised epoch ms
```

- **`get` and `list` only see collections that have been loaded** (by a hook, `load` or `fetch`). Outside React,
  `await db.load(coll)` first.
- **`merge`** is a JSON merge patch: a key set to `null` is removed, arrays are replaced whole, nested objects
  merge. It creates the document if it is missing. `undefined` values are dropped, i.e. leave the key alone.
- **`inc`** counts a missing document or field as 0 and creates parents. A key that itself contains a dot cannot be
  reached (`.` separates levels). It rejects when the field holds something that is not a number.
- `set` / `merge` / `inc` return the document as this phone sees it. If the collection has not been loaded, that
  contains only what you just wrote.
- `doc.data` is shared, immutable data: never mutate it. In `db.update` the value passed to `fn` is your own copy.
- `private` and `sealed` count only when the write **creates** the document; later writes keep what it has.
- `rev` keeps counting when a document is deleted and re-created, so an old `ifRev` never matches by accident.

## Write rules — read this

| Call | Resolves | Rejects |
| --- | --- | --- |
| `set` `add` `merge` `inc` `del` `batch` without `ifRev` | as soon as it is applied and queued **on this phone** | `ApiError` at once, for input that can never be valid |
| anything with `ifRev`, `db.update`, `db.reveal` | after the **server** answered | `ConflictError`, `OfflineError` (about 10 s without an answer), `ApiError` |

1. **Plain writes are optimistic and offline-safe.** The change is visible in the same tick, `doc.pending` is true
   until the server confirms, and the queue survives reloads. Do not show a spinner and do not `await` them before
   navigating.
2. If the server refuses a queued write later, it is rolled back and reported through `onSyncError` (the shell
   shows the toast). Features do nothing.
3. **Compare-and-set** writes also show at once, but roll back if refused. Always handle the rejection:

```ts
import { ConflictError, OfflineError, db, type Doc } from '@/core/sdk';

async function claim(doc: Doc<{ owner?: string }>, me: string): Promise<'ok' | 'taken' | 'offline'> {
  try {
    await db.merge(doc.coll, doc.id, { owner: me }, { ifRev: doc.rev });
    return 'ok';
  } catch (err) {
    if (err instanceof ConflictError) return 'taken';     // the cache already holds the current version
    if (err instanceof OfflineError) return 'offline';
    throw err;
  }
}
```

4. `db.update` is read → `fn` → compare-and-set, retried up to 5 times. Calls on the same
   document from one phone run one after another. `fn` may run several times: keep it pure.
   Return `undefined` (or simply nothing) to leave the document as it is (you get the current one back; nothing is sent, so
   this also works on a stale cache), `null` to delete it. Throw inside `fn`
   to abort with an error (nothing is written). *Changed on 26 December:* `undefined` used to delete.

```ts
await db.update<{ votes: string[] }>('party-example.rounds', roundId, (cur) => {
  const votes = cur?.votes ?? [];
  return votes.includes(me.id) ? cur : { ...cur, votes: [...votes, me.id] };
});
```

5. `OfflineError` after a timeout means "no answer", not "did not happen": the write may still have reached the
   server, and then arrives as a normal change. Make moves safe to retry (`ifRev` does that for you).
6. `db.batch` is atomic on the server: all operations or none. One `ifRev` in it makes the whole batch wait for
   the server.
7. Last write wins for `set`; `merge` only overwrites the keys it names; two `inc`s always both count. Prefer the
   smallest operation that says what you mean.

## Hooks

```ts
useCollection<T>(coll): { docs: Doc<T>[]; loading: boolean }
useDoc<T>(coll, id | null | undefined): { doc: Doc<T> | undefined; data: T | undefined; loading: boolean }
useSession(): Session            useMe(): Member              usePartner(): Member | null
useMembers(): Member[]           useSpace(): Space            useConnection(): ConnectionState
usePresence(): Presence          useChannel<T>(name, handler): (msg: T) => void
```

- They load the collection themselves. `docs`, `doc` and the returned objects keep their identity until the data
  changes: use them directly in dependency arrays.
- A component renders again only when what its hook returned has changed. Your own write renders twice (shown, then
  confirmed: `pending` and `rev`), the partner's once, other collections and `useDoc` on other documents not at all.
  When a write is confirmed unchanged, `doc.data` stays the same object: `useMemo` over `data` does not run again.
- `loading` ends when the local cache has been read; it does not wait for the network. On a brand-new device a
  collection is therefore briefly `loading: false` and empty. If "empty" and "not here yet" must look different,
  also check `useConnection().syncing`.
- `useDoc` loads the **whole collection** the document lives in. Do not put one hot document in a huge collection.
- `data` is `undefined` for a locked (sealed) document; check `doc?.locked`.
- `useMe` and `useSpace` throw outside a signed-in session; inside a feature they are always safe.
- `useConnection()` → `{ online, syncing, pendingWrites }`. `online` means the realtime connection is open.
  Saving while online is not reported: a write counts in `pendingWrites` once it has waited for 0.6 s, or at once when
  offline. `syncing` is true while collections are being read or such a write is on its way. To know whether one
  particular document is confirmed, look at `doc.pending`.
  Outside React: `connection.get()` and `connection.subscribe(cb): () => void`.
- `now()` follows the server. A phone whose clock is changed by hand is noticed within a second while connected, and when
  the page comes back to the front. `connection.syncClock(): Promise<number | null>` asks the server at once and
  resolves with its time, or `null` without a connection: use it before something that must not open early.

## Recipes

**Private until I say so** (a draft, a surprise, a journal). The partner receives nothing at all.

```ts
const doc = await db.add('us-example.notes', { text }, { private: true });
await db.reveal('us-example.notes', doc.id);            // one-way; needs the server
```

If your partner writes to the id of your private document they get `forbidden`, so do not use guessable ids for
things whose *existence* is the secret; `db.add` ids are fine.

**Both answer, then reveal.** Same collection, same seal key, one document per partner:

```tsx
const COLL = 'party-example.answers';
const mineId = `${roundId}.${me.id}`;
const { docs } = useCollection<{ text: string }>(COLL);
const mine = docs.find((d) => d.id === mineId);
const theirs = docs.find((d) => d.id.startsWith(`${roundId}.`) && d.id !== mineId);

await db.set(COLL, mineId, { text }, { sealed: roundId });

// theirs === undefined      they have not answered
// theirs.locked             "Sam has answered" — theirs.data is null
// theirs && !theirs.locked  both answered: show both
```

- I always see my own (`private: true` while it is still sealed) and may edit it until the reveal.
- The server reveals in the same transaction as the second answer. A partner who already revealed theirs counts
  as having answered.
- `db.reveal` also opens a sealed document early, for "show my answer anyway".
- The partner's locked document cannot be changed or deleted by me (`forbidden`).

**Turn-based move**

```ts
await db.set('table-example.matches', match.id, nextState, { ifRev: match.rev });
```

**Create exactly once** (both phones may try): `ifRev: 0` means "must not exist".

```ts
try {
  await db.set('us-example.daily', dayKey, question, { ifRev: 0 });
} catch (err) {
  if (!(err instanceof ConflictError)) throw err;        // the partner's phone was first: use theirs
}
```

For deterministic content a plain `set` with the same id and the same data is simpler and works offline.

**Big append-only logs — shard by month**

```ts
const shard = (key: string) => `us-example.msgs.${key}`;  // key: '2026-12'
```

Hook up the current and previous month; load older months when the user scrolls. A collection is cached and loaded
as a whole, so keep each below a few thousand documents.

**Write several things together**

```ts
await db.batch([
  { op: 'set', coll: 'us-example.items', id: newId(), data: { text: 'Tickets' } },
  { op: 'inc', coll: 'us-example.meta', id: 'counts', field: 'items', by: 1 },
]);
```

## Realtime

Both phones online, nothing stored, best effort.

```ts
type Msg = { t: 'move'; x: number };
const send = useChannel<Msg>('arcade-example.live', (msg, fromMemberId) => { /* … */ }); // send is stable
const ch = channel<Msg>('arcade-example.live');  // outside React
const off = ch.on((msg, from) => {}); ch.send({ t: 'move', x: 1 }); off();

const partner = usePresence();   // { online, at: '/f/us-chat' | null, lastSeen: ms | null, state }
setPresence({ typing: true });   // merged into what you published; null removes a key
```

- Messages are not echoed to the sender's devices, are at most 16 KB and are dropped while either side is offline.
  They arrive in order. Send at most about 20–30 per second.
- `setPresence` state is at most 1 KB and is **global to the phone**: name keys after your module and set them to
  `null` when your screen unmounts.
- The shell says where the phone is (`setPresenceRoute`); a feature does not. Until it has, the partner is told nothing.
- `setPresenceArea(['/f/pet-'], 'cove')` publishes the label instead of any route starting with one of the prefixes, so
  the exact screen never leaves the phone. Call it at module level.
- A phone that vanishes without closing its connection is reported offline after 75–120 seconds; closing the app
  is reported at once.

`setForeground(on: boolean): void` tells the server, and only the server, whether someone is looking at the app, so that this
phone does not ring meanwhile. The SDK repeats the last value after a reconnect. `meta-push` calls it; features do not.

## Images

```ts
const { id, url, width, height } = await blobs.upload(file, { maxEdge: 1600, quality: 0.82 });  // both optional
<img src={blobs.url(id)} width={width} height={height} alt="" />
await blobs.remove(id);
```

Store the **id** (and width/height) in a document. Uploads are scaled down and re-encoded on the phone to at most
1.5 MB, which also removes camera metadata such as the location; small GIFs are sent untouched to keep their
animation. Uploading needs a connection (`OfflineError`), and a file that is no image rejects with `ApiError`.
Whoever knows an id can load the image: treat ids of private photos like the photos. Removing the document does not
remove the image; call `blobs.remove`. A Raft can store 300 MB of images and each member 300 uploads a day.

## Session (shell only)

```ts
session.get(): Session                          session.subscribe(cb): () => void
session.createSpace(me: MemberInit, opts?: { name?: string }): Promise<Space>
session.joinSpace(code, me: MemberInit): Promise<Space>
session.peek(code): Promise<RaftPreview>        // { raftName, inviter: { name, color, otter }, expiresAt }; uses nothing up
session.invite(): Promise<CodeTicket>           // { code: 'K7QM-2XWD', expiresAt } — 7 days, single use
session.updateMe(patch: Partial<MemberInit>): Promise<Member>     // { name?, color?, otter? }; otter is replaced whole
session.updateSpace({ name }): Promise<Space>
session.linkDevice(): Promise<CodeTicket>       // sign another device in as me — 10 min, single use
session.claimDevice(code): Promise<Space>
session.setRecoveryKey(keyHash | null): Promise<void>   // my Raft key: 64 hex digits, replaces the old one; null removes
session.redeemRecoveryKey(keyHash): Promise<Space>      // signs this device in as the member with that key
session.signOut(): Promise<void>                // this device only; erases the local copy
session.exportAll(): Promise<ExportBundle>      // everything I can see, plus the list of my own uploads
session.deleteSpace(): Promise<void>            // irreversible, for both partners
```

`MemberInit = { name: 1–40 chars, color: '#rrggbb', otter: OtterLook }`. Asking for a code replaces the previous one
of that kind. Codes ignore case, spaces and dashes. After `createSpace`, `joinSpace` or `claimDevice` the session is
`ready` when the promise resolves. The partner's phone notices a join, a new name or a new look by itself.

- **Lost answers.** `joinSpace` remembers its attempt on the phone. If the reply never arrives (`OfflineError`), call it
  again with the same code: the same seat comes back instead of `raft_full`.
- **Why a code failed.** `ApiError` `bad_code` has `reason`: `'unknown'` (never existed, or replaced), `'expired'`, `'used'`
  (device link). A used invite is `raft_full`. `rate_limited` has `retryAfter` in seconds. `peek` and `joinSpace` share one
  limit of 10 tries in 10 minutes.
- **Raft key.** Pass `await wordsToKeyHash(words)` from `@/kits/meta-settings`, never the words. `redeemRecoveryKey` leaves the member's
  other devices signed in. `session.get().recoveryKey` says whether I have one.

`signOut` waits up to 1.5 s for queued writes; whatever is still queued after that is lost, so warn when
`useConnection().pendingWrites > 0`.

`onSyncError(cb: (e: SyncError) => void): () => void` — `{ code, message, ops }` for each refused queued write.

## Errors

| Class | Meaning |
| --- | --- |
| `ConflictError` | `ifRev` did not match. The local change is rolled back and the cache holds the current version. |
| `OfflineError` | the server could not be reached, or did not answer in time |
| `ApiError` | refused. `code`: `invalid`, `too_large`, `forbidden`, `not_found`, `unauthorized`, `rate_limited`, `raft_full`, `bad_code`, `conflict` (blob id), `internal`; `status`: HTTP status, 0 for document writes; `reason?` and `retryAfter?`: see [Session](#session-shell-only) |

## Offline behaviour

- Loaded collections, the session and the write queue are kept in IndexedDB, per Raft and member. A cold start
  offline shows everything seen before; a collection never opened on this device is empty until the first sync.
- Collections asked for within 15 ms, or while a read is on its way, travel in one request: load what a screen needs
  freely, there is no need to combine collections to save requests. Cached documents show before it is answered.
- On reconnect the socket resumes from the last known change and queued writes are delivered in order, once each,
  even if an answer was lost on the way.
- Pending writes are re-applied on top of whatever the partner did meanwhile: your `merge` keeps their other keys,
  your `inc` adds to theirs.
- If IndexedDB is unavailable the app still works, without the offline cache.

## Limits

Exported as `LIMITS`.

| What | Limit |
| --- | --- |
| Document JSON | 64 KB, nested at most 32 deep |
| Collection names, ids, seal keys, channel names | 1–80 chars of `[A-Za-z0-9._-]` |
| Batch | 100 operations, 1 MB |
| Everything in one Raft | 256 MB of documents; beyond that writes are refused with `too_large`, deleting works |
| Channel message / presence state / presence route | 16 KB / 1 KB / 200 chars |
| Image | 1.5 MB; JPEG, PNG, WebP, GIF, AVIF |

## Dev sign-in and tests

`POST /api/dev/pair` exists only on the local Worker. It returns `{ spaceId, space, a: { token, member }, b: {
token, member } }`. The body may set `{ a: MemberInit, b: MemberInit, name, solo: true }`; with `solo`, `b` is `null`
and the Raft has one member. In a dev build, opening any URL with `#devtoken=<token>` signs **that tab** in and
removes the token from the address bar, so two tabs can be the two partners. `scripts/play.mjs` and
`scripts/shot.mjs` do this for you.

In unit tests (node) the SDK is inert: signed out, no network. Keep rules pure and test those.

## Appendix: wire protocol

Types live in `src/core/sdk/protocol.ts`, shared by phone and Worker. All bodies are JSON. Errors are
`{ error: { code, message, reason? } }` with a matching HTTP status.

| Route | Auth | Purpose |
| --- | --- | --- |
| `POST /api/spaces` `{ me, name? }` | – | → `{ token, space, me, now }` |
| `POST /api/spaces/peek` `{ code }` | – | → `{ raftName, inviter, expiresAt }` |
| `POST /api/spaces/join` `{ code, me, attemptId? }` | – | → same as `/api/spaces`; the same `attemptId` gets the same seat |
| `POST /api/devices/claim` `{ code }` | – | → same |
| `PUT /api/recovery/key` `{ keyHash \| null }` | yes | → `{ space, me, recoveryKey, now }` |
| `POST /api/recovery/redeem` `{ keyHash }` | – | → same as `/api/spaces` |
| `GET /api/me`, `PATCH /api/me`, `PATCH /api/space` `{ name }` | yes | → `{ space, me, recoveryKey, now }` |
| `POST /api/invite`, `POST /api/devices/link` | yes | → `{ code, expiresAt }` |
| `DELETE /api/devices/current` | yes | sign this device out |
| `GET /api/docs?coll=&since=&cont=` | yes | → `{ seq, reset, more, docs }`; `cont=1` marks follow-up pages |
| `POST /api/docs/query` `{ q: [{ coll, since, cont? }] }` | yes | → `{ pages }`, one per query in order, ≤ 200 queries. 500 documents or 1 MB per answer: fewer pages than queries means ask again for the rest |
| `POST /api/docs/batch` `{ id, ops }` | yes | → `{ ok: true, seq, docs }` or `{ ok: false, error, docs? }` |
| `PUT` / `DELETE /api/blobs/:id` | yes | id: 32 random `[A-Za-z0-9]`, chosen by the client, write-once |
| `GET /api/blobs/:id` | id | the image, cached for a year |
| `GET /api/export` | yes | everything the caller can see |
| `DELETE /api/space?confirm=<spaceId>` | yes | delete the Raft |
| `GET /api/push/key` | – | → `{ key }`, or 503 `push-not-configured` on a server without push, as the local one |
| `PUT /api/push/sub` `{ endpoint, keys, platform, tz }`, `DELETE /api/push/sub` | yes | this device's push subscription; for `meta-push` |
| `GET /api/push/debug` | yes | what the server decided for the caller's own bottles, without their words |
| `GET /api/time`, `GET /api/health` | – | `{ now }`, `{ ok: true }` |
| `GET /api/ws?token=&since=` | token | WebSocket |

Auth is `Authorization: Bearer <device token>`.

Operations: `{ op: 'set', data }`, `{ op: 'merge', patch }`, `{ op: 'inc', field, by }`, `{ op: 'del' }`,
`{ op: 'reveal' }`, each with `coll` and `id`; `ifRev` on set, merge and del; `private` and `sealed` on set and
merge. The batch `id` makes retries idempotent: a batch that was applied is never applied again.

Every change gives the document a new `rev` (a reveal keeps it) and a new per-Raft `seq`. Clients keep the version
with the highest `seq` and ask for "everything after seq N". Deletes leave tombstones for 90 days; an older cursor
gets `reset` / `resync` and re-reads the collection.

Client → server frames: the text `ping` (answered `pong`), `{ t: 'batch', id, ops }`, `{ t: 'presence', at?, state? }`,
`{ t: 'msg', ch, d }`, `{ t: 'fg', on }` (someone is looking at the app; not passed on). Server → client: `ready { seq, now, member, presence, resync }`, `changes { seq, docs }`,
`ack { id, result }`, `presence { presence }`, `msg { ch, from, d }`, `space` (re-read `/api/me`), `gone` (signed out or
Raft deleted), `error { error }`.
