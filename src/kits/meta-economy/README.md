# Tideworks (`meta-economy`): Shells, Pearls and Bond

The one place where rewards are decided. Features say *what happened*; this kit decides what it is worth, applies the
daily limits, and moves the couple's shared purse exactly once, online or offline.

Import it as `@/core/rewards`. Spec: `docs/specs/meta/meta-economy.md`.

- **Shells** pay for everyday things. **Pearls** come from things you two both did. **Bond** is a shared level that only grows.
- There is one purse per couple. It lives in the platform's rewards service (`core.wallet`); this kit keeps no balance.
- Every amount is in `config.ts` and nowhere else.

## Quick start

```tsx
import { useState } from 'react';
import { RewardChips, rewards, type RewardReceipt } from '@/core/rewards';

function Results({ matchId, bothPlayed }: { matchId: string; bothPlayed: boolean }) {
  const [receipts, setReceipts] = useState<RewardReceipt[]>([]);

  async function finish() {
    const mine = await rewards.grant({ key: 'play.finish', moduleId: 'arcade-reef', sourceId: matchId });
    const ours = bothPlayed ? [await rewards.pairHalf({ key: 'pair.play', pairId: matchId, moduleId: 'arcade-reef' })] : [];
    setReceipts([mine, ...ours]);
  }

  return (
    <>
      <button type="button" onClick={finish}>Done</button>
      {receipts.map((r) => <RewardChips key={r.grantId} receipt={r} anchor="inline" />)}
    </>
  );
}
```

Each phone calls `grant` for its own player, and each phone calls `pairHalf` for its own half.

## API

### `rewards`

| Call | What it does |
|---|---|
| `grant({ key, moduleId, sourceId, memberId?, quiet? }): Promise<RewardReceipt>` | Pays a keyed reward once per `sourceId` (per local day for repeatable keys, ever for `first.try` and `milestone.*`). `memberId` other than me only for `milestone.*`. |
| `pairHalf({ key, pairId, moduleId, quiet? }): Promise<RewardReceipt>` | Records my half. Pays when both halves exist, however far apart. |
| `preview(key): { shells, pearls, bondXp, leftToday }` | What a key pays, and how many more full payouts fit into today. Synchronous. |
| `spend({ currency, amount, itemRef, moduleId, label?, giftTo?, note? }): Promise<SpendResult>` | Takes the price. `{ ok: true, ledgerId, undoUntil }` or `{ ok: false, reason: 'insufficient' \| 'offline' }`. |
| `undoSpend(ledgerId): Promise<boolean>` | Mine, within ten minutes, not sealed, online. `false` also when no answer came; if it worked after all, `undo` follows. |
| `sealSpend(ledgerId): Promise<void>` | The purchase is used up; no more undo. Either partner may call it: the one who opens a gift seals it from their own phone. |
| `giftShells({ amount: 10 \| 25 \| 50 \| 100, note? })` | A treat pouch: Shells set aside, back in the purse when opened or undone. |
| `openGift(ledgerId): Promise<GiftResult>` | `{ ok: true, amount, note? }`, or `ok: false` with a `reason`: `'offline'` (try again), `'taken-back'`, `'already-open'` (amount and note are filled in). |
| `lightLantern({ line? })`, `editLantern(lanternId, line)` | The Lantern Coast (500 Shells). |
| `on(event, cb): () => void` | `grant`, `pair`, `level`, `unlock`, `spend`, `undo`, `gift`. |

A `RewardReceipt` holds what was really paid: `{ grantId, shells, pearls, bondXp, duplicate, resting, levelUp?, pending?, pair?, quiet? }`.
`pending` means accepted while offline. `resting` means a daily limit made it smaller. `levelUp` is this phone's best guess;
the `level` event fires when the level is confirmed.

**Trying again is safe.** After `reason: 'offline'` the price may or may not have left the purse. Call `spend` again with the
same `itemRef`, currency and amount: it carries on with the same receipt and the wallet takes the price once. Nobody tries
again? Then half a minute later the host settles the receipt from the wallet's own ledger, and `spend` is emitted if it was paid.
An answered purchase is over, so buying the same thing once more is a second purchase.

Wrong arguments throw while developing. In a production build they warn and pay nothing.

### Hooks

| Hook | Returns |
|---|---|
| `useWallet()` | `{ shells, pearls, resting, ready }` |
| `useBond()` | `{ level, xp, intoLevel, forNext, band, introduced }`. `introduced` is false at level 1: do not mention Bond yet. |
| `useUnlock(id)` | `{ open, rule: { level, day }, openedAt?, opensOn? }`. An unknown id is open. |
| `useUnlocks()` | `{ opened, next }`, without the rungs about Pearls (`forTwo`) until the partner has joined |
| `useLedger({ moduleId?, limit? }?)` | Receipts this phone may see, newest first. A pouch for me that is unpaid or was taken back is left out. |
| `useGifts()` | `{ waiting, sent }` |
| `useLanterns()` | `{ total, coast, coastName, inCoast, items, open }` |

### Components

| Component | Notes |
|---|---|
| `RewardChips({ receipt, anchor? })` | `'top'` (default) floats under the header and flies to the wallet chip; `'inline'` for results panels. Renders nothing for duplicates and quiet receipts. |
| `WalletChip({ currency, onPress? })` | Opens `/purse` unless you pass `onPress`. The Pearl chip is empty until both partners are here. |
| `BondRing({ size?, showLevel? })` | |
| `PriceTag({ currency, amount })` | Fades, and says "not enough yet" to a screen reader. |
| `UnlockGate({ id, children, fallback? })` | A closed gate shows a card with a date. |
| `PurseScreen()`, `LevelUpCeremony()` | Mounted by `shell.ts` already. Do not mount them again. |

### Functions and data

`xpForNext(level)`, `cumulativeXp(level)`, `levelForXp(xp)`, `bandFor(level)`, `configureRewards(deps)`, `lintCatalog(items)`,
`PRICE_BANDS`, `economySettingsSection`, and the types.

## Keys

| Key | Shells | Bond | Daily Shell budget |
|---|---|---|---|
| `care.checkin` | 10 | 10 | 20 |
| `care.goal` | 5 | 3 | 40 |
| `care.energised` | 15 | 5 | 15 |
| `ritual.question` | 10 | 5 | 10 |
| `ritual.note`, `ritual.memory` | 2 | 5 | 10, shared with `tool.use` |
| `tool.use` | 2 | 1 | 10, shared |
| `play.finish`, `play.win`, `play.best` | 5 | 4, 0, 0 | 40, shared |
| `quest.scene` | 10 | 10 | 20 |

At most 150 repeatable Shells per person per local day, and 200 repeatable Bond XP per couple.
Pairs (`pair.day`, `pair.pawhold`, `pair.question`, `pair.play`, `pair.crate`) pay one Pearl, at most four a day; crates
are outside that limit. One-off keys (`first.try`, `milestone.*`) are listed in `config.ts`.

Old names still work: `milestone.pairing` is `milestone.paired`; `meta.logbook.sets`, `meta.logbook.keystones` and
`meta.first-season-keepsake` are `meta.collections`, `meta.keystones` and `meta.first-season`.

## Do and don't

- Do use a `sourceId` that names the occurrence: a match id, a goal id plus day. A random id pays again on every retry.
- Do take the item back when you hear `undo` for your `itemRef`, and call `sealSpend` once it has been used. `undo` can come
  later than the tap, or (rarely) twice for one receipt: make it harmless to hear again.
- Do check your catalog in a test: `expect(lintCatalog(items)).toEqual([])`.
- Don't pass amounts. If a key is missing, ask for a row in `config.ts`.
- Don't call `@/core/services` `rewards.grant` for something that has a key here: it would pay twice.
- Don't gate tools or games with `useUnlock`.
- Don't show who earned what. Nothing here exposes it, on purpose.

## Testing your module

The examples in this file are kept honest by `__tests__/readme.test.tsx`.

```ts
import { createFakeRewards } from '@/kits/meta-economy/testing/fakeRewards';

const fake = createFakeRewards({ shells: 30 });
await fake.rewards.grant({ key: 'play.finish', moduleId: 'x', sourceId: '1' }); // { shells: 5, … }
fake.wallet.shells; // 35
```

`fake.partnerHalf({ key, pairId })` does the partner's part, `fake.nextDay('2026-12-26')` resets the limits, `fake.calls`
lists the requests. `testing/fakeDocs.ts` (`createFakeRaft`) is a server with two phones that can go offline separately; the
kit's own tests run the real platform service on it.

Demo: `/src/kits/meta-economy/dev/demo.html` (`?view=parts` needs no session). Components may be drawn without a session; `rewards` calls need one. Two phones: `node scripts/play.mjs meta-economy`.

## Data

| Collection | Document |
|---|---|
| `meta-economy.tally` | `{memberId}.{day}` and `raft.{day}`: counters, atomic increments only |
| `meta-economy.grants` | One record per grant, `applied` once the purse has it |
| `meta-economy.pairs` | One `h_<memberId>` per half, then `settled` |
| `meta-economy.unlocks` | `raft`: `o_<unlockId>` latches; `tell` until the feed has its line |
| `meta-economy.ledger` | Receipts. Item gifts are private to the buyer. |
| `meta-economy.seals` | `{ledgerId}`: sealed by the other partner, who cannot see the receipt. Cleared after 35 days. |
| `meta-economy.lanterns` | Lanterns, same id as their receipt |
| `meta-economy.seen` | Private pointers per member. `pairAt` and `told` say which pairs were news already. |

A grant is recorded first and paid second, with the service key `meta-economy:<grantId>`. Whatever is cut off in between is
finished by `repair` in `workers.ts`, which also comes back by itself while something is half done; the key makes a repeat
harmless. Repair reads the service's claims first (`learnPayments`), so a repeat never flashes up in the purse. A purchase works the same way, with the key `meta-economy:spend:<ledgerId>`. Repeatable grants, tallies and settled pairs are
cleared after 35 days, crates and one-offs never.

## Deviations from the spec

- `milestone.pairing` and three unlock ids are kept as aliases, because other modules already use them.
- `pairHalf` waits at most 2.5 seconds for the settlement. After that it returns `pending: true` and the news comes as a toast.
- `milestone.raft-day` pays only for `meta-seasons`, as the spec says. Another module asking for it gets nothing and a warning.
- The Lantern Coast is drawn as a winding shore with all hundred places, not only as a list.
- `ui/purse/GiftView.tsx` and `PouchSheet.tsx` are the spec's `GiftSheet.tsx`: composing is part of the page, opening is the
  sheet. The same sheet shows an opened pouch and its note again, to both, from "Lately".
- A gift the partner bought shows as "A surprise" with its price: the purse is shared and just got lighter. It comes from the
  wallet service's ledger, which says no more than that.
- The first ceremony always explains Bond (the level 2 line), also when it starts with several levels at once.
- "Have a look" is shown only when this build has the screen it leads to (`ui/links.ts`).
- "Nothing here expires" became "Shells keep. They will wait for as long as you like.", since the copy rules do not allow
  countdown words.
- Two phones that ask for the same `raft` one-off at the same moment may both show chips. It is paid once.
- The toast's Undo disappears as soon as the purchase can no longer be taken back (a pouch was opened, an item sealed).
- The Bond pill stays away from games (`/f/arcade-*`, `table-*`, `party-*`, `word-*`, `rpg-*`) and comes up on the next page.
  A screen of its own can keep a spot free with `data-keep-clear` on an element: the pill treats it as a control.
- The Bond pill sits in the header band only when no control is there; otherwise below it, or above the tab bar. After six
  seconds it folds into a small star at the right edge, so it never keeps covering what lies under it.

## With the shell

The shell (`src/core/shell/frame/Watchers.tsx`) leaves keyed rewards to this kit: no toast for grants whose key starts with
`meta-economy:`, none when the purse grows. Plain `@/core/services` grants still get the shell's toast.

## Known limits

- Daily ceilings are checked on the phone. Two phones earning at the same moment, or both offline, can pass a shared ceiling
  by what the other one had not sent yet. A grant repeated across 04:00 counts for the new day.
- Undoing a gift checks for the partner's seal on this phone. If the partner opens it in the very second the buyer takes it
  back, both can happen.
- An unanswered purchase that is tried again with a different amount is a different purchase.
- "A surprise" reaches back as far as the wallet service's ledger does: this month and the last.
- `level`, `pending` and `levelUp` describe what this phone knows; the wallet is right once both are back.

## Later (not built)

- "Ask first above N Pearls" (`ask-first-pending` is reserved for it), an illustrated scrolling coast, a shared lantern-oil pot,
  tuning diagnostics, a yearly "where our Shells went" card.
