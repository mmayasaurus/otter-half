# meta-economy — Tideworks: Shells, Pearls and Bond

Kind: kit · Size: L · Priority 1 · Depends on: `meta-voice` · Lives in `src/kits/meta-economy/` ·
Re-exported by the platform as `@/core/rewards` · Shell route: `/purse`

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md` (decisions D1, D3, D4, D5, D9, D10, D11 and the
numbers in section 7 are binding here). Where this spec adds to the overview's API sketch 6.2, the additions are
listed in section 11.6 so the overview can be annotated.

---

## 1. Summary and fantasy

Tideworks is the one small economy under the whole app. Anything either partner does washes **Shells** into their
own pouch; things the two of them both do drop **Pearls** into a shared purse; and all of it slowly closes rings on
a shared **Bond** level that never stops climbing and never goes down. Features ask for a named moment
(`play.finish`, `pair.question`) and get back a receipt of what was actually paid, so no screen anywhere invents a
number, double-pays a double tap, or punishes a quiet partner.

For two people the fantasy is simple: *everything we do counts, nothing we skip costs, and together glows.* The
couple can read the whole system in one breath, spend on a home they share, pass each other little pouches of
Shells, and, much later, light lanterns along a coast that never runs out.

---

## 2. Modes and two-player model

Model: **shared state**, mostly asynchronous. There are no turns and no blocking waits.

| Thing | Owner | Who can add | Who can spend | Partner sees |
|---|---|---|---|---|
| Shells | each partner (one wallet each) | own actions; level-ups and shared milestones pay both; pouches from partner | only the owner | never the other's balance, earnings or Shell purchases |
| Pearls | the Raft (one purse) | completed pairs, shared milestones, level-ups | either partner | balance and every Pearl spend, live |
| Bond XP and level | the Raft | every reward key carries some | cannot be spent | level and ring only; never who earned what |
| Unlocks | the Raft | opened by level or by date | — | both, identically |
| Lanterns | the Raft | either partner (500 of their own Shells) | — | all lanterns and dedications, unsigned |

Rules that make it a two-person system:

1. **Solo always pays.** Every Shell faucet works with the partner away, offline, ashore, or not yet invited.
2. **Together adds Pearls.** A Pearl is paid when a **pair** completes: two halves, one per partner, sharing a
   `pairId`. Halves can land minutes or weeks apart. Nothing expires. The Pearl is paid on the day the second half
   lands.
3. **Absence never reduces anything.** No decay, no lost multiplier, no cap that shrinks. The only shared limit a
   partner can touch is the Raft's daily Bond XP ceiling, which is silent and affects a shared number only.
4. **No contribution split is ever shown.** No per-partner XP, Pearl, lantern or "earned by" figure exists in any
   UI, feed line or stat. Documents that carry a `by` field use it for undo rights and crash repair only.

What each phone does:

| Situation | Acting partner's phone | Other partner's phone |
|---|---|---|
| A earns Shells (any time, online or offline) | Chips fly to the Shell chip at once. Works offline. | Nothing. A's Shells are A's. |
| A lands the first half of a pair | Chip: "Half a Pearl saved for the two of you". | Nothing here (the feature may send its own "your turn" notice). |
| B lands the second half, both online | "+1 Pearl" chip; purse counts up. | A's saved half-chip (if still on screen) turns into "+1 Pearl"; otherwise a small toast "A Pearl rolled in: the daily question". Purse counts up live. |
| B lands the second half, A offline | Same as above for B. | On A's next open: purse is higher, and one bundled toast names what completed. |
| Both land halves while both are offline | Each sees the half chip. | When either phone is back online it settles the pair once; both get the Pearl. |
| Bond crosses a level, both in the app | A pill "Bond 7" appears on both; opening it on either phone shows the ceremony; if both open it, they see each other's otter and can trade ripples. | Same. |
| Bond crosses a level, partner away | Ceremony for the one who is here. | Ceremony waits, shown once on their next open. |
| A spends Pearls | Needs a connection. Undo for 10 minutes. | Purse drops live; the shared ledger shows the item. The feed line appears once the undo window has closed. |
| A passes B a pouch of Shells | A's Shells drop now; undo until B opens it or 10 minutes pass. | A sealed bottle in the inbox and a pouch on `/purse`; opening it reveals the amount and note and credits B. No expiry. |
| A is offline | Earning works; spending, undo, pouch-opening and one-off milestones wait for a connection. | Unaffected. |

Solo float (Raft with one member): Shells, Bond and unlock-by-day all work. Pair halves are recorded quietly and
kept. Pearls are not mentioned in any copy until pairing.

---

## 3. Public API (`@/core/rewards`)

Everything below is exported from `src/kits/meta-economy/index.ts`. Features import only `@/core/rewards`.

### 3.1 Keys

```ts
export type RewardKey =
  | 'care.checkin' | 'care.goal' | 'care.energised'
  | 'ritual.question' | 'ritual.note' | 'ritual.memory'
  | 'play.finish' | 'play.win' | 'play.best'
  | 'tool.use' | 'quest.scene' | 'first.try'
  | `milestone.${string}`;                       // must exist in config.ONE_OFFS, see 4.4

export type PairKey = 'pair.day' | 'pair.pawhold' | 'pair.question' | 'pair.play' | 'pair.crate';
```

When to request which key (the contract features follow):

| Key | Request it when | `sourceId` must be |
|---|---|---|
| `care.checkin` | a mood or reflection check-in is saved | check-in doc id |
| `care.goal` | a self-care goal is ticked | goal id + day, e.g. `g_17:2026-01-03` |
| `care.energised` | the otter's daily energy target is met | the day key |
| `ritual.question` | my answer to the daily question is saved | question id |
| `ritual.note` / `ritual.memory` | a love note is sent / a memory is saved | note id / memory id |
| `tool.use` | a together-tool action lands (item ticked, event added, vote cast) | the item or event id |
| `play.finish` | any game session ends, any result, solo or two-player | match or run id |
| `play.win` | I won a versus game or we cleared a co-op game | same match id |
| `play.best` | I set a personal best | match id |
| `quest.scene` | an Adventure scene is completed | scene id + campaign id |
| `first.try` | my first *finished* session of a feature (never on open) | the module id |
| `milestone.*` | see 4.4 | per-row convention in 4.4 |
| `pair.day` | (rhythm only) a member's day stamp | `pairId = 'day:' + dayKey` |
| `pair.pawhold` | (rhythm only) a member presses the Paw Hold | `pairId = 'paw:' + dayKey` |
| `pair.question` | my answer to the daily question is saved | `pairId = question id` |
| `pair.play` | a two-player match or co-op run I took part in ends | `pairId = match id` |
| `pair.crate` | (onboarding only) I open a moving-in crate | `pairId = crate id` |

`sourceId` identifies one occurrence. Recurring things include the day or an occurrence id themselves. Call at the
moment of the event, not on screen mount.

### 3.2 Requests and receipts

```ts
export interface GrantRequest {
  key: RewardKey;
  moduleId: string;
  sourceId: string;
  memberId?: MemberId;         // default: me. Another member is allowed only for milestone.* keys.
  quiet?: boolean;             // no chips, no late toast; a level-up it causes waits for home or purse
}

export interface RewardReceipt {
  grantId: string;
  shells: number; pearls: number; bondXp: number;   // what was actually paid after caps
  duplicate: boolean;          // this exact grant already existed; amounts mirror the original
  resting: boolean;            // the request's main currency was reduced by a daily cap
  levelUp?: { from: number; to: number };
  // additions to the overview sketch (all optional, additive):
  pending?: boolean;           // accepted, will be paid when the Raft is reachable (one-offs, pair settlement)
  pair?: 'half' | 'complete';  // pairHalf only
  quiet?: boolean;             // echoes the request
}

export interface SpendRequest {
  currency: 'shells' | 'pearls'; amount: number;   // positive integer; shells <= 5000, pearls <= 200
  itemRef: string;             // '<moduleId>:<item id>', stable; used to reconcile ownership
  moduleId: string;
  giftTo?: MemberId;           // item bought as a gift for the partner; shells only
  note?: string;               // <= 80 chars
  label?: string;              // addition: display name for ledger, toast and feed, e.g. 'kelp hammock'
}

export type SpendResult =
  | { ok: true; ledgerId: string; undoUntil: number }
  | { ok: false; reason: 'insufficient' | 'ask-first-pending' | 'offline' };   // v1 never returns ask-first-pending
```

### 3.3 The `rewards` object

```ts
export const rewards: {
  grant(req: GrantRequest): Promise<RewardReceipt>;
  pairHalf(req: { key: PairKey; pairId: string; moduleId: string; quiet?: boolean }): Promise<RewardReceipt>;
  preview(key: RewardKey | PairKey): { shells: number; pearls: number; bondXp: number; leftToday: number };

  spend(req: SpendRequest): Promise<SpendResult>;
  undoSpend(ledgerId: string): Promise<boolean>;          // mine, within 10 minutes, not sealed, online
  sealSpend(ledgerId: string): Promise<void>;             // the purchase can no longer be taken back (gift opened, item consumed)

  giftShells(req: { amount: 10 | 25 | 50 | 100; note?: string }): Promise<SpendResult>;   // a pouch for the partner
  openGift(ledgerId: string): Promise<{ ok: boolean; amount: number; note?: string }>;

  lightLantern(req: { line?: string }): Promise<SpendResult & { lanternId?: string }>;
  editLantern(lanternId: string, line: string): Promise<boolean>;                        // author only

  on<E extends keyof RewardEvents>(event: E, cb: (e: RewardEvents[E]) => void): () => void;
};

export interface RewardEvents {
  grant:  { req: GrantRequest; receipt: RewardReceipt };
  pair:   { key: PairKey; pairId: string; receipt: RewardReceipt; live: boolean };  // live=false: seen after the fact
  level:  { from: number; to: number };            // fired once per device when the level payout is confirmed
  unlock: { id: UnlockId; by: 'level' | 'day' };
  spend:  { entry: LedgerEntry };
  undo:   { entry: LedgerEntry };                  // features take the item back when they see this
  gift:   { entry: LedgerEntry; phase: 'sent' | 'opened' };
}
```

Behaviour notes:

- `grant` for a repeatable key resolves in the same tick (local-first) and works offline.
- `grant` for `first.try` and `milestone.*`, and `pairHalf` when it completes a pair, need the Raft: online they
  resolve after one round trip; offline they resolve at once with `pending: true` and zero amounts, and the payout
  arrives later through the `grant` / `pair` events and a quiet toast.
- `preview().leftToday` is the number of further full payouts of that key available to me today (Shells for a
  `RewardKey`, Pearls for a `PairKey`); `1` for one-off keys. It is synchronous and reads the local cache.
- `spend`, `undoSpend`, `giftShells`, `openGift`, `lightLantern` need a connection; offline they return
  `{ ok: false, reason: 'offline' }` (or `false`) without side effects.
- Invalid arguments (non-integer amount, unknown key, `giftTo` with Pearls or equal to me) throw in development
  and return a zero receipt or `{ ok: false, reason: 'insufficient' }` in production.

### 3.4 Hooks

```ts
export function useWallet(): { shells: number; pearls: number; resting: boolean; ready: boolean };
// shells: mine. pearls: the Raft's. resting: my repeatable Shell ceiling for today is reached.

export function useBond(): { level: number; xp: number; intoLevel: number; forNext: number; band: string; introduced: boolean };
// introduced = level >= 2 (Bond is first explained at the first level-up)

export function xpForNext(level: number): number;      // 50 + 25n + n^2
export function cumulativeXp(level: number): number;   // XP needed to reach `level` from 0
export function levelForXp(xp: number): number;        // >= 1

export type UnlockId = string;
export function useUnlock(id: UnlockId): {
  open: boolean; rule: { level: number; day: number }; openedAt?: number;
  opensOn?: number;            // addition: ms timestamp of the day rule, for dateLabel(); absent when open
};
export function useUnlocks(): { opened: UnlockDef[]; next: UnlockDef[] };   // next: the nearest closed rule's ids

export function useLedger(o?: { moduleId?: string; limit?: number }): LedgerEntry[];   // newest first; only entries I may see
export function useGifts(): { waiting: LedgerEntry[]; sent: LedgerEntry[] };            // pouches for me / from me, unopened
export function useLanterns(): { total: number; coast: number; coastName: string; inCoast: number; items: Lantern[]; open: boolean };
```

Unknown `UnlockId` → `open: true` plus a dev warning. A gate can never close something by mistake (D10).

### 3.5 Components

```ts
export function WalletChip(p: { currency: 'shells' | 'pearls'; onPress?: () => void }): JSX.Element;
export function RewardChips(p: { receipt: RewardReceipt; anchor?: 'top' | 'inline' }): JSX.Element;
export function BondRing(p: { size?: number; showLevel?: boolean }): JSX.Element;
export function PriceTag(p: { currency: 'shells' | 'pearls'; amount: number }): JSX.Element;
export function UnlockGate(p: { id: UnlockId; children: ReactNode; fallback?: ReactNode }): JSX.Element;  // addition
export function LevelUpCeremony(): JSX.Element;     // mounted once by the shell; also the host described in 3.6
export function PurseScreen(): JSX.Element;         // route /purse (reads ?view=coast | ledger | gifts)
```

| Component | Behaviour |
|---|---|
| `WalletChip` | Icon + balance. `1234` → "1,234"; from 10,000 → "12.3k". Counts up over 400 ms when the balance rises; drops without animation. Default `onPress` navigates to `/purse`. Min touch target 44 px. `aria-label="312 Shells"`. The Pearl chip renders `null` until the Raft has two members. Registers its screen position so chips can fly to it. |
| `RewardChips` | Renders nothing if `duplicate`, `quiet`, or everything is zero and not resting/half/pending. Otherwise one chip per non-zero currency in the order Shells, Pearl, Bond ("+5", shell icon). Bond chip only when `useBond().introduced`. `pair: 'half'` → "Half a Pearl saved for the two of you" (not shown during solo float); while mounted it watches the pair and morphs into "+1 Pearl" if it settles. `resting` → one calm chip "Shells are resting until morning", at most once per member per local day (later resting receipts render nothing). `pending` → nothing now. `anchor: 'top'` (default): portal under the header, chips rise 12 px, hold 900 ms, fly to the matching `WalletChip` if one is mounted, else fade. `anchor: 'inline'`: a static row the feature places in its results panel. |
| `BondRing` | SVG ring, default 44 px, progress = `intoLevel / forNext`. `showLevel` puts the numeral in the centre. Before Bond is introduced it draws the ring filling with no numeral and is `aria-hidden`. When the Raft's XP ceiling for today is reached the ring shows a small closed-eye notch (no text). Press → `/purse`. |
| `PriceTag` | Currency icon + amount. If my balance (Shells) or the purse (Pearls) is lower: 50% opacity and `aria-label` "450 Shells, not enough yet". Never red, never shakes. |
| `UnlockGate` | Renders children when open. Otherwise `fallback`, or the default locked card: icon, title, and "Opens at Bond 9, or on Thursday 22 January" (a date, never a countdown). |
| `LevelUpCeremony` | See 3.6 and 4.7. |
| `PurseScreen` | See 3.7. |

Usage, end of a word-game match (each phone runs this for its own player):

```tsx
import { rewards, RewardChips } from '@/core/rewards';

const fin  = await rewards.grant({ key: 'play.finish', moduleId: 'word-tide-tiles', sourceId: match.id });
const win  = iWon ? await rewards.grant({ key: 'play.win', moduleId: 'word-tide-tiles', sourceId: match.id }) : null;
const pair = await rewards.pairHalf({ key: 'pair.play', pairId: match.id, moduleId: 'word-tide-tiles' });
// results panel
<RewardChips receipt={fin} anchor="inline" /> {win && <RewardChips receipt={win} anchor="inline" />}
<RewardChips receipt={pair} anchor="inline" />
```

Usage, a shop purchase in the pet domain:

```tsx
const r = await rewards.spend({ currency: 'shells', amount: item.price, itemRef: `pet-shop:${item.id}`,
                                moduleId: 'pet-shop', label: item.name });
if (!r.ok) return showReason(r.reason);                 // 'insufficient' | 'offline'
await own.set(item.id, { ledgerId: r.ledgerId });       // ownership doc carries the ledger id
// later, when it can no longer be returned:  rewards.sealSpend(r.ledgerId)
rewards.on('undo', ({ entry }) => entry.moduleId === 'pet-shop' && own.removeByLedger(entry.id));
```

### 3.6 The host (inside `LevelUpCeremony`)

One component the shell mounts once, above the router. It owns everything ambient:

- starts the engine workers (4.9) on mount;
- the **Bond pill** and the full **ceremony sheet** (4.7);
- the **unlock moment** pill and sheet (4.8);
- **late receipts**: a quiet toast when a pending grant or a pair settles outside a `RewardChips`
  ("A Pearl rolled in: a game together"), and on app open one bundled toast for pairs settled since I last looked
  (at most one toast, naming up to three, "and 2 more");
- the **undo toast** after every successful spend: "{label} is yours · Undo" for 8 s (the purse ledger keeps the
  undo for the full window).

Pills sit under the top safe area, never cover controls, never auto-open inside a feature route (`/f/*`), and
auto-open once on `/` and `/purse`.

### 3.7 `PurseScreen` (`/purse`)

Purpose: the one place that explains and shows the whole economy.

Top to bottom:

1. **Balances card.** Left: "Your Shells" with the number. Right: "Our Pearls" (hidden during solo float).
   Below, once Bond is introduced: `BondRing` (72 px), "Bond 6 · Paw in Paw", "124 of 236 to Bond 7".
2. **Resting ribbon**, only when `useWallet().resting`: "Shells are resting until morning. Everything still
   works." No progress-to-cap meter is ever shown.
3. **How it works** (disclosure, open on first visit). One breath, revealed in stages so no screen teaches more
   than one new idea: before pairing "Shells come from anything you do here."; after pairing "Shells come from
   anything either of you does. Pearls come from things you both do."; after the first level-up the full line adds
   "Bond grows from all of it." Below it, three small rows: "Shells are yours to spend.", "Pearls are shared;
   either of you can spend them.", "Nothing here expires or goes down."
4. **Waiting for you**: pouches to open (from `useGifts().waiting`). Row: "A pouch from {partner}" → opens.
5. **Today** (mine only): Shells earned today grouped as Care, Rituals, Play, Together tools, Adventure
   (zero groups hidden); and "Pearls today" as nouns only ("the daily question, a Paw Hold").
6. **Coming up**: the next closed unlock rule: "Next: a Pearl shelf, the weekly Tide Goal and the Cove dock open
   at Bond 5, or on Friday 2 January." A link "Opened so far" expands the list with dates.
7. **Actions**: "Pass some Shells" (two members only) and "Lantern Coast" (locked card until its unlock).
8. **Lately**: the 20 newest ledger entries I may see, with "Undo" on my own entries inside the window, labelled
   "Undo until 14:32". "Show all" → `?view=ledger` (pages of 50).

Sub-views inside the same route: `?view=gifts` (send sheet + pouches), `?view=coast` (4.11), `?view=ledger`.

States: *loading* (documents not hydrated) → skeleton card, "Fetching the purse from the Raft." *Offline* →
banner "You're at sea. Earning still works; spending waits for the Raft."; spend buttons disabled with that
reason. *Empty ledger* → "Nothing spent yet. The shop will be glad to meet you." *Error on a spend* → toast with
the plain reason and `LABEL.tryAgain`.

### 3.8 Wiring (dependency injection, no import cycles)

Economy sits under rhythm, notify and stats in the dependency graph but needs day keys, feed posts and one notice.
It defines narrow ports and the shell injects the real kits once at boot:

```ts
export interface DayClock { localDay(memberId?: MemberId, atMs?: number): string; onRollover(cb: () => void): () => void }
export interface FeedPort   { post(p: { kind: string; moduleId: string; line: string; actors: MemberId[] | 'raft';
                                        weight?: 1 | 2 | 3; link?: string; dedupeKey?: string }): Promise<void> }
export interface NotifyPort { send(n: { to: MemberId | 'partner'; cls: 'partner'; kind: string; moduleId: string; title: string;
                                        body?: string; link: string; tag?: string; actionable?: boolean; sealed?: boolean }): Promise<string>;
                              resolve(tagOrId: string): Promise<void> }
export interface StatsPort  { bump(name: string, n?: number): void; max(name: string, v: number): void }

export function configureRewards(deps: {
  dayClock?: DayClock; feed?: FeedPort; notify?: NotifyPort; stats?: StatsPort;
  renderOtter?: (memberId: MemberId, size: number) => JSX.Element;      // pet's avatar; fallback: colour disc + initial
}): void;
```

Every port is optional. Without `dayClock` the kit uses its built-in clock: server time shifted to the member's
stored time zone, date rolled over at 04:00 (same rule as D4), so economy can ship in wave 1 before rhythm exists.
The ports are structural: `@/core/feed`'s `feed` and `@/core/notify`'s `notify` satisfy them as they are.

Also exported for other kits and tests: `PRICE_BANDS`, `lintCatalog(items)` (4.10), `economySettingsSection`
(section 9), and from `@/core/rewards/testing`: `createFakeRewards()` (in-memory `rewards` + hooks for kits built
before this one) and `createFakeRaft()` (two replicas with `offline()`, `online()`, `sync()`).

---

## 4. Rules and mechanics

All numbers live in `src/kits/meta-economy/config.ts`. Nothing else in the codebase contains an amount.

### 4.1 Shells: repeatable keys (per partner, per local day)

```ts
export const CAPS = { shellsPerMemberDay: 150, pearlsPerRaftDay: 4, bondXpPerRaftDay: 200 } as const;

export const BUCKETS = {            // Shell budget per member per local day
  checkin: 20, goal: 40, energised: 15, question: 10, games: 40, utility: 10, quest: 20,
} as const;
```

| Key | Shells | Bucket (budget) | Bond XP | XP-paying times per member per day |
|---|---|---|---|---|
| `care.checkin` | 10 | checkin (20 → 2 a day) | 10 | 1 |
| `care.goal` | 5 | goal (40 → first 8) | 3 | 8 |
| `care.energised` | 15 | energised (15 → 1) | 5 | 1 |
| `ritual.question` | 10 | question (10 → 1) | 5 | 1 |
| `ritual.note` | 2 | utility (10, shared) | 5 | 2, shared group `keep` |
| `ritual.memory` | 2 | utility (10, shared) | 5 | 2, shared group `keep` |
| `tool.use` | 2 | utility (10, shared) | 1 | 5 |
| `play.finish` | 5 | games (40, shared) | 4 | 3 |
| `play.win` | 5 | games (40, shared) | 0 | — |
| `play.best` | 5 | games (40, shared) | 0 | — |
| `quest.scene` | 10 | quest (20 → 2) | 10 | 2 |

Payout rule for a repeatable key (pure function `computeGrant`):

```
shells = max(0, min(def.shells, BUCKETS[def.bucket] - tally.b_<bucket>, 150 - tally.s))
resting = shells < def.shells
xp      = (def.bondXp > 0 && tally.n_<group> < def.xpPerDay) ? max(0, min(def.bondXp, 200 - raftTally.x)) : 0
```

- Partial payouts are allowed (148 earned, next 5-Shell reward pays 2, `resting: true`).
- Shell limits and XP limits are independent: the ninth goal pays neither; a note sent after the utility bucket
  is full pays 0 Shells but still its 5 XP.
- `n_<group>` counts XP-paying occurrences; it is incremented only when `xp > 0`.
- Losing a versus game pays the same `play.finish` as winning. `play.win` is deliberately tiny.
- Sum of all buckets is 155, so the 150 ceiling only bites on a maximal day. A typical engaged day is 60 to 90.
- Caps reset when the member's local day changes (04:00), because a new tally document starts.
- Play past a cap is never blocked; it simply pays nothing and says so once.

### 4.2 Pearls: pair keys (per Raft)

| Key | Pearls | Pearl-paying times per day | Bond XP | XP-paying times per day |
|---|---|---|---|---|
| `pair.day` | 1 | 1 | 20 | 1 |
| `pair.pawhold` | 1 | 1 | 5 | 1 |
| `pair.question` | 1 | 1 | 10 | 1 |
| `pair.play` | 1 | 2 | 10 | 4 |
| `pair.crate` | 1 | once per crate, outside daily limits | 10 | once per crate |

Repeatable ceiling: **4 Pearls per Raft per day** (five are possible, so one is clipped on a perfect day).

```
pearls  = (raftTally.k_<key> < def.pearlsPerDay) ? max(0, min(def.pearls, 4 - raftTally.p)) : 0
resting = pearls < def.pearls
xp      = (raftTally.xk_<key> < def.xpPerDay) ? max(0, min(def.bondXp, 200 - raftTally.x)) : 0
```

### 4.3 Pairs

A pair is one document with a half per member.

1. `pairHalf({ key, pairId })` records **my** half: `{ at: serverNow, day: my local day, device }`. A second call
   for the same half returns `duplicate: true`.
2. The pair is **complete** when both members' halves exist. There is no time limit between halves.
3. A complete pair is **settled** exactly once, by whichever online client gets there first, using
   compare-and-set on the pair document (5.4). Settlement computes the payout with 4.2 against the Raft tally for
   the **settlement day = the `day` label of the later half** (later by `at`; ties broken by lower member id being
   "earlier"). This is deterministic, so it does not matter which phone settles.
4. A pair settled when the day's limits are used up is still settled, with zero Pearls and `resting: true`. It
   never pays later.
5. Only `pair.day` is date-bound, and only because its `pairId` carries the day label (D3, D4).
6. Before pairing, halves are stored and nothing else happens. A half recorded during solo float can complete
   later if the partner lands theirs.
7. Receipt from `pairHalf`:

| Situation | Receipt |
|---|---|
| Mine is the first half | `pair: 'half'`, zeros |
| Mine completes it, online | `pair: 'complete'`, paid amounts, maybe `resting` |
| Mine completes it (as far as my cache knows), offline | `pair: 'complete'`, `pending: true`, zeros |
| My half already existed | `duplicate: true`; amounts mirror the settlement if there is one |

### 4.4 One-off keys (uncapped, never touch a tally)

`to` says who is paid: `member` (the request's member), `each` (every current member gets the Shells; Pearls and
XP go to the Raft once), `raft` (purse and Bond only).

| Key | to | Shells | Pearls | Bond XP | `sourceId` | Requested by |
|---|---|---|---|---|---|---|
| `first.try` | member | 20 | | 5 | module id | the feature |
| `milestone.starter` | member | 150 | | | member id | this engine, at first run |
| `milestone.pairing` | raft | | 5 | 40 | `'pairing'` | onboarding |
| `milestone.otter-made` | member | | | 20 | member id | onboarding |
| `milestone.first-touch` | raft | | | 20 | `'first-touch'` | onboarding |
| `milestone.bond.level` | each | 50 | 5 | | `'L' + level` | this engine only |
| `milestone.keystone.t1` / `.t2` / `.t3` | member | 25 / 50 / 100 | | | keystone id + tier | keepsakes (member keystones) |
| `milestone.keystone.raft.t1` / `.t2` / `.t3` | each | 25 / 50 / 100 | | | keystone id + tier | keepsakes (Raft keystones) |
| `milestone.set` | each | 60 | | | set id | keepsakes |
| `milestone.tide.t1` / `.t2` / `.t3` | each | 40 / 60 / 100 | 2 / 2 / 3 | 30 / 30 / 40 | ISO week + tier | rhythm |
| `milestone.days.10` / `.25` / `.50` / `.100` / `.200` / `.365` | raft | | 3 / 4 / 6 / 8 / 10 / 15 | | the count | rhythm |
| `milestone.days.year` | raft | | 15 | | the count (730, 1095, ...) | rhythm |
| `milestone.raft-day` | raft | | 3 | | `'YYYY-MM'` | recap |
| `milestone.mine.shells-N`, N ∈ 10, 20, 30, 50, 75, 100 | member | N | | | caller's unique id | any meta kit (duplicate finds, welcome-back gift) |
| `milestone.both.shells-N`, same N | each | N | | | caller's unique id | seasons (path steps) |
| `milestone.purse.pearls-N`, N ∈ 1, 2, 3, 5 | raft | | N | | caller's unique id | seasons (path steps) |

The last three rows are **denominations**: they let another kit hand out a designed reward (a season path step)
while every amount still lives in this config (D9). An unknown `milestone.*` key throws in development and pays
nothing in production. New rows are added to `config.ONE_OFFS` in the same change that adds the caller.

Pairing XP is 40, below the 76 needed for level 2, so the Pearl introduction (at pairing) and the Bond
introduction (first level-up) never land on the same screen.

Starter grant: at engine start, once the member's identity is known and the Raft is reachable, the engine claims
`milestone.starter` for me. It is an exact-once claim, so a recovered or second device cannot repeat it.

### 4.5 Idempotency

```
grantId = `${day}~${scope}~${h53(scope + '|' + key + '|' + day + '|' + sourceId)}`
   day   = the paid member's local DayKey for repeatable keys, the literal 'ever' for one-off keys
   scope = the paid member's id for `member` grants, 'raft' for `each` and `raft` grants
   h53   = a stable 53-bit string hash (cyrb53 or equivalent), base-36
pairDocId = `${key}~${h53(key + '|' + pairId)}`
```

Two write paths, chosen by the kind of grant, never by the feature:

**Path L (local-first) — repeatable keys for me.** Synchronous, works offline.

1. If `grants/{grantId}` is in the local cache → return the stored amounts with `duplicate: true`.
2. Read my tally and the Raft tally for today from the cache; run `computeGrant`.
3. In **one synchronous tick** issue: `set grants/{grantId}`; `increment wallets/{me}.in` by shells;
   `increment tally/{me}:{day}` fields; `increment tally/raft:{day}.x` and `increment bond/raft.xp` by xp.
4. Compute `levelUp` from the local XP before and after; resolve.

A map of in-flight grant ids coalesces double taps into one promise. Path L requires the document cache to be
hydrated; until then calls queue in memory.

**Path C (claimed) — everything else:** one-off keys, grants for another member, level-up payouts, and pair
settlement. Exact-once across any number of devices.

1. Build the grant (or settlement) document with `device` = this install's id.
2. `create` it with compare-and-set "only if absent" (for pairs: compare-and-set on the pair revision).
3. If the create fails, re-read: if the document carries my `device` and no `applied` flag, continue to step 4
   (my own earlier attempt); otherwise it is someone else's → `duplicate: true`.
4. In one synchronous tick issue the increments (wallets, purse, Bond) **and** `merge { applied: true }`.
5. Offline, or the create times out after 2.5 s → the request goes to the device-local pending queue (max 100,
   persisted with `@/core/prefs` under `meta-economy.pending`) and resolves `pending: true`. The queue drains on
   reconnect and on app start.

**Repair.** On start and on reconnect each device looks for claims it made that lack `applied` and are older than
10 s (grants with `device == mine && claimed && !applied`; pairs with `settled.device == mine && !settled.applied`)
and runs step 4 for them. Because the increments and the `applied` flag are issued in the same tick, they share
fate in the outbox.

**Accepted tolerances** (D5: private two-person app, no anti-cheat):

- The same member, on two of their own devices, earning the *same* repeatable grant while one device is offline,
  can be paid twice. (Different grants always merge correctly: increments commute.)
- Daily ceilings are checked against the local view. Two phones earning at the same instant, or offline apart, can
  overshoot the Raft XP ceiling by at most what the unsynced device earned. Per-member Shell caps overshoot only
  in the two-own-devices case.
- A retry that straddles the 04:00 rollover gets a new grant id and can pay again.

None of these can be reached by the partner's behaviour, and none can make a balance go down.

### 4.6 Bond curve

- A Raft starts at **level 1 with 0 XP**. XP only ever increases.
- XP to go from level n to n+1: `xpForNext(n) = 50 + 25n + n²`.
- XP to reach level L: `cumulativeXp(L) = 50(L−1) + 25·L(L−1)/2 + (L−1)·L·(2L−1)/6`.
- `levelForXp(xp)` = the largest L with `cumulativeXp(L) ≤ xp`. No cap.

Reference table (unit-tested exactly):

| Level | Cumulative XP | XP for next | | Level | Cumulative XP | XP for next |
|---|---|---|---|---|---|---|
| 1 | 0 | 76 | | 15 | 4,340 | 650 |
| 2 | 76 | 104 | | 18 | 6,460 | 824 |
| 3 | 180 | 134 | | 20 | 8,170 | 950 |
| 4 | 314 | 166 | | 25 | 13,600 | 1,300 |
| 5 | 480 | 200 | | 30 | 20,880 | 1,700 |
| 7 | 916 | 274 | | 40 | 41,990 | 2,650 |
| 10 | 1,860 | 400 | | 50 | 73,500 | 3,800 |
| 12 | 2,706 | 494 | | 100 | 457,050 | 12,550 |

The Raft's repeatable XP is limited to **200 per day label** (the label is the acting member's local day; for a
pair, the settlement day). One-off XP (4.4) is outside the ceiling. The XP ceiling is silent: no chip, no copy,
only the small notch on the ring.

Bond bands (a name shown beside the level; cosmetic only):

| Levels | Band | | Levels | Band |
|---|---|---|---|---|
| 1–4 | Driftmates | | 25–29 | Deepwater Pair |
| 5–9 | Paw in Paw | | 30–39 | Stormproof |
| 10–14 | Kelp-tied | | 40–49 | Old Salts |
| 15–19 | Tide Twins | | 50–74 | Moon-anchored |
| 20–24 | Lantern Keepers | | 75–99, 100+ | Keepers of the Cove, Sea-Glass Hearts |

### 4.7 Level-ups and the ceremony

**Payout.** A watcher on `bond/raft` computes `level = levelForXp(xp)`. Walking down from `level` to 2 it collects
every level whose `milestone.bond.level` grant (`sourceId 'L' + n`) is missing from the cache, then claims them in
ascending order through Path C. Each claim pays **5 Pearls to the purse and 50 Shells to each current member**.
Both phones may try; compare-and-set lets exactly one pay each level. Offline, the claims wait; the ring and the
level number are already correct because they derive from XP.

**Who sees it.** Each member has a private pointer `seen/{memberId}.level` (starts at 1). A member has a ceremony
pending when the highest level whose grant document is present and `applied` is greater than their pointer. So:

- the partner who is here sees it within a second of the payout;
- the partner who is away sees it once, on their next open, however long that is;
- a member with two devices sees it once (the pointer syncs);
- several levels at once collapse into one ceremony ("Bond 4 → 6", rewards summed).

The pointer is private so it cannot act as a "have they opened the app" signal.

**Presentation.** First the Bond pill: "Bond 7 · tap to celebrate". It auto-opens on `/` and `/purse`, never
inside `/f/*`. A level-up caused by a `quiet` grant shows no pill on that device until the next visit to `/` or
`/purse`. The sheet shows, in order:

1. both otters (via `renderOtter`) either side of a large ring that closes and rolls to the new numeral;
2. "Bond 7" and the band name (band changes get a second line: "You are now Kelp-tied.");
3. one ceremony line (section 6);
4. the rewards row: "+5 Pearls for the purse · +50 Shells each" (during solo float: "+50 Shells"; Pearls are
   credited but not mentioned until pairing);
5. "New on the Raft": rows for any unlocks opened by this level, each with a "Have a look" link (max 4, then
   "and 2 more" linking to `/purse`);
6. one button, "Lovely" (also dismisses by tapping outside after 1.2 s).

Level 2 is the Bond introduction: its line is fixed ("Your first ring closed. This is Bond. It grows from
everything either of you does here.") and nothing else new is explained on that sheet.

**Together, live.** If the partner is present (presence) while I have the sheet open, the kit sends
`{ t: 'cer', level }` on its channel. If both sheets are open, each shows a "you're both here" shimmer and a tap
anywhere sends `{ t: 'ripple' }`, drawn as a ring spreading from the partner's otter with a light haptic. No
reward, no state, nothing lost if a message drops.

On dismissal: `merge seen/{me} { level }`, emit `level`, post the feed moment (section 7) with `dedupeKey` so two
phones produce one line.

Past level 50 the same rewards continue forever; keepsakes listens to the `level` event and writes its logbook
line.

### 4.8 Unlock ladder

Rule: an unlock is open when **`bondLevel ≥ rule.level` OR `raftDay ≥ rule.day`**, where
`raftDay = floor((serverNow − raft.createdAt) / 86,400,000)` (day 0 is the first 24 hours; identical on both
phones). Once open it is latched open for good: retuning config can open things sooner, never close them.

| Rule | Unlock ids (owner domain decides what sits behind each) |
|---|---|
| L3 / day 2 | `pet.shop.shells-1`, `pet.wardrobe` |
| L5 / day 7 | `pet.shop.pearl`, `meta.tide-goal`, `pet.cove.dock` |
| L7 / day 10 | `pet.expedition.region-2`, `meta.collections` |
| L9 / day 18 | `meta.season-path`, `pet.shop.furniture-2` |
| L10 / day 24 | `pet.cove.area-3`, `meta.keystones` |
| L12 / day 36 | `pet.critter-1`, `pet.outfits.pairs` |
| L14 / day 50 | `pet.expedition.region-3`, `play.table-skins` |
| L16 / day 65 | `pet.cove.area-4`, `pet.growth-cosmetics` |
| L18 / day 80 | `meta.lantern-coast`, `pet.critter-2` |
| L20 / day 90 | `pet.cove.lighthouse`, `meta.first-season-keepsake` |

```ts
export interface UnlockDef { id: UnlockId; level: number; day: number; title: string; line: string; icon: IconSpec; link?: DeepLink }
```

- The ladder paces **decor, story and cosmetics only**. A config test fails if any unlock id starts with a game or
  utility prefix (`word-`, `arcade-`, `table-`, `party-`, `us-`, `rpg-`) or is listed in `NEVER_GATED`.
- Evaluation runs on Bond change, app open, resume and local-day rollover. For each rule that is satisfied and not
  latched: `merge unlocks/raft { ['o_' + id]: { at: serverNow, by: 'level' | 'day' } }` (idempotent if both phones
  write), emit `unlock`, post the feed moment with `dedupeKey: 'unlock:' + id`.
- **The moment.** Unlocks opened by a level appear inside that level's ceremony. Unlocks opened by date appear as
  a pill "Something new opened on the Raft" → a small sheet with the same rows. Each member sees each unlock once
  (`seen/{me}.u_<id>`). Members who are away see them on their next open, bundled into one sheet.
- Locked content shows a date, never a timer: `opensOn = raft.createdAt + rule.day × 86,400,000`, rendered with
  `dateLabel(opensOn, 'long')`.

### 4.9 Background workers

Started by the host, stopped on unmount, each safe to run on both phones at once:

| Worker | Trigger | Job |
|---|---|---|
| Starter | start, when online | claim `milestone.starter` for me |
| Pending drain | start, reconnect | retry queued Path C requests in order |
| Pair settler | start, reconnect, any change in unsettled pairs | settle every complete, unsettled pair (5.4) |
| Level watcher | `bond/raft` change, reconnect | 4.7 payout |
| Unlock watcher | Bond change, start, resume, rollover | 4.8 |
| Repair | start, reconnect | finish my claimed-but-unapplied grants, settlements, refunds; resolve my `pending` ledger entries |
| Feed poster | start, resume, a timer at each `undoUntil` | post the feed line for my Pearl spends whose undo window has closed or that are sealed |
| Janitor | once per device per local day | delete repeatable grant docs, tally docs and settled non-crate pairs older than 35 days (max 200 deletes a run) |

### 4.10 Spending

**Balances.** `balance = in + back − out`. `in` and `back` are atomic-increment-only fields in
`wallets/{memberId}` and `purse/raft`. `out` lives in a separate document, `outflow/{memberId | 'raft'}`, written
**only** with compare-and-set. Because `in` and `back` only grow, a stale read can only under-estimate a balance,
so compare-and-set on `out` is enough to rule out overdraft and double spend, including both partners buying
with the same Pearls at the same moment.

**`spend(req)`:**

1. Offline → `{ ok: false, reason: 'offline' }`.
2. Create the ledger entry with `state: 'pending'`, `at = serverNow`, `undoUntil = at + 600,000`.
   Shell entries are private to the spender; Pearl entries and pouches are shared (5.1).
3. Up to 4 attempts: read wallet and outflow (fresh from the Raft after the first failure); if
   `in + back − out < amount` → entry `state: 'void'`, return `insufficient`; else compare-and-set outflow to
   `{ out: out + amount, recent: [ledgerId, ...recent].slice(0, 8) }`.
4. All attempts lost the race → entry `void`, return `offline` (the caller offers "try again").
5. Success → `merge` entry `state: 'done'`; emit `spend`; show the undo toast; return
   `{ ok: true, ledgerId, undoUntil }`.

Crash safety: an entry of mine still `pending` after 30 s is resolved by the repair worker: `done` if its id is in
`outflow.recent`, otherwise `void`. Features reconcile ownership from `useLedger({ moduleId })` (a `done`,
not-undone entry with no matching ownership document means "deliver it now").

**`undoSpend(ledgerId)`** succeeds only if the entry is mine, `done`, not sealed, not already undone, the Raft is
reachable and `serverNow ≤ undoUntil`. It compare-and-sets the entry to add `undoneAt` (so two taps cannot refund
twice), then in one tick increments `back` on the wallet or purse by the amount and merges `refunded: true`. It
emits `undo`; the owning feature removes the item. Otherwise it returns `false`.

**`sealSpend(ledgerId)`** merges `sealed: true`. The pet domain calls it when a wrapped gift is opened or an item
is consumed.

**Item gifts.** `spend({ giftTo })` charges my Shells (item price plus the pet domain's wrapping fee, passed as
one amount) and records `kind: 'gift'`. The entry stays private so the contents are a surprise; the pet domain
owns the wrapped-gift document and the partner's notice.

**Shell pouches** (`giftShells`): Shells are per partner, so passing some is a small act of care.

- Amount is one of 10, 25, 50, 100; optional note up to 80 characters.
- Sending is a spend with `kind: 'pouch'`, `itemRef: 'meta-economy:pouch'`, a shared entry with
  `pouch: 'sent'`, plus one notice to the partner (section 7). The Shells are held in the pouch.
- The recipient opens it whenever they like (`openGift`): compare-and-set the entry `pouch: 'sent' → 'opened'`,
  then increment their own `wallets/{me}.in`, with the `applied` flag in the same tick. The notice is resolved.
- The sender may undo within 10 minutes **only while it is unopened**. Open and undo race on the same
  compare-and-set, so exactly one wins.
- A pouch never expires. The amount is hidden in the UI until opened.
- Pearls cannot be gifted: they already belong to both.

**Price bands** (exported; catalogs in other domains must fit them):

```ts
export const PRICE_BANDS = {
  'shells.small':     { currency: 'shells', min: 30,  max: 80   },   // small decor, stickers
  'shells.clothing':  { currency: 'shells', min: 100, max: 250  },
  'shells.furniture': { currency: 'shells', min: 200, max: 600  },
  'shells.theme':     { currency: 'shells', min: 800, max: 1500 },   // themes, skins
  'shells.wrap':      { currency: 'shells', min: 10,  max: 10   },   // gift wrapping surcharge
  'shells.lantern':   { currency: 'shells', min: 500, max: 500  },
  'pearls.pair':      { currency: 'pearls', min: 5,   max: 15   },   // matching pair sets
  'pearls.feature':   { currency: 'pearls', min: 25,  max: 40   },   // Cove features
  'pearls.landmark':  { currency: 'pearls', min: 60,  max: 100  },
} as const;
export function lintCatalog(items: { itemRef: string; band: keyof typeof PRICE_BANDS; amount: number }[]): string[];
```

`lintCatalog` returns one message per item outside its band; shop modules run it in their tests. Standing rules
for every catalog: no random-box purchases, everything shown before buying, nothing rotates out of the catalog,
Pearls never buy power, convenience or protection, and every new faucet arrives with a new sink.

### 4.11 The Lantern Coast

An endless, optional Shell sink with no reward, opened by unlock `meta.lantern-coast` (L18 / day 80).

- **Lighting.** 500 Shells from my own wallet (`lightLantern`), with an optional one-line dedication (trimmed,
  single line, at most 80 characters). It is a normal spend (`kind: 'lantern'`), so the 10-minute undo applies; an
  undone lantern disappears.
- **Order.** Lanterns are numbered by creation id among lanterns that are not undone. Coast
  `k = ceil(n / 100)`; position in coast `= ((n − 1) mod 100) + 1`.
- **Coasts.** Coast 1 is "the Lantern Coast". Coast k ≥ 2 is named
  `FIRST[(k − 2) mod 12] + ' ' + SECOND[floor((k − 2) / 12) mod 12]` from two bundled word lists (section 6), so
  144 further coasts exist before any name repeats (over seven million Shells).
- **Waypoints.** Every tenth lantern of a coast reaches a named spot (ten names, reused on every coast), shown as
  a small heading in the list.
- **Unsigned.** The UI never shows who lit a lantern and never counts lanterns per partner. The author field is
  used only so the author can undo within the window and edit the wording later (`editLantern`).
- **v1 screen (`/purse?view=coast`).** A header strip: an SVG coastline with 100 dots along a winding shore, lit
  ones glowing, a label "Lantern 37 of 100 · the Lantern Coast". A button "Light a lantern" with a `PriceTag`.
  Tapping opens a sheet: the dedication field with a rotating placeholder, "Light it" and `LABEL.notNow`. Below:
  dedications newest first, 20 per page, each with its date; lanterns with no line read "A lantern, lit on 3 May".
  A coast picker appears once a second coast exists.
- **States.** Locked: the default `UnlockGate` card. Empty: "No lanterns yet. The first one is the brightest."
  Not enough Shells: the button stays enabled and answers "That takes 500 Shells. No hurry; the coast isn't going
  anywhere." Offline: disabled with the at-sea line.

---

## 5. Data model

All collections are synced documents in the namespace `meta-economy`. Field names are flat so that atomic
increment and merge never need nested paths. `rev` is the platform's document revision.

### 5.1 Collections

```ts
// wallets/{memberId} and purse/raft — atomic increments only. Shared.
interface Inflow { in: number; back: number }           // back = refunds from undo

// outflow/{memberId | 'raft'} — compare-and-set only. Shared.
interface Outflow { out: number; recent: string[] }     // last 8 ledger ids

// bond/raft — atomic increment only. Shared.
interface Bond { xp: number }

// tally/{scope}:{dayKey}, scope = memberId | 'raft' — atomic increments only. Shared.
interface MemberTally { s: number;                      // repeatable Shells paid today
  [b: `b_${string}`]: number;                           // Shells per bucket, e.g. b_games
  [n: `n_${string}`]: number }                          // XP-paying occurrences per group, e.g. n_keep
interface RaftTally { p: number; x: number;             // Pearls and repeatable XP paid on this day label
  [k: `k_${string}`]: number;                           // Pearl-paying settlements per pair key, e.g. k_play
  [xk: `xk_${string}`]: number }                        // XP-paying settlements per pair key

// grants/{grantId} — set once (Path L) or created with compare-and-set (Path C). Shared.
interface GrantDoc {
  scope: MemberId | 'raft'; key: RewardKey; day: string; // DayKey or 'ever'
  sourceId: string; moduleId: string;
  shells: number; pearls: number; bondXp: number;        // shells = per recipient
  to?: MemberId[];                                       // recipients of the Shells for 'each'
  at: number; by: MemberId; device: string;
  claimed?: true; applied?: true;                        // Path C only
  level?: number;                                        // milestone.bond.level only
}

// pairs/{pairDocId} — halves by merge, settlement by compare-and-set. Shared.
interface PairDoc {
  key: PairKey; pairId: string; moduleId: string;
  [h: `h_${string}`]: { at: number; day: string; device: string };   // one field per member id
  settled?: { at: number; day: string; pearls: number; bondXp: number; resting: boolean;
              by: MemberId; device: string; applied?: true };
}

// unlocks/raft — merge only. Shared.
interface Unlocks { [o: `o_${string}`]: { at: number; by: 'level' | 'day' } }

// ledger/{id} — time-sortable id. Shell spends: PRIVATE to the spender. Pearl spends and pouches: shared.
interface LedgerEntry {
  id: string; at: number; by: MemberId; device: string;
  kind: 'spend' | 'gift' | 'pouch' | 'lantern';
  currency: 'shells' | 'pearls'; amount: number;
  itemRef: string; moduleId: string; label?: string; giftTo?: MemberId; note?: string;
  state: 'pending' | 'done' | 'void';
  undoUntil: number; undoneAt?: number; refunded?: true; sealed?: true;
  pouch?: 'sent' | 'opened'; applied?: true;             // pouch only
  fed?: true;                                            // feed line posted (Pearl spends)
}

// lanterns/{id} — set by the author; shared.
interface Lantern { id: string; at: number; by: MemberId; line?: string; ledgerId: string; undone?: true }

// seen/{memberId} — PRIVATE to that member. Merge only.
interface Seen { level: number; pairAt: number; restDay?: string; [u: `u_${string}`]: true }
```

Device-local (not synced, `@/core/prefs`): `meta-economy.device` (install id), `meta-economy.pending` (Path C
queue), `meta-economy.janitorDay`, `meta-economy.explainerSeen`.

### 5.2 Which write uses what

| Write | Operation |
|---|---|
| Earned Shells, Pearls, XP, tallies, refunds | atomic increment |
| Repeatable grant document (Path L) | set (same id, same content on replay) |
| One-off grant, level-up grant, starter (Path C) | compare-and-set, create only if absent |
| My pair half | online: compare-and-set (create, or add half and settle in one write); offline: merge of `h_<me>` |
| Pair settlement | compare-and-set on the pair revision |
| Spend | compare-and-set on `outflow` |
| Undo, open pouch | compare-and-set on the ledger entry, then increment |
| Unlock latch, `applied` / `refunded` / `sealed` / `fed` flags, seen pointers | merge |

### 5.3 Private documents

`seen/{memberId}` and every Shell `ledger` entry except pouches. The partner's client never receives them, so the
partner cannot learn what I bought with my Shells, when I last opened the app, or whether I have watched a
ceremony.

### 5.4 Pair settlement, step by step

```
landHalf(key, pairId):                       // online
  p = fresh pairs/{id}
  if !p            → cas(null, { key, pairId, moduleId, h_me })       ; fail → retry from top
  if p.h_me        → duplicate
  if !partnerHalf  → cas(p.rev, { ...p, h_me })                        ; receipt 'half'
  else             → settle(p + h_me)

settle(p):                                   // any online client, also from the settler worker
  day  = later half's day ; t = cached tally/raft:{day}
  pay  = computePair(def, t)
  ok   = cas(p.rev, { ...p, settled: { at, day, ...pay, by: me, device } })
  if !ok → re-read; if now settled → adopt its amounts (duplicate for payout purposes); else retry (max 3)
  if ok  → one tick: increment purse/raft.in by pearls; increment tally/raft:{day} p, k_<key>, xk_<key>, x;
                     increment bond/raft.xp; merge settled.applied = true; emit 'pair' (live: true)
```

The other phone learns of the settlement from the document change and emits `pair` with `live: true` if the app
is open, or bundles it at next open using `seen.pairAt` (`live: false`).

### 5.5 Channel traffic (ephemeral, channel `meta-economy`)

`{ t: 'cer', level: number }` and `{ t: 'ripple' }` during a ceremony both partners have open. Nothing else.
Dropped messages lose only a flourish.

### 5.6 Assumed platform surface

All platform access goes through `store.ts`, so differences from `docs/PLATFORM.md` are absorbed in one file.
Assumed: synchronous cached read with `rev`; fresh read; `set` (with a private option), `merge`, `increment`,
`delete`; `cas(col, id, expectedRev | null, value)` where `null` means "create only if absent" and which fails
rather than queues when offline; cache queries by field; a hydrated flag; `online`; `serverNow()`; time-sortable
ids; identity (`me`, members with time zone, `raft.createdAt`); writes issued in one synchronous tick reach the
durable outbox together; compare-and-set works on private documents.

---

## 6. Content needed

All strings live in `strings.ts` and pass `lintCopy`. The builder writes the full sets; examples below set the
tone: short, warm, a little salty, never a debt, never a countdown.

| Set | Quantity | Structure | Examples |
|---|---|---|---|
| Ceremony lines, fixed levels | 7 (levels 2, 5, 10, 20, 25, 50, 100) | one sentence each | L2: "Your first ring closed. This is Bond. It grows from everything either of you does here." · L10: "Ten rings. The raft barely rocks any more." · L50: "Fifty. Somewhere a lighthouse keeper is taking notes." |
| Ceremony lines, pool | 30 | one sentence, chosen with `pick(pool, 'bond:' + level)` | "Another ring around the two of you." · "Knot by knot." · "The kelp holds." · "A gull looked impressed, briefly." · "More of the map is yours now." · "Steady as she floats." |
| Band-change lines | 10 | "You are now {band}." plus an optional second sentence | "You are now Paw in Paw." · "You are now Stormproof. The weather has been informed." |
| Resting lines | 6 | one sentence, `pick` by day | "Shells are resting until morning. Everything still works." · "That's a full shell basket for today. Play on for the fun of it." · "The tide has brought in all its Shells for today." |
| Pair nouns | 5 (one per pair key) | noun phrase used in toasts and "Pearls today" | `pair.day` "a day you both showed up" · `pair.pawhold` "a Paw Hold" · `pair.question` "the daily question" · `pair.play` "a game together" · `pair.crate` "a moving-in crate" |
| Pearl toasts | 6 | "{opener}: {noun}" | "A Pearl rolled in: the daily question" · "Two Pearls rolled in: a Paw Hold, a game together" |
| Half-pearl chip | 3 | never mentions waiting | "Half a Pearl saved for the two of you" · "Half a Pearl, tucked away" |
| Unlock titles and lines | 20 (one per unlock id) | title ≤ 24 chars + one sentence | `pet.shop.shells-1` "The shell shop opened its first shelf." · `pet.cove.dock` "The Cove grew a dock." · `meta.keystones` "The Keystones page is unsealed. It has been keeping notes." · `pet.critter-1` "A small someone would like to move in." · `meta.lantern-coast` "A long dark coast is waiting for its first light." |
| Explainer lines | 3 stages + 3 rows | as in 3.7 | "Shells come from anything either of you does. Pearls come from things you both do. Bond grows from all of it." |
| Ledger verbs | 8 | "{label} · {amount}" with a kind prefix | "Bought", "Gift wrapped", "Pouch passed along", "Pouch opened", "Lantern lit", "Taken back" |
| Pouch copy | 8 | notice title, open line, empty note | "{name} left you a little pouch" · "Inside: 25 Shells and a note." |
| Lantern placeholders | 12 | dedication prompts, rotating | "For the night we…" · "Because you always…" · "One for the bad days" · "For a small thing that went right" · "For someone we miss" · "For next summer" |
| Lantern waypoints | 10 | place names for lanterns 10, 20, … 100 | "the first jetty" · "Gull Rock" · "the tide stairs" · "Whistling Arch" · "Seal Ledge" · "Foghorn Point" · "Halfmoon Inlet" · "the far light" |
| Coast name parts | 12 + 12 | FIRST (compound adjective-noun), SECOND (landform) | FIRST: "Driftglass", "Saltwhistle", "Emberkelp", "Moonwrack", "Pebblesong", "Foamlight" · SECOND: "Shore", "Bay", "Reach", "Strand", "Sound", "Cape" |
| Lantern feed and milestone lines | 6 | one sentence | "A new lantern is glowing on the coast." · "The whole coast is lit. A second shore has come into view." |
| Empty, offline, error lines | 10 | as in 3.7 and 4.11 | "You're at sea. Earning still works; spending waits for the Raft." |

Config content (not copy): the tables in 4.1, 4.2, 4.4, 4.8 and 4.10, exactly as written.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards.** This kit is the reward system; it grants nothing to itself except `milestone.starter` and
`milestone.bond.level`. Lighting lanterns, opening pouches, spending and visiting `/purse` pay nothing. Calm
surfaces (D11) simply never call `grant`; nothing here can pay them by accident.

**Notifications** (through `NotifyPort`; exactly one kind):

| Kind | Class | To | Title | Flags | Resolved when |
|---|---|---|---|---|---|
| `gift.arrived` | `partner` | partner | "{name} left you a little pouch" | `actionable`, `sealed`, `tag: ledgerId`, link `/purse?view=gifts` | opened or undone |

Level-ups, unlocks and Pearls send no notices: the waiting ceremony and the feed carry them.

**Feed moments** (through `FeedPort`; all `moduleId: 'meta-economy'`, `actors: 'raft'`):

| Kind | Line | Weight | `dedupeKey` | Link |
|---|---|---|---|---|
| `bond.level` | "We reached Bond 7." (band change: "We reached Bond 10 and became Kelp-tied.") | 3 | `bond:7` | `/purse` |
| `unlock.opened` | the unlock's line | 2 | `unlock:<id>` | the unlock's link |
| `pearls.spent` | "We traded 25 Pearls for a kelp hammock." | 1 | `spend:<ledgerId>` | `/purse?view=ledger` |
| `lantern.lit` | "A new lantern is glowing on the coast." | 1 (2 on every tenth, 3 on the hundredth) | `lantern:<id>` | `/purse?view=coast` |

Pearl spends and lanterns are posted only after their undo window closes or they are sealed, so the feed never
shows something that was taken back. Shell purchases and pouches never post.

**Stats** (through `StatsPort`; Raft-level only, no per-member figures): `meta-economy.bond-level` (max),
`meta-economy.lanterns` (bump), `meta-economy.pouches` (bump on open), `meta-economy.pearls-spent` (bump by
amount). Keepsakes may define keystones on them.

---

## 8. Juice and delight

All sound is synthesized through the platform fx service and obeys the device sound and haptics prefs.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Shell chip | pops in (scale 0.8 → 1, 120 ms), holds, arcs to the Shell chip, which bumps 6% | two short sine blips, 880 → 1320 Hz, 60 ms each | one light tick |
| Several Shell grants in 600 ms | merged into one chip with the sum | one blip pair | one tick |
| Pearl | chip arrives with a slow shimmer sweep; the Pearl chip glows for 1.2 s | soft bell: 1568 Hz + 2093 Hz sines, 600 ms decay | two soft taps, 80 ms apart |
| Half Pearl | a half-disc slides into a small shell that closes | one muted bell at half volume | none |
| Resting | chip fades in and out; the otter icon on it has closed eyes | none | none |
| Bond ring | arc eases to its new length over 500 ms | none | none |
| Level-up sheet | ring closes, flashes, numeral rolls like an odometer; 24 kelp-leaf and bubble particles; both otters do a small spin | rising arpeggio C5 E5 G5 C6, 80 ms each, with a shimmer tail | medium, then light |
| Live ripple | a ring spreads from the partner's otter | a water-drop blip | light on both phones |
| Unlock row | a crate lid tilts open and the icon bobs up | wooden knock + blip | light |
| Pouch open | drawstring loosens, Shells tumble out and fly to the chip, note unfolds | soft rustle (filtered noise) then the Shell blips | light roll of three ticks |
| Lantern lit | the dot swells from ember to glow; the coastline brightens around it; the dedication fades in beneath | low "whoomp" (noise through a rising low-pass) and a single warm tone | one slow medium pulse |
| Spend | the price flies out of the chip; balance drops without flourish | one soft click | none |

Otter cameos: both otters flank the ceremony ring; my otter peeks over the pouch when one is waiting; on the
coast screen two tiny otter silhouettes float under the newest lantern.

---

## 9. Accessibility and settings

- **Reduced motion** (device pref or OS setting): no flying chips, particles, odometer or ripples; chips fade in
  place, the ring changes instantly, the ceremony is a still card.
- **Screen readers:** every chip has a full label ("Plus 5 Shells"); receipts are announced through one polite
  live region, merged per 600 ms; the ceremony is a modal dialog with focus trapped on "Lovely" and a single
  description sentence; `PriceTag` states affordability in words; the coast strip has a text equivalent
  ("37 of 100 lanterns lit").
- **Not colour-only:** Shells and Pearls differ by shape and label; unaffordable prices change opacity *and*
  label; lit lanterns differ in size as well as glow.
- **Touch:** all targets at least 44 px; undo is reachable in the toast and in the ledger; nothing needs a long
  press or a precise drag.
- **Text:** layouts hold at 200% text size; numbers use tabular figures; amounts are grouped ("1,234").
- **Time:** the only time-limited action is undo, and it is always shown as a clock time, never a ticking timer.
- **Settings.** `economySettingsSection` (a structural `SettingsSection` the shell registers with settings):
  "Reward chips: Lively / Subtle / Off" (device-local; Subtle = inline fade only; Off = no chips, the ceremony
  pill still appears) and "Celebration sounds: on / off". There is deliberately no setting that changes amounts.

---

## 10. Acceptance checklist

1. `config.ts` is the only file with amounts; a repo-wide test finds no numeric literal passed to a `rewards` call
   outside this kit, and every `RewardKey` and `PairKey` has a config row.
2. `xpForNext`, `cumulativeXp` and `levelForXp` reproduce the table in 4.6 exactly, including level 100, and
   `levelForXp(cumulativeXp(L) − 1) === L − 1` for L from 2 to 200.
3. Calling `grant` twice with the same key and `sourceId` on one day pays once; the second receipt has
   `duplicate: true` and the original amounts.
4. Bucket and ceiling rules hold: the third `care.checkin` pays 0 Shells with `resting: true`; nine
   `play.finish` in a day pay 40 in total; a member can never exceed 150 repeatable Shells in a local day on one
   device; a one-off paid at the ceiling is paid in full.
5. With the partner absent for 30 simulated days, the other member's Shell receipts are identical to a day with
   the partner present.
6. Offline, `grant('play.finish')` pays at once, shows chips, and the balance after reconnect equals the offline
   balance (no double apply on replay).
7. A pair pays only when both halves exist, on the later half's day label, exactly once, no matter which phone
   settles or whether both land halves in the same millisecond; a pair whose halves are 20 days apart pays.
8. Pearls never exceed 4 per day label from repeatable pairs; the fifth settles with `pearls: 0, resting: true`.
9. Crossing two levels in one grant produces two level grants, 10 Pearls, 100 Shells per member, and one
   ceremony reading "Bond 4 → 6" on each member's device, once per member even with two devices.
10. A level reached while the partner is offline shows the partner the ceremony on their next open, once.
11. An unlock opens when either the level or the day rule is met, stays open if the config is later made
    stricter, shows a date (not a timer) while closed, and `useUnlock('unknown.id').open === true`.
12. Two simultaneous Pearl spends that together exceed the purse result in exactly one success and one
    `insufficient`; balances never go negative.
13. `undoSpend` refunds once within 10 minutes of server time, fails after, fails when sealed, and a double tap
    refunds once; the owning feature receives `undo`.
14. A Shell pouch debits the sender at send, credits the recipient only on open, can be undone only while
    unopened, and an open racing an undo yields exactly one of the two outcomes.
15. Shell ledger entries and `seen` documents are absent from the partner's replica; the purse screen of one
    partner never lists the other's Shell purchases.
16. No UI string, feed line, stat or component prop exposes a per-partner split of XP, Pearls or lanterns; all
    strings pass `lintCopy`.
17. The Lantern Coast is gated by its unlock, lighting costs 500 Shells, the 101st lantern appears on a second
    named coast, and lanterns show no author.
18. Before pairing no copy mentions Pearls and the Pearl chip renders nothing; before the first level-up no copy
    mentions Bond and the ring shows no numeral.
19. **Two-phone scenario.** Phones A and B are paired, both online. A finishes a co-op run: A sees "+5 Shells"
    and "Half a Pearl saved for the two of you". B finishes the same run 10 seconds later: B sees "+5 Shells" and
    "+1 Pearl"; A's purse counts up and A gets "A Pearl rolled in: a game together". B goes into airplane mode
    and completes three goals: B sees Shells at once. A meanwhile earns enough XP to cross a level: A sees the
    Bond pill and the ceremony; A's purse rises by 5 and A's Shells by 50. B reconnects: B's goal Shells are
    unchanged (not doubled), B's wallet shows +50, and the ceremony appears once on B's phone. A buys a
    25-Pearl item; B's purse drops live and B sees the entry in "Lately"; A taps Undo within the window; both
    purses return and no feed line about the purchase ever appears. A passes B a 25-Shell pouch; B opens it and
    sees the note; A's Undo is no longer offered.
20. The janitor removes repeatable grants, tallies and settled non-crate pairs older than 35 days and never
    touches one-off grants, unsettled pairs, ledger entries or lanterns.

---

## 11. Build notes

### 11.1 Size

L, about 2,600 lines including tests: engine and pure logic ≈ 1,100, UI ≈ 1,000, tests and fakes ≈ 500.

### 11.2 File breakdown

```
src/kits/meta-economy/
  index.ts              public surface (the facade re-exports this)
  config.ts             CAPS, BUCKETS, REWARDS, PAIRS, ONE_OFFS, UNLOCKS, PRICE_BANDS, LANTERN, NEVER_GATED
  types.ts              everything in sections 3 and 5
  ids.ts                h53, grantId, pairDocId
  curve.ts              xpForNext, cumulativeXp, levelForXp, bandFor
  payout.ts             computeGrant, computePair, computeOneOff, previewFor   (pure)
  unlocks.ts            evaluateUnlocks(level, raftDay, latched)               (pure) + latch
  ports.ts              DayClock, FeedPort, NotifyPort, StatsPort, configureRewards, built-in day clock
  store.ts              the only file that touches the platform SDK
  engine.ts             grant (Path L / Path C), pairHalf, in-flight map, pending queue, event bus
  workers.ts            starter, drain, settler, level watcher, unlock watcher, repair, feed poster, janitor
  spend.ts              spend, undoSpend, sealSpend, giftShells, openGift, lightLantern, editLantern
  hooks.ts              useWallet, useBond, useUnlock(s), useLedger, useGifts, useLanterns
  strings.ts            all copy (flat record)
  content/ceremony.ts   fixed lines, pool, bands
  content/coast.ts      waypoints, name parts, placeholders
  ui/WalletChip.tsx  ui/RewardChips.tsx  ui/BondRing.tsx  ui/PriceTag.tsx  ui/UnlockGate.tsx
  ui/Host.tsx           LevelUpCeremony: pills, ceremony sheet, unlock sheet, late toasts, undo toast
  ui/purse/PurseScreen.tsx  Explainer.tsx  LedgerList.tsx  GiftSheet.tsx  CoastView.tsx
  testing/fakeDocs.ts   createFakeRaft: two replicas, offline/online/sync, set/merge/increment/cas semantics
  testing/fakeRewards.ts createFakeRewards for other kits
  __tests__/*.test.ts
```

### 11.3 Pure-logic units that need unit tests

| Unit | Cases |
|---|---|
| `curve` | the 4.6 table; monotonicity; round trips for levels 1 to 200; `intoLevel + cumulativeXp(level) === xp` |
| `payout.computeGrant` | each bucket limit; shared buckets (games, utility); partial payout at the 150 ceiling; XP count limits and shared `keep` group; XP clipped at 200; Shell and XP limits independent |
| `payout.computePair` | per-key daily limits; Raft ceiling of 4; `pair.play` paying XP four times but Pearls twice; `pair.crate` outside limits |
| `ids` | determinism; different day, scope, key or source give different ids; `'ever'` for one-offs |
| Idempotent replays | same grant twice; double tap in one tick; replay after simulated restart |
| **Offline double grants** (with `createFakeRaft`) | (a) one device, same grant twice offline → paid once after sync; (b) both members offline earning different grants → both applied, no lost update; (c) both members land halves of one pair offline → one settlement after sync; (d) both phones see the same level crossing → one payout per level; (e) one-off requested offline on two devices → one payout; (f) claim acknowledged but app killed before apply → repair pays exactly once |
| `unlocks` | level-only, day-only, both; latch survives stricter config; unknown id open; no gated id in `NEVER_GATED` or with a game/utility prefix |
| `spend` | insufficient; compare-and-set conflict then success; two concurrent Pearl spends; undo inside and outside the window, sealed, double undo; pouch open versus undo race; pending-entry recovery from `recent` |
| Lanterns | numbering skips undone lanterns; coast and position maths at 100, 101, 200; coast names for k = 1, 2, 13, 14, 146 |
| Config invariants | every key has a row; bucket budgets are multiples of their keys' amounts; ladder sorted by level and by day; price bands well-formed |
| Copy | `lintCopy(strings)` returns no issues |

Component tests (light): `RewardChips` renders nothing for duplicates and quiet receipts and one resting chip per
day; the Pearl chip is hidden during solo float; `PriceTag` label when unaffordable.

### 11.4 Risks

- **Platform semantics.** The design leans on three assumptions listed in 5.6: create-only compare-and-set,
  same-tick outbox durability, and compare-and-set on private documents. If the first is missing, Path C cannot
  be exact; ask the platform for it before building. If the third is missing, make Shell ledger entries shared
  and hide them in the UI instead.
- **Read-then-increment caps** are not atomic. The tolerances in 4.5 are deliberate; do not add server logic.
- **Dependency direction.** Economy must not import rhythm, notify, stats, settings or pet. Use the ports.
- **Document growth.** Repeatable grants are the bulk (roughly 15 to 25 per member per day); the janitor keeps
  the live set under about 2,000. One-off grants, the ledger and lanterns grow slowly and are kept for good.
- **Ceremony timing.** The pill must never cover game controls or open inside `/f/*`.
- **Clock.** Undo windows and day keys use server time only; never `Date.now()` directly.

### 11.5 v1 versus later

**v1 (must have):** config; `grant` with both paths; `pairHalf` and the settler; caps and receipts; Bond curve,
level-up payout and ceremony (the live ripple may ship as the last item); unlock ladder, `useUnlock`,
`UnlockGate`, unlock moments; `spend`, `undoSpend`, `sealSpend`, the ledger; Shell pouches; all five small
components and the host; `PurseScreen` with the staged explainer, today, coming up and the recent ledger; Lantern
Coast as the illustrated list in 4.11; ports and the built-in day clock; fakes; the tests in 11.3.

**Later:**

- An "ask first above N Pearls" switch for the shared purse (the `ask-first-pending` result is reserved for it).
- Lantern Coast map art: a scrolling illustrated shoreline with landmarks instead of the dot strip; a shared
  "lantern oil" pot both partners pour into, showing only the total.
- Local tuning diagnostics: days at the Shell ceiling and typical daily income, shown only on the hidden
  diagnostics screen and never leaving the device.
- A yearly "where our Shells went" card for the recap kit.
- A platform-side batch write, which would let Path C drop its repair step.

### 11.6 Additions to the overview's 6.2 sketch (all additive)

- `RewardReceipt`: optional `pending`, `pair`, `quiet`.
- `SpendRequest`: optional `label`. `pairHalf` request: optional `quiet`.
- `rewards`: `sealSpend`, `giftShells`, `openGift`, `lightLantern`, `editLantern`, `on`.
- Hooks: `useWallet().ready`, `useBond().band` and `.introduced`, `useUnlock().opensOn`, `useUnlocks`,
  `useLedger`, `useGifts`, `useLanterns`; function `cumulativeXp`.
- Component `UnlockGate`; `configureRewards` and the four ports; `PRICE_BANDS`, `lintCatalog`,
  `economySettingsSection`; `@/core/rewards/testing`.
- Config proposals other kits should adopt: the unlock ids in 4.8, the `milestone.*` rows and `sourceId`
  conventions in 4.4, and the `pairId` conventions in 3.1.
- One storage addition to the overview's table in section 5: `meta-economy.outflow/{memberId | 'raft'}`,
  `meta-economy.lanterns/{id}` and the private `meta-economy.seen/{memberId}`.
