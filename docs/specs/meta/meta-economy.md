# meta-economy — Tideworks: Shells, Pearls and Bond

Kind: kit · Size: L · Priority 1 · Depends on: `meta-voice` · Lives in `src/kits/meta-economy/` ·
Re-exported by the platform as `@/core/rewards` · Shell route: `/purse`

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md` (decisions D1, D3, D4, D5, D9, D10, D11 and the
numbers in section 7 are binding here) **and with `docs/PLATFORM.md` sections 11 and 16, which win over the
overview**: the wallet and Bond XP live in the platform's `rewards` service (`@/core/services`) as **one shared
couple wallet**. This kit owns reward keys, daily caps, pairs, the unlock ladder, spending with undo, and the
screens; it never stores a balance. Where this spec adds to the overview's API sketch 6.2, the additions are
listed in section 11.6 so the overview can be annotated.

---

## 1. Summary and fantasy

Tideworks is the one small economy under the whole app. Anything either partner does washes **Shells** into the
Raft's shared purse; things the two of them both do drop **Pearls** into it; and all of it slowly closes rings on
a shared **Bond** level that never stops climbing and never goes down. Features ask for a named moment
(`play.finish`, `pair.question`) and get back a receipt of what was actually paid, so no screen anywhere invents a
number, double-pays a double tap, or punishes a quiet partner.

For two people the fantasy is simple: *everything we do counts, nothing we skip costs, and together glows.* The
couple can read the whole system in one breath, spend on a home they share, set little treat pouches aside for
each other, and, much later, light lanterns along a coast that never runs out.

---

## 2. Modes and two-player model

Model: **shared state**, mostly asynchronous. There are no turns and no blocking waits.

| Thing | Owner | Who can add | Who can spend | Partner sees |
|---|---|---|---|---|
| Shells | the Raft (one purse) | each partner's own actions; level-ups and shared milestones | either partner | the balance, live, and what was bought (gifts stay a surprise); never who earned what |
| Pearls | the Raft (same purse) | completed pairs, shared milestones, level-ups | either partner | balance and every Pearl spend, live |
| Bond XP and level | the Raft | every reward key carries some | cannot be spent | level and ring only; never who earned what |
| Daily limits | each partner has their own | — | — | nothing; my partner's limits never touch mine |
| Unlocks | the Raft | opened by level or by date | — | both, identically |
| Lanterns | the Raft | either partner (500 Shells) | — | all lanterns and dedications, unsigned |

Rules that make it a two-person system:

1. **Solo always pays.** Every Shell faucet works with the partner away, offline, ashore, or not yet invited.
2. **Together adds Pearls.** A Pearl is paid when a **pair** completes: two halves, one per partner, sharing a
   `pairId`. Halves can land minutes or weeks apart. Nothing expires. The Pearl is paid on the day the second half
   lands.
3. **Absence never reduces anything.** No decay, no lost multiplier, no cap that shrinks. The only shared limit a
   partner can touch is the Raft's daily Bond XP ceiling, which is silent and affects a shared number only.
4. **No contribution split is ever shown.** No per-partner XP, Pearl, lantern or "earned by" figure exists in any
   UI of this kit, feed line or stat. Documents that carry a `by` field use it for undo rights and crash repair only.

What each phone does:

| Situation | Acting partner's phone | Other partner's phone |
|---|---|---|
| A earns Shells, online | Chips fly to the Shell chip at once; the purse counts up. | The purse simply counts up if it is on screen. No toast, no name. |
| A earns Shells, offline | Chips show at once; the purse number moves once, on reconnect. | Counts up when A is back. |
| A lands the first half of a pair | Chip: "Half a Pearl saved for the two of you". | Nothing here (the feature may send its own "your turn" notice). |
| B lands the second half, both online | "+1 Pearl" chip; purse counts up. | A's saved half-chip (if still on screen) turns into "+1 Pearl"; otherwise a small toast "A Pearl rolled in: the daily question". Purse counts up live. |
| B lands the second half, A offline | Same as above for B. | On A's next open: purse is higher, and one bundled toast names what completed. |
| Both land halves while both are offline | Each sees the half chip. | When either phone is back online it settles the pair once; both get the Pearl. |
| Bond crosses a level, both in the app | A pill "Bond 7" appears on both; opening it on either phone shows the ceremony; if both open it, they see each other's otter and can trade ripples. | Same. |
| Bond crosses a level, partner away | Ceremony for the one who is here. | Ceremony waits, shown once on their next open. |
| A spends Pearls | Needs a connection. Undo for 10 minutes. | Purse drops live; the shared ledger shows the item. The feed line appears once the undo window has closed. |
| A sets a treat pouch aside for B | The Shells leave the purse now; undo until B opens it or 10 minutes pass. | A sealed bottle in the inbox and a pouch on `/purse`; opening it reveals the amount and note ("yours to spend on anything") and pours the Shells back into the purse. No expiry. |
| A is offline | Earning is accepted and paid on reconnect; spending, undo and pouch-opening wait for a connection. | Unaffected. |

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
| `pair.pawhold` | (rhythm only) a member presses the Paw Hold | the `pairId` in rhythm's print, `'paw:' + openerId + ':' + dayKey` (a print may be joined days later) |
| `pair.question` | my answer to the daily question is saved | `pairId = question id` |
| `pair.play` | a two-player match or co-op run I took part in ends | `pairId = match id` |
| `pair.crate` | (onboarding only) I open a moving-in crate | `pairId = crate id` |

`sourceId` identifies one occurrence. Recurring things include the day or an occurrence id themselves. Call at the
moment of the event, not on screen mount. For one event a feature uses **either** these keys **or** the section 11
`rewards.grant` with amounts, never both: they pay the same wallet.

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
  pending?: boolean;           // accepted; the purse moves when the Raft is reachable
  pair?: 'half' | 'complete';  // pairHalf only
  quiet?: boolean;             // echoes the request
}

export interface SpendRequest {
  currency: 'shells' | 'pearls'; amount: number;   // positive integer; shells <= 5000, pearls <= 200
  itemRef: string;             // '<moduleId>:<item id>', stable; used to reconcile ownership
  moduleId: string;
  giftTo?: MemberId;           // item bought as a surprise for the partner; shells only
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

- `grant` resolves as soon as the kit's own record is written locally (4.5); it does not wait for the purse. For
  repeatable and one-off keys the receipt always carries the real amounts, offline too, with `pending: true` until
  the payout is confirmed. Chips therefore show at once.
- `pairHalf` that completes a pair needs the Raft: online it resolves after the settlement; offline it resolves at
  once with `pending: true` and zero amounts, and the payout arrives later through the `pair` event and a quiet
  toast.
- `preview().leftToday` is the number of further full payouts of that key available to me today (Shells for a
  `RewardKey`, Pearls for a `PairKey`); `1` for one-off keys. It is synchronous and reads the local cache.
- `spend`, `undoSpend`, `giftShells`, `openGift`, `lightLantern` need a connection; offline they return
  `{ ok: false, reason: 'offline' }` (or `false`) without side effects.
- Invalid arguments (non-integer amount, unknown key, `giftTo` with Pearls or equal to me) throw in development
  and return a zero receipt or `{ ok: false, reason: 'insufficient' }` in production.

### 3.4 Hooks

```ts
export function useWallet(): { shells: number; pearls: number; resting: boolean; ready: boolean };
// shells and pearls: the Raft's one purse, straight from the service's useWallet(). resting: MY repeatable Shell
// ceiling for today is reached.

export function useBond(): { level: number; xp: number; intoLevel: number; forNext: number; band: string; introduced: boolean };
// introduced = level >= 2 (Bond is first explained at the first level-up). Level and XP come from the service.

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
export function LevelUpCeremony(): JSX.Element;     // mounted once through shell.ts 'app.overlay'; the host of 3.6
export function PurseScreen(): JSX.Element;         // route /purse (reads ?view=coast | ledger | gifts)
```

| Component | Behaviour |
|---|---|
| `WalletChip` | Icon + balance. `1234` → "1,234"; from 10,000 → "12.3k". Counts up over 400 ms when the balance rises; drops without animation. Default `onPress` navigates to `/purse`. Min touch target 44 px. `aria-label="312 Shells"`. The Pearl chip renders `null` until the Raft has two members. Registers its screen position so chips can fly to it. |
| `RewardChips` | Renders nothing if `duplicate`, `quiet`, `useTone() === 'calm'` (`@/core/copy`), or everything is zero and not resting/half. Otherwise one chip per non-zero currency in the order Shells, Pearl, Bond ("+5", shell icon). Bond chip only when `useBond().introduced`. `pair: 'half'` → "Half a Pearl saved for the two of you" (not shown during solo float); while mounted it watches the pair and morphs into "+1 Pearl" if it settles. `resting` → one calm chip "Shells are resting until morning", at most once per member per local day (later resting receipts render nothing). `pending` with zero amounts → nothing now; with amounts it looks like any other receipt. `anchor: 'top'` (default): portal under the header, chips rise 12 px, hold 900 ms, fly to the matching `WalletChip` if one is mounted, else fade. `anchor: 'inline'`: a static row the feature places in its results panel. |
| `BondRing` | SVG ring, default 44 px, progress = `intoLevel / forNext`. `showLevel` puts the numeral in the centre. Before Bond is introduced it draws the ring filling with no numeral and is `aria-hidden`. When the Raft's XP ceiling for today is reached the ring shows a small closed-eye notch (no text). Press → `/purse`. |
| `PriceTag` | Currency icon + amount. If the purse holds less: 50% opacity and `aria-label` "450 Shells, not enough yet". Never red, never shakes. |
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

One component mounted once above the router, by this kit's own `shell.ts` (3.8). It renders nothing while
`useTone() === 'calm'` (the pill waits). It owns everything ambient:

- starts the engine workers (4.9) on mount;
- the **Bond pill** and the full **ceremony sheet** (4.7);
- the **unlock moment** pill and sheet (4.8);
- **late receipts**: a quiet toast when a pair settles outside a `RewardChips`
  ("A Pearl rolled in: a game together"), and on app open one bundled toast for pairs settled since I last looked
  (at most one toast, naming up to three, "and 2 more");
- the **undo toast** after every successful spend: "{label} is yours · Undo" for 8 s (the purse ledger keeps the
  undo for the full window).

Pills sit under the top safe area, never cover controls or anything marked `data-keep-clear`, never show inside a game
(`/f/arcade-*`, `table-*`, `party-*`, `word-*`, `rpg-*`), never auto-open inside a feature route (`/f/*`), and
auto-open once on `/` and `/purse`.

### 3.7 `PurseScreen` (`/purse`)

Purpose: the one place that explains and shows the whole economy.

Top to bottom:

1. **Balances card.** Left: "Our Shells" with the number. Right: "Our Pearls" (hidden during solo float).
   Below, once Bond is introduced: `BondRing` (72 px), "Bond 6 · Paw in Paw", "124 of 236 to Bond 7".
2. **Resting ribbon**, only when `useWallet().resting`: "Shells are resting until morning. Everything still
   works." No progress-to-cap meter is ever shown.
3. **How it works** (disclosure, open on first visit). One breath, revealed in stages so no screen teaches more
   than one new idea: before pairing "Shells come from anything you do here."; after pairing "Shells come from
   anything either of you does. Pearls come from things you both do."; after the first level-up the full line adds
   "Bond grows from all of it." Below it, three small rows: "One purse; either of you can spend from it.", "Pearls
   only come from the two of you together.", "Nothing here expires or goes down."
4. **Waiting for you**: pouches to open (from `useGifts().waiting`). Row: "A pouch from {partner}" → opens.
5. **Today** (mine only, from my own tally): Shells earned today grouped as Care, Rituals, Play, Together tools, Adventure
   (zero groups hidden); and "Pearls today" as nouns only ("the daily question, a Paw Hold").
6. **Coming up**: the next closed unlock rule: "Next: a Pearl shelf, the weekly Tide Goal and the Cove dock open
   at Bond 5, or on Friday 2 January." A link "Opened so far" expands the list with dates.
7. **Actions**: "Set a treat aside" (two members only) and "Lantern Coast" (locked card until its unlock).
8. **Lately**: the 20 newest ledger entries I may see, with "Undo" on my own entries inside the window, labelled
   "Undo until 14:32". "Show all" → `?view=ledger` (pages of 50).

Sub-views inside the same route: `?view=gifts` (send sheet + pouches), `?view=coast` (4.11), `?view=ledger`.

States: *loading* (documents not hydrated) → skeleton card, "Fetching the purse from the Raft." *Offline* →
banner "You're at sea. Earning still works; spending waits for the Raft."; spend buttons disabled with that
reason. *Empty ledger* → "Nothing spent yet. The shop will be glad to meet you." *Error on a spend* → toast with
the plain reason and `LABEL.tryAgain`.

### 3.8 Wiring (dependency injection, no import cycles)

Everything reaches the shell through `src/kits/meta-economy/shell.ts` (PLATFORM.md 16.4); nobody edits shell code
and nobody calls a start-up function:

```ts
export default defineShell({
  id: 'meta-economy',
  routes: [{ path: '/purse', load: () => import('./ui/purse/PurseScreen'), tab: 'home' }],
  blocks: {
    'app.overlay':       [{ id: 'economy-host', load: () => import('./ui/Host') }],
    'settings.sections': [{ id: 'economy', load: () => import('./ui/SettingsSection'), order: 40 }],
  },
});
```

Economy sits under rhythm, notify and stats in the dependency graph but needs day keys, feed posts and one notice.
It defines narrow ports **with working defaults**, and `configureRewards` only replaces them (tests, demo page):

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
  renderOtter?: (memberId: MemberId, size: number) => JSX.Element;
}): void;
```

| Port | Default |
|---|---|
| `dayClock` | built in: `now()` in the device's time zone, date rolled over at 04:00 (same rule as D4). Only my own label is ever needed; a pair half carries its author's label. Do not use the service's `day.today()`, which turns at midnight. |
| `feed` | `activity.post({ feature: moduleId, text, icon, link, together: true, key: dedupeKey })` of `@/core/services`, with the "We " taken off the line ("reached Bond level 7"); lines that do not start with "We " use the `feedText` column in section 7. |
| `notify` | `notify.partner({ feature: moduleId, title, body, link, kind: 'gift', key: tag })` and `notify.clear(tag)` of `@/core/services`. |
| `stats` | no-op. The service has no named counters; `@/core/keepsakes` counts for itself from `rewards.on(...)`. |
| `renderOtter` | `OtterAvatar` from `@/core/ui`. |

The kit does not import `@/core/days`, `@/core/notify`, `@/core/feed` or `@/core/keepsakes` (they import this kit).
Items written through the service still show in Bottle Post and the Wake, which read the same store.

**One celebration per reward.** The shell already toasts every payout the service reports
(`rewards.onGranted`, `src/core/shell/frame/Watchers.tsx`) and names the partner when the purse grows. This kit's
chips, pill and ceremony replace that. File `docs/requests/meta-economy--grant-feedback.md` with the shell owner:
skip that feedback for events whose `key` starts with `meta-economy:`, and drop the "{partner} brought home" toast
(rule 4 of section 2). Until it lands, expect a doubled toast; do not work around it.

Also exported for other kits and tests: `PRICE_BANDS`, `lintCatalog(items)` (4.10), `economySettingsSection`
(section 9), and `createFakeRewards()` (in-memory `rewards` + hooks for kits built
before this one). A facade folder holds one `index.ts` of re-exports, so there is no `@/core/rewards/testing`; the
fakes live in `src/kits/meta-economy/testing/` and tests import them from there.

---

## 4. Rules and mechanics

All numbers live in `src/kits/meta-economy/config.ts`. Nothing else in the codebase contains an amount.

### 4.1 Shells: repeatable keys (limits per partner, per local day; all paid into the one purse)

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
   compare-and-set on the pair document (5.4), and then paid with one keyed service grant. Settlement computes the
   payout with 4.2 against the Raft tally for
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

`to` says what one request pays into the purse: `member` (the amount, once per member: scope is the request's
member), `each` (the Shells **times the current number of members**; Pearls and XP once; scope `'raft'`), `raft`
(the amount, once per Raft). Requesting an `each` or `raft` key from both phones is fine; it pays once.

| Key | to | Shells | Pearls | Bond XP | `sourceId` | Requested by |
|---|---|---|---|---|---|---|
| `first.try` | member | 20 | | 5 | module id | the feature |
| `milestone.starter` | member | 150 | | | member id | onboarding, or this engine at first run (same id, so once) |
| `milestone.paired` | raft | | 5 | 40 | the Raft id | onboarding |
| `milestone.raft-built` | member | 50 | | 15 | Raft id + `:` + member id | onboarding |
| `milestone.otter-made` | member | | | 20 | member id | onboarding |
| `milestone.first-touch` | raft | | | 20 | `'first-touch'` | onboarding |
| `milestone.bond.level` | each | 50 | 5 | | `'L' + level` | this engine only |
| `milestone.keystone.1` / `.2` / `.3` | member | 25 / 50 / 100 | | | `<keystoneId>:t<k>` | keepsakes (a Raft keystone asks once per member) |
| `milestone.keystone.pair` | raft | | 2 | | keystone id | keepsakes |
| `milestone.spare.common` / `.uncommon` / `.rare` | member | 10 / 20 / 40 | | | draw id | keepsakes |
| `milestone.set` | each | 60 | | | set id | keepsakes |
| `milestone.tide.t1` / `.t2` / `.t3` | each | 40 / 60 / 100 | 2 / 2 / 3 | 30 / 30 / 40 | ISO week + tier | rhythm |
| `milestone.days.10` / `.25` / `.50` / `.100` / `.200` / `.365` | raft | | 3 / 4 / 6 / 8 / 10 / 15 | | the count | rhythm |
| `milestone.days.year` | raft | | 15 | | the count (730, 1095, ...) | rhythm |
| `milestone.raft-day` | raft | | 3 | 20 | `raftday.<n>` | **seasons only**, when both answers are in; a request from any other module pays nothing (dev warning) |
| `milestone.path.shells-s` / `-m` / `-l` | each | 15 / 25 / 40 | | 5 | `path.<pathId>.<n>` | seasons |
| `milestone.path.pearl-1` / `pearl-2` | raft | | 1 / 2 | 5 | same | seasons |
| `milestone.path.item` / `.headline` | raft | | | 15 / 40 | same | seasons |
| `milestone.path.finish` | raft | | 3 | 60 | same | seasons |
| `milestone.tide.gift` | raft | | | 10 | `tide.<tideId>` | seasons |
| `milestone.tide.return` | each | 30 | | 5 | `tide.<tideId>.<year>` | seasons |
| `milestone.welcome-back` | member | 15 | | | `welcome:<member>:<day>` | recap |
| `milestone.first-season` | raft | | 5 | | `'first-season'` | recap |
| `milestone.rpg.chapter` / `.finale` / `.level` | member | 50 / 100 / 50 | | | chapter id / campaign id / the level | the Adventure |
| `milestone.mine.shells-N`, N ∈ 10, 20, 30, 50, 75, 100 | member | N | | | caller's unique id | any meta kit |
| `milestone.both.shells-N`, same N | each | N | | | caller's unique id | any meta kit |
| `milestone.purse.pearls-N`, N ∈ 1, 2, 3, 5 | raft | | N | | caller's unique id | any meta kit |

The last three rows are **denominations**: they let another kit hand out a designed reward while every amount still
lives in this config (D9). An unknown `milestone.*` key throws in development and pays nothing in production. New
rows are added to `config.ONE_OFFS` in the same change that adds the caller.

Pairing XP is 40, below the 76 needed for level 2, so the Pearl introduction (at pairing) and the Bond
introduction (first level-up) never land on the same screen.

Starter grant: at engine start, once the member's identity is known and the Raft is reachable, the engine claims
`milestone.starter` for me. It is an exact-once claim, so a recovered or second device cannot repeat it.

### 4.5 Idempotency

```
grantId   = `${day}.${scope}.${h53(scope + '|' + key + '|' + day + '|' + sourceId)}`
   day    = the paid member's local DayKey for repeatable keys, the literal 'ever' for one-off keys
   scope  = the paid member's id for `member` grants, 'raft' for `each` and `raft` grants
   h53    = a stable 53-bit string hash (cyrb53 or equivalent), base-36
pairDocId = `${key}.${h53(key + '|' + pairId)}`
tallyId   = `${scope}.${dayKey}`
serviceKey = 'meta-economy:' + (grantId | pairDocId | 'refund:' + ledgerId | 'pouch:' + ledgerId)
```

Document ids may contain only `A-Z a-z 0-9 . _ -` and at most 80 characters: `:` and `~` are refused by the server.
Service keys are free text (the service hashes them).

**One path for every grant.** The kit decides the amount, the service moves the purse exactly once:

1. If `grants/{grantId}` exists (load the collection once at start) → return its amounts with `duplicate: true`.
   A map of in-flight ids coalesces double taps into one promise.
2. Compute the amounts: `computeGrant` from my tally and the Raft tally (repeatable), or the config row (one-off).
3. One `db.batch`, applied locally at once and queued offline: `merge grants/{grantId}` with the amounts and
   `by: me`, plus, for repeatable keys, `inc` on `tally/{me}.{day}` and on `x` of `tally/raft.{day}`.
4. Resolve the receipt now (`pending: true` when offline; `levelUp` from the service's XP before and after).
5. In the background call
   `services.rewards.grant({ feature: moduleId, reason, shells, pearls, xp, key: serviceKey, uncapped: true })`.
   Always pass `xp`, also when it is 0: the service's default is Shells + 10 × Pearls. Skip the call when all three
   are 0. `uncapped` is right because this kit has already applied its own caps. `reason` is a short neutral phrase
   per key from `strings.ts` ("Finished a game"); it is what the service ledger shows.
6. When the call resolves and is not `queued` (paid or `duplicate`, both are fine) → merge `applied: true`.

The service holds a keyed grant made offline and pays it on reconnect, so this kit needs no queue of its own.

**Repair.** On start and on reconnect: for every grant record with no `applied` that is mine (or has scope
`'raft'`) and is older than 10 s, repeat steps 5 and 6 with the stored amounts. The key makes a repeat harmless.

**Accepted tolerances** (D5: private two-person app, no anti-cheat):

- Daily ceilings are checked against the local view. Two phones earning at the same instant, or offline apart, can
  overshoot the Raft XP ceiling by at most what the unsynced device earned. Per-member Shell caps overshoot only
  when one member uses two devices at once.
- A retry that straddles the 04:00 rollover gets a new grant id and can pay again.

None of these can be reached by the partner's behaviour, and none can make a balance go down.

### 4.6 Bond curve

- A Raft starts at **level 1 with 0 XP**. XP only ever increases.
- XP to go from level n to n+1: `xpForNext(n) = 50 + 25n + n²`.
- XP to reach level L: `cumulativeXp(L) = 50(L−1) + 25·L(L−1)/2 + (L−1)·L·(2L−1)/6`.
- `levelForXp(xp)` = the largest L with `cumulativeXp(L) ≤ xp`. No cap.
- The service uses the same curve (`xpForNext`, `xpForLevel`, `levelFor` in `@/core/services`); re-export those under
  this kit's names rather than writing the maths twice.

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

**Payout.** A watcher on the service wallet's `xp` computes `level = levelForXp(xp)`. Walking down from `level` to 2 it collects
every level whose `milestone.bond.level` grant (`sourceId 'L' + n`) is missing from the cache, then claims them in
ascending order through 4.5. Each claim pays **5 Pearls, and 50 Shells for each current member, into the purse**
with `xp: 0`. Both phones may try; the service key lets exactly one pay each level. Offline, the claims wait; the
ring and the level number are already correct because they derive from XP.

**Who sees it.** Each member has a private pointer `seen/{memberId}.level` (starts at 1). A member has a ceremony
pending when the highest level whose grant document is present and `applied` is greater than their pointer. So:

- the partner who is here sees it within a second of the payout;
- the partner who is away sees it once, on their next open, however long that is;
- a member with two devices sees it once (the pointer syncs);
- several levels at once collapse into one ceremony ("Bond 4 → 6", rewards summed).

The pointer is private so it cannot act as a "have they opened the app" signal.

**Presentation.** First the Bond pill: "Bond 7 · tap to celebrate". It auto-opens on `/` and `/purse`, never
inside `/f/*`; during a game there is no pill either, it waits for the next page. A level-up caused by a `quiet` grant shows no pill on that device until the next visit to `/` or
`/purse`. The sheet shows, in order:

1. both otters (via `renderOtter`) either side of a large ring that closes and rolls to the new numeral;
2. "Bond 7" and the band name (band changes get a second line: "You are now Kelp-tied.");
3. one ceremony line (section 6);
4. the rewards row: "+5 Pearls · +100 Shells for the purse" (during solo float: "+50 Shells"; Pearls are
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
`raftDay = floor((now() − space.createdAt) / 86,400,000)` (day 0 is the first 24 hours; identical on both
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
| L20 / day 90 | `pet.cove.lighthouse`, `meta.first-season` |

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
| Starter | start | grant `milestone.starter` for me |
| Pair settler | start, reconnect, any change in unsettled pairs | settle every complete, unsettled pair, and pay every settled, unapplied one (5.4) |
| Level watcher | wallet `xp` change, reconnect | 4.7 payout |
| Unlock watcher | Bond change, start, resume, rollover | 4.8 |
| Repair | start, reconnect | finish unapplied grants (4.5), refunds and pouches; resolve my `pending` ledger entries (4.10) |
| Feed poster | start, resume, a timer at each `undoUntil` | post the feed line for my Pearl spends whose undo window has closed or that are sealed |
| Janitor | once per device per local day | delete repeatable **applied** grant docs, tally docs and settled non-crate pairs older than 35 days (max 200 deletes a run) |

### 4.10 Spending

**Balances.** There is one balance per currency, in the service's `core.wallet`. `services.rewards.spend` checks and
takes it atomically (compare-and-set on the wallet), so two people buying with the same Shells or Pearls at the same
moment can never overdraw it. This kit adds a record, an undo and a feed line around that call.

**`spend(req)`:**

1. Offline → `{ ok: false, reason: 'offline' }`.
2. Create the ledger entry with `state: 'pending'`, `at = now()`, `undoUntil = at + 600,000`. Entries are shared,
   except `kind: 'gift'`, which is private to the buyer (5.1).
3. `services.rewards.spend({ feature: moduleId, reason, shells or pearls })`. `reason` is the label ("kelp
   hammock"); for a gift it is exactly "A surprise", because the service ledger is visible to both.
4. `true` → merge `state: 'done'`, emit `spend`, show the undo toast, return `{ ok: true, ledgerId, undoUntil }`.
   `false` → merge `state: 'void'`, return `insufficient`. `ConflictError` → `void`, return `offline` (the caller
   offers "try again"). `OfflineError` → leave it `pending` (the server may have taken it), return `offline`.

Crash safety: an entry of mine still `pending` after 30 s is matched against the service ledger (`useLedger` from
`@/core/services`, read by the host): `done` if there is a `spend` line with my id, the same feature, reason and
amount, `at` within 60 s after the entry's, and not already matched to another entry; otherwise `void`. Features
reconcile ownership from this kit's `useLedger({ moduleId })` (a `done`, not-undone entry with no matching ownership
document means "deliver it now").

**`undoSpend(ledgerId)`** succeeds only if the entry is mine, `done`, not sealed, not already undone, the Raft is
reachable and `now() ≤ undoUntil`. It sets `undoneAt` with `{ ifRev }` (so two taps cannot both win), then refunds
with one keyed service grant (`refund:<ledgerId>`, reason "Taken back", `xp: 0`, `uncapped: true`) and merges
`refunded: true`; repair repeats the last two steps if the app closed in between. It emits `undo`; the owning
feature removes the item. Otherwise it returns `false`.

**`sealSpend(ledgerId)`** merges `sealed: true`. The pet domain calls it when a wrapped gift is opened or an item
is consumed.

**Item gifts.** `spend({ giftTo })` charges the purse (item price plus the pet domain's wrapping fee, passed as
one amount) and records `kind: 'gift'`. The entry stays private so the contents are a surprise; the pet domain
owns the wrapped-gift document and the partner's notice.

**Treat pouches** (`giftShells`): the purse is shared, so a pouch is not a transfer. It is a small act of care:
"I put these aside, spend them on something just for you."

- Amount is one of 10, 25, 50, 100; optional note up to 80 characters.
- Sending is a spend with `kind: 'pouch'`, `itemRef: 'meta-economy:pouch'`, reason "A treat pouch", a shared entry
  with `pouch: 'sent'`, plus one notice to the partner (section 7).
- The recipient opens it whenever they like (`openGift`): set `pouch: 'opened'` with `{ ifRev }`, then return the
  Shells with one keyed service grant (`pouch:<ledgerId>`, `xp: 0`, `uncapped: true`), then merge `applied: true`.
  The open sheet shows the note and "25 Shells, back in the purse and yours to spend on anything." The notice is
  resolved.
- The sender may undo within 10 minutes **only while it is unopened**. Open and undo race on the same revision, so
  exactly one wins, and both refund under the same service key, so the Shells return exactly once.
- A pouch never expires. The amount is hidden in this kit's UI until opened.
- Pearls cannot be put in a pouch.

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

- **Lighting.** 500 Shells from the purse (`lightLantern`), with an optional one-line dedication (trimmed,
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

Balances and Bond XP are **not** here: they live in the service's `core.wallet`, and the raw money log in
`core.ledger.<YYYY-MM>` (PLATFORM.md section 11). Everything below is a collection named `meta-economy.<name>`.
Field names are flat so that atomic increment and merge never need nested paths. `rev` is the platform's document
revision (`{ ifRev }`, 0 = must not exist).

### 5.1 Collections

```ts
// tally/{scope}.{dayKey}, scope = memberId | 'raft' — atomic increments only. Shared.
interface MemberTally { s: number;                      // repeatable Shells paid today
  [b: `b_${string}`]: number;                           // Shells per bucket, e.g. b_games
  [n: `n_${string}`]: number }                          // XP-paying occurrences per group, e.g. n_keep
interface RaftTally { p: number; x: number;             // Pearls and repeatable XP paid on this day label
  [k: `k_${string}`]: number;                           // Pearl-paying settlements per pair key, e.g. k_play
  [xk: `xk_${string}`]: number }                        // XP-paying settlements per pair key

// grants/{grantId} — merge only; both phones may write the same one-off with the same content. Shared.
interface GrantDoc {
  scope: MemberId | 'raft'; key: RewardKey; day: string; // DayKey or 'ever'
  sourceId: string; moduleId: string;
  shells: number; pearls: number; bondXp: number;        // what goes into the purse (an 'each' row already multiplied)
  at: number; by: MemberId; device: string;
  applied?: true;                                        // the service confirmed the payout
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

// ledger/{id} — newId(), sorted by `at`. Purchase records with undo; NOT a balance. Shared, except
// kind 'gift', which is PRIVATE to the buyer.
interface LedgerEntry {
  id: string; at: number; by: MemberId; device: string;
  kind: 'spend' | 'gift' | 'pouch' | 'lantern';
  currency: 'shells' | 'pearls'; amount: number;
  itemRef: string; moduleId: string; label?: string; giftTo?: MemberId; note?: string;
  state: 'pending' | 'done' | 'void';
  undoUntil: number; undoneAt?: number; refunded?: true; sealed?: true;
  pouch?: 'sent' | 'opened'; applied?: true;             // pouch only; applied = the Shells are back in the purse
  fed?: true;                                            // feed line posted (Pearl spends)
}

// lanterns/{id} — set by the author; shared.
interface Lantern { id: string; at: number; by: MemberId; line?: string; ledgerId: string; undone?: true }

// seen/{memberId} — PRIVATE to that member. Merge only.
interface Seen { level: number; pairAt: number; restDay?: string; [u: `u_${string}`]: true }
```

Device-local (not synced, `@/core/prefs`): `meta-economy.device` (install id), `meta-economy.janitorDay`, `meta-economy.explainerSeen`.

### 5.2 Which write uses what

| Write | Operation |
|---|---|
| Shells, Pearls, XP in; refunds | `services.rewards.grant` with a key |
| Shells, Pearls out | `services.rewards.spend` |
| Tallies | atomic increment |
| Grant record | merge (same id, same content on replay) |
| My pair half | merge of `h_<me>` |
| Pair settlement | one `batch`: the pair with `{ ifRev }`, plus the Raft tally increments |
| Undo, open pouch | `{ ifRev }` on the ledger entry, then the keyed grant |
| Unlock latch, `applied` / `refunded` / `sealed` / `fed` flags, seen pointers | merge |

### 5.3 Private documents

`seen/{memberId}` and `ledger` entries of kind `gift`. The partner's client never receives them, so the partner
cannot learn what surprise I bought, when I last opened the app, or whether I have watched a ceremony. (They can see
that Shells left the purse for "A surprise". That is part of the fun.)

### 5.4 Pair settlement, step by step

```
landHalf(key, pairId):                       // works offline
  if p.h_me        → duplicate
  merge pairs/{id} { key, pairId, moduleId, h_me }
  if !partnerHalf  → receipt 'half'
  else if online   → settle ; else receipt 'complete' + pending

settle(p):                                   // any online client, also from the settler worker
  day  = later half's day ; t = cached tally/raft.{day}
  pay  = computePair(def, t)
  batch, all or nothing:
     merge pairs/{id} { settled: { at, day, ...pay, by: me, device } }  with ifRev p.rev
     inc tally/raft.{day}  p, k_<key>, xk_<key>, x
  on ConflictError → re-read; if now settled → go to pay with ITS amounts; else retry (max 3)

pay(p):                                      // for any settled pair without `applied`; safe on both phones
  services.rewards.grant({ feature: moduleId, reason, shells: 0, pearls, xp, key: serviceKey, uncapped: true })
  merge settled.applied = true ; emit 'pair' (live: true)
```

The other phone learns of the settlement from the document change and emits `pair` with `live: true` if the app
is open, or bundles it at next open using `seen.pairAt` (`live: false`).

### 5.5 Channel traffic (ephemeral, channel `meta-economy`)

`{ t: 'cer', level: number }` and `{ t: 'ripple' }` during a ceremony both partners have open. Nothing else.
Dropped messages lose only a flourish.

### 5.6 Assumed platform surface

All platform access goes through `store.ts`. It uses `@/core/sdk` (`db.get/load/list/set/merge/inc/batch/subscribe`,
`{ ifRev }`, `{ private }`, `now`, `newId`, `useSession`, `channel`, `usePresence`, `ConflictError`, `OfflineError`) and
`@/core/services` (`rewards`, `useWallet`, `useLedger`, `activity`, `notify`). Writes with `ifRev` reject while offline;
plain writes and batches without `ifRev` queue. There are no field queries: subscribe to the whole collection and
filter. Elsewhere in this spec `serverNow` means the SDK's `now()`, `raft.createdAt` means `useSpace().createdAt`, and
"increment" means `db.inc`.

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
| `bond.level` | "We reached Bond level 7." (band change: "We reached Bond level 10 and became Kelp-tied.") | 3 | `bond:7` | `/purse` |
| `unlock.opened` | the unlock's line | 2 | `unlock:<id>` | the unlock's link |
| `pearls.spent` | "We traded 25 Pearls for a kelp hammock." | 1 | `spend:<ledgerId>` | `/purse?view=ledger` |
| `lantern.lit` | "A new lantern is glowing on the coast." | 1 (2 on every tenth, 3 on the hundredth) | `lantern:<id>` | `/purse?view=coast` |

Pearl spends and lanterns are posted only after their undo window closes or they are sealed, so the feed never
shows something that was taken back. Shell purchases and pouches never post.
`feedText` for the default port: lines that begin with "We " drop it ("traded 25 Pearls for a kelp hammock");
`unlock.opened` uses "opened {title}", `lantern.lit` uses "lit a lantern on the coast".

**Stats** (through `StatsPort`, a no-op by default; the platform's `stats` service only records plays, and keepsakes
counts from `rewards.on(...)`. Raft-level only, no per-member figures): `meta-economy.bond-level` (max),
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
- **Settings.** `economySettingsSection` (also mounted in the `settings.sections` slot by `shell.ts`):
  "Reward chips: Lively / Subtle / Off" (device-local; Subtle = inline fade only; Off = no chips, the ceremony
  pill still appears) and "Celebration sounds: on / off". There is deliberately no setting that changes amounts.

---

## 10. Acceptance checklist

1. `config.ts` is the only file with amounts for keyed rewards; no module that imports `@/core/rewards` passes an
   amount to `grant` or `pairHalf` (modules on the section 11 service are exempt), and every `RewardKey` and `PairKey`
   has a config row.
2. `xpForNext`, `cumulativeXp` and `levelForXp` reproduce the table in 4.6 exactly, including level 100, and
   `levelForXp(cumulativeXp(L) − 1) === L − 1` for L from 2 to 200.
3. Calling `grant` twice with the same key and `sourceId` on one day pays once; the second receipt has
   `duplicate: true` and the original amounts.
4. Bucket and ceiling rules hold: the third `care.checkin` pays 0 Shells with `resting: true`; nine
   `play.finish` in a day pay 40 in total; a member can never exceed 150 repeatable Shells in a local day on one
   device; a one-off paid at the ceiling is paid in full.
5. With the partner absent for 30 simulated days, the other member's Shell receipts are identical to a day with
   the partner present.
6. Offline, `grant('play.finish')` returns its amounts with `pending: true` and shows chips; the purse rises by exactly
   that amount once after reconnect, also when the app was closed in between.
7. A pair pays only when both halves exist, on the later half's day label, exactly once, no matter which phone
   settles or whether both land halves in the same millisecond; a pair whose halves are 20 days apart pays.
8. Pearls never exceed 4 per day label from repeatable pairs; the fifth settles with `pearls: 0, resting: true`.
9. Crossing two levels in one grant produces two level grants, 10 Pearls and 200 Shells in the purse (two members), and one
   ceremony reading "Bond 4 → 6" on each member's device, once per member even with two devices.
10. A level reached while the partner is offline shows the partner the ceremony on their next open, once.
11. An unlock opens when either the level or the day rule is met, stays open if the config is later made
    stricter, shows a date (not a timer) while closed, and `useUnlock('unknown.id').open === true`.
12. Two simultaneous spends (Shells or Pearls, one per phone) that together exceed the purse result in exactly one success and one
    `insufficient`; balances never go negative.
13. `undoSpend` refunds once within 10 minutes of server time, fails after, fails when sealed, and a double tap
    refunds once; the owning feature receives `undo`.
14. A treat pouch takes its Shells out of the purse at send and returns them exactly once, on open or on undo; it can
    be undone only while unopened, and an open racing an undo yields exactly one of the two outcomes.
15. Gift ledger entries and `seen` documents are absent from the partner's replica; the partner's purse and the
    service ledger show a gift only as "A surprise".
16. No UI string, feed line, stat or component prop exposes a per-partner split of XP, Pearls or lanterns; all
    strings pass `lintCopy`.
17. The Lantern Coast is gated by its unlock, lighting costs 500 Shells, the 101st lantern appears on a second
    named coast, and lanterns show no author.
18. Before pairing no copy mentions Pearls and the Pearl chip renders nothing; before the first level-up no copy
    mentions Bond and the ring shows no numeral.
19. **Two-phone scenario.** Phones A and B are paired, both online. A finishes a co-op run: A sees "+5 Shells"
    and "Half a Pearl saved for the two of you". B finishes the same run 10 seconds later: B sees "+5 Shells" and
    "+1 Pearl"; A's purse counts up and A gets "A Pearl rolled in: a game together". B goes into airplane mode
    and completes three goals: B sees the chips at once and the purse number waits. A meanwhile earns enough XP to
    cross a level: A sees the Bond pill and the ceremony; the purse rises by 5 Pearls and 100 Shells. B reconnects:
    the purse on both phones rises by B's three goals exactly once, and the ceremony appears once on B's phone. A buys a
    25-Pearl item; B's purse drops live and B sees the entry in "Lately"; A taps Undo within the window; the
    purse returns on both phones and no feed line about the purchase ever appears. A sets a 25-Shell treat aside; the
    purse drops by 25; B opens it, sees the note, and the purse is back up by 25; A's Undo is no longer offered.
20. The janitor removes applied repeatable grants, tallies and settled non-crate pairs older than 35 days and never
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
  store.ts              the only file that touches the platform SDK and services
  shell.ts              defineShell: /purse, the overlay host, the settings section (types and lazy loads only)
  engine.ts             grant, pairHalf, in-flight map, event bus
  workers.ts            starter, settler, level watcher, unlock watcher, repair, feed poster, janitor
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
  dev/demo.html         the purse and every component on one page, before the shell mounts it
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
| **Offline double grants** (with `createFakeRaft`) | (a) one device, same grant twice offline → paid once after sync; (b) both members offline earning different grants → both applied, no lost update; (c) both members land halves of one pair offline → one settlement after sync; (d) both phones see the same level crossing → one payout per level; (e) one-off requested offline on two devices → one payout; (f) app killed after the record but before the service call → repair pays exactly once |
| `unlocks` | level-only, day-only, both; latch survives stricter config; unknown id open; no gated id in `NEVER_GATED` or with a game/utility prefix |
| `spend` | insufficient; two concurrent spends; `OfflineError` after the server took it; undo inside and outside the window, sealed, double undo; pouch open versus undo race; pending-entry recovery from the service ledger |
| Lanterns | numbering skips undone lanterns; coast and position maths at 100, 101, 200; coast names for k = 1, 2, 13, 14, 146 |
| Config invariants | every key has a row; bucket budgets are multiples of their keys' amounts; ladder sorted by level and by day; price bands well-formed |
| Copy | `lintCopy(strings)` returns no issues |

Component tests (light): `RewardChips` renders nothing for duplicates and quiet receipts and one resting chip per
day; the Pearl chip is hidden during solo float; `PriceTag` label when unaffordable.

### 11.4 Risks

- **Tuning.** The prices were set for one partner's income and the purse now collects two (typically 120 to 180
  Shells a day), so things are bought about twice as fast. Fine for v1; if it feels loose, change `config.ts`, not
  the wallet.
- **Read-then-increment caps** are not atomic. The tolerances in 4.5 are deliberate; do not add server logic.
- **Dependency direction.** Economy must not import rhythm, notify, stats, settings or pet. Use the ports.
- **Document growth.** Repeatable grants are the bulk (roughly 15 to 25 per member per day); the janitor keeps
  the live set under about 2,000. One-off grants, the ledger and lanterns grow slowly and are kept for good.
- **Ceremony timing.** The pill must never cover game controls or open inside `/f/*`.
- **Clock.** Undo windows and day keys use server time only; never `Date.now()` directly.

### 11.5 v1 versus later

**v1 (must have):** config; `grant`; `pairHalf` and the settler; caps and receipts; Bond curve,
level-up payout and ceremony (the live ripple may ship as the last item); unlock ladder, `useUnlock`,
`UnlockGate`, unlock moments; `spend`, `undoSpend`, `sealSpend`, the ledger; treat pouches (cut these first if time is short); all five small
components and the host; `PurseScreen` with the staged explainer, today, coming up and the recent ledger; Lantern
Coast as the illustrated list in 4.11; ports and the built-in day clock; fakes; the tests in 11.3.

**Later:**

- An "ask first above N Pearls" switch for the shared purse (the `ask-first-pending` result is reserved for it).
- Lantern Coast map art: a scrolling illustrated shoreline with landmarks instead of the dot strip; a shared
  "lantern oil" pot both partners pour into, showing only the total.
- Local tuning diagnostics: days at the Shell ceiling and typical daily income, shown only on the hidden
  diagnostics screen and never leaving the device.
- A yearly "where our Shells went" card for the recap kit.

### 11.6 Additions to the overview's 6.2 sketch (all additive)

- `RewardReceipt`: optional `pending`, `pair`, `quiet`.
- `SpendRequest`: optional `label`. `pairHalf` request: optional `quiet`.
- `rewards`: `sealSpend`, `giftShells`, `openGift`, `lightLantern`, `editLantern`, `on`.
- Hooks: `useWallet().ready`, `useBond().band` and `.introduced`, `useUnlock().opensOn`, `useUnlocks`,
  `useLedger`, `useGifts`, `useLanterns`; function `cumulativeXp`.
- Component `UnlockGate`; `configureRewards` and the four ports; `PRICE_BANDS`, `lintCatalog`,
  `economySettingsSection`; the fakes in `testing/`.
- Config proposals other kits should adopt: the unlock ids in 4.8, the `milestone.*` rows and `sourceId`
  conventions in 4.4, and the `pairId` conventions in 3.1.
- Storage: the overview's section 5 rows `wallets`, `purse` and `bond` are gone (they are `core.wallet`); added are
  `meta-economy.lanterns/{id}` and the private `meta-economy.seen/{memberId}`.

---

## 12. Changes (after review against PLATFORM.md section 16)

For an engineer who has already started. Exported names and signatures are unchanged.

1. **One shared purse.** No `wallets`, `purse`, `outflow` or `bond` collections. Balances and XP are the service's
   `core.wallet`; `useWallet().shells` is the couple's balance. `each` rows pay amount × members into it.
2. **One grant path** (4.5): record locally, then a keyed, `uncapped` service grant with explicit `xp`, then
   `applied`. Paths L and C, the kit's own offline queue (`meta-economy.pending`) and `claimed` are gone. Offline
   receipts carry real amounts plus `pending: true`.
3. **Document ids** use `.` as separator. `:` and `~` are refused by the server: change `ids.ts` (`grantId`,
   `pairDocId`, `tallyId`, and the two `dayOf…` parsers).
4. **Pairs**: settlement is one guarded batch, payment one keyed grant either phone may repeat (5.4).
5. **Spending** wraps `services.rewards.spend`; undo and pouches return Shells with keyed grants (4.10). Only gift
   entries are private.
6. **Pouches** are treats set aside from the shared purse, not transfers.
7. **Config rows** (4.4): `milestone.pairing` → `milestone.paired`; `keystone.t1..3` and `keystone.raft.t1..3` →
   `keystone.1..3` plus `keystone.pair`; `milestone.starter` is no longer internal; new rows for `raft-built`,
   `spare.*`, `path.*`, `tide.gift`, `tide.return`, `welcome-back`, `first-season`, `rpg.*`; `raft-day` pays 20 XP and
   only for `meta-seasons`. Unlock id `meta.first-season-keepsake` → `meta.first-season` (the id recap asks for; an
   unknown id would read as open).
8. **Wiring**: `shell.ts` mounts the route, host and settings section; ports have defaults, so nobody must call
   `configureRewards`. No `@/core/rewards/testing`.
9. Chips and ceremony render nothing in a `calm` tone scope. Sentences say "Bond level 7"; the small pill keeps
   "Bond 7".
