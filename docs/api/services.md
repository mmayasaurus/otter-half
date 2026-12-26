# Platform services — `@/core/services`

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

**Must know:** everything that may happen only once takes a `key`. Pearls are for things both of you did. Caps can make a
grant pay less than you asked for, so show what the receipt says.

Rewards, notifications and the inbox, the activity feed, play stats, local-day and streak helpers, and synced
settings. Everything is built on `@/core/sdk` documents; there is no server code behind it.

```ts
import {
  rewards, useWallet, useRewardGranted, useDailyRoom, useLedger, levelFor, levelInfo, xpForLevel, xpForNext,
  notify, canNudge, useInbox, useFeatureBadge, useUnreadCount, useNudge,
  activity, useActivity, describeActivity,
  stats, useStats, useRecentlyPlayed,
  day, useToday, createDay, deviceZone,
  streaks, useStreak, useTogetherStreak,
  settings, useSpaceSetting, useMySetting, useMutualOptIn,
} from '@/core/services';
```

Contents: [Quick guidance](#quick-guidance) · [Rewards](#rewards) · [Notifications and inbox](#notifications-and-inbox) ·
[Activity feed](#activity-feed) · [Stats](#stats) · [Day](#day) · [Streaks](#streaks) · [Settings](#settings) ·
[Collections](#collections-the-services-own) · [Differences from PLATFORM.md](#differences-from-platformmd-section-11) ·
[Testing](#testing-code-that-uses-the-services)

Rules that hold for every service:

- Call them only inside the signed-in app (any feature screen). Functions throw `Platform services need a
  signed-in session` otherwise; hooks return empty values.
- Everything except `rewards.spend` and a keyed `rewards.grant` works offline (applied locally, delivered later).
  The first call that touches a collection first reads it, waiting at most 3 seconds for a slow server. Fire and
  forget (`void rewards.grant(…)`) or update your own UI first; never block a screen on them.
- `feature` is always your module id (`'table-chess'`). Keys (`key`) are free-form strings; use
  `'<feature>:<thing-id>'` so they cannot collide with another module's.
- All of the document collections below are `core.*`. Features never read or write them directly.

---

## Quick guidance

### Reward sizes

| Moment | Grant |
| --- | --- |
| A small action (added an item, sent a note) | 1–3 Shells |
| Finishing a casual game or puzzle | 5–10 Shells |
| Winning | +5 Shells on top — keep it small; losing still pays the finish reward |
| A daily ritual (check-in, daily question, daily puzzle) | 10–20 Shells |
| A *together* moment (both did it today, a co-op win, a shared milestone) | 1 Pearl; 3–5 for a big one |

- Daily caps are enforced for you: **60 Shells per feature per member per local day** and **400 Shells per
  member per local day**. Pearls are not capped, which is exactly why they are *together-only* — never grant a
  Pearl for something one partner did alone.
- Do not pass `xp` unless your spec gives a number: the default (`shells + 10 × pearls`) is right.
- **Every one-time payout takes a `key`** (`'table-chess:<matchId>:finish'`). Without a key a re-render, a
  reload or the partner's phone pays it again.
- When the caps leave nothing (`receipt.capped && receipt.shells === 0`) say something kind such as "Your
  shells are resting until morning" — never an error.
- Never invent another currency or keep your own balance.

### When to notify

- **Do**: it is their turn (`kind: 'turn'`, with a `key`, and `notify.clear(key)` when the turn is taken); you
  left them something (`kind: 'gift'`); something they were waiting for is ready (`kind: 'info'`); an explicit
  nudge button the person pressed (`kind: 'nudge'` — throttled to once an hour per key for you).
- **Do not**: notify for your own progress, for every move of a fast back-and-forth (use one `key` so they
  collapse into one item), on a timer, or to pull someone back into the app. No guilt, no "you haven't…".
- Titles are short and written for the reader: "Your move in Four in a Row", "Sam left you a note".

### When to post to the feed

- **Do**: results and milestones worth telling the partner — a win, a finished puzzle, a new best, a shared
  streak milestone, something made for the other.
- **Do not**: every tap, every move, list edits, settings changes, anything private. If in doubt, do not post.
- `text` is a past-tense predicate without a subject: `'won Four in a Row'`. The feed adds "You", the partner's
  name or "You two".
- Use `together: true` plus a `key` for things both did, so the two phones produce one item.

### A finished match, end to end

```ts
import { activity, notify, rewards, stats } from '@/core/services';
import { link } from '@/core/nav';

async function onMatchFinished(matchId: string, iWon: boolean): Promise<void> {
  const feature = 'table-four-in-a-row';
  // Each phone records its own side; the key makes a reload harmless.
  await stats.record(feature, { result: iWon ? 'win' : 'loss', vs: 'partner', key: matchId });
  await rewards.grant({ feature, reason: 'Finished a match', shells: iWon ? 10 : 5, key: `${feature}:${matchId}:${iWon ? 'w' : 'l'}` });
  // One Pearl for the pair, whichever phone gets there first.
  await rewards.grant({ feature, reason: 'Played together', pearls: 1, key: `${feature}:${matchId}:pair` });
  if (iWon) {
    await activity.post({ feature, text: 'won Four in a Row', icon: '🔴', link: link(feature, `/m/${matchId}`), key: `${feature}:${matchId}:result` });
  }
  await notify.clear(`${feature}:${matchId}`); // the "your turn" item, if one is still around
}
```

(The match kit does all of this for match games — you only need it for games you run yourself.)

---

## Rewards

One shared couple wallet. Both partners earn into it and spend from it.

### `rewards.grant(request): Promise<GrantReceipt>`

```ts
interface GrantRequest {
  feature: string;
  reason: string;        // short, human: "Won a game" — shown in the ledger
  shells?: number;
  pearls?: number;       // together-only by convention
  xp?: number;           // Bond XP; default shells + 10 × pearls of what was actually granted
  key?: string;          // idempotency: the same key pays out once per Raft, ever
  uncapped?: boolean;    // one-off milestone: skip the daily caps. Only honoured together with a key.
  quiet?: boolean;       // the feature shows this reward itself; passed on to the event, changes nothing else
}
interface GrantReceipt {
  shells: number; pearls: number; xp: number;   // actually granted, after caps (all 0 for a duplicate)
  duplicate: boolean;    // the key had already been paid
  capped: boolean;       // the daily caps reduced the Shells
  queued: boolean;       // offline + key: held on this phone, paid when the connection returns
  levelUp: { from: number; to: number } | null;   // as far as this phone can tell
}
```

```ts
const receipt = await rewards.grant({ feature: 'word-daily', reason: 'Solved the daily puzzle', shells: 15, key: `word-daily:${day.today()}:${me.id}` });
if (receipt.shells > 0) floatText(`+${receipt.shells}`, buttonEl);
else if (receipt.capped) toast('Your shells are resting until morning');
```

Behaviour:

- **Amounts** are floored to whole numbers; negative, `NaN` or missing amounts count as 0. A grant that pays
  nothing and has no key writes nothing.
- **Caps** are counted per member (whoever is signed in on the phone that calls `grant`) and per local day of
  that phone. Grants fired in the same instant share the remaining room; they cannot each take all of it.
- **Without a key** the grant is an ordinary optimistic write: applied at once, works offline, never fails.
- **With a key** the payout and a claim document are written as one all-or-nothing batch guarded by
  compare-and-set (`ifRev: 0` on `core.grants/<key>`). The server lets exactly one such batch through, so the
  key pays once even when both phones fire together; the loser gets `duplicate: true` and nothing of its batch
  is applied. This needs the server:
  - online, the promise resolves after the server answered (usually well under a second);
  - offline, the grant is **held** on the phone (`queued: true`, the receipt carries the amounts it expects to
    pay), retried when the connection returns, and dropped if the key was paid by then. The wallet and the
    `onGranted` event move when the payout really lands.
- A key is used up by its first grant even if the caps left nothing to pay.
- `uncapped: true` (with a key) is for genuine one-offs such as a Bond level bonus. It neither is limited by
  nor counts towards the daily caps.
- `quiet: true` is for a screen that tells the news itself (a homecoming card, a care toast with Undo). The payout is
  the same; `RewardEvent.quiet` asks whoever announces rewards app-wide to say nothing about the amounts.
- XP given explicitly shrinks in step with capped Shells (a capped-out activity cannot be farmed for XP).

### `rewards.spend(request): Promise<boolean>`

```ts
interface SpendRequest {
  feature: string; reason: string; shells?: number; pearls?: number;
  key?: string;          // paid once: the same key resolves true again without taking anything
}
```

```ts
import { OfflineError } from '@/core/sdk';

async function buy(item: { id: string; name: string; price: number }): Promise<void> {
  try {
    const ok = await rewards.spend({ feature: 'pet-shop', reason: item.name, shells: item.price });
    if (!ok) { toast('Not quite enough shells yet'); return; }
    // …hand over the item (write your own document) only after `ok`
  } catch (error) {
    if (error instanceof OfflineError) toast('The shop needs a connection — try again in a moment');
    else throw error;
  }
}
```

- Resolves `true` when the price was taken, `false` when the couple cannot afford it (nothing is taken).
- **The couple can never overspend.** The wallet is debited in a batch guarded by compare-and-set on the wallet
  document's revision; if anything changed the wallet in between (the partner bought something, a reward
  landed) the balance is checked again, up to five times. Two purchases racing for the same Shells: one gets
  `true`, the other `false`.
- Needs the server: rejects with `OfflineError` when offline (and with `ConflictError` in the practically
  impossible case that five attempts in a row collided).
- With a `key`, a price whose confirmation got lost on the way is recognised: when this phone does not know the key it
  asks the server first, so asking again resolves `true` even when the purse no longer holds the price.
- Spending never touches XP. A zero price resolves `true` without writing.

### Other `rewards` members

| Member | What it does |
| --- | --- |
| `rewards.canAfford({ shells?, pearls? }): boolean` | Quick check against the local cache — for dimming a price tag. `spend` still decides. |
| `rewards.wallet(): { shells, pearls, xp }` | The wallet right now, outside React. |
| `rewards.remaining(feature?): number` | Shells I can still earn today from `feature` (or overall when omitted). |
| `rewards.onGranted(fn): () => void` | **The "reward granted" event.** `fn(event)` runs after every grant made on this phone that paid something. Returns the unsubscribe function. |
| `rewards.onSpent(fn): () => void` | Same for successful spends. |
| `rewards.refund(key): Promise<boolean>` | Give back what the spend with this `key` took. See "Giving back and taking back". |
| `rewards.revoke(key): Promise<boolean>` | Take back the grant made with this `key`. See "Giving back and taking back". |
| `rewards.busy(): boolean` | True while a keyed grant, a refund or an undo is waiting for the server (see "Timing" below). |
| `rewards.flush(): Promise<void>` | Try to pay held (offline, keyed) grants now. Runs by itself at app start, on reconnect and every 20 s while something is held. |
| `rewards.caps(): RewardCaps` / `rewards.configure(partial): RewardCaps` | Read / change the caps (tuning, tests). `configure` returns the previous caps. |

```ts
interface RewardEvent extends GrantRequest {
  shells: number; pearls: number; xp: number;   // actually granted
  capped: boolean;
  levelUp: { from: number; to: number } | null;
  by: string;                                    // member id (always the member on this phone)
  at: number;
}
```

`useRewardGranted(listener)` subscribes for the lifetime of a component (the listener may change between
renders):

```tsx
function RewardFx() {
  useRewardGranted((e) => {
    if (e.pearls > 0) celebrate('pearls');
    else if (e.shells > 0) sfx.play('coin');
  });
  return null;
}
```

The event covers grants made **on this phone**. To react to the partner's earnings too (the wallet chip ticking
up, a level-up ceremony on both phones) watch `useWallet()` and compare with the previous value: the wallet
document is shared and live. `levelUp` in a receipt or event is computed from this phone's view of the XP, so
when both phones earn XP in the same second the level change may show up only in `useWallet().level`.

**Giving back and taking back.** Both ask the server when this
phone does not know the key (they reject with `OfflineError` without a connection), both work once
per key and from either phone, and both resolve `false` when there was nothing (left) to undo.

- `rewards.refund(key)` returns the Shells and Pearls of a keyed spend: outside the daily caps, without XP, without
  an `onGranted` event. Afterwards `spend` with that key resolves `false`; a new purchase needs a new key.
- `rewards.revoke(key)` takes back the Shells, Pearls and XP of a keyed grant, never more than is still in the purse.
  The member's own daily room of today opens up again. The key stays used, so granting it again pays nothing. A grant
  still held offline is simply forgotten.

A keyed spend makes a purchase safe against a crash between paying and handing over: ask again with the same key on
the next start.

```ts
const paid = await rewards.spend({ feature: 'pet-shop', reason: 'Paper boat', shells: 40, key: `pet-shop:${purchaseId}` });
// …"changed my mind" within the hour:
if (paid) await rewards.refund(`pet-shop:${purchaseId}`);

await rewards.grant({ feature: 'pet-care', reason: 'Fed the otter', shells: 5, key: `pet-care:${entryId}` });
// …undo:
await rewards.revoke(`pet-care:${entryId}`);
await activity.remove(`pet-care:${entryId}`);   // and the feed line posted with the same key
```

**Timing.** The data layer shows every write on this phone at once, so `useWallet()` already includes a keyed
grant while the server is still deciding; `onGranted` fires only after it agreed. If the server refuses (the key
was paid by the other phone) the amounts disappear again and no event fires. Code that watches the wallet to spot
the *partner's* earnings should skip changes while `rewards.busy()`.

### `useWallet(): Wallet`

```ts
interface Wallet {
  shells: number; pearls: number; xp: number;
  level: number;            // Bond level, starts at 1
  levelProgress: number;    // 0 … 1 through the current level
  xpIntoLevel: number; xpForNext: number;
  loading: boolean;         // only until the local cache has been read
}
```

```tsx
function WalletChip() {
  const { shells, pearls, level, levelProgress } = useWallet();
  return (
    <div>
      <Currency kind="shells" amount={shells} /> <Currency kind="pearls" amount={pearls} />
      <ProgressBar value={levelProgress} label={`Bond level ${level}`} />
    </div>
  );
}
```

### `useDailyRoom(feature?): { shells: number; resting: boolean }`

Shells I can still earn today from `feature` (overall when omitted), live. `resting` is true at 0 — show
"resting until morning" instead of a reward amount.

### `useLedger(limit = 50): { entries: LedgerEntry[]; loading: boolean }`

Recent wallet history (this month and last), newest first.

```ts
interface LedgerEntry {
  id: string;
  kind: 'grant' | 'spend';
  by: string;                 // member id — who
  feature: string;            // where
  reason: string;             // why
  day: string;                // 'YYYY-MM-DD' (the earner's local day)
  at: number;                 // latest time this line was added to
  shells: number; pearls: number; xp: number;   // what: positive for grants, negative for spends
  n: number;                  // how many grants this line sums up
}
```

The ledger stays small by construction: grants with the same day, member, feature and reason are **summed into
one line** (atomic increments on a fixed id), each spend is one line, and the collection is sharded by month
(`core.ledger.2026-12`, UTC months); only the two newest months are ever loaded.

### Bond level curve

```
XP needed to go from level n to n + 1  =  50 + 25·n + n²        (level 1 starts at 0 XP; no level cap)
```

| Level | Total XP to reach it | XP to the next |
| ---: | ---: | ---: |
| 1 | 0 | 76 |
| 2 | 76 | 104 |
| 3 | 180 | 134 |
| 4 | 314 | 166 |
| 5 | 480 | 200 |
| 6 | 680 | 236 |
| 8 | 1 190 | 314 |
| 10 | 1 860 | 400 |
| 15 | 4 340 | 650 |
| 20 | 8 170 | 950 |
| 30 | 20 880 | 1 700 |
| 50 | 73 500 | 3 800 |

A couple earning about 100 XP a day passes level 5 in their first week and level 10 in the third; each later
level asks a little more. The Bond level never goes down (spending does not touch XP).

```ts
levelFor(xp: number): number                    // levelFor(0) === 1, levelFor(76) === 2, levelFor(179) === 2
levelInfo(xp: number): { level; xpIntoLevel; xpForNext; progress }   // progress 0 … 1
xpForLevel(level: number): number               // total XP at which a level is reached: xpForLevel(5) === 480
xpForNext(level: number): number                // 50 + 25n + n²
```

Constants: `DEFAULT_CAPS` (`{ shellsPerFeaturePerDay: 60, shellsPerMemberPerDay: 400 }`), `XP_PER_SHELL` (1),
`XP_PER_PEARL` (10).

---

## Notifications and inbox

Each member has an inbox of small items. Unread items badge the feature's tile and the inbox bell.

### `notify.partner(options)` / `notify.me(options)` → `Promise<string | null>`

```ts
interface NotifyOptions {
  feature: string;
  title: string;                                  // ≤ 120 characters (longer text is clipped)
  body?: string;                                  // ≤ 280 characters
  link?: string;                                  // in-app path; default: the feature's root ('/f/<feature>')
  kind?: 'turn' | 'nudge' | 'gift' | 'info';      // default 'info'
  key?: string;                                   // collapse key
}
```

```ts
import { link } from '@/core/nav';

await notify.partner({
  feature: 'table-four-in-a-row',
  title: 'Your move in Four in a Row',
  body: `${me.name} dropped a disc in column 4`,
  link: link('table-four-in-a-row', `/m/${matchId}`),
  kind: 'turn',
  key: `table-four-in-a-row:${matchId}`,
});
// …later, on whichever phone takes the turn:
await notify.clear(`table-four-in-a-row:${matchId}`);
```

- Resolves with the inbox item id, or **`null` when nothing was sent**: there is no partner yet
  (`notify.partner` only), or it was a throttled nudge.
- `notify.me` puts the item in my own inbox (an expedition came back, a reminder I set).
- **Collapse keys.** An item with a `key` lives at a fixed id per recipient and key, so a new item with the same
  key *replaces* the old one (and is unread again, with the new time). Ten moves in one match are one item.
- Works offline.
- **Link to the exact screen.** Bottle Post (`meta-notify`, the app's toasts and inbox) marks an item read without a
  toast when the recipient is already on the screen it links to. An item that links to your feature's root (the default)
  is therefore read at once for a partner who is sitting on that root. That is right for "your list changed", and
  wrong for a wave or a gift: give those a path of their own.
- There is no way to send an item at a later time: only an open app can write one. Show time-based things on the
  feature's own screen, widget or `todayItem`.

### `notify.clear(key, { who? }): Promise<void>`

Removes the items with that collapse key from **both** inboxes. Call it when the thing the item pointed at is
done (the turn was taken, the gift was opened) — from either phone. Quietly does nothing when there is no such
item. `{ who: 'me' }` or `{ who: 'partner' }` empties one inbox only and leaves the other person's item, read or unread, as
it is: for a turn that both of you still owe.

### Nudges — at most once per hour per key

A nudge is `notify.partner({ kind: 'nudge', key, … })`. The service refuses (resolves `null`) when I already
nudged with the same key less than an hour ago (`NUDGE_INTERVAL_MS`). The throttle is per sender and per key
(per feature when no key is given), is stored in a synced document so it holds across my devices, and survives
the partner clearing the item.

```ts
notify.canNudge(key): boolean        // also exported as canNudge(key)
notify.nextNudgeAt(key): number      // epoch ms; 0 = allowed now
useNudge(key): { can: boolean; nextAt: number; send(opts: { feature; title; body?; link? }): Promise<boolean> }
```

```tsx
function NudgeButton({ matchId }: { matchId: string }) {
  const nudge = useNudge(`table-chess:${matchId}`);
  return (
    <Button
      variant="secondary"
      disabled={!nudge.can}
      onClick={() => void nudge.send({ feature: 'table-chess', title: 'A gentle wave from the chess board' })}
    >
      {nudge.can ? 'Send a little wave' : 'Wave sent'}
    </Button>
  );
}
```

`useNudge` re-renders by itself when the hour is over. Copy for nudges: warm, never pushy.

### `useInbox(): Inbox`

```ts
interface Inbox {
  items: InboxItem[];                          // mine, newest first
  unread: number;
  unreadByFeature: Record<string, number>;
  markRead(id: string): Promise<void>;
  markAllRead(feature?: string): Promise<void>;   // everything, or one feature's items
  dismiss(id: string): Promise<void>;             // delete one item
  loading: boolean;
}
interface InboxItem {
  id: string;
  v: 1;
  to: string; from: string;                    // member ids
  feature: string;
  kind: 'turn' | 'nudge' | 'gift' | 'info';
  title: string; body: string | null; link: string | null;
  key: string | null;
  at: number;                                  // sent
  readAt: number | null;                       // null while unread
  push?: { sentAt?: number; error?: string } | null;   // reserved for web push
}
```

```tsx
function InboxList() {
  const { items, unread, markRead, markAllRead } = useInbox();
  if (items.length === 0) return <EmptyState icon="🐚" title="All quiet on the raft" />;
  return (
    <>
      {unread > 0 && <Button variant="ghost" onClick={() => void markAllRead()}>Mark all read</Button>}
      {items.map((item) => (
        <ListRow key={item.id} title={item.title} subtitle={item.body ?? undefined}
          onClick={() => { void markRead(item.id); if (item.link) go(item.link); }} />
      ))}
    </>
  );
}
```

`useFeatureBadge(featureId): number` — unread items for one feature (0 when none); cheap enough to use on
every tile. `useUnreadCount(): number` — the total. Outside React: `notify.markRead(id)`,
`notify.markAllRead(feature?)`, `notify.dismiss(id)`.

A feature that shows its "your turn" state itself should call `notify.markAllRead('<its id>')` when its lobby
is opened, and `notify.clear(key)` when a turn is actually taken.

**Auto-expiry.** While an inbox is on screen the service deletes my items that were read more than 7 days ago
(`READ_TTL_MS`), unread items older than 30 days (`UNREAD_TTL_MS`), and anything beyond the newest 100 (read
ones first). `notify.sweep()` runs the same on demand and resolves with the number removed.

**Web push later, without migration.** An inbox document already carries everything a push needs: recipient
(`to`), `title`, `body`, `link` (the URL to open), `key` (the push `tag`, so collapsing matches), `kind` (the
class for budgeting and quiet hours), `at`, and a shape version `v: 1`. Adding push means the Raft's Durable
Object hands newly written `core.inbox` documents to a sender and records delivery in the reserved `push`
field — no change to existing documents or to any caller.

---

## Activity feed

### `activity.post(options): Promise<string | null>`

```ts
interface ActivityPost {
  feature: string;
  text: string;         // past-tense predicate, no subject: "won Four in a Row" (≤ 160 characters)
  icon?: string;        // one emoji; default: the feature's icon (resolved by whoever renders the feed)
  link?: string;        // in-app path; default '/f/<feature>'
  together?: boolean;   // both did it → "You two …"
  key?: string;         // idempotency key
}
```

```ts
await activity.post({ feature: 'arcade-hop', text: `set a new best of ${score} in Lily Hop`, icon: '🐸', key: `arcade-hop:best:${score}` });
await activity.post({ feature: 'word-daily', text: 'both solved today’s puzzle', together: true, key: `word-daily:${day.today()}:both` });
```

- Resolves with the item id, or `null` when that `key` had been posted already.
- With a `key` the item has a fixed id, so both phones posting the same moment produce **one** item, and a
  repeated call (reload, effect re-run) neither duplicates it nor bumps it back to the top. Keys are remembered
  for the current and the previous calendar month.
- Works offline. For undo, `activity.remove(key)` deletes the item posted with that key (this month or last), and
  `activity.remove({ id, at })` any item.

### `useActivity(limit = 30): ActivityFeed`

Newest first. The result **is an array** of entries and also carries paging state, so both styles work:

```tsx
function Feed() {
  const feed = useActivity(20);
  if (!feed.loading && feed.length === 0) return <EmptyState icon="🌊" title="Your story starts here" />;
  return (
    <>
      {feed.map((entry) => (
        <ListRow key={entry.id} title={entry.line.text} subtitle={formatRelative(entry.at)} />
      ))}
      {feed.hasMore && <Button variant="ghost" onClick={feed.loadMore}>Earlier</Button>}
    </>
  );
}
// or: const { items, loading, hasMore, loadMore } = useActivity();
```

```ts
interface ActivityEntry {
  id: string;
  by: string;              // member id of whoever posted
  feature: string;
  text: string;            // the predicate as posted
  icon: string | null;     // null → use the feature's icon
  link: string | null;
  together: boolean;
  at: number;
  key: string | null;
  line: {                  // worded for the person looking at it
    actor: 'me' | 'partner' | 'both';
    subject: string;       // 'You' | 'You two' | the partner's name
    predicate: string;
    text: string;          // 'Sam won Four in a Row' / 'You won …' / 'You two …'
  };
}
```

**Paging and month sharding.** The feed starts with `limit` entries and every `loadMore()` shows up to `limit`
more; `hasMore` turns false at the very beginning. Items live in one collection per month
(`core.activity.2026-12`, by **UTC** month so that partners in different time zones agree on it). The hook loads
the current and the previous month, reaches further back by itself (up to a year per page) while a page is not
full, and never looks before the month the Raft was created.

`activity.describe(item)` words any `{ by, text, together }` for the signed-in viewer outside the hook;
`describeActivity(item, viewerId, nameOf)` is the pure function behind it.

---

## Stats

### `stats.record(feature, record?): Promise<boolean>`

```ts
interface PlayRecord {
  result?: 'win' | 'loss' | 'draw' | 'done';   // 'done' = finished without a winner (co-op, solo puzzle)
  score?: number;
  vs?: 'partner' | 'ai' | 'solo';
  mode?: string;                               // any name; kept as a per-mode breakdown
  best?: 'high' | 'low';                       // which scores are better (default 'high'; 'low' for times/moves)
  key?: string;                                // count this play once per member (e.g. the match id)
}
```

```ts
await stats.record('arcade-hop', { score: 1240, vs: 'solo', mode: 'endless' });
await stats.record('table-chess', { result: 'win', vs: 'partner', key: matchId });
await stats.record('arcade-maze', { result: 'done', score: seconds, best: 'low' });
```

- Counts one play for **the signed-in member**. In a game between the partners each phone records its own side
  (my `'win'` is your `'loss'`). Works offline.
- Resolves `true`, or `false` when `key` had been recorded by this member before (keys are remembered for the
  current and the previous month). The partner recording the same key is fine — it is their side.
- Use one `best` direction consistently per feature and mode.

### `useStats(feature): FeatureStats`

```ts
interface FeatureStats {
  me: StatsData;            // zeros until I have played
  partner: StatsData;       // zeros until they have played, or while there is no partner
  h2h: { me: number; partner: number; draws: number; plays: number };   // games against each other
  loading: boolean;
}
interface Tally {
  plays: number; wins: number; losses: number; draws: number; done: number;
  bestScore: number | null;       // null until a score was recorded
  totalScore: number; scored: number;   // totalScore / scored = average
}
interface StatsData extends Tally {
  member: string; feature: string;
  lastPlayedAt: number;           // 0 = never
  vs: { partner: Tally; ai: Tally; solo: Tally };
  modes: Record<string, Tally>;   // by mode name (characters outside [A-Za-z0-9_-] become '_')
}
```

```tsx
function Record() {
  const { me, partner, h2h } = useStats('table-chess');
  const them = usePartner();
  return (
    <Card>
      <p>You {h2h.me} – {h2h.partner} {them?.name ?? 'your partner'}{h2h.draws ? ` · ${h2h.draws} drawn` : ''}</p>
      <p>Best score {me.bestScore ?? '–'} · {me.plays} games · {partner.plays} for them</p>
    </Card>
  );
}
```

**Head-to-head** is derived from both members' documents (`vs.partner`): `h2h.me = max(my wins, their losses)`,
`h2h.partner = max(their wins, my losses)`, `h2h.draws = max(both draws)`. Because every game is recorded from
both sides, the record is already right when only one phone has recorded or synced.

Outside React: `stats.get(feature)` → `{ me, partner, h2h }` from the local cache.

### Recently played

`useRecentlyPlayed(limit = 6): RecentPlay[]` (and `stats.recent(limit)`) — features either partner has played,
most recent first, for a "jump back in" row on Home:

```ts
interface RecentPlay { feature: string; lastPlayedAt: number; mine: number | null; theirs: number | null; plays: number }
```

It only knows features that call `stats.record`.

---

## Day

Local-day keys are `'YYYY-MM-DD'` strings: the calendar date on the phone, from the server-synchronised `now()`
and the device's time zone. They sort as strings. A day starts at local midnight.

```ts
day.today(): DayKey                         // '2026-12-25'
day.key(ts?: number): DayKey                // the local day of a timestamp (default: now)
day.diff(a, b): number                      // calendar days from a to b (b − a); each a day key or a timestamp
day.weekKey(at?): string                    // ISO week '2026-W52' (Monday start) of a key or timestamp
day.monthKey(at?): string                   // '2026-12'
day.startOf(at?): number                    // epoch ms of the first instant of that local day (default: today)
day.endOf(at?): number                      // first instant of the following day — "resets at"
day.add(key, n): DayKey                     // n days later (n may be negative)
day.msUntilTomorrow(): number
day.zone(): string                          // 'Europe/Berlin'
```

```ts
day.diff('2026-12-24', '2026-12-25');       // 1
day.diff(lastPlayedAt, day.today());        // whole calendar days since a timestamp
day.weekKey();                              // this ISO week
const resetsAt = day.endOf();               // for "new puzzle at midnight"
```

`useToday(): DayKey` — today's key in a component; re-renders at local midnight and when the app returns to the
foreground. Use it instead of calling `day.today()` during render.

The two partners may be in different time zones: each phone uses its own local date. "Today" can therefore
differ between them for a few hours — design daily things per member (`'<feature>:<day>:<memberId>'`), and use
the together helpers below for "both did it today".

`createDay({ now, zone })` builds the same API around an injected clock and zone — use it in your own tests and
pure logic: `createDay({ now: () => Date.parse('2026-03-29T00:30:00Z'), zone: 'Europe/Berlin' }).today()`.
`deviceZone()` returns the device's IANA zone.

Daylight-saving days and zones that skip midnight are handled (`startOf` returns the first instant that exists
on that date); unknown zone names fall back to UTC.

---

## Streaks

"Days in a row" for anything worth doing daily. Kind by design:

- **One missed day does not break a streak.** The streak carries on at the next mark (the missed day is not
  counted). That grace is available again a week (`GRACE_COOLDOWN_DAYS` = 7) after the last forgiven day.
- After two missed days in a row the run quietly starts again at 1. `best` and `total` are never taken away.
- **No shaming.** Never show "you lost your streak", countdowns or warnings. Show the count when it is nice,
  and nothing when it is 0.

### `streaks.mark(key): Promise<StreakView>`

Marks today for the signed-in member. Idempotent per local day (a second call writes nothing); works offline.

```ts
const streak = await streaks.mark('us-daily-question');
if (streak.count > 1) toast(`${streak.count} days running`);
```

### `useStreak(key, memberId?): StreakView`

```ts
interface StreakView {
  count: number;        // current run; 0 when there is none
  best: number;         // longest run ever
  doneToday: boolean;
  total: number;        // every day ever marked
  resting: boolean;     // the run is being carried over a missed day right now
  last: DayKey | null;  // latest marked day
}
```

Default member: me. Pass the partner's id to show theirs (only as a friendly fact — never as a comparison that
could read as blame).

### `useTogetherStreak(key): TogetherStreakView`

The couple's shared streak for the same key: it counts the days on which **both** partners marked (each on
their own local date), with the same one-day grace.

```ts
interface TogetherStreakView extends StreakView {
  mine: boolean;        // I have marked today
  theirs: boolean;      // my partner has marked today
}
```

```tsx
function Ritual() {
  const mine = useStreak('us-daily-question');
  const both = useTogetherStreak('us-daily-question');
  return (
    <Card>
      {both.count > 0 && <p>{both.count} days together</p>}
      <Button disabled={mine.doneToday} onClick={() => void streaks.mark('us-daily-question')}>
        {mine.doneToday ? (both.theirs ? 'Both done today' : 'Done — waiting happily') : 'Answer today’s question'}
      </Button>
    </Card>
  );
}
```

`doneToday` is true once both have marked today. The shared count is derived live from both members' recent
days, so it is right immediately, even when both marked in the same moment; whichever phone notices writes the
shared document. Outside React: `streaks.get(key, memberId?)`, `streaks.together(key)`.

A typical "both did it today → Pearl" payout:

```ts
const mine = await streaks.mark('us-daily-question');
// Run this wherever "both done" becomes visible (after marking, or when the partner's mark arrives): the key pays once.
if (streaks.together('us-daily-question').doneToday) {
  await rewards.grant({ feature: 'us-daily-question', reason: 'Both answered today', pearls: 1, key: `us-daily-question:${mine.last}:both` });
}
```

---

## Settings

Values are any JSON. Setters resolve when the value is applied locally (they work offline).

```ts
useSpaceSetting<T>(key, fallback): [T, (value: T) => Promise<void>]   // shared by both partners
useMySetting<T>(key, fallback): [T, (value: T) => Promise<void>]      // mine: synced across my devices, hidden from my partner
useMutualOptIn(key): { mine: boolean; theirs: boolean; active: boolean; set(on: boolean): Promise<void>; loading: boolean }
```

```tsx
function Options() {
  const [timer, setTimer] = useSpaceSetting('table-chess.timer', 0);        // both see and can change it
  const [hints, setHints] = useMySetting('table-chess.hints', true);        // just for me
  const spicy = useMutualOptIn('party-truths.spicy');
  return (
    <>
      <Stepper label="Minutes per side" value={timer} onChange={(v) => void setTimer(v)} />
      <Switch label="Show hints" value={hints} onChange={(v) => void setHints(v)} />
      <Switch label="Spicier questions" value={spicy.mine} onChange={(v) => void spicy.set(v)} />
      {spicy.mine && !spicy.active && <p>They unlock once you have both switched this on.</p>}
    </>
  );
}
```

- Namespace keys with your module id (`'table-chess.timer'`).
- Types infer like `useState`: `useMySetting('k', true)` is a `boolean` setting. For a union give the type:
  `useSpaceSetting<'manual' | 'newest'>('us-lists.sort', 'manual')`.
- `fallback` is returned until a value has been stored (a stored `false` or `0` is a value; `null` is not).
- Per-**device** preferences (sound, theme) are `@/core/prefs`, not these.
- **Mutual opt-in:** each member only ever writes their own side; `active` is true only while both sides are on,
  and turns false the moment either switches off. Gate the content on `active`, nothing else. Be gentle with
  `theirs`: do not show "your partner has not enabled this" in a way that pressures either of them.
- Outside React: `settings.getSpace(key, fallback)`, `settings.setSpace(key, value)`, `settings.getMine`,
  `settings.setMine`, `settings.getOptIn(key)` → `{ mine, theirs, active }`, `settings.setOptIn(key, on)`.

---

## Collections the services own

Features never touch these directly; they are listed so that exports, debugging and future migrations are easy.
`<key>` below means `safeId(key)`: a readable prefix plus a 53-bit hash, so any string works as a key.

| Collection / id | Data | Written by | Notes |
| --- | --- | --- | --- |
| `core.wallet` / `wallet` | `{ shells, pearls, xp, spentAt? }` | both | only atomic increments; spends are guarded by compare-and-set on the revision |
| `core.caps` / `<memberId>` | `{ day, total, f: { <feature>: shells } }` | that member | one document per member, restarted each local day |
| `core.grants` / `<key>` | `{ key, by, feature, reason, at, shells, pearls, xp, day, counted, undoneAt?, undoneBy? }` | whoever claims first | created with `ifRev: 0` in the same batch as the payout; read back only by `rewards.revoke` for a key this phone does not know |
| `core.spends` / `<key>` | the same without `day` and `counted` | whoever pays first | one per keyed spend, created with `ifRev: 0` in the same batch as the payment |
| `core.ledger.<YYYY-MM>` (UTC) / `<memberId>.<day·feature·reason>` or `newId()` | `LedgerData` | both | grants summed per line, one line per spend |
| `core.inbox` / `<recipientId>.<key>` or `newId()` | `InboxData` (`v: 1`) | sender (create), recipient (read, delete) | ≤ 100 per member, auto-expiring |
| `core.nudges` / `<senderId>.<key>` | `{ key, by, at }` | that member | throttle marks; old ones are tidied on the next nudge |
| `core.activity.<YYYY-MM>` (UTC) / `<key>` or `newId()` | `ActivityData` | both | month shards |
| `core.stats` / `<memberId>.<feature>` | `StatsData` | that member | one document per member and feature |
| `core.statkeys.<YYYY-MM>` / `<memberId>.<feature·key>` | `{ key, feature, at }` | that member | plays recorded with a `key` |
| `core.streaks` / `<memberId>.<key>` | `{ key, member, count, best, total, last, graceOn, recent[], days? }` | that member | `recent` holds the last 21 marked days; `days` (`{ '<day>': 1 }`) holds marks made before the phone had read the document, folded in by the next mark |
| `core.streaks` / `both.<key>` | same shape | either, with compare-and-set | the days both marked |
| `core.settings` / `<key>` | `{ key, value }` | both | |
| `core.mysettings` / `<memberId>.<key>` | `{ key, value }` | that member | created `private` |
| `core.optins` / `<memberId>.<key>` | `{ key, member, on, at }` | that member | |

---

## Differences from PLATFORM.md section 11

Every name and call shape in section 11 works as written. Additions and clarifications:

1. `rewards.grant` resolves with a **receipt object** (`{ shells, pearls, xp, duplicate, capped, queued,
   levelUp }`) — the "amounts actually granted" plus why they may be lower.
2. A keyed `rewards.grant` needs the server (that is what makes it race-safe). Offline it is held and paid later
   (`queued: true`). `rewards.spend` rejects with `OfflineError` offline; `false` strictly means "cannot afford".
3. `rewards.grant` accepts `uncapped` (keyed one-off milestones) and `quiet` (the feature announces it).
4. `notify.partner` resolves `null` when nothing was sent (no partner yet, throttled nudge). Nudges are throttled
   inside the service, not only by the helper. `notify.me` exists as well.
5. `useInbox()` also returns `unreadByFeature`, `dismiss` and `loading`.
6. `useActivity()` returns an **array with extra properties** (`items`, `loading`, `hasMore`, `loadMore`), so
   both `useActivity().map(…)` and `const { items } = useActivity()` work. Entries carry a ready-made `line`.
7. `stats.record` accepts `best` and `key` and resolves a boolean. `useStats` adds `h2h.plays`, `loading`, and
   richer tallies (`done`, `totalScore`, `scored`, `vs`, `modes`, `lastPlayedAt`).
8. `day` also has `startOf`, `endOf`, `monthKey`, `add`, `msUntilTomorrow`, `zone`; `day.key`, `day.weekKey`
   default to now; `day.diff` accepts timestamps as well as keys.
9. `useStreak` also returns `total`, `resting`, `last`. Streaks have a one-day grace.
10. Setting setters return a promise; `useMutualOptIn` also returns `loading`. `useMySetting` values are private
    to the member (hidden from the partner).
11. Extra exports: `useRewardGranted`, `useDailyRoom`, `useLedger`, `levelFor`, `levelInfo`, `xpForLevel`,
    `xpForNext`, `rewards.busy`, `rewards.refund`, `rewards.revoke`, `SpendRequest.key`, `canNudge`, `useNudge`,
    `useFeatureBadge`, `useUnreadCount`, `describeActivity`, `useRecentlyPlayed`, `useToday`, `createDay`, `deviceZone`, `useTogetherStreak`, `settings`.

---

## Testing code that uses the services

- Pure logic: pass time and day keys in. `createDay({ now, zone })` gives you the day helpers for any clock.
- Unit tests that call services: mock them (`vi.mock('@/core/services', () => ({ rewards: { grant: vi.fn(async () => ({ shells: 5, pearls: 0, xp: 5, duplicate: false, capped: false, queued: false, levelUp: null })) }, … }))`).
- To run the **real** services in a feature's test, `src/core/services/testkit.ts` is an in-memory `@/core/sdk`
  (`vi.mock('@/core/sdk', async () => (await import('@/core/services/testkit')).sdk)`; `fake.signIn('B')`,
  `fake.setNow(…)`, `fake.setOnline(false)`). A fake of your own needs `db.get / list / load / refresh / set / merge /
  del / batch / subscribe / isLoading / flush`, and `session.get / subscribe`.
- Two-phone behaviour: `src/features/meta-services-demo` (`/f/meta-services-demo`, hidden) exercises every
  service; its `e2e.play.mjs` is a working example of asserting wallet, inbox, feed, stats, streaks and opt-ins
  across two phones.
